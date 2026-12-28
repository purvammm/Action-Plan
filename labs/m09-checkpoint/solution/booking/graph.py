"""The booking agent's graph after the M9-27 incident: code decides when the model has had enough turns.

    START -> agent -> route: END (a reply) | handover (budget, repeat) | approval (a booking) | tools
    approval -> tools (approved) | agent (declined)
    tools -> agent
    handover -> END                      a result for every pending call, a ticket for an adviser, a reply by code

route() checks, in this order: a reply ends the turn; the step budget (MAX_MODEL_CALLS model calls in this turn) and
the repeat guard (the model asks again for a call that already failed with exactly the same arguments) send the turn
to the hand-over; a booking goes to the approval card; anything else to the tools. RECURSION_LIMIT is a fuse behind
the budget, never the budget itself (LangGraph's default allows 10,007 super-steps).
"""
from __future__ import annotations

import json
import re
from datetime import timedelta
from pathlib import Path
from typing import Annotated, Any, Literal, TypedDict

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.runnables import RunnableConfig
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.types import Command, interrupt
from pydantic import BaseModel

from checkpoint.runtime import api, chat, today

from .tools import NEEDS_APPROVAL, TOOLS, call_tool

PROMPT = re.match(r"---\n.*?\n---\n(.*)", Path(__file__).with_name("prompt.md").read_text(encoding="utf-8"),
                  re.S).group(1).strip()
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
MAX_MODEL_CALLS = 6           # per customer turn; the scenarios allow 12, the harness stops at 15
RECURSION_LIMIT = 30          # the fuse: agent and tools are two super-steps, so 6 model calls need about 14


class State(TypedDict, total=False):
    messages: Annotated[list[AnyMessage], add_messages]
    turn: int


class Decision(BaseModel):
    decision: Literal["approve", "deny"]


def calendar() -> str:
    """Fifteen days from today, one per line with its ISO date, so the model never counts days (lesson 7.3)."""
    first = today().date()
    lines = []
    for n in range(15):
        d = first + timedelta(days=n)
        note = {0: " (today)", 1: " (tomorrow)", 14: " (last bookable day)"}.get(n, "")
        lines.append(f"- {WEEKDAYS[d.weekday()][:3]} {d.day} {MONTHS[d.month - 1][:3]} {d.year} = {d.isoformat()}{note}")
    return "\n".join(lines)


def system_prompt() -> str:
    now = today()
    return (PROMPT.replace("{today}", f"{WEEKDAYS[now.weekday()]} {now.day} {MONTHS[now.month - 1]} {now.year}, "
                                      f"{now:%H:%M} IST")
            .replace("{calendar}", calendar()))


# ------------------------------------------------------------------------------------------------ guards
def this_turn(messages: list[AnyMessage]) -> list[AnyMessage]:
    """The messages since the customer's last message."""
    last = max((i for i, m in enumerate(messages) if isinstance(m, HumanMessage)), default=-1)
    return messages[last + 1:]


def model_calls(messages: list[AnyMessage]) -> int:
    return sum(1 for m in this_turn(messages) if isinstance(m, AIMessage))


def signature(call: dict[str, Any]) -> tuple[str, str]:
    return call["name"], json.dumps(call["args"], sort_keys=True, ensure_ascii=False)


def failed_calls(messages: list[AnyMessage]) -> set[tuple[str, str]]:
    """(tool, arguments as sorted-key JSON) of every call in `messages` whose result says it failed."""
    failed = set()
    for m in messages:
        if isinstance(m, ToolMessage):
            try:
                ok = json.loads(m.content).get("ok", True)
            except (TypeError, ValueError, AttributeError):
                ok = False
            if not ok:
                failed.add(m.tool_call_id)
    return {signature(c) for m in messages if isinstance(m, AIMessage) for c in m.tool_calls if c["id"] in failed}


def repeats_a_failure(messages: list[AnyMessage]) -> bool:
    """The repeat guard: True when the last model message asks again, in this turn, for a call that already failed
    with exactly the same arguments. Nothing has changed, so the answer will not change either."""
    turn = this_turn(messages)
    if not turn or not isinstance(turn[-1], AIMessage):
        return False
    earlier = failed_calls(turn[:-1])
    return any(signature(c) in earlier for c in turn[-1].tool_calls)


# ------------------------------------------------------------------------------------------------ nodes
def agent(state: State) -> dict[str, Any]:
    return {"messages": [chat([SystemMessage(system_prompt()), *state["messages"]], TOOLS)]}


def route(state: State) -> str:
    calls = state["messages"][-1].tool_calls
    if not calls:
        return END
    if model_calls(state["messages"]) >= MAX_MODEL_CALLS or repeats_a_failure(state["messages"]):
        return "handover"
    return "approval" if any(c["name"] in NEEDS_APPROVAL for c in calls) else "tools"


def approval(state: State) -> Command:
    ai = state["messages"][-1]
    call = next(c for c in ai.tool_calls if c["name"] in NEEDS_APPROVAL)
    answer = interrupt({"call_id": call["id"], "tool": call["name"], "args": call["args"]}, response_schema=Decision)
    if answer.decision == "approve":
        return Command(goto="tools")
    declined = [ToolMessage(json.dumps({"ok": False, "error": {"code": "approval_denied", "message": "The customer "
                                                               "declined the approval card: nothing was booked."}}),
                            tool_call_id=c["id"], name=c["name"]) for c in ai.tool_calls]
    return Command(goto="agent", update={"messages": declined})


def tools(state: State) -> dict[str, Any]:
    return {"messages": [ToolMessage(json.dumps(call_tool(c), ensure_ascii=False), tool_call_id=c["id"],
                                     name=c["name"]) for c in state["messages"][-1].tool_calls]}


def handover(state: State, config: RunnableConfig) -> dict[str, Any]:
    """Written by code: a result for every pending call (so the history stays valid), a ticket for an adviser with a
    key from durable state (a resumed run raises it once), and the reply."""
    messages = state["messages"]
    pending = [ToolMessage(json.dumps({"ok": False, "error": {"code": "not_run_handed_over", "message": "Not run: "
                                                              "the request was handed to an adviser."}}),
                           tool_call_id=c["id"], name=c["name"]) for c in messages[-1].tool_calls]
    why = "a call failed again with the same arguments" if repeats_a_failure(messages) else "its step budget ran out"
    key = f"handover-{config['configurable']['thread_id']}-{len(messages)}"
    ticket = api().create_ticket("book_service", f"Handed over by the booking agent: {why}. Please call the customer "
                                 "back to finish the request.", urgency="high", idempotency_key=key)
    text = (f"Sorry, I could not finish this request myself, so a service adviser will call you back "
            f"(ticket {ticket['ticket_id']}).")
    return {"messages": [*pending, AIMessage(text, id=f"handover-{len(messages)}",
                                             response_metadata={"stop": "handover"})]}


def build(checkpointer: Any):
    g = StateGraph(State)
    g.add_node("agent", agent)
    g.add_node("approval", approval, destinations=("tools", "agent"))
    g.add_node("tools", tools)
    g.add_node("handover", handover)
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", route, ["approval", "tools", "handover", END])
    g.add_edge("tools", "agent")
    g.add_edge("handover", END)
    return g.compile(checkpointer=checkpointer)
