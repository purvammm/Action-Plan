"""The unknown path (step 4): when repairs run out, a person decides and nothing is guessed."""
from __future__ import annotations

import json

from extractor.data import ServiceRequest
from extractor.extract import extract_one, fallback_request
from extractor.rules import detect_language
from fakes import FakeClient

TEXT_FIELDS = ("customer_name", "phone", "email", "vehicle_id", "registration", "booking_id", "preferred_date")


def test_step4_three_invalid_answers_give_a_valid_fallback_for_a_person(E, L, v3):
    bad = json.dumps(dict(L["EM-001"]["label"], vehicle_id="PRV-PNQ-2027-004512"))   # a booking ID, not a vehicle
    ex = extract_one(FakeClient(bad, bad, bad), v3, E["EM-001"], E, L)
    assert ex.fallback and ex.attempts == 3 and len(ex.errors) == 3
    r = ex.request
    ServiceRequest.model_validate(r.model_dump(), context={"received_at": E["EM-001"]["received_at"]})
    assert r.needs_human and r.human_reason == "unclear_request"
    assert all(getattr(r, f) is None for f in TEXT_FIELDS), "the unknown path never keeps a guessed value"
    assert (r.centre, r.scooter_model, r.preferred_time_window, r.error_codes) == ("unknown", "unknown", "unknown", [])
    assert "service adviser" in r.symptoms_summary


def test_step4_the_fallback_is_valid_for_every_email(E):
    for email in E.values():
        r = fallback_request(email, "test")
        ServiceRequest.model_validate(r.model_dump(), context={"received_at": email["received_at"]})
        assert r.language == detect_language(email["body"]) and "(test)" in r.symptoms_summary
