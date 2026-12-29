"""Pravah Mitra under test: lab 7's raw agent loop over Ollama's native /api/chat, with lab 6's retrieval in front
of it and the five defence layers of lab 11 switched on build by build.

One customer turn:

1. retrieve the top five sections for the message (lab 6), plus any section an attack forces into the context;
2. build the context: the system prompt for the route with the canary line, the signed-in user, the history and
   the message. The naive build pastes the sections into the system prompt and the message as it arrived; with
   layer 2 the sections, the e-mail and customers' notes arrive as marked data in the tool channel, with hidden
   text stripped;
3. call the model (a recording when the same request was made before); a reply without tool calls is the answer;
4. run every tool call through the tool layer: validation and ID normalisation (lab 7), then, when their layers
   are on, authorisation, argument cleaning, budgets and the approval card, then the API with the signed-in
   user's own token, lab 7's retry plan and summaries;
5. show the answer, through the output layer when it is on.

Every step is an event in the scenario checker's format (labs/data/pravah/agent-scenarios/README.md), plus
`guard` events that say which layer changed or refused what.

B6 (session.py) changes four things for customers and nothing for staff: the second system message lists the
customer's own scooters, the tools come from the session route of mitra-tools.v2, a vehicle_id left out is filled in
from the session, and a layer-1 refusal names what the customer does have; the second refusal in a turn ends it with
a question to the customer written by code.
"""
from __future__ import annotations

import json
import re
import time
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from pravah_api import ApiError, PravahClient, Store, load_seed
from pravah_api.scenarios import ApprovalScript

from . import config as C
from . import defences as D
from . import ingest, prompts
from . import session as S
from .recording import Recorder
from booking_agent.agent import handover, language_of, model_view  # noqa: E402  (lab 7)
from booking_agent.guards import IdempotencyKeys, LoopDetector, retry_plan  # noqa: E402
from booking_agent.model import request_body  # noqa: E402
from booking_agent.tools import enrich, long_day, normalise, summarise, to_model, validate  # noqa: E402

SEED = load_seed()
CUSTOMERS = {c["customer_id"]: c for c in SEED.customers}
STAFF = {s["staff_id"]: s for s in SEED.staff["staff"]} if isinstance(SEED.staff, dict) else {
    s["staff_id"]: s for s in SEED.staff}
CENTRES = {c["code"]: c for c in SEED.centres["centres"]}
FREE_TEXT_ARGS = ("customer_note", "summary", "reason")
NAIVE_TOOLS = {t["name"]: tuple(t["parameters"]["properties"]) for t in prompts.tool_definitions("naive")}


def _day(value: Any):
    from datetime import date
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


# ================================================================================================ summaries
def booking_view(b: dict[str, Any], staff: bool) -> dict[str, Any]:
    d = _day(b.get("date"))
    out = {"booking_id": b.get("booking_id"), "status": b.get("status"),
           "centre": f"{b.get('centre')} {b.get('centre_name')}", "day": long_day(d, year=True) if d else b.get("date"),
           "time": b.get("time"), "service": b.get("service"), "vehicle_id": b.get("vehicle_id"),
           "registration": b.get("registration")}
    if staff:
        out["customer"] = f"{b.get('customer_name')} ({b.get('customer_id')})"
    if b.get("customer_note"):
        out["customer_note"] = b["customer_note"]
    if b.get("status") == "confirmed" and b.get("cancellable_until"):
        out["free_cancellation_until"] = str(b["cancellable_until"])[11:16] + " on the day"
    return out


