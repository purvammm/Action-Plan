"""Load test of the served router: N concurrent users, each sending the next routing request as soon as its last
reply has finished (a closed loop, as `vllm bench serve --max-concurrency N` runs), at 1, 4 and 16 users.

    uv run python -m pravah_serve.bench                      # all three levels, llama-server started per level
    uv run python -m pravah_serve.bench --levels 16 --requests 480
    uv run python -m pravah_serve.bench --base-url http://127.0.0.1:8000/v1 --model pravah-router   # vLLM, a T4

Realistic prompts: every request is the routing request lab 12a's model was trained for (the `router.v1` system
message and one ticket), taken in a fixed order from the test, validation and training tickets so that no prompt
repeats within a level (a repeated ticket would hit the server's prefix cache and look faster than traffic).
Streaming is on, so the client sees each token arrive (metrics.py has the definitions).

For each level the server is started fresh with as many slots as users (`-np N`, 1,024 tokens of context each), two
warm-up requests are sent and discarded, then the level runs. Each level records one JSONL line per request
(out/bench/cNN.jsonl; the recorded run is fixtures/bench/) and a sidecar .meta.json with the server's command line and
version, the GGUF's SHA-256, the CPU model, the thread setting, the load average sampled every 5 seconds, wall time
and the server's own token counters. The build sandbox's CPU was shared with other jobs, so read the load average next to every number.
"""
from __future__ import annotations

import argparse
import json
import queue
import sys
import threading
import time
from pathlib import Path
from typing import Any

import httpx

from . import config as C
from . import prompts as PR
from .common import LoadSampler, append, machine, now, today, write_json
from .metrics import summarise


def tickets(n: int) -> list[dict[str, Any]]:
    """The first n tickets of test, then validation, then train (the 1,164 clean ones): unique prompts."""
    _, D, _, _ = C.router()
    rows = D.load_split("test") + D.load_split("validation") + D.load_split("train")
    if n > len(rows):
        raise SystemExit(f"only {len(rows)} distinct tickets")
    return rows[:n]


def body(row: dict[str, Any], model: str, stream: bool = True, logprobs: bool = False) -> dict[str, Any]:
    b = {"model": model, "messages": PR.messages(PR.TUNED, row["text"]), "temperature": 0.0, "seed": 0,
         "max_tokens": C.MAX_NEW_TOKENS, "chat_template_kwargs": {"enable_thinking": False}, "stream": stream}
    if stream:
        b["stream_options"] = {"include_usage": True}
    if logprobs:
        b.update(logprobs=True, top_logprobs=5)
    return b


def stream_one(http: httpx.Client, url: str, headers: dict, row: dict[str, Any], model: str) -> dict[str, Any]:
    """One streamed request; times are perf_counter() seconds, converted to offsets by the caller."""
    rec: dict[str, Any] = {"id": row["id"], "chunks": [], "text": []}
    rec["sent"] = time.perf_counter()
    try:
        with http.stream("POST", url, json=body(row, model), headers=headers) as r:
            if r.status_code != 200:
                rec["error"] = f"HTTP {r.status_code}: {r.read().decode(errors='replace')[:200]}"
            else:
                for line in r.iter_lines():
                    if not line.startswith("data: "):
                        continue
                    data = line[6:]
                    if data.strip() == "[DONE]":
                        break
                    d = json.loads(data)
                    for ch in d.get("choices") or []:
                        piece = (ch.get("delta") or {}).get("content")
                        if piece:
                            rec["chunks"].append(time.perf_counter())
                            rec["text"].append(piece)
                        if ch.get("finish_reason"):
                            rec["finish"] = ch["finish_reason"]
                    if d.get("usage"):
                        rec["n_prompt_tokens"] = d["usage"].get("prompt_tokens")
                        rec["n_output_tokens"] = d["usage"].get("completion_tokens")
                        details = d["usage"].get("prompt_tokens_details") or {}
                        rec["n_cached_tokens"] = details.get("cached_tokens")
                    if d.get("timings"):          # llama-server's own timings
                        t = d["timings"]
                        rec["server"] = {k: t.get(k) for k in ("prompt_n", "prompt_ms", "cache_n", "predicted_n",
                                                               "predicted_ms")}
    except httpx.HTTPError as exc:
        rec["error"] = f"{type(exc).__name__}: {exc}"
    rec["done"] = time.perf_counter()
    rec["output"] = "".join(rec.pop("text"))
    return rec


