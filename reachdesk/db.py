"""SQLite access: connections, migrations, settings, controls and the append-only audit log.

All queries are parameterised. Connections are short-lived and per-thread.
"""
from __future__ import annotations

import contextlib
import json
import sqlite3
import threading
from pathlib import Path
from typing import Any, Iterator

from . import config
from .util import clock
from .util.logs import redact

SCHEMA_VERSION = 3


def _dict_factory(cursor: sqlite3.Cursor, row: tuple) -> dict:
    return {col[0]: row[idx] for idx, col in enumerate(cursor.description)}


class Database:
    def __init__(self, path: Path):
        self.path = Path(path)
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
        return conn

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
        with self.conn() as c:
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


def open_db(paths: config.Paths | None = None, db_path: Path | None = None) -> Database:
    p = db_path or (paths or config.get_paths()).db
    db = Database(p)
    db.migrate()
    return db
