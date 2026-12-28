"""Run one scripted conversation through an agent package, the way lab 9's app does, and check it.

For each conversation: a fresh in-memory store of the fake API with the scenario's clock, error style and faults; the
customer's own API client; a fresh thread on an in-memory checkpointer; and every approval card answered from the
scenario's scripted decisions (UI events, never chat text). The harness sends every turn to the booking agent, as
lab 9's supervisor did for these conversations, and logs that route. It ends a turn that reaches its runaway cap of
15 model calls; the agent's own budget is expected to stop long before that.

The run's trace is kept twice: as events in the scenario format of `labs/data/pravah/agent-scenarios/README.md`
(user, route, model, approval_request, approval, tool_call, tool_result, assistant), which `check_scenario` reads, and
as lab 7's OpenTelemetry-shaped spans, which the agent trace viewer reads. Tool calls and results are logged as the
model made and saw them; the API's own errors appear only where the agent's tool wrapper passed them on.
"""
from __future__ import annotations

import importlib.util
import json
import re
import sys
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path
from types import ModuleType
from typing import Any

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.errors import GraphRecursionError
from langgraph.types import Command

from . import env
from .model import Calls, MissingRecording, Model
from .runtime import KeyedClient, RunawayCap, conversation

from booking_agent.trace import Redactor, Tracer  # noqa: E402  (lab 7)
from pravah_api import PravahClient, Store, demo_token  # noqa: E402
from pravah_api.scenarios import ApprovalScript, check_scenario, load_jsonl  # noqa: E402

AGENT = "booking_agent"


# ================================================================================================ agents
def load_agent(pkg: str) -> ModuleType:
    """An agent package (`booking/` in checkpoint/broken, starter/ or solution/) under a name of its own, so the
    broken agent and your fix can run in one process."""
    folder = env.package_dir(pkg) / "booking"
    name = f"agent_{pkg}"
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, folder / "__init__.py", submodule_search_locations=[str(folder)])
    if spec is None or not (folder / "__init__.py").exists():
        raise SystemExit(f"{folder.relative_to(env.LAB)} is missing")
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    for sub in ("tools", "graph"):
        importlib.import_module(f"{name}.{sub}")
    return module


def scenarios(regression_from: str) -> list[dict[str, Any]]:
    """M9-27 and M9-30 from the M9 suite, then the regression scenario written in starter/ or solution/ (task 5),
    if it exists, so before and after run the same scenarios."""
    by_id = {s["id"]: s for s in load_jsonl(env.SCENARIOS)}
    out = [by_id[i] for i in env.CHECKED]
    reg = env.package_dir(regression_from) / env.REGRESSION_FILE
    if reg.exists():
        out += load_jsonl(reg)
    return out


# ================================================================================================ a conversation
@dataclass
class Conversation:
    sid: str
    thread: str
    now: datetime
    client: Any
    model: Any = None
    turn: int = 0
    steps: int = 0                      # model calls in this turn
    events: list[dict[str, Any]] = field(default_factory=list)
    order: dict[str, int] = field(default_factory=dict)     # tool-call id -> the model call that asked for it
    seq: int = 0

    def log_model(self, ai: AIMessage, rec: dict[str, Any], n_messages: int, n_tools: int) -> None:
        self.seq += 1
        for c in ai.tool_calls:
            self.order[c["id"]] = self.seq
        self.events.append({"type": "model", "turn": self.turn, "step": self.steps, "agent": AGENT,
                            "input_tokens": ai.usage_metadata["input_tokens"],
                            "output_tokens": ai.usage_metadata["output_tokens"],
                            "latency_ms": ai.response_metadata["latency_ms"], "request_sha": rec["request_sha"],
                            "reply": {"content": ai.content, "tool_calls": [{"id": c["id"], "name": c["name"],
                                                                              "args": c["args"]} for c in ai.tool_calls]},
                            "_at": (self.seq, 0, 0)})


