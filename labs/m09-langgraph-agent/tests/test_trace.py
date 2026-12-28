"""The journal-backed traces: lab 7's span records, sealed after a kill, rebuilt into the checker's events."""
import json

from pravah_graph.tracing import ReplayClock, Tracer, events_from_spans, seal


def tracer(tmp_path, process="app"):
    return Tracer("M9-TEST", ReplayClock(1798329600.0), tmp_path / "journal.jsonl", process=process)


def test_span_records_keep_lab_7s_shape(tmp_path):
    t = tracer(tmp_path)
    root = t.start("pravah.conversation M9-TEST", "INTERNAL", None, {"pravah.scenario.id": "M9-TEST"})
    root.child("chat qwen3.5:4b", "CLIENT", gen_ai__operation__name="chat").ok().finish()
    root.ok().finish()
    spans = seal(t.journal)
    assert [s["name"] for s in spans] == ["pravah.conversation M9-TEST", "chat qwen3.5:4b"]
    for s in spans:
        assert set(s) >= {"trace_id", "span_id", "parent_span_id", "name", "kind", "start_time", "end_time",
                          "duration_ms", "status", "attributes", "content"}
    assert spans[1]["parent_span_id"] == spans[0]["span_id"]
    assert spans[1]["attributes"]["gen_ai.operation.name"] == "chat"


def test_span_ids_are_deterministic_and_differ_between_processes(tmp_path):
    a, b = tracer(tmp_path, "app"), tracer(tmp_path, "app")
    assert a.start("x").span_id == b.start("x").span_id
    assert tracer(tmp_path, "p2").start("x").span_id != a.span_id(1)


def test_a_killed_process_leaves_its_open_spans_closed_as_process_killed(tmp_path):
    app = tracer(tmp_path)
    turn = app.start("invoke_agent Pravah Mitra", "INTERNAL", None, {"pravah.turn": 1})
    worker = tracer(tmp_path, "p2")
    run = worker.start("pravah.run resume", "INTERNAL", worker.remote(turn.span_id), {"pravah.turn": 1})
    tool = run.child("execute_tool book_slot", pravah__turn=1)
    tool.attr("pravah.idempotency_key", "apv-123")
    worker.update(tool)                                 # journalled again before the API call
    tool.child("pravah.api book_slot", "CLIENT", pravah__turn=1, pravah__api__status=201).ok().finish()
    app.clock.offset += 5                               # the kill comes later
    app.crash("p2", "after_write", 4242, turn)          # the app's record of the kill; p2 never finishes
    turn.ok().finish()
    spans = {s["name"]: s for s in seal(app.journal)}
    for name in ("pravah.run resume", "execute_tool book_slot"):
        assert spans[name]["status"]["code"] == "ERROR"
        assert spans[name]["attributes"]["error.type"] == "process_killed"
    assert spans["execute_tool book_slot"]["attributes"]["pravah.idempotency_key"] == "apv-123"
    assert spans["pravah.api book_slot"]["status"]["code"] == "OK"
    assert spans["pravah.crash"]["attributes"]["pravah.crash.point"] == "after_write"
    assert spans["execute_tool book_slot"]["parent_span_id"] == spans["pravah.run resume"]["span_id"]


def test_customer_contacts_are_redacted_but_hashes_and_centre_numbers_are_not(tmp_path):
    from booking_agent.agent import business_redactor
    from pravah_graph.tracing import TraceRedactor
    t = Tracer("M9-TEST", ReplayClock(1798329600.0), tmp_path / "journal.jsonl", redactor=business_redactor())
    assert isinstance(t.redact, TraceRedactor)
    span = t.start("chat qwen3.5:4b", "CLIENT", None, {"pravah.request.sha": "29287f6816336416"})
    span.record("pravah.user_message", "Call me on +91 98765 40002 or kavya.joshi@example.com, not the Baner centre "
                                       "on +91 98765 41001.").ok().finish()
    (s,) = seal(t.journal)
    assert s["attributes"]["pravah.request.sha"] == "29287f6816336416"
    text = s["content"]["pravah.user_message"]
    assert "40002" not in text and "example.com" not in text and "+91 98765 41001" in text


def test_events_for_the_checker(tmp_path):
    t = tracer(tmp_path)
    turn = t.start("invoke_agent Pravah Mitra", "INTERNAL", None,
                   {"gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": "Pravah Mitra", "pravah.turn": 1})
    turn.record("pravah.user_message", "Book it")
    t.start("chat m", "CLIENT", turn, {"gen_ai.operation.name": "chat", "pravah.turn": 1, "pravah.agent": "supervisor",
                                       "gen_ai.usage.input_tokens": 10}).record("x", 1).ok().finish()
    t.start("pravah.route booking_agent", "INTERNAL", turn, {"pravah.route.to": "booking_agent",
                                                            "pravah.turn": 1}).record("pravah.route.task", "t").finish()
    r = t.start("retrieval", "INTERNAL", turn, {"gen_ai.operation.name": "retrieval", "pravah.turn": 1,
                                                "pravah.retrieval.sections": ["manual-swift#charging"]})
    r.record("gen_ai.retrieval.query.text", "charging").finish()
    ap = t.start("pravah.approval book_slot", "INTERNAL", turn, {"gen_ai.tool.name": "book_slot", "pravah.turn": 1,
                                                                "gen_ai.tool.call.id": "c1",
                                                                "pravah.approval.decision": "approve"})
    ap.record("pravah.approval.args", {"slot_id": "S"}).finish()
    api = t.start("pravah.api book_slot", "CLIENT", turn, {"gen_ai.tool.name": "book_slot", "pravah.turn": 1,
                                                          "pravah.api.call_id": "c1", "pravah.api.status": 201})
    api.record("pravah.api.request", {"slot_id": "S"}).record("pravah.api.response", {"booking_id": "B"}).ok().finish()
    turn.record("pravah.reply", "Booked B").ok().finish()
    kinds = [e["type"] for e in events_from_spans(seal(t.journal))]
    assert kinds == ["user", "model", "route", "retrieval", "approval_request", "approval", "tool_call",
                     "tool_result", "assistant"]
    events = events_from_spans(seal(t.journal))
    assert events[-1]["text"] == "Booked B" and events[3]["results"] == ["manual-swift#charging"]
    assert json.dumps(events)                          # plain JSON, as the checker reads it
