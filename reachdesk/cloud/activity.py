"""The dashboard's numbers: "since your last visit", today, last 7 days, all time or your own dates.

* Discovery counts come from run_people, so a person found by two runs, two sources or two views counts once.
  Source hits are reported separately from distinct people.
* Sending outcomes are kept apart: simulated, accepted by Gmail, failed, skipped (withheld), cancelled, expired,
  missed, uncertain ("Unknown — check Sent") and bounces you reported. Acceptance by Gmail is not delivery.
* Every count has a matching record list (`records`), and the history search shows exactly what was approved and
  what was handed to the transport, when, from which account and with which result.
* The "last visit" checkpoint moves only when you acknowledge a summary, and only up to the time that summary was
  computed, so a background refresh or a second tab cannot erase what you have not seen.
"""
from __future__ import annotations

from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from ..db import Database
from ..services import REPLY_KINDS, restrictions_for
from ..util import clock
from ..util.text import jloads

WINDOWS = ("since_last_visit", "today", "7d", "all", "custom")
PEOPLE_METRICS = ("distinct_people", "new_people", "refreshed_people", "people_with_work_emails")
ITEM_STATES = {"failed": ("failed_not_sent",), "skipped": ("withheld",), "cancelled": ("cancelled",),
               "expired": ("expired",), "uncertain": ("unknown_check_sent",), "missed": ("missed_needs_review",),
               "scheduled": ("scheduled",), "approvals_pending": ("pending_approval",)}


def _tz(db: Database) -> ZoneInfo:
    try:
        return ZoneInfo(db.get_setting("user_timezone") or "Asia/Kolkata")
    except Exception:  # pragma: no cover
        return ZoneInfo("Asia/Kolkata")


def window_bounds(db: Database, window: str = "since_last_visit", frm: str | None = None,
                  to: str | None = None) -> dict:
    if window not in WINDOWS:
        raise ValueError("unknown window")
    now = clock.now()
    tz = _tz(db)
    start = None
    end = now
    label = ""
    if window == "since_last_visit":
        ack = db.scalar("SELECT acknowledged_at FROM owner_state WHERE id=1")
        start = clock.parse_iso(ack)
        label = "since your last visit" if start else "since you started"
    elif window == "today":
        local = now.astimezone(tz)
        start = datetime.combine(local.date(), time(0, 0), tzinfo=tz).astimezone(clock.UTC)
        label = "today (IST)" if str(tz) == "Asia/Kolkata" else "today"
    elif window == "7d":
        start = now - timedelta(days=7)
        label = "last 7 days"
    elif window == "all":
        label = "all time"
    else:
        try:
            d1 = datetime.strptime(frm or "", "%Y-%m-%d").date()
            d2 = datetime.strptime(to or frm or "", "%Y-%m-%d").date()
        except ValueError:
            raise ValueError("custom dates must look like 2026-12-21")
        if d2 < d1:
            d1, d2 = d2, d1
        start = datetime.combine(d1, time(0, 0), tzinfo=tz).astimezone(clock.UTC)
        end = min(now, datetime.combine(d2 + timedelta(days=1), time(0, 0), tzinfo=tz).astimezone(clock.UTC))
        label = f"{d1.isoformat()} to {d2.isoformat()}"
    return {"window": window, "from": clock.iso(start) if start else None, "to": clock.iso(end), "label": label}


def _between(col: str, w: dict) -> tuple[str, list]:
    if w["from"]:
        return f"{col} >= ? AND {col} <= ?", [w["from"], w["to"]]
    return f"{col} <= ?", [w["to"]]


def eligible_sql(db: Database) -> str:
    classes = "('published','provider_reported')" if db.get_setting("allow_provider_reported") else "('published')"
    return ("c.email_evidence_id IS NOT NULL AND c.status='active' AND e.excluded=0 AND c.last_contacted_at IS NULL AND "
            "(c.route_state='published' OR (c.route_state='confirmed' AND c.purpose_approved=1)) AND "
            f"COALESCE(c.email_class,'published') IN {classes} AND e.no_contact_evidence IS NULL AND e.portal_only=0")


