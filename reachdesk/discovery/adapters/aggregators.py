"""Public, no-key job search APIs used for market coverage.

* JobTech JobSearch (Sweden, Arbetsförmedlingen open data)  https://jobsearch.api.jobtechdev.se/
  Ads may list employer-published contact persons ("kontaktperson") for applicant questions.
* Remotive public API (remote roles)  https://remotive.com/api/remote-jobs
  Terms in the response: attribute Remotive and link back, at most ~4 requests/day, no republishing.
* Arbeitnow job board API (Germany/Europe)  https://www.arbeitnow.com/api/job-board-api
  Terms in the response: free public API, do not abuse, link back.
"""
from __future__ import annotations

import re
from urllib.parse import quote_plus, urlencode

from ...net.fetch import SafeFetcher
from ...net.html_extract import html_to_text
from ...util.text import sha256_hex
from .base import Adapter, FeedResult, JobRecord, ms_to_iso, norm_iso

SV_GLOSSARY = {
    "systemutvecklare": "systems developer", "mjukvaruutvecklare": "software developer", "utvecklare": "developer",
    "webbutvecklare": "web developer", "testare": "tester", "testledare": "test lead", "testautomatiserare": "test automation engineer",
    "dataanalytiker": "data analyst", "analytiker": "analyst", "supporttekniker": "support technician",
    "teknisk support": "technical support", "utbildare": "trainer", "lärare": "teacher", "konsult": "consultant",
    "nyutexaminerad": "recent graduate", "praktikant": "intern", "heltid": "full-time", "deltid": "part-time",
    "tillsvidare": "permanent", "visstid": "fixed-term", "ingenjör": "engineer", "dataingenjör": "data engineer",
    "kvalitetssäkring": "quality assurance", "förvaltning": "maintenance", "arkitekt": "architect",
    "projektledare": "project manager", "it-tekniker": "IT technician", "drifttekniker": "operations technician",
    "programmerare": "programmer", "systemförvaltare": "system administrator", "lärare i programmering": "programming teacher",
}


def sv_summary(title: str, employer: str | None, city: str | None, contacts: list[dict], description: str,
               employment: str | None) -> str:
    t = title.lower()
    approx = [v for k, v in sorted(SV_GLOSSARY.items(), key=lambda kv: -len(kv[0])) if k in t]
    bits = [f"Swedish-language ad. Title: “{title}”" + (f" (≈ {approx[0]})" if approx else "") + "."]
    if employer:
        bits.append(f"Employer: {employer}.")
    if city:
        bits.append(f"Location: {city}.")
    if employment:
        bits.append(f"Employment: {employment}.")
    if re.search(r"svenska", description or "", re.I):
        bits.append("The ad mentions Swedish (svenska); Swedish may be required.")
    if re.search(r"engelska", description or "", re.I):
        bits.append("The ad mentions English (engelska).")
    if contacts:
        roles = [c.get("title") or "contact" for c in contacts]
        bits.append(f"Listed contacts: {len(contacts)} ({', '.join(r for r in roles[:4])}).")
    return " ".join(bits)


class JobTechAdapter(Adapter):
    kind = "jobtech"
    documented_at = "https://jobsearch.api.jobtechdev.se/"
    permission_note = "Open public API from Arbetsförmedlingen (JobTech Dev); no key needed for JobSearch."

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        q = locator.strip()
        limit = int((params or {}).get("limit", 100))
        query = urlencode({"q": q, "limit": limit, "offset": 0, "sort": "pubdate-desc"})
        url = f"https://jobsearch.api.jobtechdev.se/search?{query}"
        data, resp = self.get_json(fetcher, url, max_bytes)
        jobs = []
        for h in data.get("hits", []) or []:
            emp = h.get("employer") or {}
            addr = h.get("workplace_address") or {}
            contacts = []
            for c in h.get("application_contacts") or []:
                contacts.append({"name": c.get("name"), "title": c.get("contact_type") or c.get("description"),
                                 "email": c.get("email"), "description": c.get("description")})
            app = h.get("application_details") or {}
            desc = (h.get("description") or {}).get("text") or ""
            city = addr.get("city") or addr.get("municipality")
            loc = ", ".join(x for x in [city, addr.get("region"), "Sweden"] if x)
            emp_type = (h.get("employment_type") or {}).get("label")
            title = h.get("headline") or ""
            jobs.append(JobRecord(
                external_id=str(h.get("id")),
                title=title,
                url=h.get("webpage_url") or f"https://arbetsformedlingen.se/platsbanken/annonser/{h.get('id')}",
                apply_url=app.get("url") or h.get("webpage_url"),
                requisition_id=app.get("reference"),
                description=desc,
                locations=[loc] if loc else ["Sweden"],
                country_codes=["SE"],
                employment_type=emp_type,
                posted_at=norm_iso(h.get("publication_date")),
                deadline=norm_iso(h.get("application_deadline")),
                structured_contacts=contacts,
                employer_name=emp.get("name") or emp.get("workplace"),
                employer_url=emp.get("url"),
                lang="sv",
                summary_en=sv_summary(title, emp.get("name"), city, contacts, desc, emp_type),
                salary_text=(h.get("salary_description") or None),
            ))
        total = (data.get("total") or {}).get("value")
        return FeedResult(jobs=jobs, complete=False, fetched_url=url, http_status=resp.status,
                          raw_sha256=sha256_hex(resp.body), elapsed_ms=resp.elapsed_ms,
                          note=f"search '{q}': {total} total hits, newest {len(jobs)} retrieved")


