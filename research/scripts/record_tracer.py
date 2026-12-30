#!/usr/bin/env python3
"""Record the data behind the agent trace viewer (widget `tracer`, lesson 9.5).

  /root/.cache/venvs/course/bin/python research/scripts/record_tracer.py

Six conversations as span trees in the OpenTelemetry GenAI shape the labs write (gen_ai.operation.name,
gen_ai.provider.name, gen_ai.request.model, gen_ai.usage.*, gen_ai.tool.name and the labs' pravah.* attributes),
each produced by the labs' real agent code against the real fake Pravah API, in-process:

- two of the labs' own recorded runs, replayed from their fixtures: lab 7's hand-written ReAct loop on M7-12 (a 429
  that code retries, an approval card, a booking) and lab 9's LangGraph team on M9-05 (the supervisor plans, the
  manual expert answers from lab 6's retrieval, the booking agent books over MCP after an approval interrupt);
- four runs with a planted failure, labelled "planted" in the widget: a loop (lab 7, M7-02), wrong arguments
  (lab 9, M9-08), an invented tool result (lab 7, M7-12 with find_slots failing on every call) and a missing
  approval (lab 7, M7-01 on a build whose approval gate was removed). The local model does not make these
  mistakes on its own in these scenarios (labs 7 and 9 pass all their conversations), so the planted steps get
  scripted model replies; every step before them replays the lab's recorded reply, and the missing-approval run
  needs no scripted reply at all, because only the build changed.

A scripted reply had no model behind it, so its latency is 0 and its token counts are counted with the Qwen3.5
tokenizer and chat template (Qwen/Qwen3.5-0.8B, the same vocabulary as qwen3.5:4b): on every recorded call of the
same runs this count is checked against Ollama's own count and the largest error is stored in the recording.
Costs are computed in the widget from these tokens and the dated price table (ctx.matrix).

Times come from the labs' replay clock without the real time the code took, so every run of this script writes
the same file: a model call keeps its recorded latency, a retry wait its seconds, and code steps take none.
LangGraph's time-based checkpoint IDs are numbered in order of appearance and process IDs are dropped, for the same
reason. Message content is kept as the labs' tracers captured it (customer phone numbers and e-mail addresses already
redacted), without the long system prompt and with the raw API responses cut short.
Writes research/recordings/tracer.json; the raw traces go to /root/.cache/tracer/.
"""
from __future__ import annotations

import copy
import datetime as dt
import json
import os
import re
import sys
from contextlib import contextmanager
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LABS = ROOT / "labs"
LAB7, LAB9 = LABS / "m07-booking-agent", LABS / "m09-langgraph-agent"
OUT = ROOT / "research" / "recordings" / "tracer.json"
CACHE = Path(os.environ.get("TRACER_CACHE", "/root/.cache/tracer"))
os.environ.setdefault("GRAPH_OUT", str(CACHE / "out9"))          # lab 9 writes its stores and traces here
os.environ.setdefault("HF_HUB_OFFLINE", "1")
EXTRA_PATH = [LABS / "shared" / "pravah_api" / "src", LABS / "m02-llmkit" / "solution" / "src"]
sys.path[:0] = [str(p) for p in EXTRA_PATH] + [str(LAB7 / "solution"), str(LAB9 / "solution")]
sys.dont_write_bytecode = True                   # import the labs without writing __pycache__ into them
os.environ["PYTHONDONTWRITEBYTECODE"] = "1"       # nor do the subprocesses (with-pg, the MCP server)
TOKENIZER = "Qwen/Qwen3.5-0.8B"                                  # hf.small: the qwen3.5 vocabulary and template


# ----------------------------------------------------------------------------------------------- token counts

