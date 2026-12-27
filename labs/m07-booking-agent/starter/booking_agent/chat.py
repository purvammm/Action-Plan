"""Talk to the booking agent yourself, as one of the fictional customers, with the local model (live).

    python -m booking_agent.chat                        as Arjun Rao (CUS-0002)
    python -m booking_agent.chat --customer CUS-0001    as Kavya Joshi
    python -m booking_agent.chat --fault find_slots:unhelpful

The fake API runs in-process on a fresh store at its fixed clock (Monday 11 January 2027, 10:00 IST). Approval
cards appear in the terminal as a separate prompt: they are the app's UI, so typing "yes" in the chat books
nothing. Each turn's trace is written to out/traces/chat-<session>.jsonl. Type /quit to stop.
"""
from __future__ import annotations

import argparse
import secrets
import sys

from pravah_api import PravahClient, Store, demo_token

from . import config
from .agent import Agent, business_redactor
from .model import OllamaChat
from .recording import Recorder
from .trace import LiveClock, Tracer


def approval_card(turn: int, tool: str, args: dict) -> str:
    """The app's approval card: the customer's decision, read from the terminal, never from the chat."""
    print(f"\n  ┌ Approval card ({tool})\n  │ slot {args.get('slot_id')}, scooter {args.get('vehicle_id')}, "
          f"service {args.get('service_type')}")
    answer = input("  └ Approve this booking? [y/N] ").strip().lower()
    return "approve" if answer in ("y", "yes") else "deny"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--customer", default="CUS-0002", help="a customer id from CUS-0001 to CUS-0035")
    ap.add_argument("--fault", action="append", default=[], help="op:fault, for example find_slots:unhelpful")
    ap.add_argument("--no-content", action="store_true", help="write traces without message content")
    args = ap.parse_args(argv)

    store = Store.memory()
    for spec in args.fault:
        op, _, fault = spec.partition(":")
        store.add_faults([{"op": op, "fault": fault, "times": None}])
    api = PravahClient(store, token=demo_token(args.customer))
    me = api.get_customer()                                  # the app's verified session
    session_id = f"chat-{secrets.token_hex(4)}"
    tracer = Tracer(session_id, LiveClock(), capture_content=not args.no_content, redactor=business_redactor())
    recorder = Recorder(None, OllamaChat(), mode="live")
    agent = Agent(api, recorder, tracer, approve=approval_card)
    session = agent.start(session_id, me["phone"], store.now(),
                          **{"pravah.customer.id": me["customer_id"]})
    path = config.OUT / "traces" / f"{session_id}.jsonl"
    print(f"Signed in as {me['name']} ({me['customer_id']}). Model {config.MODEL} via {config.OLLAMA_HOST}. "
          f"Trace: {path.relative_to(config.LAB)}. /quit to stop.")
    try:
        while True:
            text = input("\nyou> ").strip()
            if text in ("/quit", "/exit"):
                break
            if not text:
                continue
            result = agent.run_turn(session, text)
            print(f"mitra> {result.reply}\n       ({result.steps} model calls, {result.tool_calls} tool calls, "
                  f"{result.input_tokens:,} tokens in, {result.seconds:.0f} s, stop: {result.stop_reason})")
            tracer.write(path)
    except (EOFError, KeyboardInterrupt):
        print()
    agent.finish(session)
    tracer.write(path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
