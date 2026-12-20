"""Import your laptop's ReachDesk history into the cloud copy (optional; the cloud starts fine without it).

Accepted inputs: the laptop database file (`~/.reachdesk/db/reachdesk.sqlite3`, copied while ReachDesk is stopped)
or a safe export (Settings → Write backup, JSON). Always a dry run first: counts, duplicates, conflicts and warnings.

Rules (format "reachdesk-import" v1):
  * Cloud work wins on conflicts, except for safety states, where the most restrictive value wins: do-not-contact,
    bounced, replied and similar statuses, the latest "last contacted" time, excluded companies, company pauses and
    every suppression (suppressions are only ever added).
  * Addresses are never trusted on import: an imported person has no sealed evidence, so nobody can be emailed until
    discovery finds the address again on a permitted source.
  * Past outreach becomes read-only history (imported_history). It never grants authority to send, and it makes the
    "already contacted" and employer cooldown checks stricter. Approvals and scheduled items are never imported.
  * Importing the same file twice adds nothing the second time.
  * After an import, all sending is paused until you resume it, so a laptop and the cloud never send at the same time.
"""
from __future__ import annotations

import json
import os
import re
import secrets
import sqlite3
from pathlib import Path

from .. import portability
from ..db import Database
from ..gate import CONTACT_STOP_STATUSES
from ..util import clock
from ..util.text import jdumps, jloads, random_id, sha256_hex

FORMAT = ("reachdesk-import", 1)
STATUS_RANK = {"do_not_contact": 9, "bounced": 8, "wrong_person": 7, "declined": 6, "stopped": 6, "replied": 5,
               "deleted": 4, "active": 0}
NEVER_SETTINGS = {"caps_confirmed", "profile_confirmed_at", "spending_limit_usd", "allow_provider_reported", "enrichment",
                  "search_api", "model_adapter"}
CONTACT_COLS = ("id", "employer_id", "kind", "name", "label", "title", "function", "location", "country", "timezone",
                "tz_basis", "profile_url", "email", "email_key", "status", "last_contacted_at", "contact_type", "team",
                "created_at", "updated_at", "first_seen_at", "last_seen_at")
EMPLOYER_COLS = ("id", "name", "official_domain", "hq_country", "region", "sector", "careers_url", "excluded",
                 "exclude_reason", "notes", "origin", "created_at", "updated_at", "team_locations", "remote_policy",
                 "remote_label", "remote_label_basis", "remote_label_override")


class ImportError_(ValueError):
    pass


