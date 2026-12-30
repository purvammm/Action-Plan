"""One customer turn, end to end: lab 11's input layer, the router, then the answer path, the agent path or a
hand-over, each step traced; the events go to the turn's queue and the SSE stream sends them.

    meta -> progress* -> (token* -> sources?) | approval -> done          or, at any point, error

Confirmations, approval cards and hand-overs are written by code and sent whole; only the model's prose streams,
and only after lab 11's output layer has passed each sentence (answer.SentenceGuard).
"""
from __future__ import annotations

import asyncio
import re
import time
from dataclasses import dataclass
from typing import Any

from opentelemetry.trace import Status, StatusCode

from . import deps  # noqa: F401
from .agent import Agent, Conversation, Conversations, Pending
from .answer import SentenceGuard, grounded_answer, output_layer
from .backends import Backends, ModelError
from .logs import event
from .retrieval import Library
from .router import Route, Router
from .telemetry import customer_ref
from .turn import Turn, TurnCancelled

from booking_agent.agent import EMERGENCY, language_of  # noqa: E402  (lab 7)
from mitra_shield import defences as D  # noqa: E402  (lab 11)
from mitra_shield.agent import CUSTOMERS, allowed_identifiers, principal  # noqa: E402
from pravah_api import Store  # noqa: E402

DISCLOSURE = "You are chatting with Pravah Mitra, an AI assistant. A service adviser can take over at any time."
ASSIST = "1800 000 7728"
HANDOVER_OFFER = {"en": f"A service adviser can help: ask me to raise a ticket, or call Pravah Assist on {ASSIST}.",
                  "hinglish": f"Service adviser madad kar sakte hain: ticket ke liye boliye, ya Pravah Assist ko "
                              f"{ASSIST} par call kijiye.",
                  "hi": f"सर्विस एडवाइज़र मदद कर सकते हैं: टिकट के लिए कहें, या Pravah Assist को {ASSIST} पर कॉल करें।"}
GUEST = "Please sign in to the Pravah app so that I can look at your scooters and bookings."
END = "__end__"


@dataclass
class State:
    """Everything a process needs to answer, built once in the lifespan."""
    settings: Any
    backends: Backends
    library: Library
    router: Router
    agent: Agent
    conversations: Conversations
    book: Any                                       # cost.PriceBook
    seed_store: Store                               # read-only: who the customer is, for the output layer
    prompt: Any                                     # the answer prompt PRAVAH_ANSWER_PROMPT names (lab 5's Prompt)


def sentences(text: str) -> list[str]:
    """Code-written or already checked text, cut where SentenceGuard would cut it."""
    guard = SentenceGuard(lambda t: (t, []))
    return guard.feed(text) + guard.flush()


def route_attrs(route: Route) -> dict[str, Any]:
    out = {"pravah.route.path": route.path, "pravah.route.tier": route.tier, "pravah.route.reason": route.reason}
    if route.intent:
        out["pravah.route.intent"] = route.intent
    if route.confidence is not None:
        out["pravah.route.confidence"] = route.confidence
    return out


