"""Recorded model calls: one JSONL line per call, keyed by conversation, turn and step.

Every line carries a fingerprint of the exact request (model, messages, tools, `think`, options), a short hash per
message and the reply. A replay refuses a reply whose request has changed since it was recorded and names the first
message that differs, so a change in your loop, your tool results or the prompts can never be scored with an old
reply. Recording appends after every call and reuses what is already recorded, so an interrupted run resumes where
it stopped.
"""
from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path
from typing import Any

from .model import ModelReply, reply_from_message


class MissingRecording(LookupError):
    """A replay needed a model call that was never recorded."""


class StaleRecording(LookupError):
    """A recorded call belongs to a different request: something the model sees changed since the recording."""


def canonical(obj: Any) -> str:
    return json.dumps(obj, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


def sha(obj: Any, n: int = 16) -> str:
    return hashlib.sha256(canonical(obj).encode("utf-8")).hexdigest()[:n]


def fingerprint(body: dict[str, Any]) -> dict[str, Any]:
    """The request's fingerprint: one hash over everything, plus a hash per message and one for the tools."""
    core = {k: body.get(k) for k in ("model", "messages", "tools", "think", "options")}
    return {"request_sha": sha(core), "messages_sha": [sha(m, 8) for m in body.get("messages", [])],
            "tools_sha": sha(body.get("tools"), 8)}


def explain_difference(rec: dict[str, Any], fp: dict[str, Any], body: dict[str, Any]) -> str:
    """Name what changed between a recorded request and this one."""
    parts = []
    if rec.get("tools_sha") != fp["tools_sha"]:
        parts.append("the tool definitions differ")
    old, new = rec.get("messages_sha") or [], fp["messages_sha"]
    for i, (a, b) in enumerate(zip(old, new, strict=False)):
        if a != b:
            role = body["messages"][i].get("role")
            parts.append(f"message {i + 1} ({role}) differs")
            break
    else:
        if len(old) != len(new):
            parts.append(f"{len(new)} messages instead of {len(old)}")
    if not parts:
        parts.append("the model or its parameters differ")
    return "; ".join(parts)


def read(path: Path | None) -> dict[str, dict[str, Any]]:
    store: dict[str, dict[str, Any]] = {}
    if path and path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rec = json.loads(line)
                store[rec["key"]] = rec                   # a later line for the same key wins (re-recorded)
    return store


class Recorder:
    """Model calls for the agent loop: replayed from `path`, or made live (and appended to `path` when recording).

    mode "replay": every call must be in the file with the same request fingerprint.
    mode "record": recorded calls with the same fingerprint are reused; anything else is called live and appended.
    mode "live":   always call the model; append to `path` if one is given.
    """

    def __init__(self, path: Path | None, live: Any = None, mode: str = "replay", prompts: dict[str, str] | None = None):
        if mode not in ("replay", "record", "live"):
            raise ValueError(f"unknown mode {mode!r}")
        if mode != "replay" and live is None:
            raise ValueError(f"mode {mode!r} needs a live model client")
        self.path, self.live, self.mode, self.prompts = path, live, mode, prompts or {}
        self.store = read(path) if mode != "live" else {}
        self.runtime = live.version() if live is not None else ""
        self.digests: dict[str, str | None] = {}
        self.live_calls = 0
        self.replayed_calls = 0

    def complete(self, key: str, body: dict[str, Any]) -> tuple[ModelReply, dict[str, Any]]:
        """The reply to `body`, and the fixture record it came from (or was saved as)."""
        fp = fingerprint(body)
        rec = self.store.get(key)
        if rec is not None and rec["request_sha"] != fp["request_sha"]:
            if self.mode == "replay":
                raise StaleRecording(f"{key}: the request differs from the recording ({explain_difference(rec, fp, body)})")
            rec = None                                    # recording: the old reply is stale, ask again
        if rec is not None and self.mode != "live":
            self.replayed_calls += 1
            return self._reply(rec), rec
        if self.mode == "replay":
            raise MissingRecording(f"{key}: no recorded model call (the conversation went further than the recording)")
        reply = self.live.send(body)
        self.live_calls += 1
        model = body["model"]
        if model not in self.digests:
            self.digests[model] = self.live.digest(model)
        rec = {"key": key, **fp,
               "reply": {"content": reply.message.get("content") or "", "tool_calls": reply.message.get("tool_calls") or []},
               "finish_reason": reply.finish_reason, "input_tokens": reply.input_tokens,
               "output_tokens": reply.output_tokens, "latency_ms": round(reply.latency_ms, 1), "model": model,
               "digest": self.digests[model], "params": {"think": body.get("think"), **body.get("options", {})},
               "prompts": self.prompts, "runtime": self.runtime, "recorded": time.strftime("%Y-%m-%d"),
               "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
        self.store[key] = rec
        if self.path:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with self.path.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return reply, rec

    @staticmethod
    def _reply(rec: dict[str, Any]) -> ModelReply:
        return reply_from_message(rec["reply"], input_tokens=rec["input_tokens"], output_tokens=rec["output_tokens"],
                                  latency_ms=rec["latency_ms"], finish_reason=rec["finish_reason"], model=rec["model"])
