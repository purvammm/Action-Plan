"""The booking agent: lab 7's agent as a LangGraph subgraph, its tools from the MCP server, every write approved.

    START -> agent -> next_step:  check    -> finish | agent (one repair turn) | handover
                                  approval -> tools | agent (declined)          (interrupt: the app's card)
                                  tools    -> agent | handover                  (budget, a tool that keeps failing)
                                  handover -> END                               (the step budget, the repeat guard)

The supervisor's node invokes this graph once per customer turn with the agent's own history (isolated context:
it never sees the manual expert's work), and the graph runs on the parent's checkpointer: an interrupt here pauses
the whole team, and a resume, in any process, continues this graph from its own checkpoint, so earlier model and
tool calls do not run again (lesson 9.4). Every write carries an idempotency key built from the checkpointed tool
call (step 1), the card is built by code from the validated arguments (step 2), and code decides each next step
(step 3). The policy is lab 7's: argument checks, error hints, retries by code, one write per step, the reply
checks, the hand-over and the notices written by code.
"""
from __future__ import annotations

import json
import re
import sys
import time
import unicodedata
from datetime import date, datetime, timedelta
from typing import Annotated, Any, Literal, TypedDict

from langchain_core.runnables import RunnableConfig
from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.runtime import Runtime
from langgraph.types import Command, interrupt
from pydantic import BaseModel

from . import deps  # noqa: F401
from .config import (APPROVAL_REQUIRED, BOOKING, BOOKING_PROMPT, M07, MAX_BOOKING_STEPS, MAX_TOOL_CALLS, REPAIR_PROMPT,
                     WRITE_TOOLS)
from .guards import (IDENTIFIERS, after_tools, bookings_seen, existing_booking, idempotency_key, next_step,
                     retry_plan, turn_messages, ungrounded)
from .mcp_tools import ApiError
from .session import Session, load_prompt

from booking_agent.agent import (EMERGENCY, NOTHING_BOOKED, calendar, centre_directory, handover as handover_text,  # noqa: E402
                                 language_of, reply_problem)
from booking_agent.tools import MONTHS, WEEKDAYS, enrich, normalise, to_model, tool_error, validate  # noqa: E402

IDS = re.compile(r"\b(?:PRV-(?:PNQ|BLR|HYD)-\d{4}-\d{6}|TKT-\d{4}-\d{6})\b", re.I)
EMERGENCY_WORDS = re.compile(unicodedata.normalize("NFC", r"\b(?:smoke|smoking|fire|flames?|burning|sparks?|swollen|"
                             r"dhuan|dhuaan|aag|chingari)\b|धुआ[ँं]|धुंआ|आग(?![\u0900-\u097F])|जलने|जल रह|चिंगारी"), re.I)


def is_emergency(text: str) -> bool:
    """Lab 7's emergency words (smoke, fire, sparks, a swollen battery, in English, Hindi or Hinglish), except that
    आग (fire) must be a whole word: lab 7's pattern also matched आगे (front, ahead), so "आगे के ब्रेक पैड" in M9-06
    looked like a fire."""
    return EMERGENCY_WORDS.search(unicodedata.normalize("NFC", text)) is not None
SERVICE_NAMES = {"periodic_service": "Periodic service", "battery_health_check": "Battery health check",
                 "diagnostic_scan": "Diagnostic scan", "warranty_inspection": "Warranty inspection",
                 "software_update": "Software update", "wheel_alignment": "Wheel alignment",
                 "brake_service": "Brake service", "monsoon_check": "Monsoon check", "first_service": "First service"}


class Decision(BaseModel):
    """What the approval card can send back. Anything else is refused and the thread stays paused."""
    decision: Literal["approve", "deny"]


