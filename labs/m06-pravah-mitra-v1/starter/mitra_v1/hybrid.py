"""Fusion of the dense and lexical legs, and the identifier router (lesson 6.1).

Both legs score the same candidates: every chunk the session may read today (167 for a customer, 173 for an adviser),
and min-max runs over all of them, as lesson 6.1 measured. A larger index would let each leg return a window, such
as its top 50 (`CANDIDATES` in config.py), and normalise over that; the report measures that variant too, and on
this corpus it gives the same recall@5. Ties are broken by chunk id, so every ranking is deterministic and the
recorded answers replay.
"""
from __future__ import annotations

import re

import numpy as np

CODE = re.compile(r"\bE-(\d{2})\b")                    # dashboard codes E-01 to E-40, written as on the dashboard


# ----------------------------------------------------------------------------------------------- step 2

def minmax(scores: np.ndarray) -> np.ndarray:
    """Rescale to 0..1 over the given scores: (s - min) / (max - min). When every score is equal (for
    example a query with no token in any chunk), return zeros, so that the leg adds nothing instead of NaN."""
    s = np.asarray(scores, dtype=float)
    lo, hi = s.min(), s.max()
    return np.zeros_like(s) if hi == lo else (s - lo) / (hi - lo)


def weighted(dense: np.ndarray, lexical: np.ndarray, alpha: float) -> np.ndarray:
    """Step 2a: alpha * minmax(dense) + (1 - alpha) * minmax(lexical), for scores of the same chunks in the same
    order."""
    # Step 2a: two calls of minmax() and one line of arithmetic.
    raise NotImplementedError("Step 2a: weighted() in hybrid.py")


def rrf(rankings: list[list[str]], k: int = 60) -> list[str]:
    """Step 2b: reciprocal rank fusion. Each ranking (chunk ids, best first, ranks from 1) gives an id 1 / (k + rank);
    an id missing from a ranking gets nothing from it. Return every id once, by fused score, highest first, ties
    broken by id."""
    # Step 2b: a dict of fused scores: for ranking in rankings, for rank, cid in enumerate(ranking, 1): add 1 /
    #   (k + rank); then sorted(fused, key=lambda cid: (-fused[cid], cid)).
    raise NotImplementedError("Step 2b: rrf() in hybrid.py")


def route_codes(text: str, readable: set[str]) -> list[str]:
    """The identifier router (a measured option, not shipped). For every dashboard code in `text` (E-01 to E-40, matched by CODE), in the
    order of first mention, the chunk id `error-code-reference#e-NN` if the session may read it (it is in
    `readable`); each id once. These chunks are pinned at the top of the ranking whatever fusion says."""
    out = []
    for num in CODE.findall(text):
        cid = f"error-code-reference#e-{num}"
        if cid in readable and cid not in out:
            out.append(cid)
    return out


# ----------------------------------------------------------------------------------------------- helpers

def order(ids: list[str], scores: np.ndarray) -> list[str]:
    """Chunk ids by score, highest first, ties broken by id."""
    return [ids[i] for i in sorted(range(len(ids)), key=lambda i: (-float(scores[i]), ids[i]))]


def pin(ranking: list[str], pinned: list[str]) -> list[str]:
    """`pinned` first, then the rest of `ranking` in its order."""
    return pinned + [c for c in ranking if c not in pinned]
