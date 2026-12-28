"""Recorded model calls for lab 6, in lab 5's format (`mitra.recording`): one JSONL line per call with the model,
parameters, date, tokens, latency and a fingerprint of the exact request. A replay refuses a recording whose request
changed; recording appends after every call and skips what is already there, so an interrupted run resumes.

Lab 6 records four kinds of call: rewrites (fixtures/rewrites.jsonl), v1 answers (fixtures/answers.jsonl), judge
verdicts (fixtures/judge.jsonl; the superseded judge v1's in fixtures/judge-v1.jsonl.gz, read only) and
cross-encoder scores (fixtures/rerank.jsonl, see rerank.py). A v1 run whose
request is byte for byte the request lab 5 recorded (the same five chunks in the same order, the same prompt and
parameters) reuses lab 5's answer instead of asking again: a `Store` with a fallback looks there second, and only
when the fingerprints match. Several runs can record at once (`--parallel`): each has its own `RunClient`, and the
shared `Store` appends one line at a time.
"""
from __future__ import annotations

import gzip
import json
import threading
import time
from pathlib import Path

from llmkit import Result, Usage

from . import config as C
from mitra.recording import (MissingRecording, Recorded, StaleRecording, fingerprint, read,  # noqa: E402
                             route_for, runtime_of)

__all__ = ["MissingRecording", "Recorded", "RunClient", "StaleRecording", "Store", "fingerprint", "live_client",
           "route_for"]


def live_client(model: str):
    """An llmkit client with the course's guardrails, writing to this lab's .cache/ and out/: a daily token budget
    that stops a run before it is exceeded, a JSONL cost log, and hosted prices from lab 2's dated table."""
    from llmkit import Budget, Client
    C.CACHE.mkdir(parents=True, exist_ok=True)
    return Client(route_for(model), timeout=1800, budget=Budget(C.DAILY_TOKENS, path=C.CACHE / "budget.json"),
                  cost_log=C.OUT / "costs.jsonl", prices=C.PRICES if C.PRICES.exists() else None)


def read_any(path: Path | None) -> dict[str, dict]:
    """lab 5's read(), and the same for a gzip-compressed archive (`.jsonl.gz`, read only)."""
    if path is None or path.suffix != ".gz":
        return read(path)
    store: dict[str, dict] = {}
    if path.exists():
        with gzip.open(path, "rt", encoding="utf-8") as fh:
            for text in fh:
                if text.strip():
                    rec = json.loads(text)
                    store[rec["key"]] = rec
    return store


def line(rec: dict) -> str:
    """One recording as a compact JSON line."""
    return json.dumps(rec, ensure_ascii=False, separators=(",", ":")) + "\n"


class Store:
    """The recordings in one JSONL file (a later line for the same key wins), optionally backed by a read-only
    `fallback` file whose recordings count only for identical requests."""

    def __init__(self, path: Path | None, fallback: "Path | Store | None" = None):
        self.path, self.lock = path, threading.Lock()
        self.data = read_any(path)
        self.fallback = fallback if isinstance(fallback, Store) else Store(fallback) if fallback else None
        self.reused: set[str] = set()                 # keys answered from the fallback

    def get(self, key: str, sha: str) -> dict | None:
        own = self.data.get(key)
        if own is not None and own["request_sha"] == sha:
            return own
        old = self.fallback.data.get(key) if self.fallback else None
        if old is not None and old["request_sha"] == sha:
            self.reused.add(key)
            return old
        return own                                     # None, or a stale recording (the caller decides)

    def first_chunks(self, key: str) -> list[str] | None:
        """The chunk ids the recording of `key` was made with: this file's, else the fallback's. A run with no
        recording of its own was recorded as an identical request to the fallback's, so in a replay whose live
        retrieval differs (vectors embedded on another machine) it replays with the fallback's chunks, which were
        this run's chunks when it was recorded."""
        rec = self.data.get(key)
        if rec is None and self.fallback is not None:
            rec = self.fallback.data.get(key)
        return None if rec is None else list(rec.get("chunks", []))

    def append(self, rec: dict) -> None:
        with self.lock:
            self.data[rec["key"]] = rec
            if self.path:
                if self.path.suffix == ".gz":
                    raise RuntimeError(f"{self.path.name} is a read-only archive")
                self.path.parent.mkdir(parents=True, exist_ok=True)
                with self.path.open("a", encoding="utf-8") as fh:
                    fh.write(line(rec))


class RunClient:
    """An llmkit-style client for one run: replays from `store`, or calls `live` and appends. Keys follow lab 5:
    `prompt id | model | question id | role | attempt`."""

    def __init__(self, store: Store, live, model: str, prompt_id: str, runtime: str = ""):
        self.store, self.live, self.model, self.prompt_id, self.runtime = store, live, model, prompt_id, runtime
        self.provider = route_for(model).partition(":")[0]
        self.run, self.attempt, self.calls, self.chunks = "", 0, 0, []

    def begin(self, qid: str, role: str, chunk_ids: list[str]) -> None:
        self.run, self.attempt, self.chunks = f"{qid}|{role}", 0, list(chunk_ids)

    def key(self, attempt: int) -> str:
        return f"{self.prompt_id}|{self.model}|{self.run}|{attempt}"

    def complete(self, req) -> Result:
        self.attempt += 1
        key, sha = self.key(self.attempt), fingerprint(req)
        rec = self.store.get(key, sha)
        if rec is not None and rec["request_sha"] != sha:
            if self.live is None:
                raise StaleRecording(f"{key} was recorded for a different request (its input, the prompt, the "
                                     "schema or the parameters changed since)")
            rec = None
        if rec is None:
            if self.live is None:
                raise MissingRecording(f"no recorded call for {key}")
            res = self.live.complete(req)
            self.calls += 1
            rec = {"key": key, "chunks": self.chunks, "text": res.text, "stop": res.stop, "input": res.usage.input,
                   "output": res.usage.output, "latency_ms": round(res.latency_ms, 1), "model": self.model,
                   "params": {k: v for k, v in req.model_dump().items()
                              if k in ("temperature", "seed", "max_output_tokens", "options")},
                   "recorded": time.strftime("%Y-%m-%d"), "request_sha": sha, "runtime": self.runtime}
            if res.cost_usd is not None and self.provider != "ollama":
                rec["cost_usd"] = res.cost_usd
            self.store.append(rec)
        return Result(text=rec["text"], stop=rec["stop"], usage=Usage(input=rec["input"], output=rec["output"]),
                      provider=self.provider, model=self.model, latency_ms=rec["latency_ms"],
                      cost_usd=rec.get("cost_usd"))


def runtime(model: str, live) -> str:
    return runtime_of(route_for(model)) if live is not None else ""
