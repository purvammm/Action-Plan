"""Anthropic Messages API (POST /v1/messages), API version 2026-10-21."""
from __future__ import annotations

from typing import Any, Iterator

import httpx

from ..errors import Overloaded, ServerError, StreamInterrupted
from ..types import LLMRequest, Result, Usage
from .base import Adapter, sse_events

API_VERSION = "2026-10-21"
STOP = {"end_turn": "complete", "stop_sequence": "complete", "max_tokens": "truncated",
        "model_context_window_exceeded": "truncated", "pause_turn": "truncated", "refusal": "refused",
        "tool_use": "tool_call", "schema_enforcement_failed": "error", "server_timeout": "error"}


class AnthropicAdapter(Adapter):
    provider = "anthropic"
    request_id_header = "request-id"

    def url(self, model: str, stream: bool) -> str:
        return f"{self.base_url}/v1/messages"

    def headers(self) -> dict[str, str]:
        return {"x-api-key": self.api_key or "", "anthropic-version": API_VERSION, "content-type": "application/json"}

    def body(self, req: LLMRequest, model: str, stream: bool, params: dict[str, Any]) -> dict[str, Any]:
        body: dict[str, Any] = {"model": model, "max_tokens": req.max_output_tokens,
                                "messages": [{"role": m.role, "content": m.content} for m in req.messages
                                             if m.role in ("user", "assistant")]}
        rules = self.system_text(req)   # system and developer messages both go to `system`
        if rules:
            body["system"] = rules
        if req.stop:
            body["stop_sequences"] = req.stop
        out: dict[str, Any] = {}
        if "effort" in params:
            out["effort"] = params["effort"]
        if req.json_schema:
            out["format"] = {"type": "json_schema", "schema": req.json_schema}
        if out:
            body["output_config"] = out
        if stream:
            body["stream"] = True
        return body

    @staticmethod
    def usage(u: dict[str, Any]) -> Usage:
        # Anthropic's input_tokens excludes cache reads and writes; llmkit's `input` counts all prompt tokens.
        read, write = u.get("cache_read_input_tokens") or 0, u.get("cache_creation_input_tokens") or 0
        return Usage(input=(u.get("input_tokens") or 0) + read + write, cached_input=read, cache_write=write,
                     output=u.get("output_tokens") or 0)

    def parse(self, data: dict[str, Any], headers: httpx.Headers, model: str) -> Result:
        text = "".join(b.get("text", "") for b in data.get("content") or [] if b.get("type") == "text")
        raw = data.get("stop_reason")
        return Result(text=text, stop=STOP.get(raw, "error"), raw_stop=raw, usage=self.usage(data.get("usage") or {}),
                      provider=self.provider, model=data.get("model", model),
                      request_id=headers.get(self.request_id_header) or data.get("id"))

    def stream_parse(self, response: httpx.Response, model: str) -> Iterator[str | Result]:
        partial, start_usage, stop, out_tokens, rid, mdl = [], {}, None, 0, None, model
        for event, data in sse_events(response):
            kind = data.get("type", event) if isinstance(data, dict) else event
            if kind == "message_start":
                msg = data.get("message") or {}
                start_usage, rid, mdl = msg.get("usage") or {}, msg.get("id"), msg.get("model", model)
            elif kind == "content_block_delta" and (data.get("delta") or {}).get("type") == "text_delta":
                partial.append(data["delta"]["text"])
                yield data["delta"]["text"]
            elif kind == "message_delta":
                stop = (data.get("delta") or {}).get("stop_reason") or stop
                out_tokens = (data.get("usage") or {}).get("output_tokens", out_tokens)
            elif kind == "message_stop":
                usage = self.usage({**start_usage, "output_tokens": out_tokens})
                yield Result(text="".join(partial), stop=STOP.get(stop, "error"), raw_stop=stop, usage=usage,
                             provider=self.provider, model=mdl, request_id=response.headers.get(self.request_id_header) or rid)
                return
            elif kind == "error":
                err = data.get("error") or {}
                cls = Overloaded if err.get("type") == "overloaded_error" else ServerError
                raise cls(f"anthropic stream error: {err.get('message', err)}", provider=self.provider)
        raise StreamInterrupted("anthropic stream ended before message_stop", partial="".join(partial), provider=self.provider)
