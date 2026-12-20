"""Fictional fixture web for people-first discovery (demo and tests). Every domain is under the reserved
`.example` TLD, every person is invented, and this transport answers instead of the network.

Companies
  Orbit Remote        worldwide remote (directory + its own careers page), 6 people, a recruiting inbox
  Kestrel Cloud       remote, APAC directory tag, but its own page names India: India explicitly supported
  Maple Ledger        remote, but "must be based in the United States or Canada": India excluded
  Driftwood Data      distributed team, nothing about India: India eligibility unclear
  Sabarmati Systems   Ahmedabad, India; no openings at all; six relevant people and a talent inbox
  Fjordline Tech      Stockholm, Sweden; relocation with sponsorship stated
  Quietwater          asks people not to contact employees about jobs: blocked
  Nimbus Notes        found only through a Himalayas listing that links its website
"""
from __future__ import annotations

import io
import json
import tarfile
from urllib.parse import parse_qs, urlsplit

RIT_PROFILES = {
    "orbit-remote": ("Orbit Remote", "https://orbitremote.example/", "https://orbitremote.example/careers", "worldwide",
                     "fully-remote", ["java", "python", "api"], "We build developer tools.", "Fully remote since day one.",
                     "Anywhere in the world."),
    "kestrel-cloud": ("Kestrel Cloud", "https://kestrelcloud.example/", "https://kestrelcloud.example/careers",
                      "asia-pacific", "remote-first", ["java", "cloud"], "Cloud billing.", "Remote-first across APAC.", ""),
    "maple-ledger": ("Maple Ledger", "https://mapleledger.example/", "https://mapleledger.example/careers", "other",
                     "fully-remote", ["java", "sql"], "Accounting software.", "Fully remote.", ""),
    "prairie-pay": ("Prairie Pay", "https://prairiepay.example/", None, "americas", "fully-remote", ["java"],
                    "Payments.", "Remote in the Americas.", ""),
    "driftwood-data": ("Driftwood Data", "https://driftwood.example/", None, "other", "remote-friendly", ["data", "sql"],
                       "Analytics consultancy.", "We are a distributed team.", ""),
    "fjordline-tech": ("Fjordline Tech", "https://fjordline.example/", "https://fjordline.example/careers", "europe",
                       "hybrid", ["java"], "Logistics software in Stockholm.", "Hybrid in Stockholm.", ""),
}


def _profile_md(slug, name, website, careers, region, policy, techs, blurb, remote, region_text) -> str:
    lines = ["---", f'title: "{name}"', f"slug: {slug}", f"website: {website}"]
    if careers:
        lines.append(f"careers_url: {careers}")
    lines += [f"region: {region}", f"remote_policy: {policy}", "company_size: small", "technologies:"]
    lines += [f"  - {t}" for t in techs]
    lines += ["---", "", "## Company blurb", "", blurb, "", "## Remote status", "", remote, ""]
    if region_text:
        lines += ["## Region", "", region_text, ""]
    lines += ["## How to apply", "", f"See {careers or website}", ""]
    return "\n".join(lines)


def rit_archive() -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        for slug, p in RIT_PROFILES.items():
            data = _profile_md(slug, *p).encode()
            info = tarfile.TarInfo(f"remote-jobs-main/src/companies/{slug}.md")
            info.size = len(data)
            tf.addfile(info, io.BytesIO(data))
        readme = b"# not a profile"
        info = tarfile.TarInfo("remote-jobs-main/README.md")
        info.size = len(readme)
        tf.addfile(info, io.BytesIO(readme))
    return buf.getvalue()


HIMALAYAS = {
    "jobs": [
        {"title": "Java Developer", "companyName": "Orbit Remote", "companySlug": "orbit-remote", "locationRestrictions": [],
         "timezoneRestrictions": [], "guid": "orbit-1", "pubDate": 1797400000, "description": "<p>Remote team.</p>"},
        {"title": "Backend Engineer", "companyName": "Nimbus Notes", "companySlug": "nimbus-notes",
         "locationRestrictions": ["India"], "timezoneRestrictions": [5.5], "guid": "nimbus-1", "pubDate": 1797400000,
         "description": '<p>About us: <a href="https://nimbusnotes.example/about">Nimbus Notes</a> builds note apps.</p>'},
        {"title": "QA Engineer", "companyName": "Quiet Corp", "companySlug": "quiet-corp",
         "locationRestrictions": ["United States"], "timezoneRestrictions": [-5], "guid": "quiet-1", "pubDate": 1797400000,
         "description": "<p>US only.</p>"},
    ]
}


