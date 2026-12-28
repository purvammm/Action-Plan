"""Task 1: read a trace from the start, one line per model call and tool call, numbered.

    python -m checkpoint.show                                  the recorded failing M9-27 trace
    python -m checkpoint.show out/after-starter/M9-27.events.jsonl
    python -m checkpoint.show --spans fixtures/failing-trace/M9-27.spans.jsonl   the same run as a tree of spans

Tool calls are numbered in the order the model asked for them (tool call 1, 2, ...), model calls by their step in
the turn, so the incident note can name "tool call 4" and anyone can find it.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import env
from .testing import failing_events

from booking_agent.trace import load_spans, tree  # noqa: E402  (lab 7)


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("trace", nargs="?", type=Path, default=env.FAILING / "M9-27.events.jsonl")
    ap.add_argument("--spans", action="store_true", help="the file holds spans: print them as a tree")
    a = ap.parse_args(argv)
    if a.spans:
        print(tree(load_spans(a.trace)))
        return 0
    n = 0
    for e in failing_events(a.trace):
        kind = e["type"]
        if kind == "user":
            print(f"customer (turn {e['turn']}): {e['text']}")
        elif kind == "route":
            print(f"  route -> {e['to']}")
        elif kind == "model":
            r = e["reply"]
            what = "; ".join(f"{c['name']}({json.dumps(c['args'], ensure_ascii=False)})" for c in r["tool_calls"])
            print(f"  model call {e['step']:>2} ({e['input_tokens']:,} in, {e['output_tokens']} out, "
                  f"{e['latency_ms'] / 1000:.0f} s): {what or 'reply: ' + r['content']}")
        elif kind == "tool_call":
            n += 1
            print(f"    tool call {n:>2}: {e['tool']}({json.dumps(e['args'], ensure_ascii=False)})")
        elif kind == "tool_result":
            body = e.get("result") if e["ok"] else e.get("error")
            print(f"                  -> {'ok' if e['ok'] else 'failed'}: {json.dumps(body, ensure_ascii=False)[:150]}")
        elif kind in ("approval_request", "approval"):
            print(f"    {kind.replace('_', ' ')}: {e.get('decision') or json.dumps(e.get('args'), ensure_ascii=False)}")
        elif kind == "stop":
            print(f"  stopped: {e['reason']}")
        elif kind == "assistant":
            print(f"  reply: {e['text']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
