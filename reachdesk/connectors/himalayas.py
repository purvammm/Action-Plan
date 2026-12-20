"""Himalayas public jobs API, used only to discover companies that hire remotely and the location and time-zone
restrictions on their listings (https://himalayas.app/api).

ReachDesk stores no vacancies from it in a people search. Each listing is evidence for that listing only:
it never decides whether a company accepts India. The company directory pages (himalayas.app/companies/…)
answer automated clients with a bot challenge, so they are linked for you, never fetched.
"""
from __future__ import annotations

import json
import re
from urllib.parse import urlencode, urlsplit

from ..net.html_extract import parse_html
from ..util.text import fold, sha256_hex

SEARCH_URL = "https://himalayas.app/jobs/api/search"
COMPANY_PAGE = "https://himalayas.app/companies/{slug}"
_SKIP_HOSTS = ("himalayas.app", "linkedin.com", "twitter.com", "x.com", "facebook.com", "instagram.com", "youtube.com",
               "github.com", "glassdoor.", "indeed.", "lever.co", "greenhouse.io", "ashbyhq.com", "workable.com",
               "google.com", "bit.ly", "medium.com", "notion.site", "typeform.com", "forms.gle")


def search_url(q: str, *, country: str | None = None, worldwide: bool = False, page: int = 1) -> str:
    params = {"q": q[:80], "page": int(page)}
    if country:
        params["country"] = country
    if worldwide:
        params["worldwide"] = "true"
    return SEARCH_URL + "?" + urlencode(params)


def fetch_page(fetcher, url: str, max_bytes: int = 5_000_000) -> tuple[list[dict], str]:
    from ..net.fetch import FetchError

    resp = fetcher.get(url, max_bytes=max_bytes, accept="application/json")
    if resp.status == 429:
        raise FetchError("rate limited (HTTP 429)", status=429, transient=True)
    if resp.status >= 400:
        raise FetchError(f"HTTP {resp.status}", status=resp.status, transient=resp.status >= 500)
    raw = resp.body.decode("utf-8", errors="replace")
    try:
        data = json.loads(raw)
    except ValueError:
        raise FetchError("response was not JSON")
    return list(data.get("jobs") or []), raw


def candidate_domain(job: dict, company: str) -> str | None:
    """A company website linked from a listing, if its host matches the company name. Still only a candidate."""
    from ..discovery.contacts import registrable

    toks = [t for t in re.findall(r"[a-z0-9]+", fold(company)) if len(t) >= 3 and t not in
            {"inc", "ltd", "llc", "gmbh", "the", "and", "pvt", "private", "limited", "technologies", "solutions", "labs",
             "software", "group", "consultancy", "consulting", "services"}]
    if not toks:
        return None
    links = parse_html(job.get("description") or "", "https://himalayas.app/").get("links", [])
    for link in links:
        host = (urlsplit(link["url"]).hostname or "").lower()
        if not host or any(s in host for s in _SKIP_HOSTS):
            continue
        reg = registrable(host)
        label = reg.split(".")[0]
        if any(t == label or (len(t) >= 4 and t in label) for t in toks):
            return reg
    return None


def companies_from_jobs(jobs: list[dict]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for j in jobs:
        slug = (j.get("companySlug") or "").strip()
        name = (j.get("companyName") or "").strip()
        if not slug or not name:
            continue
        c = out.setdefault(slug, {"slug": slug, "name": name[:120], "listings": [], "domain": None,
                                  "entry_url": COMPANY_PAGE.format(slug=slug)})
        c["listings"].append({"title": (j.get("title") or "")[:120], "guid": j.get("guid"),
                              "locations": j.get("locationRestrictions") or [],
                              "timezones": j.get("timezoneRestrictions") or [], "pub": j.get("pubDate"),
                              "seniority": j.get("seniority"), "employment_type": j.get("employmentType")})
        c["domain"] = c["domain"] or candidate_domain(j, name)
    for c in out.values():
        c["content_sha256"] = sha256_hex(json.dumps(c["listings"], sort_keys=True, default=str))
    return out
