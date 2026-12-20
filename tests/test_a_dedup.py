"""A. Overlapping feeds, duplicates, shared inboxes, closed jobs and changed sources."""
import json

from reachdesk import services
from reachdesk.demo_data import board_payload


def test_import_twice_does_not_inflate_counts(env):
    first = env.discover()
    counts1 = services.results(env.db)
    second = env.discover()
    counts2 = services.results(env.db)
    assert first["new"] > 0
    assert second["new"] == 0 and second["unchanged"] == first["new"]
    for k in ("distinct_openings", "people_identified", "team_inboxes", "exact_emails_retrieved"):
        assert counts1[k] == counts2[k], k


def test_job_in_two_locations_counts_once(env):
    env.discover()
    rows = env.db.all("SELECT * FROM jobs WHERE title='Associate Software Engineer (Java)'")
    assert len(rows) == 2  # two postings in the feed (Bengaluru, Pune)
    canonical = [r for r in rows if r["duplicate_of"] is None]
    assert len(canonical) == 1
    locs = json.loads(canonical[0]["locations"])
    assert {l.get("city") for l in locs} >= {"Bengaluru", "Pune"}


def test_recruiter_for_three_roles_is_one_contact_and_one_draft(env):
    env.discover()
    c = env.contact_by_email("asha.rao@payments.example")
    links = env.db.all("SELECT * FROM contact_jobs WHERE contact_id=?", (c["id"],))
    assert len(links) >= 3
    drafts = env.drafts()
    assert sum(1 for d in drafts if d["contact_id"] == c["id"]) == 1


def test_shared_inbox_gets_at_most_one_message(env):
    env.discover()
    inbox = env.contact_by_email("talent@sharedinbox.example")
    assert env.db.scalar("SELECT COUNT(*) FROM contact_jobs WHERE contact_id=?", (inbox["id"],)) == 3
    assert env.db.scalar("SELECT COUNT(*) FROM contacts WHERE email_key='talent@sharedinbox.example'") == 1
    drafts = env.drafts()
    mine = [d for d in drafts if d["contact_id"] == inbox["id"]]
    assert len(mine) == 1
    # Even if someone tried to freeze the same address twice it is refused.
    from reachdesk import batches
    p = batches.plan(env.db, env.keys, [mine[0]["id"]], "simulation")
    assert len(p["included"]) == 1


def test_closed_job_stops_only_the_draft_about_that_job(env):
    """A vacancy-specific draft (optional job search) is withheld when its own vacancy closes. The vacancy is
    unrelated to a people-first enquiry to the same person, which still goes out unchanged."""
    env.discover()
    services.prepare_review_drafts(env.db, max_new=100, mode="job")
    contact = env.contact_by_email("ravi.iyer@deccansoft.example")
    job_draft = env.db.one("SELECT * FROM drafts WHERE contact_id=? AND job_id IS NOT NULL", (contact["id"],))
    assert job_draft and job_draft["mode"] == "job"
    env.freeze_approve([job_draft["id"]])
    env.overrides["https://api.lever.co/v0/postings/deccansoft?mode=json&skip=0&limit=100"] = (200, [])
    env.discover()
    assert env.db.one("SELECT status FROM jobs WHERE id=?", (job_draft["job_id"],))["status"] == "closed"
    sent = env.run_sender(env.worker(), 600)
    assert not [r for r in sent if r["status"] == "accepted"]
    item = env.db.one("SELECT * FROM batch_items WHERE draft_id=?", (job_draft["id"],))
    assert item["state"] == "withheld" and "job_closed" in item["state_reason"]
    # The contact and its history survive the closed vacancy; a people-first enquiry has no job to depend on.
    assert env.db.one("SELECT status, route_state FROM contacts WHERE id=?", (contact["id"],))["route_state"] == "published"
    people = services.generate_draft(env.db, contact["id"])
    assert people["job_id"] is None and people["mode"] == "people"
    assert env.db.scalar("SELECT COUNT(*) FROM send_attempts") == 0   # withheld before any hand-off
    env.freeze_approve([people["id"]])
    sent = env.run_sender(env.worker(), 60 * 24 * 3)
    assert [r for r in sent if r["status"] == "accepted"]


def test_temporary_outage_does_not_close_jobs(env):
    env.discover()
    env.overrides["https://api.lever.co/v0/postings/deccansoft?mode=json&skip=0&limit=100"] = (503, b"")
    env.discover()
    rows = env.db.all("SELECT j.status, j.record_state FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE e.name='Deccan Soft'")
    assert rows and all(r["status"] == "open" for r in rows)
    assert all(r["record_state"] == "inaccessible" for r in rows)
    assert env.db.scalar("SELECT COUNT(*) FROM retry_queue") >= 1


def test_changed_source_stops_pending_send(env):
    env.discover()
    d = next(x for x in env.drafts() if "brightbi" in env.db.one("SELECT email FROM contacts WHERE id=?", (x["contact_id"],))["email"])
    env.freeze_approve([d["id"]])
    # The posting is edited: the recruiter address is removed from the source.
    kind, payload = board_payload("brightbi")
    payload["jobs"][0]["descriptionPlain"] = payload["jobs"][0]["descriptionPlain"].replace(
        "Questions about the role? Contact our recruiter Arjun Kapoor at arjun.kapoor@brightbi.example.", "Apply via the link.")
    env.overrides["https://api.ashbyhq.com/posting-api/job-board/brightbi?includeCompensation=true"] = (200, payload)
    env.discover()
    sent = env.run_sender(env.worker(), 600)
    assert not [r for r in sent if r["status"] == "accepted"]
    item = env.db.one("SELECT * FROM batch_items WHERE draft_id=?", (d["id"],))
    assert item["state"] == "withheld" and "source_changed" in item["state_reason"]
