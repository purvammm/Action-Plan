"""Hybrid retrieval keeps lab 5's guarantees: the BM25 leg indexes only the rows that the session's database role may
read on the request's date, so fusion, the router and the reranker can only reorder what PostgreSQL allowed. These
tests run on a scratch table (they need PostgreSQL; verify.sh has one)."""
from __future__ import annotations

import numpy as np

DIMS = 768


def unit(i: int) -> np.ndarray:
    v = np.zeros(DIMS, dtype=np.float32)
    v[i] = 1.0
    return v


def make_chunk(cid, text, access="public", valid_from="2026-04-01", valid_to=None):
    from mitra.corpus import Chunk
    doc, _, sid = cid.partition("#")
    return Chunk(id=cid, doc_id=doc, section_id=sid, section=cid, title=sid, doc_title=doc, version="1",
                 valid_from=valid_from, valid_to=valid_to, models=("swift",), language="en", access=access,
                 source_type="manual", text=text)


def test_bm25_sees_only_rows_the_role_may_read_today(pg):
    from mitra import store
    from mitra_v1 import config as C
    from mitra_v1.retrieve import Retriever
    from mitra_v1.rewrite import QueryPlan
    rows = [make_chunk("manual#brakes", "rear brake sensor check at every service"),
            make_chunk("bulletin#connector", "rear brake sensor connector inspection procedure", access="staff"),
            make_chunk("policy-v1#claims", "report a rear brake sensor fault within 15 days",
                       valid_from="2025-01-01", valid_to="2026-04-01"),
            make_chunk("policy-v2#claims", "report a fault within 30 days")]
    store.setup(pg, rows, np.stack([unit(i) for i in range(len(rows))]))
    by_id = {c.id: c for c in rows}
    r = Retriever(pg, by_id, lambda text: unit(1))
    assert r.readable(store.Session("customer")) == ["manual#brakes", "policy-v2#claims"]
    assert r.readable(store.Session("staff")) == ["bulletin#connector", "manual#brakes", "policy-v2#claims"]
    assert r.bm25(store.Session("customer")).n == 2, "no document frequency from rows the customer cannot read"
    plan = QueryPlan(language="en", question="brake sensor connector", dense=["brake sensor connector"],
                     lexical="brake sensor connector")
    got = r.retrieve(C.V1_SETTINGS, store.Session("customer"), plan)
    assert set(got.ids) == {"manual#brakes", "policy-v2#claims"}, "the dense vector points at the staff row"
    staff = r.retrieve(C.V1_SETTINGS, store.Session("staff"), plan)
    assert staff.ids[0] == "bulletin#connector"
