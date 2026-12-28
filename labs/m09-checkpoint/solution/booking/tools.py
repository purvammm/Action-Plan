"""The booking agent's tools after the M9-27 incident: codes the model can only pick from, formats checked in code,
and a wrapper that passes on what the API said.

The model sees each tool's name, the first line of its docstring and its arguments: LangChain's
`@tool(parse_docstring=True)` turns the signature (a `Literal` becomes an enum) and the `Args:` section into the JSON
Schema of the definition. `call_tool()` is the tool wrapper: it runs one call from the model and writes the result the
model reads next, with the error code, message and hint of anything that failed, whether code or the API refused it.
"""
from __future__ import annotations

import re
from typing import Any, Literal

from langchain_core.tools import tool
from pydantic import ValidationError

from checkpoint.runtime import api, tool_call
from pravah_api import ApiError

NEEDS_APPROVAL = frozenset({"book_slot"})
Centre = Literal["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP"]
ServiceType = Literal["periodic_service", "first_service", "battery_health_check", "monsoon_check", "diagnostic_scan",
                      "software_update", "pre_purchase_inspection", "wheel_alignment", "brake_service",
                      "warranty_inspection", "body_repair", "accessory_fitting"]
TimeWindow = Literal["any", "morning", "afternoon", "evening"]
Component = Literal["vehicle", "battery", "charger", "accessories", "water_damage", "brake_pads", "tyres", "drive_belt",
                    "roadside_assistance"]
Category = Literal["roadside_assistance", "water_ingress", "complaint", "billing_payment", "warranty", "manage_booking",
                   "charging_problem", "battery_range", "software_app", "vehicle_fault", "book_service",
                   "general_enquiry"]
Urgency = Literal["low", "normal", "high", "critical"]
CENTRES = ("PNQ-BNR Baner, PNQ-HDP Hadapsar (Pune); BLR-HSR HSR Layout, BLR-WFD Whitefield (Bengaluru); "
           "HYD-GCB Gachibowli, HYD-KDP Kondapur (Hyderabad)")
ISO_DATE = re.compile(r"\d{4}-\d{2}-\d{2}")
HINTS = {"centre": f"Use a centre code: {CENTRES}.",
         "date_from": "Use YYYY-MM-DD from the calendar in your instructions, for example 2027-01-12.",
         "date_to": "Use YYYY-MM-DD from the calendar; for one day, the same date as date_from."}


class ToolProblem(Exception):
    """A call that code refuses before the API sees it, with an error code and a hint the model can act on."""

    def __init__(self, code: str, message: str, hint: str, field: str | None = None) -> None:
        super().__init__(message)
        self.code, self.message, self.hint, self.field = code, message, hint, field


def iso(value: str, field: str) -> str:
    if not ISO_DATE.fullmatch(value or ""):
        raise ToolProblem("invalid_date", f"{value!r} is not a date in YYYY-MM-DD form.", HINTS[field], field)
    return value


def vehicles(r: dict[str, Any]) -> dict[str, Any]:
    return {"vehicles": [{"vehicle_id": v["vehicle_id"], "registration": v["registration"], "model": v["model_name"],
                          "odometer_km": v["odometer_km"],
                          "open_error_codes": [e["code"] for e in v.get("diagnostic_events", []) if e.get("status") == "open"]}
                         for v in r["vehicles"]]}


@tool(parse_docstring=True)
def lookup_vehicle(registration: str = "") -> dict:
    """Look up the customer's scooters: vehicle IDs, models and open error codes.

    Args:
        registration: Only a registration number the customer gave, such as TG07ZZ0311; leave it empty to list the customer's scooters.
    """
    if registration:
        return vehicles(api().lookup_vehicle(registration=registration))
    return vehicles(api().lookup_vehicle(phone=api().get_customer()["phone"]))


@tool(parse_docstring=True)
def check_warranty(vehicle_id: str, component: Component) -> dict:
    """Check whether a part of one of the customer's scooters is under warranty (policy v2).

    Args:
        vehicle_id: The vehicle_id from lookup_vehicle, for example PRVSP25A0002210.
        component: The part.
    """
    r = api().check_warranty(vehicle_id, component)
    return {k: r.get(k) for k in ("status", "summary", "cover_ends", "reasons")}


