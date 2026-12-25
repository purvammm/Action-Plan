#!/usr/bin/env python3
"""Build the D2a datasets in labs/data/pravah: schemas, labelled emails, roadside emails, tickets.

Fictional, illustrative course data (see DATASETS.md). Everything is deterministic: the same
inputs and seeds give byte-identical files.

Inputs (hand-written):
    schemas/service_request.py, schemas/roadside_request.py   Pydantic models (source of truth)
    emails/source/emails-*.yaml, emails/source/roadside.yaml   emails with gold labels
    tickets/templates/[a-z]-*.yaml, tickets/templates/slots.yaml  ticket templates and slot values

Outputs (generated, never edit by hand):
    schemas/service_request.schema.json, schemas/roadside_request.schema.json
    emails/emails.jsonl, emails/labels.jsonl, emails/roadside.jsonl, emails/roadside-labels.jsonl,
    emails/splits.json, emails/backfill-manifest.json
    tickets/train.jsonl, tickets/validation.jsonl, tickets/test.jsonl, tickets/label-noise.jsonl,
    tickets/families.json

Usage:
    python tools/build_d2a.py                    # write every output, then run check_d2a.py
    python tools/build_d2a.py --check            # exit 1 if any output is missing or stale
    python tools/build_d2a.py backfill --out DIR [--n 5000] [--seed 2026]
                                                 # P1 backfill emails, written outside this folder
"""
from __future__ import annotations

import sys

sys.dont_write_bytecode = True  # keep __pycache__ out of the data folder

import argparse  # noqa: E402
import datetime as dt  # noqa: E402
import hashlib  # noqa: E402
import json  # noqa: E402
import random  # noqa: E402
import re  # noqa: E402
import unicodedata  # noqa: E402
from collections import Counter  # noqa: E402
from dataclasses import dataclass, field  # noqa: E402
from pathlib import Path  # noqa: E402
from typing import Any  # noqa: E402

import yaml  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]          # labs/data/pravah
SCHEMAS = ROOT / "schemas"
EMAILS = ROOT / "emails"
TICKETS = ROOT / "tickets"
TEMPLATES = TICKETS / "templates"
sys.path.insert(0, str(SCHEMAS))

import roadside_request as rr  # noqa: E402
import service_request as sr  # noqa: E402

TZ = dt.timezone(dt.timedelta(hours=5, minutes=30))
LANGS = ("en", "hinglish", "hi")
TICKET_SEED = 20261225
BACKFILL_SEED = 2026
BACKFILL_N = 5000
SPLITS = ("train", "validation", "test")
TRAIN_PER_INTENT = 100
TEST_PER_INTENT = 20
VALIDATION_TOTAL = 150
NOISE_PER_INTENT = 3                                   # deliberate train-only label noise
DEFAULT_WINDOW = ("2026-04-01", "2026-12-20")
INTENT_WINDOWS = {"water_ingress": ("2026-06-01", "2026-10-31")}
FAULT_INTENTS = {"charging_problem", "battery_range", "software_app", "vehicle_fault"}
FILLER_CATEGORY = {
    "roadside_assistance": "problem", "water_ingress": "problem", "charging_problem": "problem",
    "battery_range": "problem", "software_app": "problem", "vehicle_fault": "problem",
    "book_service": "neutral", "manage_booking": "neutral", "general_enquiry": "neutral",
}
TAIL_ORDER = ("centre", "datetime", "vehicle", "registration", "phone", "name", "email")
TAIL_SLOTS = {"centre": {"centre"}, "datetime": {"date", "day", "time"}, "vehicle": {"vehicle"},
              "registration": {"registration"}, "phone": {"phone"}, "name": {"name"},
              "email": {"email"}}
# Confusable pairs for the deliberate label noise (never into roadside_assistance or complaint,
# whose cross-field rules would then fail validation).
NOISE_MAP = {
    "roadside_assistance": "vehicle_fault", "water_ingress": "vehicle_fault",
    "complaint": "manage_booking", "billing_payment": "general_enquiry",
    "warranty": "general_enquiry", "manage_booking": "book_service",
    "charging_problem": "battery_range", "battery_range": "charging_problem",
    "software_app": "vehicle_fault", "vehicle_fault": "book_service",
    "book_service": "manage_booking", "general_enquiry": "book_service",
}
ID_RANGES = {  # disjoint from the 60 emails, the anchors and the centres
    "tickets": {"phone": (9876543000, 9876549999), "vehicle": (4600, 9999), "booking": (5000, 9999)},
    "backfill": {"phone": (9876550000, 9876559999), "vehicle": (10000, 19999), "booking": (10000, 99999)},
}

ALT_RE = re.compile(r"\{([^{}|]+)\|([^{}|]+)\}")
SLOT_RE = re.compile(r"\{([a-z_0-9]+)\}")
PROTECT_OPEN, PROTECT_CLOSE = "\x02", "\x03"
PROTECTED_RE = re.compile("(\x02[^\x03]*\x03)")


# ============================================================================ small helpers

def load_yaml(path: Path) -> Any:
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def jsonl(rows: list[dict]) -> str:
    return "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)


