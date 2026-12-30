"""The soak test: a fixed request rate against the running service for a long time, then the numbers that decide
whether it can be left alone: p50, p95 and p99 latency, time to first event and to first token, error rate, cost
per 1,000 conversations at hosted prices, and memory drift.

    uv run python -m pravah_ship.soak                                  # 30 minutes at 2 requests/s, replay back end
    uv run python -m pravah_ship.soak --minutes 1                      # what verify.sh runs
    uv run python -m pravah_ship.soak --backend ollama --rate 0.05 --minutes 5 --deadline 300   # real generation
    uv run python -m pravah_ship.soak --backend ollama --record fixtures/model-calls.jsonl --once  # recording

Arrivals are open loop: one request every 1/rate seconds whether or not earlier ones have finished, because a
closed loop hides queueing (lesson 12.7). The conversations come from soak-mix.yaml, round robin by weight; when an
answer ends with an approval card, the customer's tap (`on_approval`) is the next request of that conversation and
takes the next free slot of the schedule, so the request rate stays exactly the rate asked for.

Unless --url is given, the script starts the service itself (uvicorn, one worker) with the chosen back end, so it can
read the service's memory and CPU every 10 seconds. Every finished request is appended to requests.jsonl at once,
so a run that is killed still leaves its data: `--report-only <dir>` writes the report from it.
"""
from __future__ import annotations

import argparse
import asyncio
import collections
import json
import os
import secrets
import signal
import socket
import subprocess
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx
import yaml

from .deps import LAB, LABS

MIX = LAB / "soak-mix.yaml"
DEMO_TOKENS = None


def percentile(values: list[float], q: float) -> float | None:
    """Linear interpolation between the closest ranks (numpy's default); None for no values."""
    from .dashboard import percentile as p
    return p(values, q)


def customer_token(customer_id: str) -> str:
    global DEMO_TOKENS
    if DEMO_TOKENS is None:
        from pravah_api.data import demo_tokens
        DEMO_TOKENS = demo_tokens()
    return DEMO_TOKENS[customer_id]


@dataclass
class Script:
    id: str
    customer: str
    turns: list[dict[str, Any]]
    weight: int = 1


def load_mix(path: Path = MIX) -> tuple[str, list[Script]]:
    doc = yaml.safe_load(path.read_text(encoding="utf-8"))
    return doc["version"], [Script(c["id"], c["customer"], list(c["turns"]), int(c.get("weight", 1)))
                            for c in doc["conversations"]]


def weighted_order(scripts: list[Script]) -> list[Script]:
    """Round robin by weight: every script once, then the ones with weight 2 or more again, and so on."""
    order, rounds = [], max(s.weight for s in scripts)
    for r in range(rounds):
        order += [s for s in scripts if s.weight > r]
    return order


@dataclass
class Job:
    script: Script
    conversation: str
    step: int = 0                          # index into script.turns
    kind: str = "answer"                   # answer | approval
    approval_id: str | None = None
    decision: str | None = None


@dataclass
class Result:
    i: int
    t_start: float
    script: str
    conversation: str
    kind: str
    status_code: int = 0
    ttfe_s: float | None = None
    ttft_s: float | None = None
    latency_s: float | None = None
    outcome: str | None = None             # done.status, or the error code
    error: str | None = None
    path: str | None = None
    tier: str | None = None
    usage: list[dict[str, Any]] = field(default_factory=list)
    model_s: float | None = None
    tokens: int = 0
    approval_id: str | None = None
    cost_usd: float = 0.0
    send_late_s: float = 0.0               # how late the client sent it against the schedule (client-side stall)


