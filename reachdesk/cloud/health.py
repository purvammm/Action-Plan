"""Service heartbeats and the health snapshot the dashboard shows.

Status is computed when the page loads, from timestamps, never from a stored "running" flag: a worker that died
cannot leave a green "Running" behind.
"""
from __future__ import annotations

import os
import shutil
import socket
import sqlite3
from datetime import timedelta

from .. import __version__
from ..db import Database
from ..util import clock
from ..util.text import jdumps, jloads
from . import HEARTBEAT_STALE_SECONDS

# Expected beat interval per service, and when to call it overdue.
SERVICES = {"web": 120, "discovery": HEARTBEAT_STALE_SECONDS, "sender": HEARTBEAT_STALE_SECONDS,
            "tick": HEARTBEAT_STALE_SECONDS, "backup": 26 * 3600}
SQLITE_FIXED = (3, 51, 3)
SQLITE_BACKPORTS = {(3, 50): 7, (3, 44): 6}


def instance_id(service: str) -> str:
    return f"{service}-{socket.gethostname()}-{os.getpid()}"


def beat(db: Database, service: str, instance: str, detail: dict | None = None) -> None:
    now = clock.now_iso()
    db.execute("INSERT INTO service_heartbeats(service, instance, started_at, heartbeat_at, version, detail) "
               "VALUES(?,?,?,?,?,?) ON CONFLICT(service) DO UPDATE SET heartbeat_at=excluded.heartbeat_at, "
               "version=excluded.version, detail=excluded.detail, started_at=CASE WHEN service_heartbeats.instance="
               "excluded.instance THEN service_heartbeats.started_at ELSE excluded.started_at END, instance=excluded.instance",
               (service, instance, now, now, __version__, jdumps(detail or {})))


def sqlite_status(version: str | None = None) -> dict:
    v = version or sqlite3.sqlite_version
    try:
        t = tuple(int(x) for x in v.split(".")[:3])
    except ValueError:
        t = (0, 0, 0)
    fixed = t >= SQLITE_FIXED or (t[:2] in SQLITE_BACKPORTS and t[2] >= SQLITE_BACKPORTS[t[:2]])
    return {"version": v, "wal_reset_fixed": fixed,
            "note": ("includes the WAL-reset fix" if fixed else
                     f"SQLite {v} predates the WAL-reset fix (3.51.3, or the 3.50.7 and 3.44.6 backports). Use the "
                     "bundled Python the installer sets up (docs/CLOUD.md).")}


def _age(iso: str | None) -> float | None:
    t = clock.parse_iso(iso)
    return (clock.now() - t).total_seconds() if t else None


# Warnings about the server's own services. The desktop app has none of these services (it runs searches itself
# and starts the sender on request), so it never shows them.
SERVER_ONLY = {"worker_offline", "queue_slow", "timer_offline", "sender_offline", "backup_stale", "backup_local_only",
               "sqlite_old"}


