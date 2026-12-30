"""Step 4: the dashboard's rows per minute (dashboard.minute_rows)."""
from pravah_ship.dashboard import minute_rows, percentile


def req(start, latency, error=False, cost=0.001, conv=None):
    return {"start_s": start, "latency_s": latency, "error": error, "cost_usd": cost, "conversation": conv or f"c{start}"}


def test_rows_per_minute_with_latency_of_successes_only():
    rs = [req(1, 2.0), req(2, 4.0), req(3, 6.0, error=True), req(59.9, 10.0), req(61, 1.0, conv="c61"),
          req(62, 3.0, conv="c61")]
    rows = minute_rows(rs)
    assert [r["minute"] for r in rows] == [0, 1]
    first = rows[0]
    assert first["requests"] == 4 and first["errors"] == 1 and first["error_rate"] == 0.25
    assert first["p50_s"] == 4.0 and first["p95_s"] == round(percentile([2.0, 4.0, 10.0], 95), 3) == 9.4
    assert rows[1]["conversations"] == 1 and rows[1]["cost_per_1000_conversations"] == 2.0


def test_empty_minutes_are_left_out_and_values_are_rounded():
    rows = minute_rows([req(5, 1.23456, cost=0.0000123), req(185, 2.0, error=True)])
    assert [r["minute"] for r in rows] == [0, 3]
    assert rows[0]["p50_s"] == 1.235 and rows[0]["cost_usd"] == 1.2e-05
    assert rows[1]["p50_s"] is None and rows[1]["p95_s"] is None and rows[1]["error_rate"] == 1.0