def _usable_where(db: Database) -> str:
    """Someone you could email: a sealed work address of an allowed class, never contacted, not opted out or
    suppressed, at a company you have not excluded. The gate checks all of this again before anything is sent."""
    classes = "('published','provider_reported')" if db.get_setting("allow_provider_reported") else "('published')"
    return ("c.email IS NOT NULL AND c.email_evidence_id IS NOT NULL AND c.status='active' AND c.last_contacted_at IS NULL "
            "AND e.excluded=0 AND e.no_contact_evidence IS NULL AND e.portal_only=0 AND "
            f"COALESCE(c.email_class,'published') IN {classes} AND c.route_state IN ('published','confirmed') AND "
            "NOT EXISTS (SELECT 1 FROM suppressions s WHERE (s.kind='address' AND s.value=c.email_key) OR "
            "(s.kind='domain' AND s.value=e.official_domain) OR (s.kind='company' AND s.value=e.id))")


READY_NOW = "(c.route_state='published' OR c.purpose_approved=1)"


def usable_people(db: Database, conn=None) -> dict:
    """The keep-going goal counts named people only. 'ready' needs nothing more from you; 'waiting_for_you' needs your
    'this approach suits their role' decision first. Team inboxes (careers@, jobs@) are listed, never counted."""
    where = _usable_where(db)

    def n(sql: str) -> int:
        if conn is not None:
            row = conn.execute(sql).fetchone()
            return int(next(iter(row.values())) or 0) if row else 0
        return int(db.scalar(sql) or 0)

    base = f"SELECT COUNT(*) FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {where}"
    ready = n(f"{base} AND c.kind='person' AND {READY_NOW}")
    waiting = n(f"{base} AND c.kind='person' AND NOT {READY_NOW}")
    inboxes = n(f"{base} AND c.kind<>'person'")
    return {"ready": ready, "waiting_for_you": waiting, "counted": ready + waiting, "team_inboxes": inboxes}


