"""A world for the offline tests: the fake API, lab 9's MCP server in memory, a scripted model, the team graph.

Nothing here needs Ollama or Postgres. The MCP server is the real one (lab 8's six tools and this lab's three),
reached over the SDK's in-memory transport; the graph, the guards, the approval card and the trace are the real
ones; only the model is scripted (pravah_graph.scripted.ScriptedChat).
"""
from __future__ import annotations

import json
import tempfile
from datetime import datetime
from pathlib import Path
from typing import Any

from langchain_core.messages import HumanMessage
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import Command

from pravah_graph import config
from pravah_graph.graph import build
from pravah_graph.llm import Model, Recorder
from pravah_graph.manual import ManualIndex, QueryVectors
from pravah_graph.mcp_server import build as build_server
from pravah_graph.mcp_tools import BookingTools, Connection
from pravah_graph.scripted import ScriptedChat
from pravah_graph.session import Session
from pravah_graph.tracing import ReplayClock, Tracer, events_from_spans, seal

from pravah_api import PravahClient, Store, demo_token
from pravah_mcp.server import Caller

_INDEX: ManualIndex | None = None


def call(name: str, args: dict[str, Any], cid: str) -> dict[str, Any]:
    """One tool call as the scripted model writes it (Ollama's native shape)."""
    return {"tool_calls": [{"id": cid, "function": {"name": name, "arguments": args}}]}


def plan(route: str, manual: str = "", booking: str = "") -> str:
    return json.dumps({"route": route, "manual_task": manual, "booking_task": booking})


class FakeWorld:
    def __init__(self, customer: str = "CUS-0002", now: str = "2027-01-11T10:00:00+05:30") -> None:
        global _INDEX
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.store = Store.memory()
        self.store.set_clock(now)
        self.customer = customer
        self.api = PravahClient(self.store, token=demo_token(customer))
        self.server = build_server(lambda: Caller(api=self.api))
        self.connection = Connection(self.server).__enter__()
        self.tools = BookingTools(self.connection)
        self.clock = ReplayClock(1798329600.0)
        self.journal = self.dir / "journal.jsonl"
        self.tracer = Tracer("TEST", self.clock, self.journal)
        self.saver = InMemorySaver()
        self.app = build(self.saver)
        if _INDEX is None:
            _INDEX = ManualIndex.load()
        self.index = _INDEX
        self.now = datetime.fromisoformat(now)
        self.chat: ScriptedChat | None = None

    def session(self, script: dict[str, list[Any]]) -> Session:
        self.chat = ScriptedChat(script)
        recorder = Recorder(None, self.chat, mode="record")
        return Session(conversation_id="TEST", customer_id=self.customer, now=self.now, model=Model(recorder, self.clock),
                       tracer=self.tracer, clock=self.clock, tools=self.tools, index=self.index,
                       vectors=QueryVectors(live=False))

    def run_turn(self, session: Session, text: str, turn: int = 1, decisions: list[str] | None = None,
                 thread: str = "t-test") -> tuple[Any, list[dict[str, Any]]]:
        """One customer turn through the team graph; each card is answered from `decisions` (deny when empty)."""
        from pravah_graph.app import graph_run
        decisions = list(decisions or [])
        root = self.tracer.start("invoke_agent Pravah Mitra", "INTERNAL", None,
                                 {"gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": config.AGENT_NAME,
                                  "pravah.turn": turn})
        root.record("pravah.user_message", text)
        cards = []
        out = graph_run(self.app, {"messages": [HumanMessage(text)], "turn": turn}, session, thread, root, "start")
        while out.interrupts:
            card = out.interrupts[0].value
            cards.append(card)
            out = graph_run(self.app, Command(resume={"decision": decisions.pop(0) if decisions else "deny"}),
                            session, thread, root, "resume")
        root.record("pravah.reply", out.value.get("reply", "")).ok().finish()
        return out, cards

    def events(self) -> list[dict[str, Any]]:
        return events_from_spans(seal(self.journal))

    def bookings(self) -> list[dict[str, Any]]:
        return [a for a in self.store.audit() if a["op"] == "book_slot" and a.get("write") and a.get("ok")
                and not a.get("replay")]

    def close(self) -> None:
        self.connection.__exit__(None, None, None)
        self.tmp.cleanup()
