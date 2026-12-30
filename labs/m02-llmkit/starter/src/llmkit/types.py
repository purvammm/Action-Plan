"""The canonical request and result. Adapters translate these to and from each provider's wire format."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

Role = Literal["system", "developer", "user", "assistant"]
Stop = Literal["complete", "truncated", "refused", "tool_call", "error"]
Effort = Literal["none", "minimal", "low", "medium", "high", "xhigh", "max"]


class Message(BaseModel):
    role: Role
    content: str


class LLMRequest(BaseModel):
    """What the application wants, independent of provider. `model` is routed as "provider:model"."""

    messages: list[Message]
    system: str | None = None                 # rules: OpenAI's first developer item, Anthropic's system, Gemini's
                                              # systemInstruction, Ollama's leading system message
    max_output_tokens: int = 512
    temperature: float | None = None          # sent only to models that accept it (see capabilities.py)
    top_p: float | None = None
    seed: int | None = None
    effort: Effort | None = None              # reasoning effort or thinking level, where supported
    json_schema: dict[str, Any] | None = None  # structured output: a JSON Schema for the answer
    schema_name: str = "answer"
    stop: list[str] | None = None
    options: dict[str, Any] = Field(default_factory=dict)  # provider-specific extras, e.g. Ollama {"num_ctx": 8192}
    feature: str = "default"                  # for cost reporting per feature
    tenant: str = "pravah"                    # for cost reporting per tenant


class Usage(BaseModel):
    """Normalised token usage. `input` includes cached and cache-write tokens; `output` includes reasoning."""

    input: int = 0
    cached_input: int = 0
    cache_write: int = 0
    output: int = 0
    reasoning: int = 0


class Result(BaseModel):
    text: str
    stop: Stop
    raw_stop: str | None = None               # the provider's own stop reason or status
    usage: Usage = Field(default_factory=Usage)
    provider: str
    model: str
    request_id: str | None = None
    latency_ms: float = 0.0
    cost_usd: float | None = None
    attempts: int = 1
    warnings: list[str] = Field(default_factory=list)
    data: Any = None                          # parsed JSON for structured output
