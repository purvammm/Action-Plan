"""Step 4: F1 per intent and macro-F1 (evaluate.per_intent_f1, evaluate.macro_f1)."""
import json

import pytest

from conftest import FIXTURES
from pravah_router import data as D
from pravah_router import evaluate as E


def test_small_example_by_hand():
    gold = ["a", "a", "b", "b", "c"]
    pred = ["a", "b", "b", "b", E.INVALID]
    scores = E.per_intent_f1(gold, pred, ["a", "b", "c"])
    assert scores["a"] == pytest.approx({"precision": 1.0, "recall": 0.5, "f1": 2 / 3, "support": 2})
    assert scores["b"] == pytest.approx({"precision": 2 / 3, "recall": 1.0, "f1": 0.8, "support": 2})
    assert scores["c"] == pytest.approx({"precision": 0.0, "recall": 0.0, "f1": 0.0, "support": 1})
    assert E.macro_f1(gold, pred, ["a", "b", "c"]) == pytest.approx((2 / 3 + 0.8 + 0.0) / 3)


def test_every_intent_counts_equally():
    gold = ["a"] * 9 + ["b"]
    pred = ["a"] * 10                     # right on the common class, never on the rare one
    assert sum(g == p for g, p in zip(gold, pred)) / 10 == 0.9
    assert E.macro_f1(gold, pred, ["a", "b"]) == pytest.approx((2 * 0.9 / 1.9) / 2)


def test_recorded_run():
    recorded = json.loads((FIXTURES / "results.json").read_text(encoding="utf-8"))["test"]["systems"]
    rows = D.load_split("test")
    for name, file in (("few-shot", "test-fewshot.jsonl"), ("tuned", "test-tuned.jsonl")):
        recs = E.load_predictions(FIXTURES / file, rows)
        intents = [E.predicted_intent(E.normalise(E.parse_output(r["output"])[0])) for r in recs]
        got = E.macro_f1([r["intent"] for r in rows], intents, D.intent_ids())
        assert got == pytest.approx(recorded[name]["macro_f1"], abs=1e-9), name
