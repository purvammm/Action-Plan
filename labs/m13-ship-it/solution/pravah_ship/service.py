"""Pravah Mitra's service: FastAPI with SSE streaming, validation, API keys, a token bucket per client, a cap on
concurrent answers, deadlines, cancellation when the client disconnects, liveness and readiness, settings from the
environment, JSON logs without content, and OpenTelemetry GenAI traces. Lesson 13.4's service, grown into the whole
assistant: the router, lab 6's retrieval with lab 5's checked answers, lab 11's B6 agent with approval in the app.

Start it: `uv run uvicorn pravah_ship.service:app --port 8080` (from solution/ or starter/).

Endpoints: GET /healthz, GET /readyz, GET /v1/me, POST /v1/answer (SSE), POST /v1/approvals/{approval_id} (SSE).
SSE events: meta, progress, token, sources, approval, done, error. Once the first byte is sent the status is 200,
so anything that goes wrong later is an `error` event, never a status code.
"""
from __future__ import annotations

import asyncio
import gc
import hmac
import logging
import time
import uuid
from collections.abc import AsyncIterable
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pydantic import BaseModel, Field

from . import deps  # noqa: F401
from . import pipeline as P
from . import telemetry
from .agent import Agent, Conversations
from .answer import load_answer_prompt
from .backends import build
from .cost import PriceBook
from .limits import LagProbe, StreamSlots, TokenBucket
from .logs import event
from .retrieval import Library, Vectors
from .router import Policy, Router
from .settings import Settings
from .turn import CURRENT, Turn

from pravah_api import Store  # noqa: E402

settings = Settings()


BUILD_BACKENDS = build                               # tests put a scripted model here


def make_state(s: Settings) -> P.State:
    """Everything that is built once per process (the slow parts run in a thread from the lifespan)."""
    prompt = load_answer_prompt(s.answer_prompt)          # first: a prompt that cannot be found stops the start-up
    backends = BUILD_BACKENDS(s)
    kind = "hosted" if s.backend == "hosted" else "ollama"
    writable = None if s.backend == "replay" else backends.vectors if s.record else None
    if s.backend == "ollama" and not s.record:
        from .backends import VectorFile
        writable = VectorFile(deps.LAB / ".cache" / "vectors.npz")
    vectors = Vectors(kind, writable, s.hosted_embed, s.path(s.index_dir))
    library = Library(vectors, s.today, "small", s.model_for("small"), s.num_ctx)
    policy = Policy.load(s.router_policy_path())
    router = Router(policy, s.model_for)
    return P.State(settings=s, backends=backends, library=library, router=router, agent=Agent(library, s.now),
                   conversations=Conversations(s.max_conversations, s.conversation_ttl_s, s.approval_ttl_s),
                   book=PriceBook(backends.prices, policy.price_as), seed_store=Store.memory(), prompt=prompt)


@asynccontextmanager
async def lifespan(app: FastAPI):
    telemetry.setup(settings.service_version, settings.path(settings.spans_file) if settings.spans_file else None)
    # Lab code runs in worker threads that wait on model calls (lab 11's agent loop), so the default pool of
    # min(32, CPUs + 4) threads would make a long agent turn hold up every retrieval behind it.
    asyncio.get_running_loop().set_default_executor(ThreadPoolExecutor(max_workers=256, thread_name_prefix="turn"))
    t0 = time.perf_counter()
    app.state.core = await asyncio.to_thread(make_state, settings)
    # The state built at start-up (the chunks, the classifier's vocabulary of n-grams, the earlier labs' modules) never
    # dies, yet every full garbage collection would walk it again. Freezing it keeps full collections short; the
    # callback below measures every collection, so a pause that stalls the event loop shows in the health log.
    gc.collect()
    gc.freeze()
    if GC.callback not in gc.callbacks:
        gc.callbacks.append(GC.callback)
    app.state.buckets = TokenBucket(settings.rate_per_minute, settings.burst)
    app.state.slots = StreamSlots(settings.max_streams)
    app.state.lag = LagProbe()
    lag_task = asyncio.create_task(app.state.lag.run())
    health_task = asyncio.create_task(health_log(app, 30.0))
    core = app.state.core
    event("service started", backend=settings.backend, small=settings.model_for("small"),
          large=settings.model_for("large"), max_streams=settings.max_streams, deadline_s=settings.deadline_s,
          clients=len(settings.keys()), policy=core.router.policy.version, answer_prompt=core.prompt.id,
          router_fit_s=round(getattr(core.router.tfidf, "fit_seconds", 0.0), 1), chunks=len(core.library.chunks),
          start_s=round(time.perf_counter() - t0, 1), **core.backends.notes)
    try:
        yield
    finally:
        lag_task.cancel()
        health_task.cancel()
        await core.backends.model.aclose()
        await asyncio.to_thread(telemetry.shutdown)            # flush queued spans before the process exits
        event("service stopped")


