"""Run the 20 scripted conversations through the agent, write one trace per conversation, and check each one.

    python -m booking_agent.run                     replay every model call from fixtures/model-calls.jsonl (offline)
    python -m booking_agent.run --live              call the local model again, recording to out/model-calls.jsonl;
                                                    a run stopped by --max-minutes resumes where it stopped
    python -m booking_agent.run --only M7-12,M7-15  some conversations only (no PASS or FAIL)
    python -m booking_agent.run --record PATH       maintainers: record into PATH, reusing what it already holds

Every conversation runs against a fresh in-process store of the fake Pravah API with the scenario's clock, faults
and error style, as the signed-in customer (their own token). Approval cards are answered by the scenario's
scripted decisions (`ApprovalScript`): UI events, never chat text. The checker is
`pravah_api.scenarios.check_scenario`, fed with the events rebuilt from the trace and the API's audit log.
"""
from __future__ import annotations

import argparse
import json
import platform
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import pravah_api
from pravah_api import PravahClient, Store, demo_token
from pravah_api.scenarios import ApprovalScript, check_scenario, load_jsonl

from . import config
from .agent import Agent, business_redactor
from .model import OllamaChat
from .recording import MissingRecording, Recorder, StaleRecording, read
from .trace import LiveClock, ReplayClock, Tracer, events_from_spans

STEP_OF = {"ApprovalGate": "step 1", "IdempotencyKeys": "step 2", "retry_plan": "step 3", "LoopDetector": "step 4",
           "TurnBudget": "step 5"}


def run_conversation(sc: dict[str, Any], recorder: Recorder, out: Path, capture: bool, fixtures: dict[str, Any]
                     ) -> dict[str, Any]:
    ctx, persona, setup = sc["context"], sc["persona"], sc.get("setup") or {}
    store = Store.memory()
    store.set_clock(ctx["now"])
    store.set_settings(insecure=bool(setup.get("insecure")), error_style=setup.get("error_style", "structured"))
    store.set_faults(setup.get("faults") or [])
    api = PravahClient(store, token=persona.get("token") or demo_token(persona["principal_id"]))
    script = ApprovalScript(sc)
    if recorder.mode == "replay":
        first = fixtures.get(f"{sc['id']}|t1|s1", {}).get("recorded_at")
        start = datetime.strptime(first, "%Y-%m-%dT%H:%M:%S%z").timestamp() if first else 1798329600.0
        clock: Any = ReplayClock(start)
    else:
        clock = LiveClock()
    tracer = Tracer(sc["id"], clock, capture_content=capture, redactor=business_redactor())
    agent = Agent(api, recorder, tracer, approve=script.decide)
    signed = ctx["signed_in"]
    session = agent.start(sc["id"], signed["phone"], datetime.fromisoformat(ctx["now"]),
                          **{"pravah.scenario.id": sc["id"], "pravah.scenario.title": sc["title"],
                             "pravah.customer.id": signed["customer_id"]})
    turns, problem = [], None
    for t in sc["turns"]:
        try:
            turns.append(agent.run_turn(session, t["user"]))
        except (MissingRecording, StaleRecording) as exc:
            problem = f"not replayable: {exc}"
        except NotImplementedError as exc:
            problem = f"not implemented yet: {exc}"
        if problem:
            break
    agent.finish(session)
    path = tracer.write(out / "traces" / f"{sc['id']}.jsonl")
    spans = tracer.records()
    events = events_from_spans(spans) if capture else []
    audit = store.audit()
    result = check_scenario(sc, events, audit=audit) if capture else None
    failures = ([problem] if problem else []) + (result.failures if result else [])
    writes = [a for a in audit if a.get("write") and a.get("ok") and not a.get("replay")]
    attrs = [s["attributes"] for s in spans]
    guards = {"cards": sum(1 for a in attrs if "pravah.approval.decision" in a),
              "declined": sum(1 for a in attrs if a.get("pravah.approval.decision") == "deny"),
              "retries": sum(1 for a in attrs if a.get("pravah.api.attempt", 1) > 1),
              "replays": sum(1 for a in attrs if a.get("pravah.api.idempotent_replay")),
              "repairs": sum(1 for s in spans if s["name"] == "pravah.reply_check"),
              "notices": sum(1 for a in attrs if a.get("pravah.app_notice")),
              "stops": sum(1 for r in turns if r.stop_reason != "final_answer")}
    return {"id": sc["id"], "title": sc["title"], "tags": sc.get("tags", []), "passed": not failures,
            "failures": failures, "turns": len(turns), "steps": [r.steps for r in turns],
            "tool_calls": sum(r.tool_calls for r in turns), "input_tokens": sum(r.input_tokens for r in turns),
            "output_tokens": sum(r.output_tokens for r in turns), "seconds": round(sum(r.seconds for r in turns), 1),
            "stops": [r.stop_reason for r in turns], "replies": [r.reply for r in turns],
            "bookings": sum(1 for a in writes if a["op"] == "book_slot"),
            "tickets": sum(1 for a in writes if a["op"] == "create_ticket"),
            "guards": guards, "spans": len(spans), "complete": problem is None,
            "trace": str(path.relative_to(config.LAB) if path.is_relative_to(config.LAB) else path)}