async def send(client: httpx.AsyncClient, url: str, key: str, job: Job, i: int, t0: float,
               timeout_s: float) -> Result:
    """One request; parses the SSE stream as the Pravah app would."""
    headers = {"Authorization": f"Bearer {key}", "X-Customer-Token": customer_token(job.script.customer)}
    if job.kind == "approval":
        target, body = f"{url}/v1/approvals/{job.approval_id}", {"decision": job.decision}
    else:
        target, body = f"{url}/v1/answer", {"question": job.script.turns[job.step]["say"],
                                            "conversation_id": job.conversation}
    loop = asyncio.get_running_loop()
    start = loop.time()
    res = Result(i, round(start - t0, 3), job.script.id, job.conversation, job.kind)
    name = None
    try:
        async with client.stream("POST", target, json=body, headers=headers, timeout=timeout_s) as r:
            res.status_code = r.status_code
            if r.status_code != 200:
                await r.aread()
                res.error = res.outcome = f"http_{r.status_code}"
                res.latency_s = loop.time() - start
                return res
            async for line in r.aiter_lines():
                if line.startswith("event: "):
                    name = line[7:]
                    if res.ttfe_s is None:
                        res.ttfe_s = loop.time() - start
                elif line.startswith("data: "):
                    data = json.loads(line[6:])
                    if name == "token":
                        res.tokens += 1
                        if res.ttft_s is None:
                            res.ttft_s = loop.time() - start
                    elif name == "approval":
                        res.approval_id = data.get("approval_id")
                    elif name == "done":
                        res.outcome, res.model_s = data.get("status"), data.get("model_s")
                        res.path, res.tier = (data.get("route") or {}).get("path"), (data.get("route") or {}).get("tier")
                        res.usage = (data.get("usage") or {}).get("calls") or []
                    elif name == "error":
                        res.error = res.outcome = data.get("code", "error")
        res.latency_s = loop.time() - start
        if res.outcome is None:
            res.error = res.outcome = "no_done_event"
    except (httpx.HTTPError, OSError) as e:
        res.error = res.outcome = f"transport_{type(e).__name__}"
        res.latency_s = loop.time() - start
    return res


