"""What an agent package may use from the app: the customer's API client, the model, the thread and the clock.

    from checkpoint.runtime import api, chat, thread_id, today

`api()` is the fake Pravah API acting as the signed-in customer (their token is in the client, never in a prompt or a
checkpoint). Write operations get an idempotency key from the app, built from the thread and the tool call that asked
for them, so the model never fills one in and a repeated request gets the first result back. `chat(messages, tools)`
makes one model call, replayed from the recordings or made live, and counts it against the harness's runaway cap.
"""
from __future__ import annotations

import contextlib
import contextvars
import hashlib
import json
from datetime import datetime
from typing import Any, Iterator

WRITES = frozenset({"book_slot", "cancel_booking", "create_ticket"})
_conversation: contextvars.ContextVar[Any] = contextvars.ContextVar("conversation")
_call: contextvars.ContextVar[dict[str, Any] | None] = contextvars.ContextVar("tool_call", default=None)


class RunawayCap(RuntimeError):
    """The harness ended the turn: the agent asked for more model calls than the runaway cap allows."""


class KeyedClient:
    """The customer's PravahClient; book_slot, cancel_booking and create_ticket get a key from durable state."""

    def __init__(self, client: Any, thread: str) -> None:
        self._client, self._thread = client, thread

    def __getattr__(self, name: str) -> Any:
        fn = getattr(self._client, name)
        if name not in WRITES:
            return fn

        def keyed(*args: Any, **kwargs: Any) -> Any:
            if not kwargs.get("idempotency_key"):
                call = _call.get() or {"id": "app", "name": name, "args": {"args": list(args), **kwargs}}
                raw = json.dumps([self._thread, call["id"], call["name"], call["args"]], sort_keys=True,
                                 ensure_ascii=False, default=str)
                kwargs["idempotency_key"] = "apv-" + hashlib.sha256(raw.encode("utf-8")).hexdigest()[:24]
            return fn(*args, **kwargs)
        return keyed


def api() -> Any:
    """The fake Pravah API as the signed-in customer of the conversation being run."""
    return _conversation.get().client


def chat(messages: list[Any], tools: list[Any]) -> Any:
    """One model call: LangChain messages and @tool definitions in, an AIMessage out."""
    return _conversation.get().model.invoke(messages, tools)


def thread_id() -> str:
    return _conversation.get().thread


def today() -> datetime:
    """The API's clock when the conversation started: Monday 11 January 2027, 10:00 IST in the scenarios."""
    return _conversation.get().now


@contextlib.contextmanager
def tool_call(call: dict[str, Any]) -> Iterator[None]:
    """The tool call being run, so that a write it makes gets the key of this call (agents' tools nodes use it)."""
    token = _call.set({"id": call.get("id"), "name": call.get("name"), "args": call.get("args")})
    try:
        yield
    finally:
        _call.reset(token)


@contextlib.contextmanager
def conversation(conv: Any) -> Iterator[Any]:
    """Run code as one conversation (the harness, and tests with a fake world)."""
    token = _conversation.set(conv)
    try:
        yield conv
    finally:
        _conversation.reset(token)
