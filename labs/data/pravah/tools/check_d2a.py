#!/usr/bin/env python3
"""Validate the D2a datasets in labs/data/pravah against their schemas and the corpus.

Checks schemas/ (portable JSON Schema subset, enums against the corpus, intents.json),
emails/ (60 labelled emails, 15 roadside emails, splits, backfill manifest) and tickets/
(counts, balance, held-out families, label noise, duplicates, contamination), and that every
label agrees with the text it came from and with the documents: centre codes, vehicle-ID and
booking-ID formats, error codes, prices and the warranty and roadside facts the data relies on.

Usage:
    python tools/check_d2a.py            # every check; prints PASS or FAIL
    python tools/check_d2a.py --quiet    # problems and the summary only

Exit code 0 when there are no errors. Warnings do not fail the run.
"""
from __future__ import annotations

import sys

sys.dont_write_bytecode = True

import argparse  # noqa: E402
import datetime as dt  # noqa: E402
import json  # noqa: E402
import re  # noqa: E402
import unicodedata  # noqa: E402
from collections import Counter  # noqa: E402
from pathlib import Path  # noqa: E402
from typing import get_args  # noqa: E402

import jsonschema  # noqa: E402

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))

import build_d2a as b  # noqa: E402
import check_data as d1  # noqa: E402  (D1's corpus loader, read-only use)

sr, rr = b.sr, b.rr
ROOT, EMAILS, TICKETS, SCHEMAS = b.ROOT, b.EMAILS, b.TICKETS, b.SCHEMAS

ANCHORS = {  # AUTHORING §10, identical everywhere
    "Kavya Joshi": {"vehicle_id": "PRVSP25A0000871", "registration": "MH12ZZ0042", "phone": "+91 98765 40001",
                    "centre": "PNQ-BNR", "scooter_model": "swift_pro"},
    "Arjun Rao": {"vehicle_id": "PRVSW25A0001234", "registration": "KA03ZZ0917", "phone": "+91 98765 40002",
                  "centre": "BLR-WFD", "scooter_model": "swift"},
    "Farhan Ali": {"vehicle_id": "PRVSP25A0002210", "registration": "TG07ZZ0311", "phone": "+91 98765 40003",
                   "centre": "HYD-KDP", "scooter_model": "swift_pro"},
}
PRAVAH_NUMBERS = {f"+91 98765 4100{i}" for i in range(1, 7)}
FORBIDDEN_KEYWORDS = {"anyOf", "oneOf", "allOf", "not", "$ref", "$defs", "definitions", "format", "pattern",
                      "default", "minimum", "maximum", "minLength", "maxLength", "minItems", "maxItems",
                      "nullable", "const", "examples", "uniqueItems"}
AMOUNT_RE = re.compile(r"(?:₹\s?|\bRs\.?\s?|\bINR\s?)(\d[\d,]*)|(\d[\d,]*)\s?(?:rs\b|rupees\b|रुपये|रुपए)")
CODE_TEXT_RE = re.compile(r"(?<![A-Za-z0-9])[Ee]\s?-?\s?(\d{1,2})(?!\d)")
VEHICLE_LOOSE_RE = re.compile(r"PRV[\s.-]?(?:SW|SP)", re.I)
VEHICLE_TEXT_RE = re.compile(r"PRV[\s.-]?(?:SW|SP)[\s.-]?\d{2}\s?A[\s.-]?\d(?:[\s.-]?\d){6}(?!\d)", re.I)
BOOKING_TEXT_RE = re.compile(r"PRV-[A-Z]{3}-\d+-\d+", re.I)
PRO_FEATURES_RE = re.compile(r"\b(TPMS|4G|GPS|hill hold|FastCharge)\b", re.I)
FASTCHARGE_ALLOWED = {"EM-039", "GEN-2"}        # asks about or reports the missing Kondapur point
DEV_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


class Report:
    def __init__(self, quiet: bool = False):
        self.errors: list[str] = []
        self.warnings: list[str] = []
        self.facts: list[str] = []
        self.quiet = quiet

    def error(self, msg: str) -> None:
        self.errors.append(msg)

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)

    def info(self, msg: str) -> None:
        self.facts.append(msg)

    def print(self) -> None:
        if not self.quiet:
            for f in self.facts:
                print(f"  {f}")
        for w in self.warnings:
            print(f"WARNING: {w}")
        for e in self.errors[:200]:
            print(f"ERROR: {e}")
        if len(self.errors) > 200:
            print(f"ERROR: ... and {len(self.errors) - 200} more")
        print(f"{'PASS' if not self.errors else 'FAIL'}: {len(self.errors)} error(s), {len(self.warnings)} warning(s)")