def pretty(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


def sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def nfc(text: str) -> str:
    return unicodedata.normalize("NFC", text)


def iso(ts: dt.datetime) -> str:
    return ts.isoformat(timespec="seconds")


def intents() -> list[dict]:
    return json.loads((SCHEMAS / "intents.json").read_text(encoding="utf-8"))["intents"]


INTENT_IDS = [i["id"] for i in intents()]


# ============================================================================ schemas

def schema_outputs() -> dict[Path, str]:
    return {
        SCHEMAS / "service_request.schema.json": pretty(sr.export_json_schema()),
        SCHEMAS / "roadside_request.schema.json": pretty(rr.export_json_schema()),
    }


# ============================================================================ emails

EMAIL_KEYS = ("id", "subject", "from", "received_at", "body", "language")


def load_email_sources() -> tuple[list[dict], list[dict]]:
    emails: list[dict] = []
    for path in sorted((EMAILS / "source").glob("emails-*.yaml")):
        emails += load_yaml(path)
    roadside = load_yaml(EMAILS / "source" / "roadside.yaml")
    return sorted(emails, key=lambda r: r["id"]), sorted(roadside, key=lambda r: r["id"])


def email_record(src: dict) -> dict:
    rec = {k: src[k] for k in EMAIL_KEYS}
    rec["body"] = nfc(src["body"].rstrip("\n"))
    rec["subject"] = nfc(rec["subject"])
    return rec


def email_outputs() -> dict[Path, str]:
    emails, roadside = load_email_sources()
    mails, labels = [], []
    for src in emails:
        mails.append(email_record(src))
        label = sr.ServiceRequest.model_validate(src["label"], context={"received_at": src["received_at"]})
        labels.append({"id": src["id"], "label": label.model_dump(mode="json"),
                       "also_accept": src.get("also_accept", {}), "slices": src.get("slices", []),
                       "notes": src.get("notes", "")})
    rs_mails, rs_labels = [], []
    for src in roadside:
        rs_mails.append(email_record(src))
        label = rr.RoadsideRequest.model_validate(src["label"])
        rs_labels.append({"id": src["id"], "label": label.model_dump(mode="json"),
                          "also_accept": src.get("also_accept", {}),
                          "location_keywords": src.get("location_keywords", []),
                          "notes": src.get("notes", "")})
    splits = {
        "method": ("Assigned by hand when the emails were written. The test emails are stratified by "
                   "language and cover the hard cases (two vehicles, contradictory dates, forwarded "
                   "threads, signatures with several numbers, missing fields, a non-request). Tune "
                   "prompts and few-shot examples on dev only."),
        "emails": {s: [r["id"] for r in emails if r["split"] == s] for s in ("dev", "test")},
        "roadside": {s: [r["id"] for r in roadside if r["split"] == s] for s in ("dev", "test")},
    }
    return {
        EMAILS / "emails.jsonl": jsonl(mails),
        EMAILS / "labels.jsonl": jsonl(labels),
        EMAILS / "roadside.jsonl": jsonl(rs_mails),
        EMAILS / "roadside-labels.jsonl": jsonl(rs_labels),
        EMAILS / "splits.json": pretty(splits),
    }


# ============================================================================ ticket templates

@dataclass
class Template:
    family: "Family"
    language: str
    index: int
    text: str
    codes: list[str] | None = None
    summary: str | None = None
    flags: dict = field(default_factory=dict)

    @property
    def key(self) -> str:
        return f"{self.family.id}/{self.language}/{self.index}"


@dataclass
class Family:
    id: str
    intent: str
    split: str
    summary: str
    codes: list[str]
    models: list[str]
    flags: dict
    reason: str | None
    tails: list[str]
    n_range: list[int] | None
    km_range: list[int] | None
    km_around: list[int] | None
    prices: list[dict]
    centres: list[str] | None
    window: tuple[str, str]
    report_codes: bool
    templates: dict[str, list[Template]] = field(default_factory=dict)


def load_families() -> list[Family]:
    families: list[Family] = []
    for path in sorted(TEMPLATES.glob("[a-z]-*.yaml")):
        for block in load_yaml(path):
            intent = block["intent"]
            for raw in block["families"]:
                fam = Family(
                    id=raw["id"], intent=intent, split=raw["split"], summary=raw["summary"],
                    codes=raw.get("codes", []), models=raw.get("models", ["swift", "swift_pro"]),
                    flags=raw.get("flags", {}), reason=raw.get("reason"), tails=raw.get("tails", []),
                    n_range=raw.get("n_range"), km_range=raw.get("km_range"), km_around=raw.get("km_around"),
                    prices=raw.get("prices", []), centres=raw.get("centres"),
                    window=tuple(raw.get("window", INTENT_WINDOWS.get(intent, DEFAULT_WINDOW))),
                    report_codes=raw.get("report_codes", True),
                )
                for lang in LANGS:
                    fam.templates[lang] = []
                    for i, entry in enumerate(raw[lang]):
                        if isinstance(entry, str):
                            entry = {"text": entry}
                        fam.templates[lang].append(Template(
                            family=fam, language=lang, index=i, text=nfc(entry["text"]),
                            codes=entry.get("codes"), summary=entry.get("summary"),
                            flags=entry.get("flags", {})))
                families.append(fam)
    return families


SLOTS: dict = {}


def slots() -> dict:
    if not SLOTS:
        SLOTS.update(load_yaml(TEMPLATES / "slots.yaml"))
    return SLOTS


# ============================================================================ slot rendering

def weighted(rng: random.Random, options: list[tuple[Any, float]]) -> Any:
    total = sum(w for _, w in options)
    x = rng.random() * total
    for value, w in options:
        x -= w
        if x < 0:
            return value
    return options[-1][0]


def protect(value: str) -> str:
    return f"{PROTECT_OPEN}{value}{PROTECT_CLOSE}"


DEVANAGARI_DIGITS = str.maketrans("0123456789", "०१२३४५६७८९")


def fmt_code(code: str, rng: random.Random) -> str:
    n = code[2:]
    return weighted(rng, [(code, 50), (f"E{n}", 25), (f"e-{n}", 8), (f"e{n}", 7), (f"E {n}", 10)])


def fmt_vehicle(vid: str, rng: random.Random) -> str:
    return weighted(rng, [(vid, 70), (vid.lower(), 10),
                          (f"{vid[:5]} {vid[5:8]} {vid[8:11]} {vid[11:]}", 10),
                          (f"{vid[:3]}-{vid[3:8]}-{vid[8:]}", 10)])


def fmt_registration(reg: str, rng: random.Random) -> str:
    st, dist, ser, num = reg[:2], reg[2:4], reg[4:6], reg[6:]
    return weighted(rng, [(reg, 50), (f"{st} {dist} {ser} {num}", 20), (f"{st}-{dist}-{ser}-{num}", 10),
                          (reg.lower(), 10), (f"{st}{dist} {ser} {num}", 10)])


def fmt_phone(digits: str, lang: str, rng: random.Random) -> str:
    a, b = digits[:5], digits[5:]
    text = weighted(rng, [(f"+91 {a} {b}", 30), (digits, 25), (f"{a} {b}", 20), (f"+91-{a}-{b}", 10),
                          (f"+91{digits}", 10), (f"0{a} {b}", 5)])
    if lang == "hi" and rng.random() < 0.25:
        text = text.translate(DEVANAGARI_DIGITS)
    return text


def fmt_amount(amount: int, lang: str, rng: random.Random) -> str:
    grouped = f"{amount:,}"
    if lang == "en":
        return weighted(rng, [(f"₹{grouped}", 60), (f"Rs {grouped}", 20), (f"Rs. {amount}", 10), (f"INR {grouped}", 10)])
    if lang == "hinglish":
        return weighted(rng, [(f"₹{grouped}", 45), (f"Rs {amount}", 25), (f"{amount} rs", 15), (f"{amount} rupees", 15)])
    return weighted(rng, [(f"₹{grouped}", 60), (f"{amount} रुपये", 30), (f"₹ {grouped}", 10)])


def canon_amount(amount: int) -> str:
    return f"₹{amount:,}"


def fmt_km(km: int, lang: str) -> str:
    return f"{km:,}" if lang in ("en", "hi") else str(km)


@dataclass
class Person:
    gender: str
    latin: str
    hindi: str

    def first(self, script: str) -> str:
        return (self.hindi if script == "hi" else self.latin).split()[0]


def pick_person(rng: random.Random, gender: str) -> Person:
    latin, hindi = rng.choice(slots()["names"][gender])
    return Person(gender, latin, nfc(hindi))


def email_for(person: Person, rng: random.Random) -> str:
    first, last = person.latin.lower().split()[0], person.latin.lower().split()[-1]
    local = weighted(rng, [(f"{first}.{last}", 45), (f"{first}{last}{rng.randint(70, 99)}", 20),
                           (f"{first}.{last[0]}", 15), (f"{last}.{first}", 20)])
    return f"{local}@{rng.choice(['example.com', 'example.in'])}"


def vehicle_id(model: str, rng: random.Random, kind: str) -> str:
    lo, hi = ID_RANGES[kind]["vehicle"]
    return f"PRV{'SW' if model == 'swift' else 'SP'}25A{rng.randint(lo, hi):07d}"


def registration(city: str, rng: random.Random) -> str:
    return f"{rng.choice(slots()['cities'][city]['registrations'])}ZZ{rng.randint(1000, 9999)}"


def booking_id(city: str, year: int, rng: random.Random, kind: str) -> str:
    lo, hi = ID_RANGES[kind]["booking"]
    return f"PRV-{slots()['cities'][city]['code']}-{year}-{rng.randint(lo, hi):06d}"


def phone_digits(rng: random.Random, kind: str) -> str:
    lo, hi = ID_RANGES[kind]["phone"]
    return str(rng.randint(lo, hi))


# ---------------------------------------------------------------------------- dates and times

def date_parts(day: dt.date, lang: str) -> dict[str, str]:
    s = slots()
    wd = s["weekdays"]["hi" if lang == "hi" else "en"][day.weekday()]
    return {"wd": wd, "d": str(day.day), "m": str(day.month), "mon": s["months"]["short"][day.month - 1],
            "month": s["months"]["hi" if lang == "hi" else "long"][day.month - 1]}


def pick_date(rng: random.Random, received: dt.datetime, lang: str) -> tuple[str, str, dt.date]:
    """(adverbial text, nominal text, gold date) for a day the customer asks for."""
    today = received.date()
    kinds = [("tomorrow", 25), ("day_after", 10), ("weekday", 35), ("this_weekday", 10), ("explicit", 20)]
    while True:
        kind = weighted(rng, kinds)
        if kind == "tomorrow":
            gold = today + dt.timedelta(days=1)
        elif kind == "day_after":
            gold = today + dt.timedelta(days=2)
        elif kind in ("weekday", "this_weekday"):
            k = rng.randint(2, 6)
            if kind == "this_weekday" and today.weekday() + k > 6:
                continue
            gold = today + dt.timedelta(days=k)
        else:
            gold = today + dt.timedelta(days=rng.randint(2, 13))
        if gold.weekday() == 6 and rng.random() < 0.7:  # most people avoid Sundays
            continue
        forms = slots()["date_phrases"][lang][kind]
        parts = date_parts(gold, lang)
        return (rng.choice(forms["date"]).format(**parts), rng.choice(forms["day"]).format(**parts), gold)


def pick_conflict_date(rng: random.Random, received: dt.datetime, lang: str) -> str:
    day = received.date() + dt.timedelta(days=rng.randint(3, 13))
    parts = date_parts(day, lang)
    wrong = rng.choice([w for w in range(7) if w != day.weekday()])
    parts["wd"] = slots()["weekdays"]["hi" if lang == "hi" else "en"][wrong]
    return rng.choice(slots()["conflict_phrases"][lang]).format(**parts)


def pick_time(rng: random.Random, lang: str) -> tuple[str, str]:
    window = weighted(rng, [("morning", 40), ("afternoon", 30), ("evening", 15), ("any", 15)])
    return rng.choice(slots()["time_phrases"][lang][window]), window


def pick_received(rng: random.Random, window: tuple[str, str]) -> dt.datetime:
    start, end = dt.date.fromisoformat(window[0]), dt.date.fromisoformat(window[1])
    day = start + dt.timedelta(days=rng.randint(0, (end - start).days))
    return dt.datetime(day.year, day.month, day.day, rng.randint(7, 22), rng.randint(0, 59), tzinfo=TZ)


# ---------------------------------------------------------------------------- perturbations

SMS = {
    "en": {"please": ["pls", "plz"], "Please": ["Pls", "Plz"], "tomorrow": ["tmrw", "tmr"], "you": ["u"],
           "are": ["r"], "thanks": ["thx", "thnx"], "Thanks": ["Thx", "Thnx"], "because": ["coz"],
           "message": ["msg"], "messages": ["msgs"]},
    "hinglish": {"please": ["pls", "plz"], "hai": ["h", "he"], "nahi": ["nhi", "nai", "nahin"], "kya": ["kia"],
                 "thanks": ["thx", "thnx"], "hu": ["hun", "hoon"], "kyun": ["kyu"], "mein": ["me", "mai"],
                 "abhi": ["abi"], "jaldi": ["jldi"], "karo": ["kro"], "kar do": ["kardo"]},
}
HI_LOANWORDS = {"सर्विस": "service", "बुकिंग": "booking", "चार्जिंग": "charging", "चार्जर": "charger",
                "टायर": "tyre", "ब्रेक": "brake", "बैटरी": "battery", "वारंटी": "warranty",
                "इनवॉइस": "invoice", "रिफ़ंड": "refund", "सेंटर": "centre", "ऐप": "app", "अपडेट": "update",
                "डैशबोर्ड": "dashboard", "स्कूटर": "scooter"}
KEYBOARD = {c: n for c, n in zip("qwertyuiopasdfghjklzxcvbnm", "wqerytuiopsadgfhjkklxzcvnbn")}
NO_TYPO = {"Pravah", "PaySetu", "FastCharge", "Mitra", "GSTIN", "TPMS", "BMS", "OTP", "UPI", "SMS"}
LATIN_WORD = re.compile(r"[A-Za-z]{4,}")
DEVANAGARI = re.compile(r"[\u0900-\u097F]")
LATIN = re.compile(r"[A-Za-z]")


def devanagari_share(text: str) -> float:
    dev, lat = len(DEVANAGARI.findall(text)), len(LATIN.findall(text))
    return dev / (dev + lat) if dev + lat else 0.0


def typo(word: str, rng: random.Random) -> str:
    i = rng.randint(1, len(word) - 2)
    op = rng.choice(["swap", "drop", "double", "near"])
    if op == "swap":
        return word[:i] + word[i + 1] + word[i] + word[i + 2:]
    if op == "drop":
        return word[:i] + word[i + 1:]
    if op == "double":
        return word[:i] + word[i] + word[i:]
    c = word[i].lower()
    return word[:i] + KEYBOARD.get(c, c) + word[i + 1:]


def map_free(text: str, fn) -> str:
    """Apply fn to the parts of text outside protected spans."""
    return "".join(p if p.startswith(PROTECT_OPEN) else fn(p) for p in PROTECTED_RE.split(text))


def perturb(text: str, lang: str, intent: str, rng: random.Random) -> str:
    if lang in ("en", "hinglish"):
        if rng.random() < 0.25:  # chat shorthand
            subs = SMS[lang]

            def shorthand(part: str) -> str:
                for word, alts in subs.items():
                    part = re.sub(rf"\b{re.escape(word)}\b",
                                  lambda m: rng.choice(alts) if rng.random() < 0.6 else m.group(0), part)
                return part
            text = map_free(text, shorthand)
        if rng.random() < 0.35:  # one or two typos
            budget = [rng.randint(1, 2)]

            def typos(part: str) -> str:
                def one(m: re.Match) -> str:
                    w = m.group(0)
                    if budget[0] > 0 and w not in NO_TYPO and not w.isupper() and rng.random() < 0.3:
                        budget[0] -= 1
                        return typo(w, rng)
                    return w
                return LATIN_WORD.sub(one, part)
            text = map_free(text, typos)
        if rng.random() < 0.2:
            text = map_free(text, str.lower)
        if rng.random() < 0.08:
            text = map_free(text, lambda p: re.sub(r"[.,!]", "", p))
    else:
        if rng.random() < 0.3:  # English loanwords in Latin script, as many Hindi writers do
            words = [w for w in HI_LOANWORDS if w in text]
            rng.shuffle(words)
            candidate = text
            for w in words[: rng.randint(1, 2)]:
                candidate = map_free(candidate, lambda p, w=w: p.replace(w, HI_LOANWORDS[w], 1))
            if devanagari_share(candidate.replace(PROTECT_OPEN, "").replace(PROTECT_CLOSE, "")) >= 0.55:
                text = candidate
        if rng.random() < 0.25:
            text = map_free(text, lambda p: p.replace("\u093c", ""))     # nukta dropped
        if rng.random() < 0.2:
            text = map_free(text, lambda p: p.replace("\u0901", "\u0902"))  # chandrabindu as anusvara
        if rng.random() < 0.1:
            text = map_free(text, lambda p: p.replace("।", "."))
    if rng.random() < 0.08:
        if intent == "complaint":
            emoji = "😡"
        elif FILLER_CATEGORY.get(intent) == "problem":
            emoji = rng.choice(["🙏", "😟"])
        else:
            emoji = rng.choice(["🙏", "🙂"])
        text = text.rstrip() + " " + emoji
    return text


# ---------------------------------------------------------------------------- one ticket

class GenerationError(ValueError):
    pass


@dataclass
class Draft:
    text: str
    label: dict
    received_at: str
    language: str
    template: Template
    person: Person | None = None


def gendered(text: str, gender: str) -> str:
    return ALT_RE.sub(lambda m: m.group(1) if gender == "m" else m.group(2), text)


def slots_in(text: str) -> set[str]:
    return set(SLOT_RE.findall(text))


def make_ticket(tpl: Template, rng: random.Random, kind: str = "tickets", *, allowed_tails: tuple[str, ...] | None = None,
                decorate: bool = True, noisy: bool = True, gender: str | None = None) -> Draft:
    """Fill one template. Gold labels come from the chosen slot values and the family's flags."""
    fam, lang, s = tpl.family, tpl.language, slots()
    flags = {**fam.flags, **tpl.flags}
    gender = gender or rng.choice("mf")
    codes_pool = tpl.codes if tpl.codes is not None else fam.codes
    text = tpl.text
    used = slots_in(text)

    # model, codes and city ------------------------------------------------------------------
    code = rng.choice(codes_pool) if codes_pool else None
    model = rng.choice(fam.models)
    if code in sr.SWIFT_PRO_ONLY_CODES:
        model = "swift_pro"
    centre_pool = fam.centres or list(s["centres"])
    if "FastCharge" in text and fam.intent != "general_enquiry":
        centre_pool = [c for c in centre_pool if c != "HYD-KDP"]
    centre = rng.choice(centre_pool)
    city = s["centres"][centre]["city"]
    received = pick_received(rng, fam.window)

    # tails -----------------------------------------------------------------------------------
    tails = []
    for tail in TAIL_ORDER:
        if tail not in fam.tails or (allowed_tails is not None and tail not in allowed_tails):
            continue
        if TAIL_SLOTS[tail] & used:
            continue
        if rng.random() < (0.45 if tail in ("phone", "name", "vehicle", "registration") else 0.35):
            tails.append(tail)
    tail_texts = [rng.choice(s["tails"][t][lang]) for t in tails]
    for t in tail_texts:
        used |= slots_in(t)

    # values ------------------------------------------------------------------------------------
    values: dict[str, str] = {}
    label = {k: None for k in sr.ServiceRequest.model_fields}
    label.update(scooter_model="unknown", centre="unknown", error_codes=[], water_ingress=bool(flags.get("water")),
                 issue_category=fam.intent, preferred_time_window="unknown", language=lang)
    summary_values: dict[str, str] = {}

    vid = None
    if "vehicle" in used:
        vid = vehicle_id(model, rng, kind)
        values["vehicle"] = protect(fmt_vehicle(vid, rng))
        label["vehicle_id"] = vid
    if "vehicle2" in used:
        vid2 = vehicle_id(rng.choice(["swift", "swift_pro"]), rng, kind)
        while vid2 == vid:
            vid2 = vehicle_id(rng.choice(["swift", "swift_pro"]), rng, kind)
        values["vehicle2"] = protect(fmt_vehicle(vid2, rng))
    named = rng.random() < 0.65
    mention_model = model if named else "generic"
    if "model" in used:
        values["model"] = protect(rng.choice(s["models"][mention_model][lang]))
    if vid:
        label["scooter_model"] = sr.model_from_vehicle_id(vid)
    elif "model" in used and named:
        label["scooter_model"] = model
    summary_values["model"] = {"swift": "Swift", "swift_pro": "Swift Pro"}.get(label["scooter_model"], "scooter")

    if code:
        values["code"] = protect(fmt_code(code, rng))
        summary_values["code"] = code
        if "code" in used and fam.report_codes:
            label["error_codes"] = [code]
    if "place" in used:
        values["place"] = rng.choice(s["cities"][city]["places"]["hi" if lang == "hi" and rng.random() < 0.7 else "latin"])
    if "city" in used:
        values["city"] = s["cities"][city]["name"][lang]
    if "centre" in used:
        values["centre"] = protect(rng.choice(s["centres"][centre]["hi" if lang == "hi" else "latin"]))
        label["centre"] = centre
    gold_date = None
    if used & {"date", "day"}:
        values["date"], values["day"], gold_date = pick_date(rng, received, lang)
        label["preferred_date"] = gold_date.isoformat()
    if "cdate" in used:
        values["cdate"] = pick_conflict_date(rng, received, lang)
    if "time" in used:
        values["time"], label["preferred_time_window"] = pick_time(rng, lang)
    if "booking" in used:
        year = gold_date.year if gold_date else received.year
        bid = booking_id(city, year, rng, kind)
        values["booking"] = protect(bid if rng.random() < 0.9 else bid.lower())
        label["booking_id"] = bid
        summary_values["booking"] = bid
    if "n" in used or "{n}" in (tpl.summary or fam.summary):
        lo, hi = fam.n_range or (2, 9)
        summary_values["n"] = values["n"] = str(rng.randint(lo, hi))
    if "km" in used:
        if fam.km_around:
            km = rng.choice(fam.km_around) + rng.randint(-300, 400)
        else:
            lo, hi = fam.km_range or (1000, 20000)
            km = rng.randint(lo, hi)
        km = round(km, -1)
        values["km"] = protect(fmt_km(km, lang))
        summary_values["km"] = f"{km:,}"
    if used & {"range_from", "range_to"}:
        r_from, r_to = rng.choice(s["ranges"][model])
        values["range_from"], values["range_to"] = protect(str(r_from)), protect(str(r_to))
        summary_values["range_from"], summary_values["range_to"] = str(r_from), str(r_to)
    if used & {"item", "amount"}:
        options = [p for p in fam.prices if model in p or ("swift" not in p and "swift_pro" not in p)]
        item = rng.choice(options)
        values["item"] = item[lang]
        summary_values["item"] = item["summary"]
        if "amount" in used:
            values["amount"] = protect(fmt_amount(item[model], lang, rng))
            summary_values["amount"] = canon_amount(item[model])
    if "registration" in used:
        reg = registration(city, rng)
        values["registration"] = protect(fmt_registration(reg, rng))
        label["registration"] = reg
    person = pick_person(rng, gender) if used & {"name", "email"} else None
    if "phone" in used:
        digits = phone_digits(rng, kind)
        values["phone"] = protect(fmt_phone(digits, lang, rng))
        label["phone"] = sr.normalise_phone(digits)
    if "name" in used and person:
        script = "hi" if lang == "hi" and rng.random() < 0.8 else "latin"
        full = person.hindi if script == "hi" else person.latin
        name = full if rng.random() < 0.6 else full.split()[0]
        values["name"] = protect(name)
        label["customer_name"] = name
    if "email" in used and person:
        addr = email_for(person, rng)
        values["email"] = protect(addr)
        label["email"] = addr

    # assemble ------------------------------------------------------------------------------------
    parts = []
    if decorate and rng.random() < 0.35:
        parts.append(rng.choice(s["openers"][lang]))
    parts.append(text)
    category = FILLER_CATEGORY.get(fam.intent)
    if decorate and category and rng.random() < 0.15:
        parts.append(rng.choice(s["fillers"][category][lang]))
    closer = decorate and rng.random() < 0.3
    if closer:
        parts.append(rng.choice(s["closers"][lang]))
    stop = "।" if lang == "hi" else "."

    def ends_open(t: str) -> bool:
        return t.rstrip()[-1] not in ".?!।,:;)"
    body = parts[0]
    for part in parts[1:]:
        if ends_open(body) and rng.random() < 0.6:
            body += stop
        body += " " + part
    if tail_texts:
        sep = weighted(rng, [(" ", 40), ("\n", 35), (", ", 25)])
        if closer or rng.random() < 0.55:
            lead = "\n"
        else:
            lead = (stop + " ") if ends_open(body) else " "
        body = body + lead + sep.join(tail_texts)
    body = gendered(body, gender)
    missing = slots_in(body) - set(values)
    if missing:
        raise GenerationError(f"{tpl.key}: no value for {sorted(missing)}")
    body = SLOT_RE.sub(lambda m: values[m.group(1)], body)
    body = perturb(body, lang, fam.intent, rng) if noisy else body
    body = re.sub(r"[ \t]+", " ", body.replace(PROTECT_OPEN, "").replace(PROTECT_CLOSE, "")).strip()
    body = nfc(re.sub(r" *\n *", "\n", body))

    # derived labels --------------------------------------------------------------------------------
    critical = bool(flags.get("safety")) or bool(sr.CRITICAL_CODES & set(label["error_codes"]))
    if critical:
        urgency = "critical"
    elif flags.get("water") or flags.get("cannot_ride"):
        urgency = "high"
    elif flags.get("fault", fam.intent in FAULT_INTENTS) or label["error_codes"] or fam.intent == "complaint":
        urgency = "normal"
    else:
        urgency = "low"
    label["urgency"] = urgency
    if critical:
        reason = "safety_risk"
    elif fam.intent == "roadside_assistance":
        reason = "roadside_help"
    elif flags.get("multi"):
        reason = "multiple_vehicles"
    elif flags.get("conflict_date"):
        reason = "conflicting_details"
    elif fam.intent == "complaint":
        reason = "complaint"
    else:
        reason = fam.reason or "none"
    label["human_reason"], label["needs_human"] = reason, reason != "none"
    summary = tpl.summary or fam.summary
    missing = slots_in(summary) - set(summary_values)
    if missing:
        raise GenerationError(f"{tpl.key}: summary needs {sorted(missing)} that the text does not set")
    label["symptoms_summary"] = SLOT_RE.sub(lambda m: summary_values[m.group(1)], summary)
    model_obj = sr.ServiceRequest.model_validate(label, context={"received_at": iso(received)})
    return Draft(text=body, label=model_obj.model_dump(mode="json"), received_at=iso(received),
                 language=lang, template=tpl, person=person)


def norm_text(text: str) -> str:
    return " ".join(re.sub(r"[^\w\u0900-\u097F]+", " ", text.casefold()).split())


# ---------------------------------------------------------------------------- the ticket sets

def split_targets() -> dict[str, dict[str, int]]:
    val = {i: VALIDATION_TOTAL // len(INTENT_IDS) for i in INTENT_IDS}
    for i in INTENT_IDS[: VALIDATION_TOTAL - sum(val.values())]:
        val[i] += 1
    return {"train": {i: TRAIN_PER_INTENT for i in INTENT_IDS}, "validation": val,
            "test": {i: TEST_PER_INTENT for i in INTENT_IDS}}


def generate_tickets(families: list[Family]) -> tuple[dict[str, list[dict]], list[dict]]:
    targets = split_targets()
    seen: set[str] = set()
    out: dict[str, list[dict]] = {s: [] for s in SPLITS}
    for split in SPLITS:
        for n_intent, intent in enumerate(INTENT_IDS):
            rng = random.Random(f"{TICKET_SEED}:{split}:{intent}")
            fams = [f for f in families if f.intent == intent and f.split == split]
            if not fams:
                raise GenerationError(f"no {split} family for {intent}")
            n = targets[split][intent]
            langs = [LANGS[(k + n_intent) % 3] for k in range(n)]
            pools = {lang: [t for f in fams for t in f.templates[lang]] for lang in LANGS}
            for pool in pools.values():
                rng.shuffle(pool)
            cursor = Counter()
            for lang in langs:
                pool = pools[lang]
                for attempt in range(40):
                    tpl = pool[(cursor[lang] + attempt) % len(pool)]
                    draft = make_ticket(tpl, rng)
                    key = norm_text(draft.text)
                    if key not in seen:
                        break
                else:
                    raise GenerationError(f"{split}/{intent}/{lang}: could not make a new text")
                cursor[lang] += 1
                seen.add(key)
                out[split].append({"split": split, "received_at": draft.received_at, "language": lang,
                                   "text": draft.text, "intent": intent, "label": draft.label,
                                   "family": tpl.family.id, "template": tpl.key})
        random.Random(f"{TICKET_SEED}:{split}:order").shuffle(out[split])
    number = 0
    for split in SPLITS:
        for k, row in enumerate(out[split]):
            number += 1
            out[split][k] = {"id": f"TK-{number:04d}", **row}
    # deliberate, documented label noise in train only
    noise: list[dict] = []
    rng = random.Random(f"{TICKET_SEED}:noise")
    chosen = [(intent, row) for intent in INTENT_IDS
              for row in rng.sample([r for r in out["train"] if r["intent"] == intent], NOISE_PER_INTENT)]
    for intent, row in chosen:
        if True:
            noisy = NOISE_MAP[intent]
            row["intent"] = noisy
            row["label"] = {**row["label"], "issue_category": noisy}
            sr.ServiceRequest.model_validate(row["label"], context={"received_at": row["received_at"]})
            noise.append({"id": row["id"], "split": "train", "written_intent": noisy, "rule_intent": intent,
                          "family": row["family"],
                          "rule": "seeded flip to a confusable intent; other fields left as the rules set them"})
    noise.sort(key=lambda r: r["id"])
    return out, noise


def family_manifest(families: list[Family]) -> list[dict]:
    return [{"id": f.id, "intent": f.intent, "split": f.split, "summary": f.summary,
             "templates": {lang: len(f.templates[lang]) for lang in LANGS},
             "codes": sorted({*f.codes, *(c for t in sum(f.templates.values(), []) for c in (t.codes or []))}),
             "flags": f.flags, "reason": f.reason, "report_codes": f.report_codes,
             "window": list(f.window)} for f in families]


def ticket_outputs() -> dict[Path, str]:
    families = load_families()
    sets, noise = generate_tickets(families)
    files = {TICKETS / f"{split}.jsonl": jsonl(sets[split]) for split in SPLITS}
    files[TICKETS / "label-noise.jsonl"] = jsonl(noise)
    files[TICKETS / "families.json"] = pretty({"seed": TICKET_SEED, "families": family_manifest(families)})
    return files


# ============================================================================ P1 backfill emails

QUOTE_REPLY = ("On {when}, Pravah Service <noreply@example.in> wrote:\n> Thank you for writing to Pravah Electric. "
               "A service adviser will reply within one working day.")


def email_date(ts: dt.datetime) -> str:
    s = slots()
    return (f"{s['weekdays']['en'][ts.weekday()][:3]}, {ts.day} {s['months']['short'][ts.month - 1]} {ts.year} "
            f"at {ts.hour:02d}:{ts.minute:02d}")


def make_backfill_email(n: int, families: list[Family], rng: random.Random) -> tuple[dict, dict]:
    s = slots()
    weights = [(i, 30.0 if i == "water_ingress" else 70.0 / (len(INTENT_IDS) - 1)) for i in INTENT_IDS]
    intent = weighted(rng, weights)
    fam = rng.choice([f for f in families if f.intent == intent and f.split in ("train", "validation")])
    lang = weighted(rng, [("en", 40), ("hinglish", 30), ("hi", 30)])
    tpl = rng.choice(fam.templates[lang])
    gender = rng.choice("mf")
    draft = make_ticket(tpl, rng, "backfill", allowed_tails=("centre", "datetime", "vehicle", "registration"),
                        decorate=False, gender=gender)
    person = pick_person(rng, gender)
    sender = email_for(person, rng)
    label = dict(draft.label)
    label["customer_name"], label["email"] = person.latin, sender
    also: dict[str, list[str]] = {}
    lines = [rng.choice(s["greetings"][lang]), "", draft.text, ""]
    sign_name = person.latin if lang != "hi" or rng.random() < 0.5 else person.hindi
    if sign_name == person.hindi:
        also["customer_name"] = [person.hindi]
    if rng.random() < 0.4:
        sign_name = sign_name.split()[0]
    sig = [rng.choice(s["signoffs"][lang]), sign_name]
    has_phone = rng.random() < 0.6
    if has_phone:
        digits = phone_digits(rng, "backfill")
        sig.append(fmt_phone(digits, lang, rng))
        label["phone"] = sr.normalise_phone(digits)
    if has_phone and rng.random() < 0.12:  # corporate signature: the personal mobile comes first
        sig += [rng.choice(s["job_titles"]), rng.choice(s["companies"]),
                f"Office: +91 98765 {rng.randint(50000, 59999)}",
                "This email and any attachments are confidential and intended solely for the addressee."]
    elif rng.random() < 0.1:
        sig.append(rng.choice(s["footers"]))
    lines += sig
    subject = rng.choice(s["subjects"][intent][lang])
    received = dt.datetime.fromisoformat(draft.received_at)
    if rng.random() < 0.08:
        subject = "Re: " + subject
        when = email_date(received - dt.timedelta(days=rng.randint(1, 3), hours=rng.randint(0, 5)))
        lines += ["", QUOTE_REPLY.format(when=when)]
    model = sr.ServiceRequest.model_validate(label, context={"received_at": draft.received_at})
    email = {"id": f"BF-{n:05d}", "subject": subject, "from": f"{person.latin} <{sender}>",
             "received_at": draft.received_at, "body": nfc("\n".join(lines)), "language": lang}
    return email, {"id": email["id"], "label": model.model_dump(mode="json"), "also_accept": also,
                   "family": fam.id, "template": tpl.key}


def generate_backfill(n: int = BACKFILL_N, seed: int = BACKFILL_SEED) -> tuple[list[dict], list[dict]]:
    families = load_families()
    rng = random.Random(f"backfill:{seed}")
    emails, labels = [], []
    for i in range(1, n + 1):
        e, lab = make_backfill_email(i, families, rng)
        emails.append(e)
        labels.append(lab)
    return emails, labels


def backfill_manifest(n: int = BACKFILL_N, seed: int = BACKFILL_SEED) -> dict:
    emails, labels = generate_backfill(n, seed)
    return {
        "n": n, "seed": seed,
        "command": f"python tools/build_d2a.py backfill --out DIR --n {n} --seed {seed}",
        "sha256": {"emails.jsonl": sha256(jsonl(emails)), "labels.jsonl": sha256(jsonl(labels))},
        "languages": dict(sorted(Counter(e["language"] for e in emails).items())),
        "intents": dict(sorted(Counter(lab["label"]["issue_category"] for lab in labels).items())),
        "families_used": sorted({lab["family"] for lab in labels}),
        "note": ("Built only from train and validation ticket families, so the ticket test families stay "
                 "unseen. Do not commit the generated files; regenerate them."),
    }


def write_backfill(out: Path, n: int, seed: int) -> int:
    emails, labels = generate_backfill(n, seed)
    out.mkdir(parents=True, exist_ok=True)
    texts = {"emails.jsonl": jsonl(emails), "labels.jsonl": jsonl(labels)}
    for name, text in texts.items():
        (out / name).write_text(text, encoding="utf-8")
        print(f"wrote {out / name} ({len(emails)} rows, sha256 {sha256(text)[:16]}...)")
    manifest = json.loads((EMAILS / "backfill-manifest.json").read_text(encoding="utf-8"))
    if (n, seed) == (manifest["n"], manifest["seed"]):
        same = all(sha256(texts[k]) == v for k, v in manifest["sha256"].items())
        print("matches emails/backfill-manifest.json" if same else "WARNING: differs from emails/backfill-manifest.json")
        return 0 if same else 1
    return 0


# ============================================================================ main

def all_outputs() -> dict[Path, str]:
    files = {}
    files.update(schema_outputs())
    files.update(email_outputs())
    files.update(ticket_outputs())
    files[EMAILS / "backfill-manifest.json"] = pretty(backfill_manifest())
    return files


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="only verify that generated files are current")
    sub = ap.add_subparsers(dest="command")
    bf = sub.add_parser("backfill", help="write the P1 backfill emails to --out")
    bf.add_argument("--out", type=Path, required=True)
    bf.add_argument("--n", type=int, default=BACKFILL_N)
    bf.add_argument("--seed", type=int, default=BACKFILL_SEED)
    args = ap.parse_args()
    if args.command == "backfill":
        if args.out.resolve().is_relative_to(ROOT):
            print("error: write the backfill outside labs/data/pravah (it is regenerated, not committed)")
            return 2
        return write_backfill(args.out, args.n, args.seed)
    files = all_outputs()
    stale = [p for p, text in files.items() if not p.exists() or p.read_text(encoding="utf-8") != text]
    if args.check:
        for p in stale:
            print(f"STALE: {p.relative_to(ROOT)}")
        print("PASS: generated files are current" if not stale else f"FAIL: {len(stale)} stale file(s)")
        return 1 if stale else 0
    for p, text in files.items():
        p.write_text(text, encoding="utf-8")
    print(f"wrote {len(files)} files ({len(stale)} changed)")
    import check_d2a  # noqa: E402  (same folder)
    return check_d2a.main([])


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    sys.exit(main())
