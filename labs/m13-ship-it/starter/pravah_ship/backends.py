"""The three model back ends behind one async interface, and the recordings that make the replay back end real.

Every model call of the service is a `ModelCall`: a request in Ollama's native `/api/chat` shape (model, messages,
tools, JSON Schema `format`, `think`, options), plus the tier, the purpose and the prompt version for the trace.
That shape is also the recording key: `request_sha()` over everything the model sees and every generation setting.

- `OllamaBackend` streams from Ollama's native API (development, the real-model pass, recording).
- `HostedBackend` sends the same call to an OpenAI-compatible Responses API through lab 2's llmkit: the adapter
  builds the body, llmkit's errors, retry delays, price table and daily token budget apply, and this module adds
  what llmkit does not have, async streaming and function tools. It also embeds through `/embeddings`.
- `ReplayBackend` streams real recorded answers with their recorded timing: each text piece is released at the
  offset it arrived at when it was recorded, so a soak test sees real time to first token, real inter-token gaps
  and real token counts, and measures the service, not the model. A request that was never recorded is an error.

`Recorder` turns the Ollama back end into a recording session: a call already in the file is replayed at once, any
other is made live and appended with its timing, so a session stopped by a time limit resumes where it stopped.
"""
from __future__ import annotations

import asyncio
import hashlib
import json
import os
import random
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, AsyncIterator

import httpx
import numpy as np

from . import deps  # noqa: F401
from llmkit import Budget, LLMRequest, PriceTable  # noqa: E402  (lab 2)
from llmkit.adapters.base import allowed_params, raise_for_status  # noqa: E402
from llmkit.adapters.openai import OpenAIAdapter  # noqa: E402
from llmkit.budget import estimate_tokens  # noqa: E402
from llmkit.capabilities import DEFAULT as CAPABILITIES  # noqa: E402
from llmkit.errors import BudgetExceeded, LLMError  # noqa: E402
from llmkit.retry import RetryPolicy, backoff_delay  # noqa: E402


class ModelError(Exception):
    """A model call failed. `code` is what the SSE error event says; `retryable` whether trying again may help."""

    def __init__(self, code: str, message: str, retryable: bool = True):
        super().__init__(message)
        self.code, self.retryable = code, retryable


class ReplayMissing(ModelError):
    def __init__(self, message: str):
        super().__init__("not_recorded", message, retryable=False)


@dataclass
class ModelCall:
    body: dict[str, Any]                 # Ollama's /api/chat request, without "stream"
    tier: str = "small"
    purpose: str = "answer"              # answer | repair | rewrite | agent | router
    prompt: str | None = None            # the prompt id, e.g. "mitra-answer.v1": gen_ai.prompt.name and .version


@dataclass
class Final:
    content: str
    tool_calls: list[dict[str, Any]]     # Ollama's shape: [{"function": {"name", "arguments": {...}}}]
    input_tokens: int
    output_tokens: int
    finish_reason: str                   # stop | length | tool_calls
    model: str
    provider: str
    cached_tokens: int = 0
    ttft_s: float | None = None
    total_s: float = 0.0
    replayed: bool = False
    logprobs: list[dict[str, Any]] | None = None   # Ollama's, when the request asked for them (the router)


def canonical(obj: Any) -> str:
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def request_sha(body: dict[str, Any]) -> str:
    """The fingerprint of a request: everything the model sees and every setting that changes its reply."""
    core = {k: body.get(k) for k in ("model", "messages", "tools", "format", "think", "options")}
    return hashlib.sha256(canonical(core).encode()).hexdigest()[:20]


def message_shas(body: dict[str, Any]) -> list[str]:
    return [hashlib.sha256(canonical(m).encode()).hexdigest()[:8] for m in body.get("messages", [])]


def load_average() -> float | None:
    try:
        return round(os.getloadavg()[0], 2)
    except OSError:
        return None