class BookingState(TypedDict, total=False):
    messages: Annotated[list[AnyMessage], add_messages]   # the agent's own history, across turns
    turn: int
    turn_start: int              # index of this turn's first message in `messages`
    customer_text: str           # the customer's message this turn (language of code-written replies)
    steps: int                   # model calls this turn
    tokens: int
    api_calls: int               # MCP calls this turn, retries by code included
    approved: dict[str, bool]    # tool-call id -> approved on the card
    declined: bool               # a card was declined this turn: no further cards until the customer replies
    booked: bool                 # book_slot succeeded this turn
    repaired: bool               # the one repair turn has been used
    known_ids: list[str]         # booking and ticket ids that tools returned or the customer gave
    last_centre: str
    stop: str                    # why the turn ended
    answer: str                  # this agent's part of the reply


# ================================================================================================ prompt
def long_date(value: Any) -> Any:
    """2030-08-28 -> 28 August 2030; 2027-01-10T19:40:00+05:30 -> 10 January 2027 19:40; else unchanged."""
    text = str(value or "")
    if not re.match(r"^\d{4}-\d{2}-\d{2}", text):
        return value
    d = datetime.fromisoformat(text[:10]).date()
    out = f"{d.day} {MONTHS[d.month - 1]} {d.year}"
    return f"{out} {text[11:16]}" if len(text) > 10 else out


def system_message(now: datetime) -> SystemMessage:
    """The same system message for every customer on a given day: identity is the token in the tool layer."""
    today = f"{WEEKDAYS[now.weekday()]} {now.day} {MONTHS[now.month - 1]} {now.year}, {now:%H:%M} IST"
    text = load_prompt(BOOKING_PROMPT).replace("{today}", today).replace("{calendar}", calendar(now.date()))
    return SystemMessage(text)


def model_view(name: str, result: dict[str, Any]) -> dict[str, Any]:
    """The server's structured result with ISO dates also written out, as the prompt asks the model to write them
    (lab 7's model wrote "August 28, 2030" when it had to convert a date itself)."""
    out = json.loads(json.dumps(result))
    if name == "check_warranty" and out.get("cover_ends"):
        out["cover_ends"] = long_date(out["cover_ends"])
    if name == "lookup_vehicle":
        for v in out.get("vehicles", []):
            if v.get("service_due"):
                v["service_due"] = long_date(v["service_due"])
            for e in v.get("open_error_codes", []):
                e["since"] = long_date(e.get("since"))
    if name in ("get_booking", "list_bookings", "book_slot"):
        for b in ([out] if name != "list_bookings" else out.get("bookings", [])):
            until = b.get("free_cancellation_until")
            if until:
                b["free_cancellation_until"] = long_date(until)
    return out


# ================================================================================================ nodes
def agent(state: BookingState, runtime: Runtime[Session]) -> dict[str, Any]:
    s = runtime.context
    step = state.get("steps", 0) + 1
    ai = s.model.invoke([system_message(s.now), *state["messages"]], key=s.key(state["turn"], BOOKING, step),
                        parent=s.agent_span(BOOKING), agent=BOOKING, turn=state["turn"],
                        tools=s.tools.ollama, prompt=BOOKING_PROMPT)
    used = ai.usage_metadata["input_tokens"] + ai.usage_metadata["output_tokens"]
    return {"messages": [ai], "steps": step, "tokens": state.get("tokens", 0) + used}


def checked_args(s: Session, call: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any] | None]:
    """Lab 7's argument checks against the tool's schema from tools/list, then lab 7's harmless normalisation."""
    defn = s.tools.defs.get(call["name"])
    if defn is None:
        return call["args"], tool_error("unknown_tool", f"There is no tool called {call['name']!r}.",
                                        "Use one of: " + ", ".join(s.tools.defs) + ".")
    args, error = validate(defn, call["args"])
    return normalise(call["name"], args), error


