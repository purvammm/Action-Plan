"""Find people: the default discovery action. Runs in the discovery process (the only holder of the sealing key).

Stages (each a set of resumable tasks in `search_tasks`):
  1. companies   Remote In Tech, Himalayas, directory pages you add, your domains and lists, the existing registry,
                 Apollo title search across many firms (optional), vacancy feeds only if you ask for them
  2. people      per company in scope: confirm the domain, crawl its own pages, then optional providers
                 (Hunter, Apollo, Snov.io, search API) within this search's credit limits
  3. checks      fetch provider source pages on the employer's domain so provider records can become published

Pause stops between tasks; resume continues the queued tasks. A company checked recently is skipped unless you
force a refresh. Nothing here drafts, freezes, approves or sends anything.
"""
from __future__ import annotations

import concurrent.futures as cf
import os
import re
from datetime import timedelta
from urllib.parse import urlsplit

from .. import optional
from ..config import merged_setting
from ..connectors import directories, himalayas, remoteintech, set_state
from ..data import geo
from ..data.roles_seed import (FIELDS, FORBIDDEN_QUERY_WORDS, LOCAL_TITLES, QUERY_TEMPLATES, REMOTE_TITLES,
                               SELECTABLE_TYPES, TYPE_TITLES)
from ..db import Database
from ..discovery import store as jstore
from ..discovery.contacts import registrable
from ..net.fetch import BlockedDestination, FetchError, HostPacer, SafeFetcher
from ..net.robots import RobotsChecker
from ..security.keys import KeyStore
from ..util import clock
from ..util.logs import log
from ..util.text import fold, jdumps, jloads, random_id, stable_id
from . import eligibility as el
from . import store as pstore
from .crawl import CompanyCrawler, CrawlResult, apply_crawl, homepage_names_company
from .roles import all_roles, classify_title

VIEWS = ("india", "overseas", "remote")
FREE_SOURCES = ("remoteintech", "himalayas", "directory_pages", "websites", "registry")
PAID_SOURCES = ("hunter", "apollo_search", "apollo_enrich", "snov", "search_api")
ALL_SOURCES = FREE_SOURCES + PAID_SOURCES + ("job_feeds",)
_TECH_FIELDS = {
    "software": {"javascript", "typescript", "react", "nodejs", "python", "ruby", "go", "java", "php", "rust", "dotnet",
                 "elixir", "scala", "swift", "mobile", "api", "graphql", "cloud", "devops", "docker", "kubernetes",
                 "infrastructure", "linux"},
    "data": {"data", "ml", "sql", "postgres", "nosql", "search"},
    "qa": set(), "support": set(), "training": set(),
}


class SearchError(ValueError):
    pass


def normalize_params(raw: dict, db: Database | None = None) -> dict:
    """Validate a people-search request strictly. Empty selections mean 'all'."""
    if not isinstance(raw, dict):
        raise SearchError("search parameters must be an object")
    allowed = {"fields", "roles", "countries", "views", "contact_types", "sources", "include_jobs", "domains", "list_id",
               "employer_ids", "directory_urls", "force", "caps", "max_companies", "name", "custom_role"}
    unknown = set(raw) - allowed
    if unknown:
        raise SearchError(f"unknown search field(s): {sorted(unknown)}")

    def strs(key, limit=500):
        v = raw.get(key) or []
        if not isinstance(v, list) or not all(isinstance(x, str) and len(x) < 300 for x in v) or len(v) > limit:
            raise SearchError(f"'{key}' must be a list of short strings")
        return [x.strip() for x in v if x.strip()]

    custom = merged_custom_roles(db) if db is not None else []
    fields = [f for f in strs("fields") if f in FIELDS] or list(FIELDS)
    roles_all = {r["id"]: r for r in all_roles(custom)}
    roles = [r for r in strs("roles") if r in roles_all]
    if not roles:
        roles = [FIELDS[f]["default_role"] for f in fields]
        roles += [r["id"] for r in custom if r.get("field") in fields and r["id"] not in roles]
    countries = sorted({c.upper() for c in strs("countries") if c.upper() in geo.COUNTRIES})
    views = [v for v in strs("views") if v in VIEWS] or list(VIEWS)
    types = [t for t in strs("contact_types") if t in SELECTABLE_TYPES] or list(SELECTABLE_TYPES)
    sources = [s for s in strs("sources") if s in ALL_SOURCES] or list(FREE_SOURCES)
    if raw.get("include_jobs") and "job_feeds" not in sources:
        sources.append("job_feeds")
    domains = []
    for d in strs("domains", 5000):
        d = d.lower().strip()
        d = re.sub(r"^https?://", "", d).split("/", 1)[0].removeprefix("www.")
        if re.fullmatch(r"[a-z0-9.\-]+\.[a-z]{2,}", d):
            domains.append(registrable(d))
    caps = raw.get("caps") or {}
    if not isinstance(caps, dict) or not all(k in PAID_SOURCES and isinstance(v, (int, float)) and v >= 0
                                             for k, v in caps.items()):
        raise SearchError("'caps' maps paid connectors to non-negative numbers")
    dir_urls = []
    for u in strs("directory_urls", 200):
        if u.startswith("https://") or u.startswith("http://"):
            dir_urls.append(u)
    mc = raw.get("max_companies") or 0
    if not isinstance(mc, int) or mc < 0:
        raise SearchError("'max_companies' must be a non-negative integer")
    return {"fields": fields, "roles": roles, "countries": countries, "views": views, "contact_types": types,
            "sources": sources, "include_jobs": "job_feeds" in sources, "domains": sorted(set(domains)),
            "list_id": raw.get("list_id") if isinstance(raw.get("list_id"), str) else None,
            "employer_ids": strs("employer_ids", 5000), "directory_urls": dir_urls, "force": bool(raw.get("force")),
            "caps": {k: float(v) for k, v in caps.items()}, "max_companies": mc,
            "name": (raw.get("name") or "")[:80] if isinstance(raw.get("name"), str) else ""}


def merged_custom_roles(db) -> list[dict]:
    v = db.get_setting("custom_roles") if db is not None else []
    return [r for r in (v or []) if isinstance(r, dict) and r.get("id") and r.get("title")]


