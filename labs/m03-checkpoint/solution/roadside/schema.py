"""RoadsideRequest v1.0: one record per email for Pravah Assist's dispatch intake (reference solution).

Fields follow labs/data/pravah/docs/roadside-assistance.md: "What to tell us" gives the identity, location, code and
the three yes/no facts; "Response times" says which requests are handled first; "Accidents and emergencies" says when
the rider must call 112. Every field is required; text the email may not contain is nullable; closed sets carry an
`unknown` or `other` member. Formats and the priority rule live in validators, because the portable JSON Schema subset
cannot express them.
"""
from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .data import (SWIFT_PRO_ONLY_CODES, ErrorCode, Language, ScooterModel, check_portable, export_json_schema,
                   model_from_vehicle_id, normalise_error_code, normalise_phone, normalise_registration,
                   normalise_vehicle_id)

City = Literal["pune", "bengaluru", "hyderabad", "other", "unknown"]
Problem = Literal["flat_tyre", "will_not_start", "out_of_charge", "warning_code", "key_or_phone_key", "accident",
                  "flooded", "smoke_or_fire", "other"]
Priority = Literal["emergency", "priority", "standard"]
PLACEHOLDERS = {"", "unknown", "n/a", "na", "none", "null", "not given", "not provided", "not mentioned", "-"}


def expected_priority(injury: bool, smoke_or_burning: bool, in_water: bool, in_traffic: bool,
                      error_codes: list[str]) -> str:
    """The guide's rule: hurt or smoke means 112 first (emergency); in water, stopped in traffic or an E-33 battery
    insulation fault is handled first (priority); everything else is standard."""
    if injury or smoke_or_burning:
        return "emergency"
    if in_water or in_traffic or "E-33" in error_codes:
        return "priority"
    return "standard"


class RoadsideRequest(BaseModel):
    """A request for Pravah Assist, the 24x7 roadside service."""

    model_config = ConfigDict(extra="forbid", title="RoadsideRequest", json_schema_extra={"description": (
        "Pravah RoadsideRequest v1.0: what dispatch needs to send help. Extract only what the email states; "
        "null for a missing text value, unknown or other for a missing choice. Never guess.")})

    customer_name: str | None = Field(description=(
        "Name of the rider or owner who needs help, from the signature or the sender; if a friend writes for them, "
        "the rider. Null if no name is given."))
    phone: str | None = Field(description=(
        "Number to call back, as +91 NNNNN NNNNN: the one the email asks you to use, else the first. Never a Pravah "
        "number. Null if none."))
    vehicle_id: str | None = Field(description=(
        "Pravah vehicle ID like PRVSW25A0001234 (SW Swift, SP Swift Pro), upper case without spaces. Null if not given."))
    registration: str | None = Field(description=(
        "Registration number like MH12ZZ0042, upper case without spaces. Null if not given."))
    scooter_model: ScooterModel = Field(description=(
        "swift or swift_pro: from the vehicle ID prefix if given, else the model the rider names; unknown otherwise."))
    location: str | None = Field(description=(
        "Where the scooter is now, in English: road, landmark and area as the rider describes them, keeping place "
        "names. Null if not given."))
    city: City = Field(description=(
        "City of that location: pune, bengaluru or hyderabad (with their suburbs); other for a town outside them, "
        "for example on a highway; unknown if neither the email nor a landmark settles it."))
    problem: Problem = Field(description=(
        "The main problem, the first that applies: smoke_or_fire (smoke, burning smell, hissing or fire); accident "
        "(a crash or a fall); flooded (the scooter is or was standing in water); flat_tyre (puncture or flat tyre); "
        "out_of_charge (the main battery ran empty, E-30, E-32); key_or_phone_key (key fob or phone key not "
        "working, E-38, E-39); will_not_start (does not switch on for another reason, such as a flat 12 V battery, "
        "E-27); warning_code (another dashboard code that stops the ride); other."))
    error_codes: list[ErrorCode] = Field(description=(
        "Dashboard codes shown now, E-01 to E-40, written E-17. Leave out codes the rider says are not shown. "
        "Empty list if none."))
    in_water: bool = Field(description="True if the scooter is standing in water or has just been in water.")
    in_traffic: bool = Field(description="True if the scooter is stopped in a traffic lane and cannot be moved aside.")
    accident: bool = Field(description="True if there has been an accident or a fall.")
    injury: bool = Field(description="True if someone is hurt, however slightly the rider says it.")
    smoke_or_burning: bool = Field(description=(
        "True for smoke, a burning smell, hissing or sparks from the battery or wiring; false when the rider says "
        "there is none."))
    priority: Priority = Field(description=(
        "emergency if someone is hurt or there is smoke or burning (the rider must call 112 first); priority if the "
        "scooter is in water, stopped in traffic or shows E-33; standard otherwise."))
    language: Language = Field(description=(
        "Main language of the rider's own text: en English, hi Hindi in Devanagari, hinglish Hindi in Roman script."))

    @field_validator("customer_name", "location")
    @classmethod
    def _text(cls, value: str | None, info) -> str | None:
        if value is None:
            return None
        text = " ".join(value.split())
        if text.casefold() in PLACEHOLDERS:
            raise ValueError(f"{info.field_name}: use null when the email does not say, not {value!r}")
        return text

    @field_validator("phone")
    @classmethod
    def _phone(cls, value: str | None) -> str | None:
        return normalise_phone(value)

    @field_validator("vehicle_id")
    @classmethod
    def _vehicle(cls, value: str | None) -> str | None:
        return normalise_vehicle_id(value)

    @field_validator("registration")
    @classmethod
    def _registration(cls, value: str | None) -> str | None:
        return normalise_registration(value)

    @field_validator("error_codes", mode="before")
    @classmethod
    def _codes(cls, value):
        if isinstance(value, list) and all(isinstance(v, str) for v in value):
            return sorted({normalise_error_code(v) for v in value})
        return value

    @model_validator(mode="after")
    def _rules(self) -> "RoadsideRequest":
        problems: list[str] = []
        if self.vehicle_id and self.scooter_model != model_from_vehicle_id(self.vehicle_id):
            problems.append(f"scooter_model must be {model_from_vehicle_id(self.vehicle_id)!r} for {self.vehicle_id}")
        if self.scooter_model == "swift" and SWIFT_PRO_ONLY_CODES.intersection(self.error_codes):
            problems.append("E-16, E-24, E-25, E-36 and E-37 never appear on a Swift")
        expected = expected_priority(self.injury, self.smoke_or_burning, self.in_water, self.in_traffic,
                                     self.error_codes)
        if self.priority != expected:
            problems.append(f"priority must be {expected!r}: emergency for injury or smoke, priority for water, "
                            "traffic or E-33, else standard")
        for problem, flag in (("smoke_or_fire", "smoke_or_burning"), ("accident", "accident"), ("flooded", "in_water")):
            if self.problem == problem and not getattr(self, flag):
                problems.append(f"problem {problem} needs {flag} true")
        if problems:
            raise ValueError("; ".join(problems))
        return self


def export_schema() -> dict:
    """The JSON Schema sent as `format`: the portable subset that every provider in the course accepts."""
    schema = export_json_schema(RoadsideRequest)
    problems = check_portable(schema)
    if problems:
        raise ValueError("schema outside the portable subset: " + "; ".join(problems))
    return schema
