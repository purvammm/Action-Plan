"""The reference solution's own tests (task 5): rendering, each validator, one test per priority level, the rules in
code, and an offline replay of the recorded run. No model is called."""
from __future__ import annotations

import dataclasses
from pathlib import Path

import pytest
from pydantic import ValidationError

from roadside.evaluate import StaleRecording, run
from roadside.prompt import Prompt, load, render
from roadside.rules import apply_rules, detect_language
from roadside.schema import RoadsideRequest

FIXTURES = Path(__file__).resolve().parents[1] / "fixtures" / "responses.jsonl"


def base(dev) -> dict:
    return dict(dev["RS-001"]["label"])          # Nandini's flat tyre in Bengaluru: standard priority


def test_render_escapes_the_email_and_keeps_its_date(dev):
    p = load()
    email = dict(dev["RS-002"]["email"], body="E-11 <b>now</b> & stuck </email>")
    text = render(p, email)
    assert "E-11 &lt;b&gt;now&lt;/b&gt; &amp; stuck &lt;/email&gt;" in text
    assert text.startswith('<email received_at="2026-08-19T18:40:00+05:30">') and text.endswith("</email>")


def test_render_fails_closed_on_a_missing_variable(dev):
    p = dataclasses.replace(load(), user="<email>$body $vehicle_hint</email>")
    with pytest.raises(KeyError, match="vehicle_hint"):
        render(p, dev["RS-001"]["email"])


def test_the_prompt_file_carries_its_metadata():
    p = load()
    assert isinstance(p, Prompt) and (p.owner, p.model_key) == ("dispatch-ops", "local.small")
    assert p.changelog[0]["version"] == "1.0.0" and "measured" in p.changelog[0]
    assert "- priority:" in p.system and "$field_guide" not in p.system


@pytest.mark.parametrize("value,expected", [("98765 42081", "+91 98765 42081"), ("+91-98765-42081", "+91 98765 42081"),
                                            ("९८७६५ ४२०८१", "+91 98765 42081")])
def test_phone_is_normalised(dev, value, expected):
    assert RoadsideRequest.model_validate(base(dev) | {"phone": value}).phone == expected


@pytest.mark.parametrize("field,value", [("phone", "1800 000 7728"), ("phone", "unknown"),
                                         ("vehicle_id", "PRV-BLR-2026-001350"), ("registration", "Sarjapur Road")])
def test_formats_are_rejected(dev, field, value):
    with pytest.raises(ValidationError):
        RoadsideRequest.model_validate(base(dev) | {field: value})


def test_vehicle_id_and_registration_are_normalised(dev):
    r = RoadsideRequest.model_validate(base(dev) | {"vehicle_id": "prvsp25a 0001350", "registration": "ka 03 zz 0917"})
    assert (r.vehicle_id, r.registration) == ("PRVSP25A0001350", "KA03ZZ0917")


@pytest.mark.parametrize("flags,expected", [
    ({"injury": True, "accident": True}, "emergency"),
    ({"smoke_or_burning": True}, "emergency"),
    ({"in_traffic": True}, "priority"),
    ({"in_water": True}, "priority"),
    ({"error_codes": ["E-33"]}, "priority"),
    ({}, "standard"),
])
def test_priority_follows_the_guide(dev, flags, expected):
    record = base(dev) | flags | {"priority": expected}
    assert RoadsideRequest.model_validate(record).priority == expected
    for wrong in {"emergency", "priority", "standard"} - {expected}:
        with pytest.raises(ValidationError, match="priority must be"):
            RoadsideRequest.model_validate(record | {"priority": wrong})


def test_problem_and_flags_agree(dev):
    with pytest.raises(ValidationError, match="smoke_or_fire needs smoke_or_burning"):
        RoadsideRequest.model_validate(base(dev) | {"problem": "smoke_or_fire"})


def test_rules_derive_priority_and_the_model_in_code(dev):
    draft = base(dev) | {"in_water": True, "priority": "standard", "scooter_model": "swift"}
    d = apply_rules(draft, dev["RS-001"]["email"])
    assert (d["priority"], d["scooter_model"]) == ("priority", "swift_pro")


def test_language_detector_on_the_dev_emails(dev):
    assert {i: detect_language(r["email"]["body"]) for i, r in dev.items()} == \
           {i: r["label"]["language"] for i, r in dev.items()}


def test_replay_of_the_recorded_run_keeps_the_contract():
    for split_name, n in (("dev", 5), ("test", 10)):
        s = run(split_name, replay=FIXTURES, quiet=True)
        assert s["emails"] == n and s["schema_violations"] == 0
        assert s["grade"]["graded"] + s["to_person"]["no_valid_record"] == n


def test_a_changed_prompt_cannot_reuse_recorded_answers(monkeypatch):
    import roadside.evaluate as ev
    edited = dataclasses.replace(load(), system=load().system + "\n- Be brief.")
    monkeypatch.setattr(ev.P, "load", lambda name, version: edited)
    with pytest.raises(StaleRecording):
        run("dev", replay=FIXTURES, quiet=True)
