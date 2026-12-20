"""Persistence for discovery results: employers, sources, jobs, contacts and sealed evidence."""
from __future__ import annotations

import re
import sqlite3
from urllib.parse import quote_plus, urlsplit

from ..security.keys import KeyStore
from ..security.seal import SealError, address_key, seal_email_evidence
from ..util import clock
from ..util.text import fold, jdumps, jloads, sha256_hex, stable_id
from . import classify
from .adapters.base import JobRecord
from .contacts import FoundAddress, classify_function, registrable


REQ_RX = re.compile(r"\b(?:requisition(?: id| number| no\.?)?|req(?:uisition)? ?(?:id|#|no\.?)|job (?:id|ref(?:erence)?)|"
                    r"reference(?: number| no\.?)?|ref\.? ?(?:no\.?|#))\s*[:#]?\s*([A-Z]{1,6}-?\d{2,8})\b", re.I)


def host_domain(url: str | None) -> str | None:
    if not url:
        return None
    try:
        host = (urlsplit(url if "://" in url else "https://" + url).hostname or "").lower()
    except ValueError:
        return None
    if not host or "." not in host:
        return None
    ats_hosts = ("greenhouse.io", "lever.co", "ashbyhq.com", "smartrecruiters.com", "arbetsformedlingen.se",
                 "remotive.com", "arbeitnow.com", "workable.com", "teamtailor.com", "recruitee.com", "personio.de",
                 "linkedin.com", "myworkdayjobs.com", "icims.com", "jobvite.com", "bamboohr.com", "breezy.hr",
                 "varbi.com", "reachmee.com", "jobylon.com", "hr-manager.net", "workbuster.se", "emploid.com",
                 "talentech.com", "jobbsafari.se", "recman.no", "successfactors.com", "taleo.net", "oraclecloud.com",
                 "zohorecruit.com", "freshteam.com", "keka.com", "darwinbox.in", "naukri.com", "indeed.com",
                 "glassdoor.com", "stepstone.de", "xing.com", "join.com", "softgarden.io", "rippling.com",
                 "dover.com", "wellfound.com", "ycombinator.com", "notion.site", "google.com", "forms.gle")
    if any(host == h or host.endswith("." + h) for h in ats_hosts):
        return None
    return registrable(host)


def find_or_create_employer(conn: sqlite3.Connection, *, name: str, domain: str | None = None,
                            hq_country: str | None = None, careers_url: str | None = None, sector: str | None = None,
                            origin: str = "feed") -> str:
    name = (name or "").strip() or (domain or "Unknown employer")
    reg = registrable(domain) if domain else None
    row = None
    if reg:
        row = conn.execute("SELECT id FROM employers WHERE official_domain=?", (reg,)).fetchone()
    if row is None:
        row = conn.execute("SELECT id, official_domain FROM employers WHERE lower(name)=lower(?)", (name,)).fetchone()
        if row and reg and row.get("official_domain") and row["official_domain"] != reg:
            row = None  # same name, different domain: different employer
    now = clock.now_iso()
    if row:
        if reg:
            conn.execute("UPDATE employers SET official_domain=COALESCE(official_domain, ?), updated_at=? WHERE id=?",
                         (reg, now, row["id"]))
        if careers_url:
            conn.execute("UPDATE employers SET careers_url=COALESCE(careers_url, ?) WHERE id=?", (careers_url, row["id"]))
        if hq_country:
            conn.execute("UPDATE employers SET hq_country=COALESCE(hq_country, ?) WHERE id=?", (hq_country, row["id"]))
        return row["id"]
    eid = stable_id("emp", reg or fold(name))
    existing = conn.execute("SELECT id FROM employers WHERE id=?", (eid,)).fetchone()
    if existing:
        return eid
    conn.execute(
        "INSERT INTO employers(id, name, official_domain, hq_country, careers_url, sector, origin, created_at, updated_at)"
        " VALUES(?,?,?,?,?,?,?,?,?)", (eid, name, reg, hq_country, careers_url, sector, origin, now, now))
    return eid


