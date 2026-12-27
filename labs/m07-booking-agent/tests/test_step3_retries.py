"""Step 3: which failed API calls code retries, and after how long."""
from __future__ import annotations

import pytest
from fakes import booked, call, calls, make_agent, text

from booking_agent import config
from booking_agent.guards import retry_plan

BOOK = {"slot_id": "BLR-WFD-20270118-0900", "vehicle_id": "PRVSW25A0001234", "service_type": "periodic_service"}
SLOTS = {"centre": "BLR-WFD", "date_from": "2027-01-18", "date_to": "2027-01-18", "service_type": "periodic_service"}


def test_step3_a_rate_limit_waits_as_long_as_the_api_says():
    assert retry_plan(429, {"code": "rate_limited", "retry_after_s": 2}, 1) == 2
    assert retry_plan(429, {"code": "rate_limited"}, 1) == 1, "one second when the API names no wait"
    assert retry_plan(429, {"retry_after_s": 600}, 1) == config.MAX_RETRY_WAIT_S, "never wait for ever"


@pytest.mark.parametrize("status", [500, 504])
def test_step3_server_errors_and_timeouts_are_retried_once(status):
    assert retry_plan(status, {"code": "x"}, 1) == 1
    assert retry_plan(status, {"code": "x"}, 2) is None, "at most one retry"


@pytest.mark.parametrize("status", [400, 401, 403, 404, 409, 422, None])
def test_step3_client_errors_are_never_retried(status):
    assert retry_plan(status, {"code": "x", "retryable": False}, 1) is None


def test_step3_a_429_is_retried_by_code_and_the_model_sees_only_the_slots(store):
    store.set_faults([{"op": "find_slots", "fault": "rate_limit", "times": 1}])
    agent, s, model, tracer = make_agent(store, [calls(call("find_slots", SLOTS, "c1")), text("09:00 is free.")])
    agent.run_turn(s, "Which slots are free at Whitefield on Monday 18 January?")
    attempts = [sp for sp in tracer.records() if sp["name"] == "pravah.api find_slots"]
    assert [sp["attributes"]["pravah.api.status"] for sp in attempts] == [429, 200]
    assert attempts[0]["attributes"]["pravah.retry.wait_s"] == 2
    assert "rate_limited" not in model.seen(), "a retried 429 never reaches the model"


def test_step3_a_timeout_after_the_write_is_retried_with_the_same_key(store):
    store.set_faults([{"op": "book_slot", "fault": "timeout_after_write", "times": 1}])
    agent, s, model, tracer = make_agent(store, [calls(call("book_slot", BOOK, "c1")),
                                                 text("Booked: PRV-BLR-2027-002217.")])
    agent.run_turn(s, "Book the 09:00 slot at Whitefield on 18 January for PRVSW25A0001234.")
    attempts = [sp for sp in tracer.records() if sp["name"] == "pravah.api book_slot"]
    assert [sp["attributes"]["pravah.api.status"] for sp in attempts] == [504, 200]
    assert len({sp["content"]["pravah.api.request"]["idempotency_key"] for sp in attempts}) == 1
    assert len(booked(store)) == 1, "the retry replayed the first booking instead of writing a second one"
    assert "PRV-BLR-2027-002217" in model.seen()


def test_step3_a_validation_error_goes_to_the_model_unretried(store):
    agent, s, model, tracer = make_agent(store, [calls(call("find_slots", {**SLOTS, "date_from": "2027-02-01",
                                                                               "date_to": "2027-02-01"}, "c1")),
                                                 text("Booking for 1 February opens on 18 January.")])
    agent.run_turn(s, "Any slot at Whitefield on 1 February?")
    attempts = [sp for sp in tracer.records() if sp["name"] == "pravah.api find_slots"]
    assert len(attempts) == 1 and attempts[0]["attributes"]["pravah.api.status"] == 422
    assert "Monday 18 January 2027" in model.seen(), "the hint gives the day booking opens, computed in code"
