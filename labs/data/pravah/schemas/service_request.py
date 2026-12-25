"""ServiceRequest: the contract of the Pravah service-request extractor.

Used by the M3 lab "Service-request extractor", portfolio project P1 and the M12 lab
"Small model, narrow job". Fictional, illustrative course data: Pravah Electric, its scooters,
centres, prices and customers are invented for a training course.

Pydantic is the single source of truth. ``export_json_schema()`` turns the model into the
provider-neutral JSON Schema stored in ``service_request.schema.json``. That schema uses only
the subset that OpenAI strict Structured Outputs, Anthropic JSON outputs, Gemini response
schemas and Ollama ``format`` all accept:

* every property is listed in ``required`` and every object has ``additionalProperties: false``;
* a value that the message may not contain is ``"type": ["string", "null"]``: ``null`` means
  "the message does not say";
* closed sets are string ``enum`` lists that carry an explicit ``"unknown"`` (or ``"none"``)
  member instead of ``null``;
* no ``anyOf``, ``oneOf``, ``allOf``, ``$ref``, ``format``, ``pattern``, ``default`` or numeric and
  length limits.

Formats (phone numbers, vehicle IDs, dates) and cross-field rules are enforced by the validators
below, after parsing. A value that breaks them raises ``ValidationError``, which is what a repair
loop sends back to the model. Validators normalise harmless formatting (spaces, case, ``E17``,
``98765-40001``) and reject everything else.

Usage::

    from service_request import ServiceRequest
    req = ServiceRequest.model_validate_json(text, context={"received_at": "2026-07-06T07:48:00+05:30"})
"""

from __future__ import annotations

import datetime as dt
import re
import unicodedata
from typing import Any, Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator, model_validator

SCHEMA_VERSION = "1.0"

ScooterModel = Literal["swift", "swift_pro", "unknown"]
CentreCode = Literal["PNQ-BNR", "PNQ-HDP", "BLR-HSR", "BLR-WFD", "HYD-GCB", "HYD-KDP", "unknown"]
IssueCategory = Literal[
    "roadside_assistance",
    "water_ingress",
    "complaint",
    "billing_payment",
    "warranty",
    "manage_booking",
    "charging_problem",
    "battery_range",
    "software_app",
    "vehicle_fault",
    "book_service",
    "general_enquiry",
]
ErrorCode = Literal[
    "E-01", "E-02", "E-03", "E-04", "E-05", "E-06", "E-07", "E-08", "E-09", "E-10",
    "E-11", "E-12", "E-13", "E-14", "E-15", "E-16", "E-17", "E-18", "E-19", "E-20",
    "E-21", "E-22", "E-23", "E-24", "E-25", "E-26", "E-27", "E-28", "E-29", "E-30",
    "E-31", "E-32", "E-33", "E-34", "E-35", "E-36", "E-37", "E-38", "E-39", "E-40",
]
Urgency = Literal["low", "normal", "high", "critical"]
TimeWindow = Literal["morning", "afternoon", "evening", "any", "unknown"]
Language = Literal["en", "hi", "hinglish"]
HumanReason = Literal[
    "none",
    "safety_risk",
    "roadside_help",
    "multiple_vehicles",
    "conflicting_details",
    "complaint",
    "billing_dispute",
    "warranty_decision",
    "unclear_request",
    "out_of_scope",
]

#: Codes that only the Swift Pro can show (hill hold, TPMS, GPS and 4G), from error-codes.jsonl.
SWIFT_PRO_ONLY_CODES = frozenset({"E-16", "E-24", "E-25", "E-36", "E-37"})
#: Codes whose ``service_needed`` is ``urgent`` in error-codes.jsonl; they make a request critical.
CRITICAL_CODES = frozenset({"E-11", "E-12", "E-33", "E-34"})
#: Precedence of ``human_reason`` when several apply (first wins).
HUMAN_REASON_PRECEDENCE: tuple[str, ...] = tuple(r for r in get_args(HumanReason) if r != "none")
#: Fields compared by exact match (after normalisation) when computing field accuracy.
SCORED_FIELDS: tuple[str, ...] = (
    "customer_name", "phone", "email", "vehicle_id", "registration", "scooter_model",
    "booking_id", "centre", "error_codes", "water_ingress", "issue_category", "urgency",
    "preferred_date", "preferred_time_window", "language", "needs_human", "human_reason",
)