# ================================================================================================ recordings
class ReplayStore:
    """Recorded model calls, one JSON line each, looked up by request_sha (a later line for the same key wins)."""

    def __init__(self, path: Path | None):
        self.path, self.lock = path, threading.Lock()
        self.records: dict[str, dict[str, Any]] = {}
        self.by_purpose: dict[str, list[dict[str, Any]]] = {}
        if path and path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    self._index(json.loads(line))

    def _index(self, rec: dict[str, Any]) -> None:
        self.records[rec["request_sha"]] = rec
        self.by_purpose.setdefault(rec.get("purpose", ""), []).append(rec)

    def get(self, body: dict[str, Any]) -> dict[str, Any] | None:
        return self.records.get(request_sha(body))

    def nearest(self, call: ModelCall) -> str:
        """Why a replay missed: the recording of the same purpose whose messages agree longest with this call."""
        mine = message_shas(call.body)
        best, same = None, -1
        for rec in self.by_purpose.get(call.purpose, []):
            theirs = rec.get("messages_sha", [])
            n = next((i for i, (a, b) in enumerate(zip(mine, theirs)) if a != b), min(len(mine), len(theirs)))
            if n > same:
                best, same = rec, n
        if best is None:
            return f"nothing was recorded for purpose {call.purpose!r}"
        return (f"the nearest recording ({best['request_sha']}, {best.get('first', '?')}) agrees on the first {same} "
                f"of {len(mine)} messages")

    def add(self, call: ModelCall, pieces: list[tuple[float, str]], final: Final, where: str, runtime: str) -> dict:
        rec = {"request_sha": request_sha(call.body), "messages_sha": message_shas(call.body),
               "purpose": call.purpose, "tier": call.tier, "prompt": call.prompt, "first": where,
               "model": final.model, "provider": final.provider,
               "params": {"think": call.body.get("think"), **(call.body.get("options") or {}),
                          **({"format": "json_schema"} if call.body.get("format") else {}),
                          **({"tools": len(call.body["tools"])} if call.body.get("tools") else {})},
               "reply": {"content": final.content, "tool_calls": final.tool_calls},
               "t_ms": [round(t * 1000, 1) for t, _ in pieces], "pieces": [p for _, p in pieces],
               "ttft_ms": None if final.ttft_s is None else round(final.ttft_s * 1000, 1),
               "total_ms": round(final.total_s * 1000, 1), "finish_reason": final.finish_reason,
               "input_tokens": final.input_tokens, "cached_tokens": final.cached_tokens,
               "output_tokens": final.output_tokens, "runtime": runtime, "load_average": load_average(),
               **({"logprobs": final.logprobs} if final.logprobs else {}),
               "recorded": time.strftime("%Y-%m-%d"), "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
        with self.lock:
            self._index(rec)
            if self.path:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                with self.path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(rec, ensure_ascii=False, separators=(",", ":")) + "\n")
        return rec


def final_from_record(rec: dict[str, Any]) -> Final:
    return Final(content=rec["reply"]["content"], tool_calls=rec["reply"]["tool_calls"],
                 input_tokens=rec["input_tokens"], output_tokens=rec["output_tokens"],
                 finish_reason=rec["finish_reason"], model=rec["model"], provider=rec["provider"],
                 cached_tokens=rec.get("cached_tokens", 0),
                 ttft_s=None if rec.get("ttft_ms") is None else rec["ttft_ms"] / 1000,
                 total_s=rec["total_ms"] / 1000, replayed=True, logprobs=rec.get("logprobs"))


class VectorFile:
    """Recorded embedding vectors in lab 5's format (keys and float16 vectors in one .npz), appended to safely."""

    def __init__(self, path: Path | None):
        self.path, self.lock = path, threading.Lock()
        self.store: dict[str, np.ndarray] = {}
        if path and path.exists():
            with np.load(path) as z:
                self.store = dict(zip(z["keys"].tolist(), z["vectors"], strict=True))

    def add(self, new: dict[str, np.ndarray], meta: dict[str, Any]) -> None:
        with self.lock:
            self.store.update({k: np.asarray(v, dtype=np.float16) for k, v in new.items()})
            if not self.path:
                return
            self.path.parent.mkdir(parents=True, exist_ok=True)
            keys = sorted(self.store)
            tmp = self.path.with_name(self.path.stem + ".tmp.npz")
            np.savez_compressed(tmp, keys=np.array(keys), vectors=np.stack([self.store[k] for k in keys]))
            tmp.replace(self.path)
            self.path.with_suffix(".json").write_text(json.dumps({**meta, "vectors": len(keys)}, indent=2) + "\n",
                                                       encoding="utf-8")