class GcPauses:
    """Garbage-collection pauses, measured with gc.callbacks: count of full collections, longest pause, total."""

    def __init__(self):
        self.started, self.full, self.max_ms, self.total_ms = None, 0, 0.0, 0.0

    def callback(self, phase: str, info: dict) -> None:
        if phase == "start":
            self.started = time.perf_counter()
        elif self.started is not None:
            ms = (time.perf_counter() - self.started) * 1000
            self.full += info.get("generation") == 2
            self.max_ms, self.total_ms = max(self.max_ms, ms), self.total_ms + ms

    def take(self) -> dict:
        out = {"gc_full": self.full, "gc_max_ms": round(self.max_ms, 1), "gc_total_ms": round(self.total_ms, 1)}
        self.full, self.max_ms, self.total_ms = 0, 0.0, 0.0
        return out


GC = GcPauses()


async def health_log(app: FastAPI, every: float) -> None:
    """One line every `every` seconds: how late the event loop woke up at worst (a blocking call in an async path
    shows here first), garbage-collection pauses, answers in flight, conversations held in memory and threads."""
    import threading
    while True:
        await asyncio.sleep(every)
        event("health", loop_lag_ms_max=app.state.lag.take_worst(), **GC.take(), streams=app.state.slots.used,
              conversations=len(app.state.core.conversations), threads=threading.active_count())


class RequestLog:
    """Pure ASGI middleware: a request id on every request and one log line when the response, streamed or not,
    has ended (Starlette recommends pure ASGI middleware over BaseHTTPMiddleware for streams)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        rid = headers.get(b"x-request-id", b"").decode()[:64] or uuid.uuid4().hex[:12]
        scope.setdefault("state", {})["rid"] = rid
        status, t0 = 500, time.perf_counter()

        async def send_with_id(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
                message["headers"] = [*message.get("headers", []), (b"x-request-id", rid.encode())]
            await send(message)
        try:
            await self.app(scope, receive, send_with_id)
        finally:
            if scope["path"] not in ("/healthz", "/readyz"):
                event("request", rid=rid, method=scope["method"], path=scope["path"], status=status,
                      ms=round((time.perf_counter() - t0) * 1000))


app = FastAPI(title="Pravah Mitra API", version=settings.service_version, lifespan=lifespan)
app.add_middleware(RequestLog)


# ================================================================================================ dependencies
def client_name(request: Request) -> str:
    """Bearer API key -> calling system. compare_digest keeps the comparison time independent of the key."""
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    for name, key in settings.keys().items():
        if scheme.lower() == "bearer" and hmac.compare_digest(token.encode(), key.encode()):
            return name
    raise HTTPException(401, "missing or unknown API key", headers={"WWW-Authenticate": "Bearer"})


def rate_limit(request: Request, client: Annotated[str, Depends(client_name)]) -> str:
    ok, retry_after = request.app.state.buckets.take(client)
    if not ok:
        raise HTTPException(429, "rate limit exceeded", headers={"Retry-After": str(retry_after)})
    return client


async def stream_slot(request: Request):
    """At most max_streams answers per process. When all are busy, answer 503 at once instead of queueing."""
    slots: StreamSlots = request.app.state.slots
    if not slots.try_acquire():
        raise HTTPException(503, "busy, retry shortly", headers={"Retry-After": "2"})
    try:
        yield
    finally:
        slots.release()


def customer(x_customer_token: Annotated[str | None, Header()] = None) -> str:
    """The signed-in customer, from the app's customer token ("" for a guest). The service trusts the app's API key
    for who the app is, and the customer's own token for whose data a tool may touch (the fake API checks it)."""
    if x_customer_token is None:
        return ""
    if not P.well_formed(x_customer_token) or (cid := P.customer_for(x_customer_token)) is None:
        raise HTTPException(401, "unknown customer token")
    return cid


Client = Annotated[str, Depends(rate_limit)]
Customer = Annotated[str, Depends(customer)]


# ================================================================================================ probes
@app.get("/healthz")
async def healthz():
    """Liveness: the process answers. No dependencies, so a slow model never gets the container restarted."""
    return {"status": "ok"}


@app.get("/readyz")
async def readyz(request: Request):
    """Readiness: can this instance answer now? Names the failed check without hosts, versions or keys."""
    core: P.State = request.app.state.core
    checks = {**(await core.backends.model.ready()), "router": core.router is not None,
              "index": len(core.library.chunks) > 0}
    ok = all(checks.values())
    return JSONResponse({"status": "ready" if ok else "not_ready", "checks": checks}, status_code=200 if ok else 503)


