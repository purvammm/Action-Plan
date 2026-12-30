"""JSON logs: one line per event on standard output, without content, with personal data masked anyway.

Cloud Run turns a single line of JSON on stdout into a structured entry and reads `severity` and `message`. Every
line carries the request ID (also in the `x-request-id` response header), so a customer complaint can be matched to
a trace. Questions, answers and keys are never logged; a masking formatter catches phone numbers, e-mail addresses,
registrations, vehicle IDs and booking IDs that slip into a message or a field anyway (lab 11's patterns).
"""
from __future__ import annotations

import json
import logging
import re
import sys

from . import deps  # noqa: F401  (lab 11 on the path)
from mitra_shield.defences import IDENTIFIERS  # noqa: E402  (lab 11, lesson 11.5's patterns)


def mask(text: str) -> str:
    """Phone numbers keep their last four digits; every other identifier becomes its kind."""
    for kind, rx in IDENTIFIERS.items():
        if kind == "phone":
            text = rx.sub(lambda m: "******" + re.sub(r"\D", "", m.group(0))[-4:], text)
        else:
            text = rx.sub(f"<{kind.upper()}>", text)
    return text


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry = {"severity": record.levelname, "message": mask(record.getMessage())}
        for k, v in getattr(record, "fields", {}).items():
            entry[k] = mask(v) if isinstance(v, str) else v
        return json.dumps(entry, ensure_ascii=False)


log = logging.getLogger("pravah.api")
if not log.handlers:
    _handler = logging.StreamHandler(sys.stdout)
    _handler.setFormatter(JsonFormatter())
    log.addHandler(_handler)
log.setLevel(logging.INFO)
log.propagate = False


def event(message: str, level: int = logging.INFO, **fields) -> None:
    log.log(level, message, extra={"fields": fields})
