"""The provider-neutral client: one interface, an ordered fallback chain of "provider:model" routes, retries,
timeouts, a daily token budget and a JSONL cost log."""
from __future__ import annotations

import json
import os
import random
import time
from pathlib import Path
from typing import Any, Callable, Iterator, Literal, Mapping

import httpx
from pydantic import BaseModel, ValidationError

from .adapters import ADAPTERS
from .adapters.base import Adapter, allowed_params, raise_for_status
from .budget import Budget, estimate_tokens
from .capabilities import DEFAULT, CapabilityTable
from .costlog import CostLog, PriceTable
from .errors import (AllBackendsFailed, AuthError, BadRequest, BudgetExceeded, LLMError, LLMTimeout, SchemaError,
                     StreamInterrupted, Unavailable, UnsupportedParameter)
from .retry import RetryPolicy, backoff_delay, call_with_retries
from .types import LLMRequest, Message, Result

BASE_URLS = {"openai": ("OPENAI_BASE_URL", "https://api.openai.com/v1"),
             "anthropic": ("ANTHROPIC_BASE_URL", "https://api.anthropic.com"),
             "gemini": ("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com"),
             "ollama": ("OLLAMA_HOST", "http://127.0.0.1:11434")}
KEYS = {"openai": ("OPENAI_API_KEY",), "anthropic": ("ANTHROPIC_API_KEY",), "gemini": ("GEMINI_API_KEY", "GOOGLE_API_KEY"),
        "ollama": ()}
FATAL = (BudgetExceeded, UnsupportedParameter)   # never fall back on these: they are the caller's decision


class StreamHandle:
    """Iterate to receive text deltas; afterwards `.result` holds the final Result (usage, stop, cost)."""

    def __init__(self, gen: Iterator[str | Result]):
        self._gen, self.result = gen, None

    def __iter__(self) -> Iterator[str]:
        for item in self._gen:
            if isinstance(item, Result):
                self.result = item
            else:
                yield item


