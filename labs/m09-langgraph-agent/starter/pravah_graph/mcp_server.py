"""The booking agent's MCP server: lab 8's server, unchanged, plus three tools for managing bookings.

    PRAVAH_TOKEN=<the customer's API token> PRAVAH_API_DB=<store file> python -m pravah_graph.mcp_server

Lab 8's `build_server()` defines six tools (lookup_vehicle, check_warranty, find_slots, book_slot, create_ticket,
search_manual), three resources and a prompt, with lab 8's descriptions, schemas and error results. Lab 9's
conversations also list, read and cancel bookings (M9-14 to M9-16, M9-20 to M9-23), which lab 8 never needed, so
this module adds `list_bookings`, `get_booking` and `cancel_booking` to the same server object, in lab 8's style:
typed arguments, structured output, API failures as `isError` results through lab 8's own `tool_error`, and
`cancel_booking` requiring an idempotency key that the host fills in. A new tool is a compatible change, so the
server reports version 1.1.0; mcp-tools.lock.json pins all nine definitions (lesson 8.4).

Over stdio the host starts one server process per customer and passes that customer's token (lab 8's
`api_from_environment`); every call acts as them, so the API's ownership checks decide what a call may touch.
"""
from __future__ import annotations

import datetime as dt
from typing import Annotated, Literal

from pydantic import BaseModel, Field

from . import config, deps  # noqa: F401  (lab 8 on the path)

import json  # noqa: E402

import pravah_mcp.server as lab8  # noqa: E402
from mcp.server import MCPServer  # noqa: E402
from mcp.server.mcpserver.exceptions import ToolError  # noqa: E402
from mcp.types import ToolAnnotations  # noqa: E402
from pravah_api import ApiError  # noqa: E402
from pravah_mcp import config as lab8_config  # noqa: E402
from pravah_mcp import models as lab8_models  # noqa: E402
from pravah_mcp.server import (CENTRE_NAMES, KEY_DOC, READ_ONLY, WRITE, Caller, Centre, ServiceType,  # noqa: E402
                               api_from_environment, build_server, long_date, scope_error, slot)

LAB8_TOOL_ERROR = lab8.tool_error


def tool_error(e: ApiError) -> ToolError:
    """Lab 8's error result, plus the API's alternatives when a slot is full or has passed. The API's hint says
    "offer the customer one of the alternatives", and lab 8's result, which leaves `details` out, had none to
    offer: in M9-17 the agent could only say "the slot is full, choose another time"."""
    error = LAB8_TOOL_ERROR(e)
    alternatives = (e.details or {}).get("alternatives")
    if not alternatives:
        return error
    body = json.loads(str(error))
    body["alternatives"] = [{k: a.get(k) for k in ("slot_id", "centre", "centre_name", "date", "weekday", "time",
                                                   "why")} for a in alternatives[:4]]
    return ToolError(json.dumps(body, ensure_ascii=False))

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
CANCEL = ToolAnnotations(readOnlyHint=False, destructiveHint=True, idempotentHint=True, openWorldHint=False)
SCOPE_CANCEL = "pravah.cancel"                       # over HTTP; stdio has no OAuth scopes


class BookingSummary(BaseModel):
    booking_id: str
    status: str = Field(description="confirmed, cancelled, completed or no_show.")
    centre: str = Field(description="Code and name, for example PNQ-BNR Baner.")
    centre_phone: str
    vehicle_id: str
    registration: str
    model: str
    service_type: str
    service: str
    date: str = Field(description="YYYY-MM-DD.")
    day: str = Field(description="For example Thursday 14 January 2027.")
    time: str
    estimate_inr: int
    cancellable: bool = Field(description="false once free cancellation has ended (two hours before the slot).")
    free_cancellation_until: str | None = Field(description="ISO 8601 time in IST.")


class Bookings(BaseModel):
    status: str = Field(description="Which bookings were listed: upcoming, past, cancelled or all.")
    count: int
    bookings: list[BookingSummary]


class Cancellation(BaseModel):
    booking_id: str
    status: str
    centre: str
    day: str
    time: str
    service: str
    already_cancelled: bool = Field(description="true when it had been cancelled before: nothing changed now.")
    idempotent_replay: bool = Field(description="true when this key had already cancelled it.")


def long_day(iso: str) -> str:
    d = dt.date.fromisoformat(iso[:10])
    return f"{WEEKDAYS[d.weekday()]} {d.day} {MONTHS[d.month - 1]} {d.year}"


def summary(b: dict) -> BookingSummary:
    return BookingSummary(booking_id=b["booking_id"], status=b["status"], centre=f"{b['centre']} {b['centre_name']}",
                          centre_phone=b["centre_phone"], vehicle_id=b["vehicle_id"], registration=b["registration"],
                          model=b["model"], service_type=b["service_type"], service=b["service"], date=b["date"],
                          day=long_day(b["date"]), time=b["time"], estimate_inr=b["estimate_inr"],
                          cancellable=bool(b.get("cancellable")), free_cancellation_until=b.get("cancellable_until"))


class Slots(lab8_models.Slots):
    estimate_inr: dict[str, int | None] = Field(description="The price in rupees by model, for example swift and "
                                                            "swift_pro; null when the centre quotes it at the visit.")


class Booking(lab8_models.Booking):
    estimate_inr: int | None = Field(description="The estimate in rupees; null when the centre quotes it at the visit.")