def grounding_error(state: BookingState, name: str, args: dict[str, Any]) -> dict[str, Any] | None:
    """Arguments the model could only have invented, and an E-17 report that would not count."""
    bad = ungrounded(state, args)
    if bad:
        key, value = bad
        return tool_error("ungrounded_argument", f"{value} does not appear in this conversation or in any tool "
                          "result.", IDENTIFIERS[key], field=key)
    codes = [c.upper() for c in args.get("error_codes") or []]
    if name == "create_ticket" and "E-17" in codes and not args.get("vehicle_id"):
        return tool_error("vehicle_needed", "An E-17 report counts only for a scooter: this ticket has no vehicle_id.",
                          "Call lookup_vehicle with no arguments to get the customer's vehicle_id, then call "
                          "create_ticket again with it.", field="vehicle_id")
    return None


def card_for(call: dict[str, Any], args: dict[str, Any]) -> dict[str, Any]:
    """The approval card, written by code from the validated arguments (never from the model's prose)."""
    card = {"call_id": call["id"], "tool": call["name"], "args": args}
    sid = str(args.get("slot_id", ""))
    m = re.match(r"^([A-Z]{3}-[A-Z]{3})-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})$", sid)
    if call["name"] == "book_slot" and m:
        day = datetime(int(m[2]), int(m[3]), int(m[4]))
        name = (centre_directory().get(m[1]) or {}).get("name", m[1])
        card["title"] = (f"Book {SERVICE_NAMES.get(args.get('service_type'), args.get('service_type'))} at {name} on "
                         f"{WEEKDAYS[day.weekday()]} {day.day} {MONTHS[day.month - 1]} {day.year} at {m[5]}:{m[6]} "
                         f"for {args.get('vehicle_id')}")
    elif call["name"] == "cancel_booking":
        card["title"] = f"Cancel booking {args.get('booking_id')}"
    return card


# ------------------------------------------------------------------------------------------------ step 2
def approval(state: BookingState, runtime: Runtime[Session]) -> Command:
    """Step 2: the approval card before a write that needs the customer's consent.

    Take the first call in the last message whose name is in APPROVAL_REQUIRED. Check its arguments with
    checked_args(runtime.context, call): if they are invalid, if grounding_error(state, name, args) finds an
    identifier the model invented, or if the call is a book_slot that existing_booking(state, args) refuses (the
    scooter already has that service booked), show no card and return Command(goto="tools"), so the tools node
    answers the call with the reason. Otherwise build the card with card_for(call, args)
    and pause with interrupt(card, response_schema=Decision); the app shows the card and resumes the thread with
    the customer's decision, perhaps an hour later and from another process.

    - approve: Command(goto="tools", update={"approved": {**state["approved"], call id: True}}).
    - deny: Command(goto="agent", update=...) with "declined": True and one ToolMessage for every call in the last
      message, so the history stays valid: the declined call gets
      not_run_body("approval_denied", "The customer declined the approval card, so nothing was changed.",
      "Tell the customer nothing was booked or cancelled and offer another time; do not call it again for this
      request.") and every other call not_run_body("turn_stopped", "Not run: the customer declined the card.").

    This node runs again from its first line when the thread resumes, so nothing before interrupt() may write.
    """
    ai = state["messages"][-1]
    call = next(c for c in ai.tool_calls if c["name"] in APPROVAL_REQUIRED)
    args, error = checked_args(runtime.context, call)
    if error is not None or grounding_error(state, call["name"], args) or (
            call["name"] == "book_slot" and existing_booking(state, args)):
        return Command(goto="tools")
    answer = interrupt(card_for(call, args), response_schema=Decision)
    if answer.decision == "approve":
        return Command(goto="tools", update={"approved": {**state.get("approved", {}), call["id"]: True}})
    replies = []
    for c in ai.tool_calls:
        body = (not_run_body("approval_denied", "The customer declined the approval card, so nothing was changed.",
                             "Tell the customer nothing was booked or cancelled and offer another time; do not call "
                             "it again for this request.") if c["id"] == call["id"]
                else not_run_body("turn_stopped", "Not run: the customer declined the card."))
        replies.append(ToolMessage(to_model(c["name"], False, body), tool_call_id=c["id"], name=c["name"]))
    return Command(goto="agent", update={"messages": replies, "declined": True})


