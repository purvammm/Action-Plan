"""Permitted employer pages: careers, team and contact pages (robots.txt respected).

Extracts JSON-LD JobPosting records (schema.org) and visible/mailto addresses with their surrounding context.
Follows only a few relevant same-site links (contact, careers, team, graduate programme).
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from ...net.html_extract import html_to_text, jsonld_objects, parse_html, same_site
from ...util.text import sha256_hex
from .base import JobRecord, norm_iso

RELEVANT_LINK = re.compile(
    r"(career|karriere|karriär|jobs?\b|jobb|join|work-with-us|workwithus|vacanc|vacatures|openings|positions|"
    r"recruit|rekryt|contact|kontakt|team|people|graduate|early-careers|campus|students|academy|university|"
    r"internship|engineering|вакансии|карьер|контакт)", re.I)
PEOPLE_LINK = re.compile(
    r"(team|people|about|leadership|management|founders|who-we-are|our-story|company|staff|authors?|speakers?|"
    r"handbook|remote|distributed|work-from|anywhere|culture|life-at|contact|kontakt|career|karriere|jobs?\b|join|"
    r"work-with-us|recruit|talent|engineering|tech-blog|engineering-blog|blog/?$|india|offices?|locations?)", re.I)
SKIP_LINK = re.compile(r"(privacy|cookie|legal|terms|press|news|investor|blog/|login|signin|sign-in|cart|shop|"
                       r"\.pdf$|\.jpg$|\.png$|\.zip$|mailto:|tel:|javascript:)", re.I)
SKIP_PEOPLE_LINK = re.compile(r"(privacy|cookie|legal|terms|gdpr|investor|login|signin|sign-in|signup|sign-up|cart|shop|"
                              r"pricing|checkout|/tag/|/tags/|/category/|/page/\d|\?replytocom|/feed/?$|"
                              r"\.(pdf|jpe?g|png|gif|svg|zip|mp4|webp|ico|css|js)$|mailto:|tel:|javascript:)", re.I)


@dataclass
class PageResult:
    url: str
    final_url: str
    status: int
    title: str
    text: str
    mailtos: list
    links: list
    jobs: list = field(default_factory=list)
    raw_sha256: str = ""
    page_kind: str = "other_page"
    jsonld: list = field(default_factory=list)
    people_kind: str = "other"


def classify_page(url: str, title: str, text: str) -> str:
    from ..contacts import _strip_nav

    u = url.lower()
    t = (title + " " + _strip_nav(text)[:400]).lower()
    if re.search(r"/(jobs?|positions?|vacanc\w*|openings?)/[\w\-]{4,}", u) or re.search(r"\b(apply now|job description)\b", t):
        return "job_posting"
    if re.search(r"(career|karriere|karriär|/jobs|jobb|/join|recruit|vacanc|вакансии)", u):
        return "careers_page"
    if re.search(r"(team|people|about-us|about/|/about$|leadership|our-team|management|founders|who-we-are|/authors?/|"
                 r"/speakers?|/staff)", u):
        return "team_page"
    if re.search(r"(career|karriere|karriär|jobs|jobb|join|recruit|vacanc|вакансии)", t):
        return "careers_page"
    return "other_page"


def people_kind(url: str, title: str) -> str:
    """Finer page kind for people discovery (team, leadership, author, speaker, contact, handbook, remote policy)."""
    u = (url + " " + title).lower()
    for kind, pat in [("author", r"/authors?/|/author/|\bauthor\b"), ("speaker", r"speakers?"),
                      ("leadership", r"leadership|management|founders|executive|board"),
                      ("team", r"team|people|staff|who-we-are|about"), ("contact", r"contact|kontakt|reach-us|get-in-touch"),
                      ("handbook", r"handbook"), ("remote_policy", r"remote|distributed|work-from|anywhere|hiring-process"),
                      ("careers", r"career|jobs|join|work-with-us|recruit|vacanc"), ("blog", r"blog|engineering|tech")]:
        if re.search(pat, u):
            return kind
    return "other"


def parse_page(url: str, final_url: str, status: int, body: bytes, content_type: str) -> PageResult:
    text_body = body.decode("utf-8", errors="replace")
    parsed = parse_html(text_body, final_url) if "html" in content_type or "<html" in text_body[:500].lower() else \
        {"title": "", "text": text_body, "links": [], "mailtos": [], "jsonld": []}
    jobs: list[JobRecord] = []
    for obj in jsonld_objects(parsed.get("jsonld", [])):
        typ = obj.get("@type")
        types = typ if isinstance(typ, list) else [typ]
        if "JobPosting" not in types:
            continue
        org = obj.get("hiringOrganization") or {}
        if isinstance(org, list):
            org = org[0] if org else {}
        locs = obj.get("jobLocation") or []
        if isinstance(locs, dict):
            locs = [locs]
        loc_strings = []
        countries = []
        for l in locs:
            a = (l or {}).get("address") or {}
            if isinstance(a, str):
                loc_strings.append(a)
                continue
            country = a.get("addressCountry")
            if isinstance(country, dict):
                country = country.get("name")
            loc_strings.append(", ".join(str(x) for x in [a.get("addressLocality"), a.get("addressRegion"), country] if x))
            if country and isinstance(country, str) and len(country) == 2:
                countries.append(country.upper())
        workplace = "remote" if str(obj.get("jobLocationType", "")).upper() == "TELECOMMUTE" else None
        ident = obj.get("identifier")
        if isinstance(ident, dict):
            ident = ident.get("value")
        desc = html_to_text(str(obj.get("description") or ""))
        alr = obj.get("applicantLocationRequirements")
        if alr:
            desc += "\nApplicant location requirements: " + str(alr)[:300]
        jobs.append(JobRecord(
            external_id=str(ident or obj.get("url") or sha256_hex(str(obj.get("title")) + final_url)[:16]),
            title=str(obj.get("title") or "").strip(),
            url=str(obj.get("url") or final_url),
            apply_url=str(obj.get("url") or final_url),
            requisition_id=str(ident) if ident else None,
            description=desc,
            locations=[l for l in loc_strings if l],
            country_codes=countries,
            workplace=workplace,
            employment_type=str(obj.get("employmentType") or "") or None,
            posted_at=norm_iso(obj.get("datePosted")),
            deadline=norm_iso(obj.get("validThrough")),
            employer_name=org.get("name") if isinstance(org, dict) else None,
            employer_url=(org.get("sameAs") or org.get("url")) if isinstance(org, dict) else None,
        ))
    return PageResult(url=url, final_url=final_url, status=status, title=parsed.get("title", ""),
                      text=parsed.get("text", ""), mailtos=parsed.get("mailtos", []), links=parsed.get("links", []),
                      jobs=jobs, raw_sha256=sha256_hex(body),
                      page_kind=classify_page(final_url, parsed.get("title", ""), parsed.get("text", "")),
                      jsonld=[o for o in jsonld_objects(parsed.get("jsonld", [])) if isinstance(o, dict)][:2000],
                      people_kind=people_kind(final_url, parsed.get("title", "")))


def relevant_links(page: PageResult, domains: set[str], limit: int) -> list[str]:
    seen: list[str] = []
    scored = []
    for link in page.links:
        u = link["url"]
        if not u.startswith(("https://", "http://")) or SKIP_LINK.search(u):
            continue
        if not same_site(u, domains):
            continue
        hay = (u + " " + (link.get("text") or "")).lower()
        if not RELEVANT_LINK.search(hay):
            continue
        score = 0
        for pat, w in [(r"contact|kontakt", 3), (r"recruit|rekryt|talent", 3), (r"graduate|campus|early|students|academy", 3),
                       (r"career|karri|jobs|jobb|join", 2), (r"team|people|engineering", 1)]:
            if re.search(pat, hay):
                score += w
        scored.append((score, u))
    for _s, u in sorted(scored, key=lambda x: -x[0]):
        if u not in seen and u.rstrip("/") != page.final_url.rstrip("/"):
            seen.append(u)
        if len(seen) >= limit:
            break
    return seen


def people_links(page: PageResult, domains: set[str], limit: int, seen: set[str] | None = None) -> list[str]:
    """Same-site links most likely to name people or state how the company hires (team, leadership, authors,
    speakers, contact, careers, handbook, remote policy). `limit` is a per-company page budget, not a people cap."""
    seen = set(seen or ())
    scored = []
    for link in page.links:
        u = link["url"].split("#", 1)[0]
        if not u.startswith(("https://", "http://")) or SKIP_PEOPLE_LINK.search(u):
            continue
        if not same_site(u, domains):
            continue
        hay = (u + " " + (link.get("text") or "")).lower()
        if not PEOPLE_LINK.search(hay):
            continue
        score = 0
        for pat, w in [(r"team|people|staff|who-we-are", 5), (r"leadership|management|founders", 5),
                       (r"authors?|speakers?", 3), (r"remote|distributed|anywhere|work-from", 4), (r"handbook", 3),
                       (r"career|jobs?\b|join|work-with-us|recruit|talent", 4), (r"contact|kontakt", 3),
                       (r"about|company|our-story", 3), (r"engineering|tech-blog|blog", 1), (r"india|offices?|locations?", 2)]:
            if re.search(pat, hay):
                score += w
        if u.count("/") > 6:
            score -= 2
        scored.append((score, u))
    out: list[str] = []
    for _s, u in sorted(scored, key=lambda x: -x[0]):
        key = u.rstrip("/")
        if key in seen or key == page.final_url.rstrip("/") or u in out:
            continue
        out.append(u)
        if len(out) >= limit:
            break
    return out
