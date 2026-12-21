"""`reachdesk cloud …`: the server-side commands systemd runs, plus the console tools for setup and recovery.

Services (long-running): web (gunicorn), discovery, sender. Timers (one-shot): tick, backup.
Console: init, migrate, check, doctor, smoke, enroll-code, sessions, stop-sending, backup-key, restore,
import-laptop. Run them with sudo on the VM (see docs/RUNBOOK.md); none of them needs the web page.
"""
from __future__ import annotations

import argparse
import json
import os
import signal
import sys
import time
from pathlib import Path


def _cfg():
    from . import settings

    try:
        return settings.load()
    except settings.ConfigError as exc:
        print(f"Configuration problem: {exc}", file=sys.stderr)
        raise SystemExit(2)


def _db(cfg, write_test: bool = True):
    from . import storage

    try:
        return storage.check(cfg, write_test=write_test)
    except storage.StorageProblem as exc:
        print("ReachDesk stopped safely:\n  - " + "\n  - ".join(exc.problems), file=sys.stderr)
        raise SystemExit(3)


def _private_dirs(cfg) -> dict:
    base = Path(cfg.keys_public).parent
    return {"discovery": Path(os.environ.get("REACHDESK_KEY_DIR_DISCOVERY") or base / "discovery"),
            "approval": Path(os.environ.get("REACHDESK_KEY_DIR_APPROVAL") or base / "approval")}


def _on_sigterm(fn):
    def handler(signum, frame):
        fn()
    signal.signal(signal.SIGTERM, handler)
    signal.signal(signal.SIGINT, handler)


def cmd_init(args) -> int:
    from . import storage
    from .auth import OwnerAuth

    cfg = _cfg()
    try:
        out = storage.init(cfg, private_dirs=_private_dirs(cfg), fixture=args.fixture, seed_registry=args.seed_registry)
    except storage.StorageProblem as exc:
        print("Not initialised: " + "; ".join(exc.problems), file=sys.stderr)
        return 3
    print(json.dumps(out, indent=1))
    if out["status"] == "created" and args.enroll_code:
        db = _db(cfg)
        print("\nOne-time enrollment code (valid 30 minutes; open the site and choose 'Set up this ReachDesk'):\n\n    "
              + OwnerAuth(db, cfg).new_enrollment_code("installer") + "\n")
    return 0


def cmd_migrate(args) -> int:
    from .. import services
    from ..db import open_db
    from . import storage

    cfg = _cfg()
    p = storage.db_path(cfg.home)
    if not p.exists():
        print(f"No database at {p}; nothing to migrate (use 'cloud init' on a new volume).", file=sys.stderr)
        return 3
    db = open_db(db_path=p, create=False, migrate=True)
    services.upgrade_v2(db)
    print(json.dumps({"schema_version": db.schema_version(), "pre_migration_copy": str(db.last_migration_backup or "")}))
    _db(cfg)
    return 0


def cmd_check(args) -> int:
    from . import health

    cfg = _cfg()
    db = _db(cfg, write_test=not args.read_only)
    sq = health.sqlite_status()
    print(json.dumps({"storage": "ok", "schema_version": db.schema_version(), "sqlite": sq}, indent=1))
    if not sq["wal_reset_fixed"] and not args.allow_old_sqlite:
        print("SQLite is older than 3.51.3 without the WAL-reset backport; use the bundled Python (docs/CLOUD.md).",
              file=sys.stderr)
        return 4
    return 0


def cmd_doctor(args) -> int:
    from . import health

    cfg = _cfg()
    db = _db(cfg, write_test=False)
    print(json.dumps(health.snapshot(db, cfg.home, cfg.gmail_enabled, cloud=True), indent=1, default=str))
    return 0


def cmd_discovery(args) -> int:
    from ..security.keys import set_process_role
    from ..util.logs import setup_logging
    from . import settings
    from .worker import DiscoveryWorker

    set_process_role("discovery")
    setup_logging(None, name="discovery")
    cfg = _cfg()
    db = _db(cfg)
    w = DiscoveryWorker(db, settings.keystore(cfg, "discovery"), cfg.home)
    _on_sigterm(w.request_stop)
    w.loop(idle_seconds=args.idle)
    return 0


def cmd_sender(args) -> int:
    from ..security.keys import set_process_role
    from ..util.logs import setup_logging
    from . import settings
    from .sender_service import SenderService

    set_process_role("sender")
    setup_logging(None, name="sender")
    cfg = _cfg()
    db = _db(cfg)
    svc = SenderService(db, settings.keystore(cfg, "sender"), cfg)
    _on_sigterm(svc.stop.set)
    svc.run(interval=args.interval)
    return 0


def _tick_once(cfg, db) -> dict:
    from . import health, schedules, storage
    from .auth import OwnerAuth

    out = schedules.tick(db)
    OwnerAuth(db, cfg).housekeeping()
    storage.update_watermark(db)
    if db.wal_bytes() > 32 * 1024 * 1024:
        out["checkpoint"] = db.checkpoint("TRUNCATE")
    else:
        out["checkpoint"] = db.checkpoint("PASSIVE")
    health.beat(db, "tick", health.instance_id("tick"), {"created": len(out["created"])})
    return out


