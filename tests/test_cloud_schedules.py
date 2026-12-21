"""Saved searches that run while you are away: schedules, the timer tick, leases and the discovery worker.

All fictional (.example). The worker here runs in-process with the controlled clock; tests/test_cloud_hosted.py
runs the same code as separate supervised processes with real time."""
from datetime import timedelta

import pytest

from reachdesk.cloud import schedules
from reachdesk.cloud.fixtures import fixture_fetcher, register, set_stage
from reachdesk.cloud.worker import DiscoveryWorker
from reachdesk.demo_people import provider_http
from reachdesk.people.search import LostLease

INDIA_AND_REMOTE = {"countries": ["IN"], "views": ["india", "remote"]}


def lotus(env):
    return env.db.one("SELECT * FROM employers WHERE name='Lotus Ledger'")


def lotus_people(env) -> set[str]:
    e = lotus(env)
    return {r["name"] for r in env.db.all("SELECT name FROM contacts WHERE employer_id=? AND kind='person'", (e["id"],))}


def worker(env, **kw):
    return DiscoveryWorker(env.db, env.keys, env.paths.home, fetcher=kw.pop("fetcher", None) or fixture_fetcher(env.paths.home),
                           allow_reserved=True, max_workers=2, **kw)


def drain(env, w, limit=200):
    for _ in range(limit):
        if not w.step():
            return
    raise AssertionError("worker did not settle")


def setup(env, **limits):
    register(env.db)
    set_stage(env.paths.home, 1)
    lim = {"recheck_hours": 0.5, "pages_per_company": 4, **limits}
    return {**INDIA_AND_REMOTE, "limits": lim}


def test_recurring_search_runs_finds_new_person_and_never_drafts(env):
    assert env.db.scalar("SELECT COUNT(*) FROM jobs") == 0
    assert env.db.get_setting("job_search")["enabled"] is False
    params = setup(env)
    out = schedules.create(env.db, params, name="India + remote", repeat=True, interval_minutes=60, run_now=True)
    sid, r1 = out["schedule"]["id"], out["run_id"]
    w = worker(env)
    drain(env, w)
    run1 = env.db.one("SELECT * FROM runs WHERE id=?", (r1,))
    assert run1["status"] == "finished" and run1["outcome"] == "new_people"
    assert lotus_people(env) == {"Aarav Mehta", "Diya Kapoor", "Kabir Nair", "Sara Thomas", "Neel Joshi"}
    kabir = env.db.one("SELECT * FROM contacts WHERE name='Kabir Nair'")
    assert kabir["email"] == "kabir.nair@lotusledger.example"          # the duplicate record merged into one person
    assert env.db.scalar("SELECT COUNT(*) FROM contact_sources WHERE contact_id=?", (kabir["id"],)) == 2
    assert env.db.scalar("SELECT COUNT(*) FROM merge_log WHERE run_id=?", (r1,)) == 1
    sara = env.db.one("SELECT * FROM contacts WHERE name='Sara Thomas'")
    assert sara["email"] is None and sara["email_class"] == "unavailable" and sara["best_route"]
    # Nothing is drafted, frozen, approved or sent by a search.
    for t in ("drafts", "batches", "approvals", "send_attempts", "jobs"):
        assert env.db.scalar(f"SELECT COUNT(*) FROM {t}") == 0, t
    # Second run on schedule: the company publishes one more person.
    env.clock.advance(minutes=61)
    set_stage(env.paths.home, 2)
    t = schedules.tick(env.db)
    assert len(t["created"]) == 1 and t["created"][0]["kind"] == "scheduled"
    r2 = t["created"][0]["run_id"]
    drain(env, w)
    assert len(lotus_people(env)) == 6
    new2 = {r["name"] for r in env.db.all("SELECT c.name FROM run_people rp JOIN contacts c ON c.id=rp.contact_id WHERE "
                                          "rp.run_id=? AND rp.relation='new' AND c.kind='person'", (r2,))}
    assert new2 == {"Ira Banerjee"}
    # Third run, nothing changed: zero new people, and the totals do not grow.
    env.clock.advance(minutes=61)
    r3 = schedules.tick(env.db)["created"][0]["run_id"]
    drain(env, w)
    assert env.db.scalar("SELECT COUNT(*) FROM run_people WHERE run_id=? AND relation='new'", (r3,)) == 0
    assert env.db.one("SELECT outcome FROM runs WHERE id=?", (r3,))["outcome"] == "nothing_new"
    assert len(lotus_people(env)) == 6
    for t in ("drafts", "batches", "approvals", "send_attempts", "jobs"):
        assert env.db.scalar(f"SELECT COUNT(*) FROM {t}") == 0, t
    s = schedules.get(env.db, sid)
    assert s["last_result"]["outcome"] == "nothing_new" and s["state"] == "active"


