"""Cost from tokens and lab 2's dated price table: per model call, per trace (step 3) and per 1,000 conversations.

Tokens are facts and prices change, so spans and the `done` event carry tokens only, and money is computed here
from `prices.json` (USD per million tokens, with its check date). A call on a hosted model is priced as itself. A
call on a local model (Ollama, or a replay of one) costs nothing to run, so for "what would this cost on the hosted
tiers" it is priced as the hosted model that the policy's `price_as` names for its tier: an estimate from the
recorded token counts, which come from the local model's tokeniser, not the hosted one's.

Count tokens once: an agent span repeats the usage of its model calls, so only inference spans are summed.
"""
from __future__ import annotations

from typing import Any, Iterable

from . import deps  # noqa: F401
from llmkit import PriceTable, Usage  # noqa: E402

INFERENCE = frozenset({"chat", "generate_content", "text_completion", "realtime_inference"})
LOCAL = frozenset({"ollama", "replay"})


class PriceBook:
    def __init__(self, table: PriceTable, price_as: dict[str, str]):
        self.table, self.price_as = table, dict(price_as)

    @property
    def checked(self) -> str:
        return self.table.checked

    def route(self, provider: str, model: str, tier: str) -> str | None:
        """The price-table route a call is priced as."""
        if provider not in LOCAL and f"{provider}:{model}" in self.table.prices:
            return f"{provider}:{model}"
        return self.price_as.get(tier)

    def cost(self, provider: str, model: str, tier: str, input_tokens: int, cached: int, output: int) -> float | None:
        route = self.route(provider, model, tier)
        if route is None:
            return None                                  # unknown cost is not zero cost
        return self.table.cost(route, Usage(input=int(input_tokens), cached_input=int(cached), output=int(output)))


def service_price_book(settings: Any = None) -> PriceBook:
    """The price book the service prices with: its price table (PRAVAH_PRICES) and the `price_as` of the routing
    policy it runs (PRAVAH_ROUTER_POLICY), both resolved by the settings exactly as service.make_state resolves them.
    The soak test and the dashboard use it too, so a policy that prices its tiers differently is costed as it ran."""
    from .router import Policy
    from .settings import Settings
    s = settings or Settings()
    return PriceBook(PriceTable.load(s.path(s.prices)), Policy.load(s.router_policy_path()).price_as)


def usage_cost(usage: Iterable[dict[str, Any]], book: PriceBook) -> float:
    """USD for the model calls of one turn, from the `done` event's usage list."""
    return sum(book.cost(u["provider"], u["model"], u["tier"], u["input"], u.get("cached", 0), u["output"]) or 0.0
               for u in usage)


def span_cost(attributes: dict[str, Any], book: PriceBook) -> float | None:
    """USD for one inference span, from its GenAI usage attributes (None when it cannot be priced)."""
    a = attributes
    return book.cost(str(a.get("gen_ai.provider.name", "")),
                     str(a.get("gen_ai.response.model") or a.get("gen_ai.request.model", "")),
                     str(a.get("pravah.tier", "small")), a.get("gen_ai.usage.input_tokens", 0),
                     a.get("gen_ai.usage.cache_read.input_tokens", 0), a.get("gen_ai.usage.output_tokens", 0))


# ------------------------------------------------------------------------------------------------- step 3
def trace_cost(spans: Iterable[dict[str, Any]], book: PriceBook) -> float:
    """Step 3: the cost of one trace in USD.

    `spans` are span records ({"name", "attributes", ...}). Add span_cost(attributes, book) over the inference
    spans only, those whose attribute "gen_ai.operation.name" is in INFERENCE: an invoke_agent span repeats its
    calls' usage, and embeddings, retrieval and tool spans have no output tokens to price. A span that cannot be
    priced (span_cost returns None) adds nothing. Return the sum as a float."""
    total = 0.0
    for s in spans:
        a = s.get("attributes") or {}
        if a.get("gen_ai.operation.name") in INFERENCE:
            total += span_cost(a, book) or 0.0
    return total
