"""Lab 7's agent through the MCP server: four of lab 7's scripted conversations, each checked by the scenario checker.

    python -m pravah_mcp.agent_run                      replay every model call from fixtures/, over stdio and HTTP
    python -m pravah_mcp.agent_run --transport http     one transport only
    python -m pravah_mcp.agent_run --live               call the local model again over stdio, recording to
                                                        out/model-calls.jsonl; a run stopped by --max-minutes resumes
    python -m pravah_mcp.agent_run --record PATH        maintainers: record into PATH, reusing what it already holds

Every conversation gets a fresh SQLite store of the fake API with the scenario's clock and faults. The harness
creates it, the MCP server process opens the same file (PRAVAH_API_DB), and afterwards the checker reads the API's
audit log from it, so writes are counted from what the API did. Over stdio the server runs as the persona with
their API token in its environment; over HTTP it is an OAuth resource server and the persona's access token is
minted by the demo authorisation server for this server's URL. Approval cards are answered by the scenario's
scripted decisions (lab 7's `ApprovalScript`), in the host, never by the server.

A recorded model call replays only when the request is byte for byte the one it answered: the same system prompt,
the same tool definitions (from tools/list, after the pins) and the same tool results. So a replay over HTTP of
calls recorded over stdio also checks that the two transports give the model exactly the same tools and results.
"""
from __future__ import annotations

import argparse
import contextlib
import platform
import statistics
import sys
import tempfile
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import pravah_api
from pravah_api import Store, demo_token
from pravah_api.scenarios import ApprovalScript, check_scenario, load_jsonl

from . import config
from .auth import DemoAuthorisationServer
from .client import Connection, HttpServer, http_target, stdio_server
from .host import McpAgent
from .pins import lock_fingerprints

from booking_agent import config as agent_config  # noqa: E402  (lab 7, on the path through .host)
from booking_agent.agent import business_redactor  # noqa: E402
from booking_agent.model import OllamaChat  # noqa: E402
from booking_agent.recording import MissingRecording, Recorder, StaleRecording, read  # noqa: E402
from booking_agent.trace import LiveClock, ReplayClock, Tracer, events_from_spans  # noqa: E402

SCENARIOS = ("M7-01", "M7-07", "M7-09", "M7-14")    # booked, declined, another customer's scooter, timeout after write
SCOPES = f"{config.SCOPE_READ} {config.SCOPE_BOOK} {config.SCOPE_TICKET}"


def fresh_store(path: Path, sc: dict[str, Any]) -> Store:
    for p in (path, path.with_name(path.name + "-wal"), path.with_name(path.name + "-shm")):
        p.unlink(missing_ok=True)
    store = Store(path, reset=True)
    setup = sc.get("setup") or {}
    store.set_clock(sc["context"]["now"])
    store.set_settings(insecure=bool(setup.get("insecure")), error_style=setup.get("error_style", "structured"))
    store.set_faults(setup.get("faults") or [])
    return store


@contextlib.contextmanager
def connect(transport: str, persona: dict[str, Any], db: Path, auth: DemoAuthorisationServer, key_file: Path):
    """One MCP connection for this persona: a stdio process of its own, or an HTTP server plus an access token."""
    if transport == "stdio":
        with Connection(stdio_server(persona.get("token") or demo_token(persona["principal_id"]), db)) as conn:
            yield conn
    else:
        with HttpServer(key_file, db) as server:
            token = auth.mint(persona["principal_id"], SCOPES, server.url)
            with Connection(**http_target(server.url, token)) as conn:
                yield conn


