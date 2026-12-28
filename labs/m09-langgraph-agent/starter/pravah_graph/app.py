"""The app around the graph: one scripted conversation, its approval cards, its kills and resumes, its trace.

What the app owns and the graph does not: the customer's session (their token opens their own MCP server), the
approval card (a UI event answered from the scenario's script, never chat text), the thread id, the processes, and
the conversation's root and turn spans. One graph run is `app.invoke(...)` with `durability="sync"`, so every
checkpoint is committed before the next step starts (lesson 9.3).

Conversations with a `crash` (M9-10, M9-11, M9-12) run each graph run in its own process (`worker.py`) and the app
kills one of them for real with SIGKILL at the scripted point: while the card waits (the customer then answers an
hour later), after the approval but before `book_slot` runs, or after `book_slot` has written but before its node
returned. A new process then resumes the
thread from its Postgres checkpoint, with the customer's decision or with `invoke(None)`.
"""
from __future__ import annotations

import json
import os
import signal
import subprocess
import sys
import time
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator

from langchain_core.messages import HumanMessage
from langgraph.types import Command

from . import config, deps  # noqa: F401
from .llm import Model
from .mcp_tools import BookingTools, Connection, stdio_server
from .session import Session
from .tracing import LiveClock, ReplayClock, Tracer, write_trace

from booking_agent.agent import business_redactor  # noqa: E402  (lab 7)
from pravah_api import Store, demo_token  # noqa: E402

RUN_CONFIG = {"recursion_limit": config.RECURSION_LIMIT}
APPROVAL_WAIT_MIN = 60          # M9-10: the card is answered an hour after it was shown, by a new process


# ================================================================================================ checkpointers
def open_checkpointer(kind: str, path: Path | None = None):
    """A context manager yielding a saver: "postgres" (DATABASE_URL, tables created once) or "sqlite" (a file)."""
    if kind == "postgres":
        from contextlib import contextmanager

        from langgraph.checkpoint.postgres import PostgresSaver

        @contextmanager
        def pg():
            with PostgresSaver.from_conn_string(config.DATABASE_URL) as saver:
                saver.setup()
                yield saver
        return pg()
    if kind == "sqlite":
        import sqlite3
        from contextlib import contextmanager

        from langgraph.checkpoint.sqlite import SqliteSaver

        @contextmanager
        def lite():
            target = path or config.OUT / "checkpoints.db"
            target.parent.mkdir(parents=True, exist_ok=True)
            conn = sqlite3.connect(str(target), check_same_thread=False)
            try:
                yield SqliteSaver(conn)
            finally:
                conn.close()
        return lite()
    if kind == "memory":
        from contextlib import nullcontext

        from langgraph.checkpoint.memory import InMemorySaver
        return nullcontext(InMemorySaver())
    raise ValueError(f"unknown checkpointer {kind!r}")


