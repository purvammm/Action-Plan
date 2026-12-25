"""Cost from tokens, and the JSONL cost log. Tokens are facts; prices change, so money is computed from a dated
price table and can be recomputed later from the log."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

from .types import Result, Usage


class PriceTable:
    """USD per 1M tokens per "provider:model", loaded from a JSON file with a `checked` date."""

    def __init__(self, prices: dict[str, dict[str, float]], checked: str = "", source: str = ""):
        self.prices, self.checked, self.source = prices, checked, source

    @classmethod
    def load(cls, path: str | Path) -> "PriceTable":
        doc = json.loads(Path(path).read_text(encoding="utf-8"))
        return cls(doc["prices"], doc.get("checked", ""), doc.get("source", ""))

    def cost(self, route: str, usage: Usage) -> float | None:
        """USD for one call, or None when the model is not in the table (unknown cost is not zero cost)."""
        # Step 5: USD for one call: fresh input, cached input, cache writes and output tokens times their prices per 1M tokens; None for an unknown model.
        raise NotImplementedError("Step 5: PriceTable.cost")


class CostLog:
    """Append one JSON line per call: when, what, how many tokens, how long, how much."""

    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def write(self, result: Result, *, feature: str, tenant: str, prices_checked: str) -> dict:
        rec = {
            "ts": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
            "provider": result.provider, "model": result.model, "feature": feature, "tenant": tenant,
            "input": result.usage.input, "cached_input": result.usage.cached_input,
            "cache_write": result.usage.cache_write, "output": result.usage.output,
            "reasoning": result.usage.reasoning, "latency_ms": round(result.latency_ms, 1),
            "attempts": result.attempts, "stop": result.stop, "request_id": result.request_id,
            "cost_usd": None if result.cost_usd is None else round(result.cost_usd, 8),
            "prices_checked": prices_checked,
        }
        with self.path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(rec) + "\n")
        return rec
