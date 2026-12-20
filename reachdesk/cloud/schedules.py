"""Saved Find people searches and their schedules.

* "Run once" saves the search and queues one run. "Run now and repeat" also sets the next due time.
* The timer tick turns a due schedule into exactly one queued run: the occurrence is keyed by (schedule, due time)
  under a unique constraint, so duplicate timer events, two browser tabs and retries claim the same occurrence.
* One active run per schedule. Missed intervals (the VM was down) collapse into at most one catch-up run.
* Pause, resume, "stop after this run" and cancel are stored in the database, so they survive restarts.
* Searching never drafts, freezes, approves or sends anything. Job search stays independent and off by default.
"""
from __future__ import annotations

import os
from datetime import datetime, timedelta

from ..db import Database
from ..people.search import SCHEDULE_LIMITS, SearchError, create_run, normalize_params
from ..util import clock
from ..util.text import jdumps, jloads, random_id

DEFAULT_INTERVAL_MINUTES = 360            # every six hours: an editable starting point
MIN_INTERVAL_MINUTES = 30
MAX_INTERVAL_MINUTES = 7 * 24 * 60
CATCH_UP_GRACE = timedelta(minutes=10)
ACTIVE_RUN_STATES = ("queued", "running", "paused", "waiting")


class ScheduleError(ValueError):
    pass


def is_fixture_home(db: Database) -> bool:
    try:
        return bool(db.scalar("SELECT value FROM meta WHERE key IN ('fixture_home','demo_prepared') AND value='1' LIMIT 1"))
    except Exception:
        return False


def min_interval_minutes(db: Database) -> int:
    """Fixture homes (tests and the hosted proof run) may use a one-minute interval; a real data folder never can."""
    if os.environ.get("REACHDESK_FAST_SCHEDULES") == "1" and is_fixture_home(db):
        return 1
    return MIN_INTERVAL_MINUTES


def _interval(db: Database, minutes) -> int:
    if minutes is None:
        return DEFAULT_INTERVAL_MINUTES
    if isinstance(minutes, bool) or not isinstance(minutes, int):
        raise ScheduleError("interval must be a whole number of minutes")
    lo = min_interval_minutes(db)
    if not lo <= minutes <= MAX_INTERVAL_MINUTES:
        raise ScheduleError(f"interval must be between {lo} minutes and {MAX_INTERVAL_MINUTES // 1440} days")
    return minutes


def _params(db: Database, raw: dict) -> dict:
    try:
        p = normalize_params(raw, db)
    except SearchError as exc:
        raise ScheduleError(str(exc)) from exc
    if p.get("include_jobs"):
        raise ScheduleError("saved searches find people; job search stays separate (turn it on under Job search)")
    # A schedule always carries its limits, so the workload is known before it repeats.
    p["limits"] = {**SCHEDULE_LIMITS, **(p.get("limits") or {})}
    return p


def active_run(c, schedule_id: str) -> dict | None:
    return c.execute(f"SELECT id, status FROM runs WHERE schedule_id=? AND status IN ({','.join('?' * len(ACTIVE_RUN_STATES))}) "
                     "ORDER BY queued_at DESC LIMIT 1", (schedule_id, *ACTIVE_RUN_STATES)).fetchone()


def _start_run(c, db: Database, s: dict, slot: datetime, kind: str) -> str | None:
    """Create the run and its occurrence together. Returns None when the occurrence already exists."""
    slot_iso = clock.iso(slot)
    if c.execute("SELECT 1 FROM schedule_occurrences WHERE schedule_id=? AND scheduled_for_utc=?",
                 (s["id"], slot_iso)).fetchone():
        return None
    p = jloads(s["params"], {})
    p["search_version"] = int(s["search_version"])
    rid = create_run(c, db, p, search_id=s["id"], schedule_id=s["id"], scheduled_for=slot_iso)
    c.execute("INSERT INTO schedule_occurrences(id, schedule_id, scheduled_for_utc, kind, run_id, created_at) "
              "VALUES(?,?,?,?,?,?)", (random_id("occ"), s["id"], slot_iso, kind, rid, clock.now_iso()))
    c.execute("UPDATE search_schedules SET last_run_id=?, updated_at=? WHERE id=?", (rid, clock.now_iso(), s["id"]))
    return rid