def cmd_tick(args) -> int:
    from ..util.logs import setup_logging

    setup_logging(None, name="tick")
    cfg = _cfg()
    db = _db(cfg)
    if not args.loop:
        print(json.dumps(_tick_once(cfg, db), default=str))
        return 0
    stop = {"now": False}
    _on_sigterm(lambda: stop.update(now=True))
    while not stop["now"]:
        out = _tick_once(cfg, db)
        if out["created"]:
            print(json.dumps(out["created"]), flush=True)
        for _ in range(int(args.loop * 10)):
            if stop["now"]:
                break
            time.sleep(0.1)
    return 0


def cmd_backup(args) -> int:
    from ..util.logs import setup_logging
    from . import backup, health

    setup_logging(None, name="backup")
    cfg = _cfg()
    db = _db(cfg)
    if args.if_due and not backup.due(db):
        health.beat(db, "backup", health.instance_id("backup"), {"skipped": "not due"})
        return 0
    if args.if_due and not Path(cfg.backup_recipient).exists():
        # A new install has no recovery key until the owner creates one in Settings: wait for it instead of failing
        # every ten minutes. The dashboard keeps warning that there is no backup.
        health.beat(db, "backup", health.instance_id("backup"), {"skipped": "no recovery key yet"})
        return 0
    try:
        out = backup.create_archive(db, cfg, kind=args.kind, upload=not args.no_upload)
    except backup.BackupError as exc:
        print(f"Backup not written: {exc}", file=sys.stderr)
        return 5
    health.beat(db, "backup", health.instance_id("backup"), {"file": out["file"]})
    print(json.dumps(out, indent=1))
    return 0


def cmd_backup_key(args) -> int:
    from . import backup

    cfg = _cfg()
    try:
        out = backup.create_recipient_key(cfg, replace=args.replace)
    except backup.BackupError as exc:
        print(str(exc), file=sys.stderr)
        return 5
    print(f"\nRecovery key (shown once; store it outside this server):\n\n    {out['recovery_key']}\n\nKey id: {out['key_id']}")
    return 0


def cmd_restore(args) -> int:
    from . import backup

    cfg = _cfg()
    key = Path(args.key_file).read_text(encoding="utf-8") if args.key_file else os.environ.get("REACHDESK_RECOVERY_KEY", "")
    try:
        out = backup.restore(Path(args.archive), key, cfg, private_dirs=_private_dirs(cfg), replace=args.replace)
    except backup.BackupError as exc:
        print(f"Not restored: {exc}", file=sys.stderr)
        return 5
    print(json.dumps(out, indent=1, default=str))
    print("\nRestored in lockdown: sending paused, simulation only, Gmail disconnected. Follow the steps shown on the "
          "dashboard before any live sending.")
    return 0


def cmd_import_laptop(args) -> int:
    from . import importer

    cfg = _cfg()
    db = _db(cfg)
    if not args.apply:
        print(json.dumps(importer.dry_run(db, Path(args.file)), indent=1, default=str))
        print("\nDry run only. Re-run with --apply to import (a snapshot is taken first).")
        return 0
    print(json.dumps(importer.apply(db, Path(args.file), Path(cfg.home) / "backups"), indent=1, default=str))
    return 0


def cmd_enroll_code(args) -> int:
    from datetime import timedelta

    from ..util import clock
    from .auth import ENROLL_TTL_MAX, ENROLL_TTL_MIN, OwnerAuth

    cfg = _cfg()
    db = _db(cfg)
    ttl = timedelta(minutes=args.minutes)
    if not ENROLL_TTL_MIN <= ttl <= ENROLL_TTL_MAX:
        print("--minutes must be between 5 and 1440 (24 hours)", file=sys.stderr)
        return 2
    auth = OwnerAuth(db, cfg)
    code = auth.new_enrollment_code("console", ttl=ttl)
    until = auth.local_time(clock.iso(clock.now() + ttl))
    print(f"\nOne-time enrollment code (valid {args.minutes} minutes, until {until}; it works once):\n\n    {code}\n\n"
          f"Open {cfg.public_origin} on your phone and choose 'Set up this ReachDesk' (or 'Use an enrollment code' if a "
          "passkey exists). Any older unused code stops working now.")
    return 0


def cmd_sessions(args) -> int:
    from .auth import OwnerAuth

    cfg = _cfg()
    db = _db(cfg)
    a = OwnerAuth(db, cfg)
    if args.revoke_all:
        print(f"{a.logout_everywhere()} session(s) ended. Sign in again with your passkey.")
    else:
        print(json.dumps(a.describe(), indent=1))
    return 0