def fresh_store(path: Path, sc: dict[str, Any]) -> Store:
    """A new SQLite file of the fake API with the scenario's clock, settings and faults (lab 8's harness)."""
    for p in (path, path.with_name(path.name + "-wal"), path.with_name(path.name + "-shm")):
        p.unlink(missing_ok=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    store = Store(path, reset=True)
    setup = sc.get("setup") or {}
    store.set_clock(sc["context"]["now"])
    store.set_settings(insecure=bool(setup.get("insecure")), error_style=setup.get("error_style", "structured"))
    store.set_faults(setup.get("faults") or [])
    return store


def thread_of(sc: dict[str, Any]) -> str:
    return f"conv-{sc['id']}-{sc['persona']['principal_id']}"


def token_of(sc: dict[str, Any]) -> str:
    return sc["persona"].get("token") or demo_token(sc["persona"]["principal_id"])


# ================================================================================================ one graph run
def graph_run(app: Any, value: Any, session: Session, thread: str, turn_span: Any, kind: str):
    """One `invoke`, as a `pravah.run` span in this process: what it resumed from and where it stopped."""
    cfg = {"configurable": {"thread_id": thread}, **RUN_CONFIG}
    before = app.get_state(cfg)
    span = session.tracer.start(f"pravah.run {kind}", "INTERNAL", turn_span, {
        "pravah.run.kind": kind, "pravah.turn": turn_span.attributes.get("pravah.turn"), "pravah.thread.id": thread,
        "pravah.process": session.tracer.process, "pravah.process.pid": os.getpid(),
        "pravah.durability": "sync", "pravah.checkpoint.before": (before.config or {}).get("configurable", {}).get(
            "checkpoint_id"), "pravah.checkpoint.next_before": list(before.next)})
    session.spans["run"] = span
    try:
        out = app.invoke(value, cfg, context=session, durability="sync", version="v2")
    except BaseException as exc:
        span.error(type(exc).__name__, str(exc)[:300]).finish()
        raise
    after = app.get_state(cfg)
    span.set(pravah__checkpoint__after=(after.config or {}).get("configurable", {}).get("checkpoint_id"),
             pravah__checkpoint__next_after=list(after.next), pravah__interrupts=len(out.interrupts))
    span.ok().finish()
    return out


def show_card(session: Session, turn_span: Any, card: dict[str, Any], shown_at: float, script: Any,
              turn: int) -> str:
    """The app's approval card: logged as a span from the moment it was shown to the customer's decision."""
    decision = "approve" if script.decide(turn, card["tool"], dict(card["args"])) == "approve" else "deny"
    span = session.tracer.start(f"pravah.approval {card['tool']}", "INTERNAL", turn_span, {
        "gen_ai.tool.name": card["tool"], "gen_ai.tool.call.id": card["call_id"], "pravah.turn": turn,
        "pravah.approval.source": "app", "pravah.approval.decision": decision})
    span.start = shown_at
    span.record("pravah.approval.args", card["args"]).record("pravah.approval.card", card.get("title", ""))
    span.ok().finish()
    return decision


# ================================================================================================ a conversation
@dataclass
class Turn:
    turn: int
    reply: str
    processes: list[str] = field(default_factory=list)
    problem: str | None = None


def model_client(recorder: Any, clock: Any) -> Model:
    return Model(recorder, clock)


@dataclass
class Harness:
    """Settings shared by every conversation of a run."""
    recorder: Any
    checkpointer: Any
    checkpointer_kind: str
    out: Path
    index: Any
    vectors: Any
    fixtures: dict[str, Any]
    record_path: Path | None = None        # where workers record (record mode), else the fixtures they replay
    key_mode: str = "durable"              # kill-and-resume control only: "fresh" makes uuid4() keys


def clock_for(h: Harness, sid: str) -> Any:
    if h.recorder.mode == "replay":
        first = next((r["recorded_at"] for k, r in h.fixtures.items() if k.startswith(f"{sid}|t1|")), None)
        start = datetime.strptime(first, "%Y-%m-%dT%H:%M:%S%z").timestamp() if first else 1798329600.0
        return ReplayClock(start)
    return LiveClock()


def journal_end(journal: Path) -> float | None:
    """The latest time any process wrote to the journal (the virtual clock continues from it after a worker)."""
    latest = None
    for line in journal.read_text(encoding="utf-8").splitlines():
        rec = json.loads(line)
        span = rec.get("end") or rec.get("start")
        if span:
            t = datetime.fromisoformat(span["end_time"].replace("Z", "+00:00")).timestamp()
            latest = t if latest is None else max(latest, t)
        elif "crash" in rec:
            latest = rec["crash"]["time"] if latest is None else max(latest, rec["crash"]["time"])
    return latest


def sync_clock(clock: Any, t: float | None) -> None:
    if t is not None and isinstance(clock, ReplayClock):
        clock.offset += max(0.0, t - clock.now())


def run_conversation(sc: dict[str, Any], h: Harness) -> dict[str, Any]:
    from pravah_api.scenarios import ApprovalScript

    from .graph import build

    sid, persona, ctx = sc["id"], sc["persona"], sc["context"]
    db = h.out / "stores" / f"{sid}.db"
    store = fresh_store(db, sc)
    journal = h.out / "traces" / f".{sid}.journal.jsonl"
    journal.unlink(missing_ok=True)
    clock = clock_for(h, sid)
    tracer = Tracer(sid, clock, journal, process="app", redactor=business_redactor())
    thread = thread_of(sc)
    h.checkpointer.delete_thread(thread)
    root = tracer.start(f"pravah.conversation {sid}", "INTERNAL", None, {
        "gen_ai.conversation.id": thread, "gen_ai.agent.name": config.AGENT_NAME, "pravah.scenario.id": sid,
        "pravah.scenario.title": sc["title"], "pravah.customer.id": ctx["signed_in"]["customer_id"],
        "pravah.checkpointer": h.checkpointer_kind, "pravah.graph": "supervisor, manual_expert, booking_agent",
        "pravah.replayed": h.recorder.mode == "replay", "pravah.prompts": [config.SUPERVISOR_PROMPT,
                                                                          config.BOOKING_PROMPT, config.ANSWER_PROMPT]})
    script = ApprovalScript(sc)
    turns: list[Turn] = []
    problem = None
    with Connection(stdio_server(token_of(sc), db)) as mcp:
        tools = BookingTools(mcp)
        root.set(pravah__mcp__server=tools.server, pravah__mcp__tools=sorted(tools.defs),
                 pravah__mcp__blocked=json.dumps(tools.blocked))
        session = Session(conversation_id=sid, customer_id=ctx["signed_in"]["customer_id"],
                          now=datetime.fromisoformat(ctx["now"]), model=model_client(h.recorder, clock),
                          tracer=tracer, clock=clock, tools=tools, index=h.index, vectors=h.vectors)
        app = build(h.checkpointer)
        for n, t in enumerate(sc["turns"], 1):
            turn_span = root.child(f"invoke_agent {config.AGENT_NAME}", gen_ai__operation__name="invoke_agent",
                                   gen_ai__agent__name=config.AGENT_NAME, gen_ai__conversation__id=thread,
                                   gen_ai__request__model=config.MODEL, pravah__turn=n)
            turn_span.record("pravah.user_message", t["user"])
            crash = sc.get("crash") if (sc.get("crash") or {}).get("turn") == n else None
            try:
                if crash:
                    result = crash_turn(sc, h, n, t["user"], script, tracer, turn_span, thread, db, crash, clock)
                else:
                    result = in_process_turn(app, session, n, t["user"], script, turn_span, thread)
            except Exception as exc:        # a stale or missing recording, a step left for you, a broken run
                result = Turn(n, "", problem=f"{type(exc).__name__}: {exc}")
            turns.append(result)
            finish_turn(turn_span, journal, n, result)
            if result.problem:
                problem = result.problem
                break
    root.attr("pravah.turns", len(turns))
    (root.ok() if problem is None else root.error("incomplete", problem[:200])).finish()
    spans = write_trace(journal, h.out / "traces" / f"{sid}.jsonl")
    journal.unlink(missing_ok=True)
    audit = store.audit()
    store.close()
    return {"id": sid, "turns": turns, "spans": spans, "audit": audit, "problem": problem, "thread": thread}


def finish_turn(turn_span: Any, journal: Path, n: int, result: Turn) -> None:
    """Usage sums and the stop over every model call of the turn, from every process that worked on it."""
    chats, stops = [], []
    for line in journal.read_text(encoding="utf-8").splitlines():
        rec = json.loads(line)
        span = rec.get("end")
        if not span or span["attributes"].get("pravah.turn") != n:
            continue
        if span["attributes"].get("gen_ai.operation.name") == "chat":
            chats.append(span["attributes"])
        if span["name"] == f"invoke_agent {config.BOOKING}" and span["attributes"].get("pravah.stop_reason"):
            stops.append(span["attributes"]["pravah.stop_reason"])
    turn_span.set(gen_ai__usage__input_tokens=sum(a.get("gen_ai.usage.input_tokens", 0) for a in chats),
                  gen_ai__usage__output_tokens=sum(a.get("gen_ai.usage.output_tokens", 0) for a in chats),
                  pravah__model_calls=len(chats), pravah__stop_reason=stops[-1] if stops else "final_answer",
                  pravah__processes=result.processes or ["app"])
    turn_span.record("pravah.reply", result.reply)
    (turn_span.ok() if not result.problem else turn_span.error("incomplete", result.problem[:200])).finish()


def in_process_turn(app: Any, session: Session, n: int, text: str, script: Any, turn_span: Any,
                    thread: str) -> Turn:
    value: Any = {"messages": [HumanMessage(text)], "turn": n}
    kind = "start"
    while True:
        out = graph_run(app, value, session, thread, turn_span, kind)
        if not out.interrupts:
            return Turn(n, out.value.get("reply", ""), ["app"])
        shown = session.clock.now()
        decision = show_card(session, turn_span, out.interrupts[0].value, shown, script, n)
        value, kind = Command(resume={"decision": decision}), "resume"


# ================================================================================================ kills and resumes
@dataclass
class WorkerResult:
    process: str
    events: list[dict[str, Any]]
    killed_at: str | None = None
    returncode: int | None = None
    stderr: str = ""

    def last(self, kind: str) -> dict[str, Any] | None:
        return next((e for e in reversed(self.events) if e.get("event") == kind), None)


def worker(h: Harness, sc: dict[str, Any], process: str, action: str, *, tracer: Tracer, turn: int, thread: str,
           db: Path, turn_span: Any, clock: Any, message: str | None = None, decision: str | None = None,
           crash_at: str | None = None) -> WorkerResult:
    """Run one graph run in a new process; kill it with SIGKILL when it reports the scripted crash point."""
    args = {"scenario": sc["id"], "process": process, "action": action, "turn": turn, "thread": thread,
            "db": str(db), "journal": str(tracer.journal), "turn_span": turn_span.span_id, "message": message,
            "decision": decision, "crash_at": crash_at, "checkpointer": h.checkpointer_kind,
            "checkpoint_path": str(h.out / "checkpoints.db"), "mode": h.recorder.mode,
            "fixtures": str(h.record_path or config.MODEL_CALLS), "clock": clock.now(),
            "replay": isinstance(clock, ReplayClock), "key_mode": h.key_mode, "vectors_live": h.vectors.live,
            "vectors_record": h.vectors.record}
    proc = subprocess.Popen([sys.executable, "-m", "pravah_graph.worker", json.dumps(args)], cwd=str(config.PKG_DIR),
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
                            env={**os.environ, "PYTHONPATH": str(config.PKG_DIR)})
    result = WorkerResult(process, [])
    assert proc.stdout is not None
    for line in proc.stdout:
        if not line.startswith("{"):
            continue
        event = json.loads(line)
        result.events.append(event)
        if event.get("event") == "crash_point":
            proc.send_signal(signal.SIGKILL)                  # for real: no clean-up, no last checkpoint
            proc.wait()
            sync_clock(clock, journal_end(tracer.journal))
            tracer.crash(process, event["point"], proc.pid, turn_span)
            result.killed_at = event["point"]
            break
    result.returncode = proc.wait()
    result.stderr = proc.stderr.read() if proc.stderr else ""
    sync_clock(clock, journal_end(tracer.journal))
    if result.returncode not in (0, -signal.SIGKILL):
        raise RuntimeError(f"worker {process} ({action}) failed: {result.stderr.strip()[-1500:]}")
    return result


def crash_turn(sc: dict[str, Any], h: Harness, n: int, text: str, script: Any, tracer: Tracer, turn_span: Any,
               thread: str, db: Path, crash: dict[str, Any], clock: Any) -> Turn:
    """A turn whose graph runs each get a process, one of them killed at the scenario's crash point:

    - awaiting_approval: p1 starts the turn and shows the card; the app kills p1 while the card waits; an hour
      later (the API's clock moves on 60 minutes) p2 resumes the thread with the customer's decision;
    - before_tool and after_write: p1 starts the turn and shows the card; p2 resumes it with the decision and is
      killed just before book_slot runs, or just after it wrote and before its node returned; p3 resumes the
      thread from its last checkpoint with invoke(None).
    """
    point, ran = crash["point"], []
    app_session = Session(sc["id"], sc["context"]["signed_in"]["customer_id"],
                          datetime.fromisoformat(sc["context"]["now"]), model=None, tracer=tracer, clock=clock)

    def run(action: str, **extra: Any) -> WorkerResult:
        r = worker(h, sc, f"p{len(ran) + 1}", action, tracer=tracer, turn=n, thread=thread, db=db,
                   turn_span=turn_span, clock=clock, **extra)
        ran.append(r.process)
        return r

    def card(r: WorkerResult) -> dict[str, Any] | None:
        ev = r.last("interrupt")
        return ev["card"] if ev and not r.last("done") else None

    def decide(r: WorkerResult) -> str:
        ev = r.last("interrupt")
        return show_card(app_session, turn_span, ev["card"], ev.get("time", clock.now()), script, n)

    r = run("start", message=text, crash_at="awaiting_approval" if point == "awaiting_approval" else None)
    if card(r) is None:
        done = r.last("done")
        return Turn(n, done["reply"] if done else "", ran,
                    problem=None if done else f"p1 ended without a reply or a card: {r.stderr[-500:]}")
    if point == "awaiting_approval":             # no process holds the thread while the customer rides for an hour
        api = Store(db)
        api.advance_clock(APPROVAL_WAIT_MIN)
        api.close()
        if isinstance(clock, ReplayClock):
            clock.offset += APPROVAL_WAIT_MIN * 60
    decision = decide(r)
    if point == "awaiting_approval":
        r = run("resume", decision=decision)
    else:
        r = run("resume", decision=decision, crash_at=point)
        if r.killed_at:
            r = run("recover")
    while card(r) is not None:
        r = run("resume", decision=decide(r))
    done = r.last("done")
    return Turn(n, done["reply"] if done else "", ran,
                problem=None if done else f"no reply after the resume: {r.stderr[-500:]}")


def iter_lines(text: str) -> Iterator[str]:
    return (line for line in text.splitlines() if line.strip())
