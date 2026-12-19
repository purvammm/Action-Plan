"""Editable 100-point ranking. Eligibility and blocks are applied BEFORE ranking; a high score never overrides a block."""
from __future__ import annotations

import re

from .util import clock
from .util.text import fold, jloads

DEFAULT_WEIGHTS = {"fit": 30, "freshness": 20, "person": 20, "geo": 15, "provenance": 15}
SOFTWARE_SUBJECT = (r"(?<![a-z])(java|sql|python|javascript|typescript|spring|angular|react|api|apis|database|software|"
                    r"programming|coding|developer|web application|saas|cloud|data analytics|etl|jdbc|backend|front[- ]?end|"
                    r"full[- ]?stack|selenium|postman|automation testing|it support|application support)(?![a-z])")
RELATION_POINTS = {"named_for_vacancy": 1.0, "hiring_manager": 0.85, "recruiter_function": 0.75, "team_peer": 0.55,
                   "talent_inbox": 0.45, None: 0.0}
PURPOSE_POINTS = {"role_enquiry": 1.0, "applications": 0.8, "candidate_enquiries": 0.75, "professional_contact": 0.55}


def fit_score(job: dict, fact_keywords: set[str]) -> tuple[float, str]:
    text = fold((job.get("title") or "") + " " + (job.get("description") or "")[:8000])
    title = fold(job.get("title") or "")
    hits = [k for k in fact_keywords if k and re.search(r"(?<![a-z])" + re.escape(k) + r"(?![a-z])", text)]
    title_hits = [k for k in hits if re.search(r"(?<![a-z])" + re.escape(k) + r"(?![a-z])", title)]
    base = min(1.0, 0.25 + 0.08 * len(hits) + 0.12 * len(title_hits))
    # Training, QA and support roles only fit when the subject matter is software (not e.g. telecom cabling).
    if job.get("track") in ("training", "qa", "support") and not re.search(SOFTWARE_SUBJECT, text):
        base *= 0.35
        hits = hits + ["(subject matter is not software)"]
    sen = job.get("seniority")
    if sen in ("junior", "entry"):
        base = min(1.0, base + 0.2)
    elif sen == "mid":
        base *= 0.7
    elif sen in ("senior", "intern"):
        base *= 0.3
    if job.get("track") in (None, "other"):
        base *= 0.4
    why = f"matches {', '.join(sorted(hits)[:5])}" if hits else "few overlaps with your verified skills"
    return base, why


def freshness_score(job: dict) -> tuple[float, str]:
    if job.get("status") != "open":
        return 0.0, "closed"
    posted = clock.parse_iso(job.get("posted_at"))
    if not posted:
        return 0.3, "posting date unknown"
    days = max(0, (clock.now() - posted).days)
    for limit, pts in [(7, 1.0), (14, 0.8), (30, 0.55), (60, 0.3)]:
        if days <= limit:
            return pts, f"posted {days} days ago"
    return 0.1, f"posted {days} days ago"


def geo_score(job: dict) -> tuple[float, str]:
    country = job.get("primary_country")
    scope = job.get("remote_scope")
    elig = job.get("eligibility")
    if elig == "mismatch":
        return 0.0, "eligibility mismatch"
    if scope in ("india",) or country == "IN":
        return 1.0, "India location or India-eligible remote"
    if scope == "worldwide":
        return 0.9, "remote worldwide"
    sp = job.get("sponsorship")
    if sp == "explicit_sponsored":
        return 0.8, "sponsorship stated for this opening"
    if sp == "unclear":
        return 0.45, "sponsorship unclear"
    return 0.3, "location eligibility uncertain"


def provenance_score(contact: dict | None) -> tuple[float, str]:
    if not contact or not contact.get("email") or not contact.get("email_evidence_id"):
        return 0.0, "no source-backed address"
    if contact.get("route_state") == "published":
        return PURPOSE_POINTS.get(contact.get("permitted_purpose"), 0.6), f"published for {contact.get('permitted_purpose')}"
    if contact.get("route_state") == "confirmed" and contact.get("purpose_approved"):
        return 0.55, "confirmed work address; you approved the purpose"
    return 0.0, "address needs review"


def score_pair(job: dict, contact: dict | None, relation: str | None, fact_keywords: set[str],
               weights: dict | None = None) -> dict:
    w = {**DEFAULT_WEIGHTS, **(weights or {})}
    f, fwhy = fit_score(job, fact_keywords)
    fr, frwhy = freshness_score(job)
    p = RELATION_POINTS.get(relation, 0.3) if contact else 0.0
    if contact and contact.get("function") == "manager" and relation != "named_for_vacancy":
        p = max(p, 0.6)
    g, gwhy = geo_score(job)
    pv, pvwhy = provenance_score(contact)
    parts = {"fit": round(f * w["fit"], 1), "freshness": round(fr * w["freshness"], 1), "person": round(p * w["person"], 1),
             "geo": round(g * w["geo"], 1), "provenance": round(pv * w["provenance"], 1)}
    total = int(round(sum(parts.values())))
    uncertainty = []
    if job.get("sponsorship") == "unclear":
        uncertainty.append("work permit support not stated")
    if job.get("eligibility") in ("uncertain", "stretch"):
        uncertainty.extend(jloads(job.get("eligibility_reasons"), [])[:1])
    if not job.get("posted_at"):
        uncertainty.append("posting date unknown")
    if contact and contact.get("tz_basis") and "uncertain" in (contact.get("tz_basis") or ""):
        uncertainty.append("recipient time zone uncertain")
    strongest = max(parts, key=lambda k: parts[k] / max(w[k], 1))
    reasons = {"fit": fwhy, "freshness": frwhy, "person": relation or "no contact", "geo": gwhy, "provenance": pvwhy}
    return {"total": total, "parts": parts, "weights": w, "reasons": reasons,
            "one_line": f"{reasons['fit']}; {reasons['freshness']}; {reasons['geo']}",
            "strongest": f"{strongest}: {reasons[strongest]}",
            "uncertainty": uncertainty[0] if uncertainty else "none recorded"}