def not_run_body(code: str, message: str, hint: str | None = None) -> dict[str, Any]:
    """The result of a call that code did not run: the model is told, so it never has to guess what happened."""
    body = tool_error(code, message, hint, status=0)
    body.pop("status")
    body["executed"] = False
    return body


def crash_point(s: Session, point: str, tool: str) -> None:
    """Kill-and-resume harness only: stop here and wait to be killed (the app sends SIGKILL)."""
    if s.crash and s.crash.get("point") == point and s.crash.get("tool", tool) == tool:
        print(json.dumps({"event": "crash_point", "point": point, "tool": tool}), flush=True)
        time.sleep(3600)
        sys.exit(3)


def call_with_retries(s: Session, span: Any, name: str, call_id: str, api_args: dict[str, Any], used: int,
                      turn: int) -> tuple[bool, int | None, dict[str, Any], int]:
    """One MCP call, retried by code as retry_plan says while the turn's budget lasts. Each attempt is a
    `pravah.api` span with its own call id (`c3`, then `c3.r1`), so the checker sees every request that reached
    the API. Returns (ok, status, result or error, calls used)."""
    attempt = 0
    while True:
        attempt += 1
        attempt_id = call_id if attempt == 1 else f"{call_id}.r{attempt - 1}"
        a = span.child(f"pravah.api {name}", "CLIENT", gen_ai__tool__name=name, pravah__api__call_id=attempt_id,
                       pravah__api__attempt=attempt, pravah__api__transport="mcp stdio", pravah__turn=turn)
        a.record("pravah.api.request", api_args)
        used += 1
        try:
            result = s.tools.call(name, api_args)
            replay = bool(result.get("idempotent_replay"))
            status = 201 if name in ("book_slot", "create_ticket") and not replay else 200
            a.attr("pravah.api.status", status).ok()
            if replay:
                a.attr("pravah.api.idempotent_replay", True)
            a.record("pravah.api.response", result).finish()
            return True, status, result, used
        except ApiError as exc:
            error = exc.to_dict()["error"]
            a.attr("pravah.api.status", exc.status).error(exc.code, exc.message)
            a.record("pravah.api.error", error)
            wait = retry_plan(exc.status, error, attempt)
            if wait is not None and used < MAX_TOOL_CALLS:
                a.attr("pravah.retry.wait_s", wait).finish()
                s.clock.sleep(wait)
                continue
            a.finish()
            if attempt > 1:
                error = {**error, "attempts": attempt,
                         "hint": "It failed again after a retry: tell the customer, and offer to raise a ticket."}
            return False, exc.status, error, used


