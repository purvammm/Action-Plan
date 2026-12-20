"""Review → freeze → approve. Approval creates one signed, single-use grant per frozen item.

* No preselection and no filters: callers pass exact draft ids.
* Recipient addresses are never accepted from callers. Each To address is taken from the contact's sealed evidence.
* A frozen batch is immutable (database triggers + signed item hashes). Editing a draft cancels its pending item.
"""
from __future__ import annotations

import os
import re
import shutil
from datetime import timedelta
from pathlib import Path

from . import gate
from .db import Database
from .drafting import quality
from .scheduling import Planner, resolve_tz
from .security.keys import KeyStore
from .security.seal import approval_payload, evidence_seal_digest, header_safe, sign_approval
from .util import clock
from .util.text import canonical_json, jdumps, jloads, random_id, sha256_hex

SIM_SENDER = "simulated-sender@reachdesk.invalid"
MAX_BATCH = 50
URL_RX = re.compile(r"https?://[^\s<>()\"']+")


class BatchError(ValueError):
    pass


def item_hash(item: dict) -> str:
    keys = ["batch_id", "seq", "draft_id", "draft_version", "contact_id", "employer_id", "job_id", "purpose", "to_addr",
            "evidence_id", "evidence_seal_sha256", "from_addr", "subject", "body", "links", "attachment_name",
            "attachment_sha256", "attachment_size", "recipient_tz", "scheduled_utc", "window_start_utc",
            "window_end_utc"]
    return sha256_hex(canonical_json({k: item.get(k) for k in keys}))


def compute_freeze_digest(batch: dict, items: list[dict]) -> str:
    header = {k: batch[k] for k in ("id", "mode", "sender_account", "item_count", "approve_by")}
    return sha256_hex(canonical_json({"batch": header, "items": [i["item_hash"] for i in sorted(items, key=lambda x: x["seq"])]}))


def _sender_account(db: Database, mode: str) -> str:
    if mode == "simulation":
        return SIM_SENDER
    acct = db.get_control("gmail_account")
    if not acct or not acct["value"]:
        raise BatchError("Gmail is not connected; live batches need a verified sender account")
    return acct["value"]


def _load_context(c, draft_id: str) -> dict:
    d = c.execute("SELECT * FROM drafts WHERE id=?", (draft_id,)).fetchone()
    if not d:
        raise BatchError(f"unknown draft {draft_id}")
    contact = c.execute("SELECT * FROM contacts WHERE id=?", (d["contact_id"],)).fetchone()
    job = c.execute("SELECT * FROM jobs WHERE id=?", (d["job_id"],)).fetchone() if d["job_id"] else None
    employer = c.execute("SELECT * FROM employers WHERE id=?", (contact["employer_id"],)).fetchone() if contact else None
    return {"draft": d, "contact": contact, "job": job, "employer": employer}


def item_failures(db: Database, keys: KeyStore, c, ctx: dict, mode: str, sender_account: str,
                  exclude_item: str | None = None) -> list[dict]:
    d, contact, job, employer = ctx["draft"], ctx["contact"], ctx["job"], ctx["employer"]
    settings = db.all_settings()
    out: list[dict] = []
    if d["state"] not in ("review", "approved_pending", "scheduled"):
        out.append(gate.fail("draft_state", f"draft is '{d['state']}'"))
    if not contact or not contact.get("email") or not contact.get("email_evidence_id"):
        out.append(gate.fail("no_source_address", "no source-backed address for this contact"))
        return out
    addr = contact["email"]
    out += gate.suppression_failures(c, addr, employer)
    out += gate.contact_failures(contact, addr, contact["email_evidence_id"],
                                 allow_provider_reported=bool(settings.get("allow_provider_reported")))
    out += gate.evidence_failures(c, keys, contact["email_evidence_id"], addr, contact.get("employer_id"),
                                  int(settings.get("evidence_max_age_days", 30)))
    out += gate.job_employer_failures(c, job, employer, d["purpose"])
    out += gate.view_failures(employer, d.get("view"))
    out += gate.history_failures(c, contact, contact.get("employer_id"), d["purpose"],
                                 int(settings.get("employer_cooldown_days", 14)), exclude_item=exclude_item,
                                 follow_ups_enabled=bool(settings.get("follow_ups_enabled")))
    # The writing rules are re-checked on the exact text now, so an older draft cannot skip a newer rule.
    q = quality.recheck_row(c, d, contact, employer, job)
    for issue in q.get("issues", []):
        if issue.get("severity") == "block":
            out.append(gate.fail("quality_" + issue["code"], issue["message"]))
    if not header_safe(d["subject"]):
        out.append(gate.fail("subject_unsafe", "subject contains a line break or control character"))
    if d["attachment_resume_id"]:
        r = c.execute("SELECT * FROM resumes WHERE id=?", (d["attachment_resume_id"],)).fetchone()
        if not r:
            out.append(gate.fail("attachment_missing", "selected résumé not found"))
        elif not r["previewed_at"]:
            out.append(gate.fail("attachment_not_previewed", "preview the résumé before including it"))
    if mode == "live":
        country = (job or {}).get("primary_country") or contact.get("country") or (employer or {}).get("hq_country")
        out += gate.live_failures(c, db, country=country, sender_account=sender_account)
    return out


