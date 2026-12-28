"""Per-run retrieval scores at the unit the labels use, the section, exactly as lab 5 scores them: the sections of
the first K chunks for recall, hit and MRR, graded nDCG with must-cite sections worth 2 and other relevant ones 1."""
from __future__ import annotations

import numpy as np

from . import config as C
from mitra import metrics  # noqa: E402  (config has put lab 5's package on the path)

FIELDS = ("recall", "hit", "mrr", "ndcg")


def must(q: dict) -> set[str]:
    return {metrics.label_key(r) for r in q["must_cite"]}


def grades(q: dict) -> dict[str, int]:
    return {**{metrics.label_key(r): 1 for r in q["relevant"]}, **{s: 2 for s in must(q)}}


def score(q: dict, sections: list[str], k: int = C.K) -> dict[str, float]:
    m = must(q)
    return {"recall": metrics.recall_at_k(sections, m, k), "hit": metrics.hit_at_k(sections, m, k),
            "mrr": metrics.reciprocal_rank(sections, m, k), "ndcg": metrics.ndcg_at_k(sections, grades(q), k)}


def mean(rows: list[dict], field: str) -> float:
    vals = [r[field] for r in rows if r.get(field) is not None]
    return float(np.mean(vals)) if vals else float("nan")