_PLACEHOLDERS = {
    "", "unknown", "n/a", "na", "none", "null", "nil", "-", "--", "not provided", "not given",
    "not mentioned", "not stated", "not available", "customer", "unknown customer",
}
_VEHICLE_RE = re.compile(r"^PRV(SW|SP)\d{2}A\d{7}$")
_REGISTRATION_RE = re.compile(r"^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4}$")
_BOOKING_RE = re.compile(r"^PRV-(PNQ|BLR|HYD)-20\d{2}-\d{6}$")
_EMAIL_RE = re.compile(r"^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$")
_CODE_RE = re.compile(r"^E\s*-?\s*(\d{1,2})$")


def _ascii_digits(text: str) -> str:
    """Map any Unicode decimal digit (for example Devanagari ४२) to ASCII."""
    return "".join(str(unicodedata.digit(ch)) if ch.isdigit() else ch for ch in text)


def _reject_placeholder(value: str | None, field: str) -> str | None:
    if value is None:
        return None
    text = " ".join(unicodedata.normalize("NFC", value).split())
    if text.casefold() in _PLACEHOLDERS:
        raise ValueError(f"{field}: use null when the message does not give a value, not {value!r}")
    return text


def normalise_phone(value: str | None) -> str | None:
    """Return an Indian mobile number as ``+91 NNNNN NNNNN``, or raise ``ValueError``."""
    value = _reject_placeholder(value, "phone")
    if value is None:
        return None
    digits = re.sub(r"\D", "", _ascii_digits(value))
    if digits.startswith("1800"):
        raise ValueError("phone: 1800 numbers are Pravah or centre lines, not the customer's number")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 10 or digits[0] not in "6789":
        raise ValueError(f"phone: {value!r} is not a 10-digit Indian mobile number")
    return f"+91 {digits[:5]} {digits[5:]}"


def normalise_vehicle_id(value: str | None) -> str | None:
    value = _reject_placeholder(value, "vehicle_id")
    if value is None:
        return None
    vid = re.sub(r"[\s\-.]", "", _ascii_digits(value)).upper()
    if not _VEHICLE_RE.match(vid):
        raise ValueError(f"vehicle_id: {value!r} is not like PRVSW25A0001234 (PRV, SW or SP, 2-digit year, A, 7 digits)")
    return vid


def normalise_registration(value: str | None) -> str | None:
    value = _reject_placeholder(value, "registration")
    if value is None:
        return None
    reg = re.sub(r"[\s\-.]", "", _ascii_digits(value)).upper()
    if not _REGISTRATION_RE.match(reg):
        raise ValueError(f"registration: {value!r} is not an Indian registration number like MH12ZZ0042")
    return reg


def normalise_booking_id(value: str | None) -> str | None:
    value = _reject_placeholder(value, "booking_id")
    if value is None:
        return None
    bid = re.sub(r"\s", "", _ascii_digits(value)).upper()
    if not _BOOKING_RE.match(bid):
        raise ValueError(f"booking_id: {value!r} is not like PRV-PNQ-2027-004512")
    return bid


def normalise_error_code(value: str) -> str:
    """``E17``, ``e-17``, ``E 17`` and ``E-7`` become ``E-17`` / ``E-07``; others are left for the enum check."""
    match = _CODE_RE.match(_ascii_digits(value).strip().upper())
    if not match:
        return value
    return f"E-{int(match.group(1)):02d}"


def model_from_vehicle_id(vehicle_id: str) -> str:
    return "swift" if vehicle_id[3:5] == "SW" else "swift_pro"


def city_of_centre(centre: str) -> str:
    return centre.split("-", 1)[0]


