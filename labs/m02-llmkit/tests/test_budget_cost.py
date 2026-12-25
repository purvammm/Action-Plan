"""Daily token budget (step 4) and cost from tokens with a JSONL cost log (step 5)."""
from __future__ import annotations

import datetime as dt
import json

import pytest

from llmkit import Budget, BudgetExceeded, CostLog, PriceTable, Usage
from conftest import FIXTURES, fixture_json, json_response, mock_client

PRICES = PriceTable({"openai:gpt-6.2-sol": {"input": 2.0, "cached_input": 0.1, "output": 10.0},
                     "anthropic:claude-sonnet-5-6": {"input": 3.0, "cached_input": 0.15, "cache_write": 3.75, "output": 15.0},
                     "ollama:qwen3.5:0.8b": {"input": 0.0, "output": 0.0}}, checked="2026-12-25")


def test_cost_splits_fresh_cached_and_output_tokens():
    u = Usage(input=1830, cached_input=1536, output=164)
    assert PRICES.cost("openai:gpt-6.2-sol", u) == pytest.approx((294 * 2.0 + 1536 * 0.1 + 164 * 10.0) / 1e6)


def test_cost_prices_cache_writes_separately():
    u = Usage(input=4198, cached_input=0, cache_write=2048, output=16)
    assert PRICES.cost("anthropic:claude-sonnet-5-6", u) == pytest.approx((2150 * 3.0 + 2048 * 3.75 + 16 * 15.0) / 1e6)


def test_unknown_model_has_unknown_cost_not_zero():
    assert PRICES.cost("openai:some-new-model", Usage(input=10, output=10)) is None


def test_shipped_price_table_loads_and_is_dated():
    table = PriceTable.load(FIXTURES.parent / "prices.json")
    assert table.checked and table.prices["ollama:qwen3.5:0.8b"]["input"] == 0


def test_budget_blocks_before_sending_and_resets_at_midnight():
    day = [dt.date(2027, 1, 11)]
    b = Budget(daily_tokens=1000, today=lambda: day[0])
    b.check(600)
    b.add(600)
    with pytest.raises(BudgetExceeded):
        b.check(500)
    assert b.remaining == 400
    day[0] = dt.date(2027, 1, 12)
    b.check(900)
    assert b.remaining == 1000


def test_budget_persists_between_runs(tmp_path):
    path = tmp_path / "budget.json"
    Budget(1000, path=path, today=lambda: dt.date(2027, 1, 11)).add(700)
    again = Budget(1000, path=path, today=lambda: dt.date(2027, 1, 11))
    assert again.used == 700


def test_client_refuses_a_call_that_would_break_the_budget():
    client, rec, _ = mock_client("ollama:qwen3.5:0.8b", json_response(fixture_json("ollama/chat-complete.json")["response"]),
                                 budget=Budget(daily_tokens=100))
    with pytest.raises(BudgetExceeded):
        client.complete("x" * 400, max_output_tokens=50)
    assert rec.requests == []                                             # nothing was sent


def test_client_writes_one_cost_line_per_call(tmp_path):
    log = tmp_path / "costs.jsonl"
    client, _, _ = mock_client("openai:gpt-6.2-sol", json_response(fixture_json("openai/response-completed.json")),
                               prices=PRICES, cost_log=log, budget=Budget(daily_tokens=100_000))
    res = client.complete("What does E-17 mean?", feature="faq", tenant="pravah")
    line = json.loads(log.read_text().splitlines()[-1])
    assert line["feature"] == "faq" and line["input"] == 1830 and line["cached_input"] == 1536
    assert line["cost_usd"] == pytest.approx(res.cost_usd) and line["prices_checked"] == "2026-12-25"
    assert client.budget.used == 1830 + 164
