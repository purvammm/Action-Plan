"""Small-sample statistics for the gate (lesson 10.3) and for judge calibration (lesson 10.4).

The unit of resampling is the golden item: each item is asked once per version, so the candidate's and the
baseline's results for one item stay together in every resample (a paired bootstrap).
"""
from __future__ import annotations

import math

import numpy as np


# ----------------------------------------------------------------------------------------------- step 4

def cohen_kappa(a: list, b: list) -> float:
    """Step 4a: Cohen's kappa for two raters' labels on the same items, (p_o - p_e) / (1 - p_e), where p_e sums, over
    every label value, the product of the two raters' shares of that value. Raise ValueError for lists of different
    lengths or empty lists; return NaN when p_e is 1 (both raters always gave the same single label)."""
    # Step 4a: po = the share of equal pairs; pe = sum over the labels in either list of (a.count(c) / n) *
    #   (b.count(c) / n).
    raise NotImplementedError("Step 4a: cohen_kappa() in stats.py")


def agreement(labels: list[bool], verdicts: list[bool]) -> dict:
    """Step 4b: how a pass/fail grader agrees with labels on the same items: the confusion counts (pass_pass: label
    pass and grader pass; pass_fail: label pass, grader fail; fail_pass; fail_fail), "agreement" (observed),
    "kappa", "passes_good" (the share of label-pass items the grader passes) and "fails_bad" (the share of label-fail
    items it fails), NaN where a share has no items. A gate cares most about fails_bad: every bad answer a judge
    passes is a regression the gate lets through."""
    # Step 4b: count the four cells over zip(labels, verdicts); agreement is (pass_pass + fail_fail) / n; use
    #   cohen_kappa() for kappa and float('nan') for a share with no items.
    raise NotImplementedError("Step 4b: agreement() in stats.py")


# ----------------------------------------------------------------------------------------------- step 5

def paired_interval(baseline: list[float], candidate: list[float], resamples: int = 10_000, seed: int = 7,
                    level: float = 0.95) -> dict:
    """Step 5a: the mean of candidate - baseline over the same items, with a percentile bootstrap interval.

    Draw all resamples at once: rng = np.random.default_rng(seed); idx = rng.integers(0, n, (resamples, n)); the
    resampled means are d[idx].mean(axis=1). lo and hi are the (1 - level) / 2 and (1 + level) / 2 quantiles of
    those means (np.percentile with 100 x those shares). Return {"n", "diff", "lo", "hi", "better", "worse"}, where
    better and worse count items whose difference is above or below zero; with no items, n 0 and NaN elsewhere."""
    # Step 5a: d = candidate - baseline as a float array; means = d[rng.integers(0, n, (resamples,
    #   n))].mean(axis=1); np.percentile(means, 2.5) and 97.5 for level 0.95.
    raise NotImplementedError("Step 5a: paired_interval() in stats.py")


def wilson(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """The Wilson interval for a pass rate (lesson 10.3's cheat sheet): never outside [0, 1], fine at small n."""
    if n == 0:
        return math.nan, math.nan
    p = successes / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return centre - half, centre + half