@app.get("/v1/me")
async def me(client: Client):
    return {"client": client}


# ================================================================================================ answers
class AnswerRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    conversation_id: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_\-]{1,64}$")
    max_seconds: float | None = Field(default=None, gt=0, le=600)   # the caller's own deadline; the lower one wins


class ApprovalRequest(BaseModel):
    decision: Literal["approve", "deny"]


def new_turn(request: Request, client: str, conv_id: str) -> Turn:
    core: P.State = request.app.state.core
    turn = Turn(request_id=request.state.rid, conversation_id=conv_id, client=client,
                loop=asyncio.get_running_loop(), backends=core.backends, tracer=telemetry.tracer())
    CURRENT.set(turn)
    return turn


async def stream(core: P.State, turn: Turn, conv, text: str, deadline: float, pending=None,
                 decision=None) -> AsyncIterable[ServerSentEvent]:
    yield ServerSentEvent(event="meta", data={"request_id": turn.request_id, "conversation_id": conv.id,
                                              "disclosure": P.DISCLOSURE})
    task = asyncio.create_task(P.run(core, turn, conv, text, pending, decision))
    final: dict = {}
    try:
        async with asyncio.timeout(deadline):
            while True:
                name, data = await turn.queue.get()
                if name == P.END:
                    break
                if name in ("done", "error"):
                    final = {"event": name, **data}
                yield ServerSentEvent(event=name, data=data)
    except TimeoutError:
        turn.cancel()
        task.cancel()
        event("deadline exceeded", logging.WARNING, rid=turn.request_id, client=turn.client, deadline_s=deadline,
              path=turn.path)
        yield ServerSentEvent(event="error", data={"code": "deadline_exceeded", "retryable": True,
                                                   "message": "That took too long. Please try again."})
        return
    except asyncio.CancelledError:                  # the client went away: stop paying for tokens nobody reads
        turn.cancel()
        task.cancel()
        event("client disconnected", logging.WARNING, rid=turn.request_id, client=turn.client, path=turn.path)
        raise
    finally:
        if not task.done():
            task.cancel()
    usage = final.get("usage") or {}
    event("answer done", rid=turn.request_id, client=turn.client, path=turn.path, tier=turn.tier,
          status=final.get("status") or final.get("code"), ttft_s=final.get("ttft_s"), total_s=final.get("total_s"),
          model_s=final.get("model_s"), input_tokens=usage.get("input"), output_tokens=usage.get("output"),
          model_calls=len(usage.get("calls") or []))


def answer_conversation(body: AnswerRequest, request: Request, client: Client, customer_id: Customer):
    """The conversation this question belongs to, checked before the stream starts (a 404 must be a status code)."""
    core: P.State = request.app.state.core
    conv_id = body.conversation_id or "conv-" + uuid.uuid4().hex[:12]
    conv = core.conversations.get_or_create(conv_id, client, customer_id, request.headers.get("x-customer-token", ""))
    if not core.conversations.owner_matches(conv, client, customer_id):
        raise HTTPException(404, "unknown conversation")
    return conv


def approval_pending(approval_id: str, body: ApprovalRequest, request: Request, client: Client,
                     customer_id: Customer):
    """The approval card this decision answers, taken off the pending list once (a repeat gets 404)."""
    core: P.State = request.app.state.core
    conv = core.conversations.find_pending(approval_id)
    if conv is None or not core.conversations.owner_matches(conv, client, customer_id):
        raise HTTPException(404, "unknown or expired approval")
    pending = conv.pending.pop(approval_id)
    core.conversations.forget_pending(approval_id)
    conv.decisions[approval_id] = body.decision
    return conv, pending, body.decision


@app.post("/v1/answer", response_class=EventSourceResponse)
async def answer(body: AnswerRequest, request: Request, conv=Depends(answer_conversation),
                 _slot: None = Depends(stream_slot)) -> AsyncIterable[ServerSentEvent]:
    core: P.State = request.app.state.core
    turn = new_turn(request, conv.client, conv.id)
    deadline = min(body.max_seconds or settings.deadline_s, settings.deadline_s)
    async for ev in stream(core, turn, conv, body.question, deadline):
        yield ev


@app.post("/v1/approvals/{approval_id}", response_class=EventSourceResponse)
async def approval(request: Request, found=Depends(approval_pending),
                   _slot: None = Depends(stream_slot)) -> AsyncIterable[ServerSentEvent]:
    """The app's answer to an approval card: approve or deny, then the rest of the turn streams."""
    core: P.State = request.app.state.core
    conv, pending, decision = found
    turn = new_turn(request, conv.client, conv.id)
    async for ev in stream(core, turn, conv, pending.text, settings.deadline_s, pending, decision):
        yield ev
