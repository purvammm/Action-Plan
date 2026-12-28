"""Step 2: search_manual is an exact in-memory search over lab 5's index with lab 5's filters (manual.py, top_k)."""
from __future__ import annotations

import json

import numpy as np
import pytest

from pravah_mcp import config


def chunk(cid, access="public", valid_from="2026-04-01", valid_to=None):
    from pravah_mcp.manual import Chunk
    return Chunk(id=cid, doc_id=cid.split("#")[0], title=cid, doc_title="Doc", version="1", valid_from=valid_from,
                 valid_to=valid_to, access=access, language="en", text="...")


def unit(*rows):
    v = np.asarray(rows, dtype=np.float32)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


PUBLIC = frozenset({"public"})


def test_nearest_first_with_the_similarity():
    from pravah_mcp.manual import top_k
    chunks = [chunk("a#x"), chunk("b#y"), chunk("c#z")]
    vectors = unit([1, 0], [0.6, 0.8], [0, 1])
    hits = top_k(vectors, chunks, unit([1, 0.1])[0], as_of="2027-01-11", access=PUBLIC, k=2)
    assert [i for i, _ in hits] == [0, 1]
    assert all(isinstance(s, float) for _, s in hits) and hits[0][1] == pytest.approx(0.995, abs=1e-3)


def test_staff_only_and_out_of_date_chunks_never_reach_a_customer():
    from pravah_mcp.manual import top_k
    chunks = [chunk("bulletin#staff", access="staff"), chunk("warranty-v1#old", valid_from="2025-01-01",
                                                             valid_to="2026-04-01"),
              chunk("warranty-v2#new"), chunk("future#doc", valid_from="2027-02-01")]
    vectors = unit([1, 0], [1, 0], [0.5, 0.5], [1, 0])
    q = unit([1, 0])[0]
    assert [i for i, _ in top_k(vectors, chunks, q, as_of="2027-01-11", access=PUBLIC, k=5)] == [2]
    staff = top_k(vectors, chunks, q, as_of="2027-01-11", access=frozenset({"public", "staff"}), k=5)
    assert [i for i, _ in staff] == [0, 2]
    as_of_2025 = top_k(vectors, chunks, q, as_of="2025-06-30", access=PUBLIC, k=5)
    assert [i for i, _ in as_of_2025] == [1], "valid_from <= as_of < valid_to"


def test_ties_are_broken_by_chunk_id_like_lab_5s_sql():
    from pravah_mcp.manual import top_k
    chunks = [chunk("b#two"), chunk("a#one"), chunk("c#three")]
    vectors = unit([1, 0], [1, 0], [1, 0])
    assert [i for i, _ in top_k(vectors, chunks, unit([1, 0])[0], as_of="2027-01-11", access=PUBLIC, k=3)] == [1, 0, 2]


def test_the_chunks_are_lab_5s_chunks():
    from pravah_mcp.manual import differences_from_lab5, load_chunks
    chunks = load_chunks()
    assert len(chunks) == 182
    assert differences_from_lab5(chunks) == [], "chunk ids and texts must match m05-pravah-mitra-v0/fixtures/chunks.json"


@pytest.fixture(scope="module")
def index():
    if not (config.M05 / "fixtures" / "embeddings.npz").exists():
        pytest.skip("lab 5's fixtures/embeddings.npz is not here (a downloaded lab): clone the repository")
    from pravah_mcp.manual import ManualIndex
    return ManualIndex.load(allow_embedding=False)


def test_the_search_returns_what_lab_5s_pgvector_index_returned(index):
    """All 81 recorded retrievals of lab 5 (80 questions and the adviser's repeat), top 5 in the same order."""
    questions = {q["id"]: q for q in map(json.loads, (config.DATA / "rag-questions.jsonl").read_text().splitlines())}
    runs = [json.loads(line) for line in (config.M05 / "fixtures" / "answers.jsonl").read_text().splitlines()]
    recorded = {(r["key"].split("|")[2], r["key"].split("|")[3]): r["chunks"] for r in runs}
    assert len(recorded) == 81
    same = [key for key, ids in recorded.items()
            if [c.id for c, _ in index.search(questions[key[0]]["question"], as_of="2026-12-25",
                                              role="customer" if key[1] == "customer" else "staff", k=5)] == ids]
    assert len(same) == 81, f"different from lab 5: {sorted(set(recorded) - set(same))}"


def test_customers_get_neither_the_staff_bulletin_nor_the_old_warranty(index):
    adviser_question = next(q["question"] for q in map(json.loads, (config.DATA / "rag-questions.jsonl")
                                                         .read_text().splitlines()) if q["id"] == "RQ-036")
    assert not [c.id for c, _ in index.search(adviser_question, as_of="2027-01-11", role="customer", k=5)
                if c.doc_id == "SB-2026-002"]
    assert [c.id for c, _ in index.search(adviser_question, as_of="2027-01-11", role="staff", k=1)] == \
        ["SB-2026-002#affected"]
    probe = "How long is the battery warranty on a Swift Pro?"           # lab 5's "as of" probe, in its fixture
    today = [c.id for c, _ in index.search(probe, as_of="2027-01-11", k=5)]
    assert today[0] == "warranty-v2#coverage-periods" and not [i for i in today if i.startswith("warranty-v1")]
    assert index.search(probe, as_of="2025-06-30", role="staff", k=1)[0][0].id == "warranty-v1#coverage-periods"