def _page(title: str, body: str, jsonld: dict | None = None) -> bytes:
    ld = f'<script type="application/ld+json">{json.dumps(jsonld)}</script>' if jsonld else ""
    return (f"<!doctype html><html><head><title>{title}</title>{ld}</head><body>"
            f"<nav><a href=\"/\">Home</a> <a href=\"/about\">About</a> <a href=\"/team\">Team</a> "
            f"<a href=\"/careers\">Careers</a> <a href=\"/contact\">Contact</a> <a href=\"/privacy\">Privacy</a></nav>"
            f"{body}</body></html>").encode()


def _card(name, title, email=None, place=None) -> str:
    out = f"<div class='card'><h3>{name}</h3><p>{title}</p>"
    if place:
        out += f"<p>{place}</p>"
    if email:
        out += f"<p><a href='mailto:{email}'>{email}</a></p>"
    return out + "</div>"


SITES: dict[str, bytes] = {
    # Orbit Remote: worldwide, six people, one duplicate across team page and an author page.
    "https://orbitremote.example/": _page("Orbit Remote – distributed developer tools",
                                          "<h1>Orbit Remote</h1><p>We build developer tools with a fully remote team.</p>"
                                          "<a href='/blog/authors/ana-lima'>Ana Lima on testing</a> "
                                          "<a href='/remote'>How we work remotely</a>",
                                          {"@context": "https://schema.org", "@type": "Organization", "name": "Orbit Remote"}),
    "https://orbitremote.example/team": _page("Team – Orbit Remote", "<h1>Meet the team</h1>" + "".join([
        _card("Priya Menon", "Engineering Manager, Backend", "priya.menon@orbitremote.example", "Lisbon, Portugal"),
        _card("Tom Becker", "Technical Recruiter", "tom.becker@orbitremote.example"),
        _card("Ana Lima", "QA Lead"),
        _card("Wei Chen", "Head of Data"),
        _card("Sam Okafor", "Senior Software Engineer", "sam.okafor@orbitremote.example"),
        _card("Lena Fischer", "Office Manager"),
        _card("Joy Park", "Developer Advocate")])),
    "https://orbitremote.example/careers": _page("Careers – Orbit Remote",
                                                 "<h1>Careers</h1><p>We hire people anywhere in the world.</p>"
                                                 "<p>Interested candidates can email careers@orbitremote.example with "
                                                 "questions about working with us.</p>"),
    "https://orbitremote.example/remote": _page("Remote at Orbit", "<p>Work from anywhere. We are fully remote.</p>"
                                                "<p>We work with contractors through an employer of record where we "
                                                "have no entity.</p>"),
    "https://orbitremote.example/blog/authors/ana-lima": _page("Ana Lima – Orbit Remote blog",
                                                               "<p>By Ana Lima, QA Lead</p><p>Ana writes about testing. "
                                                               "Reach her at ana.lima@orbitremote.example.</p>"),
    "https://orbitremote.example/about": _page("About – Orbit Remote", "<p>Founded in 2019. Offices: none.</p>"),
    "https://orbitremote.example/contact": _page("Contact – Orbit Remote", "<p>Press: press@orbitremote.example</p>"),
    # Kestrel Cloud: directory says APAC; its own page names India.
    "https://kestrelcloud.example/": _page("Kestrel Cloud", "<p>Cloud billing for SaaS.</p><a href='/remote-work'>Remote work</a>"),
    "https://kestrelcloud.example/remote-work": _page("Remote work – Kestrel Cloud",
                                                      "<p>We are remote-first. We hire engineers in India, Singapore and "
                                                      "Australia.</p>"),
    "https://kestrelcloud.example/team": _page("Team – Kestrel Cloud", "".join([
        _card("Arjun Rao", "Engineering Manager, Platform", "arjun.rao@kestrelcloud.example", "Bengaluru, India"),
        _card("Mei Tan", "Talent Acquisition Partner, APAC", "mei.tan@kestrelcloud.example", "Singapore")])),
    "https://kestrelcloud.example/careers": _page("Careers – Kestrel Cloud", "<p>We are always happy to hear from people. "
                                                  "Send your CV to jobs@kestrelcloud.example.</p>"),
    # Maple Ledger: remote but restricted.
    "https://mapleledger.example/": _page("Maple Ledger", "<p>Accounting software.</p>"),
    "https://mapleledger.example/careers": _page("Careers – Maple Ledger", "<p>All roles are remote, but you must be based "
                                                 "in the United States or Canada.</p>"),
    "https://mapleledger.example/team": _page("Team – Maple Ledger", _card("Grace Lee", "Engineering Manager",
                                                                          "grace.lee@mapleledger.example", "Toronto, Canada")),
    # Driftwood Data: remote, unclear for India.
    "https://driftwood.example/": _page("Driftwood Data", "<p>We're a distributed team of analysts working remotely.</p>"),
    "https://driftwood.example/team": _page("Team – Driftwood Data", _card("Noah Brooks", "Head of Data",
                                                                          "noah.brooks@driftwood.example")),
    # Sabarmati Systems: India, no openings, six relevant people.
    "https://sabarmati.example/": _page("Sabarmati Systems", "<p>Banking software from Ahmedabad.</p>"),
    "https://sabarmati.example/team": _page("Leadership and team – Sabarmati Systems", "".join([
        _card("Kavya Desai", "CTO", "kavya.desai@sabarmati.example", "Ahmedabad, India"),
        _card("Rohan Shah", "Engineering Manager, Java Platform", "rohan.shah@sabarmati.example", "Ahmedabad, India"),
        _card("Meera Joshi", "QA Lead", "meera.joshi@sabarmati.example", "Gandhinagar, India"),
        _card("Imran Patel", "Technical Recruiter", "imran.patel@sabarmati.example", "Ahmedabad, India"),
        _card("Nisha Iyer", "HR Business Partner", None, "Ahmedabad, India"),
        _card("Vikram Rao", "Senior Java Developer", None, "Ahmedabad, India")])),
    "https://sabarmati.example/careers": _page("Careers – Sabarmati Systems",
                                               "<p>We have no open positions right now.</p><p>Interested candidates can "
                                               "email talent@sabarmati.example about future openings.</p>"
                                               "<p>Offices: Ahmedabad, India</p>"),
    # Fjordline Tech: Stockholm, relocation with sponsorship.
    "https://fjordline.example/": _page("Fjordline Tech", "<p>Logistics software from Stockholm.</p>"),
    "https://fjordline.example/careers": _page("Careers – Fjordline Tech", "<p>Visa sponsorship is available for "
                                               "engineers relocating to Stockholm. Questions? Contact our recruiter Elsa "
                                               "Holm at elsa.holm@fjordline.example.</p>"),
    "https://fjordline.example/team": _page("Team – Fjordline Tech", _card("Oskar Lind", "Engineering Manager, Backend",
                                                                          "oskar.lind@fjordline.example", "Stockholm, Sweden")),
    # Quietwater: no-contact instruction.
    "https://quietwater.example/": _page("Quietwater", "<p>Water analytics.</p>"),
    "https://quietwater.example/careers": _page("Careers – Quietwater", "<p>Please do not contact our employees about job "
                                                "opportunities. Apply through our careers site.</p>"),
    "https://quietwater.example/team": _page("Team – Quietwater", _card("Ivy Moss", "Engineering Manager",
                                                                       "ivy.moss@quietwater.example")),
    # Nimbus Notes: only a listing links it.
    "https://nimbusnotes.example/": _page("Nimbus Notes – notes for teams", "<p>Nimbus Notes builds note apps.</p>"),
    "https://nimbusnotes.example/about": _page("About – Nimbus Notes", "<p>Our team works across India and Europe.</p>"
                                               + _card("Farah Khan", "Head of Engineering", "farah.khan@nimbusnotes.example",
                                                       "Pune, India")),
}

