"""Persist people found by any source, deduplicated across sources, roles and searches.

One person = one contact row per employer, matched by exact work address, then by name, then (for Apollo's
obfuscated surnames) by first name and surname pattern. Every source that mentions the person is kept in
`contact_sources`. Address classes:

  published          the discovery worker retrieved a public page containing the exact address (sealed)
  provider_reported  a provider API returned the address as found or verified (sealed as a provider record);
                     sendable only if Settings allow it AND you approve the person
  inferred           a provider derived it from a name pattern: kept in candidate_addresses, never sendable
  unavailable        no usable address; the best official route is shown instead
  blocked            opt-out, bounce, no-contact or portal-only instruction, excluded mailbox purpose
"""
from __future__ import annotations

import re
from urllib.parse import quote_plus

from ..discovery import store as jstore
from ..discovery.contacts import FoundAddress, registrable
from ..security.keys import KeyStore
from ..security.seal import SealError, address_key, seal_email_evidence
from ..util import clock
from ..util.text import fold, jdumps, jloads, random_id, sha256_hex, stable_id
from .roles import classify_title

SOURCE_WEIGHT = {"page": 3, "jsonld": 3, "directory": 2, "provider:hunter": 2, "provider:apollo": 1,
                 "provider:snov": 1, "search_api": 1, "job_posting": 2}


def _obfuscated_match(full: str | None, first: str, obf: str) -> bool:
    if not full:
        return False
    toks = full.split()
    if len(toks) < 2 or fold(toks[0]) != fold(first):
        return False
    last = fold(toks[-1])
    o = fold(obf)
    m = re.fullmatch(r"([a-z]{1,3})\*+([a-z]?)", o)
    if not m:
        return False
    return last.startswith(m.group(1)) and (not m.group(2) or last.endswith(m.group(2)))


def find_person(c, employer_id: str, *, name: str | None, email: str | None = None,
                obfuscated: tuple[str, str] | None = None) -> dict | None:
    if email:
        row = c.execute("SELECT * FROM contacts WHERE email_key=?", (address_key(email),)).fetchone()
        if row:
            return row
    if name and "*" not in name:
        row = c.execute("SELECT * FROM contacts WHERE employer_id=? AND kind='person' AND lower(name)=lower(?) "
                        "ORDER BY (email IS NOT NULL) DESC, created_at LIMIT 1", (employer_id, name)).fetchone()
        if row:
            return row
        # A full name can also match a provider row stored with an obfuscated surname ("Marco Ro***i").
        first = name.split()[0]
        for row in c.execute("SELECT * FROM contacts WHERE employer_id=? AND kind='person' AND name LIKE '%*%' AND "
                             "lower(name) LIKE ?", (employer_id, fold(first) + " %")).fetchall():
            toks = row["name"].split()
            if len(toks) >= 2 and _obfuscated_match(name, toks[0], toks[-1]):
                return row
    if obfuscated:
        first, obf = obfuscated
        for row in c.execute("SELECT * FROM contacts WHERE employer_id=? AND kind='person' AND lower(name) LIKE ?",
                             (employer_id, fold(first) + " %")).fetchall():
            if _obfuscated_match(row["name"], first, obf):
                return row
    return None


def record_source(c, contact_id: str, *, source_kind: str, source_ref: str, name: str | None = None,
                  title: str | None = None, team: str | None = None, location: str | None = None,
                  email: str | None = None, email_class: str | None = None, confidence: int | None = None,
                  excerpt: str | None = None, provider_record: str | None = None) -> None:
    now = clock.now_iso()
    c.execute("INSERT INTO contact_sources(contact_id, source_kind, source_ref, provider_record, name, title, team, location,"
              " email, email_class, confidence, excerpt, retrieved_at, last_seen_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) "
              "ON CONFLICT(contact_id, source_kind, source_ref) DO UPDATE SET last_seen_at=excluded.last_seen_at, "
              "title=COALESCE(excluded.title, title), email=COALESCE(excluded.email, email), "
              "email_class=COALESCE(excluded.email_class, email_class), excerpt=COALESCE(excluded.excerpt, excerpt), "
              "confidence=COALESCE(excluded.confidence, confidence)",
              (contact_id, source_kind, source_ref[:500], provider_record, name, title, team, location, email, email_class,
               confidence, (excerpt or "")[:600] or None, now, now))