def _busy(c) -> list[dict]:
    rows = c.execute("SELECT scheduled_utc AS at, employer_id FROM batch_items WHERE state IN "
                     "('pending_approval','scheduled','claimed','dispatching')").fetchall()
    rows += c.execute("SELECT dispatched_at AS at, employer_id FROM send_attempts WHERE dispatched_at IS NOT NULL "
                      "AND state IN ('dispatching','accepted','unknown')").fetchall()
    return [{"at": clock.parse_iso(r["at"]), "employer_id": r["employer_id"]} for r in rows if r["at"]]


def plan(db: Database, keys: KeyStore, draft_ids: list[str], mode: str, overrides: dict | None = None) -> dict:
    """Non-binding preview of eligibility and schedule for the exact drafts given."""
    _validate_request(draft_ids, mode)
    settings = db.all_settings()
    sender = _sender_account(db, mode)
    overrides = overrides or {}
    included, excluded = [], []
    seen_addr, seen_emp = set(), set()
    with db.conn() as c:
        planner = Planner(settings, _busy(c))
        for did in draft_ids:
            ctx = _load_context(c, did)
            fails = item_failures(db, keys, c, ctx, mode, sender)
            contact, job, employer = ctx["contact"], ctx["job"], ctx["employer"]
            if contact and contact.get("email"):
                if contact["email_key"] in seen_addr:
                    fails.append(gate.fail("duplicate_address", "same address appears twice in this selection"))
                if contact.get("employer_id") in seen_emp and int(settings.get("max_active_contacts_per_employer", 1)) <= 1:
                    fails.append(gate.fail("one_per_employer", "only one contact per employer at a time"))
            if fails:
                excluded.append({"draft_id": did, "contact": (contact or {}).get("label"),
                                 "employer": (employer or {}).get("name"), "reasons": fails})
                continue
            seen_addr.add(contact["email_key"])
            seen_emp.add(contact.get("employer_id"))
            tz, basis, certain = resolve_tz(contact, job, settings.get("user_timezone", "Asia/Kolkata"), employer)
            earliest = clock.parse_iso(overrides.get(did)) if overrides.get(did) else None
            slot = planner.place(employer_id=contact.get("employer_id"), tz=tz, tz_basis=basis, tz_certain=certain,
                                 country=(job or {}).get("primary_country") or contact.get("country") or
                                 (employer or {}).get("hq_country"), earliest=earliest)
            if slot is None:
                excluded.append({"draft_id": did, "contact": contact.get("label"), "employer": employer.get("name"),
                                 "reasons": [gate.fail("no_slot", "no slot within 21 days under your ceilings and cooldowns")]})
                continue
            max_end = clock.now() + timedelta(days=int(settings.get("approval_max_days", 10)))
            if slot.window_end_utc > max_end:
                excluded.append({"draft_id": did, "contact": contact.get("label"), "employer": employer.get("name"),
                                 "reasons": [gate.fail("beyond_max", "first available slot is beyond the approval lifetime")]})
                continue
            included.append({"draft_id": did, "ctx": ctx, "slot": slot})
    per_day: dict[str, int] = {}
    from zoneinfo import ZoneInfo
    for inc in included:
        day = inc["slot"].scheduled_utc.astimezone(ZoneInfo(settings.get("user_timezone", "Asia/Kolkata"))).date().isoformat()
        per_day[day] = per_day.get(day, 0) + 1
    return {"mode": mode, "sender_account": sender, "included": included, "excluded": excluded, "per_day": per_day,
            "limits": {"daily_cap": settings.get("daily_cap"), "hourly_cap": settings.get("hourly_cap"),
                       "min_spacing_minutes": settings.get("min_spacing_minutes"),
                       "employer_cooldown_days": settings.get("employer_cooldown_days"),
                       "max_per_batch": MAX_BATCH}}