def cmd_stop_sending(args) -> int:
    """Console emergency stop: works whatever state the web page is in."""
    cfg = _cfg()
    db = _db(cfg)
    if args.resume:
        db.set_control("pause_all", "0", "resumed from the server console", "console")
        print("Sending resumed (each item still needs a valid window and every check).")
    else:
        db.set_control("pause_all", "1", args.reason or "stopped from the server console", "console")
        db.set_control("live_mode", "0", "stopped from the server console", "console")
        print("All sending paused and live mode off. For a hard stop also run: sudo systemctl stop reachdesk-sender\n"
              "A message already handed to Gmail cannot be recalled.")
    return 0


def cmd_smoke(args) -> int:
    from . import health, smoke

    cfg = _cfg()
    db = _db(cfg, write_test=False)
    results = smoke.run(cfg, db, as_root=os.geteuid() == 0 if hasattr(os, "geteuid") else False)
    ok = all(r["ok"] for r in results if r.get("required", True))
    for r in results:
        print(f"{'PASS' if r['ok'] else ('FAIL' if r.get('required', True) else 'WARN')}  {r['name']}: {r['detail']}")
    snap = health.snapshot(db, cfg.home, cfg.gmail_enabled, cloud=True)
    for w in snap["warnings"]:
        print(f"NOTE  {w['message']}")
    return 0 if ok else 6


def register(sub) -> None:
    p = sub.add_parser("cloud", help="server (cloud) mode: services, timers and console tools")
    cs = p.add_subparsers(dest="cloud_cmd", required=True)
    s = cs.add_parser("init", help="first install on an empty data volume")
    s.add_argument("--fixture", action="store_true", help="fictional fixture data (tests and the hosted proof only)")
    s.add_argument("--seed-registry", action="store_true", help="add the starter employer registry")
    s.add_argument("--enroll-code", action="store_true", help="print a one-time enrollment code afterwards")
    s.set_defaults(fn=cmd_init)
    s = cs.add_parser("migrate", help="apply schema upgrades (the upgrade script runs this with services stopped)")
    s.set_defaults(fn=cmd_migrate)
    s = cs.add_parser("check", help="storage and SQLite checks (non-zero exit on a problem)")
    s.add_argument("--read-only", action="store_true")
    s.add_argument("--allow-old-sqlite", action="store_true")
    s.set_defaults(fn=cmd_check)
    s = cs.add_parser("doctor", help="print the health snapshot the dashboard shows")
    s.set_defaults(fn=cmd_doctor)
    s = cs.add_parser("discovery", help="run the people-discovery worker service")
    s.add_argument("--idle", type=float, default=5.0)
    s.set_defaults(fn=cmd_discovery)
    s = cs.add_parser("sender", help="run the sender service (and its Gmail authorization endpoint)")
    s.add_argument("--interval", type=float, default=15.0)
    s.set_defaults(fn=cmd_sender)
    s = cs.add_parser("tick", help="turn due schedules into runs, reconcile leases, housekeeping (timer)")
    s.add_argument("--loop", type=float, default=0, help="repeat every N seconds (only where systemd timers are absent)")
    s.set_defaults(fn=cmd_tick)
    s = cs.add_parser("backup", help="write an encrypted disaster-recovery archive")
    s.add_argument("--if-due", action="store_true", help="only if the last one is older than 24 h or one was requested")
    s.add_argument("--kind", choices=["dr", "pre-upgrade"], default="dr")
    s.add_argument("--no-upload", action="store_true")
    s.set_defaults(fn=cmd_backup)
    s = cs.add_parser("backup-key", help="create the recovery key pair (prints the private key once)")
    s.add_argument("--replace", action="store_true")
    s.set_defaults(fn=cmd_backup_key)
    s = cs.add_parser("restore", help="restore an archive onto this server, in lockdown")
    s.add_argument("archive")
    s.add_argument("--key-file", help="file containing the RDRK1-… recovery key (or set REACHDESK_RECOVERY_KEY)")
    s.add_argument("--replace", action="store_true", help="move an existing database aside first")
    s.set_defaults(fn=cmd_restore)
    s = cs.add_parser("import-laptop", help="dry-run (default) or --apply an import of laptop history")
    s.add_argument("file")
    s.add_argument("--apply", action="store_true")
    s.set_defaults(fn=cmd_import_laptop)
    s = cs.add_parser("enroll-code", help="print a one-time code for adding the first or a replacement passkey")
    s.add_argument("--minutes", type=int, default=30, help="how long the code works: 5 to 1440 (default 30)")
    s.set_defaults(fn=cmd_enroll_code)
    s = cs.add_parser("sessions", help="list sign-in sessions, or --revoke-all")
    s.add_argument("--revoke-all", action="store_true")
    s.set_defaults(fn=cmd_sessions)
    s = cs.add_parser("stop-sending", help="console emergency stop (pause all sending, live mode off)")
    s.add_argument("--resume", action="store_true")
    s.add_argument("--reason")
    s.set_defaults(fn=cmd_stop_sending)
    s = cs.add_parser("smoke", help="post-deploy checks (run as root to include the permission checks)")
    s.set_defaults(fn=cmd_smoke)
