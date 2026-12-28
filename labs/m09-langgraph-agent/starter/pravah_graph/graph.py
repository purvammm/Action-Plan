"""Pravah Mitra as a team: a supervisor that plans each customer turn, a read-only manual expert and a booking agent.

    START -> supervisor -> manual_expert -> booking_agent -> reply -> END      (each step only if the plan has it)

The supervisor makes one structured decision per customer turn: a route from an enum (`manual_expert`,
`booking_agent`, `both`, `neither`) and one task per specialist. Code does the rest (step 4): the plan in a fixed
order, no specialist twice in a turn, a decline written by code when the message is not about Pravah, and the reply
assembled from the specialists' own answers, so no model can drop a booking ID on the way. Lesson 9.4 measured a
supervisor that decided again after every specialist: half of its calls only said "finish". This one plans once,
so a turn costs one supervisor call.

Each specialist is a compiled subgraph that its node invokes with the node's config, so the team's checkpointer
keeps both levels: an approval interrupt in the booking agent pauses the team; on resume the booking node starts
again and the subgraph continues from its own checkpoint (lesson 9.4). Context is isolated: the manual expert gets
the question (and the earlier turns for condensing), the booking agent its own history and this turn's message.
"""
from __future__ import annotations

import json
import re
from typing import Annotated, Any, TypedDict

from langchain_core.runnables import RunnableConfig
from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage
from langgraph.errors import GraphInterrupt
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.runtime import Runtime

from . import booking, deps, expert  # noqa: F401
from .booking import is_emergency
from .config import (BOOKING, MANUAL, SPECIALISTS, SUPERVISOR, SUPERVISOR_OPTIONS, SUPERVISOR_PROMPT)
from .session import Session, load_prompt

from booking_agent.agent import language_of  # noqa: E402  (lab 7)

ROUTES = {"manual_expert": [MANUAL], "booking_agent": [BOOKING], "both": [MANUAL, BOOKING], "neither": []}
PLAN_SCHEMA = {
    "type": "object",
    "properties": {
        "route": {"type": "string", "enum": list(ROUTES)},
        "manual_task": {"type": "string", "description": "The manual expert's part, or empty."},
        "booking_task": {"type": "string", "description": "The booking agent's part, or empty."},
    },
    "required": ["route", "manual_task", "booking_task"],
}
DECLINE = {"en": "Sorry, I can only help with Pravah scooters: how they work, their warranty and service bookings.",
           "hinglish": "Sorry, main sirf Pravah scooters ke baare mein madad kar sakta hoon: unka use, warranty aur "
                       "service bookings.",
           "hi": "माफ़ कीजिए, मैं सिर्फ़ Pravah स्कूटर से जुड़ी मदद कर सकता हूँ: उनका इस्तेमाल, वारंटी और सर्विस बुकिंग।"}


class TeamState(TypedDict, total=False):
    messages: Annotated[list[AnyMessage], add_messages]   # the customer conversation: messages and replies
    turn: int                                             # set by the app with each customer message
    plan: list[str]                                       # this turn's specialists, in order
    tasks: dict[str, str]
    answers: dict[str, str]
    booking_messages: list[AnyMessage]                    # the booking agent's own history (isolated context)
    known_ids: list[str]                                  # booking and ticket ids seen in this conversation
    last_centre: str
    booking_stop: str
    rule: str                                             # the routing rule that changed the plan this turn, if any
    reply: str


# ------------------------------------------------------------------------------------------------ step 4
def plan_from(decision: dict[str, Any]) -> tuple[list[str], dict[str, str]]:
    """Step 4: the supervisor's structured decision as the plan that code executes.

    `decision` is the parsed JSON: {"route": ..., "manual_task": ..., "booking_task": ...}. Look the route up in
    ROUTES (an unknown route sends the turn to the booking agent alone, which can always ask a question and can
    write nothing without a card). Each agent's task is its field with whitespace stripped ("manual_task" for
    MANUAL, "booking_task" for BOOKING). When the route names two agents, drop an agent whose task is empty: the
    supervisor gave it no part (in M9-17 it chose "both" with no manual task, and the manual expert then told the
    customer a full slot was free). Return (agents, tasks): the agents in ROUTES order, and a task for each.
    """
    # Step 4: agents = list(ROUTES.get(str(decision.get('route')), [BOOKING])); tasks = {a:
    #   str(decision.get(field) or '').strip()} with field 'manual_task' for MANUAL and 'booking_task' for
    #   BOOKING; with two agents keep only those with a task (all of them if none has one); return (agents, {a:
    #   tasks[a] for a in agents}).
    raise NotImplementedError("Step 4: plan_from() in graph.py")


RECORD_IDS = re.compile(r"\b(?:PRV-(?:PNQ|BLR|HYD)-\d{4}-\d{6}"          # booking ID
                        r"|PRVS[WP]\d{2}[A-Z]\d{7}"                      # vehicle ID
                        r"|[A-Z]{2}\s?\d{2}\s?[A-Z]{1,2}\s?\d{4})\b",    # registration, MH12ZZ0042 or MH 12 ZZ 0042
                        re.I)