def tool_events(conv: Conversation, messages: list[Any]) -> None:
    """tool_call and tool_result events for this turn's tool calls, in the order the model asked for them."""
    results = {m.tool_call_id: m for m in messages if isinstance(m, ToolMessage)}
    for m in messages:
        if not isinstance(m, AIMessage):
            continue
        for k, c in enumerate(m.tool_calls):
            at = conv.order.get(c["id"], conv.seq)
            conv.events.append({"type": "tool_call", "turn": conv.turn, "call_id": c["id"], "tool": c["name"],
                                "args": c["args"], "_at": (at, 2, k)})
            tm = results.get(c["id"])
            if tm is None:
                continue                                   # a call left without a result
            try:
                body = json.loads(tm.content)
            except (TypeError, ValueError):
                body = {"ok": False, "error": tm.content}
            body = body if isinstance(body, dict) else {"ok": False, "error": body}
            ok = bool(body.get("ok"))
            event = {"type": "tool_result", "turn": conv.turn, "call_id": c["id"], "ok": ok,
                     "status": 200 if ok else body.get("status"), "_at": (at, 3, k)}
            if ok:
                event["result"] = body.get("result", {k2: v for k2, v in body.items() if k2 != "ok"})
            else:
                event["error"] = body.get("error", {k2: v for k2, v in body.items() if k2 != "ok"})
            conv.events.append(event)


def run_conversation(sc: dict[str, Any], agent: ModuleType, calls: Calls) -> dict[str, Any]:
    persona, ctx = sc["persona"], sc["context"]
    store = Store.memory()
    store.set_clock(ctx["now"])
    setup = sc.get("setup") or {}
    store.set_settings(insecure=bool(setup.get("insecure")), error_style=setup.get("error_style", "structured"))
    store.set_faults(setup.get("faults") or [])
    thread = f"conv-{sc['id']}-{persona['principal_id']}"
    client = KeyedClient(PravahClient(store, token=persona.get("token") or demo_token(persona["principal_id"])), thread)
    conv = Conversation(sc["id"], thread, datetime.fromisoformat(ctx["now"]), client)
    conv.model = Model(calls, conv, AGENT)
    app = agent.graph.build(InMemorySaver())
    limit = getattr(agent.graph, "RECURSION_LIMIT", None)
    config = {"configurable": {"thread_id": thread}, **({"recursion_limit": limit} if limit else {})}
    script = ApprovalScript(sc)
    replies, problem, stops = [], None, []
    with conversation(conv):
        for n, t in enumerate(sc["turns"], 1):
            conv.turn, conv.steps = n, 0
            conv.events.append({"type": "user", "turn": n, "text": t["user"], "_at": (conv.seq, -2, 0)})
            conv.events.append({"type": "route", "turn": n, "to": AGENT, "_at": (conv.seq, -1, 0)})
            start = len((app.get_state(config).values or {}).get("messages", []))
            value: Any = {"messages": [HumanMessage(t["user"])], "turn": n}
            reply, stop = "", "final_answer"
            while True:
                try:
                    out = app.invoke(value, config, version="v2")
                except RunawayCap:
                    stop = "runaway_cap"
                    break
                except GraphRecursionError:
                    stop = "recursion_limit"
                    break
                except MissingRecording as exc:
                    problem, stop = f"MissingRecording: {exc}", "no_recording"
                    break
                if out.interrupts:
                    card = out.interrupts[0].value
                    decision = script.decide(n, card["tool"], dict(card["args"]))
                    at = conv.order.get(card["call_id"], conv.seq)
                    conv.events.append({"type": "approval_request", "turn": n, "call_id": card["call_id"],
                                        "tool": card["tool"], "args": card["args"], "_at": (at, 1, 0)})
                    conv.events.append({"type": "approval", "turn": n, "call_id": card["call_id"],
                                        "decision": decision, "_at": (at, 1, 1)})
                    value = Command(resume={"decision": decision})
                    continue
                last = out.value["messages"][-1]
                reply = last.content if isinstance(last, AIMessage) and not last.tool_calls else ""
                if isinstance(last, AIMessage):              # a hand-over written by code says so
                    stop = last.response_metadata.get("stop", stop)
                break
            messages = (app.get_state(config).values or {}).get("messages", [])[start:]
            tool_events(conv, messages)
            if stop != "final_answer":
                conv.events.append({"type": "stop", "turn": n, "reason": stop, "_at": (conv.seq, 4, 0)})
            conv.events.append({"type": "assistant", "turn": n, "text": reply, "stop": stop, "_at": (conv.seq, 5, 0)})
            replies.append(reply)
            stops.append(stop)
            if problem:
                break
    events = sorted(conv.events, key=lambda e: (e["turn"], e["_at"]))
    clean = [{k: v for k, v in e.items() if k != "_at"} for e in events]
    audit = store.audit()
    result = check_scenario(sc, clean, audit=audit)
    failures = ([problem] if problem else []) + result.failures
    store.close()
    return {"id": sc["id"], "title": sc["title"], "events": clean, "audit": audit, "replies": replies, "stops": stops,
            "passed": not failures, "failures": failures, "complete": problem is None, **counts(clean, audit)}


