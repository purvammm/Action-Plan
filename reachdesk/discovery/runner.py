"""Discovery worker. Runs as its own process and is the only holder of the discovery sealing key.

Incremental and resumable: each run records per-source status; pause stops between sources; resume continues with
pending sources. Temporary failures never close jobs; they go to a retry queue with exponential backoff.
"""
from __future__ import annotations

import concurrent.futures as cf
import os
import re
import time
from datetime import timedelta

from .. import config
from ..data import geo
from ..db import Database
from ..net.fetch import BlockedDestination, FetchError, HostPacer, SafeFetcher
from ..net.robots import RobotsChecker
from ..security.keys import KeyStore
from ..util import clock
from ..util.logs import log
from ..util.text import fold, jdumps, jloads, random_id, sha256_hex, stable_id
from . import classify, contacts as cx, store
from .adapters.aggregators import ArbeitnowAdapter, JobTechAdapter, RemotiveAdapter, manual_search_links
from .adapters.ats import AshbyAdapter, GreenhouseAdapter, LeverAdapter, SmartRecruitersAdapter
from .adapters.base import JobRecord
from .adapters.pages import parse_page, relevant_links

ADAPTERS = {
    "greenhouse": GreenhouseAdapter(), "lever": LeverAdapter(), "ashby": AshbyAdapter(),
    "smartrecruiters": SmartRecruitersAdapter(), "jobtech": JobTechAdapter(), "remotive": RemotiveAdapter(),
    "arbeitnow": ArbeitnowAdapter(),
}
MIN_INTERVAL = {"remotive": timedelta(hours=6), "jobtech": timedelta(hours=3), "arbeitnow": timedelta(hours=3),
                "greenhouse": timedelta(hours=4), "lever": timedelta(hours=4), "ashby": timedelta(hours=4),
                "smartrecruiters": timedelta(hours=6), "page": timedelta(hours=24)}
AGGREGATOR_KINDS = {"jobtech", "remotive", "arbeitnow"}
RELEVANT_FOR_DETAIL = {"software", "qa", "support", "data", "training"}


def market_for_job(primary_country: str | None, remote_scope: str | None) -> str:
    if remote_scope == "india":
        return "IN"
    if remote_scope == "worldwide":
        return "WW"
    return primary_country or "UNK"