# ------------------------------------------------------------------------------------------------ owner actions
def create(db: Database, raw_params: dict, *, name: str | None = None, repeat: bool = False,
           interval_minutes: int | None = None, run_now: bool = True, actor: str = "user") -> dict:
    p = _params(db, raw_params)
    minutes = _interval(db, interval_minutes)
    now = clock.now()
    sid = random_id("sch")
    label = (name or p.get("name") or "").strip()[:80] or _default_name(p)
    with db.tx() as c:
        c.execute("INSERT INTO search_schedules(id, name, search_version, params, repeat, interval_minutes, state, "
                  "next_due_at, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                  (sid, label, 1, jdumps(p), 1 if repeat else 0, minutes, "active",
                   clock.iso(now + timedelta(minutes=minutes)) if repeat else None, clock.now_iso(), clock.now_iso()))
        rid = None
        if run_now:
            s = c.execute("SELECT * FROM search_schedules WHERE id=?", (sid,)).fetchone()
            rid = _start_run(c, db, s, now, "manual")
    db.audit(actor, "schedule.created", "schedule", sid, {"repeat": bool(repeat), "interval_minutes": minutes,
                                                         "run_now": bool(run_now), "views": p["views"]})
    return {"schedule": get(db, sid), "run_id": rid}


def _default_name(p: dict) -> str:
    views = {"india": "India", "overseas": "Overseas", "remote": "Remote from India"}
    v = " + ".join(views[x] for x in p["views"] if x in views)
    cc = ", ".join(p["countries"][:4]) + ("…" if len(p["countries"]) > 4 else "") if p["countries"] else "all countries"
    return f"{v} · {cc}"[:80]


def update(db: Database, schedule_id: str, *, params: dict | None = None, name: str | None = None,
           repeat: bool | None = None, interval_minutes: int | None = None, actor: str = "user") -> dict:
    with db.tx() as c:
        s = c.execute("SELECT * FROM search_schedules WHERE id=?", (schedule_id,)).fetchone()
        if not s:
            raise ScheduleError("unknown saved search")
        if s["state"] == "cancelled":
            raise ScheduleError("this saved search was cancelled; save a new one")
        sets: dict = {"updated_at": clock.now_iso()}
        if params is not None:
            sets["params"] = jdumps(_params(db, params))
            sets["search_version"] = int(s["search_version"]) + 1   # past runs keep the filters they used
        if name is not None:
            sets["name"] = name.strip()[:80] or s["name"]
        minutes = _interval(db, interval_minutes) if interval_minutes is not None else int(s["interval_minutes"])
        if interval_minutes is not None:
            sets["interval_minutes"] = minutes
        rep = bool(s["repeat"]) if repeat is None else bool(repeat)
        sets["repeat"] = 1 if rep else 0
        if not rep:
            sets["next_due_at"] = None
        elif not s["next_due_at"] or interval_minutes is not None or repeat:
            sets["next_due_at"] = clock.iso(clock.now() + timedelta(minutes=minutes))
        c.execute(f"UPDATE search_schedules SET {', '.join(k + '=?' for k in sets)} WHERE id=?",
                  [*sets.values(), schedule_id])
    db.audit(actor, "schedule.updated", "schedule", schedule_id, {k: v for k, v in sets.items() if k != "params"})
    return get(db, schedule_id)


