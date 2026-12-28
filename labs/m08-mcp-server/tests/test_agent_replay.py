"""Lab 7's agent through this server: the recorded model calls carry their provenance and replay byte for byte."""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

import pytest

from pravah_mcp import config


@pytest.fixture(scope="module")
def recorded():
    return [json.loads(line) for line in config.MODEL_CALLS.read_text(encoding="utf-8").splitlines() if line.strip()]


def test_one_line_per_call_with_model_parameters_and_date(recorded):
    from booking_agent import config as agent_config
    from pravah_mcp.agent_run import SCENARIOS
    keys = Counter(r["key"] for r in recorded)
    assert max(keys.values()) == 1 and {k.split("|")[0] for k in keys} == set(SCENARIOS)
    for r in recorded:
        assert re.fullmatch(r"M7-\d\d\|t\d\|s\d", r["key"]) and re.fullmatch(r"[0-9a-f]{16}", r["request_sha"])
        assert r["model"] == agent_config.MODEL and r["runtime"].startswith("ollama ") and len(r["digest"] or "") == 64
        assert r["params"] == {"think": False, **agent_config.OPTIONS}
        assert r["prompts"]["system"] == agent_config.SYSTEM_PROMPT and "tools/list" in r["prompts"]["tools"]
        assert re.fullmatch(r"2026-12-2\d", r["recorded"]) and r["input_tokens"] > 0 and r["latency_ms"] > 0


def test_fixtures_hold_no_customer_phone_numbers(recorded):
    from pravah_api import load_seed
    raw = config.MODEL_CALLS.read_text(encoding="utf-8")
    for c in load_seed().customers:
        assert c["phone"] not in raw and c["phone"].replace(" ", "")[3:] not in raw


@pytest.mark.parametrize("sid", ["M7-01", "M7-14"])
def test_a_booking_conversation_replays_through_the_stdio_server_and_passes(sid, tmp_path):
    from booking_agent import config as agent_config
    from booking_agent.recording import Recorder, read
    from pravah_api.scenarios import load_jsonl
    from pravah_mcp.agent_run import run_conversation
    from pravah_mcp.auth import DemoAuthorisationServer

    scenario = next(s for s in load_jsonl(agent_config.SCENARIOS) if s["id"] == sid)
    recorder = Recorder(config.MODEL_CALLS, mode="replay")
    auth = DemoAuthorisationServer(tmp_path / "as")
    result = run_conversation(scenario, recorder, "stdio", tmp_path, read(config.MODEL_CALLS), auth,
                              Path(tmp_path / "as" / "public.pem"))
    assert result["complete"] and result["passed"], result["failures"]
    assert recorder.live_calls == 0 and result["bookings"] == 1
    if sid == "M7-14":
        assert (result["retries"], result["replays"]) == (1, 1), "the 504 was retried with the same key"
