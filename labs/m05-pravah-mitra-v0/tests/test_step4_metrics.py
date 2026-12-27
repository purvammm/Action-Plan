"""Step 4: recall@k at the unit the labels use, the section (metrics.recall_at_k). Lesson 5.6."""
from __future__ import annotations

import pytest


def test_step4_recall_counts_must_cite_sections_in_the_top_k():
    from mitra import metrics
    ranking = ["warranty-v2#claims", "warranty-v2#conditions", "roadside-assistance#charges", "warranty-v2#roadside"]
    assert metrics.recall_at_k(ranking, {"warranty-v2#claims"}, 5) == 1.0
    assert metrics.recall_at_k(ranking, {"warranty-v2#roadside"}, 3) == 0.0, "only the first k entries count"
    assert metrics.recall_at_k(ranking, {"warranty-v2#claims", "warranty-v2#roadside"}, 3) == pytest.approx(0.5)
    assert metrics.recall_at_k(ranking, {"warranty-v2#claims", "warranty-v2#roadside"}, 4) == 1.0


def test_step4_split_sections_count_once():
    """Three pieces of the price table are one section: finding it twice does not count twice."""
    from mitra import metrics
    ranking = ["price-list-2026#price-table", "price-list-2026#price-table", "manual-swift#brakes"]
    assert metrics.recall_at_k(ranking, {"price-list-2026#price-table", "manual-swift#brakes"}, 2) == \
        pytest.approx(0.5)


def test_hindi_sections_count_as_their_source():
    from mitra import metrics
    assert metrics.label_key({"doc_id": "manual-swift-pro.hi", "section_id": "charging"}) == \
        "manual-swift-pro#charging"


def test_other_metrics_on_one_ranking():
    from mitra import metrics
    ranking = ["a#1", "b#2", "c#3"]
    assert metrics.hit_at_k(ranking, {"b#2"}, 1) == 0.0 and metrics.hit_at_k(ranking, {"b#2"}, 2) == 1.0
    assert metrics.reciprocal_rank(ranking, {"b#2", "c#3"}, 5) == pytest.approx(0.5)
    assert metrics.ndcg_at_k(ranking, {"a#1": 2}, 3) == pytest.approx(1.0)
    assert 0 < metrics.ndcg_at_k(ranking, {"c#3": 2, "a#1": 1}, 3) < 1