def company_field_score(emp: dict, fields: list[str], roles: list[dict]) -> float:
    techs = set(jloads(emp.get("technologies"), []))
    hay = fold(" ".join(x for x in [emp.get("name"), emp.get("sector"), emp.get("notes")] if x))
    score = 0.0
    for f in fields:
        score += len(techs & _TECH_FIELDS.get(f, set())) * 0.5
    for r in roles:
        for k in r.get("keywords") or []:
            if k and (k in techs or re.search(r"(?<![a-z])" + re.escape(fold(k)) + r"(?![a-z])", hay)):
                score += 1.0
    return score


def in_scope(emp: dict, p: dict) -> list[str]:
    """Which of the selected views this employer belongs to (may be several, may be none)."""
    out = []
    hq = emp.get("hq_country")
    locs = set(jloads(emp.get("team_locations"), []))
    countries = set(p["countries"])
    if "india" in p["views"] and (hq == "IN" or "IN" in locs):
        out.append("india")
    if "overseas" in p["views"]:
        abroad = ({hq} | locs) - {None, "IN", "WW"}
        if abroad and (not countries or abroad & countries):
            out.append("overseas")
    if "remote" in p["views"] and (emp.get("remote_label") or emp.get("remote_policy")):
        if not countries or "IN" in countries or hq in countries or (locs & countries) or hq is None:
            out.append("remote")
    return out


# Task kinds whose failure says something about the connector as a whole (one company's pages failing does not).
TASK_CONNECTOR = {"remoteintech": "remoteintech", "himalayas": "himalayas", "directory_page": "directory_pages",
                  "hunter": "hunter", "apollo_people": "apollo_search", "apollo_titles": "apollo_search",
                  "apollo_enrich": "apollo_enrich", "snov": "snov", "search_api": "search_api"}


