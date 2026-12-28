"""Step 5: the paired bootstrap behind every interval in the report (stats.paired_bootstrap). Lessons 5.6, 10.3."""
from __future__ import annotations

import numpy as np
import pytest


def test_step5_identical_runs_have_a_zero_interval():
    from mitra_v1 import stats
    b = stats.paired_bootstrap([1.0, 0.5, 0.0], [1.0, 0.5, 0.0])
    assert (b["n"], b["diff"], b["lo"], b["hi"], b["better"], b["worse"]) == (3, 0.0, 0.0, 0.0, 0, 0)


def test_step5_matches_the_lessons_procedure():
    """Lesson 6.1's loop: rng = default_rng(0); d[rng.integers(0, n, n)].mean() 2,000 times; 2.5th and 97.5th."""
    from mitra_v1 import stats
    before = [1.0] * 30 + [0.0] * 10
    after = [1.0] * 33 + [0.0] * 7
    d = np.array(after) - np.array(before)
    rng = np.random.default_rng(0)
    boot = [d[rng.integers(0, len(d), len(d))].mean() for _ in range(2000)]
    b = stats.paired_bootstrap(before, after)
    assert b["diff"] == pytest.approx(0.075)
    assert (b["lo"], b["hi"]) == pytest.approx((np.percentile(boot, 2.5), np.percentile(boot, 97.5)))
    assert (b["better"], b["worse"]) == (3, 0)
    assert b == stats.paired_bootstrap(before, after), "the same seed gives the same interval"


def test_step5_pairs_not_pools():
    """A paired interval is narrower than the spread of either list: the questions' difficulty cancels."""
    from mitra_v1 import stats
    before = [0.0, 0.5, 1.0, 0.0, 0.5, 1.0, 0.0, 0.5, 1.0, 0.5]
    after = [x + 0.1 if x < 1 else x for x in before]
    b = stats.paired_bootstrap(before, after)
    assert b["lo"] > 0 and b["hi"] - b["lo"] < 0.1


def test_step5_no_items():
    from mitra_v1 import stats
    b = stats.paired_bootstrap([], [])
    assert b["n"] == 0 and np.isnan(b["diff"])


def test_kappa_and_agreement():
    from mitra_v1 import stats
    assert stats.cohen_kappa(["neg", "pos", "neg", "neu", "pos"], ["neg", "pos", "neg", "neu", "neg"]) == \
        pytest.approx(0.6875)
    a = stats.agreement([True, True, False, False], [True, False, True, False])
    assert (a["agreement"], a["kappa"], a["passes_good"], a["fails_bad"]) == (0.5, 0.0, 0.5, 0.5)
