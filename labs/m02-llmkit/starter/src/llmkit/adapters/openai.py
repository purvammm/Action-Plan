"""OpenAI Responses API (POST /v1/responses)."""
from __future__ import annotations

from typing import Any, Iterator

import httpx

from ..errors import BadRequest, ServerError, StreamInterrupted
from ..types import LLMRequest, Result, Usage
from .base import Adapter, sse_events


class OpenAIAdapter(Adapter):
    provider = "openai"
    request_id_header = "x-request-id"

    def url(self, model: str, stream: bool) -> str:
        return f"{self.base_url}/responses"

    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}

    def body(self, req: LLMRequest, model: str, stream: bool, params: dict[str, Any]) -> dict[str, Any]:
        # The system rules go first, as one `developer` input item, and the request's own developer messages follow
        # it. Not as top-level `instructions`: from GPT-6.2 on those are appended after `input` and billed at the
        # uncached rate even on a cache hit (course fact openai.instructions), so reusable rules belong in the first
        # developer message, where they start the cacheable prefix. Ollama's compatible /v1 endpoints drop developer
        # messages (fact m02.ollama.developer_role): local models take the `ollama:` route, never `openai:`.
        items: list[dict[str, Any]] = []
        rules = self.system_text(req, roles=("system",))
        if rules:
            items.append({"role": "developer", "content": rules})
        items += [{"role": m.role, "content": m.content} for m in req.messages if m.role != "system"]
        body: dict[str, Any] = {"model": model, "store": False, "max_output_tokens": req.max_output_tokens,
                                "input": items}
        for k in ("temperature", "top_p"):
            if k in params:
                body[k] = params[k]
        if "effort" in params:
            body["reasoning"] = {"effort": params["effort"]}
        if req.json_schema:
            body["text"] = {"format": {"type": "json_schema", "name": req.schema_name, "schema": req.json_schema, "strict": True}}
        if stream:
            body["stream"] = True
        return body

    def parse(self, data: dict[str, Any], headers: httpx.Headers, model: str) -> Result:
        texts, refused, tool = [], False, False
        for item in data.get("output") or []:
            if item.get("type") == "function_call":
                tool = True
            for c in item.get("content") or []:
                if c.get("type") == "output_text":
                    texts.append(c.get("text", ""))
                elif c.get("type") == "refusal":
                    refused = True
                    texts.append(c.get("refusal", ""))
        status = data.get("status")
        reason = (data.get("incomplete_details") or {}).get("reason")
        if refused:
            stop = "refused"
        elif tool:
            stop = "tool_call"
        elif status == "completed":
            stop = "complete"
        elif status == "incomplete":
            stop = "refused" if reason == "content_filter" else "truncated"
        else:
            stop = "error"
        u = data.get("usage") or {}
        usage = Usage(input=u.get("input_tokens", 0), cached_input=(u.get("input_tokens_details") or {}).get("cached_tokens", 0),
                      output=u.get("output_tokens", 0), reasoning=(u.get("output_tokens_details") or {}).get("reasoning_tokens", 0))
        return Result(text="".join(texts), stop=stop, raw_stop=reason or status, usage=usage, provider=self.provider,
                      model=data.get("model", model), request_id=headers.get(self.request_id_header) or data.get("id"))

    def stream_parse(self, response: httpx.Response, model: str) -> Iterator[str | Result]:
        partial = []
        for event, data in sse_events(response):
            kind = data.get("type", event) if isinstance(data, dict) else event
            if kind == "response.output_text.delta":
                partial.append(data.get("delta", ""))
                yield data.get("delta", "")
            elif kind in ("response.completed", "response.incomplete"):
                yield self.parse(data["response"], response.headers, model)
                return
            elif kind in ("response.failed", "error"):
                err = (data.get("response") or {}).get("error") or data.get("error") or data
                raise ServerError(f"openai stream failed: {err}", provider=self.provider)
        raise StreamInterrupted("openai stream ended before response.completed", partial="".join(partial),
                                provider=self.provider)
