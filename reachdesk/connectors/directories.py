"""Directory pages you add: industry association member lists, startup and accelerator portfolios, technology park
tenant lists and public business directories. Each page is fetched only if robots.txt allows it; only outbound
links to company websites are read, as leads with the date the page was checked.
"""
from __future__ import annotations

import re
from urllib.parse import urlsplit

from ..discovery.contacts import registrable
from ..net.html_extract import parse_html

_SKIP = ("linkedin.com", "twitter.com", "x.com", "facebook.com", "instagram.com", "youtube.com", "github.com",
         "google.", "apple.com", "wikipedia.org", "medium.com", "crunchbase.com", "angel.co", "wellfound.com",
         "t.co", "bit.ly", "goo.gl", "mailchimp", "eventbrite", "zoom.us", "wa.me", "whatsapp", "play.google",
         "apps.apple", "vimeo.com", "tiktok.com", "pinterest.", "reddit.com", "slack.com", "discord.", "notion.so",
         "typeform.com", "forms.gle", "gstatic", "cloudflare", "w3.org", "schema.org", "creativecommons.org")
_BAD_ANCHOR = re.compile(r"^(website|visit|read more|learn more|more|link|here|click here|view|details|profile|"
                         r"home|about|contact|apply|www\.|https?://)", re.I)


def companies_from_page(page_url: str, html_text: str, limit: int = 2000) -> list[dict]:
    parsed = parse_html(html_text, page_url)
    own = registrable((urlsplit(page_url).hostname or "").lower())
    seen: dict[str, dict] = {}
    for link in parsed.get("links", []):
        u = link["url"]
        host = (urlsplit(u).hostname or "").lower()
        if not host or not u.startswith(("http://", "https://")):
            continue
        reg = registrable(host)
        if reg == own or any(s in host for s in _SKIP):
            continue
        name = " ".join((link.get("text") or "").split())[:100]
        if not name or _BAD_ANCHOR.search(name) or len(name) < 2:
            name = reg.split(".")[0].replace("-", " ").title()
        cur = seen.get(reg)
        if cur is None:
            seen[reg] = {"name": name, "domain": reg, "url": u}
        elif _BAD_ANCHOR.search(cur["name"]) and not _BAD_ANCHOR.search(name):
            cur["name"] = name
        if len(seen) >= limit:
            break
    return list(seen.values())