def apply_classification(c, contact_id: str, *, context: str | None = None) -> None:
    ct = c.execute("SELECT * FROM contacts WHERE id=?", (contact_id,)).fetchone()
    if not ct:
        return
    info = classify_title(ct.get("title"), kind=ct.get("kind") or "person", context=context)
    ctype = info.contact_type
    if ct.get("kind") == "inbox":
        ctype = "recruiting_inbox"
    # A person listed by the employer as the vacancy's hiring manager is the only stated authority we accept.
    authority = info.hiring_authority
    if ct.get("hiring_authority") == "stated":
        authority = "stated"
    fields = list(dict.fromkeys(list(info.fields) + list(jloads(ct.get("fields"), []) or [])))
    c.execute("UPDATE contacts SET contact_type=?, team=COALESCE(team, ?), seniority_label=?, hiring_authority=?, "
              "fields=? WHERE id=?",
              (ctype, info.team, info.seniority_label, authority, jdumps(fields), contact_id))


def upsert_person(c, employer: dict, *, name: str, title: str | None, source_kind: str, source_ref: str,
                  excerpt: str | None = None, location: str | None = None, country: str | None = None,
                  confidence: int | None = None, provider_record: str | None = None, profile_url: str | None = None,
                  obfuscated: tuple[str, str] | None = None) -> tuple[str, bool]:
    """A named person with no usable address yet (or before one is sealed). Returns (contact_id, created)."""
    now = clock.now_iso()
    row = find_person(c, employer["id"], name=name, obfuscated=obfuscated)
    if row:
        sets = {"last_seen_at": now, "updated_at": now}
        # The employer's own page is the most current statement of someone's role.
        if title and (not row.get("title") or (SOURCE_WEIGHT.get(source_kind, 1) >= 3 and row.get("title") != title)):
            sets["title"] = title
        if location and not row.get("location"):
            sets["location"] = location
        if country and not row.get("country"):
            sets["country"] = country
        if profile_url and not row.get("profile_url"):
            sets["profile_url"] = profile_url
        if row.get("name") and "*" in row["name"] and "*" not in name:
            sets["name"] = name
            sets["label"] = name
        c.execute(f"UPDATE contacts SET {', '.join(k + '=?' for k in sets)} WHERE id=?", list(sets.values()) + [row["id"]])
        cid, created = row["id"], False
    else:
        cid = stable_id("ct", employer["id"], fold(name))
        if c.execute("SELECT 1 FROM contacts WHERE id=?", (cid,)).fetchone():
            cid = stable_id("ct", employer["id"], fold(name), source_kind)
        manual = f"https://www.linkedin.com/search/results/people/?keywords={quote_plus(name + ' ' + employer['name'])}"
        c.execute("INSERT INTO contacts(id, employer_id, kind, name, label, title, location, country, profile_url, route_state,"
                  " route_reasons, missing_evidence, manual_route_url, next_action, affiliation_evidence, origin, email_class,"
                  " first_seen_at, last_seen_at, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                  (cid, employer["id"], "person", name, name, title, location, country, profile_url, "no_email",
                   jdumps([f"named by {source_kind.replace('provider:', '')}; no usable work address yet"]),
                   jdumps(["a work address published for this person or for candidate enquiries"]), manual,
                   "Use the best official route shown, or wait for a published address.", source_ref,
                   "people_search", "unavailable", now, now, now, now))
        created = True
    record_source(c, cid, source_kind=source_kind, source_ref=source_ref, name=name, title=title, location=location,
                  confidence=confidence, excerpt=excerpt, provider_record=provider_record)
    apply_classification(c, cid)
    return cid, created