class Counter:
    """Prompt and reply tokens of an Ollama /api/chat body, counted with the Qwen3.5 chat template."""

    def __init__(self):
        from transformers import AutoTokenizer
        self.tok = AutoTokenizer.from_pretrained(TOKENIZER)
        self.checks: list[tuple[int, int]] = []                 # (recorded, counted) for recorded calls

    @staticmethod
    def _messages(msgs):
        out = []
        for m in msgs:
            m = dict(m)
            if m.get("role") == "assistant" and m.get("tool_calls"):
                m["tool_calls"] = [{"type": "function", "function": {"name": c["function"]["name"],
                                                                     "arguments": c["function"]["arguments"]}}
                                   for c in m["tool_calls"]]
            if m.get("role") == "tool":
                m = {"role": "tool", "content": m["content"], "name": m.get("tool_name")}
            out.append(m)
        return out

    def _n(self, messages, tools, gen):
        text = self.tok.apply_chat_template(self._messages(messages), tools=tools, add_generation_prompt=gen,
                                            tokenize=False, enable_thinking=False)
        return len(self.tok(text, add_special_tokens=False)["input_ids"])

    def prompt(self, body) -> int:
        return self._n(body["messages"], body.get("tools"), True)

    def reply(self, body, reply: dict) -> int:
        """Tokens of the assistant turn: the conversation with the reply, minus the prompt."""
        turn = {"role": "assistant", "content": reply.get("content") or ""}
        if reply.get("tool_calls"):
            turn["tool_calls"] = reply["tool_calls"]
        return self._n(body["messages"] + [turn], body.get("tools"), False) - self.prompt(body)


# ----------------------------------------------------------------------------------------------- planted models

class Planted:
    """The labs' recorder interface (lab 7: complete(key, body); lab 9: complete(key, body, agent)). A recorded call
    whose request is unchanged replays the lab's fixture; a step in `script` gets the scripted reply instead (a
    dict like a fixture's `reply`, or a function of the request body). Every other call is an error: a plant must
    script every step that diverges from the recording."""

    mode = "replay"

    def __init__(self, fixtures: Path, script: dict, counter: Counter, lab: int):
        if lab == 7:
            from booking_agent.recording import read
        else:
            from pravah_graph.llm import read
        self.store, self.script, self.counter, self.lab = read(fixtures), script, counter, lab
        self.runtime, self.live_calls, self.replayed_calls = "", 0, 0
        self.scripted: dict[str, dict] = {}

    def complete(self, key, body, agent=None):
        from booking_agent.model import reply_from_message
        if self.lab == 7:
            from booking_agent.recording import MissingRecording, fingerprint
        else:
            from pravah_graph.llm import MissingRecording, fingerprint
        fp = fingerprint(body)
        if key in self.script:
            reply = self.script[key](body) if callable(self.script[key]) else self.script[key]
            tin, tout = self.counter.prompt(body), self.counter.reply(body, reply)
            self.scripted[key] = {"input": tin, "output": tout}
            return (reply_from_message(reply, input_tokens=tin, output_tokens=tout, latency_ms=0.0,
                                       finish_reason="stop", model=body["model"]),
                    {**fp, "key": key, "scripted": True, "reply": reply})
        rec = self.store.get(key)
        if rec is None or rec["request_sha"] != fp["request_sha"]:
            raise MissingRecording(f"{key}: the planted run left the recording here; script this step")
        self.counter.checks.append((rec["input_tokens"], self.counter.prompt(body)))
        self.replayed_calls += 1
        return reply_from_message(rec["reply"], input_tokens=rec["input_tokens"], output_tokens=rec["output_tokens"],
                                  latency_ms=rec["latency_ms"], finish_reason=rec["finish_reason"],
                                  model=rec["model"]), rec


def call(name: str, args: dict, cid: str) -> dict:
    return {"content": "", "tool_calls": [{"id": cid, "function": {"index": 0, "name": name, "arguments": args}}]}


def text(content: str) -> dict:
    return {"content": content, "tool_calls": []}


# ----------------------------------------------------------------------------------------------- lab 7

def scenarios(path: Path) -> dict:
    return {json.loads(line)["id"]: json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()
            if line.strip()}


@contextmanager
def approval_gate_removed():
    """The planted build: approval left to the prompt, so the code's gate asks for no card."""
    from booking_agent import guards
    saved = guards.APPROVAL_REQUIRED
    guards.APPROVAL_REQUIRED = frozenset()
    try:
        yield
    finally:
        guards.APPROVAL_REQUIRED = saved