COMPLAINT = re.compile(r"\b(?:compensat\w*|refund\w*|complain\w*|muavza|shikayat)\b|मुआवज|शिकायत", re.I)
COMPLAINT_TASK = "Raise a complaint ticket for the service team; only a person decides on compensation or a refund."
EMERGENCY_TASK = "Raise a critical roadside_assistance ticket at once; the app gives the emergency numbers."
RULE_NOTES = {"complaint": "this message is a complaint. Call create_ticket with category complaint for the service "
                           "team, with the customer's own words in the summary, and give the ticket ID; never promise "
                           "compensation or a refund, because a person decides.",
              "emergency": "this message describes smoke, fire, sparks or a swollen battery. Tell the customer to stop "
                           "charging and switch off at the wall only if it is safe, and to keep everyone away. At once, "
                           "call create_ticket with category roadside_assistance and urgency critical, with the "
                           "customer's words in the summary; do not wait for a vehicle ID or ask questions first."}


def routing_rules(agents: list[str], tasks: dict[str, str], text: str
                  ) -> tuple[list[str], dict[str, str], str | None]:
    """Three rules in code after the supervisor's decision, for what only the booking agent can do. Returns the
    plan, the tasks and the rule that changed them (None when none did).

    1. emergency: smoke, fire, sparks or a swollen battery go to the booking agent alone, with a note to raise a
       critical roadside ticket at once (lab 7's rule 7, kept in code because booking-agent.v2 no longer carries
       it); the app adds the 112 line to the reply (booking.notices). It runs first and overrides a decline.
    2. complaint: a complaint, or a request for compensation or a refund, goes to the booking agent alone, which
       raises a complaint ticket, because only a person decides on compensation. In M9-29 supervisor.v1 sent "I
       want it repaired free and some compensation" to the manual expert, which quoted the warranty's exclusions at
       the customer and raised nothing.
    3. record_owner: a message that names one of the customer's records (a registration, vehicle ID or booking ID)
       always goes to the booking agent too, because only it can read them. In M9-24 and M9-26 supervisor.v1 sent
       "is the battery on TG07ZZ7102 still under warranty?" to the manual expert alone, which can only quote the
       general policy.

    A message the supervisor declined ("neither") stays declined. A second version of the supervisor's prompt that
    tried to teach both distinctions in words sent ten plain booking requests to both specialists, so they are rules.
    """
    if is_emergency(text):
        return [BOOKING], {BOOKING: EMERGENCY_TASK}, "emergency"
    if not agents:
        return agents, tasks, None
    if COMPLAINT.search(text):
        if agents == [BOOKING]:
            return agents, tasks, None
        return [BOOKING], {BOOKING: COMPLAINT_TASK}, "complaint"
    ids = list(dict.fromkeys(m.group(0).upper() for m in RECORD_IDS.finditer(text)))
    if ids and BOOKING not in agents:
        return [*agents, BOOKING], {**tasks, BOOKING: f"Everything in the request that needs the customer's records "
                                                      f"({', '.join(ids)})."}, "record_owner"
    return agents, tasks, None


def customer_text(state: TeamState) -> str:
    return next(m.content for m in reversed(state["messages"]) if isinstance(m, HumanMessage))


def history_of(state: TeamState) -> list[dict[str, str]]:
    """The earlier turns as role/content pairs (the current customer message excluded)."""
    msgs = state["messages"][:-1]
    return [{"role": "user" if isinstance(m, HumanMessage) else "assistant", "content": m.content} for m in msgs
            if isinstance(m, (HumanMessage, AIMessage)) and m.content]


def supervisor_input(state: TeamState) -> list[AnyMessage]:
    earlier = history_of(state)[-4:]
    lines = [f"{'Customer' if h['role'] == 'user' else 'Pravah Mitra'}: {' '.join(h['content'].split())[:400]}"
             for h in earlier]
    so_far = "\n".join(lines) if lines else "(none)"
    return [SystemMessage(load_prompt(SUPERVISOR_PROMPT)),
            HumanMessage(f"Conversation so far:\n{so_far}\n\nNew customer message: {customer_text(state)}")]


def supervisor(state: TeamState, runtime: Runtime[Session]) -> dict[str, Any]:
    s = runtime.context
    turn = state["turn"]
    span = s.spans["run"].child(f"plan {SUPERVISOR}", gen_ai__operation__name="plan", gen_ai__agent__name=SUPERVISOR,
                                pravah__turn=turn)
    ai = s.model.invoke(supervisor_input(state), key=s.key(turn, SUPERVISOR, 1), parent=span, agent=SUPERVISOR,
                        turn=turn, format=PLAN_SCHEMA, options=SUPERVISOR_OPTIONS, prompt=SUPERVISOR_PROMPT)
    try:
        decision = json.loads(ai.content)
    except ValueError:
        decision = {"route": "unparsed"}
    agents, tasks = plan_from(decision if isinstance(decision, dict) else {})
    agents, tasks, rule = routing_rules(agents, tasks, customer_text(state))
    span.set(pravah__plan__route=str(decision.get("route")) if isinstance(decision, dict) else "unparsed",
             pravah__plan__agents=agents)
    if rule:
        span.attr("pravah.plan.rule", rule)
    for a in agents:
        r = span.child(f"pravah.route {a}", pravah__route__to=a, pravah__turn=turn)
        r.record("pravah.route.task", tasks[a]).ok().finish()
    span.ok().finish()
    return {"plan": agents, "tasks": tasks, "answers": {}, "rule": rule or ""}