def test_duplicate_ticks_and_double_taps_start_one_run(env):
    params = setup(env)
    out = schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=False)
    sid = out["schedule"]["id"]
    env.clock.advance(minutes=60)
    a, b = schedules.tick(env.db), schedules.tick(env.db)
    assert len(a["created"]) == 1 and not b["created"]
    tap1, tap2 = schedules.run_now(env.db, sid), schedules.run_now(env.db, sid)
    assert tap1["already_running"] and tap2["already_running"] and tap1["run_id"] == a["created"][0]["run_id"]
    assert env.db.scalar("SELECT COUNT(*) FROM runs WHERE schedule_id=?", (sid,)) == 1
    with pytest.raises(Exception):
        env.db.execute("INSERT INTO schedule_occurrences(id, schedule_id, scheduled_for_utc, kind, run_id, created_at) "
                       "SELECT 'occ_dup', schedule_id, scheduled_for_utc, 'scheduled', 'run_x', created_at FROM "
                       "schedule_occurrences WHERE schedule_id=?", (sid,))


def test_missed_intervals_collapse_into_one_catch_up(env):
    params = setup(env)
    sid = schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=False)["schedule"]["id"]
    env.clock.advance(hours=5, minutes=20)        # the VM was off for five intervals
    t = schedules.tick(env.db)
    assert len(t["created"]) == 1 and t["created"][0]["kind"] == "catch_up"
    s = schedules.get(env.db, sid)
    assert s["next_due_at"] > t["created"][0]["scheduled_for"]
    assert not schedules.tick(env.db)["created"]   # still one active run


def test_pause_survives_a_restart_and_resume_continues(env):
    params = setup(env)
    out = schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=True)
    sid = out["schedule"]["id"]
    schedules.pause(env.db, sid)
    assert worker(env).claim() is None                 # a fresh worker process (restart) does not unpause it
    env.clock.advance(minutes=120)
    assert not schedules.tick(env.db)["created"]       # paused schedules do not start new runs
    schedules.resume(env.db, sid)
    w = worker(env)
    drain(env, w)
    assert env.db.one("SELECT status FROM runs WHERE id=?", (out["run_id"],))["status"] == "finished"


def test_stop_after_this_run_and_cancel(env):
    params = setup(env)
    out = schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=True)
    sid = out["schedule"]["id"]
    schedules.stop_after_current(env.db, sid)
    drain(env, worker(env))
    s = schedules.get(env.db, sid)
    assert s["state"] == "paused" and "stopped after" in s["paused_reason"]
    env.clock.advance(hours=3)
    assert not schedules.tick(env.db)["created"]
    schedules.resume(env.db, sid)
    r = schedules.run_now(env.db, sid)
    schedules.cancel(env.db, sid)
    run = env.db.one("SELECT * FROM runs WHERE id=?", (r["run_id"],))
    assert run["status"] == "cancelled"                # queued, not leased: cancelled at once
    assert worker(env).claim() is None
    env.clock.advance(hours=3)
    assert not schedules.tick(env.db)["created"]