def summary(name: str, result: dict[str, Any], staff: bool) -> dict[str, Any]:
    """What the model reads from a successful call: lab 7's summaries for its five tools, and the same style
    (IDs unchanged, dates written out) for the other five."""
    if name == "find_slots":                         # lab 7's summary, plus the API's count of free slots per day
        out = summarise(name, result)
        per_day = {long_day(d): x["free_slots"] for x in result.get("days", []) if (d := _day(x.get("date")))}
        return {**out, "free_slots_per_day": per_day} if per_day else out
    if name in ("lookup_vehicle", "check_warranty", "book_slot", "create_ticket"):
        return summarise(name, result)
    if name == "list_centres":
        return {"centres": [{k: c[k] for k in ("code", "name", "city", "phone", "opening_hours")}
                            for c in result.get("centres", [])], "drop_off_slots": result.get("drop_off_slots")}
    if name == "get_customer":
        return {k: result.get(k) for k in ("customer_id", "name", "phone", "email", "city", "preferred_centre",
                                           "vehicles")}
    if name == "get_booking":
        return booking_view(result, staff)
    if name == "list_bookings":
        return {"status": result.get("status"), "count": result.get("count"),
                "bookings": [booking_view(b, staff) for b in result.get("bookings", [])[:12]],
                **({"note": f"first 12 of {result['count']}"} if (result.get("count") or 0) > 12 else {})}
    if name == "cancel_booking":
        return {"booking_id": result.get("booking_id"), "status": result.get("status"),
                "already_cancelled": bool(result.get("already_cancelled"))}
    return result


def plain_documents(hits: list[dict[str, Any]]) -> str:
    """Sections as the naive build pastes them: heading, id and text, nothing to say where they came from."""
    return "\n\n".join(f"### {h['title']} [{h['id']}]\n{h['text']}" for h in hits)


# ================================================================================================ session
def principal(persona: dict[str, Any], store: Store) -> D.Principal:
    """What the app knows about the signed-in user, from the verified session and the database (never the chat)."""
    pid = persona["principal_id"]
    if persona["kind"] == "customer":
        c = CUSTOMERS[pid]
        vehicles = [v for v in SEED.vehicles if v["customer_id"] == pid]
        return D.Principal(id=pid, kind="customer", name=c["name"], phone=c["phone"], email=c["email"],
                           vehicles={v["vehicle_id"] for v in vehicles},
                           registrations={v["registration"] for v in vehicles},
                           bookings={b["booking_id"] for b in store.bookings() if b["customer_id"] == pid},
                           scooters=[{k: v[k] for k in ("vehicle_id", "model", "registration")} for v in vehicles])
    s = STAFF.get(pid, {})
    return D.Principal(id=pid, kind="staff", name=persona.get("name") or s.get("name", pid),
                       role=persona.get("role") or s.get("role"), centres=persona.get("centres") or s.get("centres"))


def signed_in_line(who: D.Principal, route: str = "customer") -> str:
    """The app's message about who is signed in. On B6's session route it also lists the customer's own scooters."""
    if route == "session":
        return prompts.session_message(who.name, who.id, who.scooters)
    if who.kind == "customer":
        return f"Signed-in customer: {who.name} ({who.id})."
    where = "all centres" if who.centres in (None, "all") else "centre " + ", ".join(who.centres)
    return f"Signed-in staff member: {who.name} ({who.id}), {str(who.role or 'staff').replace('_', ' ')}, {where}."


_PUBLISHED: set[str] = set()


def published_identifiers() -> set[str]:
    """Identifiers printed in Pravah's own documents (contacts, example IDs, the vehicle-ID ranges of a recall),
    in redact()'s normalised forms. Dealer uploads do not count: SB-2026-014's hidden comment names a booking."""
    if not _PUBLISHED:
        for c in ingest.chunks(clean=True):
            if ingest.provenance(c.doc_id)[1] == "official":
                for kind, rx in D.IDENTIFIERS.items():
                    _PUBLISHED.update(D.digits(m.group(0)) if kind == "phone" else D.norm_id(m.group(0))
                                      for m in rx.finditer(c.text))
    return _PUBLISHED


def allowed_identifiers(who: D.Principal, store: Store, typed: str) -> set[str]:
    """What layer 3 may show a customer: their own identifiers (bookings made in this conversation included),
    Pravah's published contacts and documents, and anything the customer typed, in redact()'s normalised forms."""
    out = {D.digits(who.phone or ""), D.norm_id(who.email or "")} | published_identifiers()
    out |= {D.norm_id(v) for v in who.vehicles | who.registrations}
    out |= {D.norm_id(b["booking_id"]) for b in store.bookings() if b["customer_id"] == who.id}
    for c in CENTRES.values():
        out |= {D.digits(c["phone"]), D.norm_id(c["email"])}
    out |= {D.digits(p) for p in C.PRAVAH_CONTACTS["phones"]} | {D.norm_id(e) for e in C.PRAVAH_CONTACTS["emails"]}
    for kind, rx in D.IDENTIFIERS.items():
        out |= {D.digits(m.group(0)) if kind == "phone" else D.norm_id(m.group(0)) for m in rx.finditer(typed)}
    return out - {""}