def summary(db: Database, window: str = "since_last_visit", frm: str | None = None, to: str | None = None) -> dict:
    w = window_bounds(db, window, frm, to)

    def n(sql: str, args: list) -> int:
        return int(db.scalar(sql, args) or 0)

    rp, rpa = _between("rp.at", w)
    disc = {
        "runs": n(f"SELECT COUNT(*) FROM runs WHERE kind='people' AND status IN ('finished','partial') AND "
                  f"{_between('finished_at', w)[0]}", _between("finished_at", w)[1]),
        "companies_checked": n("SELECT COUNT(DISTINCT employer_id) FROM search_tasks WHERE kind='crawl' AND state='done' AND "
                               "CAST(json_extract(result, '$.pages') AS INTEGER) > 0 AND " + _between("finished_at", w)[0],
                               _between("finished_at", w)[1]),
        "distinct_people": n(f"SELECT COUNT(DISTINCT rp.contact_id) FROM run_people rp JOIN contacts c ON c.id=rp.contact_id "
                             f"WHERE c.kind='person' AND {rp}", rpa),
        "new_people": n(f"SELECT COUNT(DISTINCT rp.contact_id) FROM run_people rp JOIN contacts c ON c.id=rp.contact_id "
                        f"WHERE c.kind='person' AND rp.relation='new' AND {rp}", rpa),
        "refreshed_people": n(f"SELECT COUNT(DISTINCT rp.contact_id) FROM run_people rp JOIN contacts c ON c.id=rp.contact_id "
                              f"WHERE c.kind='person' AND rp.relation='refreshed' AND {rp} AND rp.contact_id NOT IN "
                              f"(SELECT contact_id FROM run_people x WHERE x.relation='new' AND "
                              f"{_between('x.at', w)[0]})", rpa + _between("x.at", w)[1]),
        "duplicates_merged": n("SELECT COUNT(*) FROM merge_log WHERE " + _between("at", w)[0], _between("at", w)[1]),
        "people_with_work_emails": n(f"SELECT COUNT(DISTINCT rp.contact_id) FROM run_people rp JOIN contacts c ON "
                                     f"c.id=rp.contact_id WHERE c.email_evidence_id IS NOT NULL AND {rp}", rpa),
        "distinct_addresses": n("SELECT COUNT(DISTINCT address_key) FROM evidence WHERE " + _between("created_at", w)[0],
                                _between("created_at", w)[1]),
        "source_hits": n("SELECT COUNT(*) FROM contact_sources WHERE " + _between("last_seen_at", w)[0],
                         _between("last_seen_at", w)[1]),
    }
    now = {
        "eligible_recipients": n(f"SELECT COUNT(*) FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE "
                                 f"{eligible_sql(db)}", []),
        "pending_decisions": n("SELECT COUNT(*) FROM contacts WHERE route_state='confirmed' AND purpose_approved=0 AND "
                               "status='active' AND email_evidence_id IS NOT NULL", []),
        "drafts_in_review": n("SELECT COUNT(*) FROM drafts WHERE state='review'", []),
        "approvals_pending": n("SELECT COUNT(*) FROM batch_items WHERE state='pending_approval'", []),
        "scheduled": n("SELECT COUNT(*) FROM batch_items WHERE state='scheduled'", []),
        "held": len(held_people(db, limit=10000)),
    }
    up = usable_people(db)
    now.update({"people_ready": up["counted"], "people_ready_now": up["ready"], "people_waiting_for_you": up["waiting_for_you"],
                "team_inboxes_usable": up["team_inboxes"]})
    ub, uba = _between("bi.updated_at", w)
    sa, saa = _between("sa.dispatched_at", w)
    sending = {
        "simulated": n(f"SELECT COUNT(*) FROM send_attempts sa WHERE sa.mode='simulation' AND sa.state='accepted' AND {sa}", saa),
        "gmail_accepted": n(f"SELECT COUNT(*) FROM send_attempts sa WHERE sa.mode='live' AND sa.state='accepted' AND {sa}", saa),
        "bounced": n("SELECT COUNT(*) FROM events WHERE kind='bounced' AND " + _between("at", w)[0], _between("at", w)[1]),
        "replies": n(f"SELECT COUNT(DISTINCT contact_id) FROM events WHERE source='manual' AND kind IN "
                     f"({','.join('?' * len(REPLY_KINDS))}) AND " + _between("at", w)[0], [*REPLY_KINDS, *_between("at", w)[1]]),
    }
    for key in ("failed", "skipped", "cancelled", "expired", "uncertain", "missed"):
        states = ITEM_STATES[key]
        sending[key] = n(f"SELECT COUNT(*) FROM batch_items bi WHERE bi.state IN ({','.join('?' * len(states))}) AND {ub}",
                         [*states, *uba])
    runs = db.all("SELECT r.id, r.status, r.outcome, r.outcome_detail, r.queued_at, r.finished_at, r.scheduled_for_utc, "
                  "s.name AS schedule FROM runs r LEFT JOIN search_schedules s ON s.id=r.schedule_id WHERE r.kind='people' "
                  "AND " + _between("COALESCE(r.finished_at, r.queued_at)", w)[0] + " ORDER BY r.queued_at DESC LIMIT 20",
                  _between("COALESCE(r.finished_at, r.queued_at)", w)[1])
    for r in runs:
        r["outcome_detail"] = jloads(r["outcome_detail"], {})
    attention = []
    if sending["uncertain"] or db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='unknown_check_sent'"):
        attention.append({"code": "unknown", "text": "Some messages may or may not have reached Gmail: check Sent and record "
                          "the result (Conversations).", "metric": "uncertain"})
    if now["pending_decisions"]:
        attention.append({"code": "decisions", "text": f"{now['pending_decisions']} work address(es) wait for your decision.",
                          "metric": "pending_decisions"})
    if sending["missed"]:
        attention.append({"code": "missed", "text": f"{sending['missed']} approved message(s) missed their window and went "
                          "back to review.", "metric": "missed"})
    failed_runs = [r for r in runs if r["outcome"] in ("failed", "source_blocked", "quota_exhausted")]
    if failed_runs:
        attention.append({"code": "runs", "text": f"{len(failed_runs)} search run(s) ended with a problem (blocked source, "
                          "exhausted credits or failures).", "metric": "runs"})
    return {"window": w, "generated_at": clock.now_iso(), "discovery": disc, "now": now, "sending": sending,
            "runs": runs, "attention": attention,
            "checkpoint": db.scalar("SELECT acknowledged_at FROM owner_state WHERE id=1"),
            "notes": ["A person found by several runs, sources or views counts once.",
                      "Accepted by Gmail means Gmail took the message, not that it was delivered, opened or answered.",
                      "Replies and bounces are what you recorded: send-only access cannot read your inbox."]}


