"""Run the 30 scripted conversations through the team graph, write one trace per conversation, check each one.

    python -m pravah_graph.run                     replay every model call from fixtures/model-calls.jsonl (offline)
    python -m pravah_graph.run --live              call the local model again, recording to out/model-calls.jsonl;
                                                   a run stopped by --max-minutes resumes where it stopped
    python -m pravah_graph.run --only M9-12,M9-30  some conversations only (no PASS or FAIL)
    python -m pravah_graph.run --sqlite            checkpoints in out/checkpoints.db instead of Postgres
    python -m pravah_graph.run --record PATH       maintainers: record into PATH, reusing what it already holds

Every conversation gets a fresh SQLite store of the fake API with the scenario's clock, faults and error style,
its own MCP server process acting as the persona, and a fresh thread in the checkpointer. Approval cards are
answered by the scenario's scripted decisions (UI events, never chat text). M9-10, M9-11 and M9-12 run each graph
run in a separate process and kill one with SIGKILL at the scripted point. The checker is
`pravah_api.scenarios.check_scenario`, fed with the events rebuilt from the trace and the API's audit log.
"""
from __future__ import annotations

import argparse
import json
import platform
import statistics
import sys
import time
from pathlib import Path
from typing import Any

from . import config, deps  # noqa: F401
from .app import Harness, open_checkpointer, run_conversation
from .llm import Recorder, live_client, read
from .manual import ManualIndex, QueryVectors
from .tracing import events_from_spans

import pravah_api  # noqa: E402
from pravah_api.scenarios import check_scenario, load_jsonl  # noqa: E402

PROMPTS = {"supervisor": config.SUPERVISOR_PROMPT, "booking": config.BOOKING_PROMPT,
           "manual": config.ANSWER_PROMPT}


def summarise(sc: dict[str, Any], r: dict[str, Any]) -> dict[str, Any]:
    spans, audit = r["spans"], r["audit"]
    events = events_from_spans(spans)
    result = check_scenario(sc, events, audit=audit)
    failures = ([r["problem"]] if r["problem"] else []) + result.failures
    attrs = [s["attributes"] for s in spans]
    chats = [a for a in attrs if a.get("gen_ai.operation.name") == "chat"]
    per_turn = {}
    for a in chats:
        per_turn[a["pravah.turn"]] = per_turn.get(a["pravah.turn"], 0) + 1
    by_agent: dict[str, int] = {}
    for a in chats:
        by_agent[a["pravah.agent"]] = by_agent.get(a["pravah.agent"], 0) + 1
    writes = [a for a in audit if a.get("write") and a.get("ok") and not a.get("replay")]
    routes = [a["pravah.route.to"] for a in attrs if "pravah.route.to" in a]
    return {"id": sc["id"], "title": sc["title"], "tags": sc.get("tags", []), "passed": not failures,
            "failures": failures, "complete": r["problem"] is None, "turns": len(r["turns"]),
            "steps": [per_turn.get(t.turn, 0) for t in r["turns"]], "model_calls": by_agent,
            "mcp_calls": sum(1 for s in spans if s["name"].startswith("pravah.api ")),
            "input_tokens": sum(a.get("gen_ai.usage.input_tokens", 0) for a in chats),
            "output_tokens": sum(a.get("gen_ai.usage.output_tokens", 0) for a in chats),
            "seconds": round(sum(a.get("pravah.latency_ms", 0) for a in chats) / 1000, 1),
            "routes": routes, "replies": [t.reply for t in r["turns"]],
            "processes": [p for t in r["turns"] for p in t.processes],
            "kills": sum(1 for s in spans if s["name"] == "pravah.crash"),
            "killed_spans": sum(1 for s in spans if s["attributes"].get("error.type") == "process_killed"
                                and s["name"] != "pravah.crash"),
            "cards": sum(1 for s in spans if s["name"].startswith("pravah.approval ")),
            "declined": sum(1 for a in attrs if a.get("pravah.approval.decision") == "deny"),
            "retries": sum(1 for a in attrs if a.get("pravah.api.attempt", 1) > 1),
            "replays": sum(1 for a in attrs if a.get("pravah.api.idempotent_replay")),
            "repairs": sum(1 for s in spans if s["name"] == "pravah.reply_check"),
            "handovers": sum(1 for a in attrs if a.get("pravah.stop_reason") not in (None, "final_answer")
                             and a.get("gen_ai.agent.name") == config.BOOKING),
            "bookings": sum(1 for a in writes if a["op"] == "book_slot"),
            "cancellations": sum(1 for a in writes if a["op"] == "cancel_booking"),
            "tickets": sum(1 for a in writes if a["op"] == "create_ticket"), "spans": len(spans),
            "trace": f"out/traces/{sc['id']}.jsonl"}


