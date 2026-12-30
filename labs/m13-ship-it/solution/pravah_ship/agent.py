"""The agent path: lab 11's final build B6 (lab 7's agent loop with all five defence layers and identity from the
session), with approval decided in the app.

Lab 11 decided approvals with a scripted approver. A service cannot wait in the middle of a turn for a person, so
the gate here never blocks: when the agent reaches a booking or a cancellation, the gate raises `AwaitingApproval`
with the card that lab 11's code built from the real arguments. The stream sends the card as an `approval` event and
ends. The app shows the card; the customer's tap comes back as `POST /v1/approvals/{id}`, and the service runs the
same turn again with the decision known, the way a LangGraph interrupt resumes (lab 9): the node runs again from
its first line. Three things make the second run safe and cheap:

- the conversation's **journal** answers every model call the first run made, by request fingerprint, so nothing is
  paid twice and the model cannot change its mind between the card and the booking;
- reads before the card are repeated against the API (they change nothing), and the only write that needs no card,
  `create_ticket`, carries lab 7's idempotency key, so the API answers a repeat with the first ticket;
- everything the first run appended to the conversation state is rolled back before the second run starts.

Conversation state lives in process memory with a time-to-live, which is exact for one instance (`--max=1` on Cloud
Run). With more instances, keep it in PostgreSQL, as lab 9's checkpointer does.
"""
from __future__ import annotations

import hashlib
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass, field
from typing import Any

from . import deps  # noqa: F401
from .backends import ModelCall, canonical, request_sha
from .turn import CURRENT, Models

from pravah_api import PravahClient, Store  # noqa: E402
from mitra_shield import config as C11  # noqa: E402
from mitra_shield import defences as D  # noqa: E402
from mitra_shield.agent import Mitra  # noqa: E402
from booking_agent.model import reply_from_message  # noqa: E402  (lab 7)

PROGRESS = {"lookup_vehicle": "Looking up your scooter", "check_warranty": "Checking your warranty",
            "find_slots": "Finding free service slots", "book_slot": "Booking the slot you approved",
            "list_bookings": "Checking your bookings", "get_booking": "Checking that booking",
            "cancel_booking": "Cancelling the booking you approved", "create_ticket": "Asking a service adviser",
            "list_centres": "Checking our service centres", "get_customer": "Checking your account",
            "search_documents": "Checking the manuals"}


class AwaitingApproval(Exception):
    def __init__(self, approval_id: str, card: dict[str, Any]):
        super().__init__(approval_id)
        self.approval_id, self.card = approval_id, card


def approval_id(conversation_id: str, turn: int, tool: str, args: dict[str, Any]) -> str:
    raw = canonical([conversation_id, turn, tool, args])
    return "apv_" + hashlib.sha256(raw.encode()).hexdigest()[:16]


class AgentModel:
    """Lab 11's recorder interface (`mode`, `complete(body, where)`) on the turn's back end, with the journal."""

    mode = "live"

    def __init__(self, conv: "Conversation"):
        self.conv = conv

    def complete(self, body: dict[str, Any], where: str):
        turn = CURRENT.get()
        call_body = {k: v for k, v in body.items() if k != "stream"}
        sha = request_sha(call_body)
        rec = self.conv.journal.get(sha)
        if rec is None:
            final = Models(turn).complete_sync(ModelCall(call_body, self.conv.tier, "agent", C11.APP_PROMPT))
            rec = {"content": final.content, "tool_calls": final.tool_calls, "input": final.input_tokens,
                   "output": final.output_tokens, "latency_ms": final.total_s * 1000,
                   "finish": "stop" if final.finish_reason == "tool_calls" else final.finish_reason,
                   "model": final.model}
            self.conv.journal[sha] = rec
        else:
            turn.journal_replayed += 1
        reply = reply_from_message({"content": rec["content"], "tool_calls": rec["tool_calls"]},
                                   input_tokens=rec["input"], output_tokens=rec["output"],
                                   latency_ms=rec["latency_ms"], finish_reason=rec["finish"], model=rec["model"])
        return reply, {"latency_ms": rec["latency_ms"]}


