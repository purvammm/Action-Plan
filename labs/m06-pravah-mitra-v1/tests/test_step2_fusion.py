"""Step 2: weighted fusion and reciprocal rank fusion (hybrid.weighted, hybrid.rrf), with the given min-max and the
identifier router they build on. Lesson 6.1."""
from __future__ import annotations

import numpy as np
import pytest


def test_minmax_is_given():
    from mitra_v1 import hybrid
    assert hybrid.minmax(np.array([2.0, 4.0, 3.0])).tolist() == [0.0, 1.0, 0.5]
    flat = hybrid.minmax(np.array([0.0, 0.0, 0.0]))
    assert flat.tolist() == [0.0, 0.0, 0.0], "a query with no token in any chunk must add nothing, not NaN"


def test_step2a_weighted_fusion():
    from mitra_v1 import hybrid
    dense, lexical = np.array([0.8, 0.6, 0.4]), np.array([0.0, 10.0, 5.0])
    assert hybrid.weighted(dense, lexical, 0.7) == pytest.approx([0.7, 0.35 + 0.3, 0.15])
    assert hybrid.order(["a", "b", "c"], hybrid.weighted(dense, lexical, 1.0)) == ["a", "b", "c"]
    assert hybrid.order(["a", "b", "c"], hybrid.weighted(dense, lexical, 0.0)) == ["b", "c", "a"]


def test_step2b_rrf_rewards_agreement():
    """Lesson 6.1's arithmetic: tenth in both lists beats first in one list and absent from the other."""
    from mitra_v1 import hybrid
    dense = ["solo"] + [f"x{i}" for i in range(8)] + ["both"]
    lexical = [f"y{i}" for i in range(9)] + ["both"]
    fused = hybrid.rrf([dense, lexical], k=60)
    assert fused.index("both") < fused.index("solo")
    assert len(fused) == len(set(dense) | set(lexical)), "every id once"
    assert hybrid.rrf([["b", "a"], ["a", "b"]]) == ["a", "b"], "equal scores: broken by id"


def test_step2b_rrf_k():
    from mitra_v1 import hybrid
    assert hybrid.rrf([["a", "b"], ["c", "b"]], k=1) == ["b", "a", "c"], "1/3 + 1/3 beats 1/2"
    assert hybrid.rrf([["a", "b"], ["c", "b"]], k=60) == ["b", "a", "c"]


def test_router_option():
    from mitra_v1 import hybrid
    readable = {"error-code-reference#e-17", "error-code-reference#e-28", "manual-swift#tyre-pressures"}
    assert hybrid.route_codes("E-17 again, then E-28 and E-17", readable) == \
        ["error-code-reference#e-17", "error-code-reference#e-28"], "in order of first mention, each once"
    assert hybrid.route_codes("Is 28 psi right for the rear tyre?", readable) == [], "28 psi is not E-28"
    assert hybrid.route_codes("E-35 while charging", readable) == [], "only chunks the session may read"
    assert hybrid.pin(["a", "b", "c"], ["c"]) == ["c", "a", "b"]
