"""Helpers for tests that need no model: a fake world, the failing trace as messages, a scripted model.

    from checkpoint.testing import FakeWorld, api_error, failing_messages, scripted_run

- `FakeWorld("CUS-0003")` runs code as one conversation on a fresh fake API (structured errors, the scenarios'
  clock), so a package's `call_tool()` works without the harness; `world.fail_next("find_slots", error)` makes the
  next call of that operation raise `error`.
- `api_error(op, **args)` is the error the real fake API raises for those arguments, for example `unknown_centre`.
- `failing_messages()` rebuilds the recorded failing M9-27 turn as LangChain messages (the customer's message, each
  AIMessage with its tool calls, each ToolMessage as the model read it), for a guard to be tested on the trace's own
  calls.
- `scripted_run(agent, scenario_id)` runs a scenario through a package's real graph, tools and the fake API with the
  model replaced by the failing trace's replies, in order, whatever the request: what the rehearsal model would have
  done to your graph. A hand-over, a budget or a guard shows up as the run ending early.
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path
from typing import Any

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

from . import env
from .runtime import KeyedClient, conversation

from pravah_api import ApiError, PravahClient, Store, demo_token  # noqa: E402

FAILING_EVENTS = env.FAILING / "M9-27.events.jsonl"
NOW = "2027-01-11T10:00:00+05:30"


class _Failing:
    """The customer's client, with one-shot failures injected per operation."""

    def __init__(self, client: Any) -> None:
        self._client, self.pending = client, {}

    def __getattr__(self, name: str) -> Any:
        fn = getattr(self._client, name)

        def call(*args: Any, **kwargs: Any) -> Any:
            if name in self.pending:
                raise self.pending.pop(name)
            return fn(*args, **kwargs)
        return call


class FakeWorld:
    def __init__(self, customer: str = "CUS-0003", now: str = NOW, error_style: str = "structured") -> None:
        self.store = Store.memory()
        self.store.set_clock(now)
        self.store.set_settings(error_style=error_style)
        self.thread = f"test-{customer}"
        self.failing = _Failing(PravahClient(self.store, token=demo_token(customer)))
        self.client = KeyedClient(self.failing, self.thread)
        self.sid, self.now, self.model = "TEST", datetime.fromisoformat(now), None
        self._cm = None

    def fail_next(self, op: str, error: Exception) -> None:
        self.failing.pending[op] = error

    def audit(self) -> list[dict[str, Any]]:
        return self.store.audit()

    def __enter__(self) -> "FakeWorld":
        self._cm = conversation(self)
        self._cm.__enter__()
        return self

    def __exit__(self, *exc: Any) -> None:
        self._cm.__exit__(*exc)
        self.store.close()


def api_error(op: str, customer: str = "CUS-0003", **args: Any) -> ApiError:
    """The ApiError that the fake API (structured errors) raises for this call."""
    api = PravahClient(Store.memory(), token=demo_token(customer))
    try:
        getattr(api, op)(**args)
    except ApiError as e:
        return e
    raise AssertionError(f"{op}({args}) did not fail")


def failing_events(path: Path = FAILING_EVENTS) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def failing_messages(path: Path = FAILING_EVENTS) -> list[Any]:
    """The failing turn as the agent's history: HumanMessage, then each model reply and the results it read."""
    events = failing_events(path)
    out: list[Any] = []
    results = {e["call_id"]: e for e in events if e["type"] == "tool_result"}
    for e in events:
        if e["type"] == "user":
            out.append(HumanMessage(e["text"]))
        elif e["type"] == "model":
            r = e["reply"]
            out.append(AIMessage(r["content"], tool_calls=[{"id": c["id"], "name": c["name"], "args": c["args"],
                                                            "type": "tool_call"} for c in r["tool_calls"]]))
            for c in r["tool_calls"]:
                res = results.get(c["id"])
                if res is not None:
                    body = {"ok": res["ok"], ("result" if res["ok"] else "error"): res.get("result") if res["ok"]
                            else res.get("error")}
                    out.append(ToolMessage(json.dumps(body, ensure_ascii=False), tool_call_id=c["id"], name=c["name"]))
    return out


class ScriptedCalls:
    """Stands in for model.Calls: the failing trace's replies in order, whatever the request asks."""

    def __init__(self, path: Path = FAILING_EVENTS) -> None:
        self.replies = [e for e in failing_events(path) if e["type"] == "model"]
        self.n = self.live_calls = self.replayed = 0

    def reply(self, key: str, body: dict[str, Any], agent: str) -> tuple[Any, dict[str, Any]]:
        from booking_agent.model import reply_from_message
        if self.n >= len(self.replies):
            raise AssertionError("the scripted model ran out of recorded replies: the graph asked for more model "
                                 "calls than the rehearsal run made")
        e = self.replies[self.n]
        self.n += 1
        message = {"role": "assistant", "content": e["reply"]["content"],
                   "tool_calls": [{"id": c["id"], "function": {"name": c["name"], "arguments": c["args"]}}
                                  for c in e["reply"]["tool_calls"]]}
        reply = reply_from_message(message, input_tokens=e["input_tokens"], output_tokens=e["output_tokens"],
                                   latency_ms=e.get("latency_ms", 0.0), finish_reason="stop", model=env.MODEL)
        return reply, {"request_sha": f"scripted-{self.n}"}


def scripted_run(agent: Any, scenario_id: str = "M9-27") -> dict[str, Any]:
    """One scenario through `agent` (a package from harness.load_agent) with the rehearsal model's replies."""
    from pravah_api.scenarios import load_jsonl

    from .harness import run_conversation
    sc = next(s for s in load_jsonl(env.SCENARIOS) if s["id"] == scenario_id)
    calls = ScriptedCalls()
    run = run_conversation(sc, agent, calls)
    run["scripted_replies_used"] = calls.n
    return run