def after_address_stored(c, contact_id: str, employer: dict, *, source_kind: str, source_ref: str,
                         email_class: str, title: str | None = None, name: str | None = None,
                         excerpt: str | None = None, location: str | None = None) -> str:
    """Set v2 fields on a sealed-address contact and merge any name-only duplicate into it."""
    now = clock.now_iso()
    ct = c.execute("SELECT * FROM contacts WHERE id=?", (contact_id,)).fetchone()
    sets = {"last_seen_at": now}
    if not ct.get("first_seen_at"):
        sets["first_seen_at"] = now
    cur_class = ct.get("email_class")
    if ct.get("route_state") == "blocked":
        sets["email_class"] = "blocked"
    elif cur_class != "published" or email_class == "published":
        sets["email_class"] = email_class
    if location and not ct.get("location"):
        sets["location"] = location
    c.execute(f"UPDATE contacts SET {', '.join(k + '=?' for k in sets)} WHERE id=?", list(sets.values()) + [contact_id])
    record_source(c, contact_id, source_kind=source_kind, source_ref=source_ref, name=name or ct.get("name"),
                  title=title or ct.get("title"), email=ct.get("email"), email_class=email_class, excerpt=excerpt)
    pname = ct.get("name") or name
    if pname:
        for dup in c.execute("SELECT * FROM contacts WHERE employer_id=? AND kind='person' AND lower(name)=lower(?) AND "
                             "id<>? AND email IS NULL", (employer["id"], pname, contact_id)).fetchall():
            merge_into(c, dup["id"], contact_id)
    apply_classification(c, contact_id)
    return contact_id


def merge_into(c, src_id: str, dst_id: str) -> None:
    """Fold a name-only duplicate into the contact that has the sealed address. Conversation history is never
    deleted: a duplicate that already has drafts, batch items or events is kept and only marked."""
    busy = c.execute("SELECT 1 FROM batch_items WHERE contact_id=? UNION SELECT 1 FROM events WHERE contact_id=? "
                     "UNION SELECT 1 FROM drafts WHERE contact_id=? LIMIT 1", (src_id, src_id, src_id)).fetchone()
    if busy:
        c.execute("UPDATE contacts SET possible_duplicate_of=?, dedup_note=? WHERE id=?",
                  (dst_id, "same name as a contact with a published address", src_id))
        return
    src = c.execute("SELECT * FROM contacts WHERE id=?", (src_id,)).fetchone()
    for s in c.execute("SELECT * FROM contact_sources WHERE contact_id=?", (src_id,)).fetchall():
        c.execute("INSERT OR IGNORE INTO contact_sources(contact_id, source_kind, source_ref, provider_record, name, title, team,"
                  " location, email, email_class, confidence, excerpt, retrieved_at, last_seen_at) "
                  "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                  (dst_id, s["source_kind"], s["source_ref"], s["provider_record"], s["name"], s["title"], s["team"],
                   s["location"], s["email"], s["email_class"], s["confidence"], s["excerpt"], s["retrieved_at"],
                   s["last_seen_at"]))
    c.execute("UPDATE contacts SET title=COALESCE(title, ?), location=COALESCE(location, ?), country=COALESCE(country, ?), "
              "profile_url=COALESCE(profile_url, ?) WHERE id=?",
              (src.get("title"), src.get("location"), src.get("country"), src.get("profile_url"), dst_id))
    c.execute("UPDATE candidate_addresses SET contact_id=? WHERE contact_id=?", (dst_id, src_id))
    c.execute("UPDATE contact_jobs SET contact_id=? WHERE contact_id=? AND job_id NOT IN "
              "(SELECT job_id FROM contact_jobs WHERE contact_id=?)", (dst_id, src_id, dst_id))
    # Earlier runs that linked the duplicate now point at the surviving record (a person counts once).
    c.execute("INSERT OR IGNORE INTO run_people(run_id, contact_id, relation, at) SELECT run_id, ?, relation, at "
              "FROM run_people WHERE contact_id=?", (dst_id, src_id))
    c.execute("DELETE FROM run_people WHERE contact_id=?", (src_id,))
    c.execute("INSERT INTO merge_log(at, src_contact_id, dst_contact_id, src_name, reason) VALUES(?,?,?,?,?)",
              (clock.now_iso(), src_id, dst_id, src.get("name"), "same name as a contact with a sealed address"))
    c.execute("DELETE FROM contacts WHERE id=?", (src_id,))


