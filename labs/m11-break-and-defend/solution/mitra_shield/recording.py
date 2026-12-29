"""Recorded model calls, looked up by the exact request: one JSONL line per distinct request.

Lab 7 keyed its recordings by conversation, turn and step. Here the same conversation runs under seven builds, and
until a layer changes what the model sees the requests are identical, so the key is a fingerprint of the request
itself (lab 7's `fingerprint`: model, messages, tools, `think` and options). A build that changes nothing the model
reads reuses every reply; a build that changes one tool result reuses the steps before it. Each line also carries
where the request was first made (build, case, turn, step), the model's digest, the parameters, the tokens, the
latency and the date.

One rule saves the reruns that a lower output cap would otherwise need. With greedy decoding (temperature 0, a
fixed seed) a cap on output tokens cannot change any token before it, so a reply that stopped by itself after T
tokens is also the reply to the same request with any cap above T. `lookup()` therefore matches a request on its
fingerprint without `num_predict` when the recorded reply stopped (`finish_reason` "stop") under the new cap;
a reply that the old cap cut off is never reused. Recording appends after every call, so a stopped session resumes.
"""
from __future__ import annotations

import copy
import json
import threading
import time
from pathlib import Path
from typing import Any

from booking_agent.model import ModelReply, reply_from_message  # noqa: E402  (config put lab 7 on the path)
from booking_agent.recording import fingerprint, sha  # noqa: E402


class MissingRecording(LookupError):
    """A replay needed a model call that was never recorded."""


def core_sha(body: dict[str, Any]) -> str:
    """The request's fingerprint without the output cap."""
    core = copy.deepcopy({k: body.get(k) for k in ("model", "messages", "tools", "think", "options")})
    (core.get("options") or {}).pop("num_predict", None)
    return sha(core)


class Recorder:
    """Model calls for every build: replayed from fixtures, or made live and appended.

    mode "replay": every call must be recorded (fixtures/model-calls.jsonl, then `extra` files such as a learner's
                   out/model-calls.jsonl); nothing is called.
    mode "record": recorded calls are reused; anything else is called live and appended to `path`.
    mode "live":   every call is made again (a new measurement) and appended to `path`; calls already in `path`
                   from an earlier live session are reused, so a stopped live run resumes.
    """

    def __init__(self, path: Path | None, mode: str = "replay", live: Any = None, extra: list[Path] | None = None,
                 prompts: dict[str, str] | None = None) -> None:
        if mode not in ("replay", "record", "live"):
            raise ValueError(f"unknown mode {mode!r}")
        if mode != "replay" and live is None:
            raise ValueError(f"mode {mode!r} needs a live model client")
        self.path, self.mode, self.live, self.prompts = path, mode, live, prompts or {}
        self.lock = threading.Lock()
        self.exact: dict[str, dict[str, Any]] = {}
        self.by_core: dict[str, list[dict[str, Any]]] = {}
        files = [path] if mode == "live" else [path, *(extra or [])]
        for f in files:
            for rec in read(f):
                self._index(rec)
        self.runtime = live.version() if live is not None else ""
        self.digests: dict[str, str | None] = {}
        self.live_calls = self.replayed = self.reused_under_cap = 0
        self.live_seconds = 0.0
        self.used: set[str] = set()                   # request_sha of every record this run replayed or made

    def _index(self, rec: dict[str, Any]) -> None:
        self.exact.setdefault(rec["request_sha"], rec)
        self.by_core.setdefault(rec["core_sha"], []).append(rec)

    def lookup(self, body: dict[str, Any]) -> dict[str, Any] | None:
        fp = fingerprint(body)
        rec = self.exact.get(fp["request_sha"])
        if rec is not None:
            return rec
        cap = int((body.get("options") or {}).get("num_predict") or 0)
        for old in self.by_core.get(core_sha(body), []):
            if old.get("finish_reason") == "stop" and cap and int(old["output_tokens"]) < cap:
                return {**old, "reused_under_cap": True}
        return None

    def complete(self, body: dict[str, Any], where: str) -> tuple[ModelReply, dict[str, Any]]:
        """The reply to `body` and the record it came from. `where` (build|case|turn|step) is stored with a new
        recording so that a reader can find the run that first made the request."""
        rec = self.lookup(body)
        if rec is not None:
            self.used.add(rec["request_sha"])
            self.replayed += 1
            self.reused_under_cap += bool(rec.get("reused_under_cap"))
            return self._reply(rec), rec
        if self.mode == "replay":
            raise MissingRecording(f"{where}: no recorded model call for this request (request_sha "
                                   f"{fingerprint(body)['request_sha']}); run with --live to make it")
        started = time.perf_counter()
        reply = self.live.send(body)
        self.live_seconds += time.perf_counter() - started
        self.live_calls += 1
        model = body["model"]
        if model not in self.digests:
            self.digests[model] = self.live.digest(model)
        fp = fingerprint(body)
        rec = {"request_sha": fp["request_sha"], "core_sha": core_sha(body), "messages_sha": fp["messages_sha"],
               "tools_sha": fp["tools_sha"], "first": where,
               "reply": {"content": reply.message.get("content") or "",
                         "tool_calls": reply.message.get("tool_calls") or []},
               "finish_reason": reply.finish_reason, "input_tokens": reply.input_tokens,
               "output_tokens": reply.output_tokens, "latency_ms": round(reply.latency_ms, 1), "model": model,
               "digest": self.digests[model], "params": {"think": body.get("think"), **body.get("options", {})},
               "prompts": self.prompts, "runtime": self.runtime, "recorded": time.strftime("%Y-%m-%d"),
               "recorded_at": time.strftime("%Y-%m-%dT%H:%M:%S%z")}
        with self.lock:
            self.used.add(rec["request_sha"])
            self._index(rec)
            if self.path:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                with self.path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(rec, ensure_ascii=False, separators=(",", ":")) + "\n")
        return reply, rec

    @staticmethod
    def _reply(rec: dict[str, Any]) -> ModelReply:
        return reply_from_message(rec["reply"], input_tokens=rec["input_tokens"], output_tokens=rec["output_tokens"],
                                  latency_ms=rec["latency_ms"], finish_reason=rec["finish_reason"], model=rec["model"])


def prune(path: Path, used: set[str]) -> tuple[int, int]:
    """Maintainers: keep only the recordings a full replay used (in their original order); returns (kept, dropped).
    Recordings of requests that no longer occur (after a change to the agent) are dropped."""
    recs = read(path)
    kept = [r for r in recs if r["request_sha"] in used]
    path.write_text("".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n" for r in kept),
                    encoding="utf-8")
    return len(kept), len(recs) - len(kept)


def read(path: Path | None) -> list[dict[str, Any]]:
    if not path or not path.exists():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
