"""One email in, one validated ServiceRequest out: schema-constrained output, code rules, a repair loop that shows
the model its validation errors, and an `unknown` path that hands the email to a person instead of guessing."""
from __future__ import annotations

import json
from dataclasses import dataclass, field

from llmkit import LLMRequest, Message
from pydantic import ValidationError

from . import prompt as P
from .data import ServiceRequest, export_json_schema
from .rules import apply_rules, detect_language

SCHEMA = export_json_schema()
GEN = {"temperature": 0, "seed": 7, "max_output_tokens": 600, "options": {"num_ctx": 8192}}
MAX_REPAIRS = 2                                   # at most two repair turns, so at most three answers per email


@dataclass
class Extraction:
    id: str
    request: ServiceRequest | None = None
    attempts: int = 0                            # answers requested from the model
    fallback: bool = False                       # True when the unknown path was taken
    errors: list[str] = field(default_factory=list)
    raw: list[str] = field(default_factory=list)
    stops: list[str] = field(default_factory=list)
    latency_ms: float = 0.0
    tokens_in: int = 0
    tokens_out: int = 0


def error_lines(exc: Exception) -> list[str]:
    """Validation errors as short lines the model can act on ('phone: Value error, ...')."""
    if isinstance(exc, ValidationError):
        return [f"{'.'.join(map(str, e['loc'])) or 'object'}: {e['msg']}" for e in exc.errors()]
    return [f"json: {exc}"]


def repair_message(lines: list[str]) -> str:
    """The user turn that follows a failed answer in the repair loop."""
    return "That JSON failed validation:\n- " + "\n- ".join(lines) + "\nReturn the whole corrected JSON object only."


def validate(text: str, email: dict) -> ServiceRequest:
    """Parse, apply the code rules, then validate with the received date as context (relative dates)."""
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("the answer must be one JSON object")
    data = apply_rules(data, email)
    return ServiceRequest.model_validate(data, context={"received_at": email["received_at"]})


def fallback_request(email: dict, reason: str) -> ServiceRequest:
    """The unknown path: nothing guessed, a person decides. Always valid.

    Every free-text field is None, every closed set is unknown (centre, scooter_model, time window), error_codes is
    empty, water_ingress False, issue_category general_enquiry, urgency normal, preferred_date None, language from
    detect_language(email["body"]), needs_human True with human_reason unclear_request, and symptoms_summary says
    that automatic extraction failed and why: f"Automatic extraction failed ({reason}); a service adviser must read
    this email."
    """
    return ServiceRequest(
        customer_name=None, phone=None, email=None, vehicle_id=None, registration=None, scooter_model="unknown",
        booking_id=None, centre="unknown",
        symptoms_summary=f"Automatic extraction failed ({reason}); a service adviser must read this email.",
        error_codes=[], water_ingress=False, issue_category="general_enquiry", urgency="normal", preferred_date=None,
        preferred_time_window="unknown", language=detect_language(email["body"]), needs_human=True,
        human_reason="unclear_request")


def extract_one(client, prompt: P.Prompt, email: dict, all_emails: dict, all_labels: dict,
                max_repairs: int = MAX_REPAIRS) -> Extraction:
    """Ask for a ServiceRequest, validate it, and repair at most `max_repairs` times; then take the unknown path.

    Each attempt sends LLMRequest(system=prompt.system, messages=..., json_schema=SCHEMA,
    schema_name="ServiceRequest", **GEN) and adds the answer's latency and tokens to the Extraction. Then, by the
    answer's stop reason:
    - "complete": validate(text, email). Valid: return. Invalid: append the failed answer as an assistant message
      and repair_message(error_lines(exc)) as a user message, and ask again.
    - "truncated": not a validation failure, so no repair turn: ask again with twice the max_output_tokens.
    - "refused": never repair a refusal; take the unknown path at once.
    - anything else: ask again with the same messages.
    When the attempts run out, the request is fallback_request(email, reason) and fallback is True.
    """
    msgs = [Message(**m) for m in P.messages(prompt, email, all_emails, all_labels)]
    gen = dict(GEN)
    out = Extraction(id=email["id"])
    reason = f"{max_repairs + 1} invalid answers"
    for attempt in range(1, max_repairs + 2):
        res = client.complete(LLMRequest(system=prompt.system, messages=msgs, json_schema=SCHEMA,
                                         schema_name="ServiceRequest", **gen))
        out.attempts = attempt
        out.latency_ms += res.latency_ms
        out.tokens_in += res.usage.input
        out.tokens_out += res.usage.output
        out.raw.append(res.text)
        out.stops.append(res.stop)
        if res.stop == "refused":
            out.errors.append(f"refused: {res.text[:200]}")
            reason = "the model refused"
            break
        if res.stop == "truncated":
            out.errors.append(f"cut off after {res.usage.output} output tokens")
            gen["max_output_tokens"] = 2 * gen["max_output_tokens"]
            continue
        if res.stop != "complete":
            out.errors.append(f"stop reason {res.stop}")
            continue
        try:
            out.request = validate(res.text, email)
            return out
        except (ValidationError, ValueError) as exc:      # json.JSONDecodeError is a ValueError
            lines = error_lines(exc)
            out.errors.append("; ".join(lines))
            msgs = msgs + [Message(role="assistant", content=res.text),
                           Message(role="user", content=repair_message(lines))]
    out.request, out.fallback = fallback_request(email, reason), True
    return out
