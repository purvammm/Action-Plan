#!/usr/bin/env python3
"""Record the data behind the chunking lab (widget `chunking`, lesson 5.3).

  /root/.cache/venvs/course/bin/python research/scripts/record_chunking.py

Stores four course documents as plain Markdown (front matter and heading anchors removed), ten questions whose
answers must land in one retrieved chunk (every listed string must appear in the same chunk), and, for
comparison, each document's token count with a production tokeniser (tiktoken o200k_base). The chunkers, the
token counter (the course's own byte-level BPE from lesson 1.1) and BM25 all run in the browser.
Writes research/recordings/chunking.json.
"""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

import tiktoken

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "labs" / "data" / "pravah" / "docs"
OUT = ROOT / "research" / "recordings" / "chunking.json"

SOURCES = [
    ("price-list-2026", "Price list 2026 (one long table)", None),
    ("warranty-v2", "Warranty policy v2", None),
    ("manual-swift-pro", "Swift Pro manual: specifications, charging, error codes, monsoon care",
     ["specifications", "charging", "error-codes", "monsoon-care"]),
]

QUESTIONS = [
    ("How much are front brake pads for the Swift Pro, and is fitting extra?", ["BRK-01", "750", "Swift Pro (₹)"], "price-list-2026"),
    ("What does a battery health check cost?", ["SRV-03", "299"], "price-list-2026"),
    ("Can I use FastCharge at the Kondapur centre?", ["SRV-13", "Not available at Kondapur"], "price-list-2026"),
    ("What does a replacement battery pack cost for a Swift Pro outside warranty?", ["ELE-11", "78,000", "Swift Pro (₹)"], "price-list-2026"),
    ("Is a roadside call-out free while my scooter is under warranty?", ["SRV-10", "Free within city limits during the vehicle warranty"], "price-list-2026"),
    ("How long is the battery warranty on a Swift Pro?", ["5 years or 50,000 km"], "warranty-v2"),
    ("E-17 appeared three days ago. Is the water damage still covered?", ["E-17", "within 48 hours"], "warranty-v2"),
    ("How quickly does the centre decide on a warranty claim after inspecting the scooter?", ["7 working days"], "warranty-v2"),
    ("What does E-17 do to charging and to the top speed?", ["blocks charging", "10 km/h"], "manual-swift-pro"),
    ("Which IP rating does the Swift Pro battery pack have?", ["IP67"], "manual-swift-pro"),
]


def clean(md: str, keep: list[str] | None) -> str:
    md = re.sub(r"\A---\n.*?\n---\n", "", md, flags=re.S)
    if keep:
        parts = re.split(r"(?m)^(?=## )", md)
        md = "".join(p for p in parts if any(re.search(r"\{#" + k + r"\}", p.splitlines()[0]) for k in keep if p.startswith("## ")))
        title = "# Swift Pro owner's manual (extract)\n\n"
        md = title + md
    md = re.sub(r"\s*\{#[a-z0-9-]+\}", "", md)
    md = re.sub(r"(?m)^> Illustrative course document\..*\n\n?", "", md)
    return md.strip() + "\n"


def main():
    enc = tiktoken.get_encoding("o200k_base")
    docs = []
    for doc_id, label, keep in SOURCES:
        text = clean((DOCS / f"{doc_id}.md").read_text(encoding="utf-8"), keep)
        docs.append({"id": doc_id, "label": label, "text": text, "o200k_tokens": len(enc.encode(text)),
                     "chars": len(text)})
    for q, req, doc in QUESTIONS:
        d = next(x for x in docs if x["id"] == doc)
        missing = [r for r in req if r.lower() not in d["text"].lower()]
        assert not missing, f"{q}: {missing} not in {doc}"
    rec = {"recorded": dt.date.today().isoformat(), "source": "research/scripts/record_chunking.py",
           "docs": docs, "questions": [{"q": q, "must": req, "doc": doc} for q, req, doc in QUESTIONS]}
    OUT.write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for d in docs:
        print(f"{d['id']}: {d['chars']} chars, {d['o200k_tokens']} o200k_base tokens")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
