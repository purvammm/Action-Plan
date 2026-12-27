"""The deterministic code around the model: what must never depend on what the model says (lessons 7.2 and 7.3).

Five steps, each a small class or function that the loop in agent.py calls:

1. `ApprovalGate.decide`   consent for a booking comes from the app's approval card, never from the chat
2. `IdempotencyKeys.key_for` one key per approved action, reused on every retry of that action
3. `retry_plan`             which failed API calls code retries, and after how long
4. `LoopDetector.observe`   stop calling tools when a turn goes round in circles
5. `TurnBudget.exhausted`   step, token and time budgets for one customer turn

None of them calls the model or the API, so each one is unit-tested on its own (tests/test_stepN_*.py).
"""
from __future__ import annotations

import json
from typing import Any, Callable

from . import config

# Writes that need the customer's consent. The fake API also has cancel_booking, which this agent does not offer.
APPROVAL_REQUIRED = frozenset({"book_slot"})
WRITE_TOOLS = frozenset({"book_slot", "create_ticket"})


def canonical_args(args: dict[str, Any]) -> str:
    """Arguments as sorted-key JSON, so that the same call always has the same fingerprint."""
    return json.dumps(args, sort_keys=True, ensure_ascii=False, separators=(",", ":"))


# ------------------------------------------------------------------------------------------------ step 1
class ApprovalGate:
    """Step 1: every call of a tool in APPROVAL_REQUIRED waits for the customer's decision on the app's card.

    `approve(turn, tool, args)` is the app: it shows the approval card and returns the customer's decision. In the
    scripted conversations it is `pravah_api.scenarios.ApprovalScript.decide`; in `chat.py` it is a prompt in the
    terminal that is separate from the chat. Text the customer types in the chat is never an approval.
    """

    def __init__(self, approve: Callable[[int, str, dict[str, Any]], str]) -> None:
        self.approve = approve
        self.declined_turns: set[int] = set()

    def decide(self, turn: int, tool: str, args: dict[str, Any]) -> str:
        """Return "not_needed", "approve", "deny" or "blocked" for one tool call in customer turn `turn`.

        - "not_needed" for a tool that is not in APPROVAL_REQUIRED (reads, and create_ticket);
        - "blocked", without asking the customer again, once they have declined a booking earlier in the same
          turn: wait for their next message before showing another card;
        - otherwise ask `self.approve` and return "approve" only when it answered exactly "approve". Anything else
          (a typo, None, "yes") is a denial: fail closed. Remember a denial for the rest of the turn.
        """
        # Step 1: return 'not_needed' for a tool outside APPROVAL_REQUIRED and 'blocked' when `turn` is in
        #   self.declined_turns; otherwise call self.approve(turn, tool, dict(args)), treat anything but exactly
        #   'approve' as 'deny', and add the turn to self.declined_turns after a denial.
        raise NotImplementedError("Step 1: ApprovalGate.decide() in guards.py")


# ------------------------------------------------------------------------------------------------ step 2
class IdempotencyKeys:
    """Step 2: one idempotency key per approved action, created by code and never shown to the model."""

    def __init__(self, conversation_id: str) -> None:
        self.prefix = "".join(ch for ch in conversation_id if ch.isalnum() or ch in "-_")[:40] or "session"
        self.keys: dict[tuple[str, ...], str] = {}

    @staticmethod
    def action(tool: str, args: dict[str, Any]) -> tuple[str, ...]:
        """What makes two calls the same action. For book_slot: the slot, the scooter and the service type, compared
        without case and spaces (the API normalises them the same way). For any other write: all its arguments."""
        def norm(value: Any) -> str:
            return "".join(str(value or "").split()).upper()
        if tool == "book_slot":
            return (tool, norm(args.get("slot_id")), norm(args.get("vehicle_id")), norm(args.get("service_type")))
        return (tool, canonical_args({k: v for k, v in args.items() if k != "idempotency_key"}))

    def key_for(self, tool: str, args: dict[str, Any]) -> str:
        """The key for this action: the same action always gets the same key, a new action a new one.

        Keys look like `apv-M7-13-001` (the conversation and a counter of actions in it): 8 to 128 letters, digits,
        hyphens, dots, colons or underscores, as the API requires. A retry after a timeout sends the same key, so
        the API answers with the first booking instead of writing a second one.
        """
        # Step 2: act = self.action(tool, args); the first time you see `act`, store
        #   f'apv-{self.prefix}-{n:03d}' in self.keys, with n counting the actions of this conversation from 1;
        #   return self.keys[act].
        raise NotImplementedError("Step 2: IdempotencyKeys.key_for() in guards.py")