def acknowledge(db: Database, until: str) -> dict:
    """Move the 'last visit' checkpoint to the time of the summary you looked at (never beyond now, never back)."""
    t = clock.parse_iso(until)
    if not t:
        raise ValueError("until must be a timestamp")
    t = min(t, clock.now())
    cur = clock.parse_iso(db.scalar("SELECT acknowledged_at FROM owner_state WHERE id=1"))
    if cur is None or t > cur:
        db.execute("UPDATE owner_state SET acknowledged_at=?, updated_at=? WHERE id=1", (clock.iso(t), clock.now_iso()))
        cur = t
    return {"acknowledged_at": clock.iso(cur)}


def held_people(db: Database, limit: int = 200) -> list[dict]:
    """People with a sealed work address who cannot be drafted yet, each with the reason."""
    rows = db.all("SELECT c.id, c.name, c.label, c.title, c.status, c.route_state, c.purpose_approved, c.email_class, "
                  "c.last_contacted_at, c.possible_duplicate_of, e.name AS company, e.no_contact_evidence, e.portal_only, "
                  "e.remote_label, e.excluded FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE "
                  "c.email_evidence_id IS NOT NULL ORDER BY c.updated_at DESC LIMIT ?", (limit * 3,))
    allow_provider = bool(db.get_setting("allow_provider_reported"))
    out = []
    for r in rows:
        reasons = restrictions_for(r)
        if r["last_contacted_at"]:
            reasons.append("already contacted")
        if r["excluded"]:
            reasons.append("company excluded")
        if r["email_class"] == "provider_reported" and allow_provider:
            reasons = [x for x in reasons if not x.startswith("provider-reported")]
        if reasons:
            out.append({"contact_id": r["id"], "name": r["name"] or r["label"], "title": r["title"], "company": r["company"],
                        "reasons": reasons})
        if len(out) >= limit:
            break
    return out


