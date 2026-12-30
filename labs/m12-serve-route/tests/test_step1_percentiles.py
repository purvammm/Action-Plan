"""Step 1: percentiles with linear interpolation (numpy's default), the way every latency number is reported."""
import math

import numpy as np

from pravah_serve.metrics import percentiles


def test_matches_numpy_linear_interpolation():
    values = [0.82, 0.31, 5.4, 1.2, 0.95, 0.77, 2.6, 0.64, 0.71, 1.05, 3.3]
    got = percentiles(values)
    assert set(got) == {"p50", "p95", "p99"}
    for q in (50, 95, 99):
        assert math.isclose(got[f"p{q}"], float(np.percentile(values, q)), rel_tol=1e-12)


def test_interpolates_between_order_statistics():
    got = percentiles([1.0, 2.0, 3.0, 4.0], (50, 95))
    assert set(got) == {"p50", "p95"}
    assert math.isclose(got["p50"], 2.5) and math.isclose(got["p95"], 3.85)     # 3 + 0.85 x (4 - 3)


def test_empty_list_is_nan_not_an_error():
    got = percentiles([])
    assert all(math.isnan(v) for v in got.values())