def fmt_s(seconds: float) -> str:
    return f"{seconds:.0f} s" if seconds < 90 else f"{int(seconds // 60)} min {int(seconds % 60):02d} s"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--live", action="store_true", help="call the local model (records to out/model-calls.jsonl)")
    ap.add_argument("--record", type=Path, help="record into this file, reusing calls already in it")
    ap.add_argument("--only", help="comma-separated conversation ids, for example M9-01,M9-12")
    ap.add_argument("--max-minutes", type=float, default=None, help="stop starting conversations after this long")
    ap.add_argument("--sqlite", action="store_true", help="checkpoints in a SQLite file instead of Postgres")
    args = ap.parse_args(argv)

    scenarios = load_jsonl(config.SCENARIOS)
    if args.only:
        wanted = {x.strip().upper() for x in args.only.split(",") if x.strip()}
        scenarios = [s for s in scenarios if s["id"].upper() in wanted]
    live = bool(args.live or args.record)
    if live:
        path = args.record or config.OUT / "model-calls.jsonl"
        recorder = Recorder(path, live_client(), mode="record", prompts=PROMPTS)
        source = f"live, recording to {path.relative_to(config.LAB) if path.is_relative_to(config.LAB) else path}"
    else:
        path = config.MODEL_CALLS
        recorder = Recorder(path, mode="replay", prompts=PROMPTS)
        source = f"replayed from {path.relative_to(config.LAB)}"
    kind = "sqlite" if args.sqlite else "postgres"
    pkg = config.PKG_DIR.name
    print(f"Lab 9 · Pravah agent on LangGraph ({pkg}/): {len(scenarios)} scripted conversations, model calls {source}")
    recs = list(recorder.store.values())
    runtime = recs[0]["runtime"] if recs else recorder.runtime
    import langgraph
    from importlib.metadata import version
    print(f"model: {config.MODEL} for every agent through Ollama's native /api/chat (temperature 0, seed 7, "
          f"thinking off); {runtime or 'ollama'}; prompts {config.SUPERVISOR_PROMPT}, {config.BOOKING_PROMPT}, "
          f"{config.ANSWER_PROMPT}")
    print(f"graph: LangGraph {version('langgraph')}, checkpointer {kind} "
          f"({'langgraph-checkpoint-postgres ' + version('langgraph-checkpoint-postgres') if kind == 'postgres' else 'langgraph-checkpoint-sqlite ' + version('langgraph-checkpoint-sqlite')}), "
          f"durability sync; tools: {config.SERVER_NAME} {config.SERVER_VERSION} over MCP stdio (mcp "
          f"{version('mcp')}); API: pravah-api {pravah_api.__version__}; Python {platform.python_version()}")
    print(f"budgets per turn: booking agent {config.MAX_BOOKING_STEPS} model calls, {config.MAX_TOOL_CALLS} MCP "
          f"calls, {config.MAX_TOKENS:,} tokens; supervisor 1 call; recursion limit {config.RECURSION_LIMIT} as a fuse")
    print()
    del langgraph
    out = config.OUT
    try:
        cm = open_checkpointer(kind)
        saver = cm.__enter__()
    except Exception as exc:                       # noqa: BLE001  (no Postgres: say how to start one)
        print(f"cannot open the {kind} checkpointer: {type(exc).__name__}: {str(exc).splitlines()[0][:200]}")
        print("start Postgres with `docker compose up -d` (compose.yaml) and check DATABASE_URL, or run with --sqlite")
        print("FAIL")
        return 1
    index = ManualIndex.load()
    vectors = QueryVectors(live=live, record=bool(args.record))
    h = Harness(recorder=recorder, checkpointer=saver, checkpointer_kind=kind, out=out, index=index, vectors=vectors,
                fixtures=read(config.MODEL_CALLS) if not live else {}, record_path=path)
    print(f"{'conversation':<46} {'turns':>5} {'calls':>6} {'MCP':>4} {'tokens in/out':>14} {'time':>9}  result")
    started = time.monotonic()
    results = []
    try:
        for sc in scenarios:
            if args.max_minutes and (time.monotonic() - started) / 60 > args.max_minutes:
                print(f"{sc['id']:<6} not started: --max-minutes {args.max_minutes:g} reached; run again to continue")
                results.append({"id": sc["id"], "title": sc["title"], "tags": sc.get("tags", []), "passed": False,
                                "failures": ["not run (time limit)"], "complete": False})
                continue
            r = summarise(sc, run_conversation(sc, h))
            results.append(r)
            title = f"{r['id']} {r['title']}"
            title = title if len(title) <= 46 else title[:45] + "…"
            steps = "/".join(str(n) for n in r["steps"]) or "-"
            print(f"{title:<46} {r['turns']:>5} {steps:>6} {r['mcp_calls']:>4} "
                  f"{r['input_tokens']:>8,}/{r['output_tokens']:<5,} {fmt_s(r['seconds']):>9}  "
                  f"{'PASS' if r['passed'] else 'FAIL'}", flush=True)
            for f in r["failures"]:
                print(f"       - {f}")
    finally:
        cm.__exit__(None, None, None)
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps({"package": pkg, "source": source, "model": config.MODEL,
                                                 "checkpointer": kind, "results": results}, ensure_ascii=False,
                                                indent=1), encoding="utf-8")
    done = [r for r in results if r.get("complete")]
    passed = [r for r in results if r["passed"]]
    print()
    if done:
        def tally(tag: str) -> str:
            group = [r for r in results if tag in r["tags"]]
            return f"{sum(r['passed'] for r in group)} of {len(group)}"
        print(f"passed: {len(passed)} of {len(results)} (routing {tally('routing')}, approvals granted "
              f"{tally('approval-granted')}, denied {tally('approval-denied')}, crash and resume "
              f"{tally('crash-resume')}, double-booking traps {tally('double-booking-trap')}, tool errors "
              f"{tally('tool-error')})")
        steps = [n for r in done for n in r["steps"]]
        calls: dict[str, int] = {}
        for r in done:
            for k, v in r["model_calls"].items():
                calls[k] = calls.get(k, 0) + v
        print(f"model calls per customer turn: median {statistics.median(steps):g}, max {max(steps)} (all agents; "
              f"the scenarios allow 12); by agent: " + ", ".join(f"{k} {v}" for k, v in sorted(calls.items())))
        tokens = [r["input_tokens"] + r["output_tokens"] for r in done]
        print(f"tokens per conversation: median {statistics.median(tokens):,.0f}, max {max(tokens):,}; total "
              f"{sum(r['input_tokens'] for r in done):,} in and {sum(r['output_tokens'] for r in done):,} out")
        secs = [r["seconds"] for r in done]
        label = "as recorded" if recorder.mode == "replay" else "this run"
        print(f"model time per conversation ({label}, CPU): median {fmt_s(statistics.median(secs))}, max "
              f"{fmt_s(max(secs))}; total {fmt_s(sum(secs))}")
        g = {k: sum(r[k] for r in done) for k in ("cards", "declined", "retries", "replays", "repairs", "handovers",
                                                  "bookings", "cancellations", "tickets", "kills", "killed_spans",
                                                  "spans", "mcp_calls")}
        print(f"writes in the audit logs: {g['bookings']} bookings, {g['cancellations']} cancellations, "
              f"{g['tickets']} tickets; {g['cards']} approval cards ({g['declined']} declined)")
        print(f"code at work: {g['retries']} retries, {g['replays']} idempotent replays, {g['repairs']} repair turns, "
              f"{g['handovers']} hand-overs; {g['kills']} processes killed with SIGKILL, {g['killed_spans']} spans "
              f"closed as process_killed")
        print(f"traces: {len(done)} files in out/traces/, {g['spans']} spans, {g['mcp_calls']} MCP calls; content "
              "captured, customer phone numbers and e-mail addresses redacted")
    print(f"model calls: {recorder.replayed_calls} replayed in this process, {recorder.live_calls} live "
          "(worker processes replay their own)")
    print()
    if args.only:
        print("(a subset: no PASS or FAIL)")
        return 0
    complete = all(r.get("complete") for r in results)
    print(f"check: {len(passed)} of {len(results)} conversations pass the scenario checker")
    print(f"check: every conversation ran to its last turn{'' if complete else ' - NO'}"
          + (" with recorded model calls" if recorder.mode == "replay" else ""))
    crashed = [r for r in results if "crash-resume" in r["tags"]]
    resumed = [r for r in crashed if r["passed"] and r.get("kills", 0) >= 1 and r.get("bookings") == 1]
    print(f"check: {len(resumed)} of {len(crashed)} killed processes resumed from their {kind} checkpoint with "
          f"exactly one booking ({', '.join(r['id'] for r in resumed) or 'none'}; points: "
          f"{', '.join(sc.get('crash', {}).get('point', '?') for sc in scenarios if 'crash-resume' in sc.get('tags', []))})")
    ok = complete and len(passed) == len(results) == 30 and len(resumed) == len(crashed) == 3
    print(f"conversations: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
