"""Model calls: LangChain messages in, an `AIMessage` out, through lab 7's raw Ollama client, recorded.

Every agent in the graph calls the model through `Model.invoke(messages, key=..., parent=span)`:

- the messages are turned into the exact JSON body of Ollama's native `/api/chat` (lab 7's `request_body`), with
  the tool definitions and, for structured output, a JSON Schema in `format`;
- the call is replayed from fixtures/model-calls.jsonl, or made live and appended there (`Recorder` below), keyed
  by conversation, turn, agent and step, and refused when the request differs from the recorded one;
- the reply becomes an `AIMessage` whose tool calls keep the IDs the model gave when it was recorded, so a replayed
  run builds byte for byte the same history, checkpoints and idempotency keys;
- each call is a `chat <model>` span in the conversation's trace, with lab 7's attributes.

`LlmkitShim` gives labs 5 and 6 the llmkit-style `complete(LLMRequest)` they expect, so lab 5's grounded answer loop
and lab 6's rewriter run unchanged on the same recorded client.

LangChain's `ChatOllama` is not used here: a recording must be keyed and fingerprinted on the exact request body,
which `ChatOllama` builds internally (README, "Why not ChatOllama").
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage

from . import config, deps  # noqa: F401  (deps puts labs 5 to 8 on the path)

from booking_agent.model import OllamaChat, ModelReply, reply_from_message, request_body  # noqa: E402  (lab 7)
from booking_agent.recording import (MissingRecording, StaleRecording, canonical, explain_difference,  # noqa: E402
                                     read, sha)

__all__ = ["Model", "Recorder", "MissingRecording", "StaleRecording", "LlmkitShim", "OllamaChat", "to_ollama", "read",
           "live_client"]


# ================================================================================================ messages
def to_ollama(messages: list[AnyMessage]) -> list[dict[str, Any]]:
    """LangChain messages as Ollama's native chat messages (lab 7's shapes)."""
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


def to_ai_message(reply: ModelReply, rec: dict[str, Any]) -> AIMessage:
    """The reply as an AIMessage; `id` is derived from the fixture key, so add_messages never sees two replies with
    the same id and a replay rebuilds the same message ids."""
    calls = [{"id": c.id, "name": c.name, "args": c.arguments, "type": "tool_call"} for c in reply.tool_calls]
    return AIMessage(content=reply.content, tool_calls=calls, id=f"ai-{rec['key']}",
                     usage_metadata={"input_tokens": reply.input_tokens, "output_tokens": reply.output_tokens,
                                     "total_tokens": reply.input_tokens + reply.output_tokens},
                     response_metadata={"model": reply.model, "finish_reason": reply.finish_reason,
                                        "latency_ms": reply.latency_ms, "fixture_key": rec["key"],
                                        "request_sha": rec["request_sha"]})


# ================================================================================================ recordings
def fingerprint(body: dict[str, Any]) -> dict[str, Any]:
    """Lab 7's request fingerprint, plus the structured-output schema (`format`), which lab 7's agent never sent."""
    core = {k: body.get(k) for k in ("model", "messages", "tools", "think", "options", "format")}
    return {"request_sha": sha(core), "messages_sha": [sha(m, 8) for m in body.get("messages", [])],
            "tools_sha": sha(body.get("tools"), 8)}


class Recorder:
    """Model calls replayed from `path`, or made live and appended to `path` (lab 7's recorder, with `format` in
    the fingerprint and the agent's name in every record).

    mode "replay": every call must be in the file with the same request fingerprint.
    mode "record": recorded calls with the same fingerprint are reused; anything else is called live and appended,
                   so a run that stops (a time limit, a killed process) resumes where it stopped.
    """

    def __init__(self, path: Path | None, live: Any = None, mode: str = "replay",
                 prompts: dict[str, str] | None = None) -> None:
        if mode not in ("replay", "record"):
            raise ValueError(f"unknown mode {mode!r}")
        if mode == "record" and live is None:
            raise ValueError("mode 'record' needs a live model client")
        self.path, self.live, self.mode, self.prompts = path, live, mode, prompts or {}
        self.store = read(path)
        self.runtime = live.version() if live is not None else ""
        self.digests: dict[str, str | None] = {}
        self.live_calls = self.replayed_calls = 0

    def complete(self, key: str, body: dict[str, Any], agent: str) -> tuple[ModelReply, dict[str, Any]]:
        fp = fingerprint(body)
        rec = self.store.get(key)
        if rec is not None and rec["request_sha"] != fp["request_sha"]:
            if self.mode == "replay":
                raise StaleRecording(f"{key}: the request differs from the recording "
                                     f"({explain_difference(rec, fp, body)})")
            rec = None
        if rec is not None:
            self.replayed_calls += 1
            return reply_from_message(rec["reply"], input_tokens=rec["input_tokens"],
                                      output_tokens=rec["output_tokens"], latency_ms=rec["latency_ms"],
                                      finish_reason=rec["finish_reason"], model=rec["model"]), rec
        if self.mode == "replay":
            raise MissingRecording(f"{key}: no recorded model call (the conversation went further than the "
                                   "recording)")
        reply = self.live.send(body)
        self.live_calls += 1
        model = body["model"]
        if model not in self.digests:
            self.digests[model] = self.live.digest(model)
        rec = {"key": key, **fp, "agent": agent,
               "reply": {"content": reply.message.get("content") or "",
                         "tool_calls": reply.message.get("tool_calls") or []},
               "finish_reason": reply.finish_reason, "input_tokens": reply.input_tokens,
               "output_tokens": reply.output_tokens, "latency_ms": round(reply.latency_ms, 1), "model": model,
               "digest": self.digests[model], "params": {"think": body.get("think"), **body.get("options", {})},
               "structured_output": "format" in body, "prompts": self.prompts, "runtime": self.runtime,
               "recorded": time.strftime("%Y-%m-%d"), "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
        self.store[key] = rec
        if self.path:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with self.path.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return reply, rec


# ================================================================================================ the client
class Model:
    """One model for every agent; `invoke` makes one recorded call and traces it."""

    def __init__(self, recorder: Recorder, clock: Any, model: str = config.MODEL) -> None:
        self.recorder, self.clock, self.model = recorder, clock, model

    def invoke(self, messages: list[AnyMessage], *, key: str, parent: Any, agent: str, turn: int,
               tools: list[dict[str, Any]] | None = None, format: dict[str, Any] | None = None,
               options: dict[str, Any] | None = None, prompt: str | None = None) -> AIMessage:
        opts = dict(options if options is not None else config.OPTIONS)
        body = request_body(to_ollama(messages), tools or [], model=self.model, options=opts, think=config.THINK)
        if format is not None:
            body["format"] = format
        attrs = {"gen_ai.operation.name": "chat", "gen_ai.provider.name": "ollama",
                 "gen_ai.request.model": self.model, "gen_ai.agent.name": agent,
                 "gen_ai.request.temperature": float(opts.get("temperature", 0)),
                 "gen_ai.request.seed": opts.get("seed"), "gen_ai.request.max_tokens": opts.get("num_predict"),
                 "pravah.turn": turn, "pravah.agent": agent, "pravah.fixture.key": key,
                 "pravah.request.num_ctx": opts.get("num_ctx"), "pravah.request.think": config.THINK,
                 "pravah.request.structured": format is not None}
        if prompt:
            name, _, version = prompt.rpartition(".v")
            attrs.update({"gen_ai.prompt.name": name, "gen_ai.prompt.version": "v" + version})
        span = parent.tracer.start(f"chat {self.model}", "CLIENT", parent, attrs)
        try:
            reply, rec = self.recorder.complete(key, body, agent)
        except Exception as exc:
            span.error(type(exc).__name__, str(exc)[:200]).finish()
            raise
        self.clock.model_call(reply.latency_ms)
        finish = "tool_calls" if reply.tool_calls else ("length" if reply.finish_reason == "length" else "stop")
        span.set(gen_ai__response__model=reply.model, gen_ai__response__finish_reasons=[finish],
                 gen_ai__usage__input_tokens=reply.input_tokens, gen_ai__usage__output_tokens=reply.output_tokens,
                 pravah__request__sha=rec["request_sha"], pravah__latency_ms=reply.latency_ms)
        parts = ([{"type": "text", "content": reply.content}] if reply.content else []) + [
            {"type": "tool_call", "id": c.id, "name": c.name, "arguments": c.arguments} for c in reply.tool_calls]
        span.record("gen_ai.output.messages", [{"role": "assistant", "parts": parts, "finish_reason": finish}])
        span.ok().finish()
        return to_ai_message(reply, rec)


class LlmkitShim:
    """llmkit's `complete(LLMRequest)` for lab 5's answer loop and lab 6's rewriter, on the recorded `Model`.

    The request becomes the same Ollama body llmkit would send (a system message, the turns, `num_predict`,
    temperature, seed and options, the JSON Schema in `format`); every call gets the next key from `keys`.
    """

    def __init__(self, model: Model, keys: Any, parent: Any, agent: str, turn: int, prompt: str | None = None):
        self.model, self.keys, self.parent, self.agent, self.turn, self.prompt = model, keys, parent, agent, turn, prompt

    def complete(self, req: Any) -> Any:
        from llmkit.types import Result, Usage

        messages: list[AnyMessage] = [SystemMessage(req.system)] if req.system else []
        for m in req.messages:
            messages.append(AIMessage(m.content) if m.role == "assistant" else HumanMessage(m.content))
        options = {"num_predict": req.max_output_tokens}
        for k in ("temperature", "top_p", "seed"):
            if getattr(req, k, None) is not None:
                options[k] = getattr(req, k)
        options.update(req.options)
        ai = self.model.invoke(messages, key=next(self.keys), parent=self.parent, agent=self.agent, turn=self.turn,
                               format=req.json_schema, options=options, prompt=self.prompt or req.feature)
        meta = ai.response_metadata
        return Result(text=ai.content, stop="truncated" if meta["finish_reason"] == "length" else "complete",
                      raw_stop=meta["finish_reason"], usage=Usage(input=ai.usage_metadata["input_tokens"],
                                                                  output=ai.usage_metadata["output_tokens"]),
                      provider="ollama", model=meta["model"], latency_ms=meta["latency_ms"])


def live_client() -> Any:
    """The client for live calls: Ollama (OLLAMA_HOST), or the tests' scripted model when PRAVAH_GRAPH_SCRIPT is set."""
    if os.environ.get("PRAVAH_GRAPH_SCRIPT"):
        from .scripted import ScriptedChat
        return ScriptedChat(os.environ["PRAVAH_GRAPH_SCRIPT"])
    return OllamaChat(host=config.OLLAMA_HOST, timeout=config.MODEL_TIMEOUT_S)