def run_now(db: Database, schedule_id: str, actor: str = "user") -> dict:
    """Queue a run now. A second tap (or a second tab) while one is active gets the active run back."""
    now = clock.now()
    with db.tx() as c:
        s = c.execute("SELECT * FROM search_schedules WHERE id=?", (schedule_id,)).fetchone()
        if not s:
            raise ScheduleError("unknown saved search")
        if s["state"] == "cancelled":
            raise ScheduleError("this saved search was cancelled; save a new one")
        act = active_run(c, schedule_id)
        if act:
            return {"run_id": act["id"], "already_running": True, "status": act["status"]}
        rid = _start_run(c, db, s, now, "manual")
        if rid is None:   # same second, same schedule: the occurrence exists already
            row = c.execute("SELECT run_id FROM schedule_occurrences WHERE schedule_id=? AND scheduled_for_utc=?",
                            (schedule_id, clock.iso(now))).fetchone()
            return {"run_id": row["run_id"], "already_running": True, "status": "queued"}
        if s["repeat"] and s["state"] == "active":
            c.execute("UPDATE search_schedules SET next_due_at=? WHERE id=?",
                      (clock.iso(now + timedelta(minutes=int(s["interval_minutes"]))), schedule_id))
    db.audit(actor, "schedule.run_now", "schedule", schedule_id, {"run_id": rid})
    return {"run_id": rid, "already_running": False, "status": "queued"}


def pause(db: Database, schedule_id: str, reason: str = "paused by you", actor: str = "user") -> dict:
    with db.tx() as c:
        s = _require(c, schedule_id)
        if s["state"] != "cancelled":
            c.execute("UPDATE search_schedules SET state='paused', paused_reason=?, updated_at=? WHERE id=?",
                      (reason[:200], clock.now_iso(), schedule_id))
        act = active_run(c, schedule_id)
        if act:
            c.execute("UPDATE runs SET pause_requested=1 WHERE id=?", (act["id"],))
    db.audit(actor, "schedule.paused", "schedule", schedule_id, {"reason": reason})
    return get(db, schedule_id)


def resume(db: Database, schedule_id: str, actor: str = "user") -> dict:
    with db.tx() as c:
        s = _require(c, schedule_id)
        if s["state"] == "cancelled":
            raise ScheduleError("this saved search was cancelled; save a new one")
        sets = {"state": "active", "paused_reason": None, "stop_after_current": 0, "updated_at": clock.now_iso()}
        if s["repeat"] and not s["next_due_at"]:
            sets["next_due_at"] = clock.iso(clock.now() + timedelta(minutes=int(s["interval_minutes"])))
        c.execute(f"UPDATE search_schedules SET {', '.join(k + '=?' for k in sets)} WHERE id=?", [*sets.values(), schedule_id])
        act = active_run(c, schedule_id)
        if act:
            c.execute("UPDATE runs SET pause_requested=0, status=CASE WHEN status='paused' THEN 'queued' ELSE status END "
                      "WHERE id=?", (act["id"],))
    db.audit(actor, "schedule.resumed", "schedule", schedule_id, None)
    return get(db, schedule_id)


def stop_after_current(db: Database, schedule_id: str, actor: str = "user") -> dict:
    with db.tx() as c:
        s = _require(c, schedule_id)
        if active_run(c, schedule_id):
            c.execute("UPDATE search_schedules SET stop_after_current=1, updated_at=? WHERE id=?", (clock.now_iso(), schedule_id))
        elif s["state"] == "active":
            c.execute("UPDATE search_schedules SET state='paused', paused_reason='stopped by you', updated_at=? WHERE id=?",
                      (clock.now_iso(), schedule_id))
    db.audit(actor, "schedule.stop_after_current", "schedule", schedule_id, None)
    return get(db, schedule_id)