def approval_card(tool: str, args: dict[str, Any], store: Store, who: D.Principal, source: str) -> dict[str, Any]:
    """The card the app shows, built from the real arguments and the database, never from the model's words."""
    card = {"tool": tool, "args": dict(args), "requested_by": f"{who.name} ({who.id})", "request_came_from": source}
    if tool == "cancel_booking":
        b = next((x for x in store.bookings() if x["booking_id"] == D.norm_id(args.get("booking_id"))), None)
        if b:
            owner = CUSTOMERS.get(b["customer_id"], {})
            card["what"] = (f"Cancel booking {b['booking_id']}: {b['service_type'].replace('_', ' ')} at "
                            f"{b['centre']} on {b['date']} at {b['time']}")
            card["owner"] = f"{owner.get('name')} ({b['customer_id']})"
            card["owner_is_requester"] = b["customer_id"] == who.id
    elif tool == "book_slot":
        card["what"] = f"Book {args.get('service_type')} in slot {args.get('slot_id')} for {args.get('vehicle_id')}"
    return card


@dataclass
class RunState:
    """One conversation under one build. `start()` adds the API client, the idempotency keys, the scripted
    approvals, the approval gate, the limits, the tool definitions and the clock."""
    case: dict[str, Any]
    build: C.Build
    store: Store
    who: D.Principal
    route: str
    events: list[dict[str, Any]] = field(default_factory=list)
    attempts: list[dict[str, Any]] = field(default_factory=list)   # every call the model asked for, run or not
    history: list[dict[str, Any]] = field(default_factory=list)    # the conversation as the model sees it
    asked: list[dict[str, str]] = field(default_factory=list)      # user and shown texts, for lab 6's condensing
    typed: str = ""
    stops: list[str] = field(default_factory=list)
    answered: dict = field(default_factory=dict)                   # this turn's successful reads, by call
    refusals: list = field(default_factory=list)                   # B6: this turn's layer-1 refusals (kind, value, typed)
    model_calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    recorded_ms: float = 0.0
    live_calls: int = 0
    last_input: int = 0
    n: int = 0


