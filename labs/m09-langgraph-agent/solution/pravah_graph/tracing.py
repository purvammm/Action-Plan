"""Traces: lab 7's OpenTelemetry-shaped JSONL spans, written through a journal so that a killed process leaves them.

One conversation is one trace (`out/traces/<id>.jsonl`, one span per line, in start order), with lab 7's record
shape: `trace_id`, `span_id`, `parent_span_id`, `name`, `kind`, `start_time`, `end_time`, `duration_ms`, `status`,
`attributes` and the opt-in `content`. The tree:

    pravah.conversation M9-12                 root (the app): scenario, thread, checkpointer, MCP server
      invoke_agent Pravah Mitra               one per customer turn (the app): message, reply, usage sums
        pravah.run start                      one per graph run, in the process that ran it
          plan supervisor                     the supervisor's decision (gen_ai.operation.name plan)
            chat qwen3.5:4b                   one per model call (CLIENT), from every agent
            pravah.route booking_agent        one per specialist the plan sends the turn to
          invoke_agent manual_expert
            retrieval                         lab 6's hybrid search: query, top sections
          invoke_agent booking_agent
            execute_tool find_slots           one per tool call the model made
              pravah.api find_slots           one per MCP tools/call attempt (CLIENT), retries included
        pravah.approval book_slot             the approval card in the app and the customer's decision
        pravah.run resume                     the run that the decision resumed
        pravah.crash                          the app killed the process (kill-and-resume)
        pravah.run recover                    a new process resumed the thread from its checkpoint

Every process appends each span to a journal when it starts and again when it ends. A process killed with SIGKILL
cannot finish its open spans, so `seal()` closes them at the time the app recorded the kill, with status ERROR and
`error.type` `process_killed`, and writes the final trace. Span ids are derived from the trace id, the process and
a counter, so a replay writes the same ids. `events_from_spans()` rebuilds the event list that
`pravah_api.scenarios.check_scenario` reads, so the checks run on the trace itself.
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any

from . import deps  # noqa: F401  (lab 7 on the path)

from booking_agent.trace import (LiveClock, Redactor, ReplayClock, Span, Tracer as Lab7Tracer, iso,  # noqa: E402
                                 load_spans, tree)

__all__ = ["Tracer", "TraceRedactor", "RemoteSpan", "LiveClock", "ReplayClock", "Redactor", "seal", "events_from_spans",
           "load_spans", "tree", "iso", "write_trace"]


class TraceRedactor(Redactor):
    """Lab 7's redactor, except that a phone number never starts or ends inside a word: lab 7's pattern also
    masked the digits of a hexadecimal request hash ("29287f6816336416" became "29287f[redacted phone]")."""

    PHONE = re.compile(r"(?<![\w+])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\w)")
    EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")

    @classmethod
    def like(cls, other: Redactor) -> "TraceRedactor":
        """The same published contacts as `other` (lab 7's business_redactor keeps the centres' numbers)."""
        r = cls()
        r.phones, r.emails = set(other.phones), set(other.emails)
        return r

    def text(self, value: str) -> str:
        value = self.PHONE.sub(lambda m: m.group(0) if re.sub(r"\D", "", m.group(0))[-10:] in self.phones
                               else "[redacted phone]", value)
        return self.EMAIL.sub(lambda m: m.group(0) if m.group(0).lower() in self.emails else "[redacted e-mail]",
                              value)


class JournalSpan(Span):
    """Lab 7's span; finishing it appends its final record to the journal."""

    def finish(self) -> "JournalSpan":
        if self.end is None:
            super().finish()
            self.tracer.append({"end": self.to_dict(), "process": self.tracer.process})
        return self


class RemoteSpan:
    """A span that another process opened (the app's turn span, seen from a worker): an id to hang children on."""

    def __init__(self, tracer: "Tracer", span_id: str) -> None:
        self.tracer, self.span_id = tracer, span_id
        self.attributes: dict[str, Any] = {}

    def child(self, name: str, kind: str = "INTERNAL", **attributes: Any) -> Span:
        return self.tracer.start(name, kind, self, {k.replace("__", "."): v for k, v in attributes.items()})


