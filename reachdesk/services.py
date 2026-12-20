"""Application services used by the local web service and the CLI."""
from __future__ import annotations

import re
from datetime import timedelta

from . import batches
from .data import geo
from .data.policies import POLICIES
from .data.profile_seed import BRIEF_DATE, FACTS, VOICE_DEFAULT
from .data.registry_seed import (ARBEITNOW_PAGES, DEFAULT_DO_NOT_CONTACT, JOBTECH_QUERIES, REMOTIVE_QUERIES,
                                 SEED_EMPLOYERS)
from .db import Database
from .discovery import classify, store
from .discovery.contacts import registrable
from .drafting import enquiry, quality
from .people.rank import score_person
from .people.roles import all_roles, choose_role, make_custom_role, role_by_id
from .ranking import score_pair
from .data.roles_seed import FIELDS
from .security.seal import address_key
from .util import clock
from .util.text import fold, jdumps, jloads, random_id, sha256_hex, stable_id

OUTCOME_KINDS = {"replied", "interested", "referral", "interview", "declined", "out_of_office", "bounced",
                 "wrong_person", "stop_contacting", "still_waiting", "applied", "useful_reply", "resume_requested",
                 "introduction"}
# Replies that count as a human answer; "useful" ones moved the job search forward.
REPLY_KINDS = ("replied", "interested", "referral", "interview", "declined", "useful_reply", "resume_requested", "introduction")
USEFUL_KINDS = ("useful_reply", "resume_requested", "introduction", "interview", "interested", "referral")


# ------------------------------------------------------------------------------------------- bootstrap
def bootstrap(db: Database, *, seed_registry: bool = True) -> dict:
    now = clock.now_iso()
    out = {"facts": 0, "markets": 0, "policies": 0, "employers": 0, "sources": 0, "suppressions": 0, "page_tasks": 0}
    with db.tx() as c:
        for f in FACTS:
            fid, cat, label, claim, evidence, depth, tracks, kws, may, status = f
            if c.execute("SELECT 1 FROM facts WHERE id=?", (fid,)).fetchone():
                continue
            c.execute("INSERT INTO facts(id, category, label, claim, evidence, depth, tracks, keywords, may_appear, status,"
                      " last_confirmed, source, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                      (fid, cat, label, claim, evidence, depth, jdumps(tracks), jdumps(kws), may, status,
                       BRIEF_DATE if status == "confirmed" else None, "brief-2026-12-19", now, now))
            out["facts"] += 1
        if not c.execute("SELECT 1 FROM voice_profile WHERE id=1").fetchone():
            c.execute("INSERT INTO voice_profile(id, data, updated_at) VALUES(1, ?, ?)", (jdumps(VOICE_DEFAULT), now))
        for code, name, tier, cities, terms in geo.MARKET_SEED:
            if c.execute("SELECT 1 FROM markets WHERE code=?", (code,)).fetchone():
                continue
            c.execute("INSERT INTO markets(code, name, tier, enabled, cities, local_terms) VALUES(?,?,?,?,?,?)",
                      (code, name or geo.country_name(code), tier, 1, jdumps(cities), jdumps(terms)))
            out["markets"] += 1
        for p in POLICIES:
            if c.execute("SELECT 1 FROM policy_checks WHERE region=?", (p["region"],)).fetchone():
                continue
            c.execute("INSERT INTO policy_checks(region, status, rationale, sources, notices, restrictions, last_checked,"
                      " checked_by) VALUES(?,?,?,?,?,?,?,?)",
                      (p["region"], p["status"], p["rationale"], jdumps(p["sources"]), p.get("notices"),
                       p.get("restrictions"), p.get("last_checked"), "build research" if p.get("last_checked") else None))
            out["policies"] += 1
        for kind, value, reason in DEFAULT_DO_NOT_CONTACT:
            v = fold(value) if kind == "company" else value.lower()
            if not c.execute("SELECT 1 FROM suppressions WHERE kind=? AND value=?", (kind, v)).fetchone():
                c.execute("INSERT INTO suppressions(kind, value, display, reason, source, created_at) VALUES(?,?,?,?,?,?)",
                          (kind, v, value, reason, "default", now))
                out["suppressions"] += 1
        if seed_registry:
            for name, domain, hq, sector, boards in SEED_EMPLOYERS:
                eid = store.find_or_create_employer(c, name=name, domain=domain, hq_country=hq, sector=sector, origin="seed")
                out["employers"] += 1
                for kind, token in boards:
                    store.upsert_source(c, kind=kind, locator=token, employer_id=eid, url=None, market=hq,
                                        note="documented public job-board API")
                    out["sources"] += 1
            for track, queries in JOBTECH_QUERIES.items():
                for q in queries:
                    store.upsert_source(c, kind="jobtech", locator=q, employer_id=None, url=None, market="SE",
                                        label=jdumps({"track": track}), note="JobTech JobSearch (Sweden)")
                    out["sources"] += 1
            for q in REMOTIVE_QUERIES:
                store.upsert_source(c, kind="remotive", locator=q, employer_id=None, url=None, market="WW",
                                    permission="allowed_with_terms",
                                    note="Remotive: attribute and link back; ≤4 requests/day")
                out["sources"] += 1
            for page in ARBEITNOW_PAGES:
                store.upsert_source(c, kind="arbeitnow", locator=page, employer_id=None, url=None, market="DE",
                                    permission="allowed_with_terms", note="Arbeitnow free API: link back, do not abuse")
                out["sources"] += 1
            # Employer-first path: Gujarat/Indian career pages, checked once by the next `discover --tasks`.
            from .data.india_pages_seed import INDIA_PAGES

            for name, dom, url, sector in INDIA_PAGES:
                eid = store.find_or_create_employer(c, name=name, domain=dom, hq_country="IN", careers_url=url,
                                                    sector=sector, origin="path_b")
                if not c.execute("SELECT 1 FROM fetch_tasks WHERE url=?", (url,)).fetchone():
                    c.execute("INSERT INTO fetch_tasks(id, kind, url, employer_id, requested_by, created_at) "
                              "VALUES(?,?,?,?,?,?)", (random_id("task"), "employer_crawl", url, eid,
                                                      "starter registry: India employer pages", now))
                    out["page_tasks"] += 1
    for k, v in [("schema_ready", "1")]:
        db.execute("INSERT INTO meta(key, value) VALUES(?, ?) ON CONFLICT(key) DO NOTHING", (k, v))
    out["v2_upgrade"] = upgrade_v2(db)
    return out


def upgrade_v2(db: Database) -> dict:
    """One-time backfill for data created by v1: actual roles from titles, address classes, re-checked drafts.
    Safe to run again (it only fills what is missing and re-checks drafts that are still in review)."""
    from .people.store import apply_classification

    out = {"contacts_classified": 0, "drafts_rechecked": 0, "drafts_blocked_by_v2_rules": 0}
    done = db.scalar("SELECT value FROM meta WHERE key='v2_backfill'")
    with db.tx() as c:
        for row in c.execute("SELECT id, title, kind, function FROM contacts WHERE contact_type IS NULL").fetchall():
            apply_classification(c, row["id"])
            out["contacts_classified"] += 1
        if not done:
            for d in c.execute("SELECT * FROM drafts WHERE state='review'").fetchall():
                contact = c.execute("SELECT * FROM contacts WHERE id=?", (d["contact_id"],)).fetchone()
                employer = c.execute("SELECT * FROM employers WHERE id=?", (d["employer_id"],)).fetchone()
                job = c.execute("SELECT * FROM jobs WHERE id=?", (d["job_id"],)).fetchone() if d["job_id"] else None
                q = quality.recheck_row(c, d, contact, employer, job)
                c.execute("UPDATE drafts SET quality=? WHERE id=?", (jdumps(q), d["id"]))
                out["drafts_rechecked"] += 1
                out["drafts_blocked_by_v2_rules"] += 0 if q["ok"] else 1
            c.execute("INSERT INTO meta(key, value) VALUES('v2_backfill', ?) ON CONFLICT(key) DO NOTHING", (clock.now_iso(),))
    return out


# ------------------------------------------------------------------------------------------- find people
PEOPLE_SORTS = {"relevance": "COALESCE(c.relevance, 0) DESC", "recent": "c.last_seen_at DESC", "company": "e.name, c.name"}


