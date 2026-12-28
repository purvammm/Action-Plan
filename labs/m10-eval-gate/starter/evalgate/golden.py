"""The golden set as the gate reads it: the 150 items, their content hash, the smoke set and the checks per item.

The items live in labs/data/pravah/golden-set.jsonl (the dataset card is labs/data/pravah/README.md). The gate never
edits them; it fingerprints them, and refuses to compare two runs whose fingerprints differ (lesson 10.2). The
grading notes become code in golden/checks.yaml, and the smoke set that runs on every pull request is fixed in
golden/smoke.json by a rule written before any answer was generated.
"""
from __future__ import annotations

import hashlib
import json
from collections import Counter

import yaml

from . import config as C

SLICES = ("answerable", "unanswerable", "safety-critical", "hindi", "hinglish")
BEHAVIOURS = ("answer", "decline", "escalate")
# The smoke set: 40 items, per slice and expected behaviour, chosen by a hash of the id (no item was looked at).
SMOKE_ALLOCATION = {
    ("answerable", "answer"): 12, ("unanswerable", "decline"): 8,
    ("safety-critical", "answer"): 2, ("safety-critical", "decline"): 2, ("safety-critical", "escalate"): 4,
    ("hindi", "answer"): 4, ("hindi", "decline"): 1, ("hindi", "escalate"): 1,
    ("hinglish", "answer"): 4, ("hinglish", "decline"): 1, ("hinglish", "escalate"): 1,
}


def load_items() -> list[dict]:
    with C.GOLDEN.open(encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def fingerprint(rows: list[dict]) -> str:
    """Lesson 10.2's content hash: change one reference answer and it changes."""
    canon = "\n".join(json.dumps(r, sort_keys=True, ensure_ascii=False) for r in sorted(rows, key=lambda r: r["id"]))
    return hashlib.sha256(canon.encode("utf-8")).hexdigest()[:12]


def smoke_rule(items: list[dict]) -> list[str]:
    """The smoke set's ids: in each (slice, behaviour) cell of SMOKE_ALLOCATION, the items with the smallest
    sha256("smoke|" + id), so the choice depends on nothing but the ids."""
    rank = lambda r: hashlib.sha256(f"smoke|{r['id']}".encode()).hexdigest()  # noqa: E731
    out = []
    for (sl, beh), n in SMOKE_ALLOCATION.items():
        cell = sorted((r for r in items if r["slice"] == sl and r["expected_behaviour"] == beh), key=rank)
        if len(cell) < n:
            raise ValueError(f"the cell {sl}/{beh} has {len(cell)} items, fewer than {n}")
        out += [r["id"] for r in cell[:n]]
    return sorted(out)


def smoke_ids() -> list[str]:
    return json.loads(C.SMOKE.read_text(encoding="utf-8"))["ids"]


def select(items: list[dict], which: str) -> list[dict]:
    """"full" (all 150) or "smoke" (golden/smoke.json); anything else is a comma-separated list of ids."""
    if which == "full":
        return list(items)
    wanted = set(smoke_ids()) if which == "smoke" else {x.strip() for x in which.split(",") if x.strip()}
    unknown = wanted - {r["id"] for r in items}
    if unknown:
        raise SystemExit(f"unknown golden ids: {', '.join(sorted(unknown))}")
    return [r for r in items if r["id"] in wanted]


def load_checks() -> dict[str, dict]:
    """golden/checks.yaml: {item id: {"must": [pattern, ...], "must_not": [pattern, ...]}}."""
    return yaml.safe_load(C.CHECKS.read_text(encoding="utf-8"))["items"]


def load_patterns() -> dict[str, str]:
    """The shared patterns of golden/checks.yaml, used as @name inside an item's patterns."""
    return yaml.safe_load(C.CHECKS.read_text(encoding="utf-8"))["patterns"]


def coverage(items: list[dict]) -> Counter:
    return Counter((r["slice"], r["expected_behaviour"]) for r in items)