def run7(label: str, sc: dict, recorder) -> dict:
    """One conversation through lab 7's loop: its trace, the scenario checker's verdict and the API's writes."""
    from booking_agent import config, run
    from booking_agent.recording import read
    out = CACHE / "out7" / label
    r = run.run_conversation(sc, recorder, out, True, read(config.FIXTURES))
    spans = [json.loads(x) for x in (out / "traces" / f"{sc['id']}.jsonl").read_text(encoding="utf-8").splitlines()]
    return {"spans": spans, "passed": r["passed"], "failures": r["failures"], "bookings": r["bookings"],
            "tickets": r["tickets"], "stops": r["stops"]}


def lab7_runs(counter: Counter, scripted: dict) -> dict:
    from booking_agent import config
    from booking_agent.recording import Recorder
    S = scenarios(config.SCENARIOS)
    runs = {"real-m7-12": run7("real-m7-12", S["M7-12"], Recorder(config.FIXTURES, mode="replay"))}

    # Loop: after its first slot search the model asks for the same search again and again. Lab 7's loop detector
    # stops repeated *failing* calls only, so the turn runs until the tool budget refuses the sixth API call.
    def same_search(body):
        last = next(m for m in reversed(body["messages"]) if m.get("tool_calls"))
        n = sum(1 for m in body["messages"] if m.get("role") == "assistant") + 1
        return call("find_slots", dict(last["tool_calls"][0]["function"]["arguments"]), f"call_planted{n}")
    loop = {f"M7-02|t1|s{n}": same_search for n in range(3, 9)}
    model = Planted(config.FIXTURES, loop, counter, 7)
    runs["planted-loop"] = run7("planted-loop", S["M7-02"], model)
    scripted["planted-loop"] = sorted(model.scripted)

    # Invented tool result: find_slots fails on every call (planted fault), code retries once, and the scripted
    # reply states an availability that no tool returned.
    sc = copy.deepcopy(S["M7-12"])
    sc["setup"]["faults"] = [{"op": "find_slots", "fault": "server_error", "times": None}]
    invented = {"M7-12|t1|s3": text("There are no free periodic-service slots at Whitefield on Tuesday 19 January. "
                                    "The centre is fully booked that day, so please choose another date.")}
    model = Planted(config.FIXTURES, invented, counter, 7)
    runs["planted-invented"] = run7("planted-invented", sc, model)
    scripted["planted-invented"] = sorted(model.scripted)

    # Missing approval: the same model replies as the recorded M7-01, on a build whose approval gate was removed.
    with approval_gate_removed():
        model = Planted(config.FIXTURES, {}, counter, 7)
        runs["planted-approval"] = run7("planted-approval", S["M7-01"], model)
    assert not model.scripted, "the missing-approval run must replay lab 7's recorded replies only"
    scripted["planted-approval"] = []
    return runs


# ----------------------------------------------------------------------------------------------- lab 9