def replace_estimate_tools(server: MCPServer, caller) -> None:
    """Lab 8's find_slots and book_slot, with one fix: an estimate may be null.

    The API has no estimate for a warranty inspection or an accessory fitting (the centre quotes it at the visit),
    and lab 8's output models require a number, so for M9-27 lab 8's find_slots failed with an internal error after
    the API had answered, and its book_slot would fail the same way after the booking was written. These copies
    keep lab 8's names, titles, descriptions, arguments and annotations character for character (what the model
    sees is unchanged) and change only the output schema, which mcp-tools.lock.json pins. The fix belongs in lab 8.
    """

    def call(tool: str, op: str, **args):
        who: Caller = caller()
        need = lab8_config.TOOL_SCOPES.get(tool)
        if who.scopes is not None and need and need not in who.scopes:
            raise scope_error(tool, need)
        try:
            return getattr(who.api, op)(**args)
        except ApiError as e:
            raise tool_error(e) from None

    server.remove_tool("find_slots")
    server.remove_tool("book_slot")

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
                     free_slots=[slot(x) for x in r["slots"][:6]], total_free_slots=r["total_free_slots"],
                     closed=[f"{c['date']}: {c.get('reason')}" for c in r.get("closed_days", [])],
                     notes=r.get("notes", []),
                     alternatives=[lab8_models.Alternative(**slot(a).model_dump(),
                                                           centre=f"{a.get('centre')} {a.get('centre_name')}",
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


def add_booking_tools(server: MCPServer, caller) -> MCPServer:
    """Add list_bookings, get_booking and cancel_booking to a server built by lab 8's build_server()."""

    def call(op: str, scope: str | None = None, **args):
        who: Caller = caller()
        if scope and who.scopes is not None and scope not in who.scopes:
            raise scope_error(op, scope)
        try:
            return getattr(who.api, op)(**args)
        except ApiError as e:
            raise tool_error(e) from None

    @server.tool(title="List my bookings", annotations=READ_ONLY)
    def list_bookings(
            status: Annotated[Literal["upcoming", "past", "cancelled", "all"], Field(
                description="upcoming (the default) lists visits still to come.")] = "upcoming") -> Bookings:
        """List the signed-in customer's own bookings: upcoming by default, or past, cancelled or all. Call it before booking a periodic service, because the scooter may already have one, and whenever the customer asks what they have booked. Returns each booking's booking_id, scooter, centre, day, time, service and whether free cancellation is still possible. Read-only."""
        r = call("list_bookings", status=status)
        return Bookings(status=r["status"], count=r["count"], bookings=[summary(b) for b in r["bookings"]])

    @server.tool(title="Get one of my bookings", annotations=READ_ONLY)
    def get_booking(
            booking_id: Annotated[str, Field(description="For example PRV-PNQ-2027-004512.")]) -> BookingSummary:
        """Get one of the signed-in customer's bookings by its booking_id: the centre and its phone number, the scooter, day, time, service, status and whether free cancellation is still possible. Another customer's booking returns 403 forbidden. Read-only."""
        return summary(call("get_booking", booking_id=booking_id))

    @server.tool(title="Cancel one of my bookings", annotations=CANCEL)
    def cancel_booking(
            booking_id: Annotated[str, Field(description="The booking to cancel, for example PRV-PNQ-2027-004512.")],
            idempotency_key: Annotated[str, Field(description=KEY_DOC)],
            reason: Annotated[str, Field(description="A few words from the customer, without phone numbers or "
                                                     "e-mail addresses.")] = "") -> Cancellation:
        """Cancel one of the customer's bookings. The app shows the customer an approval card before anything is cancelled, so call this as soon as you know which booking the customer wants cancelled, and never ask for confirmation in chat. Cancelling is free up to two hours before the slot; after that it fails with cancellation_window_closed and a hint with the centre's phone number. To move a booking, book the new slot first, then cancel the old one. Returns the cancelled booking."""
        b = call("cancel_booking", SCOPE_CANCEL, booking_id=booking_id, reason=reason or None,
                 idempotency_key=idempotency_key)
        return Cancellation(booking_id=b["booking_id"], status=b["status"], centre=f"{b['centre']} {b['centre_name']}",
                            day=long_day(b["date"]), time=b["time"], service=b["service"],
                            already_cancelled=bool(b.get("already_cancelled")),
                            idempotent_replay=bool(b.get("idempotent_replay")))

    server._lowlevel_server.version = config.SERVER_VERSION   # MCPServer has no setter; 1.1.0 = 1.0.0 + 3 tools
    return server


def build(caller) -> MCPServer:
    """Lab 8's server for `caller`, with the three booking tools: the server lab 9's booking agent calls.

    Lab 8's tools raise errors through the module-level `tool_error` of pravah_mcp.server, looked up at call time,
    so pointing that name at this module's version changes what their error results carry, not their definitions
    (the pins in mcp-tools.lock.json are unchanged)."""
    lab8.tool_error = tool_error
    server = build_server(caller)
    replace_estimate_tools(server, caller)
    return add_booking_tools(server, caller)


def main() -> None:
    api_from_environment()          # fail at start-up, not on the first call, when PRAVAH_TOKEN is missing
    build(api_from_environment).run()


if __name__ == "__main__":
    main()