def test_lease_fencing_stops_a_worker_that_lost_its_run(env):
    params = setup(env)
    schedules.create(env.db, params, repeat=False, run_now=True)
    a = worker(env, instance="worker-a")
    rid, lease_a = a.claim()
    env.clock.advance(minutes=30)                       # worker A froze; its lease expired
    rec = schedules.reconcile_stale(env.db)
    assert rec["runs_requeued"] == 1
    b = worker(env, instance="worker-b")
    rid_b, lease_b = b.claim()
    assert rid_b == rid and lease_b.fencing == lease_a.fencing + 1
    with pytest.raises(LostLease):
        a.search.run_slice(rid, max_tasks=5, lease=lease_a)
    assert env.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND state='done'", (rid,)) == 0
    r = b.search.run_slice(rid, lease=lease_b)          # the new owner carries on from the saved tasks
    assert r == "finished"
    b.search._finish(rid, r, lease=lease_b)
    with pytest.raises(LostLease):                       # and the old owner cannot finish it either
        a.search._finish(rid, "finished", lease=lease_a)
    assert env.db.one("SELECT status FROM runs WHERE id=?", (rid,))["status"] == "finished"


def test_a_takeover_reruns_the_task_a_killed_worker_left_running(env):
    """Found by the real-process proof run: a worker killed mid-fetch leaves its task 'running'. The next owner
    must run it again instead of declaring the run finished."""
    params = setup(env)
    schedules.create(env.db, params, repeat=False, run_now=True)
    dead = worker(env, instance="killed")
    rid, lease = dead.claim()
    assert dead.search.run_slice(rid, max_tasks=1, lease=lease) == "more"
    t = env.db.one("SELECT id FROM search_tasks WHERE run_id=? AND state='queued' ORDER BY stage, created_at LIMIT 1", (rid,))
    env.db.execute("UPDATE search_tasks SET state='running', claimed_by='killed' WHERE id=?", (t["id"],))
    env.clock.advance(minutes=10)                         # its lease expired; the timer has not reconciled yet
    drain(env, worker(env, instance="restarted"))
    run = env.db.one("SELECT status FROM runs WHERE id=?", (rid,))
    left = env.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND state IN ('queued','running')", (rid,))
    assert run["status"] == "finished" and left == 0
    assert env.db.one("SELECT state FROM search_tasks WHERE id=?", (t["id"],))["state"] in ("done", "skipped")
    assert len(lotus_people(env)) == 5


def test_repeated_runs_rotate_through_companies(env):
    params = setup(env, companies_per_run=2, recheck_hours=24.0)
    params["views"] = ["india", "overseas", "remote"]
    params["countries"] = []
    sid = schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=True)["schedule"]["id"]
    w = worker(env)
    seen = []
    for _ in range(3):
        drain(env, w)
        rid = schedules.get(env.db, sid)["last_run_id"]
        crawled = {r["employer_id"] for r in env.db.all("SELECT employer_id FROM search_tasks WHERE run_id=? AND kind IN "
                                                       "('crawl','verify_domain')", (rid,))}
        assert 1 <= len(crawled) <= 2
        seen.append(crawled)
        env.clock.advance(minutes=61)
        schedules.tick(env.db)
    assert not (seen[0] & seen[1]) and not (seen[1] & seen[2])       # each run moves on to companies not checked yet
    # Himalayas pagination advances for the schedule instead of re-reading page 1.
    rows = env.db.all("SELECT t.target, t.cursor FROM search_tasks t JOIN runs r ON r.id=t.run_id WHERE r.schedule_id=? "
                      "AND t.kind='himalayas' ORDER BY r.queued_at", (sid,))
    first_role = rows[0]["target"]
    # page 1 had listings, page 2 was empty (end of results), so the third run starts again from page 1
    assert [r["cursor"] for r in rows if r["target"] == first_role] == ["1", "2", "1", "2"]   # 4th run queued by the last tick


