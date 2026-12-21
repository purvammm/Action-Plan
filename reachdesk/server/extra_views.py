"""Routes shared by the desktop app and cloud mode: saved searches and schedules, the activity summary, record
lists behind every count, the sent-message history and health. None of them accepts a recipient address."""
from __future__ import annotations

from ..cloud import activity, health, schedules
from ..util import clock
from ..util.text import jloads


def register(app) -> None:
    db = app.db
    R = app.route

    def err(status, msg):
        from .app import ApiError
        return ApiError(status, msg)

    def guard(fn):
        try:
            return fn()
        except schedules.ScheduleError as exc:
            raise err(400, str(exc))

    # ----------------------------------------------------------------------------- saved searches / schedules
    @R("GET", r"/api/schedules")
    def schedule_list(sess, m, q, b):
        return {"rows": schedules.list_all(db, include_cancelled=q.get("all") == "1"),
                "default_interval_minutes": schedules.DEFAULT_INTERVAL_MINUTES,
                "min_interval_minutes": schedules.min_interval_minutes(db),
                "keep_going": {"default_goal": schedules.KEEP_GOING_DEFAULT_GOAL, "max_goal": schedules.KEEP_GOING_MAX_GOAL,
                               "daily_requests": schedules.KEEP_GOING_DAILY_REQUESTS},
                "usable": activity.usable_people(db),
                "discovery_paused": (db.get_control("pause_discovery") or {}).get("value") == "1"}

    @R("POST", r"/api/schedules", {"params": ("dict", True), "name": "str", "repeat": "bool", "interval_minutes": "int",
                                   "run_now": "bool", "keep_going": "int"})
    def schedule_create(sess, m, q, b):
        out = guard(lambda: schedules.create(db, b["params"], name=b.get("name"), repeat=bool(b.get("repeat")),
                                             interval_minutes=b.get("interval_minutes"),
                                             run_now=b.get("run_now", True) is not False, keep_going=b.get("keep_going")))
        if out.get("run_id"):
            app.on_run_queued(out["run_id"])
        return {**out, "note": "Saved. The search runs on the server; nothing is drafted or sent by it."}

    @R("POST", r"/api/schedules/(?P<id>sch_[0-9a-f]+)", {"params": "dict", "name": "str", "repeat": "bool",
                                                        "interval_minutes": "int", "keep_going": "int"})
    def schedule_update(sess, m, q, b):
        return guard(lambda: schedules.update(db, m["id"], params=b.get("params"), name=b.get("name"),
                                              repeat=b.get("repeat"), interval_minutes=b.get("interval_minutes"),
                                              keep_going=b.get("keep_going")))

    @R("POST", r"/api/schedules/(?P<id>sch_[0-9a-f]+)/(?P<action>run_now|pause|resume|stop_after|cancel)", {})
    def schedule_action(sess, m, q, b):
        a, sid = m["action"], m["id"]
        if a == "run_now":
            out = guard(lambda: schedules.run_now(db, sid))
            if not out.get("already_running"):
                app.on_run_queued(out["run_id"])
            return out
        fn = {"pause": schedules.pause, "resume": schedules.resume, "stop_after": schedules.stop_after_current,
              "cancel": schedules.cancel}[a]
        out = guard(lambda: fn(db, sid))
        if a == "resume" and out.get("active_run"):
            app.on_run_queued(out["active_run"]["id"])
        return out

    @R("POST", r"/api/controls/pause_discovery", {"on": ("bool", True)})
    def pause_discovery(sess, m, q, b):
        db.set_control("pause_discovery", "1" if b["on"] else "0",
                       "searches paused by you" if b["on"] else "searches resumed by you", "user")
        return {"discovery_paused": b["on"],
                "note": "Searches stop between tasks and start no new runs. Sending is controlled separately."}

    @R("GET", r"/api/runs/(?P<id>run_[0-9a-f]+)")
    def run_detail(sess, m, q, b):
        r = db.one("SELECT r.*, s.name AS schedule FROM runs r LEFT JOIN search_schedules s ON s.id=r.schedule_id "
                   "WHERE r.id=?", (m["id"],))
        if not r:
            raise err(404, "not found")
        r["params"] = jloads(r["params"], {})
        r["counts"] = jloads(r["counts"], {})
        r["outcome_detail"] = jloads(r["outcome_detail"], {})
        r["people"] = db.all("SELECT rp.relation, rp.at, c.id AS contact_id, COALESCE(c.name, c.label) AS name, c.title, "
                             "c.kind, c.email_class, e.name AS company FROM run_people rp JOIN contacts c ON c.id=rp.contact_id "
                             "JOIN employers e ON e.id=c.employer_id WHERE rp.run_id=? ORDER BY rp.relation, e.name, c.name "
                             "LIMIT 1000", (m["id"],))
        r["tasks"] = db.all("SELECT kind, state, COUNT(*) AS n FROM search_tasks WHERE run_id=? GROUP BY 1,2 ORDER BY 1",
                            (m["id"],))
        r["problems"] = db.all("SELECT kind, target, state, result, finished_at FROM search_tasks WHERE run_id=? AND state IN "
                               "('failed') ORDER BY finished_at DESC LIMIT 50", (m["id"],))
        for p in r["problems"]:
            p["result"] = jloads(p["result"], {})
        for k in ("lease_owner", "pid"):
            r.pop(k, None)
        return r

    # ----------------------------------------------------------------------------- dashboard
    @R("GET", r"/api/activity")
    def activity_summary(sess, m, q, b):
        try:
            out = activity.summary(db, q.get("window") or "since_last_visit", q.get("from"), q.get("to"))
        except ValueError as exc:
            raise err(400, str(exc))
        out["health"] = health.snapshot(db, app.ctx.paths.home, getattr(app, "gmail_enabled", None),
                               cloud=getattr(app, "mode", None) == "cloud")
        cfg = getattr(app, "cfg", None)
        from pathlib import Path

        out["setup"] = {"saved_searches": db.scalar("SELECT COUNT(*) FROM search_schedules WHERE state<>'cancelled'"),
                        "reviewed_people": db.scalar("SELECT COUNT(*) FROM contacts WHERE purpose_approved=1") or
                        db.scalar("SELECT COUNT(*) FROM drafts"),
                        "recovery_key": bool(cfg and Path(cfg.backup_recipient).exists()),
                        "gmail_connected": bool((db.get_control("gmail_account") or {}).get("value"))}
        return out

    @R("POST", r"/api/activity/ack", {"until": ("str", True)})
    def activity_ack(sess, m, q, b):
        return activity.acknowledge(db, b["until"])

    @R("GET", r"/api/activity/records")
    def activity_records(sess, m, q, b):
        try:
            return activity.records(db, q.get("metric") or "", q.get("window") or "since_last_visit", q.get("from"),
                                    q.get("to"), page=int(q.get("page") or 1))
        except ValueError as exc:
            raise err(400, str(exc))

    @R("GET", r"/api/history")
    def history(sess, m, q, b):
        f = {k: q.get(k) for k in ("q", "state", "mode", "batch", "person", "company", "role", "country", "source", "search",
                                   "from", "to", "page") if q.get(k)}
        return activity.history(db, f)

    @R("GET", r"/api/history/(?P<id>item_[0-9a-f]+)")
    def history_item(sess, m, q, b):
        try:
            return activity.history_item(db, m["id"])
        except ValueError:
            raise err(404, "not found")

    @R("GET", r"/api/health")
    def health_view(sess, m, q, b):
        return health.snapshot(db, app.ctx.paths.home, getattr(app, "gmail_enabled", None),
                               cloud=getattr(app, "mode", None) == "cloud")

    @R("GET", r"/api/time")
    def server_time(sess, m, q, b):
        return {"now": clock.now_iso()}