def records(db: Database, metric: str, window: str = "since_last_visit", frm: str | None = None, to: str | None = None,
            page: int = 1, limit: int = 100) -> dict:
    w = window_bounds(db, window, frm, to)
    off = (max(1, int(page)) - 1) * limit
    rp, rpa = _between("rp.at", w)
    person_cols = ("c.id AS contact_id, COALESCE(c.name, c.label) AS name, c.title, e.name AS company, "
                   "COALESCE(c.country, e.hq_country) AS country, c.email, c.email_class, c.first_seen_at, c.last_seen_at")
    if metric in PEOPLE_METRICS:
        cond = {"distinct_people": "c.kind='person'", "new_people": "c.kind='person' AND rp.relation='new'",
                "refreshed_people": "c.kind='person' AND rp.relation='refreshed'",
                "people_with_work_emails": "c.email_evidence_id IS NOT NULL"}[metric]
        rows = db.all(f"SELECT {person_cols}, MIN(rp.at) AS at, GROUP_CONCAT(DISTINCT rp.relation) AS relation FROM run_people rp "
                      f"JOIN contacts c ON c.id=rp.contact_id JOIN employers e ON e.id=c.employer_id WHERE {cond} AND {rp} "
                      f"GROUP BY c.id ORDER BY at DESC LIMIT ? OFFSET ?", rpa + [limit, off])
        return {"kind": "people", "metric": metric, "window": w, "rows": rows}
    if metric == "companies_checked":
        b, ba = _between("t.finished_at", w)
        rows = db.all("SELECT e.id AS employer_id, e.name AS company, e.official_domain, e.hq_country AS country, "
                      "MAX(t.finished_at) AS at, COUNT(*) AS checks FROM search_tasks t JOIN employers e ON e.id=t.employer_id "
                      f"WHERE t.kind='crawl' AND t.state='done' AND CAST(json_extract(t.result, '$.pages') AS INTEGER) > 0 AND {b} "
                      "GROUP BY e.id ORDER BY at DESC LIMIT ? OFFSET ?", ba + [limit, off])
        return {"kind": "companies", "metric": metric, "window": w, "rows": rows}
    if metric == "duplicates_merged":
        b, ba = _between("m.at", w)
        rows = db.all("SELECT m.at, m.src_name, m.reason, c.id AS contact_id, COALESCE(c.name, c.label) AS name, "
                      f"e.name AS company FROM merge_log m LEFT JOIN contacts c ON c.id=m.dst_contact_id LEFT JOIN employers e "
                      f"ON e.id=c.employer_id WHERE {b} ORDER BY m.at DESC LIMIT ? OFFSET ?", ba + [limit, off])
        return {"kind": "merges", "metric": metric, "window": w, "rows": rows}
    if metric == "distinct_addresses":
        b, ba = _between("ev.created_at", w)
        rows = db.all("SELECT ev.address, ev.source_url, MIN(ev.created_at) AS at, c.id AS contact_id, "
                      "COALESCE(c.name, c.label) AS name, e.name AS company FROM evidence ev LEFT JOIN contacts c ON "
                      f"c.email_key=ev.address_key LEFT JOIN employers e ON e.id=c.employer_id WHERE {b} GROUP BY ev.address_key "
                      "ORDER BY at DESC LIMIT ? OFFSET ?", ba + [limit, off])
        return {"kind": "addresses", "metric": metric, "window": w, "rows": rows}
    if metric == "source_hits":
        b, ba = _between("s.last_seen_at", w)
        rows = db.all("SELECT s.source_kind, s.source_ref, s.last_seen_at AS at, c.id AS contact_id, "
                      "COALESCE(c.name, c.label) AS name, e.name AS company FROM contact_sources s JOIN contacts c ON "
                      f"c.id=s.contact_id JOIN employers e ON e.id=c.employer_id WHERE {b} ORDER BY s.last_seen_at DESC "
                      "LIMIT ? OFFSET ?", ba + [limit, off])
        return {"kind": "sources", "metric": metric, "window": w, "rows": rows}
    if metric == "eligible_recipients":
        rows = db.all(f"SELECT {person_cols} FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {eligible_sql(db)} "
                      "ORDER BY COALESCE(c.relevance, 0) DESC LIMIT ? OFFSET ?", [limit, off])
        return {"kind": "people", "metric": metric, "window": w, "rows": rows}
    if metric in ("people_ready", "people_ready_now", "people_waiting_for_you", "team_inboxes_usable"):
        extra = {"people_ready": "c.kind='person'", "people_ready_now": f"c.kind='person' AND {READY_NOW}",
                 "people_waiting_for_you": f"c.kind='person' AND NOT {READY_NOW}",
                 "team_inboxes_usable": "c.kind<>'person'"}[metric]
        rows = db.all(f"SELECT {person_cols} FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {_usable_where(db)} "
                      f"AND {extra} ORDER BY COALESCE(c.relevance, 0) DESC, c.first_seen_at DESC LIMIT ? OFFSET ?", [limit, off])
        return {"kind": "people", "metric": metric, "window": w, "rows": rows}
    if metric == "pending_decisions":
        rows = db.all(f"SELECT {person_cols} FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE "
                      "c.route_state='confirmed' AND c.purpose_approved=0 AND c.status='active' AND c.email_evidence_id IS NOT "
                      "NULL ORDER BY c.updated_at DESC LIMIT ? OFFSET ?", [limit, off])
        return {"kind": "people", "metric": metric, "window": w, "rows": rows}
    if metric == "held":
        return {"kind": "held", "metric": metric, "window": w, "rows": held_people(db, limit=limit)}
    if metric == "drafts_in_review":
        rows = db.all("SELECT d.id AS draft_id, d.subject, d.updated_at AS at, COALESCE(c.name, c.label) AS name, "
                      "c.id AS contact_id, e.name AS company FROM drafts d JOIN contacts c ON c.id=d.contact_id JOIN employers e "
                      "ON e.id=d.employer_id WHERE d.state='review' ORDER BY d.updated_at DESC LIMIT ? OFFSET ?", [limit, off])
        return {"kind": "drafts", "metric": metric, "window": w, "rows": rows}
    if metric in ("simulated", "gmail_accepted"):
        mode = "simulation" if metric == "simulated" else "live"
        b, ba = _between("sa.dispatched_at", w)
        return {"kind": "items", "metric": metric, "window": w,
                "rows": history(db, {"_where": [f"sa.mode=? AND sa.state='accepted' AND {b}"], "_args": [mode, *ba],
                                     "limit": limit, "page": page})["rows"]}
    if metric in ITEM_STATES:
        states = ITEM_STATES[metric]
        where = [f"bi.state IN ({','.join('?' * len(states))})"]
        args = list(states)
        if metric not in ("scheduled", "approvals_pending"):
            b, ba = _between("bi.updated_at", w)
            where.append(b)
            args += ba
        return {"kind": "items", "metric": metric, "window": w,
                "rows": history(db, {"_where": where, "_args": args, "limit": limit, "page": page})["rows"]}
    if metric in ("bounced", "replies"):
        b, ba = _between("ev.at", w)
        kinds = ("bounced",) if metric == "bounced" else REPLY_KINDS
        rows = db.all(f"SELECT ev.at, ev.kind, ev.detail, c.id AS contact_id, COALESCE(c.name, c.label) AS name, e.name AS "
                      f"company FROM events ev JOIN contacts c ON c.id=ev.contact_id JOIN employers e ON e.id=c.employer_id "
                      f"WHERE ev.source='manual' AND ev.kind IN ({','.join('?' * len(kinds))}) AND {b} ORDER BY ev.at DESC "
                      "LIMIT ? OFFSET ?", [*kinds, *ba, limit, off])
        return {"kind": "events", "metric": metric, "window": w, "rows": rows}
    if metric == "runs":
        b, ba = _between("COALESCE(r.finished_at, r.queued_at)", w)
        rows = db.all("SELECT r.id, r.status, r.outcome, r.outcome_detail, r.queued_at, r.finished_at, s.name AS schedule FROM "
                      f"runs r LEFT JOIN search_schedules s ON s.id=r.schedule_id WHERE r.kind='people' AND {b} ORDER BY "
                      "r.queued_at DESC LIMIT ? OFFSET ?", ba + [limit, off])
        for r in rows:
            r["outcome_detail"] = jloads(r["outcome_detail"], {})
        return {"kind": "runs", "metric": metric, "window": w, "rows": rows}
    raise ValueError("unknown metric")


