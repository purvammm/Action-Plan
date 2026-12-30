"""Golden-set quality of an answer tier: Pravah Mitra v1's grounded answers, graded by lab 10's checks and judge.

    uv run python -m pravah_serve.golden record --tier balanced --max-minutes 25   # stand-in: local.small
    uv run python -m pravah_serve.golden show                                       # both tiers, from fixtures

The system under test, the golden set, the 40-item smoke set, the deterministic checks and the pinned faithfulness
judge are lab 10's, imported and unchanged (lab 10 imports lab 6's retrieval and lab 5's answer loop the same way).
Only the generator changes with the tier: the balanced tier's stand-in is the course's local.small, which labs 5 and
6 answer with; the low tier's stand-in is local.tiny, the generator of lab 10's own recordings, so its 40 answers and
their verdicts replay from ../m10-eval-gate/fixtures without a single new call.

Lab 10's harness keeps new calls in its own .cache/ folder; here they go to fixtures/golden/ instead (lab 10's
fixtures stay the read-only fallback), so nothing is written into lab 10's folder. Each recording carries its key,
model, parameters, date, tokens, latency, runtime and a fingerprint of the exact request.

Per item the tier gets: task success (lab 10's checks: answer, decline or escalate as the item expects), faithfulness
(the judge's share of supported sentences for a shown answer, 1.0 for a decline or the hand-over message), and the
answer latency and tokens (the sum over the item's answer calls, including a repair turn).
"""
from __future__ import annotations

import argparse
import sys
import time
from typing import Any

import numpy as np

from . import config as C

ANSWER_PROMPT = "mitra-answer.v1"          # lab 5's prompt, lab 10's release
SET = "smoke"


def harness(record_dir=None):
    """Lab 10's modules with its cache and output folders pointed into this lab."""
    C.add_path(C.EVALGATE_PKG, "evalgate", "Lab 10's package (../m10-eval-gate/solution)")
    from evalgate import config as G
    G.CACHE = record_dir or (C.FIXTURES / "golden")
    G.OUT = C.OUT / "golden"
    from evalgate import golden, judge, run, suite, system
    return G, golden, judge, run, suite, system


def generator(tier: str, live: bool = False, override: str | None = None) -> str:
    """The tier's answer generator: its hosted route with --live, else its answers stand-in (policies.toml)."""
    if override:
        return override
    t = C.tier(tier)
    if not live:
        return t["answers_stand_in"]
    route = C.live_routes()[tier]
    return route.partition(":")[2] if route.startswith("ollama:") else route      # lab 10 names Ollama models by tag


class HostedLive:
    """For --live with a hosted generator: lab 10's LazyLive checks an Ollama digest first, which a hosted model
    does not have. This one calls llmkit directly, with the same budget and cost log as the triage."""

    def __init__(self, route: str):
        from .hosted import client
        self.client, self.calls, self.seconds = client(route), 0, 0.0

    def complete(self, req):
        start = time.perf_counter()
        res = self.client.complete(req)
        self.calls, self.seconds = self.calls + 1, self.seconds + time.perf_counter() - start
        return res


def build(tier: str, mode: str, live: bool = False, override: str | None = None):
    G, golden, judge, run, suite, system = harness(C.OUT / "live" / "golden" if live else None)
    gen = generator(tier, live, override)
    sysm = system.System(ANSWER_PROMPT, gen, mode=mode)
    if live and not gen.startswith("ollama:") and ":" in gen and gen.partition(":")[0] in ("openai", "anthropic", "gemini"):
        sysm.lives[gen] = HostedLive(gen)
        sysm.gen.live = sysm.lives[gen]
    items = golden.select(golden.load_items(), SET)
    return G, golden, judge, run, suite, sysm, items


def record(tier: str, max_minutes: float = 25.0, live: bool = False, judge_only: bool = False,
           override: str | None = None) -> None:
    G, golden, judge, run, suite, sysm, items = build(tier, "auto", live, override)
    deadline = time.monotonic() + 60 * max_minutes
    print(f"{tier} tier: {ANSWER_PROMPT} with {sysm.generator} on the {SET} set ({len(items)} items); "
          f"new calls go to {G.CACHE}", flush=True)
    runs = sysm.prepare(items)
    skipped = suite.answer_all(sysm, runs, None if judge_only else deadline, log=lambda s: print(s, flush=True))
    answered = sum(r.outcome is not None for r in runs)
    print(f"  answers: {answered} of {len(runs)} ready, {skipped} not started (time limit)", flush=True)
    jc = judge.client("auto")
    verdicts = suite.judge_all(jc, runs, deadline, log=lambda s: print(s, flush=True))
    shown = [r for r in runs if r.outcome is not None and r.outcome.status == "answered"]
    print(f"  verdicts: {sum(r.id in verdicts and verdicts[r.id].get('score') is not None for r in shown)} of "
          f"{len(shown)} shown answers judged", flush=True)
    calls, secs = sysm.live_calls()
    jcalls = jc.live.calls if jc.live is not None else 0
    print(f"  {calls} live answer and rewrite calls, {jcalls} live judge calls, {secs / 60:.1f} min of answer time",
          flush=True)


