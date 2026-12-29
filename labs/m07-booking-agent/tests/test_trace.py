"""Traces: OpenTelemetry GenAI-shaped spans, opt-in content, redaction, and the events the checker reads."""
from __future__ import annotations

import json
import re

import pytest
from fakes import call, calls, make_agent, text

from booking_agent.agent import business_redactor
from booking_agent.trace import events_from_spans
from pravah_api import load_seed

BOOK = {"slot_id": "BLR-WFD-20270118-0900", "vehicle_id": "PRVSW25A0001234", "service_type": "periodic_service"}
SLOTS = {"centre": "BLR-WFD", "date_from": "2027-01-18", "date_to": "2027-01-18", "service_type": "periodic_service",
         "time_window": "morning"}
ISO = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$")


def booking_run(store, capture=True):
    script = [calls(call("find_slots", SLOTS, "c1")), calls(call("book_slot", BOOK, "c2")),
              text("Booked: PRV-BLR-2027-002217, Monday 18 January, 09:00, Whitefield, ₹899.")]
    agent, s, _, tracer = make_agent(store, script, capture=capture)
    agent.run_turn(s, "Book the first free morning slot at Whitefield on Monday 18 January for PRVSW25A0001234.")
    agent.finish(s)
    return tracer.records()


def test_spans_have_the_otel_shape(store):
    spans = booking_run(store)
    ids = {s["span_id"] for s in spans}
    assert len({s["trace_id"] for s in spans}) == 1 and re.fullmatch(r"[0-9a-f]{32}", spans[0]["trace_id"])
    for s in spans:
        assert re.fullmatch(r"[0-9a-f]{16}", s["span_id"]) and ISO.match(s["start_time"]) and ISO.match(s["end_time"])
        assert s["parent_span_id"] is None or s["parent_span_id"] in ids
        assert s["kind"] in ("INTERNAL", "CLIENT") and s["status"]["code"] in ("UNSET", "OK", "ERROR")
        assert s["end_time"] >= s["start_time"]
    assert [s["parent_span_id"] for s in spans].count(None) == 1, "one root per conversation"


def test_span_names_and_genai_attributes(store):
    spans = booking_run(store)
    names = [s["name"] for s in spans]
    assert names == ["pravah.conversation TEST-1", "invoke_agent Pravah Mitra", "chat qwen3.5:4b",
                     "execute_tool find_slots", "pravah.api find_slots", "chat qwen3.5:4b", "execute_tool book_slot",
                     "pravah.approval book_slot", "pravah.api book_slot", "chat qwen3.5:4b"]
    chat = next(s for s in spans if s["name"].startswith("chat"))["attributes"]
    assert chat["gen_ai.operation.name"] == "chat" and chat["gen_ai.provider.name"] == "ollama"
    assert chat["gen_ai.request.model"] == "qwen3.5:4b" and chat["gen_ai.request.temperature"] == 0.0
    assert chat["gen_ai.usage.input_tokens"] == 1000 and chat["gen_ai.usage.output_tokens"] == 40
    tool = next(s for s in spans if s["name"] == "execute_tool book_slot")["attributes"]
    assert tool["gen_ai.operation.name"] == "execute_tool" and tool["gen_ai.tool.name"] == "book_slot"
    assert tool["gen_ai.tool.call.id"] == "c2" and tool["gen_ai.tool.type"] == "function"
    assert tool["pravah.approval.required"] is True and tool["pravah.idempotency_key"].startswith("apv-")
    turn = next(s for s in spans if s["name"].startswith("invoke_agent"))["attributes"]
    assert turn["gen_ai.usage.input_tokens"] == 3000 and turn["pravah.stop_reason"] == "final_answer"
    assert turn["pravah.budget.max_steps"] == 8 and turn["pravah.budget.steps_used"] == 3


def test_content_is_opt_in(store):
    spans = booking_run(store, capture=False)
    assert all("content" not in s for s in spans), "without capture, no messages, arguments or results"
    with pytest.raises(ValueError, match="content capture"):
        events_from_spans(spans)


def test_customer_phone_numbers_never_reach_a_trace():
    seed = load_seed()
    redact = business_redactor()
    for c in seed.customers:
        compact = c["phone"].replace(" ", "")
        for form in (c["phone"], compact, compact[3:], compact[3:8] + "-" + compact[8:]):
            assert "98765" not in redact(f"call me on {form} please"), form
        if c.get("email"):
            assert c["email"] not in redact(f"mail {c['email']}")
    for centre in seed.centres["centres"]:
        assert centre["phone"] in redact(f"Call {centre['name']} on {centre['phone']}."), "published numbers stay"


def test_hexadecimal_hashes_are_not_phone_numbers():
    # 6816336416 inside this request hash looks like a mobile number; lab 9's builder saw it become
    # "29287f[redacted phone]" in a trace
    redact = business_redactor()
    for value in ("29287f6816336416", "9876540002abcdef", "sha 0x9876540002", "trace_9876540002"):
        assert redact(value) == value
    assert redact({"pravah.request.sha": "29287f6816336416"}) == {"pravah.request.sha": "29287f6816336416"}
    assert redact("मेरा नंबर9876540002 है") == "मेरा नंबर[redacted phone] है"      # after Hindi text: still masked
    assert redact("(+91 98765 40002)") == "([redacted phone])"


def test_events_feed_the_scenario_checker(store, scenarios):
    from pravah_api.scenarios import check_scenario
    events = events_from_spans(booking_run(store))
    kinds = [e["type"] for e in events]
    assert kinds == ["user", "model", "tool_call", "tool_result", "model", "approval_request", "approval",
                     "tool_call", "tool_result", "model", "assistant"]
    assert events[-1]["text"].startswith("Booked: PRV-BLR-2027-002217")
    m701 = scenarios["M7-01"]
    result = check_scenario(m701, events, audit=store.audit())
    assert result.passed, result.failures
    assert json.dumps(events, ensure_ascii=False)
