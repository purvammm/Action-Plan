"""Step 2: TTFT, TPOT and inter-token gaps of one streamed request, from the client's timestamps."""
import math

from pravah_serve.metrics import request_metrics, summarise


def rec(sent, chunks, done, n):
    return {"sent": sent, "chunks": chunks, "done": done, "n_output_tokens": n}


def test_ttft_tpot_and_gaps_in_milliseconds():
    m = request_metrics(rec(10.0, [10.5, 10.6, 10.8, 10.9], 11.0, 4))
    assert math.isclose(m["ttft_ms"], 500.0)
    assert math.isclose(m["e2e_ms"], 1000.0)
    assert [round(g, 6) for g in m["itl_ms"]] == [100.0, 200.0, 100.0]
    assert math.isclose(m["tpot_ms"], (1000.0 - 500.0) / 3)       # (e2e - ttft) / (tokens - 1)


def test_tpot_uses_the_server_token_count_when_chunks_merge_tokens():
    m = request_metrics(rec(0.0, [0.2, 0.5], 0.6, 5))           # 5 tokens arrived in 2 chunks
    assert math.isclose(m["tpot_ms"], (600.0 - 200.0) / 4)


def test_one_token_reply_has_no_tpot_and_no_gaps():
    m = request_metrics(rec(0.0, [0.3], 0.31, 1))
    assert m["tpot_ms"] is None and m["itl_ms"] == [] and math.isclose(m["ttft_ms"], 300.0)


def test_summary_counts_errors_apart_and_divides_tokens_by_wall_time():
    recs = [rec(0.0, [0.1, 0.2], 0.3, 2) | {"n_prompt_tokens": 100, "n_cached_tokens": 40},
            rec(0.0, [0.2, 0.4], 0.5, 2) | {"n_prompt_tokens": 100, "n_cached_tokens": 60},
            {"sent": 0.0, "chunks": [], "done": 0.1, "error": "HTTP 503"}]
    s = summarise(recs, wall_seconds=2.0)
    assert s["requests"] == 3 and s["errors"] == 1
    assert math.isclose(s["output_tokens_per_s"], 2.0) and math.isclose(s["requests_per_s"], 1.0)
    assert math.isclose(s["ttft_ms"]["p50"], 150.0) and math.isclose(s["cached_prompt_share"], 0.5)
