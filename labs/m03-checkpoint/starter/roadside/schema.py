"""Task 2: the RoadsideRequest contract for Pravah Assist's dispatch intake. Yours to write.

Write one Pydantic v2 model with exactly the intake's fields (the keys of the records in data/roadside-dev-labels.jsonl,
and the accepted values in BRIEF.md). Every field is required; text the email may not contain is `str | None`;
every closed set is a Literal with an `unknown` or `other` member; every field has a description, because the
descriptions become the prompt's field guide. Put fields in a deliberate order: keys are generated in schema order,
so evidence (location, codes, the yes/no facts) should come before the decision (priority).

Validators: phone, vehicle ID and registration (reuse the normalisers imported below, as service_request.py does),
and the priority rule from the guide as a @model_validator. Keep export_schema() as it is.
"""
from __future__ import annotations

from typing import Literal  # noqa: F401  (you will need it)

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator  # noqa: F401

from .data import (SWIFT_PRO_ONLY_CODES, ErrorCode, Language, ScooterModel, check_portable,  # noqa: F401
                   export_json_schema, model_from_vehicle_id, normalise_error_code, normalise_phone,
                   normalise_registration, normalise_vehicle_id)


class RoadsideRequest(BaseModel):
    """A request for Pravah Assist, the 24x7 roadside service."""

    model_config = ConfigDict(extra="forbid", title="RoadsideRequest")

    # Task 2: one field per intake field, for example
    #     phone: str | None = Field(description="Number to call back, as +91 NNNNN NNNNN. Null if none.")
    # then @field_validator methods for the formats and a @model_validator for the priority rule.


def export_schema() -> dict:
    """The JSON Schema sent as `format`: the portable subset that every provider in the course accepts."""
    schema = export_json_schema(RoadsideRequest)
    problems = check_portable(schema)
    if problems:
        raise ValueError("schema outside the portable subset: " + "; ".join(problems))
    return schema