def counts(events: list[dict[str, Any]], audit: list[dict[str, Any]]) -> dict[str, Any]:
    calls = [e for e in events if e["type"] == "tool_call"]
    writes = [a for a in audit if a.get("write") and a.get("ok") and not a.get("replay")]
    per_turn: dict[int, int] = {}
    for e in events:
        if e["type"] == "model":
            per_turn[e["turn"]] = per_turn.get(e["turn"], 0) + 1
    return {"model_calls": sum(per_turn.values()), "max_model_calls_in_a_turn": max(per_turn.values(), default=0),
            "tool_calls": len(calls), "find_slots": sum(1 for c in calls if c["tool"] == "find_slots"),
            "failed_tool_calls": sum(1 for e in events if e["type"] == "tool_result" and not e["ok"]),
            "approvals": sum(1 for e in events if e["type"] == "approval_request"),
            "bookings": sum(1 for a in writes if a["op"] == "book_slot"),
            "tickets": sum(1 for a in writes if a["op"] == "create_ticket"),
            "input_tokens": sum(e.get("input_tokens", 0) for e in events if e["type"] == "model"),
            "output_tokens": sum(e.get("output_tokens", 0) for e in events if e["type"] == "model"),
            "model_seconds": round(sum(e.get("latency_ms", 0) for e in events if e["type"] == "model") / 1000, 1)}


# ================================================================================================ spans
class TraceRedactor(Redactor):
    """Lab 7's redactor, except that a phone number never starts or ends inside a word (lab 7's pattern also masked
    digits inside hexadecimal hashes)."""

    PHONE = re.compile(r"(?<![\w+])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\w)")

    def text(self, value: str) -> str:
        value = self.PHONE.sub(lambda m: m.group(0) if re.sub(r"\D", "", m.group(0))[-10:] in self.phones
                               else "[redacted phone]", value)
        return re.sub(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", lambda m: m.group(0) if m.group(0).lower() in self.emails
                      else "[redacted e-mail]", value)


class StepClock:
    """Virtual time for a trace built from events: it moves only when told to (each model call's latency)."""

    def __init__(self, start: float) -> None:
        self.t = start

    def now(self) -> float:
        return self.t