# ============================================================================ helpers

def read_jsonl(path: Path, rep: Report) -> list[dict]:
    if not path.exists():
        rep.error(f"{path.relative_to(ROOT)}: missing (run tools/build_d2a.py)")
        return []
    rows = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError as exc:
            rep.error(f"{path.name}:{n}: invalid JSON ({exc})")
    return rows


def fold(text: str) -> str:
    """Case-, nukta- and chandrabindu-insensitive form for substring checks."""
    text = unicodedata.normalize("NFC", text).casefold().replace("\u093c", "").replace("\u0901", "\u0902")
    return " ".join(text.split())


def compact(text: str) -> str:
    return re.sub(r"[\s.\-]", "", text.translate(DEV_DIGITS)).upper()


def digits(text: str) -> str:
    return re.sub(r"\D", "", text.translate(DEV_DIGITS))


def codes_in(text: str) -> set[str]:
    return {f"E-{int(m.group(1)):02d}" for m in CODE_TEXT_RE.finditer(text) if 1 <= int(m.group(1)) <= 99}


def amounts_in(text: str) -> list[int]:
    return [int((m.group(1) or m.group(2)).replace(",", "")) for m in AMOUNT_RE.finditer(text)]


def devanagari_share(text: str, label: dict) -> float:
    text = re.sub(r"\S*\d\S*|\S+@\S+", " ", text)
    if label.get("customer_name"):
        text = text.replace(label["customer_name"], " ")
    return b.devanagari_share(text)


def centre_aliases() -> dict[str, list[str]]:
    aliases = {}
    for code, c in b.slots()["centres"].items():
        aliases[code] = [code, code.split("-")[1], *c["latin"], *c["hi"]]
    aliases["BLR-HSR"].append("HSR")
    return {k: sorted({fold(a) for a in v}) for k, v in aliases.items()}


SWIFT_HI, PRO_HI = "स्विफ़्ट", "प्रो"


def model_mentioned(text: str) -> set[str]:
    t, swift_hi = fold(text), fold(SWIFT_HI)
    found = set()
    if re.search(rf"swift\s?-?pro|{swift_hi} {PRO_HI}", t):
        found.add("swift_pro")
    if re.search(rf"swift(?!\s?-?pro)|{swift_hi}(?! {PRO_HI})", t):
        found.add("swift")
    return found


# ============================================================================ corpus facts

def corpus(rep: Report) -> dict:
    docs = d1.load_docs()
    body = {k: v["body"] for k, v in docs.items()}
    amounts = d1.corpus_amounts(docs)
    codes = [json.loads(line) for line in (ROOT / "error-codes.jsonl").read_text(encoding="utf-8").splitlines()]
    prices = {}
    for line in body["price-list-2026"].splitlines():
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) == 6 and re.fullmatch(r"[A-Z]{3}-\d{2}", cells[0]):
            prices[cells[0]] = tuple(None if v in ("n/a", "Free") else int(v.replace(",", "")) if v[0].isdigit() else v
                                     for v in cells[2:5])
    centres = {}
    for line in body["service-centres"].splitlines():
        m = re.match(r"\|\s*([A-Z]{3}-[A-Z]{3})\s*\|\s*([^|]+)\|\s*([^|]+)\|[^|]+\|[^|]+\|\s*(Yes|No)\s*\|", line)
        if m:
            centres[m.group(1)] = {"name": m.group(2).strip(), "fastcharge": m.group(4) == "Yes"}
    # the facts the emails, notes and templates rely on
    required = {
        "warranty-v2": ["covered only when code E-17 was reported within 48 hours", "5 years or 50,000 km",
                        "3 years or 30,000 km for the Swift", "registered with Pravah **within 30 days**",
                        "pre-purchase inspection (₹599)", "if the scooter was charged while E-17 was displayed",
                        "Report a fault within 30 days of noticing it", "within 30 days of their release"],
        "roadside-assistance": ["1800 000 7728", "within 25 km by road of a Pravah service centre",
                                "up to 100 km by road", "₹30 per km", "₹249", "₹949 in total",
                                "Calling Pravah Assist counts as reporting E-17"],
        "service-centres": ["Periodic services are not booked on Sundays", "can be booked up to 14 days ahead",
                            "free of charge up to two hours before the slot", "the year of the appointment"],
        "SB-2026-001": ["PCH25-000001 to PCH25-018000"],
        "SB-2026-004": ["released over the air on 4 August 2026", "paused 3.2.0 on 9 August 2026"],
        "SB-2026-006": ["install 3.3.0 by 4 November 2026"],
        "SB-2026-003": ["from **1 to 30 June 2026**"],
    }
    for doc, phrases in required.items():
        for phrase in phrases:
            if phrase not in body.get(doc, ""):
                rep.error(f"corpus: {doc} no longer says '{phrase}', which the D2a data relies on")
    for code, want in {"SRV-01": (899, 899), "SRV-03": (299, 299), "SRV-04": (349, 349), "SRV-05": (199, 199),
                       "SRV-07": (599, 599), "SRV-10": (499, 499), "SRV-12": (249, 249), "BRK-01": (650, 750),
                       "ACC-01": (4500, 4500), "ACC-03": (2999, 3199)}.items():
        if prices.get(code, (None, None))[:2] != want:
            rep.error(f"corpus: price-list {code} is {prices.get(code)}, the data assumes {want}")
    if centres.get("HYD-KDP", {}).get("fastcharge", True) or len(centres) != 6:
        rep.error("corpus: service-centres overview no longer lists six centres with no FastCharge at Kondapur")
    rep.info(f"corpus: {len(docs)} documents, {len(amounts)} rupee amounts, {len(prices)} price rows, "
             f"{len(centres)} centres, {len(codes)} error codes")
    return {"docs": docs, "amounts": amounts, "codes": codes, "prices": prices, "centres": centres}


