"""The repeat guard on the failing trace's own calls: it must fire at the first exact repeat of a failed call, and
never on a corrected call or after a success. No model, no server."""
import json

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

from booking.graph import MAX_MODEL_CALLS, model_calls, repeats_a_failure, route
from checkpoint.testing import failing_messages


def prefixes_ending_in_a_model_call(messages):
    for i, m in enumerate(messages):
        if isinstance(m, AIMessage) and m.tool_calls:
            yield sum(1 for x in messages[:i + 1] if isinstance(x, AIMessage)), messages[:i + 1]


def test_the_guard_fires_at_the_first_exact_repeat_in_the_trace():
    history = failing_messages()
    fired = [n for n, prefix in prefixes_ending_in_a_model_call(history) if repeats_a_failure(prefix)]
    # model call 2 repeats call 1, lookup_vehicle(registration="Swift Pro"), which had failed
    assert fired[0] == 2
    first = next(m for m in history if isinstance(m, AIMessage))
    assert first.tool_calls[0]["name"] == "lookup_vehicle" and first.tool_calls[0]["args"] == {"registration": "Swift Pro"}
    # and from model call 5 on, every find_slots(centre="Kondapur", date="12/01/2027", ...) is a repeat
    assert all(n in fired for n in range(5, 14))


def test_a_corrected_call_or_one_after_a_success_is_not_a_repeat():
    call = {"name": "find_slots", "args": {"centre": "HYD-KDP", "date_from": "2027-01-12", "date_to": "2027-01-12"}}

    def ai(cid, args):
        return AIMessage("", tool_calls=[{"id": cid, "name": call["name"], "args": args, "type": "tool_call"}])

    def result(cid, ok):
        return ToolMessage(json.dumps({"ok": ok}), tool_call_id=cid, name=call["name"])

    wrong = {**call["args"], "date_from": "12/01/2027"}
    assert not repeats_a_failure([HumanMessage("Book it"), ai("c1", wrong), result("c1", False), ai("c2", call["args"])])
    assert not repeats_a_failure([HumanMessage("Book it"), ai("c1", call["args"]), result("c1", True),
                                  ai("c2", call["args"])])
    assert repeats_a_failure([HumanMessage("Book it"), ai("c1", wrong), result("c1", False), ai("c2", dict(wrong))])


def test_only_this_turn_counts_and_the_budget_sends_the_turn_to_the_hand_over():
    history = failing_messages()
    earlier = [*history, HumanMessage("Please try once more.")]
    again = next(m for m in history if isinstance(m, AIMessage) and m.tool_calls)
    assert not repeats_a_failure([*earlier, again])         # a new customer message starts a new turn
    assert model_calls([*earlier, again]) == 1

    turn = [HumanMessage("Find me a slot.")]                # a different failing call each time: no repeat
    for n in range(1, MAX_MODEL_CALLS + 1):
        turn.append(AIMessage("", tool_calls=[{"id": f"c{n}", "name": "find_slots", "type": "tool_call",
                                               "args": {"centre": "HYD-KDP", "date_from": f"2027-01-{11 + n}"}}]))
        expected = "handover" if n == MAX_MODEL_CALLS else "tools"
        assert route({"messages": turn}) == expected, n
        turn.append(ToolMessage(json.dumps({"ok": False}), tool_call_id=f"c{n}", name="find_slots"))
