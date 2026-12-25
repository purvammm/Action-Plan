"""Gemini API generateContent (POST /v1beta/models/{model}:generateContent)."""
from __future__ import annotations

from typing import Any, Iterator

import httpx

from ..errors import StreamInterrupted
from ..types import LLMRequest, Result, Usage
from .base import Adapter, sse_events

STOP = {"STOP": "complete", "MAX_TOKENS": "truncated", "SAFETY": "refused", "RECITATION": "refused",
        "BLOCKLIST": "refused", "PROHIBITED_CONTENT": "refused", "SPII": "refused", "LANGUAGE": "refused",
        "MALFORMED_FUNCTION_CALL": "error", "OTHER": "error"}


class GeminiAdapter(Adapter):
    provider = "gemini"
    request_id_header = "x-goog-request-id"

    def url(self, model: str, stream: bool) -> str:
        action = "streamGenerateContent?alt=sse" if stream else "generateContent"
        return f"{self.base_url}/v1beta/models/{model}:{action}"

    def headers(self) -> dict[str, str]:
        return {"x-goog-api-key": self.api_key or "", "Content-Type": "application/json"}

    def body(self, req: LLMRequest, model: str, stream: bool, params: dict[str, Any]) -> dict[str, Any]:
        contents = [{"role": "model" if m.role == "assistant" else "user", "parts": [{"text": m.content}]}
                    for m in req.messages if m.role in ("user", "assistant")]
        cfg: dict[str, Any] = {"maxOutputTokens": req.max_output_tokens}
        if req.stop:
            cfg["stopSequences"] = req.stop
        if "effort" in params:
            cfg["thinkingConfig"] = {"thinkingLevel": params["effort"]}
        if req.json_schema:
            cfg["responseMimeType"] = "application/json"
            cfg["responseJsonSchema"] = req.json_schema
        body: dict[str, Any] = {"contents": contents, "generationConfig": cfg}
        rules = self.system_text(req)
        if rules:
            body["systemInstruction"] = {"parts": [{"text": rules}]}
        return body

    @staticmethod
    def usage(u: dict[str, Any]) -> Usage:
        thoughts = u.get("thoughtsTokenCount") or 0
        return Usage(input=u.get("promptTokenCount") or 0, cached_input=u.get("cachedContentTokenCount") or 0,
                     output=(u.get("candidatesTokenCount") or 0) + thoughts, reasoning=thoughts)

    def parse(self, data: dict[str, Any], headers: httpx.Headers, model: str) -> Result:
        cand = (data.get("candidates") or [{}])[0]
        parts = (cand.get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        tool = any("functionCall" in p for p in parts)
        raw = cand.get("finishReason") or ((data.get("promptFeedback") or {}).get("blockReason"))
        stop = "tool_call" if tool else STOP.get(raw, "refused" if raw else "error")
        return Result(text=text, stop=stop, raw_stop=raw, usage=self.usage(data.get("usageMetadata") or {}),
                      provider=self.provider, model=data.get("modelVersion", model),
                      request_id=headers.get(self.request_id_header) or data.get("responseId"))

    def stream_parse(self, response: httpx.Response, model: str) -> Iterator[str | Result]:
        partial, last = [], None
        for _, data in sse_events(response):
            if not isinstance(data, dict):
                continue
            last = data
            cand = (data.get("candidates") or [{}])[0]
            for p in (cand.get("content") or {}).get("parts") or []:
                if p.get("text") and not p.get("thought"):
                    partial.append(p["text"])
                    yield p["text"]
            if cand.get("finishReason"):
                final = self.parse(data, response.headers, model)
                yield final.model_copy(update={"text": "".join(partial)})
                return
        raise StreamInterrupted("gemini stream ended without a finishReason", partial="".join(partial), provider=self.provider)
