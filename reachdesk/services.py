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
from .drafting import engine, quality
from .ranking import score_pair
from .security.seal import address_key
from .util import clock
from .util.text import fold, jdumps, jloads, random_id, sha256_hex, stable_id

OUTCOME_KINDS = {"replied", "interested", "referral", "interview", "declined", "out_of_office", "bounced",
                 "wrong_person", "stop_contacting", "still_waiting", "applied"}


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
    return out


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
    return j


def best_job_for_contact(db: Database, contact_id: str) -> dict | None:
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


def generate_draft(db: Database, contact_id: str, job_id: str | None = None, purpose: str | None = None,
                   variant: str | None = None, actor: str = "user") -> dict:
    contact = db.one("SELECT * FROM contacts WHERE id=?", (contact_id,))
    if not contact:
        raise ValueError("unknown contact")
    if contact["route_state"] in ("no_email", "blocked"):
        raise ValueError(f"no email route for this contact ({contact['route_state']}); use the manual route instead")
    job = db.one("SELECT * FROM jobs WHERE id=?", (job_id,)) if job_id else best_job_for_contact(db, contact_id)
    employer = db.one("SELECT * FROM employers WHERE id=?", (contact["employer_id"],))
    applied = db.one("SELECT * FROM applications WHERE job_id=? AND confirmed=1", (job["id"],)) if job else None
    fs = facts(db)
    res = engine.compose(contact=contact, job=_job_dict(job), employer=employer, facts=fs, voice=voice(db),
                         applied=applied, purpose=purpose, variant=variant)
    did = stable_id("dr", contact_id, (job or {}).get("id") or "none")
    existing = db.one("SELECT * FROM drafts WHERE id=?", (did,))
    now = clock.now_iso()
    sc = score_pair(job or {}, contact, _relation(db, contact_id, (job or {}).get("id")), fact_keywords(db),
                    db.get_setting("score_weights")) if job else None
    q = run_quality(db, res.subject, res.body, contact, job, employer, res.evidence, attachment=False,
                    exclude_draft=did)
    q["missing"] = res.missing
    if existing and existing["state"] in ("frozen", "scheduled", "sent"):
        raise ValueError(f"draft is '{existing['state']}'; cancel its batch item before regenerating")
    if existing:
        db.execute("INSERT INTO draft_history(draft_id, version, subject, body, edited_by, created_at) VALUES(?,?,?,?,?,?)",
                   (did, existing["version"], existing["subject"], existing["body"], "regenerate", now))
        db.execute("UPDATE drafts SET purpose=?, subject=?, body=?, alt_subject=?, alt_body=?, evidence_panel=?, quality=?, "
                   "version=version+1, state='review', updated_at=?, score=?, score_breakdown=?, user_edited=0 WHERE id=?",
                   (res.purpose, res.subject, res.body, res.alt_subject, res.alt_body, jdumps(res.evidence), jdumps(q),
                    now, (sc or {}).get("total"), jdumps(sc), did))
    else:
        db.execute("INSERT INTO drafts(id, contact_id, job_id, employer_id, purpose, subject, body, alt_subject, alt_body,"
                   " evidence_panel, quality, created_at, updated_at, score, score_breakdown) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                   (did, contact_id, (job or {}).get("id"), contact["employer_id"], res.purpose, res.subject, res.body,
                    res.alt_subject, res.alt_body, jdumps(res.evidence), jdumps(q), now, now, (sc or {}).get("total"),
                    jdumps(sc)))
    db.audit(actor, "draft.generated", "draft", did, {"purpose": res.purpose, "variant": variant})
    return get_draft(db, did)


def _relation(db: Database, contact_id: str, job_id: str | None) -> str | None:
    if not job_id:
        return None
    r = db.one("SELECT relation FROM contact_jobs WHERE contact_id=? AND job_id=?", (contact_id, job_id))
    return r["relation"] if r else None