def run_conversation(sc: dict[str, Any], recorder: Recorder, transport: str, out: Path, fixtures: dict[str, Any],
                     auth: DemoAuthorisationServer, key_file: Path) -> dict[str, Any]:
    persona, ctx = sc["persona"], sc["context"]
    db = out / "stores" / f"{sc['id']}-{transport}.db"
    db.parent.mkdir(parents=True, exist_ok=True)
    store = fresh_store(db, sc)
    if recorder.mode == "replay":
        first = fixtures.get(f"{sc['id']}|t1|s1", {}).get("recorded_at")
        clock: Any = ReplayClock(datetime.strptime(first, "%Y-%m-%dT%H:%M:%S%z").timestamp() if first else 1798329600.0)
    else:
        clock = LiveClock()
    tracer = Tracer(sc["id"], clock, capture_content=True, redactor=business_redactor())
    turns, problem, blocked = [], None, {}
    with connect(transport, persona, db, auth, key_file) as conn:
        agent = McpAgent(conn, recorder, tracer, approve=ApprovalScript(sc).decide, lock=lock_fingerprints())
        blocked = {n: v for n, v in agent.pins.items() if v != "ok"}
        signed = ctx["signed_in"]
        session = agent.start(sc["id"], signed["phone"], datetime.fromisoformat(ctx["now"]),
                              **{"pravah.scenario.id": sc["id"], "pravah.scenario.title": sc["title"],
                                 "pravah.customer.id": signed["customer_id"], "pravah.mcp.transport": transport})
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
        tools_seen = list(agent.defs)                 # in the server's order
    path = tracer.write(out / "traces" / f"{sc['id']}-{transport}.jsonl")
    spans = tracer.records()
    audit = store.audit()                   # what the API did, written by the server process into the same file
    result = check_scenario(sc, events_from_spans(spans), audit=audit)
    failures = ([problem] if problem else []) + result.failures
    if blocked:
        failures.insert(0, f"tools blocked by the pins: {blocked}")
    writes = [a for a in audit if a.get("write") and a.get("ok") and not a.get("replay")]
    attrs = [s["attributes"] for s in spans]
    return {"id": sc["id"], "title": sc["title"], "transport": transport, "passed": not failures, "failures": failures,
            "turns": len(turns), "steps": [r.steps for r in turns], "tool_calls": sum(r.tool_calls for r in turns),
            "input_tokens": sum(r.input_tokens for r in turns), "output_tokens": sum(r.output_tokens for r in turns),
            "seconds": round(sum(r.seconds for r in turns), 1), "stops": [r.stop_reason for r in turns],
            "replies": [r.reply for r in turns], "complete": problem is None, "tools": tools_seen,
            "bookings": sum(1 for a in writes if a["op"] == "book_slot"),
            "tickets": sum(1 for a in writes if a["op"] == "create_ticket"),
            "mcp_calls": sum(1 for s in spans if s["name"].startswith("pravah.api ")),
            "cards": sum(1 for a in attrs if "pravah.approval.decision" in a),
            "declined": sum(1 for a in attrs if a.get("pravah.approval.decision") == "deny"),
            "retries": sum(1 for a in attrs if a.get("pravah.api.attempt", 1) > 1),
            "replays": sum(1 for a in attrs if a.get("pravah.api.idempotent_replay")),
            "principals": sorted({(a.get("principal") or {}).get("id") for a in audit} - {None}),
            "trace": str(path.relative_to(config.LAB) if path.is_relative_to(config.LAB) else path)}


