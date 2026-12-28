"""Model calls for the checkpoint's agents: LangChain messages in, an AIMessage out, recorded by request fingerprint.

The request is the exact JSON body of Ollama's native `/api/chat` (lab 7's `request_body`), with the agent's tools as
JSON Schema: LangChain's `@tool` turns each function's arguments, types and docstring into the definition the model
sees. A recorded reply is looked up by the fingerprint of that body (lab 7's), not by position, so the broken agent's
calls and the reference fix's calls live in one file, and your fix replays exactly the requests it makes as one of
them did. Any other request needs `--live`, which calls the model through Ollama and records to out/.
"""
from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langchain_core.utils.function_calling import convert_to_openai_tool

from . import env
from .runtime import RunawayCap

from booking_agent.model import OllamaChat, reply_from_message, request_body  # noqa: E402  (lab 7)
from booking_agent.recording import fingerprint  # noqa: E402


class MissingRecording(LookupError):
    """A replay needed a model reply for a request that no recording has."""


def to_ollama(messages: list[AnyMessage]) -> list[dict[str, Any]]:
    """LangChain messages as Ollama's native chat messages."""
    out = []
    for m in messages:
        if isinstance(m, SystemMessage):
            out.append({"role": "system", "content": m.content})
        elif isinstance(m, HumanMessage):
            out.append({"role": "user", "content": m.content})
        elif isinstance(m, AIMessage):
            turn: dict[str, Any] = {"role": "assistant", "content": m.content or ""}
            if m.tool_calls:
                turn["tool_calls"] = [{"id": c["id"], "function": {"name": c["name"], "arguments": c["args"]}}
                                      for c in m.tool_calls]
            out.append(turn)
        elif isinstance(m, ToolMessage):
            out.append({"role": "tool", "tool_name": m.name or "", "content": m.content})
        else:
            raise TypeError(f"cannot send a {type(m).__name__} to the model")
    return out


def tool_definitions(tools: list[Any]) -> list[dict[str, Any]]:
    """@tool functions (or ready definitions) as Ollama's `tools`: type function, name, description, parameters."""
    return [t if isinstance(t, dict) else convert_to_openai_tool(t) for t in tools]


class Calls:
    """Recorded model replies by request fingerprint: fixtures/ and out/; live calls append to out/ (or `record`)."""

    def __init__(self, live: bool = False, record: Path | None = None) -> None:
        self.live, self.record = live, record or env.LIVE_CALLS
        self.build = ""                                   # which agent the calls are for, written into new records
        self.by_sha: dict[str, dict[str, Any]] = {}
        for path in (env.MODEL_CALLS, env.LIVE_CALLS, self.record):
            if path.exists():
                for line in path.read_text(encoding="utf-8").splitlines():
                    if line.strip():
                        rec = json.loads(line)
                        self.by_sha[rec["request_sha"]] = rec
        self.client = OllamaChat(host=env.OLLAMA_HOST, timeout=env.MODEL_TIMEOUT_S) if live else None
        self.live_calls = self.replayed = 0
        self._meta: dict[str, Any] = {}

    def reply(self, key: str, body: dict[str, Any], agent: str) -> tuple[Any, dict[str, Any]]:
        fp = fingerprint(body)
        rec = self.by_sha.get(fp["request_sha"])
        if rec is not None:
            self.replayed += 1
            return reply_from_message(rec["reply"], input_tokens=rec["input_tokens"], output_tokens=rec["output_tokens"],
                                      latency_ms=rec["latency_ms"], finish_reason=rec["finish_reason"],
                                      model=rec["model"]), rec
        if not self.live:
            raise MissingRecording(f"{key}: no recorded reply for this request, so your agent asks the model "
                                   "something neither recorded agent asked; run with --live to make the call through "
                                   "Ollama")
        if not self._meta:
            self._meta = {"runtime": self.client.version(), "digest": self.client.digest(body["model"])}
        reply = self.client.send(body)
        self.live_calls += 1
        rec = {"key": key, **fp, "agent": agent, "build": self.build,
               "reply": {"content": reply.message.get("content") or "",
                         "tool_calls": reply.message.get("tool_calls") or []},
               "finish_reason": reply.finish_reason, "input_tokens": reply.input_tokens,
               "output_tokens": reply.output_tokens, "latency_ms": round(reply.latency_ms, 1), "model": body["model"],
               "digest": self._meta["digest"], "params": {"think": body.get("think"), **body.get("options", {})},
               "runtime": self._meta["runtime"], "recorded": time.strftime("%Y-%m-%d"),
               "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
        self.by_sha[rec["request_sha"]] = rec
        self.record.parent.mkdir(parents=True, exist_ok=True)
        with self.record.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return reply, rec


class Model:
    """The model of one conversation: every call is recorded, logged as a `model` event and capped per turn."""

    def __init__(self, calls: Calls, conv: Any, agent: str) -> None:
        self.calls, self.conv, self.agent = calls, conv, agent

    def invoke(self, messages: list[AnyMessage], tools: list[Any]) -> AIMessage:
        conv = self.conv
        conv.steps += 1
        if conv.steps > env.RUNAWAY_CAP:
            raise RunawayCap(f"the turn reached the harness's runaway cap of {env.RUNAWAY_CAP} model calls")
        key = f"{conv.sid}|{self.agent}|t{conv.turn}|s{conv.steps}"
        body = request_body(to_ollama(messages), tool_definitions(tools), model=env.MODEL,
                            options=dict(env.OPTIONS), think=env.THINK)
        reply, rec = self.calls.reply(key, body, self.agent)
        calls = [{"id": c.id, "name": c.name, "args": c.arguments, "type": "tool_call"} for c in reply.tool_calls]
        ai = AIMessage(content=reply.content, tool_calls=calls, id=f"ai-{key}",
                       usage_metadata={"input_tokens": reply.input_tokens, "output_tokens": reply.output_tokens,
                                       "total_tokens": reply.input_tokens + reply.output_tokens},
                       response_metadata={"model": reply.model, "finish_reason": reply.finish_reason,
                                          "latency_ms": reply.latency_ms, "request_sha": rec["request_sha"]})
        conv.log_model(ai, rec, n_messages=len(messages), n_tools=len(tools))
        return ai
