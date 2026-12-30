"""The service's contract, offline: a scripted model (fakes.FakeModel) drives the real app, middleware, router
rules, lab 6's retrieval, lab 5's checks, lab 11's agent and layers, and the SSE encoding."""
import io
import json
import logging

from conftest import APP, DESK, KAVYA, events

import fakes

BOOKING = [
    {"content": "", "tool_calls": [{"function": {"name": "find_slots", "arguments": {
        "centre": "PNQ-BNR", "date_from": "2027-01-18", "date_to": "2027-01-18"}}}]},
    {"content": "", "tool_calls": [{"function": {"name": "book_slot", "arguments": {
        "slot_id": "PNQ-BNR-20270118-0930", "vehicle_id": "PRVSP25A0000871", "service_type": "periodic_service"}}}]},
    {"content": "Booked: periodic service at Baner on Monday 18 January at 09:30.", "tool_calls": []},
]


def ask(c, question, headers=APP, **body):
    with c.stream("POST", "/v1/answer", headers=headers, json={"question": question, **body}) as r:
        return r.status_code, events(r) if r.status_code == 200 else r.json()


def test_liveness_does_not_depend_on_the_model(make_client):
    c = make_client(fakes.FakeModel(ready=False))
    assert c.get("/healthz").status_code == 200
    r = c.get("/readyz")
    assert r.status_code == 503 and r.json()["checks"]["model"] is False


def test_answers_need_a_known_bearer_key_and_a_known_customer(make_client):
    c = make_client()
    for headers in ({}, {"Authorization": "Bearer wrong"}, {"Authorization": "demo-app-key"}):
        r = c.post("/v1/answer", json={"question": "Hi"}, headers=headers)
        assert r.status_code == 401 and r.headers["www-authenticate"] == "Bearer"
    r = c.post("/v1/answer", json={"question": "Hi"}, headers={**APP, "X-Customer-Token": "pvh_cus_9999_nothing"})
    assert r.status_code == 401


def test_the_body_is_validated_before_a_token_is_spent(make_client):
    c = make_client()
    r = c.post("/v1/answer", headers=APP, json={"question": "x" * 2001, "conversation_id": "bad id!"})
    assert r.status_code == 422
    assert {e["loc"][-1] for e in r.json()["detail"]} == {"question", "conversation_id"}
    assert c.model.calls == []


def test_a_verified_answer_streams_sentence_by_sentence_with_its_sources(make_client):
    c = make_client()
    status, evs = ask(c, "My Swift Pro shows E-17 while charging, what now?")
    names = [n for n, _ in evs]
    assert status == 200 and names[0] == "meta" and names[-1] == "done"
    assert "an AI assistant" in evs[0][1]["disclosure"]
    tokens = [d["text"] for n, d in evs if n == "token"]
    assert tokens[0] == "Charging stops while E-17 is shown." and len(tokens) == 3
    assert "[withheld]" in tokens[2]                  # another person's phone number never reaches the screen
    sources = next(d for n, d in evs if n == "sources")["citations"]
    assert len(sources) == 1 and sources[0]["document"] and sources[0]["version"]
    done = evs[-1][1]
    assert done["status"] == "answered" and done["route"]["path"] == "answer" and done["usage"]["calls"]


def test_a_failed_quote_streams_nothing_until_the_repair_passes(make_client):
    c = make_client(fakes.FakeModel(misquote=True))
    status, evs = ask(c, "My Swift Pro shows E-17 while charging, what now?")
    assert [x["purpose"] for x in c.model.calls] == ["answer", "repair"]
    assert sum(n == "token" for n, _ in evs) == 3     # only the repaired answer, once
    assert evs[-1][1]["repairs"] == 1


def test_the_deadline_ends_the_stream_with_an_error_event(make_client):
    c = make_client(fakes.FakeModel(delay=0.5))
    status, evs = ask(c, "My Swift Pro shows E-17 while charging, what now?", max_seconds=0.6)
    assert [n for n, _ in evs][-1] == "error"
    assert evs[-1][1]["code"] == "deadline_exceeded" and evs[-1][1]["retryable"] is True


def test_a_model_failure_is_an_error_event_not_a_500(make_client):
    c = make_client(fakes.FakeModel(fail="model_unavailable"))
    status, evs = ask(c, "My Swift Pro shows E-17 while charging, what now?")
    assert status == 200 and evs[-1][0] == "error" and evs[-1][1]["code"] == "model_unavailable"


def test_the_rate_limit_answers_429_with_retry_after(make_client):
    c = make_client()
    codes = [c.get("/v1/me", headers=DESK).status_code for _ in range(6)]
    assert codes == [200] * 5 + [429]
    assert int(c.get("/v1/me", headers=DESK).headers["retry-after"]) >= 1


def test_a_busy_process_fails_fast_with_503(make_client):
    c = make_client()
    c.app.state.slots.used = c.app.state.slots.limit
    r = c.post("/v1/answer", headers=APP, json={"question": "E-04?"})
    assert r.status_code == 503 and r.headers["retry-after"] == "2"


