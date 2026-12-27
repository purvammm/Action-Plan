"""The tool layer: what stands between a tool call the model wrote and the Pravah API.

For every call it validates the arguments against the tool's schema, normalises harmless formatting, fills in what
code already knows (the customer's phone number for "list my scooters", the idempotency key), runs the call with the
signed-in customer's own token and the retry plan (guards step 3), and turns the API's answer into what the model
reads: a short summary with IDs exactly as the API wrote them, or a structured error with a hint the model can act
on. The full API result goes to the trace, the summary to the model (lesson 7.3).
"""
from __future__ import annotations

import json
import re
from datetime import date, timedelta
from typing import Any

import yaml
from pravah_api import ApiError

from . import config
from .guards import retry_plan

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
_REGISTRATION = re.compile(r"^[A-Z]{2}\d{2}[A-Z]{1,3}\d{4}$")
_TYPES = {"string": str, "array": list, "integer": int, "object": dict, "boolean": bool}


# ================================================================================================ prompt files
def load_prompt(name: str) -> tuple[dict[str, Any], str]:
    """A versioned prompt file from prompts/: (front matter, text). Markdown files have YAML front matter."""
    path = config.PROMPTS / (name + (".md" if (config.PROMPTS / f"{name}.md").exists() else ".yaml"))
    raw = path.read_text(encoding="utf-8")
    if path.suffix == ".md":
        _, front, body = raw.split("---\n", 2)
        return yaml.safe_load(front), body.strip()
    data = yaml.safe_load(raw)
    return {k: v for k, v in data.items() if k != "tools"}, raw.strip()


def tool_definitions(name: str = config.TOOLS_PROMPT) -> list[dict[str, Any]]:
    """The tools as defined in prompts/<name>.yaml, in order."""
    path = config.PROMPTS / f"{name}.yaml"
    return yaml.safe_load(path.read_text(encoding="utf-8"))["tools"]