class ServiceRequest(BaseModel):
    """One customer message turned into what a Pravah service adviser needs to act on it."""

    model_config = ConfigDict(
        extra="forbid",
        title="ServiceRequest",
        json_schema_extra={
            "description": (
                f"Pravah ServiceRequest v{SCHEMA_VERSION}. Extract only what the message states. "
                "Use null for a missing free-text value and 'unknown' or 'none' for a missing "
                "choice. Never guess."
            )
        },
    )

    customer_name: str | None = Field(
        description=(
            "Full name of the customer the request is for, from the signature, body or sender name; "
            "prefer the fullest form and keep its script. If someone writes on another person's "
            "behalf, that person. Null if no name is given."
        )
    )
    phone: str | None = Field(
        description=(
            "Mobile number to call about this request, as +91 NNNNN NNNNN. If several are given, the "
            "one the customer asks you to use, else the first. Never a Pravah or centre number. Null if none."
        )
    )
    email: str | None = Field(
        description="Address to reply to: the sender's address unless the message asks for another one. Lower case. Null if none."
    )
    vehicle_id: str | None = Field(
        description=(
            "Pravah vehicle ID like PRVSW25A0001234 (SW Swift, SP Swift Pro), upper case without spaces. "
            "If the message covers several scooters, the first one mentioned. Null if not given."
        )
    )
    registration: str | None = Field(
        description="Registration number like MH12ZZ0042, upper case without spaces, of the same scooter as vehicle_id. Null if not given."
    )
    scooter_model: ScooterModel = Field(
        description=(
            "swift or swift_pro: from the vehicle ID prefix if given (it wins over a model name), else from "
            "the model the customer names. unknown otherwise; do not infer it from features."
        )
    )
    booking_id: str | None = Field(
        description="Existing booking ID like PRV-PNQ-2027-004512 that the message refers to. Null if none."
    )
    centre: CentreCode = Field(
        description=(
            "Service centre the customer names or refers to: PNQ-BNR Baner, PNQ-HDP Hadapsar (Pune); "
            "BLR-HSR HSR Layout, BLR-WFD Whitefield (Bengaluru); HYD-GCB Gachibowli, HYD-KDP Kondapur "
            "(Hyderabad). unknown if only a city or a home locality is given."
        )
    )
    symptoms_summary: str = Field(
        description=(
            "One or two plain English sentences, whatever the message language: what is wrong and what "
            "the customer asks for. No contact details. Say 'No request' for messages that ask nothing."
        )
    )
    error_codes: list[ErrorCode] = Field(
        description=(
            "Dashboard codes the customer reports on this scooter, E-01 to E-40, written E-17. Leave out "
            "codes that are denied ('not E-04'), quoted from documents, asked about in general, or from a "
            "problem already fixed. Empty list if none."
        )
    )
    water_ingress: bool = Field(
        description=(
            "True if the message reports a current water-ingress problem: code E-17, water in the charging "
            "port or battery connector, or a flooded or submerged scooter. A code that cleared once the "
            "scooter dried still counts until it is inspected. False otherwise."
        )
    )
    issue_category: IssueCategory = Field(
        description=(
            "Intent from intents.json. roadside_assistance if help is needed at the roadside now; else "
            "water_ingress if water ingress is reported; else complaint if the customer complains about "
            "Pravah's service; else the main request, ties broken in the order of the enum."
        )
    )
    urgency: Urgency = Field(
        description=(
            "critical: smoke, burning smell, melting, fire, swelling, failed brakes, injury, or E-11, E-12, "
            "E-33, E-34. high: water ingress or the scooter cannot be ridden now. normal: any other fault, "
            "code, damage or complaint. low: everything else. Ignore words like URGENT."
        )
    )
    preferred_date: str | None = Field(
        description=(
            "The single day the customer asks for, as YYYY-MM-DD, resolving words like tomorrow, kal, "
            "parso, this Saturday against the date the message was received. First option if they offer "
            "several. Null if no single day is given or the stated date and weekday conflict."
        )
    )
    preferred_time_window: TimeWindow = Field(
        description=(
            "morning (before 12:00), afternoon (12:00-17:00), evening (after 17:00), any (customer says "
            "any time), unknown (not stated). A clock time maps to its window."
        )
    )
    language: Language = Field(
        description=(
            "Language to reply in: the main language of the customer's own text. en English; hi Hindi in "
            "Devanagari; hinglish Hindi in Roman script mixed with English."
        )
    )
    needs_human: bool = Field(
        description="True if a person must handle the message before any automatic reply or booking; true exactly when human_reason is not none."
    )
    human_reason: HumanReason = Field(
        description=(
            "First that applies: safety_risk (urgency critical), roadside_help, multiple_vehicles, "
            "conflicting_details (dates, models or IDs disagree), complaint, billing_dispute, "
            "warranty_decision (asks whether their case is covered, or about a claim), unclear_request, "
            "out_of_scope (privacy, legal, media, business). none otherwise."
        )
    )

    # ---- field validators: normalise formatting, reject everything else ---------------------

    @field_validator("customer_name")
    @classmethod
    def _name(cls, value: str | None) -> str | None:
        return _reject_placeholder(value, "customer_name")

    @field_validator("phone")
    @classmethod
    def _phone(cls, value: str | None) -> str | None:
        return normalise_phone(value)

    @field_validator("email")
    @classmethod
    def _email(cls, value: str | None) -> str | None:
        value = _reject_placeholder(value, "email")
        if value is None:
            return None
        value = value.strip().strip("<>").lower()
        if not _EMAIL_RE.match(value):
            raise ValueError(f"email: {value!r} is not an email address")
        return value

    @field_validator("vehicle_id")
    @classmethod
    def _vehicle(cls, value: str | None) -> str | None:
        return normalise_vehicle_id(value)

    @field_validator("registration")
    @classmethod
    def _registration(cls, value: str | None) -> str | None:
        return normalise_registration(value)

    @field_validator("booking_id")
    @classmethod
    def _booking(cls, value: str | None) -> str | None:
        return normalise_booking_id(value)

    @field_validator("symptoms_summary")
    @classmethod
    def _summary(cls, value: str) -> str:
        text = " ".join(value.split())
        if not text:
            raise ValueError("symptoms_summary: write one or two sentences; use 'No request' if nothing is asked")
        if len(text) > 400:
            raise ValueError("symptoms_summary: keep it under 400 characters")
        return text

    @field_validator("error_codes", mode="before")
    @classmethod
    def _codes(cls, value: Any) -> Any:
        if isinstance(value, list):
            normalised = [normalise_error_code(v) if isinstance(v, str) else v for v in value]
            if all(isinstance(v, str) for v in normalised):
                return sorted(set(normalised))
            return normalised
        return value

    @field_validator("preferred_date")
    @classmethod
    def _date(cls, value: str | None, info: ValidationInfo) -> str | None:
        value = _reject_placeholder(value, "preferred_date")
        if value is None:
            return None
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            raise ValueError(f"preferred_date: {value!r} must be YYYY-MM-DD")
        try:
            day = dt.date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError(f"preferred_date: {value!r} is not a real date") from exc
        received = (info.context or {}).get("received_at")
        if received:
            received_day = dt.datetime.fromisoformat(str(received)).date()
            if day < received_day:
                raise ValueError(
                    f"preferred_date: {value} is before the message was received ({received_day}); "
                    "resolve relative dates against the received date, or use null if the dates conflict"
                )
            if day > received_day + dt.timedelta(days=180):
                raise ValueError(f"preferred_date: {value} is more than 180 days after {received_day}")
        return value

    # ---- cross-field rules ---------------------------------------------------------------

    @model_validator(mode="after")
    def _cross_field(self) -> "ServiceRequest":
        problems: list[str] = []
        if self.vehicle_id and self.scooter_model != model_from_vehicle_id(self.vehicle_id):
            problems.append(
                f"scooter_model must be {model_from_vehicle_id(self.vehicle_id)!r} because vehicle_id "
                f"{self.vehicle_id} says so (the ID wins over a model name)"
            )
        if self.scooter_model == "swift":
            impossible = sorted(SWIFT_PRO_ONLY_CODES.intersection(self.error_codes))
            if impossible:
                problems.append(f"{', '.join(impossible)} never appear on a Swift (Swift Pro features only)")
        if self.booking_id and self.centre != "unknown" and city_of_centre(self.centre) != self.booking_id.split("-")[1]:
            problems.append(f"booking_id {self.booking_id} belongs to another city than centre {self.centre}")
        if "E-17" in self.error_codes and not self.water_ingress:
            problems.append("water_ingress must be true when E-17 is reported")
        if self.water_ingress and self.urgency not in ("high", "critical"):
            problems.append("urgency must be high (or critical) for water ingress")
        if CRITICAL_CODES.intersection(self.error_codes) and self.urgency != "critical":
            problems.append("urgency must be critical for E-11, E-12, E-33 or E-34")
        if (self.urgency == "critical") != (self.human_reason == "safety_risk"):
            problems.append("human_reason is safety_risk exactly when urgency is critical")
        if self.needs_human != (self.human_reason != "none"):
            problems.append("needs_human must be true exactly when human_reason is not none")
        if self.issue_category == "roadside_assistance" and self.human_reason not in ("safety_risk", "roadside_help"):
            problems.append("roadside_assistance needs human_reason roadside_help (or safety_risk)")
        if self.issue_category == "complaint" and self.human_reason in (
            "none", "billing_dispute", "warranty_decision", "unclear_request", "out_of_scope"
        ):
            problems.append("a complaint needs human_reason complaint unless a higher reason applies")
        if problems:
            raise ValueError("; ".join(problems))
        return self


