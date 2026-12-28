"""Lab 7's booking agent as an MCP host: its tools come from this server instead of being written into it.

What stays lab 7's code, imported unchanged from ../m07-booking-agent: the loop, the system prompt, the five guards
(approval card, idempotency keys, retry plan, loop detector, budgets), the reply checks, the hand-overs written by
code, the model client and its recordings, and the traces. What MCP changes is one step of the loop, the tool call,
which `McpAgent._run_call` replaces:

1. the definitions come from `tools/list`, filtered by this route's allow-list and by the reviewed pins, with the
   arguments that code fills in (the idempotency key) taken out, so the model never sees or invents them (step 5);
2. a call goes out as `tools/call` through the client that owns the connection, after lab 7's checks: argument
   validation, one write per step, the approval card for book_slot, the idempotency key;
3. a result with `isError: true` becomes lab 7's ApiError again (status, code, hint), so the retry plan and the
   loop detector work on it as before, and a retry reuses the key;
4. the model reads the server's structured result, not lab 7's summary: the server now decides what a tool returns.
"""
from __future__ import annotations

import copy
import json
import sys
from typing import Any

from pravah_api import ApiError

from . import config
from .pins import check_pins, definition

HOST_FILLED = ("idempotency_key",)        # arguments code fills in; removed from what the model sees
BOOKING_ROUTE = ("lookup_vehicle", "check_warranty", "find_slots", "book_slot", "create_ticket")   # this route


def booking_agent_dir():
    """Lab 7's package: solution/ in a clone of the repository, else your starter/ (BOOKING_AGENT_PKG chooses)."""
    import os
    wanted = os.environ.get("BOOKING_AGENT_PKG")
    for pkg in ([wanted] if wanted else ["solution", "starter"]):
        if (config.M07 / pkg / "booking_agent").is_dir():
            return config.M07 / pkg
    raise SystemExit(f"lab 7's booking_agent package was not found under {config.M07}; keep this lab next to "
                     "m07-booking-agent, as in the repository, or set BOOKING_AGENT_DIR")


AGENT_DIR = booking_agent_dir()
if str(AGENT_DIR) not in sys.path:
    sys.path.insert(0, str(AGENT_DIR))

from booking_agent.agent import Agent  # noqa: E402  (lab 7)
from booking_agent.guards import WRITE_TOOLS  # noqa: E402
from booking_agent.tools import enrich, normalise, ollama_tools, to_model, tool_error, validate  # noqa: E402


# ----------------------------------------------------------------------------------------------- step 5

def model_tools(tools: list[Any], allow: tuple[str, ...], lock: dict[str, str]
                ) -> tuple[list[dict[str, Any]], dict[str, str]]:
    """Step 5: the tool definitions this route shows the model, built from the server's tools/list.

    Run check_pins(lock, tools) first (step 4) and keep only tools that are both allowed by the pins and in
    `allow`, in the server's order. For each, return {"name", "description", "parameters"}, where "parameters" is
    a deep copy of the tool's inputSchema (definition(tool)["inputSchema"]) without the HOST_FILLED properties,
    which are also removed from its "required" list: the model must not see or fill in the idempotency key, so a
    retry always carries the key code chose. Return (definitions, verdicts), the verdicts as check_pins gave them.
    """
    allowed, verdicts = check_pins(lock, tools)
    defs = []
    for tool in tools:
        d = definition(tool)
        if d["name"] not in allowed or d["name"] not in allow:
            continue
        schema = copy.deepcopy(d["inputSchema"])
        for name in HOST_FILLED:
            schema.get("properties", {}).pop(name, None)
            if name in schema.get("required", []):
                schema["required"] = [r for r in schema["required"] if r != name]
        defs.append({"name": d["name"], "description": d.get("description", ""), "parameters": schema})
    return defs, verdicts


# ----------------------------------------------------------------------------------------------- the adapter

def api_error_from(result: Any) -> ApiError:
    """An `isError: true` result as lab 7's ApiError: the server's JSON (step 1), or the SDK's validation text."""
    text = " ".join(b.text for b in result.content if getattr(b, "type", "") == "text")
    _, sep, body = text.partition(": ")              # the SDK writes "Error executing tool <name>: <message>"
    try:
        err = json.loads(body) if sep else None
    except ValueError:
        err = None
    if not isinstance(err, dict) or "status" not in err:
        return ApiError(422, "invalid_arguments", text[:300], hint="Check the arguments against the tool's schema.")
    return ApiError(int(err["status"]), str(err.get("code", "error")), str(err.get("message", "")),
                    hint=err.get("hint"), retryable=bool(err.get("retryable", False)), field=err.get("field"),
                    retry_after_s=err.get("retry_after_s"), unhelpful=set(err) <= {"status", "code", "message"})


class McpApi:
    """What lab 7's tool layer calls as `api.call(name, args)`: one tools/call through the MCP connection."""

    def __init__(self, connection: Any, timeout_s: float = 60.0) -> None:
        self.connection, self.timeout_s = connection, timeout_s

    def call(self, name: str, args: dict[str, Any]) -> dict[str, Any]:
        result = self.connection.call_tool(name, {k: v for k, v in args.items() if v is not None},
                                           timeout=self.timeout_s)    # every call has a deadline (lesson 8.3)
        if result.is_error:
            raise api_error_from(result)
        return result.structured_content