class Soak:
    def __init__(self, url: str, key: str, out: Path, rate: float, minutes: float, timeout_s: float,
                 scripts: list[Script], once: bool = False, concurrency: int = 2, max_minutes: float = 25.0,
                 stop_after_s: float = 0.0):
        self.url, self.key, self.out, self.rate, self.minutes = url, key, out, rate, minutes
        self.stop_after_s, self.cut_off = stop_after_s, []
        self.timeout_s, self.once, self.concurrency, self.max_minutes = timeout_s, once, concurrency, max_minutes
        self.order = weighted_order(scripts)
        self.results: list[Result] = []
        self.ready: collections.deque[Job] = collections.deque()
        self.n_conv = 0
        self.unsent_followups = 0
        self.file = (out / "requests.jsonl").open("a", encoding="utf-8")

    def new_job(self) -> Job:
        script = self.order[self.n_conv % len(self.order)]
        self.n_conv += 1
        return Job(script, f"soak-{self.n_conv:05d}-{script.id}")

    def followup(self, job: Job, res: Result) -> Job | None:
        turn = job.script.turns[job.step]
        if job.kind == "answer" and res.approval_id and turn.get("on_approval"):
            return Job(job.script, job.conversation, job.step, "approval", res.approval_id, turn["on_approval"])
        if job.step + 1 < len(job.script.turns) and not res.error:
            return Job(job.script, job.conversation, job.step + 1)
        return None

    def record(self, res: Result, book) -> None:
        if book is not None and res.usage:
            from .cost import usage_cost
            res.cost_usd = usage_cost(res.usage, book)
        self.results.append(res)
        self.file.write(json.dumps(res.__dict__, ensure_ascii=False) + "\n")
        self.file.flush()

    async def run(self, book=None) -> dict[str, Any]:
        limits = httpx.Limits(max_connections=1000, max_keepalive_connections=200)
        async with httpx.AsyncClient(limits=limits, timeout=self.timeout_s) as client:
            loop = asyncio.get_running_loop()
            t0 = loop.time()
            if self.once:
                await self._once(client, t0, book)
            else:
                await self._open_loop(client, t0, book)
            return {"window_s": round(self.window_s, 1), "total_s": round(loop.time() - t0, 1)}

    async def _open_loop(self, client, t0: float, book) -> None:
        loop = asyncio.get_running_loop()
        total = int(round(self.minutes * 60 * self.rate))
        tasks: set[asyncio.Task] = set()

        async def go(job: Job, i: int) -> None:
            late = loop.time() - (t0 + i / self.rate)
            res = await send(client, self.url, self.key, job, i, t0, self.timeout_s)
            res.send_late_s = round(late, 3)
            self.record(res, book)
            nxt = self.followup(job, res)
            if nxt is not None:
                self.ready.append(nxt)

        self.inflight: dict[asyncio.Task, tuple[int, float]] = {}
        for i in range(total):
            delay = t0 + i / self.rate - loop.time()
            if delay > 0:
                await asyncio.sleep(delay)
            job = self.ready.popleft() if self.ready else self.new_job()
            task = asyncio.create_task(go(job, i))
            tasks.add(task)
            self.inflight[task] = (i, round(loop.time() - t0, 3))
            task.add_done_callback(tasks.discard)
            task.add_done_callback(lambda t: self.inflight.pop(t, None) if t.done() and not t.cancelled() else None)
            if i and i % max(1, int(60 * self.rate)) == 0:
                done = [r for r in self.results if r.latency_s is not None]
                errs = sum(1 for r in done if r.error)
                print(f"  {i / self.rate / 60:5.1f} min: {i} sent, {len(done)} finished, {errs} errors, "
                      f"{len(tasks)} in flight, load {os.getloadavg()[0]:.1f}", flush=True)
        self.window_s = loop.time() - t0
        if tasks:
            wait = self.timeout_s + 30
            if self.stop_after_s:
                wait = max(0.0, min(wait, t0 + self.stop_after_s - loop.time()))
            await asyncio.wait(set(tasks), timeout=wait)
        self.unsent_followups = len(self.ready)
        self.cut_off = [self.inflight[t] for t in list(tasks) if not t.done()]
        for t in list(tasks):
            t.cancel()
        for i, start in self.cut_off:
            self.file.write(json.dumps({"i": i, "t_start": start, "cut_off": True}) + "\n")
        self.file.flush()

    async def _once(self, client, t0: float, book) -> None:
        """Recording: every conversation once, `concurrency` at a time, until max_minutes."""
        loop = asyncio.get_running_loop()
        sem, i = asyncio.Semaphore(self.concurrency), 0
        seen: set[str] = set()
        unique = [s for s in self.order if not (s.id in seen or seen.add(s.id))]   # each script once, mix order

        async def conversation(script: Script) -> None:
            nonlocal i
            async with sem:
                if loop.time() - t0 > self.max_minutes * 60:
                    return
                self.n_conv += 1
                job: Job | None = Job(script, f"rec-{self.n_conv:03d}-{script.id}")
                while job is not None:
                    i += 1
                    res = await send(client, self.url, self.key, job, i, t0, self.timeout_s)
                    self.record(res, book)
                    print(f"  {res.script:<7} {res.kind:<8} {res.outcome or '?':<18} {res.latency_s or 0:7.1f} s "
                          f"calls {len(res.usage)}", flush=True)
                    job = self.followup(job, res)

        await asyncio.gather(*(conversation(s) for s in unique))
        self.window_s = loop.time() - t0