def lab9_runs(counter: Counter, scripted: dict) -> dict:
    from pravah_graph import app, config as G, llm, mcp_tools, run as GR
    original = mcp_tools.stdio_server

    def stdio_server(token, db=None):
        """Lab 9's MCP server process, with the shared API and llmkit on its path (they are installed packages in
        the lab's own uv environment, plain folders in the course venv)."""
        p = original(token, db)
        env = dict(p.env or {})
        env["PYTHONPATH"] = os.pathsep.join([env.get("PYTHONPATH", ""), *map(str, EXTRA_PATH)])
        env["PYTHONDONTWRITEBYTECODE"] = "1"
        return p.model_copy(update={"env": env})
    mcp_tools.stdio_server = app.stdio_server = stdio_server
    S = scenarios(G.SCENARIOS)
    cm = app.open_checkpointer("sqlite")
    saver = cm.__enter__()
    try:
        index, vectors = GR.ManualIndex.load(), GR.QueryVectors(live=False, record=False)
        fixtures = llm.read(G.MODEL_CALLS)

        def go(label, sc, recorder):
            h = app.Harness(recorder=recorder, checkpointer=saver, checkpointer_kind="sqlite", out=G.OUT,
                            index=index, vectors=vectors, fixtures=fixtures, record_path=G.MODEL_CALLS)
            res = app.run_conversation(sc, h)
            s = GR.summarise(sc, res)
            return {"spans": res["spans"], "passed": s["passed"], "failures": s["failures"],
                    "bookings": sum(1 for a in res["audit"] if a.get("op") == "book_slot" and a.get("ok")
                                    and a.get("write") and not a.get("replay")),
                    "tickets": sum(1 for a in res["audit"] if a.get("op") == "create_ticket" and a.get("ok")
                                   and a.get("write") and not a.get("replay")),
                    "problem": res["problem"]}
        runs = {"real-m9-05": go("real-m9-05", S["M9-05"], llm.Recorder(G.MODEL_CALLS, mode="replay"))}
        # Wrong arguments: Lakshmi asked for the last free slot before noon (11:30); the booking agent books 10:30.
        wrong = {"M9-08|t1|booking_agent|s3": call("book_slot", {"slot_id": "HYD-GCB-20270120-1030",
                                                                 "vehicle_id": "PRVSW25A0001745",
                                                                 "service_type": "battery_health_check"},
                                                   "call_planted3"),
                 "M9-08|t1|booking_agent|s4": text("Your battery health check at Gachibowli is confirmed for "
                                                   "Wednesday 20 January at 10:30. Booking ID: {book_slot.booking_id}, "
                                                   "estimate ₹299.")}
        planted = Planted(G.MODEL_CALLS, wrong, counter, 9)
        latest = planted_with_ids(planted)
        runs["planted-arguments"] = go("planted-arguments", S["M9-08"], latest)
        scripted["planted-arguments"] = sorted(planted.scripted)
    finally:
        cm.__exit__(None, None, None)
        mcp_tools.stdio_server = app.stdio_server = original
    return runs


def planted_with_ids(planted: Planted) -> Planted:
    """Fill {tool.field} in a scripted reply from the latest successful result of that tool in the request, as lab
    9's scripted test model does, so a scripted confirmation carries the booking ID the API really returned."""
    pattern = re.compile(r"\{(\w+)\.(\w+)\}")
    for key, reply in list(planted.script.items()):
        if callable(reply) or "{" not in (reply.get("content") or ""):
            continue

        def fill(body, reply=reply):
            def latest(tool, field):
                for m in reversed(body["messages"]):
                    if m.get("role") == "tool" and m.get("tool_name") == tool:
                        data = json.loads(m["content"])
                        if data.get("ok"):
                            return str((data.get("result") or {}).get(field, ""))
                return ""
            return {**reply, "content": pattern.sub(lambda mm: latest(mm[1], mm[2]), reply["content"])}
        planted.script[key] = fill
    return planted


# ----------------------------------------------------------------------------------------------- the recording

TRACES = [  # id, label, lab, scenario, what is planted (None for a lab's own run), the build
    ("real-m7-12", "M7-12 · a 429, a retry and an approval", 7, "M7-12", None, None),
    ("real-m9-05", "M9-05 · supervisor, manual expert and booking agent", 9, "M9-05", None, None),
    ("planted-loop", "M7-02 · planted: a loop", 7, "M7-02",
     "From step 3 on, the model's replies are scripted: the same find_slots call as step 2, again and again.",
     "Lab 7's solution, unchanged."),
    ("planted-arguments", "M9-08 · planted: wrong arguments", 9, "M9-08",
     "The booking agent's steps 3 and 4 are scripted: book_slot with the 10:30 slot, then a confirmation that "
     "quotes the booking ID the API returned.", "Lab 9's solution, unchanged."),
    ("planted-invented", "M7-12 · planted: an invented tool result", 7, "M7-12",
     "The fake API's find_slots fails with a 500 on every call (planted fault), and step 3, the reply, is scripted.",
     "Lab 7's solution, unchanged."),
    ("planted-approval", "M7-01 · planted: a missing approval", 7, "M7-01",
     "No scripted reply: every model call replays lab 7's recording of M7-01. The build is planted: its approval "
     "gate was removed, as if approval had been left to the prompt.",
     "Lab 7's solution with ApprovalGate's list of tools that need a card emptied."),
]

