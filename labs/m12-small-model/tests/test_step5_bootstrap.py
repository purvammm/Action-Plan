"""Step 5: the paired bootstrap of a macro-F1 difference (evaluate.paired_bootstrap)."""
import numpy as np
import pytest

from pravah_router import evaluate as E

GOLD = ["x", "y"] * 20
LABELS = ["x", "y"]


def test_identical_systems_differ_by_nothing():
    pred = ["x", "x", "y", "x"] * 10
    diffs = E.paired_bootstrap(GOLD, pred, pred, LABELS, n=300, seed=1)
    assert diffs.shape == (300,) and np.all(diffs == 0)


def test_always_right_against_always_wrong():
    wrong = ["y", "x"] * 20
    diffs = E.paired_bootstrap(GOLD, wrong, GOLD, LABELS, n=200, seed=2)
    assert np.allclose(diffs, 1.0), "b - a, with b the second system"


def test_seeded_and_centred_on_the_difference():
    a = ["x"] * 40
    b = ["x", "y", "y", "y"] * 10
    d1 = E.paired_bootstrap(GOLD, a, b, LABELS, n=500, seed=0)
    d2 = E.paired_bootstrap(GOLD, a, b, LABELS, n=500, seed=0)
    assert np.array_equal(d1, d2), "the same seed gives the same resamples"
    point = E.macro_f1(GOLD, b, LABELS) - E.macro_f1(GOLD, a, LABELS)
    assert abs(float(np.mean(d1)) - point) < 0.05
    assert not np.array_equal(d1, E.paired_bootstrap(GOLD, a, b, LABELS, n=500, seed=1))


def test_resamples_are_paired():
    """Both systems must be scored on the same resampled tickets: two systems that are right on exactly the same
    tickets can differ only by what they predict elsewhere, never by which tickets were drawn."""
    a = ["x", "y", "x", "x"] * 10
    diffs = E.paired_bootstrap(GOLD, a, list(a), LABELS, n=200, seed=3)
    assert np.all(diffs == pytest.approx(0.0))