INDIA_COMPANIES = [("Sabarmati Systems", "sabarmati.example", "IN"), ("Quietwater", "quietwater.example", "IN"),
                   ("Fjordline Tech", "fjordline.example", "SE")]

HUNTER = {
    "orbitremote.example": {"data": {"domain": "orbitremote.example", "organization": "Orbit Remote", "emails": [
        {"value": "priya.menon@orbitremote.example", "type": "personal", "provenance": "found", "confidence": 96,
         "first_name": "Priya", "last_name": "Menon", "position": "Engineering Manager", "department": "it",
         "sources": [{"domain": "orbitremote.example", "uri": "https://orbitremote.example/team"}],
         "verification": {"status": "valid"}},
        {"value": "ana.lima@orbitremote.example", "type": "personal", "provenance": "found", "confidence": 90,
         "first_name": "Ana", "last_name": "Lima", "position": "QA Lead", "department": "it",
         "sources": [{"domain": "orbitremote.example", "uri": "https://orbitremote.example/blog/authors/ana-lima"}],
         "verification": {"status": "valid"}},
        {"value": "wei.chen@orbitremote.example", "type": "personal", "provenance": "inferred", "confidence": 61,
         "first_name": "Wei", "last_name": "Chen", "position": "Head of Data", "sources": []},
        {"value": "marco.rossi@orbitremote.example", "type": "personal", "provenance": "found", "confidence": 88,
         "first_name": "Marco", "last_name": "Rossi", "position": "Engineering Manager, Platform", "department": "it",
         "sources": [{"domain": "conf.example", "uri": "https://conf.example/speakers/marco-rossi"}],
         "verification": {"status": "valid"}},
    ]}, "meta": {"results": 4}},
}
APOLLO_PEOPLE = {
    "orbitremote.example": {"total_entries": 2, "people": [
        {"id": "ap_1", "first_name": "Ana", "last_name_obfuscated": "Li***a", "title": "QA Lead", "has_email": True,
         "organization": {"name": "Orbit Remote"}},
        {"id": "ap_2", "first_name": "Marco", "last_name_obfuscated": "Ro***i", "title": "Engineering Manager, Platform",
         "has_email": True, "organization": {"name": "Orbit Remote"}},
    ]},
}