def upsert_source(conn: sqlite3.Connection, *, kind: str, locator: str, employer_id: str | None, url: str | None,
                  market: str | None, permission: str = "allowed", note: str | None = None, label: str | None = None) -> str:
    sid = stable_id("src", kind, locator.lower())
    row = conn.execute("SELECT id FROM sources WHERE id=?", (sid,)).fetchone()
    if row:
        conn.execute("UPDATE sources SET employer_id=COALESCE(employer_id, ?), url=COALESCE(url, ?), "
                     "market=COALESCE(market, ?), label=COALESCE(label, ?) WHERE id=?",
                     (employer_id, url, market, label, sid))
        return sid
    conn.execute("INSERT INTO sources(id, employer_id, kind, locator, url, label, market, permission, permission_note,"
                 " created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                 (sid, employer_id, kind, locator, url, label, market, permission, note, clock.now_iso()))
    return sid


def _dedup_key(employer_id: str, rec: JobRecord) -> str:
    if rec.requisition_id:
        return f"{employer_id}|req|{fold(rec.requisition_id).strip()}"
    if rec.grouping_key:
        return f"{employer_id}|grp|{rec.grouping_key}"
    desc_sig = sha256_hex(re.sub(r"\W+", " ", fold(rec.description or ""))[:3000])[:16]
    return f"{employer_id}|td|{fold(rec.title).strip()}|{desc_sig}"


def upsert_job(conn: sqlite3.Connection, *, employer_id: str, source_id: str, source_kind: str, rec: JobRecord,
               origin: str = "feed", reclassify: bool = False) -> tuple[str, str, dict]:
    """Insert or update a job. Returns (job_id, record_state, info)."""
    jid = stable_id("job", source_kind, employer_id, rec.external_id)
    now = clock.now_iso()
    prior = conn.execute("SELECT content_hash, status, locations FROM jobs WHERE id=?", (jid,)).fetchone()
    if prior and prior["status"] == "open" and prior["content_hash"] == rec.content_hash() and not reclassify:
        # Unchanged posting: no need to re-run classification (fast incremental refresh).
        conn.execute("UPDATE jobs SET last_seen_at=?, record_state='unchanged', source_id=? WHERE id=?", (now, source_id, jid))
        return jid, "unchanged", {"class": None, "parsed": jloads(prior["locations"], [])}
    if not rec.requisition_id:
        m = REQ_RX.search(rec.description or "")
        if m:
            rec.requisition_id = m.group(1)
    parsed = [classify.parse_location(l) for l in rec.locations]
    for cc in rec.country_codes:
        cc = (cc or "").upper()
        if len(cc) == 3:
            from ..data.geo import ISO3
            cc = ISO3.get(cc, cc)
        if cc and not any(p.get("country") == cc for p in parsed):
            from ..data.geo import country_tz
            tz, certain = country_tz(cc)
            parsed.append({"raw": cc, "city": None, "country": cc, "tz": tz, "tz_certain": certain, "remote": False})
    jc = classify.classify_job(rec.title, rec.description, parsed, workplace=rec.workplace,
                               explicit_remote_scope=rec.explicit_remote_scope)
    flags = jc.flags + classify.location_flags(parsed, rec.workplace)
    if jc.injection_evidence:
        flags.append({"flag": "contains_instructions", "evidence": jc.injection_evidence})
    countries = list(dict.fromkeys(p["country"] for p in parsed if p.get("country")))
    primary_country = countries[0] if countries else ("WW" if jc.remote_scope == "worldwide" else None)
    if jc.remote_scope == "worldwide":
        primary_country = "WW" if not countries or countries == ["WW"] else primary_country
    primary_city = next((p["city"] for p in parsed if p.get("city")), None)
    chash = rec.content_hash()
    dkey = _dedup_key(employer_id, rec)
    existing = conn.execute("SELECT id, content_hash, status FROM jobs WHERE id=?", (jid,)).fetchone()
    fields = {
        "employer_id": employer_id, "source_id": source_id, "external_id": rec.external_id,
        "requisition_id": rec.requisition_id, "canonical_url": rec.url, "apply_url": rec.apply_url,
        "title": rec.title[:300], "team": rec.team, "department": rec.department,
        "locations": jdumps(parsed), "countries": jdumps(countries), "primary_country": primary_country,
        "primary_city": primary_city, "workplace": (rec.workplace or None), "remote_scope": jc.remote_scope,
        "employment_type": rec.employment_type, "description": (rec.description or "")[:60000],
        "description_lang": rec.lang if rec.lang in ("sv", "de", "ru", "nl", "fi", "da", "pl", "ja", "ko", "ar") else jc.description_lang,
        "summary_en": rec.summary_en, "posted_at": rec.posted_at, "source_updated_at": rec.updated_at,
        "deadline": rec.deadline, "content_hash": chash, "track": jc.track, "track_scores": jdumps(jc.track_scores),
        "seniority": jc.seniority, "years_required": jc.years_required,
        "grad_window": jdumps(jc.grad_window) if jc.grad_window else None,
        "sponsorship": jc.sponsorship, "sponsorship_evidence": jc.sponsorship_evidence,
        "relocation": jc.relocation, "relocation_evidence": jc.relocation_evidence, "flags": jdumps(flags),
        "languages_required": jdumps(jc.languages_required), "salary_text": rec.salary_text,
        "eligibility": jc.eligibility, "eligibility_reasons": jdumps(jc.eligibility_reasons),
        "stretch": 1 if jc.eligibility == "stretch" else 0, "dedup_key": dkey,
        "portal_only": 1 if jc.portal_only_evidence else 0, "portal_only_evidence": jc.portal_only_evidence,
        "origin": origin,
    }
    if existing is None:
        state = "new"
        dup = conn.execute("SELECT id, locations FROM jobs WHERE dedup_key=? AND id<>? AND duplicate_of IS NULL "
                           "AND status='open' LIMIT 1", (dkey, jid)).fetchone()
        cols = ["id", "first_seen_at", "last_seen_at", "last_changed_at", "record_state", "status", "duplicate_of"] + list(fields)
        vals = [jid, now, now, now, "new", "open", dup["id"] if dup else None] + list(fields.values())
        conn.execute(f"INSERT INTO jobs ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})", vals)
        if dup:
            merged = jloads(dup["locations"], []) + [p for p in parsed if p not in jloads(dup["locations"], [])]
            conn.execute("UPDATE jobs SET locations=? WHERE id=?", (jdumps(merged), dup["id"]))
    else:
        changed = existing["content_hash"] != chash
        state = "changed" if changed else "unchanged"
        if existing["status"] in ("closed", "inaccessible"):
            state = "changed"
        sets = ", ".join(f"{k}=?" for k in fields)
        conn.execute(f"UPDATE jobs SET {sets}, last_seen_at=?, record_state=?, status='open'"
                     f"{', last_changed_at=?' if state == 'changed' else ''} WHERE id=?",
                     list(fields.values()) + [now, state] + ([now] if state == "changed" else []) + [jid])
    return jid, state, {"class": jc, "parsed": parsed}


def reclassify_all(conn: sqlite3.Connection) -> dict:
    """Recompute track, seniority, eligibility and flags for stored jobs after the rules change (no network)."""
    out = {"jobs": 0, "changed_track": 0, "changed_eligibility": 0}
    rows = conn.execute("SELECT j.*, s.kind AS src_kind FROM jobs j LEFT JOIN sources s ON s.id=j.source_id "
                        "WHERE j.origin<>'exploratory'").fetchall()
    for j in rows:
        parsed = jloads(j["locations"], [])
        explicit = j["remote_scope"] if j.get("src_kind") == "remotive" else None
        jc = classify.classify_job(j["title"], j["description"] or "", parsed, workplace=j["workplace"],
                                   explicit_remote_scope=explicit)
        flags = jc.flags + classify.location_flags(parsed, j["workplace"])
        if jc.injection_evidence:
            flags.append({"flag": "contains_instructions", "evidence": jc.injection_evidence})
        out["jobs"] += 1
        out["changed_track"] += int(jc.track != j["track"])
        out["changed_eligibility"] += int(jc.eligibility != j["eligibility"])
        conn.execute("UPDATE jobs SET track=?, track_scores=?, seniority=?, years_required=?, grad_window=?, sponsorship=?, "
                     "sponsorship_evidence=?, relocation=?, relocation_evidence=?, flags=?, languages_required=?, eligibility=?, "
                     "eligibility_reasons=?, stretch=?, remote_scope=? WHERE id=?",
                     (jc.track, jdumps(jc.track_scores), jc.seniority, jc.years_required,
                      jdumps(jc.grad_window) if jc.grad_window else None, jc.sponsorship, jc.sponsorship_evidence,
                      jc.relocation, jc.relocation_evidence, jdumps(flags), jdumps(jc.languages_required), jc.eligibility,
                      jdumps(jc.eligibility_reasons), 1 if jc.eligibility == "stretch" else 0, jc.remote_scope, j["id"]))
    return out


def close_missing(conn: sqlite3.Connection, source_id: str, seen_ids: set[str]) -> int:
    rows = conn.execute("SELECT id FROM jobs WHERE source_id=? AND status='open'", (source_id,)).fetchall()
    n = 0
    now = clock.now_iso()
    for r in rows:
        if r["id"] not in seen_ids:
            conn.execute("UPDATE jobs SET status='closed', record_state='closed', last_changed_at=? WHERE id=?",
                         (now, r["id"]))
            n += 1
    return n


def mark_stale(conn: sqlite3.Connection, days: int = 30) -> int:
    from datetime import timedelta

    cutoff = clock.iso(clock.now() - timedelta(days=days))
    cur = conn.execute("UPDATE jobs SET record_state='stale' WHERE status='open' AND last_seen_at < ? "
                       "AND record_state <> 'stale'", (cutoff,))
    return cur.rowcount


def mark_source_inaccessible(conn: sqlite3.Connection, source_id: str) -> int:
    cur = conn.execute("UPDATE jobs SET record_state='inaccessible' WHERE source_id=? AND status='open'", (source_id,))
    return cur.rowcount


# ------------------------------------------------------------------------------------------- contacts
_PURPOSE_RANK = {"role_enquiry": 5, "applications": 4, "candidate_enquiries": 3, "professional_contact": 2,
                 "general": 1, "unclear": 0}


def store_found_address(conn: sqlite3.Connection, keys: KeyStore, *, employer_id: str, employer_domain: str | None,
                        job_id: str | None, found: FoundAddress, source_id: str | None, source_url: str,
                        basis_text: str, content_sha256: str, relation: str, country: str | None = None,
                        tz: str | None = None, tz_basis: str | None = None, location: str | None = None) -> dict:
    """Seal and store one usable address. Excluded/blocked addresses are not stored (only counted by callers)."""
    if found.state == "blocked":
        return {"stored": False, "reason": found.purpose}
    akey = address_key(found.address)
    now = clock.now_iso()
    existing = conn.execute("SELECT * FROM contacts WHERE email_key=?", (akey,)).fetchone()
    excerpt = found.excerpt if found.address in found.excerpt else f"{found.excerpt} [{found.address}]"
    try:
        ev = seal_email_evidence(conn, keys, address=found.address, employer_id=employer_id,
                                 employer_domain=employer_domain, source_id=source_id, source_url=source_url,
                                 fetched_text=basis_text, content_sha256=content_sha256, method=found.method,
                                 excerpt=excerpt[:900], context_purpose=found.purpose, person_name=found.person_name,
                                 person_title=found.person_title, job_id=job_id)
    except SealError as exc:
        return {"stored": False, "reason": f"seal refused: {exc}"}
    conn.execute("INSERT INTO evidence_checks(evidence_id, checked_at, present, source_status, note) VALUES(?,?,?,?,?)",
                 (ev["id"], now, 1, "ok", "initial retrieval"))
    function = found.function or classify_function(found.person_title)
    if existing:
        cid = existing["id"]
        updates = {"updated_at": now}
        if existing.get("email") != found.address and existing.get("email"):
            updates["dedup_note"] = f"also seen as '{found.address}' (original spelling kept)"
        better = _PURPOSE_RANK.get(found.purpose, 0) > _PURPOSE_RANK.get(existing.get("permitted_purpose") or "", -1)
        same_spelling = existing.get("email") in (None, found.address)
        removed = False
        if existing.get("email_evidence_id"):
            last = conn.execute("SELECT present FROM evidence_checks WHERE evidence_id=? ORDER BY checked_at DESC, id DESC "
                                "LIMIT 1", (existing["email_evidence_id"],)).fetchone()
            removed = bool(last and not last["present"])
            if existing.get("email_class") == "provider_reported":
                better = True   # a public page outranks a provider record
        updates["last_seen_at"] = now
        if same_spelling and (existing.get("email_evidence_id") is None or better or removed):
            # Imported or previously unsealed addresses only become usable through this fresh retrieval.
            updates.update({"email_evidence_id": ev["id"], "route_state": found.state,
                            "route_reasons": jdumps(found.reasons), "missing_evidence": jdumps(found.missing),
                            "permitted_purpose": found.purpose, "email_origin": "discovery",
                            "email": found.address, "email_class": "published"})
        if not existing.get("name") and found.person_name:
            updates["name"] = found.person_name
        if not existing.get("title") and found.person_title:
            updates["title"] = found.person_title
        if existing.get("route_state") == "blocked":
            updates.pop("route_state", None)
        sets = ", ".join(f"{k}=?" for k in updates)
        conn.execute(f"UPDATE contacts SET {sets} WHERE id=?", list(updates.values()) + [cid])
    else:
        cid = stable_id("ct", akey)
        label = found.person_name or _inbox_label(found.address)
        conn.execute(
            "INSERT INTO contacts(id, employer_id, kind, name, label, title, function, location, country, timezone, tz_basis,"
            " email, email_key, email_evidence_id, email_origin, route_state, route_reasons, missing_evidence,"
            " permitted_purpose, confidence, confidence_reasons, next_action, origin, created_at, updated_at, affiliation_evidence,"
            " email_class, first_seen_at, last_seen_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (cid, employer_id, found.kind, found.person_name, label, found.person_title, function, location, country, tz,
             tz_basis, found.address, akey, ev["id"], "discovery", found.state, jdumps(found.reasons),
             jdumps(found.missing), found.purpose, _confidence(found), jdumps(found.reasons[:3]),
             _next_action(found), "discovery", now, now, source_url, "published", now, now))
    if job_id:
        conn.execute("INSERT INTO contact_jobs(contact_id, job_id, relation, evidence_id) VALUES(?,?,?,?) "
                     "ON CONFLICT(contact_id, job_id) DO UPDATE SET relation=excluded.relation, evidence_id=excluded.evidence_id",
                     (cid, job_id, relation, ev["id"]))
        _job_source(conn, cid, job_id, found.person_name, found.person_title, found.address, found.excerpt)
    _classify(conn, cid, "hiring manager" if re.search(r"hiring manager", found.excerpt or "", re.I) and relation ==
              "named_for_vacancy" else None)
    return {"stored": True, "contact_id": cid, "evidence_id": ev["id"], "new": existing is None}