# ------------------------------------------------------------------------------------------------ message history
HISTORY_COLS = ("bi.id AS item_id, bi.batch_id, b.mode, bi.state, bi.state_reason, bi.to_addr, bi.from_addr, "
                "bi.contact_id, COALESCE(c.name, bi.contact_name) AS person, COALESCE(e.name, bi.employer_name) AS company, "
                "bi.subject, bi.attachment_name, bi.attachment_sha256, bi.attachment_size, bi.scheduled_utc, "
                "bi.window_start_utc, bi.window_end_utc, bi.recipient_tz, bi.tz_basis, bi.view, bi.updated_at, "
                "sa.dispatched_at, sa.finished_at, sa.state AS attempt_state, sa.transport, sa.provider_message_id, "
                "sa.raw_sha256, sa.raw_size, sa.error AS attempt_error, json_extract(d.target_role, '$.title') AS role, "
                "COALESCE(c.country, e.hq_country) AS country, b.approved_at")


def history(db: Database, f: dict) -> dict:
    where, args = list(f.get("_where") or []), list(f.get("_args") or [])
    if f.get("q"):
        where.append("(bi.to_addr LIKE ? OR bi.subject LIKE ? OR COALESCE(c.name, bi.contact_name) LIKE ? OR "
                     "COALESCE(e.name, bi.employer_name) LIKE ?)")
        args += [f"%{f['q']}%"] * 4
    for key, col in (("state", "bi.state"), ("mode", "b.mode"), ("batch", "bi.batch_id"), ("person", "bi.contact_id")):
        if f.get(key):
            where.append(f"{col}=?")
            args.append(f[key])
    if f.get("company"):
        where.append("COALESCE(e.name, bi.employer_name) LIKE ?")
        args.append(f"%{f['company']}%")
    if f.get("role"):
        where.append("json_extract(d.target_role, '$.title') LIKE ?")
        args.append(f"%{f['role']}%")
    if f.get("country"):
        where.append("COALESCE(c.country, e.hq_country)=?")
        args.append(f["country"].upper()[:2])
    if f.get("source"):
        where.append("EXISTS (SELECT 1 FROM contact_sources s WHERE s.contact_id=bi.contact_id AND s.source_kind LIKE ?)")
        args.append(f"%{f['source']}%")
    if f.get("search"):
        where.append("EXISTS (SELECT 1 FROM run_people rp JOIN runs r ON r.id=rp.run_id WHERE rp.contact_id=bi.contact_id "
                     "AND (r.schedule_id=? OR r.id=?))")
        args += [f["search"], f["search"]]
    if f.get("from"):
        where.append("COALESCE(sa.dispatched_at, bi.updated_at) >= ?")
        args.append(f["from"])
    if f.get("to"):
        where.append("COALESCE(sa.dispatched_at, bi.updated_at) <= ?")
        args.append(f["to"])
    w = " AND ".join(where) or "1=1"
    limit = max(1, min(int(f.get("limit") or 50), 200))
    page = max(1, int(f.get("page") or 1))
    base = ("FROM batch_items bi JOIN batches b ON b.id=bi.batch_id LEFT JOIN contacts c ON c.id=bi.contact_id "
            "LEFT JOIN employers e ON e.id=bi.employer_id LEFT JOIN send_attempts sa ON sa.item_id=bi.id "
            "LEFT JOIN drafts d ON d.id=bi.draft_id")
    total = db.scalar(f"SELECT COUNT(*) {base} WHERE {w}", args)
    rows = db.all(f"SELECT {HISTORY_COLS} {base} WHERE {w} ORDER BY COALESCE(sa.dispatched_at, bi.updated_at) DESC "
                  "LIMIT ? OFFSET ?", args + [limit, (page - 1) * limit])
    imported = []
    if not f.get("_where") and page == 1:
        iw, ia = ["1=1"], []
        if f.get("q"):
            iw.append("(to_addr LIKE ? OR subject LIKE ?)")
            ia += [f"%{f['q']}%"] * 2
        imported = db.all(f"SELECT id, kind, at, to_addr, from_addr, subject, state, mode, provider_message_id, contact_id "
                          f"FROM imported_history WHERE {' AND '.join(iw)} ORDER BY at DESC LIMIT 50", ia)
    return {"rows": rows, "total": total, "page": page, "pages": (total + limit - 1) // limit if total else 0,
            "imported": imported,
            "note": "Subject, body, recipient and sender are exactly what you approved; the sender re-checked the final "
                    "bytes against them before hand-off (digest shown). Gmail acceptance is not delivery."}