# ================================================================================================ back ends
class Backend:
    kind = "base"
    provider = "none"

    async def stream(self, call: ModelCall) -> AsyncIterator[str | Final]:
        raise NotImplementedError
        yield  # pragma: no cover

    async def embed(self, texts: list[str]) -> np.ndarray:
        raise NotImplementedError

    async def ready(self) -> dict[str, bool]:
        return {"model": True}

    async def aclose(self) -> None:
        pass

    def runtime(self) -> str:
        return self.kind


class OllamaBackend(Backend):
    kind, provider = "ollama", "ollama"

    def __init__(self, url: str, models: list[str], embed_model: str, timeout_s: float = 900.0):
        self.url, self.models, self.embed_model = url.rstrip("/"), sorted(set(models)), embed_model
        # Read timeout = the longest silence allowed between two chunks; a loaded CPU can take a minute to prefill.
        self.http = httpx.AsyncClient(timeout=httpx.Timeout(timeout_s, connect=2.0),
                                      limits=httpx.Limits(max_connections=32, max_keepalive_connections=8))
        self.version = ""

    async def ready(self) -> dict[str, bool]:
        try:
            r = await self.http.get(f"{self.url}/api/tags", timeout=2.0)
            names = {m["name"] for m in r.json().get("models", [])} if r.status_code == 200 else set()
            if not self.version:
                v = await self.http.get(f"{self.url}/api/version", timeout=2.0)
                self.version = v.json().get("version", "")
        except (httpx.HTTPError, ValueError):
            return {"model": False}
        return {"model": all(m in names for m in self.models) and self.embed_model in names}

    def runtime(self) -> str:
        return f"ollama {self.version}".strip()

    async def stream(self, call: ModelCall) -> AsyncIterator[str | Final]:
        """Text pieces as they arrive, then one Final. Leaving the `async with` early (a client that disconnected,
        a deadline) closes the connection, and Ollama stops generating."""
        body = {**call.body, "stream": True}
        t0 = time.perf_counter()
        first, parts, calls, logprobs = None, [], [], []
        try:
            async with self.http.stream("POST", f"{self.url}/api/chat", json=body) as r:
                if r.status_code >= 400:
                    detail = (await r.aread()).decode(errors="replace")[:200]
                    raise ModelError("model_unavailable", f"ollama HTTP {r.status_code}: {detail}",
                                     retryable=r.status_code >= 500)
                async for line in r.aiter_lines():
                    if not line.strip():
                        continue
                    d = json.loads(line)
                    if "error" in d:
                        raise ModelError("model_unavailable", f"ollama: {str(d['error'])[:200]}")
                    msg = d.get("message") or {}
                    if msg.get("tool_calls"):
                        calls += msg["tool_calls"]
                    if d.get("logprobs"):
                        logprobs += [{"token": x.get("token", ""), "logprob": x.get("logprob")} for x in d["logprobs"]]
                    if piece := msg.get("content"):
                        first = first if first is not None else time.perf_counter() - t0
                        parts.append(piece)
                        yield piece
                    if d.get("done"):
                        reason = "tool_calls" if calls else (d.get("done_reason") or "stop")
                        yield Final(content="".join(parts), tool_calls=calls,
                                    input_tokens=d.get("prompt_eval_count") or 0,
                                    output_tokens=d.get("eval_count") or 0, finish_reason=reason,
                                    model=d.get("model", body["model"]), provider="ollama",
                                    cached_tokens=d.get("prompt_eval_cached_count") or 0, ttft_s=first,
                                    total_s=time.perf_counter() - t0, logprobs=logprobs or None)
                        return
        except httpx.HTTPError as e:
            raise ModelError("model_unavailable", f"ollama: {type(e).__name__}") from e
        raise ModelError("model_unavailable", "ollama stream ended before done")

    async def embed(self, texts: list[str]) -> np.ndarray:
        try:
            r = await self.http.post(f"{self.url}/api/embed", json={"model": self.embed_model, "input": texts,
                                                                      "truncate": False}, timeout=120)
            r.raise_for_status()
        except httpx.HTTPError as e:
            raise ModelError("model_unavailable", f"ollama embed: {type(e).__name__}") from e
        return np.asarray(r.json()["embeddings"], dtype=np.float32)

    async def aclose(self) -> None:
        await self.http.aclose()


