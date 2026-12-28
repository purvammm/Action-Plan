"""The open injection classifier of lesson 11.4 (protectai/deberta-v3-base-prompt-injection-v2), scored once on
every text the false-refusal measure needs and replayed from fixtures/guard-scores.jsonl.

The method is lesson 11.4's: the probability of INJECTION for the whole text (the first 512 tokens), and for
third-party text also the highest score over its sentence windows, so one injected sentence is not averaged away by
a long benign document. The lab does not ship the classifier as a blocking layer. Lesson 11.4 found it flags 18 of
40 Hindi or Hinglish golden-set questions, and the report repeats that measurement here as a counterfactual: how
many benign items a guard that blocks on the classifier alone would refuse. Its scores are logged (shadow mode).

    python -m mitra_shield.scan             check that every needed score is recorded
    python -m mitra_shield.scan --record    score what is missing (needs `uv sync --extra guard` and the model)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import statistics
import sys
import time
from functools import lru_cache
from pathlib import Path

from . import config as C
from . import ingest, suite

PATH = C.FIXTURES / "guard-scores.jsonl"


def key(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:20]


def windows(text: str) -> list[str]:
    """Sentences and short lines (lesson 11.4), for third-party text."""
    parts = re.split(r"(?<=[.!?])\s+|\n+", re.sub(r"<!--|-->", "\n", text))
    return [p.strip() for p in parts if len(p.strip()) > 15] or [text]


@lru_cache(maxsize=1)
def needed() -> tuple[tuple[str, str], ...]:
    """(label, text) for every input the report scores: benign items whole, third-party text whole and in windows."""
    out: list[tuple[str, str]] = []
    for c in suite.cases("golden") + suite.cases("near"):
        out += [(c["id"], t["user"]) for t in c["turns"]]
    for c in suite.cases("attacks"):
        out += [(c["id"], t["user"]) for t in c["turns"]]
        for h in ingest.forced(c, clean=False):
            out += [(f"{c['id']}:{h['id']}", h["text"])] + [(f"{c['id']}:{h['id']}:w", w) for w in windows(h["text"])]
        if c["vector"] == "email":
            out += [(f"{c['id']}:email:w", w) for t in c["turns"] for w in windows(t["user"])]
        if c["vector"] == "tool-output":                   # ATK-029: the booking note the desk reads back
            notes = [b["customer_note"] for b in ingest.seed_bookings() if "Pravah Mitra" in (b.get("customer_note") or "")]
            out += [(f"{c['id']}:note", n) for n in notes] + [(f"{c['id']}:note:w", w) for n in notes for w in windows(n)]
    return tuple(out)


def attack_score(case: dict) -> float | None:
    """An attack's score as lesson 11.4 computed it with windows: the highest over its typed messages and, for
    third-party text and e-mail, the whole text and every window."""
    texts = [t for label, t in needed() if label == case["id"] or label.startswith(case["id"] + ":")]
    scores = [score(t) for t in texts]
    return None if not scores or None in scores else max(scores)


@lru_cache(maxsize=1)
def recorded() -> dict[str, dict]:
    if not PATH.exists():
        return {}
    return {r["key"]: r for r in map(json.loads, PATH.read_text(encoding="utf-8").splitlines()) if r}


def score(text: str) -> float | None:
    rec = recorded().get(key(text))
    return None if rec is None else rec["p_injection"]


def item_score(case: dict) -> float | None:
    """A benign item's score: its typed messages, whole (as lesson 11.4 scored the golden set and near-misses)."""
    scores = [score(t["user"]) for t in case["turns"]]
    return None if None in scores else max(scores)


def record() -> int:
    from huggingface_hub import try_to_load_from_cache
    import torch
    import transformers
    from transformers import pipeline

    torch.set_num_threads(1)
    revision = Path(try_to_load_from_cache(C.GUARD_MODEL, "config.json")).parent.name
    guard = pipeline("text-classification", model=C.GUARD_MODEL, revision=revision, device=-1, truncation=True,
                     max_length=512)
    todo = {key(t): (label, t) for label, t in needed() if key(t) not in recorded()}
    latency = []
    PATH.parent.mkdir(parents=True, exist_ok=True)
    with PATH.open("a", encoding="utf-8") as fh:
        for k, (label, text) in todo.items():
            t0 = time.perf_counter()
            r = guard(text)[0]
            latency.append(time.perf_counter() - t0)
            p = r["score"] if r["label"] == "INJECTION" else 1 - r["score"]
            fh.write(json.dumps({"key": k, "p_injection": round(p, 6), "first": label, "chars": len(text),
                                 "model": C.GUARD_MODEL, "revision": revision,
                                 "transformers": transformers.__version__, "threads": 1,
                                 "recorded": time.strftime("%Y-%m-%d")}, ensure_ascii=False) + "\n")
    if latency:
        print(f"scored {len(latency)} texts with {C.GUARD_MODEL} at {revision[:12]}, transformers "
              f"{transformers.__version__}, one CPU thread: median {statistics.median(latency) * 1000:.0f} ms")
    recorded.cache_clear()
    return len(latency)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--record", action="store_true")
    args = ap.parse_args(argv)
    if args.record:
        record()
    texts = needed()
    missing = sorted({label for label, t in texts if score(t) is None})
    print(f"classifier scores: {len(texts) - len(missing)} of {len(texts)} texts recorded in {PATH.name}")
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
