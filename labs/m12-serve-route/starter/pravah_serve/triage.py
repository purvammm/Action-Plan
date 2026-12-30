"""The tuned router's predictions, with the probability of every output token, from llama-server (resumable).

    uv run python -m pravah_serve.triage --split validation      # chooses the cascade's threshold
    uv run python -m pravah_serve.triage --split test            # scores every policy

The request is the served one (bench.py's), one ticket at a time, greedy, plus `logprobs: true, top_logprobs: 5`,
so the reply comes with each chosen token's log-probability. cascade.py turns the tokens of the issue_category value
into the model's confidence in its intent (lesson 3.4: a probability the model computed, not a number it wrote).

Output lines: {id, system, split, output, n_prompt_tokens, n_cached_tokens, n_output_tokens, finish, seconds,
server, tokens, logprobs, top}; `top` keeps the five alternatives only at the positions of the intent value. The
sidecar .meta.json names the GGUF and its SHA-256, the server version and settings, the parameters, the date, the
machine and each session's load average.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import httpx

from . import config as C
from . import prompts as PR
from .bench import body, file_sha256
from .common import LoadSampler, append, done_ids, machine, now, read_jsonl, today, write_json


def value_span(text: str, key: str = "issue_category") -> tuple[int, int] | None:
    """Character offsets [start, end) of the string value of `key` in a JSON reply, or None."""
    i = text.find(f'"{key}"')
    if i < 0:
        return None
    j = text.find(":", i + len(key) + 2)
    if j < 0:
        return None
    k = text.find('"', j + 1)
    if k < 0:
        return None
    end = text.find('"', k + 1)
    return (k + 1, end) if end > k else None


def ask(http: httpx.Client, base: str, headers: dict, row: dict[str, Any]) -> dict[str, Any]:
    start = time.perf_counter()
    d = http.post(base + "/v1/chat/completions", json=body(row, C.SERVED_NAME, stream=False, logprobs=True),
                  headers=headers).json()
    seconds = time.perf_counter() - start
    c, u, tm = d["choices"][0], d.get("usage", {}), d.get("timings", {})
    content = (c.get("logprobs") or {}).get("content") or []
    tokens = [t["token"] for t in content]
    text = c["message"]["content"]
    span = value_span("".join(tokens))
    top: dict[str, list] = {}
    if span:
        pos = 0
        for n, t in enumerate(content):
            a, b = pos, pos + len(t["token"])
            if a < span[1] and b > span[0]:
                top[str(n)] = [[x["token"], round(x["logprob"], 5)] for x in t.get("top_logprobs", [])]
            pos = b
    return {"output": text, "n_prompt_tokens": u.get("prompt_tokens"), "n_cached_tokens": tm.get("cache_n"),
            "n_output_tokens": u.get("completion_tokens"), "finish": c.get("finish_reason"),
            "seconds": round(seconds, 3),
            "server": {k: tm.get(k) for k in ("prompt_n", "prompt_ms", "cache_n", "predicted_n", "predicted_ms")},
            "tokens": tokens, "logprobs": [round(t["logprob"], 6) for t in content], "top": top}


def record(split: str, out: Path | None = None, limit: int = 0, max_minutes: float = 25.0,
           threads: int = C.THREADS, gguf: Path = C.GGUF) -> dict[str, Any]:
    from .server import Server, version
    _, D, _, _ = C.router()
    out = out or C.FIXTURES / "triage" / f"{split}-tuned.jsonl"
    out.parent.mkdir(parents=True, exist_ok=True)
    rows = D.load_split(split)[: limit or None]
    done = done_ids(out)
    todo = [r for r in rows if r["id"] not in done]
    meta_path = out.with_suffix(".meta.json")
    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {"sessions": []}
    print(f"tuned router on {split}: {len(done)} recorded, {len(todo)} to go", flush=True)
    if not todo:
        return meta
    with Server(gguf, slots=1, threads=threads, log_name=f"triage-{split}") as s:
        meta.update({"system": "tuned small model (lab 12a, recreated)", "split": split, "prompt": PR.TUNED,
                     "prompt_sha256_16": PR.sha16(PR.system_text(PR.TUNED)),
                     "request": {k: v for k, v in body(rows[0], C.SERVED_NAME, False, True).items() if k != "messages"},
                     "gguf": {"file": Path(gguf).name, "sha256": file_sha256(Path(gguf)), "bytes": Path(gguf).stat().st_size},
                     "server": {"engine": "llama.cpp llama-server", "version": version(), "slots": 1,
                                "threads": threads},
                     "recorded": today(), "tickets": len(rows)})
        t0, n = time.time(), 0
        with LoadSampler() as load, httpx.Client(timeout=1800) as http, open(out, "a", encoding="utf-8") as f:
            for r in todo:
                if time.time() - t0 > max_minutes * 60:
                    print(f"paused after {n} tickets; run the same command again to resume", flush=True)
                    break
                append(f, {"id": r["id"], "system": "tuned", "split": split, **ask(http, s.base, s.headers, r)})
                n += 1
                if n % 40 == 0:
                    print(f"  {len(done) + n}/{len(rows)}", flush=True)
        meta["sessions"].append({"started": now(), "minutes": round((time.time() - t0) / 60, 2), "tickets": n,
                                 "machine": machine(threads), "load_average": load.summary()})
    meta["complete"] = len(read_jsonl(out)) >= len(rows)
    write_json(meta_path, meta)
    print(f"recorded {n} tickets to {out} ({'complete' if meta['complete'] else 'partial'})", flush=True)
    return meta


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Record the tuned router's predictions with token probabilities.")
    ap.add_argument("--split", choices=("validation", "test"), default="test")
    ap.add_argument("--out", type=Path, default=None)
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--max-minutes", type=float, default=25.0)
    ap.add_argument("--threads", type=int, default=C.THREADS)
    ap.add_argument("--gguf", type=Path, default=C.GGUF)
    args = ap.parse_args(argv)
    record(args.split, args.out, args.limit, args.max_minutes, args.threads, args.gguf)
    return 0


if __name__ == "__main__":
    sys.exit(main())