def cancel(db: Database, schedule_id: str, actor: str = "user") -> dict:
    """No further runs. A run in progress stops at its next task; a run waiting in the queue is cancelled now."""
    now = clock.now_iso()
    with db.tx() as c:
        _require(c, schedule_id)
        c.execute("UPDATE search_schedules SET state='cancelled', next_due_at=NULL, stop_after_current=0, updated_at=? "
                  "WHERE id=?", (now, schedule_id))
        act = active_run(c, schedule_id)
        if act:
            run = c.execute("SELECT * FROM runs WHERE id=?", (act["id"],)).fetchone()
            leased = run["lease_owner"] and clock.parse_iso(run["lease_expires_at"]) and \
                clock.parse_iso(run["lease_expires_at"]) > clock.now()
            if leased:
                c.execute("UPDATE runs SET cancel_requested=1, pause_requested=0 WHERE id=?", (run["id"],))
            else:
                c.execute("UPDATE search_tasks SET state='cancelled', finished_at=?, result=? WHERE run_id=? AND state IN "
                          "('queued','running')", (now, jdumps({"reason": "search cancelled by you"}), run["id"]))
                c.execute("UPDATE runs SET status='cancelled', cancel_requested=1, finished_at=?, outcome='cancelled', "
                          "report='Cancelled by you before it ran further.' WHERE id=?", (now, run["id"]))
    db.audit(actor, "schedule.cancelled", "schedule", schedule_id, None)
    return get(db, schedule_id)


def _require(c, schedule_id: str) -> dict:
    s = c.execute("SELECT * FROM search_schedules WHERE id=?", (schedule_id,)).fetchone()
    if not s:
        raise ScheduleError("unknown saved search")
    return s


# ------------------------------------------------------------------------------------------------ timer
def tick(db: Database, now: datetime | None = None) -> dict:
    """Turn due schedules into queued runs. Safe to call from any number of timers at once."""
    now = now or clock.now()
    created, waiting = [], []
    paused_all = (db.get_control("pause_discovery") or {}).get("value") == "1"
    if not paused_all:
        with db.tx() as c:
            rows = c.execute("SELECT * FROM search_schedules WHERE state='active' AND repeat=1 AND next_due_at IS NOT NULL "
                             "AND next_due_at <= ? ORDER BY next_due_at", (clock.iso(now),)).fetchall()
            for s in rows:
                if active_run(c, s["id"]):
                    waiting.append(s["id"])     # one active run per schedule; this slot is coalesced
                    continue
                due = clock.parse_iso(s["next_due_at"])
                interval = timedelta(minutes=int(s["interval_minutes"]))
                missed = int((now - due) / interval) if now > due else 0
                slot = due + missed * interval
                kind = "scheduled" if missed == 0 and now - due <= CATCH_UP_GRACE else "catch_up"
                rid = _start_run(c, db, s, slot, kind)
                c.execute("UPDATE search_schedules SET next_due_at=?, updated_at=? WHERE id=?",
                          (clock.iso(slot + interval), clock.now_iso(), s["id"]))
                if rid:
                    created.append({"schedule_id": s["id"], "run_id": rid, "scheduled_for": clock.iso(slot), "kind": kind})
    for x in created:
        db.audit("scheduler", "schedule.occurrence", "run", x["run_id"], x)
    return {"created": created, "coalesced": waiting, "discovery_paused": paused_all,
            "reconciled": reconcile_stale(db, now)}


