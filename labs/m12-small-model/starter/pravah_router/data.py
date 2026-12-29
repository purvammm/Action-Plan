"""The ticket data: splits, the label clean-up, the two targets and the fixed few-shot examples.

`labs/data/pravah/tickets/` holds 1,200 training, 150 validation and 240 test tickets; whole template families are
held out, so validation and test tickets are ways of asking that training never shows. 36 training tickets carry a
deliberately flipped intent (`label-noise.jsonl`); like lesson 12.2, the lab drops them, leaving 1,164.
`family` and `template` are analysis metadata and never reach a model.
"""
from __future__ import annotations

import hashlib
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from . import config as C

LANGUAGES = ("en", "hinglish", "hi")                 # the order of the examples in intents.json


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


@lru_cache(maxsize=None)
def intents_spec() -> dict[str, Any]:
    return json.loads((C.DATA / "schemas" / "intents.json").read_text(encoding="utf-8"))


def intent_ids() -> list[str]:
    """The 12 intents in precedence order (the order of the issue_category enum)."""
    return [i["id"] for i in intents_spec()["intents"]]


@lru_cache(maxsize=None)
def flipped_ids() -> frozenset[str]:
    return frozenset(r["id"] for r in read_jsonl(C.DATA / "tickets" / "label-noise.jsonl"))


@lru_cache(maxsize=None)
def _split(name: str) -> tuple[dict[str, Any], ...]:
    return tuple(read_jsonl(C.DATA / "tickets" / f"{name}.jsonl"))


def load_split(name: str, clean: bool = True) -> list[dict[str, Any]]:
    """Rows of train, validation or test. For train, `clean=True` drops the 36 flipped labels."""
    rows = list(_split(name))
    if name == "train" and clean:
        rows = [r for r in rows if r["id"] not in flipped_ids()]
    return rows


def dumps(obj: Any) -> str:
    """Compact JSON, keys in the given order, non-ASCII kept (Devanagari names stay readable)."""
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def routing_target(row: dict[str, Any]) -> str:
    """The CPU path's completion: one line of JSON with the five routing fields, always in the same order."""
    # Step 1: dumps() the five fields of row['label'] named in C.ROUTING_FIELDS, in that order.
    raise NotImplementedError("Step 1: write routing_target() (see the comment above and README, step 1)")


def intake_target(row: dict[str, Any]) -> str:
    """The GPU path's completion: the whole validated ServiceRequest label, in the schema's field order."""
    return dumps(row["label"])


def target(row: dict[str, Any], kind: str) -> str:
    return routing_target(row) if kind == "routing" else intake_target(row)


def user_message(row: dict[str, Any], kind: str) -> str:
    """What the user turn says. The intake target needs the received time (preferred_date is resolved against
    it); the routing target has no date field, so it sends the ticket text alone."""
    if C.TARGETS[kind]["received"]:
        return f"Received: {row['received_at']}\nTicket: {row['text']}"
    return row["text"]


@lru_cache(maxsize=None)
def fewshot_examples() -> tuple[dict[str, Any], ...]:
    """The 36 fixed examples of the few-shot prompt: for each intent, one clean training ticket per language,
    each from a different template family, the first in file order. Every test ticket sees the same 36."""
    picked: list[dict[str, Any]] = []
    train = load_split("train")
    for intent in intent_ids():
        used: set[str] = set()
        for lang in LANGUAGES:
            row = next(r for r in train
                       if r["intent"] == intent and r["language"] == lang and r["family"] not in used)
            used.add(row["family"])
            picked.append(row)
    return tuple(picked)


def fingerprint(rows: list[dict[str, Any]]) -> str:
    """A short SHA-256 over ids and texts, so a recorded run names the exact data it saw."""
    h = hashlib.sha256()
    for r in rows:
        h.update(f"{r['id']}\t{r['text']}\n".encode())
    return h.hexdigest()[:16]
