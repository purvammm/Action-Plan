"""A scripted model for the tests: the same `send(body)` as lab 7's Ollama client, answers from a JSON script.

The tests drive the real graph, the real MCP server and the real fake API with it, without Ollama and without
recordings, including the kill-and-resume path, where every graph run is a new process (set
PRAVAH_GRAPH_SCRIPT to the script's path and the workers use it too). A script maps an agent to its replies:

    {"supervisor": ["{\\"route\\": \\"booking_agent\\", \\"manual_task\\": \\"\\", \\"booking_task\\": \\"...\\"}"],
     "booking_agent": [{"tool_calls": [{"id": "call_1", "function": {"name": "find_slots", "arguments": {...}}}]},
                       "Booked: {book_slot.booking_id}."],
     "manual_expert": ["{\\"citations\\": [...], \\"answer\\": \\"...\\"}"]}

A request gets the reply whose position is the number of assistant messages it already contains (the booking
agent's history across turns included), so a resumed process gets the same reply as the first one would have.
`{tool.field}` in a reply is replaced by that field of the latest successful result of that tool in the request.
"""
from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from . import deps  # noqa: F401

from booking_agent.model import ModelReply, reply_from_message  # noqa: E402

PLACEHOLDER = re.compile(r"\{(\w+)\.(\w+)\}")


def agent_of(body: dict[str, Any]) -> str:
    system = next((m["content"] for m in body["messages"] if m["role"] == "system"), "")
    if "supervisor of Pravah Mitra" in system:
        return "supervisor"
    if "booking agent of Pravah Mitra" in system:
        return "booking_agent"
    if system.startswith("Translate") or system.startswith("Rewrite"):
        return "rewrite"
    return "manual_expert"


class ScriptedChat:
    provider = "scripted"

    def __init__(self, script: dict[str, list[Any]] | str | Path) -> None:
        if not isinstance(script, dict):
            script = json.loads(Path(script).read_text(encoding="utf-8"))
        self.script = script
        self.calls: list[tuple[str, int]] = []

    def version(self) -> str:
        return "scripted"

    def digest(self, model: str) -> str:
        return "scripted"

    def send(self, body: dict[str, Any]) -> ModelReply:
        agent = agent_of(body)
        replies = self.script.get(agent) or [""]
        n = sum(1 for m in body["messages"] if m["role"] == "assistant")
        item = replies[min(n, len(replies) - 1)]
        self.calls.append((agent, n))
        message = {"role": "assistant", "content": item} if isinstance(item, str) else {"role": "assistant",
                                                                                          "content": "", **item}
        message["content"] = PLACEHOLDER.sub(lambda m: str(self._latest(body, m[1], m[2])), message["content"])
        return reply_from_message(message, input_tokens=sum(len(str(m.get("content", ""))) // 4
                                                            for m in body["messages"]),
                                  output_tokens=len(message["content"]) // 4 + 5, latency_ms=1000.0,
                                  finish_reason="stop", model=body["model"])

    @staticmethod
    def _latest(body: dict[str, Any], tool: str, field: str) -> Any:
        for m in reversed(body["messages"]):
            if m["role"] == "tool" and m.get("tool_name") == tool:
                data = json.loads(m["content"])
                if data.get("ok"):
                    return (data.get("result") or {}).get(field, "")
        return ""