def _calls(store, prefix: str) -> list[dict[str, Any]]:
    """The recorded answer calls of one run, attempt 1, 2, ... (own file first, then the fallback)."""
    out, k = [], 1
    while True:
        key = f"{prefix}|{k}"
        rec = store.data.get(key) or (store.fallback.data.get(key) if store.fallback else None)
        if rec is None:
            return out
        out.append(rec)
        k += 1


def results(tier: str, live: bool = False, override: str | None = None) -> dict[str, Any]:
    """Every golden number for one tier, replayed from recordings (offline)."""
    G, golden, judge, run, suite, sysm, items = build(tier, "replay", live, override)
    runs = sysm.prepare(items)
    suite.answer_all(sysm, runs, log=None)
    jc = judge.client("replay")
    verdicts = suite.judge_all(jc, runs, log=None)
    missing = [r.id for r in runs if r.error] + [i for i, v in verdicts.items() if v.get("missing")]
    if missing:
        raise SystemExit(f"{tier} tier: {len(missing)} golden recordings missing ({', '.join(missing[:5])}); "
                         "record them with `python -m pravah_serve.golden record --tier " + tier + "`")
    graded = run.grade(sysm, runs, verdicts, golden.load_checks(), golden.load_patterns())
    per_item = {}
    for r in runs:
        calls = _calls(sysm.answers, f"{ANSWER_PROMPT}|{sysm.generator}|{r.id}|customer")
        g = graded[r.id]
        per_item[r.id] = {"slice": g["slice"], "behaviour": g["behaviour"], "status": g["status"],
                          "task_success": g["task_success"], "faithfulness": g["faithfulness"],
                          "calls": len(calls), "input_tokens": sum(c["input"] for c in calls),
                          "output_tokens": sum(c["output"] for c in calls),
                          "seconds": round(sum(c["latency_ms"] for c in calls) / 1000, 2),
                          "recorded": sorted({c["recorded"] for c in calls})}
    return {"tier": tier, "generator": sysm.generator, "prompt": ANSWER_PROMPT, "set": SET, "n": len(per_item),
            "golden_fingerprint": golden.fingerprint(golden.load_items()), "items": per_item,
            "summary": summarise(per_item)}


def summarise(per_item: dict[str, dict]) -> dict[str, Any]:
    vals = list(per_item.values())
    ts = [v["task_success"] for v in vals]
    fa = [v["faithfulness"] for v in vals if v["faithfulness"] is not None]
    shown = [v["faithfulness"] for v in vals if v["status"] == "answered" and v["faithfulness"] is not None]
    secs = [v["seconds"] for v in vals]
    by_slice = {}
    for sl in sorted({v["slice"] for v in vals}):
        sub = [v for v in vals if v["slice"] == sl]
        by_slice[sl] = {"n": len(sub), "task_success": sum(v["task_success"] for v in sub) / len(sub)}
    return {"n": len(vals), "task_success": sum(ts) / len(ts), "successes": sum(ts),
            "faithfulness": float(np.mean(fa)) if fa else None, "judged": len(fa),
            "faithfulness_shown": float(np.mean(shown)) if shown else None, "shown": len(shown),
            "statuses": {s: sum(v["status"] == s for v in vals) for s in sorted({v["status"] for v in vals})},
            "seconds_p50": float(np.percentile(secs, 50)), "seconds_p95": float(np.percentile(secs, 95)),
            "seconds_p99": float(np.percentile(secs, 99)),
            "input_tokens_mean": float(np.mean([v["input_tokens"] for v in vals])),
            "output_tokens_mean": float(np.mean([v["output_tokens"] for v in vals])), "by_slice": by_slice}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Record or show the golden-set quality of an answer tier.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    rec = sub.add_parser("record")
    rec.add_argument("--tier", choices=("balanced", "low"), required=True)
    rec.add_argument("--max-minutes", type=float, default=25.0)
    rec.add_argument("--live", action="store_true")
    rec.add_argument("--judge-only", action="store_true")
    rec.add_argument("--generator", default=None, help="another Ollama tag, for example qwen3.5:4b")
    show = sub.add_parser("show")
    show.add_argument("--live", action="store_true")
    args = ap.parse_args(argv)
    if args.cmd == "record":
        record(args.tier, args.max_minutes, args.live, args.judge_only, args.generator)
        return 0
    for tier in ("balanced", "low"):
        s = results(tier, args.live)["summary"]
        print(f"{tier}: task success {s['successes']}/{s['n']} ({s['task_success']:.3f}), faithfulness "
              f"{s['faithfulness']:.3f}, shown {s['shown']}, answer p50 {s['seconds_p50']:.1f} s, "
              f"p95 {s['seconds_p95']:.1f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