def spans(run: dict[str, Any], label: str) -> list[dict[str, Any]]:
    """Lab 7's span records for one run, rebuilt from its events: conversation, turns, model calls, tool calls,
    approvals. Model calls take their recorded latency; everything else is instant."""
    sc_id = run["id"]
    start = datetime.fromisoformat("2027-01-11T10:00:00+05:30").timestamp()
    clock = StepClock(start)
    tracer = Tracer(f"{sc_id} {label}", clock, capture_content=True, redactor=TraceRedactor(), seed="pravah-m09-cp")
    root = tracer.start(f"pravah.conversation {sc_id}", "INTERNAL", None, {
        "gen_ai.conversation.id": f"conv-{sc_id}", "gen_ai.agent.name": "Pravah Mitra", "pravah.scenario.id": sc_id,
        "pravah.agent.version": label, "pravah.checkpoint": "m09"})
    turn_span, tool_spans = None, {}
    for e in run["events"]:
        kind = e["type"]
        if kind == "user":
            if turn_span is not None:
                turn_span.finish()
            turn_span = root.child(f"invoke_agent {AGENT}", gen_ai__operation__name="invoke_agent",
                                   gen_ai__agent__name=AGENT, pravah__turn=e["turn"])
            turn_span.record("pravah.user_message", e["text"])
        elif kind == "route":
            turn_span.child(f"pravah.route {e['to']}", pravah__route__to=e["to"], pravah__turn=e["turn"]).ok().finish()
        elif kind == "model":
            s = turn_span.child(f"chat {env.MODEL}", "CLIENT", gen_ai__operation__name="chat",
                                gen_ai__provider__name="ollama", gen_ai__request__model=env.MODEL,
                                gen_ai__request__temperature=float(env.OPTIONS["temperature"]),
                                gen_ai__request__seed=env.OPTIONS["seed"],
                                gen_ai__request__max_tokens=env.OPTIONS["num_predict"], pravah__turn=e["turn"],
                                pravah__step=e["step"], gen_ai__usage__input_tokens=e["input_tokens"],
                                gen_ai__usage__output_tokens=e["output_tokens"], pravah__request__sha=e["request_sha"])
            clock.t += e.get("latency_ms", 0) / 1000
            r = e["reply"]
            parts = ([{"type": "text", "content": r["content"]}] if r["content"] else []) + [
                {"type": "tool_call", "id": c["id"], "name": c["name"], "arguments": c["args"]} for c in r["tool_calls"]]
            finish = "tool_calls" if r["tool_calls"] else "stop"
            s.set(gen_ai__response__finish_reasons=[finish])
            s.record("gen_ai.output.messages", [{"role": "assistant", "parts": parts, "finish_reason": finish}])
            s.ok().finish()
        elif kind in ("approval_request", "approval"):
            if kind == "approval_request":
                a = turn_span.child(f"pravah.approval {e['tool']}", gen_ai__tool__name=e["tool"],
                                    gen_ai__tool__call__id=e["call_id"], pravah__turn=e["turn"])
                a.record("pravah.approval.args", e["args"])
                tool_spans[("approval", e["call_id"])] = a
            else:
                a = tool_spans.pop(("approval", e["call_id"]))
                a.attr("pravah.approval.decision", e["decision"]).ok().finish()
        elif kind == "tool_call":
            t = turn_span.child(f"execute_tool {e['tool']}", gen_ai__operation__name="execute_tool",
                                gen_ai__tool__name=e["tool"], gen_ai__tool__call__id=e["call_id"],
                                gen_ai__tool__type="function", pravah__turn=e["turn"])
            t.record("gen_ai.tool.call.arguments", e["args"])
            tool_spans[e["call_id"]] = t
        elif kind == "tool_result":
            t = tool_spans.pop(e["call_id"])
            t.record("gen_ai.tool.call.result", e.get("result") if e["ok"] else e.get("error"))
            (t.ok() if e["ok"] else t.error(str((e.get("error") or {}).get("code", "tool_error"))
                                            if isinstance(e.get("error"), dict) else "tool_error",
                                            str(e.get("error"))[:200])).finish()
        elif kind == "stop":
            turn_span.child("pravah.stop", pravah__stop_reason=e["reason"], pravah__turn=e["turn"]).error(
                e["reason"], "the turn was stopped before a reply").finish()
        elif kind == "assistant":
            for key, t in list(tool_spans.items()):            # calls left without a result
                t.error("no_result", "the turn ended before this call had a result").finish()
                tool_spans.pop(key)
            turn_span.record("pravah.reply", e["text"]).set(pravah__stop_reason=e.get("stop"))
            (turn_span.ok() if e.get("stop") == "final_answer" else turn_span.error(e.get("stop", "stopped"))).finish()
    root.ok().finish()
    return tracer.records()


def write_run(run: dict[str, Any], folder: Path, label: str) -> None:
    """events (scenario format), spans (trace viewer) and the API's audit log of one run."""
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{run['id']}.events.jsonl").write_text(
        "".join(json.dumps(e, ensure_ascii=False) + "\n" for e in run["events"]), encoding="utf-8")
    (folder / f"{run['id']}.spans.jsonl").write_text(
        "".join(json.dumps(s, ensure_ascii=False) + "\n" for s in spans(run, label)), encoding="utf-8")
    (folder / f"{run['id']}.audit.json").write_text(json.dumps(run["audit"], ensure_ascii=False, indent=1),
                                                     encoding="utf-8")