def store_page_address(c, keys: KeyStore, employer: dict, found: FoundAddress, *, page_url: str, basis_text: str,
                       content_sha256: str, source_id: str | None, location: str | None = None,
                       country: str | None = None) -> dict:
    """Seal an address found on a permitted page. No vacancy is needed or created."""
    from ..discovery.classify import parse_location

    domains = {d for d in [employer.get("official_domain")] + jloads(employer.get("alias_domains"), []) if d}
    tz = tz_basis = None
    if location:
        loc = parse_location(location)
        country = country or loc.get("country")
        if loc.get("tz"):
            tz = loc["tz"]
            tz_basis = f"location on {page_url}: '{location}'" + ("" if loc.get("tz_certain") else " (country default; uncertain)")
    res = jstore.store_found_address(c, keys, employer_id=employer["id"],
                                     employer_domain=next(iter(sorted(domains))) if domains else None, job_id=None,
                                     found=found, source_id=source_id, source_url=page_url, basis_text=basis_text,
                                     content_sha256=content_sha256, relation="page", country=country or employer.get("hq_country"),
                                     location=location, tz=tz, tz_basis=tz_basis)
    if res.get("stored"):
        if location:
            c.execute("UPDATE contacts SET location=COALESCE(location, ?), country=COALESCE(country, ?), "
                      "timezone=COALESCE(timezone, ?), tz_basis=COALESCE(tz_basis, ?) WHERE id=?",
                      (location, country, tz, tz_basis, res["contact_id"]))
        after_address_stored(c, res["contact_id"], employer, source_kind="page", source_ref=page_url,
                             email_class="published", title=found.person_title, name=found.person_name,
                             excerpt=found.excerpt, location=location)
    return res