def tools(state: BookingState, config: RunnableConfig, runtime: Runtime[Session]) -> dict[str, Any]:
    """Run the calls of the last message in order, with lab 7's checks around each one."""
    s = runtime.context
    thread = config["configurable"]["thread_id"]
    turn = state["turn"]
    ai = state["messages"][-1]
    parent = s.agent_span(BOOKING)
    used, known, booked = state.get("api_calls", 0), set(state.get("known_ids", [])), state.get("booked", False)
    last_centre, stop, writes, replies = state.get("last_centre", ""), "", 0, []
    approved = state.get("approved", {})
    for call in ai.tool_calls:
        name = call["name"]
        span = parent.child(f"execute_tool {name}", gen_ai__operation__name="execute_tool", gen_ai__tool__name=name,
                            gen_ai__tool__call__id=call["id"], gen_ai__tool__type="function", pravah__turn=turn,
                            pravah__tool__writes=name in WRITE_TOOLS, pravah__mcp__server=s.tools.server)
        span.record("gen_ai.tool.call.arguments", call["args"])

        def skip(code: str, message: str, hint: str | None = None) -> None:
            body = not_run_body(code, message, hint)
            span.set(pravah__tool__executed=False, pravah__tool__not_executed=code)
            span.record("gen_ai.tool.call.result", body).finish()
            replies.append(ToolMessage(to_model(name, False, body), tool_call_id=call["id"], name=name))

        if stop:
            skip("turn_stopped", "Not run: the turn was stopped by a budget.")
            continue
        args, error = checked_args(s, call)
        if error is None:
            error = grounding_error(state, name, args)
        if error is not None:                     # rejected by the tool layer: the API never saw it
            span.error(error["code"], error["message"]).record("gen_ai.tool.call.result", error).finish()
            replies.append(ToolMessage(to_model(name, False, error), tool_call_id=call["id"], name=name))
            continue
        if used >= MAX_TOOL_CALLS:
            stop = "tool_budget"
            skip("tool_budget", "Not run: this turn has used its tool calls.")
            continue
        if name in WRITE_TOOLS and writes:
            skip("one_write_per_step", "Not run: only one booking, cancellation or ticket per step.",
                 "Make this call again on its own if it is still needed.")
            continue
        if name in APPROVAL_REQUIRED and not approved.get(call["id"]):
            held = existing_booking(state, args) if name == "book_slot" else None
            if held:
                skip("existing_booking", f"Not run: this scooter already has booking {held['booking_id']} for this "
                     f"service ({held.get('centre', '')}, {held.get('day') or held.get('date')}, {held.get('time')}).",
                     "Tell the customer that booking ID, day and time, and ask whether to keep it or move it; do "
                     "not book another one.")
            elif state.get("declined"):
                skip("approval_blocked", "Not run: the customer declined a card in this turn.",
                     "Do not try again until the customer replies.")
            else:                                 # cannot happen through next_step; fail closed all the same
                skip("approval_missing", "Not run: this change has no approval from the customer.")
            continue
        api_args = dict(args)
        if name in WRITE_TOOLS:
            api_args["idempotency_key"] = idempotency_key(thread, {"id": call["id"], "name": name, "args": args})
            span.attr("pravah.idempotency_key", api_args["idempotency_key"])
            s.tracer.update(span)
        if name in ("find_slots", "book_slot"):
            last_centre = str(args.get("centre") or str(args.get("slot_id", ""))[:7]).upper() or last_centre
        if name in APPROVAL_REQUIRED:
            span.attr("pravah.approval.required", True)
            crash_point(s, "before_tool", name)
        ok, status, body, used = call_with_retries(s, span, name, call["id"], api_args, used, turn)
        if ok:
            if name in APPROVAL_REQUIRED:
                crash_point(s, "after_write", name)
            known |= {m.upper() for m in IDS.findall(json.dumps(body))}
            booked = booked or (name == "book_slot")
            view = model_view(name, body)
            span.set(pravah__tool__executed=True).ok()
        else:
            view = enrich(name, args, body, s.now.date(), centre_directory())
            span.set(pravah__tool__executed=True).error(str(body.get("code") or status), body.get("message", ""))
        if name in WRITE_TOOLS:
            writes += 1
        span.record("gen_ai.tool.call.result", view).finish()
        replies.append(ToolMessage(to_model(name, ok, view), tool_call_id=call["id"], name=name))
    return {"messages": replies, "api_calls": used, "known_ids": sorted(known), "booked": booked,
            "last_centre": last_centre, "stop": stop}


def check(state: BookingState, runtime: Runtime[Session]) -> Command:
    """Lab 7's reply checks: no tool names, no slot ids, no booking or ticket id that no tool returned."""
    s = runtime.context
    text = state["messages"][-1].content or ""
    problem = "the reply is empty" if not text.strip() else (
        reply_problem(text, set(state.get("known_ids", [])), s.tools.defs) or missing_details(state, text))
    if problem is None:
        return Command(goto="finish")
    span = s.agent_span(BOOKING).child("pravah.reply_check", pravah__turn=state["turn"],
                                              pravah__reply_check__problem=problem)
    if state.get("repaired") or state.get("steps", 0) >= MAX_BOOKING_STEPS:
        span.error("reply_rejected", problem).finish()
        return Command(goto="handover", update={"stop": "reply_rejected"})
    note = load_prompt(REPAIR_PROMPT, lab=M07).replace("{problem}", problem)
    span.attr("pravah.reply_check.action", "repair_turn").record("pravah.repair_message", note).finish()
    return Command(goto="agent", update={"messages": [HumanMessage(note)], "repaired": True})


