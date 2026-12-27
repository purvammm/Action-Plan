"""Step 5: the step, token, time and tool-call budgets of one customer turn."""
from __future__ import annotations

from fakes import call, calls, make_agent

from booking_agent.guards import TurnBudget


class Clock:
    def __init__(self) -> None:
        self.t = 1000.0

    def __call__(self) -> float:
        return self.t


def test_step5_a_fresh_turn_may_go_on():
    b = TurnBudget(Clock(), max_steps=8, max_tokens=40_000, deadline_s=900, max_tool_calls=6)
    assert b.exhausted() is None and b.can_call_tool()


def test_step5_the_step_budget():
    b = TurnBudget(Clock(), max_steps=2, max_tokens=40_000, deadline_s=900, max_tool_calls=6)
    b.add_model_call(100, 10)
    assert b.exhausted() is None
    b.add_model_call(100, 10)
    assert b.exhausted() == "step_budget"


def test_step5_the_token_budget_counts_input_and_output():
    b = TurnBudget(Clock(), max_steps=8, max_tokens=1_000, deadline_s=900, max_tool_calls=6)
    b.add_model_call(950, 49)
    assert b.exhausted() is None
    b.add_model_call(0, 1)
    assert b.exhausted() == "token_budget"


def test_step5_the_deadline():
    clock = Clock()
    b = TurnBudget(clock, max_steps=8, max_tokens=40_000, deadline_s=60, max_tool_calls=6)
    clock.t += 59.9
    assert b.exhausted() is None
    clock.t += 0.1
    assert b.exhausted() == "deadline"


def test_step5_budgets_are_checked_in_order():
    clock = Clock()
    b = TurnBudget(clock, max_steps=1, max_tokens=10, deadline_s=1, max_tool_calls=6)
    b.add_model_call(100, 10)
    clock.t += 5
    assert b.exhausted() == "step_budget", "steps first, then tokens, then the deadline"


def test_step5_the_tool_call_budget():
    b = TurnBudget(Clock(), max_steps=8, max_tokens=40_000, deadline_s=900, max_tool_calls=2)
    b.add_tool_call()
    assert b.can_call_tool()
    b.add_tool_call()
    assert not b.can_call_tool()


def test_step5_a_model_that_never_stops_is_stopped_by_the_step_budget(store):
    script = [calls(call("lookup_vehicle", {}, f"c{n}")) for n in range(1, 12)]
    agent, s, model, _ = make_agent(store, script, budgets={"max_tool_calls": 100})
    r = agent.run_turn(s, "Show me my scooter.")
    assert r.stop_reason == "step_budget" and r.steps == 8
    assert r.reply.startswith("Sorry"), "the hand-over is written by code"


def test_step5_too_many_tool_calls_stop_the_turn(store):
    script = [calls(call("lookup_vehicle", {}, f"c{n}")) for n in range(1, 12)]
    agent, s, model, _ = make_agent(store, script)
    r = agent.run_turn(s, "Show me my scooter.")
    assert r.stop_reason == "tool_budget" and r.tool_calls == 6
