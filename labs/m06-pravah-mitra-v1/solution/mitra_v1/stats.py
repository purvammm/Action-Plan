"""Small-sample statistics for before-and-after comparisons (lessons 5.6 and 10.3) and judge calibration (10.4)."""
from __future__ import annotations

import numpy as np

N_BOOT, SEED = 2000, 0


# ----------------------------------------------------------------------------------------------- step 5

def paired_bootstrap(before: list[float], after: list[float], n_boot: int = N_BOOT, seed: int = SEED) -> dict:
    """Step 5: the mean of after - before over paired items, with a 95% percentile bootstrap interval.

    `before[i]` and `after[i]` are the same item measured twice. Resample the item indices with replacement n_boot
    times with numpy.random.default_rng(seed) (one rng.integers(0, n, n) call per resample, in a loop), take the
    mean difference of each resample, and return {"n", "diff", "lo", "hi", "better", "worse"}: lo and hi are the
    2.5th and 97.5th percentiles (numpy.percentile), better and worse count the items whose difference is above or
    below zero. With no items, return n 0 and NaN for diff, lo and hi."""
    d = np.asarray(after, dtype=float) - np.asarray(before, dtype=float)
    n = len(d)
    if n == 0:
        return {"n": 0, "diff": float("nan"), "lo": float("nan"), "hi": float("nan"), "better": 0, "worse": 0}
    rng = np.random.default_rng(seed)
    boot = [d[rng.integers(0, n, n)].mean() for _ in range(n_boot)]
    return {"n": n, "diff": float(d.mean()), "lo": float(np.percentile(boot, 2.5)),
            "hi": float(np.percentile(boot, 97.5)), "better": int((d > 0).sum()), "worse": int((d < 0).sum())}


# ----------------------------------------------------------------------------------------------- calibration

def cohen_kappa(a: list, b: list) -> float:
    """Cohen's kappa for two raters' labels on the same items: (p_o - p_e) / (1 - p_e)."""
    if len(a) != len(b) or not a:
        raise ValueError("two equal-length, non-empty label lists are needed")
    n = len(a)
    po = sum(x == y for x, y in zip(a, b, strict=True)) / n
    cats = set(a) | set(b)
    pe = sum((a.count(c) / n) * (b.count(c) / n) for c in cats)
    return float("nan") if pe == 1 else (po - pe) / (1 - pe)


def agreement(labels: list[bool], judge: list[bool]) -> dict:
    """Agreement of a pass/fail judge with labels: counts, observed agreement, kappa and the per-class rates a gate
    cares about (the share of good items the judge passes, and of bad items it fails)."""
    pairs = list(zip(labels, judge, strict=True))
    both = sum(lab and jud for lab, jud in pairs)
    neither = sum(not lab and not jud for lab, jud in pairs)
    lenient = sum(not lab and jud for lab, jud in pairs)
    strict = sum(lab and not jud for lab, jud in pairs)
    n = len(pairs)
    return {"n": n, "pass_pass": both, "pass_fail": strict, "fail_pass": lenient, "fail_fail": neither,
            "agreement": (both + neither) / n if n else float("nan"),
            "kappa": cohen_kappa(labels, judge) if n else float("nan"),
            "passes_good": both / (both + strict) if both + strict else float("nan"),
            "fails_bad": neither / (neither + lenient) if neither + lenient else float("nan")}