def run_quality(db: Database, subject: str, body: str, contact: dict, job: dict | None, employer: dict,
                evidence: list, attachment: bool, exclude_draft: str | None = None) -> dict:
    caps = set(re.findall(r"\b[A-Z][A-Za-z0-9&.\-]{3,}(?:\s+[A-Z][A-Za-z0-9&.\-]+){0,2}\b", f"{subject} {body}"))
    other_emps = []
    for cname in caps:
        r = db.one("SELECT name FROM employers WHERE lower(name)=lower(?) AND id<>?", (cname, employer["id"]))
        if r:
            other_emps.append(r["name"])
    other_contacts = [r["name"] for r in db.all("SELECT name FROM contacts WHERE employer_id=? AND id<>? AND name IS NOT NULL",
                                                 (employer["id"], contact["id"]))]
    others = [r["body"] for r in db.all("SELECT body FROM drafts WHERE state IN ('review','frozen','scheduled') AND id<>? "
                                        "ORDER BY updated_at DESC LIMIT 200", (exclude_draft or "-",))]
    applied = bool(job and db.one("SELECT 1 AS x FROM applications WHERE job_id=? AND confirmed=1", (job["id"],)))
    return quality.check(subject, body, contact=contact, job=job, employer=employer, facts=facts(db), evidence=evidence,
                         attachment=attachment, application_confirmed=applied, other_bodies=others,
                         other_employer_names=other_emps, other_contact_names=other_contacts)


def get_draft(db: Database, did: str) -> dict:
    d = db.one("SELECT * FROM drafts WHERE id=?", (did,))
    if not d:
        raise ValueError("unknown draft")
    d["evidence_panel"] = jloads(d["evidence_panel"], [])
    d["quality"] = jloads(d["quality"], {})
    d["score_breakdown"] = jloads(d["score_breakdown"], None)
    d["history"] = db.all("SELECT version, subject, body, edited_by, created_at FROM draft_history WHERE draft_id=? "
                          "ORDER BY version DESC LIMIT 10", (did,))
    d["contact"] = db.one("SELECT id, name, label, title, function, kind, email, route_state, permitted_purpose, "
                          "employer_id FROM contacts WHERE id=?", (d["contact_id"],))
    d["job"] = db.one("SELECT id, title, canonical_url, primary_country, primary_city, track, sponsorship, eligibility,"
                      " posted_at FROM jobs WHERE id=?", (d["job_id"],)) if d["job_id"] else None
    d["employer"] = db.one("SELECT id, name, official_domain FROM employers WHERE id=?", (d["employer_id"],))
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
        c.execute("UPDATE drafts SET subject=?, body=?, attachment_resume_id=?, version=version+1, user_edited=1, "
                  "state='review', updated_at=? WHERE id=?", (subject.strip(), body.strip(), attachment_resume_id, now, did))
    contact = db.one("SELECT * FROM contacts WHERE id=?", (d["contact_id"],))
    job = db.one("SELECT * FROM jobs WHERE id=?", (d["job_id"],)) if d["job_id"] else None
    employer = db.one("SELECT * FROM employers WHERE id=?", (d["employer_id"],))
    q = run_quality(db, subject, body, contact, job, employer, jloads(d["evidence_panel"], []),
                    attachment=bool(attachment_resume_id), exclude_draft=did)
    db.execute("UPDATE drafts SET quality=? WHERE id=?", (jdumps(q), did))
    db.audit(actor, "draft.edited", "draft", did, {"cancelled_items": cancelled})
    out = get_draft(db, did)
    out["cancelled_items"] = cancelled
    return out


def reject_draft(db: Database, did: str, actor: str = "user") -> None:
    with db.tx() as c:
        for it in c.execute("SELECT id FROM batch_items WHERE draft_id=? AND state IN ('pending_approval','scheduled')",
                            (did,)).fetchall():
            batches.cancel_item(db, it["id"], "draft rejected", actor, conn=c)
        c.execute("UPDATE drafts SET state='rejected', updated_at=? WHERE id=?", (clock.now_iso(), did))
    db.audit(actor, "draft.rejected", "draft", did, None)