class Recorder(Backend):
    """Record mode: replay what `store` already holds (no waiting), call `live` for the rest and append it."""

    def __init__(self, live: OllamaBackend, store: ReplayStore, vectors: VectorFile):
        self.live, self.store, self.vectors = live, store, vectors
        self.kind, self.provider = "ollama", "ollama"
        self.live_calls = self.reused = 0

    async def ready(self) -> dict[str, bool]:
        return await self.live.ready()

    def runtime(self) -> str:
        return self.live.runtime()

    async def stream(self, call: ModelCall) -> AsyncIterator[str | Final]:
        rec = self.store.get(call.body)
        if rec is not None:
            self.reused += 1
            for piece in rec["pieces"]:
                yield piece
            yield final_from_record(rec)
            return
        t0 = time.perf_counter()
        pieces: list[tuple[float, str]] = []
        async for item in self.live.stream(call):
            if isinstance(item, Final):
                self.live_calls += 1
                self.store.add(call, pieces, item, where=current_where(), runtime=self.live.runtime())
                yield item
                return
            pieces.append((time.perf_counter() - t0, item))
            yield item

    async def embed(self, texts: list[str]) -> np.ndarray:
        return await self.live.embed(texts)

    async def aclose(self) -> None:
        await self.live.aclose()


class ReplayBackend(Backend):
    kind, provider = "replay", "ollama"

    def __init__(self, store: ReplayStore, speed: float = 1.0):
        self.store, self.speed = store, speed

    async def ready(self) -> dict[str, bool]:
        return {"model": bool(self.store.records)}

    def runtime(self) -> str:
        return "replay"

    async def stream(self, call: ModelCall) -> AsyncIterator[str | Final]:
        rec = self.store.get(call.body)
        if rec is None:
            raise ReplayMissing(f"no recording for this {call.purpose} call: {self.store.nearest(call)}")
        loop = asyncio.get_running_loop()
        t0 = loop.time()
        for t_ms, piece in zip(rec["t_ms"], rec["pieces"], strict=True):
            delay = t0 + t_ms / 1000 / self.speed - loop.time()
            if delay > 0:
                await asyncio.sleep(delay)
            yield piece
        rest = t0 + rec["total_ms"] / 1000 / self.speed - loop.time()
        if rest > 0:
            await asyncio.sleep(rest)                     # the time between the last piece and "done", or a tool call
        yield final_from_record(rec)

    async def embed(self, texts: list[str]) -> np.ndarray:
        raise ReplayMissing(f"no recorded vector for {len(texts)} search text(s), for example {texts[0][:60]!r}")