def ollama_tools(defs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The definitions in the shape Ollama's /api/chat expects (the same as Chat Completions)."""
    return [{"type": "function", "function": {"name": d["name"], "description": d["description"],
                                              "parameters": d["parameters"]}} for d in defs]


# ================================================================================================ dates
def long_day(day: date, year: bool = False) -> str:
    """Monday 18 January (2027): the house style for dates the customer reads."""
    return f"{WEEKDAYS[day.weekday()]} {day.day} {MONTHS[day.month - 1]}" + (f" {day.year}" if year else "")


def long_date(value: Any) -> Any:
    """2030-03-17 -> 17 March 2030; 2027-01-10T19:40:00+05:30 -> 10 January 2027 19:40; anything else unchanged."""
    d = _day(value)
    if d is None:
        return value
    text = f"{d.day} {MONTHS[d.month - 1]} {d.year}"
    time = str(value)[11:16]
    return f"{text} {time}" if len(str(value)) > 10 and time else text


def _day(value: Any) -> date | None:
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


# ================================================================================================ validation
def tool_error(code: str, message: str, hint: str | None = None, field: str | None = None, status: int = 422
               ) -> dict[str, Any]:
    err = {"status": status, "code": code, "message": message}
    if hint:
        err["hint"] = hint
    if field:
        err["field"] = field
    return err


def validate(defn: dict[str, Any], args: Any) -> tuple[dict[str, Any], dict[str, Any] | None]:
    """Check the model's arguments against the tool's JSON Schema subset; return (clean args, error or None).

    Ollama does not constrain arguments to the schema, so this is the only schema check there is. Empty optional
    strings are dropped, strings are stripped, and the first problem is returned as a structured error.
    """
    schema = defn["parameters"]
    props = schema.get("properties", {})
    if not isinstance(args, dict):
        return {}, tool_error("invalid_arguments", "The arguments must be a JSON object.")
    clean: dict[str, Any] = {}
    for key, value in args.items():
        if key not in props:
            return {}, tool_error("unknown_argument", f"{defn['name']} has no argument {key!r}.", field=key,
                                  hint="Use only: " + ", ".join(props) + ".")
        if value is None or (isinstance(value, str) and not value.strip()) or value == []:
            continue
        spec = props[key]
        want = _TYPES.get(spec.get("type", "string"), str)
        if want is int and isinstance(value, str) and value.strip().isdigit():
            value = int(value)
        if not isinstance(value, want) or (want is int and isinstance(value, bool)):
            return {}, tool_error("invalid_argument", f"{key} must be a {spec.get('type')}.", field=key)
        if isinstance(value, str):
            value = value.strip()
        if "enum" in spec and value not in spec["enum"]:
            return {}, tool_error("invalid_argument", f"{key} must be one of: {', '.join(spec['enum'])}.", field=key)
        if want is list:
            value = [str(v).strip() for v in value if str(v).strip()]
        clean[key] = value
    missing = [k for k in schema.get("required", []) if k not in clean]
    if missing:
        return {}, tool_error("missing_argument", f"{defn['name']} needs {', '.join(missing)}.", field=missing[0])
    return clean, None


def normalise(name: str, args: dict[str, Any]) -> dict[str, Any]:
    """Harmless formatting fixes that never change meaning: case and spaces in IDs and codes."""
    out = dict(args)
    for key in ("vehicle_id", "registration", "slot_id"):
        if key in out:
            out[key] = re.sub(r"[\s]", "", str(out[key])).upper()
    if "error_codes" in out:
        out["error_codes"] = [c.upper().replace(" ", "") for c in out["error_codes"]]
    return out


# ================================================================================================ summaries
def summarise(name: str, result: dict[str, Any]) -> dict[str, Any]:
    """What the model reads from a successful call: the fields that decide the next step, IDs unchanged."""
    if name == "lookup_vehicle":
        vehicles = []
        for v in result.get("vehicles", []):
            due = v.get("next_service_due") or {}
            open_codes = [{"code": e["code"], "title": e.get("title"), "since": long_date(e.get("first_seen")),
                           "reported_to_pravah": bool(e.get("reported_at"))}
                          for e in v.get("diagnostic_events", []) if e.get("status") == "open"]
            vehicles.append({"vehicle_id": v["vehicle_id"], "registration": v["registration"],
                             "model": v.get("model_name"), "odometer_km": v.get("odometer_km"),
                             "service_due": {"date": long_date(due.get("date")), "status": due.get("status")} if due
                             else None,
                             "open_error_codes": open_codes, "notices": v.get("notices", [])})
        return {"count": result.get("count", len(vehicles)), "vehicles": vehicles}
    if name == "check_warranty":
        cover = result.get("cover") or {}
        return {"vehicle_id": result.get("vehicle_id"), "component": result.get("component"),
                "status": str(result.get("status") or "").replace("_", " "), "summary": result.get("summary"),
                "cover": {"term": cover.get("term"), "end_date": long_date(cover.get("end_date")),
                          "km_limit": cover.get("km_limit"), "odometer_km": cover.get("odometer_km"),
                          "active": cover.get("active")},
                "conditions": [{"text": c.get("text"), "met": c.get("met"), "detail": c.get("detail")}
                               for c in result.get("conditions", [])],
                "reasons": result.get("reasons", []), "next_steps": result.get("next_steps", []),
                "policy": "warranty policy version 2, effective 1 April 2026"}
    if name == "find_slots":
        def slot(s: dict[str, Any]) -> dict[str, Any]:
            d = _day(s.get("date"))
            entry = {"slot_id": s["slot_id"], "day": long_day(d) if d else s.get("date"), "time": s.get("time")}
            if s.get("centre_name") and s.get("centre") != result.get("centre"):
                entry["centre"] = s["centre_name"]
            return entry
        out = {"centre": f"{result.get('centre')} {result.get('centre_name')}", "service": result.get("service"),
               "service_type": result.get("service_type"), "estimate_inr": result.get("estimate_inr"),
               "searched": searched(result.get("date_from"), result.get("date_to")),
               "time_window": result.get("time_window"),
               "free_slots": [slot(s) for s in result.get("slots", [])[:6]],
               "total_free_slots": result.get("total_free_slots")}
        if result.get("total_free_slots", 0) > 6:
            out["note"] = f"first 6 of {result['total_free_slots']} free slots"
        closed = [f"{long_day(d)}: {c.get('reason')}" for c in result.get("closed_days", []) if (d := _day(c["date"]))]
        if closed:
            out["closed"] = closed
        if result.get("notes"):
            out["notes"] = result["notes"]
        if result.get("alternatives"):
            out["alternatives"] = [{**slot(a), "centre": a.get("centre_name"), "why": a.get("why")}
                                   for a in result["alternatives"]]
        return out
    if name == "book_slot":
        d = _day(result.get("date"))
        return {"booking_id": result.get("booking_id"), "status": result.get("status"),
                "centre": result.get("centre_name"), "day": long_day(d, year=True) if d else result.get("date"),
                "time": result.get("time"), "service": result.get("service"),
                "estimate_inr": result.get("estimate_inr"), "ready_by": result.get("ready_by"),
                "free_cancellation_until": str(result.get("cancellable_until", ""))[11:16] + " on the day",
                "warnings": result.get("warnings", [])}
    if name == "create_ticket":
        out = {"ticket_id": result.get("ticket_id"), "category": result.get("category"),
               "urgency": result.get("urgency"), "queue": result.get("queue"), "next_steps": result.get("next_steps", [])}
        if result.get("e17_report"):
            rep = result["e17_report"]
            out["e17_reported"] = {"within_48_hours": rep.get("within_48_hours"),
                                   "hours_after_first_seen": rep.get("hours_after_first_seen")}
        if result.get("changes"):
            out["changes"] = result["changes"]
        return out
    return result


def searched(date_from: Any, date_to: Any) -> str:
    a, b = _day(date_from), _day(date_to)
    if not (a and b):
        return f"{date_from} to {date_to}"
    return long_day(a) if a == b else f"{long_day(a)} to {long_day(b)}"


def enrich(name: str, args: dict[str, Any], error: dict[str, Any], today: date,
           centres: dict[str, dict[str, Any]] | None = None) -> dict[str, Any]:
    """Add facts computed in code to an API error, so the model does not have to work them out (lesson 7.3)."""
    err = dict(error)
    code = err.get("code")
    if set(err) <= {"status", "code", "message", "attempts"}:          # a vague error: no hint, no field
        centre = (centres or {}).get(str(args.get("centre") or str(args.get("slot_id", ""))[:7]).upper())
        contact = (f"give them the {centre['name']} centre's number, {centre['phone']}, " if centre else "")
        err["hint"] = ("The booking system gave no reason, so changing the arguments will not help. Do not tell the "
                       "customer that nothing is free: say that the search is not working right now, " + contact
                       + "and offer to raise a ticket so that a service adviser calls them back.")
        return err
    if code == "beyond_booking_horizon":
        asked = _day(args["date_from"]) if args.get("date_from") else None
        sid = str(args.get("slot_id", ""))
        if asked is None and re.match(r"^[A-Z]{3}-[A-Z]{3}-\d{8}-\d{4}$", sid):   # PNQ-BNR-20270116-0930
            asked = _day(f"{sid[8:12]}-{sid[12:14]}-{sid[14:16]}")
        if asked:
            opens = asked - timedelta(days=14)
            err["hint"] = (f"Tell the customer that booking for {long_day(asked)} opens on {long_day(opens, year=True)}. "
                           + err.get("hint", ""))
    elif code == "invalid_vehicle_id" and _REGISTRATION.match(str(args.get("vehicle_id", ""))):
        err["hint"] = (f"{args['vehicle_id']} is a registration number, not a vehicle_id: call lookup_vehicle with "
                       f"registration={args['vehicle_id']} first.")
    elif code == "forbidden" and name in ("lookup_vehicle", "check_warranty", "book_slot", "create_ticket"):
        err["hint"] = ("This scooter is registered to another customer's account. Tell the customer that its owner "
                       "has to book or ask from their own account; do not try other identifiers.")
    return err


def to_model(name: str, ok: bool, body: dict[str, Any]) -> str:
    """The tool message content: compact JSON, capped in size (tool output is untrusted input, lesson 7.1)."""
    payload = {"ok": True, "result": body} if ok else {"ok": False, "error": body}
    return json.dumps(payload, ensure_ascii=False, separators=(", ", ": "))[:2500]


# ================================================================================================ API calls
class ToolLayer:
    """Runs validated calls for one signed-in customer, with retries by code and one span per API attempt."""

    def __init__(self, api: Any, session: Any, clock: Any, budget: Any) -> None:
        self.api, self.session, self.clock, self.budget = api, session, clock, budget

    def api_arguments(self, name: str, args: dict[str, Any]) -> dict[str, Any]:
        """Arguments the API gets: the model's, plus what code knows. The model never sees the phone number."""
        out = dict(args)
        if name == "lookup_vehicle" and not (out.get("vehicle_id") or out.get("registration")):
            out["phone"] = self.session.phone              # "list my scooters": from the verified session
        return out

    def call_api(self, span: Any, name: str, call_id: str, api_args: dict[str, Any]
                 ) -> tuple[bool, int | None, dict[str, Any]]:
        """Call the API, retrying as `retry_plan` says while the turn's tool-call budget lasts.

        Returns (ok, status, result or error). Each attempt is a child span with its own call ID (`c3`, then
        `c3.r1`), so the trace and the scenario checker see every request that reached the API.
        """
        attempt = 0
        while True:
            attempt += 1
            attempt_id = call_id if attempt == 1 else f"{call_id}.r{attempt - 1}"
            s = span.child(f"pravah.api {name}", "CLIENT", gen_ai__tool__name=name, pravah__api__call_id=attempt_id,
                           pravah__api__attempt=attempt, pravah__turn=self.session.turn)
            s.record("pravah.api.request", api_args)
            self.budget.add_tool_call()
            try:
                result = self.api.call(name, api_args)
                status = 201 if name in ("book_slot", "create_ticket") and result.get("idempotent_replay") is False else 200
                s.attr("pravah.api.status", status).ok()
                if result.get("idempotent_replay"):
                    s.attr("pravah.api.idempotent_replay", True)
                s.record("pravah.api.response", result)
                s.finish()
                return True, status, result
            except ApiError as exc:
                error = exc.to_dict()["error"]
                s.attr("pravah.api.status", exc.status).error(exc.code, exc.message)
                s.record("pravah.api.error", error)
                wait = retry_plan(exc.status, error, attempt)
                if wait is not None and self.budget.can_call_tool():
                    s.attr("pravah.retry.wait_s", wait)
                    s.finish()
                    self.clock.sleep(wait)
                    continue
                s.finish()
                if attempt > 1:
                    error = {**error, "attempts": attempt,
                             "hint": "It failed again after a retry: tell the customer, and offer to raise a ticket."}
                return False, exc.status, error
