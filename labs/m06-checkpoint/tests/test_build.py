"""The index build's guard rails (tasks 3, 4 and 6). They run on the documents only, before anything is embedded or
published, which is where a check is cheapest: a failing test here stops the job before customers see the index."""
from __future__ import annotations

import datetime as dt
import re

import pytest

HEADER = "| Code | Item | Swift (₹) | Swift Pro (₹) | Fitting labour (₹) | Notes |"
ROW = re.compile(r"^\| [A-Z]{3}-\d{2} \|", re.M)


def test_the_build_refuses_a_superseded_document_that_would_be_current(ingest):
    """The planted state: the 2025 archive's copy of warranty v1 (superseded_by: null) merged into the sources."""
    from checkpoint import env
    docs = ingest.load_documents([env.DATA / "docs", env.ARCHIVE])
    with pytest.raises(ValueError):
        ingest.validate(docs)


def test_the_build_refuses_when_an_expected_document_is_missing(ingest):
    """The launch-week incident of M6: warranty v2 failed to load, so v1 looked current."""
    docs = [d for d in ingest.load_documents() if d.doc_id != "warranty-v2"]
    with pytest.raises(ValueError):
        ingest.validate(docs)


def test_the_build_accepts_the_published_documents(ingest):
    ingest.validate(ingest.load_documents())


def test_no_superseded_document_is_current_in_the_index(ingest):
    from checkpoint import env, harness
    superseded = set(harness.registry())
    today = env.C6.TODAY
    current = [c.id for c in ingest.build_chunks(ingest.load_documents()) if c.doc_id in superseded
               and c.valid_from <= today and (c.valid_to is None or c.valid_to > today)]
    assert not current, f"superseded chunks would reach customers: {current[:3]}"


def test_sections_stay_whole_and_every_price_piece_has_its_header(ingest):
    chunks = ingest.build_chunks(ingest.load_documents())
    crossing = [c.id for c in chunks if re.search(r"^## .+\{#", c.text, re.M)]
    assert not crossing, f"chunks that run into the next section (a heading inside the text): {crossing[:3]}"
    pieces = [c for c in chunks if ROW.search(c.text)]
    assert pieces and all(HEADER in c.text for c in pieces), \
        f"price rows without their column names: {[c.id for c in pieces if HEADER not in c.text][:3]}"
    assert sum(len(ROW.findall(c.text)) for c in pieces) == 58, "every one of the 58 rows, each once"


def test_the_monitor_flags_superseded_chunks_and_the_canaries_are_the_traps(monitor):
    from checkpoint import harness
    retrieved = {"RQ-013|customer": ["warranty-v1#claims", "warranty-v2#claims"],
                 "RQ-015|customer": ["price-list-2026#price-table/1"]}
    assert monitor.stale_sources(retrieved, {"warranty-v1"}) == {"RQ-013|customer": ["warranty-v1#claims"]}
    assert monitor.stale_source_rate(retrieved, {"warranty-v1"}) == 0.5
    assert monitor.stale_source_rate({}, {"warranty-v1"}) == 0.0
    assert set(monitor.CANARIES) == set(harness.trap_ids()), "the twelve trap questions, as canaries"


def test_the_manifest_matches_the_published_documents():
    """The register itself: every published document once, warranty v1 marked superseded by v2."""
    import yaml
    from checkpoint import env
    from mitra import corpus
    listed = yaml.safe_load(env.MANIFEST.read_text(encoding="utf-8"))["documents"]
    docs = {d.doc_id: d for d in corpus.load_documents()}
    assert sorted(x["doc_id"] for x in listed) == sorted(docs)
    v1 = next(x for x in listed if x["doc_id"] == "warranty-v1")
    assert v1["superseded_by"] == "warranty-v2"
    assert all(str(x["version"]) == docs[x["doc_id"]].version for x in listed)
    assert all(dt.date.fromisoformat(str(x["effective"])) for x in listed)