def test_outcomes_say_fresh_blocked_and_quota(env):
    params = setup(env, recheck_hours=48.0)
    params["views"] = ["india"]
    params["sources"] = ["registry", "websites"]
    sid = schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=True)["schedule"]["id"]
    w = worker(env)
    drain(env, w)
    env.clock.advance(minutes=61)
    rid = schedules.tick(env.db)["created"][0]["run_id"]
    drain(env, w)
    run = env.db.one("SELECT outcome, outcome_detail FROM runs WHERE id=?", (rid,))
    assert run["outcome"] == "fresh"                   # everything was checked within the freshness interval
    # A blocked source: robots.txt disallows the whole site.
    from reachdesk.cloud.fixtures import transport as lotus_transport
    from reachdesk.demo_data import fixture_transport
    from reachdesk.demo_people import people_transport
    from reachdesk.net.fetch import HostPacer, SafeFetcher

    base = lotus_transport(env.paths.home, people_transport(fixture_transport()))

    def blocked(method, url, headers):
        if url.startswith("https://lotusledger.example/robots.txt"):
            return 200, {"content-type": "text/plain"}, b"User-agent: *\nDisallow: /\n"
        return base(method, url, headers)
    env.db.execute("DELETE FROM robots_cache WHERE host='lotusledger.example'")   # robots.txt changed since it was cached
    only_lotus = {**params, "domains": ["lotusledger.example"], "sources": ["websites"], "limits": {"recheck_hours": 0.0}}
    s2 = schedules.create(env.db, only_lotus, repeat=False, run_now=True)
    drain(env, worker(env, fetcher=SafeFetcher(transport=blocked, pacer=HostPacer(0))))
    r = env.db.one("SELECT outcome, outcome_detail FROM runs WHERE id=?", (s2["run_id"],))
    assert r["outcome"] == "source_blocked", r
    # Exhausted optional credits: Hunter answers 429, it stops for the run, the free crawl still works.
    env.db.execute("DELETE FROM robots_cache WHERE host='lotusledger.example'")
    env.db.set_setting("enrichment", {"hunter": {"enabled": True, "budget_credits": 5}})
    import os
    os.environ["HUNTER_API_KEY"] = "test-key-not-real"
    try:
        w3 = worker(env)
        w3.search.http = provider_http(exhausted={"*"})
        s3 = schedules.create(env.db, {**params, "domains": ["lotusledger.example"], "sources": ["websites", "hunter"],
                                       "caps": {"hunter": 5}, "limits": {"recheck_hours": 0.0}}, repeat=False, run_now=True)
        drain(env, w3)
        r3 = env.db.one("SELECT outcome, outcome_detail FROM runs WHERE id=?", (s3["run_id"],))
        import json
        det = json.loads(r3["outcome_detail"])
        assert det["companies_checked"] >= 1 and (det["quota_count"] >= 1 or "quota" in r3["outcome"])
    finally:
        os.environ.pop("HUNTER_API_KEY", None)


def test_scheduled_run_keeps_all_four_remote_labels(env):
    params = setup(env, recheck_hours=0.5, pages_per_company=12, companies_per_run=0)
    params["views"] = ["india", "overseas", "remote"]
    params["countries"] = ["IN", "SE", "PT", "SG", "CA", "US"]
    schedules.create(env.db, params, repeat=True, interval_minutes=60, run_now=True)
    drain(env, worker(env))
    labels = {r["name"]: r["remote_label"] for r in env.db.all("SELECT name, remote_label FROM employers")}
    assert labels["Kestrel Cloud"] == "india_supported" and labels["Orbit Remote"] == "worldwide"
    assert labels["Driftwood Data"] == "india_unclear" and labels["Maple Ledger"] == "india_excluded"
    assert env.db.scalar("SELECT COUNT(*) FROM jobs") == 0


def test_interval_limits_and_job_search_stays_separate(env):
    params = setup(env)
    with pytest.raises(schedules.ScheduleError):
        schedules.create(env.db, params, repeat=True, interval_minutes=5)       # below the 30-minute floor
    with pytest.raises(schedules.ScheduleError):
        schedules.create(env.db, {**params, "include_jobs": True}, repeat=True)
    s = schedules.create(env.db, params, repeat=True, run_now=False)["schedule"]
    assert s["interval_minutes"] == 360 and s["params"]["limits"]["companies_per_run"] == 25


