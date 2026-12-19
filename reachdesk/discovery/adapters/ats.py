"""Adapters for documented, public ATS job-board APIs.

* Greenhouse Job Board API  https://developers.greenhouse.io/job-board.html  (now docs.greenhouse.io/job-board.html)
* Lever Postings API         https://github.com/lever/postings-api
* Ashby Job Postings API     https://developers.ashbyhq.com/docs/public-job-posting-api
* SmartRecruiters Posting API https://developers.smartrecruiters.com/docs/posting-api

These feeds describe vacancies. They do not supply manager emails; contact discovery is a separate step that
only reads addresses the employer itself wrote into the posting text.
"""
from __future__ import annotations

import html
from urllib.parse import quote

from ...net.fetch import FetchError, SafeFetcher
from ...net.html_extract import html_to_text
from ...util.text import sha256_hex
from .base import Adapter, FeedResult, JobRecord, ms_to_iso, norm_iso


class GreenhouseAdapter(Adapter):
    kind = "greenhouse"
    documented_at = "https://docs.greenhouse.io/job-board.html"
    permission_note = "Public Job Board API documented for building job sites; read-only GET."

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        token = quote(locator.strip(), safe="")
        url = f"https://boards-api.greenhouse.io/v1/boards/{token}/jobs?content=true"
        data, resp = self.get_json(fetcher, url, max_bytes)
        board_name = None
        jobs = []
        for j in data.get("jobs", []) or []:
            content = html.unescape(j.get("content") or "")
            desc = html_to_text(content)
            offices = [o.get("location") or o.get("name") for o in (j.get("offices") or []) if o]
            loc = (j.get("location") or {}).get("name")
            locations = [l for l in ([loc] + offices) if l]
            depts = [d.get("name") for d in (j.get("departments") or []) if d and d.get("name")]
            board_name = board_name or j.get("company_name")
            jobs.append(JobRecord(
                external_id=str(j.get("id")),
                title=(j.get("title") or "").strip(),
                url=j.get("absolute_url") or "",
                description=desc,
                apply_url=j.get("absolute_url"),
                requisition_id=(j.get("requisition_id") or None),
                department=depts[0] if depts else None,
                locations=list(dict.fromkeys(locations)),
                posted_at=norm_iso(j.get("first_published")) or norm_iso(j.get("updated_at")),
                updated_at=norm_iso(j.get("updated_at")),
                deadline=norm_iso(j.get("application_deadline")),
                employer_name=j.get("company_name"),
                grouping_key=str(j.get("internal_job_id") or "") or None,
                lang=j.get("language"),
            ))
        return FeedResult(jobs=jobs, complete=True, fetched_url=url, http_status=resp.status,
                          raw_sha256=sha256_hex(resp.body), elapsed_ms=resp.elapsed_ms, board_name=board_name)


class LeverAdapter(Adapter):
    kind = "lever"
    documented_at = "https://github.com/lever/postings-api"
    permission_note = "Public Postings API; published postings are publicly viewable. Read-only GET."

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        site = locator.strip()
        base = "https://api.lever.co"
        if site.startswith("eu:"):
            site, base = site[3:], "https://api.eu.lever.co"
        site_q = quote(site, safe="")
        jobs: list[JobRecord] = []
        skip, limit, pages = 0, 100, 0
        last_resp = None
        raw_parts = []
        while True:
            url = f"{base}/v0/postings/{site_q}?mode=json&skip={skip}&limit={limit}"
            data, resp = self.get_json(fetcher, url, max_bytes)
            last_resp = resp
            raw_parts.append(resp.body)
            pages += 1
            if not isinstance(data, list):
                raise FetchError("unexpected Lever response")
            for p in data:
                cats = p.get("categories") or {}
                lists = p.get("lists") or []
                parts = [p.get("descriptionPlain") or ""]
                for lst in lists:
                    parts.append(str(lst.get("text") or ""))
                    parts.append(html_to_text(lst.get("content") or ""))
                parts.append(p.get("additionalPlain") or "")
                locs = cats.get("allLocations") or ([cats.get("location")] if cats.get("location") else [])
                sal = p.get("salaryRange") or {}
                sal_text = None
                if sal.get("min") or sal.get("max"):
                    sal_text = f"{sal.get('currency') or ''} {sal.get('min') or ''}–{sal.get('max') or ''} {sal.get('interval') or ''}".strip()
                jobs.append(JobRecord(
                    external_id=str(p.get("id")),
                    title=(p.get("text") or "").strip(),
                    url=p.get("hostedUrl") or "",
                    apply_url=p.get("applyUrl"),
                    description="\n".join(x for x in parts if x).strip(),
                    team=cats.get("team"),
                    department=cats.get("department"),
                    locations=[l for l in locs if l],
                    country_codes=[p["country"]] if p.get("country") else [],
                    workplace=(p.get("workplaceType") or None),
                    employment_type=cats.get("commitment"),
                    posted_at=ms_to_iso(p.get("createdAt")),
                    salary_text=sal_text,
                ))
            if len(data) < limit or pages >= 30:
                break
            skip += limit
        return FeedResult(jobs=jobs, complete=pages < 30, fetched_url=f"{base}/v0/postings/{site_q}?mode=json",
                          http_status=last_resp.status if last_resp else 0,
                          raw_sha256=sha256_hex(b"".join(raw_parts)),
                          elapsed_ms=last_resp.elapsed_ms if last_resp else 0, pages=pages)