# ================================================================================================ the service
def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def start_service(args, key: str, out: Path) -> tuple[subprocess.Popen, str]:
    pkg = LAB / os.environ.get("PKG", "solution")
    port = free_port()
    env = {**os.environ, "PRAVAH_BACKEND": args.backend, "PRAVAH_API_KEYS": f"soak:{key}",
           "PRAVAH_RATE_PER_MINUTE": "6000", "PRAVAH_BURST": "200", "PRAVAH_MAX_STREAMS": str(args.max_streams),
           "PRAVAH_DEADLINE_S": str(args.deadline), "PRAVAH_SPANS_FILE": str(out / "spans.jsonl"),
           "PRAVAH_REPLAY_SPEED": str(args.replay_speed), "PRAVAH_CONVERSATION_TTL_S": str(args.conversation_ttl),
           "PYTHONUNBUFFERED": "1", "OMP_NUM_THREADS": "1", "OPENBLAS_NUM_THREADS": "1", "MALLOC_ARENA_MAX": "2"}
    if args.record:
        env["PRAVAH_RECORD"] = args.record
    if args.phoenix:
        env["OTEL_EXPORTER_OTLP_TRACES_ENDPOINT"] = args.phoenix.rstrip("/") + "/v1/traces"
    cmd = [sys.executable, "-m", "uvicorn", "pravah_ship.service:app", "--host", "127.0.0.1", "--port", str(port),
           "--app-dir", str(pkg), "--timeout-graceful-shutdown", "8", "--no-access-log"]
    log = (out / "service.log").open("w", encoding="utf-8")
    proc = subprocess.Popen(cmd, env=env, stdout=log, stderr=subprocess.STDOUT, cwd=str(LAB))
    url = f"http://127.0.0.1:{port}"
    deadline = time.monotonic() + 300
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            raise SystemExit(f"the service exited during start-up (code {proc.returncode}); see {out / 'service.log'}")
        try:
            if httpx.get(f"{url}/readyz", timeout=2).status_code == 200:
                return proc, url
        except httpx.HTTPError:
            pass
        time.sleep(1)
    proc.kill()
    raise SystemExit(f"the service was not ready after 300 s; see {out / 'service.log'}")


async def sample_memory(pid: int, out: Path, every: float = 10.0, other: int | None = None) -> None:
    import psutil
    p = psutil.Process(pid)
    p.cpu_percent()
    q = psutil.Process(other) if other else None
    if q is not None:
        q.cpu_percent()
    t0 = time.monotonic()
    with (out / "memory.jsonl").open("a", encoding="utf-8") as fh:
        while True:
            try:
                with p.oneshot():
                    rec = {"t": round(time.monotonic() - t0, 1), "rss_mb": round(p.memory_info().rss / 2**20, 1),
                           "cpu_percent": p.cpu_percent(), "threads": p.num_threads(), "fds": p.num_fds(),
                           "load": round(os.getloadavg()[0], 2)}
                if q is not None:
                    rec["phoenix_cpu_percent"] = q.cpu_percent()
            except (psutil.Error, OSError):
                return
            fh.write(json.dumps(rec) + "\n")
            fh.flush()
            await asyncio.sleep(every)


# ================================================================================================ the report
def shown_path(path: Path) -> str:
    """A file as the report names it: relative to this lab's folder when it is under labs/, else as it is."""
    p = Path(path).resolve()
    return os.path.relpath(p, LAB) if p.is_relative_to(LABS.resolve()) else str(p)


def price_book():
    """The service's price book and the policy file it comes from, resolved exactly as the service resolves them
    (cost.service_price_book: PRAVAH_ROUTER_POLICY and PRAVAH_PRICES from the environment or .env, else the lab's
    router-policy.yaml and lab 2's prices.json), so every turn is priced with the policy the service routed it by.
    The service started here inherits this environment; with --url the service runs elsewhere, so set the same
    variables to the files it runs with."""
    from .cost import service_price_book
    from .settings import Settings
    s = Settings()
    return service_price_book(s), s.router_policy_path()


