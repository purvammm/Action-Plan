"""The gate's in-memory retrieval returns exactly what lab 6's PostgreSQL retrieval returns, on all 150 items.

Lab 6 retrieves from lab 5's pgvector table: row-level security and the date filter decide which rows a customer may
read, and pgvector computes the cosine distance over halfvec values. The gate replays that in memory so that CI needs
no database. This test loads the same chunks and vectors into PostgreSQL, runs lab 6's own Retriever with the same
query plans, and compares the ten best chunk ids of every golden item. It needs PostgreSQL with pgvector and is
skipped without it.
"""
from __future__ import annotations


def test_memory_retrieval_matches_postgres(pg, items):
    from evalgate import config as C
    from evalgate.system import CUSTOMER, System
    from mitra import store
    from mitra_v1.retrieve import Retriever

    system = System(C.release()["answer_prompt"], C.release()["generator"], mode="replay")
    runs = system.prepare(items)
    assert not [r.error for r in runs if r.error], "every plan and vector replays from fixtures/"
    vec = system.vectors
    info = store.setup(pg, system.chunks, vec.unit([vec.emb.document(c.title, c.embed_text) for c in system.chunks]))
    assert info["rls"] and info["rows"] == len(system.chunks)
    in_pg = Retriever(pg, system.by_id, lambda text: vec.unit([vec.emb.query(text)])[0])
    differ = [r.id for r in runs if in_pg.retrieve(C.RETRIEVAL, CUSTOMER, r.plan).ids != r.retrieval.ids]
    assert not differ, f"in-memory and PostgreSQL retrieval differ for {differ}"
    assert in_pg.readable(CUSTOMER) == system.retriever.readable(CUSTOMER)
