"""A scripted stand-in for the model, so that the loop can be tested without Ollama."""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from booking_agent.model import reply_from_message


def call(name: str, args: dict[str, Any] | None = None, cid: str = "") -> dict[str, Any]:
    """One tool call in Ollama's native format."""
    return {"id": cid or f"call_{name}", "function": {"index": 0, "name": name, "arguments": args or {}}}


def calls(*items: dict[str, Any]) -> dict[str, Any]:
    """An assistant turn that asks for these tool calls."""
    return {"role": "assistant", "content": "", "tool_calls": list(items)}


def text(content: str) -> dict[str, Any]:
    """An assistant turn with a final answer."""
    return {"role": "assistant", "content": content}


class ScriptedModel:
    """Plays a list of assistant turns in order; a callable entry gets the request body and returns the turn.

    It keeps every request it was sent (`bodies`), so tests can check what the model saw.
    """

    mode = "replay"

    def __init__(self, script: list[Any]) -> None:
        self.script = list(script)
        self.bodies: list[dict[str, Any]] = []
        self.replayed_calls = self.live_calls = 0

    def complete(self, key: str, body: dict[str, Any]):
        self.bodies.append(json.loads(json.dumps(body)))
        if not self.script:
            raise AssertionError(f"the loop made more model calls than the test scripted ({key})")
        entry = self.script.pop(0)
        msg = entry(body) if callable(entry) else entry
        self.replayed_calls += 1
        reply = reply_from_message(msg, input_tokens=1000, output_tokens=40, latency_ms=1500.0, finish_reason="stop",
                                   model="qwen3.5:4b")
        return reply, {"request_sha": "0" * 16}

    def seen(self) -> str:
        """Everything the model was sent, as one string."""
        return json.dumps(self.bodies, ensure_ascii=False)


def make_agent(store: Any, script: list[Any], *, customer: str = "CUS-0002", approve: Any = None,
               capture: bool = True, budgets: dict[str, Any] | None = None):
    """An agent for one customer on `store`, with a scripted model and an approval callback (default: approve)."""
    from booking_agent.agent import Agent, business_redactor
    from booking_agent.trace import ReplayClock, Tracer
    from pravah_api import PravahClient, demo_token

    api = PravahClient(store, token=demo_token(customer))
    model = ScriptedModel(script)
    tracer = Tracer("TEST-1", ReplayClock(1798329600.0), capture_content=capture, redactor=business_redactor())
    agent = Agent(api, model, tracer, approve=approve or (lambda turn, tool, args: "approve"), budgets=budgets)
    phone = store.customer(customer)["phone"]
    session = agent.start("TEST-1", phone, datetime.fromisoformat("2027-01-11T10:00:00+05:30"))
    return agent, session, model, tracer


def booked(store: Any) -> list[dict[str, Any]]:
    """Effective bookings in the API's audit log (idempotent replays do not count)."""
    return [a for a in store.audit() if a["op"] == "book_slot" and a["ok"] and not a["replay"]]
