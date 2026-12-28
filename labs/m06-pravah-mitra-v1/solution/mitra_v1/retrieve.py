"""The v1 retriever: lab 5's pgvector search and a BM25 leg over the same readable rows, fused, optionally routed and
reranked, top K to the prompt.

Permissions and dates stay in the database. The dense leg is lab 5's `store.search()` (row-level security through
SET LOCAL ROLE, the effective-date filter in the query); the lexical leg indexes only the ids that the same role may
read on the same date, asked from PostgreSQL. Fusion, the router and the reranker can only reorder chunks that both
the database and the date filter allowed, so no configuration can leak a staff-only bulletin or a superseded policy.
"""
from __future__ import annotations

import datetime as dt
from dataclasses import dataclass, field

import numpy as np

from . import config as C
from . import hybrid, lexical
from .rewrite import QueryPlan
from mitra import store  # noqa: E402  (config has put lab 5's package on the path)

READABLE_SQL = (f"SELECT id FROM {C.TABLE} WHERE valid_from <= %(as_of)s AND (valid_to IS NULL OR valid_to > %(as_of)s) "
                "ORDER BY id")


def windowed(dense: np.ndarray, lex: np.ndarray, alpha: float, n: int) -> np.ndarray:
    """Weighted fusion as a larger index would run it: each leg returns its top n, min-max runs over that window,
    and a chunk outside a leg's window gets nothing from that leg."""
    out = np.zeros(len(dense))
    for weight, s in ((alpha, dense), (1 - alpha, lex)):
        top = np.argsort(-s, kind="stable")[:n]
        out[top] += weight * hybrid.minmax(s[top])
    return out


@dataclass
class Retrieval:
    """What one configuration retrieved for one run."""
    ids: list[str]                                   # the first RANKING_DEPTH chunk ids, best first
    stages: dict = field(default_factory=dict)       # per-stage top ids and timings, for the report and the trace
    missing_rerank: bool = False                     # the reranker variant had no recorded scores for this run

    @property
    def hits(self) -> list[str]:
        return self.ids[:C.K]


class Retriever:
    """Caches per session what does not depend on the question: the readable ids, and the BM25 index over them."""

    def __init__(self, conn, by_id: dict, vector_of):
        self.conn, self.by_id, self.vector_of = conn, by_id, vector_of
        self._readable: dict[tuple[str, str], list[str]] = {}
        self._bm25: dict[tuple[str, str], lexical.BM25] = {}
        self._dense: dict[tuple[str, str, str], np.ndarray] = {}

    def readable(self, session: store.Session) -> list[str]:
        key = (session.role, session.as_of)
        if key not in self._readable:
            rows = store.as_role(self.conn, session, READABLE_SQL, {"as_of": dt.date.fromisoformat(session.as_of)})
            self._readable[key] = [r[0] for r in rows]
        return self._readable[key]

    def bm25(self, session: store.Session) -> lexical.BM25:
        key = (session.role, session.as_of)
        if key not in self._bm25:
            self._bm25[key] = lexical.BM25([lexical.tokenize(self.by_id[i].embed_text) for i in self.readable(session)])
        return self._bm25[key]

    def dense(self, session: store.Session, text: str) -> np.ndarray:
        """Cosine similarity of every readable chunk with `text`, from pgvector, in readable() order."""
        key = (session.role, session.as_of, text)
        if key not in self._dense:
            ids = self.readable(session)
            found = dict(store.search(self.conn, self.vector_of(text), session, len(ids)))
            self._dense[key] = np.array([1.0 - found[i] for i in ids])
        return self._dense[key]

    def retrieve(self, s: C.Settings, session: store.Session, plan: QueryPlan, reranker=None,
                 run_key: str = "") -> Retrieval:
        """One run under one configuration. `plan` must come from plan_query() with the same condense and
        translate flags as `s`."""
        ids = self.readable(session)
        stages: dict = {}
        if s.vectors:
            dense = np.max([self.dense(session, t) for t in plan.dense], axis=0)
            stages["dense"] = hybrid.order(ids, dense)[:C.RANKING_DEPTH]
        if s.lexical:
            lex = self.bm25(session).scores(lexical.tokenize(plan.lexical))
            stages["lexical"] = hybrid.order(ids, lex)[:C.RANKING_DEPTH]
        if s.vectors and s.lexical and s.fusion == "weighted" and s.window:
            ranking = hybrid.order(ids, windowed(dense, lex, s.alpha, s.window))
        elif s.vectors and s.lexical and s.fusion == "weighted":
            ranking = hybrid.order(ids, hybrid.weighted(dense, lex, s.alpha))
        elif s.vectors and s.lexical and s.fusion == "rrf":
            ranking = hybrid.rrf([hybrid.order(ids, dense), hybrid.order(ids, lex)], k=s.rrf_k)
        elif s.vectors:
            ranking = hybrid.order(ids, dense)
        else:
            ranking = hybrid.order(ids, lex)
        stages["fused"] = ranking[:C.RANKING_DEPTH]
        if s.router:
            pinned = hybrid.route_codes(plan.search, set(ids))
            ranking = hybrid.pin(ranking, pinned)
            stages["pinned"] = pinned
        out = Retrieval(ids=ranking[:C.RANKING_DEPTH], stages=stages)
        if s.rerank:
            depth = s.rerank
            cands = ranking[:max(depth, 20)]
            scores = reranker.scores(run_key, plan.search, cands, self.by_id) if reranker else None
            if scores is None:
                out.missing_rerank = True
            else:
                head = cands[:depth]
                sc = dict(zip(cands, scores, strict=True))
                reordered = sorted(head, key=lambda c: (-sc[c], c))
                out.ids = (reordered + [c for c in ranking if c not in head])[:C.RANKING_DEPTH]
                stages["reranked"] = out.ids
                stages["rerank_seconds"] = reranker.seconds(run_key, plan.search, cands, depth)
        return out
