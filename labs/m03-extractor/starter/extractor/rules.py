"""Deterministic rules around the model: fields that follow from other fields are set in code, not asked for.

Each rule is a business rule of the ServiceRequest contract (labs/data/pravah/DATASETS.md) that needs no judgement,
so code applies it to the model's draft before validation. Rules never invent a value the email does not give.
"""
from __future__ import annotations

import re
from typing import Any

from .data import CRITICAL_CODES, model_from_vehicle_id, normalise_vehicle_id

# Common Hindi words written in Roman script; designed on the dev split only.
HINGLISH = set("""hai hain nahi nahin mera meri mere kya aur ho raha rahi chahiye kal parso bhai ji mein ka ki ke se ko toh
kar karo kuch abhi bhi kripya yaar bahut accha theek thik lekin par wala wali gaya gayi tha thi hua kyun kaise kab
jaldi""".split())
# Where quoted or forwarded text starts: a forwarded-message banner or an "On <date>, <name> wrote:" line.
_QUOTED_FROM = re.compile(r"^\s*(-{2,}\s*forwarded message|begin forwarded message|-{2,}\s*original message|on .{4,200}wrote:\s*$)",
                          re.IGNORECASE | re.MULTILINE)


def own_text(body: str) -> str:
    """The sender's own words: drop '>' quoted lines and everything after a forwarded or quoted header."""
    m = _QUOTED_FROM.search(body)
    mine = body[:m.start()] if m else body
    mine = "\n".join(line for line in mine.splitlines() if not line.lstrip().startswith(">"))
    return mine if mine.strip() else body


def detect_language(body: str) -> str:
    """hi if Devanagari dominates the sender's own text, hinglish if enough Roman-script Hindi words appear, else en.

    The language to reply in is the sender's, so quoted and forwarded text is ignored (EM-007: a son writes in
    English and forwards his father's Hinglish message).
    """
    text = own_text(body)
    letters = [c for c in text if c.isalpha()]
    if letters and sum("\u0900" <= c <= "\u097f" for c in letters) / len(letters) > 0.3:
        return "hi"
    words = re.findall(r"[a-z]+", text.lower())
    hits = sum(w in HINGLISH for w in words)
    return "hinglish" if hits >= 3 and hits / max(1, len(words)) > 0.04 else "en"


def vehicle_decides_model(d: dict[str, Any]) -> None:
    """A valid vehicle ID decides scooter_model (SW is a Swift, SP a Swift Pro); it wins over a model name.

    An ID that does not parse is left alone for validation and the repair loop to handle.
    """
    # Step 5: set scooter_model from a valid vehicle ID (normalise_vehicle_id, model_from_vehicle_id); leave an ID that does not parse alone.
    raise NotImplementedError("Step 5: vehicle_decides_model() in rules.py")


def water_ingress_rules(d: dict[str, Any]) -> None:
    """E-17 means water ingress; water ingress means urgency at least high and the water_ingress intent, unless
    the customer needs roadside help (the precedence rule: roadside > water ingress > complaint > the rest)."""
    # Step 5: E-17 sets water_ingress; water ingress raises urgency to at least high and sets issue_category water_ingress unless it is roadside_assistance.
    raise NotImplementedError("Step 5: water_ingress_rules() in rules.py")


def critical_rules(d: dict[str, Any]) -> None:
    """E-11, E-12, E-33 and E-34 make a request critical, and so does a safety risk the model already named."""
    if CRITICAL_CODES & set(d.get("error_codes") or []) or d.get("human_reason") == "safety_risk":
        d["urgency"] = "critical"


def human_reason_rules(d: dict[str, Any]) -> None:
    """Critical means safety_risk; roadside help means roadside_help; a complaint needs the complaint reason unless a
    reason that ranks higher in the contract's order already applies."""
    if d.get("urgency") == "critical":
        d["human_reason"] = "safety_risk"
    elif d.get("issue_category") == "roadside_assistance" and d.get("human_reason") != "roadside_help":
        d["human_reason"] = "roadside_help"
    elif d.get("issue_category") == "complaint" and d.get("human_reason") in (
            "none", "billing_dispute", "warranty_decision", "unclear_request", "out_of_scope"):
        d["human_reason"] = "complaint"


def needs_human_rule(d: dict[str, Any]) -> None:
    """needs_human is true exactly when human_reason is not none."""
    # Step 5: set needs_human to True exactly when human_reason is not 'none'.
    raise NotImplementedError("Step 5: needs_human_rule() in rules.py")


def apply_rules(data: dict[str, Any], email: dict) -> dict[str, Any]:
    """Make the model's draft consistent with the business rules the schema enforces (order matters)."""
    d = dict(data)
    d["language"] = detect_language(email["body"])
    vehicle_decides_model(d)
    water_ingress_rules(d)
    critical_rules(d)
    human_reason_rules(d)
    needs_human_rule(d)
    return d
