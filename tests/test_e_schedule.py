"""E. Time zones, DST, local weekends, unknown locations, sleep/wake, missed windows, overlap, cooldown, ceilings."""
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from reachdesk import batches
from reachdesk.scheduling import Planner, resolve_tz, window_status
from reachdesk.util import clock

SETTINGS = {"user_timezone": "Asia/Kolkata", "daily_cap": 10, "hourly_cap": 3, "min_spacing_minutes": 7,
            "employer_cooldown_days": 14, "work_hours_local": {"start": "09:30", "end": "16:30"}}


def test_india_to_sweden_across_dst():
    # Friday 26 March 2027 is CET (UTC+1); Monday 29 March 2027 is CEST (UTC+2): DST starts Sunday 28 March.
    now = datetime(2027, 3, 26, 9, 0, tzinfo=timezone.utc)
    p = Planner({**SETTINGS, "daily_cap": 1}, [], now=now)
    a = p.place(employer_id="e1", tz="Europe/Stockholm", tz_basis="job location", tz_certain=True, country="SE")
    b = p.place(employer_id="e2", tz="Europe/Stockholm", tz_basis="job location", tz_certain=True, country="SE")
    sto = ZoneInfo("Europe/Stockholm")
    assert a.scheduled_utc.astimezone(sto).date().isoformat() == "2027-03-26"
    assert a.window_end_utc == datetime(2027, 3, 26, 15, 30, tzinfo=timezone.utc)      # 16:30 CET
    assert b.scheduled_utc.astimezone(sto).date().isoformat() == "2027-03-29"          # skips the weekend
    assert b.scheduled_utc == datetime(2027, 3, 29, 7, 30, tzinfo=timezone.utc)        # 09:30 CEST
    assert b.window_end_utc == datetime(2027, 3, 29, 14, 30, tzinfo=timezone.utc)      # 16:30 CEST
    item = {"scheduled_utc": clock.iso(b.scheduled_utc), "window_start_utc": clock.iso(b.window_start_utc),
            "window_end_utc": clock.iso(b.window_end_utc)}
    assert window_status(datetime(2027, 3, 29, 15, 0, tzinfo=timezone.utc), item) == "missed"  # 17:00 local
    assert window_status(datetime(2027, 3, 29, 8, 0, tzinfo=timezone.utc), item) == "open"


def test_dubai_and_saudi_weekends():
    friday = datetime(2027, 1, 8, 4, 0, tzinfo=timezone.utc)   # Friday
    p = Planner(SETTINGS, [], now=friday)
    dxb = p.place(employer_id="e1", tz="Asia/Dubai", tz_basis="job location", tz_certain=True, country="AE")
    assert dxb.scheduled_utc.astimezone(ZoneInfo("Asia/Dubai")).weekday() == 4          # UAE works Fridays
    ksa = p.place(employer_id="e2", tz="Asia/Riyadh", tz_basis="job location", tz_certain=True, country="SA")
    assert ksa.scheduled_utc.astimezone(ZoneInfo("Asia/Riyadh")).weekday() == 6         # Fri/Sat weekend -> Sunday


def test_unknown_location_is_flagged():
    tz, basis, certain = resolve_tz({}, {"locations": "[]", "primary_country": None}, "Asia/Kolkata")
    assert tz == "Asia/Kolkata" and not certain and "unknown" in basis
    tz, basis, certain = resolve_tz({}, {"locations": "[]", "primary_country": "US"}, "Asia/Kolkata")
    assert not certain and "uncertain" in basis


def test_sleeping_laptop_no_catch_up_burst(env):
    env.discover()
    ds = env.drafts()[:4]
    v, _ = env.freeze_approve([d["id"] for d in ds])
    env.clock.advance(hours=3)                           # laptop slept through the first slots
    w = env.worker()
    out = env.run_sender(w, 120, step=1)
    times = [clock.parse_iso(r["dispatched_at"]) for r in env.db.all(
        "SELECT dispatched_at FROM send_attempts ORDER BY dispatched_at")]
    assert len(times) >= 3
    gaps = [(b - a).total_seconds() / 60 for a, b in zip(times, times[1:])]
    assert all(g >= 7 for g in gaps), gaps                # spacing holds after wake-up
    hours = {}
    for t in times:
        hours.setdefault(t.replace(minute=0), 0)
    for t in times:
        assert sum(1 for u in times if abs((u - t).total_seconds()) < 3600) <= 3 + 1


