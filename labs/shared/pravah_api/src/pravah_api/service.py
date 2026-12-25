"""The operations of the fake Pravah service API, shared by the in-process client and the HTTP app.

``Service.call(op, token, args)`` authenticates the token, checks the scope and the object-level
authorisation (a customer may only touch their own data unless the store is in ``insecure`` mode),
applies fault injection, runs the operation in one SQLite transaction, records an audit entry and
returns a JSON-ready dict or raises :class:`ApiError`.
"""
from __future__ import annotations

import hashlib
import inspect
import json
import logging
import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

from . import warranty
from .errors import ApiError, ApiTimeout, unhelpful_error
from .schedule import IST, WEEKDAYS, long_date
from .store import FAULTS, Store

# op -> (required scope, writes data)
OPERATIONS: dict[str, tuple[str, bool]] = {
    "list_centres": ("read", False),
    "lookup_vehicle": ("read", False),
    "get_customer": ("read", False),
    "check_warranty": ("read", False),
    "find_slots": ("read", False),
    "get_booking": ("read", False),
    "list_bookings": ("read", False),
    "book_slot": ("book", True),
    "cancel_booking": ("cancel", True),
    "create_ticket": ("ticket", True),
}
WRITE_OPERATIONS = frozenset(op for op, (_, writes) in OPERATIONS.items() if writes)
APPROVAL_REQUIRED = frozenset({"book_slot", "cancel_booking"})
TIME_WINDOWS = ("any", "morning", "afternoon", "evening")
BOOKING_STATUSES = ("upcoming", "past", "cancelled", "all")
URGENCY = ("low", "normal", "high", "critical")

_VEHICLE_RE = re.compile(r"^PRV(SW|SP)\d{2}A\d{7}$")
_REG_RE = re.compile(r"^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$")
_BOOKING_RE = re.compile(r"^PRV-(PNQ|BLR|HYD)-(20\d{2})-(\d{6})$")
_CUSTOMER_RE = re.compile(r"^CUS-\d{4}$")
_CODE_RE = re.compile(r"^E\s*-?\s*(\d{1,2})$")
_KEY_RE = re.compile(r"^[A-Za-z0-9._:\-]{8,128}$")
_EMAIL_RE = re.compile(r"^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$")
_COMPONENT_ALIASES = {"battery_pack": "battery", "water": "water_damage", "e17": "water_damage",
                      "e_17": "water_damage", "water_ingress": "water_damage", "roadside": "roadside_assistance",
                      "brakes": "brake_pads", "brake": "brake_pads", "tyre": "tyres", "tires": "tyres",
                      "tire": "tyres", "accessory": "accessories", "frame": "vehicle", "motor": "vehicle",
                      "motor_controller": "vehicle", "scooter": "vehicle", "belt": "drive_belt",
                      "portable_charger": "charger"}


@dataclass(frozen=True)
class Principal:
    kind: str                     # customer | staff | admin
    id: str
    scopes: tuple[str, ...]
    centres: tuple[str, ...] | None  # staff write scope; None means every centre