def _validate_request(draft_ids, mode) -> None:
    if mode not in ("simulation", "live"):
        raise BatchError("mode must be 'simulation' or 'live'")
    if not isinstance(draft_ids, list) or not draft_ids or not all(isinstance(d, str) and len(d) < 64 for d in draft_ids):
        raise BatchError("select specific drafts (list of draft ids)")
    if len(set(draft_ids)) != len(draft_ids):
        raise BatchError("duplicate draft ids")
    if len(draft_ids) > MAX_BATCH:
        raise BatchError(f"at most {MAX_BATCH} items per batch")


def freeze(db: Database, keys: KeyStore, paths, draft_ids: list[str], mode: str, overrides: dict | None = None,
           actor: str = "user") -> dict:
    p = plan(db, keys, draft_ids, mode, overrides)
    if not p["included"]:
        raise BatchError("nothing eligible to freeze: " + "; ".join(
            f"{e.get('contact')}: {e['reasons'][0]['message']}" for e in p["excluded"][:5]))
    settings = db.all_settings()
    bid = random_id("batch")
    approve_by = clock.iso(clock.now() + timedelta(minutes=int(settings.get("freeze_ttl_minutes", 45))))
    items = []
    frozen_dir = Path(paths.frozen) / bid
    for seq, inc in enumerate(p["included"], start=1):
        ctx, slot = inc["ctx"], inc["slot"]
        d, contact, job, employer = ctx["draft"], ctx["contact"], ctx["job"], ctx["employer"]
        with db.conn() as c:
            ev = c.execute("SELECT * FROM evidence WHERE id=?", (contact["email_evidence_id"],)).fetchone()
        att_name = att_sha = att_path = None
        att_size = None
        if d["attachment_resume_id"]:
            r = db.one("SELECT * FROM resumes WHERE id=?", (d["attachment_resume_id"],))
            data = Path(r["stored_path"]).read_bytes()
            if sha256_hex(data) != r["sha256"]:
                raise BatchError("résumé file changed since it was added; add it again and preview it")
            frozen_dir.mkdir(parents=True, exist_ok=True)
            att_path = str(frozen_dir / f"{seq:03d}-{r['sha256'][:12]}.pdf")
            shutil.copyfile(r["stored_path"], att_path)
            # Read-only. Group-readable because on a server the sender runs as another user in the same group
            # (the folder itself stays private to that group; on a laptop it is private to you).
            os.chmod(att_path, 0o440)
            att_name, att_sha, att_size = r["filename"], r["sha256"], len(data)
        item = {
            "id": random_id("item"), "batch_id": bid, "seq": seq, "draft_id": d["id"], "draft_version": d["version"],
            "contact_id": contact["id"], "employer_id": contact.get("employer_id"), "job_id": d["job_id"],
            "purpose": d["purpose"], "to_addr": contact["email"], "evidence_id": ev["id"],
            "evidence_seal_sha256": evidence_seal_digest(ev), "contact_name": contact.get("name") or contact.get("label"),
            "employer_name": (employer or {}).get("name"), "job_title": (job or {}).get("title"),
            "source_url": ev["source_url"], "from_addr": p["sender_account"], "subject": d["subject"],
            "body": d["body"], "links": jdumps(URL_RX.findall(d["body"])), "attachment_name": att_name,
            "attachment_sha256": att_sha, "attachment_path": att_path, "attachment_size": att_size,
            "recipient_tz": slot.tz, "tz_basis": slot.tz_basis, "scheduled_utc": clock.iso(slot.scheduled_utc),
            "window_start_utc": clock.iso(slot.window_start_utc), "window_end_utc": clock.iso(slot.window_end_utc),
            "state": "pending_approval", "updated_at": clock.now_iso(),
        }
        item["item_hash"] = item_hash(item)
        # Labels for results and the geographic gate. `view` is also bound in the signed approval.
        item["subject_style"] = d.get("subject_style")
        item["view"] = d.get("view")
        items.append(item)
    batch = {"id": bid, "mode": mode, "sender_account": p["sender_account"], "state": "frozen",
             "item_count": len(items), "created_at": clock.now_iso(), "approve_by": approve_by,
             "exclusions": jdumps(p["excluded"]), "summary": jdumps({"per_day": p["per_day"], "limits": p["limits"]})}
    batch["freeze_digest"] = compute_freeze_digest(batch, items)
    with db.tx() as c:
        cols = list(batch.keys())
        c.execute(f"INSERT INTO batches ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})", [batch[k] for k in cols])
        for it in items:
            cols = list(it.keys())
            c.execute(f"INSERT INTO batch_items ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})", [it[k] for k in cols])
            c.execute("UPDATE drafts SET state='frozen', updated_at=? WHERE id=?", (clock.now_iso(), it["draft_id"]))
        db.audit(actor, "batch.frozen", "batch", bid, {"mode": mode, "items": len(items), "excluded": len(p["excluded"])}, conn=c)
    return view(db, bid)