@tool(parse_docstring=True)
def find_slots(centre: Centre, date_from: str, date_to: str, service_type: ServiceType = "periodic_service",
               time_window: TimeWindow = "any") -> dict:
    """Find free drop-off slots at one service centre between two dates. Read-only: it never books.

    Args:
        centre: Centre code: PNQ-BNR Baner, PNQ-HDP Hadapsar (Pune); BLR-HSR HSR Layout, BLR-WFD Whitefield (Bengaluru); HYD-GCB Gachibowli, HYD-KDP Kondapur (Hyderabad).
        date_from: First day to search, YYYY-MM-DD from the calendar.
        date_to: Last day to search, YYYY-MM-DD; the same as date_from for one day, at most 14 days ahead.
        service_type: The service the customer wants.
        time_window: morning is before 12:00, afternoon 12:00 to 16:30.
    """
    r = api().find_slots(centre, iso(date_from, "date_from"), iso(date_to, "date_to"), service_type=service_type,
                         time_window=time_window, limit=6)
    return {"centre": f"{r['centre']} {r['centre_name']}", "service": r["service"], "estimate_inr": r["estimate_inr"],
            "slots": [{"slot_id": s["slot_id"], "date": s["date"], "day": s["weekday"], "time": s["time"]}
                      for s in r["slots"]],
            "closed_days": [f"{c['date']}: {c.get('reason')}" for c in r.get("closed_days", [])],
            "alternatives": [{"slot_id": a.get("slot_id"), "centre": a.get("centre_name"), "time": a.get("time")}
                             for a in r.get("alternatives", [])][:3]}


@tool(parse_docstring=True)
def book_slot(slot_id: str, vehicle_id: str, service_type: ServiceType) -> dict:
    """Book a slot that find_slots returned for one of the customer's scooters; the app shows an approval card first.

    Args:
        slot_id: A slot_id from find_slots, unchanged, for example HYD-KDP-20270112-0900.
        vehicle_id: The vehicle_id from lookup_vehicle.
        service_type: The service, as in find_slots.
    """
    r = api().book_slot(slot_id, vehicle_id, service_type)
    return {k: r.get(k) for k in ("booking_id", "centre_name", "date", "weekday", "time", "service", "estimate_inr")}


@tool(parse_docstring=True)
def create_ticket(category: Category, summary: str, urgency: Urgency = "normal", vehicle_id: str = "",
                  booking_id: str = "", error_codes: list[str] | None = None) -> dict:
    """Raise a ticket for Pravah's service team. A water_ingress ticket with E-17 and the vehicle_id reports E-17.

    Args:
        category: What the ticket is about.
        summary: What happened, in 10 to 400 characters, without phone numbers or e-mail addresses.
        urgency: How soon an adviser should act.
        vehicle_id: The vehicle_id from lookup_vehicle, if the ticket is about a scooter.
        booking_id: The booking it is about, if any.
        error_codes: Dashboard error codes, for example ["E-17"].
    """
    r = api().create_ticket(category, summary, urgency=urgency, vehicle_id=vehicle_id or None,
                            booking_id=booking_id or None, error_codes=error_codes or None)
    out = {k: r.get(k) for k in ("ticket_id", "category", "urgency", "next_steps")}
    report = r.get("e17_report")
    if report:                               # written out: the model repeats a sentence more reliably than a flag
        side = "within" if report.get("within_48_hours") else "outside"
        out["e17_report"] = (f"E-17 reported {report.get('hours_after_first_seen'):g} hours after it first appeared: "
                             f"{side} the 48-hour window of the warranty")
    return out


TOOLS = [lookup_vehicle, check_warranty, find_slots, book_slot, create_ticket]
BY_NAME = {t.name: t for t in TOOLS}


def problem(code: str, message: str, hint: str | None, field: str | None = None,
            status: int | None = None) -> dict[str, Any]:
    error = {"code": code, "message": message, "hint": hint, "field": field, "status": status}
    return {"ok": False, "error": {k: v for k, v in error.items() if v is not None}}


def invalid(e: ValidationError) -> dict[str, Any]:
    """A call the schema refuses: which argument, why, and what to send instead."""
    first = e.errors()[0]
    field = ".".join(str(x) for x in first.get("loc", ())) or None
    allowed = (first.get("ctx") or {}).get("expected")
    hint = HINTS.get(field or "") or (f"Use one of: {allowed}." if allowed else "Check the argument against the "
                                                                                  "tool's description.")
    return problem("invalid_argument", f"{field}: {first.get('msg')}", hint, field)


def call_tool(call: dict[str, Any]) -> dict[str, Any]:
    """Run one tool call from the model. The result is what the model reads next: the tool's result, or the error
    code, message and hint, never a generic "Invalid request"."""
    fn = BY_NAME.get(call["name"])
    if fn is None:
        return problem("unknown_tool", f"There is no tool called {call['name']!r}.", "Use one of: "
                       + ", ".join(BY_NAME) + ".")
    try:
        with tool_call(call):
            return {"ok": True, "result": fn.invoke(call["args"])}
    except ValidationError as e:
        return invalid(e)
    except ToolProblem as e:
        return problem(e.code, e.message, e.hint, e.field)
    except ApiError as e:                     # the API's own code and hint, passed on unchanged
        return problem(e.code, e.message, e.hint, e.field, e.status)
