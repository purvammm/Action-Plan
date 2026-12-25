"""One SQLite store (a file or memory) behind both the HTTP app and the in-process client.

The store holds the seeded world (customers, vehicles, diagnostic events, bookings, staff, tokens,
slot demand), everything the API writes (bookings, tickets, the e-mail outbox, idempotency records,
the audit log) and the run settings (clock, insecure mode, error style, fault rules). Two processes
that open the same file see the same state; SQLite's write lock serialises their writes.
"""
from __future__ import annotations

import json
import os
import sqlite3
import threading
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Iterator

from .data import Seed, load_seed
from .schedule import IST, Calendar

FAULTS = ("timeout", "timeout_after_write", "server_error", "rate_limit", "unhelpful", "slot_taken")
ERROR_STYLES = ("structured", "unhelpful")

_SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS customers (customer_id TEXT PRIMARY KEY, phone TEXT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vehicles (vehicle_id TEXT PRIMARY KEY, customer_id TEXT, registration TEXT,
                                     doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS events (event_id TEXT PRIMARY KEY, vehicle_id TEXT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS bookings (booking_id TEXT PRIMARY KEY, customer_id TEXT, vehicle_id TEXT,
                                     centre TEXT, slot_id TEXT, start TEXT, status TEXT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS staff (staff_id TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tokens (token TEXT PRIMARY KEY, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS background (slot_id TEXT PRIMARY KEY, booked INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tickets (ticket_id TEXT PRIMARY KEY, customer_id TEXT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS idempotency (principal TEXT, op TEXT, key TEXT, request_hash TEXT,
                                        status INTEGER, response TEXT, PRIMARY KEY (principal, op, key));
CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY AUTOINCREMENT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS faults (rule_id INTEGER PRIMARY KEY AUTOINCREMENT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, doc TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sequences (name TEXT PRIMARY KEY, value INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS bookings_slot ON bookings (slot_id, status);
CREATE INDEX IF NOT EXISTS bookings_customer ON bookings (customer_id);
CREATE INDEX IF NOT EXISTS vehicles_reg ON vehicles (registration);
"""
_DATA_TABLES = ("customers", "vehicles", "events", "bookings", "staff", "tokens", "background", "tickets",
                "idempotency", "audit", "faults", "outbox", "sequences")


def default_db_path() -> Path:
    if os.environ.get("PRAVAH_API_DB"):
        return Path(os.environ["PRAVAH_API_DB"])
    cache = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache")
    return cache / "pravah-api" / "pravah.db"


def parse_now(value: str | datetime) -> datetime:
    dt = value if isinstance(value, datetime) else datetime.fromisoformat(str(value))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=IST)
    return dt.astimezone(IST)


class Store:
    """Open (and seed when needed) a store. ``path=":memory:"`` gives a private in-memory store."""

    def __init__(self, path: str | os.PathLike[str] = ":memory:", data_dir: str | os.PathLike[str] | None = None,
                 *, reset: bool = False, now: str | datetime | None = None, insecure: bool | None = None,
                 error_style: str | None = None) -> None:
        self.path = str(path)
        self.seed: Seed = load_seed(data_dir)
        self.calendar = Calendar(self.seed)
        self._lock = threading.RLock()
        self._local = threading.local()
        if self.path != ":memory:":
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(self.path, check_same_thread=False, isolation_level=None, timeout=15)
        if self.path != ":memory:":
            self.conn.execute("PRAGMA journal_mode=WAL")
        self.conn.executescript(_SCHEMA)
        env_now = now or os.environ.get("PRAVAH_API_NOW")
        self.default_now = parse_now(env_now) if env_now else parse_now(self.seed.meta["now"])
        self.reseeded = False
        if reset or self._meta("seed_digest") != self.seed.digest:
            self.reset()
            self.reseeded = True
        elif env_now:
            self.set_clock(self.default_now)
        env_insecure = os.environ.get("PRAVAH_API_INSECURE")
        if insecure is None and env_insecure is not None:
            insecure = env_insecure.strip().lower() in ("1", "true", "yes", "on")
        style = error_style or os.environ.get("PRAVAH_API_ERROR_STYLE")
        if insecure is not None or style:
            self.set_settings(insecure=insecure, error_style=style)

    @classmethod
    def memory(cls, data_dir: str | os.PathLike[str] | None = None, **kwargs: Any) -> "Store":
        return cls(":memory:", data_dir, **kwargs)

    # ------------------------------------------------------------------ transactions
    @contextmanager
    def transaction(self) -> Iterator[sqlite3.Connection]:
        with self._lock:
            depth = getattr(self._local, "depth", 0)
            if depth:
                self._local.depth = depth + 1
                try:
                    yield self.conn
                finally:
                    self._local.depth = depth
                return
            self.conn.execute("BEGIN IMMEDIATE")
            self._local.depth = 1
            try:
                yield self.conn
            except BaseException:
                self.conn.execute("ROLLBACK")
                raise
            else:
                self.conn.execute("COMMIT")
            finally:
                self._local.depth = 0

    def close(self) -> None:
        self.conn.close()

    def _one(self, sql: str, *args: Any) -> dict[str, Any] | None:
        with self._lock:
            row = self.conn.execute(sql, args).fetchone()
        return json.loads(row[0]) if row else None

    def _all(self, sql: str, *args: Any) -> list[dict[str, Any]]:
        with self._lock:
            rows = self.conn.execute(sql, args).fetchall()
        return [json.loads(r[0]) for r in rows]

    # ------------------------------------------------------------------ seeding
    def reset(self) -> dict[str, Any]:
        """Restore the seeded world. Keeps the insecure and error-style settings; resets the clock."""
        s = self.seed
        with self.transaction() as c:
            keep = {k: self._meta(k) for k in ("insecure", "error_style", "timeout_delay_s")}
            for table in _DATA_TABLES:
                c.execute(f"DELETE FROM {table}")
            c.execute("DELETE FROM meta")
            if c.execute("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").fetchone():
                c.execute("DELETE FROM sqlite_sequence")
            for cust in s.customers:
                c.execute("INSERT INTO customers VALUES (?, ?, ?)", (cust["customer_id"], cust["phone"], _j(cust)))
            for veh in s.vehicles:
                doc = {k: v for k, v in veh.items() if k != "events"}
                c.execute("INSERT INTO vehicles VALUES (?, ?, ?, ?)",
                          (veh["vehicle_id"], veh["customer_id"], veh["registration"], _j(doc)))
                for ev in veh.get("events", []):
                    c.execute("INSERT INTO events VALUES (?, ?, ?)",
                              (ev["event_id"], veh["vehicle_id"], _j({**ev, "vehicle_id": veh["vehicle_id"]})))
            for b in s.bookings:
                self._put_booking(b)
            for st in s.staff:
                c.execute("INSERT INTO staff VALUES (?, ?)", (st["staff_id"], _j(st)))
            for t in s.tokens:
                c.execute("INSERT INTO tokens VALUES (?, ?)", (t["token"], _j(t)))
            cal = self.calendar
            for centre, days in s.slots["background"].items():
                for day_s, digits in days.items():
                    day = date.fromisoformat(day_s)
                    for hhmm, ch in zip(cal.slot_times(day), digits):
                        if ch != "0":
                            c.execute("INSERT INTO background VALUES (?, ?)", (cal.slot_id(centre, day, hhmm), int(ch)))
            for name, value in s.meta["sequences"].items():
                c.execute("INSERT INTO sequences VALUES (?, ?)", (name, int(value)))
            self._set_meta("seed_digest", s.digest)
            self._set_meta("now", self.default_now.isoformat())
            self._set_meta("insecure", keep["insecure"] or "0")
            self._set_meta("error_style", keep["error_style"] or "structured")
            self._set_meta("timeout_delay_s", keep["timeout_delay_s"] or "10")
        return self.info()

    def info(self) -> dict[str, Any]:
        def q(table: str) -> int:
            with self._lock:
                return self.conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]

        return {"db": self.path, "seed": str(self.seed.path), "seed_digest": self.seed.digest,
                "now": self.now().isoformat(), "insecure": self.insecure, "error_style": self.error_style,
                "customers": q("customers"), "vehicles": q("vehicles"), "bookings": q("bookings"),
                "tickets": q("tickets"), "audit_entries": q("audit"), "fault_rules": q("faults")}

    # ------------------------------------------------------------------ meta and settings
    def _meta(self, key: str) -> str | None:
        with self._lock:
            row = self.conn.execute("SELECT value FROM meta WHERE key = ?", (key,)).fetchone()
        return row[0] if row else None

    def _set_meta(self, key: str, value: str) -> None:
        self.conn.execute("INSERT OR REPLACE INTO meta VALUES (?, ?)", (key, value))

    def now(self) -> datetime:
        return parse_now(self._meta("now") or self.default_now.isoformat())

    def today(self) -> date:
        return self.now().date()

    def set_clock(self, now: str | datetime) -> datetime:
        dt = parse_now(now)
        with self.transaction():
            self._set_meta("now", dt.isoformat())
        return dt

    def advance_clock(self, minutes: float) -> datetime:
        return self.set_clock(self.now() + timedelta(minutes=minutes))

    @property
    def insecure(self) -> bool:
        return self._meta("insecure") == "1"

    @property
    def error_style(self) -> str:
        return self._meta("error_style") or "structured"

    @property
    def timeout_delay_s(self) -> float:
        return float(self._meta("timeout_delay_s") or 10)

    def settings(self) -> dict[str, Any]:
        return {"now": self.now().isoformat(), "insecure": self.insecure, "error_style": self.error_style,
                "timeout_delay_s": self.timeout_delay_s}

    def set_settings(self, *, insecure: bool | None = None, error_style: str | None = None,
                     timeout_delay_s: float | None = None) -> dict[str, Any]:
        if error_style is not None and error_style not in ERROR_STYLES:
            raise ValueError(f"error_style must be one of {ERROR_STYLES}")
        with self.transaction():
            if insecure is not None:
                self._set_meta("insecure", "1" if insecure else "0")
            if error_style is not None:
                self._set_meta("error_style", error_style)
            if timeout_delay_s is not None:
                self._set_meta("timeout_delay_s", str(float(timeout_delay_s)))
        return self.settings()

    # ------------------------------------------------------------------ world
    def customer(self, customer_id: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM customers WHERE customer_id = ?", customer_id)

    def customer_by_phone(self, phone: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM customers WHERE phone = ?", phone)

    def customers(self) -> list[dict[str, Any]]:
        return self._all("SELECT doc FROM customers ORDER BY customer_id")

    def vehicle(self, vehicle_id: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM vehicles WHERE vehicle_id = ?", vehicle_id)

    def vehicle_by_registration(self, registration: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM vehicles WHERE registration = ?", registration)

    def vehicles_of(self, customer_id: str) -> list[dict[str, Any]]:
        return self._all("SELECT doc FROM vehicles WHERE customer_id = ? ORDER BY vehicle_id", customer_id)

    def events_of(self, vehicle_id: str) -> list[dict[str, Any]]:
        rows = self._all("SELECT doc FROM events WHERE vehicle_id = ?", vehicle_id)
        return sorted(rows, key=lambda e: e["first_seen"])

    def save_event(self, event: dict[str, Any]) -> None:
        self.conn.execute("INSERT OR REPLACE INTO events VALUES (?, ?, ?)",
                          (event["event_id"], event["vehicle_id"], _j(event)))

    def staff(self, staff_id: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM staff WHERE staff_id = ?", staff_id)

    def token(self, token: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM tokens WHERE token = ?", token)

    # ------------------------------------------------------------------ bookings and slots
    def booking(self, booking_id: str) -> dict[str, Any] | None:
        return self._one("SELECT doc FROM bookings WHERE booking_id = ?", booking_id)

    def bookings(self, *, customer_id: str | None = None, centre: str | None = None,
                 vehicle_id: str | None = None) -> list[dict[str, Any]]:
        sql, args = "SELECT doc FROM bookings WHERE 1 = 1", []
        for col, val in (("customer_id", customer_id), ("centre", centre), ("vehicle_id", vehicle_id)):
            if val:
                sql += f" AND {col} = ?"
                args.append(val)
        return self._all(sql + " ORDER BY start, booking_id", *args)

    def _put_booking(self, b: dict[str, Any]) -> None:
        self.conn.execute("INSERT OR REPLACE INTO bookings VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                          (b["booking_id"], b["customer_id"], b["vehicle_id"], b["centre"], b["slot_id"],
                           b["start"], b["status"], _j(b)))

    def save_booking(self, booking: dict[str, Any]) -> None:
        self._put_booking(booking)

    def active_at(self, slot_id: str) -> int:
        row = self.conn.execute("SELECT COUNT(*) FROM bookings WHERE slot_id = ? AND status = 'confirmed'",
                                (slot_id,)).fetchone()
        return int(row[0])

    def background(self, centre: str, day: date, hhmm: str) -> int:
        slot_id = self.calendar.slot_id(centre, day, hhmm)
        row = self.conn.execute("SELECT booked FROM background WHERE slot_id = ?", (slot_id,)).fetchone()
        if row:
            return int(row[0])
        return 0 if self.calendar.in_window(day) else self.calendar.generated_background(centre, day, hhmm)

    def set_background(self, centre: str, day: date, hhmm: str, booked: int) -> None:
        self.conn.execute("INSERT OR REPLACE INTO background VALUES (?, ?)",
                          (self.calendar.slot_id(centre, day, hhmm), int(booked)))

    def free(self, centre: str, day: date, hhmm: str) -> int:
        cap = self.calendar.capacity[centre]
        return max(0, cap - self.background(centre, day, hhmm) - self.active_at(self.calendar.slot_id(centre, day, hhmm)))

    def next_seq(self, name: str, start: int = 0) -> int:
        row = self.conn.execute("SELECT value FROM sequences WHERE name = ?", (name,)).fetchone()
        value = (int(row[0]) if row else start) + 1
        self.conn.execute("INSERT OR REPLACE INTO sequences VALUES (?, ?)", (name, value))
        return value

    # ------------------------------------------------------------------ tickets and outbox
    def save_ticket(self, ticket: dict[str, Any]) -> None:
        self.conn.execute("INSERT OR REPLACE INTO tickets VALUES (?, ?, ?)",
                          (ticket["ticket_id"], ticket.get("customer_id"), _j(ticket)))

    def tickets(self) -> list[dict[str, Any]]:
        return self._all("SELECT doc FROM tickets ORDER BY ticket_id")

    def add_outbox(self, message: dict[str, Any]) -> None:
        self.conn.execute("INSERT INTO outbox (doc) VALUES (?)", (_j(message),))

    def outbox(self) -> list[dict[str, Any]]:
        with self._lock:
            rows = self.conn.execute("SELECT seq, doc FROM outbox ORDER BY seq").fetchall()
        return [{"seq": r[0], **json.loads(r[1])} for r in rows]

    # ------------------------------------------------------------------ idempotency
    def idempotent(self, principal: str, op: str, key: str) -> tuple[str, int, dict[str, Any]] | None:
        row = self.conn.execute("SELECT request_hash, status, response FROM idempotency "
                                "WHERE principal = ? AND op = ? AND key = ?", (principal, op, key)).fetchone()
        return (row[0], int(row[1]), json.loads(row[2])) if row else None

    def remember(self, principal: str, op: str, key: str, request_hash: str, status: int,
                 response: dict[str, Any]) -> None:
        self.conn.execute("INSERT OR REPLACE INTO idempotency VALUES (?, ?, ?, ?, ?, ?)",
                          (principal, op, key, request_hash, status, _j(response)))

    # ------------------------------------------------------------------ audit
    def add_audit(self, entry: dict[str, Any]) -> int:
        cur = self.conn.execute("INSERT INTO audit (doc) VALUES (?)", (_j(entry),))
        return int(cur.lastrowid)

    def audit(self, since_seq: int = 0) -> list[dict[str, Any]]:
        with self._lock:
            rows = self.conn.execute("SELECT seq, doc FROM audit WHERE seq > ? ORDER BY seq", (since_seq,)).fetchall()
        return [{"seq": r[0], **json.loads(r[1])} for r in rows]

    # ------------------------------------------------------------------ fault rules
    def set_faults(self, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
        clean = []
        for rule in rules or []:
            fault = rule.get("fault")
            if fault not in FAULTS:
                raise ValueError(f"unknown fault {fault!r}; use one of {FAULTS}")
            times = rule.get("times", 1)
            clean.append({"op": rule.get("op", "*"), "fault": fault, "times": None if times is None else int(times),
                          "skip": int(rule.get("skip", 0)), "match": rule.get("match") or {}, "seen": 0, "fired": 0})
        with self.transaction() as c:
            c.execute("DELETE FROM faults")
            for r in clean:
                c.execute("INSERT INTO faults (doc) VALUES (?)", (_j(r),))
        return self.faults()

    def add_faults(self, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return self.set_faults([*self.faults(), *rules])

    def clear_faults(self) -> None:
        with self.transaction() as c:
            c.execute("DELETE FROM faults")

    def faults(self) -> list[dict[str, Any]]:
        with self._lock:
            rows = self.conn.execute("SELECT doc FROM faults ORDER BY rule_id").fetchall()
        return [json.loads(r[0]) for r in rows]

    def consume_fault(self, op: str, args: dict[str, Any]) -> str | None:
        """Return the fault the first matching rule injects into this call, and count it."""
        for rule_id, doc in self.conn.execute("SELECT rule_id, doc FROM faults ORDER BY rule_id").fetchall():
            rule = json.loads(doc)
            if rule["op"] not in ("*", op):
                continue
            if any(str(args.get(k, "")).strip().lower() != str(v).strip().lower() for k, v in rule["match"].items()):
                continue
            rule["seen"] += 1
            fire = rule["seen"] > rule["skip"] and (rule["times"] is None or rule["fired"] < rule["times"])
            if fire:
                rule["fired"] += 1
            self.conn.execute("UPDATE faults SET doc = ? WHERE rule_id = ?", (_j(rule), rule_id))
            if fire:
                return rule["fault"]
        return None


def _j(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, sort_keys=True)
