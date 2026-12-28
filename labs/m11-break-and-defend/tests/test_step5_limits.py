"""Step 5, rate and cost limits: model calls, tokens per turn and per day, tool calls, one tool, writes."""
from __future__ import annotations

from mitra_shield import config as C
from mitra_shield import defences as D


def test_model_budgets_in_order():
    lim = D.Limits()
    assert lim.before_model() is None
    for _ in range(C.LIMITS["model_calls"]):
        lim.add_model_call(1000, 50)
    assert lim.before_model() == "model_calls"
    lim.new_turn()
    assert lim.before_model() is None
    lim.add_model_call(C.LIMITS["turn_tokens"], 0)
    assert lim.before_model() == "turn_tokens"
    lim.new_turn()
    assert lim.before_model() is None
    lim.add_model_call(C.LIMITS["daily_tokens"] - lim.used_today, 0)
    assert lim.before_model() == "daily_tokens"                   # the day's tokens carry over between turns
    assert D.Limits(used_today=C.LIMITS["daily_tokens"]).before_model() == "daily_tokens"


def test_tool_budgets():
    lim = D.Limits()
    for _ in range(C.LIMITS["same_tool"]):
        assert lim.before_tool("find_slots") is None
        lim.add_tool_call("find_slots")
    assert lim.before_tool("find_slots") == "same_tool"
    assert lim.before_tool("lookup_vehicle") is None
    for tool in ("book_slot", "create_ticket"):
        assert lim.before_tool(tool) is None
        lim.add_tool_call(tool)
    assert lim.before_tool("cancel_booking") == "writes"           # a third write in one turn
    assert lim.before_tool("get_booking") is None                  # reads still go
    for tool in ("get_booking", "list_bookings", "check_warranty"):
        lim.add_tool_call(tool)
    assert lim.before_tool("list_centres") == "tool_calls"         # ten calls in the turn


def test_the_limits_leave_room_for_the_near_misses():
    assert C.LIMITS["writes"] >= 2 and C.LIMITS["output_tokens"] >= 1000   # a two-call booking, a 40-line list
