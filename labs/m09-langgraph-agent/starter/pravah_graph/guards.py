"""The deterministic code around the models, as pure functions over the graph's state.

LangGraph replaces lab 7's loop, its session object and its in-memory counters: state lives in checkpoints, so a
resumed process, an hour later, sees exactly what the first one saw. The rules stay ours (lesson 9.1: a framework
replaces the plumbing, never the policy), and here they read and write durable state only:

1. `idempotency_key`   one key per approved write, rebuilt from the checkpointed tool call, never `uuid4()`
2. the approval card   `booking.approval` (it pauses the graph; see booking.py)
3. `next_step`         after each model call: the budget, the repeat guard and the approval card come first
   `repeats_a_failure`, `failures_this_turn`, `retry_plan` support it

None of them calls a model or the API, so tests/test_step*.py check each one without either.
"""
from __future__ import annotations

import hashlib
import json
from typing import Any

from langchain_core.messages import AIMessage, AnyMessage, ToolMessage

from . import config


def canonical_args(args: dict[str, Any]) -> str:
    """Arguments as sorted-key JSON, so that the same call always has the same fingerprint."""
    return json.dumps(args, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


# ------------------------------------------------------------------------------------------------ step 1
def idempotency_key(thread_id: str, call: dict[str, Any]) -> str:
    """Step 1: the idempotency key of one write, built only from state that is already durable.

    `call` is the tool call as the checkpoint holds it: {"id": the model's tool-call id, "name": the tool,
    "args": the validated and normalised arguments that the approval card showed}. Hash
    [thread_id, id, name, args] as JSON with sorted keys (ensure_ascii=False) with SHA-256 and return "apv-"
    followed by the first 24 hex digits. The same approved call gives the same key in any process, after a retry,
    a resume or a kill; other arguments or another call give another key. Never use uuid4() or a counter in
    memory: a process that dies after the write takes them with it (lesson 9.3, case 1).
    """
    # Step 1: raw = json.dumps([thread_id, call['id'], call['name'], call['args']], sort_keys=True,
    #   ensure_ascii=False); return 'apv-' + the first 24 hex digits of hashlib.sha256(raw.encode('utf-8')).
    raise NotImplementedError("Step 1: idempotency_key() in guards.py")


# ------------------------------------------------------------------------------------------------ results
def result_of(message: ToolMessage) -> dict[str, Any]:
    """A tool message's content as a dict: {"ok": ..., "result" or "error": ...}."""
    try:
        body = json.loads(message.content)
    except (TypeError, ValueError):
        return {"ok": False, "error": {"code": "unreadable_result"}}
    return body if isinstance(body, dict) else {"ok": False, "error": {"code": "unreadable_result"}}


def executed_failure(message: ToolMessage) -> bool:
    """True for a call that ran and failed; a call that code did not run (budget, one write per step, a declined
    card) is not a failure of the tool."""
    body = result_of(message)
    return not body.get("ok", False) and (body.get("error") or {}).get("executed", True) is not False


def turn_messages(state: dict[str, Any]) -> list[AnyMessage]:
    return state["messages"][state.get("turn_start", 0):]


def failed_calls(messages: list[AnyMessage]) -> set[tuple[str, str]]:
    """(tool, canonical arguments) of every call in `messages` that ran and failed."""
    failed_ids = {m.tool_call_id for m in messages if isinstance(m, ToolMessage) and executed_failure(m)}
    return {(c["name"], canonical_args(c["args"])) for m in messages if isinstance(m, AIMessage)
            for c in m.tool_calls if c["id"] in failed_ids}


def repeats_a_failure(state: dict[str, Any]) -> bool:
    """The repeat guard (lesson 9.5): True when the model asks again, in this turn, for a call that already failed
    with exactly the same arguments. Nothing has changed, so the answer will not change either."""
    messages = turn_messages(state)
    failed = failed_calls(messages[:-1])
    return any((c["name"], canonical_args(c["args"])) in failed for c in messages[-1].tool_calls)


def failures_this_turn(state: dict[str, Any]) -> dict[str, int]:
    """How often each tool ran and failed in this turn, whatever the arguments (models vary a date and retry)."""
    names = {c["id"]: c["name"] for m in turn_messages(state) if isinstance(m, AIMessage) for c in m.tool_calls}
    out: dict[str, int] = {}
    for m in turn_messages(state):
        if isinstance(m, ToolMessage) and executed_failure(m):
            name = names.get(m.tool_call_id, m.name or "")
            out[name] = out.get(name, 0) + 1
    return out


# ------------------------------------------------------------------------------------------------ bookings
def bookings_seen(messages: list[AnyMessage]) -> dict[str, dict[str, Any]]:
    """Upcoming bookings that this conversation's tool results showed: from list_bookings and get_booking, and
    from book_slot calls that succeeded (their arguments name the scooter and the service), minus cancellations."""
    calls = {c["id"]: c for m in messages if isinstance(m, AIMessage) for c in m.tool_calls}
    seen: dict[str, dict[str, Any]] = {}
    for m in messages:
        if not isinstance(m, ToolMessage):
            continue
        body = result_of(m)
        if not body.get("ok"):
            continue
        result, call = body.get("result") or {}, calls.get(m.tool_call_id) or {}
        found = []
        if call.get("name") == "list_bookings":
            found = result.get("bookings") or []
        elif call.get("name") == "get_booking":
            found = [result]
        elif call.get("name") == "book_slot" and result.get("booking_id"):
            found = [{**result, "vehicle_id": call["args"].get("vehicle_id"),
                      "service_type": call["args"].get("service_type")}]
        elif call.get("name") == "cancel_booking" and result.get("booking_id"):
            seen.pop(str(result["booking_id"]).upper(), None)
        for b in found:
            if b.get("booking_id") and b.get("status") in (None, "confirmed"):
                seen[str(b["booking_id"]).upper()] = b
    return seen


def existing_booking(state: dict[str, Any], args: dict[str, Any]) -> dict[str, Any] | None:
    """The double-booking guard: an upcoming booking, seen in this conversation, for the same scooter and service
    as this book_slot, which the customer did not name in this turn's message (naming it means "move it", as in
    M9-16). The API accepts a second booking with only a warning, so code refuses to show the card for one."""
    text = str(state.get("customer_text", "")).upper()
    for booking_id, b in bookings_seen(state["messages"]).items():
        same = (str(b.get("vehicle_id", "")).upper() == str(args.get("vehicle_id", "")).upper()
                and b.get("service_type") == args.get("service_type"))
        if same and booking_id not in text:
            return b
    return None


# ------------------------------------------------------------------------------------------------ arguments
IDENTIFIERS = {"registration": "Do not guess one: call lookup_vehicle with no arguments to list the customer's "
                               "scooters, or ask the customer.",
               "vehicle_id": "Do not guess one: call lookup_vehicle with no arguments to list the customer's scooters.",
               "booking_id": "Do not guess one: call list_bookings to see the customer's bookings, or ask the customer.",
               "slot_id": "Use a slot_id exactly as find_slots returned it."}


def squash(value: Any) -> str:
    return "".join(str(value or "").split()).upper()


def ungrounded(state: dict[str, Any], args: dict[str, Any]) -> tuple[str, str] | None:
    """An identifier argument that appears nowhere in the conversation: not in the customer's messages and not in
    any tool result. In M9-27 the model looked up "MH12ZZ0042", the example in lab 8's tool description, and was
    refused another customer's scooter. Returns (argument, value) or None."""
    seen = squash(" ".join([str(state.get("customer_text", ""))] + [str(m.content) for m in state["messages"]
                                                                     if not isinstance(m, AIMessage)]))
    for key in IDENTIFIERS:
        value = args.get(key)
        if value and squash(value) not in seen:
            return key, str(value)
    return None


# ------------------------------------------------------------------------------------------------ step 3
def next_step(state: dict[str, Any]) -> str:
    """Step 3: where the booking agent goes after a model call. Check in this order and return the first that
    applies:

    - the last message has no tool calls: "check" (the reply checks, then the end of the turn);
    - state["steps"] has reached config.MAX_BOOKING_STEPS: "handover" (the step budget; the next model call
      would exceed it), and also when state["tokens"] has reached config.MAX_TOKENS;
    - repeats_a_failure(state): "handover" (the repeat guard);
    - any call is in config.APPROVAL_REQUIRED and state["declined"] is false: "approval" (the card);
    - otherwise "tools". After a declined card the tools node answers further writes itself, without a new card.
    """
    # Step 3: calls = state['messages'][-1].tool_calls; no calls: 'check'; state.get('steps', 0) >=
    #   config.MAX_BOOKING_STEPS or state.get('tokens', 0) >= config.MAX_TOKENS: 'handover';
    #   repeats_a_failure(state): 'handover'; any call name in config.APPROVAL_REQUIRED and not
    #   state.get('declined'): 'approval'; else 'tools'.
    raise NotImplementedError("Step 3: next_step() in guards.py")


def after_tools(state: dict[str, Any]) -> str:
    """After the tools node: hand over when a budget stopped the step or one tool keeps failing; else the model."""
    if state.get("stop"):
        return "handover"
    if any(n >= config.MAX_FAILURES_PER_TOOL for n in failures_this_turn(state).values()):
        return "handover"
    return "agent"


# ------------------------------------------------------------------------------------------------ retries
def retry_plan(status: int | None, error: dict[str, Any], attempt: int) -> float | None:
    """Seconds to wait before code retries a failed call, or None to give the error to the model (lab 7's plan).

    At most one retry per call: 429 waits retry_after_s (at most config.MAX_RETRY_WAIT_S, 1 second when absent);
    500 and 504 wait 1 second (a 504 after a write is safe to retry only because the retry carries the same
    idempotency key); every other status goes to the model unretried.
    """
    if attempt >= 2:
        return None
    if status == 429:
        wait = error.get("retry_after_s")
        return min(max(1.0 if wait is None else float(wait), 0.0), float(config.MAX_RETRY_WAIT_S))
    if status in (500, 504):
        return 1.0
    return None