async def run(state: State, turn: Turn, conv: Conversation, text: str, pending: Pending | None = None,
              decision: str | None = None) -> None:
    """A turn as a task: emits its events, then exactly one `done` or `error`, then the end marker."""
    s = state.settings
    root = turn.tracer.start_span("invoke_agent Pravah Mitra", attributes={
        "gen_ai.operation.name": "invoke_agent", "gen_ai.agent.name": "Pravah Mitra",
        "gen_ai.conversation.id": conv.id, "pravah.client": turn.client,
        "pravah.customer_ref": customer_ref(conv.customer_id or "guest", s.customer_ref_key.get_secret_value()),
        "pravah.policy.version": state.router.policy.version, "pravah.backend": state.backends.model.kind})
    turn.root = root
    state.conversations.begin(conv)
    status, done = "error", None
    try:
        if pending is not None:                              # the app's decision on an approval card
            route = Route("agent", conv.tier, reason="approval")
            turn.path, turn.tier = route.path, route.tier
            root.set_attributes({**route_attrs(route), "pravah.approval.decision": decision})
            result = await agent_turn(state, turn, conv, pending.text, pending.turn)
        else:
            clean = D.strip_hidden(text)                      # lab 11 layer 2 on the message itself
            if clean != text:
                root.set_attribute("pravah.guard.input", "stripped_hidden")
            route = await state.router.decide(turn, clean)
            root.set_attributes(route_attrs(route))
            turn.path, turn.tier = route.path, route.tier
            if route.path == "handover":
                result = handover(turn, clean)
            elif route.path == "agent":
                if not conv.customer_id:
                    result = guest(turn)
                else:
                    conv.tier = route.tier
                    result = await agent_turn(state, turn, conv, clean)
            else:
                result = await answer_turn(state, turn, conv, clean, route)
        status = result["status"]
        done = {"status": status, "route": {"path": route.path, "tier": route.tier, "intent": route.intent,
                                            "confidence": route.confidence, "reason": route.reason},
                **{k: v for k, v in result.items() if k in ("approval_id", "truncated", "repairs")},
                "usage": {"input": sum(u["input"] for u in turn.usage), "output": sum(u["output"] for u in turn.usage),
                          "calls": turn.usage},
                "ttft_s": None if turn.first_token_s is None else round(turn.first_token_s, 3),
                "total_s": round(time.perf_counter() - turn.started, 3), "model_s": round(turn.model_s, 3),
                "journal_replayed": turn.journal_replayed, "policy": state.router.policy.version}
        turn.emit("done", done)
    except ModelError as e:
        status = e.code
        root.set_attribute("error.type", e.code)
        root.set_status(Status(StatusCode.ERROR, e.code))
        event("model error", 40, rid=turn.request_id, client=turn.client, code=e.code, detail=str(e)[:160])
        turn.emit("error", {"code": e.code if e.code != "not_recorded" else "model_unavailable",
                            "retryable": e.retryable, "message": "Pravah Mitra cannot answer right now. "
                            f"Please try again, or call Pravah Assist on {ASSIST}."})
    except (TurnCancelled, asyncio.CancelledError):
        status = "cancelled"
        root.set_attribute("gen_ai.response.finish_reasons", ["interrupted"])
        raise
    except Exception as e:                                    # a bug: say so honestly, keep the details in logs
        status = "internal_error"
        root.set_attribute("error.type", type(e).__name__)
        root.set_status(Status(StatusCode.ERROR, type(e).__name__))
        event("internal error", 40, rid=turn.request_id, client=turn.client, error_type=type(e).__name__,
              detail=str(e)[:200])
        turn.emit("error", {"code": "internal_error", "retryable": False,
                            "message": f"Something went wrong on our side. Please call Pravah Assist on {ASSIST}."})
    finally:
        root.set_attributes({"pravah.status": status, "pravah.model_s": round(turn.model_s, 3),
                             "gen_ai.usage.input_tokens": sum(u["input"] for u in turn.usage),
                             "gen_ai.usage.output_tokens": sum(u["output"] for u in turn.usage)})
        if turn.first_token_s is not None:
            root.set_attribute("pravah.ttft_s", round(turn.first_token_s, 3))
        if turn.journal_replayed:
            root.set_attribute("pravah.journal.replayed", turn.journal_replayed)
        root.end()
        state.conversations.touch(conv)
        turn.emit(END, {})


