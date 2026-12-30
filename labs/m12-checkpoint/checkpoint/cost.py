"""Cost from tokens with lab 2's formula and price table (lesson 2.5).

`llmkit.costlog.PriceTable` prices one call: (input - cached) at the input price, cached input at the cached-input
price and output at the output price, per million tokens, from `../m02-llmkit/prices.json` (made from the course's
dated model matrix; its `checked` date says when). The incident's simulator used the same prices and, like this
module, leaves out cache-write surcharges and long-context rates, so a recomputed span cost matches the recorded
`pravah.cost.usd` to the sixth decimal.
"""
from __future__ import annotations

from functools import lru_cache
from typing import Any

from llmkit.costlog import PriceTable
from llmkit.types import Usage

from . import env


@lru_cache(maxsize=None)
def table() -> PriceTable:
    return PriceTable.load(env.PRICES)


def route_of(attrs: dict[str, Any]) -> str:
    """lab 2's "provider:model" key for a chat span, from its gen_ai attributes."""
    return f"{attrs['gen_ai.provider.name']}:{attrs['gen_ai.request.model']}"


def prices(route: str) -> dict[str, float]:
    p = table().prices.get(route)
    if p is None:
        raise KeyError(f"{route} is not in {env.PRICES.name}")
    return p


def call_cost(route: str, input_tokens: float, cached: float, output: float) -> float:
    """USD for one call, or for a per-conversation average profile: the same formula as
    `PriceTable.cost`, written out because llmkit's `Usage` holds whole tokens and averages are fractional."""
    p = prices(route)
    return ((input_tokens - cached) * p["input"] + cached * p.get("cached_input", p["input"])
            + output * p["output"]) / 1_000_000


def span_cost(attrs: dict[str, Any]) -> float:
    """USD for one chat span, from its token attributes (cache reads are absent when zero)."""
    usage = Usage(input=int(attrs["gen_ai.usage.input_tokens"]),
                  cached_input=int(attrs.get("gen_ai.usage.cache_read.input_tokens", 0)),
                  output=int(attrs["gen_ai.usage.output_tokens"]))
    value = table().cost(route_of(attrs), usage)
    if value is None:
        raise KeyError(f"{route_of(attrs)} is not in {env.PRICES.name}")
    return value


def per_1000(route: str, input_tokens: float, cached: float, output: float) -> float:
    """USD per 1,000 conversations for a per-conversation token profile."""
    return 1000 * call_cost(route, input_tokens, cached, output)


def checked() -> str:
    return table().checked
