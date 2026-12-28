"""Step 4: the supervisor's structured decision as the plan that code executes (graph.plan_from)."""
import pytest

from pravah_graph.config import BOOKING, MANUAL
from pravah_graph.graph import PLAN_SCHEMA, ROUTES, plan_from


@pytest.mark.parametrize("route, agents", [("manual_expert", [MANUAL]), ("booking_agent", [BOOKING]),
                                           ("both", [MANUAL, BOOKING]), ("neither", [])])
def test_each_route_gives_its_agents_in_a_fixed_order(route, agents):
    plan, tasks = plan_from({"route": route, "manual_task": " Explain E-22. ", "booking_task": "Book a check. "})
    assert plan == agents
    assert set(tasks) == set(agents)
    assert all(t == t.strip() for t in tasks.values())


def test_tasks_belong_to_their_agent():
    plan, tasks = plan_from({"route": "both", "manual_task": "Explain E-22", "booking_task": "Book Whitefield"})
    assert tasks == {MANUAL: "Explain E-22", BOOKING: "Book Whitefield"}


def test_an_unknown_route_goes_to_the_booking_agent_alone():
    assert plan_from({"route": "everyone"})[0] == [BOOKING]
    assert plan_from({})[0] == [BOOKING]


def test_no_agent_appears_twice_and_the_enum_is_closed():
    for route in ROUTES:
        plan, _ = plan_from({"route": route, "manual_task": "", "booking_task": ""})
        assert len(plan) == len(set(plan)) <= 2
    assert PLAN_SCHEMA["properties"]["route"]["enum"] == list(ROUTES)
    assert set(PLAN_SCHEMA["required"]) == {"route", "manual_task", "booking_task"}


def test_missing_tasks_become_empty_strings():
    plan, tasks = plan_from({"route": "booking_agent"})
    assert tasks == {BOOKING: ""}