def reconcile_stale(db: Database, now: datetime | None = None) -> dict:
    """After a crash or a reboot: give runs whose worker stopped renewing its lease back to the queue, and return
    their half-done tasks to 'queued'. Discovery work is safe to repeat; sending is handled by the sender itself."""
    from . import RUN_LEASE_SECONDS

    now = now or clock.now()
    out = {"runs_requeued": 0, "tasks_requeued": 0, "runs_failed": 0}
    with db.tx() as c:
        stale = c.execute("SELECT id, attempts, lease_owner, heartbeat_at FROM runs WHERE kind='people' AND status='running' "
                          "AND ((lease_owner IS NOT NULL AND lease_expires_at < ?) OR (lease_owner IS NULL AND "
                          "COALESCE(heartbeat_at, started_at) < ?))",
                          (clock.iso(now), clock.iso(now - timedelta(seconds=2 * RUN_LEASE_SECONDS)))).fetchall()
        for r in stale:
            if int(r["attempts"] or 0) >= 8:
                c.execute("UPDATE runs SET status='failed', finished_at=?, lease_owner=NULL, outcome='failed', "
                          "report='Stopped: the worker was interrupted repeatedly on this run.' WHERE id=?",
                          (clock.iso(now), r["id"]))
                out["runs_failed"] += 1
                continue
            c.execute("UPDATE runs SET status='queued', lease_owner=NULL, lease_expires_at=NULL WHERE id=?", (r["id"],))
            out["runs_requeued"] += 1
        # Tasks left 'running' by a worker that no longer holds the run (or a desktop process that stopped beating).
        cur = c.execute("UPDATE search_tasks SET state='queued', claimed_by=NULL WHERE state='running' AND run_id IN "
                        "(SELECT id FROM runs WHERE status<>'running' OR (lease_owner IS NOT NULL AND lease_expires_at < ?) "
                        "OR (lease_owner IS NULL AND COALESCE(heartbeat_at, started_at) < ?))",
                        (clock.iso(now), clock.iso(now - timedelta(seconds=2 * RUN_LEASE_SECONDS))))
        out["tasks_requeued"] = cur.rowcount
    if any(out.values()):
        db.audit("scheduler", "runs.reconciled", None, None, out)
    return out


# ------------------------------------------------------------------------------------------------ reading
def get(db: Database, schedule_id: str) -> dict:
    s = db.one("SELECT * FROM search_schedules WHERE id=?", (schedule_id,))
    if not s:
        raise ScheduleError("unknown saved search")
    return _decorate(db, s)


def _decorate(db: Database, s: dict) -> dict:
    s = dict(s)
    s["params"] = jloads(s["params"], {})
    s["last_result"] = jloads(s["last_result"], {})
    s["repeat"] = bool(s["repeat"])
    s["stop_after_current"] = bool(s["stop_after_current"])
    act = db.one(f"SELECT id, status, queued_at, heartbeat_at, lease_expires_at, pause_requested, cancel_requested FROM runs "
                 f"WHERE schedule_id=? AND status IN ({','.join('?' * len(ACTIVE_RUN_STATES))}) ORDER BY queued_at DESC LIMIT 1",
                 (s["id"], *ACTIVE_RUN_STATES))
    if act:
        prog = db.one("SELECT SUM(CASE WHEN state NOT IN ('queued','running') THEN 1 ELSE 0 END) AS done, COUNT(*) AS total "
                      "FROM search_tasks WHERE run_id=?", (act["id"],)) or {}
        act["progress"] = {"done": prog.get("done") or 0, "total": prog.get("total") or 0}
    s["active_run"] = act
    s["recent_runs"] = db.all("SELECT r.id, r.status, r.outcome, r.queued_at, r.finished_at, r.scheduled_for_utc, o.kind "
                              "FROM runs r LEFT JOIN schedule_occurrences o ON o.run_id=r.id WHERE r.schedule_id=? "
                              "ORDER BY r.queued_at DESC LIMIT 8", (s["id"],))
    s["overdue"] = bool(s["state"] == "active" and s["repeat"] and s["next_due_at"] and
                        clock.parse_iso(s["next_due_at"]) < clock.now() - timedelta(minutes=10))
    return s


def list_all(db: Database, include_cancelled: bool = False) -> list[dict]:
    rows = db.all("SELECT * FROM search_schedules " + ("" if include_cancelled else "WHERE state<>'cancelled' ") +
                  "ORDER BY CASE state WHEN 'active' THEN 0 WHEN 'paused' THEN 1 ELSE 2 END, updated_at DESC")
    return [_decorate(db, s) for s in rows]
