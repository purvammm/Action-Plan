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
        msgs = [{"role": m.role, "content": m.content} for m in req.messages if m.role in ("user", "assistant")]
        rules = self.system_text(req)
        if rules:
            msgs.insert(0, {"role": "system", "content": rules})
        options: dict[str, Any] = {"num_predict": req.max_output_tokens}
        for k in ("temperature", "top_p", "seed"):
            if k in params:
                options[k] = params[k]
        if req.stop:
            options["stop"] = req.stop
        options.update(req.options)          # for example num_ctx: Ollama's default context is only 4,096 tokens
        effort = params.get("effort")
        think: bool | str = False if effort in (None, "none") else (effort if model.startswith("gpt-oss") else True)
        body: dict[str, Any] = {"model": model, "messages": msgs, "stream": stream, "think": think, "options": options}
        if req.json_schema:
            body["format"] = req.json_schema
        return body

    def parse(self, data: dict[str, Any], headers: httpx.Headers, model: str) -> Result:
        raw = data.get("done_reason")
        usage = Usage(input=data.get("prompt_eval_count") or 0, output=data.get("eval_count") or 0)
        return Result(text=(data.get("message") or {}).get("content", ""), stop=STOP.get(raw, "error"), raw_stop=raw,
                      usage=usage, provider=self.provider, model=data.get("model", model),
                      request_id=headers.get(self.request_id_header))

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
