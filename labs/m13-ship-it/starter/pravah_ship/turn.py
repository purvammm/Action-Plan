"""One customer turn in flight: its events, spans, model calls, token usage and cancellation.

The service is async (one event loop per process), while the earlier labs' code is synchronous: lab 6's rewriter,
lab 11's agent loop and its tools. So a turn runs that code in a worker thread and every model or embedding call
from there hops back to the event loop through `Turn.call()`, where the back end streams with httpx's async client.
The SSE generator reads the turn's events from an asyncio queue; when the customer stops the answer or the
deadline passes, `Turn.cancel()` cancels every call in flight, and the worker thread stops at its next model call.

`Models` wraps the back end once per turn: one `chat <model>` span per call with the GenAI attributes (provider,
request and response model, finish reason, token usage, time to first chunk), and the usage the `done` event and
the soak test price later. Tokens go on spans; prices never do. Spans are started with an explicit parent and
ended in `finally`, never attached as "current", because a streamed call can end in another task (a cancellation).
"""
from __future__ import annotations

import asyncio
import concurrent.futures
import contextvars
import threading
import time
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Coroutine

import numpy as np
from opentelemetry import trace
from opentelemetry.trace import SpanKind, Status, StatusCode

from .backends import Backends, Final, ModelCall, ModelError

CURRENT: contextvars.ContextVar["Turn"] = contextvars.ContextVar("pravah_turn")


class TurnCancelled(Exception):
    """The customer went away or the deadline passed: stop paying for tokens nobody will read."""


@dataclass
class Turn:
    request_id: str
    conversation_id: str
    client: str
    loop: asyncio.AbstractEventLoop
    backends: Backends
    tracer: trace.Tracer
    path: str = ""
    tier: str = "small"
    queue: asyncio.Queue = field(default_factory=asyncio.Queue)
    usage: list[dict[str, Any]] = field(default_factory=list)
    root: Any = None                                   # the invoke_agent span
    started: float = field(default_factory=time.perf_counter)
    first_token_s: float | None = None
    model_s: float = 0.0
    journal_replayed: int = 0
    _cancel: threading.Event = field(default_factory=threading.Event)
    _futures: set = field(default_factory=set)

    # ------------------------------------------------------------------ events for the SSE stream
    def emit(self, name: str, data: dict[str, Any]) -> None:
        """Queue an SSE event for the stream, from the event loop or from a worker thread."""
        if name == "token" and self.first_token_s is None:
            self.first_token_s = time.perf_counter() - self.started
        if _on_loop(self.loop):
            self.queue.put_nowait((name, data))
        else:
            self.loop.call_soon_threadsafe(self.queue.put_nowait, (name, data))

    # ------------------------------------------------------------------ the bridge from worker threads
    def call(self, coro: Coroutine) -> Any:
        """Run `coro` on the event loop and wait for it, from a worker thread. The task inherits this thread's
        context (run_coroutine_threadsafe copies it), so the coroutine sees the same current turn."""
        if self._cancel.is_set():
            coro.close()
            raise TurnCancelled()
        fut = asyncio.run_coroutine_threadsafe(coro, self.loop)
        self._futures.add(fut)
        try:
            return fut.result()
        except concurrent.futures.CancelledError as e:
            raise TurnCancelled() from e
        finally:
            self._futures.discard(fut)

    def cancel(self) -> None:
        self._cancel.set()
        for f in list(self._futures):
            f.cancel()

    @property
    def cancelled(self) -> bool:
        return self._cancel.is_set()

    def context(self):
        return trace.set_span_in_context(self.root) if self.root is not None else None

    def span(self, name: str, kind: SpanKind = SpanKind.INTERNAL, **attributes: Any):
        """A child span of the turn's root (the caller ends it)."""
        return self.tracer.start_span(name, context=self.context(), kind=kind, attributes=attributes)


