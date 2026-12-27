"""Step 2: effective-date intervals from the supersession chain (corpus.validity_intervals). Lesson 5.4."""
from __future__ import annotations

import dataclasses

import pytest


def test_step2_superseded_policy_ends_when_v2_starts(docs):
    from mitra import corpus
    valid = corpus.validity_intervals(docs)
    assert set(valid) == {d.doc_id for d in docs}
    assert valid["warranty-v1"] == ("2025-01-01", "2026-04-01")
    assert valid["warranty-v2"] == ("2026-04-01", None)
    assert valid["warranty-v2.hi"] == ("2026-04-01", None), "a translation is current with its source"
    assert valid["SB-2026-006"] == ("2026-10-05", None)


def test_step2_either_link_is_enough(docs):
    """The chain may be written on either document: the newer one's `supersedes` or the older one's
    `superseded_by`."""
    from mitra import corpus
    only_newer = [dataclasses.replace(d, superseded_by=None) for d in docs]
    only_older = [dataclasses.replace(d, supersedes=None) for d in docs]
    for variant in (only_newer, only_older):
        assert corpus.validity_intervals(variant)["warranty-v1"] == ("2025-01-01", "2026-04-01")


def test_step2_missing_successor_is_an_error(docs):
    """If warranty v2 failed to load, v1 must not silently become current (the M6 incident)."""
    from mitra import corpus
    without_v2 = [d for d in docs if d.doc_id != "warranty-v2"]
    with pytest.raises(ValueError):
        corpus.validity_intervals(without_v2)


def test_step2_chunks_carry_the_interval(chunks):
    v1 = [c for c in chunks if c.doc_id == "warranty-v1"]
    assert len(v1) == 9 and all((c.valid_from, c.valid_to) == ("2025-01-01", "2026-04-01") for c in v1)
    current = [c for c in chunks if c.valid_to is None]
    assert len(current) == 173, "173 chunks are current: all but warranty v1's nine"
