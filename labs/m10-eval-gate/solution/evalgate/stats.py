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
    if len(a) != len(b) or not a:
        raise ValueError("two equal-length, non-empty label lists are needed")
    n = len(a)
    po = sum(x == y for x, y in zip(a, b, strict=True)) / n
    pe = sum((a.count(c) / n) * (b.count(c) / n) for c in set(a) | set(b))
    return float("nan") if pe == 1 else (po - pe) / (1 - pe)


def agreement(labels: list[bool], verdicts: list[bool]) -> dict:
    """Step 4b: how a pass/fail grader agrees with labels on the same items: the confusion counts (pass_pass: label
    pass and grader pass; pass_fail: label pass, grader fail; fail_pass; fail_fail), "agreement" (observed),
    "kappa", "passes_good" (the share of label-pass items the grader passes) and "fails_bad" (the share of label-fail
    items it fails), NaN where a share has no items. A gate cares most about fails_bad: every bad answer a judge
    passes is a regression the gate lets through."""
    pairs = list(zip(labels, verdicts, strict=True))
    pp = sum(lab and ver for lab, ver in pairs)
    pf = sum(lab and not ver for lab, ver in pairs)
    fp = sum(not lab and ver for lab, ver in pairs)
    ff = sum(not lab and not ver for lab, ver in pairs)
    n = len(pairs)
    nan = float("nan")
    return {"n": n, "pass_pass": pp, "pass_fail": pf, "fail_pass": fp, "fail_fail": ff,
            "agreement": (pp + ff) / n if n else nan, "kappa": cohen_kappa(list(labels), list(verdicts)) if n else nan,
            "passes_good": pp / (pp + pf) if pp + pf else nan, "fails_bad": ff / (ff + fp) if ff + fp else nan}


# ----------------------------------------------------------------------------------------------- step 5

def paired_interval(baseline: list[float], candidate: list[float], resamples: int = 10_000, seed: int = 7,
                    level: float = 0.95) -> dict:
    """Step 5a: the mean of candidate - baseline over the same items, with a percentile bootstrap interval.

    Draw all resamples at once: rng = np.random.default_rng(seed); idx = rng.integers(0, n, (resamples, n)); the
    resampled means are d[idx].mean(axis=1). lo and hi are the (1 - level) / 2 and (1 + level) / 2 quantiles of
    those means (np.percentile with 100 x those shares). Return {"n", "diff", "lo", "hi", "better", "worse"}, where
    better and worse count items whose difference is above or below zero; with no items, n 0 and NaN elsewhere."""
    d = np.asarray(candidate, dtype=float) - np.asarray(baseline, dtype=float)
    n = d.size
    if n == 0:
        return {"n": 0, "diff": math.nan, "lo": math.nan, "hi": math.nan, "better": 0, "worse": 0}
    rng = np.random.default_rng(seed)
    means = d[rng.integers(0, n, (resamples, n))].mean(axis=1)
    tail = 100 * (1 - level) / 2
    return {"n": n, "diff": float(d.mean()), "lo": float(np.percentile(means, tail)),
            "hi": float(np.percentile(means, 100 - tail)), "better": int((d > 0).sum()), "worse": int((d < 0).sum())}


def wilson(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """The Wilson interval for a pass rate (lesson 10.3's cheat sheet): never outside [0, 1], fine at small n."""
    if n == 0:
        return math.nan, math.nan
    p = successes / n
    centre = (p + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return centre - half, centre + half
