"""A scripted stand-in for the model, so lab 7's loop can drive the MCP tools without Ollama (as in lab 7's tests)."""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any


def call(name: str, args: dict[str, Any] | None = None, cid: str = "") -> dict[str, Any]:
    return {"id": cid or f"call_{name}", "function": {"index": 0, "name": name, "arguments": args or {}}}


def calls(*items: dict[str, Any]) -> dict[str, Any]:
    return {"role": "assistant", "content": "", "tool_calls": list(items)}


def text(content: str) -> dict[str, Any]:
    return {"role": "assistant", "content": content}


class ScriptedModel:
    """Plays assistant turns in order (a callable entry gets the request body) and keeps every request."""

    mode = "replay"

    def __init__(self, script: list[Any]) -> None:
        self.script, self.bodies = list(script), []
        self.replayed_calls = self.live_calls = 0

    def complete(self, key: str, body: dict[str, Any]):
        from booking_agent.model import reply_from_message
        self.bodies.append(json.loads(json.dumps(body)))
        if not self.script:
            raise AssertionError(f"the loop made more model calls than the test scripted ({key})")
        entry = self.script.pop(0)
        msg = entry(body) if callable(entry) else entry
        self.replayed_calls += 1
        reply = reply_from_message(msg, input_tokens=1000, output_tokens=40, latency_ms=1500.0, finish_reason="stop",
                                   model="qwen3.5:4b")
        return reply, {"request_sha": "0" * 16}


def make_agent(connection: Any, script: list[Any], *, approve: Any = None, phone: str = "+91 98765 40002"):
    """Lab 7's agent with its tools behind `connection`, a scripted model and an approval callback."""
    from booking_agent.agent import business_redactor
    from booking_agent.trace import ReplayClock, Tracer
    from pravah_mcp.host import McpAgent
    from pravah_mcp.pins import lock_fingerprints

    model = ScriptedModel(script)
    tracer = Tracer("TEST-8", ReplayClock(1798329600.0), capture_content=True, redactor=business_redactor())
    agent = McpAgent(connection, model, tracer, approve=approve or (lambda turn, tool, args: "approve"),
                     lock=lock_fingerprints())
    session = agent.start("TEST-8", phone, datetime.fromisoformat("2027-01-11T10:00:00+05:30"))
    return agent, session, model, tracer