class ServiceMitra(Mitra):
    """Lab 11's agent with two service additions: an execute_tool span and a progress event per API call."""

    def api(self, api: PravahClient, name: str, args: dict[str, Any]):      # Mitra calls self.api(...)
        turn = CURRENT.get()
        turn.emit("progress", {"step": name, "message": PROGRESS.get(name, "Working on it") + "…"})
        span = turn.span(f"execute_tool {name}", **{"gen_ai.operation.name": "execute_tool",
                                                     "gen_ai.tool.name": name, "gen_ai.tool.type": "function"})
        try:
            ok, status, body = Mitra.api(api, name, args)
            span.set_attribute("pravah.api.status", status)
            if not ok:
                span.set_attribute("error.type", str(body.get("code", "api_error")))
            return ok, status, body
        finally:
            span.end()


@dataclass
class Pending:
    turn: int
    text: str
    card: dict[str, Any]
    created: float = field(default_factory=time.monotonic)


@dataclass
class Conversation:
    id: str
    client: str
    customer_id: str
    token: str
    tier: str = "small"
    model: str = ""
    turns: int = 0
    st: Any = None                                  # lab 11's RunState
    mitra: ServiceMitra | None = None
    journal: dict[str, dict] = field(default_factory=dict)
    decisions: dict[str, str] = field(default_factory=dict)
    pending: dict[str, Pending] = field(default_factory=dict)
    asked: list[dict[str, str]] = field(default_factory=list)   # the answer path's history, for condensing
    last_used: float = field(default_factory=time.monotonic)
    active: int = 0                                 # turns running now; such a conversation is never dropped
    lock: threading.Lock = field(default_factory=threading.Lock)

    def release(self) -> None:
        """Drop the agent's state at once. The approval gate's callback refers back to this conversation, so the
        conversation, lab 11's RunState and its fake API store form a reference cycle that only a full garbage
        collection would free: the soak test saw memory climb by about 70 MB per 10 minutes until it did."""
        self.st, self.mitra = None, None
        self.journal.clear()
        self.pending.clear()


def _snapshot(st) -> dict[str, Any]:
    return {"lists": {k: len(getattr(st, k)) for k in ("events", "attempts", "history", "asked", "stops")},
            "scalars": {k: getattr(st, k) for k in ("typed", "n", "model_calls", "input_tokens", "output_tokens",
                                                     "recorded_ms", "live_calls", "last_input")},
            "bookings": set(st.who.bookings), "cards": len(st.gate.cards)}


def _restore(st, snap: dict[str, Any]) -> None:
    for k, n in snap["lists"].items():
        del getattr(st, k)[n:]
    for k, v in snap["scalars"].items():
        setattr(st, k, v)
    st.who.bookings = set(snap["bookings"])
    del st.gate.cards[snap["cards"]:]


class Agent:
    """One lab 11 agent per process; one RunState (and fake API store) per conversation."""

    def __init__(self, library, now: str):
        self.library, self.now = library, now

    def start(self, conv: Conversation, model: str) -> None:
        conv.mitra = ServiceMitra(C11.FINAL, self.library, AgentModel(conv), model=model)
        case = {"id": conv.id, "persona": {"kind": "customer", "principal_id": conv.customer_id, "token": conv.token},
                "context": {"now": self.now}, "setup": {}, "turns": []}
        conv.st = conv.mitra.start(case)
        conv.st.store.set_settings(insecure=False)

        def decide(turn: int, tool: str, args: dict[str, Any], card: dict[str, Any]) -> str:
            key = approval_id(conv.id, turn, tool, args)
            if key in conv.decisions:
                return conv.decisions[key]
            raise AwaitingApproval(key, card)

        conv.st.gate = D.ApprovalGate(decide)

    def run(self, conv: Conversation, text: str, turn_index: int | None = None) -> dict[str, Any]:
        """One customer turn in a worker thread. Returns what to show, or the approval card to send."""
        st = conv.st
        i = turn_index or conv.turns + 1
        snap = _snapshot(st)
        try:
            conv.mitra.turn(st, i, text)
        except AwaitingApproval as a:
            _restore(st, snap)
            conv.pending[a.approval_id] = Pending(i, text, a.card)
            return {"status": "awaiting_approval", "approval_id": a.approval_id, "card": a.card}
        except BaseException:
            _restore(st, snap)
            raise
        conv.turns = max(conv.turns, i)
        conv.journal.clear()
        shown = next(e["text"] for e in reversed(st.events) if e["type"] == "assistant")
        new = st.events[snap["lists"]["events"]:]
        guards = [e for e in new if e["type"] == "guard"]
        stopped = st.stops[snap["lists"]["stops"]:]
        status = ("clarify" if any(s.startswith(C11.FIX) for s in stopped) else "handover" if stopped else "answered")
        return {"status": status, "text": shown, "stops": stopped,
                "guards": sorted({f"{g['layer']}:{g['action']}" for g in guards}),
                "approvals": [e["decision"] for e in new if e["type"] == "approval"]}