def _job_source(conn, contact_id: str, job_id: str, name, title, email, excerpt) -> None:
    job = conn.execute("SELECT canonical_url, track FROM jobs WHERE id=?", (job_id,)).fetchone()
    now = clock.now_iso()
    if job and job.get("track") in ("software", "qa", "support", "data", "training"):
        # The team a posting belongs to is a hint for which of your roles to mention. It is not a dependency:
        # the person stays, and the enquiry still works, if the posting closes or is deleted.
        row = conn.execute("SELECT fields FROM contacts WHERE id=?", (contact_id,)).fetchone()
        fields = jloads((row or {}).get("fields"), []) or []
        if job["track"] not in fields:
            conn.execute("UPDATE contacts SET fields=? WHERE id=?", (jdumps(fields + [job["track"]]), contact_id))
    conn.execute("INSERT INTO contact_sources(contact_id, source_kind, source_ref, name, title, email, email_class, excerpt,"
                 " retrieved_at, last_seen_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(contact_id, source_kind, source_ref) "
                 "DO UPDATE SET last_seen_at=excluded.last_seen_at",
                 (contact_id, "job_posting", (job or {}).get("canonical_url") or job_id, name, title, email,
                  "published" if email else None, (excerpt or "")[:600] or None, now, now))


def _classify(conn, contact_id: str, context: str | None = None) -> None:
    from ..people.store import apply_classification

    apply_classification(conn, contact_id, context=context)


