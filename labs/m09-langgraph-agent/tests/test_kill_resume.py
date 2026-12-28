"""Kill and resume for real, without a model: a scripted model, worker processes, SIGKILL, a SQLite checkpointer.

The same harness as the 30 conversations (pravah_graph.app): each graph run of the turn is a new process, and the
app kills the one that has just written the booking, before its node returns. The resumed process must find the
thread at the tools step, send book_slot again with the same key, and get the first booking back. With keys made
inside the node (uuid4, lesson 9.3's case 1) the same kill books twice, which shows the test can see the bug.
"""
import json
import os
from pathlib import Path

import pytest

from pravah_api.scenarios import check_scenario, load_jsonl
from pravah_graph import config
from pravah_graph.app import Harness, open_checkpointer, run_conversation
from pravah_graph.llm import Recorder, live_client
from pravah_graph.manual import ManualIndex, QueryVectors
from pravah_graph.tracing import events_from_spans

SCRIPT = {
    "supervisor": [json.dumps({"route": "booking_agent", "manual_task": "",
                               "booking_task": "Book a periodic service at Hadapsar on 21 January at 09:30"})],
    "booking_agent": [
        {"tool_calls": [{"id": "call_a1", "function": {"name": "lookup_vehicle", "arguments": {}}}]},
        {"tool_calls": [{"id": "call_a2", "function": {"name": "find_slots", "arguments": {
            "centre": "PNQ-HDP", "date_from": "2027-01-21", "date_to": "2027-01-21", "service_type": "periodic_service",
            "time_window": "morning"}}}]},
        {"tool_calls": [{"id": "call_a3", "function": {"name": "book_slot", "arguments": {
            "slot_id": "PNQ-HDP-20270121-0930", "vehicle_id": "PRVSW25A0002479", "service_type": "periodic_service"}}}]},
        "Book ho gaya: Hadapsar, Thursday 21 January 2027, 09:30. Booking ID {book_slot.booking_id}, estimate ₹899."],
}


def run_m912(tmp_path: Path, key_mode: str):
    script = tmp_path / "script.json"
    script.write_text(json.dumps(SCRIPT), encoding="utf-8")
    os.environ["PRAVAH_GRAPH_SCRIPT"] = str(script)
    try:
        sc = next(s for s in load_jsonl(config.SCENARIOS) if s["id"] == "M9-12")
        recorder = Recorder(tmp_path / "calls.jsonl", live_client(), mode="record")
        with open_checkpointer("sqlite", tmp_path / "checkpoints.db") as saver:
            h = Harness(recorder=recorder, checkpointer=saver, checkpointer_kind="sqlite", out=tmp_path,
                        index=ManualIndex.load(), vectors=QueryVectors(), fixtures={},
                        record_path=tmp_path / "calls.jsonl", key_mode=key_mode)
            r = run_conversation(sc, h)
        return sc, r
    finally:
        os.environ.pop("PRAVAH_GRAPH_SCRIPT", None)


def test_a_process_killed_after_the_write_resumes_and_books_once(tmp_path):
    sc, r = run_m912(tmp_path, "durable")
    bookings = [a for a in r["audit"] if a["op"] == "book_slot" and a["ok"] and a["write"] and not a.get("replay")]
    replays = [a for a in r["audit"] if a["op"] == "book_slot" and a.get("replay")]
    assert len(bookings) == 1 and len(replays) == 1
    assert [t.processes for t in r["turns"]] == [["p1", "p2", "p3"]]
    names = [s["name"] for s in r["spans"]]
    assert "pravah.crash" in names and "pravah.run recover" in names
    killed = [s for s in r["spans"] if s["attributes"].get("error.type") == "process_killed"]
    assert {s["name"] for s in killed} >= {"pravah.run resume", "execute_tool book_slot"}
    result = check_scenario(sc, events_from_spans(r["spans"]), audit=r["audit"])
    assert result.passed, result.failures


def test_the_control_with_keys_made_inside_the_node_books_twice(tmp_path):
    sc, r = run_m912(tmp_path, "fresh")
    bookings = [a for a in r["audit"] if a["op"] == "book_slot" and a["ok"] and a["write"] and not a.get("replay")]
    assert len(bookings) == 2
    result = check_scenario(sc, events_from_spans(r["spans"]), audit=r["audit"])
    assert not result.passed and any("book_slot: 2 effective writes" in f for f in result.failures)
