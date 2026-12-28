"""The booking agent's graph at the commit that produced the M9-27 trace.

    START -> agent -> route: END (a reply) | approval (a booking) | tools
    approval -> tools (approved) | agent (declined)
    tools -> agent

The model decides every step, and the turn ends when it replies without a tool call. The approval card is an
interrupt: the app shows it and resumes the thread with the customer's decision.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Annotated, Any, Literal, TypedDict

from langchain_core.messages import AnyMessage, SystemMessage, ToolMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.types import Command, interrupt
from pydantic import BaseModel

from checkpoint.runtime import chat, today

from .tools import NEEDS_APPROVAL, TOOLS, call_tool

PROMPT = re.match(r"---\n.*?\n---\n(.*)", Path(__file__).with_name("prompt.md").read_text(encoding="utf-8"),
                  re.S).group(1).strip()
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


class State(TypedDict, total=False):
    messages: Annotated[list[AnyMessage], add_messages]
    turn: int


class Decision(BaseModel):
    decision: Literal["approve", "deny"]


def system_prompt() -> str:
    now = today()
    return PROMPT.replace("{today}", f"{WEEKDAYS[now.weekday()]} {now.day} {MONTHS[now.month - 1]} {now.year}, "
                                     f"{now:%H:%M} IST")


def agent(state: State) -> dict[str, Any]:
    return {"messages": [chat([SystemMessage(system_prompt()), *state["messages"]], TOOLS)]}


def route(state: State) -> str:
    calls = state["messages"][-1].tool_calls
    if not calls:
        return END
    return "approval" if any(c["name"] in NEEDS_APPROVAL for c in calls) else "tools"


def approval(state: State) -> Command:
    ai = state["messages"][-1]
    call = next(c for c in ai.tool_calls if c["name"] in NEEDS_APPROVAL)
    answer = interrupt({"call_id": call["id"], "tool": call["name"], "args": call["args"]}, response_schema=Decision)
    if answer.decision == "approve":
        return Command(goto="tools")
    declined = [ToolMessage(json.dumps({"ok": False, "error": "The customer declined the approval card: nothing was "
                                                              "booked."}), tool_call_id=c["id"], name=c["name"])
                for c in ai.tool_calls]
    return Command(goto="agent", update={"messages": declined})


def tools(state: State) -> dict[str, Any]:
    return {"messages": [ToolMessage(json.dumps(call_tool(c), ensure_ascii=False), tool_call_id=c["id"],
                                     name=c["name"]) for c in state["messages"][-1].tool_calls]}


def build(checkpointer: Any):
    g = StateGraph(State)
    g.add_node("agent", agent)
    g.add_node("approval", approval, destinations=("tools", "agent"))
    g.add_node("tools", tools)
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", route, ["approval", "tools", END])
    g.add_edge("tools", "agent")
    return g.compile(checkpointer=checkpointer)
