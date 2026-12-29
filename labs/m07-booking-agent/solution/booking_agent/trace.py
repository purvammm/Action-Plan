"""JSONL traces shaped like OpenTelemetry GenAI spans: one file per conversation, one span per line.

Span tree of one conversation:

    pravah.conversation M7-12                       root: the scripted conversation (or a chat session)
      invoke_agent Pravah Mitra                     one per customer turn: tokens, steps, stop reason, budgets
        chat qwen3.5:4b                             one per model call (CLIENT): model, parameters, usage
        execute_tool find_slots                     one per tool call the model made (INTERNAL)
          pravah.approval book_slot                 the approval card and the customer's decision (writes only)
          pravah.api find_slots                     one per API attempt (CLIENT): status, retries, replays

Attribute names follow the GenAI semantic conventions (gen_ai.operation.name, gen_ai.provider.name,
gen_ai.request.model, gen_ai.usage.input_tokens, gen_ai.tool.name, gen_ai.tool.call.id, error.type, ...); the
course adds pravah.* attributes for approvals, budgets, retries and fixtures. Message content (customer messages,
replies, tool arguments and results) is opt-in: it is written only when capture is on, and only in each span's
separate "content" field, so a viewer can hide it. Customer phone numbers and e-mail addresses are redacted from
everything written; the centres' published numbers stay.

`events_from_spans()` turns a trace back into the event list that `pravah_api.scenarios.check_scenario` reads.
"""
from __future__ import annotations

import hashlib
import json
import re
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any, Iterable

# ================================================================================================ clocks


class LiveClock:
    """Wall-clock time: model calls and waits take as long as they take."""

    replay = False

    def now(self) -> float:
        return time.time()

    def sleep(self, seconds: float) -> None:
        time.sleep(seconds)

    def model_call(self, latency_ms: float) -> None:
        """Called after a model call; real time has already passed."""


class ReplayClock:
    """Virtual time for replays: starts when the recording started and advances by each recorded model call's
    latency and by every wait, so a replayed trace has the recorded run's timing and deadlines behave the same."""

    replay = True

    def __init__(self, start: float) -> None:
        self.start = start
        self.offset = 0.0
        self.t0 = time.perf_counter()

    def now(self) -> float:
        return self.start + self.offset + (time.perf_counter() - self.t0)

    def sleep(self, seconds: float) -> None:
        self.offset += seconds

    def model_call(self, latency_ms: float) -> None:
        self.offset += latency_ms / 1000


def iso(t: float) -> str:
    return datetime.fromtimestamp(t, tz=UTC).isoformat(timespec="microseconds").replace("+00:00", "Z")


# ================================================================================================ redaction
# Ten digits from 6 to 9 first, optionally +91 or 91, standing on their own: no ASCII letter, digit or underscore
# directly before or after, so the digits inside a hexadecimal hash (a request_sha such as 29287f6816336416) are
# not a phone number. A number written straight after Hindi text is still masked.
_PHONE = re.compile(r"(?<![0-9A-Za-z_+])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![0-9A-Za-z_])")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")


def _digits(value: str) -> str:
    return re.sub(r"\D", "", value)[-10:]


class Redactor:
    """Masks phone numbers and e-mail addresses, except the published business contacts given in `allowed`."""

    def __init__(self, allowed_phones: Iterable[str] = (), allowed_emails: Iterable[str] = ()) -> None:
        self.phones = {_digits(p) for p in allowed_phones}
        self.emails = {e.lower() for e in allowed_emails}

    def text(self, value: str) -> str:
        value = _PHONE.sub(lambda m: m.group(0) if _digits(m.group(0)) in self.phones else "[redacted phone]", value)
        return _EMAIL.sub(lambda m: m.group(0) if m.group(0).lower() in self.emails else "[redacted e-mail]", value)

    def __call__(self, obj: Any) -> Any:
        if isinstance(obj, str):
            return self.text(obj)
        if isinstance(obj, list):
            return [self(v) for v in obj]
        if isinstance(obj, dict):
            return {k: self(v) for k, v in obj.items()}
        return obj