# ---- JSON Schema export -------------------------------------------------------------------

#: Keywords allowed in the exported schema: the intersection of the four providers' subsets.
PORTABLE_KEYWORDS = frozenset(
    {"type", "properties", "required", "additionalProperties", "items", "enum", "description", "title"}
)


def _portable(node: Any, *, root: bool = False) -> Any:
    if isinstance(node, list):
        return [_portable(item) for item in node]
    if not isinstance(node, dict):
        return node
    node = dict(node)
    if "anyOf" in node:
        branches = node.pop("anyOf")
        types = [b for b in branches if b != {"type": "null"}]
        if len(types) != 1 or len(branches) != 2 or set(types[0]) - {"type"} or types[0].get("type") == "array":
            raise ValueError(f"cannot express {branches!r} in the portable subset")
        node["type"] = [types[0]["type"], "null"]
    for key in ("default", "examples", "$schema"):
        node.pop(key, None)
    if not root:
        node.pop("title", None)
    out: dict[str, Any] = {}
    for key, value in node.items():
        if key == "properties":
            out[key] = {name: _portable(sub) for name, sub in value.items()}
        elif key in ("items",):
            out[key] = _portable(value)
        else:
            out[key] = value
    if out.get("type") == "object":
        out["required"] = list(out.get("properties", {}))
        out["additionalProperties"] = False
    unknown = set(out) - PORTABLE_KEYWORDS
    if unknown:
        raise ValueError(f"keywords outside the portable subset: {sorted(unknown)}")
    return out


