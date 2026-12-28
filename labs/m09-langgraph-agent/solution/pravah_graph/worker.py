"""One graph run in its own process, for the kill-and-resume conversations: `python -m pravah_graph.worker '<json>'`.

The app starts a worker for each run of a crash turn and reads its stdout, one JSON event per line:

    {"event": "interrupt", "card": {...}, "time": ...}     the run paused at an approval card
    {"event": "done", "reply": "...", "time": ...}          the turn finished
    {"event": "crash_point", "point": "after_write", ...}   the scripted kill point: the app sends SIGKILL now

Actions: "start" (a new customer message), "resume" (the customer's decision on the card, as
`Command(resume=...)`) and "recover" (`invoke(None)`: continue from the last checkpoint after a crash). Each worker
opens the thread from the shared checkpointer, starts its own MCP server for the customer, and writes its spans to
the conversation's journal under its own process name, so the trace keeps what a killed process had done.
"""
from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path

from langchain_core.messages import HumanMessage
from langgraph.types import Command

from . import config, deps  # noqa: F401


def main(argv: list[str]) -> int:
    a = json.loads(argv[0])
    from pravah_api.scenarios import load_jsonl

    from . import guards
    from .app import graph_run, open_checkpointer, token_of
    from .graph import build
    from .llm import Model, Recorder, live_client
    from .manual import ManualIndex, QueryVectors
    from .mcp_tools import BookingTools, Connection, stdio_server
    from .session import Session
    from .tracing import LiveClock, ReplayClock, Tracer

    from booking_agent.agent import business_redactor

    if a.get("key_mode") == "fresh":              # the kill-and-resume control: what lesson 9.3's case 1 did
        import uuid
        guards.idempotency_key = lambda thread_id, call: "uuid-" + uuid.uuid4().hex
        sys.modules["pravah_graph.booking"].idempotency_key = guards.idempotency_key
    sc = next(s for s in load_jsonl(config.SCENARIOS) if s["id"] == a["scenario"])
    clock = ReplayClock(a["clock"]) if a["replay"] else LiveClock()
    tracer = Tracer(sc["id"], clock, Path(a["journal"]), process=a["process"], redactor=business_redactor())
    turn_span = tracer.remote(a["turn_span"])
    turn_span.attributes["pravah.turn"] = a["turn"]
    path = Path(a["fixtures"])
    prompts = {"supervisor": config.SUPERVISOR_PROMPT, "booking": config.BOOKING_PROMPT,
               "manual": config.ANSWER_PROMPT}
    recorder = (Recorder(path, mode="replay", prompts=prompts) if a["mode"] == "replay"
                else Recorder(path, live_client(), mode="record", prompts=prompts))
    crash = {"point": a["crash_at"], "tool": "book_slot"} if a.get("crash_at") else None
    with open_checkpointer(a["checkpointer"], Path(a["checkpoint_path"])) as saver, \
            Connection(stdio_server(token_of(sc), Path(a["db"]))) as mcp:
        session = Session(conversation_id=sc["id"], customer_id=sc["context"]["signed_in"]["customer_id"],
                          now=datetime.fromisoformat(sc["context"]["now"]), model=Model(recorder, clock),
                          tracer=tracer, clock=clock, tools=BookingTools(mcp), index=ManualIndex.load(),
                          vectors=QueryVectors(live=a["vectors_live"], record=a["vectors_record"]), crash=crash)
        app = build(saver)
        if a["action"] == "start":
            value, kind = {"messages": [HumanMessage(a["message"])], "turn": a["turn"]}, "start"
        elif a["action"] == "resume":
            value, kind = Command(resume={"decision": a["decision"]}), "resume"
        else:
            value, kind = None, "recover"
        out = graph_run(app, value, session, a["thread"], turn_span, kind)
        if out.interrupts:
            print(json.dumps({"event": "interrupt", "card": out.interrupts[0].value, "time": clock.now()},
                             ensure_ascii=False), flush=True)
            if crash and crash["point"] == "awaiting_approval":
                print(json.dumps({"event": "crash_point", "point": "awaiting_approval", "time": clock.now()}),
                      flush=True)
                import time
                time.sleep(3600)
        else:
            print(json.dumps({"event": "done", "reply": out.value.get("reply", ""), "time": clock.now()},
                             ensure_ascii=False), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
