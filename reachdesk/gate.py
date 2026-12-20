"""Eligibility gate shared by freeze, approval and the sender's final pre-dispatch check.

Every function returns a list of failures. An empty list means the check passed. Nothing here can make an item
eligible on its own; it can only withhold.
"""
from __future__ import annotations

from datetime import timedelta

from .data.policies import region_for_country
from .discovery.contacts import registrable
from .security.keys import KeyStore
from .security.seal import address_key, domain_of, evidence_seal_digest, verify_evidence
from .util import clock
from .util.text import fold, jloads

ACTIVE_ITEM_STATES = ("pending_approval", "scheduled", "claimed", "dispatching")
SENT_STATES = ("dispatching", "accepted", "unknown")
CONTACT_STOP_STATUSES = ("replied", "stopped", "bounced", "wrong_person", "declined", "do_not_contact", "deleted")


def fail(code: str, message: str) -> dict:
    return {"code": code, "message": message}


def suppression_failures(conn, address: str, employer: dict | None) -> list[dict]:
    out = []
    akey = address_key(address)
    dom = domain_of(address)
    reg = registrable(dom)
    rows = conn.execute("SELECT kind, value, reason FROM suppressions WHERE (kind='address' AND value=?) OR "
                        "(kind='domain' AND value IN (?, ?))", (akey, dom, reg)).fetchall()
    for r in rows:
        out.append(fail("suppressed", f"{r['kind']} suppressed: {r['reason']}"))
    if employer:
        names = conn.execute("SELECT value, reason FROM suppressions WHERE kind='company'").fetchall()
        en = fold(employer.get("name") or "")
        for n in names:
            if n["value"] and (n["value"] == employer.get("id") or n["value"] == en):
                out.append(fail("suppressed", f"company on do-not-contact list: {n['reason']}"))
        for d in [employer.get("official_domain")] + jloads(employer.get("alias_domains"), []):
            if d:
                r = conn.execute("SELECT reason FROM suppressions WHERE kind='domain' AND value=?", (registrable(d),)).fetchone()
                if r:
                    out.append(fail("suppressed", f"employer domain suppressed: {r['reason']}"))
    return out


def contact_failures(contact: dict | None, address: str, evidence_id: str,
                     allow_provider_reported: bool = False) -> list[dict]:
    if not contact:
        return [fail("contact_missing", "contact record not found")]
    out = []
    if contact.get("status") in CONTACT_STOP_STATUSES:
        out.append(fail("contact_stopped", f"contact status is '{contact['status']}'"))
    state = contact.get("route_state")
    cls = contact.get("email_class") or "published"
    if cls in ("inferred", "unavailable", "blocked"):
        out.append(fail("address_class", f"address is '{cls}'; only published (or allowed provider-reported) "
                                         "addresses can be sent to"))
    elif cls == "provider_reported" and not allow_provider_reported:
        out.append(fail("provider_not_allowed", "provider-reported address: Settings do not allow sending to "
                                                "provider-reported addresses"))
    if state == "published":
        pass
    elif state == "confirmed" and contact.get("purpose_approved"):
        pass
    else:
        out.append(fail("route_not_eligible", f"contact route is '{state}'" +
                        (" (purpose not approved)" if state == "confirmed" else "")))
    if contact.get("email") != address:
        out.append(fail("address_changed", "the contact's current address differs from the approved address; "
                                          "a changed address must go through discovery again"))
    if contact.get("email_evidence_id") != evidence_id:
        out.append(fail("evidence_changed", "the contact's evidence record changed since approval"))
    return out


def evidence_failures(conn, keys: KeyStore, evidence_id: str, address: str, employer_id: str | None,
                      max_age_days: int, expected_seal_sha: str | None = None) -> list[dict]:
    row = conn.execute("SELECT * FROM evidence WHERE id=?", (evidence_id,)).fetchone()
    v = verify_evidence(keys, row)
    if not v.ok:
        return [fail("evidence_invalid", v.reason)]
    out = []
    if v.payload["address"] != address:
        out.append(fail("evidence_address", "sealed address differs from the approved address"))
    if employer_id and v.payload.get("employer_id") != employer_id:
        out.append(fail("evidence_employer", "sealed employer differs from the contact's employer"))
    if expected_seal_sha and evidence_seal_digest(row) != expected_seal_sha:
        out.append(fail("evidence_swapped", "evidence record differs from the one bound at approval"))
    last = conn.execute("SELECT * FROM evidence_checks WHERE evidence_id=? ORDER BY checked_at DESC, id DESC LIMIT 1",
                        (evidence_id,)).fetchone()
    if last and not last["present"]:
        out.append(fail("source_changed", "the latest check of the source no longer shows this address"))
    last_ok = conn.execute("SELECT MAX(checked_at) AS t FROM evidence_checks WHERE evidence_id=? AND present=1",
                           (evidence_id,)).fetchone()
    basis = clock.parse_iso((last_ok or {}).get("t")) or clock.parse_iso(row["retrieved_at"])
    if basis and clock.now() - basis > timedelta(days=max_age_days):
        out.append(fail("evidence_stale", f"source last confirmed {basis.date()}; re-check it (limit {max_age_days} days)"))
    return out


def view_failures(employer: dict | None, view: str | None) -> list[dict]:
    """A confirmed geographic mismatch keeps a company out of the Remote-from-India campaign (it stays visible)."""
    if view == "remote" and employer and employer.get("remote_label") == "india_excluded":
        return [fail("geo_mismatch", "this employer's remote roles exclude India: " +
                     (employer.get("remote_label_basis") or "")[:160])]
    return []


