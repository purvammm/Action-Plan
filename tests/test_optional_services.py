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
        h.run("acme.example", confirm=True)
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 0, "used_credits": 0}})
    with pytest.raises(optional.BudgetExceeded):
        h.run("acme.example", confirm=True)
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 1, "used_credits": 0}})
    with pytest.raises(optional.ServiceDisabled):
        h.run("acme.example", confirm=False)                 # every call needs confirmation
    http = fake_http(body=HUNTER_BODY, headers={"x-credits-used": "1"})
    h = optional.HunterDomainSearch(env.db, http=http, api_key="dummy")
    out = h.run("acme.example", confirm=True)
    assert out["kept"] == 1 and out["dropped_without_sources"] == 1
    assert "dummy" not in http.calls[0]["url"]              # key in a header, never in the URL
    assert env.db.one("SELECT * FROM contacts WHERE email='talent@acme.example'") is None   # lead only
    assert env.db.scalar("SELECT COUNT(*) FROM leads_inbox WHERE kind='enrichment_candidate'") == 1
    assert env.db.scalar("SELECT COUNT(*) FROM fetch_tasks WHERE url='https://acme.example/careers'") == 1
    with pytest.raises(optional.BudgetExceeded):
        h.run("acme.example", confirm=True)                  # hard budget of 1 credit reached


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