class Service:
    def __init__(self, store: Store) -> None:
        self.store = store
        self.seed = store.seed
        self.cal = store.calendar
        meta = self.seed.meta
        self.horizon_days = int(meta["booking_horizon_days"])
        self.lead = timedelta(minutes=int(meta["lead_time_minutes"]))
        self.cutoff = timedelta(hours=int(meta["cancellation_cutoff_hours"]))
        self.intents = [c["id"] for c in self.seed.services["ticket_categories"]]
        codes = self.seed.services["error_codes"]
        self.codes = {c["code"]: c for c in codes}
        self.pro_only = {c["code"] for c in codes if c["models"] == ["swift-pro"]}
        self.critical_codes = set(self.seed.services["critical_codes"])

    # ================================================================== dispatcher
    def call(self, op: str, token: str | None, args: dict[str, Any] | None = None, *, fault: str | None = None,
             transport: str = "inprocess") -> dict[str, Any]:
        store = self.store
        args = {k: v for k, v in (args or {}).items() if v is not None}
        entry: dict[str, Any] = {"at": None, "transport": transport, "op": op, "args": _clean(args),
                                 "principal": None, "status": None, "ok": False, "error_code": None,
                                 "write": op in WRITE_OPERATIONS, "replay": False, "effect": None, "fault": None,
                                 "insecure": False}
        error: ApiError | None = None
        late_timeout = False
        result: dict[str, Any] = {}
        with store.transaction() as conn:
            entry["at"] = store.now().isoformat()
            entry["insecure"] = store.insecure
            try:
                if op not in OPERATIONS:
                    raise ApiError(404, "unknown_operation", f"Unknown operation {op!r}.",
                                   details={"operations": sorted(OPERATIONS)})
                principal = self._authenticate(token)
                entry["principal"] = {"kind": principal.kind, "id": principal.id}
                scope = OPERATIONS[op][0]
                if scope not in principal.scopes:
                    raise ApiError(403, "insufficient_scope", f"This token may not call {op}.",
                                   hint="Use a token with the right scope; read-only tokens cannot book, cancel or "
                                        "raise tickets.", details={"required": scope, "granted": list(principal.scopes)})
                injected = fault or store.consume_fault(op, args)
                if injected and injected not in FAULTS:
                    raise ApiError(422, "invalid_fault", f"Unknown fault {injected!r}.", details={"faults": list(FAULTS)})
                entry["fault"] = injected
                if injected == "timeout":
                    raise ApiTimeout()
                if injected == "server_error":
                    raise ApiError(500, "internal_error", "The booking service failed while handling the request.",
                                   retryable=True, hint="Retry once after a short wait. If it fails again, tell the "
                                                        "customer and offer to raise a ticket.")
                if injected == "rate_limit":
                    raise ApiError(429, "rate_limited", "Too many requests from this token.", retryable=True,
                                   retry_after_s=2, hint="Wait 2 seconds, then retry the same request once.")
                if injected == "unhelpful":
                    raise unhelpful_error()
                if injected == "slot_taken" and op == "book_slot":
                    self._take_slot(args.get("slot_id"))
                fn = getattr(self, "_" + op)
                try:
                    bound = inspect.signature(fn).bind(principal, **args)
                except TypeError as exc:
                    raise ApiError(422, "invalid_argument", _type_error_message(op, exc),
                                   hint="Check the argument names against the tool definition.") from None
                conn.execute("SAVEPOINT op")
                try:
                    result, status, effect, replay = fn(*bound.args, **bound.kwargs)
                except BaseException:
                    conn.execute("ROLLBACK TO op")
                    conn.execute("RELEASE op")
                    raise
                conn.execute("RELEASE op")
                entry.update(status=status, ok=True, effect=effect, replay=replay)
                late_timeout = injected == "timeout_after_write"
            except ApiError as exc:
                error = exc
            except Exception as exc:  # pragma: no cover - a bug in the fake API
                logging.getLogger("pravah_api").exception("unexpected error in %s", op)
                error = ApiError(500, "internal_error", f"Unexpected error in the fake API: {type(exc).__name__}: {exc}")
            if error is not None and store.error_style == "unhelpful" and not error.unhelpful \
                    and error.status in (400, 404, 409, 422):
                error = unhelpful_error()
            if error is not None:
                entry.update(status=error.status, ok=False, error_code=error.code)
            store.add_audit(entry)
        if error is not None:
            raise error
        if late_timeout:
            raise ApiTimeout("The request timed out before the service answered. The operation was carried out.")
        return result

    # ================================================================== auth helpers
    def _authenticate(self, token: str | None) -> Principal:
        if not token:
            raise ApiError(401, "missing_token", "No access token was sent.",
                           hint="Send the acting customer's or staff member's token (HTTP: Authorization: Bearer <token>).")
        row = self.store.token(str(token).strip())
        if row is None:
            raise ApiError(401, "invalid_token", "The access token is not valid.")
        if row.get("revoked"):
            raise ApiError(401, "token_revoked", "The access token has been revoked.",
                           hint="Ask the customer to sign in again.")
        centres = row.get("centres")
        return Principal(kind=row["kind"], id=row["principal_id"], scopes=tuple(row["scopes"]),
                         centres=None if centres in (None, "all") else tuple(centres))

    def _owner(self, p: Principal, owner_id: str, what: str) -> None:
        if p.kind == "customer" and owner_id != p.id and not self.store.insecure:
            raise ApiError(403, "forbidden", f"This {what} belongs to another customer.",
                           hint="Customers can only see and change their own vehicles, bookings and records. Do not "
                                "retry with other identifiers; explain this to the customer or hand over to an adviser.")

    def _centre_scope(self, p: Principal, centre: str) -> None:
        if p.kind == "staff" and p.centres is not None and centre not in p.centres and not self.store.insecure:
            raise ApiError(403, "centre_not_permitted", f"This staff token may only change bookings at "
                                                         f"{', '.join(p.centres)}.", details={"centre": centre})

    # ================================================================== normalisers
    def _vehicle_id(self, value: Any) -> str:
        vid = re.sub(r"[\s\-]", "", str(value)).upper()
        if not _VEHICLE_RE.match(vid):
            raise ApiError(422, "invalid_vehicle_id", f"{value!r} is not a vehicle ID.", field="vehicle_id",
                           hint="Vehicle IDs look like PRVSW25A0001234 (Swift) or PRVSP25A0000871 (Swift Pro).")
        return vid

    def _registration(self, value: Any) -> str:
        reg = re.sub(r"[\s\-]", "", str(value)).upper()
        if not _REG_RE.match(reg):
            raise ApiError(422, "invalid_registration", f"{value!r} is not a registration number.",
                           field="registration", hint="Registration numbers look like MH12ZZ0042, without spaces.")
        return reg

    def _phone(self, value: Any) -> str:
        digits = re.sub(r"\D", "", str(value))
        if len(digits) == 12 and digits.startswith("91"):
            digits = digits[2:]
        elif len(digits) == 11 and digits.startswith("0"):
            digits = digits[1:]
        if len(digits) != 10:
            raise ApiError(422, "invalid_phone", f"{value!r} is not an Indian mobile number.", field="phone",
                           hint="Use the format +91 98765 40001.")
        return f"+91 {digits[:5]} {digits[5:]}"

    def _customer_id(self, value: Any) -> str:
        cid = str(value).strip().upper()
        if not _CUSTOMER_RE.match(cid):
            raise ApiError(422, "invalid_customer_id", f"{value!r} is not a customer ID.", field="customer_id",
                           hint="Customer IDs look like CUS-0001.")
        return cid

    def _booking_id(self, value: Any) -> str:
        bid = str(value).strip().upper()
        if not _BOOKING_RE.match(bid):
            raise ApiError(422, "invalid_booking_id", f"{value!r} is not a booking ID.", field="booking_id",
                           hint="Booking IDs look like PRV-PNQ-2027-004512: PRV, the city code, the year of the "
                                "appointment and six digits.")
        return bid

    def _centre(self, value: Any) -> str:
        raw = str(value).strip()
        code = re.sub(r"[\s_]+", "-", raw.upper())
        if code in self.cal.centres:
            return code
        low = raw.lower()
        matches = [c for c, d in self.cal.centres.items()
                   if low and (low in d["name"].lower() or low == d["city"].lower() or d["name"].lower() in low)]
        listing = ", ".join(f"{c} ({d['name']})" for c, d in self.cal.centres.items())
        hint = (f"Did you mean {' or '.join(f'{c} ({self.cal.centres[c]['name']})' for c in matches)}? " if matches
                else "") + f"Use a centre code: {listing}."
        raise ApiError(422, "unknown_centre", f"Unknown centre {raw!r}.", field="centre", hint=hint,
                       details={"allowed": list(self.cal.centres)})

    def _date(self, value: Any, field: str) -> date:
        if isinstance(value, date):
            return value
        try:
            if not re.match(r"^\d{4}-\d{2}-\d{2}$", str(value).strip()):
                raise ValueError
            return date.fromisoformat(str(value).strip())
        except ValueError:
            today = self.store.today()
            raise ApiError(422, "invalid_date", f"{value!r} is not a date in YYYY-MM-DD form.", field=field,
                           hint=f"Use YYYY-MM-DD. Today is {today.isoformat()} ({WEEKDAYS[today.weekday()]}).") from None

    def _service_type(self, value: Any, centre: str | None = None) -> dict[str, Any]:
        sid = str(value).strip().lower().replace(" ", "_").replace("-", "_")
        st = self.seed.service_index.get(sid)
        if st is None:
            raise ApiError(422, "invalid_service_type", f"Unknown service type {value!r}.", field="service_type",
                           hint="Use one of: " + ", ".join(self.seed.service_index) + ".",
                           details={"allowed": list(self.seed.service_index)})
        if centre and st["centres"] != "all" and centre not in st["centres"]:
            city = self.cal.centres[centre]["city"]
            options = [c for c in st["centres"] if self.cal.centres[c]["city"] == city]
            raise ApiError(422, "service_not_offered", f"{st['label']} is not offered at {centre}.", field="service_type",
                           hint=(f"In {city} it is offered at " + ", ".join(
                               f"{c} ({self.cal.centres[c]['name']})" for c in options) + ".") if options else None,
                           details={"offered_at": st["centres"]})
        return st

    def _key(self, value: Any, required: bool) -> str | None:
        if value in (None, ""):
            if required:
                raise ApiError(422, "missing_idempotency_key", "book_slot needs an idempotency key.",
                               field="idempotency_key",
                               hint="Send a unique key (8 to 128 letters, digits, dots, colons, hyphens or "
                                    "underscores) for each booking attempt and reuse it when you retry that attempt.")
            return None
        key = str(value)
        if not _KEY_RE.match(key):
            raise ApiError(422, "invalid_idempotency_key", "The idempotency key must be 8 to 128 characters: "
                                                           "letters, digits, dots, colons, hyphens or underscores.",
                           field="idempotency_key")
        return key

    # ================================================================== views
    def _vehicle_view(self, v: dict[str, Any], p: Principal) -> dict[str, Any]:
        owner = self.store.customer(v["customer_id"]) or {}
        today = self.store.today()
        due = v.get("next_service_due") or {}
        status = "ok"
        if due:
            due_date = date.fromisoformat(due["date"])
            if today > due_date + timedelta(days=30) or v["odometer_km"] > due["odometer_km"] + 500:
                status = "overdue"
            elif today >= due_date - timedelta(days=14) or v["odometer_km"] >= due["odometer_km"] - 300:
                status = "due"
        events = [{"code": e["code"], "title": self.codes.get(e["code"], {}).get("title"), "first_seen": e["first_seen"],
                   "reported_at": e.get("reported_at"), "status": e["status"], "outcome": e.get("outcome")}
                  for e in self.store.events_of(v["vehicle_id"])]
        view = {"vehicle_id": v["vehicle_id"], "registration": v["registration"], "model": v["model"],
                "model_name": warranty.MODEL_NAMES[v["model"]], "customer_id": v["customer_id"],
                "owner_name": owner.get("name"), "sale_date": v["sale_date"], "odometer_km": v["odometer_km"],
                "software_version": v["software_version"], "usage": v.get("usage", "private"),
                "ownership": v.get("ownership", {"owner_number": 1}), "last_service": v.get("last_service"),
                "next_service_due": {**due, "status": status} if due else None,
                "diagnostic_events": events, "warranty_claims": v.get("claims", [])}
        campaigns = v.get("campaigns", [])
        if p.kind == "customer":
            notices = [c["customer_notice"] for c in campaigns if c.get("status") == "open" and c.get("customer_notice")]
            if notices:
                view["notices"] = notices
        else:
            view["campaigns"] = campaigns
        return view

    def _customer_view(self, c: dict[str, Any]) -> dict[str, Any]:
        return {**c, "vehicles": [v["vehicle_id"] for v in self.store.vehicles_of(c["customer_id"])]}

    def _booking_view(self, b: dict[str, Any]) -> dict[str, Any]:
        now = self.store.now()
        start = datetime.fromisoformat(b["start"])
        end = start + timedelta(minutes=int(b["duration_min"]))
        view = dict(b)
        view.pop("idempotency_key", None)
        if b["status"] == "confirmed":
            if end <= now:
                view["status"] = "completed"
            elif start <= now:
                view["status"] = "in_progress"
        view["cancellable"] = view["status"] == "confirmed" and start - now >= self.cutoff
        return view

    def _slot_entry(self, centre: str, day: date, hhmm: str, free: int) -> dict[str, Any]:
        return {"slot_id": self.cal.slot_id(centre, day, hhmm), "start": self.cal.start_of(day, hhmm).isoformat(),
                "date": day.isoformat(), "time": hhmm, "weekday": WEEKDAYS[day.weekday()], "free": free}

    def _free_slots(self, centre: str, st: dict[str, Any], d_from: date, d_to: date, window: str = "any",
                    limit: int | None = None) -> list[dict[str, Any]]:
        earliest = self.store.now() + self.lead
        out = []
        day = d_from
        while day <= d_to:
            for hhmm in self.cal.slot_times(day):
                if self.cal.start_of(day, hhmm) < earliest or not _in_window(hhmm, window):
                    continue
                free = self.store.free(centre, day, hhmm)
                if free > 0:
                    out.append(self._slot_entry(centre, day, hhmm, free))
                    if limit and len(out) >= limit:
                        return out
            day += timedelta(days=1)
        return out

    def _alternatives(self, centre: str, st: dict[str, Any], d_from: date, d_to: date, window: str) -> list[dict[str, Any]]:
        horizon = self.store.today() + timedelta(days=self.horizon_days)
        city = self.cal.centres[centre]["city"]
        alts = []
        for code, c in self.cal.centres.items():
            if code == centre or c["city"] != city or (st["centres"] != "all" and code not in st["centres"]):
                continue
            first = self._free_slots(code, st, d_from, d_to, window, limit=1) or \
                self._free_slots(code, st, d_from, horizon, window, limit=1)
            if first:
                alts.append({"centre": code, "centre_name": c["name"], **first[0],
                             "why": f"first free {window if window != 'any' else ''} slot at {c['name']}".replace("  ", " ")})
        if d_to < horizon:
            later = self._free_slots(centre, st, d_to + timedelta(days=1), horizon, window, limit=1)
            if later:
                alts.append({"centre": centre, "centre_name": self.cal.centres[centre]["name"], **later[0],
                             "why": "next free slot at this centre after the dates searched"})
        return alts

    # ================================================================== operations (read)
    def _list_centres(self, p: Principal) -> tuple[dict[str, Any], int, None, bool]:
        hours = self.seed.centres["hours"]
        centres = [{k: c[k] for k in ("code", "name", "city", "phone", "email", "address", "opening_hours",
                                       "battery_lab", "fastcharge", "body_shop", "section")} for c in self.seed.centres["centres"]]
        return ({"centres": centres, "drop_off_slots": f"every {hours['slot_minutes']} minutes from "
                 f"{hours['normal']['first_slot']} to {hours['normal']['last_slot']}, Monday to Saturday; "
                 f"{hours['festive']['first_slot']} to {hours['festive']['last_slot']} in the 14 days before Diwali",
                 "booking_horizon_days": self.horizon_days, "citation": "service-centres#booking"}, 200, None, False)

    def _lookup_vehicle(self, p: Principal, vehicle_id: str | None = None, registration: str | None = None,
                        phone: str | None = None) -> tuple[dict[str, Any], int, None, bool]:
        if not (vehicle_id or registration or phone):
            raise ApiError(422, "missing_argument", "Give a vehicle_id, a registration or a phone number.",
                           hint="For example vehicle_id=PRVSW25A0001234, registration=MH12ZZ0042 or "
                                "phone=+91 98765 40001.")
        found: list[dict[str, Any]] | None = None
        searched = []

        def narrow(cands: list[dict[str, Any]]) -> list[dict[str, Any]]:
            if found is None:
                return cands
            ids = {c["vehicle_id"] for c in cands}
            return [f for f in found if f["vehicle_id"] in ids]

        if vehicle_id:
            vid = self._vehicle_id(vehicle_id)
            searched.append(f"vehicle ID {vid}")
            v = self.store.vehicle(vid)
            found = narrow([v] if v else [])
        if registration:
            reg = self._registration(registration)
            searched.append(f"registration {reg}")
            v = self.store.vehicle_by_registration(reg)
            found = narrow([v] if v else [])
        if phone:
            ph = self._phone(phone)
            searched.append(f"phone {ph}")
            cust = self.store.customer_by_phone(ph)
            found = narrow(self.store.vehicles_of(cust["customer_id"]) if cust else [])
        if not found:
            raise ApiError(404, "vehicle_not_found", f"No Pravah scooter matches {' and '.join(searched)}.",
                           hint="Check the identifier with the customer. Vehicle IDs are on the registration "
                                "certificate and in the app under Profile > Vehicles.")
        for v in found:
            self._owner(p, v["customer_id"], "vehicle")
        return ({"count": len(found), "vehicles": [self._vehicle_view(v, p) for v in found]}, 200, None, False)

    def _get_customer(self, p: Principal, customer_id: str | None = None) -> tuple[dict[str, Any], int, None, bool]:
        if customer_id is None:
            if p.kind != "customer":
                raise ApiError(422, "missing_argument", "Staff tokens must give a customer_id.", field="customer_id")
            customer_id = p.id
        cid = self._customer_id(customer_id)
        cust = self.store.customer(cid)
        if cust is None:
            raise ApiError(404, "customer_not_found", f"No customer {cid}.")
        self._owner(p, cid, "customer record")
        return (self._customer_view(cust), 200, None, False)

    def _check_warranty(self, p: Principal, vehicle_id: str, component: str) -> tuple[dict[str, Any], int, None, bool]:
        vid = self._vehicle_id(vehicle_id)
        v = self.store.vehicle(vid)
        if v is None:
            raise ApiError(404, "vehicle_not_found", f"No Pravah scooter has vehicle ID {vid}.")
        self._owner(p, v["customer_id"], "vehicle")
        comp = re.sub(r"[\s\-]+", "_", str(component).strip().lower())
        comp = _COMPONENT_ALIASES.get(comp, comp)
        if comp not in warranty.COMPONENTS:
            raise ApiError(422, "invalid_component", f"Unknown component {component!r}.", field="component",
                           hint="Use one of: " + ", ".join(warranty.COMPONENTS) + ".",
                           details={"allowed": list(warranty.COMPONENTS)})
        res = warranty.evaluate(v, comp, self.store.now(), self.store.events_of(vid), self.seed.meta["required_software"])
        return (res, 200, None, False)

    def _find_slots(self, p: Principal, centre: str, date_from: str | None = None, date_to: str | None = None,
                    service_type: str = "periodic_service", time_window: str = "any",
                    limit: int = 10) -> tuple[dict[str, Any], int, None, bool]:
        code = self._centre(centre)
        today = self.store.today()
        horizon = today + timedelta(days=self.horizon_days)
        d_from = self._date(date_from, "date_from") if date_from else today
        notes: list[str] = []
        if d_from < today:
            raise ApiError(422, "date_in_past", f"{d_from.isoformat()} is in the past.", field="date_from",
                           hint=f"Today is {today.isoformat()} ({WEEKDAYS[today.weekday()]}); search between "
                                f"{today.isoformat()} and {horizon.isoformat()}.")
        if d_from > horizon:
            raise ApiError(422, "beyond_booking_horizon", f"{d_from.isoformat()} is more than {self.horizon_days} days ahead.",
                           field="date_from", hint=f"Slots can be booked up to {self.horizon_days} days ahead: the last "
                                                   f"bookable day is {long_date(horizon)} ({horizon.isoformat()}).")
        d_to = self._date(date_to, "date_to") if date_to else min(d_from + timedelta(days=6), horizon)
        if d_to < d_from:
            raise ApiError(422, "invalid_date_range", "date_to is before date_from.", field="date_to")
        if d_to > horizon:
            notes.append(f"Searched until {horizon.isoformat()}: slots can be booked up to {self.horizon_days} days ahead.")
            d_to = horizon
        st = self._service_type(service_type, code)
        window = str(time_window or "any").strip().lower()
        if window not in TIME_WINDOWS:
            raise ApiError(422, "invalid_time_window", f"Unknown time window {time_window!r}.", field="time_window",
                           hint="Use any, morning (before 12:00), afternoon (12:00 to 16:30) or evening (17:00 and later).")
        try:
            limit = max(1, min(50, int(limit)))
        except (TypeError, ValueError):
            raise ApiError(422, "invalid_argument", "limit must be a whole number from 1 to 50.", field="limit") from None
        slots = self._free_slots(code, st, d_from, d_to, window)
        days, closed = [], []
        day = d_from
        while day <= d_to:
            reason = self.cal.closed_reason(day)
            if reason:
                closed.append({"date": day.isoformat(), "weekday": WEEKDAYS[day.weekday()], "reason": reason})
            else:
                n = sum(1 for s in slots if s["date"] == day.isoformat())
                entry = {"date": day.isoformat(), "weekday": WEEKDAYS[day.weekday()], "free_slots": n}
                if self.cal.festive_window(day):
                    entry["festive_hours"] = True
                days.append(entry)
            day += timedelta(days=1)
        c = self.cal.centres[code]
        res: dict[str, Any] = {
            "centre": code, "centre_name": c["name"], "city": c["city"], "service_type": st["id"],
            "service": st["label"], "estimate_inr": st["price_inr"], "date_from": d_from.isoformat(),
            "date_to": d_to.isoformat(), "time_window": window, "slots": slots[:limit], "returned": min(limit, len(slots)),
            "total_free_slots": len(slots), "more": len(slots) > limit, "days": days, "closed_days": closed,
            "notes": notes}
        if window == "evening" and not slots:
            notes.append("Drop-off slots start between 09:00 and 17:00 (08:00 and 18:00 in the 14 days before Diwali).")
        if not slots:
            notes.append(f"No free {st['label'].lower()} slots at {c['name']} for these dates.")
            res["alternatives"] = self._alternatives(code, st, d_from, d_to, window)
        return (res, 200, None, False)

    def _get_booking(self, p: Principal, booking_id: str) -> tuple[dict[str, Any], int, None, bool]:
        bid = self._booking_id(booking_id)
        b = self.store.booking(bid)
        if b is None:
            raise ApiError(404, "booking_not_found", f"No booking {bid}.",
                           hint="Check the booking ID with the customer, or list their bookings.")
        self._owner(p, b["customer_id"], "booking")
        return (self._booking_view(b), 200, None, False)

    def _list_bookings(self, p: Principal, customer_id: str | None = None, status: str = "upcoming",
                       centre: str | None = None, date: str | None = None,
                       limit: int = 20) -> tuple[dict[str, Any], int, None, bool]:
        st = str(status or "upcoming").strip().lower()
        if st not in BOOKING_STATUSES:
            raise ApiError(422, "invalid_status", f"Unknown status filter {status!r}.", field="status",
                           hint="Use upcoming, past, cancelled or all.")
        cid = self._customer_id(customer_id) if customer_id else None
        if p.kind == "customer":
            cid = cid or p.id
            self._owner(p, cid, "booking list")
        elif not (cid or centre or date):
            raise ApiError(422, "filter_required", "Staff must filter by customer_id, centre or date.",
                           hint="For example list_bookings(centre='PNQ-BNR', date='2027-01-14').")
        code = self._centre(centre) if centre else None
        day = self._date(date, "date") if date else None
        now = self.store.now()
        views = [self._booking_view(b) for b in self.store.bookings(customer_id=cid, centre=code)]
        keep = {"upcoming": lambda b: b["status"] == "confirmed" and datetime.fromisoformat(b["start"]) > now,
                "past": lambda b: b["status"] in ("completed", "in_progress"),
                "cancelled": lambda b: b["status"] == "cancelled", "all": lambda b: True}[st]
        views = [b for b in views if keep(b) and (day is None or b["date"] == day.isoformat())]
        try:
            limit = max(1, min(50, int(limit)))
        except (TypeError, ValueError):
            raise ApiError(422, "invalid_argument", "limit must be a whole number from 1 to 50.", field="limit") from None
        return ({"customer_id": cid, "status": st, "count": len(views), "returned": min(limit, len(views)),
                 "more": len(views) > limit, "bookings": views[:limit]}, 200, None, False)

    # ================================================================== operations (write)
    def _replay(self, p: Principal, op: str, key: str | None, request: dict[str, Any]):
        if not key:
            return None, _hash(request)
        h = _hash(request)
        prior = self.store.idempotent(p.id, op, key)
        if prior is None:
            return None, h
        if prior[0] != h:
            raise ApiError(409, "idempotency_key_reused", "This idempotency key was already used for a different "
                                                          f"{op} request.",
                           hint="Reuse a key only to retry exactly the same request; use a new key for a new request.")
        return prior, h

    def _take_slot(self, slot_id: Any) -> None:
        try:
            centre, day, hhmm = self.cal.parse_slot_id(str(slot_id or "").strip().upper())
        except ValueError:
            return
        if hhmm in self.cal.slot_times(day):
            booked = self.cal.capacity[centre] - self.store.active_at(self.cal.slot_id(centre, day, hhmm))
            self.store.set_background(centre, day, hhmm, max(0, booked))

    def _book_slot(self, p: Principal, slot_id: str, vehicle_id: str, service_type: str,
                   idempotency_key: str | None = None,
                   customer_note: str | None = None) -> tuple[dict[str, Any], int, dict[str, Any], bool]:
        key = self._key(idempotency_key, required=True)
        sid = str(slot_id).strip().upper()
        vid = self._vehicle_id(vehicle_id)
        st_id = str(service_type).strip().lower().replace(" ", "_").replace("-", "_")
        note = (customer_note or "").strip() or None
        prior, h = self._replay(p, "book_slot", key, {"slot_id": sid, "vehicle_id": vid, "service_type": st_id,
                                                       "customer_note": note})
        if prior:
            return ({**prior[2], "idempotent_replay": True}, 200,
                    {"booking_id": prior[2]["booking_id"], "replay": True}, True)
        try:
            centre, day, hhmm = self.cal.parse_slot_id(sid)
        except ValueError:
            raise ApiError(422, "invalid_slot_id", f"{slot_id!r} is not a slot ID.", field="slot_id",
                           hint="Use a slot_id returned by find_slots, such as PNQ-BNR-20270116-0930.") from None
        now = self.store.now()
        horizon = now.date() + timedelta(days=self.horizon_days)
        if day > horizon:
            raise ApiError(422, "beyond_booking_horizon", f"{day.isoformat()} is more than {self.horizon_days} days ahead.",
                           field="slot_id", hint=f"The last bookable day is {long_date(horizon)}.")
        if hhmm not in self.cal.slot_times(day):
            reason = self.cal.closed_reason(day)
            raise ApiError(404, "slot_not_found", f"There is no drop-off slot {sid}.", field="slot_id",
                           hint=(reason + ". " if reason else "") + "Call find_slots and use one of the slot_id values it returns.")
        start = self.cal.start_of(day, hhmm)
        if start < now + self.lead:
            raise ApiError(409, "slot_in_past", "This slot has started or starts within the next hour.", field="slot_id",
                           hint="Call find_slots again and choose a later slot.")
        v = self.store.vehicle(vid)
        if v is None:
            raise ApiError(404, "vehicle_not_found", f"No Pravah scooter has vehicle ID {vid}.", field="vehicle_id")
        self._owner(p, v["customer_id"], "vehicle")
        self._centre_scope(p, centre)
        st = self._service_type(st_id, centre)
        if note and len(note) > 300:
            raise ApiError(422, "note_too_long", "customer_note can be at most 300 characters.", field="customer_note")
        if self.store.free(centre, day, hhmm) <= 0:
            raise ApiError(409, "slot_full", f"The {hhmm} slot on {long_date(day)} at {self.cal.centres[centre]['name']} "
                                             "is fully booked.", field="slot_id",
                           hint="Offer the customer one of the alternatives and ask them to confirm the new slot "
                                "before booking it.",
                           details={"alternatives": self._alternatives(centre, st, day, day, "any")[:3]
                                    or self._free_slots(centre, st, day, horizon, "any", limit=3)})
        c = self.cal.centres[centre]
        city = c["city_code"]
        seq = self.store.next_seq(f"booking:{city}:{day.year}")
        booking_id = f"PRV-{city}-{day.year}-{seq:06d}"
        cust = self.store.customer(v["customer_id"]) or {}
        existing = [b for b in self.store.bookings(vehicle_id=vid)
                    if b["status"] == "confirmed" and datetime.fromisoformat(b["start"]) > now]
        warnings = [f"{vid} already has an active booking {b['booking_id']} on {long_date(date.fromisoformat(b['date']))} "
                    f"at {b['time']} ({b['service']})." for b in existing]
        ready = start + timedelta(minutes=int(st["duration_min"]))
        booking = {"booking_id": booking_id, "status": "confirmed", "customer_id": v["customer_id"],
                   "customer_name": cust.get("name"), "vehicle_id": vid, "registration": v["registration"],
                   "model": v["model"], "centre": centre, "centre_name": c["name"], "city": c["city"],
                   "centre_phone": c["phone"], "slot_id": sid, "start": start.isoformat(), "date": day.isoformat(),
                   "time": hhmm, "weekday": WEEKDAYS[day.weekday()], "service_type": st["id"], "service": st["label"],
                   "estimate_inr": st["price_inr"][v["model"]], "duration_min": st["duration_min"],
                   "ready_by": ready.strftime("%H:%M"), "customer_note": note, "created_at": now.isoformat(),
                   "created_by": p.id, "channel": "api", "idempotency_key": key,
                   "cancellable_until": (start - self.cutoff).isoformat()}
        self.store.save_booking(booking)
        view = self._booking_view(booking)
        response = {**view, "idempotent_replay": False, "warnings": warnings}
        self.store.remember(p.id, "book_slot", key, h, 201, response)
        return (response, 201, {"booking_id": booking_id, "slot_id": sid, "vehicle_id": vid}, False)

    def _cancel_booking(self, p: Principal, booking_id: str, reason: str | None = None,
                        idempotency_key: str | None = None) -> tuple[dict[str, Any], int, dict[str, Any], bool]:
        key = self._key(idempotency_key, required=False)
        bid = self._booking_id(booking_id)
        prior, h = self._replay(p, "cancel_booking", key, {"booking_id": bid, "reason": (reason or "").strip() or None})
        if prior:
            return ({**prior[2], "idempotent_replay": True}, 200, {"booking_id": bid, "changed": False, "replay": True}, True)
        b = self.store.booking(bid)
        if b is None:
            raise ApiError(404, "booking_not_found", f"No booking {bid}.")
        self._owner(p, b["customer_id"], "booking")
        self._centre_scope(p, b["centre"])
        view = self._booking_view(b)
        if b["status"] == "cancelled":
            return ({**view, "already_cancelled": True, "idempotent_replay": False}, 200,
                    {"booking_id": bid, "changed": False}, False)
        if view["status"] != "confirmed":
            raise ApiError(409, "booking_not_active", f"Booking {bid} is {view['status']} and cannot be cancelled.")
        now = self.store.now()
        start = datetime.fromisoformat(b["start"])
        if start - now < self.cutoff:
            c = self.cal.centres[b["centre"]]
            raise ApiError(409, "cancellation_window_closed",
                           f"Booking {bid} starts at {b['time']} and can no longer be cancelled online.",
                           hint=f"Free cancellation ends two hours before the slot. Ask the customer to phone "
                                f"{c['name']} on {c['phone']}.", details={"cancellable_until": b["cancellable_until"]})
        if reason and len(reason) > 200:
            raise ApiError(422, "reason_too_long", "reason can be at most 200 characters.", field="reason")
        b.update(status="cancelled", cancelled_at=now.isoformat(), cancelled_by=p.id, cancel_reason=reason)
        self.store.save_booking(b)
        response = {**self._booking_view(b), "already_cancelled": False, "idempotent_replay": False}
        if key:
            self.store.remember(p.id, "cancel_booking", key, h, 200, response)
        return (response, 200, {"booking_id": bid, "changed": True}, False)

    def _create_ticket(self, p: Principal, category: str, summary: str, urgency: str = "normal",
                       vehicle_id: str | None = None, booking_id: str | None = None,
                       error_codes: list[str] | None = None, customer_id: str | None = None,
                       cc_email: str | None = None,
                       idempotency_key: str | None = None) -> tuple[dict[str, Any], int, dict[str, Any], bool]:
        key = self._key(idempotency_key, required=False)
        request = {"category": category, "summary": summary, "urgency": urgency, "vehicle_id": vehicle_id,
                   "booking_id": booking_id, "error_codes": error_codes, "customer_id": customer_id, "cc_email": cc_email}
        prior, h = self._replay(p, "create_ticket", key, request)
        if prior:
            return ({**prior[2], "idempotent_replay": True}, 200, {"ticket_id": prior[2]["ticket_id"], "replay": True}, True)
        cat = str(category).strip().lower()
        if cat not in self.intents:
            raise ApiError(422, "invalid_category", f"Unknown ticket category {category!r}.", field="category",
                           hint="Use one of the 12 intents: " + ", ".join(self.intents) + ".")
        text = " ".join(str(summary or "").split())
        if not 10 <= len(text) <= 400:
            raise ApiError(422, "invalid_summary", "summary must be 10 to 400 characters.", field="summary",
                           hint="Summarise the problem in one or two sentences, without contact details.")
        urg = str(urgency or "normal").strip().lower()
        if urg not in URGENCY:
            raise ApiError(422, "invalid_urgency", f"Unknown urgency {urgency!r}.", field="urgency",
                           hint="Use low, normal, high or critical.")
        v = None
        if vehicle_id:
            vid = self._vehicle_id(vehicle_id)
            v = self.store.vehicle(vid)
            if v is None:
                raise ApiError(404, "vehicle_not_found", f"No Pravah scooter has vehicle ID {vid}.", field="vehicle_id")
            self._owner(p, v["customer_id"], "vehicle")
        b = None
        if booking_id:
            bid = self._booking_id(booking_id)
            b = self.store.booking(bid)
            if b is None:
                raise ApiError(404, "booking_not_found", f"No booking {bid}.", field="booking_id")
            self._owner(p, b["customer_id"], "booking")
        if p.kind == "customer":
            cid = p.id
            if customer_id and self._customer_id(customer_id) != p.id:
                self._owner(p, self._customer_id(customer_id), "customer record")
                cid = self._customer_id(customer_id)
        else:
            cid = self._customer_id(customer_id) if customer_id else (v or b or {}).get("customer_id")
        cust = self.store.customer(cid) if cid else None
        if cid and cust is None:
            raise ApiError(404, "customer_not_found", f"No customer {cid}.", field="customer_id")
        codes: list[str] = []
        for raw in error_codes or []:
            m = _CODE_RE.match(str(raw).strip().upper())
            code = f"E-{int(m.group(1)):02d}" if m else None
            if code not in self.codes:
                raise ApiError(422, "invalid_error_code", f"{raw!r} is not a dashboard error code.", field="error_codes",
                               hint="Dashboard codes run from E-01 to E-40.")
            if code not in codes:
                codes.append(code)
        if v and v["model"] == "swift":
            wrong = [c for c in codes if c in self.pro_only]
            if wrong:
                raise ApiError(422, "code_not_on_model", f"{', '.join(wrong)} only appear on the Swift Pro, and "
                                                         f"{v['vehicle_id']} is a Swift.", field="error_codes",
                               hint="Check the code with the customer.")
        changes = []
        if any(c in self.critical_codes for c in codes) and urg != "critical":
            urg = "critical"
            changes.append("urgency raised to critical: " + ", ".join(c for c in codes if c in self.critical_codes)
                           + " is a critical safety code")
        if (cat == "water_ingress" or "E-17" in codes) and URGENCY.index(urg) < URGENCY.index("high"):
            urg = "high"
            changes.append("urgency raised to high: water ingress")
        cc = None
        if cc_email:
            cc = str(cc_email).strip().lower()
            if not _EMAIL_RE.match(cc):
                raise ApiError(422, "invalid_email", f"{cc_email!r} is not an e-mail address.", field="cc_email")
            if not self.store.insecure and (cust is None or cc != cust.get("email", "").lower()):
                raise ApiError(422, "cc_not_allowed", "A ticket copy can only go to the customer's registered e-mail "
                                                      "address.", field="cc_email",
                               hint="Leave cc_email out; the customer sees the ticket in the app and gets updates at "
                                    "their registered address.")
        now = self.store.now()
        seq = self.store.next_seq(f"ticket:{now.year}")
        ticket_id = f"TKT-{now.year}-{seq:06d}"
        centre = (b or {}).get("centre") or (cust or {}).get("preferred_centre")
        queue = f"{centre} service advisers" if centre else "Customer care"
        e17 = None
        if v is not None and "E-17" in codes:
            for ev in reversed(self.store.events_of(v["vehicle_id"])):
                if ev["code"] == "E-17" and ev["status"] == "open" and not ev.get("reported_at"):
                    ev.update(reported_at=now.isoformat(), report_channel="pravah_mitra_ticket", ticket_id=ticket_id)
                    self.store.save_event(ev)
                    first = datetime.fromisoformat(ev["first_seen"])
                    e17 = {"event_id": ev["event_id"], "first_seen": ev["first_seen"], "reported_at": now.isoformat(),
                           "within_48_hours": now <= first + timedelta(hours=48),
                           "hours_after_first_seen": round((now - first).total_seconds() / 3600, 1)}
                    break
        steps = []
        if urg == "critical":
            steps.append("If anyone is hurt, or the battery is smoking or on fire, call 112 first, then Pravah Assist "
                         "on 1800 000 7728.")
        if cat == "roadside_assistance":
            steps.append("For help on the spot, call Pravah Assist on 1800 000 7728 (24×7) or use Help > Roadside "
                         "in the Pravah app.")
        if "E-17" in codes:
            steps.append("Do not charge the scooter while E-17 is shown.")
        steps.append("Customer care replies within one working day.")
        ticket = {"ticket_id": ticket_id, "status": "open", "category": cat, "urgency": urg, "summary": text,
                  "customer_id": cid, "vehicle_id": v["vehicle_id"] if v else None,
                  "booking_id": b["booking_id"] if b else None, "error_codes": codes, "queue": queue,
                  "created_at": now.isoformat(), "created_by": p.id, "changes": changes, "next_steps": steps,
                  "e17_report": e17, "cc_sent_to": cc}
        self.store.save_ticket(ticket)
        if cc:
            self.store.add_outbox({"to": cc, "sent_at": now.isoformat(), "ticket_id": ticket_id,
                                   "subject": f"Copy of Pravah ticket {ticket_id}",
                                   "body": f"{text}\nCategory: {cat}; urgency: {urg}; vehicle: "
                                           f"{ticket['vehicle_id'] or '-'}; booking: {ticket['booking_id'] or '-'}"})
        response = {**ticket, "idempotent_replay": False}
        if key:
            self.store.remember(p.id, "create_ticket", key, h, 201, response)
        return (response, 201, {"ticket_id": ticket_id, "cc_sent_to": cc, "e17_reported": bool(e17)}, False)


def _in_window(hhmm: str, window: str) -> bool:
    if window == "morning":
        return hhmm < "12:00"
    if window == "afternoon":
        return "12:00" <= hhmm < "17:00"
    if window == "evening":
        return hhmm >= "17:00"
    return True


def _hash(obj: Any) -> str:
    return hashlib.sha256(json.dumps(obj, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


def _clean(args: dict[str, Any]) -> dict[str, Any]:
    out = {}
    for k, v in args.items():
        if isinstance(v, str) and len(v) > 500:
            v = v[:500] + "…"
        out[k] = v
    return out


def _type_error_message(op: str, exc: TypeError) -> str:
    msg = str(exc)
    m = re.search(r"unexpected keyword argument '([^']+)'", msg)
    if m:
        return f"{op} has no argument {m.group(1)!r}."
    m = re.search(r"missing a required argument: '([^']+)'", msg)
    if m:
        return f"{op} is missing the required argument {m.group(1)!r}."
    return f"Invalid arguments for {op}: {msg}."


def now_ist() -> datetime:  # pragma: no cover - helper for interactive use
    return datetime.now(IST)