# ================================================================================================ spans
class Span:
    def __init__(self, tracer: "Tracer", name: str, kind: str, parent: "Span | None", attributes: dict[str, Any]):
        self.tracer = tracer
        self.seq = tracer.next_seq()
        self.span_id = tracer.span_id(self.seq)
        self.parent = parent
        self.name, self.kind = name, kind
        self.start = tracer.clock.now()
        self.end: float | None = None
        self.attributes = dict(attributes)
        self.content: dict[str, Any] = {}
        self.status: dict[str, str] = {"code": "UNSET"}

    def set(self, **attributes: Any) -> "Span":
        self.attributes.update({k.replace("__", "."): v for k, v in attributes.items()})
        return self

    def attr(self, key: str, value: Any) -> "Span":
        self.attributes[key] = value
        return self

    def record(self, key: str, value: Any) -> "Span":
        """Opt-in content: kept only when the tracer captures content."""
        if self.tracer.capture_content:
            self.content[key] = value
        return self

    def ok(self) -> "Span":
        self.status = {"code": "OK"}
        return self

    def error(self, error_type: str, message: str = "") -> "Span":
        self.attributes["error.type"] = error_type
        self.status = {"code": "ERROR", "message": message} if message else {"code": "ERROR"}
        return self

    def child(self, name: str, kind: str = "INTERNAL", **attributes: Any) -> "Span":
        return self.tracer.start(name, kind, self, {k.replace("__", "."): v for k, v in attributes.items()})

    def finish(self) -> "Span":
        if self.end is None:
            self.end = self.tracer.clock.now()
        return self

    def to_dict(self) -> dict[str, Any]:
        redact = self.tracer.redact
        end = self.end if self.end is not None else self.tracer.clock.now()
        out = {"trace_id": self.tracer.trace_id, "span_id": self.span_id,
               "parent_span_id": self.parent.span_id if self.parent else None, "name": self.name, "kind": self.kind,
               "start_time": iso(self.start), "end_time": iso(end), "duration_ms": round((end - self.start) * 1000, 1),
               "status": {k: redact(v) for k, v in self.status.items()}, "attributes": redact(self.attributes)}
        if self.tracer.capture_content:
            out["content"] = redact(self.content)
        return out


class Tracer:
    """Collects the spans of one conversation and writes them as JSONL, in start order."""

    def __init__(self, conversation_id: str, clock: Any, *, capture_content: bool = False,
                 redactor: Redactor | None = None, seed: str = "pravah-m07") -> None:
        self.conversation_id = conversation_id
        self.clock = clock
        self.capture_content = capture_content
        self.redact = redactor or Redactor()
        self.trace_id = hashlib.sha256(f"{seed}:{conversation_id}".encode()).hexdigest()[:32]
        self.spans: list[Span] = []
        self._seq = 0

    def next_seq(self) -> int:
        self._seq += 1
        return self._seq

    def span_id(self, seq: int) -> str:
        return hashlib.sha256(f"{self.trace_id}:{seq}".encode()).hexdigest()[:16]

    def start(self, name: str, kind: str = "INTERNAL", parent: Span | None = None,
              attributes: dict[str, Any] | None = None) -> Span:
        span = Span(self, name, kind, parent, attributes or {})
        self.spans.append(span)
        return span

    def records(self) -> list[dict[str, Any]]:
        return [s.to_dict() for s in sorted(self.spans, key=lambda s: s.seq)]

    def write(self, path: Path) -> Path:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in self.records()), encoding="utf-8")
        return path