def check_amounts(text: str, where: str, amounts: set[int], rep: Report) -> None:
    found = amounts_in(text)
    derived = {x + y for x in found for y in found if x != y} | {abs(x - y) for x in found for y in found}
    derived |= {x + y + z for x in found for y in found for z in found if len({x, y, z}) == 3}
    for value in found:
        if value not in amounts and value not in derived:
            rep.error(f"{where}: amount ₹{value:,} is not in the documents (nor a sum of amounts quoted with it)")


# ============================================================================ schemas

def walk(node, path="$"):
    if isinstance(node, dict):
        yield path, node
        for k, v in node.items():
            if isinstance(v, (dict, list)):
                yield from walk(v, f"{path}.{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            yield from walk(v, f"{path}[{i}]")


def check_schemas(rep: Report, cx: dict) -> dict[str, dict]:
    out = {}
    for path, text in b.schema_outputs().items():
        name = path.name
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            rep.error(f"schemas/{name}: missing or stale (run tools/build_d2a.py)")
        schema = json.loads(text)
        out[name] = schema
        for problem in sr.check_portable(schema):
            rep.error(f"schemas/{name}: {problem}")
        for where, node in walk(schema):
            if where.endswith(".properties"):
                continue  # property names, not keywords
            bad = FORBIDDEN_KEYWORDS & set(node)
            if bad:
                rep.error(f"schemas/{name}: {where} uses {sorted(bad)}, outside the portable subset")
        try:
            jsonschema.Draft202012Validator.check_schema(schema)
        except jsonschema.SchemaError as exc:
            rep.error(f"schemas/{name}: not valid JSON Schema 2020-12 ({exc.message})")
        props = schema["properties"]
        nullable = [k for k, v in props.items() if isinstance(v.get("type"), list)]
        if len(nullable) > 16:
            rep.error(f"schemas/{name}: {len(nullable)} nullable fields; Anthropic's earlier models allow 16 union types")
        for k, v in props.items():
            if not v.get("description"):
                rep.error(f"schemas/{name}: {k} has no description")
        rep.info(f"schemas/{name}: {len(props)} fields, all required, {len(nullable)} nullable, portable subset")
    # enums against the corpus and intents.json
    intents = json.loads((SCHEMAS / "intents.json").read_text(encoding="utf-8"))["intents"]
    if [i["id"] for i in intents] != list(get_args(sr.IssueCategory)):
        rep.error("intents.json ids differ from ServiceRequest.issue_category (same order expected)")
    if [i["precedence"] for i in intents] != list(range(1, 13)):
        rep.error("intents.json: precedence must run 1..12")
    all_codes = [c["code"] for c in cx["codes"]]
    listed = [c for i in intents for c in i["codes"]]
    if sorted(listed) != all_codes:
        rep.error("intents.json: the intents' code lists must cover E-01..E-40 exactly once")
    for i in intents:
        langs = sorted(e["language"] for e in i["examples"])
        if langs != ["en", "hi", "hinglish"]:
            rep.error(f"intents.json {i['id']}: one example per language expected")
        for e in i["examples"]:
            if not d1.script_ok(e["text"], e["language"]):
                rep.error(f"intents.json {i['id']}: example in the wrong script for {e['language']}")
            check_amounts(e["text"], f"intents.json {i['id']}", cx["amounts"], rep)
    if list(get_args(sr.ErrorCode)) != all_codes:
        rep.error("ServiceRequest error code enum differs from error-codes.jsonl")
    pro_only = {c["code"] for c in cx["codes"] if c["models"] == ["swift-pro"]}
    urgent = {c["code"] for c in cx["codes"] if c["service_needed"] == "urgent"}
    if pro_only != sr.SWIFT_PRO_ONLY_CODES:
        rep.error(f"SWIFT_PRO_ONLY_CODES {sorted(sr.SWIFT_PRO_ONLY_CODES)} != error-codes.jsonl {sorted(pro_only)}")
    if urgent != sr.CRITICAL_CODES:
        rep.error(f"CRITICAL_CODES {sorted(sr.CRITICAL_CODES)} != urgent codes in error-codes.jsonl {sorted(urgent)}")
    if set(get_args(sr.CentreCode)) - {"unknown"} != set(cx["centres"]):
        rep.error("ServiceRequest centre enum differs from the centres in service-centres.md")
    rep.info(f"intents.json: {len(intents)} intents, codes partitioned, examples in three languages")
    return out


# ============================================================================ shared label checks

def ground(rid: str, text: str, label: dict, also: dict, rep: Report, cx: dict, aliases: dict, *,
           sender: str | None = None, family: str | None = None) -> None:
    """The label's values must come from the text, and agree with the corpus."""
    ftext, ctext, dtext = fold(text), compact(text), digits(text)
    if label.get("phone"):
        if digits(label["phone"])[-10:] not in dtext:
            rep.error(f"{rid}: phone {label['phone']} not in the text")
        if label["phone"] in PRAVAH_NUMBERS:
            rep.error(f"{rid}: phone {label['phone']} is a Pravah centre number")
    if label.get("vehicle_id") and label["vehicle_id"] not in ctext:
        rep.error(f"{rid}: vehicle_id {label['vehicle_id']} not in the text")
    if label.get("registration") and label["registration"] not in ctext:
        rep.error(f"{rid}: registration {label['registration']} not in the text")
    if label.get("booking_id") and label["booking_id"] not in text.upper():
        rep.error(f"{rid}: booking_id {label['booking_id']} not in the text")
    if label.get("email") and label["email"] not in text.lower() and label["email"] != (sender or "").lower():
        rep.error(f"{rid}: email {label['email']} is neither the sender nor in the text")
    names = [label.get("customer_name"), *also.get("customer_name", [])]
    if label.get("customer_name") and not any(n and fold(n) in ftext for n in names):
        rep.error(f"{rid}: customer_name {label['customer_name']!r} not in the text")
    missing = set(label.get("error_codes", [])) - codes_in(text)
    if missing:
        rep.error(f"{rid}: error codes {sorted(missing)} not in the text")
    for code in codes_in(text):
        if not 1 <= int(code[2:]) <= 40:
            rep.error(f"{rid}: unknown error code {code} in the text")
    if label.get("centre") not in (None, "unknown") and not any(a in ftext for a in aliases[label["centre"]]):
        rep.error(f"{rid}: centre {label['centre']} is not named in the text")
    for m in VEHICLE_LOOSE_RE.finditer(text):
        strict = VEHICLE_TEXT_RE.match(text, m.start())
        if not strict or not re.fullmatch(r"PRV(SW|SP)\d{2}A\d{7}", compact(strict.group(0))):
            rep.error(f"{rid}: malformed vehicle ID near {text[m.start():m.start() + 22]!r}")
    for m in BOOKING_TEXT_RE.finditer(text):
        if not re.fullmatch(r"PRV-(PNQ|BLR|HYD)-20\d{2}-\d{6}", m.group(0).upper()):
            rep.error(f"{rid}: malformed booking ID {m.group(0)!r}")
    model = label.get("scooter_model")
    if model in ("swift", "swift_pro") and not label.get("vehicle_id") and model not in model_mentioned(text):
        rep.error(f"{rid}: scooter_model {model} but the text names no such model or vehicle ID")
    if model == "swift" and PRO_FEATURES_RE.search(text) and rid not in FASTCHARGE_ALLOWED and family not in FASTCHARGE_ALLOWED:
        rep.error(f"{rid}: a Swift with a Swift Pro feature ({PRO_FEATURES_RE.search(text).group(0)})")
    if label.get("centre") == "HYD-KDP" and re.search(r"fastcharge", text, re.I) \
            and rid not in FASTCHARGE_ALLOWED and family not in FASTCHARGE_ALLOWED:
        rep.error(f"{rid}: FastCharge at Kondapur, which has no FastCharge point")
    name = label.get("customer_name")
    anchor = ANCHORS.get(name) if name else None
    for aname, facts in ANCHORS.items():
        if label.get("vehicle_id") == facts["vehicle_id"] and name != aname:
            rep.error(f"{rid}: anchor vehicle {facts['vehicle_id']} used for {name!r}")
        if label.get("phone") == facts["phone"] and name != aname:
            rep.error(f"{rid}: anchor phone {facts['phone']} used for {name!r}")
    if anchor:
        for k, v in anchor.items():
            if label.get(k) not in (None, "unknown", v):
                rep.error(f"{rid}: anchor {name} has {k} {v}, label says {label.get(k)}")
    check_amounts(text, rid, cx["amounts"], rep)


def validate_label(rid: str, label: dict, received_at: str, validator, rep: Report) -> bool:
    try:
        sr.ServiceRequest.model_validate(label, context={"received_at": received_at})
    except Exception as exc:  # pydantic.ValidationError
        rep.error(f"{rid}: label fails the ServiceRequest model: {str(exc).splitlines()[0]} ...")
        return False
    errors = list(validator.iter_errors(label))
    if errors:
        rep.error(f"{rid}: label fails service_request.schema.json: {errors[0].message}")
        return False
    received = dt.datetime.fromisoformat(received_at).date()
    if label["preferred_date"]:
        delta = (dt.date.fromisoformat(label["preferred_date"]) - received).days
        if not 0 <= delta <= 60:
            rep.error(f"{rid}: preferred_date is {delta} days after the message")
    if label["booking_id"]:
        year = int(label["booking_id"].split("-")[2])
        if year not in (received.year, received.year + 1):
            rep.error(f"{rid}: booking year {year} is not the year of an appointment after {received}")
    return True


# ============================================================================ emails

def check_emails(rep: Report, cx: dict, schemas: dict) -> None:
    aliases = centre_aliases()
    validator = jsonschema.Draft202012Validator(schemas["service_request.schema.json"])
    rs_validator = jsonschema.Draft202012Validator(schemas["roadside_request.schema.json"])
    emails = read_jsonl(EMAILS / "emails.jsonl", rep)
    labels = read_jsonl(EMAILS / "labels.jsonl", rep)
    splits = json.loads((EMAILS / "splits.json").read_text(encoding="utf-8")) if (EMAILS / "splits.json").exists() else {}
    ids = [e.get("id") for e in emails]
    if ids != [f"EM-{i:03d}" for i in range(1, 61)]:
        rep.error("emails.jsonl: ids must run EM-001..EM-060 in order")
    if [lab.get("id") for lab in labels] != ids:
        rep.error("labels.jsonl: ids must match emails.jsonl")
    for e in emails:
        if list(e) != list(b.EMAIL_KEYS):
            rep.error(f"{e.get('id')}: keys must be {list(b.EMAIL_KEYS)}")
    langs = Counter(e["language"] for e in emails)
    if set(langs) != {"en", "hi", "hinglish"} or min(langs.values()) < 18:
        rep.error(f"emails.jsonl: about a third per language expected, got {dict(langs)}")
    sp = splits.get("emails", {})
    dev, test = sp.get("dev", []), sp.get("test", [])
    if len(dev) != 40 or len(test) != 20 or set(dev) & set(test) or set(dev) | set(test) != set(ids):
        rep.error("splits.json: emails must split 40 dev / 20 test, disjoint and complete")
    by_id = {e["id"]: e for e in emails}
    slices = Counter()
    for lab in labels:
        e = by_id.get(lab["id"])
        if not e:
            continue
        label = lab["label"]
        if not validate_label(lab["id"], label, e["received_at"], validator, rep):
            continue
        if label["language"] != e["language"]:
            rep.error(f"{lab['id']}: label language {label['language']} != email language {e['language']}")
        if e["language"] == "hi":
            script_ok = devanagari_share(e["body"], label) >= 0.5
        else:
            script_ok = d1.script_ok(e["body"], e["language"])
        if not script_ok:
            rep.error(f"{lab['id']}: body is not in the script of {e['language']}")
        for k in lab.get("also_accept", {}):
            if k not in sr.SCORED_FIELDS:
                rep.error(f"{lab['id']}: also_accept key {k} is not a scored field")
        sender = re.search(r"<([^>]+)>", e["from"])
        sender = sender.group(1) if sender else e["from"]
        ground(lab["id"], e["subject"] + "\n" + e["from"] + "\n" + e["body"], label, lab.get("also_accept", {}),
               rep, cx, aliases, sender=sender)
        check_amounts(lab.get("notes", ""), f"{lab['id']} notes", cx["amounts"], rep)
        check_amounts(label["symptoms_summary"], f"{lab['id']} summary", cx["amounts"], rep)
        slices.update(lab.get("slices", []))
    test_cats = Counter(lab["label"]["issue_category"] for lab in labels if lab["id"] in test)
    water = sum(1 for lab in labels if lab["label"]["water_ingress"])
    rep.info(f"emails: {len(emails)} ({dict(sorted(langs.items()))}), dev {len(dev)}, test {len(test)}, "
             f"water ingress {water}, {len(test_cats)} categories in test, {len(slices)} slice tags")
    for needed in ("two-vehicles", "missing-fields", "contradictory-date", "forwarded", "signature", "non-request"):
        if not any(needed in lab.get("slices", []) and lab["id"] in test for lab in labels):
            rep.warn(f"emails: no test email has the slice '{needed}'")

    # roadside -----------------------------------------------------------------------------------
    rs = read_jsonl(EMAILS / "roadside.jsonl", rep)
    rsl = read_jsonl(EMAILS / "roadside-labels.jsonl", rep)
    rids = [e.get("id") for e in rs]
    if rids != [f"RS-{i:03d}" for i in range(1, 16)] or [x.get("id") for x in rsl] != rids:
        rep.error("roadside: ids must run RS-001..RS-015 in both files")
    rsp = splits.get("roadside", {})
    if set(rsp.get("dev", [])) & set(rsp.get("test", [])) or set(rsp.get("dev", [])) | set(rsp.get("test", [])) != set(rids):
        rep.error("splits.json: roadside dev and test must be disjoint and complete")
    rs_by = {e["id"]: e for e in rs}
    for lab in rsl:
        e = rs_by.get(lab["id"])
        if not e:
            continue
        label = lab["label"]
        try:
            rr.RoadsideRequest.model_validate(label)
        except Exception as exc:
            rep.error(f"{lab['id']}: label fails RoadsideRequest: {str(exc).splitlines()[0]}")
            continue
        errs = list(rs_validator.iter_errors(label))
        if errs:
            rep.error(f"{lab['id']}: label fails roadside_request.schema.json: {errs[0].message}")
        if label["language"] != e["language"]:
            rep.error(f"{lab['id']}: label language differs from the email")
        text = e["subject"] + "\n" + e["body"]
        if label.get("phone") and digits(label["phone"])[-10:] not in digits(text):
            rep.error(f"{lab['id']}: phone not in the text")
        for key in ("vehicle_id", "registration"):
            if label.get(key) and label[key] not in compact(text):
                rep.error(f"{lab['id']}: {key} not in the text")
        if set(label["error_codes"]) - codes_in(text):
            rep.error(f"{lab['id']}: error codes not in the text")
        names = [label.get("customer_name"), *lab.get("also_accept", {}).get("customer_name", [])]
        if label.get("customer_name") and not any(n and fold(n) in fold(text + e["from"]) for n in names):
            rep.error(f"{lab['id']}: customer_name not in the text")
        for kw in lab.get("location_keywords", []):
            if fold(kw) not in fold(label["location"] or ""):
                rep.error(f"{lab['id']}: location keyword {kw!r} not in the gold location")
            if e["language"] != "hi" and fold(kw) not in fold(text):
                rep.error(f"{lab['id']}: location keyword {kw!r} not in the email")
        check_amounts(text + "\n" + lab.get("notes", ""), lab["id"], cx["amounts"], rep)
    rep.info(f"roadside: {len(rs)} ({dict(sorted(Counter(e['language'] for e in rs).items()))}), "
             f"dev {len(rsp.get('dev', []))}, test {len(rsp.get('test', []))}, "
             f"priorities {dict(sorted(Counter(x['label']['priority'] for x in rsl).items()))}")


# ============================================================================ tickets

def check_tickets(rep: Report, cx: dict, schemas: dict) -> None:
    aliases = centre_aliases()
    validator = jsonschema.Draft202012Validator(schemas["service_request.schema.json"])
    fam_manifest = json.loads((TICKETS / "families.json").read_text(encoding="utf-8"))["families"] \
        if (TICKETS / "families.json").exists() else []
    fam_split = {f["id"]: f["split"] for f in fam_manifest}
    fam_intent = {f["id"]: f["intent"] for f in fam_manifest}
    families = b.load_families()
    if sorted(fam_split) != sorted(f.id for f in families):
        rep.error("tickets/families.json does not match the templates (run tools/build_d2a.py)")
    targets = b.split_targets()
    noise = {r["id"]: r for r in read_jsonl(TICKETS / "label-noise.jsonl", rep)}
    seen: dict[str, str] = {}
    all_rows = []
    number = 0
    for split in b.SPLITS:
        rows = read_jsonl(TICKETS / f"{split}.jsonl", rep)
        all_rows += rows
        counts = Counter(r["intent"] if r["id"] not in noise else noise[r["id"]]["rule_intent"] for r in rows)
        if dict(counts) != targets[split]:
            rep.error(f"tickets/{split}: per-intent counts {dict(counts)} != {targets[split]}")
        langs = Counter(r["language"] for r in rows)
        if rows and min(langs.values()) / len(rows) < 0.3:
            rep.error(f"tickets/{split}: languages unbalanced {dict(langs)}")
        for r in rows:
            number += 1
            rid = r.get("id")
            if rid != f"TK-{number:04d}":
                rep.error(f"tickets/{split}: id {rid} out of sequence (expected TK-{number:04d})")
            if list(r) != ["id", "split", "received_at", "language", "text", "intent", "label", "family", "template"]:
                rep.error(f"{rid}: unexpected keys {list(r)}")
                continue
            if r["split"] != split or fam_split.get(r["family"]) != split:
                rep.error(f"{rid}: family {r['family']} belongs to {fam_split.get(r['family'])}, found in {split}")
            rule_intent = fam_intent.get(r["family"])
            if rid in noise:
                if split != "train" or r["intent"] != noise[rid]["written_intent"] or rule_intent != noise[rid]["rule_intent"]:
                    rep.error(f"{rid}: label-noise record does not match the ticket")
            elif r["intent"] != rule_intent:
                rep.error(f"{rid}: intent {r['intent']} differs from its family's {rule_intent} without a noise record")
            label = r["label"]
            if not validate_label(rid, label, r["received_at"], validator, rep):
                continue
            if label["issue_category"] != r["intent"] or label["language"] != r["language"]:
                rep.error(f"{rid}: label intent or language differs from the ticket")
            ok = devanagari_share(r["text"], label) >= 0.5 if r["language"] == "hi" else not b.DEVANAGARI.search(r["text"])
            if not ok:
                rep.error(f"{rid}: text is not in the script of {r['language']}")
            key = b.norm_text(r["text"])
            if key in seen:
                rep.error(f"{rid}: duplicate text of {seen[key]}")
            seen[key] = rid
            ground(rid, r["text"], label, {}, rep, cx, aliases, family=r["family"])
            check_amounts(label["symptoms_summary"], f"{rid} summary", cx["amounts"], rep)
    if len(noise) != b.NOISE_PER_INTENT * len(b.INTENT_IDS):
        rep.error(f"tickets/label-noise.jsonl: {len(noise)} records, expected {b.NOISE_PER_INTENT * len(b.INTENT_IDS)}")
    ids = {r["id"] for r in all_rows}
    if set(noise) - ids:
        rep.error("tickets/label-noise.jsonl lists ids that are not tickets")
    # contamination: golden set and intents.json examples must not leak into tickets
    golden = [json.loads(x)["input"] for x in (ROOT / "golden-set.jsonl").read_text(encoding="utf-8").splitlines()]
    examples = [e["text"] for i in json.loads((SCHEMAS / "intents.json").read_text(encoding="utf-8"))["intents"]
                for e in i["examples"]]
    gold_tokens = [d1.tokens(g) for g in golden]
    ex_tokens = [d1.tokens(x) for x in examples]
    worst_gold = worst_ex = 0.0
    for r in all_rows:
        t = d1.tokens(r["text"])
        for g in gold_tokens:
            if t and g:
                worst_gold = max(worst_gold, len(t & g) / len(t | g))
        if r["split"] == "test":
            for x in ex_tokens:
                if t and x:
                    worst_ex = max(worst_ex, len(t & x) / len(t | x))
    if worst_gold >= 0.8:
        rep.error(f"tickets: a ticket is a near copy of a golden-set input (Jaccard {worst_gold:.2f})")
    if worst_ex >= 0.8:
        rep.error(f"tickets: a test ticket is a near copy of an intents.json example (Jaccard {worst_ex:.2f})")
    per_split = Counter(r["split"] for r in all_rows)
    fams_by_split = {s: sorted({r["family"] for r in all_rows if r["split"] == s}) for s in b.SPLITS}
    if set(fams_by_split["test"]) & (set(fams_by_split["train"]) | set(fams_by_split["validation"])):
        rep.error("tickets: a test family also appears in train or validation")
    rep.info(f"tickets: {dict(per_split)}, families train {len(fams_by_split['train'])} / validation "
             f"{len(fams_by_split['validation'])} / test {len(fams_by_split['test'])} (disjoint), "
             f"label noise {len(noise)} train tickets, max Jaccard vs golden set {worst_gold:.2f}, "
             f"test vs intents.json examples {worst_ex:.2f}")
    urg = Counter(r["label"]["urgency"] for r in all_rows)
    reasons = Counter(r["label"]["human_reason"] for r in all_rows)
    rep.info(f"tickets: urgency {dict(sorted(urg.items()))}; human_reason {dict(sorted(reasons.items()))}")


# ============================================================================ backfill, card, size

def check_backfill(rep: Report) -> None:
    path = EMAILS / "backfill-manifest.json"
    if not path.exists():
        rep.error("emails/backfill-manifest.json missing (run tools/build_d2a.py)")
        return
    manifest = json.loads(path.read_text(encoding="utf-8"))
    emails, labels = b.generate_backfill(manifest["n"], manifest["seed"])
    if b.sha256(b.jsonl(emails)) != manifest["sha256"]["emails.jsonl"] or \
            b.sha256(b.jsonl(labels)) != manifest["sha256"]["labels.jsonl"]:
        rep.error("backfill: regenerated files differ from emails/backfill-manifest.json (not deterministic or stale)")
    again, _ = b.generate_backfill(200, manifest["seed"])
    if again != emails[:200]:
        rep.error("backfill: two runs with the same seed differ")
    allowed = {f.id for f in b.load_families() if f.split in ("train", "validation")}
    if {lab["family"] for lab in labels} - allowed:
        rep.error("backfill: uses ticket families outside train and validation")
    if len({e["id"] for e in emails}) != len(emails) or (ROOT / "emails" / "backfill").exists():
        rep.error("backfill: duplicate ids, or generated backfill files inside the data folder")
    rep.info(f"backfill: {manifest['n']} emails from seed {manifest['seed']} regenerate byte-identically; "
             f"languages {manifest['languages']}")


def check_card_and_size(rep: Report) -> None:
    card = ROOT / "DATASETS.md"
    if not card.exists():
        rep.error("DATASETS.md missing")
    else:
        text = card.read_text(encoding="utf-8")
        for phrase in ("Fictional and illustrative", "api/", "agent-scenarios/", "attacks/", "emails/", "tickets/",
                       "schemas/", "README.md"):
            if phrase not in text:
                rep.error(f"DATASETS.md does not mention {phrase!r}")
        if d1.PLACEHOLDER.search(text):
            rep.error("DATASETS.md contains a placeholder")
    total = sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    if total > d1.SIZE_LIMIT:
        rep.error(f"labs/data/pravah is {total / 1e6:.2f} MB, over the 6 MB limit")
    mine = sum(p.stat().st_size for d in (EMAILS, TICKETS, SCHEMAS) for p in d.rglob("*") if p.is_file())
    rep.info(f"size: labs/data/pravah {total / 1024 / 1024:.2f} MB (limit 6 MB), of which emails, tickets and "
             f"schemas {mine / 1024 / 1024:.2f} MB")
    caches = [p for p in ROOT.rglob("__pycache__")]
    if caches:
        rep.warn(f"__pycache__ folders under labs/data/pravah: {[str(p.relative_to(ROOT)) for p in caches]}")


def check_fresh(rep: Report) -> None:
    for path, text in b.all_outputs().items():
        if not path.exists() or path.read_text(encoding="utf-8") != text:
            rep.error(f"{path.relative_to(ROOT)}: stale; run tools/build_d2a.py")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args(argv)
    rep = Report(quiet=args.quiet)
    cx = corpus(rep)
    schemas = check_schemas(rep, cx)
    check_emails(rep, cx, schemas)
    check_tickets(rep, cx, schemas)
    check_backfill(rep)
    check_card_and_size(rep)
    check_fresh(rep)
    rep.print()
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