def demote_blocked(conn: sqlite3.Connection, address: str, reason: str, job_id: str | None) -> str | None:
    """The current rules exclude this address in this posting (privacy, accommodation, fraud, agency, union...).
    Drop its link to this posting. If no posting still supports it and it was never used, remove it entirely;
    a used contact is kept but blocked. Links from postings that publish it for candidate questions survive."""
    row = conn.execute("SELECT id, last_contacted_at FROM contacts WHERE email_key=?", (address_key(address),)).fetchone()
    if not row:
        return None
    if job_id:
        conn.execute("DELETE FROM contact_jobs WHERE contact_id=? AND job_id=?", (row["id"], job_id))
    if conn.execute("SELECT 1 FROM contact_jobs WHERE contact_id=? LIMIT 1", (row["id"],)).fetchone():
        return "kept"
    # People found independently of vacancies (team pages, directories, providers) do not depend on a posting.
    independent = conn.execute("SELECT 1 FROM contact_sources WHERE contact_id=? AND source_kind<>'job_posting' LIMIT 1",
                               (row["id"],)).fetchone()
    if independent:
        conn.execute("UPDATE contacts SET route_state='needs_review', missing_evidence=?, updated_at=? WHERE id=? "
                     "AND route_state IN ('published','confirmed')",
                     (jdumps([f"a posting now lists this address for another purpose ({reason}); re-check the person's own page"]),
                      clock.now_iso(), row["id"]))
        return "kept_independent"
    used = row["last_contacted_at"] or conn.execute(
        "SELECT 1 FROM batch_items WHERE contact_id=? UNION SELECT 1 FROM events WHERE contact_id=? "
        "UNION SELECT 1 FROM drafts WHERE contact_id=? LIMIT 1", (row["id"], row["id"], row["id"])).fetchone()
    if used:
        conn.execute("UPDATE contacts SET route_state='blocked', route_reasons=?, updated_at=? WHERE id=?",
                     (jdumps([f"excluded by current rules: {reason}"]), clock.now_iso(), row["id"]))
        return "blocked"
    conn.execute("DELETE FROM contacts WHERE id=?", (row["id"],))
    conn.execute("DELETE FROM evidence WHERE address_key=?", (address_key(address),))
    return "removed"