def people_transport(base=None, overrides: dict | None = None, calls: list | None = None):
    """SafeFetcher transport for the fixture web. `base` handles anything else (e.g. v1 job feeds)."""
    overrides = overrides if overrides is not None else {}
    archive = rit_archive()

    def transport(method: str, url: str, headers: dict):
        if calls is not None:
            calls.append(url)
        if url in overrides:
            st, body = overrides[url]
            return st, {"content-type": "text/html"}, body if isinstance(body, bytes) else json.dumps(body).encode()
        parts = urlsplit(url)
        host, path = parts.hostname, parts.path
        if host == "codeload.github.com":
            return 200, {"content-type": "application/x-gzip"}, archive
        if host == "himalayas.app" and path == "/jobs/api/search":
            page = int((parse_qs(parts.query).get("page") or ["1"])[0])
            data = HIMALAYAS if page == 1 else {"jobs": []}
            return 200, {"content-type": "application/json"}, json.dumps(data).encode()
        if path.endswith("/robots.txt") and host and host.endswith(".example"):
            if host == "quietwater.example":
                return 200, {"content-type": "text/plain"}, b"User-agent: *\nDisallow: /private\n"
            return 200, {"content-type": "text/plain"}, b"User-agent: *\nAllow: /\n"
        key = f"{parts.scheme}://{host}{path}"
        if key in SITES:
            return 200, {"content-type": "text/html; charset=utf-8"}, SITES[key]
        if key.rstrip("/") in SITES:
            return 200, {"content-type": "text/html; charset=utf-8"}, SITES[key.rstrip("/")]
        if base is not None:
            return base(method, url, headers)
        return 404, {"content-type": "text/plain"}, b"not found"

    return transport


def provider_http(calls: list | None = None, exhausted: set | None = None):
    """Fake HTTP for Hunter and Apollo (optional connectors). `exhausted` lists domains that answer 429."""
    exhausted = exhausted or set()

    def http(method, url, headers, body=None, timeout=30):
        if calls is not None:
            calls.append({"method": method, "url": url, "headers": dict(headers)})
        parts = urlsplit(url)
        q = parse_qs(parts.query)
        if parts.hostname == "api.hunter.io":
            dom = (q.get("domain") or [""])[0]
            if dom in exhausted or "*" in exhausted:
                return 429, {}, json.dumps({"errors": [{"id": "too_many_requests", "details": "credits exhausted"}]}).encode()
            data = HUNTER.get(dom, {"data": {"domain": dom, "emails": []}, "meta": {"results": 0}})
            return 200, {"x-credits-used": "1" if data["data"]["emails"] else "0"}, json.dumps(data).encode()
        if parts.hostname == "api.apollo.io" and parts.path.endswith("/mixed_people/api_search"):
            dom = (q.get("q_organization_domains_list[]") or [""])[0]
            return 200, {}, json.dumps(APOLLO_PEOPLE.get(dom, {"total_entries": 0, "people": []})).encode()
        return 404, {}, b"{}"

    return http


def register_people_fixtures(db) -> None:
    """Employers already in the registry (as a user's India list would be)."""
    from .discovery import store

    with db.tx() as c:
        for name, dom, hq in INDIA_COMPANIES:
            eid = store.find_or_create_employer(c, name=name, domain=dom, hq_country=hq, origin="user")
            c.execute("UPDATE employers SET domain_status='verified', domain_evidence='fixture' WHERE id=?", (eid,))
