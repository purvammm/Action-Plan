"""Step 3: cost per trace from tokens and the dated price table (cost.trace_cost)."""
import pytest
from llmkit import PriceTable

from pravah_ship.cost import PriceBook, trace_cost

TABLE = PriceTable({"openai:gpt-6-luna": {"input": 0.1, "cached_input": 0.01, "output": 0.5},
                    "openai:gpt-6.2-sol": {"input": 2.0, "cached_input": 0.1, "output": 10.0},
                    "ollama:qwen3.5:0.8b": {"input": 0.0, "cached_input": 0.0, "output": 0.0}}, "2026-12-25")
BOOK = PriceBook(TABLE, {"small": "openai:gpt-6-luna", "large": "openai:gpt-6.2-sol"})


def chat(provider, model, tier, i, o, cached=0):
    return {"name": f"chat {model}", "attributes": {
        "gen_ai.operation.name": "chat", "gen_ai.provider.name": provider, "gen_ai.request.model": model,
        "pravah.tier": tier, "gen_ai.usage.input_tokens": i, "gen_ai.usage.output_tokens": o,
        "gen_ai.usage.cache_read.input_tokens": cached}}


def test_only_inference_spans_count():
    spans = [{"name": "invoke_agent Pravah Mitra", "attributes": {"gen_ai.operation.name": "invoke_agent",
                                                                  "gen_ai.usage.input_tokens": 3000,
                                                                  "gen_ai.usage.output_tokens": 300}},
             chat("openai", "gpt-6-luna", "small", 2000, 200),
             {"name": "embeddings x", "attributes": {"gen_ai.operation.name": "embeddings"}},
             {"name": "execute_tool find_slots", "attributes": {"gen_ai.operation.name": "execute_tool"}}]
    assert trace_cost(spans, BOOK) == pytest.approx((2000 * 0.1 + 200 * 0.5) / 1e6)


def test_cached_input_is_priced_as_cached_and_local_calls_as_their_tier():
    spans = [chat("openai", "gpt-6-luna", "small", 1000, 100, cached=800),
             chat("ollama", "qwen3.5:0.8b", "large", 1000, 100)]           # a replayed local call, priced as large
    expected = (200 * 0.1 + 800 * 0.01 + 100 * 0.5) / 1e6 + (1000 * 2.0 + 100 * 10.0) / 1e6
    assert trace_cost(spans, BOOK) == pytest.approx(expected)


def test_a_call_that_cannot_be_priced_adds_nothing():
    book = PriceBook(TABLE, {})                                             # no tier prices: local calls unknown
    spans = [chat("ollama", "qwen3.5:0.8b", "small", 1000, 100), chat("openai", "gpt-6-luna", "small", 1000, 0)]
    assert trace_cost(spans, book) == pytest.approx(1000 * 0.1 / 1e6)