def run_level(base: str, headers: dict, users: int, rows: list[dict[str, Any]], model: str) -> tuple[list, float]:
    """`users` workers in a closed loop over `rows`. Returns the records (in completion order) and the wall time."""
    url = base.rstrip("/") + "/chat/completions"
    work: queue.Queue = queue.Queue()
    for i, r in enumerate(rows):
        work.put((i, r))
    done: list[dict[str, Any]] = []
    lock = threading.Lock()
    t0 = time.perf_counter()

    def worker(w: int) -> None:
        with httpx.Client(timeout=httpx.Timeout(1800, connect=30)) as http:
            while True:
                try:
                    i, row = work.get_nowait()
                except queue.Empty:
                    return
                rec = stream_one(http, url, headers, row, model)
                rec.update(i=i, worker=w, users=users)
                with lock:
                    done.append(rec)

    threads = [threading.Thread(target=worker, args=(w,)) for w in range(users)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    wall = time.perf_counter() - t0
    for rec in done:                               # offsets from the level's start, in seconds
        rec["sent"] = round(rec["sent"] - t0, 4)
        rec["done"] = round(rec["done"] - t0, 4)
        rec["chunks"] = [round(c - t0, 4) for c in rec["chunks"]]
    done.sort(key=lambda r: r["i"])
    return done, wall


def file_sha256(path: Path) -> str:
    import hashlib
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def bench_level(users: int, n: int, out_dir: Path, threads: int = C.THREADS, base_url: str | None = None,
                model: str = C.SERVED_NAME, gguf: Path = C.GGUF) -> dict[str, Any]:
    rows = tickets(n)
    out = out_dir / f"c{users:02d}.jsonl"
    out_dir.mkdir(parents=True, exist_ok=True)
    meta: dict[str, Any] = {"what": f"closed-loop load test, {users} concurrent users, {n} requests",
                            "users": users, "requests": n, "prompt": PR.TUNED,
                            "prompt_sha256_16": PR.sha16(PR.system_text(PR.TUNED)),
                            "request": {k: v for k, v in body(rows[0], model).items() if k != "messages"},
                            "tickets": "test, then validation, then train, in file order (no repeats)",
                            "recorded": today(), "started": now()}
    if base_url:                                   # an already running server (vLLM on a T4, or your own)
        import os
        headers = {"Authorization": f"Bearer {os.environ.get('VLLM_API_KEY') or os.environ.get('LLAMA_API_KEY', '')}"}
        server_ctx, base = None, base_url
        meta.update(server={"base_url": base_url}, machine=machine(None))
    else:
        from .server import Server, version
        server_ctx = Server(gguf, slots=users, threads=threads, log_name=f"bench-c{users:02d}")
        meta.update(server={"engine": "llama.cpp llama-server", "version": version(),
                            "command": [str(x) for x in server_ctx.cmd[1:] if x != server_ctx.key and x != "--api-key"],
                            "slots": users, "ctx_per_slot": C.CTX_PER_SLOT, "threads": threads},
                    gguf={"file": Path(gguf).name, "sha256": file_sha256(Path(gguf)),
                          "bytes": Path(gguf).stat().st_size},
                    machine=machine(threads))
    ctx = server_ctx if server_ctx is not None else _Null()
    with ctx as s:
        if s is not None and server_ctx is not None:
            base, headers = s.base + "/v1", s.headers
            meta["server"]["load_seconds"] = s.load_seconds
            before = s.metrics()
        warm = [stream_one(httpx.Client(timeout=900), base.rstrip("/") + "/chat/completions", headers, r, model)
                for r in tickets(n + 2)[n:]]       # two tickets outside the level's set, discarded
        meta["warmup_ms"] = [round((w["done"] - w["sent"]) * 1000, 1) for w in warm]
        with LoadSampler() as load:
            recs, wall = run_level(base, headers, users, rows, model)
        meta["load_average"] = load.summary()
        if server_ctx is not None:
            after = s.metrics()
            meta["server"]["counters"] = {k: after.get(k, 0) - before.get(k, 0) for k in after
                                          if k.startswith("llamacpp:") and "total" in k}
    meta["wall_s"] = round(wall, 3)
    meta["finished"] = now()
    with open(out, "w", encoding="utf-8") as f:
        for r in recs:
            append(f, r)
    s_ = summarise(recs, wall)
    meta["summary"] = s_
    write_json(out.with_suffix(".meta.json"), meta)
    print(f"{users:>2} users, {len(recs)} requests in {wall:.0f} s: TTFT p50 {s_['ttft_ms']['p50']:.0f} ms p95 "
          f"{s_['ttft_ms']['p95']:.0f}; ITL p50 {s_['itl_ms']['p50']:.0f} ms; {s_['output_tokens_per_s']:.1f} output "
          f"tokens/s; latency p50 {s_['e2e_ms']['p50'] / 1000:.2f} s p95 {s_['e2e_ms']['p95'] / 1000:.2f} s p99 "
          f"{s_['e2e_ms']['p99'] / 1000:.2f} s; errors {s_['errors']}; load {meta['load_average']}", flush=True)
    return meta


class _Null:
    def __enter__(self):
        return None

    def __exit__(self, *exc):
        return False


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Closed-loop load test at 1, 4 and 16 concurrent users.")
    ap.add_argument("--levels", type=int, nargs="+", default=list(C.LEVELS))
    ap.add_argument("--requests", type=int, default=None, help="requests per level (default 120, 240, 480)")
    ap.add_argument("--threads", type=int, default=C.THREADS)
    ap.add_argument("--out", type=Path, default=None,
                    help="default out/bench (the recorded run is in fixtures/bench; maintainers pass that folder)")
    ap.add_argument("--base-url", default=None, help="an OpenAI-compatible server that is already running")
    ap.add_argument("--model", default=C.SERVED_NAME)
    ap.add_argument("--gguf", type=Path, default=C.GGUF)
    ap.add_argument("--skip-done", action="store_true", help="skip levels whose files already exist")
    args = ap.parse_args(argv)
    out = args.out or C.OUT / "bench"
    for users in args.levels:
        if args.skip_done and (out / f"c{users:02d}.meta.json").exists():
            print(f"{users} users: recorded already, skipped")
            continue
        n = args.requests or C.REQUESTS.get(users, 30 * users)
        bench_level(users, n, out, args.threads, args.base_url, args.model, args.gguf)
    return 0


if __name__ == "__main__":
    sys.exit(main())
