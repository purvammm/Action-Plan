"""Versioned prompts: templates in prompts/extractor.vN.md with front matter, rendered into chat messages.

The system message is the template with `{field_guide}` replaced by one line per field, generated from the Pydantic
model, so the schema stays the single source of truth. The user turn carries the email as data: computed context
first (received date, calendar), then the sender's headers and the body inside <email> tags.
"""
from __future__ import annotations

import datetime as dt
import json
import re
from dataclasses import dataclass, field

import yaml

from .data import LAB, ServiceRequest

DERIVED_IN_CODE = ("language", "needs_human")      # rules.py sets these, so the prompt does not describe them
DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
MONTHS = ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
_TAG = re.compile(r"<(?=\s*/?\s*email\b)", re.IGNORECASE)   # anything that could open or close our <email> block


@dataclass
class Prompt:
    id: str
    version: int
    template: str
    examples: list[str] = field(default_factory=list)
    calendar: bool = False
    date: str = ""

    @property
    def system(self) -> str:
        return self.template.replace("{field_guide}", field_guide()).strip()


def load(version: str) -> Prompt:
    """Read prompts/extractor.<version>.md (for example version "v3")."""
    path = LAB / "prompts" / f"extractor.{version}.md"
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not m:
        raise ValueError(f"{path.name}: expected YAML front matter between two --- lines")
    meta, body = yaml.safe_load(m.group(1)), m.group(2)
    if "{field_guide}" not in body:                  # fail closed: a prompt without the field guide is a bug
        raise ValueError(f"{path.name}: the template must contain {{field_guide}}")
    return Prompt(id=meta["id"], version=meta["version"], template=body, examples=list(meta.get("examples") or []),
                  calendar=bool(meta.get("calendar")), date=str(meta.get("date", "")))


def field_guide() -> str:
    """One line per field, generated from the Pydantic model: the schema stays the single source of truth."""
    return "\n".join(f"- {name}: {f.description}" for name, f in ServiceRequest.model_fields.items()
                     if name not in DERIVED_IN_CODE)


def _day(d: dt.date) -> str:
    return f"{DAYS[d.weekday()]} {d.day:02d} {MONTHS[d.month - 1]} {d.year}"   # same in every locale


def calendar(received_at: str, days: int = 8) -> str:
    """The next week as dates, because a small model cannot reliably add days to a date.

    calendar("2026-07-06T07:48:00+05:30") returns "Calendar:" and then eight lines, one per day from the received
    date: "Mon 06 Jul 2026 = 2026-07-06 (received)", "Tue 07 Jul 2026 = 2026-07-07 (tomorrow)",
    "Wed 08 Jul 2026 = 2026-07-08 (day after tomorrow)", "Thu 09 Jul 2026 = 2026-07-09", ... up to Mon 13 Jul.
    """
    d0 = dt.datetime.fromisoformat(received_at).date()
    tags = {0: " (received)", 1: " (tomorrow)", 2: " (day after tomorrow)"}
    rows = [f"{_day(d0 + dt.timedelta(days=k))} = {(d0 + dt.timedelta(days=k)).isoformat()}{tags.get(k, '')}"
            for k in range(days)]
    return "Calendar:\n" + "\n".join(rows)


def escape_delimiters(text: str) -> str:
    """Customer text cannot open or close our <email> block: '</email>' becomes '&lt;/email>'.

    Everything else stays byte-identical, so quoted headers such as 'Ravi <ravi@example.in>' keep their brackets.
    """
    return _TAG.sub("&lt;", text)


def _line(text: str) -> str:
    return escape_delimiters(text.replace("\r", " ").replace("\n", " "))


def render_email(email: dict, with_calendar: bool) -> str:
    """The user turn: computed context, then the sender's headers and the body inside <email> tags."""
    head = f"Received: {email['received_at']}"
    if with_calendar:
        head += "\n" + calendar(email["received_at"])
    # The email is untrusted input: it goes in the user turn, after the rules, delimited.
    return (f"{head}\n\nFrom: {_line(email['from'])}\nSubject: {_line(email['subject'])}\n\n"
            f"<email>\n{escape_delimiters(email['body'])}\n</email>")


def messages(prompt: Prompt, email: dict, all_emails: dict, all_labels: dict) -> list[dict]:
    """Worked examples as earlier turns, then the email to extract.

    For each id in prompt.examples, in order: a user turn with render_email(that email, prompt.calendar) and an
    assistant turn with its gold label as JSON, json.dumps(label, ensure_ascii=False), leaving out the fields in
    DERIVED_IN_CODE. The last message is the user turn for `email`. Returns dicts {"role": ..., "content": ...}.
    """
    out: list[dict] = []
    for ex in prompt.examples:
        gold = {k: v for k, v in all_labels[ex]["label"].items() if k not in DERIVED_IN_CODE}
        out += [{"role": "user", "content": render_email(all_emails[ex], prompt.calendar)},
                {"role": "assistant", "content": json.dumps(gold, ensure_ascii=False)}]
    out.append({"role": "user", "content": render_email(email, prompt.calendar)})
    return out
