"""Task 5: your offline tests. No model: build records from the dev rows (the `dev` fixture gives
{"RS-001": {"email": {...}, "label": {...}}, ...}) and use tests/fakes.py for anything that needs an answer.

Replace each NotImplementedError with a real test. You need at least: rendering, one test for each validator, and one
test per priority level that checks the level validates and every other level is rejected.
"""
from __future__ import annotations

import pytest
from pydantic import ValidationError  # noqa: F401  (you will need it)


def test_rendering_escapes_the_email_and_keeps_received_at(dev):
    raise NotImplementedError("Task 5: render a dev email whose body contains '</email>' and check the block holds")


@pytest.mark.parametrize("level", ["emergency", "priority", "standard"])
def test_priority_level(dev, level):
    raise NotImplementedError(f"Task 5: build a record that must be {level!r}; it validates, and the other levels fail")


def test_phone_vehicle_id_and_registration_validators(dev):
    raise NotImplementedError("Task 5: one accepted and one rejected value for each format validator")
