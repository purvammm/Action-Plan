"""SQLite access: connections, migrations, settings, controls and the append-only audit log.

All queries are parameterised. Connections are short-lived and per-thread.
"""
from __future__ import annotations

import contextlib
import json
import os
import sqlite3
import threading
from pathlib import Path
from typing import Any, Iterator

from . import config
from .util import clock
from .util.logs import redact

SCHEMA_VERSION = 4
# Upper bound for the -wal file after a checkpoint (SQLite truncates it to this size).
WAL_SIZE_LIMIT = 64 * 1024 * 1024


class StorageError(RuntimeError):
    """The database is missing, unreadable or not the one this install expects. Never papered over."""


def _dict_factory(cursor: sqlite3.Cursor, row: tuple) -> dict:
    return {col[0]: row[idx] for idx, col in enumerate(cursor.description)}


class Database:
    def __init__(self, path: Path, create: bool = True):
        self.path = Path(path)
        if not create and not self.path.exists():
            # Cloud mode: a missing database means the data volume is missing or wrong. Creating a fresh one would
            # silently hide every saved search, suppression and send record, so refuse instead.
            raise StorageError(f"database {self.path} does not exist; refusing to create a new one")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self._local = threading.local()
        self.last_migration_backup: Path | None = None

    # -- connections -------------------------------------------------------------------------
    def connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.path), timeout=30, isolation_level=None, check_same_thread=False)
        conn.row_factory = _dict_factory
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute("PRAGMA journal_mode = WAL")
        conn.execute("PRAGMA synchronous = NORMAL")
        conn.execute("PRAGMA busy_timeout = 30000")
        conn.execute(f"PRAGMA journal_size_limit = {WAL_SIZE_LIMIT}")
        return conn

    def checkpoint(self, mode: str = "PASSIVE") -> dict:
        """Copy WAL content back into the database. PASSIVE never blocks writers; TRUNCATE also shrinks the file."""
        if mode not in ("PASSIVE", "FULL", "RESTART", "TRUNCATE"):
            raise ValueError(mode)
        with self.conn() as c:
            row = c.execute(f"PRAGMA wal_checkpoint({mode})").fetchone()
        vals = list(row.values()) if row else [None, None, None]
        return {"busy": vals[0], "wal_pages": vals[1], "checkpointed": vals[2]}

    def wal_bytes(self) -> int:
        w = self.path.with_name(self.path.name + "-wal")
        return w.stat().st_size if w.exists() else 0

    def schema_version(self) -> int:
        try:
            row = self.one("SELECT value FROM meta WHERE key='schema_version'")
        except sqlite3.Error:
            return 0
        return int(row["value"]) if row else 0

    @contextlib.contextmanager
    def conn(self) -> Iterator[sqlite3.Connection]:
        c = self.connect()
        try:
            yield c
        finally:
            c.close()

    @contextlib.contextmanager
    def tx(self, immediate: bool = True) -> Iterator[sqlite3.Connection]:
        c = self.connect()
        try:
            c.execute("BEGIN IMMEDIATE" if immediate else "BEGIN")
            try:
                yield c
            except BaseException:
                c.execute("ROLLBACK")
                raise
            else:
                c.execute("COMMIT")
        finally:
            c.close()

    # -- convenience ---------------------------------------------------------------------------
    def one(self, sql: str, params: tuple | list = ()) -> dict | None:
        with self.conn() as c:
            return c.execute(sql, params).fetchone()

    def all(self, sql: str, params: tuple | list = ()) -> list[dict]:
        with self.conn() as c:
            return c.execute(sql, params).fetchall()

    def scalar(self, sql: str, params: tuple | list = ()) -> Any:
        with self.conn() as c:
            row = c.execute(sql, params).fetchone()
            if not row:
                return None
            return next(iter(row.values()))

    def execute(self, sql: str, params: tuple | list = ()) -> int:
        with self.conn() as c:
            cur = c.execute(sql, params)
            return cur.rowcount

    # -- migrations ----------------------------------------------------------------------------
    def backup_file(self, label: str) -> Path:
        """Consistent copy of the live database (WAL-safe) into <home>/backups. Used before migrations."""
        dest_dir = self.path.parent.parent / "backups"
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / f"{label}-{clock.now().strftime('%Y%m%d-%H%M%S')}.sqlite3"
        src = sqlite3.connect(str(self.path))
        try:
            dst = sqlite3.connect(str(dest))
            try:
                src.backup(dst)
            finally:
                dst.close()
        finally:
            src.close()
        return dest

    def migrate(self) -> int:
        with _migration_lock(self.path), self.conn() as c:
            c.execute("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
            row = c.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone()
            current = int(row["value"]) if row else 0
            files = sorted(config.MIGRATIONS_DIR.glob("*.sql"))
            pending = [f for f in files if int(f.name.split("_", 1)[0]) > current]
            if pending and current > 0:
                # Existing data: keep a restorable copy of the database as it was before this upgrade.
                first = int(pending[0].name.split("_", 1)[0])
                self.last_migration_backup = self.backup_file(f"pre-migration-{first:03d}")
            for f in files:
                num = int(f.name.split("_", 1)[0])
                if num <= current:
                    continue
                sql = f.read_text(encoding="utf-8")
                c.executescript("BEGIN;\n" + sql + "\nCOMMIT;")
                c.execute(
                    "INSERT INTO meta(key, value) VALUES('schema_version', ?) "
                    "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
                    (str(num),),
                )
                current = num
            return current

    # -- settings ------------------------------------------------------------------------------
    def get_setting(self, key: str, default: Any = None) -> Any:
        row = self.one("SELECT value FROM settings WHERE key=?", (key,))
        if row is None:
            if key in config.DEFAULT_SETTINGS:
                return json.loads(json.dumps(config.DEFAULT_SETTINGS[key]))
            return default
        return json.loads(row["value"])

    def set_setting(self, key: str, value: Any, actor: str = "user") -> None:
        self.execute(
            "INSERT INTO settings(key, value, updated_at) VALUES(?,?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at",
            (key, json.dumps(value, ensure_ascii=False), clock.now_iso()),
        )
        self.audit(actor, "setting.update", "setting", key, {"key": key})

    def all_settings(self) -> dict:
        out = json.loads(json.dumps(config.DEFAULT_SETTINGS))
        for row in self.all("SELECT key, value FROM settings"):
            out[row["key"]] = json.loads(row["value"])
        return out

    # -- controls (pause etc.) ----------------------------------------------------------------
    def get_control(self, key: str) -> dict | None:
        return self.one("SELECT key, value, reason, updated_at FROM controls WHERE key=?", (key,))

    def set_control(self, key: str, value: str, reason: str | None, actor: str) -> None:
        self.execute(
            "INSERT INTO controls(key, value, reason, updated_at) VALUES(?,?,?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value, reason=excluded.reason, updated_at=excluded.updated_at",
            (key, value, reason, clock.now_iso()),
        )
        self.audit(actor, f"control.{key}", "control", key, {"value": value, "reason": reason})

    def is_paused(self) -> tuple[bool, str | None]:
        row = self.get_control("pause_all")
        if row and row["value"] == "1":
            return True, row["reason"]
        return False, None

    # -- audit ---------------------------------------------------------------------------------
    def audit(self, actor: str, action: str, entity: str | None = None, entity_id: str | None = None,
              detail: Any = None, conn: sqlite3.Connection | None = None) -> None:
        payload = None
        if detail is not None:
            payload = redact(json.dumps(detail, ensure_ascii=False, default=str))
        sql = "INSERT INTO audit(at, actor, action, entity, entity_id, detail) VALUES(?,?,?,?,?,?)"
        params = (clock.now_iso(), actor, action, entity, entity_id, payload)
        if conn is not None:
            conn.execute(sql, params)
        else:
            self.execute(sql, params)


@contextlib.contextmanager
def _migration_lock(db_path: Path):
    """Serialise migrations across processes (two services starting at once must not both apply 004)."""
    try:
        import fcntl
    except ImportError:  # Windows: one local process migrates before it starts the others
        yield
        return
    lock = Path(str(db_path) + ".migrate.lock")
    fd = os.open(str(lock), os.O_RDWR | os.O_CREAT, 0o660)
    try:
        fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        fcntl.flock(fd, fcntl.LOCK_UN)
        os.close(fd)


def open_db(paths: config.Paths | None = None, db_path: Path | None = None, *, create: bool = True,
            migrate: bool = True) -> Database:
    """Open (and by default migrate) the database. Cloud services pass create=False, migrate=False: only the
    upgrade step migrates, and a service refuses to run on a schema it was not built for."""
    p = db_path or (paths or config.get_paths()).db
    db = Database(p, create=create)
    if migrate:
        db.migrate()
    else:
        have = db.schema_version()
        if have != SCHEMA_VERSION:
            raise StorageError(f"database schema is version {have}, this code needs {SCHEMA_VERSION}; "
                               "run the upgrade step (reachdesk cloud migrate) first")
    return db
