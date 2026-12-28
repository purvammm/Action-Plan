"""The recordings carry their provenance, the stored baseline is what the recordings give, the labels belong to the
recorded answers, the gate's rules are the ones the README describes, and the hotfix prompt is the library's."""
from __future__ import annotations

import json
import re
import tomllib
from collections import Counter

import yaml

from conftest import FIXTURES, LAB, jsonl

MODELS = {"answers.jsonl": "qwen3.5:0.8b", "rewrites.jsonl": "qwen3.5:4b", "judge.jsonl": "qwen3.5:4b"}


def test_recordings_carry_model_parameters_and_date():
    for name, model in MODELS.items():
        recs = jsonl(FIXTURES / name)
        assert recs, f"fixtures/{name} is empty"
        assert max(Counter(r["key"] for r in recs).values()) == 1, f"one line per call in {name}"
        for r in recs:
            assert r["model"] == model and r["runtime"] == "ollama 0.40.25"
            assert re.fullmatch(r"2026-12-\d\d", r["recorded"]) and re.fullmatch(r"[0-9a-f]{16}", r["request_sha"])
            assert r["params"]["temperature"] == 0 and r["params"]["seed"] == 7 and r["stop"] in ("complete", "truncated")
    prompts = Counter(r["key"].split("|")[0] for r in jsonl(FIXTURES / "answers.jsonl"))
    assert set(prompts) == {"mitra-answer.v1", "mitra-answer-hotfix.v1"}


def test_judge_is_pinned():
    from evalgate import judge
    meta = json.loads((FIXTURES / "judge.json").read_text(encoding="utf-8"))
    assert meta["pin_id"] == judge.pin_id() and meta["digest"].startswith("d8b0f5e9760c")
    assert {r["key"].split("|")[0] for r in jsonl(FIXTURES / "judge.jsonl")} == {judge.PROMPT_ID}


def test_stored_baseline_is_what_the_recordings_give():
    from evalgate import calibrate, config as C
    rules = C.rules()
    baseline = json.loads((LAB / rules["baseline"]["file"]).read_text(encoding="utf-8"))
    assert baseline["meta"]["prompt"] == C.release()["answer_prompt"] == "mitra-answer.v1"
    fresh = calibrate.results_for("mitra-answer.v1")
    for gid, x in fresh.items():
        b = baseline["items"][gid]
        assert (b["reply"], b["task_success"], b["faithfulness"]) == (x["reply"], x["task_success"], x["faithfulness"])


def test_labels_belong_to_recorded_answers():
    labels = jsonl(LAB / "labels" / "calibration.jsonl")
    assert len(labels) == 40 and len({x["item"] for x in labels}) == 40
    assert all(isinstance(x["faithful"], bool) and isinstance(x["success"], bool) for x in labels)
    assert all("an LLM" in x["labelled_by"] for x in labels)
    from evalgate import calibrate
    graded = calibrate.verdicts_for(labels)          # raises if a label's answer no longer matches the recording
    assert len(graded) == 40


def test_rules_are_the_documented_ones():
    rules = tomllib.loads((LAB / "gate.toml").read_text(encoding="utf-8"))
    assert rules["floors"] == {"unanswerable": 0.75}
    assert rules["noninferiority"] == {"task_success": 0.10, "faithfulness": 0.10}
    assert rules["bootstrap"] == {"resamples": 10000, "seed": 7, "level": 0.95}
    assert rules["sets"] == {"pull_request": "smoke", "nightly": "full"}


def test_hotfix_prompt_matches_the_course_library():
    from evalgate.system import load_answer_prompt
    lib = LAB.parents[1] / "src" / "content" / "prompts" / "m10.yaml"
    if not lib.exists():                              # the course app's download carries the lab folder only
        return
    entries = {p["id"]: p for p in yaml.safe_load(lib.read_text(encoding="utf-8"))["prompts"]}
    p = load_answer_prompt("mitra-answer-hotfix.v1")
    assert entries["mitra-answer-hotfix.v1"]["template"].strip() == p.text
    assert entries["mitra-answer-hotfix.v1"]["version"] == p.version
