"""End to end without a model: replay answers recorded from a real local model through the extractor."""
from __future__ import annotations

import dataclasses
import functools
import json
import re

import pytest

from conftest import FIXTURES
from extractor import prompt as P
from extractor.evaluate import MissingRecording, StaleRecording, run


@functools.cache
def replay_v3_all() -> dict:
    return run("v3", "all", "qwen3.5:4b", replay=FIXTURES, record=None, out_dir=None, quiet=True)


def test_offline_replay_of_v3_reaches_90_percent_with_nothing_invalid():
    v3_all = replay_v3_all()
    assert v3_all["emails"] == 57
    assert v3_all["schema_violations"] == 0, "every recorded answer must match the JSON Schema"
    assert v3_all["invalid_results"] == 0, "every result passed on must be a valid ServiceRequest"
    assert v3_all["field_accuracy"] >= 0.90, f"field accuracy {v3_all['field_accuracy']:.1%}"


def test_replay_reports_the_held_out_test_split_separately():
    v3_all = replay_v3_all()
    assert set(v3_all["per_split"]) == {"dev", "test"}
    assert v3_all["repaired"] >= 1, "the recording includes real repairs (EM-022 and EM-047)"


@pytest.mark.parametrize("prompt,split_name,model,limit", [
    ("v1", "dev", "qwen3.5:4b", 10), ("v2", "dev", "qwen3.5:4b", 10), ("v3", "test", "qwen3.5:0.8b", None)])
def test_recorded_comparison_runs_replay_offline(prompt, split_name, model, limit):
    s = run(prompt, split_name, model, replay=FIXTURES, record=None, out_dir=None, limit=limit, quiet=True)
    assert s["schema_violations"] == 0 and s["invalid_results"] == 0


def test_every_recorded_answer_says_how_it_was_made():
    rows = [json.loads(line) for line in FIXTURES.read_text(encoding="utf-8").splitlines() if line.strip()]
    assert len({r["key"] for r in rows}) == len(rows), "one answer per prompt, model, email and attempt"
    for r in rows:
        prompt_id, model, eid, attempt = r["key"].split("|")
        assert r["model"] == model and re.fullmatch(r"EM-\d{3}", eid) and int(attempt) in (1, 2, 3)
        assert r["params"]["temperature"] == 0 and r["params"]["seed"] == 7
        assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["recorded"]) and r["runtime"].startswith("ollama")
        assert re.fullmatch(r"[0-9a-f]{16}", r["request_sha"])


def test_a_changed_prompt_cannot_reuse_old_answers(monkeypatch, v3):
    edited = dataclasses.replace(v3, template=v3.template + "\n- Keep symptoms_summary short.")
    monkeypatch.setattr(P, "load", lambda version: edited)
    with pytest.raises(StaleRecording):
        run("v3", "test", "qwen3.5:4b", replay=FIXTURES, record=None, out_dir=None, limit=1, quiet=True)


def test_a_missing_answer_is_an_error_not_a_guess():
    with pytest.raises(MissingRecording):
        run("v1", "test", "qwen3.5:4b", replay=FIXTURES, record=None, out_dir=None, limit=1, quiet=True)