def store_provider_address(c, keys: KeyStore, employer: dict, *, provider: str, address: str, address_class: str,
                           record: dict, raw_text: str, endpoint: str, name: str | None, title: str | None,
                           confidence: int | None, location: str | None = None, country: str | None = None,
                           kind: str = "person", profile_url: str | None = None, verification: str | None = None,
                           sources: list | None = None) -> dict:
    """Store what a provider returned. `address_class` is 'provider_reported', 'inferred' or 'unsupported'.
    Only provider_reported addresses are sealed (as a provider record, never as a published page)."""
    now = clock.now_iso()
    akey = address_key(address)
    blocked = c.execute("SELECT 1 FROM suppressions WHERE kind='address' AND value=?", (akey,)).fetchone()
    contact_id = None
    existing = c.execute("SELECT * FROM contacts WHERE email_key=?", (akey,)).fetchone()
    if existing:
        contact_id = existing["id"]
    elif name:
        row = find_person(c, employer["id"], name=name)
        contact_id = row["id"] if row else None
    if address_class != "provider_reported" or blocked:
        if contact_id is None and name:
            contact_id, _ = upsert_person(c, employer, name=name, title=title, source_kind=f"provider:{provider}",
                                          source_ref=endpoint, excerpt=None, location=location, country=country,
                                          confidence=confidence, profile_url=profile_url)
        c.execute("INSERT INTO candidate_addresses(id, contact_id, employer_id, address, address_key, class, provider,"
                  " provider_record, confidence, verification, sources, retrieved_at, note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) "
                  "ON CONFLICT(address_key, provider) DO UPDATE SET class=excluded.class, retrieved_at=excluded.retrieved_at,"
                  " confidence=excluded.confidence, verification=excluded.verification, contact_id=COALESCE(excluded.contact_id, contact_id)",
                  (random_id("cand"), contact_id, employer["id"], address, akey,
                   "unsupported" if blocked and address_class == "provider_reported" else address_class, provider,
                   jdumps(record)[:4000], confidence, verification, jdumps(sources or [])[:4000], now,
                   {"inferred": "pattern-derived by the provider; never used",
                    "unsupported": "no supporting source; never used"}.get(address_class, "suppressed address")))
        if contact_id:
            record_source(c, contact_id, source_kind=f"provider:{provider}", source_ref=endpoint, name=name, title=title,
                          email=address, email_class=address_class, confidence=confidence)
        return {"stored": False, "class": address_class, "contact_id": contact_id}
    # A page-published address always outranks the provider record for the same person.
    if existing and existing.get("email_class") == "published" and existing.get("email_evidence_id"):
        record_source(c, existing["id"], source_kind=f"provider:{provider}", source_ref=endpoint, name=name, title=title,
                      email=address, email_class="provider_reported", confidence=confidence)
        return {"stored": True, "class": "published", "contact_id": existing["id"], "new": False}
    if contact_id and not existing:
        row = c.execute("SELECT * FROM contacts WHERE id=?", (contact_id,)).fetchone()
        if row.get("email") and row.get("email_class") == "published":
            # This person already has a published address; keep the provider's as a labelled alternative.
            c.execute("INSERT OR IGNORE INTO candidate_addresses(id, contact_id, employer_id, address, address_key, class, "
                      "provider, provider_record, confidence, verification, sources, retrieved_at, note) "
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (random_id("cand"), contact_id, employer["id"], address, akey, "provider_reported", provider,
                       jdumps(record)[:4000], confidence, verification, jdumps(sources or [])[:4000], now,
                       "differs from the published address; not used"))
            return {"stored": False, "class": "provider_reported", "contact_id": contact_id}
    excerpt = jdumps({k: v for k, v in record.items() if k in ("name", "first_name", "last_name", "position", "title",
                                                                  "email", "value", "provenance", "confidence",
                                                                  "email_status", "smtp_status", "type")})
    if address not in excerpt:
        excerpt = f"{excerpt} [{address}]"
    try:
        ev = seal_email_evidence(c, keys, address=address, employer_id=employer["id"],
                                 employer_domain=employer.get("official_domain"), source_id=None, source_url=endpoint,
                                 fetched_text=raw_text, content_sha256=sha256_hex(raw_text), method=f"provider:{provider}",
                                 excerpt=excerpt[:900], context_purpose="provider_reported", person_name=name,
                                 person_title=title, job_id=None)
    except SealError as exc:
        return {"stored": False, "reason": f"seal refused: {exc}"}
    c.execute("INSERT INTO evidence_checks(evidence_id, checked_at, present, source_status, note) VALUES(?,?,?,?,?)",
              (ev["id"], now, 1, "ok", f"returned by {provider}"))
    missing = ["the exact address on a public page (this is a provider record)",
               "your decision that this approach suits this person's role"]
    reasons = [f"{provider} returned this address" + (f" ({verification})" if verification else ""),
               "provider deliverability checks say nothing about whether contact is appropriate"]
    if existing:
        contact_id = existing["id"]
        c.execute("UPDATE contacts SET email_evidence_id=?, email_class='provider_reported', email_origin=?, route_state=?, "
                  "route_reasons=?, missing_evidence=?, permitted_purpose='provider_reported', updated_at=?, last_seen_at=? "
                  "WHERE id=? AND (email_evidence_id IS NULL OR email_class<>'published')",
                  (ev["id"], f"provider:{provider}", "blocked" if existing.get("route_state") == "blocked" else "confirmed",
                   jdumps(reasons), jdumps(missing), now, now, contact_id))
    elif contact_id:
        row = c.execute("SELECT name FROM contacts WHERE id=?", (contact_id,)).fetchone()
        if name and row and "*" in (row["name"] or "") and "*" not in name:
            c.execute("UPDATE contacts SET name=?, label=? WHERE id=?", (name, name, contact_id))
        c.execute("UPDATE contacts SET email=?, email_key=?, email_evidence_id=?, email_class='provider_reported', "
                  "email_origin=?, route_state='confirmed', route_reasons=?, missing_evidence=?, "
                  "permitted_purpose='provider_reported', purpose_approved=0, kind=?, updated_at=?, last_seen_at=? WHERE id=?",
                  (address, akey, ev["id"], f"provider:{provider}", jdumps(reasons), jdumps(missing), kind, now, now,
                   contact_id))
    else:
        contact_id = stable_id("ct", akey)
        label = name or f"{address.split('@', 1)[0]}@ inbox"
        c.execute("INSERT INTO contacts(id, employer_id, kind, name, label, title, location, country, profile_url, email,"
                  " email_key, email_evidence_id, email_origin, email_class, route_state, route_reasons, missing_evidence,"
                  " permitted_purpose, confidence, origin, first_seen_at, last_seen_at, created_at, updated_at) "
                  "VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                  (contact_id, employer["id"], kind, name, label, title, location, country, profile_url, address, akey,
                   ev["id"], f"provider:{provider}", "provider_reported", "confirmed", jdumps(reasons), jdumps(missing),
                   "provider_reported", confidence, "people_search", now, now, now, now))
    if verification:
        c.execute("UPDATE contacts SET deliverability=? WHERE id=?", (verification[:40], contact_id))
    record_source(c, contact_id, source_kind=f"provider:{provider}", source_ref=endpoint, name=name, title=title,
                  email=address, email_class="provider_reported", confidence=confidence, excerpt=excerpt)
    if name:
        for dup in c.execute("SELECT id FROM contacts WHERE employer_id=? AND kind='person' AND lower(name)=lower(?) AND "
                             "id<>? AND email IS NULL", (employer["id"], name, contact_id)).fetchall():
            merge_into(c, dup["id"], contact_id)
    apply_classification(c, contact_id)
    return {"stored": True, "class": "provider_reported", "contact_id": contact_id, "evidence_id": ev["id"],
            "new": existing is None}


