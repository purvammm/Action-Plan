"""Faithfulness for the gate: lab 6's judge v2, unchanged and pinned, on every answer a customer was shown.

The judge (prompts/mitra-judge-faithfulness.v2.md in lab 6, the course's local.small at temperature 0, seed 7) reads
the customer's message, the chunks the shown answer cites (sorted by id) and the answer split into sentences in
code, copies the deciding words of the chunks before each true or false, and never sees the reference answer. Lab 6
calibrated it against 72 labels written by the course's authoring agent; this lab calibrates it again against 40
labels on golden-set answers that you write yourself (labels/, `make calibrate`).

The gate needs one number per item, on every item, so that two versions can be paired on the same 150 items:

- a shown answer scores the share of its sentences the judge marked supported (lab 6's faithfulness);
- a decline or the hand-over message scores 1.0, because it asserts nothing about Pravah's products or policies;
- a judge failure (no valid reply after one retry with twice the room) scores None, is counted separately and is never
  turned into a 0, so that a broken judge cannot look like a regression (lesson 10.5).

A system that declined everything would score 1.0 here, which is why the gate also checks task success.
"""
from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass

from . import config as C
from .system import LazyLive, recorder
from mitra_v1 import judge as J6, prompts as P6  # noqa: E402  (config has put lab 6's package on the path)
from mitra_v1.recording import RunClient, runtime  # noqa: E402

VERSION = "v2"
PROMPT_ID = P6.FAITHFULNESS                          # mitra-judge-faithfulness.v2


@dataclass
class JudgedRun:
    """What lab 6's judge_faithfulness() reads from a run."""
    q: dict
    role: str
    answer_hits: list
    outcome: object
    id: str
    expected: str


def pin() -> dict:
    """Everything that can move a verdict: the judge's model, prompt text and decoding parameters (lesson 10.4).
    The weights' digest is recorded with the fixtures (fixtures/judge.json) and checked when the judge runs live."""
    text = P6.load_prompt(PROMPT_ID).text
    return {"prompt": PROMPT_ID, "prompt_sha": hashlib.sha256(text.encode("utf-8")).hexdigest()[:12],
            "model": C.JUDGE_MODEL, "params": {k: v for k, v in J6.GEN.items() if k != "max_output_tokens"},
            "max_output_tokens": "64 + 48 per sentence"}


def pin_id(p: dict | None = None) -> str:
    return hashlib.sha256(json.dumps(p or pin(), sort_keys=True).encode("utf-8")).hexdigest()[:12]


def client(mode: str) -> RunClient:
    live = None if mode == "replay" else LazyLive(C.JUDGE_MODEL)
    return RunClient(recorder("judge.jsonl", mode), live, C.JUDGE_MODEL, PROMPT_ID, runtime(C.JUDGE_MODEL, live))


def faithfulness(judge_client: RunClient, run) -> dict:
    """The item's faithfulness as the gate scores it (see the module docstring), with the judge's sentence verdicts."""
    o = run.outcome
    if o.status != "answered":
        return {"score": 1.0, "shown": None, "claims": [], "failed": False, "calls": 0, "seconds": 0.0,
                "reason": "nothing asserted (a decline or the hand-over message)"}
    jr = JudgedRun(q={"question": run.item["input"], "reference_answer": run.item["reference_answer"], "history": []},
                   role="customer", answer_hits=run.hits, outcome=o, id=run.id,
                   expected="answered" if run.item["expected_behaviour"] == "answer" else "not_in_documents")
    v = J6.judge_faithfulness(judge_client, jr, J6.Verdicts(), VERSION)
    failed = "faithfulness" in v.failures
    return {"score": None if failed else v.faithfulness, "shown": None if failed else v.faithfulness,
            "claims": v.claims, "failed": failed, "calls": v.judge_calls, "seconds": round(v.judge_seconds, 1),
            "reason": "the judge gave no valid reply" if failed else v.reason}
