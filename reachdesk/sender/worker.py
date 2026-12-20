"""The dedicated sender. Accepts only an approved item id. Loads the frozen content itself, verifies the signed
approval and the sealed evidence, re-runs every gate, builds and inspects the message, claims the item in a
transaction, hands the bytes to the transport and records the result. Never retries an uncertain outcome.
"""
from __future__ import annotations

import json
import os
import socket
from datetime import timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from .. import gate
from ..batches import item_hash
from ..db import Database
from ..scheduling import window_status
from ..security.keys import KeyStore
from ..security.seal import verify_approval
from ..util import clock
from ..util.logs import log
from ..util.text import jloads, random_id, sha256_hex
from .message import MessageError, build_message, inspect_message
from .transports import FakeTransport, SendOutcome

LEASE_SECONDS = 90
TERMINAL_WITHHOLD = {"approval_invalid", "approval_mismatch", "approval_expired", "approval_used", "message_check",
                     "evidence_invalid", "evidence_address", "evidence_swapped", "address_changed", "evidence_changed",
                     "suppressed", "contact_stopped", "route_not_eligible", "portal_only", "job_closed",
                     "employer_excluded", "eligibility_mismatch", "attachment_changed", "wrong_sender",
                     "source_changed", "evidence_stale", "already_contacted", "job_excluded", "batch_cancelled",
                     "evidence_employer", "geo_mismatch", "no_contact", "provider_not_allowed", "address_class"}