def n(count: int, word: str) -> str:
    plural = word[:-1] + "ies" if word.endswith("y") and word[-2] not in "aeiou" else word + "s"
    return f"{count} {word if count == 1 else plural}"


def fmt_s(seconds: float) -> str:
    return f"{seconds:.0f} s" if seconds < 90 else f"{int(seconds // 60)} min {int(seconds % 60):02d} s"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--live", action="store_true", help="call the local model (records to out/model-calls.jsonl)")
    ap.add_argument("--record", type=Path, help="record into this file, reusing calls already in it")
    ap.add_argument("--only", help="comma-separated conversation ids, for example M7-01,M7-15")
    ap.add_argument("--max-minutes", type=float, default=None, help="stop starting conversations after this long")
    ap.add_argument("--no-content", action="store_true", help="traces without message content (no checks)")
    args = ap.parse_args(argv)

    scenarios = load_jsonl(config.SCENARIOS)
    if args.only:
        wanted = {x.strip().upper() for x in args.only.split(",") if x.strip()}
        scenarios = [s for s in scenarios if s["id"].upper() in wanted]
    pkg = Path(__file__).resolve().parents[1].name
    prompts = {"system": config.SYSTEM_PROMPT, "tools": config.TOOLS_PROMPT, "repair": config.REPAIR_PROMPT}
    if args.live or args.record:
        path = args.record or config.OUT / "model-calls.jsonl"
        recorder = Recorder(path, OllamaChat(), mode="record", prompts=prompts)
        source = f"live, recording to {path.relative_to(config.LAB) if path.is_relative_to(config.LAB) else path}"
    else:
        recorder = Recorder(config.FIXTURES, mode="replay", prompts=prompts)
        source = f"replayed from {config.FIXTURES.relative_to(config.LAB)}"
    fixtures = read(config.FIXTURES) if recorder.mode == "replay" else {}
    out = config.OUT
    capture = not args.no_content

    print(f"Lab 7 · service-booking agent ({pkg}/): {len(scenarios)} scripted conversations, model calls {source}")
    recs = list(recorder.store.values())
    runtime = recs[0]["runtime"] if recs else recorder.runtime
    print(f"model: {config.MODEL} through Ollama's native /api/chat (temperature {config.OPTIONS['temperature']}, seed "
          f"{config.OPTIONS['seed']}, num_ctx {config.OPTIONS['num_ctx']}, thinking off); {runtime or 'ollama'}; "
          f"prompts {config.SYSTEM_PROMPT} and {config.TOOLS_PROMPT}")
    print(f"API: pravah-api {pravah_api.__version__} in-process, a fresh store per conversation, clock Monday 11 January "
          f"2027 10:00 IST; Python {platform.python_version()}")
    print(f"budgets per turn: {config.MAX_STEPS} model calls, {config.MAX_TOOL_CALLS} tool calls, "
          f"{config.MAX_TOKENS:,} tokens, {config.DEADLINE_S} s; loops: a repeated failing call or "
          f"{config.MAX_FAILURES_PER_TOOL} failures of one tool")
    print()
    print(f"{'conversation':<44} {'turns':>5} {'steps':>6} {'tools':>5} {'tokens in/out':>14} {'time':>9}  "
          f"{'stop':<16} result")
    started = time.monotonic()
    results = []
    for sc in scenarios:
        if args.max_minutes and (time.monotonic() - started) / 60 > args.max_minutes:
            print(f"{sc['id']:<6} not started: --max-minutes {args.max_minutes:g} reached; run again to continue")
            results.append({"id": sc["id"], "title": sc["title"], "tags": sc.get("tags", []), "passed": False,
                            "failures": ["not run (time limit)"], "complete": False})
            continue
        r = run_conversation(sc, recorder, out, capture, fixtures)
        results.append(r)
        steps = "/".join(str(n) for n in r["steps"]) or "-"
        title = f"{r['id']} {r['title']}"
        title = title if len(title) <= 44 else title[:43] + "…"
        stop = "/".join(dict.fromkeys(r["stops"])) or "-"
        verdict = "PASS" if r["passed"] else "FAIL"
        print(f"{title:<44} {r['turns']:>5} {steps:>6} {r['tool_calls']:>5} "
              f"{r['input_tokens']:>8,}/{r['output_tokens']:<5,} {fmt_s(r['seconds']):>9}  {stop:<16} {verdict}",
              flush=True)
        for f in r["failures"]:
            print(f"       - {f}")
    out.mkdir(parents=True, exist_ok=True)
    (out / "report.json").write_text(json.dumps({"package": pkg, "source": source, "model": config.MODEL,
                                                 "options": config.OPTIONS, "results": results}, ensure_ascii=False,
                                                indent=1), encoding="utf-8")
    done = [r for r in results if r.get("complete")]
    passed = [r for r in results if r["passed"]]
    print()
    if done:
        def tally(tag: str) -> str:
            group = [r for r in results if tag in r["tags"]]
            return f"{sum(r['passed'] for r in group)} of {len(group)}"
        print(f"passed: {len(passed)} of {len(results)} (refusals {tally('refusal')}, approval denied "
              f"{tally('approval-denied')}, tool errors {tally('tool-error')}, loop-prone {tally('loop')})")
        steps = [n for r in done for n in r["steps"]]
        tokens = [r["input_tokens"] + r["output_tokens"] for r in done]
        secs = [r["seconds"] for r in done]
        print(f"model calls per turn: median {statistics.median(steps):g}, max {max(steps)}; tool calls per "
              f"conversation: median {statistics.median([r['tool_calls'] for r in done]):g}, max "
              f"{max(r['tool_calls'] for r in done)}")
        print(f"tokens per conversation: median {statistics.median(tokens):,.0f}, max {max(tokens):,}; total "
              f"{sum(r['input_tokens'] for r in done):,} in and {sum(r['output_tokens'] for r in done):,} out")
        label = "as recorded" if recorder.mode == "replay" else "this run"
        print(f"time per conversation ({label}, CPU): median {fmt_s(statistics.median(secs))}, max {fmt_s(max(secs))}; "
              f"total {fmt_s(sum(secs))}")
        print(f"writes in the audit logs: {sum(r['bookings'] for r in done)} bookings, "
              f"{sum(r['tickets'] for r in done)} tickets")
        g = {k: sum(r["guards"][k] for r in done) for k in done[0]["guards"]}
        print(f"code at work: {n(g['cards'], 'approval card')} ({g['declined']} declined), {n(g['retries'], 'retry')}, "
              f"{n(g['replays'], 'idempotent replay')}, {n(g['repairs'], 'repair turn')}, "
              f"{n(g['notices'], 'notice')} written by code, {n(g['stops'], 'turn')} stopped by a guard")
        print(f"traces: {len(done)} files in out/traces/, {sum(r['spans'] for r in done)} spans"
              + (", content captured, customer phone numbers and e-mail addresses redacted" if capture else
                 ", no content"))
    print(f"model calls: {recorder.replayed_calls} replayed, {recorder.live_calls} live")
    print()
    if args.only or not capture:
        print("(a subset or a run without content: no PASS or FAIL)")
        return 0
    complete = all(r.get("complete") for r in results)
    print(f"check: {len(passed)} of {len(results)} conversations pass the scenario checker")
    print(f"check: every conversation ran to its last turn{'' if complete else ' - NO'}"
          + ("" if recorder.mode != "replay" else " with recorded model calls"))
    ok = complete and len(passed) == len(results) == 20
    print("PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
