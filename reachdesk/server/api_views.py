"""JSON API for the local UI. Every state-changing route has a strict schema; none accepts recipient addresses."""
from __future__ import annotations

import base64
import json
import time
from datetime import timedelta
from pathlib import Path

from .. import __version__, batches, portability, services
from ..data import geo
from ..discovery import classify
from ..net.fetch import validate_url
from ..security.keys import secure_store_available
from ..util import clock
from ..util.text import fold, jdumps, jloads, random_id

SETTINGS_EDITABLE = {"daily_cap": int, "hourly_cap": int, "min_spacing_minutes": int, "caps_confirmed": bool,
                     "employer_cooldown_days": int, "work_hours_local": dict, "user_timezone": str,
                     "score_weights": dict, "follow_ups_enabled": bool, "learn_from_edits": bool,
                     "evidence_max_age_days": int, "retention_days": dict, "review_queue_size": int,
                     "review_per_track": int, "signature_full": str, "signature_short": str, "discovery": dict,
                     "freeze_ttl_minutes": int, "approval_max_days": int, "model_adapter": dict, "enrichment": dict,
                     "search_api": dict, "allow_provider_reported": bool, "connectors": dict, "job_search": dict,
                     "people_search": dict, "person_weights": dict, "source_line_regions": list}
MERGED_SETTINGS = ("model_adapter", "enrichment", "search_api", "connectors", "job_search", "people_search")