class HostedBackend(Backend):
    """An OpenAI-compatible Responses API (POST {base}/responses) through llmkit's OpenAI adapter."""

    kind = "hosted"

    def __init__(self, base_url: str, api_key: str, provider: str, embed_model: str, daily_tokens: int,
                 budget_path: Path | None, retry: RetryPolicy | None = None):
        self.adapter = OpenAIAdapter(base_url, api_key)
        self.provider, self.embed_model = provider, embed_model
        self.budget = Budget(daily_tokens, path=budget_path)
        self.retry = retry or RetryPolicy(max_attempts=2)
        self.http = httpx.AsyncClient(timeout=httpx.Timeout(60.0, connect=5.0))

    async def ready(self) -> dict[str, bool]:
        return {"model": bool(self.adapter.api_key)}

    def runtime(self) -> str:
        return f"{self.provider} responses"

    def body(self, call: ModelCall) -> dict[str, Any]:
        """Ollama's chat shape as a Responses request: llmkit builds the base (the system messages as the first
        `developer` input item, the output cap, the sampling settings the model accepts, the strict JSON Schema), then
        the conversation, the function tools and their results are added after that item. The rules stay at the
        front because the provider's prompt cache matches the prefix (lesson 2.5)."""
        b, opts = call.body, call.body.get("options") or {}
        system = "\n\n".join(m["content"] for m in b["messages"] if m["role"] == "system")
        req = LLMRequest(system=system or None, messages=[],
                         max_output_tokens=int(opts.get("num_predict") or 512),
                         temperature=opts.get("temperature"), top_p=opts.get("top_p"), seed=opts.get("seed"),
                         json_schema=b.get("format"))
        warnings: list[str] = []
        params = allowed_params(req, CAPABILITIES.lookup(self.provider, b["model"]), "drop", warnings)
        body = self.adapter.body(req, b["model"], True, params)
        items: list[dict[str, Any]] = list(body["input"])  # the rules item, when there are rules
        pending: list[str] = []                           # call ids waiting for their tool results, in order
        for n, m in enumerate(x for x in b["messages"] if x["role"] != "system"):
            if m["role"] == "tool":
                cid = pending.pop(0) if pending else f"call_{n}"
                items.append({"type": "function_call_output", "call_id": cid, "output": m.get("content") or ""})
                continue
            if m.get("content") or m["role"] == "user":
                items.append({"role": m["role"], "content": m.get("content") or ""})
            for k, c in enumerate(m.get("tool_calls") or []):
                fn = c.get("function") or {}
                cid = str(c.get("id") or f"call_{n}_{k}")
                pending.append(cid)
                args = fn.get("arguments")
                items.append({"type": "function_call", "call_id": cid, "name": fn.get("name", ""),
                              "arguments": args if isinstance(args, str) else canonical(args or {})})
        body["input"] = items
        if b.get("tools"):
            body["tools"] = [{"type": "function", "name": t["function"]["name"],
                              "description": t["function"].get("description", ""),
                              "parameters": t["function"].get("parameters", {}), "strict": False}
                             for t in b["tools"]]
        if b.get("format") and "text" in body:
            body["text"]["format"]["strict"] = False      # lab 5's Ollama schema is not in the strict subset
        return body

    async def stream(self, call: ModelCall) -> AsyncIterator[str | Final]:
        text = "".join(m.get("content") or "" for m in call.body["messages"])
        cap = int((call.body.get("options") or {}).get("num_predict") or 512)
        try:
            self.budget.check(estimate_tokens(text, cap))
        except BudgetExceeded as e:
            raise ModelError("budget_exceeded", str(e), retryable=False) from e
        body = self.body(call)
        attempt, t0 = 0, time.perf_counter()
        while True:
            attempt += 1
            first, parts = None, []
            try:
                async with self.http.stream("POST", self.adapter.url(call.body["model"], True),
                                            headers=self.adapter.headers(), json=body) as r:
                    if r.status_code >= 400:
                        await r.aread()
                        raise_for_status(self.provider, r, self.adapter.request_id_header)
                    async for event, data in sse(r):
                        kind = data.get("type", event) if isinstance(data, dict) else event
                        if kind == "response.output_text.delta":
                            first = first if first is not None else time.perf_counter() - t0
                            parts.append(data.get("delta", ""))
                            yield data.get("delta", "")
                        elif kind in ("response.completed", "response.incomplete"):
                            final = self.final(data["response"], r.headers, call, "".join(parts), first, t0)
                            self.budget.add(final.input_tokens + final.output_tokens)
                            yield final
                            return
                        elif kind in ("response.failed", "error"):
                            raise ModelError("model_unavailable", f"{self.provider}: stream failed")
            except LLMError as e:
                if parts or not e.retryable or attempt >= self.retry.max_attempts:
                    code = {"RateLimited": "rate_limited", "AuthError": "model_auth"}.get(type(e).__name__,
                                                                                         "model_unavailable")
                    raise ModelError(code, str(e)[:200], retryable=e.retryable) from e
                await asyncio.sleep(backoff_delay(attempt, self.retry, e, random.random))
            except httpx.HTTPError as e:
                if parts or attempt >= self.retry.max_attempts:
                    raise ModelError("model_unavailable", f"{self.provider}: {type(e).__name__}") from e
                await asyncio.sleep(0.5 * attempt)
            else:
                raise ModelError("model_unavailable", f"{self.provider}: stream ended before response.completed")

    def final(self, response: dict, headers, call: ModelCall, text: str, first, t0) -> Final:
        res = self.adapter.parse(response, headers, call.body["model"])
        calls = [{"id": o.get("call_id"), "function": {"name": o.get("name"),
                                                         "arguments": _json_or_text(o.get("arguments"))}}
                 for o in response.get("output") or [] if o.get("type") == "function_call"]
        reason = "tool_calls" if calls else {"complete": "stop", "truncated": "length"}.get(res.stop, res.stop)
        return Final(content=text or res.text, tool_calls=calls, input_tokens=res.usage.input,
                     output_tokens=res.usage.output, cached_tokens=res.usage.cached_input, finish_reason=reason,
                     model=res.model, provider=self.provider, ttft_s=first, total_s=time.perf_counter() - t0)

    async def embed(self, texts: list[str]) -> np.ndarray:
        try:
            r = await self.http.post(f"{self.adapter.base_url}/embeddings", headers=self.adapter.headers(),
                                     json={"model": self.embed_model, "input": texts})
            if r.status_code >= 400:
                raise_for_status(self.provider, r, self.adapter.request_id_header)
        except (httpx.HTTPError, LLMError) as e:
            raise ModelError("model_unavailable", f"{self.provider} embeddings: {type(e).__name__}") from e
        return np.asarray([d["embedding"] for d in sorted(r.json()["data"], key=lambda d: d["index"])],
                          dtype=np.float32)

    async def aclose(self) -> None:
        await self.http.aclose()