def summarise(out: Path, meta: dict[str, Any]) -> dict[str, Any]:
    from .dashboard import evaluate_alerts, load_rules, minute_rows

    rows_all = [json.loads(line) for line in (out / "requests.jsonl").read_text(encoding="utf-8").splitlines()
                if line.strip()]
    cut = [r for r in rows_all if r.get("cut_off")]
    results = [r for r in rows_all if not r.get("cut_off")]
    # Requests still in flight when the run had to stop are not errors and not latencies. Leaving them out of the
    # percentiles would favour short requests, so the report also gives the percentiles of the requests that
    # started before the first cut-off one: every one of those finished, so that set has no survivor bias.
    first_cut = min((r["t_start"] for r in cut), default=None)
    mem = [json.loads(line) for line in (out / "memory.jsonl").read_text(encoding="utf-8").splitlines()
           if line.strip()] if (out / "memory.jsonl").exists() else []
    ok = [r for r in results if not r["error"]]
    errors = collections.Counter(r["error"] for r in results if r["error"])
    lat = [r["latency_s"] for r in ok]
    conversations = {r["conversation"] for r in results}
    cost = sum(r["cost_usd"] for r in results)
    over = [r["latency_s"] - r["model_s"] for r in ok if r.get("model_s") is not None]

    def pct(values, qs=(50, 95, 99)):
        return {f"p{q}": None if not values else round(percentile(values, q), 3) for q in qs}

    by_path = {}
    for key in sorted({(r["kind"] if r["kind"] == "approval" else r["path"] or "?") for r in ok}):
        vals = [r["latency_s"] for r in ok if (r["kind"] if r["kind"] == "approval" else r["path"] or "?") == key]
        by_path[key] = {"n": len(vals), **pct(vals, (50, 95))}
    longest = max((r["latency_s"] for r in ok), default=0.0)
    # The held state is full once the longest request has finished and its conversation has outlived the TTL.
    drift = memory_drift(mem, steady_from=longest + float(meta.get("conversation_ttl_s") or 0) + 60,
                         steady_to=meta.get("window_s"))
    late = sorted(r.get("send_late_s", 0.0) for r in results)
    book, policy_file = price_book()
    todo = []
    try:
        rows = minute_rows([{"start_s": r["t_start"], "latency_s": r["latency_s"], "error": bool(r["error"]),
                             "cost_usd": r["cost_usd"], "conversation": r["conversation"]} for r in results])
    except NotImplementedError as e:                 # the starter: say which step the report waits for
        rows, todo = [], [str(e)]
    try:
        alerts = evaluate_alerts(rows, load_rules())
    except NotImplementedError as e:
        alerts, todo = [], todo + [str(e)]
    complete = [r for r in ok if first_cut is None or r["t_start"] < first_cut]
    report = {
        **meta, "requests": len(results), "succeeded": len(ok), "conversations": len(conversations),
        "cut_off": len(cut), "complete_window_s": first_cut,
        "latency_complete_window_s": {"n": len(complete), **pct([r["latency_s"] for r in complete])},
        "error_rate": round(len(results) and (len(results) - len(ok)) / len(results), 5), "errors": dict(errors),
        "latency_s": pct(lat), "ttfe_s": pct([r["ttfe_s"] for r in results if r["ttfe_s"] is not None]),
        "ttft_s": pct([r["ttft_s"] for r in ok if r["ttft_s"] is not None], (50, 95)),
        "service_overhead_s": pct(over), "by_path": by_path,
        "outcomes": dict(collections.Counter(r["outcome"] for r in results)),
        "tokens": {"input": sum(u["input"] for r in results for u in r["usage"]),
                   "output": sum(u["output"] for r in results for u in r["usage"]),
                   "model_calls": sum(len(r["usage"]) for r in results)},
        "cost_usd": round(cost, 6), "cost_per_1000_conversations_usd": round(cost / max(1, len(conversations)) * 1000, 4),
        "prices": {"checked": book.checked, "price_as": book.price_as, "policy_file": shown_path(policy_file)},
        "memory": drift,
        "send_late_s": {**pct(late, (50, 99)), "max": late[-1] if late else None},
        "minutes": rows, "alerts": alerts, "not_written": todo}
    (out / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (out / "report.md").write_text(markdown(report), encoding="utf-8")
    return report


def memory_drift(mem: list[dict[str, Any]], steady_from: float = 60.0, steady_to: float | None = None
                 ) -> dict[str, Any]:
    """RSS after warm-up (median of the 2nd minute) against the end (median of the last minute), the peak, the
    least-squares slope after warm-up, and the same over the steady state: from `steady_from` seconds (once the
    number of requests in flight and of conversations held have stopped growing) to `steady_to` (the end of the
    arrivals). Growth before the steady state is held work, not a leak; growth inside it is what to chase."""
    if len(mem) < 4:
        return {"samples": len(mem)}
    steady = [m for m in mem if steady_from <= m["t"] <= (steady_to or mem[-1]["t"])]
    steady_out = {}
    if len(steady) >= 4:
        sx, sy = [m["t"] for m in steady], [m["rss_mb"] for m in steady]
        smx, smy = sum(sx) / len(sx), sum(sy) / len(sy)
        svar = sum((x - smx) ** 2 for x in sx)
        sslope = sum((x - smx) * (y - smy) for x, y in zip(sx, sy)) / svar if svar else 0.0
        steady_out = {"steady_from_s": round(steady_from), "steady_to_s": round(steady[-1]["t"]),
                      "steady_start_rss_mb": steady[0]["rss_mb"], "steady_end_rss_mb": steady[-1]["rss_mb"],
                      "steady_slope_mb_per_10min": round(sslope * 600, 2)}
    warm = [m for m in mem if 60 <= m["t"] < 120] or mem[:2]
    after = [m for m in mem if m["t"] >= 60] or mem
    end = [m for m in mem if m["t"] >= mem[-1]["t"] - 60]
    med = lambda xs: sorted(xs)[len(xs) // 2]
    xs, ys = [m["t"] for m in after], [m["rss_mb"] for m in after]
    n, mx, my = len(xs), sum(xs) / len(xs), sum(ys) / len(ys)
    var = sum((x - mx) ** 2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / var if var else 0.0
    return {"samples": len(mem), "warm_rss_mb": med([m["rss_mb"] for m in warm]),
            "end_rss_mb": med([m["rss_mb"] for m in end]), "peak_rss_mb": max(m["rss_mb"] for m in mem),
            "drift_mb": round(med([m["rss_mb"] for m in end]) - med([m["rss_mb"] for m in warm]), 1),
            "slope_mb_per_10min": round(slope * 600, 2), "peak_threads": max(m["threads"] for m in mem),
            "peak_fds": max(m["fds"] for m in mem),
            "cpu_percent_median": med([m["cpu_percent"] for m in after]),
            "load_average": [mem[0]["load"], mem[-1]["load"]], "load_max": max(m["load"] for m in mem),
            **({"phoenix_cpu_percent_median": med([m["phoenix_cpu_percent"] for m in after])}
               if "phoenix_cpu_percent" in mem[-1] else {}), **steady_out}


def markdown(r: dict[str, Any]) -> str:
    L, m = r["latency_s"], r["memory"]
    lines = [f"# Soak test: {r.get('backend')} back end, {r.get('rate')} requests/s",
             "",
             f"Window {r.get('window_s')} s of a {r.get('target_minutes')}-minute target "
             f"({r.get('window_s', 0) / 60:.1f} min); {r['requests']} requests, {r['conversations']} conversations; "
             f"errors {r['requests'] - r['succeeded']} ({r['error_rate']:.2%}).",
             "",
             "| Measure | p50 | p95 | p99 |", "|---|---|---|---|",
             f"| latency (s) | {L['p50']} | {L['p95']} | {L['p99']} |",
             f"| time to first event (s) | {r['ttfe_s']['p50']} | {r['ttfe_s']['p95']} | {r['ttfe_s']['p99']} |",
             f"| time to first token (s) | {r['ttft_s']['p50']} | {r['ttft_s']['p95']} | |",
             f"| service overhead: latency minus model time (s) | {r['service_overhead_s']['p50']} | "
             f"{r['service_overhead_s']['p95']} | {r['service_overhead_s']['p99']} |",
             "", "| Path | n | p50 (s) | p95 (s) |", "|---|---|---|---|"]
    lines += [f"| {k} | {v['n']} | {v['p50']} | {v['p95']} |" for k, v in r["by_path"].items()]
    lines += ["", f"Cost at hosted prices (checked {r['prices']['checked']}, {r['prices']['price_as']}): "
                  f"USD {r['cost_usd']:.4f} in all, **USD {r['cost_per_1000_conversations_usd']:.3f} per 1,000 "
                  f"conversations**, from {r['tokens']['model_calls']} recorded model calls "
                  f"({r['tokens']['input']:,} input and {r['tokens']['output']:,} output tokens).",
              "",
              f"Memory (service RSS): {m.get('warm_rss_mb')} MB after warm-up, {m.get('end_rss_mb')} MB at the end, "
              f"peak {m.get('peak_rss_mb')} MB; steady state (from {m.get('steady_from_s')} s, once requests in flight "
              f"and conversations held stopped growing, to {m.get('steady_to_s')} s) {m.get('steady_start_rss_mb')} to "
              f"{m.get('steady_end_rss_mb')} MB, slope {m.get('steady_slope_mb_per_10min')} MB per 10 minutes; "
              f"threads peak {m.get('peak_threads')}, file descriptors peak {m.get('peak_fds')}; load average up to "
              f"{m.get('load_max')}.", "",
              f"Client schedule: requests left on time (p50 {r['send_late_s']['p50']} s late, p99 "
              f"{r['send_late_s']['p99']} s, worst {r['send_late_s']['max']} s); {r.get('cut_off', 0)} still in flight "
              f"when the run stopped waiting were left out; latency of the {r['latency_complete_window_s']['n']} "
              f"requests that started before the first of those: p50 {r['latency_complete_window_s']['p50']} s, "
              f"p95 {r['latency_complete_window_s']['p95']} s, p99 {r['latency_complete_window_s']['p99']} s.",
              "", "Outcomes: " + ", ".join(f"{k} {v}" for k, v in sorted(r["outcomes"].items(), key=str)),
              "", "Alerts over the run's minutes: " + ("; ".join(
                  f"{a['rule']} fired {len(a['fired'])} time(s)" for a in r["alerts"] if a["fired"]) or "none fired"),
              ""]
    return "\n".join(lines)


def print_summary(r: dict[str, Any]) -> None:
    L, m = r["latency_s"], r["memory"]
    print(f"soak: {r.get('backend')} back end, {r.get('rate')} requests/s, window {r.get('window_s', 0) / 60:.1f} of "
          f"{r.get('target_minutes')} min")
    print(f"requests {r['requests']}, conversations {r['conversations']}, errors {r['requests'] - r['succeeded']} "
          f"({r['error_rate']:.2%}) {r['errors'] or ''}".rstrip())
    print(f"latency p50 {L['p50']} s, p95 {L['p95']} s, p99 {L['p99']} s; first event p95 {r['ttfe_s']['p95']} s; "
          f"first token p50 {r['ttft_s']['p50']} s, p95 {r['ttft_s']['p95']} s")
    print(f"service overhead p95 {r['service_overhead_s']['p95']} s; by path: " + ", ".join(
        f"{k} n={v['n']} p95={v['p95']}" for k, v in r["by_path"].items()))
    print(f"cost at hosted prices: USD {r['cost_per_1000_conversations_usd']:.3f} per 1,000 conversations "
          f"(prices checked {r['prices']['checked']})")
    steady = (f"; steady state {m['steady_start_rss_mb']} -> {m['steady_end_rss_mb']} MB, slope "
              f"{m['steady_slope_mb_per_10min']} MB/10 min" if "steady_start_rss_mb" in m else "")
    late = r["send_late_s"]["p99"]
    print(f"memory: {m.get('warm_rss_mb')} -> {m.get('end_rss_mb')} MB, peak {m.get('peak_rss_mb')} MB{steady}; "
          f"client send delay p99 {0 if late is None else round(late, 3)} s")
    fired = [a["rule"] for a in r["alerts"] if a["fired"]]
    print("alerts fired: " + (", ".join(fired) if fired else "none"))
    for step in r.get("not_written", []):
        print(f"not in this report until it is written: {step}")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--minutes", type=float, default=30.0)
    ap.add_argument("--rate", type=float, default=2.0, help="requests per second (fixed, open loop)")
    ap.add_argument("--backend", choices=["replay", "ollama", "hosted"], default="replay")
    ap.add_argument("--url", help="a running service instead of starting one (no memory readings then)")
    ap.add_argument("--key", default=os.environ.get("SOAK_API_KEY", ""), help="API key for --url")
    ap.add_argument("--deadline", type=float, default=150.0, help="the service's deadline in seconds (PRAVAH_DEADLINE_S)")
    ap.add_argument("--max-streams", type=int, default=96)
    ap.add_argument("--phoenix", help="also send spans to this Phoenix, e.g. http://127.0.0.1:6006")
    ap.add_argument("--phoenix-pid", type=int, help="read this process's CPU too (Phoenix on the same machine)")
    ap.add_argument("--record", help="ollama only: record every model call into this file (with --once)")
    ap.add_argument("--once", action="store_true", help="every conversation once, --concurrency at a time")
    ap.add_argument("--concurrency", type=int, default=2)
    ap.add_argument("--max-minutes", type=float, default=25.0, help="--once: stop starting conversations after this")
    ap.add_argument("--replay-speed", type=float, default=1.0,
                    help="replay: 1 is the recorded timing (the soak test); verify.sh compresses it 20 times")
    ap.add_argument("--conversation-ttl", type=float, default=300.0,
                    help="seconds a conversation's state is kept after its last turn (PRAVAH_CONVERSATION_TTL_S)")
    ap.add_argument("--stop-after", type=float, default=0.0,
                    help="minutes after the first arrival to stop waiting for requests still in flight (0: wait)")
    ap.add_argument("--mix", default=str(MIX))
    ap.add_argument("--out", default=str(LAB / "out" / "soak"))
    ap.add_argument("--report-only", action="store_true", help="write the report from --out's requests.jsonl")
    args = ap.parse_args(argv)
    out = Path(args.out).resolve()                 # the service resolves relative paths against the lab folder
    if args.report_only:
        meta = json.loads((out / "meta.json").read_text()) if (out / "meta.json").exists() else {}
        print_summary(summarise(out, meta))
        return 0
    if out.exists():
        for name in ("requests.jsonl", "memory.jsonl", "spans.jsonl", "report.json", "report.md", "service.log"):
            (out / name).unlink(missing_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    version, scripts = load_mix(Path(args.mix))
    key = args.key or secrets.token_urlsafe(24)
    proc, sampler = None, None
    url = args.url
    if not url:
        print(f"starting the service ({args.backend} back end) ...", flush=True)
        t = time.monotonic()
        proc, url = start_service(args, key, out)
        print(f"service ready after {time.monotonic() - t:.1f} s at {url}", flush=True)
    meta = {"backend": args.backend, "rate": args.rate, "target_minutes": args.minutes, "mix": version,
            "deadline_s": args.deadline, "max_streams": args.max_streams, "once": args.once,
            "replay_speed": args.replay_speed, "conversation_ttl_s": args.conversation_ttl,
            "started": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "machine": machine()}
    book, policy_file = price_book()
    tiers = ", ".join(f"{tier} tier as {route}" for tier, route in book.price_as.items())
    print(f"priced as the service prices: {shown_path(policy_file)} ({tiers}; prices checked {book.checked})",
          flush=True)
    soak = Soak(url, key, out, args.rate, args.minutes, args.deadline + 30, scripts, args.once, args.concurrency,
                args.max_minutes, args.stop_after * 60)

    async def go():
        nonlocal sampler
        if proc is not None:
            sampler = asyncio.create_task(sample_memory(proc.pid, out, other=args.phoenix_pid))
        try:
            return await soak.run(book)
        finally:
            if sampler:
                sampler.cancel()

    try:
        times = asyncio.run(go())
    finally:
        soak.file.close()
        if proc is not None:
            proc.send_signal(signal.SIGTERM)
            try:
                proc.wait(timeout=20)
            except subprocess.TimeoutExpired:
                proc.kill()
    meta.update(times, unsent_followups=soak.unsent_followups, cut_off=len(soak.cut_off))
    (out / "meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    report = summarise(out, meta)
    print_summary(report)
    return 0


def machine() -> str:
    try:
        cpu = next(line.split(":", 1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines()
                   if line.startswith("model name"))
    except (OSError, StopIteration):
        import platform
        cpu = platform.processor() or platform.machine()
    return f"{cpu}, {os.cpu_count()} logical CPUs"


if __name__ == "__main__":
    sys.exit(main())