class Client:
    def __init__(self, routes: str | list[str], *, http: httpx.Client | None = None,
                 timeout: float | httpx.Timeout = 60.0, retry: RetryPolicy | None = None,
                 budget: Budget | None = None, cost_log: CostLog | str | Path | None = None,
                 prices: PriceTable | str | Path | None = None, on_unsupported: Literal["drop", "error"] = "drop",
                 capabilities: CapabilityTable = DEFAULT, env: Mapping[str, str] | None = None,
                 sleep: Callable[[float], None] = time.sleep, rand: Callable[[], float] = random.random):
        self.routes = [routes] if isinstance(routes, str) else list(routes)
        if not self.routes:
            raise ValueError("at least one route such as 'ollama:qwen3.5:0.8b' is needed")
        self.http = http or httpx.Client(timeout=timeout)
        self.retry = retry or RetryPolicy()
        self.budget = budget
        self.cost_log = CostLog(cost_log) if isinstance(cost_log, (str, Path)) else cost_log
        self.prices = PriceTable.load(prices) if isinstance(prices, (str, Path)) else prices
        self.on_unsupported, self.capabilities = on_unsupported, capabilities
        self.env = os.environ if env is None else env
        self.sleep, self.rand = sleep, rand
        self.retry_log: list[str] = []   # human-readable record of retries and fallbacks

    # ------------------------------------------------------------------ plumbing
    def _adapter(self, route: str) -> tuple[Adapter, str]:
        provider, _, model = route.partition(":")
        if provider not in ADAPTERS or not model:
            raise BadRequest(f"bad route {route!r}: use provider:model with provider one of {', '.join(ADAPTERS)}")
        var, default = BASE_URLS[provider]
        base = self.env.get(var) or default
        if "://" not in base:
            base = "http://" + base
        key = next((self.env[k] for k in KEYS[provider] if self.env.get(k)), None)
        return ADAPTERS[provider](base, key), model

    def _prepare(self, route: str, req: LLMRequest, stream: bool):
        adapter, model = self._adapter(route)
        if adapter.needs_key() and not adapter.api_key:
            raise AuthError(f"{adapter.provider}: no API key in {' or '.join(KEYS[adapter.provider])}", provider=adapter.provider)
        warnings: list[str] = []
        if req.options and adapter.provider != "ollama":
            warnings.append(f"options {sorted(req.options)} not sent: only the Ollama adapter takes provider options")
        params = allowed_params(req, self.capabilities.lookup(adapter.provider, model), self.on_unsupported, warnings)
        return adapter, model, adapter.body(req, model, stream, params), warnings

    def _transport_error(self, adapter: Adapter, exc: Exception) -> LLMError:
        if isinstance(exc, httpx.TimeoutException):
            return LLMTimeout(f"{adapter.provider} timed out: {exc}", provider=adapter.provider)
        return Unavailable(f"{adapter.provider} unreachable at {adapter.base_url}: {exc}", provider=adapter.provider)

    def _send_once(self, route: str, req: LLMRequest) -> Result:
        adapter, model, body, warnings = self._prepare(route, req, False)
        t0 = time.perf_counter()
        try:
            r = self.http.post(adapter.url(model, False), headers=adapter.headers(), json=body)
        except httpx.TransportError as exc:
            raise self._transport_error(adapter, exc) from exc
        raise_for_status(adapter.provider, r, adapter.request_id_header)
        res = adapter.parse(r.json(), r.headers, model)
        res.latency_ms = (time.perf_counter() - t0) * 1000
        res.warnings = warnings + res.warnings
        return res

    def _request(self, req: LLMRequest | str, **overrides: Any) -> LLMRequest:
        if isinstance(req, str):
            req = LLMRequest(messages=[Message(role="user", content=req)])
        return req.model_copy(update=overrides) if overrides else req

    def _check_budget(self, req: LLMRequest) -> None:
        if self.budget:
            text = (req.system or "") + "".join(m.content for m in req.messages)
            self.budget.check(estimate_tokens(text, req.max_output_tokens))

    def _account(self, route: str, req: LLMRequest, res: Result) -> None:
        if self.budget:
            self.budget.add(res.usage.input + res.usage.output)
        if self.prices:
            res.cost_usd = self.prices.cost(f"{res.provider}:{route.partition(':')[2]}", res.usage)
        if self.cost_log:
            self.cost_log.write(res, feature=req.feature, tenant=req.tenant,
                                prices_checked=self.prices.checked if self.prices else "")

    def _note(self, msg: str) -> None:
        self.retry_log.append(msg)

    # ------------------------------------------------------------------ public API
    def complete(self, req: LLMRequest | str, **overrides: Any) -> Result:
        """One answer. Tries each route in order; each route gets its own retries."""
        req = self._request(req, **overrides)
        self._check_budget(req)
        errors: list[tuple[str, Exception]] = []
        for route in self.routes:
            try:
                res, attempts = call_with_retries(
                    lambda: self._send_once(route, req), self.retry, sleep=self.sleep, rand=self.rand,
                    on_retry=lambda n, e, d: self._note(f"{route}: attempt {n} failed ({type(e).__name__}: {e}); retrying in {d:.2f} s"))
            except FATAL:
                raise
            except LLMError as exc:
                errors.append((route, exc))
                self._note(f"{route}: giving up ({type(exc).__name__}); {'trying the next route' if route != self.routes[-1] else 'no routes left'}")
                continue
            res.attempts = attempts
            if errors:
                res.warnings.append("fell back to " + route + " after " + "; ".join(f"{r}: {type(e).__name__}" for r, e in errors))
            self._account(route, req, res)
            return res
        raise AllBackendsFailed("every route failed: " + "; ".join(f"{r}: {e}" for r, e in errors), errors)

    def stream(self, req: LLMRequest | str, **overrides: Any) -> StreamHandle:
        """Text deltas as they arrive. Retries and fallbacks happen only before the first delta: once text has
        reached the user, a failure raises StreamInterrupted with the partial text instead of silently switching."""
        req = self._request(req, **overrides)
        self._check_budget(req)

        def gen() -> Iterator[str | Result]:
            errors: list[tuple[str, Exception]] = []
            for route in self.routes:
                attempt = 0
                while True:
                    attempt += 1
                    partial: list[str] = []
                    try:
                        adapter, model, body, warnings = self._prepare(route, req, True)
                        t0 = time.perf_counter()
                        try:
                            with self.http.stream("POST", adapter.url(model, True), headers=adapter.headers(), json=body) as r:
                                if r.status_code >= 400:
                                    r.read()
                                    raise_for_status(adapter.provider, r, adapter.request_id_header)
                                for item in adapter.stream_parse(r, model):
                                    if isinstance(item, Result):
                                        item.latency_ms = (time.perf_counter() - t0) * 1000
                                        item.warnings = warnings + item.warnings
                                        item.attempts = attempt
                                        self._account(route, req, item)
                                        yield item
                                        return
                                    partial.append(item)
                                    yield item
                        except httpx.TransportError as exc:
                            err = self._transport_error(adapter, exc)
                            if partial:
                                raise StreamInterrupted(f"{route}: connection lost mid-stream ({exc})", partial="".join(partial),
                                                        provider=adapter.provider) from exc
                            raise err from exc
                    except FATAL:
                        raise
                    except StreamInterrupted:
                        if partial:
                            raise
                        err = StreamInterrupted(f"{route}: stream ended before any text")
                    except LLMError as exc:
                        err = exc
                    if err.retryable and err.should_retry is not False and attempt < self.retry.max_attempts:
                        delay = backoff_delay(attempt, self.retry, err, self.rand)
                        self._note(f"{route}: stream attempt {attempt} failed ({type(err).__name__}); retrying in {delay:.2f} s")
                        self.sleep(delay)
                        continue
                    errors.append((route, err))
                    break
            raise AllBackendsFailed("every route failed: " + "; ".join(f"{r}: {e}" for r, e in errors), errors)

        return StreamHandle(gen())

    def complete_json(self, req: LLMRequest | str, schema: type[BaseModel] | dict[str, Any], **overrides: Any) -> Result:
        """Structured output: sends the JSON Schema to the back end, then parses and (for a Pydantic model)
        validates the answer. Raises SchemaError instead of returning something that only looks right."""
        model_cls = schema if isinstance(schema, type) and issubclass(schema, BaseModel) else None
        js = model_cls.model_json_schema() if model_cls else schema
        req = self._request(req, **overrides).model_copy(update={"json_schema": js})
        res = self.complete(req)
        if res.stop != "complete":
            raise SchemaError(f"no structured answer: stop={res.stop} ({res.raw_stop})", provider=res.provider)
        try:
            data: Any = json.loads(res.text)
        except json.JSONDecodeError as exc:
            raise SchemaError(f"answer is not JSON: {exc}", provider=res.provider) from exc
        if model_cls:
            try:
                data = model_cls.model_validate(data)
            except ValidationError as exc:
                raise SchemaError(f"answer does not match {model_cls.__name__}: {exc.error_count()} error(s)",
                                  provider=res.provider) from exc
        res.data = data
        return res
