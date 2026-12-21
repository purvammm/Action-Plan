"""Crawl a company's own public pages for people, published work addresses and remote-work statements.

Fetching happens in worker threads (SafeFetcher: public IPs only, size limits, per-host pacing, Retry-After);
robots.txt is checked for every page. Applying results happens in the discovery process's main thread, which is
the only place addresses are sealed. A page budget per company keeps the crawl polite; it never limits how many
people are recorded from the pages fetched.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from urllib.parse import urlsplit

from ..discovery import classify as jobclass
from ..discovery import contacts as cx
from ..discovery.adapters.pages import PageResult, parse_page, people_links
from ..net.fetch import BlockedDestination, FetchError
from ..util import clock
from ..util.text import fold, jdumps, jloads
from . import eligibility as el
from . import store as pstore
from .extract import extract_people
from .roles import classify_title

RULES_VERSION = 1
_LEGAL = {"inc", "ltd", "llc", "gmbh", "plc", "pvt", "private", "limited", "corp", "corporation", "co", "the", "and",
          "group", "holdings", "technologies", "technology", "labs", "software", "solutions", "systems", "hq", "ai", "io"}


@dataclass
class CrawlResult:
    employer_id: str
    pages: list = field(default_factory=list)
    errors: list = field(default_factory=list)
    skipped: list = field(default_factory=list)


def name_tokens(name: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", fold(name or "")) if t not in _LEGAL and len(t) >= 3]


def homepage_names_company(page: PageResult, name: str, domain: str) -> str | None:
    """Evidence that a homepage belongs to the named company, or None."""
    toks = name_tokens(name)
    label = domain.split(".")[0]
    hay = fold(page.title + " " + page.text[:3000])
    site_name = None
    for o in page.jsonld or []:
        if isinstance(o, dict) and o.get("@type") in ("Organization", "Corporation", "WebSite") and o.get("name"):
            site_name = str(o["name"])
            break
    if site_name and toks and all(t in fold(site_name) for t in toks[:2]):
        return f"schema.org name “{site_name}” on {page.final_url}"
    if toks and all(t in hay for t in toks[:2]):
        return f"page title/text names “{name}” ({page.final_url})"
    if toks and (label in toks or "".join(toks) == label):
        return f"domain label “{label}” matches the company name"
    return None


class CompanyCrawler:
    def __init__(self, fetcher, robots, *, page_max: int = 2_000_000, pages_per_company: int = 12, depth: int = 2):
        self.fetcher = fetcher
        self.robots = robots
        self.page_max = page_max
        self.pages_per_company = max(1, int(pages_per_company))
        self.depth = max(0, int(depth))

    def fetch(self, url: str) -> PageResult:
        ok, why = self.robots.allowed(url)
        if not ok:
            raise FetchError(f"not fetched: {why}")
        resp = self.fetcher.get(url, max_bytes=self.page_max, accept="text/html,application/xhtml+xml,*/*;q=0.5")
        if resp.status >= 400:
            raise FetchError(f"HTTP {resp.status}", status=resp.status)
        return parse_page(url, resp.final_url, resp.status, resp.body, resp.headers.get("content-type", ""))

    def crawl(self, employer: dict, extra_urls: list[str] | None = None) -> CrawlResult:
        res = CrawlResult(employer_id=employer["id"])
        dom = employer.get("official_domain")
        if not dom:
            res.errors.append("no verified official domain")
            return res
        domains = {d for d in [dom] + jloads(employer.get("alias_domains"), []) if d}
        start = [f"https://{dom}/"]
        for u in [employer.get("careers_url")] + list(extra_urls or []):
            if u and (urlsplit(u).hostname or "").lower().endswith(dom) and u not in start:
                start.append(u)
        queue = [(u, 0) for u in start]
        seen: set[str] = set()
        while queue and len(res.pages) < self.pages_per_company:
            url, d = queue.pop(0)
            key = url.split("#", 1)[0].rstrip("/")
            if key in seen:
                continue
            seen.add(key)
            try:
                page = self.fetch(url)
            except (FetchError, BlockedDestination) as exc:
                (res.skipped if "robots" in str(exc) else res.errors).append(f"{url}: {exc}")
                if getattr(exc, "retry_after", None) or getattr(exc, "status", None) == 429:
                    res.errors.append("rate limited: stopped this company for now")
                    break
                continue
            seen.add(page.final_url.rstrip("/"))
            if not any((urlsplit(page.final_url).hostname or "").lower().endswith(x) for x in domains):
                res.skipped.append(f"{url}: redirected off the company site ({page.final_url})")
                continue
            res.pages.append(page)
            if d < self.depth:
                budget = self.pages_per_company - len(res.pages) - len(queue)
                if budget > 0:
                    for link in people_links(page, domains, budget, seen):
                        queue.append((link, d + 1))
        return res


def _team_locations(page: PageResult) -> set[str]:
    """Office and team locations the employer states (not where individual people live)."""
    if page.people_kind not in ("contact", "other", "careers", "remote_policy", "handbook"):
        return set()
    out = set()
    for line in page.text.split("\n"):
        line = line.strip()
        if not line or len(line) > 80 or len(line.split()) > 10:
            continue
        if re.search(r"\b(office|offices|hq|headquarters|headquartered|studio|hub|locations?|based in)\b", line, re.I):
            for part in re.split(r"[;|·]|\band\b", re.sub(r"^.*?(?:offices?|hq|headquarters|headquartered in|based in|"
                                                           r"locations?)\s*:?\s*", "", line, flags=re.I)):
                loc = jobclass.parse_location(part.strip())
                if loc.get("country"):
                    out.add(loc["country"])
    return out


def site_name(page: PageResult) -> str | None:
    for o in page.jsonld or []:
        if isinstance(o, dict) and o.get("@type") in ("Organization", "Corporation", "WebSite") and o.get("name"):
            n = " ".join(str(o["name"]).split())
            if 2 <= len(n) <= 60:
                return n
    parts = re.split(r"\s+[|–—-]\s+|\s*:\s+", (page.title or "").strip())
    if parts and 2 <= len(parts[0]) <= 40:
        return parts[0].strip()
    return None


def apply_crawl(c, keys, employer: dict, result: CrawlResult, *, allow_reserved: bool = False,
                store_jobs: bool = False) -> dict:
    """Record people, sealed addresses and employer evidence from crawled pages. Returns counts."""
    stats = {"pages": len(result.pages), "people_new": 0, "people_seen": 0, "addresses_sealed": 0,
             "addresses_excluded": 0, "skipped_irrelevant": 0, "no_contact": 0, "unchanged_pages": 0}
    now = clock.now_iso()
    eid = employer["id"]
    domains = {d for d in [employer.get("official_domain")] + jloads(employer.get("alias_domains"), []) if d}
    partners = set(jloads(employer.get("partner_domains"), []))
    team_locs = set(jloads(employer.get("team_locations"), []))
    if result.pages and employer["name"] in (employer.get("official_domain"), employer.get("candidate_domain")):
        nm = site_name(result.pages[0])
        if nm:
            c.execute("UPDATE employers SET name=? WHERE id=?", (nm[:120], eid))
            employer = {**employer, "name": nm[:120]}
    for pg in result.pages:
        prev = c.execute("SELECT content_sha256, rules_version FROM page_cache WHERE url=?", (pg.final_url,)).fetchone()
        basis = pg.text + "\n" + "\n".join(" ".join(cx.decode_mailto(m.get("raw", ""))) for m in pg.mailtos)
        from ..discovery import store as jstore
        jstore.record_evidence_presence(c, pg.final_url, basis, page=True)
        c.execute("INSERT INTO page_cache(url, employer_id, final_url, status, content_sha256, page_kind, fetched_at, "
                  "rules_version) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(url) DO UPDATE SET status=excluded.status, "
                  "content_sha256=excluded.content_sha256, page_kind=excluded.page_kind, fetched_at=excluded.fetched_at, "
                  "rules_version=excluded.rules_version, error=NULL",
                  (pg.final_url, eid, pg.final_url, pg.status, pg.raw_sha256, pg.people_kind, now, RULES_VERSION))
        if prev and prev["content_sha256"] == pg.raw_sha256 and int(prev["rules_version"] or 0) == RULES_VERSION:
            stats["unchanged_pages"] += 1
            for row in c.execute("SELECT contact_id FROM contact_sources WHERE source_ref=?", (pg.final_url,)).fetchall():
                c.execute("UPDATE contact_sources SET last_seen_at=? WHERE contact_id=? AND source_ref=?",
                          (now, row["contact_id"], pg.final_url))
                c.execute("UPDATE contacts SET last_seen_at=? WHERE id=?", (now, row["contact_id"]))
            continue
        # Employer instructions first: they can block every route at this employer.
        clean = cx._strip_nav(pg.text)
        portal = jobclass.portal_only(clean) if pg.page_kind in ("careers_page", "job_posting", "team_page") or \
            pg.people_kind in ("contact", "careers") else None
        nocontact = jobclass.no_contact(clean)
        if portal or nocontact:
            stats["no_contact"] += pstore.block_employer(c, eid, portal or nocontact, pg.final_url)
            employer = c.execute("SELECT * FROM employers WHERE id=?", (eid,)).fetchone()
        for s in el.text_signals(clean, scope="company", source_url=pg.final_url, checked_at=now):
            if s.kind in ("remote",) and pg.people_kind not in ("remote_policy", "careers", "handbook", "team", "other"):
                continue
            pstore.record_employer_evidence(c, eid, kind=s.kind, value=s.value, scope="company", source_kind="website",
                                            source_url=pg.final_url, excerpt=s.excerpt, checked_at=now)
        team_locs |= _team_locations(pg)
        if pg.page_kind == "careers_page" and not employer.get("careers_url"):
            c.execute("UPDATE employers SET careers_url=? WHERE id=?", (pg.final_url, eid))
            employer = {**employer, "careers_url": pg.final_url}
        if store_jobs and pg.jobs:
            for rec in pg.jobs:
                src = jstore.upsert_source(c, kind="page", locator=pg.final_url, employer_id=eid, url=pg.final_url,
                                           market=None, note="employer page (JSON-LD JobPosting)")
                jstore.upsert_job(c, employer_id=eid, source_id=src, source_kind="page", rec=rec, origin="page")
        name_toks = set(name_tokens(employer["name"]))
        people = [h for h in extract_people(pg)
                  if h.method == "jsonld" or not (name_toks and set(name_tokens(h.name)) <= name_toks)]
        attached: set[str] = set()
        for occ in cx.find_addresses(pg.text, pg.mailtos, allow_reserved):
            local = occ["address"].split("@", 1)[0]
            match = [p for p in people if cx._name_matches_local(p.name, local)]
            pname = match[0].name if len(match) == 1 else None
            ptitle = match[0].title if len(match) == 1 else None
            found = cx.assess(occ, text=pg.text, employer_domains=domains, partner_domains=partners,
                              employer_name=employer["name"], context_kind=pg.page_kind,
                              posting_portal_only=portal or nocontact, person_name=pname, person_title=ptitle)
            if found.state == "blocked":
                stats["addresses_excluded"] += 1
                continue
            loc = match[0].location if len(match) == 1 else None
            res = pstore.store_page_address(c, keys, employer, found, page_url=pg.final_url, basis_text=basis,
                                            content_sha256=pg.raw_sha256, source_id=None, location=loc)
            if res.get("stored"):
                stats["addresses_sealed"] += 1
                if pname:
                    attached.add(fold(pname))
        for p in people:
            if fold(p.name) in attached:
                continue
            info = classify_title(p.title)
            if info.contact_type == "other":
                stats["skipped_irrelevant"] += 1
                continue
            loc = jobclass.parse_location(p.location) if p.location else {}
            cid, created = pstore.upsert_person(c, employer, name=p.name, title=p.title, source_kind="page",
                                                source_ref=pg.final_url, excerpt=p.excerpt, location=p.location,
                                                country=loc.get("country"), profile_url=p.profile_url)
            stats["people_new" if created else "people_seen"] += 1
    c.execute("UPDATE employers SET team_locations=?, people_checked_at=?, last_success_at=?, last_error=? WHERE id=?",
              (jdumps(sorted(team_locs)), now, now if result.pages else employer.get("last_success_at"),
               "; ".join(result.errors[:3])[:300] or None, eid))
    pstore.refresh_remote_label(c, eid)
    pstore.best_routes(c, eid)
    return stats