def test_approval_is_decided_in_the_app_and_nothing_is_booked_before(make_client):
    c = make_client(fakes.FakeModel(agent_script=list(BOOKING)))
    status, evs = ask(c, "Please book a periodic service at Baner on Monday 18 January")
    card = next(d for n, d in evs if n == "approval")
    assert evs[-1][1]["status"] == "awaiting_approval" and card["tool"] == "book_slot"
    assert not any(n == "token" for n, _ in evs)
    conv = c.app.state.core.conversations.items[next(d for n, d in evs if n == "meta")["conversation_id"]]
    assert all(b["booking_id"] != "PRV-PNQ-2027-004513" for b in conv.st.store.bookings())
    other = c.post(f"/v1/approvals/{card['approval_id']}", json={"decision": "approve"},
                   headers={**APP, "X-Customer-Token": "pvh_cus_0002_3122606d500f9530"})
    assert other.status_code == 404                   # another customer cannot answer Kavya's card
    with c.stream("POST", f"/v1/approvals/{card['approval_id']}", headers=APP, json={"decision": "approve"}) as r:
        evs2 = events(r)
    assert evs2[-1][1]["status"] == "answered" and evs2[-1][1]["journal_replayed"] == 2
    assert "Booked" in "".join(d["text"] for n, d in evs2 if n == "token")
    assert len(c.model.calls) == 3                    # the first two calls were replayed from the journal
    again = c.post(f"/v1/approvals/{card['approval_id']}", headers=APP, json={"decision": "approve"})
    assert again.status_code == 404                   # a card is answered once


def test_a_declined_card_books_nothing(make_client):
    script = BOOKING[:2] + [{"content": "Nothing was booked.", "tool_calls": []}]
    c = make_client(fakes.FakeModel(agent_script=script))
    _, evs = ask(c, "Please book a periodic service at Baner on Monday 18 January")
    card = next(d for n, d in evs if n == "approval")
    with c.stream("POST", f"/v1/approvals/{card['approval_id']}", headers=APP, json={"decision": "deny"}) as r:
        evs2 = events(r)
    conv = c.app.state.core.conversations.items[evs[0][1]["conversation_id"]]
    assert evs2[-1][1]["status"] == "answered"
    assert [b for b in conv.st.store.bookings() if b["customer_id"] == "CUS-0001" and b["date"] == "2027-01-18"] == []


def test_an_emergency_is_answered_by_code_with_no_model_call(make_client):
    c = make_client()
    _, evs = ask(c, "There is smoke coming from my battery!")
    text = "".join(d["text"] for n, d in evs if n == "token")
    assert "112" in text and "1800 000 7728" in text and evs[-1][1]["status"] == "handover"
    assert c.model.calls == []


def test_logs_never_hold_the_question_and_mask_personal_data(make_client):
    from pravah_ship import logs
    c = make_client()
    buf = io.StringIO()
    handler = logging.StreamHandler(buf)
    handler.setFormatter(logs.JsonFormatter())
    logs.log.addHandler(handler)
    try:
        ask(c, "Kavya here, +91 98765 40001, MH12ZZ0042: E-17 while charging?")
        logs.event("note", detail="call +91 98765 40001 or mail kavya.joshi@example.in about PRV-PNQ-2027-004512")
    finally:
        logs.log.removeHandler(handler)
    text = buf.getvalue()
    lines = [json.loads(line) for line in text.splitlines()]
    assert "Kavya" not in text and "98765 40001" not in text and "MH12ZZ0042" not in text
    assert lines[-1]["detail"] == "call ******0001 or mail <EMAIL> about <BOOKING_ID>"
    assert {"answer done", "request"} <= {line["message"] for line in lines}
    assert KAVYA not in text


def test_a_waiting_card_keeps_its_conversation_past_the_idle_limit():
    import time
    from pravah_ship.agent import Conversations, Pending
    convs = Conversations(limit=100, ttl_s=0.01, approval_ttl_s=60)
    waiting = convs.get_or_create("c1", "pravah-app", "CUS-0001", "t")
    waiting.pending["apv_1"] = Pending(1, "book it", {})
    convs.note_pending("apv_1", "c1")
    convs.get_or_create("c2", "pravah-app", "CUS-0002", "t")
    time.sleep(0.02)
    convs.get_or_create("c3", "pravah-app", "CUS-0003", "t")      # expiry runs here
    assert convs.find_pending("apv_1") is waiting and "c2" not in convs.items


def test_a_dropped_conversation_frees_its_agent_state_at_once_and_a_busy_one_is_kept():
    import gc
    import time
    import weakref
    from pravah_ship.agent import Conversations
    convs = Conversations(limit=100, ttl_s=0.01, approval_ttl_s=60)
    idle, busy = convs.get_or_create("c1", "app", "CUS-0001", "t"), convs.get_or_create("c2", "app", "CUS-0002", "t")

    class State:                                     # stands in for lab 11's RunState with its gate's back-reference
        pass
    idle.st = State()
    idle.st.gate = lambda: idle                      # the cycle: conversation -> state -> gate -> conversation
    probe = weakref.ref(idle.st)
    convs.begin(busy)
    del idle
    gc.disable()
    try:
        time.sleep(0.02)
        convs.get_or_create("c3", "app", "CUS-0003", "t")
        assert probe() is None                       # freed by reference counting, no collection needed
    finally:
        gc.enable()
    assert "c1" not in convs.items and "c2" in convs.items