def test_missed_window_goes_to_review(env):
    env.discover()
    d = env.drafts()[0]
    v, _ = env.freeze_approve([d["id"]])
    env.clock.advance(days=1)
    env.worker().tick()
    it = env.db.one("SELECT * FROM batch_items WHERE id=?", (v["items"][0]["id"],))
    assert it["state"] == "missed_needs_review"
    assert env.db.scalar("SELECT COUNT(*) FROM sim_outbox") == 0
    assert env.db.one("SELECT state FROM drafts WHERE id=?", (d["id"],))["state"] == "review"


def test_overlapping_batches_respect_ceilings(env):
    env.db.set_setting("daily_cap", 4)
    env.db.set_setting("hourly_cap", 2)
    env.discover()
    ds = env.drafts()
    v1, _ = env.freeze_approve([d["id"] for d in ds[:4]])
    v2, _ = env.freeze_approve([d["id"] for d in ds[4:8]])
    env.run_sender(env.worker(), 60 * 24 * 3)
    rows = env.db.all("SELECT dispatched_at FROM send_attempts WHERE state='accepted' ORDER BY dispatched_at")
    ts = [clock.parse_iso(r["dispatched_at"]) for r in rows]
    ist = ZoneInfo("Asia/Kolkata")
    per_day = {}
    for t in ts:
        per_day[t.astimezone(ist).date()] = per_day.get(t.astimezone(ist).date(), 0) + 1
    assert max(per_day.values()) <= 4
    for t in ts:
        assert sum(1 for u in ts if t - timedelta(minutes=60) < u <= t) <= 2


def test_company_cooldown_blocks_second_contact(env):
    env.discover()
    d = next(x for x in env.drafts() if env.db.one("SELECT email FROM contacts WHERE id=?", (x["contact_id"],))["email"]
             == "asha.rao@payments.example")
    env.freeze_approve([d["id"]])
    env.run_sender(env.worker(), 600)
    # A second person at the same employer appears later; they must wait for the cooldown.
    emp = env.db.one("SELECT employer_id FROM contacts WHERE id=?", (d["contact_id"],))["employer_id"]
    other = env.db.one("SELECT id FROM contacts WHERE employer_id=? AND id<>? AND email IS NOT NULL", (emp, d["contact_id"]))
    if other is None:
        from reachdesk.discovery import store
        from reachdesk.discovery.contacts import FoundAddress
        found = FoundAddress(address="lead.engineer@payments.example", method="visible_text",
                             excerpt="Questions? Contact lead.engineer@payments.example", purpose="role_enquiry",
                             state="published", kind="person", person_name="Lead Engineer")
        with env.db.tx() as c:
            res = store.store_found_address(c, env.keys, employer_id=emp, employer_domain="payments.example", job_id=d["job_id"],
                                            found=found, source_id=None, source_url="https://payments.example/careers/1000",
                                            basis_text="Questions? Contact lead.engineer@payments.example",
                                            content_sha256="0" * 64, relation="recruiter_function")
        other = {"id": res["contact_id"]}
    from reachdesk import services
    nd = services.generate_draft(env.db, other["id"], d["job_id"])
    p = batches.plan(env.db, env.keys, [nd["id"]], "simulation")
    assert not p["included"]
    assert "employer_cooldown" in {r["code"] for r in p["excluded"][0]["reasons"]}


def test_daily_ceiling(env):
    env.db.set_setting("daily_cap", 3)
    env.discover()
    ds = env.drafts()[:6]
    v, _ = env.freeze_approve([d["id"] for d in ds])
    ist = ZoneInfo("Asia/Kolkata")
    days = {}
    for it in v["items"]:
        t = clock.parse_iso(env.db.one("SELECT scheduled_utc FROM batch_items WHERE id=?", (it["id"],))["scheduled_utc"])
        days[t.astimezone(ist).date()] = days.get(t.astimezone(ist).date(), 0) + 1
    assert max(days.values()) <= 3
    env.run_sender(env.worker(), 60 * 24 * 4)
    sent = env.db.all("SELECT dispatched_at FROM send_attempts")
    per = {}
    for s in sent:
        dte = clock.parse_iso(s["dispatched_at"]).astimezone(ist).date()
        per[dte] = per.get(dte, 0) + 1
    assert max(per.values()) <= 3
