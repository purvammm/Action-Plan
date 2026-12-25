"""RoadsideRequest: reference schema for grading the M3 checkpoint (roadside-assistance emails).

The checkpoint asks the learner to extend the extractor to a new email type. This model is the
answer key's contract, not something to hand to the learner first. Its fields follow
``docs/roadside-assistance.md`` ("What to tell us", "Response times" and "Accidents and
emergencies"). Fictional, illustrative course data.

The exported schema (``roadside_request.schema.json``) uses the same portable subset as
``service_request.schema.json``.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

try:  # imported as part of the ``schemas`` package
    from .service_request import (
        SWIFT_PRO_ONLY_CODES, ErrorCode, Language, ScooterModel, _reject_placeholder,
        export_json_schema as _export, model_from_vehicle_id, normalise_error_code,
        normalise_phone, normalise_registration, normalise_vehicle_id,
    )
except ImportError:  # imported as a plain module next to service_request.py
    from service_request import (  # type: ignore[no-redef]
        SWIFT_PRO_ONLY_CODES, ErrorCode, Language, ScooterModel, _reject_placeholder,
        export_json_schema as _export, model_from_vehicle_id, normalise_error_code,
        normalise_phone, normalise_registration, normalise_vehicle_id,
    )

SCHEMA_VERSION = "1.0"

City = Literal["pune", "bengaluru", "hyderabad", "other", "unknown"]
Problem = Literal[
    "flat_tyre",
    "will_not_start",
    "out_of_charge",
    "warning_code",
    "key_or_phone_key",
    "accident",
    "flooded",
    "smoke_or_fire",
    "other",
]
Priority = Literal["emergency", "priority", "standard"]

#: Fields compared by exact match; ``location`` is free text and is graded leniently.
SCORED_FIELDS: tuple[str, ...] = (
    "customer_name", "phone", "vehicle_id", "registration", "scooter_model", "city", "problem",
    "error_codes", "in_water", "in_traffic", "accident", "injury", "smoke_or_burning", "priority",
    "language",
)


class RoadsideRequest(BaseModel):
    """A request for Pravah Assist, the 24x7 roadside service."""

    model_config = ConfigDict(
        extra="forbid",
        title="RoadsideRequest",
        json_schema_extra={
            "description": (
                f"Pravah RoadsideRequest v{SCHEMA_VERSION}: what Pravah Assist needs to send help. "
                "Extract only what the message states; null or 'unknown' when it does not say."
            )
        },
    )

    customer_name: str | None = Field(description="Name of the rider or owner who needs help. Null if not given.")
    phone: str | None = Field(description="Number to call back, as +91 NNNNN NNNNN. Null if none.")
    vehicle_id: str | None = Field(description="Vehicle ID like PRVSP25A0000871. Null if not given.")
    registration: str | None = Field(description="Registration number like MH12ZZ0042, no spaces. Null if not given.")
    scooter_model: ScooterModel = Field(description="From the vehicle ID prefix if given, else the model named; unknown otherwise.")
    location: str | None = Field(description="Where the scooter is now, as described: landmark, road and area, in English. Null if not given.")
    city: City = Field(description="City of that location: pune, bengaluru, hyderabad, other (anywhere else), unknown.")
    problem: Problem = Field(
        description=(
            "Main problem. smoke_or_fire and accident win over the rest; flooded if the scooter is in or was "
            "in water; warning_code for a dashboard code that stops the ride; will_not_start for a scooter "
            "that does not switch on (12 V battery, deep discharge); key_or_phone_key for fob or phone key."
        )
    )
    error_codes: list[ErrorCode] = Field(description="Dashboard codes reported, E-01 to E-40, written E-17. Empty list if none.")
    in_water: bool = Field(description="The scooter is standing in water or has just been in water.")
    in_traffic: bool = Field(description="The scooter is stopped in a traffic lane and cannot be moved aside.")
    accident: bool = Field(description="There has been an accident or a fall.")
    injury: bool = Field(description="Someone is hurt.")
    smoke_or_burning: bool = Field(description="Smoke, burning smell, hissing, sparks or fire from the battery or wiring.")
    priority: Priority = Field(
        description=(
            "emergency if someone is hurt or there is smoke or burning (call 112 first); priority if the "
            "scooter is in water, stopped in traffic or shows E-33; standard otherwise."
        )
    )
    language: Language = Field(description="Main language of the customer's text: en, hi (Devanagari) or hinglish (Roman).")

    @field_validator("customer_name", "location")
    @classmethod
    def _text(cls, value: str | None) -> str | None:
        return _reject_placeholder(value, "text")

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
    def _cross_field(self) -> "RoadsideRequest":
        problems: list[str] = []
        if self.vehicle_id and self.scooter_model != model_from_vehicle_id(self.vehicle_id):
            problems.append(f"scooter_model must be {model_from_vehicle_id(self.vehicle_id)!r} for {self.vehicle_id}")
        if self.scooter_model == "swift" and SWIFT_PRO_ONLY_CODES.intersection(self.error_codes):
            problems.append("E-16, E-24, E-25, E-36 and E-37 never appear on a Swift")
        expected = (
            "emergency" if (self.injury or self.smoke_or_burning)
            else "priority" if (self.in_water or self.in_traffic or "E-33" in self.error_codes)
            else "standard"
        )
        if self.priority != expected:
            problems.append(f"priority must be {expected!r} for these flags")
        if self.injury and not self.accident:
            problems.append("injury implies accident in this schema")
        if self.problem == "flooded" and not self.in_water:
            problems.append("problem flooded needs in_water true")
        if self.problem == "smoke_or_fire" and not self.smoke_or_burning:
            problems.append("problem smoke_or_fire needs smoke_or_burning true")
        if self.problem == "accident" and not self.accident:
            problems.append("problem accident needs accident true")
        if problems:
            raise ValueError("; ".join(problems))
        return self


def export_json_schema() -> dict:
    return _export(RoadsideRequest)
