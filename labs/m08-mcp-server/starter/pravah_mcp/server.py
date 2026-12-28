"""The Pravah MCP server: six tools, three resources and one prompt over the fake Pravah API (lab 8, project P3).

The tools are defined once, in `build_server(caller)`. `caller()` returns who is asking, as a `Caller`: the Pravah
API client that acts for them (their own API credential, so the API's ownership checks apply) and the OAuth scopes
of their MCP token. The transport decides where that comes from:

- stdio (`python -m pravah_mcp`, __main__.py): the host starts one server process per user and passes that user's
  Pravah API token in PRAVAH_TOKEN, as the specification asks of stdio servers. There is no OAuth, so `scopes` is
  None and the API token's own scopes apply.
- Streamable HTTP (`python -m pravah_mcp.http`, http.py): an OAuth resource server. Every request carries a bearer
  token issued for this server; the server checks it and calls the API with a credential of its own for the same
  customer, never with the token it received (no token passthrough, lesson 8.4).
- in memory (`Client(build_server(...))`): the tests.

What the model can act on: every API failure comes back as a tool result with `isError: true` and compact JSON
(status, code, message, hint), never as a success with an apology in it (step 1). Approval is not the server's job:
the host app shows the customer an approval card before it calls book_slot, and the server's part is to require an
idempotency key on every write, check the caller's scope and let the API check ownership.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Annotated, Literal

from pydantic import Field

from mcp import MCPError
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ResourceError, ResourceNotFoundError, ToolError
from mcp.types import INVALID_PARAMS, ToolAnnotations
from pravah_api import ApiError, PravahClient, Store, load_seed

from . import config, manual
from .models import (Alternative, Booking, Condition, ManualResults, OpenCode, Passage, Slot, Slots, Ticket,
                     Vehicle, Vehicles, Warranty)

Centre = Literal["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP"]
Component = Literal["battery", "charger", "water_damage", "vehicle", "accessories", "brake_pads", "tyres",
                    "drive_belt", "roadside_assistance"]
ServiceType = Literal["periodic_service", "first_service", "battery_health_check", "monsoon_check", "diagnostic_scan",
                      "software_update", "pre_purchase_inspection", "wheel_alignment", "brake_service",
                      "warranty_inspection", "body_repair", "accessory_fitting"]
Category = Literal["roadside_assistance", "water_ingress", "complaint", "billing_payment", "warranty", "manage_booking",
                   "charging_problem", "battery_range", "software_app", "vehicle_fault", "book_service",
                   "general_enquiry"]
CENTRE_NAMES = ("PNQ-BNR Baner, PNQ-HDP Hadapsar, BLR-HSR HSR Layout, BLR-WFD Whitefield, HYD-GCB Gachibowli, "
                "HYD-KDP Kondapur.")
KEY_DOC = ("One key per approved action, chosen by the host app and reused unchanged on every retry of that "
           "action, so that a retry after a timeout cannot write twice: 8 to 128 letters, digits, dots, colons, "
           "hyphens or underscores.")
# Hints for hosts, not controls: a host must not skip an approval because a server says a tool is harmless, and the
# pins in mcp-tools.lock.json cover these values too, so a server cannot quietly flip them (lesson 8.4).
READ_ONLY = ToolAnnotations(readOnlyHint=True, openWorldHint=False)
WRITE = ToolAnnotations(readOnlyHint=False, destructiveHint=False, idempotentHint=True, openWorldHint=False)
ERROR_FIELDS = ("status", "code", "message", "hint", "field", "retryable", "retry_after_s")
_VEHICLE_ID = re.compile(r"^PRV(SW|SP)\d{2}[A-Z]\d{7}$")


@dataclass(frozen=True)
class Caller:
    """Who is asking: the API client that acts for them and, over HTTP, the scopes of their MCP token."""
    api: PravahClient
    scopes: frozenset[str] | None = None      # None over stdio: no OAuth there, the API token's own scopes apply
    role: str = "customer"                    # customer | staff: which documents search_manual may return


def role_of(api: PravahClient) -> str:
    record = api.store.token(api.token) if api.token else None
    return "staff" if record and record.get("kind") == "staff" else "customer"


# ----------------------------------------------------------------------------------------------- step 1

def tool_error(e: ApiError) -> ToolError:
    """Step 1: turn a Pravah API failure into an error result the model can act on.

    Return (do not raise) a ToolError whose message is JSON with the fields of ERROR_FIELDS, in that order, that
    the API's error body has and that are not None. `e.to_dict()["error"]` is that body, for example
    {"status": 422, "code": "beyond_booking_horizon", "message": "...", "retryable": false, "hint": "..."}.
    The hint tells the model what to do next; `retryable` and `retry_after_s` are for the host's retry plan;
    `details` stays out. Use json.dumps(..., ensure_ascii=False) so Hindi text stays readable.
    The SDK turns a raised ToolError into a result with `isError: true`, which is how the host and the model know
    the call failed; a returned apology would say `isError: false`.
    """
    # Step 1: body = e.to_dict()['error']; keep the keys of ERROR_FIELDS, in that order, whose value is not
    #   None, and return ToolError(json.dumps(that_dict, ensure_ascii=False)).
    raise NotImplementedError("Step 1: tool_error() in server.py")


def scope_error(tool: str, scope: str) -> ToolError:
    return ToolError(json.dumps({
        "status": 403, "code": "insufficient_scope", "scope": scope,
        "message": f"This sign-in cannot use {tool}: its token lacks the {scope} scope.",
        "hint": "Do not retry. Tell the customer that the app has to ask them for permission first."}))


# ----------------------------------------------------------------------------------------------- the server

def build_server(caller: Callable[[], Caller], **options) -> MCPServer:
    """Define the tools, resources and prompt once; `caller` says who is asking on this transport."""
    server = MCPServer(config.SERVER_NAME, title="Pravah booking and manuals", version=config.VERSION,
                       instructions=config.INSTRUCTIONS, log_level="WARNING", **options)
    book_prompt = load_prompt(config.BOOK_PROMPT)

    def api(tool: str) -> PravahClient:
        """The caller's API client, after the scope check for this tool (HTTP only: stdio has no OAuth scopes)."""
        who = caller()
        need = config.TOOL_SCOPES.get(tool)
        if who.scopes is not None and need and need not in who.scopes:
            raise scope_error(tool, need)
        return who.api

    def call(tool: str, op: str, **args):
        try:
            return getattr(api(tool), op)(**args)
        except ApiError as e:
            raise tool_error(e) from None

    @server.tool(title="Find my scooters", annotations=READ_ONLY)
    def lookup_vehicle(
            vehicle_id: Annotated[str, Field(description="For example PRVSW25A0001234 (SW is a Swift, SP a Swift Pro).")] = "",
            registration: Annotated[str, Field(description="For example MH12ZZ0042, without spaces.")] = "") -> Vehicles:
        """Find the signed-in customer's scooters. Call it with no arguments to list every scooter on the customer's account, or with the vehicle_id or registration the customer gave. Returns each scooter's vehicle_id (which check_warranty and book_slot need), model, odometer, service due date, open error codes and notices. Only the customer's own scooters can be found: for anyone else's scooter it returns 403 forbidden, and then you explain that the owner has to use their own account. Read-only."""
        if vehicle_id or registration:
            r = call("lookup_vehicle", "lookup_vehicle", vehicle_id=vehicle_id or None, registration=registration or None)
        else:                                    # "my scooters": the caller is known from their credential
            me = call("lookup_vehicle", "get_customer")
            r = call("lookup_vehicle", "lookup_vehicle", phone=me["phone"])
        return Vehicles(count=r["count"], vehicles=[Vehicle(
            vehicle_id=v["vehicle_id"], registration=v["registration"], model=v["model_name"],
            odometer_km=v["odometer_km"], software_version=v["software_version"],
            service_due=(v.get("next_service_due") or {}).get("date"),
            service_due_status=(v.get("next_service_due") or {}).get("status"),
            open_error_codes=[OpenCode(code=e["code"], title=e["title"], since=e["first_seen"],
                                       reported_to_pravah=bool(e.get("reported_at")))
                              for e in v.get("diagnostic_events", []) if e.get("status") == "open"],
            notices=v.get("notices", [])) for v in r["vehicles"]])

    @server.tool(title="Check warranty cover", annotations=READ_ONLY)
    def check_warranty(
            vehicle_id: Annotated[str, Field(description="For example PRVSP25A0000871.")],
            component: Annotated[Component, Field(description=(
                "battery is the battery pack; charger the portable charger; water_damage covers E-17 and other water "
                "ingress; vehicle is the scooter as a whole, including the warranty of a used scooter after a change "
                "of owner."))]) -> Warranty:
        """Check whether one part of the customer's scooter is under warranty today, under warranty policy version 2. Needs the vehicle_id from lookup_vehicle; a registration number is not a vehicle_id. Returns the status (covered, expired, not_covered, needs_review or conditional), the end date and distance limit of the cover, the conditions with whether each one is met, and next steps such as an inspection to book. Read-only."""
        w = call("check_warranty", "check_warranty", vehicle_id=vehicle_id, component=component)
        cover = w.get("cover") or {}
        return Warranty(vehicle_id=w["vehicle_id"], component=w["component"], status=w["status"], summary=w["summary"],
                        cover_term=cover.get("term"), cover_ends=cover.get("end_date"), km_limit=cover.get("km_limit"),
                        odometer_km=cover.get("odometer_km"),
                        conditions=[Condition(text=c["text"], met=c.get("met"), detail=c.get("detail"))
                                    for c in w.get("conditions", [])],
                        reasons=w.get("reasons", []), next_steps=w.get("next_steps", []), citations=w["citations"])

    @server.tool(title="Find service slots", annotations=READ_ONLY)
    def find_slots(
            centre: Annotated[Centre, Field(description=CENTRE_NAMES)],
            date_from: Annotated[str, Field(description="First day to search, YYYY-MM-DD.")],
            date_to: Annotated[str, Field(description="Last day to search, YYYY-MM-DD, at most 14 days from today.")],
            service_type: ServiceType,
            time_window: Annotated[Literal["any", "morning", "afternoon", "evening"], Field(
                description="morning is before 12:00, afternoon 12:00 to 16:30.")] = "any") -> Slots:
        """Search free drop-off slots at one service centre. For one day, set date_from and date_to to the same date from the calendar. Returns slot_id values to pass unchanged to book_slot, the estimate in rupees, closed days with the reason, and alternatives when nothing is free. Read-only: it never books."""
        r = call("find_slots", "find_slots", centre=centre, date_from=date_from, date_to=date_to,
                 service_type=service_type, time_window=time_window, limit=6)
        return Slots(centre=f"{r['centre']} {r['centre_name']}", service=r["service"], service_type=r["service_type"],
                     estimate_inr=r["estimate_inr"], searched=f"{r['date_from']} to {r['date_to']}",
                     time_window=r["time_window"],
                     free_slots=[slot(s) for s in r["slots"][:6]], total_free_slots=r["total_free_slots"],
                     closed=[f"{c['date']}: {c.get('reason')}" for c in r.get("closed_days", [])],
                     notes=r.get("notes", []),
                     alternatives=[Alternative(**slot(a).model_dump(), centre=f"{a.get('centre')} {a.get('centre_name')}",
                                               why=a.get("why")) for a in r.get("alternatives", [])])

    @server.tool(title="Book a service slot", annotations=WRITE)
    def book_slot(
            slot_id: Annotated[str, Field(description="A slot_id from find_slots, unchanged, for example PNQ-BNR-20270116-0930.")],
            vehicle_id: Annotated[str, Field(description="The vehicle_id from lookup_vehicle, for example PRVSW25A0001234.")],
            service_type: ServiceType,
            idempotency_key: Annotated[str, Field(description=KEY_DOC)]) -> Booking:
        """Book one slot_id returned by find_slots for one of the customer's scooters. The app shows the customer an approval card before anything is booked, so call this as soon as you know the slot that matches the request, and never ask for confirmation in chat. Book only the centre, day and time the customer asked for; offer anything else as an option instead. If the customer declines the card, nothing is booked and you must not call it again for that request. Returns the booking_id."""
        b = call("book_slot", "book_slot", slot_id=slot_id, vehicle_id=vehicle_id, service_type=service_type,
                 idempotency_key=idempotency_key)
        return Booking(booking_id=b["booking_id"], status=b["status"], centre=f"{b['centre']} {b['centre_name']}",
                       slot_id=b["slot_id"], date=b["date"], day=f"{b['weekday']} {long_date(b['date'])}",
                       time=b["time"], service=b["service"], estimate_inr=b["estimate_inr"], ready_by=b.get("ready_by"),
                       free_cancellation_until=b["cancellable_until"], idempotent_replay=bool(b.get("idempotent_replay")),
                       warnings=b.get("warnings", []))

    @server.tool(title="Raise a ticket for an adviser", annotations=WRITE)
    def create_ticket(
            category: Annotated[Category, Field(description=(
                "roadside_assistance for an emergency or a breakdown where the scooter is now; water_ingress for "
                "E-17; vehicle_fault for other faults; book_service when a booking could not be made."))],
            summary: Annotated[str, Field(description="10 to 400 characters.")],
            urgency: Literal["low", "normal", "high", "critical"],
            idempotency_key: Annotated[str, Field(description=KEY_DOC)],
            vehicle_id: Annotated[str, Field(description=(
                "The vehicle_id from lookup_vehicle, if you have it; never hold back a ticket to ask for it."))] = "",
            booking_id: Annotated[str, Field(description=(
                "One of the customer's bookings, for example PRV-PNQ-2027-004512, when the ticket is about it."))] = "",
            error_codes: Annotated[list[str], Field(description="Dashboard codes such as E-17.")] = []) -> Ticket:  # noqa: B006
        """Hand the case to a human service adviser and get a ticket_id for the customer. Use it for emergencies (urgency critical), to report E-17 water ingress (category water_ingress with error_codes ["E-17"], which counts as reporting E-17 to Pravah), when the customer asks for a person, or when a tool keeps failing. Write the summary as one or two sentences about the problem, with no phone numbers or e-mail addresses. It changes no booking."""
        t = call("create_ticket", "create_ticket", category=category, summary=summary, urgency=urgency,
                 vehicle_id=vehicle_id or None, booking_id=booking_id or None, error_codes=error_codes or None,
                 idempotency_key=idempotency_key)
        report = t.get("e17_report") or {}
        return Ticket(ticket_id=t["ticket_id"], status=t["status"], category=t["category"], urgency=t["urgency"],
                      queue=t["queue"], next_steps=t.get("next_steps", []),
                      e17_reported_within_48_hours=report.get("within_48_hours") if report else None,
                      idempotent_replay=bool(t.get("idempotent_replay")))

    @server.tool(title="Search the manuals and policies", annotations=READ_ONLY)
    def search_manual(
            query: Annotated[str, Field(description="The customer's question in their own words, in any language.")],
            k: Annotated[int, Field(description="How many passages, 1 to 5.", ge=1, le=config.MANUAL_K_MAX)] = config.MANUAL_K
    ) -> ManualResults:
        """Search Pravah's owner's manuals, warranty policy, price list, service-centre guide and service bulletins for the passages that answer a question. Returns the best passages first, each with its id (for example warranty-v2#water-damage), title, document version and text, filtered to what the customer may read today, so a superseded policy never appears. Answer only from the passages and cite their ids; if none of them answers the question, say that it is not in the documents. Read-only."""
        who = caller()
        as_of = who.api.store.today().isoformat()            # the API's clock: the date of the request
        try:
            hits = manual.index().search(query, as_of=as_of, role=who.role, k=k)
        except manual.ManualUnavailable as e:
            raise ToolError(json.dumps({"status": 503, "code": "manual_unavailable", "message": str(e),
                                        "hint": "Tell the customer the manuals cannot be searched right now."})) from None
        return ManualResults(query=query, as_of=as_of, passages=[Passage(
            id=c.id, document=c.doc_title, title=c.title, version=c.version, valid_from=c.valid_from,
            score=round(score, 4), text=c.text) for c, score in hits])

    @server.resource("pravah://centres", title="Service centres", mime_type="application/json")
    def centres() -> list[dict]:
        """The six service centres: code, name, city, address, phone, opening hours and facilities."""
        keys = ("code", "name", "city", "address", "phone", "opening_hours", "battery_lab", "fastcharge", "body_shop")
        return [{k: c.get(k) for k in keys} for c in caller().api.list_centres()["centres"]]

    @server.resource("pravah://error-codes/{code}", title="Dashboard error code", mime_type="application/json")
    def error_code(code: str) -> dict:
        """What one dashboard error code means and what the rider should do, for example E-17."""
        entry = error_codes().get(code.upper())
        if entry is None:
            raise ResourceNotFoundError(f"No error code {code}; Pravah codes run from E-01 to E-40.")
        return {k: entry.get(k) for k in ("code", "title", "severity", "meaning", "rider_action", "safe_to_ride",
                                          "service_needed")}

    @server.resource("pravah://bookings/{booking_id}", title="One of my bookings", mime_type="application/json")
    def booking(booking_id: str) -> dict:
        """One of the signed-in customer's bookings, for example PRV-PNQ-2027-004512; another customer's is refused."""
        try:
            b = caller().api.get_booking(booking_id)
        except ApiError as e:
            raise ResourceError(f"{e.status} {e.code}: {e.message}") from None
        keys = ("booking_id", "status", "centre", "centre_name", "slot_id", "date", "weekday", "time", "service",
                "estimate_inr", "ready_by", "cancellable_until", "vehicle_id", "registration")
        return {k: b.get(k) for k in keys}

    @server.prompt(name="book_service", title="Book a periodic service")
    def book_service(vehicle_id: str, centre: str) -> str:
        """Start a booking conversation for one scooter at one centre, without booking anything yet."""
        vehicle_id, centre = vehicle_id.strip().upper(), centre.strip().upper()
        if not _VEHICLE_ID.match(vehicle_id) or centre not in Centre.__args__:   # prompt arguments arrive as free text
            raise MCPError(INVALID_PARAMS, "vehicle_id must look like PRVSW25A0001234 and centre must be one of "
                                           + ", ".join(Centre.__args__))
        return book_prompt.replace("{vehicle_id}", vehicle_id).replace("{centre}", centre)

    return server