class DiscoveryRunner:
    def __init__(self, db: Database, keys: KeyStore, fetcher: SafeFetcher | None = None, *,
                 allow_reserved: bool = False, max_workers: int | None = None):
        self.db = db
        self.keys = keys
        settings = db.get_setting("discovery")
        self.settings = settings
        self.fetcher = fetcher or SafeFetcher(pacer=HostPacer(settings.get("per_host_interval_s", 1.5)))
        self.robots = RobotsChecker(db, self.fetcher)
        self.allow_reserved = allow_reserved
        self.max_workers = max_workers or int(settings.get("max_concurrency", 4))
        self.feed_max = int(settings.get("feed_max_bytes", 25_000_000))
        self.page_max = int(settings.get("page_max_bytes", 2_000_000))

    # ------------------------------------------------------------------------------------- runs
    def create_run(self, kind: str = "refresh", params: dict | None = None) -> str:
        rid = random_id("run")
        self.db.execute("INSERT INTO runs(id, kind, started_at, status, params, pid) VALUES(?,?,?,?,?,?)",
                        (rid, kind, clock.now_iso(), "queued", jdumps(params or {}), os.getpid()))
        return rid

    def _select_sources(self, params: dict) -> list[dict]:
        where = ["enabled=1", "permission IN ('allowed','allowed_with_terms')"]
        args: list = []
        if params.get("source_ids"):
            where.append(f"id IN ({','.join('?' * len(params['source_ids']))})")
            args += params["source_ids"]
        if params.get("kinds"):
            where.append(f"kind IN ({','.join('?' * len(params['kinds']))})")
            args += params["kinds"]
        if params.get("markets"):
            where.append(f"(market IN ({','.join('?' * len(params['markets']))}) OR market IS NULL)")
            args += params["markets"]
        rows = self.db.all(f"SELECT * FROM sources WHERE {' AND '.join(where)}", args)
        now = clock.now()
        force = bool(params.get("force"))
        due = []
        retry = {r["source_id"]: r for r in self.db.all("SELECT * FROM retry_queue")}
        for r in rows:
            if r["kind"] not in ADAPTERS:
                continue
            if not force:
                rq = retry.get(r["id"])
                if rq and clock.parse_iso(rq["next_at"]) and clock.parse_iso(rq["next_at"]) > now:
                    continue
                if r["next_allowed_at"] and clock.parse_iso(r["next_allowed_at"]) and clock.parse_iso(r["next_allowed_at"]) > now:
                    continue
                if r["consecutive_failures"] >= 6 and not r["verified"]:
                    continue
            due.append(r)
        # Recent postings first: sources whose jobs were posted in the last 7/14/30 days, then unchecked, then rest.
        recent = {row["source_id"]: row["latest"] for row in self.db.all(
            "SELECT source_id, MAX(posted_at) AS latest FROM jobs WHERE status='open' GROUP BY source_id")}

        def key(r):
            latest = recent.get(r["id"])
            age = 999
            if latest and clock.parse_iso(latest):
                age = (now - clock.parse_iso(latest)).days
            bucket = 0 if age <= 7 else 1 if age <= 14 else 2 if age <= 30 else (3 if r["last_checked_at"] is None else 4)
            return (bucket, r["last_checked_at"] or "")

        due.sort(key=key)
        if params.get("max_sources"):
            due = due[: int(params["max_sources"])]
        return due

    def run(self, run_id: str) -> dict:
        run = self.db.one("SELECT * FROM runs WHERE id=?", (run_id,))
        if not run:
            raise ValueError("unknown run")
        params = jloads(run["params"], {})
        self.db.execute("UPDATE runs SET status='running', pid=? WHERE id=?", (os.getpid(), run_id))
        existing = {r["source_id"]: r for r in self.db.all("SELECT * FROM run_sources WHERE run_id=?", (run_id,))}
        if existing:
            sources = [self.db.one("SELECT * FROM sources WHERE id=?", (sid,)) for sid, r in existing.items()
                       if r["status"] in ("pending", "running")]
            sources = [s for s in sources if s]
        else:
            sources = self._select_sources(params)
            with self.db.tx() as c:
                for s in sources:
                    c.execute("INSERT OR IGNORE INTO run_sources(run_id, source_id, status) VALUES(?,?,?)",
                              (run_id, s["id"], "pending"))
        totals = {"sources": len(sources), "ok": 0, "failed": 0, "jobs_seen": 0, "new": 0, "changed": 0,
                  "unchanged": 0, "closed": 0, "emails_sealed": 0, "contacts_new": 0, "excluded_addresses": 0,
                  "named_no_email": 0, "inaccessible": 0}
        paused = False
        with cf.ThreadPoolExecutor(max_workers=self.max_workers) as pool:
            futures = {}
            for s in sources:
                futures[pool.submit(self._fetch_source, s)] = s
            for fut in cf.as_completed(futures):
                s = futures[fut]
                if self._pause_requested(run_id):
                    paused = True
                    for f in futures:
                        f.cancel()
                    break
                try:
                    result, error = fut.result()
                except Exception as exc:  # pragma: no cover - defensive
                    result, error = None, FetchError(str(exc))
                stats = self._apply(run_id, s, result, error)
                for k in totals:
                    if k in stats:
                        totals[k] += stats[k]
                if error is None:
                    totals["ok"] += 1
                else:
                    totals["failed"] += 1
                done = totals["ok"] + totals["failed"]
                log.info("[%d/%d] %s:%s %s", done, len(sources), s["kind"], s["locator"],
                         f"ok, {stats.get('jobs_seen', 0)} openings, {stats.get('emails_sealed', 0)} addresses"
                         if error is None else f"failed ({str(error)[:80]})")
        with self.db.conn() as c:
            store.mark_stale(c, int(self.db.get_setting("evidence_max_age_days") or 30))
        self.record_coverage(run_id)
        if params.get("suggest", True):
            self.suggest_searches(run_id)
        status = "paused" if paused else "finished"
        report = self.report(run_id, totals)
        self.db.execute("UPDATE runs SET status=?, finished_at=?, counts=?, report=? WHERE id=?",
                        (status, clock.now_iso(), jdumps(totals), report, run_id))
        self.db.audit("discovery", f"run.{status}", "run", run_id, totals)
        return totals

    def _pause_requested(self, run_id: str) -> bool:
        return bool(self.db.scalar("SELECT pause_requested FROM runs WHERE id=?", (run_id,)))

    # ------------------------------------------------------------------------------------ fetching
    def _fetch_source(self, s: dict):
        adapter = ADAPTERS[s["kind"]]
        try:
            res = adapter.fetch(self.fetcher, s["locator"], max_bytes=self.feed_max)
            if s["kind"] == "smartrecruiters":
                # Full text needs one request per posting: fetch only relevant, junior-looking titles, target
                # markets and newest first, with a hard cap per source.
                targets = set(geo.TIER1) | set(geo.TIER2)
                wanted = [j for j in res.jobs if classify.classify_track(j.title, "")[0] in RELEVANT_FOR_DETAIL
                          and not classify._SENIOR_TITLE.search(j.title)]
                wanted.sort(key=lambda j: (0 if set(j.country_codes) & targets else 1, -(int(j.posted_at[:10].replace("-", "")) if j.posted_at else 0)))
                for job in wanted[: int(self.settings.get("max_detail_fetches", 40))]:
                    try:
                        text, _url = adapter.fetch_detail(self.fetcher, s["locator"], job.external_id, self.page_max)
                        job.description = (job.description + "\n" + text).strip()
                    except FetchError:
                        pass
            return res, None
        except FetchError as exc:
            return None, exc

    # ------------------------------------------------------------------------------------ applying
    def _apply(self, run_id: str, s: dict, res, error) -> dict:
        now = clock.now_iso()
        stats = {"jobs_seen": 0, "new": 0, "changed": 0, "unchanged": 0, "closed": 0, "emails_sealed": 0,
                 "contacts_new": 0, "excluded_addresses": 0, "named_no_email": 0, "inaccessible": 0}
        if error is not None:
            hist = jloads(s["error_history"], [])[-9:] + [{"at": now, "error": str(error)[:200], "status": error.status}]
            permanent = error.status == 404 or isinstance(error, BlockedDestination)
            with self.db.tx() as c:
                c.execute("UPDATE sources SET last_checked_at=?, last_status=?, last_http=?, consecutive_failures="
                          "consecutive_failures+1, error_history=? WHERE id=?",
                          (now, "not_found" if error.status == 404 else "error", error.status, jdumps(hist), s["id"]))
                if not permanent:
                    attempts = (c.execute("SELECT attempts FROM retry_queue WHERE source_id=?", (s["id"],)).fetchone()
                                or {"attempts": 0})["attempts"] + 1
                    delay = min(2 ** attempts * 5, 24 * 60)
                    if error.retry_after:
                        delay = max(delay, error.retry_after / 60)
                    c.execute("INSERT INTO retry_queue(source_id, attempts, next_at, last_error) VALUES(?,?,?,?) "
                              "ON CONFLICT(source_id) DO UPDATE SET attempts=excluded.attempts, next_at=excluded.next_at,"
                              " last_error=excluded.last_error",
                              (s["id"], attempts, clock.iso(clock.now() + timedelta(minutes=delay)), str(error)[:200]))
                    stats["inaccessible"] = store.mark_source_inaccessible(c, s["id"])
                c.execute("UPDATE run_sources SET status=?, finished_at=?, http_status=?, error=? WHERE run_id=? AND source_id=?",
                          ("failed", now, error.status, str(error)[:300], run_id, s["id"]))
                if s["employer_id"]:
                    c.execute("UPDATE employers SET last_error=?, error_count=error_count+1 WHERE id=?",
                              (str(error)[:200], s["employer_id"]))
            return stats

        seen: set[str] = set()
        with self.db.tx() as c:
            employer = c.execute("SELECT * FROM employers WHERE id=?", (s["employer_id"],)).fetchone() if s["employer_id"] else None
            if employer and res.board_name and employer["name"] == employer.get("official_domain"):
                c.execute("UPDATE employers SET name=? WHERE id=?", (res.board_name, employer["id"]))
            for rec in res.jobs:
                if not rec.title:
                    continue
                stats["jobs_seen"] += 1
                emp_id, emp_domain, emp_name, partner = self._employer_for(c, s, employer, rec)
                jid, state, info = store.upsert_job(c, employer_id=emp_id, source_id=s["id"], source_kind=s["kind"],
                                                    rec=rec)
                seen.add(jid)
                stats[state] = stats.get(state, 0) + 1
                job = c.execute("SELECT * FROM jobs WHERE id=?", (jid,)).fetchone()
                basis = rec.evidence_basis()
                rules_changed = int(s.get("rules_version") or 0) != cx.RULES_VERSION
                if state == "unchanged" and not rules_changed:
                    store.record_evidence_presence(c, res.fetched_url, basis, job_id=jid)
                    continue
                if state == "changed":
                    store.record_evidence_presence(c, res.fetched_url, basis, job_id=jid)
                cstats = self._extract_job_contacts(c, job=job, rec=rec, basis=basis, employer_id=emp_id,
                                                    employer_domain=emp_domain, employer_name=emp_name,
                                                    partner_domains=partner, source=s, fetched_url=res.fetched_url,
                                                    raw_sha=res.raw_sha256)
                for k, v in cstats.items():
                    stats[k] = stats.get(k, 0) + v
            if res.complete and s["kind"] not in AGGREGATOR_KINDS:
                stats["closed"] = store.close_missing(c, s["id"], seen)
            interval = MIN_INTERVAL.get(s["kind"], timedelta(hours=6))
            c.execute("UPDATE sources SET last_checked_at=?, last_success_at=?, last_status='ok', last_http=?, "
                      "consecutive_failures=0, verified=1, content_hash=?, next_allowed_at=?, yield_jobs=?, "
                      "yield_emails=yield_emails+?, elapsed_ms_total=elapsed_ms_total+?, rules_version=? WHERE id=?",
                      (now, now, res.http_status, res.raw_sha256, clock.iso(clock.now() + interval), len(seen),
                       stats["emails_sealed"], res.elapsed_ms, cx.RULES_VERSION, s["id"]))
            c.execute("DELETE FROM retry_queue WHERE source_id=?", (s["id"],))
            if employer:
                c.execute("UPDATE employers SET last_success_at=?, last_error=NULL WHERE id=?", (now, employer["id"]))
            c.execute("UPDATE run_sources SET status='ok', finished_at=?, http_status=?, items=?, new=?, changed=?, "
                      "unchanged=?, closed=?, emails=?, contacts=? WHERE run_id=? AND source_id=?",
                      (now, res.http_status, stats["jobs_seen"], stats.get("new", 0), stats.get("changed", 0),
                       stats.get("unchanged", 0), stats["closed"], stats["emails_sealed"], stats["contacts_new"],
                       run_id, s["id"]))
            if s["kind"] in AGGREGATOR_KINDS:
                market, track = (s["market"] or "UNK"), (jloads(s["label"], {}) or {}).get("track") if (s["label"] or "").startswith("{") else None
                c.execute("INSERT INTO search_log(run_id, market, track, query, mode, engine, url, result_count, at)"
                          " VALUES(?,?,?,?,?,?,?,?,?)", (run_id, market, track, s["locator"], "executed", s["kind"],
                                                       res.fetched_url, len(res.jobs), now))
        return stats

    def _employer_for(self, c, s: dict, employer: dict | None, rec: JobRecord):
        if employer and s["kind"] not in AGGREGATOR_KINDS:
            dom = employer.get("official_domain") or store.host_domain(rec.url) or store.host_domain(rec.employer_url)
            if dom and not employer.get("official_domain"):
                c.execute("UPDATE employers SET official_domain=? WHERE id=?", (cx.registrable(dom), employer["id"]))
                employer["official_domain"] = cx.registrable(dom)
            domains = {d for d in [employer.get("official_domain")] + jloads(employer.get("alias_domains"), []) if d}
            return employer["id"], ",".join(sorted(domains)) or None, employer["name"], set(jloads(employer.get("partner_domains"), []))
        name = rec.employer_name or "Unknown employer"
        dom = store.host_domain(rec.employer_url)
        hq = rec.country_codes[0] if rec.country_codes else None
        eid = store.find_or_create_employer(c, name=name, domain=dom, hq_country=hq, origin=s["kind"])
        emp = c.execute("SELECT * FROM employers WHERE id=?", (eid,)).fetchone()
        domains = {d for d in [emp.get("official_domain")] + jloads(emp.get("alias_domains"), []) if d}
        return eid, ",".join(sorted(domains)) or None, emp["name"], set(jloads(emp.get("partner_domains"), []))

    def _extract_job_contacts(self, c, *, job: dict, rec: JobRecord, basis: str, employer_id: str,
                              employer_domain: str | None, employer_name: str, partner_domains: set[str],
                              source: dict, fetched_url: str, raw_sha: str) -> dict:
        stats = {"emails_sealed": 0, "contacts_new": 0, "excluded_addresses": 0, "named_no_email": 0}
        emp = c.execute("SELECT portal_only, portal_only_evidence FROM employers WHERE id=?", (employer_id,)).fetchone()
        portal = job.get("portal_only_evidence") or (emp or {}).get("portal_only_evidence")
        domains = set((employer_domain or "").split(",")) - {""}
        parsed = jloads(job["locations"], [])
        loc0 = next((p for p in parsed if p.get("tz")), None)
        tz = loc0["tz"] if loc0 else None
        tz_basis = (f"job location '{loc0['raw']}'" + ("" if loc0.get("tz_certain") else " (country default; uncertain)")) if loc0 else None
        country = loc0["country"] if loc0 else job.get("primary_country")
        location = loc0["raw"] if loc0 else None
        occurrences = []
        for sc in rec.structured_contacts:
            addr = (sc.get("email") or "").strip()
            if addr and cx.valid_address(addr, self.allow_reserved):
                excerpt = f"Contact listed in the vacancy: {sc.get('name') or ''}, {sc.get('title') or ''}: {addr}".strip()
                occurrences.append(({"address": addr, "method": "feed_field", "start": 0, "end": 0, "excerpt": excerpt},
                                    "feed_contact", sc.get("name"), sc.get("title")))
            elif sc.get("name") and not addr:
                fn = cx.classify_function(sc.get("title"))
                if fn != "union_rep":
                    store.store_named_person(c, employer_id=employer_id, job_id=job["id"], name=sc["name"],
                                             title=sc.get("title"), employer_name=employer_name, source_url=rec.url,
                                             relation="named_for_vacancy")
                    stats["named_no_email"] += 1
        for occ in cx.find_addresses(rec.description or "", None, self.allow_reserved):
            occurrences.append((occ, "job_posting", None, None))
        for occ, ctx_kind, pname, ptitle in occurrences:
            text = rec.description or "" if ctx_kind == "job_posting" else occ["excerpt"]
            found = cx.assess(occ, text=text, employer_domains=domains, partner_domains=partner_domains,
                              employer_name=employer_name, context_kind=ctx_kind, posting_portal_only=portal,
                              person_name=pname, person_title=ptitle)
            if found.state == "blocked":
                stats["excluded_addresses"] += 1
                store.demote_blocked(c, found.address, "; ".join(found.reasons[-1:]) or found.purpose, job["id"])
                continue
            relation = "named_for_vacancy" if ctx_kind == "feed_contact" or found.purpose == "role_enquiry" else \
                ("talent_inbox" if found.kind == "inbox" else "recruiter_function")
            res = store.store_found_address(c, self.keys, employer_id=employer_id,
                                            employer_domain=next(iter(domains)) if domains else None, job_id=job["id"],
                                            found=found, source_id=source["id"], source_url=fetched_url,
                                            basis_text=basis, content_sha256=raw_sha, relation=relation,
                                            country=country, tz=tz, tz_basis=tz_basis, location=location)
            if res.get("stored"):
                stats["emails_sealed"] += 1
                stats["contacts_new"] += 1 if res.get("new") else 0
        for name, role in store.named_people_in_text(rec.description or ""):
            store.store_named_person(c, employer_id=employer_id, job_id=job["id"], name=name, title=role,
                                     employer_name=employer_name, source_url=rec.url, relation="named_for_vacancy")
            stats["named_no_email"] += 1
        return stats

    # ------------------------------------------------------------------------------- re-assessment
    def reassess_stored(self) -> dict:
        """Apply the current rules to stored addresses using the stored posting text. This can only withhold
        (block or demote to needs_review); any upgrade waits for the next fresh retrieval."""
        out = {"checked": 0, "removed_or_blocked": 0, "demoted": 0, "unchanged": 0}
        rows = self.db.all("SELECT c.*, e.name AS emp_name, e.official_domain, e.alias_domains, e.partner_domains, "
                           "e.portal_only_evidence AS emp_portal FROM contacts c JOIN employers e ON e.id=c.employer_id "
                           "WHERE c.email IS NOT NULL AND c.email_evidence_id IS NOT NULL AND c.route_state IN ('published','confirmed')")
        with self.db.tx() as c:
            for ct in rows:
                ev = c.execute("SELECT * FROM evidence WHERE id=?", (ct["email_evidence_id"],)).fetchone()
                if not ev:
                    continue
                links = c.execute("SELECT j.id, j.description, j.portal_only_evidence FROM contact_jobs cj JOIN jobs j ON j.id=cj.job_id "
                                  "WHERE cj.contact_id=?", (ct["id"],)).fetchall()
                domains = {d for d in [ct["official_domain"]] + jloads(ct["alias_domains"], []) if d}
                verdicts = []
                if ev["method"] == "feed_field":
                    occ = {"address": ct["email"], "method": "feed_field", "start": 0, "end": 0, "excerpt": ev["excerpt"]}
                    f = cx.assess(occ, text=ev["excerpt"], employer_domains=domains,
                                  partner_domains=set(jloads(ct["partner_domains"], [])), employer_name=ct["emp_name"],
                                  context_kind="feed_contact", posting_portal_only=ct["emp_portal"],
                                  person_name=ct["name"], person_title=ct["title"])
                    verdicts = [(links[0]["id"] if links else None, f)]
                for j in links if ev["method"] != "feed_field" else []:
                    text = j["description"] or ""
                    found_now = cx.find_addresses(text, None, self.allow_reserved)
                    occ = next((o for o in found_now if o["address"] == ct["email"]), None)
                    if not occ:
                        if ct["email"] in text and any(o["address"] in ct["email"] for o in found_now):
                            c.execute("UPDATE contacts SET route_state='needs_review', missing_evidence=?, updated_at=? WHERE id=?",
                                      (jdumps(["the stored address looks mis-parsed from run-together text; re-check the source"]),
                                       clock.now_iso(), ct["id"]))
                            out["demoted"] += 1
                        continue
                    f = cx.assess(occ, text=text, employer_domains=domains, partner_domains=set(jloads(ct["partner_domains"], [])),
                                  employer_name=ct["emp_name"], context_kind="job_posting",
                                  posting_portal_only=j["portal_only_evidence"] or ct["emp_portal"])
                    verdicts.append((j["id"], f))
                if not verdicts:
                    continue
                out["checked"] += 1
                for jid, f in verdicts:
                    if f.state == "blocked":
                        store.demote_blocked(c, ct["email"], "; ".join(f.reasons[-1:]) or f.purpose, jid)
                if not c.execute("SELECT 1 FROM contacts WHERE id=?", (ct["id"],)).fetchone() or \
                        c.execute("SELECT route_state FROM contacts WHERE id=?", (ct["id"],)).fetchone()["route_state"] == "blocked":
                    out["removed_or_blocked"] += 1
                    continue
                remaining = [f for jid, f in verdicts if f.state != "blocked"]
                if remaining and all(f.state == "needs_review" for f in remaining):
                    c.execute("UPDATE contacts SET route_state='needs_review', route_reasons=?, missing_evidence=?, updated_at=? WHERE id=?",
                              (jdumps(remaining[0].reasons), jdumps(remaining[0].missing), clock.now_iso(), ct["id"]))
                    out["demoted"] += 1
                else:
                    out["unchanged"] += 1
        self.db.audit("discovery", "contacts.reassessed", None, None, out)
        return out

    # ------------------------------------------------------------------------------- pages (path B + inbox)
    def fetch_page(self, url: str, allowed_domains: set[str] | None = None):
        ok, why = self.robots.allowed(url)
        if not ok:
            raise FetchError(f"not fetched: {why}")
        resp = self.fetcher.get(url, max_bytes=self.page_max, accept="text/html,application/xhtml+xml,*/*;q=0.5")
        if resp.status >= 400:
            raise FetchError(f"HTTP {resp.status}", status=resp.status)
        return parse_page(url, resp.final_url, resp.status, resp.body, resp.headers.get("content-type", ""))

    def process_page(self, url: str, *, employer_id: str | None = None, requested_by: str = "user",
                     follow_links: int = 0) -> dict:
        """Fetch a permitted page and record jobs (JSON-LD) and published addresses found on it."""
        out = {"url": url, "pages": 0, "jobs": 0, "emails_sealed": 0, "excluded_addresses": 0, "errors": [],
               "addresses": []}
        try:
            page = self.fetch_page(url)
        except (FetchError, BlockedDestination) as exc:
            out["errors"].append(str(exc))
            return out
        out["pages"] = 1
        pages = [page]
        with self.db.tx() as c:
            employer = c.execute("SELECT * FROM employers WHERE id=?", (employer_id,)).fetchone() if employer_id else None
            if employer is None:
                dom = store.host_domain(page.final_url)
                name = (page.jobs[0].employer_name if page.jobs and page.jobs[0].employer_name else None) or dom or "Unknown"
                employer_id = store.find_or_create_employer(c, name=name, domain=dom, careers_url=page.final_url,
                                                            origin="page")
                employer = c.execute("SELECT * FROM employers WHERE id=?", (employer_id,)).fetchone()
        domains = {d for d in [employer.get("official_domain")] + jloads(employer.get("alias_domains"), []) if d}
        if follow_links and domains:
            for link in relevant_links(page, domains, follow_links):
                try:
                    pages.append(self.fetch_page(link))
                    out["pages"] += 1
                except (FetchError, BlockedDestination) as exc:
                    out["errors"].append(f"{link}: {exc}")
        src_id = None
        with self.db.tx() as c:
            src_id = store.upsert_source(c, kind="page", locator=url, employer_id=employer_id, url=url, market=None,
                                         note="permitted employer page (robots.txt checked)")
            for pg in pages:
                portal = classify.portal_only(pg.text)
                if portal and pg.page_kind in ("careers_page", "job_posting"):
                    c.execute("UPDATE employers SET portal_only=1, portal_only_evidence=? WHERE id=?",
                              (f"{portal} (source: {pg.final_url})", employer_id))
                    c.execute("UPDATE contacts SET route_state='blocked', route_reasons=? WHERE employer_id=? "
                              "AND route_state IN ('published','confirmed','needs_review')",
                              (jdumps([f"employer now asks for portal-only contact: {portal[:120]}"]), employer_id))
                for rec in pg.jobs:
                    jid, state, _ = store.upsert_job(c, employer_id=employer_id, source_id=src_id, source_kind="page",
                                                     rec=rec, origin="page")
                    out["jobs"] += 1
                store.record_evidence_presence(c, pg.final_url, pg.text + "\n" + "\n".join(
                    " ".join(cx.decode_mailto(m.get("raw", ""))) for m in pg.mailtos))
                basis = pg.text + "\n" + "\n".join(" ".join(cx.decode_mailto(m.get("raw", ""))) for m in pg.mailtos)
                job_id = None
                if pg.jobs:
                    job_id = stable_id("job", "page", employer_id, pg.jobs[0].external_id)
                for occ in cx.find_addresses(pg.text, pg.mailtos, self.allow_reserved):
                    found = cx.assess(occ, text=pg.text, employer_domains=domains,
                                      partner_domains=set(jloads(employer.get("partner_domains"), [])),
                                      employer_name=employer["name"], context_kind=pg.page_kind,
                                      posting_portal_only=portal)
                    out["addresses"].append({"address": found.address, "state": found.state, "purpose": found.purpose,
                                             "reasons": found.reasons, "missing": found.missing})
                    if found.state == "blocked":
                        out["excluded_addresses"] += 1
                        continue
                    target_job = job_id
                    if target_job is None and found.purpose in ("candidate_enquiries", "applications", "role_enquiry"):
                        target_job = self._exploratory_job(c, employer_id, employer["name"], pg)
                    res = store.store_found_address(c, self.keys, employer_id=employer_id,
                                                    employer_domain=next(iter(domains)) if domains else None,
                                                    job_id=target_job, found=found, source_id=src_id,
                                                    source_url=pg.final_url, basis_text=basis,
                                                    content_sha256=pg.raw_sha256,
                                                    relation="talent_inbox" if found.kind == "inbox" else "team_peer",
                                                    country=employer.get("hq_country"))
                    if res.get("stored"):
                        out["emails_sealed"] += 1
            c.execute("UPDATE sources SET last_checked_at=?, last_success_at=?, last_status='ok', verified=1, "
                      "yield_emails=yield_emails+? WHERE id=?", (clock.now_iso(), clock.now_iso(), out["emails_sealed"], src_id))
        self.db.audit("discovery", "page.processed", "source", src_id,
                      {"url": url, "requested_by": requested_by, "emails": out["emails_sealed"]})
        return out

    def _exploratory_job(self, c, employer_id: str, employer_name: str, page) -> str:
        track, _ = classify.classify_track(page.title, page.text)
        jid = stable_id("job", "exploratory", employer_id, page.final_url)
        now = clock.now_iso()
        c.execute(
            "INSERT OR IGNORE INTO jobs(id, employer_id, title, canonical_url, apply_url, description, first_seen_at,"
            " last_seen_at, status, record_state, track, eligibility, eligibility_reasons, origin, exploratory, locations,"
            " countries) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (jid, employer_id, f"Exploratory enquiry at {employer_name} (no vacancy implied)", page.final_url,
             page.final_url, page.text[:4000], now, now, "open", "new", track if track != "other" else None,
             "uncertain", jdumps(["no specific vacancy: an expression of interest only"]), "exploratory", 1, "[]", "[]"))
        return jid

    def process_fetch_tasks(self, limit: int = 20) -> list[dict]:
        out = []
        tasks = self.db.all("SELECT * FROM fetch_tasks WHERE state='queued' ORDER BY created_at LIMIT ?", (limit,))
        for i, t in enumerate(tasks, start=1):
            log.info("[page %d/%d] %s", i, len(tasks), t["url"][:90])
            self.db.execute("UPDATE fetch_tasks SET state='running' WHERE id=?", (t["id"],))
            try:
                res = self.process_page(t["url"], employer_id=t["employer_id"], requested_by=t["requested_by"],
                                        follow_links=int(self.settings.get("contact_pages_per_employer", 4))
                                        if t["kind"] == "employer_crawl" else 0)
                state = "done" if not res["errors"] or res["pages"] else "failed"
            except Exception as exc:  # defensive: never crash the worker on one bad page
                res, state = {"errors": [str(exc)]}, "failed"
            self.db.execute("UPDATE fetch_tasks SET state=?, finished_at=?, result=? WHERE id=?",
                            (state, clock.now_iso(), jdumps(res), t["id"]))
            out.append(res)
        return out

    # ------------------------------------------------------------------------------- coverage & reports
    def record_coverage(self, run_id: str) -> None:
        markets = [m["code"] for m in self.db.all("SELECT code FROM markets WHERE enabled=1")]
        rows = self.db.all(
            "SELECT j.primary_country, j.remote_scope, j.track, j.eligibility, COUNT(*) AS n FROM jobs j "
            "WHERE j.status='open' AND j.duplicate_of IS NULL GROUP BY 1,2,3,4")
        agg: dict[tuple, dict] = {}
        for r in rows:
            mk = market_for_job(r["primary_country"], r["remote_scope"])
            key = (mk, r["track"] or "other")
            a = agg.setdefault(key, {"jobs": 0, "eligible": 0})
            a["jobs"] += r["n"]
            if r["eligibility"] in ("eligible", "stretch", "uncertain"):
                a["eligible"] += r["n"]
        crow = self.db.all(
            "SELECT j.primary_country, j.remote_scope, j.track, COUNT(DISTINCT c.id) AS people, "
            "COUNT(DISTINCT CASE WHEN c.email IS NOT NULL AND c.email_evidence_id IS NOT NULL THEN c.id END) AS emails "
            "FROM contacts c JOIN contact_jobs cj ON cj.contact_id=c.id JOIN jobs j ON j.id=cj.job_id "
            "WHERE j.status='open' GROUP BY 1,2,3")
        for r in crow:
            mk = market_for_job(r["primary_country"], r["remote_scope"])
            a = agg.setdefault((mk, r["track"] or "other"), {"jobs": 0, "eligible": 0})
            a["contacts"] = a.get("contacts", 0) + r["people"]
            a["emails"] = a.get("emails", 0) + r["emails"]
        searches = {}
        for r in self.db.all("SELECT market, track, mode, COUNT(*) AS n FROM search_log WHERE run_id=? GROUP BY 1,2,3", (run_id,)):
            searches[(r["market"], r["track"], r["mode"])] = r["n"]
        with self.db.tx() as c:
            for mk in markets:
                for tr in classify.TRACKS:
                    a = agg.get((mk, tr), {})
                    c.execute("INSERT OR REPLACE INTO coverage(run_id, market, track, searches_executed, searches_suggested,"
                              " jobs, eligible_jobs, contacts, emails) VALUES(?,?,?,?,?,?,?,?,?)",
                              (run_id, mk, tr, searches.get((mk, tr, "executed"), 0) + searches.get((mk, None, "executed"), 0),
                               searches.get((mk, tr, "suggested"), 0), a.get("jobs", 0), a.get("eligible", 0),
                               a.get("contacts", 0), a.get("emails", 0)))

    def suggest_searches(self, run_id: str) -> int:
        templates = {
            "software": ["graduate java developer", "junior backend developer spring boot", "associate software engineer"],
            "qa": ["junior QA engineer", "API testing graduate", "junior SDET"],
            "support": ["application support engineer SQL", "implementation engineer junior", "L2 technical support"],
            "data": ["junior data analyst SQL", "BI developer graduate", "ETL trainee"],
            "training": ["technical trainer java", "developer education", "SQL trainer"],
        }
        n = 0
        now = clock.now_iso()
        with self.db.tx() as c:
            for m in c.execute("SELECT * FROM markets WHERE enabled=1").fetchall():
                cities = jloads(m["cities"], [])
                local_terms = jloads(m["local_terms"], [])
                for tr, qs in templates.items():
                    place = cities[0] if cities else geo.country_name(m["code"])
                    queries = [f"{qs[0]} {place}", f"\"we're hiring\" {qs[1]} {geo.country_name(m['code'])}"]
                    if local_terms:
                        queries.append(f"{local_terms[0]} {qs[2]} {place}")
                    for q in queries:
                        link = manual_search_links(q, m["code"])[0]["url"]
                        c.execute("INSERT INTO search_log(run_id, market, track, query, mode, engine, url, at) VALUES(?,?,?,?,?,?,?,?)",
                                  (run_id, m["code"], tr, q, "suggested", "manual", link, now))
                        n += 1
        return n

    def report(self, run_id: str, totals: dict) -> str:
        failures = self.db.all("SELECT s.kind, s.locator, rs.error FROM run_sources rs JOIN sources s ON s.id=rs.source_id "
                               "WHERE rs.run_id=? AND rs.status='failed' LIMIT 20", (run_id,))
        lines = [f"Run {run_id}: {totals['ok']} sources OK, {totals['failed']} failed of {totals['sources']}.",
                 f"Jobs seen {totals['jobs_seen']} (new {totals['new']}, changed {totals['changed']}, unchanged "
                 f"{totals['unchanged']}, closed {totals['closed']}).",
                 f"Addresses sealed {totals['emails_sealed']} (new contacts {totals['contacts_new']}); excluded "
                 f"{totals['excluded_addresses']} (privacy, press, support, accommodation, union, portal-only etc.); "
                 f"named people without an address {totals['named_no_email']}."]
        if failures:
            lines.append("Failures: " + "; ".join(f"{f['kind']}:{f['locator']} ({(f['error'] or '')[:60]})" for f in failures))
        return "\n".join(lines)