class SenderWorker:
    def __init__(self, db: Database, keys: KeyStore, *, worker_id: str | None = None,
                 sim_transport: FakeTransport | None = None, live_transport=None, live_account: str | None = None):
        self.db = db
        self.keys = keys
        self.worker_id = worker_id or f"w-{socket.gethostname()}-{os.getpid()}-{random_id('x')[-6:]}"
        self.sim = sim_transport or FakeTransport(db)
        self.live = live_transport
        self.live_account = live_account

    # ------------------------------------------------------------------------------------------ lease
    def acquire_lease(self) -> bool:
        now = clock.now()
        cur = self.db.execute(
            "UPDATE worker_lease SET holder=?, acquired_at=?, heartbeat_at=?, expires_at=?, pid=?, mode=? "
            "WHERE id=1 AND (holder IS NULL OR expires_at IS NULL OR expires_at < ? OR holder=?)",
            (self.worker_id, clock.iso(now), clock.iso(now), clock.iso(now + timedelta(seconds=LEASE_SECONDS)),
             os.getpid(), "live" if self.live else "simulation", clock.iso(now), self.worker_id))
        return cur == 1

    def heartbeat(self, next_item: dict | None = None) -> bool:
        now = clock.now()
        cur = self.db.execute("UPDATE worker_lease SET heartbeat_at=?, expires_at=?, next_due_item=?, next_due_at=? "
                              "WHERE id=1 AND holder=?",
                              (clock.iso(now), clock.iso(now + timedelta(seconds=LEASE_SECONDS)),
                               (next_item or {}).get("id"), (next_item or {}).get("scheduled_utc"), self.worker_id))
        return cur == 1

    def release(self) -> None:
        self.db.execute("UPDATE worker_lease SET holder=NULL, expires_at=NULL WHERE id=1 AND holder=?", (self.worker_id,))

    def holds_lease(self) -> bool:
        row = self.db.one("SELECT holder, expires_at FROM worker_lease WHERE id=1")
        return bool(row and row["holder"] == self.worker_id and clock.parse_iso(row["expires_at"]) > clock.now())

    # ------------------------------------------------------------------------------------------ recovery
    def recover(self) -> int:
        """Anything left 'dispatching' may have reached the provider. Hold it as unknown; never resend."""
        n = 0
        with self.db.tx() as c:
            for a in c.execute("SELECT * FROM send_attempts WHERE state='dispatching'").fetchall():
                c.execute("UPDATE send_attempts SET state='unknown', error=?, finished_at=? WHERE id=?",
                          ("worker stopped after hand-off could have started", clock.now_iso(), a["id"]))
                c.execute("UPDATE batch_items SET state='unknown_check_sent', state_reason=?, updated_at=? WHERE id=?",
                          ("Unknown — check Sent in Gmail", clock.now_iso(), a["item_id"]))
                self.db.audit("sender", "attempt.unknown_after_restart", "batch_item", a["item_id"], None, conn=c)
                n += 1
        return n

    # ------------------------------------------------------------------------------------------ loop
    def due_items(self) -> list[dict]:
        return self.db.all("SELECT * FROM batch_items WHERE state='scheduled' AND scheduled_utc <= ? "
                           "ORDER BY scheduled_utc, seq", (clock.now_iso(),))

    def next_item(self) -> dict | None:
        return self.db.one("SELECT id, scheduled_utc FROM batch_items WHERE state='scheduled' ORDER BY scheduled_utc LIMIT 1")

    def tick(self) -> list[dict]:
        """Process due items. At most one dispatch per tick so spacing holds and no burst follows a wake-up."""
        if not self.holds_lease() and not self.acquire_lease():
            return [{"status": "not_leader"}]
        results = []
        for it in self.due_items():
            r = self.process(it["id"])
            results.append(r)
            if r.get("status") in ("accepted", "uncertain", "rejected"):
                break
        self.heartbeat(self.next_item())
        return results

    # ------------------------------------------------------------------------------------------ one item
    def _withhold(self, item_id: str, code: str, message: str, terminal: bool = True) -> dict:
        if terminal:
            with self.db.tx() as c:
                c.execute("UPDATE batch_items SET state='withheld', state_reason=?, updated_at=? WHERE id=? AND state='scheduled'",
                          (f"{code}: {message}", clock.now_iso(), item_id))
                c.execute("UPDATE drafts SET state='review' WHERE id=(SELECT draft_id FROM batch_items WHERE id=?) "
                          "AND state='scheduled'", (item_id,))
                self.db.audit("sender", "item.withheld", "batch_item", item_id, {"code": code, "message": message}, conn=c)
        return {"status": "withheld" if terminal else "waiting", "item_id": item_id, "code": code, "message": message}

    def _caps(self, c, settings: dict, now) -> str | None:
        hourly = int(settings.get("hourly_cap", 3))
        daily = int(settings.get("daily_cap", 10))
        spacing = int(settings.get("min_spacing_minutes", 7))
        q = "SELECT COUNT(*) AS n FROM send_attempts WHERE dispatched_at >= ? AND state IN ('dispatching','accepted','unknown')"
        if c.execute(q, (clock.iso(now - timedelta(minutes=60)),)).fetchone()["n"] >= hourly:
            return f"hourly ceiling ({hourly}) reached"
        utz = ZoneInfo(settings.get("user_timezone", "Asia/Kolkata"))
        local_midnight = now.astimezone(utz).replace(hour=0, minute=0, second=0, microsecond=0)
        if c.execute(q, (clock.iso(local_midnight),)).fetchone()["n"] >= daily:
            return f"daily ceiling ({daily}) reached"
        if c.execute(q, (clock.iso(now - timedelta(minutes=spacing)),)).fetchone()["n"] > 0:
            return f"minimum spacing ({spacing} min) not yet passed"
        return None

    def process(self, item_id: str) -> dict:
        now = clock.now()
        settings = self.db.all_settings()
        it = self.db.one("SELECT * FROM batch_items WHERE id=?", (item_id,))
        if not it or it["state"] != "scheduled":
            return {"status": "skip", "item_id": item_id, "message": "not scheduled"}
        paused, why = self.db.is_paused()
        if paused:
            return {"status": "waiting", "item_id": item_id, "code": "paused", "message": why or "paused"}
        ws = window_status(now, it)
        if ws == "early":
            return {"status": "waiting", "item_id": item_id, "code": "early", "message": "not yet in window"}
        if ws == "missed":
            with self.db.tx() as c:
                c.execute("UPDATE batch_items SET state='missed_needs_review', state_reason=?, updated_at=? WHERE id=? AND state='scheduled'",
                          ("approved window passed (laptop asleep, offline or worker stopped)", clock.now_iso(), item_id))
                c.execute("UPDATE drafts SET state='review' WHERE id=? AND state='scheduled'", (it["draft_id"],))
                self.db.audit("sender", "item.missed", "batch_item", item_id, None, conn=c)
            return {"status": "missed", "item_id": item_id}
        batch = self.db.one("SELECT * FROM batches WHERE id=?", (it["batch_id"],))
        if not batch or batch["state"] != "approved":
            return self._withhold(item_id, "batch_cancelled", "batch is not approved")
        appr = self.db.one("SELECT * FROM approvals WHERE item_id=?", (item_id,))
        ok, why, payload = verify_approval(self.keys, appr)
        if not ok:
            return self._withhold(item_id, "approval_invalid", why)
        if appr["revoked_at"]:
            return self._withhold(item_id, "approval_invalid", "approval revoked")
        if appr["consumed_at"]:
            return self._withhold(item_id, "approval_used", "approval already used")
        if clock.parse_iso(appr["expires_at"]) < now:
            return self._withhold(item_id, "approval_expired", "approval expired")
        # The approval must describe exactly this frozen item.
        mism = []
        if item_hash(it) != it["item_hash"] or payload["item_hash"] != it["item_hash"]:
            mism.append("item content")
        for k, col in [("to_addr", "to_addr"), ("from_addr", "from_addr"), ("evidence_id", "evidence_id"),
                       ("evidence_seal_sha256", "evidence_seal_sha256"), ("contact_id", "contact_id"),
                       ("employer_id", "employer_id"), ("job_id", "job_id"), ("window_start_utc", "window_start_utc"),
                       ("window_end_utc", "window_end_utc"), ("scheduled_utc", "scheduled_utc"),
                       ("attachment_sha256", "attachment_sha256"), ("batch_id", "batch_id")]:
            if payload.get(k) != it.get(col):
                mism.append(k)
        if payload.get("subject_sha256") != sha256_hex(it["subject"]) or payload.get("body_sha256") != sha256_hex(it["body"]):
            mism.append("subject/body")
        if payload.get("mode") != batch["mode"] or payload.get("freeze_digest") != batch["freeze_digest"]:
            mism.append("batch binding")
        if "view" in payload and payload.get("view") != it.get("view"):
            mism.append("view")
        if mism:
            return self._withhold(item_id, "approval_mismatch", "approval does not match item: " + ", ".join(mism))
        mode = payload["mode"]
        # Gates against current state.
        with self.db.conn() as c:
            contact = c.execute("SELECT * FROM contacts WHERE id=?", (it["contact_id"],)).fetchone()
            employer = c.execute("SELECT * FROM employers WHERE id=?", (it["employer_id"],)).fetchone() if it["employer_id"] else None
            job = c.execute("SELECT * FROM jobs WHERE id=?", (it["job_id"],)).fetchone() if it["job_id"] else None
            fails = []
            fails += gate.suppression_failures(c, payload["to_addr"], employer)
            fails += gate.contact_failures(contact, payload["to_addr"], payload["evidence_id"],
                                           allow_provider_reported=bool(settings.get("allow_provider_reported")))
            fails += gate.view_failures(employer, payload.get("view", it.get("view")))
            fails += gate.evidence_failures(c, self.keys, payload["evidence_id"], payload["to_addr"], it["employer_id"],
                                            int(settings.get("evidence_max_age_days", 30)),
                                            expected_seal_sha=payload["evidence_seal_sha256"])
            fails += gate.job_employer_failures(c, job, employer, payload["purpose"])
            if contact:
                fails += [f for f in gate.history_failures(c, contact, it["employer_id"], payload["purpose"],
                                                           int(settings.get("employer_cooldown_days", 14)),
                                                           exclude_item=item_id,
                                                           follow_ups_enabled=bool(settings.get("follow_ups_enabled")))
                          if f["code"] != "active_elsewhere"]
            if mode == "live":
                country = (job or {}).get("primary_country") or (contact or {}).get("country") or \
                    (employer or {}).get("hq_country")
                fails += gate.live_failures(c, self.db, country=country, sender_account=payload["from_addr"])
            cap = self._caps(c, settings, now)
        transient = [f for f in fails if f["code"] in ("company_paused", "job_unverified", "live_mode_off",
                                                        "gmail_disconnected", "policy_unconfirmed")]
        terminal = [f for f in fails if f not in transient]
        if terminal:
            return self._withhold(item_id, terminal[0]["code"], terminal[0]["message"])
        if transient:
            return {"status": "waiting", "item_id": item_id, "code": transient[0]["code"], "message": transient[0]["message"]}
        if cap:
            return {"status": "waiting", "item_id": item_id, "code": "cap", "message": cap}
        # Transport for this approval's mode only. Simulation approvals can never use Gmail.
        if mode == "simulation":
            transport = self.sim
        else:
            if self.live is None or not self.live_account:
                return {"status": "waiting", "item_id": item_id, "code": "gmail_unavailable",
                        "message": "live item due but the sender has no Gmail connection"}
            if self.live_account != payload["from_addr"]:
                self._invalidate_live(f"signed-in account {self.live_account} is not the approved sender")
                return self._withhold(item_id, "wrong_sender", "signed-in Gmail account is not the approved sender")
            transport = self.live
            problem = transport.verify_account(payload["from_addr"])
            if problem:
                self.db.set_control("pause_all", "1", f"Gmail account check failed: {problem}", "sender")
                return {"status": "waiting", "item_id": item_id, "code": "account_check", "message": problem}
        # Build from frozen values only, then inspect the exact bytes.
        attachment = None
        if it["attachment_sha256"]:
            try:
                data = Path(it["attachment_path"]).read_bytes()
            except OSError:
                return self._withhold(item_id, "attachment_changed", "approved attachment file missing")
            if sha256_hex(data) != it["attachment_sha256"]:
                return self._withhold(item_id, "attachment_changed", "attachment bytes differ from the approved file")
            attachment = (it["attachment_name"], data)
        try:
            raw = build_message(from_addr=payload["from_addr"], to_addr=payload["to_addr"], subject=it["subject"],
                                body=it["body"], attachment=attachment)
        except MessageError as exc:
            return self._withhold(item_id, "message_check", str(exc))
        problems = inspect_message(raw, expected_from=payload["from_addr"], expected_to=payload["to_addr"],
                                   expected_subject=it["subject"], expected_body=it["body"],
                                   expected_attachment_sha256=it["attachment_sha256"],
                                   expected_attachment_name=it["attachment_name"])
        if problems:
            return self._withhold(item_id, "message_check", "; ".join(problems))
        # Claim: final re-check of pause/suppression/state inside the same transaction that marks it dispatching.
        attempt_key = appr["nonce"]
        with self.db.tx() as c:
            p = c.execute("SELECT value, reason FROM controls WHERE key='pause_all'").fetchone()
            if p and p["value"] == "1":
                return {"status": "waiting", "item_id": item_id, "code": "paused", "message": p["reason"] or "paused"}
            cur = c.execute("SELECT state FROM batch_items WHERE id=?", (item_id,)).fetchone()
            if not cur or cur["state"] != "scheduled":
                return {"status": "skip", "item_id": item_id, "message": "claimed elsewhere"}
            if gate.suppression_failures(c, payload["to_addr"], employer):
                return self._withhold_in_tx(c, item_id, "suppressed", "suppressed just before dispatch")
            st = c.execute("SELECT status FROM contacts WHERE id=?", (it["contact_id"],)).fetchone()
            if not st or st["status"] in gate.CONTACT_STOP_STATUSES:
                return self._withhold_in_tx(c, item_id, "contact_stopped", "contact stopped just before dispatch")
            if c.execute("SELECT 1 FROM company_pauses WHERE employer_id=?", (it["employer_id"] or "-",)).fetchone():
                return {"status": "waiting", "item_id": item_id, "code": "company_paused", "message": "company paused"}
            cap = self._caps(c, settings, now)
            if cap:
                return {"status": "waiting", "item_id": item_id, "code": "cap", "message": cap}
            upd = c.execute("UPDATE batch_items SET state='dispatching', claim_worker=?, claimed_at=?, updated_at=? "
                            "WHERE id=? AND state='scheduled'", (self.worker_id, clock.now_iso(), clock.now_iso(), item_id))
            if upd.rowcount != 1:
                return {"status": "skip", "item_id": item_id, "message": "claimed elsewhere"}
            c.execute("UPDATE approvals SET consumed_at=?, consumed_by=? WHERE id=? AND consumed_at IS NULL",
                      (clock.now_iso(), self.worker_id, appr["id"]))
            c.execute("INSERT INTO send_attempts(send_key, item_id, approval_id, worker_id, mode, transport, to_addr, "
                      "from_addr, employer_id, contact_id, state, checks, claimed_at, dispatched_at, raw_sha256, raw_size) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (attempt_key, item_id, appr["id"], self.worker_id, mode, transport.name, payload["to_addr"],
                       payload["from_addr"], it["employer_id"], it["contact_id"], "dispatching",
                       json.dumps({"approval": "valid", "evidence": "valid", "gates": "passed", "message": "inspected"}),
                       clock.now_iso(), clock.now_iso(), sha256_hex(raw), len(raw)))
            self.db.audit("sender", "item.dispatching", "batch_item", item_id, {"mode": mode, "transport": transport.name}, conn=c)
        # Hand-off. Anything that escapes here leaves the attempt 'dispatching' → recover() marks it unknown.
        try:
            outcome = transport.send(raw, item_id=item_id, to_addr=payload["to_addr"], from_addr=payload["from_addr"],
                                     subject=it["subject"])
        except Exception as exc:  # noqa: BLE001 - any failure after hand-off began is uncertain
            outcome = SendOutcome("uncertain", detail=f"transport error after hand-off: {exc.__class__.__name__}")
        self._record(item_id, it, outcome)
        return {"status": outcome.status, "item_id": item_id, "message_id": outcome.message_id, "detail": outcome.detail}

    def _withhold_in_tx(self, c, item_id: str, code: str, message: str) -> dict:
        c.execute("UPDATE batch_items SET state='withheld', state_reason=?, updated_at=? WHERE id=? AND state='scheduled'",
                  (f"{code}: {message}", clock.now_iso(), item_id))
        self.db.audit("sender", "item.withheld", "batch_item", item_id, {"code": code}, conn=c)
        return {"status": "withheld", "item_id": item_id, "code": code, "message": message}

    def _record(self, item_id: str, it: dict, outcome: SendOutcome) -> None:
        now = clock.now_iso()
        with self.db.tx() as c:
            if outcome.status == "accepted":
                c.execute("UPDATE send_attempts SET state='accepted', provider_message_id=?, provider_thread_id=?, "
                          "provider_detail=?, finished_at=? WHERE item_id=?",
                          (outcome.message_id, outcome.thread_id, outcome.detail, now, item_id))
                c.execute("UPDATE batch_items SET state='accepted', state_reason=?, updated_at=? WHERE id=?",
                          (outcome.detail, now, item_id))
                c.execute("UPDATE contacts SET last_contacted_at=? WHERE id=?", (now, it["contact_id"]))
                c.execute("UPDATE drafts SET state='sent' WHERE id=?", (it["draft_id"],))
                c.execute("INSERT INTO events(at, contact_id, employer_id, job_id, kind, detail, source) VALUES(?,?,?,?,?,?,?)",
                          (now, it["contact_id"], it["employer_id"], it["job_id"], "outreach_accepted",
                           json.dumps({"item_id": item_id, "subject": it["subject"], "mode": "see batch"}), "sender"))
            elif outcome.status == "rejected":
                c.execute("UPDATE send_attempts SET state='rejected', error=?, finished_at=? WHERE item_id=?",
                          (outcome.detail, now, item_id))
                c.execute("UPDATE batch_items SET state='failed_not_sent', state_reason=?, updated_at=? WHERE id=?",
                          (outcome.detail, now, item_id))
                c.execute("UPDATE drafts SET state='review' WHERE id=?", (it["draft_id"],))
            else:
                c.execute("UPDATE send_attempts SET state='unknown', error=?, finished_at=? WHERE item_id=?",
                          (outcome.detail, now, item_id))
                c.execute("UPDATE batch_items SET state='unknown_check_sent', state_reason=?, updated_at=? WHERE id=?",
                          ("Unknown — check Sent in Gmail. " + (outcome.detail or ""), now, item_id))
            self.db.audit("sender", f"attempt.{outcome.status}", "batch_item", item_id, {"detail": outcome.detail}, conn=c)
        if outcome.pause_reason:
            self.db.set_control("pause_all", "1", outcome.pause_reason, "sender")

    def _invalidate_live(self, reason: str) -> None:
        with self.db.tx() as c:
            for r in c.execute("SELECT bi.id FROM batch_items bi JOIN batches b ON b.id=bi.batch_id WHERE b.mode='live' "
                               "AND bi.state IN ('pending_approval','scheduled')").fetchall():
                c.execute("UPDATE batch_items SET state='withheld', state_reason=?, updated_at=? WHERE id=?",
                          (f"wrong_sender: {reason}", clock.now_iso(), r["id"]))
                c.execute("UPDATE approvals SET revoked_at=?, revoke_reason=? WHERE item_id=? AND revoked_at IS NULL",
                          (clock.now_iso(), reason, r["id"]))
            self.db.audit("sender", "live.invalidated", None, None, {"reason": reason}, conn=c)


def invalidate_pending_live(db: Database, reason: str) -> int:
    n = 0
    with db.tx() as c:
        for r in c.execute("SELECT bi.id FROM batch_items bi JOIN batches b ON b.id=bi.batch_id WHERE b.mode='live' "
                           "AND bi.state IN ('pending_approval','scheduled')").fetchall():
            c.execute("UPDATE batch_items SET state='withheld', state_reason=?, updated_at=? WHERE id=?",
                      (f"sender account changed: {reason}", clock.now_iso(), r["id"]))
            c.execute("UPDATE approvals SET revoked_at=?, revoke_reason=? WHERE item_id=? AND revoked_at IS NULL",
                      (clock.now_iso(), reason, r["id"]))
            n += 1
        db.audit("sender", "live.invalidated", None, None, {"reason": reason, "items": n}, conn=c)
    return n