def view(db: Database, batch_id: str) -> dict:
    b = db.one("SELECT * FROM batches WHERE id=?", (batch_id,))
    if not b:
        raise BatchError("unknown batch")
    items = db.all("SELECT * FROM batch_items WHERE batch_id=? ORDER BY seq", (batch_id,))
    settings = db.all_settings()
    from zoneinfo import ZoneInfo
    utz = ZoneInfo(settings.get("user_timezone", "Asia/Kolkata"))
    out_items = []
    for it in items:
        rtz = ZoneInfo(it["recipient_tz"])
        s = clock.parse_iso(it["scheduled_utc"])
        ws, we = clock.parse_iso(it["window_start_utc"]), clock.parse_iso(it["window_end_utc"])
        out_items.append({**{k: it[k] for k in ("id", "seq", "draft_id", "contact_id", "to_addr", "contact_name",
                                                 "employer_name", "job_title", "source_url", "subject", "body",
                                                 "attachment_name", "attachment_sha256", "recipient_tz", "tz_basis",
                                                 "state", "state_reason", "purpose", "from_addr", "view",
                                                 "subject_style")},
                          "links": jloads(it["links"], []),
                          "scheduled_user_local": s.astimezone(utz).strftime("%a %d %b %H:%M %Z"),
                          "scheduled_recipient_local": s.astimezone(rtz).strftime("%a %d %b %H:%M %Z"),
                          "window_recipient_local": f"{ws.astimezone(rtz).strftime('%a %d %b %H:%M')}–{we.astimezone(rtz).strftime('%H:%M %Z')}",
                          "window_user_local": f"{ws.astimezone(utz).strftime('%H:%M')}–{we.astimezone(utz).strftime('%H:%M %Z')}",
                          "attachment": (f"{it['attachment_name']} (sha256 {it['attachment_sha256'][:12]}…)"
                                         if it["attachment_name"] else "none")})
    n = b["item_count"]
    return {"batch": {**b, "exclusions": jloads(b["exclusions"], []), "summary": jloads(b["summary"], {})},
            "items": out_items,
            "action_label": ((f"Approve and schedule these {n} emails" if n != 1 else "Approve and schedule this 1 email")
                             if b["state"] == "frozen" else None),
            "notes": ["Approving schedules exactly these items. Nothing else can be added to this batch.",
                      "Editing any draft later cancels its pending item and returns it to review.",
                      "A message already handed to Gmail cannot be recalled by ReachDesk.",
                      "Gmail's send permission does not restrict recipients; ReachDesk's sender enforces the approved address."]}


