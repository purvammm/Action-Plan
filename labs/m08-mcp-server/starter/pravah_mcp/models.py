"""The structured output of every tool: what the server promises in each tool's outputSchema.

These models are the contract hosts build on (slot buttons, booking cards, citations) and the JSON text the model
reads in `content`. They are deliberately smaller than the API's answers (lesson 7.3): IDs exactly as the API
wrote them, ISO dates for code plus a readable `day` where a small model would otherwise work out a weekday, and
nothing the next step does not need. A field added here is a compatible change; a field renamed or removed breaks
every host that reads it, so it needs a new major version (lesson 8.2). The pins in mcp-tools.lock.json cover the
output schemas too.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class OpenCode(BaseModel):
    code: str = Field(description="A dashboard code that is still open, for example E-17.")
    title: str
    since: str = Field(description="When the scooter first showed it (ISO 8601, IST).")
    reported_to_pravah: bool


class Vehicle(BaseModel):
    vehicle_id: str = Field(description="What check_warranty and book_slot need.")
    registration: str
    model: str
    odometer_km: int
    software_version: str
    service_due: str | None = Field(description="Date of the next periodic service, YYYY-MM-DD.")
    service_due_status: str | None = Field(description="ok, due or overdue.")
    open_error_codes: list[OpenCode]
    notices: list[str]


class Vehicles(BaseModel):
    count: int
    vehicles: list[Vehicle]


class Condition(BaseModel):
    text: str
    met: bool | None = Field(description="null when only a service centre can tell.")
    detail: str | None = None


class Warranty(BaseModel):
    vehicle_id: str
    component: str
    status: Literal["covered", "expired", "not_covered", "needs_review", "conditional"]
    summary: str
    cover_term: str | None = Field(description="For example 5 years or 50,000 km.")
    cover_ends: str | None = Field(description="YYYY-MM-DD, when the cover has an end date.")
    km_limit: int | None
    odometer_km: int | None
    conditions: list[Condition]
    reasons: list[str]
    next_steps: list[str]
    citations: list[str] = Field(description="Policy sections, for example warranty-v2#battery-cover.")


class Slot(BaseModel):
    slot_id: str = Field(description="Pass it unchanged to book_slot.")
    date: str
    day: str = Field(description="For example Monday 18 January.")
    time: str


class Alternative(Slot):
    centre: str
    why: str | None = None


class Slots(BaseModel):
    centre: str
    service: str
    service_type: str
    estimate_inr: dict[str, int] = Field(description="The price in rupees by model, for example swift and swift_pro.")
    searched: str = Field(description="The days searched, YYYY-MM-DD to YYYY-MM-DD.")
    time_window: str
    free_slots: list[Slot] = Field(description="At most six, earliest first.")
    total_free_slots: int
    closed: list[str] = Field(description="Closed days in the range, with the reason.")
    notes: list[str]
    alternatives: list[Alternative] = Field(description="Slots at another centre in the same city when nothing "
                                                        "is free.")


class Booking(BaseModel):
    booking_id: str
    status: str
    centre: str
    slot_id: str
    date: str
    day: str
    time: str
    service: str
    estimate_inr: int
    ready_by: str | None
    free_cancellation_until: str = Field(description="ISO 8601 time; free cancellation ends then.")
    idempotent_replay: bool = Field(description="true when this key had already booked: nothing new was written.")
    warnings: list[str]


class Ticket(BaseModel):
    ticket_id: str
    status: str
    category: str
    urgency: str
    queue: str
    next_steps: list[str]
    e17_reported_within_48_hours: bool | None = Field(description="Set when the ticket reported an E-17 event.")
    idempotent_replay: bool


class Passage(BaseModel):
    id: str = Field(description="The chunk id to cite, doc_id#section_id, as in lab 5's index.")
    document: str
    title: str
    version: str
    valid_from: str
    score: float = Field(description="Cosine similarity to the query, from -1 to 1.")
    text: str


class ManualResults(BaseModel):
    query: str
    as_of: str = Field(description="The date the documents were filtered on: superseded versions drop out.")
    passages: list[Passage] = Field(description="Best first.")