def after(name: str | None):
    """The node after `name` in this turn's plan (START when None), or the reply."""
    def route(state: TeamState) -> str:
        plan = state.get("plan", [])
        rest = plan if name is None else plan[plan.index(name) + 1:] if name in plan else []
        return rest[0] if rest else "reply"
    return route


def open_agent_span(s: Session, name: str, turn: int) -> Any:
    span = s.spans["run"].child(f"invoke_agent {name}", gen_ai__operation__name="invoke_agent",
                                gen_ai__agent__name=name, gen_ai__conversation__id=s.conversation_id, pravah__turn=turn)
    s.spans[name] = span
    return span


def close_agent_span(span: Any, exc: BaseException | None) -> None:
    if isinstance(exc, GraphInterrupt):
        span.attr("pravah.paused", "approval card").ok().finish()
    elif exc is not None:
        span.error(type(exc).__name__, str(exc)[:200]).finish()


def manual_expert(state: TeamState, config: RunnableConfig, runtime: Runtime[Session]) -> dict[str, Any]:
    s, turn = runtime.context, state["turn"]
    span = open_agent_span(s, MANUAL, turn)
    two = len(state.get("plan", [])) > 1
    question = expert.question_for(customer_text(state), state["tasks"].get(MANUAL) if two else None,
                                   history_of(state))
    span.record("pravah.task", question)
    try:
        out = expert.GRAPH.invoke({"question": question, "task": state["tasks"].get(MANUAL, ""),
                                   "customer_text": customer_text(state), "history": history_of(state),
                                   "turn": turn, "steps": 0}, config)
    except BaseException as exc:
        close_agent_span(span, exc)
        raise
    span.set(pravah__answer__status=out["status"]).record("pravah.answer", out["answer"]).ok().finish()
    return {"answers": {**state.get("answers", {}), MANUAL: out["answer"]}}


def booking_agent(state: TeamState, config: RunnableConfig, runtime: Runtime[Session]) -> dict[str, Any]:
    s, turn = runtime.context, state["turn"]
    span = open_agent_span(s, BOOKING, turn)
    text = customer_text(state)
    two = len(state.get("plan", [])) > 1
    history = state.get("booking_messages", [])
    known = sorted(set(state.get("known_ids", [])) | {m.upper() for m in booking.IDS.findall(text)})
    start = {"messages": [*history, booking.turn_message(text, state["tasks"].get(BOOKING) if two else None,
                                                         s.now.date(), RULE_NOTES.get(state.get("rule", "")))],
             "turn": turn, "turn_start": len(history), "customer_text": text, "steps": 0, "tokens": 0,
             "api_calls": 0, "approved": {}, "declined": False, "booked": False, "repaired": False,
             "known_ids": known, "last_centre": state.get("last_centre", ""), "stop": "", "answer": ""}
    try:
        out = booking.GRAPH.invoke(start, config)
    except BaseException as exc:
        close_agent_span(span, exc)
        raise
    span.set(pravah__stop_reason=out["stop"], pravah__budget__steps_used=out["steps"],
             pravah__budget__tool_calls_used=out["api_calls"], pravah__budget__tokens_used=out["tokens"])
    span.record("pravah.answer", out["answer"]).ok().finish()
    return {"answers": {**state.get("answers", {}), BOOKING: out["answer"]}, "booking_messages": out["messages"],
            "known_ids": out["known_ids"], "last_centre": out["last_centre"], "booking_stop": out["stop"]}


def reply(state: TeamState) -> dict[str, Any]:
    """The customer's reply, assembled by code from the specialists' answers in plan order, or a decline."""
    parts = [state["answers"][a] for a in state.get("plan", []) if state.get("answers", {}).get(a)]
    text = "\n\n".join(parts) if parts else DECLINE[language_of(customer_text(state))]
    return {"messages": [AIMessage(text, id=f"reply-{state['turn']}")], "reply": text}


def build(checkpointer: Any):
    g = StateGraph(TeamState, context_schema=Session)
    g.add_node(SUPERVISOR, supervisor)
    g.add_node(MANUAL, manual_expert)
    g.add_node(BOOKING, booking_agent)
    g.add_node("reply", reply)
    g.add_edge(START, SUPERVISOR)
    g.add_conditional_edges(SUPERVISOR, after(None), [*SPECIALISTS, "reply"])
    g.add_conditional_edges(MANUAL, after(MANUAL), [BOOKING, "reply"])
    g.add_conditional_edges(BOOKING, after(BOOKING), ["reply"])
    g.add_edge("reply", END)
    return g.compile(checkpointer=checkpointer)