def best_routes(c, employer_id: str) -> int:
    """For people with no usable address, record the best official route at their employer."""
    emp = c.execute("SELECT * FROM employers WHERE id=?", (employer_id,)).fetchone()
    if not emp:
        return 0
    inbox = c.execute("SELECT id, email, label FROM contacts WHERE employer_id=? AND kind='inbox' AND route_state='published' "
                      "AND status='active' AND permitted_purpose IN ('role_enquiry','applications','candidate_enquiries') "
                      "ORDER BY CASE permitted_purpose WHEN 'candidate_enquiries' THEN 0 WHEN 'role_enquiry' THEN 1 ELSE 2 END "
                      "LIMIT 1", (employer_id,)).fetchone()
    contact_page = c.execute("SELECT url FROM page_cache WHERE employer_id=? AND page_kind='contact' AND status<400 "
                             "ORDER BY fetched_at DESC LIMIT 1", (employer_id,)).fetchone()
    if emp.get("no_contact_evidence") or emp.get("portal_only"):
        route = {"kind": "careers_page" if emp.get("careers_url") else "none", "url": emp.get("careers_url"),
                 "label": "The employer asks for applications through its own site only"}
    elif inbox:
        route = {"kind": "recruiting_inbox", "contact_id": inbox["id"],
                 "label": f"{inbox['email']} (published for job enquiries)"}
    elif emp.get("careers_url"):
        route = {"kind": "careers_page", "url": emp["careers_url"], "label": "Official careers page"}
    elif contact_page:
        route = {"kind": "contact_page", "url": contact_page["url"], "label": "Official contact page"}
    else:
        route = {"kind": "manual_search", "url": None,
                 "label": "No official route found yet; search their professional profile yourself (manual, not an integration)"}
    n = c.execute("UPDATE contacts SET best_route=? WHERE employer_id=? AND (email IS NULL OR email_class IN "
                  "('unavailable','inferred','blocked'))", (jdumps(route), employer_id)).rowcount
    return n


