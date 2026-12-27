"""Retrieval metrics at the unit the labels use, the section (lesson 5.6). A chunk maps to its section, and a Hindi
section counts as its English source, so manual-swift-pro.hi#charging answers a question labelled
manual-swift-pro#charging."""
from __future__ import annotations

import math


def label_key(ref: dict) -> str:
    """A labelled section {"doc_id", "section_id"} as a section key; a Hindi document counts as its source."""
    return f"{ref['doc_id'].removesuffix('.hi')}#{ref['section_id']}"


# ----------------------------------------------------------------------------------------------- step 4

def recall_at_k(ranking: list[str], must: set[str], k: int) -> float:
    """Step 4: the share of the must-cite sections that appear among the first k entries of `ranking` (the
    sections of the retrieved chunks, best first; a section split into pieces may appear more than once).
    `must` is never empty: unanswerable questions have no recall and are scored by their answers instead."""
    # Step 4: turn ranking[:k] into a set (a split section may appear twice), intersect it with `must` and
    #   divide by len(must).
    raise NotImplementedError("Step 4: recall_at_k() in metrics.py")


# ----------------------------------------------------------------------------------------------- the others

def hit_at_k(ranking: list[str], must: set[str], k: int) -> float:
    return float(bool(must & set(ranking[:k])))


def reciprocal_rank(ranking: list[str], must: set[str], k: int) -> float:
    return next((1 / i for i, s in enumerate(ranking[:k], 1) if s in must), 0.0)


def ndcg_at_k(ranking: list[str], grades: dict[str, int], k: int) -> float:
    """Graded: must-cite sections gain 2, other relevant sections 1; each section counts once."""
    seen, dcg = set(), 0.0
    for i, s in enumerate(ranking[:k], 1):
        if s not in seen:
            dcg += grades.get(s, 0) / math.log2(i + 1)
            seen.add(s)
    ideal = sum(g / math.log2(i + 1) for i, g in enumerate(sorted(grades.values(), reverse=True)[:k], 1))
    return dcg / ideal if ideal else 0.0