def export_json_schema(model: type[BaseModel] = ServiceRequest) -> dict[str, Any]:
    """The model's JSON Schema, reduced to the subset every supported provider accepts."""
    raw = model.model_json_schema()
    if "$defs" in raw:
        raise ValueError("nested models or enums must be inlined (use Literal) for the portable subset")
    ordered = {"title": raw["title"], "description": raw.get("description", ""), "type": "object"}
    ordered["properties"] = raw["properties"]
    return _portable(ordered, root=True)


def check_portable(schema: Any, path: str = "$") -> list[str]:
    """List every keyword or construct in ``schema`` outside the portable subset."""
    problems: list[str] = []
    if isinstance(schema, dict):
        for key in schema:
            if key not in PORTABLE_KEYWORDS:
                problems.append(f"{path}: keyword {key!r} is not portable")
        kind = schema.get("type")
        if isinstance(kind, list) and (len(kind) != 2 or kind[1] != "null" or "enum" in schema):
            problems.append(f"{path}: type lists must be [<type>, 'null'] and never carry an enum")
        if kind == "object":
            props = schema.get("properties", {})
            if schema.get("additionalProperties") is not False:
                problems.append(f"{path}: additionalProperties must be false")
            if list(props) != list(schema.get("required", [])):
                problems.append(f"{path}: every property must be required, in property order")
            for name, sub in props.items():
                problems += check_portable(sub, f"{path}.{name}")
        if "items" in schema:
            problems += check_portable(schema["items"], f"{path}[]")
    return problems


# ---- scoring helper (field accuracy) ------------------------------------------------------


def _canon(value: Any) -> Any:
    if isinstance(value, str):
        return " ".join(unicodedata.normalize("NFC", value).casefold().split())
    if isinstance(value, list):
        return sorted(_canon(v) for v in value)
    return value


def score_fields(
    predicted: dict[str, Any] | BaseModel,
    gold: dict[str, Any],
    also_accept: dict[str, list[Any]] | None = None,
    fields: tuple[str, ...] = SCORED_FIELDS,
) -> dict[str, bool]:
    """Per-field exact match after normalisation; ``also_accept`` lists other correct values."""
    if isinstance(predicted, BaseModel):
        predicted = predicted.model_dump()
    also_accept = also_accept or {}
    result: dict[str, bool] = {}
    for name in fields:
        accepted = [gold.get(name), *also_accept.get(name, [])]
        result[name] = _canon(predicted.get(name)) in [_canon(a) for a in accepted]
    return result