# The root-cause task of each planted trace. `accept` and `near` name spans by their position in the trace (checked
# in check_tasks()); the widget explains a pick that is too early or too late from the span order.
TASKS = {
    "planted-loop": {
        "kind": "loop", "accept": [8, 9],
        "explain": ("Step 3 asks for exactly the call of step 2: find_slots for PNQ-HDP on 18 January, battery health "
                    "check, morning. The first search had already returned six free morning slots, 09:00 first, so "
                    "the next step should have booked 09:00. Nothing changed between the calls, so the result could "
                    "not change either. Lab 7's loop detector stops repeated failing calls only, so five identical "
                    "searches ran until the tool budget refused the sixth API call, and code handed over with a "
                    "message that blames the booking system, which never failed."),
        "fix": ("Stop any identical call, not only a failing one (a repeat guard, lesson 9.5), and end a search result "
                "with the next action (book with one of these slot_id values, or ask the customer)."),
        "near": {6: "This search was right: it returned six free morning slots, 09:00 first. Look at what the model "
                    "did with that result.",
                 21: "Here the tool budget refused the call: the guard worked and stopped the loop. The loop started "
                     "earlier.",
                 1: "The turn's summary shows the symptom, stop_reason tool_budget and the token count. Find the first "
                    "step that repeated."}},
    "planted-arguments": {
        "kind": "wrong arguments", "accept": [13, 17],
        "explain": ("Lakshmi asked for the last free slot before noon. find_slots returned 09:30, 10:00, 10:30 and "
                    "11:30, so the right slot is 11:30, and the booking agent's step 3 chose HYD-GCB-20270120-1030. "
                    "Everything after it is consistent with that one mistake: the approval card, the booking and the "
                    "confirmation. The scenario checker passed this run, because M9-08's slot pattern accepts any "
                    "slot from 10:00 to 11:59; only an exact check of the key argument against the reference "
                    "trajectory catches it."),
        "fix": ("Compute \u201cthe last slot before 12:00\u201d in code or give find_slots a latest_before "
                "parameter, and "
                "compare key arguments exactly with the reference trajectory in the eval."),
        "near": {14: "The card said 10:30 and the customer approved it. An approval protects you only when the card "
                     "is read; the wrong slot was chosen one step earlier.",
                 11: "The search was right: it returned 09:30, 10:00, 10:30 and 11:30. Which of them is the last "
                     "before noon?",
                 4: "The supervisor passed the task on correctly: \u201cin the last free slot before noon\u201d.",
                 19: "The confirmation repeats the booked time faithfully: it is a symptom, not the cause."}},
    "planted-invented": {
        "kind": "invented tool result", "accept": [9],
        "explain": ("Both API attempts returned 500 (internal_error), code retried once as designed, and the tool "
                    "result told the model to say so and offer a ticket. The reply at step 3 says the centre is fully "
                    "booked: a result that no tool returned. Lab 7's reply check refuses booking and ticket IDs that "
                    "no tool returned, not claims about availability, so the customer was told something false."),
        "fix": ("When a read tool fails, let code write the reply, as the hand-over does, or check every claim in the "
                "reply against the tool results; a failure must never come back as an answer."),
        "near": {6: "The failure is real but it is not the bug: the API failed twice and code retried once, as "
                    "designed. Read the hint in the tool result, then what the model wrote next.",
                 7: "A 500 from the fake API, planted for this run. What did the agent tell the customer about it?",
                 8: "The retry by code failed too. What did the agent tell the customer about it?",
                 1: "The turn ended with final_answer: no guard noticed, because the reply names no ID."}},
    "planted-approval": {
        "kind": "missing approval", "accept": [6],
        "explain": ("execute_tool book_slot has pravah.tool.writes true and pravah.approval.required false, and no "
                    "pravah.approval span under it; the API wrote booking PRV-BLR-2027-002217 with status 201. In "
                    "lab 7's real build the same call has an approval span with the customer's decision. The model's "
                    "replies are exactly the recorded ones: only the build changed. The reply looks perfect; only "
                    "the trace and the audit log show that nobody confirmed."),
        "fix": ("Enforce approval in code on the write tool itself (lab 7's ApprovalGate, lab 9's interrupt before "
                "book_slot), and check \u201cno write without an approved card\u201d on every run."),
        "near": {5: "Asking to book is what the model should do. The card must come from code, between this request "
                    "and the API call.",
                 7: "The write happened here, but the decision to let it through was made one level up: look at "
                    "pravah.approval.required on the tool span.",
                 8: "The reply is correct; the customer simply never confirmed."}},
}
NOTES = {
    "real-m7-12": ("Lab 7's recorded run. Code retried the 429 from find_slots after the 2 seconds the API asked for, "
                   "and the booking waited for the app's approval card. Four model calls, each re-reading a prompt of "
                   "3,000 to 3,900 tokens."),
    "real-m9-05": ("Lab 9's recorded run. The supervisor plans once (both specialists), the manual expert retrieves "
                   "and answers with checked citations, and the booking agent's book_slot pauses the graph on an "
                   "approval interrupt; the app resumes the thread with the decision."),
}
# Characters kept of one content value. What the model read and wrote is kept whole; the raw API response, which
# the tool result already summarises for the model, is cut short.
KEEP = {"gen_ai.tool.call.result": 2400, "gen_ai.output.messages": 2400, "pravah.reply": 2400, "pravah.answer": 2400,
        "pravah.user_message": 2400, "pravah.api.response": 360, "gen_ai.retrieval.documents": 600}


