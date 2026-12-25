"""What every adapter shares: parameter filtering, error mapping and a small server-sent-events reader."""
from __future__ import annotations

import email.utils
import json
import time
from typing import Any, Iterator

import httpx

from ..capabilities import Caps
from ..errors import AuthError, BadRequest, LLMError, Overloaded, RateLimited, ServerError, UnsupportedParameter
from ..types import LLMRequest, Result


class Adapter:
    provider = ""

    def __init__(self, base_url: str, api_key: str | None = None):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key

    # Each provider implements these four.
    def url(self, model: str, stream: bool) -> str:
        raise NotImplementedError

    def headers(self) -> dict[str, str]:
        raise NotImplementedError

    def body(self, req: LLMRequest, model: str, stream: bool, params: dict[str, Any]) -> dict[str, Any]:
        raise NotImplementedError

    def parse(self, data: dict[str, Any], headers: httpx.Headers, model: str) -> Result:
        raise NotImplementedError

    def stream_parse(self, response: httpx.Response, model: str) -> Iterator[str | Result]:
        """Yield text deltas, then exactly one Result. Raise StreamInterrupted if the final event never comes."""
        raise NotImplementedError

    # Shared helpers.
    def needs_key(self) -> bool:
        return True

    @staticmethod
    def system_text(req: LLMRequest, roles: tuple[str, ...] = ("system", "developer")) -> str | None:
        parts = [req.system] if req.system else []
        parts += [m.content for m in req.messages if m.role in roles]
        return "\n\n".join(parts) or None


def allowed_params(req: LLMRequest, caps: Caps, policy: str, warnings: list[str]) -> dict[str, Any]:
    """The optional parameters this model accepts. Unsupported ones are dropped (with a warning) or rejected."""
    out: dict[str, Any] = {}
    for name in ("temperature", "top_p", "seed"):
        value = getattr(req, name)
        if value is None:
            continue
        if name in caps.unsupported:
            msg = f"{name}={value} not sent: {caps.note or 'not supported by this model'}"
            if policy == "error":
                raise UnsupportedParameter(msg)
            warnings.append(msg)
        else:
            out[name] = value
    if req.effort is not None:
        if caps.efforts and req.effort in caps.efforts:
            out["effort"] = req.effort
        else:
            msg = f"effort={req.effort} not sent: accepted values are {', '.join(caps.efforts) or 'none'}"
            if policy == "error":
                raise UnsupportedParameter(msg)
            warnings.append(msg)
    return out


def retry_after_seconds(headers: httpx.Headers) -> float | None:
    """retry-after-ms (OpenAI) wins over Retry-After, which is seconds or an HTTP date."""
    ms = headers.get("retry-after-ms")
    if ms:
        try:
            return float(ms) / 1000
        except ValueError:
            pass
    ra = headers.get("retry-after")
    if not ra:
        return None
    try:
        return float(ra)
    except ValueError:
        when = email.utils.parsedate_to_datetime(ra)
        return max(0.0, when.timestamp() - time.time()) if when else None


def raise_for_status(provider: str, r: httpx.Response, request_id_header: str) -> None:
    if r.status_code < 400:
        return
    try:
        detail = r.json()
    except (json.JSONDecodeError, ValueError):
        detail = {"error": r.text[:300]}
    err = detail.get("error", detail) if isinstance(detail, dict) else detail
    msg = err.get("message") if isinstance(err, dict) else str(err)
    should = r.headers.get("x-should-retry")
    kw = dict(provider=provider, status=r.status_code, retry_after=retry_after_seconds(r.headers),
              should_retry=None if should is None else should.lower() == "true",
              request_id=r.headers.get(request_id_header))
    text = f"{provider} HTTP {r.status_code}: {msg}"
    if r.status_code == 429:
        raise RateLimited(text, **kw)
    if r.status_code in (503, 529):
        raise Overloaded(text, **kw)
    if r.status_code >= 500:
        raise ServerError(text, **kw)
    if r.status_code in (401, 403):
        raise AuthError(text, **kw)
    raise BadRequest(text, **kw)


def sse_events(response: httpx.Response) -> Iterator[tuple[str | None, Any]]:
    """Parse text/event-stream into (event, data) pairs; data is decoded JSON where possible."""
    event, data = None, []
    for line in response.iter_lines():
        if line == "":
            if data:
                raw = "\n".join(data)
                try:
                    payload: Any = json.loads(raw)
                except json.JSONDecodeError:
                    payload = raw
                yield event, payload
            event, data = None, []
            continue
        if line.startswith(":"):
            continue
        field, _, value = line.partition(":")
        value = value[1:] if value.startswith(" ") else value
        if field == "event":
            event = value
        elif field == "data":
            data.append(value)
    if data:
        raw = "\n".join(data)
        try:
            yield event, json.loads(raw)
        except json.JSONDecodeError:
            yield event, raw


__all__ = ["Adapter", "allowed_params", "raise_for_status", "retry_after_seconds", "sse_events", "LLMError"]
