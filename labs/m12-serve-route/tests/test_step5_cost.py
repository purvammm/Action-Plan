"""Step 5: the price of one model call from tokens, the cached share and a price row (USD per 1M tokens), with the
prompt-cache rules of OpenAI's GPT-5.6 and later (cost.py): reads from 1,024 tokens, writes of the rest at 1.25x."""
import math

from pravah_serve.cost import cacheable, call_usd

ROW = {"input": 2.0, "cached_input": 0.1, "output": 10.0}


def test_call_cost_with_a_cached_prefix_and_written_rest():
    # 4,843 input tokens, 98.74% of them read from the cache, the rest written at 1.25x; 43 output tokens
    got = call_usd(ROW, 4843, 43, 0.9874, write_factor=1.25)
    want = (4843 * 0.9874 * 0.1 + 4843 * (1 - 0.9874) * 2.0 * 1.25 + 43 * 10.0) / 1e6
    assert math.isclose(got, want, rel_tol=1e-12)


def test_without_a_write_factor_the_rest_is_plain_input():
    assert math.isclose(call_usd(ROW, 4843, 43, 0.5), (4843 * 0.5 * 0.1 + 4843 * 0.5 * 2.0 + 430) / 1e6, rel_tol=1e-12)


def test_a_long_prompt_nothing_reuses_is_still_written():
    # lab 5's grounded answer: 2,627 tokens, no stable prefix of 1,024 tokens, but long enough to be written
    assert math.isclose(call_usd(ROW, 2627, 190, 0.0, write_factor=1.25), (2627 * 2.0 * 1.25 + 1900) / 1e6, rel_tol=1e-12)


def test_a_short_prompt_is_neither_read_nor_written():
    assert math.isclose(call_usd(ROW, 900, 50, 0.0, write_factor=1.25), (900 * 2.0 + 500) / 1e6, rel_tol=1e-12)


def test_cacheable_prefix_needs_1024_tokens_and_counts_exactly():
    assert cacheable(241) == 0
    assert cacheable(1023) == 0
    assert cacheable(1024) == 1024
    assert cacheable(4782) == 4782