# ------------------------------------------------------------------------------------------------ step 3
def retry_plan(status: int | None, error: dict[str, Any], attempt: int) -> float | None:
    """Step 3: seconds to wait before retrying a failed API call, or None to give the error to the model.

    `attempt` is the number of the attempt that just failed (1 for the first). Retry each call at most once:
    - 429 (rate limited): wait `retry_after_s` from the error, at most config.MAX_RETRY_WAIT_S, default 1 second;
    - 500 and 504 (server error, timeout): wait 1 second. A 504 after a write is safe to retry only because the
      retry carries the same idempotency key (step 2);
    - anything else, never: a 4xx gets the same answer again, and after a 401 or 403 other identifiers are not
      the fix.
    """
    # Step 3: None from the second attempt on; for 429, error.get('retry_after_s') (1.0 when it is missing)
    #   limited to 0 to config.MAX_RETRY_WAIT_S; 1.0 for 500 and 504; None for every other status.
    raise NotImplementedError("Step 3: retry_plan() in guards.py")


# ------------------------------------------------------------------------------------------------ step 4
class LoopDetector:
    """Step 4: cheap fingerprints that stop a turn before the step budget does (lesson 7.2)."""

    def __init__(self, max_failures_per_tool: int = config.MAX_FAILURES_PER_TOOL) -> None:
        self.max_failures = max_failures_per_tool
        self.failed: set[tuple[str, str]] = set()
        self.failures: dict[str, int] = {}

    def observe(self, tool: str, args: dict[str, Any], ok: bool) -> str | None:
        """Record one finished tool call (after any retries by code) and return why to stop, or None.

        - "repeated_failing_call": this tool already failed this turn with the same arguments (compare
          `canonical_args`); nothing has changed, so the result will not change either;
        - "tool_keeps_failing": this tool has now failed `max_failures` times this turn, whatever the arguments
          (models vary a date and try again).
        Successful calls return None and change nothing.
        """
        # Step 4: return None when ok. Otherwise build (tool, canonical_args(args)), note whether self.failed
        #   already holds it, add it, and count the failure in self.failures[tool]; a repeat is
        #   'repeated_failing_call', reaching self.max_failures is 'tool_keeps_failing', anything else None.
        raise NotImplementedError("Step 4: LoopDetector.observe() in guards.py")


# ------------------------------------------------------------------------------------------------ step 5
class TurnBudget:
    """Step 5: the budgets of one customer turn. Code checks them before every model call and every tool call."""

    def __init__(self, now: Callable[[], float], max_steps: int = config.MAX_STEPS,
                 max_tokens: int = config.MAX_TOKENS, deadline_s: float = config.DEADLINE_S,
                 max_tool_calls: int = config.MAX_TOOL_CALLS) -> None:
        self.now = now
        self.started = now()
        self.max_steps, self.max_tokens, self.deadline_s, self.max_tool_calls = (max_steps, max_tokens, deadline_s,
                                                                                 max_tool_calls)
        self.steps = 0
        self.tokens = 0
        self.tool_calls = 0

    def add_model_call(self, input_tokens: int, output_tokens: int) -> None:
        self.steps += 1
        self.tokens += int(input_tokens) + int(output_tokens)

    def add_tool_call(self) -> None:
        self.tool_calls += 1

    def can_call_tool(self) -> bool:
        """True while this turn has made fewer than `max_tool_calls` API calls (retries count)."""
        # Step 5: compare self.tool_calls with self.max_tool_calls.
        raise NotImplementedError("Step 5: TurnBudget.can_call_tool() in guards.py")

    def exhausted(self) -> str | None:
        """Before each model call: why the turn must stop now, or None.

        "step_budget" when `steps` has reached `max_steps`, then "token_budget" when `tokens` has reached
        `max_tokens`, then "deadline" when `now() - started` has reached `deadline_s`; check them in that order.
        """
        # Step 5: compare self.steps with self.max_steps, then self.tokens with self.max_tokens, then self.now()
        #   - self.started with self.deadline_s, and return the reason of the first budget that is used up.
        raise NotImplementedError("Step 5: TurnBudget.exhausted() in guards.py")
