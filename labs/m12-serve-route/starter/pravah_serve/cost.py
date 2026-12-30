"""Cost per 1,000 conversations for a routing policy, from measured token profiles, cached shares and dated prices.

A conversation is triaged once, then (by intent, policies.toml [branches]) gets a grounded answer, the booking agent
or an adviser. Per model call, with prices in USD per 1M tokens from the dated table (../m02-llmkit/prices.json):

    USD = (cached x cached-input price + rest x input price x write factor + output x output price) / 1,000,000

How OpenAI's prompt cache bills a call on GPT-5.6 and later, both course tiers included (policies.toml [cache], from
the prompt-caching guide):

- A prefix is cached only from 1,024 tokens, and the cached tokens are the exact stable prefix up to an eligible
  boundary (earlier models rounded down to a multiple of 128). Reads cost the `cached_input` price.
- In the default implicit mode every call also writes its prompt up to the latest message, and written tokens cost
  1.25 times the input price for the 30-minute lifetime. So the part of a long prompt that is not read from the cache
  costs more than plain input; a prompt below 1,024 tokens is neither read nor written.
- Where the stable text goes decides whether it is cached at all: GPT-6.2 and later append top-level `instructions`
  after the input and bill them uncached even on a hit. This lab sends the triage prompt as the first developer
  message (hosted.py), the place the guide names for reusable instructions.

The self-hosted small model costs a GPU rented by the hour, so its share per conversation is
`hourly price x 24 / conversations per day` (policies.toml [small]; the price is illustrative, as in lesson 12.7).
Escalated tickets pay the escalation tier's triage call on top.
"""
from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from . import config as C

CACHE_MIN = 1024          # OpenAI's minimum cacheable prompt on GPT-5.6 and later (fact openai.cache)


@lru_cache(maxsize=None)
def price_table() -> dict[str, Any]:
    return json.loads(C.PRICES.read_text(encoding="utf-8"))


def price(route: str) -> dict[str, float]:
    """USD per 1M tokens for a route such as openai:gpt-6.2-sol."""
    table = price_table()["prices"]
    if route not in table:
        raise SystemExit(f"{route} is not in {C.PRICES}: add its dated prices there first")
    return table[route]


def cacheable(prefix_tokens: int) -> int:
    """Tokens of a stable prefix that the prompt cache can serve: none below CACHE_MIN, else the whole prefix."""
    # Step 5b: 0 below CACHE_MIN tokens, else the whole prefix.
    raise NotImplementedError("Step 5b: write cacheable() (see the comment above and README, step 5)")


def call_usd(p: dict[str, float], tokens_in: float, tokens_out: float, cached_share: float,
             write_factor: float = 1.0) -> float:
    """USD for one call with `tokens_in` input tokens, of which `cached_share` are read from the cache. The rest is
    written to the cache at `write_factor` times the input price when the prompt is long enough to be cached
    (tokens_in >= CACHE_MIN); a shorter prompt pays the plain input price."""
    # Step 5a: cached tokens (tokens_in x cached_share) at p['cached_input']; the rest at p['input'] times
    # write_factor when tokens_in >= CACHE_MIN, else times 1; output tokens at p['output']; all prices per 1M
    # tokens, so divide by 1e6.
    raise NotImplementedError("Step 5a: write call_usd() (see the comment above and README, step 5)")


def gpu_usd_per_conversation(small: dict[str, Any]) -> float:
    return small["gpu_usd_per_hour"] * 24 / small["conversations_per_day"]


def branch_shares(rows: list[dict[str, Any]], branches: dict[str, list[str]]) -> dict[str, float]:
    """The share of conversations that take each branch, by the gold intent of `rows`."""
    out = {b: sum(r["intent"] in intents for r in rows) / len(rows) for b, intents in branches.items()}
    if abs(sum(out.values()) - 1) > 1e-9:
        raise ValueError("every intent must belong to exactly one branch in policies.toml")
    return out


def policy_cost(policy: dict[str, Any], triage_profile: dict[str, dict[str, float]], escalated: float,
                shares: dict[str, float], profiles: dict[str, dict[str, Any]], routes: dict[str, str],
                small: dict[str, Any], write_factor: float = 1.0) -> dict[str, float]:
    """USD per 1,000 conversations, by component. `triage_profile[tier]` holds that tier's measured triage call
    (input, output, cached_share); `escalated` is the share of tickets the small model passes on."""
    parts: dict[str, float] = {}
    t = policy["triage"]
    if t == "small":
        parts["gpu"] = gpu_usd_per_conversation(small)
        esc = policy.get("escalate")
        if esc:
            tp = triage_profile[esc]
            parts["escalations"] = escalated * call_usd(price(routes[esc]), tp["input"], tp["output"],
                                                        tp["cached_share"], write_factor)
    else:
        tp = triage_profile[t]
        parts["triage"] = call_usd(price(routes[t]), tp["input"], tp["output"], tp["cached_share"], write_factor)
    a = price(routes[policy["answers"]])
    pa, pb = profiles["answer"], profiles["booking"]
    parts["answers"] = shares["answer"] * call_usd(a, pa["input"], pa["output"], pa["cached_share"], write_factor)
    parts["bookings"] = shares["booking"] * call_usd(a, pb["input"], pb["output"], pb["cached_share"], write_factor)
    per_1000 = {k: v * 1000 for k, v in parts.items()}
    per_1000["total"] = sum(per_1000.values())
    return per_1000