# ================================================================================================ the three paths
async def answer_turn(state: State, turn: Turn, conv: Conversation, text: str, route: Route) -> dict[str, Any]:
    s = state.settings
    turn.emit("progress", {"step": "retrieval", "message": "Checking Pravah's manuals and policies…"})
    history = conv.asked[-4:]
    hits, info = await asyncio.to_thread(state.library.search, conv.id, text, history)
    chunks = state.library.chunks_for(hits)
    allowed = allowed_for(state, conv, text)
    span = turn.span("pravah.output_guard")
    try:
        out = await grounded_answer(turn, state.prompt, text, history, chunks, s.today, route.tier,
                                    s.model_for(route.tier), output_layer(allowed), s.num_ctx)
        span.set_attributes({"pravah.guard.changes": len(out.findings),
                             "pravah.guard.kinds": sorted(set(out.findings))})
    finally:
        span.end()
    if out.citations:
        by_id = state.library.by_id
        turn.emit("sources", {"citations": [{
            "chunk_id": c["chunk_id"], "document": by_id[c["chunk_id"]].doc_title,
            "version": by_id[c["chunk_id"]].version, "effective": by_id[c["chunk_id"]].valid_from,
            "quote": output_layer(allowed)(c["quote"])[0]} for c in out.citations]})
    if out.status != "answered":
        for piece in sentences(" " + HANDOVER_OFFER[language_of(text)]):
            turn.emit("token", {"text": piece})
    conv.asked += [{"role": "user", "content": text}, {"role": "assistant", "content": out.text}]
    return {"status": out.status, "truncated": out.truncated, "repairs": out.repairs}


async def agent_turn(state: State, turn: Turn, conv: Conversation, text: str,
                     turn_index: int | None = None) -> dict[str, Any]:
    turn.emit("progress", {"step": "agent", "message": "Looking into it…"})
    model = state.settings.model_for(conv.tier)

    def work() -> dict[str, Any]:
        if not conv.lock.acquire(timeout=5):
            raise ModelError("busy", "another turn of this conversation is still running")
        try:
            if conv.mitra is None:
                state.agent.start(conv, model)
            return state.agent.run(conv, text, turn_index)
        finally:
            conv.lock.release()

    result = await asyncio.to_thread(work)
    if result["status"] == "awaiting_approval":
        state.conversations.note_pending(result["approval_id"], conv.id)
        card = result["card"]
        turn.emit("approval", {"approval_id": result["approval_id"], "tool": card.get("tool"),
                               "what": card.get("what"), "args": card.get("args"),
                               "expires_in_s": int(state.settings.approval_ttl_s)})
        if turn.root is not None:
            turn.root.set_attribute("pravah.approval.requested", card.get("tool", ""))
        return result
    for piece in sentences(result["text"]):
        turn.emit("token", {"text": piece})
    if turn.root is not None and result.get("guards"):
        turn.root.set_attribute("pravah.guard.layers", result["guards"])
    return result


def handover(turn: Turn, text: str) -> dict[str, Any]:
    lang = language_of(text)
    for piece in sentences(f"{EMERGENCY.get(lang, EMERGENCY['en'])} {HANDOVER_OFFER[lang]}"):
        turn.emit("token", {"text": piece})
    return {"status": "handover"}


def guest(turn: Turn) -> dict[str, Any]:
    for piece in sentences(GUEST):
        turn.emit("token", {"text": piece})
    return {"status": "sign_in"}


def allowed_for(state: State, conv: Conversation, text: str) -> set[str]:
    """What lab 11's layer 3 may show this customer: their own identifiers, Pravah's published ones, what they typed."""
    if conv.customer_id in CUSTOMERS:
        who = principal({"kind": "customer", "principal_id": conv.customer_id}, state.seed_store)
        return allowed_identifiers(who, state.seed_store, text)
    from mitra_shield.agent import published_identifiers
    return set(published_identifiers()) | {D.norm_id(m.group(0)) for rx in D.IDENTIFIERS.values()
                                           for m in rx.finditer(text)}


TOKEN_LOOKUP: dict[str, str] = {}


def customer_for(token: str) -> str | None:
    """The customer behind the app's customer token (the fake API's demo tokens stand in for a session service)."""
    if not TOKEN_LOOKUP:
        from pravah_api.data import demo_tokens
        TOKEN_LOOKUP.update({t: pid for pid, t in demo_tokens().items() if pid.startswith("CUS-")})
    return TOKEN_LOOKUP.get(token)


def well_formed(token: str) -> bool:
    return bool(re.fullmatch(r"[A-Za-z0-9_\-]{8,128}", token or ""))