def snapshot(db: Database, home=None, gmail_enabled: bool | None = None, cloud: bool | None = None) -> dict:
    if cloud is None:
        cloud = os.environ.get("REACHDESK_MODE") == "cloud"
    now = clock.now()
    beats = {r["service"]: r for r in db.all("SELECT * FROM service_heartbeats")}
    services = {}
    for name, stale_after in SERVICES.items():
        b = beats.get(name)
        age = _age(b["heartbeat_at"]) if b else None
        services[name] = {"heartbeat_at": b["heartbeat_at"] if b else None, "age_seconds": age,
                          "status": "never" if b is None else ("ok" if age is not None and age <= stale_after else "stale"),
                          "detail": jloads(b["detail"], {}) if b else {}, "version": b["version"] if b else None}
    lease = db.one("SELECT * FROM worker_lease WHERE id=1") or {}
    sender_alive = bool(lease.get("expires_at") and clock.parse_iso(lease["expires_at"]) > now)
    active = db.all("SELECT r.id, r.status, r.queued_at, r.heartbeat_at, r.next_eligible_at, r.pause_requested, "
                    "s.name AS schedule FROM runs r LEFT JOIN search_schedules s ON s.id=r.schedule_id WHERE r.kind='people' "
                    "AND r.status IN ('queued','running','waiting','paused') ORDER BY r.queued_at")
    queued = [r for r in active if r["status"] in ("queued", "running", "waiting") and not r["pause_requested"]]
    oldest = min((clock.parse_iso(r["queued_at"]) for r in queued if r["queued_at"]), default=None)
    last_done = db.one("SELECT id, status, outcome, finished_at, schedule_id FROM runs WHERE kind='people' AND status IN "
                       "('finished','partial') ORDER BY finished_at DESC LIMIT 1")
    nxt = db.one("SELECT id, name, next_due_at FROM search_schedules WHERE state='active' AND repeat=1 AND next_due_at "
                 "IS NOT NULL ORDER BY next_due_at LIMIT 1")
    disc = services["discovery"]
    warnings = []
    if queued and disc["status"] != "ok":
        since = disc["heartbeat_at"] or "never started"
        warnings.append({"code": "worker_offline",
                         "message": f"Discovery worker offline (last heartbeat {since}); {len(queued)} search(es) waiting."})
    if oldest and (now - oldest) > timedelta(minutes=30) and disc["status"] == "ok":
        warnings.append({"code": "queue_slow", "message": "A search has waited more than 30 minutes in the queue."})
    if nxt and clock.parse_iso(nxt["next_due_at"]) < now - timedelta(minutes=10) and services["tick"]["status"] != "ok":
        warnings.append({"code": "timer_offline", "message": "The schedule timer has not run; saved searches are overdue."})
    paused_disc = (db.get_control("pause_discovery") or {}).get("value") == "1"
    if paused_disc:
        warnings.append({"code": "discovery_paused", "message": "All discovery is paused (Settings → Pause searches)."})
    out = {"computed_at": clock.iso(now), "version": __version__, "services": services,
           "discovery": {"active_runs": active, "queue_age_seconds": (now - oldest).total_seconds() if oldest else None,
                         "last_completed": last_done, "next_run": nxt, "paused": paused_disc,
                         "running": disc["status"] == "ok" and any(r["status"] == "running" for r in active)},
           "sending": {"paused": db.is_paused()[0], "pause_reason": db.is_paused()[1], "sender_running": sender_alive,
                       "sender_heartbeat_at": lease.get("heartbeat_at"), "mode": lease.get("mode"),
                       "next_due_at": lease.get("next_due_at"),
                       "live_mode": (db.get_control("live_mode") or {}).get("value") == "1",
                       "unknown_check_sent": db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='unknown_check_sent'")},
           "sqlite": sqlite_status(), "warnings": warnings}
    if not sender_alive:
        warnings.append({"code": "sender_offline", "message": "The sender is not running: nothing can be dispatched."})
    acct = db.get_control("gmail_account") or {}
    health = db.get_control("gmail_health") or {}
    out["gmail"] = {"account": acct.get("value") or None, "connected_at": acct.get("updated_at"),
                    "health": health.get("value"), "health_detail": health.get("reason"),
                    "checked_at": health.get("updated_at"), "enabled_on_server": gmail_enabled}
    try:
        from ..connectors import status_all

        out["providers"] = [{k: c.get(k) for k in ("id", "label", "status", "detail", "last_checked_at")} for c in status_all(db)]
    except Exception:  # pragma: no cover - a connector table problem must not hide the rest of the health page
        out["providers"] = []
    if home is not None:
        try:
            du = shutil.disk_usage(str(home))
            out["storage"] = {"free_bytes": du.free, "total_bytes": du.total, "db_bytes": db.path.stat().st_size,
                              "wal_bytes": db.wal_bytes(), "low": du.free < 1024 ** 3}
            if du.free < 1024 ** 3:
                warnings.append({"code": "disk_low", "message": "Less than 1 GB free on the data volume."})
        except OSError as exc:
            out["storage"] = {"error": str(exc)}
            warnings.append({"code": "storage", "message": f"Data volume not readable: {exc}"})
    last = db.one("SELECT * FROM backup_log WHERE kind='dr' AND status='ok' ORDER BY finished_at DESC LIMIT 1")
    failed = db.one("SELECT * FROM backup_log WHERE kind='dr' ORDER BY started_at DESC LIMIT 1")
    age = _age(last["finished_at"]) if last else None
    out["backup"] = {"last_ok_at": last["finished_at"] if last else None, "age_hours": round(age / 3600, 1) if age else None,
                     "uploaded_at": last["uploaded_at"] if last else None, "verified_at": last["verified_at"] if last else None,
                     "bytes": last["bytes"] if last else None, "last_attempt": failed["status"] if failed else None,
                     "last_error": failed["error"] if failed and failed["status"] != "ok" else None,
                     "stale": age is None or age > 26 * 3600}
    if out["backup"]["stale"]:
        warnings.append({"code": "backup_stale", "message": "No verified backup in the last 26 hours."})
    if last and not last["uploaded_at"]:
        warnings.append({"code": "backup_local_only", "message": "The latest backup is only on this server (no off-VM copy)."})
    lock = jloads(db.scalar("SELECT value FROM meta WHERE key='restore_lockdown'"), None)
    if lock:
        warnings.append({"code": "restore_lockdown", "message": "Restored from a backup: review the gap before live sending."})
        out["restore_lockdown"] = lock
    if not out["sqlite"]["wal_reset_fixed"]:
        warnings.append({"code": "sqlite_old", "message": out["sqlite"]["note"]})
    out["mode"] = "cloud" if cloud else "local"
    if not cloud:
        warnings[:] = [w for w in warnings if w["code"] not in SERVER_ONLY]
    return out