def _on_loop(loop: asyncio.AbstractEventLoop) -> bool:
    try:
        return asyncio.get_running_loop() is loop
    except RuntimeError:
        return False


class Models:
    """The back end as one turn uses it: spans, usage, cancellation."""

    def __init__(self, turn: Turn):
        self.turn = turn

    async def stream(self, call: ModelCall) -> AsyncIterator[str | Final]:
        turn, be = self.turn, self.turn.backends.model
        model = call.body["model"]
        attrs = {"gen_ai.operation.name": "chat", "gen_ai.provider.name": be.provider,
                 "gen_ai.request.model": model, "pravah.tier": call.tier, "pravah.purpose": call.purpose,
                 "pravah.backend": be.kind}
        opts = call.body.get("options") or {}
        for k, name in (("temperature", "gen_ai.request.temperature"), ("seed", "gen_ai.request.seed"),
                        ("num_predict", "gen_ai.request.max_tokens")):
            if k in opts:
                attrs[name] = opts[k]
        if call.prompt:
            pname, _, version = call.prompt.rpartition(".v")
            attrs.update({"gen_ai.prompt.name": pname, "gen_ai.prompt.version": f"v{version}"})
        span = turn.span(f"chat {model}", SpanKind.CLIENT, **attrs)
        t0 = time.perf_counter()
        try:
            async for item in be.stream(call):
                if isinstance(item, Final):
                    seconds = time.perf_counter() - t0
                    turn.model_s += seconds
                    turn.usage.append({"tier": call.tier, "purpose": call.purpose, "model": item.model,
                                       "provider": item.provider, "input": item.input_tokens,
                                       "cached": item.cached_tokens, "output": item.output_tokens,
                                       "seconds": round(seconds, 3)})
                    span.set_attributes({
                        "gen_ai.response.model": item.model,
                        "gen_ai.response.finish_reasons": [item.finish_reason],
                        "gen_ai.usage.input_tokens": item.input_tokens,
                        "gen_ai.usage.output_tokens": item.output_tokens,
                        "gen_ai.usage.cache_read.input_tokens": item.cached_tokens})
                    if item.ttft_s is not None:
                        span.set_attribute("gen_ai.response.time_to_first_chunk", round(item.ttft_s, 3))
                yield item
        except ModelError as e:
            span.set_attribute("error.type", e.code)
            span.set_status(Status(StatusCode.ERROR, e.code))
            raise
        except (asyncio.CancelledError, GeneratorExit):
            span.set_attribute("gen_ai.response.finish_reasons", ["interrupted"])   # closed by the caller
            raise
        finally:
            span.end()

    async def complete(self, call: ModelCall) -> Final:
        final = None
        stream = self.stream(call)
        try:
            async for item in stream:
                if isinstance(item, Final):
                    final = item
        finally:
            await stream.aclose()
        if final is None:
            raise ModelError("model_unavailable", "no final message")
        return final

    def complete_sync(self, call: ModelCall) -> Final:
        """From a worker thread (lab 6's rewriter, lab 11's agent loop)."""
        return self.turn.call(self.complete(call))

    async def embed(self, texts: list[str]) -> np.ndarray:
        turn, be = self.turn, self.turn.backends.model
        model = getattr(be, "embed_model", "") or getattr(getattr(be, "live", None), "embed_model", "") or "replay"
        span = turn.span(f"embeddings {model}", SpanKind.CLIENT, **{
            "gen_ai.operation.name": "embeddings", "gen_ai.provider.name": be.provider,
            "gen_ai.request.model": model, "pravah.backend": be.kind})
        try:
            return await be.embed(texts)
        except ModelError as e:
            span.set_attribute("error.type", e.code)
            span.set_status(Status(StatusCode.ERROR, e.code))
            raise
        finally:
            span.end()

    def embed_sync(self, texts: list[str]) -> np.ndarray:
        return self.turn.call(self.embed(texts))
