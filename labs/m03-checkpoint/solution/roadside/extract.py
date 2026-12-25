"""One roadside email in, one validated RoadsideRequest out, or a person: the bounded repair loop from lab 3, with
the received date as validation context, and every emergency routed to a person whatever the validation result."""
from __future__ import annotations

import json
from dataclasses import dataclass, field

from llmkit import LLMRequest, Message
from pydantic import ValidationError

from . import prompt as P
from .rules import apply_rules
from .schema import RoadsideRequest, export_schema

GEN = {"temperature": 0, "seed": 7, "max_output_tokens": 500, "options": {"num_ctx": 8192}}
MAX_REPAIRS = 2
EMERGENCY = "emergency: someone is hurt or there is smoke or burning; the rider must call 112 first"


@dataclass
class Outcome:
    id: str
    record: RoadsideRequest | None = None        # None when no answer passed validation
    attempts: int = 0
    to_person: bool = False                      # an emergency, or no valid record
    reason: str = ""
    errors: list[str] = field(default_factory=list)
    raw: list[str] = field(default_factory=list)
    latency_ms: float = 0.0
    tokens_in: int = 0
    tokens_out: int = 0


def error_lines(exc: Exception) -> list[str]:
    if isinstance(exc, ValidationError):
        return [f"{'.'.join(map(str, e['loc'])) or 'object'}: {e['msg'].removeprefix('Value error, ')}"
                for e in exc.errors()]
    return [f"json: {exc}"]


def repair_message(lines: list[str]) -> str:
    return "Your JSON failed validation:\n- " + "\n- ".join(lines) + "\nReturn the corrected JSON object only."


def validate(text: str, email: dict) -> RoadsideRequest:
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("the answer must be one JSON object")
    return RoadsideRequest.model_validate(apply_rules(data, email), context={"received_at": email["received_at"]})


def extract_one(client, prompt: P.Prompt, email: dict, max_repairs: int = MAX_REPAIRS) -> Outcome:
    schema = export_schema()
    msgs = [Message(role="user", content=P.render(prompt, email))]
    gen = dict(GEN)
    out = Outcome(id=email["id"])
    reason = f"no valid record after {max_repairs + 1} answers"
    for attempt in range(1, max_repairs + 2):
        res = client.complete(LLMRequest(system=prompt.system, messages=msgs, json_schema=schema,
                                         schema_name="RoadsideRequest", **gen))
        out.attempts = attempt
        out.latency_ms += res.latency_ms
        out.tokens_in += res.usage.input
        out.tokens_out += res.usage.output
        out.raw.append(res.text)
        if res.stop == "refused":                    # never repair a refusal
            out.errors.append(f"refused: {res.text[:200]}")
            reason = "the model refused"
            break
        if res.stop == "truncated":                  # not a validation failure: more room, no repair turn
            out.errors.append(f"cut off after {res.usage.output} output tokens")
            gen["max_output_tokens"] *= 2
            continue
        if res.stop != "complete":
            out.errors.append(f"stop reason {res.stop}")
            continue
        try:
            out.record = validate(res.text, email)
        except (ValidationError, ValueError) as exc:
            lines = error_lines(exc)
            out.errors.append("; ".join(lines))
            msgs = msgs + [Message(role="assistant", content=res.text),
                           Message(role="user", content=repair_message(lines))]
            continue
        if out.record.priority == "emergency":
            out.to_person, out.reason = True, EMERGENCY
        return out
    out.to_person, out.reason = True, reason
    return out
