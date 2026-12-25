"""Rules that are certain run in code before validation (lab 3's rules.py did the same for ServiceRequest).

Given: the language detector from lab 3 and the vehicle-ID rule. Add any rule you are sure of, for example deriving
a field that is a pure function of other fields; the validators in schema.py must still enforce it.
"""
from __future__ import annotations

import re
from typing import Any

from .data import model_from_vehicle_id, normalise_vehicle_id

# From lab 3 (designed on its dev split): common Hindi words written in Roman script.
HINGLISH = set("""hai hain nahi nahin mera meri mere kya aur ho raha rahi chahiye kal parso bhai ji mein ka ki ke se ko toh
kar karo kuch abhi bhi kripya yaar bahut accha theek thik lekin par wala wali gaya gayi tha thi hua kyun kaise kab
jaldi""".split())
_QUOTED_FROM = re.compile(r"^\s*(-{2,}\s*forwarded message|begin forwarded message|on .{4,200}wrote:\s*$)",
                          re.IGNORECASE | re.MULTILINE)


def detect_language(body: str) -> str:
    """hi if Devanagari dominates the sender's own text, hinglish if enough Roman-script Hindi words appear, else en."""
    m = _QUOTED_FROM.search(body)
    text = (body[:m.start()] if m else body) or body
    letters = [c for c in text if c.isalpha()]
    if letters and sum("\u0900" <= c <= "\u097f" for c in letters) / len(letters) > 0.3:
        return "hi"
    words = re.findall(r"[a-z]+", text.lower())
    hits = sum(w in HINGLISH for w in words)
    return "hinglish" if hits >= 3 and hits / max(1, len(words)) > 0.04 else "en"


def apply_rules(data: dict[str, Any], email: dict) -> dict[str, Any]:
    """Language from the text and the model from a valid vehicle ID; the model's draft is not otherwise changed."""
    d = dict(data)
    d["language"] = detect_language(email["body"])
    try:
        vid = normalise_vehicle_id(d.get("vehicle_id"))
    except ValueError:
        vid = None                                     # left for validation and the repair loop
    if vid:
        d["scooter_model"] = model_from_vehicle_id(vid)
    return d