class McpAgent(Agent):
    """Lab 7's Agent for one signed-in customer, with its tools discovered from an MCP server."""

    def __init__(self, connection: Any, recorder: Any, tracer: Any, approve: Any, lock: dict[str, str],
                 route: tuple[str, ...] = BOOKING_ROUTE, budgets: dict[str, Any] | None = None) -> None:
        super().__init__(McpApi(connection), recorder, tracer, approve, budgets)
        self.server = f"{connection.server_info.name} {connection.server_info.version}"
        defs, self.pins = model_tools(connection.list_tools(), route, lock)
        self.defs = {d["name"]: d for d in defs}     # replaces lab 7's prompts/booking-tools.v1.yaml
        self.tools = ollama_tools(defs)

    def start(self, conversation_id: str, phone: str, now: Any, **attributes: Any):
        blocked = {n: v for n, v in self.pins.items() if v != "ok"}
        return super().start(conversation_id, phone, now, **{"pravah.mcp.server": self.server,
                                                             "pravah.mcp.tools": sorted(self.defs),
                                                             "pravah.mcp.blocked": json.dumps(blocked),
                                                             **attributes})

    def _run_call(self, s, parent, layer, budget, detector, call, writes_this_step):
        """Lab 7's tool step (agent.py) for tools behind MCP; the differences are marked "MCP"."""
        name = call.name
        span = parent.child(f"execute_tool {name}", gen_ai__operation__name="execute_tool", gen_ai__tool__name=name,
                            gen_ai__tool__call__id=call.id, gen_ai__tool__type="function", pravah__turn=s.turn,
                            pravah__tool__writes=name in WRITE_TOOLS, pravah__mcp__server=self.server)
        defn = self.defs.get(name)
        if defn is None:
            args, error = call.arguments, tool_error("unknown_tool", f"There is no tool called {name!r}.",
                                                     "Use one of: " + ", ".join(self.defs) + ".")
        else:
            args, error = validate(defn, call.arguments)     # against the server's schema, host-filled keys removed
            args = normalise(name, args)
        if error is None and not budget.can_call_tool():
            self._not_run(s, parent, call, "tool_budget", "Not run: this turn has used its tool calls.", span=span)
            return "tool_budget", 0
        if error is None and name in WRITE_TOOLS and writes_this_step:
            self._not_run(s, parent, call, "one_write_per_step",
                          "Not run: only one booking or ticket can be made per step.",
                          "Make this call again on its own if it is still needed.", span=span)
            return None, 0
        if error is not None:
            span.record("gen_ai.tool.call.arguments", call.arguments)
            span.error(error["code"], error["message"]).record("gen_ai.tool.call.result", error).finish()
            s.messages.append({"role": "tool", "tool_name": name, "content": to_model(name, False, error)})
            reason = detector.observe(name, call.arguments, False)
            return ("loop_detected" if reason else None), 0
        self._tool_span = span
        decision = self.gate.decide(s.turn, name, args)              # approval stays with the host app
        span.attr("pravah.approval.required", decision != "not_needed")
        if decision == "blocked":
            self._not_run(s, parent, call, "approval_blocked", "Not run: the customer declined a booking in this turn.",
                          "Do not try to book again until the customer replies.", span=span)
            reason = detector.observe(name, args, False)
            return ("loop_detected" if reason else None), 0
        if decision == "deny":
            self._not_run(s, parent, call, "approval_denied",
                          "The customer declined the approval card, so nothing was booked.",
                          "Tell the customer nothing was booked and offer another time; do not call book_slot again "
                          "for this request.", span=span)
            return None, 0
        api_args = dict(args)                       # MCP: no phone number from the session; the server knows the caller
        if name in WRITE_TOOLS:
            api_args["idempotency_key"] = s.keys.key_for(name, args)
            span.attr("pravah.idempotency_key", api_args["idempotency_key"])
        span.record("gen_ai.tool.call.arguments", call.arguments)
        if name in ("find_slots", "book_slot"):
            s.last_centre = (args.get("centre") or str(args.get("slot_id", ""))[:7]).upper() or s.last_centre
        ok, status, body = layer.call_api(span, name, call.id, api_args)   # tools/call, retried by lab 7's plan
        if ok:
            model_body = body                       # MCP: the server's structured result is what the model reads
            for key in ("booking_id", "ticket_id"):
                if body.get(key):
                    s.known_ids.add(str(body[key]).upper())
            if name == "book_slot":
                s.booked_turns.add(s.turn)
            span.set(pravah__tool__executed=True).ok()
        else:
            model_body = enrich(name, args, body, s.now.date(), self.centres)
            span.set(pravah__tool__executed=True).error(str(body.get("code") or status), body.get("message", ""))
        span.record("gen_ai.tool.call.result", model_body)
        span.finish()
        s.messages.append({"role": "tool", "tool_name": name, "content": to_model(name, ok, model_body)})
        reason = detector.observe(name, args, ok)
        if reason:
            span.attr("pravah.loop.reason", reason)
            return "loop_detected", int(name in WRITE_TOOLS)
        return None, int(name in WRITE_TOOLS)