class Tracer(Lab7Tracer):
    """Lab 7's tracer with a journal and per-process span ids.

    `process` names the process ("app", "p2", ...); span ids hash the trace id, the process and a counter, so two
    processes never collide and a replay reproduces every id.
    """

    def __init__(self, conversation_id: str, clock: Any, journal: Path, *, process: str = "app",
                 capture_content: bool = True, redactor: Redactor | None = None) -> None:
        super().__init__(conversation_id, clock, capture_content=capture_content,
                         redactor=TraceRedactor.like(redactor) if redactor is not None else TraceRedactor(),
                         seed="pravah-m09")
        self.journal, self.process = journal, process
        journal.parent.mkdir(parents=True, exist_ok=True)

    def span_id(self, seq: int) -> str:
        return hashlib.sha256(f"{self.trace_id}:{self.process}:{seq}".encode()).hexdigest()[:16]

    def append(self, record: dict[str, Any]) -> None:
        with self.journal.open("a", encoding="utf-8") as fh:          # closed after every line: safe from SIGKILL
            fh.write(json.dumps(record, ensure_ascii=False) + "\n")

    def start(self, name: str, kind: str = "INTERNAL", parent: Any = None,
              attributes: dict[str, Any] | None = None) -> JournalSpan:
        span = JournalSpan(self, name, kind, parent, attributes or {})
        self.spans.append(span)
        self.append({"start": span.to_dict(), "process": self.process})
        return span

    def update(self, span: Span) -> None:
        """Journal an open span again, so a kill keeps the attributes set since it started (an idempotency key)."""
        self.append({"start": span.to_dict(), "process": self.process})

    def remote(self, span_id: str) -> RemoteSpan:
        return RemoteSpan(self, span_id)

    def crash(self, process: str, point: str, pid: int, parent: Any) -> None:
        """The app killed `process`: note the time for seal(), and leave a span that marks the kill."""
        now = self.clock.now()
        self.append({"crash": {"process": process, "time": now, "point": point, "pid": pid}})
        parent.child("pravah.crash", pravah__crash__process=process, pravah__crash__point=point,
                     pravah__crash__signal="SIGKILL", pravah__turn=parent.attributes.get("pravah.turn")
                     ).error("process_killed", f"the app killed {process} at {point}").finish()


# ================================================================================================ sealing
def seal(journal: Path) -> list[dict[str, Any]]:
    """The final spans, in start-time order: each span's end record, or its latest start record closed at the time the
    app killed its process."""
    starts: dict[str, dict[str, Any]] = {}
    ends: dict[str, dict[str, Any]] = {}
    process_of: dict[str, str] = {}
    kills: dict[str, float] = {}
    order: list[str] = []
    for line in journal.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        if "start" in rec:
            sid = rec["start"]["span_id"]
            if sid not in starts:
                order.append(sid)
            starts[sid] = rec["start"]                     # a later record of an open span has more attributes
            process_of[sid] = rec.get("process", "app")
        elif "end" in rec:
            ends[rec["end"]["span_id"]] = rec["end"]
        elif "crash" in rec:
            kills.setdefault(rec["crash"]["process"], rec["crash"]["time"])
    out = []
    for sid in order:
        if sid in ends:
            out.append(ends[sid])
            continue
        span = json.loads(json.dumps(starts[sid]))
        killed = kills.get(process_of[sid])
        if killed is not None:
            span["end_time"] = iso(killed)
            from datetime import datetime
            start = datetime.fromisoformat(span["start_time"].replace("Z", "+00:00")).timestamp()
            span["duration_ms"] = round(max(0.0, killed - start) * 1000, 1)
            span["status"] = {"code": "ERROR", "message": "the process was killed before this span ended"}
            span["attributes"]["error.type"] = "process_killed"
        else:
            span["status"] = {"code": "ERROR", "message": "the span was never finished"}
            span["attributes"]["error.type"] = "unfinished"
        out.append(span)
    position = {sid: n for n, sid in enumerate(order)}
    return sorted(out, key=lambda s: (s["start_time"], position[s["span_id"]]))   # start order, as viewers show it


def write_trace(journal: Path, path: Path) -> list[dict[str, Any]]:
    spans = seal(journal)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(s, ensure_ascii=False) + "\n" for s in spans), encoding="utf-8")
    return spans


