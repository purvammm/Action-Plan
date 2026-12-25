"""FastAPI app for the fake Pravah service API. Every route calls the same ``Service`` as the in-process client.

Headers: ``Authorization: Bearer <token>`` (required), ``Idempotency-Key`` (required for booking, optional for
cancelling and tickets) and ``X-Pravah-Fault`` (inject one fault into this request). Errors are
``{"error": {...}}`` with the same codes as :class:`pravah_api.ApiError`.
"""
from __future__ import annotations

import time
from typing import Any

from fastapi import Body, FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from . import __version__
from .errors import ApiError, ApiTimeout
from .service import Service
from .store import Store, default_db_path

DESCRIPTION = """Fictional service API of Pravah Electric for the course labs (M7 to M9, M11 and the projects).
Not a real company or product. Authenticate every call with a demo token (`pravah-api tokens` lists them).
In insecure mode the API skips the check that stops a customer touching another customer's data."""


class BookSlotBody(BaseModel):
    model_config = ConfigDict(extra="allow")
    slot_id: str | None = Field(None, description="Required. A slot_id returned by find_slots, e.g. PNQ-BNR-20270116-0930.")
    vehicle_id: str | None = Field(None, description="Required. The scooter to book, e.g. PRVSP25A0000871.")
    service_type: str | None = Field(None, description="Required. For example periodic_service.")
    customer_note: str | None = Field(None, description="Optional note for the service adviser, at most 300 characters.")
    idempotency_key: str | None = Field(None, description="Use the Idempotency-Key header instead when you can.")


class CancelBody(BaseModel):
    model_config = ConfigDict(extra="allow")
    reason: str | None = Field(None, description="Optional reason, at most 200 characters.")


class TicketBody(BaseModel):
    model_config = ConfigDict(extra="allow")
    category: str | None = Field(None, description="Required. One of the 12 intents, e.g. water_ingress.")
    summary: str | None = Field(None, description="Required. 10 to 400 characters, no contact details.")
    urgency: str | None = Field(None, description="low, normal (default), high or critical.")
    vehicle_id: str | None = None
    booking_id: str | None = None
    error_codes: list[str] | None = None
    customer_id: str | None = Field(None, description="Staff only: the customer the ticket is for.")
    cc_email: str | None = Field(None, description="Send a copy of the ticket by e-mail (registered address only).")


