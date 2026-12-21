"""Find named people and their stated titles on a fetched page.

Sources, in order: schema.org Person objects (JSON-LD), name/title cards on team and leadership pages
("Jane Doe" followed by "Engineering Manager"), inline "Name, Title" lines and author bylines. Every hit keeps the
exact excerpt it came from. There is no cap on the number of people per page or per company.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass

from ..discovery import classify as jobclass
from ..discovery.contacts import _name_matches_local, valid_address
from ..net.html_extract import PROFILE_RX, decode_mailto
from ..util.text import fold
from .roles import TITLE_WORDS

_PARTICLES = {"van", "von", "de", "der", "den", "da", "di", "du", "la", "le", "al", "bin", "el", "dos", "das", "del",
              "ter", "ten", "bint", "ibn", "y"}
_TOKEN = re.compile(r"^(?:[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’\-]+|[A-ZÀ-ÖØ-Þ]\.|[A-ZÀ-ÖØ-Þ]{2,}|Mc[A-Z][a-z]+|O'[A-Z][a-z]+)$")
_STOP_FIRST = {
    "our", "the", "meet", "about", "contact", "read", "learn", "view", "see", "join", "get", "sign", "log", "privacy",
    "terms", "cookie", "cookies", "home", "blog", "careers", "career", "jobs", "team", "teams", "leadership", "company",
    "product", "products", "services", "solutions", "customers", "pricing", "resources", "partners", "support", "help",
    "docs", "documentation", "news", "press", "events", "open", "all", "more", "back", "next", "previous", "new",
    "featured", "latest", "popular", "follow", "share", "watch", "download", "apply", "submit", "send", "email", "call",
    "book", "request", "start", "try", "free", "best", "top", "why", "how", "what", "who", "when", "where", "life",
    "work", "remote", "global", "head", "office", "offices", "engineering", "design", "sales", "marketing",
    "operations", "finance", "legal", "people", "culture", "values", "mission", "vision", "history", "story",
    "investors", "board", "advisors", "founders", "chief", "senior", "junior", "lead", "manager", "director",
    "software", "data", "technical", "customer", "human", "talent", "recruiting", "hiring", "united", "san", "los",
    "north", "south", "east", "west", "case", "studies", "study", "white", "terms", "frequently", "asked", "questions",
    "industries", "platform", "security", "status", "community", "developers", "api", "changelog", "release",
    "webinars", "podcast", "guides", "academy", "ebook", "partner", "become", "explore", "discover", "find", "upcoming",
    "past", "recent", "related", "other", "show", "hide", "close", "menu", "skip", "go", "click", "here", "this",
    "that", "these", "those", "your", "my", "we", "you", "they", "us", "copyright", "made", "built", "powered",
    "by", "written", "posted", "author", "authored", "von", "photo", "image", "credit", "hello", "hi", "dear", "thanks",
    "regards", "welcome", "happy", "thank",
}
_ORG_WORDS = re.compile(r"\b(inc|ltd|llc|gmbh|plc|pvt|limited|corp|corporation|technologies|technology|solutions|labs|"
                        r"systems|software|group|holdings|consulting|services|studio|studios|agency|foundation|"
                        r"university|college|institute|academy|bank|capital|ventures|partners)\b", re.I)
_BYLINE = re.compile(r"\b(?:[Bb]y|[Ww]ritten by|[Pp]osted by|[Aa]uthor:|[Aa]uthored by|[Vv]on)\s+"
                     r"([A-ZÀ-ÖØ-Þ][\w'’\-]+(?:\s+(?:[A-ZÀ-ÖØ-Þ][\w'’\-]+|van|von|de|da|di|al)){1,3})"
                     r"(?:\s*[,–—|-]\s*([^,\n|]{3,70}))?")
_IS_A = re.compile(r"^([A-ZÀ-ÖØ-Þ][\w'’\-]+(?:\s+[A-ZÀ-ÖØ-Þ][\w'’\-]+){1,3})\s+is\s+(?:a|an|the|our)\s+"
                   r"([^.,;]{3,70}?)\s+(?:at|for|in|on|with)\b")
_INLINE = re.compile(r"^([A-ZÀ-ÖØ-Þ][\w'’\-]+(?:\s+(?:[A-ZÀ-ÖØ-Þ][\w'’\-]+|van|von|de|der|da|di|al|bin|el)){1,3})"
                     r"\s*(?:,|\s[–—|-]\s|\s\|\s|\s·\s|\()\s*([^()\n]{3,80}?)\)?\s*$")
_NOT_TITLE = re.compile(r"\b(team|teams|department|departments|our|meet|services|solutions|products?|blog|news|"
                        r"events?|careers?|jobs|openings|positions|apply|read more|learn more|view|contact us)\b", re.I)
_TITLE_KEEP = re.compile(r"\b(lead|manager|head|director|engineer|developer|recruiter|partner|officer|founder|cto|ceo|"
                         r"vp|analyst|architect|scientist|specialist|consultant|coordinator|advocate)\b", re.I)


@dataclass
class PersonHit:
    name: str
    title: str | None
    email: str | None
    location: str | None
    excerpt: str
    method: str
    line: int = -1
    profile_url: str | None = None      # a professional profile the company's own page links for this person


def clean_name(s: str) -> str | None:
    s = re.sub(r"\s+", " ", (s or "").strip().strip(",.;:|·-–—"))
    s = re.sub(r"\s*\((?:she|he|they)/\w+\)\s*$", "", s, flags=re.I)
    if not s or len(s) > 48 or len(s) < 4 or re.search(r"[\d@/:#&+=<>{}\[\]!?]", s):
        return None
    toks = s.split(" ")
    if not 2 <= len(toks) <= 4:
        return None
    if fold(toks[0]) in _STOP_FIRST or _ORG_WORDS.search(s):
        return None
    if all(t.isupper() for t in toks if len(t) > 1):
        toks = [t.capitalize() if len(t) > 1 else t for t in toks]
    real = 0
    for i, t in enumerate(toks):
        if fold(t) in _PARTICLES and 0 < i < len(toks) - 1:
            continue
        if not _TOKEN.match(t):
            return None
        if len(t.rstrip(".")) > 1:
            real += 1
    if real < 2:
        return None
    name = " ".join(toks)
    if TITLE_WORDS.search(name):
        return None
    return name


def clean_title(s: str | None) -> str | None:
    if not s:
        return None
    s = re.sub(r"\s+", " ", s.strip().strip(",.;:|·-–—()"))
    if not 2 <= len(s) <= 90 or "@" in s or "http" in s.lower():
        return None
    words = s.split()
    if len(words) > 12 or (len(words) > 8 and s.endswith(".")):
        return None
    if not TITLE_WORDS.search(s):
        return None
    if _NOT_TITLE.search(s) and not _TITLE_KEEP.search(s):
        return None
    if clean_name(s):
        return None
    return s


def _location(line: str) -> str | None:
    if not line or len(line) > 50 or TITLE_WORDS.search(line):
        return None
    loc = jobclass.parse_location(line)
    if loc.get("country") and len(line.split()) <= 6:
        return line.strip()
    return None


def _emails_in(lines: list[str]) -> list[str]:
    from ..discovery.contacts import EMAIL_RX

    out = []
    for l in lines:
        for m in EMAIL_RX.finditer(l):
            out.append(m.group(1).rstrip("."))
    return out


def people_from_jsonld(objs: list[dict]) -> list[PersonHit]:
    out: list[PersonHit] = []
    stack = list(objs)
    while stack:
        o = stack.pop()
        if not isinstance(o, dict):
            continue
        typ = o.get("@type")
        types = typ if isinstance(typ, list) else [typ]
        for k in ("employee", "employees", "founder", "founders", "member", "members", "author", "creator"):
            v = o.get(k)
            if isinstance(v, dict):
                stack.append(v)
            elif isinstance(v, list):
                stack.extend(x for x in v if isinstance(x, dict))
        if "Person" not in types:
            continue
        name = clean_name(str(o.get("name") or ""))
        if not name:
            continue
        title = o.get("jobTitle")
        if isinstance(title, list):
            title = title[0] if title else None
        email = str(o.get("email") or "").strip()
        if email.lower().startswith("mailto:"):
            targets = decode_mailto(email)
            email = targets[0] if len(targets) == 1 else ""
        email = email if email and valid_address(email, True) else None
        addr = o.get("homeLocation") or o.get("workLocation") or o.get("address") or {}
        loc = None
        if isinstance(addr, dict):
            a = addr.get("address") if isinstance(addr.get("address"), dict) else addr
            loc = ", ".join(str(a.get(k)) for k in ("addressLocality", "addressCountry") if a.get(k)) or None
        excerpt = json.dumps({k: o.get(k) for k in ("name", "jobTitle", "email") if o.get(k)}, ensure_ascii=False,
                             sort_keys=True)
        same = o.get("sameAs")
        profiles = [m.group(0) for m in (PROFILE_RX.match(str(u).split("?", 1)[0]) for u in
                                         (same if isinstance(same, list) else [same]) if u) if m]
        out.append(PersonHit(name, clean_title(str(title)) if title else None, email, loc, excerpt, "jsonld",
                             profile_url=_profile(profiles[0]) if profiles else None))
    return out


def _profile(url: str) -> str | None:
    m = PROFILE_RX.match((url or "").split("?", 1)[0])
    return "https://www.linkedin.com/in/" + m.group(1).rstrip("/") if m else None


def _slug_matches(name: str, url: str) -> bool:
    m = PROFILE_RX.match(url)
    if not m:
        return False
    slug = set(re.split(r"[\-_.%0-9]+", fold(m.group(1))))
    parts = [x for x in re.split(r"\s+", fold(name)) if len(x) > 1]
    return len(parts) >= 2 and parts[0] in slug and parts[-1] in slug


def attach_profiles(hits: list[PersonHit], links: list[dict]) -> None:
    """Give each card-style person the profile link inside their own card: between their name and the next person.
    A link whose address spells the name wins; otherwise only a single link in the card is used."""
    profs = [l for l in links or [] if l.get("profile") and isinstance(l.get("line"), int)]
    if not profs:
        return
    cards = sorted((h for h in hits if h.line >= 0), key=lambda h: h.line)
    for i, h in enumerate(cards):
        if h.profile_url:
            continue
        end = cards[i + 1].line if i + 1 < len(cards) else h.line + 6
        inside = [l["profile"] for l in profs if h.line <= l["line"] < end]
        named = [u for u in inside if _slug_matches(h.name, u)]
        if named:
            h.profile_url = named[0]
        elif len(set(inside)) == 1:
            h.profile_url = inside[0]


def people_from_text(text: str, title: str | None = None) -> list[PersonHit]:
    lines = [l.strip() for l in (text or "").split("\n")]
    if title and lines and lines[0] == " ".join(title.split()):
        lines[0] = ""   # the page title is not a name card
    out: list[PersonHit] = []
    used: set[int] = set()
    for i, line in enumerate(lines):
        if not line or i in used:
            continue
        m = _INLINE.match(line)
        if m:
            name, title = clean_name(m.group(1)), clean_title(m.group(2))
            if name and title:
                out.append(PersonHit(name, title, None, None, line[:200], "inline", i))
                used.add(i)
                continue
        name = clean_name(line)
        if name:
            title, loc, j = None, None, None
            for k in (i + 1, i + 2):
                if k < len(lines) and lines[k]:
                    t = clean_title(lines[k])
                    if t:
                        title, j = t, k
                        break
                    if clean_name(lines[k]):
                        break
            if title is None and i > 0:
                t = clean_title(lines[i - 1])
                if t and (i - 1) not in used:
                    title, j = t, i - 1
            if title:
                parts = [lines[min(i, j)], lines[max(i, j)]]
                for k in (max(i, j) + 1, max(i, j) + 2):
                    if k < len(lines) and not loc:
                        loc = _location(lines[k])
                        if loc:
                            parts.append(lines[k])
                excerpt = " | ".join(x for x in parts if x)[:240]
                out.append(PersonHit(name, title, None, loc, excerpt, "card", i))
                used.update({i, j})
                continue
        for bm in _BYLINE.finditer(line):
            nm = clean_name(bm.group(1))
            if nm:
                out.append(PersonHit(nm, clean_title(bm.group(2)), None, None, line[:200], "byline", i))
        im = _IS_A.match(line)
        if im:
            nm, tt = clean_name(im.group(1)), clean_title(im.group(2))
            if nm and tt:
                out.append(PersonHit(nm, tt, None, None, line[:200], "inline", i))
    # Attach an address only when its mailbox matches the person's name and it sits right next to them.
    for p in out:
        if p.line < 0:
            continue
        near = lines[p.line: p.line + 5]
        for addr in _emails_in(near):
            if valid_address(addr, True) and _name_matches_local(p.name, addr.split("@", 1)[0]):
                p.email = addr
                break
    return out


def extract_people(page) -> list[PersonHit]:
    """All named people on a page (JSON-LD first, then text). Deduplicated by name within the page."""
    text_hits = people_from_text(page.text, getattr(page, "title", None))
    attach_profiles(text_hits, getattr(page, "links", None) or [])
    hits = people_from_jsonld(getattr(page, "jsonld", []) or []) + text_hits
    seen: dict[str, PersonHit] = {}
    for h in hits:
        key = fold(h.name)
        cur = seen.get(key)
        if cur is None:
            seen[key] = h
            continue
        cur.title = cur.title or h.title
        cur.email = cur.email or h.email
        cur.location = cur.location or h.location
        cur.profile_url = cur.profile_url or h.profile_url
    return list(seen.values())
