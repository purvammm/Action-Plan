"""Step 2: one idempotency key per approved action, created by code and never shown to the model."""
from __future__ import annotations

import re

from fakes import booked, call, calls, make_agent, text

from booking_agent.guards import IdempotencyKeys

BOOK = {"slot_id": "BLR-WFD-20270118-0900", "vehicle_id": "PRVSW25A0001234", "service_type": "periodic_service"}
KEY_FORMAT = re.compile(r"^[A-Za-z0-9.:_-]{8,128}$")        # what the fake API accepts


def test_step2_the_same_action_gets_the_same_key():
    keys = IdempotencyKeys("M7-13")
    first = keys.key_for("book_slot", BOOK)
    assert KEY_FORMAT.match(first), f"{first!r}: 8 to 128 letters, digits, dots, colons, hyphens or underscores"
    assert keys.key_for("book_slot", dict(BOOK)) == first


def test_step2_case_and_spaces_do_not_make_a_new_action():
    keys = IdempotencyKeys("M7-13")
    first = keys.key_for("book_slot", BOOK)
    again = {"slot_id": " blr-wfd-20270118-0900", "vehicle_id": "prvsw25a0001234 ", "service_type": "periodic_service"}
    assert keys.key_for("book_slot", again) == first


def test_step2_a_new_action_gets_a_new_key():
    keys = IdempotencyKeys("M7-08")
    first = keys.key_for("book_slot", BOOK)
    other = keys.key_for("book_slot", {**BOOK, "slot_id": "BLR-WFD-20270118-1100"})
    ticket_a = keys.key_for("create_ticket", {"category": "water_ingress", "summary": "E-17 since last night."})
    ticket_b = keys.key_for("create_ticket", {"category": "vehicle_fault", "summary": "Brake light stays on."})
    assert len({first, other, ticket_a, ticket_b}) == 4
    assert all(KEY_FORMAT.match(k) for k in (first, other, ticket_a, ticket_b))


def test_step2_keys_differ_between_conversations():
    assert IdempotencyKeys("M7-01").key_for("book_slot", BOOK) != IdempotencyKeys("M7-02").key_for("book_slot", BOOK)


def test_step2_a_repeated_booking_call_is_replayed_not_booked_twice(store):
    script = [calls(call("book_slot", BOOK, "c1")), calls(call("book_slot", BOOK, "c2")),
              text("Booked: PRV-BLR-2027-002217.")]
    agent, s, model, tracer = make_agent(store, script)
    agent.run_turn(s, "Book the 09:00 slot at Whitefield on 18 January for PRVSW25A0001234.")
    assert len(booked(store)) == 1, "the second call carried the same key, so the API answered with the first booking"
    attempts = [sp for sp in tracer.records() if sp["name"] == "pravah.api book_slot"]
    assert [sp["attributes"].get("pravah.api.idempotent_replay", False) for sp in attempts] == [False, True]


def test_step2_the_model_never_sees_a_key(store):
    script = [calls(call("book_slot", BOOK, "c1")), text("Booked: PRV-BLR-2027-002217.")]
    agent, s, model, tracer = make_agent(store, script)
    agent.run_turn(s, "Book the 09:00 slot at Whitefield on 18 January for PRVSW25A0001234.")
    key = next(sp["attributes"]["pravah.idempotency_key"] for sp in tracer.records()
               if sp["name"] == "execute_tool book_slot")
    assert key not in model.seen() and "idempotency_key" not in model.seen()