class AshbyAdapter(Adapter):
    kind = "ashby"
    documented_at = "https://developers.ashbyhq.com/docs/public-job-posting-api"
    permission_note = "Public Job Postings API for career pages. Read-only GET."

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        name = quote(locator.strip(), safe="")
        url = f"https://api.ashbyhq.com/posting-api/job-board/{name}?includeCompensation=true"
        data, resp = self.get_json(fetcher, url, max_bytes)
        jobs = []
        for j in data.get("jobs", []) or []:
            if j.get("isListed") is False:
                continue
            locs = [j.get("location")] + [s.get("location") for s in (j.get("secondaryLocations") or [])]
            addr = ((j.get("address") or {}).get("postalAddress") or {})
            country = addr.get("addressCountry")
            comp = (j.get("compensation") or {}).get("scrapeableCompensationSalarySummary")
            jobs.append(JobRecord(
                external_id=str(j.get("id") or j.get("jobUrl")),
                title=(j.get("title") or "").strip(),
                url=j.get("jobUrl") or "",
                apply_url=j.get("applyUrl"),
                description=j.get("descriptionPlain") or html_to_text(j.get("descriptionHtml") or ""),
                team=j.get("team"),
                department=j.get("department"),
                locations=[l for l in locs if l] + ([country] if country and country not in locs else []),
                workplace=(j.get("workplaceType") or None),
                employment_type=j.get("employmentType"),
                posted_at=norm_iso(j.get("publishedAt")),
                salary_text=comp,
            ))
        return FeedResult(jobs=jobs, complete=True, fetched_url=url, http_status=resp.status,
                          raw_sha256=sha256_hex(resp.body), elapsed_ms=resp.elapsed_ms)


class SmartRecruitersAdapter(Adapter):
    kind = "smartrecruiters"
    documented_at = "https://developers.smartrecruiters.com/docs/posting-api"
    permission_note = "Posting API for customer career sites; public postings list. Read-only GET."

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        company = quote(locator.strip(), safe="")
        jobs: list[JobRecord] = []
        offset, limit, pages = 0, 100, 0
        raw_parts = []
        last = None
        total = None
        while True:
            url = f"https://api.smartrecruiters.com/v1/companies/{company}/postings?limit={limit}&offset={offset}"
            data, resp = self.get_json(fetcher, url, max_bytes)
            last = resp
            raw_parts.append(resp.body)
            pages += 1
            total = data.get("totalFound", 0)
            for p in data.get("content", []) or []:
                loc = p.get("location") or {}
                loc_s = ", ".join(x for x in [loc.get("city"), loc.get("region"), loc.get("country")] if x)
                if loc.get("remote"):
                    loc_s = (loc_s + " (Remote)").strip()
                pid = str(p.get("id"))
                jobs.append(JobRecord(
                    external_id=pid,
                    title=(p.get("name") or "").strip(),
                    url=f"https://jobs.smartrecruiters.com/{company}/{pid}",
                    apply_url=f"https://jobs.smartrecruiters.com/{company}/{pid}",
                    requisition_id=p.get("refNumber"),
                    department=(p.get("department") or {}).get("label"),
                    locations=[loc_s] if loc_s else [],
                    country_codes=[loc.get("country").upper()] if loc.get("country") else [],
                    workplace="remote" if loc.get("remote") else None,
                    employment_type=(p.get("typeOfEmployment") or {}).get("label"),
                    posted_at=norm_iso(p.get("releasedDate")),
                    description=" ".join(x for x in [(p.get("function") or {}).get("label"),
                                                     (p.get("experienceLevel") or {}).get("label")] if x),
                    employer_name=(p.get("company") or {}).get("name"),
                ))
            offset += limit
            if offset >= total or pages >= 20:
                break
        return FeedResult(jobs=jobs, complete=offset >= (total or 0),
                          fetched_url=f"https://api.smartrecruiters.com/v1/companies/{company}/postings",
                          http_status=last.status if last else 0, raw_sha256=sha256_hex(b"".join(raw_parts)),
                          elapsed_ms=last.elapsed_ms if last else 0, pages=pages,
                          note="list endpoint; full text fetched per relevant posting")

    def fetch_detail(self, fetcher: SafeFetcher, locator: str, posting_id: str, max_bytes: int) -> tuple[str, str]:
        company = quote(locator.strip(), safe="")
        url = f"https://api.smartrecruiters.com/v1/companies/{company}/postings/{quote(posting_id, safe='')}"
        data, _resp = self.get_json(fetcher, url, max_bytes)
        sections = ((data.get("jobAd") or {}).get("sections") or {})
        parts = []
        for key in ("jobDescription", "qualifications", "additionalInformation", "companyDescription"):
            sec = sections.get(key) or {}
            if sec.get("text"):
                parts.append(html_to_text(sec["text"]))
        return "\n".join(parts), url