def approve(db: Database, keys: KeyStore, batch_id: str, freeze_digest: str, confirm_count: int,
            actor: str = "user") -> dict:
    with db.tx() as c:
        b = c.execute("SELECT * FROM batches WHERE id=?", (batch_id,)).fetchone()
        if not b:
            raise BatchError("unknown batch")
        if b["state"] == "approved":
            if b["freeze_digest"] == freeze_digest:
                return {"status": "already_approved", "batch_id": batch_id, "approvals_created": 0}
            raise BatchError("batch already approved with different content")
        if b["state"] != "frozen":
            raise BatchError(f"batch is '{b['state']}', not awaiting approval")
        if clock.now() > clock.parse_iso(b["approve_by"]):
            c.execute("UPDATE batches SET state='expired' WHERE id=?", (batch_id,))
            c.execute("UPDATE batch_items SET state='expired', updated_at=? WHERE batch_id=?", (clock.now_iso(), batch_id))
            raise BatchError("the frozen batch expired before approval; freeze it again")
        if freeze_digest != b["freeze_digest"]:
            raise BatchError("the batch you approved is not the batch on record (digest mismatch)")
        items = c.execute("SELECT * FROM batch_items WHERE batch_id=? ORDER BY seq", (batch_id,)).fetchall()
        if int(confirm_count) != b["item_count"] or len(items) != b["item_count"]:
            raise BatchError("confirmed count does not match the frozen batch")
        for it in items:
            if item_hash(it) != it["item_hash"]:
                raise BatchError(f"item {it['seq']} content does not match its frozen hash")
            if it["state"] != "pending_approval":
                raise BatchError(f"item {it['seq']} is '{it['state']}'")
        if compute_freeze_digest(b, items) != b["freeze_digest"]:
            raise BatchError("frozen batch content changed")
        # Re-check every item now: anything that changed since freeze invalidates the whole approval.
        problems = []
        for it in items:
            ctx = _load_context(c, it["draft_id"])
            if ctx["draft"]["version"] != it["draft_version"]:
                problems.append(f"item {it['seq']}: draft edited after freezing")
                continue
            ctx["draft"] = {**ctx["draft"], "state": "review"}
            fails = item_failures(db, keys, c, ctx, b["mode"], b["sender_account"], exclude_item=it["id"])
            if ctx["contact"]["email"] != it["to_addr"]:
                fails.append(gate.fail("address_changed", "address changed"))
            if fails:
                problems.append(f"item {it['seq']} ({it['contact_name']}): {fails[0]['message']}")
        if problems:
            raise BatchError("batch changed since you reviewed it; freeze again. " + " | ".join(problems[:5]))
        settings = db.all_settings()
        created = 0
        for it in items:
            aid = random_id("appr")
            nonce = os.urandom(24).hex()
            max_exp = clock.now() + timedelta(days=int(settings.get("approval_max_days", 10)))
            exp = min(clock.parse_iso(it["window_end_utc"]), max_exp)
            payload = approval_payload(it, b, aid, nonce, clock.iso(exp))
            payload_s, alg, kid, sig = sign_approval(keys, payload)
            c.execute("INSERT INTO approvals(id, batch_id, item_id, nonce, payload, signature, key_id, alg, created_at, expires_at)"
                      " VALUES(?,?,?,?,?,?,?,?,?,?)", (aid, batch_id, it["id"], nonce, payload_s, sig, kid, alg,
                                                     clock.now_iso(), clock.iso(exp)))
            c.execute("UPDATE batch_items SET state='scheduled', updated_at=? WHERE id=?", (clock.now_iso(), it["id"]))
            c.execute("UPDATE drafts SET state='scheduled', updated_at=? WHERE id=?", (clock.now_iso(), it["draft_id"]))
            created += 1
        c.execute("UPDATE batches SET state='approved', approved_at=? WHERE id=?", (clock.now_iso(), batch_id))
        db.audit(actor, "batch.approved", "batch", batch_id, {"items": created, "mode": b["mode"]}, conn=c)
    return {"status": "approved", "batch_id": batch_id, "approvals_created": created}


def cancel_item(db: Database, item_id: str, reason: str, actor: str = "user", conn=None) -> bool:
    def _do(c):
        it = c.execute("SELECT * FROM batch_items WHERE id=?", (item_id,)).fetchone()
        if not it or it["state"] not in ("pending_approval", "scheduled"):
            return False
        c.execute("UPDATE batch_items SET state='cancelled', state_reason=?, updated_at=? WHERE id=?",
                  (reason, clock.now_iso(), item_id))
        c.execute("UPDATE approvals SET revoked_at=?, revoke_reason=? WHERE item_id=? AND revoked_at IS NULL",
                  (clock.now_iso(), reason, item_id))
        c.execute("UPDATE drafts SET state='review', updated_at=? WHERE id=? AND state IN ('frozen','scheduled')",
                  (clock.now_iso(), it["draft_id"]))
        db.audit(actor, "item.cancelled", "batch_item", item_id, {"reason": reason}, conn=c)
        return True
    if conn is not None:
        return _do(conn)
    with db.tx() as c:
        return _do(c)


def cancel_batch(db: Database, batch_id: str, reason: str, actor: str = "user") -> int:
    n = 0
    with db.tx() as c:
        for it in c.execute("SELECT id FROM batch_items WHERE batch_id=? AND state IN ('pending_approval','scheduled')",
                            (batch_id,)).fetchall():
            n += 1 if cancel_item(db, it["id"], reason, actor, conn=c) else 0
        c.execute("UPDATE batches SET state=CASE WHEN state='frozen' THEN 'cancelled' ELSE state END, cancelled_at=?, "
                  "cancel_reason=? WHERE id=?", (clock.now_iso(), reason, batch_id))
        db.audit(actor, "batch.cancelled", "batch", batch_id, {"reason": reason, "items": n}, conn=c)
    return n


def withdraw_for_contact(db: Database, contact_id: str, reason: str, actor: str, conn=None) -> int:
    rows = (conn or db).execute("SELECT id FROM batch_items WHERE contact_id=? AND state IN ('pending_approval','scheduled')",
                                (contact_id,)) if conn else db.all(
        "SELECT id FROM batch_items WHERE contact_id=? AND state IN ('pending_approval','scheduled')", (contact_id,))
    rows = rows.fetchall() if hasattr(rows, "fetchall") else rows
    return sum(1 for r in rows if cancel_item(db, r["id"], reason, actor, conn=conn))
