"""The job enquiry generator. Every path (people search, optional job search, regeneration, follow-up) uses it.

What it writes: why you are writing (you want to join the company, in one target role), one simple question
about current or upcoming openings, and an offer to share your résumé (not for peers). Usually two or three short
sentences. It never mentions your current role, employer, history, experience level, career change or story;
never asks for advice, a meeting, a referral or a review; never invents a vacancy or claims an application.

Styles follow the four examples in the v2 brief: recruiter, manager or team lead, overseas remote team, and
developer or other employee. Each style offers three subject lines and recommends the first.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from ..data import geo
from ..util.text import first_name, fold, normalize_space

STYLES = ("recruiter", "manager", "remote", "peer", "inbox", "job", "follow_up")
_LETTER_AN = set("AEFHILMNORSX")
_VOWEL_SOUND_EXCEPTIONS = {"user", "unix", "uk", "us", "ui", "ux", "european", "one", "unity"}


@dataclass
class Enquiry:
    subject: str
    body: str
    subject_options: list
    style: str
    subject_style: str
    role: dict
    view: str | None
    evidence: list = field(default_factory=list)
    sentences: int = 0


def article(phrase: str) -> str:
    """'a' or 'an' by sound: an SDET, a QA engineer, an analyst, a user researcher."""
    w = (phrase or "").strip().split(" ", 1)[0]
    if not w:
        return "a"
    letters = re.sub(r"[^A-Za-z]", "", w)
    if letters.isupper() and len(letters) >= 2:
        return "an" if letters[0] in _LETTER_AN else "a"
    lw = w.lower()
    if any(lw.startswith(x) for x in _VOWEL_SOUND_EXCEPTIONS):
        return "a"
    if lw.startswith(("hour", "honest", "heir")):
        return "an"
    return "an" if lw[:1] in "aeiou" else "a"


def cap(s: str) -> str:
    return s[:1].upper() + s[1:] if s else s


_PROPER = {"java": "Java", "python": "Python", "ios": "iOS", "android": "Android", "ml": "ML", "ai": "AI", "qa": "QA",
           "bi": "BI", "api": "API", "apis": "API", "sre": "SRE", "devops": "DevOps", "php": "PHP", "go": "Go"}


def team_phrase(team: str | None) -> str | None:
    t = (team or "").strip()
    if not t or len(t) > 30:
        return None
    if t.isupper() or re.fullmatch(r"[A-Z]{2,}", t):
        return t
    return " ".join(_PROPER.get(w.lower(), w.lower()) for w in t.split())


def location_phrase(contact: dict, employer: dict) -> str | None:
    """A city or country for overseas (relocation) enquiries, only from recorded evidence."""
    loc = (contact.get("location") or "").strip()
    if loc and len(loc) <= 40 and not re.search(r"remote", loc, re.I):
        city = loc.split(",")[0].strip()
        if city and len(city) <= 30:
            return city
    cc = contact.get("country") or employer.get("hq_country")
    if cc and cc not in ("IN", "WW") and cc in geo.COUNTRIES:
        return geo.country_name(cc)
    return None


def pick_style(contact: dict, view: str | None, job: dict | None = None) -> str:
    from ..people.roles import audience

    if job:
        return "job"
    aud = "recruiter" if contact.get("kind") == "inbox" else audience(contact.get("contact_type"))
    if contact.get("contact_type") in (None, "other") and contact.get("permitted_purpose") in (
            "role_enquiry", "applications", "candidate_enquiries"):
        aud = "recruiter"   # the employer listed this person for candidate questions; their title is unknown
    if contact.get("kind") == "inbox":
        return "remote" if view == "remote" else "inbox"
    if view == "remote" and aud in ("recruiter", "manager"):
        return "remote"
    return {"recruiter": "recruiter", "manager": "manager"}.get(aud, "peer")


def subjects(style: str, role: dict, company: str, team: str | None, *, peer_remote: bool = False,
             job_title: str | None = None, prior_subject: str | None = None) -> list[tuple[str, str]]:
    title, short = role["title"], role.get("short") or role["title"]
    T, S = cap(title), (short if short[:1].isupper() else cap(short))
    if style == "job" and job_title:
        return [(f"{job_title} at {company}", "job_title_at_company"), (f"{job_title} role", "job_title_role"),
                (f"{T} openings at {company}", "role_openings")]
    if style == "follow_up":
        base = prior_subject or f"{T} openings at {company}"
        return [(f"Following up: {base}"[:90], "follow_up")]
    if style in ("recruiter", "inbox"):
        return [(f"{T} openings at {company}", "role_openings"), (f"{S} roles at {company}", "short_roles"),
                (f"Joining {company} as {article(title)} {title}", "joining_company")]
    if style == "manager":
        if team:
            return [(f"Is your {team} team hiring?", "team_hiring"), (f"{T} openings on your team", "role_openings_team"),
                    (f"Joining your {team} team at {company}", "joining_team")]
        return [(f"{T} openings at {company}", "role_openings"), ("Is your team hiring?", "team_hiring"),
                (f"Joining {company} as {article(title)} {title}", "joining_company")]
    if style == "remote" or peer_remote:
        return [(f"Remote {S} roles at {company}", "remote_roles"), (f"Is your {S} team hiring remotely?", "team_hiring_remotely"),
                (f"{T} enquiry — remote from India", "remote_enquiry")]
    return [(f"{S} openings at {company}", "short_openings"), (f"{T} openings on your team", "role_openings_team"),
            (f"Joining {company} as {article(title)} {title}", "joining_company")]


def compose(*, contact: dict, employer: dict, role: dict, view: str | None = None, style: str | None = None,
            variant: str = "standard", subject_index: int | None = None, voice: dict | None = None,
            job: dict | None = None, source_line: str | None = None, previous: dict | None = None,
            include_resume: bool | None = None) -> Enquiry:
    voice = voice or {}
    company = (employer.get("name") or "").strip()
    if not company:
        raise ValueError("employer name missing")
    title = role["title"]
    a_title = f"{article(title)} {title}"
    style = style if style in STYLES else pick_style(contact, view, job)
    if previous:
        style = "follow_up"
    fname = first_name(contact.get("name")) if contact.get("kind") == "person" and "*" not in (contact.get("name") or "") \
        else None
    greet_tpl = voice.get("greeting_named", "Hi {first},")
    greeting = greet_tpl.replace("{first}", fname) if fname else voice.get("greeting_inbox", "Hello,")
    sign_off = voice.get("sign_off", "Thanks,")
    signature = voice.get("signature_full") or "Purvam Prajapati"
    team = team_phrase(contact.get("team")) if style == "manager" else None
    if style == "manager" and not team and contact.get("contact_type") in ("engineering_manager", "team_lead",
                                                                          "hiring_manager"):
        team = team_phrase(role.get("team"))
    loc = location_phrase(contact, employer) if view == "overseas" else None
    alt = variant == "alternative"
    peer_remote = style == "peer" and view == "remote"
    evidence = [{"claim": f"target role: {title}", "kind": "role", "source": "your selected role"},
                {"claim": f"company: {company}", "kind": "employer", "source": employer.get("official_domain") or "registry"}]

    if style == "follow_up":
        date = previous.get("date") if previous else ""
        s1 = f"I'm following up on my note from {date} about {title} openings at {company}."
        s2 = "Are there any current or upcoming openings for this role?"
        s3 = None
    elif style == "job":
        jt = (job or {}).get("title_clean") or (job or {}).get("title") or title
        s1 = f"I'm interested in the {jt} role at {company}."
        s2 = "Is it still open?" if not alt else "Are you still looking for someone for it?"
        s3 = "I'd be happy to share my résumé."
        evidence.append({"claim": f"vacancy: {jt}", "kind": "job", "source": (job or {}).get("canonical_url")})
    elif style in ("recruiter", "inbox"):
        where = f" in {loc}" if loc else ""
        s1 = (f"I'd like to join {company}{where} as {a_title}." if alt else
              f"I'm interested in joining {company}{where} as {a_title}.")
        s2 = ("Do you have any current or upcoming openings for this role?" if alt else
              "Are there any current or upcoming openings for this role?")
        s3 = "I'd be glad to share my résumé." if alt else "I'd be happy to share my résumé."
    elif style == "manager":
        where = f" in {loc}" if loc else ""
        if team:
            s1 = (f"I'm interested in joining your {team} team at {company}{where}." if alt else
                  f"I'd love to join your {team} team at {company}{where}.")
        else:
            s1 = (f"I'm interested in joining {company}{where} as {a_title}." if alt else
                  f"I'd love to join {company}{where} as {a_title}.")
        s2 = ("Are there any openings on your team now or coming up soon?" if alt else
              "Do you have any openings now or coming up soon?")
        s3 = "I'd be glad to send over my résumé." if alt else "I'd be happy to send over my résumé."
    elif style == "remote":
        s1 = (f"I'm interested in joining {company} as {a_title}." if alt else f"I'd love to join {company} as {a_title}.")
        s2 = ("Are there any current or upcoming openings I could do remotely from India?" if alt else
              "Do you have any current or upcoming openings where I could work remotely from India?")
        s3 = "I'd be glad to share my résumé." if alt else "I'd be happy to share my résumé."
        evidence.append({"claim": "remote from India", "kind": "view",
                         "source": employer.get("remote_label_basis") or "remote view"})
    else:  # peer
        if peer_remote:
            s1 = f"I'm interested in joining {company} as {a_title}, working remotely from India."
        else:
            where = f" in {loc}" if loc else ""
            s1 = (f"I'd like to join {company}{where} as {a_title}." if alt else
                  f"I'm interested in joining {company}{where} as {a_title}.")
        s2 = ("Have you heard of any current or upcoming openings on your team?" if alt else
              "Do you know of any current or upcoming openings on your team?")
        s3 = None
    if include_resume is False or variant == "no_resume":
        s3 = None
    paras = [greeting, f"{s1} {s2}"]
    if s3:
        paras.append(s3)
    if source_line:
        paras.append(source_line)
    paras.append(f"{sign_off}\n{signature}")
    body = "\n\n".join(paras)
    if not voice.get("contractions", True):
        body = _expand(body)
    body = normalize_space(body)
    opts = subjects(style, role, company, team, peer_remote=peer_remote,
                    job_title=((job or {}).get("title_clean") or (job or {}).get("title")) if job else None,
                    prior_subject=(previous or {}).get("subject"))
    idx = subject_index if isinstance(subject_index, int) and 0 <= subject_index < len(opts) else 0
    options = [{"text": t, "style": st, "recommended": i == 0} for i, (t, st) in enumerate(opts)]
    subject, subject_style = opts[idx]
    n = 2 + (1 if s3 else 0)
    return Enquiry(subject=subject, body=body, subject_options=options, style=style, subject_style=subject_style,
                   role=role, view=view, evidence=evidence, sentences=n)


def _expand(text: str) -> str:
    for a, b in [("I'm", "I am"), ("I'd", "I would"), ("I've", "I have"), ("don't", "do not"), ("isn't", "is not")]:
        text = text.replace(a, b)
    return text


def source_line_for(contact: dict, employer: dict, regions: list[str]) -> str | None:
    """One short clause saying where a named person's address was found, for regions whose notes ask for it."""
    from ..data.policies import region_for_country

    if contact.get("kind") != "person" or not contact.get("email"):
        return None
    region = region_for_country(contact.get("country") or employer.get("hq_country"))
    if region not in (regions or []):
        return None
    origin = contact.get("email_origin") or ""
    if origin.startswith("provider:"):
        return f"I found your address through {origin.split(':', 1)[1].capitalize()}."
    dom = employer.get("official_domain")
    return f"I found your address on {dom}." if dom else "I found your address on your company's website."


def clean_job_title(title: str) -> str:
    t = re.sub(r"\((?:m|f|w|d|x|all genders?|h|k)(?:\s*/\s*(?:m|f|w|d|x|h|k))+\)", "", title or "", flags=re.I)
    t = re.sub(r"\s*\((remote|hybrid|on-?site)[^)]*\)", "", t, flags=re.I)
    parts = re.split(r"\s[|–—-]\s", t)
    if len(parts) > 1 and len(parts[-1].split()) <= 3:
        t = " - ".join(parts[:-1])
    return " ".join(t.split())[:70].strip(" -,")


def role_from_job(job: dict, roles: list[dict]) -> dict:
    """For the optional job search: the selected role that matches the vacancy's track, else the first role."""
    track = job.get("track")
    for r in roles:
        if r.get("field") == track:
            return r
    return roles[0]


def word_count(body: str) -> int:
    parts = body.split("\n\n")
    core = parts[1:-1] if len(parts) > 2 else parts
    return len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'’\-]*", " ".join(core)))


def fold_text(s: str) -> str:
    return fold(s)