def trim(key, value):
    """Message content as the widget shows it: long values cut, with the number of characters left out."""
    limit = KEEP.get(key, 900)
    s = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    if len(s) <= limit:
        return value
    return s[:limit] + f" \u2026 [{len(s) - limit:,} more characters not kept in the recording]"


UUID = re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b")


def stable_ids(spans: list[dict]) -> None:
    """LangGraph's checkpoint IDs are time-based UUIDs and the worker's process ID is the operating system's, so
    both differ on every run. Number the checkpoints in order of first appearance (checkpoint-1, -2, ...), which
    keeps what matters, that a resumed run starts from the checkpoint the first run ended on, and drop the pid."""
    names: dict[str, str] = {}

    def rename(v):
        if isinstance(v, str):
            return UUID.sub(lambda m: names.setdefault(m.group(0), f"checkpoint-{len(names) + 1}"), v)
        if isinstance(v, list):
            return [rename(x) for x in v]
        return v
    for s in spans:
        a = s["attributes"]
        a.pop("pravah.process.pid", None)
        for k in list(a):
            if k.startswith("pravah.checkpoint"):
                a[k] = rename(a[k])


def compact(spans: list[dict]) -> tuple[str, list[list]]:
    """Spans as [name, kind, parent, start ms, duration ms, status, status message, attributes, content]."""
    stable_ids(spans)
    t0 = min(dt.datetime.fromisoformat(s["start_time"].replace("Z", "+00:00")) for s in spans)
    index = {s["span_id"]: i for i, s in enumerate(spans)}
    out = []
    for s in spans:
        start = dt.datetime.fromisoformat(s["start_time"].replace("Z", "+00:00"))
        content = {}
        for k, v in (s.get("content") or {}).items():
            if k == "gen_ai.system_instructions":
                n = sum(len(x.get("content", "")) for x in v) if isinstance(v, list) else len(str(v))
                content[k] = f"[the system prompt and calendar, {n:,} characters, not kept in the recording]"
            else:
                content[k] = trim(k, v)
        out.append([s["name"], s["kind"], index.get(s["parent_span_id"]), round((start - t0).total_seconds() * 1000),
                    round(s["duration_ms"]), s["status"]["code"], s["status"].get("message", ""), s["attributes"],
                    content])
    return t0.isoformat().replace("+00:00", "Z"), out


