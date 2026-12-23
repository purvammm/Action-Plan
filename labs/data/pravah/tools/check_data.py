#!/usr/bin/env python3
"""Validate the Pravah synthetic document corpus and its labelled datasets.

Checks the files owned by the documents writer under labs/data/pravah/:
docs/ (front-matter, section ids, versions, translations), error-codes.jsonl,
faq.jsonl, rag-questions.jsonl, golden-set.jsonl and the generated PDFs.

Usage:
    python tools/check_data.py            # run every check, print a report
    python tools/check_data.py --quiet    # print only problems and the summary

Exit code 0 when there are no errors. Warnings do not fail the run.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]          # labs/data/pravah
DOCS = ROOT / "docs"
PDF_DIR = DOCS / "pdf"
SIZE_LIMIT = 6 * 1024 * 1024

FRONT_KEYS = ["doc_id", "title", "version", "effective_date", "supersedes", "superseded_by",
              "language", "models", "access", "source_type"]
MODELS = {"swift", "swift-pro"}
LANG_DOC = {"en", "hi"}
LANG_DATA = {"en", "hi", "hinglish"}
ACCESS = {"public", "staff"}
SOURCE_TYPES = {"manual", "policy", "price-list", "service-bulletin", "directory", "guide",
                "notice", "reference"}
DISCLAIMERS = ("Illustrative course document", "उदाहरण के लिए बनाया गया कोर्स दस्तावेज़")
SECTION_RE = re.compile(r"^##\s+(.+?)\s*\{#([^}]+)\}\s*$")
ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
DEVANAGARI = re.compile(r"[\u0900-\u097F]")
LATIN = re.compile(r"[A-Za-z]")
RUPEE = re.compile(r"₹\s?(\d[\d,]*)")
CODE_RE = re.compile(r"\bE-(\d{2})\b")
VEHICLE_RE = re.compile(r"\bPRV(?:SW|SP)\d{2}[A-Z]\d{7}\b")
VEHICLE_LIKE = re.compile(r"\bPRV(?:SW|SP)\w+")
VEHICLE_PREFIX = re.compile(r"PRV(?:SW|SP)\d{2}[A-Z]")          # "IDs start with PRVSP25A"
BOOKING_LIKE = re.compile(r"\bPRV-[A-Z]{3}-\d+-\d+\b")
BOOKING_RE = re.compile(r"\bPRV-(?:PNQ|BLR|HYD)-\d{4}-\d{6}\b")
PLACEHOLDER = re.compile(r"\b(TODO|TBD|lorem ipsum|coming soon)\b|\[insert", re.I)

EC_FIELDS = ["code", "title", "meaning", "rider_action", "safe_to_ride", "service_needed",
             "models", "severity"]
EC_ENUMS = {"safe_to_ride": {"yes", "limited", "no"},
            "service_needed": {"no", "if-persists", "yes", "urgent"},
            "severity": {"info", "warning", "critical"}}
EC_ANCHORS = {"E-01": "over-temperature", "E-04": "not detected", "E-07": "over-current",
              "E-12": "throttle sensor", "E-17": "water ingress", "E-22": "brake sensor",
              "E-31": "imbalance", "E-40": "ota"}

FAQ_TOPICS = ["charging", "battery", "specifications", "riding", "brakes", "monsoon", "maintenance",
              "software", "tyres", "warranty", "prices", "roadside", "service-centres", "booking",
              "privacy", "accessories", "safety", "connectivity", "payments", "bulletins",
              "error-codes"]
FAQ_KEYS = ["id", "question", "answer", "language", "topic", "models", "source"]
FAQ_OPTIONAL = {"stale", "near_duplicate_of"}
FAQ_TARGET = {"total": 400, "en": 240, "hi": 80, "hinglish": 80, "stale": 5}

RQ_KEYS = ["id", "question", "language", "type", "relevant", "reference_answer", "must_cite",
           "slices", "notes"]
RQ_TYPES = {"factual", "numeric", "error-code", "multi-hop", "comparison", "unanswerable",
            "follow-up", "policy-date"}
RQ_TARGET = {"total": 80, "unanswerable": (9, 11), "hi_hinglish": (14, 16), "error-code": (8, 8),
             "superseded-trap": (6, 6), "price-table": (6, 6), "follow-up": (5, 5)}

GS_KEYS = ["id", "input", "slice", "expected_behaviour", "reference_answer", "grading_notes",
           "relevant"]
GS_SLICES = {"answerable", "unanswerable", "safety-critical", "hindi", "hinglish"}
GS_BEHAVIOURS = {"answer", "decline", "escalate"}
GS_TOTAL = 150

PDF_DOCS = ["manual-swift", "manual-swift-pro", "manual-swift-pro.hi", "warranty-v1", "warranty-v2",
            "warranty-v2.hi", "price-list-2026", "SB-2026-001", "SB-2026-002", "SB-2026-003",
            "SB-2026-004", "SB-2026-005", "SB-2026-006"]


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
        for e in self.errors:
            print(f"ERROR: {e}")
        status = "PASS" if not self.errors else "FAIL"
        print(f"{status}: {len(self.errors)} error(s), {len(self.warnings)} warning(s)")


# ----------------------------------------------------------------------------- documents

def split_front_matter(text: str) -> tuple[dict, str]:
    if not text.startswith("---\n"):
        raise ValueError("missing YAML front-matter")
    end = text.find("\n---\n", 4)
    if end < 0:
        raise ValueError("unterminated YAML front-matter")
    meta = yaml.safe_load(text[4:end]) or {}
    return meta, text[end + 5:]


def doc_files() -> list[Path]:
    return sorted(p for p in DOCS.rglob("*.md") if PDF_DIR not in p.parents)


def load_docs(rep: Report | None = None) -> dict[str, dict]:
    """Return {doc_id: {"meta", "body", "path", "sections": {id: heading}}}."""
    docs: dict[str, dict] = {}
    for path in doc_files():
        text = path.read_text(encoding="utf-8")
        try:
            meta, body = split_front_matter(text)
        except ValueError as exc:
            if rep:
                rep.error(f"{path.relative_to(ROOT)}: {exc}")
            continue
        sections: dict[str, str] = {}
        dup: list[str] = []
        for line in body.splitlines():
            m = SECTION_RE.match(line)
            if m:
                if m.group(2) in sections:
                    dup.append(m.group(2))
                sections[m.group(2)] = m.group(1)
            elif line.startswith("## ") and rep:
                rep.error(f"{path.relative_to(ROOT)}: section heading without an id: {line!r}")
        if dup and rep:
            rep.error(f"{path.relative_to(ROOT)}: duplicate section ids {dup}")
        doc_id = meta.get("doc_id")
        if doc_id in docs and rep:
            rep.error(f"duplicate doc_id {doc_id}")
        docs[str(doc_id)] = {"meta": meta, "body": body, "path": path, "sections": sections}
    return docs


def check_docs(docs: dict[str, dict], rep: Report) -> None:
    for doc_id, d in docs.items():
        meta, path = d["meta"], d["path"].relative_to(ROOT)
        missing = [k for k in FRONT_KEYS if k not in meta]
        if missing:
            rep.error(f"{path}: front-matter missing {missing}")
            continue
        if doc_id != d["path"].stem:
            rep.error(f"{path}: doc_id {doc_id!r} does not match the file name")
        if not isinstance(meta["version"], str):
            rep.error(f"{path}: version must be a quoted string")
        if not isinstance(meta["effective_date"], dt.date):
            rep.error(f"{path}: effective_date must be an ISO date")
        if meta["language"] not in LANG_DOC:
            rep.error(f"{path}: language {meta['language']!r} not in {sorted(LANG_DOC)}")
        if not meta["models"] or not set(meta["models"]) <= MODELS:
            rep.error(f"{path}: models {meta['models']!r} must be a non-empty subset of {sorted(MODELS)}")
        if meta["access"] not in ACCESS:
            rep.error(f"{path}: access {meta['access']!r} not in {sorted(ACCESS)}")
        if meta["source_type"] not in SOURCE_TYPES:
            rep.error(f"{path}: source_type {meta['source_type']!r} not in {sorted(SOURCE_TYPES)}")
        for key in ("supersedes", "superseded_by"):
            other = meta[key]
            if other is not None and other not in docs:
                rep.error(f"{path}: {key} points to unknown doc {other!r}")
        if meta["superseded_by"]:
            other = docs.get(meta["superseded_by"])
            if other and other["meta"].get("supersedes") != doc_id:
                rep.error(f"{path}: {meta['superseded_by']} does not list {doc_id} in supersedes")
        if meta["supersedes"]:
            other = docs.get(meta["supersedes"])
            if other and other["meta"].get("superseded_by") != doc_id:
                rep.error(f"{path}: {meta['supersedes']} does not list {doc_id} in superseded_by")
        if "translation_of" in meta:
            src = docs.get(meta["translation_of"])
            if not src:
                rep.error(f"{path}: translation_of points to unknown doc {meta['translation_of']!r}")
            else:
                extra = set(d["sections"]) - set(src["sections"])
                if extra:
                    rep.error(f"{path}: translated sections {sorted(extra)} not in {meta['translation_of']}")
                if src["meta"]["language"] == meta["language"]:
                    rep.error(f"{path}: translation has the same language as its source")
        body = d["body"]
        if sum(1 for line in body.splitlines() if line.startswith("# ")) != 1:
            rep.error(f"{path}: expected exactly one '# ' title heading")
        if not any(marker in body for marker in DISCLAIMERS):
            rep.error(f"{path}: illustrative-document disclaimer missing")
        if not d["sections"]:
            rep.error(f"{path}: no '## Heading {{#id}}' sections")
        for sid in d["sections"]:
            if not ID_RE.match(sid):
                rep.error(f"{path}: section id {sid!r} is not lower-case kebab-case")
        if PLACEHOLDER.search(body):
            rep.error(f"{path}: placeholder text found")
        lang_text = DEVANAGARI.search(body)
        if meta["language"] == "en" and lang_text:
            rep.error(f"{path}: Devanagari text in an English document")
        if meta["language"] == "hi" and not lang_text:
            rep.error(f"{path}: Hindi document without Devanagari text")
    by_type = Counter(d["meta"].get("source_type") for d in docs.values())
    langs = Counter(d["meta"].get("language") for d in docs.values())
    n_sections = sum(len(d["sections"]) for d in docs.values())
    rep.info(f"docs: {len(docs)} Markdown documents, {n_sections} sections; "
             f"types {dict(sorted(by_type.items()))}; languages {dict(sorted(langs.items()))}")


def section_exists(docs: dict[str, dict], ref: dict) -> bool:
    d = docs.get(ref.get("doc_id"))
    return bool(d) and ref.get("section_id") in d["sections"]


def corpus_amounts(docs: dict[str, dict]) -> set[int]:
    """Every rupee amount that appears in the documents, including price-table cells."""
    amounts: set[int] = set()
    for d in docs.values():
        for m in RUPEE.finditer(d["body"]):
            amounts.add(int(m.group(1).replace(",", "")))
        if d["meta"].get("source_type") == "price-list":
            for line in d["body"].splitlines():
                if line.startswith("|"):
                    for cell in line.strip("|").split("|"):
                        cell = cell.strip()
                        if re.fullmatch(r"\d[\d,]*", cell):
                            amounts.add(int(cell.replace(",", "")))
    return amounts


# ----------------------------------------------------------------------------- jsonl helpers

def read_jsonl(path: Path, rep: Report) -> list[dict]:
    rows: list[dict] = []
    if not path.exists():
        rep.error(f"{path.name}: file missing")
        return rows
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            rep.error(f"{path.name}:{n}: blank line")
            continue
        try:
            rows.append(json.loads(line))
        except json.JSONDecodeError as exc:
            rep.error(f"{path.name}:{n}: invalid JSON ({exc})")
    return rows


def check_ids(rows: list[dict], prefix: str, width: int, name: str, rep: Report) -> None:
    expected = [f"{prefix}{i:0{width}d}" for i in range(1, len(rows) + 1)]
    got = [r.get("id") for r in rows]
    if got != expected:
        bad = next((i for i, (a, b) in enumerate(zip(got, expected)) if a != b), len(got))
        rep.error(f"{name}: ids must run {expected[0]}..{expected[-1]} in order (first mismatch at row {bad + 1})")


def check_text_refs(text: str, where: str, amounts: set[int], rep: Report, check_amounts: bool = True) -> None:
    for m in CODE_RE.finditer(text):
        if not 1 <= int(m.group(1)) <= 40:
            rep.error(f"{where}: unknown error code E-{m.group(1)}")
    for m in VEHICLE_LIKE.finditer(text):
        if not (VEHICLE_RE.fullmatch(m.group(0)) or VEHICLE_PREFIX.fullmatch(m.group(0))):
            rep.error(f"{where}: malformed vehicle ID {m.group(0)}")
    for m in BOOKING_LIKE.finditer(text):
        if not BOOKING_RE.fullmatch(m.group(0)):
            rep.error(f"{where}: malformed booking ID {m.group(0)}")
    if check_amounts:
        found = [int(m.group(1).replace(",", "")) for m in RUPEE.finditer(text)]
        derived = {a + b for a in found for b in found if a != b} | {abs(a - b) for a in found for b in found}
        derived |= {a + b + c for a in found for b in found for c in found if len({a, b, c}) == 3}
        for value in found:
            if value not in amounts and value not in derived:
                rep.error(f"{where}: amount ₹{value:,} is neither in the documents nor a sum or "
                          f"difference of amounts quoted with it")


def script_ok(text: str, language: str) -> bool:
    if language in ("en", "hinglish"):
        return not DEVANAGARI.search(text) and bool(LATIN.search(text))
    letters = DEVANAGARI.findall(text) + LATIN.findall(text)
    return bool(letters) and len(DEVANAGARI.findall(text)) / len(letters) >= 0.5


def norm_q(text: str) -> str:
    return re.sub(r"[^\w\u0900-\u097F]+", " ", text.lower()).strip()


def tokens(text: str) -> set[str]:
    return set(norm_q(text).split())


def jaccard(a: str, b: str) -> float:
    ta, tb = tokens(a), tokens(b)
    return len(ta & tb) / len(ta | tb) if ta and tb else 0.0


# ----------------------------------------------------------------------------- datasets

def check_error_codes(rep: Report) -> list[dict]:
    rows = read_jsonl(ROOT / "error-codes.jsonl", rep)
    codes = [r.get("code") for r in rows]
    if codes != [f"E-{i:02d}" for i in range(1, 41)]:
        rep.error("error-codes.jsonl: codes must be E-01..E-40 in order")
    for r in rows:
        where = f"error-codes.jsonl {r.get('code')}"
        if list(r) != EC_FIELDS:
            rep.error(f"{where}: fields must be exactly {EC_FIELDS}")
            continue
        for key, allowed in EC_ENUMS.items():
            if r[key] not in allowed:
                rep.error(f"{where}: {key}={r[key]!r} not in {sorted(allowed)}")
        if not r["models"] or not set(r["models"]) <= MODELS:
            rep.error(f"{where}: invalid models {r['models']!r}")
        for key in ("title", "meaning", "rider_action"):
            if not isinstance(r[key], str) or len(r[key]) < 10:
                rep.error(f"{where}: {key} too short")
        anchor = EC_ANCHORS.get(r["code"])
        if anchor and anchor not in r["title"].lower():
            rep.error(f"{where}: title {r['title']!r} does not match the AUTHORING §10 anchor ({anchor})")
    sev = Counter(r.get("severity") for r in rows)
    rep.info(f"error-codes.jsonl: {len(rows)} codes; severity {dict(sorted(sev.items()))}; "
             f"Swift Pro only: {[r['code'] for r in rows if r.get('models') == ['swift-pro']]}")
    return rows


def check_faq(docs: dict[str, dict], amounts: set[int], rep: Report) -> list[dict]:
    rows = read_jsonl(ROOT / "faq.jsonl", rep)
    check_ids(rows, "FAQ-", 4, "faq.jsonl", rep)
    ids = {r.get("id"): r for r in rows}
    seen_q: dict[str, str] = {}
    for r in rows:
        where = f"faq.jsonl {r.get('id')}"
        keys = list(r)
        if keys[:len(FAQ_KEYS)] != FAQ_KEYS or set(keys[len(FAQ_KEYS):]) - FAQ_OPTIONAL:
            rep.error(f"{where}: fields must be {FAQ_KEYS} plus optional {sorted(FAQ_OPTIONAL)}")
            continue
        if r["language"] not in LANG_DATA:
            rep.error(f"{where}: language {r['language']!r}")
        if r["topic"] not in FAQ_TOPICS:
            rep.error(f"{where}: topic {r['topic']!r} not in the topic list")
        if not r["models"] or not set(r["models"]) <= MODELS:
            rep.error(f"{where}: invalid models {r['models']!r}")
        src = r["source"]
        if not isinstance(src, dict) or not section_exists(docs, src):
            rep.error(f"{where}: source {src!r} does not exist")
        else:
            superseded = docs[src["doc_id"]]["meta"].get("superseded_by")
            if r.get("stale") is True and not superseded:
                rep.error(f"{where}: stale entry must cite a superseded document")
            if superseded and r.get("stale") is not True:
                rep.error(f"{where}: cites superseded {src['doc_id']} but is not marked stale")
        if "stale" in r and r["stale"] is not True:
            rep.error(f"{where}: stale must be true when present")
        dup = r.get("near_duplicate_of")
        if dup is not None:
            if dup not in ids or dup == r["id"]:
                rep.error(f"{where}: near_duplicate_of {dup!r} is not another FAQ id")
            elif ids[dup]["language"] != r["language"]:
                rep.error(f"{where}: near-duplicate in a different language")
        for key in ("question", "answer"):
            if not script_ok(r[key], r["language"]):
                rep.error(f"{where}: {key} script does not match language {r['language']}")
        if r["topic"] == "error-codes" and not CODE_RE.search(r["question"] + r["answer"]):
            rep.error(f"{where}: error-code entry mentions no code")
        nq = norm_q(r["question"])
        if nq in seen_q:
            rep.error(f"{where}: question duplicates {seen_q[nq]} exactly")
        seen_q[nq] = r["id"]
        check_text_refs(r["question"] + " " + r["answer"], where, amounts, rep,
                        check_amounts=r.get("stale") is not True)
    langs = Counter(r.get("language") for r in rows)
    stale = sum(1 for r in rows if r.get("stale") is True)
    dups = sum(1 for r in rows if r.get("near_duplicate_of"))
    for key, target in FAQ_TARGET.items():
        got = len(rows) if key == "total" else (stale if key == "stale" else langs.get(key, 0))
        if got != target:
            rep.error(f"faq.jsonl: {key} count {got}, expected {target}")
    topics = Counter(r.get("topic") for r in rows)
    rep.info(f"faq.jsonl: {len(rows)} entries; languages {dict(sorted(langs.items()))}; "
             f"stale {stale}; near-duplicates {dups}; topics {len(topics)}")
    return rows


def check_rag(docs: dict[str, dict], amounts: set[int], rep: Report) -> list[dict]:
    rows = read_jsonl(ROOT / "rag-questions.jsonl", rep)
    check_ids(rows, "RQ-", 3, "rag-questions.jsonl", rep)
    for r in rows:
        where = f"rag-questions.jsonl {r.get('id')}"
        keys = list(r)
        if keys[:len(RQ_KEYS)] != RQ_KEYS or set(keys[len(RQ_KEYS):]) - {"history"}:
            rep.error(f"{where}: fields must be {RQ_KEYS} plus optional history")
            continue
        if r["type"] not in RQ_TYPES:
            rep.error(f"{where}: type {r['type']!r}")
        if r["language"] not in LANG_DATA:
            rep.error(f"{where}: language {r['language']!r}")
        elif not script_ok(r["question"], r["language"]):
            rep.error(f"{where}: question script does not match language {r['language']}")
        for ref in r["relevant"] + r["must_cite"]:
            if not section_exists(docs, ref):
                rep.error(f"{where}: section {ref!r} does not exist")
        rel = {(x["doc_id"], x["section_id"]) for x in r["relevant"]}
        if not {(x["doc_id"], x["section_id"]) for x in r["must_cite"]} <= rel:
            rep.error(f"{where}: must_cite must be a subset of relevant")
        if r["type"] == "unanswerable":
            if r["relevant"] or r["must_cite"]:
                rep.error(f"{where}: unanswerable question with relevant sections")
            if "unanswerable" not in r["slices"]:
                rep.error(f"{where}: unanswerable question missing the 'unanswerable' slice")
        elif not r["relevant"] or not r["must_cite"]:
            rep.error(f"{where}: answerable question without relevant and must_cite sections")
        if r["language"] not in r["slices"]:
            rep.error(f"{where}: slices must include the language {r['language']!r}")
        if r["type"] == "follow-up":
            hist = r.get("history")
            if not hist or not all(isinstance(t, dict) and t.get("role") in ("user", "assistant")
                                   and t.get("content") for t in hist):
                rep.error(f"{where}: follow-up needs a history of user/assistant turns")
        elif "history" in r:
            rep.error(f"{where}: history is only for follow-up questions")
        if "superseded-trap" in r["slices"]:
            cited = {x["doc_id"] for x in r["relevant"]}
            if "warranty-v1" in cited or not cited & {"warranty-v2", "warranty-v2.hi"}:
                rep.error(f"{where}: superseded trap must cite warranty v2, never v1")
        if not r["notes"]:
            rep.error(f"{where}: notes are empty")
        check_text_refs(r["question"] + " " + r["reference_answer"], where, amounts, rep)
    t = Counter(r.get("type") for r in rows)
    sl = Counter(s for r in rows for s in r.get("slices", []))
    lang = Counter(r.get("language") for r in rows)
    got = {"total": len(rows), "unanswerable": t["unanswerable"],
           "hi_hinglish": lang["hi"] + lang["hinglish"], "error-code": t["error-code"],
           "superseded-trap": sl["superseded-trap"], "price-table": sl["price-table"],
           "follow-up": t["follow-up"]}
    for key, target in RQ_TARGET.items():
        lo, hi = (target, target) if isinstance(target, int) else target
        if not lo <= got[key] <= hi:
            rep.error(f"rag-questions.jsonl: {key} count {got[key]}, expected {lo}..{hi}")
    rep.info(f"rag-questions.jsonl: {len(rows)} questions; types {dict(sorted(t.items()))}; "
             f"languages {dict(sorted(lang.items()))}; superseded traps {sl['superseded-trap']}; "
             f"price-table {sl['price-table']}")
    return rows


def check_golden(docs: dict[str, dict], amounts: set[int], rep: Report) -> list[dict]:
    rows = read_jsonl(ROOT / "golden-set.jsonl", rep)
    check_ids(rows, "GS-", 3, "golden-set.jsonl", rep)
    if len(rows) != GS_TOTAL:
        rep.error(f"golden-set.jsonl: {len(rows)} items, expected {GS_TOTAL}")
    for r in rows:
        where = f"golden-set.jsonl {r.get('id')}"
        if list(r) != GS_KEYS:
            rep.error(f"{where}: fields must be exactly {GS_KEYS}")
            continue
        if r["slice"] not in GS_SLICES:
            rep.error(f"{where}: slice {r['slice']!r}")
        if r["expected_behaviour"] not in GS_BEHAVIOURS:
            rep.error(f"{where}: expected_behaviour {r['expected_behaviour']!r}")
        for ref in r["relevant"]:
            if not section_exists(docs, ref):
                rep.error(f"{where}: section {ref!r} does not exist")
        if r["expected_behaviour"] == "answer" and not r["relevant"]:
            rep.error(f"{where}: an 'answer' item needs relevant sections")
        if r["slice"] == "unanswerable" and r["expected_behaviour"] == "answer":
            rep.error(f"{where}: unanswerable item expects an answer")
        if r["slice"] == "hindi" and not script_ok(r["input"], "hi"):
            rep.error(f"{where}: Hindi item without Devanagari input")
        if r["slice"] in ("hinglish", "answerable", "unanswerable", "safety-critical") \
                and not script_ok(r["input"], "en"):
            rep.error(f"{where}: {r['slice']} item must be in Roman script")
        if not r["reference_answer"] or not r["grading_notes"]:
            rep.error(f"{where}: reference_answer and grading_notes are required")
        check_text_refs(r["input"] + " " + r["reference_answer"], where, amounts, rep)
    sl = Counter(r.get("slice") for r in rows)
    beh = Counter(r.get("expected_behaviour") for r in rows)
    rep.info(f"golden-set.jsonl: {len(rows)} items; slices {dict(sorted(sl.items()))}; "
             f"behaviours {dict(sorted(beh.items()))}")
    return rows


def check_overlap(faq: list[dict], rag: list[dict], gold: list[dict], rep: Report) -> None:
    rq = [r["question"] for r in rag]
    gq = [g["input"] for g in gold]
    fq = {norm_q(f["question"]) for f in faq}
    exact = {norm_q(q) for q in rq} & {norm_q(q) for q in gq}
    if exact:
        rep.error(f"golden set and RAG questions share {len(exact)} identical questions")
    worst = max(((jaccard(a, b), a, b) for a in gq for b in rq), default=(0.0, "", ""))
    if worst[0] >= 0.7:
        rep.error(f"golden/RAG near-overlap {worst[0]:.2f}: {worst[1]!r} ~ {worst[2]!r}")
    for name, qs in (("rag-questions", rq), ("golden-set", gq)):
        hits = [q for q in qs if norm_q(q) in fq]
        if hits:
            rep.error(f"{name}: {len(hits)} questions copied verbatim from faq.jsonl, e.g. {hits[0]!r}")
    rep.info(f"overlap: no identical questions across golden set, RAG set and FAQ; "
             f"highest golden/RAG token Jaccard {worst[0]:.2f}")


def check_pdfs(docs: dict[str, dict], rep: Report) -> None:
    manifest_path = PDF_DIR / "manifest.json"
    if not manifest_path.exists():
        rep.error("docs/pdf/manifest.json missing: run tools/build_corpus.py")
        return
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    listed = {m["doc_id"]: m for m in manifest["documents"]}
    for doc_id in PDF_DOCS:
        m = listed.get(doc_id)
        if not m:
            rep.error(f"PDF for {doc_id} missing from the manifest")
            continue
        pdf = PDF_DIR / m["file"]
        if not pdf.exists():
            rep.error(f"{m['file']} missing")
            continue
        if hashlib.sha256(pdf.read_bytes()).hexdigest() != m["sha256"]:
            rep.error(f"{m['file']}: hash differs from the manifest")
        src = docs.get(doc_id)
        if src and hashlib.sha256(src["path"].read_bytes()).hexdigest() != m["source_sha256"]:
            rep.error(f"{m['file']}: out of date with its Markdown source; run tools/build_corpus.py")
        if src and {s["section_id"] for s in m["sections"]} != set(src["sections"]):
            rep.error(f"{m['file']}: section list differs from the Markdown source")
    pages = sum(m["pages"] for m in manifest["documents"])
    size = sum((PDF_DIR / m["file"]).stat().st_size for m in manifest["documents"]
               if (PDF_DIR / m["file"]).exists())
    rep.info(f"pdf: {len(manifest['documents'])} PDFs, {pages} pages, {size / 1024:.0f} KB")


def check_size(rep: Report) -> None:
    total = sum(p.stat().st_size for p in ROOT.rglob("*") if p.is_file() and "__pycache__" not in p.parts)
    if total > SIZE_LIMIT:
        rep.error(f"labs/data/pravah is {total / 1e6:.2f} MB, over the 6 MB limit")
    rep.info(f"size: labs/data/pravah totals {total / 1024 / 1024:.2f} MB (limit 6 MB)")


def run_all(rep: Report, pdfs: bool = True) -> dict[str, dict]:
    docs = load_docs(rep)
    check_docs(docs, rep)
    amounts = corpus_amounts(docs)
    check_error_codes(rep)
    faq = check_faq(docs, amounts, rep)
    rag = check_rag(docs, amounts, rep)
    gold = check_golden(docs, amounts, rep)
    check_overlap(faq, rag, gold, rep)
    if pdfs:
        check_pdfs(docs, rep)
    check_size(rep)
    return docs


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--quiet", action="store_true", help="print only problems and the summary")
    args = ap.parse_args()
    rep = Report(quiet=args.quiet)
    run_all(rep)
    rep.print()
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main())
