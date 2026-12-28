"""Task 2: replay the failing calls of a trace against the fake API with structured errors.

    python -m checkpoint.replay                                    the recorded failing M9-27 trace
    python -m checkpoint.replay out/before/M9-30.events.jsonl      any trace in the scenario format

Each distinct failing tool call is sent again through the rehearsal build's own tool function (so its arguments
reach the API exactly as they did that day), but without its wrapper, so the API's answer is shown as the API gave it:
status, error code, message and hint. For a call refused for one argument, the replay then corrects that argument as
the hint suggests and sends it again, until the call works or no hint says what to change: a call can be wrong in
more than one way, and the API reports one field at a time.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

from . import env
from .harness import load_agent
from .testing import FakeWorld, failing_events

from pravah_api import ApiError  # noqa: E402

DMY = re.compile(r"^(\d{2})/(\d{2})/(\d{4})$")
MEANT = re.compile(r"Did you mean ([A-Z]{3}-[A-Z]{3})")


def corrected(args: dict[str, Any], error: ApiError) -> dict[str, Any] | None:
    """The same arguments with the refused one changed as the hint says, or None when it says nothing usable."""
    field, hint = error.field or "", error.hint or ""
    if field == "centre" and MEANT.search(hint):
        return {**args, "centre": MEANT.search(hint).group(1)}
    if field in ("date_from", "date_to") and DMY.match(str(args.get("date", ""))):
        d, m, y = DMY.match(args["date"]).groups()
        return {**args, "date": f"{y}-{m}-{d}"}
    return None


def replay(events: list[dict[str, Any]], customer: str) -> list[dict[str, Any]]:
    agent = load_agent("broken")
    tools = agent.tools.BY_NAME
    seen, out = set(), []
    calls = {e["call_id"]: e for e in events if e["type"] == "tool_call"}
    for e in events:
        if e["type"] != "tool_result" or e["ok"]:
            continue
        call = calls[e["call_id"]]
        sig = (call["tool"], json.dumps(call["args"], sort_keys=True))
        if sig in seen:
            continue
        seen.add(sig)
        number = [c["call_id"] for c in calls.values()].index(e["call_id"]) + 1
        args, steps = dict(call["args"]), []
        while args is not None and len(steps) < 5:
            with FakeWorld(customer):
                try:
                    tools[call["tool"]].func(**args)
                    steps.append({"args": args, "ok": True})
                    break
                except ApiError as err:
                    steps.append({"args": args, "status": err.status, "code": err.code, "message": err.message,
                                  "hint": err.hint, "field": err.field})
                    args = corrected(args, err)
        out.append({"call": number, "tool": call["tool"], "args": call["args"],
                    "repeated": sum(1 for c in calls.values() if (c["tool"], json.dumps(c["args"], sort_keys=True)) == sig),
                    "as_the_model_saw_it": e.get("error"), "replay": steps})
    return out


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("trace", nargs="?", type=Path, default=env.FAILING / "M9-27.events.jsonl")
    ap.add_argument("--customer", default="CUS-0003", help="whose token the calls use (Farhan Ali in M9-27)")
    a = ap.parse_args(argv)
    events = failing_events(a.trace)
    rows = replay(events, a.customer)
    print(f"{a.trace.name}: {len(rows)} distinct failing tool calls, replayed against the fake API with structured "
          f"errors as {a.customer}")
    for r in rows:
        print(f"\ntool call {r['call']}: {r['tool']}({', '.join(f'{k}={v!r}' for k, v in r['args'].items())}), "
              f"made {r['repeated']} times")
        print(f"  the model read:  {r['as_the_model_saw_it']}")
        for s in r["replay"]:
            shown = ", ".join(f"{k}={v!r}" for k, v in s["args"].items())
            if s.get("ok"):
                print(f"  the API, for ({shown}): OK")
            else:
                print(f"  the API, for ({shown}): {s['status']} {s['code']}: {s['message']}")
                print(f"      hint: {s['hint']}")
    (env.OUT / "replay.json").parent.mkdir(parents=True, exist_ok=True)
    (env.OUT / "replay.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\nwritten to out/replay.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