class PeopleSearch:
    def __init__(self, db: Database, keys: KeyStore, fetcher: SafeFetcher | None = None, *, http=None,
                 allow_reserved: bool = False, max_workers: int | None = None, sleep=None):
        self.db, self.keys = db, keys
        dset = db.get_setting("discovery")
        self.ps = merged_setting(db, "people_search")
        self.fetcher = fetcher or SafeFetcher(pacer=HostPacer(dset.get("per_host_interval_s", 1.5)))
        self.robots = RobotsChecker(db, self.fetcher)
        self.page_max = int(dset.get("page_max_bytes", 2_000_000))
        self.feed_max = int(dset.get("feed_max_bytes", 25_000_000))
        self.crawler = CompanyCrawler(self.fetcher, self.robots, page_max=self.page_max,
                                      pages_per_company=int(self.ps.get("pages_per_company", 12)),
                                      depth=int(self.ps.get("link_depth", 2)))
        self.allow_reserved = allow_reserved
        self.max_workers = max_workers or int(dset.get("max_concurrency", 4))
        self.http = http or optional.default_http
        self.sleep = sleep

    # ------------------------------------------------------------------------------------------- lifecycle
    def create(self, raw_params: dict, name: str | None = None) -> tuple[str, str]:
        p = normalize_params(raw_params, self.db)
        sid = random_id("ps")
        rid = random_id("run")
        now = clock.now_iso()
        with self.db.tx() as c:
            c.execute("INSERT INTO people_searches(id, name, params, created_at, updated_at, last_run_id) VALUES(?,?,?,?,?,?)",
                      (sid, name or p.get("name") or None, jdumps(p), now, now, rid))
            c.execute("INSERT INTO runs(id, kind, started_at, status, params, pid) VALUES(?,?,?,?,?,?)",
                      (rid, "people", now, "queued", jdumps({**p, "search_id": sid}), os.getpid()))
            self._plan_stage1(c, rid, sid, p)
        self.db.audit("user", "people_search.created", "run", rid, {"views": p["views"], "sources": p["sources"],
                                                                     "countries": p["countries"], "fields": p["fields"]})
        return sid, rid

    def _task(self, c, run_id: str, search_id: str | None, stage: int, kind: str, target: str, *,
              employer_id: str | None = None, cursor: str = "", detail: dict | None = None) -> None:
        c.execute("INSERT OR IGNORE INTO search_tasks(id, run_id, search_id, stage, kind, target, employer_id, cursor, state,"
                  " detail, created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
                  (random_id("tk"), run_id, search_id, stage, kind, target[:300], employer_id, str(cursor), "queued",
                   jdumps(detail or {}), clock.now_iso()))

    def _plan_stage1(self, c, rid: str, sid: str, p: dict) -> None:
        roles = {r["id"]: r for r in all_roles(merged_custom_roles(self.db))}
        src = set(p["sources"])
        cfg = merged_setting(self.db, "connectors")
        if "remoteintech" in src and cfg["remoteintech"].get("enabled", True) and {"remote", "overseas"} & set(p["views"]):
            self._task(c, rid, sid, 1, "remoteintech", "archive")
        if "himalayas" in src and cfg["himalayas"].get("enabled", True) and "remote" in p["views"]:
            pages = int(cfg["himalayas"].get("max_pages", 3))
            for role_id in p["roles"]:
                r = roles.get(role_id)
                if not r:
                    continue
                for page in range(1, pages + 1):
                    self._task(c, rid, sid, 1, "himalayas", r["title"], cursor=str(page), detail={"country": "IN"})
        if "directory_pages" in src and cfg["directory_pages"].get("enabled", True):
            urls = list(p["directory_urls"]) + [r["locator"] for r in c.execute(
                "SELECT locator FROM sources WHERE kind='directory_page' AND enabled=1").fetchall()]
            for u in dict.fromkeys(urls):
                self._task(c, rid, sid, 1, "directory_page", u)
        if p["domains"]:
            self._task(c, rid, sid, 1, "domains", "input", detail={"domains": p["domains"]})
        if p["list_id"] or p["employer_ids"]:
            self._task(c, rid, sid, 1, "selected", "input", detail={"list_id": p["list_id"], "employer_ids": p["employer_ids"]})
        if "registry" in src:
            self._task(c, rid, sid, 1, "registry", "existing")
        if "apollo_search" in src and not p["domains"] and not p["list_id"]:
            titles = self._titles(p)
            for page in range(1, 4):
                self._task(c, rid, sid, 1, "apollo_titles", "titles", cursor=str(page), detail={"titles": titles[:50]})
        if "job_feeds" in src:
            self._task(c, rid, sid, 1, "job_feeds", "all")

    def _titles(self, p: dict) -> list[str]:
        titles: list[str] = []
        for t in p["contact_types"]:
            titles += TYPE_TITLES.get(t, [])
        if "remote" in p["views"]:
            titles += REMOTE_TITLES
        for cc in p["countries"]:
            for t in p["contact_types"]:
                titles += LOCAL_TITLES.get(cc, {}).get(t, [])
        return list(dict.fromkeys(titles))

    def request_pause(self, run_id: str) -> None:
        self.db.execute("UPDATE runs SET pause_requested=1 WHERE id=?", (run_id,))

    def _paused(self, run_id: str) -> bool:
        return bool(self.db.scalar("SELECT pause_requested FROM runs WHERE id=?", (run_id,)))

    def params(self, run_id: str) -> dict:
        run = self.db.one("SELECT params FROM runs WHERE id=?", (run_id,))
        if not run:
            raise SearchError("unknown run")
        return jloads(run["params"], {})

    # ------------------------------------------------------------------------------------------- run loop
    def run(self, run_id: str) -> dict:
        p = self.params(run_id)
        self.db.execute("UPDATE runs SET status='running', pause_requested=0, pid=? WHERE id=?", (os.getpid(), run_id))
        for stage in (1, 2, 3):
            if stage == 2:
                with self.db.tx() as c:   # idempotent: a resumed run adds only companies it has not planned yet
                    self._plan_stage2(c, run_id, p)
            if self._run_stage(run_id, stage, p) == "paused":
                return self._finish(run_id, "paused")
        waiting = self.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND state='queued'", (run_id,))
        return self._finish(run_id, "partial" if waiting else "finished")

    def _due(self, run_id: str, stage: int) -> list[dict]:
        now = clock.now_iso()
        return self.db.all("SELECT * FROM search_tasks WHERE run_id=? AND stage=? AND state='queued' AND "
                           "(next_at IS NULL OR next_at <= ?) ORDER BY created_at, id", (run_id, stage, now))

    def _run_stage(self, run_id: str, stage: int, p: dict) -> str:
        """Fetch in worker threads, apply in this thread. Pause lets in-flight tasks finish; the rest stay queued."""
        retry_limit = int(self.ps.get("task_retry_limit", 4))
        while True:
            queue = self._due(run_id, stage)
            if not queue:
                return "done"
            paused = False
            with cf.ThreadPoolExecutor(max_workers=self.max_workers) as pool:
                pending: dict = {}
                while queue or pending:
                    while queue and len(pending) < self.max_workers and not paused:
                        t = queue.pop(0)
                        self.db.execute("UPDATE search_tasks SET state='running' WHERE id=?", (t["id"],))
                        pending[pool.submit(self._fetch_task, t, p)] = t
                    if not pending:
                        break
                    done, _ = cf.wait(list(pending), return_when=cf.FIRST_COMPLETED)
                    for fut in done:
                        t = pending.pop(fut)
                        try:
                            self._apply_task(t, fut.result(), p)
                        except (FetchError, BlockedDestination, optional.ServiceDisabled, optional.BudgetExceeded,
                                RuntimeError, ValueError, OSError) as exc:
                            self._fail(t, exc, retry_limit)
                        except Exception as exc:  # pragma: no cover - one bad task never stops the search
                            log.error("task %s failed: %s", t["kind"], exc)
                            self._fail(t, exc, 0)
                        done_n = self.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND state NOT IN "
                                                "('queued','running')", (run_id,))
                        log.info("[people search] %s %s: done (%s tasks finished)", t["kind"], t["target"][:60], done_n)
                    if not paused and self._paused(run_id):
                        paused = True
                        queue = []
            if paused:
                return "paused"

    def _fail(self, t: dict, exc: Exception, retry_limit: int) -> None:
        msg = str(exc)[:300]
        transient = getattr(exc, "transient", False) or getattr(exc, "status", None) in (429, 503)
        if isinstance(exc, (optional.ServiceDisabled, optional.BudgetExceeded)):
            state = "skipped"
        elif transient and t["attempts"] + 1 < retry_limit:
            delay = max(float(getattr(exc, "retry_after", 0) or 0), 60.0 * (2 ** t["attempts"]))
            self.db.execute("UPDATE search_tasks SET state='queued', attempts=attempts+1, next_at=?, result=? WHERE id=?",
                            (clock.iso(clock.now() + timedelta(seconds=min(delay, 3600))), jdumps({"error": msg}), t["id"]))
            return
        else:
            state = "failed"
        self.db.execute("UPDATE search_tasks SET state=?, attempts=attempts+1, finished_at=?, result=? WHERE id=?",
                        (state, clock.now_iso(), jdumps({"error": msg}), t["id"]))
        connector = TASK_CONNECTOR.get(t["kind"])
        if state == "failed" and connector and not isinstance(exc, optional.QuotaExhausted):
            # Shown in Settings → Connectors until the next successful call; the connector stays retryable.
            set_state(self.db, connector, "failed", f"last call failed: {msg}", error=msg)
        if isinstance(exc, (optional.QuotaExhausted, optional.BudgetExceeded)):
            # Stop calling this provider for the rest of the run; free discovery carries on.
            kinds = {"hunter": ("hunter",), "apollo_people": ("apollo_people", "apollo_titles"),
                     "apollo_titles": ("apollo_people", "apollo_titles"), "apollo_enrich": ("apollo_enrich",),
                     "snov": ("snov",), "search_api": ("search_api",)}.get(t["kind"], (t["kind"],))
            n = self.db.execute(f"UPDATE search_tasks SET state='skipped', result=? WHERE run_id=? AND state='queued' AND "
                                f"kind IN ({','.join('?' * len(kinds))})",
                                [jdumps({"reason": f"provider stopped: {msg}"}), t["run_id"], *kinds])
            log.info("%s stopped for this run (%s); %d task(s) skipped; free discovery continues", t["kind"], msg, n)

    def _done(self, t: dict, result: dict, state: str = "done") -> None:
        self.db.execute("UPDATE search_tasks SET state=?, finished_at=?, result=? WHERE id=?",
                        (state, clock.now_iso(), jdumps(result), t["id"]))

    # ------------------------------------------------------------------------------------------- fetch (threads)
    def _fetch_task(self, t: dict, p: dict):
        kind = t["kind"]
        if kind == "remoteintech":
            return remoteintech.fetch(self.fetcher, self.feed_max)
        if kind == "himalayas":
            url = himalayas.search_url(t["target"], country=jloads(t["detail"], {}).get("country"), page=int(t["cursor"] or 1))
            return himalayas.fetch_page(self.fetcher, url) + (url,)
        if kind == "directory_page":
            ok, why = self.robots.allowed(t["target"])
            if not ok:
                raise FetchError(f"not fetched: {why}")
            resp = self.fetcher.get(t["target"], max_bytes=self.page_max, accept="text/html,*/*;q=0.5")
            if resp.status >= 400:
                raise FetchError(f"HTTP {resp.status}", status=resp.status)
            return resp.final_url, resp.body.decode("utf-8", errors="replace")
        if kind == "verify_domain":
            emp = self.db.one("SELECT * FROM employers WHERE id=?", (t["employer_id"],))
            dom = (emp or {}).get("candidate_domain")
            if not dom:
                return None
            page = self.crawler.fetch(f"https://{dom}/")
            return dom, page
        if kind == "crawl":
            emp = self.db.one("SELECT * FROM employers WHERE id=?", (t["employer_id"],))
            if not emp or not emp.get("official_domain"):
                return None
            extra = [r["careers_url"] for r in self.db.all("SELECT careers_url FROM directory_entries WHERE employer_id=? "
                                                          "AND careers_url IS NOT NULL", (emp["id"],))]
            return self.crawler.crawl(emp, extra)
        if kind == "verify_source":
            emp = self.db.one("SELECT * FROM employers WHERE id=?", (t["employer_id"],))
            res = CrawlResult(employer_id=t["employer_id"])
            try:
                res.pages.append(self.crawler.fetch(t["target"]))
            except (FetchError, BlockedDestination) as exc:
                res.errors.append(str(exc))
            return emp, res
        if kind in ("hunter", "apollo_people", "apollo_titles", "apollo_enrich", "snov", "search_api"):
            return self._fetch_provider(t, p)
        if kind in ("domains", "selected", "registry", "job_feeds"):
            return None
        raise ValueError(f"unknown task kind {kind}")

    def _run_used(self, t: dict, service: str) -> float:
        rows = self.db.all("SELECT result FROM search_tasks WHERE run_id=? AND state='done' AND kind IN (?, ?)",
                           (t["run_id"], t["kind"], service))
        return sum(float(jloads(r["result"], {}).get("units") or 0) for r in rows)

    def _fetch_provider(self, t: dict, p: dict):
        cap = p["caps"].get({"apollo_people": "apollo_search", "apollo_titles": "apollo_search"}.get(t["kind"], t["kind"]))
        emp = self.db.one("SELECT * FROM employers WHERE id=?", (t["employer_id"],)) if t["employer_id"] else None
        if t["kind"] == "hunter":
            prov = optional.HunterDomainSearch(self.db, http=self.http)
            return emp, prov.fetch(emp["official_domain"], confirm=True, offset=int(t["cursor"] or 0), run_cap=cap,
                                   run_used=self._run_used(t, "hunter"))
        if t["kind"] == "apollo_people":
            prov = optional.ApolloPeopleSearch(self.db, http=self.http)
            return emp, prov.fetch(confirm=True, domains=[emp["official_domain"]], titles=self._titles(p),
                                   page=int(t["cursor"] or 1), run_cap=cap, run_used=self._run_used(t, "apollo_titles"))
        if t["kind"] == "apollo_titles":
            prov = optional.ApolloPeopleSearch(self.db, http=self.http)
            locs = [geo.country_name(cc) for cc in p["countries"]]
            return None, prov.fetch(confirm=True, titles=jloads(t["detail"], {}).get("titles") or self._titles(p),
                                    org_locations=locs, page=int(t["cursor"] or 1), run_cap=cap,
                                    run_used=self._run_used(t, "apollo_people"))
        if t["kind"] == "apollo_enrich":
            prov = optional.ApolloEnrichment(self.db, http=self.http)
            return emp, prov.fetch(t["target"], confirm=True, run_cap=cap, run_used=self._run_used(t, "apollo_enrich"))
        if t["kind"] == "snov":
            kw = {"sleep": self.sleep} if self.sleep else {}
            prov = optional.SnovProspects(self.db, http=self.http, **kw)
            positions = self._titles(p)[:10]
            prospects = prov.fetch_prospects(emp["official_domain"], confirm=True, positions=positions,
                                             page=int(t["cursor"] or 1), run_cap=cap, run_used=self._run_used(t, "snov"))
            emails = []
            used = self._run_used(t, "snov") + prospects.units
            for rec in prospects.records:
                if not rec.get("search_emails_start"):
                    continue
                try:
                    er = prov.fetch_emails(rec["search_emails_start"], confirm=True, run_cap=cap, run_used=used)
                except optional.BudgetExceeded:
                    break
                used += er.units
                emails.append((rec, er))
            return emp, prospects, emails
        if t["kind"] == "search_api":
            prov = optional.BraveSearch(self.db, http=self.http)
            return emp, prov.fetch(t["target"], confirm=True, run_cap=cap, run_used=self._run_used(t, "search_api"))
        raise ValueError(t["kind"])

    # ------------------------------------------------------------------------------------------- apply (main thread)
    def _apply_task(self, t: dict, fetched, p: dict) -> None:
        kind = t["kind"]
        fn = getattr(self, f"_apply_{kind}")
        result = fn(t, fetched, p) or {}
        self._done(t, result, result.pop("_state", "done"))

    def _employer_from_lead(self, c, *, name: str, domain: str | None, origin: str, hq: str | None = None,
                            verified: bool = False) -> str:
        reg = registrable(domain) if domain else None
        row = None
        if reg:
            row = c.execute("SELECT * FROM employers WHERE official_domain=? OR candidate_domain=? LIMIT 1", (reg, reg)).fetchone()
        if row is None:
            row = c.execute("SELECT * FROM employers WHERE lower(name)=lower(?) LIMIT 1", (name,)).fetchone()
            if row and reg and row.get("official_domain") and row["official_domain"] != reg:
                row = None
        now = clock.now_iso()
        if row:
            if reg and not row.get("official_domain") and not row.get("candidate_domain"):
                if verified:
                    pstore.set_domain(c, row["id"], reg, "verified", f"added by you ({origin})")
                else:
                    c.execute("UPDATE employers SET candidate_domain=?, domain_status='candidate', domain_evidence=? WHERE id=?",
                              (reg, f"suggested by {origin}", row["id"]))
            if hq and not row.get("hq_country"):
                c.execute("UPDATE employers SET hq_country=? WHERE id=?", (hq, row["id"]))
            return row["id"]
        eid = stable_id("emp", reg or fold(name))
        if c.execute("SELECT 1 FROM employers WHERE id=?", (eid,)).fetchone():
            return eid
        c.execute("INSERT INTO employers(id, name, official_domain, candidate_domain, domain_status, domain_evidence, hq_country,"
                  " origin, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
                  (eid, name[:120], reg if verified else None, None if verified else reg,
                   "verified" if verified and reg else ("candidate" if reg else "needs_domain"),
                   f"added by you ({origin})" if verified else (f"suggested by {origin}" if reg else "no website known yet"),
                   hq, origin, now, now))
        return eid

    def _apply_remoteintech(self, t, fetched, p):
        profiles, url, sha = fetched
        now = clock.now_iso()
        touched = []
        with self.db.tx() as c:
            for prof in profiles:
                dom = jstore.host_domain(prof["website"]) if prof["website"] else None
                eid = self._employer_from_lead(c, name=prof["name"], domain=dom, origin="remoteintech")
                prev = c.execute("SELECT content_sha256 FROM directory_entries WHERE directory='remoteintech' AND entry_url=?",
                                 (prof["entry_url"],)).fetchone()
                c.execute("INSERT INTO directory_entries(id, directory, entry_url, employer_id, name, website, careers_url, region,"
                          " remote_policy, payload, content_sha256, first_seen_at, checked_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) "
                          "ON CONFLICT(directory, entry_url) DO UPDATE SET employer_id=excluded.employer_id, "
                          "name=excluded.name, website=excluded.website, careers_url=excluded.careers_url, region=excluded.region,"
                          " remote_policy=excluded.remote_policy, payload=excluded.payload, "
                          "content_sha256=excluded.content_sha256, checked_at=excluded.checked_at",
                          (stable_id("dir", "remoteintech", prof["slug"]), "remoteintech", prof["entry_url"], eid,
                           prof["name"], prof["website"], prof["careers_url"], prof["region"], prof["remote_policy"],
                           jdumps({k: prof[k] for k in ("technologies", "company_size", "blurb", "how_to_apply", "updated_at")}),
                           prof["content_sha256"], now, now))
                c.execute("UPDATE employers SET technologies=?, company_size=COALESCE(company_size, ?), directory_checked_at=?, "
                          "notes=COALESCE(notes, ?) WHERE id=?",
                          (jdumps(prof["technologies"]), prof["company_size"], now, prof["blurb"][:300] or None, eid))
                if not prev or prev["content_sha256"] != prof["content_sha256"]:
                    c.execute("DELETE FROM employer_evidence WHERE employer_id=? AND scope='directory' AND source_url=?",
                              (eid, prof["entry_url"]))
                    for s in el.directory_signals(prof["region"], prof["remote_policy"], source_url=prof["entry_url"],
                                                  checked_at=now, region_text=prof["region_text"],
                                                  remote_text=prof["remote_status"]):
                        pstore.record_employer_evidence(c, eid, kind=s.kind, value=s.value, scope="directory",
                                                        source_kind="remoteintech", source_url=prof["entry_url"],
                                                        excerpt=s.excerpt, checked_at=now)
                    pstore.refresh_remote_label(c, eid)
                else:
                    c.execute("UPDATE employer_evidence SET checked_at=? WHERE employer_id=? AND source_url=?",
                              (now, eid, prof["entry_url"]))
                touched.append(eid)
            set_state(self.db, "remoteintech", "ok", f"{len(profiles)} profiles read from {url}",
                      {"profiles": len(profiles)}, success=True, conn=c)
        return {"employers": touched, "profiles": len(profiles), "archive_sha256": sha}

    def _apply_himalayas(self, t, fetched, p):
        jobs, raw, url = fetched
        now = clock.now_iso()
        touched = []
        comps = himalayas.companies_from_jobs(jobs)
        with self.db.tx() as c:
            for slug, comp in comps.items():
                eid = self._employer_from_lead(c, name=comp["name"], domain=comp["domain"], origin="himalayas")
                c.execute("INSERT INTO directory_entries(id, directory, entry_url, employer_id, name, website, payload, "
                          "content_sha256, first_seen_at, checked_at) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(directory, "
                          "entry_url) DO UPDATE SET employer_id=excluded.employer_id, payload=excluded.payload, "
                          "content_sha256=excluded.content_sha256, checked_at=excluded.checked_at",
                          (stable_id("dir", "himalayas", slug), "himalayas", comp["entry_url"], eid, comp["name"],
                           comp["domain"], jdumps({"listings": comp["listings"][:20], "query": t["target"]}),
                           comp["content_sha256"], now, now))
                for lst in comp["listings"][:20]:
                    for s in el.listing_signals(lst["locations"], lst["timezones"], source_url=comp["entry_url"],
                                                checked_at=now, title=lst["title"]):
                        pstore.record_employer_evidence(c, eid, kind=s.kind, value=f"{s.value or ''}|{lst['guid'] or lst['title']}",
                                                        scope="listing", source_kind="himalayas",
                                                        source_url=comp["entry_url"], excerpt=s.excerpt, checked_at=now)
                c.execute("UPDATE employers SET directory_checked_at=? WHERE id=?", (now, eid))
                pstore.refresh_remote_label(c, eid)
                touched.append(eid)
            set_state(self.db, "himalayas", "ok", f"{len(jobs)} listings, {len(comps)} companies ({url})",
                      {"listings": len(jobs), "companies": len(comps)}, success=True, conn=c)
        if not jobs:
            with self.db.tx() as c:
                c.execute("UPDATE search_tasks SET state='skipped', result=? WHERE run_id=? AND kind='himalayas' AND target=? "
                          "AND state='queued' AND CAST(cursor AS INTEGER) > ?",
                          (jdumps({"reason": "no more results"}), t["run_id"], t["target"], int(t["cursor"] or 1)))
        return {"employers": touched, "listings": len(jobs)}

    def _apply_directory_page(self, t, fetched, p):
        final_url, text = fetched
        now = clock.now_iso()
        comps = directories.companies_from_page(final_url, text)
        host = (urlsplit(final_url).hostname or "").lower()
        touched = []
        with self.db.tx() as c:
            jstore.upsert_source(c, kind="directory_page", locator=t["target"], employer_id=None, url=final_url, market=None,
                                 note="directory page (robots.txt checked)")
            for comp in comps:
                eid = self._employer_from_lead(c, name=comp["name"], domain=comp["domain"], origin=f"directory:{host}")
                c.execute("INSERT INTO directory_entries(id, directory, entry_url, employer_id, name, website, payload, "
                          "first_seen_at, checked_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(directory, entry_url) DO UPDATE "
                          "SET checked_at=excluded.checked_at, employer_id=excluded.employer_id",
                          (stable_id("dir", host, comp["domain"]), f"page:{host}", f"{final_url}#{comp['domain']}", eid,
                           comp["name"], comp["url"], jdumps({"page": final_url}), now, now))
                touched.append(eid)
            set_state(self.db, "directory_pages", "ok", f"{len(comps)} companies from {final_url}", {"companies": len(comps)},
                      success=True, conn=c)
        return {"employers": touched, "companies": len(comps)}

    def _apply_domains(self, t, fetched, p):
        touched = []
        with self.db.tx() as c:
            for d in jloads(t["detail"], {}).get("domains", []):
                eid = self._employer_from_lead(c, name=d, domain=d, origin="your domain list", verified=True)
                touched.append(eid)
        return {"employers": touched}

    def _apply_selected(self, t, fetched, p):
        d = jloads(t["detail"], {})
        ids = list(d.get("employer_ids") or [])
        if d.get("list_id"):
            ids += [r["employer_id"] for r in self.db.all("SELECT employer_id FROM company_list_members WHERE list_id=?",
                                                          (d["list_id"],))]
        return {"employers": [i for i in dict.fromkeys(ids) if self.db.one("SELECT 1 AS x FROM employers WHERE id=?", (i,))]}

    def _apply_registry(self, t, fetched, p):
        rows = self.db.all("SELECT id FROM employers WHERE excluded=0")
        return {"employers": [r["id"] for r in rows]}

    def _apply_job_feeds(self, t, fetched, p):
        from ..discovery.runner import DiscoveryRunner

        runner = DiscoveryRunner(self.db, self.keys, self.fetcher, allow_reserved=self.allow_reserved)
        rid = runner.create_run("refresh", {"force": p.get("force")})
        totals = runner.run(rid)
        return {"job_run": rid, "jobs_seen": totals.get("jobs_seen", 0)}

    # ------------------------------------------------------------------------------------------- stage 2 planning
    def _scope(self, run_id: str, p: dict) -> list[tuple[dict, list[str], float]]:
        explicit, broad = set(), set()
        for r in self.db.all("SELECT kind, result FROM search_tasks WHERE run_id=? AND stage=1 AND state='done'", (run_id,)):
            res = jloads(r["result"], {})
            (explicit if r["kind"] in ("domains", "selected") else broad).update(res.get("employers") or [])
        roles = [r for r in all_roles(merged_custom_roles(self.db)) if r["id"] in p["roles"]]
        out = []
        for eid in explicit | broad:
            emp = self.db.one("SELECT * FROM employers WHERE id=?", (eid,))
            if not emp or emp.get("excluded"):
                continue
            views = in_scope(emp, p)
            if eid in explicit:
                views = views or list(p["views"])
            elif not views:
                continue
            if views == ["remote"] and emp.get("remote_label") == "india_excluded":
                continue  # confirmed geographic mismatch for the only view it belongs to: kept visible, not crawled
            out.append((emp, views, company_field_score(emp, p["fields"], roles) + (5 if eid in explicit else 0)))
        out.sort(key=lambda x: -x[2])
        if p.get("max_companies"):
            out = out[: p["max_companies"]]
        return out

    def _plan_stage2(self, c, run_id: str, p: dict) -> None:
        sid = jloads(c.execute("SELECT params FROM runs WHERE id=?", (run_id,)).fetchone()["params"], {}).get("search_id")
        recheck = timedelta(days=int(self.ps.get("recheck_days", 14)))
        src = set(p["sources"])
        scope = self._scope(run_id, p)
        for emp, views, score in scope:
            eid = emp["id"]
            det = {"views": views, "score": score}
            if not emp.get("official_domain") and emp.get("candidate_domain"):
                self._task(c, run_id, sid, 2, "verify_domain", eid, employer_id=eid, detail=det)
                continue
            if not emp.get("official_domain"):
                continue
            fresh = emp.get("people_checked_at") and clock.parse_iso(emp["people_checked_at"]) and \
                clock.now() - clock.parse_iso(emp["people_checked_at"]) < recheck
            if "websites" in src and (p.get("force") or not fresh):
                self._task(c, run_id, sid, 2, "crawl", eid, employer_id=eid, detail=det)
            elif "websites" in src:
                self._task(c, run_id, sid, 2, "crawl_skip", eid, employer_id=eid, detail={**det, "reason": "checked recently"})
            self._plan_providers(c, run_id, sid, emp, p, det)
        c.execute("UPDATE search_tasks SET state='skipped', result=? WHERE run_id=? AND kind='crawl_skip'",
                  (jdumps({"reason": f"people checked within {self.ps.get('recheck_days', 14)} days; use 'force' to refresh"}),
                   run_id))

    def _plan_providers(self, c, run_id, sid, emp, p, det) -> None:
        src = set(p["sources"])
        eid = emp["id"]
        if "hunter" in src:
            self._task(c, run_id, sid, 2, "hunter", eid, employer_id=eid, cursor="0", detail=det)
        if "apollo_search" in src:
            self._task(c, run_id, sid, 2, "apollo_people", eid, employer_id=eid, cursor="1", detail=det)
        if "snov" in src:
            self._task(c, run_id, sid, 2, "snov", eid, employer_id=eid, cursor="1", detail=det)
        if "search_api" in src:
            for q in self.queries(emp, p):
                self._task(c, run_id, sid, 2, "search_api", q, employer_id=eid, detail=det)

    def queries(self, emp: dict, p: dict) -> list[str]:
        roles = [r for r in all_roles(merged_custom_roles(self.db)) if r["id"] in p["roles"]] or all_roles()[:1]
        team = roles[0]["team"]
        out = []
        for tpl in QUERY_TEMPLATES:
            q = tpl.format(domain=emp["official_domain"], company=emp["name"], team=team)
            if not any(w in fold(q) for w in FORBIDDEN_QUERY_WORDS):
                out.append(q)
        for cc in p["countries"]:
            local = [w for t in p["contact_types"] for w in LOCAL_TITLES.get(cc, {}).get(t, [])][:3]
            if local:
                out.append(f'site:{emp["official_domain"]} (' + " OR ".join(f'"{w}"' for w in local) + ")")
        return out

    # ------------------------------------------------------------------------------------------- stage 2 apply
    def _apply_verify_domain(self, t, fetched, p):
        if not fetched:
            return {"_state": "skipped", "reason": "no candidate domain"}
        dom, page = fetched
        with self.db.tx() as c:
            emp = c.execute("SELECT * FROM employers WHERE id=?", (t["employer_id"],)).fetchone()
            ev = homepage_names_company(page, emp["name"], dom)
            if ev:
                pstore.set_domain(c, emp["id"], dom, "verified", ev)
                emp = c.execute("SELECT * FROM employers WHERE id=?", (emp["id"],)).fetchone()
                if emp.get("official_domain"):
                    det = jloads(t["detail"], {})
                    sid = t["search_id"]
                    if "websites" in p["sources"]:
                        self._task(c, t["run_id"], sid, 2, "crawl", emp["id"], employer_id=emp["id"], detail=det)
                    self._plan_providers(c, t["run_id"], sid, emp, p, det)
                return {"verified": True, "evidence": ev}
            c.execute("UPDATE employers SET domain_status='unverified', domain_evidence=? WHERE id=?",
                      (f"homepage {page.final_url} does not name “{emp['name']}”; not crawled", emp["id"]))
        return {"verified": False}

    def _apply_crawl(self, t, fetched, p):
        if fetched is None:
            return {"_state": "skipped", "reason": "no verified domain"}
        with self.db.tx() as c:
            emp = c.execute("SELECT * FROM employers WHERE id=?", (t["employer_id"],)).fetchone()
            stats = apply_crawl(c, self.keys, emp, fetched, allow_reserved=self.allow_reserved,
                                store_jobs=bool(p.get("include_jobs")))
        stats["errors"] = fetched.errors[:5]
        stats["robots_skipped"] = len(fetched.skipped)
        if any("rate limited" in e for e in fetched.errors) and not fetched.pages:
            raise FetchError("rate limited by the company site", status=429, transient=True)
        return stats

    def _apply_verify_source(self, t, fetched, p):
        emp, res = fetched
        if not res.pages:
            return {"_state": "failed", "errors": res.errors}
        with self.db.tx() as c:
            stats = apply_crawl(c, self.keys, emp, res, allow_reserved=self.allow_reserved)
        return stats

    def _apply_hunter(self, t, fetched, p):
        emp, res = fetched
        stats = {"units": res.units, "people": 0, "provider_reported": 0, "inferred": 0, "unsupported": 0}
        with self.db.tx() as c:
            for e in res.records:
                name = " ".join(x for x in [e.get("first_name"), e.get("last_name")] if x) or None
                kind = "inbox" if (e.get("type") == "generic" or not name) else "person"
                sources = [s for s in (e.get("sources") or []) if str(s.get("uri", "")).startswith(("http://", "https://"))]
                r = pstore.store_provider_address(
                    c, self.keys, emp, provider="hunter", address=e["value"], address_class=e["class"], record=e,
                    raw_text=res.raw, endpoint=res.endpoint.split("&")[0] if "api_key" in res.endpoint else res.endpoint,
                    name=name, title=e.get("position"), confidence=e.get("confidence"), kind=kind,
                    profile_url=e.get("linkedin"), verification=(e.get("verification") or {}).get("status"), sources=sources)
                stats[r.get("class") if r.get("class") in stats else "unsupported"] += 1
                stats["people"] += 1 if name else 0
                if e["class"] == "provider_reported":
                    for s in sources[:3]:
                        host = (urlsplit(s["uri"]).hostname or "").lower()
                        dom = emp.get("official_domain") or ""
                        if dom and (host == dom or host.endswith("." + dom)):
                            self._task(c, t["run_id"], t["search_id"], 3, "verify_source", s["uri"],
                                       employer_id=emp["id"])
            if res.records and len(res.records) >= 10 and (res.total or 0) > int(t["cursor"] or 0) + len(res.records):
                self._task(c, t["run_id"], t["search_id"], 2, "hunter", emp["id"], employer_id=emp["id"],
                           cursor=str(int(t["cursor"] or 0) + len(res.records)))
            pstore.best_routes(c, emp["id"])
            set_state(self.db, "hunter", "ok", f"{emp['official_domain']}: {len(res.records)} records", stats,
                      success=True, conn=c)
        return stats

    def _apply_people_list(self, c, emp, recs, source_ref_prefix):
        n = 0
        for r in recs:
            first, obf = r.get("first_name") or "", r.get("last_name_obfuscated") or ""
            if not first:
                continue
            info = classify_title(r.get("title"))
            if info.contact_type == "other":
                continue
            name = f"{first} {obf}".strip() if obf else first
            pstore.upsert_person(c, emp, name=name, title=r.get("title"), source_kind="provider:apollo",
                                 source_ref=f"{source_ref_prefix}{r.get('id')}", provider_record=r.get("id"),
                                 obfuscated=(first, obf) if obf else None,
                                 excerpt=jdumps({k: r.get(k) for k in ("first_name", "last_name_obfuscated", "title",
                                                                        "has_email")}))
            n += 1
        return n

    def _apply_apollo_people(self, t, fetched, p):
        emp, res = fetched
        with self.db.tx() as c:
            n = self._apply_people_list(c, emp, res.records, "apollo:person:")
            if len(res.records) >= 100 and int(t["cursor"] or 1) < 5:
                self._task(c, t["run_id"], t["search_id"], 2, "apollo_people", emp["id"], employer_id=emp["id"],
                           cursor=str(int(t["cursor"] or 1) + 1))
            if "apollo_enrich" in p["sources"]:
                for r in res.records:
                    if r.get("has_email") and r.get("id"):
                        self._task(c, t["run_id"], t["search_id"], 3, "apollo_enrich", r["id"], employer_id=emp["id"])
            pstore.best_routes(c, emp["id"])
            set_state(self.db, "apollo_search", "ok", f"{len(res.records)} people (no addresses)",
                      {"people": len(res.records)}, success=True, conn=c)
        return {"units": res.units, "people": n}

    def _apply_apollo_titles(self, t, fetched, p):
        _none, res = fetched
        touched = set()
        with self.db.tx() as c:
            for r in res.records:
                org = (r.get("organization_name") or "").strip()
                if not org:
                    continue
                eid = self._employer_from_lead(c, name=org, domain=None, origin="apollo")
                emp = c.execute("SELECT * FROM employers WHERE id=?", (eid,)).fetchone()
                self._apply_people_list(c, emp, [r], "apollo:person:")
                touched.add(eid)
            set_state(self.db, "apollo_search", "ok", f"title search: {len(res.records)} people across firms",
                      {"people": len(res.records)}, success=True, conn=c)
        return {"units": res.units, "employers": sorted(touched)}

    def _apply_apollo_enrich(self, t, fetched, p):
        emp, res = fetched
        rec = res.records[0] if res.records else {}
        out = {"units": res.units, "class": None}
        email = (rec.get("email") or "").strip()
        dom = emp.get("official_domain") or ""
        if not email:
            return {**out, "class": "unavailable"}
        if registrable(email.rsplit("@", 1)[-1]) != registrable(dom):
            return {**out, "class": "dropped_not_work_address"}   # never store non-work addresses
        with self.db.tx() as c:
            r = pstore.store_provider_address(c, self.keys, emp, provider="apollo", address=email,
                                              address_class=optional.apollo_email_class(rec.get("email_status")),
                                              record=rec, raw_text=res.raw, endpoint=f"{res.endpoint}?id={rec.get('id')}",
                                              name=rec.get("name"), title=rec.get("title"), confidence=None,
                                              location=", ".join(x for x in [rec.get("city"), rec.get("country")] if x) or None,
                                              profile_url=rec.get("linkedin_url"), verification=rec.get("email_status"))
            pstore.best_routes(c, emp["id"])
        return {**out, "class": r.get("class")}

    def _apply_snov(self, t, fetched, p):
        emp, prospects, emails = fetched
        stats = {"units": prospects.units + sum(e.units for _r, e in emails), "people": 0, "provider_reported": 0,
                 "unsupported": 0}
        by_name = {id(r): er for r, er in emails}
        with self.db.tx() as c:
            for rec in prospects.records:
                name = " ".join(x for x in [rec.get("first_name"), rec.get("last_name")] if x)
                if not name:
                    continue
                info = classify_title(rec.get("position"))
                if info.contact_type == "other":
                    continue
                er = by_name.get(id(rec))
                stored = False
                for e in (er.records if er else []):
                    addr = (e.get("email") or "").strip()
                    if not addr or registrable(addr.rsplit("@", 1)[-1]) != registrable(emp["official_domain"]):
                        continue
                    cls = "provider_reported" if (e.get("smtp_status") or "").lower() == "valid" else "unsupported"
                    pstore.store_provider_address(c, self.keys, emp, provider="snov", address=addr, address_class=cls,
                                                  record={**rec, **e}, raw_text=er.raw, endpoint=er.endpoint, name=name,
                                                  title=rec.get("position"), confidence=None,
                                                  verification=f"smtp {e.get('smtp_status')}")
                    stats[cls] += 1
                    stored = True
                    break
                if not stored:
                    pstore.upsert_person(c, emp, name=name, title=rec.get("position"), source_kind="provider:snov",
                                         source_ref=prospects.endpoint, excerpt=None)
                stats["people"] += 1
            pstore.best_routes(c, emp["id"])
            set_state(self.db, "snov", "ok", f"{emp['official_domain']}: {stats['people']} prospects", stats, success=True,
                      conn=c)
        return stats

    def _apply_search_api(self, t, fetched, p):
        emp, res = fetched
        dom = emp.get("official_domain") or ""
        queued, leads = 0, 0
        with self.db.tx() as c:
            for r in res.records:
                host = (urlsplit(r["url"]).hostname or "").lower()
                if dom and (host == dom or host.endswith("." + dom)):
                    self._task(c, t["run_id"], t["search_id"], 3, "verify_source", r["url"], employer_id=emp["id"])
                    queued += 1
                else:
                    c.execute("INSERT INTO leads_inbox(id, kind, payload, state, note, created_at) VALUES(?,?,?,?,?,?)",
                              (random_id("lead"), "search_result", jdumps({"employer_id": emp["id"], **r}), "new",
                               "off-site result: open it yourself; not fetched automatically", clock.now_iso()))
                    leads += 1
        return {"units": res.units, "queued_pages": queued, "leads": leads}

    def _apply_crawl_skip(self, t, fetched, p):
        return {"_state": "skipped", "reason": "checked recently"}

    # ------------------------------------------------------------------------------------------- finish
    def _finish(self, run_id: str, status: str) -> dict:
        totals = self.summary(run_id)
        self.db.execute("UPDATE runs SET status=?, finished_at=?, counts=?, report=? WHERE id=?",
                        (status, clock.now_iso(), jdumps(totals), self.report(totals, status), run_id))
        self.db.audit("discovery", f"people_search.{status}", "run", run_id, {k: v for k, v in totals.items()
                                                                              if not isinstance(v, (dict, list))})
        return {**totals, "status": status}

    def summary(self, run_id: str) -> dict:
        tasks = self.db.all("SELECT kind, state, COUNT(*) AS n FROM search_tasks WHERE run_id=? GROUP BY 1,2", (run_id,))
        by_kind: dict = {}
        for r in tasks:
            by_kind.setdefault(r["kind"], {})[r["state"]] = r["n"]
        emp_ids = set()
        for r in self.db.all("SELECT employer_id, result, kind, stage FROM search_tasks WHERE run_id=? AND state IN "
                             "('done','skipped')", (run_id,)):
            if r["employer_id"]:
                emp_ids.add(r["employer_id"])
        people = self.db.scalar(f"SELECT COUNT(*) FROM contacts WHERE employer_id IN ({','.join('?' * len(emp_ids)) or 'NULL'})",
                                list(emp_ids)) if emp_ids else 0
        pages = sum(int(jloads(r["result"], {}).get("pages") or 0) for r in self.db.all(
            "SELECT result FROM search_tasks WHERE run_id=? AND kind IN ('crawl','verify_source') AND state='done'", (run_id,)))
        return {"tasks": by_kind, "companies_in_scope": len(emp_ids), "people_at_those_companies": people,
                "pages_fetched": pages,
                "queued": self.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND state='queued'", (run_id,)),
                "failed": self.db.scalar("SELECT COUNT(*) FROM search_tasks WHERE run_id=? AND state='failed'", (run_id,))}

    def report(self, totals: dict, status: str) -> str:
        lines = [f"People search {status}: {totals['companies_in_scope']} companies in scope, "
                 f"{totals['people_at_those_companies']} people recorded there, {totals['pages_fetched']} pages fetched."]
        if totals["queued"]:
            lines.append(f"{totals['queued']} task(s) wait for a retry; resume the search to continue.")
        if totals["failed"]:
            lines.append(f"{totals['failed']} task(s) failed (details in the task list).")
        return " ".join(lines)