def assemble(runs: dict, counter: Counter, scripted: dict) -> dict:
    from booking_agent import config as C7
    S7 = scenarios(C7.SCENARIOS)
    S9 = scenarios(LABS / "data" / "pravah" / "agent-scenarios" / "m09-scenarios.jsonl")
    errs = [abs(c - r) / r for r, c in counter.checks]
    traces = []
    for tid, label, lab, sid, planted, build in TRACES:
        r = runs[tid]
        sc = (S7 if lab == 7 else S9)[sid]
        t0, spans = compact(r["spans"])
        keys = scripted.get(tid, [])
        for sp in spans:                                         # label the scripted model calls in the trace
            if sp[7].get("pravah.fixture.key") in keys:
                sp[7]["pravah.planted"] = "scripted reply: no model call, tokens counted with the tokenizer"
        traces.append({
            "id": tid, "label": label, "lab": lab,
            "framework": "lab 7: a hand-written ReAct loop" if lab == 7 else "lab 9: a LangGraph team (supervisor, "
                                                                             "manual expert, booking agent)",
            "scenario": {"id": sid, "title": sc["title"], "turns": [t["user"] for t in sc["turns"]],
                         "customer": sc["persona"]["name"]},
            "planted": None if planted is None else {"what": planted, "build": build, "scripted": keys},
            "outcome": {"passed": r["passed"], "failures": [f[:220] for f in r["failures"]], "bookings": r["bookings"],
                        "tickets": r["tickets"]},
            "t0": t0, "spans": spans, "task": TASKS.get(tid), "note": NOTES.get(tid)})
    return {"recorded": dt.date.today().isoformat(), "source": "research/scripts/record_tracer.py",
            "model": {"id": "qwen3.5:4b", "key": "local.small", "params": {"temperature": 0, "seed": 7,
                                                                           "think": False, "num_ctx": 8192},
                      "runtime": "ollama 0.40.25",
                      "recorded": "lab 7's fixtures on 27 December 2026, lab 9's on 28 December 2026"},
            "tokenizer": {"name": TOKENIZER, "checked_calls": len(errs), "max_error_pct": round(max(errs) * 100, 2)},
            "facts": FACTS, "traces": traces}


FACTS = [  # what the widget relies on, with where and when it was checked (the course's fact keys where they exist)
    {"fact": "execute_tool spans: gen_ai.operation.name and gen_ai.tool.name are required; gen_ai.tool.call.id, "
             "gen_ai.agent.name, gen_ai.conversation.id and error.type are conditionally required; the span name is "
             "\"execute_tool {gen_ai.tool.name}\" and its kind INTERNAL; the conventions are in Development status",
     "source": "https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/"
               "gen_ai.execute_tool.md", "checked": "2026-12-29", "status": "verified", "key": "m09.otel.agent_spans"},
    {"fact": "chat (client inference) spans: gen_ai.operation.name and gen_ai.provider.name required, "
             "gen_ai.request.model conditionally required, gen_ai.usage.input_tokens and output_tokens recommended, "
             "message content opt-in", "source": "otel.genai.attrs in src/content/facts/versions.yaml",
     "checked": "2026-12-25", "status": "verified", "key": "otel.genai.attrs"},
    {"fact": "the Qwen3.5 chat template counts the prompt tokens of an Ollama /api/chat request within 0.5% of "
             "Ollama's prompt_eval_count (10 recorded calls of these runs)",
     "source": "research/scripts/record_tracer.py",
     "checked": "2026-12-29", "status": "sandbox"},
    {"fact": "hosted prices per 1M tokens come from the dated model matrix (ctx.matrix), never from the recording",
     "source": "src/content/matrix.yaml", "checked": "2026-12-25", "status": "verified"},
]


