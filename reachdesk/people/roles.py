"""What a person actually does, from their stated title. Seniority is shown, never used as hiring authority.

`classify_title` returns the contact type (recruiter, engineering manager, developer, ...), the team named in the
title ("Engineering Manager, Payments" -> "payments"), a display-only seniority label and whether the source states
hiring authority. Only an explicit "hiring manager" title or text counts as stated authority.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

from ..data.roles_seed import FIELDS, ROLES
from ..discovery import classify as jobclass
from ..util.text import fold

_TECH = r"(engineering|engineer|software|development|developer|technology|tech|it|qa|quality|test|testing|data|analytics|" \
        r"platform|infrastructure|devops|sre|product engineering|backend|back-end|frontend|front-end|mobile|cloud|" \
        r"security|support|solutions|delivery|implementation|integration|systems|architecture|ai|ml|machine learning|" \
        r"learning|training|enablement|education|academy|l&d)"
_RX = {
    "talent_acquisition": re.compile(r"\b(talent acquisition|talent partner|talent lead|head of talent|talent manager|"
                                     r"talent sourc\w*|ta partner|ta lead|ta manager|talent(?! development))\b"),
    "recruiter": re.compile(r"\b(recruit\w*|sourcer|sourcing specialist|rekryter\w*|personalvermittl\w*|headhunt\w*|"
                            r"採用担当)\b"),
    "hr": re.compile(r"\b(hr|human resources|people partner|people operations|people ops|people team|chief people|"
                     r"head of people|people & culture|people and culture|hrbp|personal(chef|leiter|referent)\w*|"
                     r"hr-?chef|hr-?partner)\b"),
    "hiring_manager": re.compile(r"\bhiring manager\b|\brekryterande chef\b"),
    "cto": re.compile(r"\b(cto|chief technology officer|chief technical officer)\b"),
    "founder": re.compile(r"\b(co-?founder|founder|founding partner)\b"),
    "head": re.compile(r"\b(head of|director|vp\b|vice president|chief|svp|evp|ceo|coo|cio|cpo|president|"
                       r"managing director|general manager|country manager|leiter|chef\b|utvecklingschef)\b"),
    "manager": re.compile(r"\b(manager|management|mgr|leiter|chef)\b"),
    "lead": re.compile(r"\b(team lead|tech lead|technical lead|lead engineer|lead developer|engineering lead|qa lead|"
                       r"test lead|lead\b|teamleader|team leader|teamledare|teamleiter|gruppchef|tiiminvetäjä|"
                       r"kierownik zespołu|chef d'équipe|jefe de equipo|teamleider|teamleder)\b"),
    "developer": re.compile(r"\b(developer|engineer|programmer|sdet|tester|qa|quality assurance|data analyst|data scientist|"
                            r"analytics engineer|bi analyst|bi developer|scientist|utvecklare|testare|entwickler\w*|"
                            r"разработчик|member of technical staff|mts|swe|sde)\b"),
    "technical_employee": re.compile(r"\b(support|solutions? (engineer|architect|consultant)|architect|sre|devops|"
                                     r"site reliability|consultant|specialist|analyst|administrator|trainer|instructor|"
                                     r"advocate|devrel|developer relations|technical writer|customer success engineer|"
                                     r"implementation)\b"),
}
_NON_TECH_MANAGER = re.compile(r"\b(sales|marketing|account|accounts|finance|financial|legal|office|facilities|"
                               r"brand|content|social media|communications|pr|events|partnership|business development|"
                               r"procurement|purchasing|customer success manager|community)\b")
_SENIORITY = [
    ("intern", re.compile(r"\b(intern|internship|trainee|apprentice|praktikant)\b")),
    ("executive", re.compile(r"\b(chief|ceo|cto|coo|cio|cpo|president|founder|co-founder|managing director)\b")),
    ("director", re.compile(r"\b(vp|vice president|director|head of|svp|evp)\b")),
    ("manager", re.compile(r"\b(manager|mgr|leiter|chef)\b")),
    ("lead", re.compile(r"\b(lead|principal|staff|teamledare|teamleiter)\b")),
    ("senior", re.compile(r"\b(senior|sr\.?)\b")),
    ("junior", re.compile(r"\b(junior|jr\.?|associate|graduate|entry)\b")),
]
_TEAM_AFTER = re.compile(r"(?:,|\s[-–—|]\s|\s\(|\bof\b|\bfor\b|\bat\b|\s-\s)\s*([A-Za-z&/ \-]{2,40}?)\s*(?:\)|$|,|\bat\b)")
_TEAM_WORDS = re.compile(r"\b(backend|back-end|frontend|front-end|full[- ]stack|platform|payments?|data|analytics|qa|quality|"
                         r"testing|test automation|mobile|android|ios|infrastructure|cloud|devops|sre|security|support|"
                         r"customer engineering|solutions|integrations?|api|apis|core|growth|search|ml|machine learning|ai|"
                         r"web|product engineering|engineering|learning|enablement|education|academy|training|"
                         r"implementation|services|delivery|java|python|bi|reporting|insights|identity|billing|checkout)\b")
_TEAM_STOP = {"the", "company", "engineering", "technology", "software", "people", "talent", "hr", "a", "an"}

TITLE_WORDS = re.compile(
    r"\b(recruit\w*|sourcer|talent|hr|human resources|people (partner|operations|ops|team)|engineer\w*|developer|programmer|"
    r"manager|lead|head of|director|vp|vice president|chief|cto|ceo|coo|founder|co-founder|architect|scientist|analyst|"
    r"tester|qa|sdet|designer|product manager|support|consultant|specialist|trainer|instructor|advocate|devrel|sre|"
    r"devops|president|partner|officer|administrator|coordinator|associate|intern|member of technical staff)\b", re.I)


@dataclass
class TitleInfo:
    contact_type: str
    seniority_label: str | None
    team: str | None
    hiring_authority: str  # 'stated' | 'not_stated'
    fields: list


def seniority_label(title: str | None) -> str | None:
    t = fold(title or "")
    for label, rx in _SENIORITY:
        if rx.search(t):
            return label
    return None


def extract_team(title: str | None) -> str | None:
    """The team a title names: 'Engineering Manager, Payments' -> 'payments'; 'Head of QA' -> 'QA'."""
    if not title:
        return None
    t = title.strip()
    cands = []
    for m in _TEAM_AFTER.finditer(t):
        cands.append(m.group(1).strip())
    m = re.match(r"^\s*([A-Za-z&/\- ]{2,30}?)\s+(?:engineering\s+)?(?:manager|lead|team lead|director|head)\b", t, re.I)
    if m:
        cands.append(m.group(1).strip())
    for c in cands:
        cf = fold(c)
        if TITLE_WORDS.search(cf) and not _TEAM_WORDS.search(cf):
            continue
        tm = _TEAM_WORDS.search(cf)
        if tm:
            word = tm.group(1)
            if word in _TEAM_STOP:
                continue
            if word in ("qa", "bi", "ml", "ai", "api", "apis", "ios", "sre"):
                return word.upper() if word != "apis" else "API"
            return word
    return None


def fields_for(*texts: str | None) -> list[str]:
    hay = fold(" ".join(t for t in texts if t))
    out = []
    for rid, field, title, short, team, kws in ROLES:
        if field in out:
            continue
        if any(re.search(r"(?<![a-z])" + re.escape(k) + r"(?![a-z])", hay) for k in kws):
            out.append(field)
    if not out and hay:
        track, _ = jobclass.classify_track(hay[:200], "")
        if track in FIELDS:
            out.append(track)
    return out


def classify_title(title: str | None, *, kind: str = "person", context: str | None = None) -> TitleInfo:
    t = fold(title or "")
    ctx = fold(context or "")
    stated = "stated" if (_RX["hiring_manager"].search(t) or re.search(r"\bhiring manager\b", ctx)) else "not_stated"
    team = extract_team(title)
    flds = fields_for(title, team)
    if kind == "inbox":
        return TitleInfo("recruiting_inbox", None, team, "not_stated", flds)
    if not t:
        return TitleInfo("other", None, None, stated, [])
    sen = seniority_label(title)
    ctype = "other"
    if _RX["talent_acquisition"].search(t):
        ctype = "talent_acquisition"
    elif _RX["recruiter"].search(t):
        ctype = "recruiter"
    elif _RX["hiring_manager"].search(t):
        ctype = "hiring_manager"
    elif _RX["cto"].search(t):
        ctype = "cto"
    elif _RX["founder"].search(t):
        ctype = "founder"
    elif _RX["hr"].search(t) and not re.search(_TECH, t):
        ctype = "hr"
    elif _RX["head"].search(t):
        ctype = "head_of_department" if (re.search(_TECH, t) or re.search(r"\b(ceo|coo|president|managing director|chief executive|chief operating)\b", t)) \
            and not _NON_TECH_MANAGER.search(t) else "other"
    elif _RX["lead"].search(t) and re.search(_TECH, t + " " + (team or "")) and not _NON_TECH_MANAGER.search(t):
        ctype = "team_lead"
    elif _RX["manager"].search(t):
        ctype = "engineering_manager" if re.search(_TECH, t) and not _NON_TECH_MANAGER.search(t) else "other"
    elif _RX["hr"].search(t):
        ctype = "hr"
    elif _RX["developer"].search(t) and not re.search(r"\b(sales engineer|sales)\b", t):
        ctype = "developer"
        if re.search(r"\b(support|solutions|sre|devops|site reliability|implementation)\b", t):
            ctype = "technical_employee"
    elif _RX["technical_employee"].search(t) and not _NON_TECH_MANAGER.search(t):
        ctype = "technical_employee"
    if not flds and ctype in ("developer", "team_lead", "engineering_manager", "head_of_department", "cto") and \
            re.search(r"\b(engineer\w*|developer|software|programmer)\b", t):
        flds = ["software"]
    return TitleInfo(ctype, sen, team, stated, flds)


def role_by_id(role_id: str, custom: list[dict] | None = None) -> dict | None:
    for rid, field, title, short, team, kws in ROLES:
        if rid == role_id:
            return {"id": rid, "field": field, "title": title, "short": short, "team": team, "keywords": kws}
    for r in custom or []:
        if r.get("id") == role_id:
            return dict(r)
    return None


def all_roles(custom: list[dict] | None = None) -> list[dict]:
    out = [{"id": rid, "field": field, "title": title, "short": short, "team": team, "keywords": kws}
           for rid, field, title, short, team, kws in ROLES]
    for r in custom or []:
        if r.get("id") and r.get("title"):
            out.append({"id": r["id"], "field": r.get("field") or "software", "title": r["title"],
                        "short": r.get("short") or r["title"], "team": r.get("team") or "engineering",
                        "keywords": r.get("keywords") or [], "custom": True})
    return out


def make_custom_role(title: str, field: str = "software", skills: list[str] | None = None) -> dict:
    title = re.sub(r"\s+", " ", (title or "").strip())[:60]
    if not title or not re.fullmatch(r"[A-Za-z0-9 .+#/&()\-]{2,60}", title):
        raise ValueError("a role title uses letters, digits and simple punctuation only")
    skills = [s.strip()[:30] for s in (skills or []) if s and s.strip()][:12]
    words = title.split()
    short = skills[0] if skills else (words[0] if len(words) > 1 else title)
    rid = "custom_" + re.sub(r"[^a-z0-9]+", "_", fold(title)).strip("_")[:40]
    return {"id": rid, "field": field if field in FIELDS else "software", "title": title, "short": short,
            "team": fold(short) if skills else "engineering", "keywords": [fold(s) for s in skills] + [fold(title)]}


def choose_role(contact: dict, roles: list[dict], employer: dict | None = None) -> dict:
    """Pick the selected target role that best fits this person's team and title (first role wins ties)."""
    if not roles:
        raise ValueError("no target role selected")
    hay = fold(" ".join(x for x in [contact.get("title"), contact.get("team"), contact.get("label")] if x))
    best, best_score = roles[0], -1.0
    for i, r in enumerate(roles):
        score = 0.0
        for k in r.get("keywords") or []:
            if k and re.search(r"(?<![a-z])" + re.escape(fold(k)) + r"(?![a-z])", hay):
                score += 2.0
        if r.get("field") in (jloads_list(contact.get("fields"))):
            score += 1.0
        score -= i * 0.01
        if score > best_score:
            best, best_score = r, score
    return best


def jloads_list(v) -> list:
    if isinstance(v, list):
        return v
    try:
        import json

        out = json.loads(v or "[]")
        return out if isinstance(out, list) else []
    except (TypeError, ValueError):
        return []


def audience(contact_type: str | None) -> str:
    from ..data.roles_seed import CONTACT_TYPES

    return CONTACT_TYPES.get(contact_type or "other", ("Other", "peer"))[1]
