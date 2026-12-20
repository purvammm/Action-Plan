"""Rank people for an enquiry by relevance to your chosen role, team and market and by current employer evidence.

Components (weights editable in Settings, sum 100): role, team, market, evidence, route. No component looks at
vacancies: a company advertising openings scores exactly the same as one that is not.
"""
from __future__ import annotations

import re

from ..data.roles_seed import MANAGER_TYPES, RECRUITER_TYPES
from ..util import clock
from ..util.text import fold, jloads

DEFAULT_WEIGHTS = {"role": 30, "team": 20, "market": 20, "evidence": 15, "route": 15}
_LABEL_POINTS = {"india_supported": 1.0, "worldwide": 0.9, "india_unclear": 0.5, "india_excluded": 0.0}


def _kw_hits(hay: str, keywords) -> int:
    return sum(1 for k in keywords or [] if k and re.search(r"(?<![a-z])" + re.escape(fold(k)) + r"(?![a-z])", hay))


def role_score(contact: dict, role: dict, types: list[str] | None) -> tuple[float, str]:
    ctype = contact.get("contact_type") or "other"
    if types and ctype not in types:
        return 0.15, f"{ctype.replace('_', ' ')} (not a selected contact type)"
    if ctype in RECRUITER_TYPES:
        base = 0.9
    elif ctype in MANAGER_TYPES:
        base = 0.85
    elif ctype in ("developer", "technical_employee"):
        base = 0.6
    else:
        base = 0.3
    hay = fold(" ".join(x for x in [contact.get("title"), contact.get("team")] if x))
    if _kw_hits(hay, role.get("keywords")):
        base = min(1.0, base + 0.15)
    return base, ctype.replace("_", " ")


def team_score(contact: dict, role: dict) -> tuple[float, str]:
    hay = fold(" ".join(x for x in [contact.get("title"), contact.get("team")] if x))
    fields = jloads(contact.get("fields"), []) if isinstance(contact.get("fields"), str) else (contact.get("fields") or [])
    if contact.get("team") and _kw_hits(fold(contact["team"]), role.get("keywords")):
        return 1.0, f"team “{contact['team']}” matches {role['title']}"
    if role.get("field") in fields:
        return 0.75, f"works in {role['field']}"
    if contact.get("contact_type") in RECRUITER_TYPES:
        return 0.6, "recruits across teams"
    if hay and re.search(r"\b(engineering|technology|tech|it|product)\b", hay):
        return 0.5, "technical team"
    return 0.2, "team not stated"


def market_score(employer: dict, view: str | None, countries: list[str] | None) -> tuple[float, str]:
    hq = employer.get("hq_country")
    if view == "remote":
        lab = employer.get("remote_label")
        return _LABEL_POINTS.get(lab, 0.3), (lab or "remote eligibility unknown").replace("_", " ")
    if view == "india":
        return (1.0, "team or office in India") if hq == "IN" or "IN" in jloads(employer.get("team_locations"), []) else \
            (0.4, "India presence not confirmed")
    if view == "overseas":
        sp = employer.get("sponsorship")
        base = 0.7 if not countries or hq in (countries or []) else 0.4
        if sp == "confirmed":
            return min(1.0, base + 0.3), "sponsorship stated"
        if sp == "restricted":
            return 0.1, "local work rights required"
        return base, "sponsorship unknown"
    return 0.5, "market not selected"


def evidence_score(contact: dict, sources: list[dict] | None = None) -> tuple[float, str]:
    seen = clock.parse_iso(contact.get("last_seen_at") or contact.get("updated_at"))
    age = (clock.now() - seen).days if seen else 999
    kinds = {s.get("source_kind") for s in (sources or [])}
    base = 1.0 if age <= 30 else 0.7 if age <= 90 else 0.4
    why = f"seen {age} days ago" if seen else "date unknown"
    if "page" in kinds:
        why += " on the employer's own site"
    elif kinds and all(k and k.startswith("provider:") for k in kinds):
        base *= 0.7
        why += " (provider only)"
    if len(kinds) >= 2:
        base = min(1.0, base + 0.1)
        why += f"; {len(kinds)} sources agree"
    return base, why


def route_score(contact: dict) -> tuple[float, str]:
    cls = contact.get("email_class")
    state = contact.get("route_state")
    if state == "blocked" or cls == "blocked":
        return 0.0, "blocked"
    if cls == "published" and state == "published":
        return 1.0, "published for candidate enquiries"
    if cls == "published" and state == "confirmed":
        return 0.75, "published work address (you decide the purpose)"
    if cls == "provider_reported":
        return 0.45, "provider-reported address"
    if cls == "published":
        return 0.35, "address needs review"
    return 0.15, "no usable address"


def score_person(contact: dict, employer: dict, role: dict, *, types: list[str] | None = None, view: str | None = None,
                 countries: list[str] | None = None, sources: list[dict] | None = None,
                 weights: dict | None = None) -> dict:
    w = {**DEFAULT_WEIGHTS, **(weights or {})}
    parts_raw = {"role": role_score(contact, role, types), "team": team_score(contact, role),
                 "market": market_score(employer, view, countries), "evidence": evidence_score(contact, sources),
                 "route": route_score(contact)}
    parts = {k: round(v[0] * w[k], 1) for k, v in parts_raw.items()}
    total = int(round(sum(parts.values())))
    reasons = {k: v[1] for k, v in parts_raw.items()}
    strongest = max(parts, key=lambda k: parts[k] / max(w[k], 1))
    weakest = min(parts, key=lambda k: parts[k] / max(w[k], 1))
    return {"total": total, "parts": parts, "weights": w, "reasons": reasons,
            "one_line": f"{reasons['role']}; {reasons['team']}; {reasons['market']}",
            "strongest": f"{strongest}: {reasons[strongest]}", "uncertainty": f"{weakest}: {reasons[weakest]}",
            "vacancy_points": 0}