def job_employer_failures(conn, job: dict | None, employer: dict | None, purpose: str) -> list[dict]:
    out = []
    if employer:
        if employer.get("excluded"):
            out.append(fail("employer_excluded", employer.get("exclude_reason") or "employer excluded"))
        if employer.get("portal_only"):
            out.append(fail("portal_only", f"employer asks for portal-only contact: {(employer.get('portal_only_evidence') or '')[:120]}"))
        if employer.get("no_contact_evidence"):
            out.append(fail("no_contact", f"employer asks not to be contacted this way: {employer['no_contact_evidence'][:120]}"))
        p = conn.execute("SELECT reason FROM company_pauses WHERE employer_id=?", (employer["id"],)).fetchone()
        if p:
            out.append(fail("company_paused", f"company outreach paused: {p['reason']}"))
    if job:
        if job.get("status") != "open":
            out.append(fail("job_closed", f"job status is '{job.get('status')}'"))
        if job.get("record_state") == "inaccessible":
            out.append(fail("job_unverified", "source temporarily inaccessible; status not re-confirmed"))
        if job.get("portal_only"):
            out.append(fail("portal_only", f"posting asks for portal-only contact: {(job.get('portal_only_evidence') or '')[:120]}"))
        if job.get("eligibility") == "mismatch" and purpose not in ("exploratory",):
            out.append(fail("eligibility_mismatch", "; ".join(jloads(job.get("eligibility_reasons"), [])[:2]) or "eligibility mismatch"))
        if job.get("excluded"):
            out.append(fail("job_excluded", "you excluded this job"))
    return out


def history_failures(conn, contact: dict, employer_id: str | None, purpose: str, cooldown_days: int,
                     exclude_item: str | None = None, follow_ups_enabled: bool = False) -> list[dict]:
    out = []
    sent = conn.execute(f"SELECT COUNT(*) AS n FROM send_attempts WHERE contact_id=? AND state IN ({','.join('?'*len(SENT_STATES))})",
                        (contact["id"], *SENT_STATES)).fetchone()["n"]
    if (sent or contact.get("last_contacted_at")) and purpose != "follow_up":
        out.append(fail("already_contacted", "you have already contacted this person"))
    if purpose == "follow_up" and not follow_ups_enabled:
        out.append(fail("follow_ups_disabled", "follow-ups are disabled in Settings"))
    if employer_id:
        since = clock.iso(clock.now() - timedelta(days=cooldown_days))
        recent = conn.execute(
            f"SELECT COUNT(*) AS n FROM send_attempts WHERE employer_id=? AND state IN ({','.join('?'*len(SENT_STATES))}) "
            "AND COALESCE(dispatched_at, claimed_at) >= ? AND contact_id <> ?",
            (employer_id, *SENT_STATES, since, contact["id"])).fetchone()["n"]
        if recent:
            out.append(fail("employer_cooldown", f"another contact at this employer was emailed in the last {cooldown_days} days"))
        else:
            # History imported from another ReachDesk (your laptop) counts too; it can only make this stricter.
            imported = conn.execute("SELECT COUNT(*) AS n FROM imported_history WHERE employer_id=? AND mode='live' AND "
                                    "state IN ('accepted','unknown','unknown_check_sent','dispatching') AND at >= ? AND "
                                    "COALESCE(contact_id, '') <> ?", (employer_id, since, contact["id"])).fetchone()["n"]
            if imported:
                out.append(fail("employer_cooldown", f"someone at this employer was emailed from your laptop in the last "
                                                     f"{cooldown_days} days (imported history)"))
    q = (f"SELECT id, to_addr, employer_id FROM batch_items WHERE state IN ({','.join('?'*len(ACTIVE_ITEM_STATES))}) "
         "AND (contact_id=? OR employer_id=?)")
    for r in conn.execute(q, (*ACTIVE_ITEM_STATES, contact["id"], employer_id or "-")).fetchall():
        if r["id"] == exclude_item:
            continue
        out.append(fail("active_elsewhere", "an active item already exists for this person or employer"))
        break
    return out


def live_failures(conn, db, *, country: str | None, sender_account: str | None) -> list[dict]:
    out = []
    settings = db.all_settings()
    lm = db.get_control("live_mode")
    if not lm or lm["value"] != "1":
        out.append(fail("live_mode_off", "live mode is off"))
    acct = db.get_control("gmail_account")
    if not acct or not acct["value"]:
        out.append(fail("gmail_disconnected", "Gmail is not connected"))
    elif sender_account and acct["value"] != sender_account:
        out.append(fail("wrong_sender", "connected Gmail account differs from the approved sender"))
    for region in ("GMAIL", region_for_country(country)):
        p = conn.execute("SELECT user_confirmed_at FROM policy_checks WHERE region=?", (region,)).fetchone()
        if not p or not p["user_confirmed_at"]:
            out.append(fail("policy_unconfirmed", f"outreach notes for {region} are not confirmed (Settings → Rules)"))
    if not settings.get("profile_confirmed_at"):
        out.append(fail("profile_unconfirmed", "confirm your profile facts before the first live batch"))
    if not settings.get("caps_confirmed"):
        out.append(fail("caps_unconfirmed", "set and confirm daily/hourly ceilings before the first live batch"))
    return out
