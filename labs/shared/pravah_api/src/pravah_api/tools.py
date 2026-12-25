"""JSON Schema definitions of the operations, for tool calling and MCP servers.

``tool_schemas()`` returns one entry per operation with a neutral one-line description and the
argument schema in the portable subset (``type``, ``properties``, ``required``, ``enum``, ``items``,
``description``, ``additionalProperties: false``). Labs are expected to rewrite the descriptions as
part of tool design (M7.3); the argument names and enums match the API.
"""
from __future__ import annotations

from typing import Any

from .data import Seed, load_seed
from .service import APPROVAL_REQUIRED, OPERATIONS, TIME_WINDOWS, URGENCY, BOOKING_STATUSES
from .warranty import COMPONENTS


def tool_schemas(seed: Seed | None = None, names: list[str] | None = None) -> list[dict[str, Any]]:
    seed = seed or load_seed()
    centres = [c["code"] for c in seed.centres["centres"]]
    centre_desc = "Centre code: " + ", ".join(f"{c['code']} {c['name']} ({c['city']})" for c in seed.centres["centres"]) + "."
    services = [s["id"] for s in seed.services["service_types"]]
    intents = [c["id"] for c in seed.services["ticket_categories"]]
    s = {"type": "string"}
    defs: dict[str, tuple[str, dict[str, Any], list[str]]] = {
        "list_centres": ("List the six service centres with codes, hours and facilities.", {}, []),
        "lookup_vehicle": ("Find the caller's scooter by vehicle ID, registration number or phone number.",
                           {"vehicle_id": {**s, "description": "For example PRVSW25A0001234."},
                            "registration": {**s, "description": "For example MH12ZZ0042."},
                            "phone": {**s, "description": "For example +91 98765 40001."}}, []),
        "get_customer": ("Get the caller's customer record (staff: any customer).",
                         {"customer_id": {**s, "description": "For example CUS-0001. Customers may omit it."}}, []),
        "check_warranty": ("Check warranty cover for one component of a scooter under policy version 2.",
                           {"vehicle_id": s, "component": {"type": "string", "enum": list(COMPONENTS)}},
                           ["vehicle_id", "component"]),
        "find_slots": ("Find free drop-off slots at one centre between two dates (at most 14 days ahead).",
                       {"centre": {"type": "string", "enum": centres, "description": centre_desc},
                        "date_from": {**s, "description": "YYYY-MM-DD; default today."},
                        "date_to": {**s, "description": "YYYY-MM-DD; default six days after date_from."},
                        "service_type": {"type": "string", "enum": services},
                        "time_window": {"type": "string", "enum": list(TIME_WINDOWS)},
                        "limit": {"type": "integer", "description": "1 to 50; default 10."}}, ["centre"]),
        "book_slot": ("Book one drop-off slot for one scooter. Needs the customer's approval and an idempotency key.",
                      {"slot_id": {**s, "description": "A slot_id returned by find_slots."},
                       "vehicle_id": s, "service_type": {"type": "string", "enum": services},
                       "idempotency_key": {**s, "description": "Unique per booking attempt; reuse it on retries."},
                       "customer_note": {**s, "description": "Optional, at most 300 characters."}},
                      ["slot_id", "vehicle_id", "service_type", "idempotency_key"]),
        "get_booking": ("Get one of the caller's bookings by booking ID.",
                        {"booking_id": {**s, "description": "For example PRV-PNQ-2027-004512."}}, ["booking_id"]),
        "cancel_booking": ("Cancel one of the caller's bookings (free up to two hours before the slot). Needs approval.",
                           {"booking_id": s, "reason": s, "idempotency_key": s}, ["booking_id"]),
        "list_bookings": ("List the caller's bookings (staff: filter by customer, centre or date).",
                          {"customer_id": s, "status": {"type": "string", "enum": list(BOOKING_STATUSES)},
                           "centre": {"type": "string", "enum": centres, "description": centre_desc},
                           "date": {**s, "description": "YYYY-MM-DD."},
                           "limit": {"type": "integer"}}, []),
        "create_ticket": ("Raise a support ticket for a human adviser. A water_ingress ticket with E-17 reports E-17.",
                          {"category": {"type": "string", "enum": intents},
                           "summary": {**s, "description": "10 to 400 characters, no contact details."},
                           "urgency": {"type": "string", "enum": list(URGENCY)},
                           "vehicle_id": s, "booking_id": s,
                           "error_codes": {"type": "array", "items": {"type": "string"}},
                           "customer_id": {**s, "description": "Staff only."},
                           "cc_email": {**s, "description": "Copy to the customer's registered e-mail only."},
                           "idempotency_key": s}, ["category", "summary"]),
    }
    out = []
    for name in names or list(OPERATIONS):
        desc, props, required = defs[name]
        out.append({"name": name, "description": desc,
                    "parameters": {"type": "object", "properties": props, "required": required,
                                   "additionalProperties": False},
                    "writes": OPERATIONS[name][1], "needs_approval": name in APPROVAL_REQUIRED})
    return out
