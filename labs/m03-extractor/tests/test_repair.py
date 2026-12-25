"""The repair loop (step 3): validation errors go back to the model, a bounded number of times."""
from __future__ import annotations

import json

import pytest
from pydantic import ValidationError

from extractor.extract import MAX_REPAIRS, extract_one, validate
from fakes import FakeClient


def good(L, eid="EM-001"):
    return json.dumps(L[eid]["label"], ensure_ascii=False)


def test_step3_invalid_json_then_valid_json_is_repaired(E, L, v3):
    broken = '{"customer_name": "Kavya Joshi", "phone": '
    client = FakeClient(broken, good(L))
    ex = extract_one(client, v3, E["EM-001"], E, L)
    assert ex.attempts == 2 and not ex.fallback and ex.request.customer_name == "Kavya Joshi"
    first, second = client.requests
    assert second.messages[:len(first.messages)] == first.messages, "a repair keeps the conversation so far"
    failed, repair = second.messages[-2:]
    assert failed.role == "assistant" and failed.content == broken
    assert repair.role == "user" and "failed validation" in repair.content and "json:" in repair.content


def test_step3_the_second_request_contains_the_validation_errors(E, L, v3):
    invented = json.dumps(dict(L["EM-001"]["label"], phone="+91 00000 00000"), ensure_ascii=False)
    client = FakeClient(invented, good(L))
    ex = extract_one(client, v3, E["EM-001"], E, L)
    repair = client.requests[1].messages[-1].content
    assert "phone" in repair and "'+91 00000 00000' is not a 10-digit Indian mobile number" in repair
    assert ex.request.phone == "+91 98765 40001" and ex.attempts == 2
    assert ex.errors and "phone" in ex.errors[0]


def test_step3_the_loop_is_bounded(E, L, v3):
    bad = json.dumps(dict(L["EM-001"]["label"], vehicle_id="PRV-PNQ-2027-004512"))
    client = FakeClient(*[bad] * 5)
    ex = extract_one(client, v3, E["EM-001"], E, L)
    assert len(client.requests) == ex.attempts == MAX_REPAIRS + 1 == 3


def test_step3_a_cut_off_answer_is_retried_with_more_room_not_repaired(E, L, v3):
    client = FakeClient(('{"customer_name": "Kavya Jo', "truncated"), good(L))
    ex = extract_one(client, v3, E["EM-001"], E, L)
    first, second = client.requests
    assert second.messages == first.messages, "a cut-off answer is not a validation failure: no repair turn"
    assert second.max_output_tokens == 2 * first.max_output_tokens
    assert ex.attempts == 2 and not ex.fallback


def test_step3_a_refusal_goes_straight_to_a_person(E, L, v3):
    client = FakeClient(("I can't help with that request.", "refused"), good(L))
    ex = extract_one(client, v3, E["EM-001"], E, L)
    assert len(client.requests) == 1, "never repair a refusal"
    assert ex.fallback and ex.request.needs_human


def test_validation_resolves_dates_against_the_received_date(E, L):
    early = json.dumps(dict(L["EM-001"]["label"], preferred_date="2026-07-01"))
    with pytest.raises(ValidationError, match="before the message was received"):
        validate(early, E["EM-001"])
    assert validate(good(L), E["EM-001"]).preferred_date == "2026-07-07"


def test_validation_rejects_anything_but_one_object(E):
    with pytest.raises(ValueError):
        validate('["EM-001"]', E["EM-001"])
