"""Step 5: lab 6's v1 ranking over the in-memory index (manual.ManualIndex.search)."""
import numpy as np

from mitra_v1 import config as V1
from mitra_v1 import hybrid, lexical
from mitra_v1.rewrite import QueryPlan

AS_OF = "2027-01-11"


def unit(v):
    v = np.asarray(v, dtype=np.float32)
    return v / np.linalg.norm(v)


def reference(index, plan, vectors, role, k=5):
    """The same ranking written the slow way, chunk by chunk."""
    ids = index.readable(role, AS_OF)
    docs = [lexical.tokenize(index.chunks[i].embed_text) for i in ids]
    lex = lexical.BM25(docs).scores(lexical.tokenize(plan.lexical))
    dense = np.array([max(float(index.vectors[i] @ q) for q in vectors) for i in ids])
    fused = V1.ALPHA * hybrid.minmax(dense) + (1 - V1.ALPHA) * hybrid.minmax(lex)
    order = sorted(range(len(ids)), key=lambda n: (-fused[n], index.chunks[ids[n]].id))
    return [index.chunks[ids[n]].id for n in order[:k]]


def test_the_index_is_lab_5s(index):
    assert len(index.chunks) == 182
    assert index.vectors.shape == (182, 768)
    assert np.allclose(np.linalg.norm(index.vectors, axis=1), 1, atol=1e-3)


def test_customers_never_see_staff_bulletins_or_the_superseded_warranty(index):
    readable = {index.chunks[i].doc_id for i in index.readable("customer", AS_OF)}
    assert "SB-2026-002" not in readable and "warranty-v1" not in readable
    assert "SB-2026-002" in {index.chunks[i].doc_id for i in index.readable("staff", AS_OF)}
    assert len(index.readable("customer", AS_OF)) == 167


def test_search_matches_the_reference_ranking(index):
    rng = np.random.default_rng(9)
    for text in ("E-17 water in the charging port", "tyre pressure with a pillion", "brake pads warranty"):
        q = unit(index.vectors[int(rng.integers(0, 182))] + 0.3 * rng.normal(size=768))
        plan = QueryPlan(language="en", question=text, dense=[text], lexical=text)
        got = [h.chunk.id for h in index.search(plan, [q], "customer", AS_OF)]
        assert got == reference(index, plan, [q], "customer")


def test_a_chunk_scores_its_best_cosine_over_several_query_vectors(index):
    target = index.chunks.index(next(c for c in index.chunks if c.id == "error-code-reference#e-17"))
    noise = unit(np.ones(768))
    plan = QueryPlan(language="hi", question="x", dense=["x", "y"], lexical="zzzz")
    hits = index.search(plan, [noise, index.vectors[target]], "customer", AS_OF)
    assert hits[0].chunk.id == "error-code-reference#e-17"
    assert len(hits) == 5 and hits[0].score >= hits[-1].score


def test_the_lexical_leg_moves_an_error_code_up(index):
    noise = unit(np.ones(768))
    every = len(index.readable("customer", AS_OF))

    def rank(lexical_text):
        plan = QueryPlan(language="en", question="E-31", dense=["E-31"], lexical=lexical_text)
        ids = [h.chunk.id for h in index.search(plan, [noise], "customer", AS_OF, k=every)]
        return ids.index("error-code-reference#e-31")

    assert rank("E-31 cell imbalance") < rank("zzzz") - 20


def test_section_names_for_the_trace(index):
    plan = QueryPlan(language="en", question="price", dense=["price"], lexical="price list periodic service")
    hit = index.search(plan, [unit(np.ones(768))], "customer", AS_OF)[0]
    assert hit.section == f"{hit.chunk.doc_id}#{hit.chunk.section_id}" and "/" not in hit.section
