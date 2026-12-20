"""F. Outcomes, opt-outs, bounces, portal-only, no email, sponsorship uncertainty, follow-ups, no false claims."""
import re

import pytest

from reachdesk import batches, services


def _draft(env, addr):
    for d in env.drafts():
        if env.db.one("SELECT email FROM contacts WHERE id=?", (d["contact_id"],))["email"] == addr:
            return d
    raise AssertionError(addr)


def test_no_reply_data_stays_unknown(env):
    env.discover()
    d = env.drafts()[0]
    env.freeze_approve([d["id"]])
    env.run_sender(env.worker(), 600)
    r = services.results(env.db)
    assert r["accepted_simulated"] == 1 and r["accepted_by_gmail"] == 0
    assert r["known_human_replies"] == 0 and r["missing_outcome_data"] == 1
    assert any("No logged reply does not mean no reply" in n for n in r["notes"])


def test_recorded_reply_stops_person_and_pauses_company(env):
    env.discover()
    d = _draft(env, "asha.rao@payments.example")
    v, _ = env.freeze_approve([d["id"]])
    res = services.record_outcome(env.db, d["contact_id"], "replied", "She replied asking for my CV")
    assert any("withdrew 1" in e for e in res["effects"])
    assert env.db.one("SELECT state FROM batch_items WHERE id=?", (v["items"][0]["id"],))["state"] == "cancelled"
    assert env.db.one("SELECT 1 AS x FROM company_pauses WHERE employer_id=?", (d["employer_id"],))


def test_opt_out_survives_rediscovery(env):
    env.discover()
    d = _draft(env, "divya.nair@quantaqa.example")
    services.record_outcome(env.db, d["contact_id"], "stop_contacting")
    env.discover()
    assert env.db.one("SELECT * FROM suppressions WHERE kind='address' AND value='divya.nair@quantaqa.example'")
    p = batches.plan(env.db, env.keys, [d["id"]], "simulation")
    assert not p["included"]


def test_bounces_pause_everything(env):
    env.discover()
    ds = env.drafts()[:2]
    for d in ds:
        services.record_outcome(env.db, d["contact_id"], "bounced", "hard bounce")
    paused, why = env.db.is_paused()
    assert paused and "bounce" in why


def test_portal_only_and_no_email_routes(env):
    env.discover()
    assert env.db.one("SELECT * FROM contacts WHERE email='hr@portalonly.example'") is None
    job = env.db.one("SELECT * FROM jobs WHERE title='Junior QA Engineer'")
    assert job["portal_only"] == 1
    apps = services.application_only(env.db, 200)
    assert any(a["id"] == job["id"] for a in apps)          # best next action: official application
    named = env.db.one("SELECT * FROM contacts WHERE route_state='no_email' LIMIT 1")
    if named:
        with pytest.raises(ValueError):
            services.generate_draft(env.db, named["id"])
        assert named["manual_route_url"]


def test_overseas_enquiry_is_simple_and_never_claims_sponsorship(env):
    """v2: an overseas (relocation) enquiry asks the one simple openings question, names the location from
    evidence, and never claims or asks about sponsorship. A visa claim added by hand is blocked."""
    env.discover()
    d = _draft(env, "elin.berg@northwind.example")
    assert d["purpose"] == "enquiry" and d["view"] == "overseas"
    assert "Stockholm" in d["body"] and d["body"].count("?") == 1
    assert not re.search(r"sponsor|visa|work permit|relocat", d["body"], re.I)
    bad = services.edit_draft(env.db, d["id"], subject=d["subject"], body=d["body"].replace(
        "I'd be happy", "Since you offer visa sponsorship, I'd be happy"))
    assert any(i["code"] == "visa_claim" for i in bad["quality"]["issues"])


def test_follow_up_is_off_by_default_and_needs_new_approval(env):
    env.discover()
    d = env.drafts()[0]
    env.freeze_approve([d["id"]])
    env.run_sender(env.worker(), 600)
    with pytest.raises(ValueError):
        services.follow_up_draft(env.db, d["contact_id"])
    env.db.set_setting("follow_ups_enabled", True)
    env.clock.advance(days=7)
    fu = services.follow_up_draft(env.db, d["contact_id"])
    assert fu["state"] == "review" and fu["purpose"] == "follow_up"
    assert env.db.scalar("SELECT COUNT(*) FROM approvals WHERE item_id IN (SELECT id FROM batch_items WHERE draft_id=?)",
                         (fu["id"],)) == 0
    with pytest.raises(ValueError):
        services.record_outcome(env.db, d["contact_id"], "still_waiting") and services.follow_up_draft(env.db, d["contact_id"])


def test_drafts_make_no_false_claims(env):
    env.discover()
    for d in env.drafts():
        body = d["body"].lower()
        for phrase in ("delivered", "you opened", "i have applied", "i applied", "attached", "visa support is", "you sponsor",
                       "years of experience", "production experience", "certified"):
            assert phrase not in body, (phrase, d["body"])