def register(app) -> None:
    db, keys = app.db, app.keys
    R = app.route

    def err(status, msg):
        from .app import ApiError
        return ApiError(status, msg)

    # ----------------------------------------------------------------------------- session/today
    @R("GET", r"/api/session")
    def session(sess, m, q, b):
        return {"csrf": sess["csrf"], "version": __version__, "user": db.get_setting("user_name"),
                "user_timezone": db.get_setting("user_timezone"), "secure_store": secure_store_available()}

    @R("GET", r"/api/today")
    def today(sess, m, q, b):
        rq = services.review_queue(db)
        lease = db.one("SELECT * FROM worker_lease WHERE id=1")
        alive = bool(lease and lease["expires_at"] and clock.parse_iso(lease["expires_at"]) > clock.now())
        paused, why = db.is_paused()
        replies = db.all("SELECT e.at, e.kind, c.id AS contact_id, c.label, c.name, em.name AS employer FROM events e "
                         "JOIN contacts c ON c.id=e.contact_id JOIN employers em ON em.id=c.employer_id WHERE e.source='manual' "
                         "AND e.kind IN ('replied','interested','referral','interview') ORDER BY e.at DESC LIMIT 10")
        soon = clock.iso(clock.now() + timedelta(days=7))
        expiring = db.all("SELECT j.id, j.title, j.deadline, e.name AS employer FROM jobs j JOIN employers e ON e.id=j.employer_id "
                          "WHERE j.status='open' AND j.deadline IS NOT NULL AND j.deadline <= ? AND j.deadline >= ? "
                          "AND j.eligibility <> 'mismatch' ORDER BY j.deadline LIMIT 10", (soon, clock.now_iso()))
        active = db.all("SELECT id, mode, state, item_count, created_at, approved_at, approve_by FROM batches WHERE state IN "
                        "('frozen','approved') ORDER BY created_at DESC LIMIT 5")
        for a in active:
            a["counts"] = {r["state"]: r["n"] for r in db.all("SELECT state, COUNT(*) AS n FROM batch_items WHERE batch_id=? GROUP BY state", (a["id"],))}
        unknown = db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='unknown_check_sent'")
        missed = db.scalar("SELECT COUNT(*) FROM batch_items WHERE state='missed_needs_review'")
        last_run = db.one("SELECT id, kind, status, started_at, finished_at, report FROM runs ORDER BY started_at DESC LIMIT 1")
        if not (db.get_setting("job_search") or {}).get("enabled"):
            expiring = []
        acct = (db.get_control("gmail_account") or {}).get("value")
        live = (db.get_control("live_mode") or {}).get("value") == "1"
        if paused:
            nxt = f"Sending is paused ({why}). Resume when you are ready."
        elif unknown:
            nxt = f"{unknown} item(s) need a Sent-folder check (Conversations → Reconcile)."
        elif replies:
            nxt = "Record what happened with recent replies."
        elif rq["queue"]:
            nxt = f"Review {len(rq['queue'])} prepared drafts in Review & schedule."
        elif not db.one("SELECT 1 AS x FROM runs WHERE kind='people'"):
            nxt = "Find people (Find people → Run search)."
        elif db.scalar("SELECT COUNT(*) FROM contacts WHERE route_state='confirmed' AND purpose_approved=0 AND status='active'"):
            nxt = "Decide which found work addresses suit an enquiry (Find people → needs your decision)."
        else:
            nxt = "Prepare drafts from eligible people (Find people → select → Draft enquiries)."
        return {"review": rq, "replies": replies, "expiring": expiring, "active_batches": active,
                "scheduler": {"running": alive, "holder": (lease or {}).get("holder"), "mode": (lease or {}).get("mode"),
                              "heartbeat_at": (lease or {}).get("heartbeat_at"), "next_due_item": (lease or {}).get("next_due_item"),
                              "next_due_at": (lease or {}).get("next_due_at"), "child": app.child_status("sender")},
                "pause": {"paused": paused, "reason": why}, "gmail": {"account": acct or None, "live_mode": live},
                "unknown": unknown, "missed": missed, "last_run": last_run, "next_action": nxt,
                "reminder": "ReachDesk cannot see your inbox. Check Gmail before approving follow-ups."}

    # ----------------------------------------------------------------------------- discover
    @R("GET", r"/api/coverage")
    def cov(sess, m, q, b):
        out = services.coverage(db)
        out["discovery_child"] = app.child_status("discovery")
        out["runs"] = db.all("SELECT id, kind, status, started_at, finished_at, counts, report FROM runs ORDER BY started_at DESC LIMIT 10")
        out["suggested"] = db.all("SELECT market, track, query, url FROM search_log WHERE mode='suggested' AND run_id=(SELECT id FROM runs "
                                  "WHERE status IN ('finished','paused') ORDER BY started_at DESC LIMIT 1) LIMIT 400")
        out["executed"] = db.all("SELECT market, track, query, engine, result_count, at FROM search_log WHERE mode='executed' "
                                 "ORDER BY id DESC LIMIT 200")
        return out

    @R("POST", r"/api/discover/run", {"kinds": "list[str]", "markets": "list[str]", "force": "bool", "max_sources": "int"})
    def run_discovery(sess, m, q, b):
        if not (db.get_setting("job_search") or {}).get("enabled"):
            raise err(400, "Job search is optional and off. Turn it on in Job search (or Settings) to use vacancy feeds; "
                           "Find people works without it.")
        args = ["discover", "--tasks"]
        if b.get("kinds"):
            args += ["--kinds", ",".join(k for k in b["kinds"] if k.isalnum())]
        if b.get("markets"):
            args += ["--markets", ",".join(k for k in b["markets"] if k.isalnum())]
        if b.get("force"):
            args.append("--force")
        if b.get("max_sources"):
            args += ["--max-sources", str(int(b["max_sources"]))]
        return app.spawn("discovery", args)

    @R("POST", r"/api/discover/pause", {"run_id": ("str", True)})
    def pause_run(sess, m, q, b):
        db.execute("UPDATE runs SET pause_requested=1 WHERE id=?", (b["run_id"],))
        return {"pause_requested": True}

    @R("POST", r"/api/discover/resume", {"run_id": ("str", True)})
    def resume_run(sess, m, q, b):
        db.execute("UPDATE runs SET pause_requested=0, status='queued' WHERE id=? AND status='paused'", (b["run_id"],))
        return app.spawn("discovery", ["discover", "--resume", b["run_id"]])

    @R("POST", r"/api/leads", {"kind": ("str", True), "text": ("str", True)})
    def add_leads(sess, m, q, b):
        kind = b["kind"]
        made = {"urls": 0, "rejected": [], "jd": 0, "directory": 0}
        if kind == "urls":
            for line in b["text"].split("\n")[:300]:
                u = line.strip()
                if not u:
                    continue
                try:
                    _s, _h, _p, norm = validate_url(u)
                except Exception as exc:
                    made["rejected"].append({"url": u[:200], "reason": str(exc)})
                    continue
                db.execute("INSERT INTO fetch_tasks(id, kind, url, requested_by, created_at) VALUES(?,?,?,?,?)",
                           (random_id("task"), "page", norm, "user", clock.now_iso()))
                made["urls"] += 1
            if made["urls"]:
                app.spawn("discovery-tasks", ["tasks"])
        elif kind == "directory":
            from ..discovery import store as dstore
            u = b["text"].strip()
            try:
                _s, _h, _p, norm = validate_url(u)
            except Exception as exc:
                raise err(400, f"not a usable URL: {exc}")
            with db.tx() as c:
                dstore.upsert_source(c, kind="directory_page", locator=norm, employer_id=None, url=norm, market=None,
                                     note="directory page you added (robots.txt checked when read)")
            made["directory"] = 1
        elif kind == "jd":
            db.execute("INSERT INTO leads_inbox(id, kind, payload, state, note, created_at) VALUES(?,?,?,?,?,?)",
                       (random_id("lead"), "job_description", jdumps({"text": b["text"][:20000]}), "new",
                        "pasted text: addresses in it are not usable until found on a permitted source", clock.now_iso()))
            made["jd"] = 1
        else:
            raise err(400, "kind must be 'urls', 'directory' or 'jd'")
        return made

    @R("POST", r"/api/employers/add", {"name": ("str", True), "domain": "str", "careers_url": "str", "country": "str",
                                       "board_kind": "str", "board_token": "str"})
    def add_employer(sess, m, q, b):
        from ..discovery import store
        domain = (b.get("domain") or "").strip().lower() or None
        if domain and not __import__("re").fullmatch(r"[a-z0-9.\-]+\.[a-z]{2,}", domain):
            raise err(400, "domain looks invalid")
        with db.tx() as c:
            eid = store.find_or_create_employer(c, name=b["name"][:120], domain=domain, hq_country=b.get("country"),
                                                careers_url=b.get("careers_url"), origin="user")
            if b.get("board_kind") in ("greenhouse", "lever", "ashby", "smartrecruiters") and b.get("board_token"):
                store.upsert_source(c, kind=b["board_kind"], locator=b["board_token"].strip()[:80], employer_id=eid,
                                    url=None, market=b.get("country"), note="added by you")
        if b.get("careers_url"):
            _s, _h, _p, norm = validate_url(b["careers_url"])
            db.execute("INSERT INTO fetch_tasks(id, kind, url, employer_id, requested_by, created_at) VALUES(?,?,?,?,?,?)",
                       (random_id("task"), "employer_crawl", norm, eid, "user", clock.now_iso()))
            app.spawn("discovery-tasks", ["tasks"])
        return {"employer_id": eid}

    @R("GET", r"/api/jobs")
    def jobs(sess, m, q, b):
        where, args = ["j.duplicate_of IS NULL"], []
        if q.get("status", "open") != "all":
            where.append("j.status=?")
            args.append(q.get("status", "open"))
        for key, col in [("track", "j.track"), ("eligibility", "j.eligibility"), ("sponsorship", "j.sponsorship")]:
            if q.get(key):
                where.append(f"{col}=?")
                args.append(q[key])
        if q.get("market"):
            mk = q["market"]
            if mk == "WW":
                where.append("j.remote_scope='worldwide'")
            elif mk == "IN":
                where.append("(j.primary_country='IN' OR j.remote_scope='india')")
            else:
                where.append("j.primary_country=?")
                args.append(mk)
        if q.get("q"):
            where.append("(j.title LIKE ? OR e.name LIKE ?)")
            args += [f"%{q['q']}%", f"%{q['q']}%"]
        if q.get("fresh"):
            where.append("j.posted_at >= ?")
            args.append(clock.iso(clock.now() - timedelta(days=int(q["fresh"]))))
        if q.get("exploratory") == "1":
            where.append("j.exploratory=1")
        limit = min(int(q.get("limit", 200)), 1000)
        offset = int(q.get("offset", 0))
        rows = db.all(f"SELECT j.id, j.title, j.track, j.primary_country, j.primary_city, j.remote_scope, j.eligibility, "
                      f"j.sponsorship, j.relocation, j.posted_at, j.status, j.record_state, j.seniority, j.exploratory, "
                      f"j.canonical_url, j.portal_only, j.saved, e.name AS employer, e.id AS employer_id, "
                      f"(SELECT COUNT(*) FROM contact_jobs cj JOIN contacts c ON c.id=cj.contact_id WHERE cj.job_id=j.id) AS contacts "
                      f"FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE {' AND '.join(where)} "
                      f"ORDER BY COALESCE(j.posted_at, j.first_seen_at) DESC LIMIT ? OFFSET ?", args + [limit, offset])
        total = db.scalar(f"SELECT COUNT(*) FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE {' AND '.join(where)}", args)
        return {"rows": rows, "total": total}

    @R("GET", r"/api/jobs/(?P<id>[\w\-]+)")
    def job(sess, m, q, b):
        j = db.one("SELECT j.*, e.name AS employer FROM jobs j JOIN employers e ON e.id=j.employer_id WHERE j.id=?", (m["id"],))
        if not j:
            raise err(404, "not found")
        for k in ("locations", "flags", "languages_required", "eligibility_reasons", "track_scores", "countries"):
            j[k] = jloads(j[k], [])
        j["contacts"] = db.all("SELECT c.id, c.label, c.name, c.title, c.function, c.kind, c.email, c.route_state, cj.relation "
                               "FROM contact_jobs cj JOIN contacts c ON c.id=cj.contact_id WHERE cj.job_id=?", (m["id"],))
        j["duplicates"] = db.all("SELECT id, title, locations FROM jobs WHERE duplicate_of=?", (m["id"],))
        return j

    @R("POST", r"/api/jobs/(?P<id>[\w\-]+)/flag", {"action": ("str", True), "note": "str"})
    def job_flag(sess, m, q, b):
        a = b["action"]
        if a == "save":
            db.execute("UPDATE jobs SET saved=1 WHERE id=?", (m["id"],))
        elif a == "exclude":
            db.execute("UPDATE jobs SET excluded=1 WHERE id=?", (m["id"],))
        elif a == "note":
            db.execute("UPDATE jobs SET user_note=? WHERE id=?", ((b.get("note") or "")[:2000], m["id"]))
        elif a == "applied":
            j = db.one("SELECT * FROM jobs WHERE id=?", (m["id"],))
            db.execute("INSERT OR IGNORE INTO applications(id, job_id, employer_id, submitted_on, confirmed, channel, origin, created_at)"
                       " VALUES(?,?,?,?,?,?,?,?)", (random_id("app"), m["id"], j["employer_id"], clock.today_iso_date(), 1,
                                                    "official application", "manual", clock.now_iso()))
        elif a == "more_like_this":
            j = db.one("SELECT track, primary_country FROM jobs WHERE id=?", (m["id"],))
            return {"filter": {"track": j["track"], "market": j["primary_country"]}}
        else:
            raise err(400, "unknown action")
        db.audit("user", f"job.{a}", "job", m["id"], None)
        return {"ok": True}

    @R("GET", r"/api/application_only")
    def app_only(sess, m, q, b):
        rows = services.application_only(db, limit=int(q.get("limit", 50)))
        return {"rows": [{k: r[k] for k in ("id", "title", "employer_name", "primary_country", "track", "eligibility",
                                            "apply_url", "canonical_url", "posted_at")} | {"score": r["score"]} for r in rows]}

    @R("POST", r"/api/employers/(?P<id>[\w\-]+)/flag", {"action": ("str", True), "reason": "str"})
    def emp_flag(sess, m, q, b):
        a = b["action"]
        reason = (b.get("reason") or "")[:200]
        if a == "exclude":
            db.execute("UPDATE employers SET excluded=1, exclude_reason=? WHERE id=?", (reason or "excluded by you", m["id"]))
            services.suppress(db, "company", m["id"], reason or "excluded by you")
        elif a == "pause":
            db.execute("INSERT INTO company_pauses(employer_id, reason, created_at) VALUES(?,?,?) ON CONFLICT(employer_id) DO NOTHING",
                       (m["id"], reason or "paused by you", clock.now_iso()))
        elif a == "unpause":
            db.execute("DELETE FROM company_pauses WHERE employer_id=?", (m["id"],))
        else:
            raise err(400, "unknown action")
        db.audit("user", f"employer.{a}", "employer", m["id"], {"reason": reason})
        return {"ok": True}

    # ----------------------------------------------------------------------------- people
    @R("GET", r"/api/people")
    def people(sess, m, q, b):
        where, args = ["1=1"], []
        for key, col in [("state", "c.route_state"), ("function", "c.function"), ("kind", "c.kind"), ("status", "c.status")]:
            if q.get(key):
                where.append(f"{col}=?")
                args.append(q[key])
        if q.get("country"):
            where.append("c.country=?")
            args.append(q["country"])
        if q.get("q"):
            where.append("(c.name LIKE ? OR c.label LIKE ? OR e.name LIKE ? OR c.title LIKE ?)")
            args += [f"%{q['q']}%"] * 4
        if q.get("track"):
            where.append("EXISTS (SELECT 1 FROM contact_jobs cj JOIN jobs j ON j.id=cj.job_id WHERE cj.contact_id=c.id AND j.track=?)")
            args.append(q["track"])
        limit = min(int(q.get("limit", 200)), 1000)
        offset = int(q.get("offset", 0))
        rows = db.all(f"SELECT c.id, c.kind, c.name, c.label, c.title, c.function, c.country, c.email, c.route_state, "
                      f"c.permitted_purpose, c.status, c.last_contacted_at, c.possible_duplicate_of, c.manual_route_url, "
                      f"c.purpose_approved, e.name AS employer, e.id AS employer_id, "
                      f"(SELECT COUNT(*) FROM contact_jobs cj WHERE cj.contact_id=c.id) AS jobs FROM contacts c "
                      f"JOIN employers e ON e.id=c.employer_id WHERE {' AND '.join(where)} "
                      f"ORDER BY CASE c.route_state WHEN 'published' THEN 0 WHEN 'confirmed' THEN 1 WHEN 'needs_review' THEN 2 "
                      f"WHEN 'no_email' THEN 3 ELSE 4 END, c.updated_at DESC LIMIT ? OFFSET ?", args + [limit, offset])
        total = db.scalar(f"SELECT COUNT(*) FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE {' AND '.join(where)}", args)
        counts = {r["route_state"]: r["n"] for r in db.all("SELECT route_state, COUNT(*) AS n FROM contacts GROUP BY 1")}
        return {"rows": rows, "total": total, "counts": counts}

    @R("GET", r"/api/people/(?P<id>[\w\-]+)")
    def person(sess, m, q, b):
        c = db.one("SELECT c.*, e.name AS employer, e.official_domain FROM contacts c JOIN employers e ON e.id=c.employer_id WHERE c.id=?",
                   (m["id"],))
        if not c:
            raise err(404, "not found")
        for k in ("route_reasons", "missing_evidence", "confidence_reasons"):
            c[k] = jloads(c[k], [])
        rows = db.all("SELECT id, address, source_url, retrieved_at, method, excerpt, context_purpose, seal_alg, seal_key_id, job_id "
                      "FROM evidence WHERE address_key=? ORDER BY retrieved_at", (c.get("email_key") or "-",))
        grouped: dict = {}
        for ev in rows:
            key = (ev["source_url"], ev["excerpt"])
            if key in grouped:
                grouped[key]["postings"] += 1
                continue
            ev["postings"] = 1
            ev["is_current"] = ev["id"] == c.get("email_evidence_id")
            grouped[key] = ev
        c["evidence"] = sorted(grouped.values(), key=lambda e: (not e["is_current"], e["retrieved_at"]))
        for ev in c["evidence"]:
            ev["checks"] = db.all("SELECT checked_at, present, source_status, note FROM evidence_checks WHERE evidence_id=? "
                                  "ORDER BY id DESC LIMIT 5", (ev["id"],))
            ev["sealed_by"] = "discovery service (Ed25519)"
        c["jobs"] = db.all("SELECT j.id, j.title, j.status, j.track, j.eligibility, cj.relation FROM contact_jobs cj JOIN jobs j "
                           "ON j.id=cj.job_id WHERE cj.contact_id=?", (m["id"],))
        c["timeline"] = services.conversations(db, m["id"])
        detail = services.person_detail(db, m["id"])
        for k in ("sources", "candidates", "best_route", "address_label", "relevance_breakdown", "fields", "remote_label",
                  "remote_label_basis", "team_locations", "careers_url", "hq_country"):
            c[k] = detail.get(k)
        c["suppressed"] = bool(c.get("email") and db.one("SELECT 1 AS x FROM suppressions WHERE kind='address' AND value=?",
                                                         (c["email_key"],)))
        return c

    @R("POST", r"/api/people/(?P<id>[\w\-]+)/action", {"action": ("str", True), "note": "str", "kind": "str",
                                                      "return_date": "str", "job_id": "str"})
    def person_action(sess, m, q, b):
        a = b["action"]
        c = db.one("SELECT * FROM contacts WHERE id=?", (m["id"],))
        if not c:
            raise err(404, "not found")
        if a == "approve_purpose":
            if c["route_state"] != "confirmed":
                raise err(400, "only confirmed professional contacts need a purpose decision")
            db.execute("UPDATE contacts SET purpose_approved=1, updated_at=? WHERE id=?", (clock.now_iso(), m["id"]))
        elif a == "revoke_purpose":
            db.execute("UPDATE contacts SET purpose_approved=0, updated_at=? WHERE id=?", (clock.now_iso(), m["id"]))
        elif a == "mark_contacted":
            db.execute("UPDATE contacts SET last_contacted_at=?, updated_at=? WHERE id=?", (clock.now_iso(), clock.now_iso(), m["id"]))
            db.execute("INSERT INTO events(at, contact_id, employer_id, kind, detail, source) VALUES(?,?,?,?,?,?)",
                       (clock.now_iso(), m["id"], c["employer_id"], "contacted_elsewhere", b.get("note") or "", "manual"))
        elif a == "suppress":
            if not c.get("email"):
                raise err(400, "no address to suppress")
            services.suppress(db, "address", c["email"], b.get("note") or "suppressed by you")
            db.execute("UPDATE contacts SET status='do_not_contact' WHERE id=?", (m["id"],))
        elif a == "outcome":
            return services.record_outcome(db, m["id"], b.get("kind") or "", b.get("note") or "", b.get("return_date"),
                                           b.get("job_id"))
        elif a == "draft":
            return services.generate_draft(db, m["id"], b.get("job_id"))
        elif a == "follow_up":
            return services.follow_up_draft(db, m["id"])
        else:
            raise err(400, "unknown action")
        db.audit("user", f"contact.{a}", "contact", m["id"], None)
        return {"ok": True}

    # ----------------------------------------------------------------------------- find people (v2 default)
    @R("GET", r"/api/find/options")
    def find_options(sess, m, q, b):
        from ..connectors import status_all
        from ..data.roles_seed import CONTACT_TYPES, FIELDS, SELECTABLE_TYPES

        markets = db.all("SELECT code, name, tier, enabled FROM markets WHERE code<>'WW' ORDER BY tier, name")
        return {"fields": [{"id": k, "label": v["label"]} for k, v in FIELDS.items()],
                "roles": services.roles_catalogue(db), "contact_types": [{"id": t, "label": CONTACT_TYPES[t][0],
                                                                         "audience": CONTACT_TYPES[t][1]} for t in SELECTABLE_TYPES],
                "views": [{"id": "india", "label": "India"}, {"id": "overseas", "label": "Overseas (relocation)"},
                          {"id": "remote", "label": "Remote from India"}],
                "countries": [{"code": mk["code"], "name": mk["name"], "tier": mk["tier"], "enabled": mk["enabled"]}
                              for mk in markets],
                "all_countries": [{"code": c, "name": geo.country_name(c)} for c in sorted(geo.COUNTRIES)],
                "connectors": status_all(db), "lists": services.company_lists(db),
                "job_search_enabled": bool((db.get_setting("job_search") or {}).get("enabled")),
                "allow_provider_reported": bool(db.get_setting("allow_provider_reported"))}

    @R("POST", r"/api/find/run", {"fields": "list[str]", "roles": "list[str]", "countries": "list[str]", "views": "list[str]",
                                  "contact_types": "list[str]", "sources": "list[str]", "include_jobs": "bool",
                                  "domains": "list[str]", "list_id": "str", "employer_ids": "list[str]",
                                  "directory_urls": "list[str]", "force": "bool", "caps": "dict", "max_companies": "int",
                                  "name": "str"})
    def find_run(sess, m, q, b):
        from ..people.search import PeopleSearch, SearchError

        if b.get("include_jobs") and not (db.get_setting("job_search") or {}).get("enabled"):
            raise err(400, "Job search is off; turn it on first or leave 'also search job listings' unticked")
        running = app.child_status("find")
        if running.get("running"):
            raise err(409, "a people search is already running; pause it or wait")
        try:
            _sid, rid = PeopleSearch(db, keys).create(b)
        except SearchError as exc:
            raise err(400, str(exc))
        out = app.spawn("find", ["find", "--run-id", rid])
        return {"run_id": rid, **out, "note": "The search runs in the discovery process. Nothing is drafted or sent."}

    @R("POST", r"/api/find/pause", {"run_id": ("str", True)})
    def find_pause(sess, m, q, b):
        db.execute("UPDATE runs SET pause_requested=1 WHERE id=? AND kind='people'", (b["run_id"],))
        return {"pause_requested": True, "note": "Tasks already fetching finish; the rest wait for resume."}

    @R("POST", r"/api/find/resume", {"run_id": ("str", True)})
    def find_resume(sess, m, q, b):
        run = db.one("SELECT status FROM runs WHERE id=? AND kind='people'", (b["run_id"],))
        if not run:
            raise err(404, "unknown people search")
        db.execute("UPDATE runs SET pause_requested=0 WHERE id=?", (b["run_id"],))
        db.execute("UPDATE search_tasks SET state='queued' WHERE run_id=? AND state='running'", (b["run_id"],))
        return app.spawn("find", ["find", "--resume", b["run_id"]])

    @R("GET", r"/api/find/summary")
    def find_summary(sess, m, q, b):
        out = services.find_summary(db, q.get("run_id"))
        out["child"] = app.child_status("find")
        return out

    @R("GET", r"/api/find/people")
    def find_people(sess, m, q, b):
        return services.people_rows(db, q)

    @R("POST", r"/api/find/draft", {"contact_ids": ("list[str]", True), "view": "str", "role_id": "str"})
    def find_draft(sess, m, q, b):
        if not b["contact_ids"] or len(b["contact_ids"]) > 300:
            raise err(400, "select between 1 and 300 people")
        if b.get("view") not in (None, "india", "overseas", "remote"):
            raise err(400, "unknown view")
        made = services.prepare_review_drafts(db, max_new=len(b["contact_ids"]), contact_ids=b["contact_ids"],
                                              view=b.get("view"), role_ids=[b["role_id"]] if b.get("role_id") else None)
        return {"created": made, "note": "Drafts are in Review & schedule. Nothing was frozen, approved or sent."}

    @R("GET", r"/api/remote")
    def remote(sess, m, q, b):
        return services.remote_rows(db, q)

    @R("POST", r"/api/employers/(?P<id>[\w\-]+)/remote_label", {"label": "str", "reason": "str"})
    def remote_label(sess, m, q, b):
        return services.set_remote_override(db, m["id"], b.get("label") or None, b.get("reason") or "")

    @R("POST", r"/api/companies/bulk", {"text": ("str", True), "list_name": "str", "country": "str"})
    def companies_bulk(sess, m, q, b):
        cc = (b.get("country") or "").upper() or None
        if cc and cc not in geo.COUNTRIES:
            raise err(400, "unknown country code")
        return services.add_companies(db, b["text"], b.get("list_name"), cc)

    @R("GET", r"/api/lists")
    def lists(sess, m, q, b):
        return {"rows": services.company_lists(db)}

    @R("POST", r"/api/people/import", {"filename": ("str", True), "data_b64": ("str", True), "source": "str"})
    def people_import(sess, m, q, b):
        raw = base64.b64decode(b["data_b64"], validate=True)
        return portability.import_people_csv(db, raw, b["filename"], b.get("source") or "csv")

    @R("GET", r"/api/connectors")
    def connectors(sess, m, q, b):
        from ..connectors import status_all

        return {"rows": status_all(db), "spending_limit_usd": db.get_setting("spending_limit_usd") or 0}

    @R("POST", r"/api/roles", {"title": ("str", True), "field": "str", "skills": "list[str]"})
    def add_role(sess, m, q, b):
        return services.add_custom_role(db, b["title"], b.get("field") or "software", b.get("skills"))

    # ----------------------------------------------------------------------------- drafts / review
    @R("GET", r"/api/drafts")
    def drafts(sess, m, q, b):
        state = q.get("state", "review")
        rows = db.all("SELECT d.id, d.subject, d.state, d.purpose, d.score, d.quality, d.updated_at, d.version, d.view, d.style, "
                      "d.subject_style, d.mode, json_extract(d.target_role, '$.title') AS role, "
                      "json_extract(d.target_role, '$.field') AS track, c.label AS contact, c.name, c.contact_type, "
                      "e.name AS employer, e.remote_label, j.title AS job_title FROM drafts d JOIN contacts c ON c.id=d.contact_id "
                      "JOIN employers e ON e.id=d.employer_id LEFT JOIN jobs j ON j.id=d.job_id WHERE d.state=? "
                      "ORDER BY d.score DESC LIMIT 500", (state,))
        for r in rows:
            qd = jloads(r["quality"], {})
            r["blocks"] = sum(1 for i in qd.get("issues", []) if i["severity"] == "block")
            r["warns"] = sum(1 for i in qd.get("issues", []) if i["severity"] == "warn")
            r.pop("quality")
        return {"rows": rows}

    @R("POST", r"/api/drafts/prepare", {"max": "int", "mode": "str"})
    def prepare(sess, m, q, b):
        mode = b.get("mode") or "people"
        if mode not in ("people", "job"):
            raise err(400, "mode must be people or job")
        return {"created": services.prepare_review_drafts(db, max_new=min(int(b.get("max") or 60), 300), mode=mode)}

    @R("GET", r"/api/drafts/(?P<id>[\w\-]+)")
    def draft(sess, m, q, b):
        return services.get_draft(db, m["id"])

    @R("POST", r"/api/drafts/(?P<id>[\w\-]+)/edit", {"subject": ("str", True), "body": ("str", True),
                                                    "attachment_resume_id": "str"})
    def draft_edit(sess, m, q, b):
        return services.edit_draft(db, m["id"], subject=b["subject"], body=b["body"],
                                   attachment_resume_id=b.get("attachment_resume_id"))

    @R("POST", r"/api/drafts/(?P<id>[\w\-]+)/regenerate", {"variant": "str", "style": "str", "role_id": "str",
                                                          "view": "str", "subject_index": "int", "include_resume": "bool"})
    def draft_regen(sess, m, q, b):
        d = db.one("SELECT * FROM drafts WHERE id=?", (m["id"],))
        if not d:
            raise err(404, "not found")
        variant = b.get("variant")
        if variant not in (None, "standard", "alternative", "no_resume"):
            raise err(400, "unknown variant")
        if b.get("style") not in (None, "recruiter", "manager", "peer", "remote", "inbox"):
            raise err(400, "unknown style")
        if b.get("view") not in (None, "india", "overseas", "remote"):
            raise err(400, "unknown view")
        if d["purpose"] == "follow_up":
            raise err(400, "follow-ups are written once; edit the text instead")
        return services.generate_draft(db, d["contact_id"], d["job_id"], variant=variant, style=b.get("style"),
                                       role_id=b.get("role_id"), view=b.get("view"), subject_index=b.get("subject_index"),
                                       include_resume=b.get("include_resume"))

    @R("POST", r"/api/drafts/(?P<id>[\w\-]+)/subject", {"index": ("int", True)})
    def draft_subject(sess, m, q, b):
        return services.choose_subject(db, m["id"], b["index"])

    @R("POST", r"/api/drafts/(?P<id>[\w\-]+)/reject", {})
    def draft_reject(sess, m, q, b):
        services.reject_draft(db, m["id"])
        return {"ok": True}

    @R("GET", r"/api/review")
    def review(sess, m, q, b):
        return services.review_queue(db)

    @R("POST", r"/api/schedule/preview", {"draft_ids": ("list[str]", True), "mode": ("str", True), "overrides": "dict"})
    def schedule_preview(sess, m, q, b):
        p = batches.plan(db, keys, b["draft_ids"], b["mode"], b.get("overrides"))
        utz = db.get_setting("user_timezone")
        return {"mode": p["mode"], "sender_account": p["sender_account"], "per_day": p["per_day"], "limits": p["limits"],
                "excluded": p["excluded"],
                "included": [{"draft_id": i["draft_id"], "to": i["ctx"]["contact"]["email"],
                              "contact": i["ctx"]["contact"].get("name") or i["ctx"]["contact"]["label"],
                              "employer": i["ctx"]["employer"]["name"], **i["slot"].as_dict(utz)} for i in p["included"]]}

    @R("POST", r"/api/batches/freeze", {"draft_ids": ("list[str]", True), "mode": ("str", True), "overrides": "dict"})
    def freeze(sess, m, q, b):
        return batches.freeze(db, keys, app.ctx.paths, b["draft_ids"], b["mode"], b.get("overrides"))

    @R("GET", r"/api/batches")
    def batch_list(sess, m, q, b):
        rows = db.all("SELECT id, mode, state, item_count, created_at, approved_at, approve_by, cancelled_at FROM batches "
                      "ORDER BY created_at DESC LIMIT 50")
        for r in rows:
            r["counts"] = {x["state"]: x["n"] for x in db.all("SELECT state, COUNT(*) AS n FROM batch_items WHERE batch_id=? GROUP BY state", (r["id"],))}
        return {"rows": rows}

    @R("GET", r"/api/batches/(?P<id>[\w\-]+)")
    def batch_view(sess, m, q, b):
        return batches.view(db, m["id"])

    @R("POST", r"/api/batches/(?P<id>[\w\-]+)/approve", {"freeze_digest": ("str", True), "confirm_count": ("int", True)})
    def batch_approve(sess, m, q, b):
        return batches.approve(db, keys, m["id"], b["freeze_digest"], b["confirm_count"])

    @R("POST", r"/api/batches/(?P<id>[\w\-]+)/cancel", {"reason": "str"})
    def batch_cancel(sess, m, q, b):
        return {"cancelled_items": batches.cancel_batch(db, m["id"], b.get("reason") or "cancelled by you")}

    @R("POST", r"/api/items/(?P<id>[\w\-]+)/cancel", {"reason": "str"})
    def item_cancel(sess, m, q, b):
        return {"cancelled": batches.cancel_item(db, m["id"], b.get("reason") or "cancelled by you")}

    @R("POST", r"/api/items/(?P<id>[\w\-]+)/reconcile", {"found_in_sent": ("bool", True)})
    def item_reconcile(sess, m, q, b):
        return services.reconcile(db, m["id"], b["found_in_sent"])

    # ----------------------------------------------------------------------------- controls
    @R("POST", r"/api/controls/pause", {"on": ("bool", True), "reason": "str"})
    def pause_all(sess, m, q, b):
        db.set_control("pause_all", "1" if b["on"] else "0", (b.get("reason") or ("paused by you" if b["on"] else "resumed by you"))[:200], "user")
        return {"paused": b["on"], "note": "A message already handed to Gmail cannot be recalled by this control."}

    @R("POST", r"/api/controls/live_mode", {"on": ("bool", True)})
    def live_mode(sess, m, q, b):
        if b["on"]:
            problems = []
            if not (db.get_control("gmail_account") or {}).get("value"):
                problems.append("connect Gmail first (Settings → Connection)")
            if not db.get_setting("caps_confirmed"):
                problems.append("confirm your daily and hourly ceilings")
            if not db.get_setting("profile_confirmed_at"):
                problems.append("confirm your profile facts")
            if not db.one("SELECT 1 AS x FROM policy_checks WHERE region='GMAIL' AND user_confirmed_at IS NOT NULL"):
                problems.append("read and confirm the Gmail policy notes (Settings → Rules)")
            if problems:
                raise err(400, "Live mode needs: " + "; ".join(problems))
        db.set_control("live_mode", "1" if b["on"] else "0", "set by you", "user")
        return {"live_mode": b["on"], "note": "Existing simulation approvals stay simulations. Live sending needs a new live batch."}

    @R("POST", r"/api/sender/(?P<action>start|stop|start_live)", {})
    def sender_ctl(sess, m, q, b):
        a = m["action"]
        if a == "stop":
            return {"stopped": app.stop_child("sender")}
        args = ["sender", "run", "--interval", "15"] + (["--live"] if a == "start_live" else [])
        if a == "start_live" and (db.get_control("live_mode") or {}).get("value") != "1":
            raise err(400, "turn on live mode first")
        app.stop_child("sender")
        return app.spawn("sender", args)

    @R("POST", r"/api/gmail/(?P<action>connect|disconnect|revoke)", {})
    def gmail(sess, m, q, b):
        a = m["action"]
        if a == "connect":
            client = app.ctx.paths.secrets / "google_oauth_client.json"
            if not client.exists():
                raise err(400, f"Place your Desktop OAuth client JSON at {client} (see docs/GMAIL_SETUP.md), then try again.")
            return app.spawn("gmail-connect", ["sender", "connect"])
        app.stop_child("sender")
        return app.spawn(f"gmail-{a}", ["sender", a])

    @R("GET", r"/api/gmail/status")
    def gmail_status(sess, m, q, b):
        acct = db.get_control("gmail_account")
        return {"account": (acct or {}).get("value") or None, "detail": (acct or {}).get("reason"),
                "scopes": jloads((db.get_control("gmail_scopes") or {}).get("value"), []),
                "secure_store": secure_store_available(), "connect": app.child_status("gmail-connect"),
                "live_mode": (db.get_control("live_mode") or {}).get("value") == "1",
                "explain": ["ReachDesk asks only for gmail.send plus your basic identity (openid, email) to show and bind the account.",
                            "Google's send permission does not limit recipients; ReachDesk's sender enforces the approved address.",
                            "A stolen token or compromised device is outside that guarantee: disconnect or revoke at any time."]}

    # ----------------------------------------------------------------------------- conversations / results
    @R("GET", r"/api/inbox_check")
    def inbox(sess, m, q, b):
        return {"rows": services.inbox_check(db),
                "unknown": db.all("SELECT id, to_addr, contact_name, employer_name, subject, scheduled_utc, state_reason FROM batch_items "
                                  "WHERE state='unknown_check_sent'"),
                "missed": db.all("SELECT id, to_addr, contact_name, employer_name, subject, window_end_utc FROM batch_items "
                                 "WHERE state='missed_needs_review' ORDER BY updated_at DESC LIMIT 50"),
                "note": "Send-only Gmail access cannot read your inbox. Use the search links and record what happened."}

    @R("GET", r"/api/conversations/(?P<id>[\w\-]+)")
    def conv(sess, m, q, b):
        return services.conversations(db, m["id"])

    @R("GET", r"/api/results")
    def res(sess, m, q, b):
        return services.results(db)

    # ----------------------------------------------------------------------------- settings
    @R("GET", r"/api/settings")
    def settings(sess, m, q, b):
        return {"settings": db.all_settings(), "facts": services.facts(db), "voice": services.voice(db),
                "markets": db.all("SELECT * FROM markets ORDER BY tier, code"),
                "suppressions": db.all("SELECT id, kind, display, reason, source, created_at FROM suppressions ORDER BY created_at DESC"),
                "policies": [{**p, "sources": jloads(p["sources"], [])} for p in db.all("SELECT * FROM policy_checks ORDER BY region")],
                "resumes": db.all("SELECT id, label, track, filename, sha256, size, previewed_at, created_at FROM resumes"),
                "candidates": db.all("SELECT * FROM fact_candidates WHERE state='pending' ORDER BY created_at DESC LIMIT 100"),
                "secure_store": secure_store_available(), "home": str(app.ctx.paths.home),
                "imports": db.all("SELECT id, kind, filename, created_at, summary, undone_at FROM import_log ORDER BY created_at DESC LIMIT 20")}

    @R("POST", r"/api/settings", {"key": ("str", True), "value": ("any", True)})
    def set_setting(sess, m, q, b):
        k, v = b["key"], b["value"]
        if k not in SETTINGS_EDITABLE:
            raise err(400, "setting not editable")
        typ = SETTINGS_EDITABLE[k]
        if typ is int and (not isinstance(v, int) or isinstance(v, bool) or v < 0 or v > 100000):
            raise err(400, "expected a non-negative integer")
        if typ is bool and not isinstance(v, bool):
            raise err(400, "expected true/false")
        if typ is dict and not isinstance(v, dict):
            raise err(400, "expected an object")
        if typ is str and (not isinstance(v, str) or len(v) > 200):
            raise err(400, "expected short text")
        if typ is list and (not isinstance(v, list) or len(v) > 20 or not all(isinstance(x, str) and len(x) < 20 for x in v)):
            raise err(400, "expected a short list of text")
        if k == "daily_cap" and v > 200:
            raise err(400, "daily ceiling above 200 is not allowed")
        if k == "hourly_cap" and v > 30:
            raise err(400, "hourly ceiling above 30 is not allowed")
        if k == "user_timezone":
            from zoneinfo import ZoneInfo
            ZoneInfo(v)
        if k in MERGED_SETTINGS:
            from ..config import merged_setting

            cur = merged_setting(db, k)
            for kk, vv in v.items():
                cur[kk] = {**cur[kk], **vv} if isinstance(vv, dict) and isinstance(cur.get(kk), dict) else vv
            v = cur
            if k == "enrichment":
                h = v.get("hunter", {})
                if h.get("enabled") and float(h.get("budget_credits") or 0) <= 0:
                    raise err(400, "set a hard credit budget above zero before enabling; nothing is bought for you")
            if k == "connectors":
                for cid in ("apollo_search", "apollo_enrich", "snov"):
                    c = v.get(cid, {})
                    if c.get("enabled") and float(c.get("budget_requests", c.get("budget_credits")) or 0) <= 0:
                        raise err(400, f"set a budget above zero before enabling {cid}; nothing is bought for you")
        if k == "person_weights" and (set(v) - {"role", "team", "market", "evidence", "route"} or
                                      any(not isinstance(x, int) or x < 0 for x in v.values())):
            raise err(400, "person weights are role, team, market, evidence and route (non-negative integers)")
        db.set_setting(k, v)
        return {"ok": True, "key": k}

    @R("POST", r"/api/profile/confirm", {})
    def profile_confirm(sess, m, q, b):
        db.set_setting("profile_confirmed_at", clock.now_iso())
        return {"ok": True}

    @R("POST", r"/api/facts/(?P<id>[\w\-]+)", {"claim": "str", "evidence": "str", "may_appear": "bool", "status": "str",
                                             "label": "str", "keywords": "list[str]", "tracks": "list[str]", "context": "str",
                                             "depth": "str"})
    def fact_update(sess, m, q, b):
        return services.update_fact(db, m["id"], b)

    @R("POST", r"/api/facts_add", {"label": ("str", True), "claim": ("str", True), "category": "str",
                                   "tracks": "list[str]", "keywords": "list[str]", "evidence": "str", "may_appear": "bool"})
    def fact_add(sess, m, q, b):
        return {"id": services.add_fact(db, b["label"], b["claim"], b.get("category") or "work", b.get("tracks"),
                                        b.get("keywords"), b.get("evidence") or "", bool(b.get("may_appear")))}

    @R("POST", r"/api/candidates/(?P<id>[\w\-]+)", {"action": ("str", True)})
    def candidate(sess, m, q, b):
        c = db.one("SELECT * FROM fact_candidates WHERE id=?", (m["id"],))
        if not c:
            raise err(404, "not found")
        if b["action"] == "accept":
            fid = services.add_fact(db, "From résumé", c["claim"], "work", evidence=f"Imported from {c['source']}; you accepted it",
                                    may_appear=False)
            db.execute("UPDATE fact_candidates SET state='accepted' WHERE id=?", (m["id"],))
            return {"fact_id": fid, "note": "Added with 'May appear in emails' OFF. Switch it on after checking."}
        db.execute("UPDATE fact_candidates SET state='rejected' WHERE id=?", (m["id"],))
        return {"ok": True}

    @R("POST", r"/api/voice", {"samples": "list[str]", "profile": "dict", "preset": "str"})
    def voice_set(sess, m, q, b):
        from ..drafting.voice import infer_voice
        from ..data.profile_seed import VOICE_PRESETS
        cur = services.voice(db)
        if b.get("preset"):
            if b["preset"] not in VOICE_PRESETS:
                raise err(400, "unknown preset")
            cur = dict(VOICE_PRESETS[b["preset"]])
        if b.get("samples"):
            cur = {**cur, **infer_voice(b["samples"][:5])}
        if b.get("profile"):
            allowed = set(cur.keys())
            for k, v in b["profile"].items():
                if k in allowed and isinstance(v, (str, bool, int, list)):
                    cur[k] = v
        db.execute("UPDATE voice_profile SET data=?, updated_at=? WHERE id=1", (jdumps(cur), clock.now_iso()))
        return {"voice": cur}

    @R("POST", r"/api/suppressions", {"kind": ("str", True), "value": ("str", True), "reason": "str"})
    def add_suppression(sess, m, q, b):
        services.suppress(db, b["kind"], b["value"], b.get("reason") or "added by you")
        return {"ok": True}

    @R("POST", r"/api/markets/(?P<code>[A-Z]{2})", {"enabled": "bool", "cities": "list[str]", "local_terms": "list[str]"})
    def market_update(sess, m, q, b):
        code = m["code"]
        if not db.one("SELECT 1 AS x FROM markets WHERE code=?", (code,)):
            if code not in geo.COUNTRIES:
                raise err(400, "unknown country code")
            db.execute("INSERT INTO markets(code, name, tier, enabled, cities, local_terms) VALUES(?,?,?,?,?,?)",
                       (code, geo.country_name(code), 3, 1, "[]", "[]"))
        if "enabled" in b:
            db.execute("UPDATE markets SET enabled=? WHERE code=?", (1 if b["enabled"] else 0, code))
        if "cities" in b:
            db.execute("UPDATE markets SET cities=? WHERE code=?", (jdumps(b["cities"][:20]), code))
        if "local_terms" in b:
            db.execute("UPDATE markets SET local_terms=? WHERE code=?", (jdumps(b["local_terms"][:20]), code))
        return {"ok": True}

    @R("POST", r"/api/policies/(?P<region>[A-Z_]+)/confirm", {"confirmed": ("bool", True)})
    def policy_confirm(sess, m, q, b):
        db.execute("UPDATE policy_checks SET user_confirmed_at=? WHERE region=?",
                   (clock.now_iso() if b["confirmed"] else None, m["region"]))
        db.audit("user", "policy.confirm", "policy", m["region"], {"confirmed": b["confirmed"]})
        return {"ok": True}

    # ----------------------------------------------------------------------------- files: resumes, imports, backups
    @R("POST", r"/api/resumes", {"filename": ("str", True), "data_b64": ("str", True), "label": "str", "track": "str"})
    def resume_add(sess, m, q, b):
        raw = base64.b64decode(b["data_b64"], validate=True)
        r = portability.store_resume(db, app.ctx.paths.resumes, raw, b["filename"], b.get("label") or b["filename"], b.get("track"))
        return {"resume": {k: r[k] for k in ("id", "label", "filename", "sha256", "size")}}

    @R("POST", r"/api/resumes/(?P<id>[\w\-]+)/previewed", {})
    def resume_previewed(sess, m, q, b):
        db.execute("UPDATE resumes SET previewed_at=? WHERE id=?", (clock.now_iso(), m["id"]))
        return {"ok": True}

    @R("GET", r"/api/resumes/(?P<id>[\w\-]+)/text")
    def resume_text(sess, m, q, b):
        r = db.one("SELECT * FROM resumes WHERE id=?", (m["id"],))
        if not r:
            raise err(404, "not found")
        try:
            text = portability.extract_resume_text(Path(r["stored_path"]).read_bytes(), r["filename"])
        except ValueError as exc:
            text = f"(Preview unavailable: {exc}. File: {r['filename']}, {r['size']} bytes, sha256 {r['sha256'][:16]}…)"
        return {"text": text[:20000], "sha256": r["sha256"], "size": r["size"]}

    @R("POST", r"/api/resume_import", {"filename": ("str", True), "data_b64": "str", "text": "str"})
    def resume_import(sess, m, q, b):
        if b.get("text"):
            text = b["text"]
        else:
            text = portability.extract_resume_text(base64.b64decode(b.get("data_b64") or "", validate=True), b["filename"])
        return portability.resume_candidates(db, text, b["filename"][:80])

    @R("POST", r"/api/import/inspect", {"filename": ("str", True), "data_b64": ("str", True)})
    def import_inspect(sess, m, q, b):
        return portability.inspect_import(base64.b64decode(b["data_b64"], validate=True), b["filename"])

    @R("POST", r"/api/import/apply", {"filename": ("str", True), "data_b64": ("str", True), "mapping": "dict"})
    def import_apply(sess, m, q, b):
        return portability.apply_import(db, base64.b64decode(b["data_b64"], validate=True), b["filename"], b.get("mapping") or {},
                                        app.ctx.paths.backups)

    @R("POST", r"/api/import/(?P<id>[\w\-]+)/undo", {})
    def import_undo(sess, m, q, b):
        return portability.undo_import(db, m["id"])

    @R("POST", r"/api/backup", {"redacted": "bool"})
    def backup(sess, m, q, b):
        stamp = clock.now().strftime("%Y%m%d-%H%M%S")
        if b.get("redacted"):
            return portability.redacted_export(db, app.ctx.paths.exports / f"reachdesk-redacted-{stamp}.json")
        return portability.export_backup(db, app.ctx.paths.backups / f"reachdesk-backup-{stamp}.json")

    @R("POST", r"/api/restore/preview", {"data_b64": ("str", True)})
    def restore_preview(sess, m, q, b):
        tmp = app.ctx.paths.runtime / f"restore-{random_id('r')}.json"
        tmp.write_bytes(base64.b64decode(b["data_b64"], validate=True))
        out = portability.preview_restore(db, tmp)
        out["token"] = tmp.name
        return out

    @R("POST", r"/api/restore/apply", {"token": ("str", True)})
    def restore_apply(sess, m, q, b):
        tmp = app.ctx.paths.runtime / Path(b["token"]).name
        if not tmp.exists() or not tmp.name.startswith("restore-"):
            raise err(400, "preview first")
        return portability.restore(db, tmp, app.ctx.paths.backups)

    @R("GET", r"/api/export/(?P<table>jobs|contacts|employers|results)\.csv")
    def export_csv(sess, m, q, b):
        return ("__download__", f"reachdesk-{m['table']}.csv", "text/csv; charset=utf-8",
                portability.export_csv(db, m["table"], redact=q.get("redact") == "1"))

    @R("GET", r"/api/audit")
    def audit(sess, m, q, b):
        return {"rows": db.all("SELECT * FROM audit ORDER BY id DESC LIMIT ?", (min(int(q.get("limit", 200)), 2000),))}

    @R("POST", r"/api/privacy/purge", {"what": ("str", True)})
    def purge(sess, m, q, b):
        what = b["what"]
        if what == "closed_jobs":
            days = int(db.get_setting("retention_days").get("closed_jobs", 180))
            cutoff = clock.iso(clock.now() - timedelta(days=days))
            n = db.execute("DELETE FROM jobs WHERE status='closed' AND last_changed_at < ? AND id NOT IN (SELECT job_id FROM batch_items "
                           "WHERE job_id IS NOT NULL)", (cutoff,))
        elif what == "inactive_contacts":
            days = int(db.get_setting("retention_days").get("inactive_contacts", 365))
            cutoff = clock.iso(clock.now() - timedelta(days=days))
            ids = [r["id"] for r in db.all("SELECT id FROM contacts WHERE updated_at < ? AND last_contacted_at IS NULL "
                                           "AND id NOT IN (SELECT contact_id FROM batch_items)", (cutoff,))]
            for cid in ids:
                db.execute("DELETE FROM contacts WHERE id=?", (cid,))
            n = len(ids)
        else:
            raise err(400, "unknown purge")
        db.audit("user", "privacy.purge", None, None, {"what": what, "rows": n})
        return {"deleted": n, "note": "Suppression records are kept so deleted people are not contacted again."}