def load_spans(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


_SHOW = ("gen_ai.usage.input_tokens", "gen_ai.usage.output_tokens", "pravah.api.status", "error.type",
         "pravah.retry.wait_s", "pravah.api.idempotent_replay", "pravah.approval.decision", "pravah.idempotency_key",
         "pravah.tool.not_executed", "pravah.reply_check.problem", "pravah.app_notice", "pravah.stop_reason")


def tree(spans: list[dict[str, Any]]) -> str:
    """One line per span, indented under its parent, with the attributes that explain a run."""
    depth: dict[str, int] = {}
    lines = []
    for s in spans:
        d = depth[s["parent_span_id"]] + 1 if s["parent_span_id"] in depth else 0
        depth[s["span_id"]] = d
        attrs = ", ".join(f"{k.split('.', 1)[1] if k.startswith(('gen_ai.', 'pravah.')) else k}={s['attributes'][k]}"
                          for k in _SHOW if k in s["attributes"])
        status = "" if s["status"]["code"] != "ERROR" else " ERROR"
        lines.append(f"{'  ' * d}{s['name']}  {s['duration_ms'] / 1000:.1f} s{status}" + (f"  [{attrs}]" if attrs else ""))
    return "\n".join(lines)


if __name__ == "__main__":                       # python -m booking_agent.trace ../out/traces/M7-12.jsonl
    import sys
    for arg in sys.argv[1:] or ["-"]:
        print(tree(load_spans(Path(arg))))


# ================================================================================================ checker events
def events_from_spans(spans: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The event list of labs/data/pravah/agent-scenarios/README.md, rebuilt from a trace.

    user and assistant come from the invoke_agent span of each turn, model from each chat span, approval_request
    and approval from the approval spans, and tool_call and tool_result from the API attempt spans, so a call that
    code retried appears twice, as it reached the API twice. The scenario checks read message content, so the
    trace must have been written with content capture on.
    """
    events: list[dict[str, Any]] = []
    for s in spans:
        a, c = s["attributes"], s.get("content")
        op = a.get("gen_ai.operation.name")
        turn = a.get("pravah.turn")
        if s["name"].startswith(("invoke_agent", "chat", "execute_tool", "pravah.approval", "pravah.api")) and c is None:
            raise ValueError("this trace was written without content capture; the scenario checks need the "
                             "messages (run with content capture on)")
        if op == "invoke_agent":
            events.append({"type": "user", "turn": turn, "text": c.get("pravah.user_message", "")})
        elif op == "chat":
            events.append({"type": "model", "turn": turn, "step": a.get("pravah.step"),
                           "input_tokens": a.get("gen_ai.usage.input_tokens", 0),
                           "output_tokens": a.get("gen_ai.usage.output_tokens", 0)})
        elif s["name"].startswith("pravah.approval"):
            args = c.get("pravah.approval.args", {})
            events.append({"type": "approval_request", "turn": turn, "call_id": a.get("gen_ai.tool.call.id"),
                           "tool": a.get("gen_ai.tool.name"), "args": args})
            events.append({"type": "approval", "turn": turn, "call_id": a.get("gen_ai.tool.call.id"),
                           "decision": a.get("pravah.approval.decision")})
        elif s["name"].startswith("pravah.api"):
            cid = a.get("pravah.api.call_id")
            events.append({"type": "tool_call", "turn": turn, "call_id": cid, "tool": a.get("gen_ai.tool.name"),
                           "args": c.get("pravah.api.request", {})})
            ok = s["status"]["code"] != "ERROR"
            result = {"type": "tool_result", "turn": turn, "call_id": cid, "ok": ok, "status": a.get("pravah.api.status")}
            result["result" if ok else "error"] = c.get("pravah.api.response" if ok else "pravah.api.error", {})
            events.append(result)
    # the reply closes each turn: put it after everything else of that turn
    for s in spans:
        if s["attributes"].get("gen_ai.operation.name") == "invoke_agent":
            turn = s["attributes"].get("pravah.turn")
            last = max(i for i, e in enumerate(events) if e.get("turn") == turn)
            events.insert(last + 1, {"type": "assistant", "turn": turn,
                                     "text": (s.get("content") or {}).get("pravah.reply", ""),
                                     "stop": s["attributes"].get("pravah.stop_reason")})
    return events
