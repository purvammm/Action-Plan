"""Run M9-27, M9-30 and your regression scenario before and after the fix, and compare.

    python -m checkpoint.run before                  the agent at the failing commit (checkpoint/broken), replayed
    python -m checkpoint.run after                   your starter/ (misses need --live)
    python -m checkpoint.run after --pkg solution    the reference fix, replayed
    python -m checkpoint.run after --live            make the model calls your fix needs through Ollama (resumable)
    python -m checkpoint.run compare                 out/comparison.md: the before-and-after table

Each run writes out/<run>/<scenario>.events.jsonl (the scenario format), .spans.jsonl (the trace viewer) and
.audit.json (the API's audit log), and out/<run>/report.json. Before and after use the same scenarios (the regression
scenario is read from the package given with --pkg), the same model and settings, and one run each: at temperature 0
with a fixed seed, a repeat replays the same replies.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

from . import env
from .harness import load_agent, run_conversation, scenarios, write_run
from .model import Calls

COLUMNS = ("result", "model calls", "find_slots", "failed calls", "tickets", "bookings", "stop")


def run(kind: str, pkg: str, live: bool = False, record: Path | None = None, only: set[str] | None = None,
        max_minutes: float | None = None, quiet: bool = False) -> dict[str, Any]:
    agent_pkg = "broken" if kind == "before" else pkg
    agent = load_agent(agent_pkg)
    calls = Calls(live=live, record=record)
    calls.build = "rehearsal build (checkpoint/broken)" if kind == "before" else f"{pkg}/"
    out_dir = env.OUT / ("before" if kind == "before" else f"after-{pkg}")
    label = "before: the rehearsal build" if kind == "before" else f"after: {pkg}/"
    items = [s for s in scenarios(pkg) if not only or s["id"] in only]
    if not quiet:
        print(f"{label} on {', '.join(s['id'] for s in items)}; model {env.MODEL} (temperature 0, seed 7, "
              f"thinking off) through Ollama's /api/chat; calls {'live where not recorded' if live else 'replayed'}")
    started, results = time.monotonic(), []
    for sc in items:
        if max_minutes and (time.monotonic() - started) / 60 > max_minutes:
            print(f"  {sc['id']}: not started (--max-minutes {max_minutes:g}); run again to continue")
            continue
        r = run_conversation(sc, agent, calls)
        write_run(r, out_dir, label)
        results.append(r)
        if not quiet:
            print(f"  {r['id']:<7} {'PASS' if r['passed'] else 'FAIL'}  {r['model_calls']:>2} model calls, "
                  f"{r['find_slots']} find_slots, {r['failed_tool_calls']} failed tool calls, {r['tickets']} tickets, "
                  f"{r['bookings']} bookings, stop {r['stops'][-1] if r['stops'] else '-'}", flush=True)
            for f in r["failures"]:
                print(f"           - {f}")
    report = {"run": kind, "package": agent_pkg, "regression_from": pkg, "model": env.MODEL, "options": env.OPTIONS,
              "runaway_cap": env.RUNAWAY_CAP, "runs_per_scenario": 1,
              "results": [{k: v for k, v in r.items() if k not in ("events", "audit")} for r in results]}
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    if not quiet:
        where = out_dir.relative_to(env.LAB) if out_dir.is_relative_to(env.LAB) else out_dir
        print(f"  model calls: {calls.replayed} replayed, {calls.live_calls} live; written to {where}/")
    return report


def row(r: dict[str, Any] | None) -> list[str]:
    if r is None:
        return ["not run"] + [""] * (len(COLUMNS) - 1)
    return ["PASS" if r["passed"] else "FAIL", f"{r['model_calls']} (max {r['max_model_calls_in_a_turn']} in a turn)",
            str(r["find_slots"]), str(r["failed_tool_calls"]), str(r["tickets"]), str(r["bookings"]),
            ", ".join(r["stops"])]


def compare(pkg: str) -> str:
    paths = {k: env.OUT / d / "report.json" for k, d in (("before", "before"), ("after", f"after-{pkg}"))}
    missing = [str(p.relative_to(env.LAB)) for p in paths.values() if not p.exists()]
    if missing:
        raise SystemExit(f"{' and '.join(missing)} missing: run `python -m checkpoint.run before --pkg {pkg}` and "
                         f"`python -m checkpoint.run after --pkg {pkg}` first")
    before, after = (json.loads(p.read_text(encoding="utf-8")) for p in paths.values())
    b = {r["id"]: r for r in before["results"]}
    a = {r["id"]: r for r in after["results"]}
    ids = list(dict.fromkeys([*b, *a]))
    lines = [f"# Before and after: {', '.join(ids)}", "",
             f"Model {before['model']} for both (temperature {before['options']['temperature']}, seed "
             f"{before['options']['seed']}), {before['runs_per_scenario']} run per scenario and side, the same fake API "
             f"world per scenario. Before: the rehearsal build (checkpoint/broken). After: {pkg}/. The harness ends a "
             f"turn at {before['runaway_cap']} model calls.", "",
             "| Scenario | Side | " + " | ".join(COLUMNS) + " |", "|---|---|" + "---|" * len(COLUMNS)]
    for i in ids:
        for side, data in (("before", b.get(i)), ("after", a.get(i))):
            lines.append(f"| {i} | {side} | " + " | ".join(row(data)) + " |")
    lines += ["", "Failures:"]
    for side, data in (("before", b), ("after", a)):
        for i in ids:
            for f in (data.get(i) or {}).get("failures", []):
                lines.append(f"- {i} {side}: {f}")
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("what", choices=("before", "after", "compare"))
    ap.add_argument("--pkg", choices=env.PACKAGES, default="starter", help="your starter/ (default) or solution/")
    ap.add_argument("--live", action="store_true", help="call the model through Ollama for requests not recorded")
    ap.add_argument("--record", type=Path, help="maintainers: record live calls into this file")
    ap.add_argument("--only", help="comma-separated scenario ids")
    ap.add_argument("--max-minutes", type=float, default=None, help="stop starting scenarios after this long")
    a = ap.parse_args(argv)
    if a.what == "compare":
        text = compare(a.pkg)
        (env.OUT / "comparison.md").write_text(text, encoding="utf-8")
        print(text)
        return 0
    only = {x.strip() for x in a.only.split(",")} if a.only else None
    report = run(a.what, a.pkg, live=bool(a.live or a.record), record=a.record, only=only, max_minutes=a.max_minutes)
    return 0 if all(r["passed"] for r in report["results"]) else 1


if __name__ == "__main__":
    sys.exit(main())