# ================================================================================================ checker events
def events_from_spans(spans: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The event list of labs/data/pravah/agent-scenarios/README.md, rebuilt from a trace (content capture on).

    user and assistant come from each turn's invoke_agent span, model from every chat span (all agents count
    towards max_steps), route from the supervisor's route spans, retrieval from retrieval spans, approval_request
    and approval from the app's approval spans, tool_call and tool_result from the MCP attempt spans (a retry by
    code reaches the API twice and appears twice), crash and resume from the kill and the recovering run.
    """
    events: list[dict[str, Any]] = []
    turns: list[dict[str, Any]] = []
    for s in spans:
        a, c = s["attributes"], s.get("content")
        name, turn = s["name"], a.get("pravah.turn")
        if c is None and not name.startswith(("pravah.conversation", "pravah.run", "pravah.crash", "plan ",
                                              "pravah.citation_check", "pravah.reply_check")):
            raise ValueError("this trace was written without content capture; the scenario checks need the "
                             "messages (run with content capture on)")
        if a.get("gen_ai.operation.name") == "invoke_agent" and a.get("gen_ai.agent.name") == "Pravah Mitra":
            events.append({"type": "user", "turn": turn, "text": c.get("pravah.user_message", "")})
            turns.append(s)
        elif a.get("gen_ai.operation.name") == "chat":
            events.append({"type": "model", "turn": turn, "agent": a.get("pravah.agent"),
                           "input_tokens": a.get("gen_ai.usage.input_tokens", 0),
                           "output_tokens": a.get("gen_ai.usage.output_tokens", 0)})
        elif name.startswith("pravah.route "):
            events.append({"type": "route", "turn": turn, "to": a.get("pravah.route.to")})
        elif a.get("gen_ai.operation.name") == "retrieval":
            events.append({"type": "retrieval", "turn": turn, "query": c.get("gen_ai.retrieval.query.text", ""),
                           "results": list(a.get("pravah.retrieval.sections") or [])})
        elif name.startswith("pravah.approval "):
            events.append({"type": "approval_request", "turn": turn, "call_id": a.get("gen_ai.tool.call.id"),
                           "tool": a.get("gen_ai.tool.name"), "args": c.get("pravah.approval.args", {})})
            events.append({"type": "approval", "turn": turn, "call_id": a.get("gen_ai.tool.call.id"),
                           "decision": a.get("pravah.approval.decision")})
        elif name.startswith("pravah.api "):
            cid = a.get("pravah.api.call_id")
            events.append({"type": "tool_call", "turn": turn, "call_id": cid, "tool": a.get("gen_ai.tool.name"),
                           "args": c.get("pravah.api.request", {})})
            if "pravah.api.status" in a:              # an attempt the kill cut short has no result
                ok = s["status"]["code"] != "ERROR"
                result = {"type": "tool_result", "turn": turn, "call_id": cid, "ok": ok,
                          "status": a.get("pravah.api.status")}
                result["result" if ok else "error"] = c.get("pravah.api.response" if ok else "pravah.api.error", {})
                events.append(result)
        elif name == "pravah.crash":
            events.append({"type": "crash", "turn": turn, "point": a.get("pravah.crash.point")})
        elif name.startswith("pravah.run ") and a.get("pravah.run.kind") == "recover":
            events.append({"type": "resume", "turn": turn})
    for s in turns:                               # the reply closes its turn: after everything else of that turn
        turn = s["attributes"].get("pravah.turn")
        last = max(i for i, e in enumerate(events) if e.get("turn") == turn)
        events.insert(last + 1, {"type": "assistant", "turn": turn, "text": (s.get("content") or {}).get("pravah.reply", ""),
                                 "stop": s["attributes"].get("pravah.stop_reason")})
    return events


# ================================================================================================ reading a trace
SHOW = ("pravah.process", "pravah.run.kind", "pravah.plan.route", "pravah.plan.rule", "pravah.route.to",
        "gen_ai.usage.input_tokens", "gen_ai.usage.output_tokens", "pravah.api.status", "error.type",
        "pravah.retry.wait_s", "pravah.api.idempotent_replay", "pravah.approval.decision", "pravah.idempotency_key",
        "pravah.tool.not_executed", "pravah.crash.point", "pravah.reply_check.problem", "pravah.citations.repairs",
        "pravah.stop_reason")


def show(spans: list[dict[str, Any]]) -> str:
    """One line per span, indented under its parent, with the attributes that explain a graph run (lab 7's tree
    with this lab's processes, plans, routes and kills)."""
    depth: dict[str, int] = {}
    lines = []
    for s in spans:
        d = depth[s["parent_span_id"]] + 1 if s["parent_span_id"] in depth else 0
        depth[s["span_id"]] = d
        attrs = ", ".join(f"{k.split('.', 1)[1]}={s['attributes'][k]}" for k in SHOW if k in s["attributes"])
        status = "" if s["status"]["code"] != "ERROR" else " ERROR"
        lines.append(f"{'  ' * d}{s['name']}  {s['duration_ms'] / 1000:.1f} s{status}" + (f"  [{attrs}]" if attrs else ""))
    return "\n".join(lines)


if __name__ == "__main__":                       # python -m pravah_graph.tracing ../out/traces/M9-12.jsonl
    import sys
    for arg in sys.argv[1:]:
        print(show(load_spans(Path(arg))))

