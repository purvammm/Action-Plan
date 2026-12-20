"""Remote eligibility for someone working from India, with the evidence and its scope.

Labels
  india_supported  the employer (or its directory profile) says it hires or employs people in India
  worldwide        the employer says it hires anywhere / worldwide
  india_unclear    remote, but nothing says whether India is allowed (includes "remote", "APAC", one listing)
  india_excluded   a stated restriction leaves India out (countries, regions or a required time-zone range)

Scope decides strength: `company` (the employer's own pages) beats `directory` (a directory profile) beats
`listing` (one job listing). A listing never decides a label: it is recorded as evidence and leaves the label
unclear, because one listing does not show that every role accepts India.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from ..data import geo
from ..discovery import classify as jobclass
from ..util.text import fold

LABELS = {
    "india_supported": "India explicitly supported",
    "worldwide": "Worldwide stated",
    "india_unclear": "India eligibility unclear",
    "india_excluded": "India excluded",
}
IST_OFFSET = 5.5
_SCOPE_RANK = {"override": 4, "company": 3, "team": 3, "directory": 2, "listing": 1}

_REMOTE = re.compile(r"\b(remote|distributed|work from (home|anywhere)|wfh|async(hronous)?|location[- ]independent|"
                     r"telecommut\w*|remote[- ]first|fully remote|all[- ]remote)\b")
_WORLDWIDE = re.compile(r"(work from anywhere|anywhere in the world|from anywhere|worldwide|world-wide|around the (world|globe)|"
                        r"all over the world|across the globe|any country|regardless of (your )?location|"
                        r"location doesn'?t matter|wherever you (are|live)|hire (people )?(from )?anywhere|globally)")
_WORK_CTX = re.compile(r"\b(hire|hiring|work|working|team|teams|employees|people|colleagues|staff|members|we are|we're|"
                       r"remote|distributed|based|live|join|located|candidates|applicants)\b")
_INDIA = re.compile(r"\b(india|indian|bengaluru|bangalore|pune|hyderabad|chennai|mumbai|delhi|new delhi|gurgaon|gurugram|"
                    r"noida|ahmedabad|kolkata|gandhinagar|vadodara|kochi|jaipur|coimbatore)\b")
_INDIA_POS = re.compile(r"\b(hire|hiring|hires|employ|employs|employing|team members?|teammates|employees|colleagues|people|"
                        r"staff|offices?|based in|located in|live in|living in|work from|countries|we have|are in|"
                        r"available in|open to|eligible|can work|residents?|engineers in|developers in|team in|"
                        r"entity|payroll|contractors in)\b")
_NEG = re.compile(r"\b(not|except|excluding|exclude|unable|cannot|can't|can ?not|don't|do not|outside of|no longer)\b")
_RESTRICT = [
    re.compile(r"\b(must|need to|needs to|required to|should|have to)\s+(already\s+)?(be\s+)?(based|located|reside|resident|"
               r"residing|live|living)\s+(in|within)\s+(?P<where>[^.;:\n]{2,90})"),
    re.compile(r"\b(only|exclusively)\s+(hire|hiring|hires|accept|accepting|consider|considering|open to|recruit|recruiting|"
               r"employ|employing)\b[^.;:\n]{0,30}?\b(in|from|within)\s+(?P<where>[^.;:\n]{2,90})"),
    re.compile(r"\b(?:we can only|can only|we only)\s+(?:hire|employ|work with)\s+(?:people\s+|candidates\s+)?"
               r"(?:in|from|within|who live in)\s+(?P<where>[^.;:\n]{2,90})"),
    re.compile(r"\b(?P<where>us|usa|united states|canada|north america|eu|europe|uk|united kingdom|emea|latam|americas)"
               r"[- ](only|based only)\b"),
    re.compile(r"\b(?:currently|presently)\s+(?:only\s+)?hiring\s+(?:in|within|from)\s+(?P<where>[^.;:\n]{2,90})"),
    re.compile(r"\b(?:eligible|authori[sz]ed|legally able|right)\s+to\s+work\s+in\s+(?P<where>(the\s+)?[a-z .]{2,40})"),
]
_REGIONS = {
    "eu": ["EU"], "europe": ["EU"], "european union": ["EU"], "emea": ["EMEA"], "north america": ["US", "CA"],
    "americas": ["AMERICAS"], "latam": ["LATAM"], "latin america": ["LATAM"], "south america": ["LATAM"],
    "apac": ["APAC"], "asia-pacific": ["APAC"], "asia pacific": ["APAC"], "asia": ["APAC"], "us": ["US"],
    "usa": ["US"], "u.s.": ["US"], "uk": ["GB"],
}
_APAC = re.compile(r"\b(apac|asia[- ]pacific|asia)\b")
_TZ_RANGE = re.compile(r"\b(?:utc|gmt)\s?([+\-−–]\s?\d{1,2}(?::?\d{2})?)\s*(?:to|and|through|-|–|—|…)\s*(?:utc|gmt)?\s?"
                       r"([+\-−–]\s?\d{1,2}(?::?\d{2})?)")
_TZ_OVERLAP = re.compile(r"\b(?:(\d{1,2})\s*(?:-\s*\d{1,2}\s*)?\+?\s*hours?\s+(?:of\s+)?overlap(?:ping)?\s+with|"
                         r"overlap(?:ping)?\s+(?:at least\s+|by\s+|for\s+)?(?:(\d{1,2})\s*\+?\s*hours?\s+)?with)\s+"
                         r"(?:the\s+)?([a-z ]{2,30}?)\s*(?:time|hours|business hours|working hours|timezones?|time zones?)\b")
_MUST = re.compile(r"\b(must|required|requires|need to|only|mandatory)\b")
_CONTRACTOR = re.compile(r"\b(independent contractors?|contractors?|freelanc\w*|b2b contract)\b")
_EOR = re.compile(r"\b(employer of record|eor\b|deel|remote\.com|oyster hr|oysterhr|papaya global|velocity global|"
                  r"globalization partners|multiplier)\b")
_EMPLOYEE = re.compile(r"\b(full[- ]time employees?|as employees|employment contracts?|local entit(y|ies)|payroll in)\b")
_NOT_REMOTE = re.compile(r"\b(on[- ]site only|office[- ]based|5 days (a week )?in (the )?office|no remote( work)?|"
                         r"remote work is not|not a remote)\b")
_POLICY = [("fully-remote", re.compile(r"\b(fully remote|100% remote|all[- ]remote|remote[- ]only|fully distributed)\b")),
           ("remote-first", re.compile(r"\bremote[- ]first\b")),
           ("hybrid", re.compile(r"\bhybrid\b")),
           ("remote-friendly", re.compile(r"\b(remote[- ]friendly|remote work (is )?(possible|available|welcome))\b"))]
_ZONE_OFFSETS = {"us": (-8, -5), "american": (-8, -5), "north american": (-8, -5), "pacific": (-8, -8), "pst": (-8, -8),
                 "pt": (-8, -8), "eastern": (-5, -5), "est": (-5, -5), "et": (-5, -5), "central": (-6, -6),
                 "cst": (-6, -6), "cet": (1, 1), "european": (0, 2), "eu": (0, 2), "europe": (0, 2), "uk": (0, 0),
                 "gmt": (0, 0), "london": (0, 0), "emea": (0, 3), "apac": (5.5, 10), "ist": (5.5, 5.5),
                 "india": (5.5, 5.5), "australian": (8, 11), "sydney": (10, 10)}


@dataclass
class Signal:
    kind: str
    value: str | None
    excerpt: str
    scope: str
    source_url: str = ""
    checked_at: str = ""


@dataclass
class Assessment:
    label: str | None
    basis: str
    remote_policy: str | None = None
    permitted: list = field(default_factory=list)
    timezone: dict | None = None
    employment: list = field(default_factory=list)
    sponsorship: str | None = None
    signals: list = field(default_factory=list)


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text or "") if s.strip()]


def _short(s: str, n: int = 220) -> str:
    s = " ".join(s.split())
    return s if len(s) <= n else s[: n - 1] + "…"


def parse_offset(s: str) -> float | None:
    s = s.replace("−", "-").replace("–", "-").replace(" ", "")
    m = re.fullmatch(r"([+\-])(\d{1,2})(?::?(\d{2}))?", s)
    if not m:
        return None
    v = int(m.group(2)) + (int(m.group(3) or 0) / 60.0)
    return -v if m.group(1) == "-" else v


def places_in(where: str) -> set[str]:
    """Country codes and region tokens named in a restriction phrase."""
    w = " " + fold(where) + " "
    out: set[str] = set()
    for name, codes in sorted(_REGIONS.items(), key=lambda kv: -len(kv[0])):
        if re.search(r"(?<![a-z])" + re.escape(name) + r"(?![a-z])", w):
            out.update(codes)
    for code, info in geo.COUNTRIES.items():
        for alias in [info["name"].lower()] + info["aliases"]:
            a = alias.replace(".", "")
            if len(a) <= 3:
                continue
            if re.search(r"(?<![a-z])" + re.escape(fold(a)) + r"(?![a-z])", w):
                out.add(code)
                break
    if _INDIA.search(w):
        out.add("IN")
    return out


def text_signals(text: str, *, scope: str, source_url: str = "", checked_at: str = "") -> list[Signal]:
    out: list[Signal] = []

    def add(kind, value, excerpt):
        out.append(Signal(kind, value, _short(excerpt), scope, source_url, checked_at))

    for sent in _sentences(text):
        f = fold(sent)
        if len(f) > 600:
            f = f[:600]
        india = _INDIA.search(f)
        if india:
            window = f[max(0, india.start() - 90): india.end() + 60]
            if _NEG.search(window) and re.search(r"\b(hire|hiring|employ|work|accept|consider|based|located|eligible)\b", window):
                add("restricted", "excludes India", sent)
            elif not re.search(r"\b(customers?|clients?|users?|market|partners?|investors?|sales)\b", f) and (
                    (_INDIA_POS.search(f) and (_REMOTE.search(f) or _WORK_CTX.search(f))) or
                    re.search(r"\b(team|teams|employees|engineers|people|colleagues|staff|we)\b[^.]{0,30}\b"
                              r"(across|spread across|distributed across|from)\b[^.]{0,40}\bindia\b", f)):
                add("india_supported", "India named", sent)
        for rx in _RESTRICT:
            m = rx.search(f)
            if m:
                where = m.group("where")
                places = places_in(where)
                if not places:
                    continue
                if "IN" in places:
                    add("india_supported", "India in the allowed locations", sent)
                elif places & {"APAC"}:
                    add("apac", ",".join(sorted(places)), sent)
                else:
                    add("restricted", ",".join(sorted(places)), sent)
                break
        if _WORLDWIDE.search(f) and _WORK_CTX.search(f) and not re.search(r"\bcustomers?|clients?|users?\b.{0,30}"
                                                                          r"(worldwide|globally|around the world)", f):
            if not re.search(r"\b(except|excluding|but not)\b", f):
                add("worldwide", None, sent)
        if _APAC.search(f) and (_REMOTE.search(f) or _WORK_CTX.search(f)):
            add("apac", "APAC", sent)
        m = _TZ_RANGE.search(f)
        if m:
            lo, hi = parse_offset(m.group(1)), parse_offset(m.group(2))
            if lo is not None and hi is not None:
                lo, hi = min(lo, hi), max(lo, hi)
                strict = bool(_MUST.search(f))
                add("timezone_range", f"{lo:+g}..{hi:+g}{'|required' if strict else ''}", sent)
        m = _TZ_OVERLAP.search(f)
        if m:
            add("timezone_overlap", f"{m.group(1) or m.group(2) or ''}h|{m.group(3).strip()}", sent)
        if _EOR.search(f):
            add("employment", "employer of record", sent)
        if _CONTRACTOR.search(f) and _WORK_CTX.search(f):
            add("employment", "contractor", sent)
        if _EMPLOYEE.search(f):
            add("employment", "employee", sent)
        if _NOT_REMOTE.search(f):
            add("not_remote", None, sent)
        for pol, rx in _POLICY:
            if rx.search(f):
                add("policy", pol, sent)
                break
        if _REMOTE.search(f) and _WORK_CTX.search(f):
            add("remote", None, sent)
    st, ev = jobclass.sponsorship_status(text or "")
    if st == "explicit_sponsored":
        add("sponsorship", "confirmed", ev or "")
    elif st in ("explicit_no", "local_rights_only"):
        add("sponsorship", "restricted", ev or "")
    return out


def directory_signals(region: str | None, remote_policy: str | None, *, source_url: str, checked_at: str,
                      region_text: str = "", remote_text: str = "") -> list[Signal]:
    out = text_signals(region_text + "\n" + remote_text, scope="directory", source_url=source_url, checked_at=checked_at)
    r = (region or "").strip().lower()
    tag = f"directory region tag: {r}" if r else ""
    if r == "worldwide":
        out.append(Signal("worldwide", None, tag, "directory", source_url, checked_at))
    elif r in ("americas", "europe", "americas-europe"):
        out.append(Signal("restricted", r, tag, "directory", source_url, checked_at))
    elif r == "asia-pacific":
        out.append(Signal("apac", "APAC", tag, "directory", source_url, checked_at))
    if remote_policy:
        out.append(Signal("policy", remote_policy, f"directory remote policy: {remote_policy}", "directory", source_url,
                          checked_at))
    return out


def listing_signals(location_restrictions: list | None, timezone_restrictions: list | None, *, source_url: str,
                    checked_at: str, title: str = "") -> list[Signal]:
    locs = [str(x) for x in (location_restrictions or []) if x]
    desc = f"listing “{title[:60]}”" if title else "one listing"
    out = [Signal("remote", None, f"{desc} is remote", "listing", source_url, checked_at)]
    if locs:
        places = set()
        for l in locs:
            places |= places_in(l)
        val = "India allowed" if "IN" in places else ",".join(sorted(places)) or ",".join(locs[:5])
        out.append(Signal("listing_locations", val, f"{desc} allowed: {', '.join(locs[:8])}", "listing", source_url,
                          checked_at))
    elif not locs:
        out.append(Signal("listing_locations", "no restriction listed",
                          f"{desc} listed no location restriction", "listing", source_url, checked_at))
    tzs = [t for t in (timezone_restrictions or []) if isinstance(t, (int, float))]
    if tzs and len(tzs) < 20:
        out.append(Signal("timezone_range", f"{min(tzs):+g}..{max(tzs):+g}", f"{desc} time zones UTC{min(tzs):+g} to UTC{max(tzs):+g}",
                          "listing", source_url, checked_at))
    return out


def _tz_summary(signals: list[Signal]) -> dict | None:
    best = None
    for s in signals:
        if s.kind == "timezone_range" and s.value:
            rng, _, req = s.value.partition("|")
            lo, hi = (float(x) for x in rng.split(".."))
            ok = lo - 0.01 <= IST_OFFSET <= hi + 0.01
            cand = {"range": [lo, hi], "ist_inside": ok, "required": req == "required", "scope": s.scope,
                    "excerpt": s.excerpt, "source_url": s.source_url,
                    "note": (f"IST (UTC+5:30) is inside the stated range UTC{lo:+g} to UTC{hi:+g}" if ok else
                             f"IST (UTC+5:30) is outside the stated range UTC{lo:+g} to UTC{hi:+g}")}
            if best is None or _SCOPE_RANK.get(s.scope, 0) > _SCOPE_RANK.get(best["scope"], 0):
                best = cand
        elif s.kind == "timezone_overlap" and s.value and best is None:
            hours, _, zone = s.value.partition("|")
            hours = hours.rstrip("h")
            zone = re.sub(r"^(us|north american) (eastern|pacific|central)$", r"\2", zone.strip())
            z = _ZONE_OFFSETS.get(zone.strip())
            note = f"asks for overlap with {zone.strip()} hours"
            feasible = None
            if z:
                # IST working day 09:30-18:30 vs a 09:00-17:00 day in the other zone.
                lo_diff = IST_OFFSET - z[1]
                overlap = max(0.0, min(18.5, 17 + lo_diff) - max(9.5, 9 + lo_diff))
                feasible = overlap >= float(hours or 2)
                note += f"; about {overlap:g} h overlap with an IST 09:30–18:30 day"
            best = {"overlap_zone": zone.strip(), "hours": hours or None, "feasible": feasible, "scope": s.scope,
                    "excerpt": s.excerpt, "source_url": s.source_url, "note": note}
    return best


def assess(signals: list[Signal], override: dict | None = None) -> Assessment:
    """Combine signals into one label. Stronger scope wins; within a scope India named > restriction > worldwide."""
    policy = None
    for s in sorted(signals, key=lambda s: -_SCOPE_RANK.get(s.scope, 0)):
        if s.kind == "policy" and s.value:
            policy = s.value
            break
    remote_any = any(s.kind in ("remote", "worldwide", "policy", "apac", "india_supported", "restricted",
                                "listing_locations") for s in signals)
    tz = _tz_summary(signals)
    employment = sorted({s.value for s in signals if s.kind == "employment" and s.value})
    spons = None
    for s in sorted(signals, key=lambda s: -_SCOPE_RANK.get(s.scope, 0)):
        if s.kind == "sponsorship":
            spons = s.value
            break
    permitted = sorted({s.value for s in signals if s.kind in ("restricted",) and s.value and s.scope != "listing"})
    a = Assessment(label=None, basis="", remote_policy=policy, permitted=permitted, timezone=tz, employment=employment,
                   sponsorship=spons, signals=signals)
    if override and override.get("label") in LABELS:
        a.label = override["label"]
        a.basis = f"your decision on {override.get('at', '')[:10]}: {override.get('reason') or 'no reason given'}"
        return a
    if not remote_any:
        return a
    for scope in ("company", "team", "directory"):
        sc = [s for s in signals if s.scope == scope]
        if not sc:
            continue
        sup = next((s for s in sc if s.kind == "india_supported"), None)
        if sup:
            a.label, a.basis = "india_supported", _basis(sup)
            return a
        res = next((s for s in sc if s.kind == "restricted"), None)
        if res:
            a.label, a.basis = "india_excluded", _basis(res)
            return a
        if tz and tz.get("scope") == scope and tz.get("range") and tz.get("required") and not tz.get("ist_inside"):
            a.label, a.basis = "india_excluded", f"{tz['note']} ({scope}: “{tz['excerpt']}”)"
            return a
        ww = next((s for s in sc if s.kind == "worldwide"), None)
        if ww:
            a.label, a.basis = "worldwide", _basis(ww)
            if tz and tz.get("range") and not tz.get("ist_inside"):
                a.label, a.basis = "india_unclear", _basis(ww) + f"; but {tz['note']}"
            return a
    listing = [s for s in signals if s.scope == "listing" and s.kind == "listing_locations"]
    apac = next((s for s in signals if s.kind == "apac"), None)
    if listing:
        ex = listing[0]
        a.label = "india_unclear"
        a.basis = (f"only listing-level evidence ({ex.excerpt}; checked {ex.checked_at[:10]}). One listing does not "
                   f"show that every role accepts India")
        if apac:
            a.basis += "; APAC is mentioned, which is not proof that India is included"
        return a
    a.label = "india_unclear"
    if apac:
        a.basis = f"{_basis(apac)}. APAC is not proof that India is included"
    else:
        r = next((s for s in signals if s.kind in ("remote", "policy")), None)
        a.basis = (f"remote, but no statement about India ({_basis(r)})" if r else "remote, but no statement about India")
    return a


def _basis(s: Signal) -> str:
    where = {"company": "employer page", "team": "team page", "directory": "directory profile",
             "listing": "one listing"}.get(s.scope, s.scope)
    when = f", checked {s.checked_at[:10]}" if s.checked_at else ""
    src = f" {s.source_url}" if s.source_url else ""
    return f"{where}{src}{when}: “{s.excerpt}”"
