"""Traces: OpenTelemetry spans with the GenAI semantic conventions (v0.1.0 of semantic-conventions-genai, pinned),
scrubbed by an allow-list, then exported over OTLP to Arize Phoenix and, optionally, to a JSON-lines file.

One request is one trace:

    invoke_agent Pravah Mitra        INTERNAL  route, tier, intent, status, conversation, customer ref (an HMAC)
      retrieval                      INTERNAL  gen_ai.retrieval.top_k, language, rewrites used
      embeddings embeddinggemma:300m CLIENT    one per search text
      chat qwen3.5:0.8b              CLIENT    one per model call: provider, model, usage, finish reason, TTFT
      execute_tool find_slots        INTERNAL  one per tool call that reached the API (agent path)
      pravah.output_guard            INTERNAL  what lab 11's output layer changed

Content capture follows the conventions' switch, OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT, off (NO_CONTENT) by
default and in production. Every attribute name lives in this module's allow-list; anything else is dropped before
export (it fails closed), and kept values are masked again, so a credential or a phone number that a hurried change
puts on a span never leaves the process. Prices never go on spans: tokens do, and cost.py prices them later.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import threading
from collections import Counter
from pathlib import Path
from typing import Any

from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import Event, ReadableSpan, TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, SpanExporter, SpanExportResult

from .logs import mask

SEMCONV = "semantic-conventions-genai v0.1.0"
PROJECT = os.environ.get("PHOENIX_PROJECT_NAME", "pravah-lab13")
CONTENT_KEYS = ("gen_ai.input.messages", "gen_ai.output.messages", "gen_ai.system_instructions",
                "gen_ai.retrieval.query.text")
ALLOW = re.compile(
    r"^(gen_ai\.(operation\.name|provider\.name|request\.\w+|response\.\w+|usage\.[\w.]+|tool\.(name|type|call\.id)"
    r"|agent\.name|conversation\.id|prompt\.(name|version)|retrieval\.top_k)"
    r"|error\.type|server\.(address|port)"
    r"|pravah\.(customer_ref|client|route\.\w+|policy\.version|status|tier|purpose|backend|ttft_s|model_s|turn"
    r"|retrieval\.\w+|guard\.\w+|approval\.\w+|api\.status|journal\.\w+|replay\.\w+)"
    r"|exception\.type)$")
INFERENCE = frozenset({"chat", "generate_content", "text_completion", "realtime_inference"})


def capture() -> bool:
    """The conventions' switch: content goes on spans only when someone has opted in (pre-production)."""
    return os.environ.get("OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT", "NO_CONTENT").upper() in (
        "SPAN_ONLY", "SPAN_AND_EVENT")


def customer_ref(customer_id: str, key: str) -> str:
    """A keyed hash: the same customer joins across traces, and nobody without the key can reverse it."""
    return hmac.new(key.encode(), customer_id.encode(), hashlib.sha256).hexdigest()[:16]


def clean(value: Any) -> Any:
    if isinstance(value, str):
        return mask(value)
    if isinstance(value, (list, tuple)):
        return [clean(v) for v in value]
    if isinstance(value, dict):
        return {k: clean(v) for k, v in value.items()}
    return value


class ScrubbingExporter(SpanExporter):
    """Keep only allow-listed attribute keys (content keys only when capture is on), mask what is kept."""

    def __init__(self, inner: SpanExporter):
        self.inner, self.dropped = inner, Counter()
        self.content = capture()

    def keep(self, attributes) -> dict[str, Any]:
        out = {}
        for key, value in (attributes or {}).items():
            if ALLOW.match(key) or (self.content and key in CONTENT_KEYS):
                out[key] = clean(value)
            else:
                self.dropped[key] += 1
        return out

    def export(self, spans) -> SpanExportResult:
        return self.inner.export([ReadableSpan(
            name=s.name, context=s.context, parent=s.parent, resource=s.resource, attributes=self.keep(s.attributes),
            events=[Event(e.name, self.keep(e.attributes), e.timestamp) for e in s.events], links=s.links,
            kind=s.kind, status=s.status, start_time=s.start_time, end_time=s.end_time,
            instrumentation_scope=s.instrumentation_scope) for s in spans])

    def shutdown(self) -> None:
        self.inner.shutdown()

    def force_flush(self, timeout_millis: int = 30000) -> bool:
        return getattr(self.inner, "force_flush", lambda *_: True)(timeout_millis)


def span_record(s: ReadableSpan) -> dict[str, Any]:
    """One span as a JSON-ready dict (the shape dashboard.py reads from a file)."""
    return {"name": s.name, "trace_id": f"{s.context.trace_id:032x}", "span_id": f"{s.context.span_id:016x}",
            "parent_id": f"{s.parent.span_id:016x}" if s.parent else None, "kind": s.kind.name,
            "start_ns": s.start_time, "end_ns": s.end_time, "status": s.status.status_code.name,
            "attributes": dict(s.attributes or {})}


class JsonlSpanExporter(SpanExporter):
    """Spans as JSON lines, for a dashboard without Phoenix (verify.sh) and for the soak report."""

    def __init__(self, path: Path):
        self.path, self.lock = Path(path), threading.Lock()
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def export(self, spans) -> SpanExportResult:
        with self.lock, self.path.open("a", encoding="utf-8") as fh:
            for s in spans:
                fh.write(json.dumps(span_record(s), ensure_ascii=False, default=str) + "\n")
        return SpanExportResult.SUCCESS

    def shutdown(self) -> None:
        pass


_PROVIDER: TracerProvider | None = None


def setup(service_version: str, spans_file: str | Path | None = None) -> TracerProvider:
    """One tracer provider per process. OTLP goes wherever OTEL_EXPORTER_OTLP_TRACES_ENDPOINT (or
    OTEL_EXPORTER_OTLP_ENDPOINT) points, for example Phoenix's http://127.0.0.1:6006/v1/traces; unset, no OTLP."""
    global _PROVIDER
    if _PROVIDER is not None:
        return _PROVIDER
    resource = Resource.create({"service.name": os.environ.get("OTEL_SERVICE_NAME", "pravah-mitra"),
                                "service.version": service_version, "openinference.project.name": PROJECT,
                                "pravah.semconv": SEMCONV})
    provider = TracerProvider(resource=resource)
    if os.environ.get("OTEL_EXPORTER_OTLP_TRACES_ENDPOINT") or os.environ.get("OTEL_EXPORTER_OTLP_ENDPOINT"):
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
        provider.add_span_processor(BatchSpanProcessor(ScrubbingExporter(OTLPSpanExporter())))
    if spans_file:
        provider.add_span_processor(BatchSpanProcessor(ScrubbingExporter(JsonlSpanExporter(Path(spans_file)))))
    _PROVIDER = provider
    return provider


def tracer() -> trace.Tracer:
    return (_PROVIDER or setup("dev")).get_tracer("pravah.ship")


def shutdown() -> None:
    """Flush queued spans; spans still queued when the process exits are lost otherwise (Phoenix's guide)."""
    global _PROVIDER
    if _PROVIDER is not None:
        _PROVIDER.shutdown()
        _PROVIDER = None
