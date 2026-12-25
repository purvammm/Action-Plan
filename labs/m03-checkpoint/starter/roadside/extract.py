"""One roadside email in, one validated RoadsideRequest out, or a person. Task 4: write extract_one().

Everything around the loop is given: the Outcome record, the error lines, the repair message, validation with the
received date as context, and the generation settings used for every recording in this checkpoint.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field

from llmkit import LLMRequest, Message  # noqa: F401  (you will need them)
from pydantic import ValidationError

from . import prompt as P
from .rules import apply_rules
from .schema import RoadsideRequest, export_schema  # noqa: F401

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
    """Ask for a RoadsideRequest, validate it, repair at most `max_repairs` times, and route people.

    Start with one user message, P.render(prompt, email). Each attempt sends LLMRequest(system=prompt.system,
    messages=..., json_schema=export_schema(), schema_name="RoadsideRequest", **GEN) and adds the answer's text,
    latency and tokens to the Outcome. By stop reason, as in lab 3: "complete" -> validate(text, email); when it
    fails, append the failed answer as an assistant message and repair_message(error_lines(exc)) as a user message,
    and ask again. "truncated" -> ask again with twice the max_output_tokens, no repair turn. "refused" -> stop.
    A valid record with priority "emergency" is returned with to_person True and reason EMERGENCY. When the attempts
    run out (or after a refusal), return record None, to_person True and a reason a person can read.
    """
    raise NotImplementedError("Task 4: extract_one() in roadside/extract.py (reuse lab 3's repair loop)")
