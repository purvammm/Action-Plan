"""Triage by a hosted tier, or by its local stand-in, recorded as JSONL (resumable).

    uv run python -m pravah_serve.hosted --tier balanced --split test          # stand-in: local.small in Ollama
    uv run python -m pravah_serve.hosted --tier low --split test               # stand-in: local.tiny in Ollama
    uv run python -m pravah_serve.hosted --tier balanced --split test --live   # the hosted model (needs a key)

Every request is what production would send to a hosted model: the few-shot prompt `router-hosted.v1` as the first
developer message (4,782 stable tokens with the chat template, so a provider's prefix cache can serve them; cost.py
explains why not as top-level instructions), the ticket as the user message, the
strict JSON Schema `routing-record.v1`, temperature 0, at most 96 output tokens. It goes through llmkit (lab 2), so
the stand-in and the hosted model differ only in the route: `ollama:<tag>` against `openai:<id>` (or any route you
set with M12B_ROUTE_BALANCED / M12B_ROUTE_LOW). Live runs keep llmkit's guardrails: a daily token budget
(M12B_DAILY_TOKENS) and a cost log in out/costs.jsonl. Send only this synthetic Pravah data to a hosted model.

Output lines: {id, tier, route, stand_in, split, output, n_prompt_tokens, n_cached_tokens, n_output_tokens, finish,
seconds}; a sidecar <file>.meta.json records the model, its digest, the prompt and schema hashes, the parameters,
the date, the machine and each session's minutes and load average.
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path
from typing import Any

import httpx

from . import config as C
from . import prompts as PR
from .common import LoadSampler, append, done_ids, machine, now, read_jsonl, today, write_json

PARAMS = {"temperature": 0.0, "seed": 0, "max_output_tokens": C.MAX_NEW_TOKENS, "think": False}
NUM_CTX = 8192                     # Ollama's default 4,096 would cut the 4,825-token prompt


def client(route: str):
    from llmkit import Budget, Client

    C.OUT.mkdir(parents=True, exist_ok=True)
    return Client(route, timeout=900, budget=Budget(C.DAILY_TOKENS, path=C.OUT / "budget.json"),
                  cost_log=C.OUT / "costs.jsonl", prices=C.PRICES if C.PRICES.exists() else None)


def request(text: str, route: str, effort: str | None = None):
    """The triage request. The few-shot prompt is the first developer message, never the Responses API's top-level
    `instructions` (llmkit's OpenAI adapter puts its `system` rules in that same first developer item): GPT-6.2 and
    later bill instructions uncached on every call, while a leading developer message is the boundary the prompt
    cache reuses (cost.py). llmkit turns it into a system message for Ollama, Anthropic and Gemini. A hosted
    reasoning model also bills its reasoning tokens as output, so a live run asks for the lowest effort the tier's
    model accepts (policies.toml `effort`)."""
    from llmkit import LLMRequest, Message

    local = route.startswith("ollama:")
    return LLMRequest(messages=[Message(role="developer", content=PR.system_text(PR.HOSTED)),
                                Message(role="user", content=text)],
                      max_output_tokens=C.MAX_NEW_TOKENS, temperature=0.0, seed=0,
                      effort=None if local else effort, json_schema=PR.routing_schema(), schema_name="routing_record",
                      options={"num_ctx": NUM_CTX} if local else {}, feature="m12b-triage")


def ollama_digest(tag: str) -> str | None:
    try:
        for m in httpx.get(f"{C.OLLAMA_HOST}/api/tags", timeout=10).json().get("models", []):
            if m.get("name") == tag or m.get("model") == tag:
                return m.get("digest")
    except (httpx.HTTPError, ValueError):
        return None
    return None


def ollama_version() -> str | None:
    try:
        return httpx.get(f"{C.OLLAMA_HOST}/api/version", timeout=10).json().get("version")
    except (httpx.HTTPError, ValueError):
        return None


def out_path(split: str, tier: str, live: bool) -> Path:
    return (C.OUT / "live" if live else C.FIXTURES) / "triage" / f"{split}-{tier}.jsonl"


class LlamaStandIn:
    """The stand-in's GGUF (the file Ollama serves for the tag) in llama-server, one slot, the same request through
    the OpenAI-compatible endpoint. Used for the recordings because llama-server reuses the 4,782 tokens before the
    ticket (cache_n) on Qwen3.5's hybrid layers, while Ollama 0.40.25 re-read the whole prompt for every ticket in
    the build sandbox (README). The slot is saved with its context checkpoints, so the next session restores the
    prefix instead of processing it again."""

    def __init__(self, tag: str, threads: int = C.THREADS, port: int = C.LLAMA_PORT + 1):
        from .server import Server, ollama_gguf, version
        self.tag, self.file = tag, f"standin-{tag.replace(':', '-')}-{PR.sha16(PR.system_text(PR.HOSTED))}.bin"
        self.server = Server(ollama_gguf(tag), slots=1, threads=threads, port=port, alias=tag, ctx_per_slot=NUM_CTX,
                             slot_dir=C.WORK / "slots", log_name=f"standin-{tag.replace(':', '-')}")
        self.runtime = f"llama.cpp llama-server ({version()})"
        self.restored = None

    def __enter__(self):
        self.server.__enter__()
        if (C.WORK / "slots" / self.file).exists():
            self.restored = self.server.slot("restore", self.file)
            print(f"  restored the cached prefix: {self.restored}", flush=True)
        return self

    def __exit__(self, *exc):
        try:
            self.save()
        finally:
            self.server.__exit__(*exc)

    def save(self):
        return self.server.slot("save", self.file)

    def complete(self, text: str) -> dict[str, Any]:
        body = {"model": self.tag, "messages": PR.messages(PR.HOSTED, text), "temperature": 0.0, "seed": 0,
                "max_tokens": C.MAX_NEW_TOKENS, "chat_template_kwargs": {"enable_thinking": False},
                "response_format": {"type": "json_schema",
                                    "json_schema": {"name": "routing_record", "strict": True,
                                                    "schema": PR.routing_schema()}}}
        d = httpx.post(self.server.base + "/v1/chat/completions", json=body, headers=self.server.headers,
                       timeout=3600).json()
        c, tm, u = d["choices"][0], d.get("timings", {}), d.get("usage", {})
        return {"output": c["message"]["content"], "n_prompt_tokens": u.get("prompt_tokens"),
                "n_cached_tokens": tm.get("cache_n"), "n_output_tokens": u.get("completion_tokens"),
                "finish": {"stop": "complete", "length": "truncated"}.get(c.get("finish_reason"), c.get("finish_reason")),
                "prompt_ms": tm.get("prompt_ms"), "decode_ms": tm.get("predicted_ms")}


def record(tier: str, split: str, live: bool = False, out: Path | None = None, limit: int = 0,
           max_minutes: float = 25.0, backend: str = "llama") -> dict[str, Any]:
    _, D, _, _ = C.router()
    t = C.tier(tier)
    route = C.live_routes()[tier] if live else t["stand_in"]
    local = route.startswith("ollama:")
    backend = backend if local else "llmkit"
    out = out or out_path(split, tier, live)
    out.parent.mkdir(parents=True, exist_ok=True)
    rows = D.load_split(split)[: limit or None]
    done = done_ids(out)
    todo = [r for r in rows if r["id"] not in done]
    meta_path = out.with_suffix(".meta.json")
    import json
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {"sessions": []}
    tag = route.partition(":")[2]
    print(f"{tier} tier via {route}{' (stand-in)' if not live else ''} on {split}: {len(done)} recorded, "
          f"{len(todo)} to go", flush=True)
    if not todo:
        return meta
    if backend == "llama":
        engine = LlamaStandIn(tag)
        runtime = engine.runtime
    else:
        engine, cl = None, client(route)
        runtime = f"ollama {ollama_version()}" if local else route.partition(":")[0]
    meta.update({"system": f"{tier} tier" + (" (stand-in)" if not live else ""), "tier": tier, "key": t["key"],
                 "route": route, "stand_in": not live, "stand_in_key": t["stand_in_key"] if not live else None,
                 "split": split, "prompt": PR.HOSTED, "prompt_sha256_16": PR.sha16(PR.system_text(PR.HOSTED)),
                 "schema": PR.SCHEMA_ID, "schema_sha256_16": PR.schema_sha(), "backend": backend,
                 "params": {**PARAMS, **({"num_ctx": NUM_CTX} if local else {})},
                 "runtime": runtime, "digest": ollama_digest(tag) if local else None,
                 "recorded": today(), "tickets": len(rows)})
    if backend == "llama":
        from .server import ollama_gguf
        meta["gguf"] = ollama_gguf(tag).name
    t0, n = time.time(), 0
    ctx = engine if engine is not None else _Null()
    with LoadSampler() as load, ctx, open(out, "a", encoding="utf-8") as f:
        for r in todo:
            if time.time() - t0 > max_minutes * 60:
                print(f"paused after {n} tickets; run the same command again to resume", flush=True)
                break
            start = time.perf_counter()
            if engine is not None:
                got = engine.complete(r["text"])
            else:
                res = cl.complete(request(r["text"], route, t.get("effort")))
                got = {"output": res.text, "n_prompt_tokens": res.usage.input, "n_cached_tokens": res.usage.cached_input,
                       "n_output_tokens": res.usage.output, "finish": res.stop}
            rec = {"id": r["id"], "tier": tier, "route": route, "stand_in": not live, "split": split, **got,
                   "seconds": round(time.perf_counter() - start, 3)}
            if engine is not None and n == 0 and not (rec.get("n_cached_tokens") or 0):
                rec["cold"] = True          # the session's first request processed the whole prompt
                engine.save()
            append(f, rec)
            n += 1
            if n % 20 == 0:
                print(f"  {len(done) + n}/{len(rows)}  {rec['seconds']:.1f} s  {rec['output'][:80]!r}", flush=True)
    meta["sessions"].append({"started": now(), "minutes": round((time.time() - t0) / 60, 2), "tickets": n,
                             "machine": machine(C.THREADS if backend == "llama" else None),
                             "load_average": load.summary()})
    meta["complete"] = len(read_jsonl(out)) >= len(rows)
    write_json(meta_path, meta)
    print(f"recorded {n} tickets to {out} ({'complete' if meta['complete'] else 'partial'})", flush=True)
    return meta


class _Null:
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Record a hosted tier's (or its stand-in's) triage on a split.")
    ap.add_argument("--tier", choices=("balanced", "low"), required=True)
    ap.add_argument("--split", choices=("validation", "test"), default="test")
    ap.add_argument("--live", action="store_true", help="call the hosted route instead of the local stand-in")
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--max-minutes", type=float, default=25.0)
    ap.add_argument("--backend", choices=("llama", "ollama"), default="llama",
                    help="how a stand-in runs: its Ollama GGUF in llama-server (default), or Ollama through llmkit")
    args = ap.parse_args(argv)
    record(args.tier, args.split, args.live, args.out, args.limit, args.max_minutes, args.backend)
    return 0


if __name__ == "__main__":
    sys.exit(main())
