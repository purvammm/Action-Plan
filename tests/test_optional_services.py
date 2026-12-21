"""Optional services stay off, respect budgets, share only minimal context and never touch recipients."""
import json

import pytest

from reachdesk import optional, services


def fake_http(status=200, body=None, headers=None):
    calls = []

    def http(method, url, hdrs, data=None, timeout=30):
        calls.append({"method": method, "url": url, "headers": hdrs, "body": data})
        return status, headers or {}, json.dumps(body or {}).encode()
    http.calls = calls
    return http


HUNTER_BODY = {"data": {"domain": "acme.example", "emails": [
    {"value": "talent@acme.example", "type": "generic", "confidence": 92,
     "sources": [{"domain": "acme.example", "uri": "https://acme.example/careers", "extracted_on": "2026-11-01"}]},
    {"value": "guess.person@acme.example", "type": "personal", "confidence": 40, "sources": []},
]}}


def test_enrichment_off_by_default_and_budgeted(env):
    h = optional.HunterDomainSearch(env.db, http=fake_http(body=HUNTER_BODY), api_key="dummy")
    with pytest.raises(optional.ServiceDisabled):
        h.fetch("acme.example", confirm=True)
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 0, "used_credits": 0}})
    with pytest.raises(optional.BudgetExceeded):
        h.fetch("acme.example", confirm=True)
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 1, "used_credits": 0}})
    with pytest.raises(optional.ServiceDisabled):
        h.fetch("acme.example", confirm=False)               # every call needs confirmation
    http = fake_http(body=HUNTER_BODY, headers={"x-credits-used": "1"})
    h = optional.HunterDomainSearch(env.db, http=http, api_key="dummy")
    res = h.fetch("acme.example", confirm=True)
    assert "dummy" not in http.calls[0]["url"]              # key in a header, never in the URL
    classes = {r["value"]: r["class"] for r in res.records}
    assert classes == {"talent@acme.example": "provider_reported", "guess.person@acme.example": "unsupported"}
    # Stored through the people store: the found address is a provider record, not a published one.
    from reachdesk.people import store as pstore
    with env.db.tx() as c:
        c.execute("INSERT INTO employers(id, name, official_domain, domain_status, origin, created_at, updated_at) "
                  "VALUES('emp_acme','Acme','acme.example','verified','test','x','x')")
        emp = c.execute("SELECT * FROM employers WHERE id='emp_acme'").fetchone()
        for r in res.records:
            pstore.store_provider_address(c, env.keys, emp, provider="hunter", address=r["value"], address_class=r["class"],
                                          record=r, raw_text=res.raw, endpoint=res.endpoint, name=None, title=None,
                                          confidence=r.get("confidence"), kind="inbox", sources=r.get("sources"))
    ct = env.db.one("SELECT * FROM contacts WHERE email='talent@acme.example'")
    assert ct["email_class"] == "provider_reported" and ct["route_state"] == "confirmed" and not ct["purpose_approved"]
    assert env.db.one("SELECT 1 AS x FROM contacts WHERE email='guess.person@acme.example'") is None
    assert env.db.one("SELECT class FROM candidate_addresses WHERE address='guess.person@acme.example'")["class"] == "unsupported"
    with pytest.raises(optional.BudgetExceeded):
        h.fetch("acme.example", confirm=True)                # hard budget of 1 credit reached


def test_model_adapter_minimal_context_and_no_recipient_control(env):
    env.discover()
    d = services.get_draft(env.db, env.drafts()[0]["id"])
    m = optional.OpenAICompatibleModel(env.db, http=fake_http(), api_key="k")
    with pytest.raises(optional.ServiceDisabled):
        m.propose(d, services.facts(env.db), confirm=True)
    env.db.set_setting("model_adapter", {**env.db.get_setting("model_adapter"), "enabled": True,
                                         "endpoint": "https://llm.example/v1/chat/completions", "model": "test",
                                         "budget_usd": 1.0, "cost_per_call_usd": 0.01, "share_fields": ["job_title", "draft_text"]})
    reply = {"choices": [{"message": {"content": json.dumps({"subject": d["subject"], "body": d["body"].replace("Thanks,", "Thank you,")})}}]}
    http = fake_http(body=reply)
    m = optional.OpenAICompatibleModel(env.db, http=http, api_key="k")
    prop = m.propose(d, services.facts(env.db), confirm=True)
    sent = json.loads(http.calls[0]["body"])
    shared = json.loads(sent["messages"][1]["content"])
    assert set(shared) == {"job_title", "draft_subject", "draft_body"}   # nothing else leaves the device
    assert d["contact"]["email"] not in http.calls[0]["body"].decode()
    saved = services.edit_draft(env.db, d["id"], subject=prop["subject"], body=prop["body"], actor="model")
    assert saved["contact"]["email"] == d["contact"]["email"] and saved["state"] == "review"


def test_search_api_off_by_default(env):
    with pytest.raises(optional.ServiceDisabled):
        optional.BraveSearch(env.db, http=fake_http(), api_key="k").run("junior java developer pune", confirm=True)


def test_hunter_asks_for_personal_addresses_only(env):
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 5, "used_credits": 0}})
    http = fake_http(body=HUNTER_BODY, headers={"x-credits-used": "1"})
    optional.HunterDomainSearch(env.db, http=http, api_key="dummy").fetch("acme.example", confirm=True)
    assert "type=personal" in http.calls[0]["url"]           # team inboxes would cost credits and are not counted


def test_on_a_server_only_the_people_search_service_holds_provider_keys(env, monkeypatch):
    """The settings page (web service) has no keys; it learns which are installed from the search worker's heartbeat,
    by name only."""
    from reachdesk import connectors
    from reachdesk.cloud import health

    monkeypatch.setenv("REACHDESK_MODE", "cloud")
    monkeypatch.delenv("HUNTER_API_KEY", raising=False)
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 50, "used_credits": 0}})
    hunter = lambda: next(x for x in connectors.status_all(env.db) if x["id"] == "hunter")
    assert hunter()["status"] == "needs_key" and "reachdesk-admin provider-key hunter" in hunter()["detail"]
    monkeypatch.setenv("HUNTER_API_KEY", "k" * 40)
    names = connectors.keys_present_names()
    assert names == ["HUNTER_API_KEY"] and ("k" * 40) not in json.dumps(names)
    monkeypatch.delenv("HUNTER_API_KEY")
    health.beat(env.db, "discovery", "discovery-test", {"keys": names})
    assert hunter()["status"] != "needs_key"
