"""Refuse to run on the wrong storage.

Every cloud service calls `check()` before it touches data. It stops (and the web page explains why) when the data
volume is missing or not mounted, the volume marker is absent or belongs to another install, the database is
missing, empty, corrupt, read-only or on an unexpected schema, or the data looks suddenly emptied. It never creates
a fresh production database: only `reachdesk cloud init` does that, once, on an empty volume.
"""
from __future__ import annotations

import json
import os
import secrets
import sqlite3
from pathlib import Path

from .. import config
from ..db import SCHEMA_VERSION, Database, StorageError, open_db
from ..util import clock
from ..util.text import jdumps, jloads

SENTINEL = ".reachdesk-volume"
WATERMARK_TABLES = ("contacts", "suppressions", "send_attempts", "search_schedules")


class StorageProblem(RuntimeError):
    def __init__(self, problems: list[str]):
        super().__init__("; ".join(problems))
        self.problems = problems


def db_path(home: Path) -> Path:
    return Path(home) / "db" / "reachdesk.sqlite3"


def sentinel_path(cfg) -> Path:
    return Path(cfg.data_mount or cfg.home) / SENTINEL


def read_sentinel(cfg) -> dict | None:
    try:
        return json.loads(sentinel_path(cfg).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def check(cfg, *, write_test: bool = True) -> Database:
    problems: list[str] = []
    mount = cfg.data_mount
    if mount is not None:
        if not Path(mount).exists():
            raise StorageProblem([f"the data volume {mount} is missing (is the block volume attached and mounted?)"])
        if not os.path.ismount(str(mount)) and os.environ.get("REACHDESK_ALLOW_UNMOUNTED") != "1":
            raise StorageProblem([f"{mount} is not a mounted volume; ReachDesk will not write to the boot disk instead"])
    marker = read_sentinel(cfg)
    if marker is None:
        problems.append(f"the volume marker {sentinel_path(cfg)} is missing: this does not look like the ReachDesk data volume")
    p = db_path(cfg.home)
    if not p.exists():
        problems.append(f"the database {p} is missing; ReachDesk will not create an empty one in its place")
    elif p.stat().st_size == 0:
        problems.append(f"the database {p} is an empty file")
    if problems:
        raise StorageProblem(problems)
    try:
        db = open_db(db_path=p, create=False, migrate=False)
        with db.conn() as c:
            qc = c.execute("PRAGMA quick_check").fetchone()
            verdict = next(iter(qc.values())) if qc else "no answer"
    except StorageError as exc:
        raise StorageProblem([str(exc)])
    except sqlite3.DatabaseError as exc:
        raise StorageProblem([f"the database cannot be read ({exc}); restore it from a backup (docs/RUNBOOK.md)"])
    if verdict != "ok":
        raise StorageProblem([f"the database failed its integrity check ({str(verdict)[:200]}); restore from a backup"])
    dep = db.scalar("SELECT value FROM meta WHERE key='deployment_id'")
    if not dep:
        problems.append("the database has no deployment id: it was not created by 'reachdesk cloud init'")
    elif marker.get("deployment_id") != dep:
        problems.append("the database belongs to a different install than this data volume")
    mark = jloads(db.scalar("SELECT value FROM meta WHERE key='row_watermark'"), {}) or {}
    for t in WATERMARK_TABLES:
        if int(mark.get(t) or 0) >= 1 and not db.scalar(f"SELECT COUNT(*) FROM {t}"):
            problems.append(f"the '{t}' table is unexpectedly empty (it had {mark[t]} rows); refusing to continue")
    if problems and os.environ.get("REACHDESK_ACCEPT_STORAGE") != (dep or "-"):
        raise StorageProblem(problems)
    if write_test:
        try:
            db.execute("INSERT INTO meta(key, value) VALUES('storage_checked_at', ?) ON CONFLICT(key) DO UPDATE SET "
                       "value=excluded.value", (clock.now_iso(),))
        except sqlite3.OperationalError as exc:
            raise StorageProblem([f"the database is not writable ({exc}); is the volume mounted read-only?"])
    return db


def update_watermark(db: Database) -> dict:
    """Remember how much data there was, so a later swap for an empty or old file is noticed. Only grows."""
    cur = jloads(db.scalar("SELECT value FROM meta WHERE key='row_watermark'"), {}) or {}
    for t in WATERMARK_TABLES:
        cur[t] = max(int(cur.get(t) or 0), int(db.scalar(f"SELECT COUNT(*) FROM {t}") or 0))
    cur["at"] = clock.now_iso()
    db.execute("INSERT INTO meta(key, value) VALUES('row_watermark', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
               (jdumps(cur),))
    return cur


def reset_watermark(db: Database) -> None:
    db.execute("DELETE FROM meta WHERE key='row_watermark'")


def init(cfg, *, private_dirs: dict[str, Path], fixture: bool = False, seed_registry: bool = False) -> dict:
    """First install on an empty data volume: database, deployment id, volume marker and signing keys.
    Refuses to touch an existing database (use restore for that)."""
    from .. import services
    from ..security.keys import KeyStore

    home = Path(cfg.home)
    p = db_path(home)
    marker = read_sentinel(cfg)
    if p.exists():
        dep = None
        try:
            con = sqlite3.connect(f"file:{p}?mode=ro", uri=True)
            row = con.execute("SELECT value FROM meta WHERE key='deployment_id'").fetchone()
            dep = row[0] if row else None
            con.close()
        except sqlite3.Error:
            pass
        if marker and dep and marker.get("deployment_id") == dep:
            return {"status": "exists", "deployment_id": dep, "home": str(home)}
        raise StorageProblem([f"{p} already exists but does not match the volume marker; not overwriting it"])
    paths = config.Paths(home=home)
    for d in (p.parent, paths.frozen, paths.resumes, paths.backups, paths.exports, paths.runtime, paths.logs):
        d.mkdir(parents=True, exist_ok=True)
    db = open_db(db_path=p, create=True, migrate=True)
    dep = "dep_" + secrets.token_hex(12)
    db.execute("INSERT INTO meta(key, value) VALUES('deployment_id', ?)", (dep,))
    db.execute("INSERT INTO meta(key, value) VALUES('cloud_initialized_at', ?)", (clock.now_iso(),))
    services.bootstrap(db, seed_registry=seed_registry)
    if fixture:
        from .fixtures import mark_fixture_home, register

        mark_fixture_home(db)
        register(db)
    keys = KeyStore(cfg.keys_public, use_keyring=False, private_dirs=private_dirs, manage_dir=False)
    made = keys.ensure_keys()
    sp = sentinel_path(cfg)
    sp.write_text(json.dumps({"deployment_id": dep, "created_at": clock.now_iso(), "schema_version": SCHEMA_VERSION}),
                  encoding="utf-8")
    return {"status": "created", "deployment_id": dep, "home": str(home), "keys": made, "marker": str(sp)}