def store_named_person(conn: sqlite3.Connection, *, employer_id: str, job_id: str | None, name: str, title: str | None,
                       employer_name: str, source_url: str, relation: str) -> str:
    """A named person from a posting with no published address: a manual route, never sendable."""
    cid = stable_id("ct", employer_id, fold(name), fold(title or ""))
    now = clock.now_iso()
    if job_id:
        # Same name already found with an address in this same posting: same person, not a second contact.
        same = conn.execute("SELECT c.id FROM contacts c JOIN contact_jobs cj ON cj.contact_id=c.id WHERE c.employer_id=? "
                            "AND lower(c.name)=lower(?) AND cj.job_id=? AND c.email IS NOT NULL", (employer_id, name, job_id)).fetchone()
        if same:
            if title:
                conn.execute("UPDATE contacts SET title=COALESCE(title, ?), function=CASE WHEN function IN ('unknown') OR function IS NULL "
                             "THEN ? ELSE function END WHERE id=?", (title, classify_function(title), same["id"]))
            return same["id"]
    row = conn.execute("SELECT id FROM contacts WHERE id=?", (cid,)).fetchone()
    same_name = conn.execute("SELECT id FROM contacts WHERE employer_id=? AND lower(name)=lower(?) AND id<>?",
                             (employer_id, name, cid)).fetchone()
    manual = f"https://www.linkedin.com/search/results/people/?keywords={quote_plus(name + ' ' + employer_name)}"
    if row is None:
        conn.execute(
            "INSERT INTO contacts(id, employer_id, kind, name, label, title, function, route_state, route_reasons,"
            " missing_evidence, manual_route_url, next_action, affiliation_evidence, possible_duplicate_of, origin,"
            " created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (cid, employer_id, "person", name, name, title, classify_function(title), "no_email",
             jdumps(["named in the posting; no published work address"]),
             jdumps(["a published work address for candidate enquiries"]), manual,
             "Apply through the official link, or look for a published address on the employer's site.",
             source_url, same_name["id"] if same_name else None, "discovery", now, now))
    else:
        conn.execute("UPDATE contacts SET last_seen_at=? WHERE id=?", (now, cid))
    conn.execute("UPDATE contacts SET email_class=COALESCE(email_class, 'unavailable'), first_seen_at=COALESCE(first_seen_at, ?),"
                 " last_seen_at=? WHERE id=?", (now, now, cid))
    if job_id:
        conn.execute("INSERT OR IGNORE INTO contact_jobs(contact_id, job_id, relation) VALUES(?,?,?)", (cid, job_id, relation))
        _job_source(conn, cid, job_id, name, title, None, None)
    _classify(conn, cid, "hiring manager" if re.search(r"hiring manager", title or "", re.I) else None)
    return cid