# ------------------------------------------------------------------------------------------------ keep going
def kg_status(env, sid):
    return schedules.get(env.db, sid)["keep_going"]


def test_keep_going_runs_back_to_back_until_the_goal_then_waits_for_sending(env):
    from reachdesk.cloud.activity import usable_people

    params = setup(env)
    out = schedules.create(env.db, params, name="Keep going", keep_going=5000, run_now=True)
    s, r1 = out["schedule"], out["run_id"]
    assert s["repeat"] and s["params"]["keep_going"] == {"goal": 5000}
    assert s["params"]["limits"]["companies_per_run"] == schedules.KEEP_GOING_LIMITS["companies_per_run"]
    w = worker(env)
    drain(env, w)
    assert env.db.one("SELECT status FROM runs WHERE id=?", (r1,))["status"] == "finished"
    assert schedules.tick(env.db)["created"] == []                         # a short rest after each run
    assert kg_status(env, s["id"])["status"] == "resting"
    env.clock.advance(minutes=3)
    t = schedules.tick(env.db)
    assert len(t["created"]) == 1 and t["created"][0]["kind"] == "keep_going"     # not six hours later
    r2 = t["created"][0]["run_id"]
    assert schedules.tick(env.db)["created"] == []                         # one active run per search
    assert kg_status(env, s["id"])["status"] == "searching"
    drain(env, w)
    # Everything in scope was checked a moment ago: wait for the normal interval instead of spinning.
    assert env.db.one("SELECT outcome FROM runs WHERE id=?", (r2,))["outcome"] == "fresh"
    env.clock.advance(minutes=3)
    assert schedules.tick(env.db)["created"] == [] and kg_status(env, s["id"])["status"] == "no_work"
    # The goal: named people only; once reached it waits, and starts again when sending lowers the count.
    have = usable_people(env.db)["counted"]
    assert have >= 1
    schedules.update(env.db, s["id"], keep_going=have)
    env.clock.advance(hours=7)
    assert schedules.tick(env.db)["created"] == [] and kg_status(env, s["id"])["status"] == "goal_reached"
    first = env.db.one("SELECT c.id FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE c.kind='person' AND "
                       "c.email_evidence_id IS NOT NULL AND c.route_state IN ('published','confirmed') LIMIT 1")
    env.db.execute("UPDATE contacts SET last_contacted_at=? WHERE id=?", ("2026-12-21T00:00:00Z", first["id"]))
    t = schedules.tick(env.db)
    assert len(t["created"]) == 1 and kg_status(env, s["id"])["counted"] == have - 1
    assert env.db.scalar("SELECT COUNT(*) FROM drafts") == 0 and env.db.scalar("SELECT COUNT(*) FROM approvals") == 0
    # Switching back to an interval keeps the search and restores the usual run size.
    s2 = schedules.update(env.db, s["id"], keep_going=0, interval_minutes=360)
    assert s2["keep_going"] is None and s2["params"]["limits"]["companies_per_run"] == 25


def test_keep_going_stops_at_the_daily_page_limit_and_takes_turns(env, monkeypatch):
    params = setup(env)
    a = schedules.create(env.db, params, name="A", keep_going=5000, run_now=True)
    w = worker(env)
    drain(env, w)
    used = env.db.scalar("SELECT fetch_requests FROM runs WHERE id=?", (a["run_id"],))
    assert used > 0
    monkeypatch.setattr(schedules, "KEEP_GOING_DAILY_REQUESTS", used)
    env.clock.advance(minutes=3)
    assert schedules.tick(env.db)["created"] == []
    st = kg_status(env, a["schedule"]["id"])
    assert st["status"] == "daily_limit" and st["requests_24h"] == used
    finished = env.db.scalar("SELECT finished_at FROM runs WHERE id=?", (a["run_id"],))
    assert st["next_check_at"] == schedules.clock.iso(schedules.clock.parse_iso(finished) + timedelta(hours=24))
    monkeypatch.setattr(schedules, "KEEP_GOING_DAILY_REQUESTS", 10 ** 6)
    b = schedules.create(env.db, params, name="B", keep_going=5000, run_now=False)
    created = schedules.tick(env.db)["created"]
    assert len(created) == 1                                              # one keep-going run at a time
    waiting = [x for x in (a["schedule"]["id"], b["schedule"]["id"]) if kg_status(env, x)["status"] == "waiting_turn"]
    assert len(waiting) == 1