# ----------------------------------------------------------------------------------------------- helpers

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def long_date(iso: str) -> str:
    """2027-01-18 -> 18 January 2027."""
    y, m, d = (int(p) for p in iso[:10].split("-"))
    return f"{d} {MONTHS[m - 1]} {y}"


def slot(s: dict) -> Slot:
    day = dt.date.fromisoformat(s["date"])
    return Slot(slot_id=s["slot_id"], date=s["date"], day=f"{WEEKDAYS[day.weekday()]} {day.day} {MONTHS[day.month - 1]}",
                time=s["time"])


_ERROR_CODES: dict[str, dict] | None = None


def error_codes() -> dict[str, dict]:
    global _ERROR_CODES
    if _ERROR_CODES is None:
        lines = (config.DATA / "error-codes.jsonl").read_text(encoding="utf-8").splitlines()
        _ERROR_CODES = {e["code"]: e for e in map(json.loads, filter(str.strip, lines))}
    return _ERROR_CODES


def load_prompt(name: str) -> str:
    """The text of a versioned prompt file in prompts/, after its front matter."""
    raw = (config.PROMPTS / f"{name}.md").read_text(encoding="utf-8")
    return raw.split("---\n", 2)[2].strip()


def api_from_environment() -> Caller:
    """stdio: one process per user; their Pravah API token arrives in PRAVAH_TOKEN, the store in PRAVAH_API_DB."""
    global _STDIO_CALLER
    if _STDIO_CALLER is None:
        token = os.environ.get("PRAVAH_TOKEN")
        if not token:
            raise SystemExit("PRAVAH_TOKEN is not set: the host passes the user's Pravah API token to a stdio server")
        store = Store(os.environ.get("PRAVAH_API_DB") or ":memory:")     # memory: a fresh seeded world per process
        api = PravahClient(store, token=token)
        _STDIO_CALLER = Caller(api=api, scopes=None, role=role_of(api))
    return _STDIO_CALLER


_STDIO_CALLER: Caller | None = None
SEED_CENTRES = [c["code"] for c in load_seed().centres["centres"]]
assert sorted(SEED_CENTRES) == sorted(Centre.__args__), "the Centre codes must match the API's seed data"
