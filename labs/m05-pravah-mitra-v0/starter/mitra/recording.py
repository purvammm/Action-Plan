"""Recorded model answers: a JSONL file keyed by prompt, model, question, session role and attempt.

Every line carries a fingerprint of the exact request (system text, messages with the retrieved chunks, the
schema with its chunk ids, the parameters) and the ids of the chunks it was made with. A replay refuses an answer
whose request has changed since it was recorded, so a different chunk text, prompt, schema or parameter can never
be scored with an old answer. Recording appends after every call and skips what is already there, so an
interrupted run resumes where it stopped.
"""
from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path

import httpx
from llmkit import Result, Usage

from .config import OLLAMA_HOST

PROVIDERS = ("openai", "anthropic", "gemini", "ollama")


class MissingRecording(LookupError):
    """A replay needed an answer that was never recorded."""


class StaleRecording(LookupError):
    """A recorded answer belongs to a different request: the chunks, the prompt, the schema or the parameters changed."""


def route_for(model: str) -> str:
    """'qwen3.5:4b' is a local Ollama tag; 'gemini:<model id>' already names its provider."""
    return model if model.partition(":")[0] in PROVIDERS else f"ollama:{model}"


def live_client(model: str):
    """An llmkit client for live calls, with the course's guardrails: a daily token budget that stops the run
    before it is exceeded, a JSONL cost log in out/, and hosted prices from lab 2's dated table."""
    from llmkit import Budget, Client

    from .config import CACHE, DAILY_TOKENS, OUT, PRICES
    CACHE.mkdir(parents=True, exist_ok=True)
    return Client(route_for(model), timeout=1800, budget=Budget(DAILY_TOKENS, path=CACHE / "budget.json"),
                  cost_log=OUT / "costs.jsonl", prices=PRICES if PRICES.exists() else None)


def fingerprint(req) -> str:
    """A short hash of everything the model sees and every generation parameter."""
    body = req.model_dump(mode="json", exclude={"feature", "tenant"})
    blob = json.dumps(body, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(blob.encode("utf-8")).hexdigest()[:16]


def runtime_of(route: str) -> str:
    if route.partition(":")[0] != "ollama":
        return route.partition(":")[0]
    try:
        return "ollama " + httpx.get(f"{OLLAMA_HOST}/api/version", timeout=5).json()["version"]
    except (httpx.HTTPError, ValueError, KeyError):
        return "ollama"


def read(path: Path | None) -> dict[str, dict]:
    store: dict[str, dict] = {}
    if path and path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                rec = json.loads(line)
                store[rec["key"]] = rec                   # a later line for the same key wins (re-recorded)
    return store


class Recorded:
    """A model client for answer_question(): replays from `path`, or calls `live` and appends to `path`."""

    def __init__(self, path: Path | None, live, model: str, prompt_id: str):
        self.path, self.live, self.model, self.prompt_id = path, live, model, prompt_id
        self.provider = route_for(model).partition(":")[0]
        self.runtime = runtime_of(route_for(model)) if live else ""
        self.store = read(path)
        self.run, self.attempt, self.calls, self.chunks = "", 0, 0, []

    def begin(self, qid: str, role: str, chunk_ids: list[str]) -> None:
        """Start a run: the answers to the next requests belong to this question, role and retrieved chunks."""
        self.run, self.attempt, self.chunks = f"{qid}|{role}", 0, list(chunk_ids)

    def key(self, attempt: int) -> str:
        return f"{self.prompt_id}|{self.model}|{self.run}|{attempt}"

    def recorded_chunks(self, qid: str, role: str) -> list[str] | None:
        """The chunk ids the first answer of this question and role was recorded with, or None."""
        rec = self.store.get(f"{self.prompt_id}|{self.model}|{qid}|{role}|1")
        return None if rec is None else list(rec["chunks"])

    def complete(self, req) -> Result:
        self.attempt += 1
        key, sha = self.key(self.attempt), fingerprint(req)
        rec = self.store.get(key)
        if rec is not None and rec["request_sha"] != sha:
            if self.live is None:
                raise StaleRecording(f"{key} was recorded for a different request (chunks, prompt, schema or "
                                     "parameters changed since)")
            rec = None                                    # recording: the old answer is stale, ask again
        if rec is None:
            if self.live is None:
                raise MissingRecording(f"no recorded answer for {key}")
            res = self.live.complete(req)
            self.calls += 1
            rec = {"key": key, "chunks": self.chunks, "text": res.text, "stop": res.stop, "input": res.usage.input,
                   "output": res.usage.output, "latency_ms": round(res.latency_ms, 1), "model": self.model,
                   "params": {k: v for k, v in req.model_dump().items()
                              if k in ("temperature", "seed", "max_output_tokens", "options")},
                   "recorded": time.strftime("%Y-%m-%d"), "request_sha": sha, "runtime": self.runtime}
            if res.cost_usd is not None and self.provider != "ollama":
                rec["cost_usd"] = res.cost_usd
            self.store[key] = rec
            if self.path:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                with self.path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        return Result(text=rec["text"], stop=rec["stop"], usage=Usage(input=rec["input"], output=rec["output"]),
                      provider=self.provider, model=self.model, latency_ms=rec["latency_ms"],
                      cost_usd=rec.get("cost_usd"))