def eligible_contacts(db: Database, limit: int = 5000) -> list[dict]:
    return db.all("SELECT c.* FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE c.email IS NOT NULL AND "
                  "c.email_evidence_id IS NOT NULL AND c.status='active' AND c.last_contacted_at IS NULL AND e.excluded=0 "
                  "AND (c.route_state='published' OR (c.route_state='confirmed' AND c.purpose_approved=1)) LIMIT ?", (limit,))


def prepare_review_drafts(db: Database, max_new: int = 60) -> int:
    """Create drafts for the best route per employer (one contact per employer), without approving anything."""
    kw = fact_keywords(db)
    weights = db.get_setting("score_weights")
    best: dict[str, tuple] = {}
    for c in eligible_contacts(db):
        rows = db.all("SELECT j.*, cj.relation FROM contact_jobs cj JOIN jobs j ON j.id=cj.job_id WHERE cj.contact_id=? "
                      "AND j.status='open' AND j.excluded=0 AND j.eligibility <> 'mismatch' AND j.duplicate_of IS NULL",
                      (c["id"],))
        for j in rows:
            s = score_pair(j, c, j["relation"], kw, weights)
            key = c["employer_id"]
            if key not in best or s["total"] > best[key][0]:
                best[key] = (s["total"], c, j)
    made = 0
    for total, c, j in sorted(best.values(), key=lambda x: -x[0])[:max_new]:
        did = stable_id("dr", c["id"], j["id"])
        if db.one("SELECT 1 AS x FROM drafts WHERE id=?", (did,)):
            continue
        try:
            generate_draft(db, c["id"], j["id"], actor="system")
            made += 1
        except ValueError:
            continue
    return made


def review_queue(db: Database) -> dict:
    size = int(db.get_setting("review_queue_size") or 10)
    per = int(db.get_setting("review_per_track") or 2)
    rows = db.all("SELECT d.*, j.track, j.title AS job_title, j.primary_country, j.sponsorship, e.name AS employer_name, "
                  "c.label AS contact_label, c.name AS contact_name, c.function, c.kind, c.email, c.route_state "
                  "FROM drafts d LEFT JOIN jobs j ON j.id=d.job_id JOIN contacts c ON c.id=d.contact_id "
                  "JOIN employers e ON e.id=d.employer_id WHERE d.state='review' ORDER BY d.score DESC")
    by_track: dict[str, list] = {t: [] for t in classify.TRACKS}
    other = []
    for r in rows:
        r["quality"] = jloads(r["quality"], {})
        r["score_breakdown"] = jloads(r["score_breakdown"], None)
        (by_track.get(r["track"]) if r["track"] in by_track else other).append(r)
    queue, gaps = [], {}
    for t in classify.TRACKS:
        take = by_track[t][:per]
        queue += take
        if len(take) < per:
            gaps[t] = per - len(take)
    rest = [r for t in classify.TRACKS for r in by_track[t][per:]] + other
    rest.sort(key=lambda r: -(r["score"] or 0))
    while len(queue) < size and rest:
        queue.append(rest.pop(0))
    counts = {t: sum(1 for q in queue if q["track"] == t) for t in classify.TRACKS}
    return {"queue": queue[:size], "gaps": gaps, "track_counts": counts, "total_in_review": len(rows),
            "note": ("Two per track when supply allows; gaps are refilled with the next strongest leads."
                     if gaps else "Two per track.")}