def background_loop(app) -> None:
    """Desktop app only (cloud mode runs the same tick from a systemd timer and a separate discovery service).

    Every minute: turn due saved searches into queued runs (schedules.tick), start the oldest queued people search
    when none is running, and give runs whose process died back to the queue. Vacancy feeds refresh only if job
    search is on and auto_refresh_hours is set: Find people never depends on job search."""
    from ..cloud import schedules
    from ..util.logs import log

    while True:
        try:
            schedules.tick(app.db)
            if not app.child_status("find").get("running"):
                nxt = app.db.one("SELECT id FROM runs WHERE kind='people' AND status='queued' AND pause_requested=0 "
                                 "AND cancel_requested=0 AND schedule_id IS NOT NULL ORDER BY queued_at LIMIT 1")
                if nxt:
                    app.spawn("find", ["find", "--run-id", nxt["id"]])
            hours = float((app.db.get_setting("discovery") or {}).get("auto_refresh_hours") or 0)
            if hours > 0 and (app.db.get_setting("job_search") or {}).get("enabled"):
                last = app.db.one("SELECT started_at FROM runs WHERE kind='refresh' ORDER BY started_at DESC LIMIT 1")
                due = not last or clock.now() - clock.parse_iso(last["started_at"]) > timedelta(hours=hours)
                if due and not app.child_status("discovery").get("running"):
                    app.spawn("discovery", ["discover", "--tasks"])
        except Exception as exc:  # pragma: no cover - the loop must keep running
            log.error("background loop: %s", exc)
        time.sleep(60)
