"""Recorded conversations replay through the real graph, MCP server and fake API (SQLite checkpoints here;
verify.sh runs all 30 with Postgres). A step that decides differently from the solution shows up here as a stale or
missing recording, or as a failed check."""
import pytest

from pravah_api.scenarios import check_scenario
from pravah_graph import config
from pravah_graph.app import Harness, open_checkpointer, run_conversation
from pravah_graph.llm import Recorder, read
from pravah_graph.manual import QueryVectors
from pravah_graph.tracing import events_from_spans


@pytest.mark.parametrize("sid", ["M9-01", "M9-05", "M9-08", "M9-09"])
def test_a_recorded_conversation_replays_and_passes(sid, scenarios, index, tmp_path):
    if not config.MODEL_CALLS.exists():
        pytest.skip("no recordings in fixtures/")
    recorder = Recorder(config.MODEL_CALLS, mode="replay")
    with open_checkpointer("sqlite", tmp_path / "checkpoints.db") as saver:
        h = Harness(recorder=recorder, checkpointer=saver, checkpointer_kind="sqlite", out=tmp_path, index=index,
                    vectors=QueryVectors(), fixtures=read(config.MODEL_CALLS))
        r = run_conversation(scenarios[sid], h)
    assert r["problem"] is None, r["problem"]
    result = check_scenario(scenarios[sid], events_from_spans(r["spans"]), audit=r["audit"])
    assert result.passed, result.failures
