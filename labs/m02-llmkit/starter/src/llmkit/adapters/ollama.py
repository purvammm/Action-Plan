"""Ollama native chat API (POST /api/chat), streaming as newline-delimited JSON."""
from __future__ import annotations

import json
from typing import Any, Iterator

import httpx

from ..errors import ServerError, StreamInterrupted
from ..types import LLMRequest, Result, Usage
from .base import Adapter

STOP = {"stop": "complete", "length": "truncated", "load": "error", "unload": "error"}


class OllamaAdapter(Adapter):
    provider = "ollama"
    request_id_header = "x-request-id"

    def needs_key(self) -> bool:
        return False

    def url(self, model: str, stream: bool) -> str:
        return f"{self.base_url}/api/chat"

    def headers(self) -> dict[str, str]:
        return {"Content-Type": "application/json"}

    def body(self, req: LLMRequest, model: str, stream: bool, params: dict[str, Any]) -> dict[str, Any]:
        # Ollama's OpenAI-compatible endpoints silently drop the `developer` role (course fact
        # m02.ollama.developer_role), so system and developer rules both become one system message.
        # Step 1: map the canonical request to Ollama's /api/chat body: fold system and developer rules into one system message, put num_predict, temperature, top_p, seed and stop in options, set think and format.
        raise NotImplementedError("Step 1: OllamaAdapter.body")

    def parse(self, data: dict[str, Any], headers: httpx.Headers, model: str) -> Result:
        # Step 1: turn Ollama's response into a Result: text, normalised stop (STOP table), usage from prompt_eval_count and eval_count.
        raise NotImplementedError("Step 1: OllamaAdapter.parse")

    def stream_parse(self, response: httpx.Response, model: str) -> Iterator[str | Result]:
        partial = []
        for line in response.iter_lines():
            if not line.strip():
                continue
            data = json.loads(line)
            if "error" in data:
                raise ServerError(f"ollama stream error: {data['error']}", provider=self.provider)
            piece = (data.get("message") or {}).get("content", "")
            if piece:
                partial.append(piece)
                yield piece
            if data.get("done"):
                final = self.parse(data, response.headers, model)
                yield final.model_copy(update={"text": "".join(partial)})
                return
        raise StreamInterrupted("ollama stream ended before done", partial="".join(partial), provider=self.provider)
