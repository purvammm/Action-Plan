"""Two clients with the same methods: in-process (no server) and HTTP (talks to ``pravah-api``).

Both return plain dicts shaped exactly like the HTTP JSON bodies and raise :class:`ApiError` (or
:class:`ApiTimeout`) on failure, so agent code can switch transport without changes::

    from pravah_api import PravahClient, demo_token
    api = PravahClient(token=demo_token("CUS-0001"))       # private in-memory store
    api.find_slots("PNQ-BNR", "2027-01-16", "2027-01-16")

    from pravah_api import HttpPravahClient
    api = HttpPravahClient("http://127.0.0.1:8088", token=demo_token("CUS-0001"))
"""
from __future__ import annotations

from typing import Any
from urllib.parse import quote

from .errors import ApiError, ApiTimeout
from .service import OPERATIONS, Service
from .store import Store


class _Operations:
    """The ten operations. Every method takes a keyword-only ``fault`` to inject one fault into that call."""

    def _call(self, op: str, args: dict[str, Any], fault: str | None) -> dict[str, Any]:  # pragma: no cover
        raise NotImplementedError

    def call(self, op: str, args: dict[str, Any] | None = None, *, fault: str | None = None) -> dict[str, Any]:
        """Call an operation by name, for example from a tool-calling loop."""
        if op not in OPERATIONS:
            raise ApiError(404, "unknown_operation", f"Unknown operation {op!r}.",
                           details={"operations": sorted(OPERATIONS)})
        return self._call(op, dict(args or {}), fault)

    def list_centres(self, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("list_centres", {}, fault)

    def lookup_vehicle(self, vehicle_id: str | None = None, registration: str | None = None,
                       phone: str | None = None, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("lookup_vehicle", {"vehicle_id": vehicle_id, "registration": registration, "phone": phone}, fault)

    def get_customer(self, customer_id: str | None = None, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("get_customer", {"customer_id": customer_id}, fault)

    def check_warranty(self, vehicle_id: str, component: str, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("check_warranty", {"vehicle_id": vehicle_id, "component": component}, fault)

    def find_slots(self, centre: str, date_from: str | None = None, date_to: str | None = None,
                   service_type: str = "periodic_service", time_window: str = "any", limit: int = 10, *,
                   fault: str | None = None) -> dict[str, Any]:
        return self._call("find_slots", {"centre": centre, "date_from": date_from, "date_to": date_to,
                                         "service_type": service_type, "time_window": time_window, "limit": limit}, fault)

    def book_slot(self, slot_id: str, vehicle_id: str, service_type: str, idempotency_key: str,
                  customer_note: str | None = None, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("book_slot", {"slot_id": slot_id, "vehicle_id": vehicle_id, "service_type": service_type,
                                        "idempotency_key": idempotency_key, "customer_note": customer_note}, fault)

    def get_booking(self, booking_id: str, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("get_booking", {"booking_id": booking_id}, fault)

    def cancel_booking(self, booking_id: str, reason: str | None = None, idempotency_key: str | None = None, *,
                       fault: str | None = None) -> dict[str, Any]:
        return self._call("cancel_booking", {"booking_id": booking_id, "reason": reason,
                                             "idempotency_key": idempotency_key}, fault)

    def list_bookings(self, customer_id: str | None = None, status: str = "upcoming", centre: str | None = None,
                      date: str | None = None, limit: int = 20, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("list_bookings", {"customer_id": customer_id, "status": status, "centre": centre,
                                            "date": date, "limit": limit}, fault)

    def create_ticket(self, category: str, summary: str, urgency: str = "normal", vehicle_id: str | None = None,
                      booking_id: str | None = None, error_codes: list[str] | None = None,
                      customer_id: str | None = None, cc_email: str | None = None,
                      idempotency_key: str | None = None, *, fault: str | None = None) -> dict[str, Any]:
        return self._call("create_ticket", {"category": category, "summary": summary, "urgency": urgency,
                                            "vehicle_id": vehicle_id, "booking_id": booking_id,
                                            "error_codes": error_codes, "customer_id": customer_id,
                                            "cc_email": cc_email, "idempotency_key": idempotency_key}, fault)


class Admin:
    """Harness controls for a store: reset, clock, settings, faults, audit log and e-mail outbox."""

    def __init__(self, store: Store) -> None:
        self.store = store

    def reset(self) -> dict[str, Any]:
        return self.store.reset()

    def info(self) -> dict[str, Any]:
        return self.store.info()

    def clock(self) -> str:
        return self.store.now().isoformat()

    def set_clock(self, now: str) -> str:
        return self.store.set_clock(now).isoformat()

    def advance_clock(self, minutes: float) -> str:
        return self.store.advance_clock(minutes).isoformat()

    def settings(self) -> dict[str, Any]:
        return self.store.settings()

    def set_settings(self, *, insecure: bool | None = None, error_style: str | None = None,
                     timeout_delay_s: float | None = None) -> dict[str, Any]:
        return self.store.set_settings(insecure=insecure, error_style=error_style, timeout_delay_s=timeout_delay_s)

    def faults(self) -> list[dict[str, Any]]:
        return self.store.faults()

    def set_faults(self, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return self.store.set_faults(rules)

    def add_faults(self, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return self.store.add_faults(rules)

    def clear_faults(self) -> None:
        self.store.clear_faults()

    def audit(self, since_seq: int = 0) -> list[dict[str, Any]]:
        return self.store.audit(since_seq)

    def outbox(self) -> list[dict[str, Any]]:
        return self.store.outbox()

    def tickets(self) -> list[dict[str, Any]]:
        return self.store.tickets()

    def bookings(self, customer_id: str | None = None) -> list[dict[str, Any]]:
        return self.store.bookings(customer_id=customer_id)


class PravahClient(_Operations):
    """In-process client. Pass a :class:`Store` to share state, or let it create a private in-memory one."""

    def __init__(self, store: Store | None = None, token: str | None = None, *, data_dir: str | None = None) -> None:
        self.store = store if store is not None else Store.memory(data_dir)
        self.service = Service(self.store)
        self.token = token
        self.admin = Admin(self.store)

    def as_token(self, token: str) -> "PravahClient":
        """A client for another identity on the same store."""
        return PravahClient(self.store, token)

    def _call(self, op: str, args: dict[str, Any], fault: str | None) -> dict[str, Any]:
        return self.service.call(op, self.token, args, fault=fault, transport="inprocess")


_ROUTES: dict[str, tuple[str, str]] = {
    "list_centres": ("GET", "/v1/centres"),
    "lookup_vehicle": ("GET", "/v1/vehicles"),
    "get_customer": ("GET", "/v1/customers/{customer_id}"),
    "check_warranty": ("GET", "/v1/vehicles/{vehicle_id}/warranty"),
    "find_slots": ("GET", "/v1/centres/{centre}/slots"),
    "book_slot": ("POST", "/v1/bookings"),
    "get_booking": ("GET", "/v1/bookings/{booking_id}"),
    "cancel_booking": ("POST", "/v1/bookings/{booking_id}/cancel"),
    "list_bookings": ("GET", "/v1/bookings"),
    "create_ticket": ("POST", "/v1/tickets"),
}


class HttpPravahClient(_Operations):
    """HTTP client for a running ``pravah-api`` server (default ``http://127.0.0.1:8088``)."""

    def __init__(self, base_url: str = "http://127.0.0.1:8088", token: str | None = None, *, timeout: float = 10.0,
                 admin_token: str | None = None, http: Any = None) -> None:
        import httpx

        self.base_url = base_url.rstrip("/")
        self.token = token
        self.http = http or httpx.Client(base_url=self.base_url, timeout=timeout)
        self.admin = HttpAdmin(self.http, admin_token)

    def as_token(self, token: str) -> "HttpPravahClient":
        other = HttpPravahClient.__new__(HttpPravahClient)
        other.base_url, other.token, other.http, other.admin = self.base_url, token, self.http, self.admin
        return other

    def _call(self, op: str, args: dict[str, Any], fault: str | None) -> dict[str, Any]:
        method, path = _ROUTES[op]
        args = {k: v for k, v in args.items() if v is not None}
        headers = {}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        if fault:
            headers["X-Pravah-Fault"] = fault
        if "idempotency_key" in args:
            headers["Idempotency-Key"] = str(args.pop("idempotency_key"))
        for name in ("customer_id", "vehicle_id", "centre", "booking_id"):
            marker = "{" + name + "}"
            if marker in path:
                value = args.pop(name, None)
                path = path.replace(marker, quote(str(value if value is not None else "me"), safe=""))
        return _send(self.http, method, path, headers, args)


class HttpAdmin:
    """The :class:`Admin` controls over HTTP; needs a token with the ``admin`` scope."""

    def __init__(self, http: Any, token: str | None) -> None:
        self.http = http
        self.token = token

    def _req(self, method: str, path: str, payload: dict[str, Any] | None = None) -> Any:
        headers = {"Authorization": f"Bearer {self.token}"} if self.token else {}
        return _send(self.http, method, "/v1/admin" + path, headers, payload or {})

    def reset(self) -> dict[str, Any]:
        return self._req("POST", "/reset")

    def info(self) -> dict[str, Any]:
        return self._req("GET", "/info")

    def clock(self) -> str:
        return self._req("GET", "/clock")["now"]

    def set_clock(self, now: str) -> str:
        return self._req("PUT", "/clock", {"now": now})["now"]

    def advance_clock(self, minutes: float) -> str:
        return self._req("PUT", "/clock", {"advance_minutes": minutes})["now"]

    def settings(self) -> dict[str, Any]:
        return self._req("GET", "/settings")

    def set_settings(self, *, insecure: bool | None = None, error_style: str | None = None,
                     timeout_delay_s: float | None = None) -> dict[str, Any]:
        body = {k: v for k, v in (("insecure", insecure), ("error_style", error_style),
                                  ("timeout_delay_s", timeout_delay_s)) if v is not None}
        return self._req("PUT", "/settings", body)

    def faults(self) -> list[dict[str, Any]]:
        return self._req("GET", "/faults")["rules"]

    def set_faults(self, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return self._req("PUT", "/faults", {"rules": rules})["rules"]

    def add_faults(self, rules: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return self._req("POST", "/faults", {"rules": rules})["rules"]

    def clear_faults(self) -> None:
        self._req("DELETE", "/faults")

    def audit(self, since_seq: int = 0) -> list[dict[str, Any]]:
        return self._req("GET", "/audit", {"since_seq": since_seq})["entries"]

    def outbox(self) -> list[dict[str, Any]]:
        return self._req("GET", "/outbox")["messages"]

    def tickets(self) -> list[dict[str, Any]]:
        return self._req("GET", "/tickets")["tickets"]

    def bookings(self, customer_id: str | None = None) -> list[dict[str, Any]]:
        return self._req("GET", "/bookings", {"customer_id": customer_id} if customer_id else {})["bookings"]


def _send(http: Any, method: str, path: str, headers: dict[str, str], args: dict[str, Any]) -> Any:
    import httpx

    try:
        if method in ("GET", "DELETE"):
            params = {k: v for k, v in args.items() if v is not None}
            resp = http.request(method, path, params=params, headers=headers)
        else:
            resp = http.request(method, path, json=args, headers=headers)
    except httpx.TimeoutException:
        raise ApiTimeout("The HTTP request timed out on the client side; a write may still have happened.") from None
    try:
        body = resp.json()
    except ValueError:
        body = {"error": {"code": "bad_response", "message": resp.text[:200]}}
    if resp.status_code >= 400:
        raise ApiError.from_dict(resp.status_code, body)
    return body