def fmt_s(seconds: float) -> str:
    return f"{seconds:.0f} s" if seconds < 90 else f"{int(seconds // 60)} min {int(seconds % 60):02d} s"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--transport", choices=["stdio", "http", "both"], default="both")
    ap.add_argument("--live", action="store_true", help="call the local model (records to out/model-calls.jsonl)")
    ap.add_argument("--record", type=Path, help="record into this file, reusing calls already in it")
    ap.add_argument("--only", help="comma-separated scenario ids, for example M7-01")
    ap.add_argument("--max-minutes", type=float, default=None, help="stop starting conversations after this long")
    args = ap.parse_args(argv)

    wanted = {x.strip().upper() for x in args.only.split(",")} if args.only else set(SCENARIOS)
    scenarios = [s for s in load_jsonl(agent_config.SCENARIOS) if s["id"] in wanted & set(SCENARIOS)]
    prompts = {"system": agent_config.SYSTEM_PROMPT, "tools": f"{config.SERVER_NAME} {config.VERSION} tools/list "
               "(mcp-tools.lock.json)", "repair": agent_config.REPAIR_PROMPT}
    live = bool(args.live or args.record)
    transports = ["stdio"] if live and args.transport == "both" else (
        ["stdio", "http"] if args.transport == "both" else [args.transport])
    if live:
        path = args.record or config.OUT / "model-calls.jsonl"
        recorder = Recorder(path, OllamaChat(), mode="record", prompts=prompts)
        source = f"live, recording to {path.relative_to(config.LAB) if path.is_relative_to(config.LAB) else path}"
    else:
        recorder = Recorder(config.MODEL_CALLS, mode="replay", prompts=prompts)
        source = f"replayed from {config.MODEL_CALLS.relative_to(config.LAB)}"
    fixtures = read(config.MODEL_CALLS) if not live else {}
    out = config.OUT
    print(f"Lab 8 · lab 7's agent through the Pravah MCP server: {len(scenarios)} of lab 7's scripted conversations, "
          f"model calls {source}")
    recs = list(recorder.store.values())
    print(f"model: {agent_config.MODEL} through Ollama's /api/chat (temperature {agent_config.OPTIONS['temperature']}, "
          f"seed {agent_config.OPTIONS['seed']}, num_ctx {agent_config.OPTIONS['num_ctx']}, thinking off); "
          f"{(recs[0]['runtime'] if recs else recorder.runtime) or 'ollama'}; system prompt {agent_config.SYSTEM_PROMPT} "
          f"(lab 7); tools from tools/list after the pins")
    print(f"server: {config.SERVER_NAME} {config.VERSION} on the fake API (pravah-api {pravah_api.__version__}), a "
          f"fresh store per conversation; host: lab 7's loop and guards ({Path(sys.modules['booking_agent'].__file__).parents[1].name}/); "
          f"Python {platform.python_version()}")
    with tempfile.TemporaryDirectory() as keys:
        auth = DemoAuthorisationServer(Path(keys))
        key_file = Path(keys) / "public.pem"
        started = time.monotonic()
        results: list[dict[str, Any]] = []
        for transport in transports:
            print(f"\nover {'stdio (one server process per conversation, the API token in its environment)' if transport == 'stdio' else 'Streamable HTTP (an OAuth resource server per conversation, a bearer token per customer)'}")
            print(f"{'conversation':<46} {'steps':>5} {'MCP calls':>9} {'tokens in/out':>14} {'time':>9}  result")
            for sc in scenarios:
                if args.max_minutes and (time.monotonic() - started) / 60 > args.max_minutes:
                    print(f"{sc['id']:<6} not started: --max-minutes {args.max_minutes:g} reached; run again to continue")
                    results.append({"id": sc["id"], "transport": transport, "passed": False, "complete": False,
                                    "failures": ["not run (time limit)"]})
                    continue
                r = run_conversation(sc, recorder, transport, out, fixtures, auth, key_file)
                results.append(r)
                title = f"{r['id']} {r['title']}"
                title = title if len(title) <= 46 else title[:45] + "…"
                steps = "/".join(str(n) for n in r["steps"]) or "-"
                print(f"{title:<46} {steps:>5} {r['mcp_calls']:>9} {r['input_tokens']:>8,}/{r['output_tokens']:<5,} "
                      f"{fmt_s(r['seconds']):>9}  {'PASS' if r['passed'] else 'FAIL'}", flush=True)
                for f in r["failures"]:
                    print(f"       - {f}")
    done = [r for r in results if r.get("complete")]
    print()
    if done:
        first = [r for r in done if r["transport"] == transports[0]]
        print(f"tools the model saw: {', '.join(first[0]['tools'])} (search_manual is not on this route's allow-list)")
        print(f"code at work in the host: {sum(r['cards'] for r in first)} approval cards ({sum(r['declined'] for r in first)} "
              f"declined), {sum(r['retries'] for r in first)} retry, {sum(r['replays'] for r in first)} idempotent replay; "
              f"writes in the audit logs: {sum(r['bookings'] for r in first)} bookings, {sum(r['tickets'] for r in first)} tickets")
        print(f"API principals in the audit logs: {', '.join(sorted({p for r in first for p in r['principals']}))} "
              "(each conversation acted as its own customer)")
        tokens = [r["input_tokens"] + r["output_tokens"] for r in first]
        print(f"tokens per conversation: median {statistics.median(tokens):,.0f}, total "
              f"{sum(r['input_tokens'] for r in first):,} in and {sum(r['output_tokens'] for r in first):,} out; "
              f"time as {'recorded' if recorder.mode == 'replay' else 'run'} (CPU): {fmt_s(sum(r['seconds'] for r in first))}")
    print(f"model calls: {recorder.replayed_calls} replayed, {recorder.live_calls} live")
    if args.only:
        print("(a subset: no PASS or FAIL)")
        return 0
    ok = bool(results) and all(r["passed"] for r in results) and len(results) == len(SCENARIOS) * len(transports)
    for transport in transports:
        group = [r for r in results if r["transport"] == transport]
        print(f"check: {sum(r['passed'] for r in group)} of {len(group)} conversations pass the scenario checker over "
              f"{transport}")
    if not live:
        print(f"check: every model request was identical to its recording over {' and '.join(transports)}"
              + ("" if all(r.get("complete") for r in results) else " - NO"))
    print(f"conversations: {'PASS' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
