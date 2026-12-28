"""Step 3: where the booking agent goes after each model call (guards.next_step), and after its tools."""
import json

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

from pravah_graph import config
from pravah_graph.guards import after_tools, failures_this_turn, next_step, repeats_a_failure


def ai(*calls, text=""):
    return AIMessage(text, tool_calls=[{"id": cid, "name": name, "args": args, "type": "tool_call"}
                                       for cid, name, args in calls])


def failed(cid, name, code="unknown_centre"):
    return ToolMessage(json.dumps({"ok": False, "error": {"code": code}}), tool_call_id=cid, name=name)


def ok(cid, name):
    return ToolMessage(json.dumps({"ok": True, "result": {}}), tool_call_id=cid, name=name)


FIND = {"centre": "HYD-KDP", "date_from": "2027-01-12", "date_to": "2027-01-12", "service_type": "warranty_inspection"}
BOOK = {"slot_id": "HYD-KDP-20270112-0900", "vehicle_id": "PRVSP25A0002210", "service_type": "warranty_inspection"}


def state(*messages, **extra):
    return {"messages": [HumanMessage("Book it"), *messages], "turn_start": 0, "steps": 1, "tokens": 100, **extra}


def test_a_reply_without_tool_calls_goes_to_the_checks():
    assert next_step(state(ai(text="Done."))) == "check"


def test_reads_go_straight_to_the_tools():
    assert next_step(state(ai(("c1", "find_slots", FIND)))) == "tools"


def test_a_booking_goes_to_the_approval_card_first():
    assert next_step(state(ai(("c1", "book_slot", BOOK)))) == "approval"
    assert next_step(state(ai(("c1", "find_slots", FIND), ("c2", "cancel_booking", {"booking_id": "PRV-PNQ-2027-004512"})))) == "approval"


def test_after_a_declined_card_writes_go_to_the_tools_node_which_refuses_them():
    assert next_step(state(ai(("c1", "book_slot", BOOK)), declined=True)) == "tools"


def test_the_step_budget_comes_before_everything_else():
    s = state(ai(("c1", "book_slot", BOOK)), steps=config.MAX_BOOKING_STEPS)
    assert next_step(s) == "handover"
    assert next_step(state(ai(("c1", "find_slots", FIND)), tokens=config.MAX_TOKENS)) == "handover"
    assert next_step(state(ai(text="Done."), steps=config.MAX_BOOKING_STEPS)) == "check"


def test_the_repeat_guard_stops_an_identical_failing_call():
    s = state(ai(("c1", "find_slots", FIND)), failed("c1", "find_slots"), ai(("c2", "find_slots", FIND)))
    assert repeats_a_failure(s)
    assert next_step(s) == "handover"


def test_a_corrected_call_or_a_successful_one_is_not_a_repeat():
    fixed = {**FIND, "centre": "HYD-GCB"}
    s = state(ai(("c1", "find_slots", FIND)), failed("c1", "find_slots"), ai(("c2", "find_slots", fixed)))
    assert next_step(s) == "tools"
    s = state(ai(("c1", "find_slots", FIND)), ok("c1", "find_slots"), ai(("c2", "find_slots", FIND)))
    assert next_step(s) == "tools"


def test_only_this_turn_counts():
    earlier = [HumanMessage("first turn"), ai(("c1", "find_slots", FIND)), failed("c1", "find_slots"), AIMessage("Sorry.")]
    s = {"messages": [*earlier, HumanMessage("try again"), ai(("c2", "find_slots", FIND))], "turn_start": 4, "steps": 1,
         "tokens": 0}
    assert not repeats_a_failure(s)


def test_one_tool_failing_three_times_hands_over_after_the_tools():
    msgs = []
    for n, centre in enumerate(("Kondapur", "kondapur", "KONDAPUR ")):
        msgs += [ai((f"c{n}", "find_slots", {**FIND, "centre": centre})), failed(f"c{n}", "find_slots")]
    s = state(*msgs)
    assert failures_this_turn(s) == {"find_slots": 3}
    assert after_tools(s) == "handover"
    assert after_tools(state(*msgs[:4])) == "agent"
    assert after_tools(state(*msgs[:2], stop="tool_budget")) == "handover"


def test_calls_that_code_did_not_run_are_not_failures():
    not_run = ToolMessage(json.dumps({"ok": False, "error": {"code": "approval_denied", "executed": False}}),
                          tool_call_id="c1", name="book_slot")
    s = state(ai(("c1", "book_slot", BOOK)), not_run, ai(("c2", "book_slot", BOOK)))
    assert failures_this_turn(s) == {}
    assert not repeats_a_failure(s)
