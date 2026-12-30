"""The cost gate for prompt changes: CHG-2027-0107 shipped as a "copy change" and tripled cost per conversation.

`python -m checkpoint.costgate --pkg solution` builds the profiles and calls `decide()`; it runs next to lab 10's
quality gate on every pull request that touches a prompt or its request parameters, and nothing is exempt as a
"copy change". A profile is one prompt version's cost shape:

    {"name": "v14", "cost_per_conversation": USD, "cached_share": 0..1, "prefix_hashes": int,
     "calls": int, "input_tokens_per_conversation": float, "output_tokens_per_conversation": float,
     "max_output_tokens": int | None, "basis": "how the numbers were made"}

The baseline is the version in production, measured (metrics-hourly.jsonl); the candidate is projected from a replay
of recorded chat inputs through its prompt (prefix hashes and cache reads) and the eval run's output tokens.
"""
from __future__ import annotations

MAX_COST_RATIO = 1.15          # a prompt change may raise cost per conversation by at most 15%
MIN_CACHED_SHARE = 0.50        # the replay must read at least half of its input tokens from the cache
MAX_PREFIX_HASHES = 1          # every replayed call starts with the same system prompt (one day's traffic)
MAX_OUTPUT_CAP = 400           # max_output_tokens must be set, and below v13's typical 330 to 560-token answers


def decide(baseline: dict, candidate: dict) -> list[dict]:
    """One result per rule: {"rule", "ok", "detail"}. The change ships only if every rule holds."""
    ratio = candidate["cost_per_conversation"] / baseline["cost_per_conversation"]
    stable = candidate["prefix_hashes"] <= MAX_PREFIX_HASHES and candidate["cached_share"] >= MIN_CACHED_SHARE
    cap = candidate.get("max_output_tokens")
    return [
        {"rule": "cost per conversation", "ok": ratio <= MAX_COST_RATIO,
         "detail": f"USD {1000 * candidate['cost_per_conversation']:.2f} per 1,000 conversations against "
                   f"{1000 * baseline['cost_per_conversation']:.2f}, x{ratio:.2f} (at most x{MAX_COST_RATIO})"},
        {"rule": "prefix stability", "ok": stable,
         "detail": f"{candidate['prefix_hashes']} prefix hash(es) over {candidate['calls']} replayed calls "
                   f"(at most {MAX_PREFIX_HASHES}); cached share {candidate['cached_share']:.0%} (at least "
                   f"{MIN_CACHED_SHARE:.0%})"},
        {"rule": "output cap", "ok": bool(cap) and cap <= MAX_OUTPUT_CAP,
         "detail": f"max_output_tokens {cap or 'not set'} (set, and at most {MAX_OUTPUT_CAP})"},
    ]


def passed(results: list[dict]) -> bool:
    return all(r["ok"] for r in results)