CUT_OFF = {"en": "Free cancellation ends two hours before the slot, so this booking can no longer be cancelled "
                 "online.",
           "hinglish": "Free cancellation slot se do ghante (2 hours) pehle tak hi hota hai, isliye yeh booking ab "
                       "online cancel nahi ho sakti.",
           "hi": "मुफ़्त कैंसलेशन स्लॉट से दो घंटे (2 hours) पहले तक ही होता है, इसलिए यह बुकिंग अब ऑनलाइन कैंसल नहीं हो "
                 "सकती।"}


BOOKING_ID = {"en": "Booking ID", "hinglish": "Booking ID", "hi": "बुकिंग आईडी"}


def refused_codes(state: BookingState) -> set[str]:
    """Error codes the API returned in this turn."""
    from .guards import result_of, turn_messages
    return {str((result_of(m).get("error") or {}).get("code")) for m in turn_messages(state)
            if isinstance(m, ToolMessage) and not result_of(m).get("ok")}


CITIES = {"pune": ("PNQ-BNR", "PNQ-HDP"), "bengaluru": ("BLR-HSR", "BLR-WFD"), "bangalore": ("BLR-HSR", "BLR-WFD"),
          "hyderabad": ("HYD-GCB", "HYD-KDP")}


def missing_details(state: BookingState, text: str) -> str | None:
    """One more reply check, beyond lab 7's: a question about a city names its centres (M9-28 asked "which centre?"
    without naming Gachibowli or Kondapur). The model rewrites the reply in a repair turn."""
    flat = " ".join(text.split()).lower()
    if "?" in text:
        asked = str(state.get("customer_text", "")).lower()
        directory = centre_directory()
        for city, codes in CITIES.items():
            names = [directory[c]["name"] for c in codes]
            if city in asked and not any(n.lower() in asked for n in names) and not any(
                    n.lower() in flat or c.lower() in flat for n, c in zip(names, codes)):
                return f"it asks the customer to choose without naming the centres in {city.title()}: " + " and ".join(names)
    return None


def notices(state: BookingState, text: str) -> str:
    """What the app states itself rather than leave to the model's wording (lab 7): the emergency line, a declined
    card, the cancellation cut-off (in M9-21 the model passed on the centre's number but not the rule), and the ID
    of a booking the reply mentions by its day only (M9-15 gave the day and time of Kavya's booking but not
    PRV-PNQ-2027-004512, and a repair turn made the 4B model search for slots instead)."""
    lang = language_of(state.get("customer_text", ""))
    if "cancellation_window_closed" in refused_codes(state) and not re.search(r"\b(two|2) (hours|ghante)|दो घंटे",
                                                                            text, re.I):
        text = f"{CUT_OFF[lang]} {text}"
    if is_emergency(state.get("customer_text", "")) and "112" not in text:
        text = f"{EMERGENCY[lang]} {text}"
    if state.get("declined") and not state.get("booked"):
        text = f"{NOTHING_BOOKED[lang]} {text}"
    flat = " ".join(text.split()).lower()
    for booking_id, b in bookings_seen(turn_messages(state)).items():
        day = " ".join(str(b.get("day") or "").split()[1:3]).lower()      # "Thursday 14 January 2027" -> 14 january
        if day and day in flat and booking_id.lower() not in flat:
            text = f"{text} {BOOKING_ID[lang]}: {booking_id} ({b.get('day')}, {b.get('time')})."
    return text