def application_only(db: Database, limit: int = 50) -> list[dict]:
    """Open, plausible jobs with no eligible email route: best next action is the official application."""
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
    if kind in ("replied", "interested", "referral", "interview", "declined", "wrong_person", "stop_contacting", "bounced"):
        status = {"stop_contacting": "do_not_contact", "bounced": "bounced", "wrong_person": "wrong_person",
                  "declined": "declined"}.get(kind, "replied")
        db.execute("UPDATE contacts SET status=?, updated_at=? WHERE id=?", (status, now, contact_id))
        n = sum(1 for r in db.all("SELECT id FROM batch_items WHERE contact_id=? AND state IN ('pending_approval','scheduled')",
                                  (contact_id,)) if batches.cancel_item(db, r["id"], f"outcome recorded: {kind}", actor))
        effects.append(f"withdrew {n} pending item(s) to this person")
        if kind in ("replied", "interested", "referral", "interview", "declined"):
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
    if kind == "referral":
        effects.append("treat any new address as a research lead: it must be found again by discovery before use")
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
    job = db.one("SELECT * FROM jobs WHERE id=?", (last["job_id"],)) if last["job_id"] else None
    employer = db.one("SELECT * FROM employers WHERE id=?", (contact["employer_id"],))
    res = engine.compose(contact={**contact, "purpose_hint": "follow_up"}, job=_job_dict(job), employer=employer,
                         facts=facts(db), voice=voice(db),
                         previous_sent={"date": clock.parse_iso(last["dispatched_at"]).strftime("%d %b")})
    did = stable_id("dr", contact_id, "follow_up")
    now = clock.now_iso()
    q = run_quality(db, res.subject, res.body, contact, job, employer, res.evidence, False, did)
    db.execute("INSERT OR REPLACE INTO drafts(id, contact_id, job_id, employer_id, purpose, subject, body, evidence_panel,"
               " quality, created_at, updated_at, follow_up_of, state) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
               (did, contact_id, last["job_id"], contact["employer_id"], "follow_up", res.subject, res.body,
                jdumps(res.evidence), jdumps(q), now, now, last["id"], "review"))
    return get_draft(db, did)