class RemotiveAdapter(Adapter):
    kind = "remotive"
    documented_at = "https://remotive.com/api/remote-jobs"
    permission_note = ("Public API. Terms: attribute Remotive and link back; max ~4 requests/day; "
                       "jobs delayed 24h; do not republish.")

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        url = f"https://remotive.com/api/remote-jobs?{locator.strip()}"
        data, resp = self.get_json(fetcher, url, max_bytes)
        jobs = []
        for j in data.get("jobs", []) or []:
            scope_raw = j.get("candidate_required_location") or ""
            s = scope_raw.lower()
            if "worldwide" in s or "anywhere" in s:
                scope = "worldwide"
            elif "india" in s:
                scope = "india"
            elif re.search(r"\b(usa|us only|united states|canada|north america)\b", s) and "india" not in s:
                scope = "us_only" if re.search(r"usa|united states|us only", s) else "country_only"
            elif re.search(r"\b(apac|asia)\b", s):
                scope = "apac"
            elif re.search(r"\b(europe|emea|eu|uk)\b", s):
                scope = "emea"
            else:
                scope = "unclear"
            jobs.append(JobRecord(
                external_id=str(j.get("id")),
                title=(j.get("title") or "").strip(),
                url=j.get("url") or "",
                apply_url=j.get("url"),
                description=html_to_text(j.get("description") or "") + f"\nCandidate location: {scope_raw}\nSource: Remotive",
                locations=[f"Remote ({scope_raw})" if scope_raw else "Remote"],
                workplace="remote",
                employment_type=j.get("job_type"),
                posted_at=norm_iso(j.get("publication_date")),
                salary_text=j.get("salary") or None,
                employer_name=j.get("company_name"),
                explicit_remote_scope=scope,
            ))
        return FeedResult(jobs=jobs, complete=False, fetched_url=url, http_status=resp.status,
                          raw_sha256=sha256_hex(resp.body), elapsed_ms=resp.elapsed_ms,
                          note="Remotive (attribution required; jobs delayed 24h)")


class ArbeitnowAdapter(Adapter):
    kind = "arbeitnow"
    documented_at = "https://www.arbeitnow.com/api/job-board-api"
    permission_note = "Free public API; terms ask not to abuse it and to link back."

    def fetch(self, fetcher: SafeFetcher, locator: str, *, max_bytes: int, params: dict | None = None) -> FeedResult:
        page = int(locator or 1)
        url = f"https://www.arbeitnow.com/api/job-board-api?page={page}"
        data, resp = self.get_json(fetcher, url, max_bytes)
        jobs = []
        for j in data.get("data", []) or []:
            tags = [str(t) for t in (j.get("tags") or [])]
            desc = html_to_text(j.get("description") or "")
            if any("visa" in t.lower() for t in tags):
                desc += "\nTag: " + ", ".join(tags)
            loc = j.get("location") or ""
            jobs.append(JobRecord(
                external_id=str(j.get("slug")),
                title=(j.get("title") or "").strip(),
                url=j.get("url") or "",
                apply_url=j.get("url"),
                description=desc,
                locations=[loc + ("" if "germany" in loc.lower() or "," in loc else ", Germany")] if loc else ["Germany"],
                workplace="remote" if j.get("remote") else None,
                employment_type=", ".join(j.get("job_types") or []) or None,
                posted_at=(ms_to_iso(int(j["created_at"]) * 1000) if str(j.get("created_at", "")).isdigit()
                           else norm_iso(j.get("created_at"))),
                employer_name=j.get("company_name"),
            ))
        return FeedResult(jobs=jobs, complete=False, fetched_url=url, http_status=resp.status,
                          raw_sha256=sha256_hex(resp.body), elapsed_ms=resp.elapsed_ms, note=f"page {page}")


def manual_search_links(query: str, market: str) -> list[dict]:
    """Links the user can open themselves. These are suggestions, never executed automatically."""
    q = quote_plus(query)
    links = [{"label": "Google", "url": f"https://www.google.com/search?q={q}"},
             {"label": "LinkedIn Jobs (sign-in; manual only)", "url": f"https://www.linkedin.com/jobs/search/?keywords={q}"}]
    if market == "IN":
        links.append({"label": "Naukri (manual)", "url": f"https://www.naukri.com/{quote_plus(query.replace(' ', '-'))}-jobs"})
    if market == "RU":
        links.append({"label": "hh.ru (manual)", "url": f"https://hh.ru/search/vacancy?text={q}"})
        links.append({"label": "Habr Career (manual)", "url": f"https://career.habr.com/vacancies?q={q}"})
    if market == "AE":
        links.append({"label": "Bayt (manual)", "url": f"https://www.bayt.com/en/uae/jobs/?q={q}"})
    if market == "SG":
        links.append({"label": "MyCareersFuture (manual)", "url": f"https://www.mycareersfuture.gov.sg/search?search={q}"})
    if market == "SE":
        links.append({"label": "Platsbanken (manual)", "url": f"https://arbetsformedlingen.se/platsbanken/annonser?q={q}"})
    if market == "DE":
        links.append({"label": "Bundesagentur Jobbörse (manual)", "url": f"https://www.arbeitsagentur.de/jobsuche/suche?was={q}"})
    return links