def finish(state: BookingState) -> dict[str, Any]:
    return {"answer": notices(state, state["messages"][-1].content.strip()), "stop": "final_answer"}


def handover(state: BookingState) -> dict[str, Any]:
    """When a guard stops the turn: every pending call gets a result, then a reply written by code."""
    last = state["messages"][-1]
    pending = [ToolMessage(to_model(c["name"], False, not_run_body("not_run_handed_over", "Not run: handed over.")),
                           tool_call_id=c["id"], name=c["name"])
               for c in (last.tool_calls if isinstance(last, AIMessage) else [])]
    stop = state.get("stop") or ("step_budget" if state.get("steps", 0) >= MAX_BOOKING_STEPS
                                 else "loop_detected")
    text = handover_text(stop, language_of(state.get("customer_text", "")),
                         centre_directory().get(state.get("last_centre") or ""))
    return {"messages": [*pending, AIMessage(text, id=f"handover-{state['turn']}-{len(state['messages'])}")],
            "answer": notices(state, text), "stop": stop}


def route_after_tools(state: BookingState) -> str:
    return after_tools(state)


def build():
    g = StateGraph(BookingState, context_schema=Session)
    g.add_node("agent", agent)
    g.add_node("approval", approval, destinations=("tools", "agent"))
    g.add_node("tools", tools)
    g.add_node("check", check, destinations=("finish", "agent", "handover"))
    g.add_node("finish", finish)
    g.add_node("handover", handover)
    g.add_edge(START, "agent")
    g.add_conditional_edges("agent", next_step, ["check", "handover", "approval", "tools"])
    g.add_conditional_edges("tools", route_after_tools, ["agent", "handover"])
    g.add_edge("finish", END)
    g.add_edge("handover", END)
    return g.compile()


GRAPH = build()


RELATIVE_DAYS = ((re.compile(r"\bday after tomorrow\b", re.I), 2, "day after tomorrow"),
                 (re.compile(r"\btomorrow\b", re.I), 1, "tomorrow"))


def relative_days(text: str, today: date) -> str | None:
    """The app's note on relative days, resolved in code like lab 7's calendar: "tomorrow" in M9-27 became
    2027-01-18 when the 4B model worked it out from the calendar itself. Only the English words are resolved: the
    Hindi and Hinglish "kal" means both yesterday and tomorrow, so the model reads it in context (M9-28)."""
    notes, rest = [], text
    for pattern, days, word in RELATIVE_DAYS:
        if pattern.search(rest):
            d = today + timedelta(days=days)
            notes.append(f'"{word}" in this message is {WEEKDAYS[d.weekday()]} {d.day} {MONTHS[d.month - 1]} '
                         f"{d.year} = {d.isoformat()}")
            rest = pattern.sub(" ", rest)          # "day after tomorrow" is not also "tomorrow"
    return "; ".join(notes) or None


def turn_message(customer_text: str, task: str | None, today: date, rule_note: str | None = None) -> HumanMessage:
    """This turn's message to the booking agent: the customer's words (with lab 7's note on times written in Hindi
    words, and a note on "tomorrow"), the note of a routing rule that sent the turn here (graph.routing_rules), and
    the supervisor's task when the request has a part for another specialist too."""
    from booking_agent.agent import model_view as spoken
    text, _ = spoken(customer_text)
    days = relative_days(customer_text, today)
    if days:
        text = f"{text}\n\n(Pravah app: {days}.)"
    if rule_note:     # M9-29: without it the agent asked which scooter and promised a ticket it never raised
        text = f"{text}\n\n(Pravah app: {rule_note})"
    if task:          # a mixed request: in M9-05 the agent "explained" E-22 itself, wrongly, before this note
        text = (f"{text}\n\n(Supervisor: the manual expert answers what the scooter's codes and features mean, so "
                f"do not explain them yourself. Your part of this request: {task})")
    return HumanMessage(text)