def test_team_inboxes_are_listed_but_not_counted(env):
    from reachdesk.cloud.activity import records, usable_people

    params = setup(env)
    schedules.create(env.db, params, name="Once", run_now=True)
    drain(env, worker(env))
    before = usable_people(env.db)
    person = env.db.one("SELECT c.id FROM contacts c WHERE c.kind='person' AND c.email_evidence_id IS NOT NULL AND "
                        "c.route_state IN ('published','confirmed') LIMIT 1")
    env.db.execute("UPDATE contacts SET kind='inbox' WHERE id=?", (person["id"],))
    after = usable_people(env.db)
    assert after["counted"] == before["counted"] - 1 and after["team_inboxes"] == before["team_inboxes"] + 1
    rows = records(env.db, "people_ready")["rows"]
    assert len(rows) == after["counted"] and person["id"] not in {r["contact_id"] for r in rows}
    assert person["id"] in {r["contact_id"] for r in records(env.db, "team_inboxes_usable")["rows"]}


def test_a_website_that_does_not_name_the_company_is_not_rechecked_every_run(env):
    params = setup(env, recheck_hours=24.0 * 14)
    with env.db.tx() as c:
        c.execute("INSERT INTO employers(id, name, hq_country, candidate_domain, origin, created_at, updated_at) VALUES("
                  "'emp_mystery', 'Mystery Works', 'IN', 'lotusledger.example', 'user', ?, ?)",
                  ("2026-12-01T00:00:00Z", "2026-12-01T00:00:00Z"))
    out = schedules.create(env.db, params, name="Keep going", keep_going=5000, run_now=True)
    w = worker(env)
    drain(env, w)
    tries = lambda: env.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE kind='verify_domain' AND employer_id='emp_mystery'")
    first = env.db.one("SELECT result FROM search_tasks WHERE kind='verify_domain' AND employer_id='emp_mystery'")
    assert tries() == 1 and '"verified": false' in first["result"]
    env.clock.advance(minutes=3)
    schedules.tick(env.db)
    drain(env, w)
    assert tries() == 1                                                    # not again on the next run
    assert env.db.scalar("SELECT COUNT(*) FROM runs WHERE schedule_id=?", (out["schedule"]["id"],)) == 2


def test_a_company_whose_site_check_failed_waits_for_the_recheck_interval(env):
    params = setup(env, recheck_hours=24.0 * 14)
    with env.db.tx() as c:
        c.execute("INSERT INTO employers(id, name, hq_country, candidate_domain, origin, created_at, updated_at) VALUES("
                  "'emp_refuses', 'Refusing Labs', 'IN', 'refusing.example', 'user', ?, ?)",
                  ("2026-12-01T00:00:00Z", "2026-12-01T00:00:00Z"))
    base = fixture_fetcher(env.paths.home)
    real = base.transport

    def transport(method, url, headers):
        if "refusing.example" in url:
            return 403, {"content-type": "text/plain"}, b"forbidden"
        return real(method, url, headers)

    base.transport = transport
    out = schedules.create(env.db, params, name="Keep going", keep_going=5000, run_now=True)
    w = worker(env, fetcher=base)
    drain(env, w)
    tries = lambda: env.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE employer_id='emp_refuses'")
    assert env.db.scalar("SELECT state FROM search_tasks WHERE employer_id='emp_refuses'") == "failed"
    env.clock.advance(minutes=3)
    schedules.tick(env.db)
    drain(env, w)
    assert tries() == 1 and env.db.scalar("SELECT COUNT(*) FROM runs WHERE schedule_id=?", (out["schedule"]["id"],)) == 2
