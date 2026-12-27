"""Recorded answers (recording.Recorded): replay by key, refuse a changed request, and resume a recording."""
from __future__ import annotations

import json

import pytest
from llmkit import LLMRequest, Message, Result, Usage

GEN = {"temperature": 0, "seed": 7, "max_output_tokens": 400, "options": {"num_ctx": 8192}}


class Live:
    provider = "ollama"

    def __init__(self):
        self.calls = 0

    def complete(self, req):
        self.calls += 1
        return Result(text=f'{{"citations": [], "answer": "reply {self.calls}"}}', stop="complete",
                      usage=Usage(input=900, output=40), provider="ollama", model="qwen3.5:4b", latency_ms=1200.0)


def request(question: str) -> LLMRequest:
    return LLMRequest(system="rules", messages=[Message(role="user", content=question)], json_schema={"type": "object"},
                      **GEN)


def test_record_then_replay(tmp_path):
    from mitra.recording import Recorded
    path, live = tmp_path / "answers.jsonl", Live()
    rec = Recorded(path, live, "qwen3.5:4b", "mitra-answer.v1")
    rec.begin("RQ-001", "customer", ["a#1"])
    first = rec.complete(request("What does E-35 mean?"))
    line = json.loads(path.read_text(encoding="utf-8"))
    assert line["key"] == "mitra-answer.v1|qwen3.5:4b|RQ-001|customer|1"
    assert line["model"] == "qwen3.5:4b" and line["params"] == {**GEN, "temperature": 0.0}
    assert line["recorded"] and line["request_sha"] and line["chunks"] == ["a#1"]
    replay = Recorded(path, None, "qwen3.5:4b", "mitra-answer.v1")
    replay.begin("RQ-001", "customer", ["a#1"])
    assert replay.complete(request("What does E-35 mean?")).text == first.text
    assert replay.calls == 0


def test_replay_refuses_a_changed_request(tmp_path):
    from mitra.recording import Recorded, StaleRecording
    path = tmp_path / "answers.jsonl"
    rec = Recorded(path, Live(), "qwen3.5:4b", "mitra-answer.v1")
    rec.begin("RQ-001", "customer", ["a#1"])
    rec.complete(request("What does E-35 mean?"))
    replay = Recorded(path, None, "qwen3.5:4b", "mitra-answer.v1")
    replay.begin("RQ-001", "customer", ["a#2"])
    with pytest.raises(StaleRecording):
        replay.complete(request("What does E-35 mean on a Swift?"))


def test_missing_answer_is_an_error(tmp_path):
    from mitra.recording import MissingRecording, Recorded
    replay = Recorded(tmp_path / "none.jsonl", None, "qwen3.5:4b", "mitra-answer.v1")
    replay.begin("RQ-002", "customer", [])
    with pytest.raises(MissingRecording):
        replay.complete(request("What does E-28 indicate?"))


def test_recording_resumes_where_it_stopped(tmp_path):
    from mitra.recording import Recorded
    path, live = tmp_path / "answers.jsonl", Live()
    first = Recorded(path, live, "qwen3.5:4b", "mitra-answer.v1")
    first.begin("RQ-001", "customer", [])
    first.complete(request("one"))
    again = Recorded(path, live, "qwen3.5:4b", "mitra-answer.v1")      # a new session, same file
    for qid, text in (("RQ-001", "one"), ("RQ-002", "two")):
        again.begin(qid, "customer", [])
        again.complete(request(text))
    assert live.calls == 2 and again.calls == 1, "the recorded answer was reused, only the new question was asked"
    assert len(path.read_text(encoding="utf-8").splitlines()) == 2
