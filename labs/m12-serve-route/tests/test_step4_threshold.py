"""Step 4: the cascade's threshold: the lowest confidence whose kept tickets reach the target accuracy."""
from pravah_serve.cascade import choose_threshold, combine, coverage_accuracy

CONF = [0.99, 0.97, 0.95, 0.90, 0.85, 0.80, 0.60, 0.40]
OK = [True, True, True, False, True, True, False, False]


def test_lowest_threshold_that_meets_the_target():
    # 0.5 keeps seven tickets at 5/7 (below 0.80); 0.7 keeps six at 5/6, and so does 0.8: the lowest one wins
    got = choose_threshold(CONF, OK, target=0.80, grid=(0.5, 0.7, 0.8, 0.9, 0.95))
    assert got["threshold"] == 0.7 and got["met"]
    assert got["kept"] == 6 and abs(got["coverage"] - 0.75) < 1e-12
    assert abs(got["selective_accuracy"] - 5 / 6) < 1e-12


def test_a_stricter_target_keeps_less():
    got = choose_threshold(CONF, OK, target=0.99, grid=(0.5, 0.7, 0.8, 0.9, 0.95))
    assert got["threshold"] == 0.95 and got["kept"] == 3 and got["selective_accuracy"] == 1.0


def test_unreachable_target_keeps_nothing():
    got = choose_threshold([0.9, 0.8], [False, False], target=0.5, grid=(0.5, 0.9))
    assert not got["met"] and got["coverage"] == 0.0 and got["threshold"] > 1.0


def test_combine_and_coverage():
    assert combine([0.9, 0.2], ["small-a", "small-b"], ["large-a", "large-b"], 0.5) == ["small-a", "large-b"]
    assert coverage_accuracy(CONF, OK, 0.9) == (0.5, 0.75, 4)