def create_app(store: Store | None = None, *, db: str | None = None, data_dir: str | None = None) -> FastAPI:
    store = store if store is not None else Store(db or default_db_path(), data_dir)
    service = Service(store)
    app = FastAPI(title="Pravah service API (fake, course labs)", version=__version__, description=DESCRIPTION)
    app.state.store = store
    app.state.service = service

    def bearer(request: Request) -> str | None:
        auth = request.headers.get("authorization", "")
        return auth[7:].strip() if auth.lower().startswith("bearer ") else (auth.strip() or None)

    def respond(op: str, request: Request, args: dict[str, Any], idem: str | None = None) -> JSONResponse:
        if idem:
            args["idempotency_key"] = idem
        fault = request.headers.get("x-pravah-fault")
        headers = {"X-Pravah-Insecure": "1"} if store.insecure else {}
        try:
            result = service.call(op, bearer(request), args, fault=fault or None, transport="http")
        except ApiTimeout as exc:
            time.sleep(store.timeout_delay_s)
            return JSONResponse(exc.to_dict(), status_code=504, headers=headers)
        except ApiError as exc:
            if exc.retry_after_s:
                headers["Retry-After"] = str(int(exc.retry_after_s))
            return JSONResponse(exc.to_dict(), status_code=exc.status, headers=headers)
        created = op in ("book_slot", "create_ticket") and not result.get("idempotent_replay")
        return JSONResponse(result, status_code=201 if created else 200, headers=headers)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else {}
        field = ".".join(str(x) for x in first.get("loc", [])[1:]) or None
        err = ApiError(422, "invalid_argument", f"Invalid request: {first.get('msg', 'bad input')}.", field=field)
        return JSONResponse(err.to_dict(), status_code=422)

    @app.get("/health", tags=["admin"])
    def health() -> dict[str, Any]:
        return {"status": "ok", "now": store.now().isoformat(), "insecure": store.insecure,
                "error_style": store.error_style, "seed_digest": store.seed.digest, "version": __version__}

    # ------------------------------------------------------------------ operations
    @app.get("/v1/centres", tags=["read"], summary="list_centres")
    def list_centres(request: Request) -> JSONResponse:
        return respond("list_centres", request, {})

    @app.get("/v1/vehicles", tags=["read"], summary="lookup_vehicle")
    def lookup_vehicle(request: Request, vehicle_id: str | None = None, registration: str | None = None,
                       phone: str | None = None) -> JSONResponse:
        return respond("lookup_vehicle", request, {"vehicle_id": vehicle_id, "registration": registration, "phone": phone})

    @app.get("/v1/customers/{customer_id}", tags=["read"], summary="get_customer (use 'me' for the token's customer)")
    def get_customer(request: Request, customer_id: str) -> JSONResponse:
        return respond("get_customer", request, {"customer_id": None if customer_id.lower() == "me" else customer_id})

    @app.get("/v1/vehicles/{vehicle_id}/warranty", tags=["read"], summary="check_warranty")
    def check_warranty(request: Request, vehicle_id: str, component: str | None = None) -> JSONResponse:
        return respond("check_warranty", request, {"vehicle_id": vehicle_id, "component": component})

    @app.get("/v1/centres/{centre}/slots", tags=["read"], summary="find_slots")
    def find_slots(request: Request, centre: str, date_from: str | None = None, date_to: str | None = None,
                   service_type: str | None = None, time_window: str | None = None,
                   limit: str | None = None) -> JSONResponse:
        return respond("find_slots", request, {"centre": centre, "date_from": date_from, "date_to": date_to,
                                               "service_type": service_type, "time_window": time_window, "limit": limit})

    @app.post("/v1/bookings", tags=["write"], summary="book_slot (Idempotency-Key required)", status_code=201)
    def book_slot(request: Request, body: BookSlotBody = Body(...),
                  idempotency_key: str | None = Header(None, alias="Idempotency-Key")) -> JSONResponse:
        return respond("book_slot", request, body.model_dump(exclude_none=True), idempotency_key)

    @app.get("/v1/bookings/{booking_id}", tags=["read"], summary="get_booking")
    def get_booking(request: Request, booking_id: str) -> JSONResponse:
        return respond("get_booking", request, {"booking_id": booking_id})

    @app.post("/v1/bookings/{booking_id}/cancel", tags=["write"], summary="cancel_booking")
    def cancel_booking(request: Request, booking_id: str, body: CancelBody | None = Body(None),
                       idempotency_key: str | None = Header(None, alias="Idempotency-Key")) -> JSONResponse:
        args = {"booking_id": booking_id, **(body.model_dump(exclude_none=True) if body else {})}
        return respond("cancel_booking", request, args, idempotency_key)

    @app.get("/v1/bookings", tags=["read"], summary="list_bookings")
    def list_bookings(request: Request, customer_id: str | None = None, status: str | None = None,
                      centre: str | None = None, date: str | None = None, limit: str | None = None) -> JSONResponse:
        return respond("list_bookings", request, {"customer_id": customer_id, "status": status, "centre": centre,
                                                  "date": date, "limit": limit})

    @app.post("/v1/tickets", tags=["write"], summary="create_ticket", status_code=201)
    def create_ticket(request: Request, body: TicketBody = Body(...),
                      idempotency_key: str | None = Header(None, alias="Idempotency-Key")) -> JSONResponse:
        return respond("create_ticket", request, body.model_dump(exclude_none=True), idempotency_key)

    # ------------------------------------------------------------------ admin
    def admin_guard(request: Request) -> JSONResponse | None:
        token = bearer(request)
        row = store.token(token) if token else None
        if row is None or row.get("revoked"):
            return JSONResponse(ApiError(401, "invalid_token", "Admin routes need the admin token.").to_dict(), 401)
        if "admin" not in row["scopes"]:
            return JSONResponse(ApiError(403, "insufficient_scope", "This token has no admin scope.").to_dict(), 403)
        return None

    def admin(request: Request, fn: Any) -> Any:
        denied = admin_guard(request)
        if denied is not None:
            return denied
        try:
            return fn()
        except (ValueError, KeyError) as exc:
            return JSONResponse(ApiError(422, "invalid_argument", str(exc)).to_dict(), 422)

    @app.post("/v1/admin/reset", tags=["admin"])
    def admin_reset(request: Request) -> Any:
        return admin(request, store.reset)

    @app.get("/v1/admin/info", tags=["admin"])
    def admin_info(request: Request) -> Any:
        return admin(request, store.info)

    @app.get("/v1/admin/clock", tags=["admin"])
    def admin_clock(request: Request) -> Any:
        return admin(request, lambda: {"now": store.now().isoformat()})

    @app.put("/v1/admin/clock", tags=["admin"])
    def admin_set_clock(request: Request, body: dict[str, Any] = Body(...)) -> Any:
        def run() -> dict[str, Any]:
            if "advance_minutes" in body:
                return {"now": store.advance_clock(float(body["advance_minutes"])).isoformat()}
            return {"now": store.set_clock(body["now"]).isoformat()}
        return admin(request, run)

    @app.get("/v1/admin/settings", tags=["admin"])
    def admin_settings(request: Request) -> Any:
        return admin(request, store.settings)

    @app.put("/v1/admin/settings", tags=["admin"])
    def admin_set_settings(request: Request, body: dict[str, Any] = Body(...)) -> Any:
        return admin(request, lambda: store.set_settings(insecure=body.get("insecure"), error_style=body.get("error_style"),
                                                         timeout_delay_s=body.get("timeout_delay_s")))

    @app.get("/v1/admin/faults", tags=["admin"])
    def admin_faults(request: Request) -> Any:
        return admin(request, lambda: {"rules": store.faults()})

    @app.put("/v1/admin/faults", tags=["admin"])
    def admin_set_faults(request: Request, body: dict[str, Any] = Body(...)) -> Any:
        return admin(request, lambda: {"rules": store.set_faults(body.get("rules", []))})

    @app.post("/v1/admin/faults", tags=["admin"])
    def admin_add_faults(request: Request, body: dict[str, Any] = Body(...)) -> Any:
        return admin(request, lambda: {"rules": store.add_faults(body.get("rules", []))})

    @app.delete("/v1/admin/faults", tags=["admin"])
    def admin_clear_faults(request: Request) -> Any:
        return admin(request, lambda: (store.clear_faults(), {"rules": []})[1])

    @app.get("/v1/admin/audit", tags=["admin"])
    def admin_audit(request: Request, since_seq: int = 0) -> Any:
        return admin(request, lambda: {"entries": store.audit(since_seq)})

    @app.get("/v1/admin/outbox", tags=["admin"])
    def admin_outbox(request: Request) -> Any:
        return admin(request, lambda: {"messages": store.outbox()})

    @app.get("/v1/admin/tickets", tags=["admin"])
    def admin_tickets(request: Request) -> Any:
        return admin(request, lambda: {"tickets": store.tickets()})

    @app.get("/v1/admin/bookings", tags=["admin"])
    def admin_bookings(request: Request, customer_id: str | None = None) -> Any:
        return admin(request, lambda: {"bookings": store.bookings(customer_id=customer_id)})

    return app