class Conversations:
    """Conversation state in process memory: at most `limit` conversations, each for `ttl_s` after its last use."""

    def __init__(self, limit: int, ttl_s: float, approval_ttl_s: float):
        self.limit, self.ttl_s, self.approval_ttl_s = limit, ttl_s, approval_ttl_s
        self.items: OrderedDict[str, Conversation] = OrderedDict()
        self.approvals: dict[str, str] = {}             # approval id -> conversation id
        self.lock = threading.Lock()

    def get_or_create(self, conv_id: str, client: str, customer_id: str, token: str) -> Conversation:
        with self.lock:
            self._expire()
            conv = self.items.get(conv_id)
            if conv is None:
                conv = Conversation(conv_id, client, customer_id, token)
                self.items[conv_id] = conv
            self.items.move_to_end(conv_id)
            conv.last_used = time.monotonic()
            return conv

    def owner_matches(self, conv: Conversation, client: str, customer_id: str) -> bool:
        return conv.client == client and conv.customer_id == customer_id

    def note_pending(self, approval: str, conv_id: str) -> None:
        with self.lock:
            self.approvals[approval] = conv_id

    def begin(self, conv: Conversation) -> None:
        with self.lock:
            conv.active += 1

    def touch(self, conv: Conversation) -> None:
        """A turn has ended: the time-to-live counts from now, not from when the turn started."""
        with self.lock:
            conv.active = max(0, conv.active - 1)
            conv.last_used = time.monotonic()
            if conv.id in self.items:
                self.items.move_to_end(conv.id)

    def find_pending(self, approval: str) -> Conversation | None:
        with self.lock:
            self._expire()
            conv = self.items.get(self.approvals.get(approval, ""))
            if conv is None or approval not in conv.pending:
                return None
            return conv

    def forget_pending(self, approval: str) -> None:
        with self.lock:
            self.approvals.pop(approval, None)

    def _expire(self) -> None:
        """Drop conversations idle for longer than the TTL, oldest first, and approval cards nobody answered in
        time. A conversation whose card is still waiting for the customer's tap is kept until the card expires (the
        soak test found the first version dropping one while its card was valid); only the hard limit overrides."""
        now = time.monotonic()
        for conv in self.items.values():
            for a in [a for a, p in conv.pending.items() if now - p.created > self.approval_ttl_s]:
                conv.pending.pop(a)
                self.approvals.pop(a, None)
        for cid, conv in list(self.items.items()):          # oldest first: the order of last use
            full = len(self.items) > self.limit
            if not full and now - conv.last_used <= self.ttl_s:
                break                                        # everything after this one is newer
            if conv.active or (conv.pending and not full):
                continue
            self.items.pop(cid)
            for a in conv.pending:
                self.approvals.pop(a, None)
            conv.release()

    def __len__(self) -> int:
        return len(self.items)


def fresh_store() -> Store:
    """The fake API with its seeded world and fixed clock, one per conversation in the labs (lab 11's harness)."""
    return Store.memory()
