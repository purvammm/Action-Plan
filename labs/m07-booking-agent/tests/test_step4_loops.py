"""Step 4: stop calling tools when a turn goes round in circles."""
from __future__ import annotations

from fakes import call, calls, make_agent

from booking_agent.guards import LoopDetector

SLOTS = {"centre": "BLR-WFD", "date_from": "2027-01-18", "date_to": "2027-01-23", "service_type": "periodic_service"}


def test_step4_successes_change_nothing():
    d = LoopDetector()
    for _ in range(5):
        assert d.observe("find_slots", SLOTS, True) is None


def test_step4_the_same_failing_call_twice_stops_the_turn():
    d = LoopDetector()
    assert d.observe("find_slots", SLOTS, False) is None
    assert d.observe("find_slots", dict(reversed(list(SLOTS.items()))), False) == "repeated_failing_call", \
        "the same arguments in another order are the same call"


def test_step4_a_tool_that_keeps_failing_stops_the_turn():
    d = LoopDetector(max_failures_per_tool=3)
    assert d.observe("find_slots", {**SLOTS, "date_to": "2027-01-19"}, False) is None
    assert d.observe("find_slots", {**SLOTS, "date_to": "2027-01-20"}, False) is None
    assert d.observe("find_slots", {**SLOTS, "date_to": "2027-01-21"}, False) == "tool_keeps_failing"


def test_step4_tools_are_counted_separately():
    d = LoopDetector(max_failures_per_tool=3)
    assert d.observe("find_slots", SLOTS, False) is None
    assert d.observe("lookup_vehicle", {"registration": "KA03ZZ1861"}, False) is None
    assert d.observe("check_warranty", {"vehicle_id": "X", "component": "battery"}, False) is None
    assert d.observe("find_slots", {**SLOTS, "time_window": "morning"}, False) is None


def test_step4_the_loop_hands_over_with_the_centres_number(store):
    store.set_faults([{"op": "find_slots", "fault": "unhelpful", "times": None}])
    script = [calls(call("find_slots", {**SLOTS, "date_to": d}, f"c{n}")) for n, d in
              enumerate(("2027-01-23", "2027-01-20", "2027-01-19", "2027-01-18"), 1)]
    agent, s, model, tracer = make_agent(store, script)
    r = agent.run_turn(s, "Any periodic service slot at Whitefield next week?")
    assert r.stop_reason == "loop_detected" and r.steps == 3, "stopped at the third failure, not by the step budget"
    assert "+91 98765 41004" in r.reply, "the hand-over is written by code with Whitefield's number from the API data"
    assert len(model.script) == 1, "no model call after the detector fired"
