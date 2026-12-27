"""The recorded model calls carry their provenance and replay through the real loop and the real fake API."""
from __future__ import annotations

import re
from collections import Counter

import pytest


def test_one_line_per_call_with_model_parameters_and_date(recorded):
    from booking_agent import config
    keys = Counter(r["key"] for r in recorded)
    assert max(keys.values()) == 1, "one line per recorded call"
    assert {k.split("|")[0] for k in keys} == {f"M7-{n:02d}" for n in range(1, 21)}, "all 20 conversations"
    for r in recorded:
        assert re.fullmatch(r"M7-\d\d\|t\d\|s\d", r["key"])
        assert r["model"] == config.MODEL and r["runtime"].startswith("ollama ") and len(r["digest"] or "") == 64
        assert r["params"] == {"think": False, **config.OPTIONS}
        assert r["prompts"] == {"system": config.SYSTEM_PROMPT, "tools": config.TOOLS_PROMPT,
                                "repair": config.REPAIR_PROMPT}
        assert re.fullmatch(r"2026-12-\d\d", r["recorded"]) and re.fullmatch(r"[0-9a-f]{16}", r["request_sha"])
        assert r["input_tokens"] > 0 and r["output_tokens"] > 0 and r["latency_ms"] > 0


def test_fixtures_hold_no_customer_phone_numbers():
    from conftest import FIXTURES
    from pravah_api import load_seed
    raw = FIXTURES.read_text(encoding="utf-8")
    for c in load_seed().customers:
        assert c["phone"] not in raw and c["phone"].replace(" ", "")[3:] not in raw


@pytest.mark.parametrize("sid", ["M7-01", "M7-13", "M7-14", "M7-15", "M7-19"])
def test_recorded_conversations_replay_and_pass(sid, scenarios, tmp_path):
    from booking_agent import config
    from booking_agent.recording import Recorder, read
    from booking_agent.run import run_conversation
    recorder = Recorder(config.FIXTURES, mode="replay")
    result = run_conversation(scenarios[sid], recorder, tmp_path, True, read(config.FIXTURES))
    assert result["complete"], result["failures"]
    assert result["passed"], result["failures"]
    assert recorder.live_calls == 0 and (tmp_path / "traces" / f"{sid}.jsonl").exists()