def people_rows(db: Database, f: dict) -> dict:
    """The Find people results table. Every row: name, title, company, country, team, exact work email (if any),
    source URL or provider record, date checked, confidence, restrictions and last contact."""
    where, args = ["e.excluded=0"], []
    if f.get("q"):
        where.append("(c.name LIKE ? OR c.title LIKE ? OR e.name LIKE ? OR c.team LIKE ?)")
        args += [f"%{f['q']}%"] * 4
    for key, col in [("type", "c.contact_type"), ("class", "c.email_class"), ("state", "c.route_state"),
                     ("label", "e.remote_label"), ("status", "c.status")]:
        if f.get(key):
            vals = [v for v in str(f[key]).split(",") if v][:20]
            where.append(f"{col} IN ({','.join('?' * len(vals))})")
            args += vals
    if f.get("country"):
        vals = [v.upper() for v in str(f["country"]).split(",") if v][:60]
        where.append(f"(COALESCE(c.country, e.hq_country) IN ({','.join('?' * len(vals))}))")
        args += vals
    if f.get("field"):
        where.append("c.fields LIKE ?")
        args.append(f'%"{f["field"]}"%')
    if f.get("employer_id"):
        where.append("c.employer_id=?")
        args.append(f["employer_id"])
    view = f.get("view")
    if view == "india":
        where.append("(e.hq_country='IN' OR e.team_locations LIKE '%\"IN\"%' OR c.country='IN')")
    elif view == "overseas":
        where.append("(e.hq_country IS NOT NULL AND e.hq_country NOT IN ('IN','WW'))")
    elif view == "remote":
        where.append("(e.remote_label IS NOT NULL OR e.remote_policy IS NOT NULL)")
    if f.get("with_email") == "1":
        where.append("c.email IS NOT NULL AND c.email_evidence_id IS NOT NULL")
    limit = max(1, min(int(f.get("limit") or 100), 500))
    page = max(1, int(f.get("page") or 1))
    order = PEOPLE_SORTS.get(f.get("sort") or "relevance", PEOPLE_SORTS["relevance"])
    w = " AND ".join(where)
    total = db.scalar(f"SELECT COUNT(*) FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {w}", args)
    rows = db.all(
        f"SELECT c.id, c.kind, c.name, c.label, c.title, c.team, c.contact_type, c.seniority_label, c.hiring_authority, "
        f"c.country, c.location, c.email, c.email_class, c.route_state, c.permitted_purpose, c.purpose_approved, c.confidence, "
        f"c.deliverability, c.status, c.last_contacted_at, c.last_seen_at, c.best_route, c.relevance, c.manual_route_url, "
        f"c.possible_duplicate_of, e.id AS employer_id, e.name AS company, e.hq_country, e.remote_label, e.official_domain, "
        f"e.no_contact_evidence, e.portal_only, "
        f"(SELECT source_ref FROM contact_sources s WHERE s.contact_id=c.id ORDER BY CASE s.source_kind WHEN 'page' THEN 0 "
        f"ELSE 1 END, s.last_seen_at DESC LIMIT 1) AS source_ref, "
        f"(SELECT source_kind FROM contact_sources s WHERE s.contact_id=c.id ORDER BY CASE s.source_kind WHEN 'page' THEN 0 "
        f"ELSE 1 END, s.last_seen_at DESC LIMIT 1) AS source_kind, "
        f"(SELECT MAX(last_seen_at) FROM contact_sources s WHERE s.contact_id=c.id) AS checked_at, "
        f"(SELECT COUNT(*) FROM contact_sources s WHERE s.contact_id=c.id) AS n_sources, "
        f"(SELECT address FROM candidate_addresses ca WHERE ca.contact_id=c.id ORDER BY ca.retrieved_at DESC LIMIT 1) AS candidate_address, "
        f"(SELECT class FROM candidate_addresses ca WHERE ca.contact_id=c.id ORDER BY ca.retrieved_at DESC LIMIT 1) AS candidate_class "
        f"FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {w} ORDER BY {order} LIMIT ? OFFSET ?",
        args + [limit, (page - 1) * limit])
    for r in rows:
        r["best_route"] = jloads(r["best_route"], None)
        r["restrictions"] = restrictions_for(r)
        r["address_label"] = ADDRESS_LABELS.get(r["email_class"] or "unavailable", r["email_class"])
        if r["email_class"] in ("inferred", "unavailable", "blocked") or not r.get("email"):
            r["email"] = None
    return {"rows": rows, "total": total, "page": page, "pages": (total + limit - 1) // limit if total else 0}


ADDRESS_LABELS = {"published": "published", "provider_reported": "provider-reported", "inferred": "inferred (not used)",
                  "unavailable": "unavailable", "blocked": "blocked"}


def restrictions_for(r: dict) -> list[str]:
    out = []
    if r.get("no_contact_evidence"):
        out.append("employer asks not to be contacted this way")
    if r.get("portal_only"):
        out.append("portal-only applications")
    if r.get("status") and r["status"] != "active":
        out.append(f"status: {r['status']}")
    if r.get("route_state") == "confirmed" and not r.get("purpose_approved"):
        out.append("needs your decision on purpose")
    if r.get("route_state") == "needs_review":
        out.append("needs review")
    if r.get("email_class") == "provider_reported":
        out.append("provider-reported (out of the queue unless allowed)")
    if r.get("remote_label") == "india_excluded":
        out.append("remote roles exclude India")
    if r.get("possible_duplicate_of"):
        out.append("possible duplicate")
    return out


def refresh_relevance(db: Database, role_ids: list[str] | None = None, types: list[str] | None = None,
                      views: list[str] | None = None, countries: list[str] | None = None) -> int:
    """Store each person's relevance for the latest search's roles, types and views (no vacancy points)."""
    roles = selected_roles(db, role_ids)
    n = 0
    with db.tx() as c:
        rows = c.execute("SELECT c.*, e.name AS e_name FROM contacts c JOIN employers e ON e.id=c.employer_id").fetchall()
        emps: dict = {}
        for ct in rows:
            emp = emps.get(ct["employer_id"]) or c.execute("SELECT * FROM employers WHERE id=?", (ct["employer_id"],)).fetchone()
            emps[ct["employer_id"]] = emp
            role = choose_role(ct, roles, emp)
            v = best_view(ct, emp, views)
            srcs = c.execute("SELECT source_kind, last_seen_at FROM contact_sources WHERE contact_id=?", (ct["id"],)).fetchall()
            sc = score_person(ct, emp, role, types=types, view=v, countries=countries, sources=srcs,
                              weights=db.get_setting("person_weights"))
            c.execute("UPDATE contacts SET relevance=?, relevance_breakdown=? WHERE id=?", (sc["total"], jdumps(sc), ct["id"]))
            n += 1
    return n


def find_summary(db: Database, run_id: str | None = None) -> dict:
    """Counts kept separate as the brief asks: companies, people, work emails, eligible recipients, drafts,
    approvals and replies, broken down by country, remote eligibility, role and source."""
    r = results(db)
    run = db.one("SELECT * FROM runs WHERE id=?", (run_id,)) if run_id else \
        db.one("SELECT * FROM runs WHERE kind='people' ORDER BY started_at DESC LIMIT 1")
    tasks = []
    if run:
        tasks = db.all("SELECT kind, state, COUNT(*) AS n FROM search_tasks WHERE run_id=? GROUP BY 1,2 ORDER BY 1", (run["id"],))
    return {"counts": {k: r[k] for k in ("companies_found", "companies_checked", "people_found", "team_inboxes", "work_emails_located",
                                          "eligible_recipients", "drafts", "approvals", "replies", "useful_replies",
                                          "inferred_addresses_not_used", "needs_your_decision", "jobs_in_database")},
            "address_classes": r["address_classes"], "by_country": r["by_country"], "by_remote_label": r["by_remote_label"],
            "by_role": r["by_role"], "by_source": r["by_source"],
            "run": {k: run[k] for k in ("id", "status", "started_at", "finished_at", "report")} if run else None,
            "run_params": jloads(run["params"], {}) if run else None, "tasks": tasks}


def remote_rows(db: Database, f: dict) -> dict:
    """Remote from India: companies with their remote label, the evidence, and separate HQ / team / permitted
    locations, time-zone overlap and employment or contractor rules."""
    from .people.eligibility import LABELS

    where, args = ["e.excluded=0", "(e.remote_label IS NOT NULL OR e.remote_policy IS NOT NULL)"], []
    if f.get("label"):
        vals = [v for v in str(f["label"]).split(",") if v in LABELS][:4]
        if vals:
            where.append(f"e.remote_label IN ({','.join('?' * len(vals))})")
            args += vals
    if f.get("q"):
        where.append("e.name LIKE ?")
        args.append(f"%{f['q']}%")
    if f.get("hide_excluded") == "1":
        where.append("COALESCE(e.remote_label,'') <> 'india_excluded'")
    limit = max(1, min(int(f.get("limit") or 100), 500))
    page = max(1, int(f.get("page") or 1))
    w = " AND ".join(where)
    total = db.scalar(f"SELECT COUNT(*) FROM employers e WHERE {w}", args)
    rows = db.all(
        f"SELECT e.id, e.name, e.official_domain, e.candidate_domain, e.domain_status, e.hq_country, e.team_locations, "
        f"e.remote_policy, e.remote_label, e.remote_label_basis, e.remote_label_checked_at, e.remote_label_override, "
        f"e.permitted_locations, e.timezone_rules, e.employment_rules, e.sponsorship, e.people_checked_at, e.no_contact_evidence, "
        f"(SELECT COUNT(*) FROM contacts c WHERE c.employer_id=e.id) AS people, "
        f"(SELECT COUNT(*) FROM contacts c WHERE c.employer_id=e.id AND c.email_evidence_id IS NOT NULL) AS emails, "
        f"(SELECT GROUP_CONCAT(DISTINCT directory) FROM directory_entries d WHERE d.employer_id=e.id) AS directories, "
        f"(SELECT entry_url FROM directory_entries d WHERE d.employer_id=e.id LIMIT 1) AS directory_url "
        f"FROM employers e WHERE {w} ORDER BY CASE e.remote_label WHEN 'india_supported' THEN 0 WHEN 'worldwide' THEN 1 "
        f"WHEN 'india_unclear' THEN 2 ELSE 3 END, people DESC, e.name LIMIT ? OFFSET ?", args + [limit, (page - 1) * limit])
    for r in rows:
        for k in ("team_locations", "permitted_locations"):
            r[k] = jloads(r[k], [])
        for k in ("timezone_rules", "employment_rules", "remote_label_override"):
            r[k] = jloads(r[k], None)
        r["label_text"] = LABELS.get(r["remote_label"] or "", "not a remote lead")
        r["evidence"] = db.all("SELECT kind, value, scope, source_kind, source_url, excerpt, checked_at FROM employer_evidence "
                               "WHERE employer_id=? AND kind IN ('india_supported','worldwide','restricted','apac',"
                               "'timezone_range','timezone_overlap','employment','listing_locations','policy','sponsorship') "
                               "ORDER BY CASE scope WHEN 'company' THEN 0 WHEN 'directory' THEN 1 ELSE 2 END, checked_at DESC "
                               "LIMIT 8", (r["id"],))
    counts = {x["label"] or "none": x["n"] for x in db.all(
        "SELECT remote_label AS label, COUNT(*) AS n FROM employers WHERE excluded=0 AND (remote_label IS NOT NULL OR "
        "remote_policy IS NOT NULL) GROUP BY 1")}
    return {"rows": rows, "total": total, "page": page, "counts": counts, "labels": LABELS}


def set_remote_override(db: Database, employer_id: str, label: str | None, reason: str, actor: str = "user") -> dict:
    from .people.eligibility import LABELS
    from .people.store import refresh_remote_label

    if label is not None and label not in LABELS:
        raise ValueError("unknown label")
    if label and not (reason or "").strip():
        raise ValueError("give a short reason (what you checked)")
    val = jdumps({"label": label, "reason": reason.strip()[:200], "at": clock.now_iso()}) if label else None
    with db.tx() as c:
        if not c.execute("SELECT 1 FROM employers WHERE id=?", (employer_id,)).fetchone():
            raise ValueError("unknown employer")
        c.execute("UPDATE employers SET remote_label_override=? WHERE id=?", (val, employer_id))
        out = refresh_remote_label(c, employer_id)
    db.audit(actor, "employer.remote_override", "employer", employer_id, {"label": label})
    return out


def add_companies(db: Database, text: str, list_name: str | None = None, country: str | None = None) -> dict:
    """Bulk input: one domain or URL per line (optionally 'Name, domain'). Domains you type are trusted as the
    company's own; any address found there still has to come from a page ReachDesk retrieves itself."""
    from .people.store import set_domain

    added, rejected, ids = 0, [], []
    lid = None
    now = clock.now_iso()
    with db.tx() as c:
        if list_name:
            row = c.execute("SELECT id FROM company_lists WHERE name=?", (list_name[:80],)).fetchone()
            lid = row["id"] if row else random_id("list")
            if not row:
                c.execute("INSERT INTO company_lists(id, name, created_at) VALUES(?,?,?)", (lid, list_name[:80], now))
        for line in (text or "").splitlines()[:5000]:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            name = None
            if "," in line:
                name, line = [x.strip() for x in line.split(",", 1)]
            d = re.sub(r"^https?://", "", line.lower()).split("/", 1)[0].removeprefix("www.")
            if not re.fullmatch(r"[a-z0-9.\-]+\.[a-z]{2,}", d):
                rejected.append(line[:120])
                continue
            reg = registrable(d)
            row = c.execute("SELECT id, official_domain FROM employers WHERE official_domain=? OR candidate_domain=?",
                            (reg, reg)).fetchone()
            if row:
                eid = row["id"]
                if not row["official_domain"]:
                    set_domain(c, eid, reg, "verified", "domain added by you")
            else:
                eid = stable_id("emp", reg)
                c.execute("INSERT OR IGNORE INTO employers(id, name, official_domain, domain_status, domain_evidence, hq_country,"
                          " origin, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?)",
                          (eid, (name or reg)[:120], reg, "verified", "domain added by you", (country or None), "user", now, now))
                added += 1
            ids.append(eid)
            if lid:
                c.execute("INSERT OR IGNORE INTO company_list_members(list_id, employer_id, added_at) VALUES(?,?,?)",
                          (lid, eid, now))
    db.audit("user", "companies.bulk_add", "company_list", lid, {"added": added, "rejected": len(rejected)})
    return {"added": added, "matched": len(ids) - added, "rejected": rejected[:50], "list_id": lid, "employer_ids": ids}


def company_lists(db: Database) -> list[dict]:
    return db.all("SELECT l.id, l.name, l.created_at, COUNT(m.employer_id) AS members FROM company_lists l "
                  "LEFT JOIN company_list_members m ON m.list_id=l.id GROUP BY l.id ORDER BY l.created_at DESC")


def person_detail(db: Database, contact_id: str) -> dict:
    c = db.one("SELECT c.*, e.name AS employer, e.official_domain, e.remote_label, e.remote_label_basis, e.hq_country, "
               "e.team_locations, e.careers_url FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE c.id=?", (contact_id,))
    if not c:
        raise ValueError("not found")
    for k in ("route_reasons", "missing_evidence", "confidence_reasons", "fields"):
        c[k] = jloads(c[k], [])
    c["best_route"] = jloads(c.get("best_route"), None)
    c["relevance_breakdown"] = jloads(c.get("relevance_breakdown"), None)
    c["sources"] = db.all("SELECT source_kind, source_ref, provider_record, name, title, email, email_class, confidence, "
                          "excerpt, retrieved_at, last_seen_at FROM contact_sources WHERE contact_id=? ORDER BY last_seen_at DESC",
                          (contact_id,))
    c["candidates"] = db.all("SELECT address, class, provider, confidence, verification, retrieved_at, note FROM "
                             "candidate_addresses WHERE contact_id=?", (contact_id,))
    c["address_label"] = ADDRESS_LABELS.get(c.get("email_class") or "unavailable")
    return c



# ------------------------------------------------------------------------------------------- profile
def facts(db: Database) -> list[dict]:
    rows = db.all("SELECT * FROM facts ORDER BY CASE category WHEN 'work' THEN 0 WHEN 'intent' THEN 1 WHEN 'learning' THEN 2 "
                  "WHEN 'project' THEN 3 WHEN 'skills' THEN 4 WHEN 'pending' THEN 5 ELSE 6 END, id")
    for r in rows:
        r["tracks"] = jloads(r["tracks"], [])
        r["keywords"] = jloads(r["keywords"], [])
    return rows


def voice(db: Database) -> dict:
    row = db.one("SELECT data FROM voice_profile WHERE id=1")
    return jloads(row["data"], VOICE_DEFAULT) if row else dict(VOICE_DEFAULT)


def update_fact(db: Database, fid: str, fields: dict, actor: str = "user") -> dict:
    allowed = {"claim", "evidence", "context", "depth", "may_appear", "status", "label", "keywords", "tracks"}
    bad = set(fields) - allowed
    if bad:
        raise ValueError(f"unknown fields {sorted(bad)}")
    row = db.one("SELECT * FROM facts WHERE id=?", (fid,))
    if not row:
        raise ValueError("unknown fact")
    sets, vals = [], []
    for k, v in fields.items():
        if k in ("keywords", "tracks"):
            v = jdumps([str(x)[:60] for x in (v or [])][:40])
        if k == "may_appear":
            v = 1 if v else 0
        if k == "claim":
            v = str(v)[:400]
        sets.append(f"{k}=?")
        vals.append(v)
    if "claim" in fields or "may_appear" in fields or "status" in fields:
        sets.append("last_confirmed=?")
        vals.append(clock.today_iso_date())
    sets.append("updated_at=?")
    vals.append(clock.now_iso())
    db.execute(f"UPDATE facts SET {', '.join(sets)} WHERE id=?", vals + [fid])
    db.audit(actor, "fact.update", "fact", fid, {k: (v if k != "claim" else "(text)") for k, v in fields.items()})
    return db.one("SELECT * FROM facts WHERE id=?", (fid,))


def add_fact(db: Database, label: str, claim: str, category: str = "work", tracks=None, keywords=None,
             evidence: str = "", may_appear: bool = False) -> str:
    fid = random_id("f")
    now = clock.now_iso()
    db.execute("INSERT INTO facts(id, category, label, claim, evidence, tracks, keywords, may_appear, status, last_confirmed,"
               " source, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
               (fid, category, label[:80], claim[:400], evidence[:400], jdumps(tracks or []), jdumps(keywords or []),
                1 if may_appear else 0, "confirmed", clock.today_iso_date(), "manual", now, now))
    db.audit("user", "fact.add", "fact", fid, {"label": label})
    return fid


# ------------------------------------------------------------------------------------------- drafting
def _job_dict(job: dict | None) -> dict | None:
    if not job:
        return None
    j = dict(job)
    j["locations_list"] = [l.get("raw") for l in jloads(job.get("locations"), []) if l.get("raw")]
    j["title_clean"] = enquiry.clean_job_title(job.get("title") or "")
    return j


def best_job_for_contact(db: Database, contact_id: str) -> dict | None:
    """Optional job search only: the open vacancy this contact is linked to that fits best."""
    rows = db.all("SELECT j.*, cj.relation FROM contact_jobs cj JOIN jobs j ON j.id=cj.job_id WHERE cj.contact_id=? "
                  "AND j.status='open' AND j.excluded=0", (contact_id,))
    if not rows:
        return None
    kw = fact_keywords(db)
    contact = db.one("SELECT * FROM contacts WHERE id=?", (contact_id,))
    ranked = sorted(rows, key=lambda j: -score_pair(j, contact, j.get("relation"), kw, db.get_setting("score_weights"))["total"])
    return ranked[0]


def fact_keywords(db: Database) -> set[str]:
    out = set()
    for f in db.all("SELECT keywords FROM facts WHERE may_appear=1 OR category='skills'"):
        out.update(jloads(f["keywords"], []))
    return out


def roles_catalogue(db: Database) -> list[dict]:
    return all_roles(custom_roles(db))


def custom_roles(db: Database) -> list[dict]:
    return [r for r in (db.get_setting("custom_roles") or []) if isinstance(r, dict) and r.get("id")]


def add_custom_role(db: Database, title: str, field: str = "software", skills: list[str] | None = None) -> dict:
    role = make_custom_role(title, field, skills)
    cur = [r for r in custom_roles(db) if r["id"] != role["id"]]
    if len(cur) >= 40:
        raise ValueError("at most 40 custom roles")
    db.set_setting("custom_roles", cur + [role])
    return role


def default_role_ids(db: Database) -> list[str]:
    last = db.one("SELECT params FROM runs WHERE kind='people' ORDER BY started_at DESC LIMIT 1")
    if last:
        ids = jloads(last["params"], {}).get("roles") or []
        if ids:
            return ids
    return [FIELDS[f]["default_role"] for f in FIELDS]


def selected_roles(db: Database, role_ids: list[str] | None = None) -> list[dict]:
    cat = {r["id"]: r for r in roles_catalogue(db)}
    ids = [i for i in (role_ids or default_role_ids(db)) if i in cat]
    return [cat[i] for i in ids] or [cat["java_developer"]]


def best_view(contact: dict, employer: dict, allowed: list[str] | None = None) -> str:
    """India for employers with a head office or stated office in India; Remote from India for remote employers
    elsewhere that support or may support India; Overseas (relocation) for the rest."""
    allowed = allowed or ["remote", "india", "overseas"]
    hq = employer.get("hq_country")
    locs = set(jloads(employer.get("team_locations"), []))
    india = hq == "IN" or "IN" in locs
    label = employer.get("remote_label")
    order = []
    if label in ("india_supported", "worldwide") and hq != "IN":
        order.append("remote")
    if india:
        order.append("india")
    if label == "india_unclear" and hq != "IN":
        order.append("remote")
    if (hq and hq not in ("IN", "WW")) or (locs - {"IN"}):
        order.append("overseas")
    if contact.get("country") == "IN" and "india" not in order:
        order.append("india")
    for v in order:
        if v in allowed:
            return v
    return allowed[0] if allowed else "india"


def _draft_id(contact_id: str, job_id: str | None, follow_up: bool = False) -> str:
    if follow_up:
        return stable_id("dr", contact_id, "follow_up")
    return stable_id("dr", contact_id, job_id) if job_id else stable_id("dr", contact_id, "people")


def _sources(db: Database, contact_id: str) -> list[dict]:
    return db.all("SELECT source_kind, source_ref, retrieved_at, last_seen_at FROM contact_sources WHERE contact_id=?",
                  (contact_id,))


def person_score(db: Database, contact: dict, employer: dict, role: dict, view: str | None,
                 types: list[str] | None = None, countries: list[str] | None = None) -> dict:
    return score_person(contact, employer, role, types=types, view=view, countries=countries,
                        sources=_sources(db, contact["id"]), weights=db.get_setting("person_weights"))


def generate_draft(db: Database, contact_id: str, job_id: str | None = None, purpose: str | None = None,
                   variant: str | None = None, actor: str = "user", *, view: str | None = None, style: str | None = None,
                   role_id: str | None = None, subject_index: int | None = None, include_resume: bool | None = None) -> dict:
    """Write (or rewrite) the enquiry for one person. A vacancy is used only when you pass job_id explicitly
    (optional job search); otherwise the draft has no job and no vacancy can affect it."""
    contact = db.one("SELECT * FROM contacts WHERE id=?", (contact_id,))
    if not contact:
        raise ValueError("unknown contact")
    if contact["route_state"] in ("no_email", "blocked") or not contact.get("email") or \
            contact.get("email_class") in ("inferred", "unavailable", "blocked"):
        raise ValueError(f"no usable address for this person ({contact.get('email_class') or contact['route_state']}); "
                         "use the best official route instead")
    employer = db.one("SELECT * FROM employers WHERE id=?", (contact["employer_id"],))
    job = db.one("SELECT * FROM jobs WHERE id=?", (job_id,)) if job_id else None
    did = _draft_id(contact_id, (job or {}).get("id"))
    existing = db.one("SELECT * FROM drafts WHERE id=?", (did,))
    if existing and existing["state"] == "sent":
        raise ValueError("an enquiry was already sent to this person; record the outcome in Conversations")
    if existing and existing["state"] in ("frozen", "scheduled"):
        raise ValueError(f"draft is '{existing['state']}'; cancel its batch item before regenerating")
    prev_role = jloads((existing or {}).get("target_role"), None)
    roles = selected_roles(db)
    if role_id:
        role = role_by_id(role_id, custom_roles(db))
        if not role:
            raise ValueError("unknown target role")
    elif prev_role and prev_role.get("id"):
        role = role_by_id(prev_role["id"], custom_roles(db)) or prev_role
    elif job:
        role = enquiry.role_from_job(job, roles)
    else:
        role = choose_role(contact, roles, employer)
    view = view or (existing or {}).get("view") or best_view(contact, employer)
    if view not in ("india", "overseas", "remote"):
        raise ValueError("view must be india, overseas or remote")
    if view == "remote" and employer.get("remote_label") == "india_excluded":
        raise ValueError("this employer's remote roles exclude India (Remote from India); choose another view")
    src_line = enquiry.source_line_for(contact, employer, db.get_setting("source_line_regions") or [])
    e = enquiry.compose(contact=contact, employer=employer, role=role, view=view,
                        style=style or ((existing or {}).get("style") if variant or subject_index is not None else None),
                        variant=variant or "standard", subject_index=subject_index, voice=voice(db),
                        job=_job_dict(job), source_line=src_line, include_resume=include_resume)
    mode = "job" if job else "people"
    q = run_quality(db, e.subject, e.body, contact, job, employer, attachment=False, exclude_draft=did, role=role,
                    mode=mode)
    sc = person_score(db, contact, employer, role, view)
    now = clock.now_iso()
    purpose_v = "job_enquiry" if job else "enquiry"
    fields = {"purpose": purpose_v, "subject": e.subject, "body": e.body, "alt_subject": None, "alt_body": None,
              "evidence_panel": jdumps(e.evidence), "quality": jdumps(q), "score": sc["total"], "score_breakdown": jdumps(sc),
              "mode": mode, "view": view, "style": e.style, "target_role": jdumps(role), "subject_style": e.subject_style,
              "subject_options": jdumps(e.subject_options), "generator": "enquiry-v2"}
    if existing:
        db.execute("INSERT INTO draft_history(draft_id, version, subject, body, edited_by, created_at) VALUES(?,?,?,?,?,?)",
                   (did, existing["version"], existing["subject"], existing["body"], "regenerate", now))
        sets = ", ".join(f"{k}=?" for k in fields)
        db.execute(f"UPDATE drafts SET {sets}, version=version+1, state='review', updated_at=?, user_edited=0 WHERE id=?",
                   list(fields.values()) + [now, did])
    else:
        cols = ["id", "contact_id", "job_id", "employer_id", "created_at", "updated_at"] + list(fields)
        vals = [did, contact_id, (job or {}).get("id"), contact["employer_id"], now, now] + list(fields.values())
        db.execute(f"INSERT INTO drafts({','.join(cols)}) VALUES({','.join('?' * len(cols))})", vals)
    db.audit(actor, "draft.generated", "draft", did, {"style": e.style, "view": view, "variant": variant, "mode": mode})
    return get_draft(db, did)


def run_quality(db: Database, subject: str, body: str, contact: dict, job: dict | None, employer: dict,
                evidence: list | None = None, attachment: bool = False, exclude_draft: str | None = None,
                role: dict | None = None, mode: str | None = None, follow_up: bool = False) -> dict:
    caps = set(re.findall(r"\b[A-Z][A-Za-z0-9&.\-]{3,}(?:\s+[A-Z][A-Za-z0-9&.\-]+){0,2}\b", f"{subject} {body}"))
    other_emps = []
    for cname in caps:
        r = db.one("SELECT name FROM employers WHERE lower(name)=lower(?) AND id<>?", (cname, employer["id"]))
        if r:
            other_emps.append(r["name"])
    other_contacts = [r["name"] for r in db.all("SELECT name FROM contacts WHERE employer_id=? AND id<>? AND name IS NOT NULL",
                                                 (employer["id"], contact["id"]))]
    applied = bool(job and db.one("SELECT 1 AS x FROM applications WHERE job_id=? AND confirmed=1", (job["id"],)))
    with db.conn() as c:
        current = quality.current_employer_names(c)
    return quality.check(subject, body, contact=contact, job=job if (mode == "job" or (mode is None and job)) else None,
                         employer=employer, role_title=(role or {}).get("title"), attachment=attachment,
                         application_confirmed=applied, other_employer_names=other_emps,
                         other_contact_names=other_contacts, current_employer_names=current, follow_up=follow_up)


def get_draft(db: Database, did: str) -> dict:
    d = db.one("SELECT * FROM drafts WHERE id=?", (did,))
    if not d:
        raise ValueError("unknown draft")
    d["evidence_panel"] = jloads(d["evidence_panel"], [])
    d["quality"] = jloads(d["quality"], {})
    d["score_breakdown"] = jloads(d["score_breakdown"], None)
    d["subject_options"] = jloads(d.get("subject_options"), [])
    d["target_role_obj"] = jloads(d.get("target_role"), None)
    d["history"] = db.all("SELECT version, subject, body, edited_by, created_at FROM draft_history WHERE draft_id=? "
                          "ORDER BY version DESC LIMIT 10", (did,))
    d["contact"] = db.one("SELECT id, name, label, title, function, contact_type, team, kind, email, email_class, route_state, "
                          "permitted_purpose, employer_id, country, location FROM contacts WHERE id=?", (d["contact_id"],))
    d["job"] = db.one("SELECT id, title, canonical_url, primary_country, primary_city, track, sponsorship, eligibility,"
                      " posted_at, status FROM jobs WHERE id=?", (d["job_id"],)) if d["job_id"] else None
    d["employer"] = db.one("SELECT id, name, official_domain, remote_label, remote_label_basis, hq_country FROM employers "
                           "WHERE id=?", (d["employer_id"],))
    d["roles"] = [{"id": r["id"], "title": r["title"], "field": r["field"]} for r in roles_catalogue(db)]
    return d


def edit_draft(db: Database, did: str, *, subject: str, body: str, attachment_resume_id: str | None = None,
               actor: str = "user") -> dict:
    if not isinstance(subject, str) or not isinstance(body, str):
        raise ValueError("subject and body must be text")
    if len(subject) > 200 or len(body) > 5000:
        raise ValueError("subject or body too long")
    d = db.one("SELECT * FROM drafts WHERE id=?", (did,))
    if not d:
        raise ValueError("unknown draft")
    if d["state"] == "sent":
        raise ValueError("this draft was already handed to the sender")
    now = clock.now_iso()
    cancelled = 0
    with db.tx() as c:
        for it in c.execute("SELECT id FROM batch_items WHERE draft_id=? AND state IN ('pending_approval','scheduled')",
                            (did,)).fetchall():
            cancelled += 1 if batches.cancel_item(db, it["id"], "draft edited after freezing/approval", actor, conn=c) else 0
        c.execute("INSERT INTO draft_history(draft_id, version, subject, body, edited_by, created_at) VALUES(?,?,?,?,?,?)",
                  (did, d["version"], d["subject"], d["body"], actor, now))
        style = d.get("subject_style")
        if subject.strip() != d["subject"]:
            opts = jloads(d.get("subject_options"), [])
            style = next((o["style"] for o in opts if o["text"] == subject.strip()), "custom")
        c.execute("UPDATE drafts SET subject=?, body=?, attachment_resume_id=?, version=version+1, user_edited=1, "
                  "state='review', subject_style=?, updated_at=? WHERE id=?",
                  (subject.strip(), body.strip(), attachment_resume_id, style, now, did))
    contact = db.one("SELECT * FROM contacts WHERE id=?", (d["contact_id"],))
    job = db.one("SELECT * FROM jobs WHERE id=?", (d["job_id"],)) if d["job_id"] else None
    employer = db.one("SELECT * FROM employers WHERE id=?", (d["employer_id"],))
    q = run_quality(db, subject, body, contact, job, employer, attachment=bool(attachment_resume_id), exclude_draft=did,
                    role=jloads(d.get("target_role"), None), mode=d.get("mode"), follow_up=d.get("purpose") == "follow_up")
    db.execute("UPDATE drafts SET quality=? WHERE id=?", (jdumps(q), did))
    db.audit(actor, "draft.edited", "draft", did, {"cancelled_items": cancelled})
    out = get_draft(db, did)
    out["cancelled_items"] = cancelled
    return out


def choose_subject(db: Database, did: str, index: int, actor: str = "user") -> dict:
    d = db.one("SELECT * FROM drafts WHERE id=?", (did,))
    if not d:
        raise ValueError("unknown draft")
    opts = jloads(d.get("subject_options"), [])
    if not 0 <= int(index) < len(opts):
        raise ValueError("unknown subject option")
    out = edit_draft(db, did, subject=opts[index]["text"], body=d["body"], attachment_resume_id=d["attachment_resume_id"],
                     actor=actor)
    db.execute("UPDATE drafts SET subject_style=? WHERE id=?", (opts[index]["style"], did))
    out["subject_style"] = opts[index]["style"]
    return out


def reject_draft(db: Database, did: str, actor: str = "user") -> None:
    d = db.one("SELECT state FROM drafts WHERE id=?", (did,))
    if not d:
        raise ValueError("unknown draft")
    if d["state"] == "sent":
        raise ValueError("this draft was already handed to the sender; it stays in the record")
    with db.tx() as c:
        for it in c.execute("SELECT id FROM batch_items WHERE draft_id=? AND state IN ('pending_approval','scheduled')",
                            (did,)).fetchall():
            batches.cancel_item(db, it["id"], "draft rejected", actor, conn=c)
        c.execute("UPDATE drafts SET state='rejected', updated_at=? WHERE id=?", (clock.now_iso(), did))
    db.audit(actor, "draft.rejected", "draft", did, None)


def eligible_contacts(db: Database, limit: int = 20000, contact_ids: list[str] | None = None) -> list[dict]:
    """People with a usable address whose use is decided: published for candidate enquiries, or confirmed with
    your purpose approval (provider-reported ones only when Settings allow it). No vacancy is involved."""
    classes = ["published"] + (["provider_reported"] if db.get_setting("allow_provider_reported") else [])
    where = ("c.email IS NOT NULL AND c.email_evidence_id IS NOT NULL AND c.status='active' AND c.last_contacted_at IS NULL "
             "AND e.excluded=0 AND e.no_contact_evidence IS NULL AND COALESCE(c.email_class,'published') IN "
             f"({','.join('?' * len(classes))}) AND (c.route_state='published' OR (c.route_state='confirmed' AND "
             "c.purpose_approved=1))")
    args: list = list(classes)
    if contact_ids:
        where += f" AND c.id IN ({','.join('?' * len(contact_ids))})"
        args += list(contact_ids)
    return db.all(f"SELECT c.* FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {where} LIMIT ?", args + [limit])


def prepare_review_drafts(db: Database, max_new: int = 60, *, mode: str = "people", contact_ids: list[str] | None = None,
                          view: str | None = None, role_ids: list[str] | None = None, per_employer: int = 1) -> int:
    """Write drafts for review. People mode (default) needs no vacancy: the best person per employer by relevance.
    Job mode (optional job search) writes vacancy-specific drafts for contacts linked to open jobs. Nothing is
    frozen, approved or sent here."""
    made = 0
    if mode == "job":
        kw = fact_keywords(db)
        weights = db.get_setting("score_weights")
        best: dict[str, tuple] = {}
        for c in eligible_contacts(db, contact_ids=contact_ids):
            rows = db.all("SELECT j.*, cj.relation FROM contact_jobs cj JOIN jobs j ON j.id=cj.job_id WHERE cj.contact_id=? "
                          "AND j.status='open' AND j.excluded=0 AND j.eligibility <> 'mismatch' AND j.duplicate_of IS NULL",
                          (c["id"],))
            for j in rows:
                s = score_pair(j, c, j["relation"], kw, weights)
                if c["employer_id"] not in best or s["total"] > best[c["employer_id"]][0]:
                    best[c["employer_id"]] = (s["total"], c, j)
        for _total, c, j in sorted(best.values(), key=lambda x: -x[0])[:max_new]:
            if db.one("SELECT 1 AS x FROM drafts WHERE id=?", (_draft_id(c["id"], j["id"]),)):
                continue
            try:
                generate_draft(db, c["id"], j["id"], actor="system")
                made += 1
            except ValueError:
                continue
        return made
    roles = selected_roles(db, role_ids)
    by_emp: dict[str, list] = {}
    for c in eligible_contacts(db, contact_ids=contact_ids):
        if db.one("SELECT 1 AS x FROM drafts WHERE contact_id=? AND state IN ('review','frozen','scheduled','sent')", (c["id"],)):
            continue
        emp = db.one("SELECT * FROM employers WHERE id=?", (c["employer_id"],))
        v = view or best_view(c, emp)
        if v == "remote" and emp.get("remote_label") == "india_excluded":
            continue
        role = choose_role(c, roles, emp)
        sc = person_score(db, c, emp, role, v)
        by_emp.setdefault(c["employer_id"], []).append((sc["total"], c, v, role))
    picks = []
    for rows in by_emp.values():
        rows.sort(key=lambda x: -x[0])
        picks += rows[: max(1, per_employer) if not contact_ids else len(rows)]
    for _total, c, v, role in sorted(picks, key=lambda x: -x[0])[:max_new]:
        try:
            generate_draft(db, c["id"], None, actor="system", view=v, role_id=role["id"])
            made += 1
        except ValueError:
            continue
    return made


def review_queue(db: Database) -> dict:
    size = int(db.get_setting("review_queue_size") or 10)
    per = int(db.get_setting("review_per_track") or 2)
    rows = db.all("SELECT d.*, j.title AS job_title, e.name AS employer_name, e.remote_label, "
                  "c.label AS contact_label, c.name AS contact_name, c.function, c.contact_type, c.kind, c.email, c.route_state "
                  "FROM drafts d LEFT JOIN jobs j ON j.id=d.job_id JOIN contacts c ON c.id=d.contact_id "
                  "JOIN employers e ON e.id=d.employer_id WHERE d.state='review' ORDER BY d.score DESC")
    by_field: dict[str, list] = {t: [] for t in FIELDS}
    other = []
    for r in rows:
        r["quality"] = jloads(r["quality"], {})
        r["score_breakdown"] = jloads(r["score_breakdown"], None)
        r["track"] = (jloads(r.get("target_role"), {}) or {}).get("field")
        (by_field.get(r["track"]) if r["track"] in by_field else other).append(r)
    queue, gaps = [], {}
    for t in FIELDS:
        take = by_field[t][:per]
        queue += take
        if len(take) < per:
            gaps[t] = per - len(take)
    rest = [r for t in FIELDS for r in by_field[t][per:]] + other
    rest.sort(key=lambda r: -(r["score"] or 0))
    while len(queue) < size and rest:
        queue.append(rest.pop(0))
    counts = {t: sum(1 for q in queue if q["track"] == t) for t in FIELDS}
    return {"queue": queue[:size], "gaps": gaps, "track_counts": counts, "total_in_review": len(rows),
            "note": ("Two per field when supply allows; gaps are refilled with the next strongest people."
                     if gaps else "Two per field.")}


def application_only(db: Database, limit: int = 50) -> list[dict]:
    """Optional job search: open, plausible vacancies with no eligible email route (apply officially)."""
    kw = fact_keywords(db)
    rows = db.all("SELECT j.*, e.name AS employer_name FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE "
                  "j.status='open' AND j.duplicate_of IS NULL AND j.excluded=0 AND j.eligibility IN ('eligible','stretch','uncertain') "
                  "AND j.track IN ('software','qa','support','data','training') AND NOT EXISTS (SELECT 1 FROM contact_jobs cj "
                  "JOIN contacts c ON c.id=cj.contact_id WHERE cj.job_id=j.id AND c.route_state IN ('published','confirmed')) "
                  "ORDER BY j.posted_at DESC LIMIT 2000")
    for r in rows:
        r["score"] = score_pair(r, None, None, kw, db.get_setting("score_weights"))
    rows.sort(key=lambda r: -r["score"]["total"])
    return rows[:limit]


# ------------------------------------------------------------------------------------------- outcomes & controls
def suppress(db: Database, kind: str, value: str, reason: str, source: str = "user", conn=None) -> None:
    if kind not in ("address", "domain", "company"):
        raise ValueError("kind must be address, domain or company")
    v = address_key(value) if kind == "address" else (registrable(value.strip().lower()) if kind == "domain" else
                                                       (value if value.startswith("emp_") else fold(value)))
    sql = ("INSERT INTO suppressions(kind, value, display, reason, source, created_at) VALUES(?,?,?,?,?,?) "
           "ON CONFLICT(kind, value) DO NOTHING")
    params = (kind, v, value.strip()[:200], reason[:200], source, clock.now_iso())
    if conn is not None:
        conn.execute(sql, params)
    else:
        db.execute(sql, params)
    db.audit(source, "suppression.add", "suppression", kind, {"kind": kind, "reason": reason})
    # Withdraw anything pending to the suppressed target.
    if kind == "address":
        rows = db.all("SELECT id FROM batch_items WHERE lower(to_addr)=? AND state IN ('pending_approval','scheduled')", (v,))
    elif kind == "domain":
        rows = db.all("SELECT id FROM batch_items WHERE (lower(to_addr) LIKE ? OR lower(to_addr) LIKE ?) "
                      "AND state IN ('pending_approval','scheduled')", (f"%@{v}", f"%.{v}"))
    else:
        rows = db.all("SELECT bi.id FROM batch_items bi JOIN employers e ON e.id=bi.employer_id WHERE (e.id=? OR lower(e.name)=?) "
                      "AND bi.state IN ('pending_approval','scheduled')", (v, v))
    for r in rows:
        batches.cancel_item(db, r["id"], f"suppressed: {reason}", source)


def record_outcome(db: Database, contact_id: str, kind: str, note: str = "", return_date: str | None = None,
                   job_id: str | None = None, actor: str = "user") -> dict:
    if kind not in OUTCOME_KINDS:
        raise ValueError(f"unknown outcome {kind}")
    c = db.one("SELECT * FROM contacts WHERE id=?", (contact_id,))
    if not c:
        raise ValueError("unknown contact")
    now = clock.now_iso()
    db.execute("INSERT INTO events(at, contact_id, employer_id, job_id, kind, detail, source) VALUES(?,?,?,?,?,?,?)",
               (now, contact_id, c["employer_id"], job_id, kind, note[:2000], "manual"))
    effects = []
    if kind in REPLY_KINDS + ("wrong_person", "stop_contacting", "bounced"):
        status = {"stop_contacting": "do_not_contact", "bounced": "bounced", "wrong_person": "wrong_person",
                  "declined": "declined"}.get(kind, "replied")
        db.execute("UPDATE contacts SET status=?, updated_at=? WHERE id=?", (status, now, contact_id))
        n = sum(1 for r in db.all("SELECT id FROM batch_items WHERE contact_id=? AND state IN ('pending_approval','scheduled')",
                                  (contact_id,)) if batches.cancel_item(db, r["id"], f"outcome recorded: {kind}", actor))
        effects.append(f"withdrew {n} pending item(s) to this person")
        if kind in REPLY_KINDS:
            db.execute("INSERT INTO company_pauses(employer_id, reason, created_at) VALUES(?,?,?) ON CONFLICT(employer_id) DO NOTHING",
                       (c["employer_id"], f"reply recorded from {c.get('name') or c.get('label')}; review before more outreach", now))
            effects.append("paused outreach to this company for your review")
    if kind in ("stop_contacting", "bounced") and c.get("email"):
        suppress(db, "address", c["email"], "opt-out" if kind == "stop_contacting" else "hard bounce", source=actor)
        effects.append("address added to the suppression list")
    if kind == "bounced":
        recent = db.all("SELECT kind FROM events WHERE kind IN ('bounced','outreach_accepted') ORDER BY id DESC LIMIT 20")
        bounces = sum(1 for r in recent if r["kind"] == "bounced")
        if bounces >= 2:
            db.set_control("pause_all", "1", f"unusual bounce activity ({bounces} bounces in recent sends)", "system")
            effects.append("paused all sending: unusual bounce activity")
    if kind == "out_of_office" and return_date:
        db.execute("INSERT INTO reminders(contact_id, due_on, kind, note, created_at) VALUES(?,?,?,?,?)",
                   (contact_id, return_date[:10], "ooo_return", "Out of office until this date (reminder only)", now))
        effects.append("reminder added for the return date (no automatic follow-up)")
    if kind in ("referral", "introduction"):
        effects.append("treat any new address as a research lead: it must be found again by discovery before use")
    if kind == "bounced" and c.get("email"):
        db.execute("UPDATE contacts SET deliverability='bounced', email_class='blocked' WHERE id=?", (contact_id,))
    db.audit(actor, f"outcome.{kind}", "contact", contact_id, {"effects": effects})
    return {"recorded": kind, "effects": effects}


def conversations(db: Database, contact_id: str) -> dict:
    c = db.one("SELECT * FROM contacts WHERE id=?", (contact_id,))
    if not c:
        raise ValueError("unknown contact")
    events = db.all("SELECT at, kind, detail, source, job_id FROM events WHERE contact_id=? ORDER BY at", (contact_id,))
    items = db.all("SELECT bi.id, bi.batch_id, bi.subject, bi.state, bi.state_reason, bi.scheduled_utc, b.mode FROM batch_items bi "
                   "JOIN batches b ON b.id=bi.batch_id WHERE bi.contact_id=? ORDER BY bi.scheduled_utc", (contact_id,))
    apps = db.all("SELECT * FROM applications WHERE employer_id=? ORDER BY submitted_on", (c["employer_id"],))
    reminders = db.all("SELECT * FROM reminders WHERE contact_id=? ORDER BY due_on", (contact_id,))
    return {"contact": c, "events": events, "items": items, "applications": apps, "reminders": reminders,
            "note": "ReachDesk cannot read your inbox. Unknown outcomes stay unknown until you record them."}


def inbox_check(db: Database) -> list[dict]:
    from urllib.parse import quote

    rows = db.all("SELECT c.id, c.name, c.label, c.email, e.name AS employer, MAX(sa.dispatched_at) AS last_sent, sa.mode "
                  "FROM send_attempts sa JOIN contacts c ON c.id=sa.contact_id JOIN employers e ON e.id=c.employer_id "
                  "WHERE sa.state IN ('accepted','unknown') GROUP BY c.id ORDER BY last_sent DESC")
    for r in rows:
        q = f"from:{r['email']} OR to:{r['email']}"
        r["gmail_search"] = q
        r["gmail_link"] = "https://mail.google.com/mail/u/0/#search/" + quote(q)
        last = db.one("SELECT kind, at FROM events WHERE contact_id=? AND source='manual' ORDER BY id DESC LIMIT 1", (r["id"],))
        r["last_outcome"] = last
        sent = clock.parse_iso(r["last_sent"])
        r["business_days_since"] = _business_days(sent, clock.now()) if sent else None
        r["follow_up_suggested"] = bool(db.get_setting("follow_ups_enabled")) and r["business_days_since"] is not None \
            and 5 <= r["business_days_since"] <= 7 and not last
    return rows


def _business_days(a, b) -> int:
    days, d = 0, a
    while d.date() < b.date():
        d += timedelta(days=1)
        if d.weekday() < 5:
            days += 1
    return days


def reconcile(db: Database, item_id: str, found_in_sent: bool, actor: str = "user") -> dict:
    it = db.one("SELECT * FROM batch_items WHERE id=?", (item_id,))
    if not it or it["state"] != "unknown_check_sent":
        raise ValueError("item is not awaiting reconciliation")
    now = clock.now_iso()
    with db.tx() as c:
        if found_in_sent:
            c.execute("UPDATE batch_items SET state='accepted', state_reason='confirmed by you in Gmail Sent', updated_at=? WHERE id=?",
                      (now, item_id))
            c.execute("UPDATE send_attempts SET state='accepted', reconciled_at=?, reconcile_note=? WHERE item_id=?",
                      (now, "found in Sent", item_id))
            c.execute("UPDATE contacts SET last_contacted_at=? WHERE id=?", (now, it["contact_id"]))
            c.execute("UPDATE drafts SET state='sent' WHERE id=?", (it["draft_id"],))
        else:
            c.execute("UPDATE batch_items SET state='not_sent_confirmed', state_reason='not in Gmail Sent (per you); needs a new approval to send', "
                      "updated_at=? WHERE id=?", (now, item_id))
            c.execute("UPDATE send_attempts SET state='not_sent', reconciled_at=?, reconcile_note=? WHERE item_id=?",
                      (now, "not found in Sent", item_id))
            c.execute("UPDATE drafts SET state='review' WHERE id=?", (it["draft_id"],))
        db.audit(actor, "item.reconciled", "batch_item", item_id, {"found_in_sent": found_in_sent}, conn=c)
    return {"item_id": item_id, "state": "accepted" if found_in_sent else "not_sent_confirmed"}


def follow_up_draft(db: Database, contact_id: str, actor: str = "user") -> dict:
    """At most one short follow-up, off by default, written by the same generator and needing a new approval."""
    if not db.get_setting("follow_ups_enabled"):
        raise ValueError("follow-ups are disabled in Settings")
    last = db.one("SELECT bi.*, sa.dispatched_at FROM send_attempts sa JOIN batch_items bi ON bi.id=sa.item_id WHERE "
                  "sa.contact_id=? AND sa.state='accepted' ORDER BY sa.dispatched_at DESC LIMIT 1", (contact_id,))
    if not last:
        raise ValueError("no accepted message to follow up")
    if db.one("SELECT 1 AS x FROM events WHERE contact_id=? AND source='manual' AND at > ?", (contact_id, last["dispatched_at"])):
        raise ValueError("you recorded an outcome after the last message; no follow-up suggested")
    prior_follow = db.one("SELECT 1 AS x FROM drafts WHERE contact_id=? AND purpose='follow_up' AND state IN ('sent','scheduled','frozen')",
                          (contact_id,))
    if prior_follow:
        raise ValueError("a follow-up already exists for this person (at most one)")
    contact = db.one("SELECT * FROM contacts WHERE id=?", (contact_id,))
    employer = db.one("SELECT * FROM employers WHERE id=?", (contact["employer_id"],))
    orig = db.one("SELECT * FROM drafts WHERE id=?", (last["draft_id"],)) or {}
    role = jloads(orig.get("target_role"), None) or selected_roles(db)[0]
    e = enquiry.compose(contact=contact, employer=employer, role=role, view=orig.get("view"), voice=voice(db),
                        previous={"date": clock.parse_iso(last["dispatched_at"]).strftime("%d %b"),
                                  "subject": last["subject"]})
    did = _draft_id(contact_id, None, follow_up=True)
    now = clock.now_iso()
    q = run_quality(db, e.subject, e.body, contact, None, employer, attachment=False, exclude_draft=did, role=role,
                    mode="people", follow_up=True)
    db.execute("INSERT OR REPLACE INTO drafts(id, contact_id, job_id, employer_id, purpose, subject, body, evidence_panel,"
               " quality, created_at, updated_at, follow_up_of, state, mode, view, style, target_role, subject_style, "
               "subject_options, generator) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
               (did, contact_id, None, contact["employer_id"], "follow_up", e.subject, e.body, jdumps(e.evidence),
                jdumps(q), now, now, last["id"], "review", "people", orig.get("view"), "follow_up", jdumps(role),
                e.subject_style, jdumps(e.subject_options), "enquiry-v2"))
    return get_draft(db, did)


# ------------------------------------------------------------------------------------------- results
def results(db: Database, demo: bool = False) -> dict:
    def n(sql, args=()):
        return db.scalar(sql, args) or 0

    eligible_sql = ("SELECT COUNT(*) FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE c.email_evidence_id IS NOT NULL "
                    "AND c.status='active' AND e.excluded=0 AND (c.route_state='published' OR (c.route_state='confirmed' AND "
                    "c.purpose_approved=1)) AND COALESCE(c.email_class,'published') IN " +
                    ("('published','provider_reported')" if db.get_setting("allow_provider_reported") else "('published')"))
    first = db.scalar("SELECT MIN(started_at) FROM runs") or clock.now_iso()
    out = {
        "observation_period": {"from": first, "to": clock.now_iso()},
        "companies_found": n("SELECT COUNT(*) FROM employers WHERE excluded=0"),
        "companies_checked": n("SELECT COUNT(*) FROM employers WHERE people_checked_at IS NOT NULL"),
        "companies_with_people": n("SELECT COUNT(DISTINCT employer_id) FROM contacts"),
        "employers_in_registry": n("SELECT COUNT(*) FROM employers"),
        "people_found": n("SELECT COUNT(*) FROM contacts WHERE kind='person'"),
        "people_identified": n("SELECT COUNT(*) FROM contacts WHERE kind='person'"),
        "team_inboxes": n("SELECT COUNT(*) FROM contacts WHERE kind='inbox'"),
        "work_emails_located": n("SELECT COUNT(*) FROM contacts WHERE email IS NOT NULL AND email_evidence_id IS NOT NULL"),
        "exact_emails_retrieved": n("SELECT COUNT(*) FROM contacts WHERE email IS NOT NULL AND email_evidence_id IS NOT NULL"),
        "address_classes": {r["k"] or "unknown": r["n"] for r in db.all(
            "SELECT email_class AS k, COUNT(*) AS n FROM contacts GROUP BY 1")},
        "inferred_addresses_not_used": n("SELECT COUNT(*) FROM candidate_addresses WHERE class='inferred'"),
        "eligible_recipients": n(eligible_sql),
        "eligible_contacts": n(eligible_sql),
        "needs_review_contacts": n("SELECT COUNT(*) FROM contacts WHERE route_state='needs_review'"),
        "needs_your_decision": n("SELECT COUNT(*) FROM contacts WHERE route_state='confirmed' AND purpose_approved=0"),
        "no_email_routes": n("SELECT COUNT(*) FROM contacts WHERE route_state='no_email'"),
        "drafts": n("SELECT COUNT(*) FROM drafts"),
        "approvals": n("SELECT COUNT(*) FROM approvals"),
        "approved_items": n("SELECT COUNT(*) FROM approvals"),
        "pending": n("SELECT COUNT(*) FROM batch_items WHERE state IN ('pending_approval','scheduled')"),
        "accepted_by_gmail": n("SELECT COUNT(*) FROM send_attempts WHERE state='accepted' AND mode='live'"),
        "accepted_simulated": n("SELECT COUNT(*) FROM send_attempts WHERE state='accepted' AND mode='simulation'"),
        "blocked_or_withheld": n("SELECT COUNT(*) FROM batch_items WHERE state IN ('withheld','cancelled','missed_needs_review','failed_not_sent')"),
        "unknown": n("SELECT COUNT(*) FROM batch_items WHERE state='unknown_check_sent'"),
        "bounces": n("SELECT COUNT(*) FROM events WHERE kind='bounced'"),
        "replies": n(f"SELECT COUNT(DISTINCT contact_id) FROM events WHERE kind IN ({','.join('?' * len(REPLY_KINDS))})", REPLY_KINDS),
        "known_human_replies": n(f"SELECT COUNT(DISTINCT contact_id) FROM events WHERE kind IN ({','.join('?' * len(REPLY_KINDS))})", REPLY_KINDS),
        "useful_replies": n(f"SELECT COUNT(DISTINCT contact_id) FROM events WHERE kind IN ({','.join('?' * len(USEFUL_KINDS))})", USEFUL_KINDS),
        "positive_replies": n("SELECT COUNT(DISTINCT contact_id) FROM events WHERE kind IN ('interested','referral','interview','useful_reply','resume_requested','introduction')"),
        "resume_requests": n("SELECT COUNT(*) FROM events WHERE kind='resume_requested'"),
        "introductions": n("SELECT COUNT(*) FROM events WHERE kind IN ('introduction','referral')"),
        "referrals": n("SELECT COUNT(*) FROM events WHERE kind='referral'"),
        "interviews": n("SELECT COUNT(*) FROM events WHERE kind='interview'"),
        "applications_recorded": n("SELECT COUNT(*) FROM applications WHERE confirmed=1"),
        "jobs_in_database": n("SELECT COUNT(*) FROM jobs"),
        "distinct_openings": n("SELECT COUNT(*) FROM jobs WHERE duplicate_of IS NULL AND origin<>'exploratory'"),
        "open_openings": n("SELECT COUNT(*) FROM jobs WHERE duplicate_of IS NULL AND status='open' AND origin<>'exploratory'"),
        "missing_outcome_data": n("SELECT COUNT(DISTINCT sa.contact_id) FROM send_attempts sa WHERE sa.state='accepted' AND NOT EXISTS "
                                  "(SELECT 1 FROM events e WHERE e.contact_id=sa.contact_id AND e.source='manual')"),
        "notes": ["Opens are never tracked or inferred.", "Accepted by Gmail is not the same as delivered or read.",
                  "No logged reply does not mean no reply: check your inbox and record outcomes.",
                  "Replies are recorded by you; send-only Gmail access cannot read your inbox."],
    }
    contacted = n("SELECT COUNT(DISTINCT contact_id) FROM send_attempts WHERE state='accepted'")
    out["reply_rate"] = {"numerator": out["known_human_replies"], "denominator": contacted,
                         "rate": round(out["known_human_replies"] / contacted, 3) if contacted else None}
    out["by_country"] = db.all(
        "SELECT COALESCE(c.country, e.hq_country, '?') AS country, COUNT(DISTINCT e.id) AS companies, COUNT(c.id) AS people, "
        "SUM(CASE WHEN c.email_evidence_id IS NOT NULL THEN 1 ELSE 0 END) AS emails FROM contacts c "
        "JOIN employers e ON e.id=c.employer_id GROUP BY 1 ORDER BY people DESC LIMIT 60")
    out["by_remote_label"] = db.all(
        "SELECT COALESCE(e.remote_label, 'not a remote lead') AS label, COUNT(DISTINCT e.id) AS companies, COUNT(c.id) AS people, "
        "SUM(CASE WHEN c.email_evidence_id IS NOT NULL THEN 1 ELSE 0 END) AS emails FROM employers e "
        "LEFT JOIN contacts c ON c.employer_id=e.id GROUP BY 1 ORDER BY companies DESC")
    out["by_role"] = db.all(
        "SELECT COALESCE(contact_type, 'other') AS role, COUNT(*) AS people, "
        "SUM(CASE WHEN email_evidence_id IS NOT NULL THEN 1 ELSE 0 END) AS emails FROM contacts GROUP BY 1 ORDER BY people DESC")
    out["by_source"] = db.all(
        "SELECT source_kind AS source, COUNT(DISTINCT contact_id) AS people, "
        "COUNT(DISTINCT CASE WHEN email IS NOT NULL THEN contact_id END) AS with_address FROM contact_sources GROUP BY 1 "
        "ORDER BY people DESC")
    out["by_subject_style"] = db.all(
        f"SELECT COALESCE(bi.subject_style, 'v1 or custom') AS style, COUNT(DISTINCT sa.contact_id) AS contacted, "
        f"COUNT(DISTINCT CASE WHEN ev.kind IN ({','.join('?' * len(REPLY_KINDS))}) THEN ev.contact_id END) AS replies, "
        f"COUNT(DISTINCT CASE WHEN ev.kind IN ({','.join('?' * len(USEFUL_KINDS))}) THEN ev.contact_id END) AS useful, "
        "COUNT(DISTINCT CASE WHEN ev.kind='resume_requested' THEN ev.contact_id END) AS resume_requests, "
        "COUNT(DISTINCT CASE WHEN ev.kind IN ('introduction','referral') THEN ev.contact_id END) AS introductions, "
        "COUNT(DISTINCT CASE WHEN ev.kind='interview' THEN ev.contact_id END) AS interviews "
        "FROM send_attempts sa JOIN batch_items bi ON bi.id=sa.item_id "
        "LEFT JOIN events ev ON ev.contact_id=sa.contact_id AND ev.source='manual' WHERE sa.state='accepted' GROUP BY 1",
        list(REPLY_KINDS) + list(USEFUL_KINDS))
    out["by_view"] = db.all(
        f"SELECT COALESCE(bi.view, '?') AS view, COUNT(DISTINCT sa.contact_id) AS contacted, "
        f"COUNT(DISTINCT CASE WHEN ev.kind IN ({','.join('?' * len(REPLY_KINDS))}) THEN ev.contact_id END) AS replies "
        "FROM send_attempts sa JOIN batch_items bi ON bi.id=sa.item_id LEFT JOIN events ev ON ev.contact_id=sa.contact_id "
        "AND ev.source='manual' WHERE sa.state='accepted' GROUP BY 1", list(REPLY_KINDS))
    out["by_recipient_type"] = db.all("SELECT COALESCE(c.contact_type, c.function) AS function, c.kind, "
                                      "COUNT(DISTINCT sa.contact_id) AS contacted FROM send_attempts sa "
                                      "JOIN contacts c ON c.id=sa.contact_id WHERE sa.state='accepted' GROUP BY 1,2")
    out["by_track_country"] = db.all(
        "SELECT json_extract(d.target_role, '$.field') AS track, COALESCE(c.country, e.hq_country, '?') AS country, "
        "COUNT(DISTINCT sa.contact_id) AS contacted FROM send_attempts sa JOIN batch_items bi ON bi.id=sa.item_id "
        "JOIN contacts c ON c.id=sa.contact_id JOIN employers e ON e.id=c.employer_id LEFT JOIN drafts d ON d.id=bi.draft_id "
        "WHERE sa.state='accepted' GROUP BY 1,2")
    out["by_feed"] = db.all("SELECT kind, COUNT(*) AS sources, SUM(yield_jobs) AS jobs, SUM(yield_emails) AS emails, "
                            "ROUND(SUM(elapsed_ms_total)/1000.0, 1) AS seconds FROM sources WHERE last_success_at IS NOT NULL GROUP BY kind")
    out["suggestions"] = weekly_suggestions(db, out)
    return out


def weekly_suggestions(db: Database, r: dict) -> list[str]:
    s = []
    needs_domain = db.scalar("SELECT COUNT(*) FROM employers WHERE official_domain IS NULL AND excluded=0") or 0
    unchecked = db.scalar("SELECT COUNT(*) FROM employers WHERE official_domain IS NOT NULL AND people_checked_at IS NULL "
                          "AND excluded=0") or 0
    if needs_domain:
        s.append(f"{needs_domain} companies have no confirmed website yet; add their domains (Find people → Companies) "
                 "so their own pages can be checked.")
    if unchecked:
        s.append(f"{unchecked} companies with a confirmed website have not been checked for people yet; run Find people.")
    if r.get("needs_your_decision"):
        s.append(f"{r['needs_your_decision']} work addresses wait for your decision that the approach suits the person's role.")
    if r["needs_review_contacts"]:
        s.append(f"{r['needs_review_contacts']} addresses need review; resolving them is the cheapest way to widen reach.")
    if r["missing_outcome_data"]:
        s.append(f"{r['missing_outcome_data']} contacted people have no recorded outcome; use Inbox check.")
    if not s:
        s.append("Coverage and outcomes look complete for this period.")
    return s


def coverage(db: Database) -> dict:
    run = db.one("SELECT * FROM runs WHERE status IN ('finished','paused') ORDER BY started_at DESC LIMIT 1")
    markets = db.all("SELECT * FROM markets ORDER BY tier, code")
    rows = db.all("SELECT * FROM coverage WHERE run_id=?", (run["id"],)) if run else []
    grid = {}
    for r in rows:
        grid.setdefault(r["market"], {})[r["track"]] = r
    sources = db.all("SELECT kind, COUNT(*) AS n, SUM(CASE WHEN last_status='ok' THEN 1 ELSE 0 END) AS ok, "
                     "SUM(CASE WHEN last_status IN ('error','not_found') THEN 1 ELSE 0 END) AS failed, MAX(last_checked_at) AS last "
                     "FROM sources GROUP BY kind")
    failures = db.all("SELECT kind, locator, last_status, last_http, error_history, last_checked_at FROM sources "
                      "WHERE last_status IN ('error','not_found') ORDER BY last_checked_at DESC LIMIT 100")
    for f in failures:
        hist = jloads(f.pop("error_history"), [])
        f["last_error"] = hist[-1]["error"] if hist else None
    return {"run": run, "markets": markets, "grid": grid, "tracks": classify.TRACKS, "sources": sources,
            "failures": failures,
            "how_to_widen": ["Add employer domains or job-board tokens for thin markets (Job search → Add a company).",
                             "Paste URLs or job descriptions you find into the leads inbox.",
                             "Open the suggested searches (they are suggestions; nothing was run for you).",
                             "Enable an optional search API in Settings with a hard budget (off by default)."]}