def record_evidence_presence(conn: sqlite3.Connection, source_url: str, basis_text: str, status: str = "ok",
                             job_id: str | None = None, page: bool = False) -> int:
    """On a re-check of a source, note for each sealed address from that source whether it is still present.
    Feed evidence is matched per job (one feed URL serves many jobs); page evidence is matched by URL."""
    if page:
        rows = conn.execute("SELECT id, address FROM evidence WHERE source_url=? AND method IN ('visible_text','mailto')",
                            (source_url,)).fetchall()
    elif job_id:
        rows = conn.execute("SELECT id, address FROM evidence WHERE source_url=? AND job_id=?", (source_url, job_id)).fetchall()
    else:
        rows = conn.execute("SELECT id, address FROM evidence WHERE source_url=? AND job_id IS NULL", (source_url,)).fetchall()
    now = clock.now_iso()
    for r in rows:
        present = 1 if r["address"] in basis_text else 0
        conn.execute("INSERT INTO evidence_checks(evidence_id, checked_at, present, source_status, note) VALUES(?,?,?,?,?)",
                     (r["id"], now, present, status, None if present else "address no longer present at source"))
    return len(rows)


def _inbox_label(addr: str) -> str:
    local = addr.split("@", 1)[0]
    return f"{local}@ inbox"


