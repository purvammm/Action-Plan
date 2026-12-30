"""Your cost gate for prompt changes (task 5). CHG-2027-0107 shipped as a "copy change" with no gate at all.

`python -m checkpoint.costgate --pkg starter` builds two profiles and calls `decide()`: the baseline (v12 as it ran
in production) and a candidate (v13 as it ran, or your v14 projected from the replay). A profile is:

    {"name", "cost_per_conversation": USD, "cached_share": 0..1, "prefix_hashes": int, "calls": int,
     "input_tokens_per_conversation", "output_tokens_per_conversation", "max_output_tokens": int | None, "basis"}

Task: return one result per rule, {"rule", "ok", "detail"}, so that a change fails when its cost per conversation
rises beyond a margin you choose or its prompt prefix is not stable (more than one prefix hash in the replay, or
little read from the cache). The grader checks that v13 fails, your v14 and v12 pass, and that a candidate with
doubled outputs or a per-call timestamp fails.
"""
from __future__ import annotations


def decide(baseline: dict, candidate: dict) -> list[dict]:
    return [{"rule": "no rules yet", "ok": True, "detail": "every change passes, as it did on 8 January"}]


def passed(results: list[dict]) -> bool:
    return all(r["ok"] for r in results)