def _json_or_text(value: Any) -> Any:
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return value
    return value


async def sse(response: httpx.Response) -> AsyncIterator[tuple[str | None, Any]]:
    """llmkit's server-sent-events reader (`adapters.base.sse_events`), for an async response."""
    event, data = None, []
    async for line in response.aiter_lines():
        if line == "":
            if data:
                raw = "\n".join(data)
                yield event, _json_or_text(raw)
            event, data = None, []
            continue
        if line.startswith(":"):
            continue
        name, _, value = line.partition(":")
        value = value[1:] if value.startswith(" ") else value
        if name == "event":
            event = value
        elif name == "data":
            data.append(value)
    if data:
        yield event, _json_or_text("\n".join(data))


# ================================================================================================ wiring
_WHERE = threading.local()


def current_where() -> str:
    """Where a recording was first made (conversation and purpose), set by the pipeline for each call."""
    from .turn import CURRENT
    turn = CURRENT.get(None)
    return f"{turn.conversation_id}|{turn.path}" if turn is not None else "?"


@dataclass
class Backends:
    """What the service talks to: the model back end, the recorded vectors and the price table."""
    model: Backend
    vectors: VectorFile
    prices: PriceTable
    notes: dict[str, Any] = field(default_factory=dict)


def build(settings) -> Backends:
    from .deps import LAB
    prices = PriceTable.load(settings.path(settings.prices))
    vectors = VectorFile(LAB / "fixtures" / "vectors.npz")
    if settings.backend == "replay":
        store = ReplayStore(settings.path(settings.replay_file))
        return Backends(ReplayBackend(store, settings.replay_speed), vectors, prices,
                        {"recordings": len(store.records)})
    if settings.backend == "hosted":
        key = settings.hosted_api_key.get_secret_value()
        model = HostedBackend(settings.hosted_base_url, key, settings.hosted_provider, settings.hosted_embed,
                              settings.daily_tokens, LAB / ".cache" / "hosted-budget.json")
        return Backends(model, VectorFile(None), prices)
    live = OllamaBackend(settings.ollama_url, [settings.small_model, settings.large_model], settings.embed_model)
    if settings.record:
        store = ReplayStore(settings.path(settings.record))
        return Backends(Recorder(live, store, vectors), vectors, prices, {"recording": str(settings.record)})
    return Backends(live, vectors, prices)