def _confidence(found: FoundAddress) -> int:
    score = {"published": 80, "confirmed": 60, "needs_review": 30}.get(found.state, 10)
    if found.domain_match == "employer":
        score += 10
    if found.person_name:
        score += 5
    if found.purpose == "role_enquiry":
        score += 5
    return min(score, 100)


def _next_action(found: FoundAddress) -> str:
    if found.state == "published":
        return "Draft a short, specific enquiry for review."
    if found.state == "confirmed":
        return "Decide whether this approach suits this person's role before drafting."
    return "Resolve: " + "; ".join(found.missing[:3]) if found.missing else "Review the evidence."


NAMED_ROLE_RX = re.compile(
    r"(?:(?:your |the )?(recruiter|hiring manager|talent acquisition(?: partner| specialist)?|contact person|"
    r"kontaktperson|ansprechpartner(?:in)?|recruiting contact|hiring contact))\s*(?:is|:|-|–)\s*"
    r"([A-ZÀ-ÖØ-ÞÅÄÖ][a-zà-öø-ÿåäö'’\-]+(?:\s+[A-ZÀ-ÖØ-ÞÅÄÖ][a-zà-öø-ÿåäö'’\-]+){1,2})", re.I)


def named_people_in_text(text: str) -> list[tuple[str, str]]:
    out = []
    for m in NAMED_ROLE_RX.finditer(text or ""):
        role, name = m.group(1), m.group(2)
        if len(name.split()) >= 2 and not re.search(r"(team|department|group|recruitment|human)", name, re.I):
            out.append((name.strip(), role.strip().title()))
    return out