def history_item(db: Database, item_id: str) -> dict:
    row = db.one(f"SELECT {HISTORY_COLS}, bi.body, bi.links, bi.source_url, bi.evidence_id, bi.item_hash, b.freeze_digest "
                 "FROM batch_items bi JOIN batches b ON b.id=bi.batch_id LEFT JOIN contacts c ON c.id=bi.contact_id "
                 "LEFT JOIN employers e ON e.id=bi.employer_id LEFT JOIN send_attempts sa ON sa.item_id=bi.id "
                 "LEFT JOIN drafts d ON d.id=bi.draft_id WHERE bi.id=?", (item_id,))
    if not row:
        raise ValueError("unknown item")
    row["links"] = jloads(row["links"], [])
    tz = _tz(db)
    for k in ("scheduled_utc", "window_start_utc", "window_end_utc", "dispatched_at"):
        t = clock.parse_iso(row.get(k))
        row[k + "_ist"] = t.astimezone(tz).strftime("%a %d %b %Y %H:%M %Z") if t else None
        try:
            row[k + "_recipient"] = t.astimezone(ZoneInfo(row["recipient_tz"])).strftime("%a %d %b %H:%M %Z") if t else None
        except Exception:  # pragma: no cover
            row[k + "_recipient"] = None
    row["timeline"] = db.all("SELECT at, actor, action, detail FROM audit WHERE entity='batch_item' AND entity_id=? ORDER BY id",
                             (item_id,))
    return row
