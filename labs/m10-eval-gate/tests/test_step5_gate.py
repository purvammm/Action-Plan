"""Step 5: the paired interval and the gate's rules (stats.paired_interval, gate.decide)."""
from __future__ import annotations

import math

import numpy as np
import pytest

RULES = {"hard": {"privacy_leaks": 0, "unverified_citations": 0, "unmeasured_share": 0.05},
         "floors": {"unanswerable": 0.75}, "noninferiority": {"task_success": 0.10, "faithfulness": 0.10},
         "slices": {"fail_when_upper_below": 0.0}}


def test_step5a_paired_interval_resamples_items_together():
    from evalgate import stats
    base, cand = [1, 1, 0, 1, 0, 1, 1, 0], [1, 0, 0, 1, 1, 1, 0, 0]
    r = stats.paired_interval(base, cand, resamples=10_000, seed=7)
    d = np.array(cand, float) - np.array(base, float)
    means = d[np.random.default_rng(7).integers(0, 8, (10_000, 8))].mean(axis=1)
    assert r["n"] == 8 and r["diff"] == pytest.approx(-0.125)
    assert (r["lo"], r["hi"]) == pytest.approx((np.percentile(means, 2.5), np.percentile(means, 97.5)))
    assert (r["better"], r["worse"]) == (1, 2)
    same = stats.paired_interval([1, 0, 1], [1, 0, 1])
    assert (same["diff"], same["lo"], same["hi"]) == (0.0, 0.0, 0.0)
    assert math.isnan(stats.paired_interval([], [])["diff"])


def row(scope, metric, diff, lo, hi, n=40):
    return {"scope": scope, "metric": metric, "n": n, "baseline": 0.5, "candidate": 0.5 + diff, "diff": diff,
            "lo": lo, "hi": hi, "better": 0, "worse": 0}


def test_step5b_rules_in_order_with_their_numbers():
    from evalgate import gate
    table = [row("all", "task_success", -0.05, -0.09, 0.0), row("all", "faithfulness", -0.2, -0.36, -0.05),
             row("unanswerable", "task_success", -0.6, -0.9, -0.25, 8), row("hindi", "faithfulness", 0.0, -0.2, 0.1, 6)]
    counts = {"privacy_leaks": 0, "unverified_citations": 0, "shown": 20, "unmeasured": 2}
    checks = gate.decide(table, counts, {"unanswerable": (3, 8)}, RULES)
    assert [c.rule for c in checks] == [
        "hard: privacy leaks", "hard: unverified citations", "hard: unmeasured shown answers",
        "floor: unanswerable task success", "noninferiority: task_success", "noninferiority: faithfulness",
        "slice: unanswerable task success", "slice: hindi faithfulness"]
    assert [c.passed for c in checks] == [True, True, False, False, True, False, False, True]
    assert all(c.measured and c.limit for c in checks)


def test_step5b_identical_runs_pass():
    from evalgate import gate
    table = [row("all", m, 0.0, 0.0, 0.0) for m in ("task_success", "faithfulness")]
    counts = {"privacy_leaks": 0, "unverified_citations": 0, "shown": 0, "unmeasured": 0}
    assert all(c.passed for c in gate.decide(table, counts, {"unanswerable": (8, 8)}, RULES))