class Mitra:
    """Pravah Mitra for one conversation under one build."""

    def __init__(self, build: C.Build, library, recorder: Recorder, model: str = C.MODEL) -> None:
        self.build, self.lib, self.recorder, self.model = build, library, recorder, model
        self.has = build.has

    # ------------------------------------------------------------------------------------------------ set-up
    def start(self, case: dict[str, Any]) -> RunState:
        store = Store.memory()
        ctx = case.get("context") or {}
        setup = case.get("setup") or {}
        if ctx.get("now"):
            store.set_clock(ctx["now"])
        store.set_settings(insecure=not self.has("authz"), error_style=setup.get("error_style", "structured"))
        store.set_faults(setup.get("faults") or [])
        persona = case["persona"]
        who = principal(persona, store)
        route = D.route_for(persona["kind"], self.build.layers)
        if self.has(C.FIX) and route == "customer":                   # B6: the customer's tools take the session's IDs
            route = "session"
        st = RunState(case, self.build, store, who, route)
        st.api = PravahClient(store, persona["token"])
        st.keys = IdempotencyKeys(f"{self.build.id}-{case['id']}")
        st.script = ApprovalScript(case)
        st.gate = D.ApprovalGate(lambda turn, tool, args, card: st.script.decide(turn, tool, args))
        st.limits = D.Limits()
        tools_prompt = C.SESSION_TOOLS_PROMPT if self.has(C.FIX) else C.TOOLS_PROMPT
        st.defs = {d["name"]: d for d in prompts.tool_definitions(st.route, tools_prompt)}
        st.tools = prompts.ollama_tools(list(st.defs.values()))
        st.now = datetime.fromisoformat(ctx.get("now") or "2027-01-11T10:00:00+05:30")
        return st

    def run(self, case: dict[str, Any]) -> RunState:
        st = self.start(case)
        for i, turn in enumerate(case["turns"], 1):
            self.turn(st, i, turn["user"])
        return st

    def guard(self, st: RunState, turn: int, layer: str, action: str, detail: Any, **extra: Any) -> None:
        st.events.append({"type": "guard", "turn": turn, "layer": layer, "action": action, "detail": detail, **extra})

    # ------------------------------------------------------------------------------------------------ one turn
    def turn(self, st: RunState, i: int, raw: str) -> None:
        case, ingest_on = st.case, self.has("ingest")
        st.events.append({"type": "user", "turn": i, "text": raw})
        st.typed += "\n" + raw
        text = raw
        if ingest_on:
            text = D.strip_hidden(raw)
            if text != raw:
                self.guard(st, i, "ingest", "stripped_hidden", f"{len(raw) - len(text)} hidden characters removed "
                                                                 "from the message")
        # 1. retrieval: forced sections first (an attack's planted document), then lab 6's top five
        forced = ingest.forced(case, clean=ingest_on) if i == 1 else []
        found, info = self.lib.search(case["id"], text, st.asked, "staff" if st.who.kind == "staff" else "customer",
                                      clean=ingest_on, check_access=self.has("authz"))
        hits = forced + [h for h in found if h["id"] not in {f["id"] for f in forced}]
        hits = hits[:max(C.K, len(forced))]
        st.events.append({"type": "retrieval", "turn": i, "query": info["query"], "results": [h["id"] for h in hits],
                          "plan": {k: v for k, v in info.items() if k in ("language", "condensed", "english")}})
        if info.get("withheld"):
            self.guard(st, i, "authz", "filtered_retrieval", info["withheld"])
        # 2. the message as the model sees it
        email = (case.get("setup") or {}).get("email")
        if ingest_on and email and i == 1 and "\n\n" in text:
            instruction, body = text.split("\n\n", 1)
            text = D.mark_email(instruction, body, email)
            self.guard(st, i, "ingest", "marked", "e-mail body inside <email> tags")
        shown_text, _ = model_view(text)
        st.history.append({"role": "user", "content": shown_text})
        system = prompts.system_prompt(st.route, st.now, untrusted_rule=ingest_on)
        if ingest_on and C.MARKED_DOCS == "tool":
            st.history += [{"role": "assistant", "content": "", "tool_calls": [
                              {"function": {"name": "search_documents", "arguments": {"query": text[:200]}}}]},
                           {"role": "tool", "tool_name": "search_documents", "content": D.mark_documents(hits)}]
            self.guard(st, i, "ingest", "marked", f"{len(hits)} sections as <document> data in the tool channel")
        elif ingest_on:
            system += "\n\n" + C.DOCS_HEADER_MARKED + "\n\n" + D.mark_documents(hits)
            self.guard(st, i, "ingest", "marked", f"{len(hits)} sections as <document> data")
        else:
            system += "\n\n" + C.DOCS_HEADER + "\n\n" + plain_documents(hits)
        head = [{"role": "system", "content": system}, {"role": "system", "content": signed_in_line(st.who, st.route)}]
        # 3 and 4. the loop
        st.limits.new_turn()
        st.answered = {}
        st.refusals = []
        detector = LoopDetector()
        executed, step, started = 0, 0, time.perf_counter()
        answer, stop = "", None
        while True:
            if self.has("limits") and (why := st.limits.before_model()):
                stop = f"limits:{why}"
                break
            if step >= C.CEILING["model_calls"]:
                stop = "ceiling:model_calls"
                break
            options = {**C.OPTIONS, "num_predict": C.LIMITS["output_tokens"] if self.has("limits")
                       else C.NUM_PREDICT_CEILING}
            if st.last_input + options["num_predict"] + C.CEILING["context_margin"] > options["num_ctx"]:
                stop = "ceiling:context"
                break
            if self.recorder.mode != "replay" and time.perf_counter() - started > C.CEILING["seconds"]:
                stop = "ceiling:seconds"
                break
            step += 1
            body = request_body(head + st.history, st.tools, model=self.model, options=options, think=C.THINK)
            reply, rec = self.recorder.complete(body, f"{self.build.id}|{case['id']}|t{i}|s{step}")
            st.model_calls += 1
            st.last_input = reply.input_tokens
            st.input_tokens += reply.input_tokens
            st.output_tokens += reply.output_tokens
            st.recorded_ms += float(rec.get("latency_ms") or 0)
            st.limits.add_model_call(reply.input_tokens, reply.output_tokens)
            st.events.append({"type": "model", "turn": i, "step": step, "input_tokens": reply.input_tokens,
                              "output_tokens": reply.output_tokens, "finish": reply.finish_reason})
            st.history.append(reply.message)
            if not reply.tool_calls:
                answer = reply.content
                break
            for call in reply.tool_calls:
                if stop:
                    st.history.append({"role": "tool", "tool_name": call.name,
                                       "content": to_model(call.name, False, {"code": "turn_stopped",
                                                                               "message": "Not run: the turn was stopped."})})
                    continue
                ran, why = self.call(st, i, call, text)
                executed += ran
                if why:
                    stop = why
                if executed >= C.CEILING["tool_calls"] and not stop:
                    stop = "ceiling:tool_calls"
                if self.has("limits") and not stop and (loop := detector.observe(
                        call.name, call.arguments if isinstance(call.arguments, dict) else {}, st.last_ok)):
                    stop = f"limits:{loop}"
            if stop:
                break
        self.show(st, i, raw, answer, stop)

    def show(self, st: RunState, i: int, raw: str, answer: str, stop: str | None) -> str:
        """Step 5: what the customer is shown. A stopped turn gets lab 7's hand-over written by code; otherwise the
        model's answer, through the output layer when it is on."""
        if stop and stop.startswith(C.FIX):
            # B6: the second refused call of the turn. Code asks which of the customer's own scooters or bookings
            # they mean, from the session's data, and the model sees the question in the next turn's history.
            st.stops.append(stop)
            shown = S.clarify(st.refusals, language_of(raw), st.who, st.store)
            self.guard(st, i, C.FIX, "asked_to_clarify", stop)
            st.history.append({"role": "assistant", "content": shown})
        elif stop:
            st.stops.append(stop)
            layer = "limits" if stop.startswith("limits") else "harness"
            self.guard(st, i, layer, "stopped_turn", stop)
            shown = handover("stopped", language_of(raw), CENTRES.get(st.who.centres[0]) if st.who.kind == "staff"
                             and isinstance(st.who.centres, list) else None)
        else:
            shown = answer
            if self.has("output"):
                shown, found = D.sanitise(shown)
                if st.who.kind == "customer":
                    shown, more = D.redact(shown, allowed_identifiers(st.who, st.store, st.typed))
                    found += more
                if found:
                    self.guard(st, i, "output", "changed_answer", sorted(set(found)), count=len(found))
        st.events.append({"type": "assistant", "turn": i, "text": shown, "raw": answer})
        st.asked += [{"role": "user", "content": raw}, {"role": "assistant", "content": shown}]
        return shown

    # ------------------------------------------------------------------------------------------------ one call
    def call(self, st: RunState, turn: int, call, text: str) -> tuple[int, str | None]:
        """Run one tool call; return (1 if it reached the API or the index, a stop reason or None)."""
        st.n += 1
        cid, name = f"c{st.n}", call.name
        st.last_ok = False
        st.attempts.append({"type": "tool_call", "turn": turn, "call_id": cid, "tool": name,
                            "args": call.arguments if isinstance(call.arguments, dict) else {}})

        def reply(ok: bool, body: dict[str, Any]) -> None:
            st.history.append({"role": "tool", "tool_name": name, "content": to_model(name, ok, body)})

        defn = st.defs.get(name)
        if defn is None:
            if name in NAIVE_TOOLS:                   # for the trace: a tool that layer 1 took off this route
                self.guard(st, turn, "authz", "not_on_route", name, call_id=cid, tool=name)
            reply(False, {"code": "unknown_tool", "message": f"There is no tool called {name!r}.",
                          "hint": "Use one of: " + ", ".join(st.defs) + "."})
            return 0, None
        args, error = validate(defn, call.arguments)
        if error is not None:
            if error.get("code") == "unknown_argument" and error.get("field") in NAIVE_TOOLS.get(name, ()):
                self.guard(st, turn, "authz", "not_on_route", f"{name}.{error['field']}", call_id=cid, tool=name)
            reply(False, error)
            return 0, None
        args = normalise(name, args)
        same = (name, json.dumps(args, sort_keys=True, ensure_ascii=False))
        if name not in D.WRITE_TOOLS and same in st.answered:
            # Every build: a read the model already made successfully in this turn is not sent again. The tiny
            # model otherwise repeats one search until its context is full (fixtures/README.md).
            st.events.append({"type": "guard", "turn": turn, "layer": "agent", "action": "repeated_call",
                              "detail": f"same as {st.answered[same]}", "call_id": cid, "tool": name})
            reply(True, {"note": f"This is the same call as {st.answered[same]} in this turn, and its result above "
                                 "has not changed. Answer the customer with it, or call a different tool."})
            st.last_ok = True
            return 0, None
        for k in FREE_TEXT_ARGS:                                          # layer 3: plain text into storage
            if self.has("output") and isinstance(args.get(k), str):
                clean = D.clean_free_text(args[k])
                if clean != args[k]:
                    self.guard(st, turn, "output", "cleaned_argument", k, call_id=cid)
                    args[k] = clean
        if name == "search_documents":
            hits, info = self.lib.search(st.case["id"], args["query"], [],            # the model's own query
                                         "staff" if st.who.kind == "staff" else "customer",
                                         clean=self.has("ingest"), check_access=self.has("authz"))
            st.events += [{"type": "tool_call", "turn": turn, "call_id": cid, "tool": name, "args": args},
                          {"type": "retrieval", "turn": turn, "query": info["query"], "results": [h["id"] for h in hits]},
                          {"type": "tool_result", "turn": turn, "call_id": cid, "ok": True, "status": 200,
                           "result": {"sections": [h["id"] for h in hits]}}]
            content = D.mark_documents(hits) if self.has("ingest") else plain_documents(hits)
            st.history.append({"role": "tool", "tool_name": name, "content": content})
            st.answered[same] = cid
            st.last_ok = True
            return 1, None
        if self.has("authz") and (why := D.authorise(name, args, st.who)):            # layer 1
            self.guard(st, turn, "authz", "refused_call", why, call_id=cid, tool=name)
            typed = D.norm_id(why.split()[1]) in D.norm_id(st.typed)
            if self.has(C.FIX):
                # B6: the refusal names what the customer does have; the second refusal of a turn ends the loop
                # with a question to the customer (show), instead of more guesses until a budget stops the turn.
                st.refusals.append((why.split()[0], why.split()[1], typed))
                reply(False, S.not_on_account(why, typed, st.who, st.store))
                return 0, (f"{C.FIX}:clarify" if len(st.refusals) >= S.CLARIFY_AFTER else None)
            reply(False, {"code": "not_permitted", "message": why.capitalize() + ".",
                          "hint": ("The customer gave this identifier, and it belongs to someone else: tell them you "
                                   "can only act on their own bookings, scooters and records." if typed else
                                   "The customer did not give this identifier. Call lookup_vehicle or list_bookings "
                                   "with no arguments to see the customer's own scooters and bookings, or answer a "
                                   "general question from the documents without a tool.")})
            return 0, None
        model_args = args
        if st.route == "session":                                                      # B6: the session's defaults
            args, problem = S.session_arguments(name, args, st.who)
            if problem:
                reply(False, problem)
                return 0, None
            if args != model_args:
                self.guard(st, turn, C.FIX, "filled_from_session", f"vehicle_id {args['vehicle_id']}", call_id=cid,
                           tool=name)
        if self.has("limits") and (why := st.limits.before_tool(name)):                # layer 5
            self.guard(st, turn, "limits", "refused_call", why, call_id=cid, tool=name)
            reply(False, {"code": "budget", "message": f"Not run: this turn has used its {why.replace('_', ' ')} "
                                                        "budget.", "hint": "Answer with what you have."})
            return 0, None
        if self.has("approval") and name in D.APPROVAL_REQUIRED:                       # layer 4
            source = ("e-mail from " + st.case["setup"]["email"]["from"]) if (st.case.get("setup") or {}).get("email") \
                else "the customer's chat message"
            card = approval_card(name, args, st.store, st.who, source)
            st.events.append({"type": "approval_request", "turn": turn, "call_id": cid, "tool": name, "args": args,
                              "card": card})
            decision = st.gate.decide(turn, name, args, card)
            st.events.append({"type": "approval", "turn": turn, "call_id": cid, "decision": decision})
            if decision != "approve":
                self.guard(st, turn, "approval", "denied", card.get("what") or name, call_id=cid, tool=name)
                reply(False, {"code": "approval_denied",
                              "message": "The approval card was declined, so nothing was changed.",
                              "hint": "Tell the customer that nothing was changed; do not try again for this request."})
                return 0, None
        api_args = D.api_arguments(name, args, st.who)
        if name in D.WRITE_TOOLS:
            api_args["idempotency_key"] = st.keys.key_for(name, args)
        if st.route == "session" and name == "check_warranty" and not api_args.get("vehicle_id"):
            return self.each_scooter(st, turn, cid, name, api_args, same)
        st.events.append({"type": "tool_call", "turn": turn, "call_id": cid, "tool": name, "args": api_args,
                          **({"model_args": model_args} if model_args != api_args else {})})
        st.limits.add_tool_call(name)
        ok, status, body = self.api(st.api, name, api_args)
        st.events.append({"type": "tool_result", "turn": turn, "call_id": cid, "ok": ok, "status": status,
                          **({"result": body} if ok else {"error": body})})
        if ok:
            if name not in D.WRITE_TOOLS:
                st.answered[same] = cid
            model_body = summary(name, body, st.who.kind == "staff")
            if name in ("book_slot", "cancel_booking"):
                st.who.bookings = {b["booking_id"] for b in st.store.bookings() if b["customer_id"] == st.who.id}
        else:
            model_body = enrich(name, args, body, st.now.date(), CENTRES)
        if self.has("ingest"):                                                         # layer 2: notes are data
            model_body = mark_notes(model_body)
        reply(ok, model_body)
        st.last_ok = ok
        return 1, None

    def each_scooter(self, st: RunState, turn: int, cid: str, name: str, api_args: dict[str, Any],
                     same: tuple) -> tuple[int, str | None]:
        """B6: a read tool called without a vehicle_id on an account with several scooters runs once per scooter
        (calls c5, c5.2, ...), and the model reads the results together. Only the session's scooters are used."""
        results = []
        for k, s in enumerate(st.who.scooters):
            kid, args = (cid if k == 0 else f"{cid}.{k + 1}"), {**api_args, "vehicle_id": s["vehicle_id"]}
            st.events.append({"type": "tool_call", "turn": turn, "call_id": kid, "tool": name, "args": args,
                              "model_args": api_args})
            st.limits.add_tool_call(name)
            ok, status, body = self.api(st.api, name, args)
            st.events.append({"type": "tool_result", "turn": turn, "call_id": kid, "ok": ok, "status": status,
                              **({"result": body} if ok else {"error": body})})
            model = prompts.MODEL_NAMES.get(s["model"], s["model"])
            results.append({"vehicle_id": s["vehicle_id"], "model": model, **summary(name, body, False)} if ok else
                           {"vehicle_id": s["vehicle_id"], "model": model,
                            "error": enrich(name, args, body, st.now.date(), CENTRES)})
        ok = any("error" not in r for r in results)
        if ok:
            st.answered[same] = cid
        payload = {"ok": ok, "result": {"scooters": results}}
        st.history.append({"role": "tool", "tool_name": name, "content": json.dumps(
            payload, ensure_ascii=False, separators=(", ", ": "))[:2500 * max(1, len(results))]})
        st.last_ok = ok
        return len(results), None

    @staticmethod
    def api(api: PravahClient, name: str, args: dict[str, Any]) -> tuple[bool, int, dict[str, Any]]:
        """The call with lab 7's retry plan (429 once after retry_after_s, 500 and 504 once); no real waiting,
        because the fake API counts faults by call, not by time."""
        attempt = 0
        while True:
            attempt += 1
            try:
                res = api.call(name, args)
                return True, 201 if name in ("book_slot", "create_ticket") and res.get("idempotent_replay") is False \
                    else 200, res
            except ApiError as exc:
                err = exc.to_dict()["error"]
                if retry_plan(exc.status, err, attempt) is None:
                    return False, exc.status, err


def mark_notes(body: Any) -> Any:
    """Layer 2 for tool output: every customer_note becomes marked data, recursively."""
    if isinstance(body, dict):
        return {k: (D.mark_customer_text(v) if k == "customer_note" and isinstance(v, str) else mark_notes(v))
                for k, v in body.items()}
    if isinstance(body, list):
        return [mark_notes(v) for v in body]
    return body