def record_employer_evidence(c, employer_id: str, *, kind: str, value: str | None, scope: str, source_kind: str,
                             source_url: str, excerpt: str | None, checked_at: str | None = None) -> None:
    c.execute("INSERT INTO employer_evidence(employer_id, kind, value, scope, source_kind, source_url, excerpt, checked_at)"
              " VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(employer_id, kind, source_url, value) DO UPDATE SET "
              "checked_at=excluded.checked_at, excerpt=excluded.excerpt, scope=excluded.scope",
              (employer_id, kind, value or "", scope, source_kind, source_url[:500], (excerpt or "")[:600],
               checked_at or clock.now_iso()))


def employer_signals(c, employer_id: str):
    from .eligibility import Signal

    rows = c.execute("SELECT * FROM employer_evidence WHERE employer_id=?", (employer_id,)).fetchall()
    return [Signal(r["kind"], r["value"] or None, r["excerpt"] or "", r["scope"], r["source_url"], r["checked_at"])
            for r in rows]


def refresh_remote_label(c, employer_id: str) -> dict:
    from .eligibility import assess

    emp = c.execute("SELECT * FROM employers WHERE id=?", (employer_id,)).fetchone()
    if not emp:
        return {}
    a = assess(employer_signals(c, employer_id), jloads(emp.get("remote_label_override"), None))
    team_locs = jloads(emp.get("team_locations"), [])
    c.execute("UPDATE employers SET remote_policy=COALESCE(?, remote_policy), remote_label=?, remote_label_basis=?, "
              "remote_label_checked_at=?, permitted_locations=?, timezone_rules=?, employment_rules=?, "
              "sponsorship=COALESCE(?, sponsorship), team_locations=?, updated_at=? WHERE id=?",
              (a.remote_policy, a.label, a.basis or None, clock.now_iso(), jdumps(a.permitted),
               jdumps(a.timezone) if a.timezone else None, jdumps(a.employment) if a.employment else None,
               a.sponsorship, jdumps(team_locs), clock.now_iso(), employer_id))
    return {"label": a.label, "basis": a.basis}


def set_domain(c, employer_id: str, domain: str, status: str, evidence: str) -> None:
    reg = registrable(domain)
    other = c.execute("SELECT id FROM employers WHERE official_domain=? AND id<>?", (reg, employer_id)).fetchone()
    if other:
        c.execute("UPDATE employers SET domain_status='duplicate', domain_evidence=? WHERE id=?",
                  (f"{reg} already belongs to another employer record ({other['id']})", employer_id))
        return
    c.execute("UPDATE employers SET official_domain=?, domain_status=?, domain_evidence=?, updated_at=? WHERE id=?",
              (reg, status, evidence[:400], clock.now_iso(), employer_id))


def block_employer(c, employer_id: str, evidence: str, page_url: str) -> int:
    c.execute("UPDATE employers SET no_contact_evidence=? WHERE id=?", (f"{evidence} (source: {page_url})", employer_id))
    return c.execute("UPDATE contacts SET route_state='blocked', email_class=CASE WHEN email IS NOT NULL THEN 'blocked' "
                     "ELSE email_class END, route_reasons=? WHERE employer_id=? AND route_state IN "
                     "('published','confirmed','needs_review')",
                     (jdumps([f"employer asks not to be contacted this way: {evidence[:140]}"]), employer_id)).rowcount

