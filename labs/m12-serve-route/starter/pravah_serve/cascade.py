"""The cascade's decision: how sure is the small model of its intent, and from what confidence does it keep a ticket?

Confidence (lesson 3.4, logprob-based): the reply is JSON written token by token, and the intent is the string value
of issue_category. Its confidence is the probability the model gave that value, the product of the probabilities of
the tokens that spell it (the exponential of their summed log-probabilities). It is computed from the recorded
tokens, so it replays offline. A reply without a readable intent has confidence 0 and is always escalated.

Threshold (lesson 12.7): chosen on the 150 validation tickets, never on test. It is the lowest confidence at which
the tickets the small model keeps are routed at least as accurately as the target (policies.toml), so the small
model keeps as much traffic as it can without falling below the bar. Coverage (the share kept) and selective
accuracy (the accuracy on what is kept) are reported on validation, then measured once on test.
"""
from __future__ import annotations

import math
from typing import Any

GRID = tuple(round(0.30 + 0.01 * i, 2) for i in range(70)) + (0.995, 0.999)


def intent_confidence(tokens: list[str], logprobs: list[float], key: str = "issue_category") -> float:
    """exp(sum of the log-probabilities of the tokens that overlap the characters of `key`'s string value).

    The value's characters are located in the concatenated tokens: after `"<key>"`, the first `:`, then the text
    between the next two double quotes. A token counts when its character span overlaps the value's span (a token
    that also carries a quote or a comma counts in full). Returns 0.0 when the value cannot be found."""
    # Step 3: join the tokens; find '"' + key + '"', then the next ':', then the next two double quotes: the
    # value's characters lie between them; add the logprobs of every token whose [start, end) character span
    # overlaps the value's span and return math.exp of the sum; 0.0 when the value or any overlapping token is
    # missing.
    raise NotImplementedError("Step 3: write intent_confidence() (see the comment above and README, step 3)")


def coverage_accuracy(conf: list[float], ok: list[bool], t: float) -> tuple[float, float | None, int]:
    """(coverage, selective accuracy, kept) of keeping the tickets with confidence >= t."""
    kept = [o for c, o in zip(conf, ok) if c >= t]
    cov = len(kept) / len(conf) if conf else 0.0
    return cov, (sum(kept) / len(kept) if kept else None), len(kept)


def choose_threshold(conf: list[float], ok: list[bool], target: float, grid: tuple[float, ...] = GRID) -> dict[str, Any]:
    """The lowest threshold in `grid` whose selective accuracy on these tickets is at least `target` (with at least
    one ticket kept). When none reaches it, the small model keeps nothing: threshold above every confidence."""
    # Step 4: walk `grid` from low to high; with coverage_accuracy(conf, ok, t) return the first t that keeps
    # at least one ticket at selective accuracy >= target, as {threshold, coverage, selective_accuracy, kept,
    # met: True}; when none does, {threshold: 1.01, coverage: 0.0, selective_accuracy: None, kept: 0, met:
    # False}.
    raise NotImplementedError("Step 4: write choose_threshold() (see the comment above and README, step 4)")


def combine(conf: list[float], small: list[Any], large: list[Any], t: float) -> list[Any]:
    """The cascade's answer per ticket: the small model's where it is confident enough, else the large one's."""
    return [s if c >= t else g for c, s, g in zip(conf, small, large)]


def curve(conf: list[float], ok: list[bool], points: tuple[float, ...]) -> list[dict[str, Any]]:
    out = []
    for t in points:
        cov, acc, kept = coverage_accuracy(conf, ok, t)
        out.append({"threshold": t, "coverage": cov, "selective_accuracy": acc, "kept": kept})
    return out