# ------------------------------------------------------------------------------------------- results
def results(db: Database, demo: bool = False) -> dict:
    def n(sql, args=()):
        return db.scalar(sql, args) or 0

    first = db.scalar("SELECT MIN(started_at) FROM runs") or clock.now_iso()
    out = {
        "observation_period": {"from": first, "to": clock.now_iso()},
        "companies_checked": n("SELECT COUNT(DISTINCT employer_id) FROM jobs") ,
        "employers_in_registry": n("SELECT COUNT(*) FROM employers"),
        "distinct_openings": n("SELECT COUNT(*) FROM jobs WHERE duplicate_of IS NULL AND origin<>'exploratory'"),
        "open_openings": n("SELECT COUNT(*) FROM jobs WHERE duplicate_of IS NULL AND status='open' AND origin<>'exploratory'"),
        "people_identified": n("SELECT COUNT(*) FROM contacts WHERE kind='person'"),
        "team_inboxes": n("SELECT COUNT(*) FROM contacts WHERE kind='inbox'"),
        "exact_emails_retrieved": n("SELECT COUNT(*) FROM contacts WHERE email IS NOT NULL AND email_evidence_id IS NOT NULL"),
        "eligible_contacts": n("SELECT COUNT(*) FROM contacts WHERE email_evidence_id IS NOT NULL AND status='active' AND "
                               "(route_state='published' OR (route_state='confirmed' AND purpose_approved=1))"),
        "needs_review_contacts": n("SELECT COUNT(*) FROM contacts WHERE route_state='needs_review'"),
        "no_email_routes": n("SELECT COUNT(*) FROM contacts WHERE route_state='no_email'"),
        "drafts": n("SELECT COUNT(*) FROM drafts"),
        "approved_items": n("SELECT COUNT(*) FROM approvals"),
        "pending": n("SELECT COUNT(*) FROM batch_items WHERE state IN ('pending_approval','scheduled')"),
        "accepted_by_gmail": n("SELECT COUNT(*) FROM send_attempts WHERE state='accepted' AND mode='live'"),
        "accepted_simulated": n("SELECT COUNT(*) FROM send_attempts WHERE state='accepted' AND mode='simulation'"),
        "blocked_or_withheld": n("SELECT COUNT(*) FROM batch_items WHERE state IN ('withheld','cancelled','missed_needs_review','failed_not_sent')"),
        "unknown": n("SELECT COUNT(*) FROM batch_items WHERE state='unknown_check_sent'"),
        "bounces": n("SELECT COUNT(*) FROM events WHERE kind='bounced'"),
        "known_human_replies": n("SELECT COUNT(DISTINCT contact_id) FROM events WHERE kind IN ('replied','interested','referral','interview','declined')"),
        "positive_replies": n("SELECT COUNT(DISTINCT contact_id) FROM events WHERE kind IN ('interested','referral','interview')"),
        "referrals": n("SELECT COUNT(*) FROM events WHERE kind='referral'"),
        "interviews": n("SELECT COUNT(*) FROM events WHERE kind='interview'"),
        "applications_recorded": n("SELECT COUNT(*) FROM applications WHERE confirmed=1"),
        "missing_outcome_data": n("SELECT COUNT(DISTINCT sa.contact_id) FROM send_attempts sa WHERE sa.state='accepted' AND NOT EXISTS "
                                  "(SELECT 1 FROM events e WHERE e.contact_id=sa.contact_id AND e.source='manual')"),
        "notes": ["Opens are never tracked or inferred.", "Accepted by Gmail is not the same as delivered or read.",
                  "No logged reply does not mean no reply: check your inbox and record outcomes."],
    }
    contacted = n("SELECT COUNT(DISTINCT contact_id) FROM send_attempts WHERE state='accepted'")
    out["reply_rate"] = {"numerator": out["known_human_replies"], "denominator": contacted,
                         "rate": round(out["known_human_replies"] / contacted, 3) if contacted else None}
    breakdown = db.all("SELECT j.track, COALESCE(j.primary_country,'?') AS country, COUNT(DISTINCT sa.contact_id) AS contacted, "
                       "COUNT(DISTINCT CASE WHEN ev.kind IN ('replied','interested','referral','interview','declined') THEN ev.contact_id END) AS replied "
                       "FROM send_attempts sa JOIN batch_items bi ON bi.id=sa.item_id LEFT JOIN jobs j ON j.id=bi.job_id "
                       "LEFT JOIN events ev ON ev.contact_id=sa.contact_id AND ev.source='manual' WHERE sa.state='accepted' GROUP BY 1,2")
    out["by_track_country"] = breakdown
    out["by_source"] = db.all("SELECT kind, COUNT(*) AS sources, SUM(yield_jobs) AS jobs, SUM(yield_emails) AS emails, "
                              "ROUND(SUM(elapsed_ms_total)/1000.0, 1) AS seconds FROM sources WHERE last_success_at IS NOT NULL GROUP BY kind")
    for r in out["by_source"]:
        secs = r["seconds"] or 0
        r["emails_per_hour_of_fetching"] = round((r["emails"] or 0) / (secs / 3600), 1) if secs else None
    out["by_recipient_type"] = db.all("SELECT c.function, c.kind, COUNT(DISTINCT sa.contact_id) AS contacted FROM send_attempts sa "
                                      "JOIN contacts c ON c.id=sa.contact_id WHERE sa.state='accepted' GROUP BY 1,2")
    out["suggestions"] = weekly_suggestions(db, out)
    return out


def weekly_suggestions(db: Database, r: dict) -> list[str]:
    s = []
    gaps = db.all("SELECT market, track, SUM(jobs) AS jobs FROM coverage WHERE run_id=(SELECT id FROM runs ORDER BY started_at DESC LIMIT 1) "
                  "GROUP BY 1,2 HAVING SUM(jobs)=0")
    if gaps:
        s.append(f"{len(gaps)} market/track cells have no openings in the latest run; add employers or paste leads for them.")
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
            "how_to_widen": ["Add employer domains or job-board tokens for thin markets (Discover → Add).",
                             "Paste URLs or job descriptions you find into the leads inbox.",
                             "Open the suggested searches (they are suggestions; nothing was run for you).",
                             "Enable an optional search API in Settings with a hard budget (off by default)."]}