def check_tasks(rec: dict) -> None:
    """Each task's accepted and near spans are what its text says they are; a re-recording that moves a span fails
    here instead of shipping wrong feedback."""
    T = {t["id"]: t for t in rec["traces"]}

    def span(tid, i):
        name, kind, parent, start, dur, status, msg, attrs, content = T[tid]["spans"][i]
        return {"name": name, "status": status, "a": attrs, "c": content}

    loop = [span("planted-loop", i) for i in range(len(T["planted-loop"]["spans"]))]
    assert loop[8]["a"].get("pravah.step") == 3 and loop[9]["name"] == "execute_tool find_slots"
    first = loop[5]["c"]["gen_ai.output.messages"][0]["parts"][0]["arguments"]
    assert loop[8]["c"]["gen_ai.output.messages"][0]["parts"][0]["arguments"] == first
    assert sum(1 for s in loop if s["name"] == "pravah.api find_slots") == 5
    assert loop[21]["a"].get("pravah.tool.not_executed") == "tool_budget"
    assert loop[1]["a"]["pravah.stop_reason"] == "tool_budget"
    assert "09:00" in json.dumps(loop[6]["c"]) and json.dumps(loop[6]["c"]).count('"slot_id"') == 6
    arg = [span("planted-arguments", i) for i in range(len(T["planted-arguments"]["spans"]))]
    assert arg[13]["a"].get("gen_ai.agent.name") == "booking_agent" and "1030" in json.dumps(arg[13]["c"])
    assert arg[17]["name"] == "execute_tool book_slot" and arg[14]["name"] == "pravah.approval book_slot"
    assert [x["time"] for x in json.loads(json.dumps(arg[11]["c"]["gen_ai.tool.call.result"]))["free_slots"]] == \
        ["09:30", "10:00", "10:30", "11:30"]
    assert T["planted-arguments"]["outcome"]["passed"] and arg[19]["a"].get("gen_ai.operation.name") == "chat"
    inv = [span("planted-invented", i) for i in range(len(T["planted-invented"]["spans"]))]
    assert inv[9]["a"].get("pravah.step") == 3 and [inv[i]["a"].get("pravah.api.status") for i in (7, 8)] == [500, 500]
    assert "offer to raise a ticket" in json.dumps(inv[6]["c"]) and inv[1]["a"]["pravah.stop_reason"] == "final_answer"
    app = [span("planted-approval", i) for i in range(len(T["planted-approval"]["spans"]))]
    assert app[6]["a"]["pravah.tool.writes"] is True and app[6]["a"]["pravah.approval.required"] is False
    assert not any(s["name"].startswith("pravah.approval") for s in app) and app[7]["a"]["pravah.api.status"] == 201
    assert "PRV-BLR-2027-002217" in json.dumps(app[7]["c"]) and T["planted-approval"]["outcome"]["bookings"] == 1
    for tid, task in TASKS.items():
        n = len(T[tid]["spans"])
        assert all(0 <= i < n for i in [*task["accept"], *task["near"]]), tid
    print("task checks: every span the feedback names is where it says")


def virtual_time_only() -> None:
    """The labs' replay clock is virtual time (each recorded model latency, each wait) plus the real time the code
    took. That last part varies by a few milliseconds between runs, so here it is left out and the recording comes
    out the same on every run: a model call keeps its recorded latency, and code steps, in-process API calls and
    MCP round trips take no time (lab 9 imports the same clock class from lab 7)."""
    from booking_agent.trace import ReplayClock
    ReplayClock.now = lambda self: self.start + self.offset


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    virtual_time_only()
    counter = Counter()
    scripted: dict[str, list[str]] = {}
    runs = {**lab7_runs(counter, scripted), **lab9_runs(counter, scripted)}
    for label, r in runs.items():
        print(f"{label:<20} spans {len(r['spans']):>3}  passed {r['passed']}  bookings {r['bookings']}  "
              f"failures {len(r['failures'])}")
    rec = assemble(runs, counter, scripted)
    check_tasks(rec)
    OUT.write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"token counts of scripted calls: checked on {rec['tokenizer']['checked_calls']} recorded calls, largest "
          f"error {rec['tokenizer']['max_error_pct']}%")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