def stage_upload(runtime_dir: Path, raw: bytes, filename: str) -> str:
    if len(raw) > 200 * 1024 * 1024:
        raise ImportError_("file too large (200 MB at most)")
    token = "imp-" + secrets.token_hex(10)
    Path(runtime_dir).mkdir(parents=True, exist_ok=True)
    p = staged_path(runtime_dir, token)
    fd = os.open(str(p), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as fh:
        fh.write(raw)
    return token


def staged_path(runtime_dir: Path, token: str) -> Path:
    if not re.fullmatch(r"imp-[0-9a-f]{20}", token):
        raise ImportError_("bad import token")
    return Path(runtime_dir) / f"{token}.upload"


class Source:
    """Rows from a laptop database (read-only) or a safe export, behind one interface."""

    def __init__(self, path: Path):
        self.path = Path(path)
        head = self.path.read_bytes()[:16]
        self.kind = "sqlite" if head.startswith(b"SQLite format 3\x00") else "json"
        self.con = None
        self.data = None
        if self.kind == "sqlite":
            self.con = sqlite3.connect(f"file:{self.path}?mode=ro&immutable=1", uri=True)
            self.con.row_factory = lambda cur, row: {d[0]: row[i] for i, d in enumerate(cur.description)}
            ok = self.con.execute("PRAGMA integrity_check").fetchone()
            if next(iter(ok.values())) != "ok":
                raise ImportError_("the laptop database failed its integrity check; copy it again with ReachDesk stopped")
        else:
            try:
                self.data = json.loads(self.path.read_text(encoding="utf-8"))
            except (ValueError, UnicodeDecodeError):
                raise ImportError_("not a ReachDesk database or safe export")
            if self.data.get("format") != portability.BACKUP_FORMAT:
                raise ImportError_("not a ReachDesk safe export")

    def tables(self) -> set[str]:
        if self.con:
            return {r["name"] for r in self.con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        return set(self.data.get("tables", {}))

    def rows(self, table: str) -> list[dict]:
        if self.con:
            if table not in self.tables():
                return []
            return self.con.execute(f"SELECT * FROM {table}").fetchall()
        return list(self.data.get("tables", {}).get(table, []))

    def schema_version(self) -> int | None:
        if self.con:
            r = self.con.execute("SELECT value FROM meta WHERE key='schema_version'").fetchone() if "meta" in self.tables() else None
            return int(r["value"]) if r else None
        return None

    def control(self, key: str) -> str | None:
        if self.con and "controls" in self.tables():
            r = self.con.execute("SELECT value FROM controls WHERE key=?", (key,)).fetchone()
            return r["value"] if r else None
        return None

    def history(self) -> list[dict]:
        """Past outreach: what was approved and what happened to it."""
        if self.con:
            if "batch_items" not in self.tables():
                return []
            return self.con.execute(
                "SELECT bi.id AS item_id, bi.contact_id, bi.employer_id, bi.to_addr, bi.from_addr, bi.subject, bi.body, "
                "bi.state, b.mode, sa.dispatched_at, sa.state AS attempt_state, sa.provider_message_id, bi.updated_at "
                "FROM batch_items bi JOIN batches b ON b.id=bi.batch_id LEFT JOIN send_attempts sa ON sa.item_id=bi.id "
                "WHERE bi.state IN ('accepted','unknown_check_sent','failed_not_sent','not_sent_confirmed','dispatching')"
            ).fetchall()
        out = []
        for a in (self.data.get("history") or {}).get("send_attempts", []):
            out.append({"item_id": a.get("item_id"), "contact_id": None, "employer_id": None, "to_addr": a.get("to_addr"),
                        "from_addr": None, "subject": None, "body": None, "state": a.get("state"), "mode": a.get("mode"),
                        "dispatched_at": a.get("dispatched_at"), "attempt_state": a.get("state"),
                        "provider_message_id": a.get("provider_message_id"), "updated_at": a.get("dispatched_at")})
        return out

    def scheduled_live(self) -> int:
        if self.con and "batch_items" in self.tables():
            r = self.con.execute("SELECT COUNT(*) AS n FROM batch_items bi JOIN batches b ON b.id=bi.batch_id WHERE "
                                 "b.mode='live' AND bi.state IN ('scheduled','pending_approval')").fetchone()
            return int(r["n"])
        return 0

    def fingerprint(self) -> str:
        return sha256_hex(self.path.read_bytes())[:16]


def _restrictive(a: str | None, b: str | None) -> str:
    return a if STATUS_RANK.get(a or "active", 0) >= STATUS_RANK.get(b or "active", 0) else b


def _later(a: str | None, b: str | None) -> str | None:
    return max([x for x in (a, b) if x], default=None)


def _plan(db: Database, src: Source) -> dict:
    with db.conn() as c:
        have_emp = {r["id"] for r in c.execute("SELECT id FROM employers")}
        have_dom = {r["official_domain"]: r["id"] for r in c.execute("SELECT id, official_domain FROM employers WHERE "
                                                                     "official_domain IS NOT NULL")}
        have_ct = {r["id"]: r for r in c.execute("SELECT id, email_key, status, last_contacted_at FROM contacts")}
        have_key = {r["email_key"]: r["id"] for r in have_ct.values() if r["email_key"]}
        have_sup = {(r["kind"], r["value"]) for r in c.execute("SELECT kind, value FROM suppressions")}
        have_hist = {r["source_key"] for r in c.execute("SELECT source_key FROM imported_history")}
        have_drafts = {r["id"] for r in c.execute("SELECT id FROM drafts")}
        have_ev = {(r["contact_id"], r["at"], r["kind"]) for r in c.execute("SELECT contact_id, at, kind FROM events")}
    emp_map, new_emp = {}, []
    for e in src.rows("employers"):
        if e["id"] in have_emp:
            emp_map[e["id"]] = e["id"]
        elif e.get("official_domain") and e["official_domain"] in have_dom:
            emp_map[e["id"]] = have_dom[e["official_domain"]]
        else:
            emp_map[e["id"]] = e["id"]
            new_emp.append(e)
    new_ct, merge_ct, conflicts = [], [], []
    for ct in src.rows("contacts"):
        cur_id = ct["id"] if ct["id"] in have_ct else have_key.get(ct.get("email_key"))
        if cur_id:
            cur = have_ct[cur_id]
            status = _restrictive(cur["status"], ct.get("status"))
            last = _later(cur["last_contacted_at"], ct.get("last_contacted_at"))
            if status != cur["status"] or last != cur["last_contacted_at"]:
                merge_ct.append({"id": cur_id, "status": status, "last_contacted_at": last})
                conflicts.append({"person": ct.get("name") or ct.get("label"), "cloud": cur["status"],
                                  "laptop": ct.get("status"), "kept": status,
                                  "resolution": "most restrictive status and latest contact date kept"})
        else:
            new_ct.append(ct)
    sups = [s for s in src.rows("suppressions") if (s["kind"], s["value"]) not in have_sup]
    hist = []
    for h in src.history():
        key = f"{src.fingerprint()}:{h['item_id']}" if src.kind == "json" else f"item:{h['item_id']}"
        if key not in have_hist:
            hist.append({**h, "source_key": key})
    drafts = [d for d in src.rows("drafts") if d["id"] not in have_drafts]
    events = [e for e in src.rows("events") if e.get("source") == "manual" and
              (e.get("contact_id"), e.get("at"), e.get("kind")) not in have_ev]
    searches = src.rows("people_searches") if "people_searches" in src.tables() else []
    settings = [s for s in src.rows("settings") if s["key"] not in NEVER_SETTINGS]
    return {"emp_map": emp_map, "new_employers": new_emp, "new_contacts": new_ct, "merge_contacts": merge_ct,
            "conflicts": conflicts, "suppressions": sups, "history": hist, "drafts": drafts, "events": events,
            "searches": searches, "settings": settings,
            "excluded_employers": [e for e in src.rows("employers") if e.get("excluded")],
            "pauses": src.rows("company_pauses")}


def dry_run(db: Database, path: Path) -> dict:
    src = Source(path)
    plan = _plan(db, src)
    warnings = []
    if src.control("live_mode") == "1" and src.control("pause_all") != "1":
        warnings.append("Your laptop copy was in live mode and not paused. Press Pause all sending on the laptop and stop "
                        "it before importing, so the laptop and the cloud never send at the same time.")
    n_live = src.scheduled_live()
    if n_live:
        warnings.append(f"{n_live} live item(s) were scheduled on the laptop. They are not imported and the cloud will "
                        "not send them; cancel them on the laptop.")
    return {"format": f"{FORMAT[0]} v{FORMAT[1]}", "source": src.kind, "schema_version": src.schema_version(),
            "would_add": {"companies": len(plan["new_employers"]), "people": len(plan["new_contacts"]),
                          "suppressions": len(plan["suppressions"]), "past_messages": len(plan["history"]),
                          "drafts": len(plan["drafts"]), "outcomes": len(plan["events"]),
                          "saved_searches": len(plan["searches"])},
            "would_merge": {"people": len(plan["merge_contacts"])}, "conflicts": plan["conflicts"][:100],
            "warnings": warnings,
            "never_imported": ["approvals and scheduled items (no authority to send)", "signing keys, Gmail tokens, "
                               "sessions", "sealed evidence: every imported address needs a fresh check by discovery",
                               "confirmations for live sending (ceilings, profile, policy notes)"],
            "after_import": "All sending stays paused until you resume it."}


def apply(db: Database, path: Path, snapshot_dir: Path) -> dict:
    src = Source(path)
    plan = _plan(db, src)
    snap = portability.snapshot(db, snapshot_dir, "pre-import")
    imp = random_id("imp")
    now = clock.now_iso()
    added = {k: 0 for k in ("companies", "people", "merged_people", "suppressions", "past_messages", "drafts", "outcomes",
                            "saved_searches", "settings")}
    with db.tx() as c:
        for e in plan["new_employers"]:
            cols = [k for k in EMPLOYER_COLS if k in e]
            c.execute(f"INSERT OR IGNORE INTO employers({','.join(cols)}) VALUES({','.join('?' * len(cols))})",
                      [e[k] for k in cols])
            added["companies"] += 1
        for e in plan["excluded_employers"]:
            c.execute("UPDATE employers SET excluded=1, exclude_reason=COALESCE(exclude_reason, ?) WHERE id=?",
                      (e.get("exclude_reason") or "excluded on the laptop", plan["emp_map"].get(e["id"], e["id"])))
        for pz in plan["pauses"]:
            c.execute("INSERT OR IGNORE INTO company_pauses(employer_id, reason, created_at) VALUES(?,?,?)",
                      (plan["emp_map"].get(pz["employer_id"], pz["employer_id"]), pz["reason"], pz["created_at"]))
        for ct in plan["new_contacts"]:
            row = {k: ct.get(k) for k in CONTACT_COLS if k in ct}
            row["employer_id"] = plan["emp_map"].get(ct.get("employer_id"), ct.get("employer_id"))
            row.update({"route_state": "needs_review" if ct.get("email") else (ct.get("route_state") or "no_email"),
                        "email_evidence_id": None, "email_origin": "import", "email_class": "unavailable",
                        "origin": "import", "missing_evidence": jdumps(["a fresh check by discovery (imported record)"]),
                        "route_reasons": jdumps(["imported from your laptop; the address is not trusted until found again"])})
            for k in ("created_at", "updated_at"):
                row[k] = row.get(k) or now
            if row.get("email_key") and c.execute("SELECT 1 FROM contacts WHERE email_key=?", (row["email_key"],)).fetchone():
                continue
            cols = list(row)
            c.execute(f"INSERT OR IGNORE INTO contacts({','.join(cols)}) VALUES({','.join('?' * len(cols))})",
                      [row[k] for k in cols])
            added["people"] += 1
        for mc in plan["merge_contacts"]:
            c.execute("UPDATE contacts SET status=?, last_contacted_at=?, updated_at=? WHERE id=?",
                      (mc["status"], mc["last_contacted_at"], now, mc["id"]))
            added["merged_people"] += 1
        for s in plan["suppressions"]:
            c.execute("INSERT INTO suppressions(kind, value, display, reason, source, created_at) VALUES(?,?,?,?,?,?) "
                      "ON CONFLICT(kind, value) DO NOTHING", (s["kind"], s["value"], s["display"], s["reason"],
                                                              "laptop import", s["created_at"]))
            added["suppressions"] += 1
        for h in plan["history"]:
            c.execute("INSERT OR IGNORE INTO imported_history(id, import_id, source_key, kind, at, contact_id, employer_id, "
                      "to_addr, from_addr, subject, body, state, mode, provider_message_id, detail) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (random_id("ih"), imp, h["source_key"], "outreach", h.get("dispatched_at") or h.get("updated_at"),
                       h.get("contact_id"), plan["emp_map"].get(h.get("employer_id"), h.get("employer_id")), h.get("to_addr"),
                       h.get("from_addr"), h.get("subject"), h.get("body"), h.get("attempt_state") or h.get("state"),
                       h.get("mode"), h.get("provider_message_id"), None))
            added["past_messages"] += 1
            # Anyone the laptop may have emailed counts as contacted here too.
            if (h.get("attempt_state") or h.get("state")) in ("accepted", "unknown", "unknown_check_sent", "dispatching") \
                    and h.get("mode") == "live":
                when = h.get("dispatched_at") or now
                if h.get("contact_id"):
                    c.execute("UPDATE contacts SET last_contacted_at=MAX(COALESCE(last_contacted_at, ''), ?) WHERE id=?",
                              (when, h["contact_id"]))
                elif h.get("to_addr"):
                    c.execute("UPDATE contacts SET last_contacted_at=MAX(COALESCE(last_contacted_at, ''), ?) WHERE email_key=?",
                              (when, h["to_addr"].strip().lower()))
        for d in plan["drafts"]:
            if not c.execute("SELECT 1 FROM contacts WHERE id=?", (d["contact_id"],)).fetchone():
                continue
            row = dict(d)
            row["state"] = "review" if row.get("state") in ("frozen", "scheduled", "approved_pending") else row.get("state")
            cols = [k for k in row if k in _cols(c, "drafts")]
            c.execute(f"INSERT OR IGNORE INTO drafts({','.join(cols)}) VALUES({','.join('?' * len(cols))})", [row[k] for k in cols])
            added["drafts"] += 1
        for e in plan["events"]:
            if not c.execute("SELECT 1 FROM contacts WHERE id=?", (e.get("contact_id"),)).fetchone():
                continue
            c.execute("INSERT INTO events(at, contact_id, employer_id, job_id, kind, detail, source) VALUES(?,?,?,?,?,?,?)",
                      (e["at"], e["contact_id"], plan["emp_map"].get(e.get("employer_id"), e.get("employer_id")), None,
                       e["kind"], e.get("detail"), "manual"))
            added["outcomes"] += 1
            if e["kind"] in ("stop_contacting", "bounced"):
                c.execute("UPDATE contacts SET status=? WHERE id=?",
                          ("do_not_contact" if e["kind"] == "stop_contacting" else "bounced", e["contact_id"]))
        for s in plan["searches"]:
            sid = "sch_" + sha256_hex("laptop:" + s["id"])[:20]
            if c.execute("SELECT 1 FROM search_schedules WHERE id=?", (sid,)).fetchone():
                continue
            c.execute("INSERT INTO search_schedules(id, name, params, repeat, interval_minutes, state, paused_reason, "
                      "created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?)",
                      (sid, (s.get("name") or "Saved on the laptop")[:80], s["params"], 0, 360, "paused",
                       "imported from the laptop; review and resume", now, now))
            added["saved_searches"] += 1
        for s in plan["settings"]:
            if not c.execute("SELECT 1 FROM settings WHERE key=?", (s["key"],)).fetchone():
                c.execute("INSERT INTO settings(key, value, updated_at) VALUES(?,?,?)", (s["key"], s["value"], now))
                added["settings"] += 1
        c.execute("INSERT INTO controls(key, value, reason, updated_at) VALUES('pause_all','1',?,?) ON CONFLICT(key) DO "
                  "UPDATE SET value='1', reason=excluded.reason, updated_at=excluded.updated_at",
                  ("paused after importing laptop history; review before sending", now))
        c.execute("INSERT INTO import_log(id, kind, filename, created_at, summary, snapshot_path) VALUES(?,?,?,?,?,?)",
                  (imp, "laptop", Path(path).name, now, jdumps(added), str(snap)))
    db.audit("user", "import.laptop", None, None, added)
    try:
        Path(path).unlink()
    except OSError:
        pass
    return {"import_id": imp, "added": added, "snapshot": Path(snap).name,
            "note": "Imported. Sending is paused; imported addresses need a fresh check by discovery before use."}


def _cols(c, table: str) -> set[str]:
    return {r["name"] for r in c.execute(f"PRAGMA table_info({table})").fetchall()}


__all__ = ["dry_run", "apply", "stage_upload", "staged_path", "Source", "CONTACT_STOP_STATUSES"]
