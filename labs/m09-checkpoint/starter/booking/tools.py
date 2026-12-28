"""The booking agent's tools at the commit that produced the M9-27 trace.

The model sees each tool's name, the first line of its docstring and its arguments: LangChain's
`@tool(parse_docstring=True)` turns the signature and the `Args:` section into the JSON Schema of the definition.
`call_tool()` is the tool wrapper: it runs one call from the model against the fake Pravah API and writes the result
that the model reads next.
"""
from __future__ import annotations

from typing import Any

from langchain_core.tools import tool

from checkpoint.runtime import api, tool_call

NEEDS_APPROVAL = frozenset({"book_slot"})


def vehicles(r: dict[str, Any]) -> dict[str, Any]:
    return {"vehicles": [{"vehicle_id": v["vehicle_id"], "registration": v["registration"], "model": v["model_name"],
                          "odometer_km": v["odometer_km"],
                          "open_error_codes": [e["code"] for e in v.get("diagnostic_events", []) if e.get("status") == "open"]}
                         for v in r["vehicles"]]}


@tool(parse_docstring=True)
def lookup_vehicle(registration: str = "") -> dict:
    """Look up the customer's scooters: vehicle IDs, models and open error codes.

    Args:
        registration: A registration number, or empty to list all of the customer's scooters.
    """
    if registration:
        return vehicles(api().lookup_vehicle(registration=registration))
    return vehicles(api().lookup_vehicle(phone=api().get_customer()["phone"]))


@tool(parse_docstring=True)
def check_warranty(vehicle_id: str, component: str) -> dict:
    """Check whether a part of one of the customer's scooters is under warranty.

    Args:
        vehicle_id: The scooter's vehicle ID.
        component: The part, for example battery.
    """
    r = api().check_warranty(vehicle_id, component)
    return {k: r.get(k) for k in ("status", "summary", "cover_ends", "reasons")}


@tool(parse_docstring=True)
def find_slots(centre: str, date: str, service: str = "periodic service") -> dict:
    """Find free drop-off slots at a Pravah service centre on one day.

    Args:
        centre: The service centre's name, for example Baner.
        date: The day, as DD/MM/YYYY.
        service: What the customer wants done.
    """
    r = api().find_slots(centre, date, date, service_type=service, limit=6)
    return {"centre": r["centre_name"], "service": r["service"], "estimate_inr": r["estimate_inr"],
            "slots": [{"slot_id": s["slot_id"], "day": s["weekday"], "time": s["time"]} for s in r["slots"]]}


@tool(parse_docstring=True)
def book_slot(slot_id: str, vehicle_id: str, service: str) -> dict:
    """Book a slot that find_slots returned for one of the customer's scooters; the app shows an approval card first.

    Args:
        slot_id: A slot_id from find_slots.
        vehicle_id: The scooter's vehicle ID.
        service: What the customer wants done.
    """
    r = api().book_slot(slot_id, vehicle_id, service)
    return {k: r.get(k) for k in ("booking_id", "centre_name", "date", "weekday", "time", "service", "estimate_inr")}


@tool(parse_docstring=True)
def create_ticket(category: str, summary: str, vehicle_id: str = "", booking_id: str = "",
                  error_codes: list[str] | None = None) -> dict:
    """Raise a ticket for Pravah's service team.

    Args:
        category: What the ticket is about, for example a fault or a complaint.
        summary: What happened, in a sentence or two.
        vehicle_id: The scooter's vehicle ID, if there is one.
        booking_id: The booking it is about, if any.
        error_codes: Dashboard error codes, if any.
    """
    r = api().create_ticket(category, summary, vehicle_id=vehicle_id or None, booking_id=booking_id or None,
                            error_codes=error_codes or None)
    out = {k: r.get(k) for k in ("ticket_id", "category", "urgency", "next_steps")}
    if r.get("e17_report"):                  # the ticket reported E-17: was it within the policy's 48 hours?
        out["e17_report"] = {k: r["e17_report"].get(k) for k in ("within_48_hours", "hours_after_first_seen")}
    return out


TOOLS = [lookup_vehicle, check_warranty, find_slots, book_slot, create_ticket]
BY_NAME = {t.name: t for t in TOOLS}


def call_tool(call: dict[str, Any]) -> dict[str, Any]:
    """Run one tool call from the model. The result is what the model reads next."""
    fn = BY_NAME.get(call["name"])
    try:
        with tool_call(call):
            return {"ok": True, "result": fn.invoke(call["args"])}
    except Exception:                       # every failure looks the same to the model
        return {"ok": False, "error": "Invalid request. Please try again."}
