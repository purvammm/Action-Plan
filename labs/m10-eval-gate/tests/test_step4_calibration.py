"""Step 4: Cohen's kappa and the per-class rates a gate needs (stats.cohen_kappa, stats.agreement)."""
from __future__ import annotations

import math

import pytest


def test_step4a_kappa():
    from evalgate import stats
    assert stats.cohen_kappa(["pass", "fail", "pass"], ["pass", "fail", "pass"]) == 1.0
    # scikit-learn's documentation example (lesson 10.2)
    a = ["neg", "pos", "neg", "neu", "pos"]
    b = ["neg", "pos", "neg", "neu", "neg"]
    assert stats.cohen_kappa(a, b) == pytest.approx(0.6875)
    assert stats.cohen_kappa([1, 1, 0, 0], [1, 0, 1, 0]) == pytest.approx(0.0)
    assert math.isnan(stats.cohen_kappa(["answer"] * 4, ["answer"] * 4))
    with pytest.raises(ValueError):
        stats.cohen_kappa([True], [True, False])


def test_step4b_agreement_and_per_class_rates():
    from evalgate import stats
    labels = [True] * 6 + [False] * 4
    judge = [True] * 5 + [False] + [True] * 2 + [False] * 2
    a = stats.agreement(labels, judge)
    assert (a["pass_pass"], a["pass_fail"], a["fail_pass"], a["fail_fail"]) == (5, 1, 2, 2)
    assert a["agreement"] == pytest.approx(0.7) and a["passes_good"] == pytest.approx(5 / 6)
    assert a["fails_bad"] == pytest.approx(0.5)
    assert a["kappa"] == pytest.approx(stats.cohen_kappa(labels, judge))
    assert math.isnan(stats.agreement([True, True], [True, False])["fails_bad"])
