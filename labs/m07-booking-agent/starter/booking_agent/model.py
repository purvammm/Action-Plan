"""The raw model client: Ollama's native /api/chat with tools, through httpx. No agent framework, no SDK wrapper.

`request_body()` builds the exact JSON that goes to the server, so the recorder can fingerprint it, and
`OllamaChat.send()` posts it and turns the reply into a `ModelReply`. A hosted provider would need a second class
with the same two methods (lesson 7.1 shows the request and reply shapes of OpenAI, Anthropic and Gemini).
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import Any

import httpx

from . import config


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any]


@dataclass
class ModelReply:
    content: str
    tool_calls: list[ToolCall]
    input_tokens: int
    output_tokens: int
    latency_ms: float
    finish_reason: str                    # "stop" or "length" from Ollama's done_reason
    model: str
    message: dict[str, Any] = field(default_factory=dict)   # the assistant turn, appended to the history unchanged


def request_body(messages: list[dict[str, Any]], tools: list[dict[str, Any]], model: str = config.MODEL,
                 options: dict[str, Any] | None = None, think: bool = config.THINK) -> dict[str, Any]:
    """The /api/chat request: everything the model sees and every generation parameter."""
    return {"model": model, "messages": messages, "tools": tools, "stream": False, "think": think,
            "options": dict(options if options is not None else config.OPTIONS)}


def reply_from_message(message: dict[str, Any], *, input_tokens: int, output_tokens: int, latency_ms: float,
                       finish_reason: str, model: str) -> ModelReply:
    """Parse an assistant message (native format: arguments arrive as a JSON object, not a string).

    `ModelReply.message` keeps only the role, the content and the tool calls, so the history that goes back to the
    model is the same whether the reply came from the server or from a recording.
    """
    calls = []
    raw_calls = message.get("tool_calls") or []
    for n, c in enumerate(raw_calls, 1):
        fn = c.get("function") or {}
        args = fn.get("arguments")
        calls.append(ToolCall(id=str(c.get("id") or f"call_{n}"), name=str(fn.get("name") or ""),
                              arguments=args if isinstance(args, dict) else {"_unparsed": args}))
    turn = {"role": "assistant", "content": message.get("content") or ""}
    if raw_calls:
        turn["tool_calls"] = raw_calls
    return ModelReply(content=(message.get("content") or "").strip(), tool_calls=calls, input_tokens=input_tokens,
                      output_tokens=output_tokens, latency_ms=latency_ms, finish_reason=finish_reason, model=model,
                      message=turn)


class OllamaChat:
    """A live client for one Ollama server (OLLAMA_HOST)."""

    provider = "ollama"

    def __init__(self, host: str = config.OLLAMA_HOST, timeout: float = config.MODEL_TIMEOUT_S) -> None:
        self.host = host.rstrip("/")
        self.http = httpx.Client(timeout=timeout)

    def version(self) -> str:
        try:
            return "ollama " + self.http.get(f"{self.host}/api/version", timeout=5).json()["version"]
        except (httpx.HTTPError, ValueError, KeyError):
            return "ollama"

    def digest(self, model: str) -> str | None:
        """The model's digest, recorded with the fixtures so that a different build of the model is visible."""
        try:
            for m in self.http.get(f"{self.host}/api/tags", timeout=5).json().get("models", []):
                if m.get("name") == model or m.get("model") == model:
                    return m.get("digest")
        except (httpx.HTTPError, ValueError):
            return None
        return None

    def send(self, body: dict[str, Any], attempts: int = 3) -> ModelReply:
        """One model call with a timeout, retried with backoff only when the connection fails."""
        for attempt in range(attempts):
            started = time.perf_counter()
            try:
                r = self.http.post(f"{self.host}/api/chat", json=body)
                r.raise_for_status()
                data = r.json()
                break
            except (httpx.TransportError, httpx.HTTPStatusError):
                if attempt == attempts - 1:
                    raise
                time.sleep(5 * (attempt + 1))
        return reply_from_message(data.get("message") or {}, input_tokens=int(data.get("prompt_eval_count") or 0),
                                  output_tokens=int(data.get("eval_count") or 0),
                                  latency_ms=(time.perf_counter() - started) * 1000,
                                  finish_reason=str(data.get("done_reason") or "stop"), model=str(data.get("model")))
