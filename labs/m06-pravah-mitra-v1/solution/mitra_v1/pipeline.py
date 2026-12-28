"""What every run needs before generation: lab 5's chunks, vectors and pgvector table, the runs, the query plans
(with recorded or live rewrites) and the vectors of every text the plans search with."""
from __future__ import annotations

import json
from dataclasses import dataclass, field

import numpy as np

from . import config as C
from . import prompts as P
from . import rewrite, vectors
from .recording import Recorded, live_client
from .retrieve import Retriever
from mitra import corpus, embed, store  # noqa: E402  (config has put lab 5's package on the path)
from mitra import evaluate as E5  # noqa: E402


def load_split() -> dict[str, str]:
    """{question id: "dev" | "test"} from split.json (defined once; see its "rule")."""
    s = json.loads(C.SPLIT.read_text(encoding="utf-8"))
    return {**{q: "dev" for q in s["dev"]}, **{q: "test" for q in s["test"]}}


@dataclass
class World:
    docs: list
    chunks: list
    by_id: dict
    questions: list[dict]
    split: dict[str, str]
    conn: object = None
    retriever: Retriever | None = None
    plans: dict = field(default_factory=dict)         # (question id, condense, translate) -> QueryPlan
    info: dict = field(default_factory=dict)          # where the vectors came from
    index: dict = field(default_factory=dict)         # store.setup()'s report
    rewrite_calls: int = 0                            # live rewrite calls made in this run
    rewrite_missing: list[str] = field(default_factory=list)
    query_texts: list[str] = field(default_factory=list)   # every searched text with its embedding prompt


def rewrite_clients(path, live) -> dict:
    """One recorder per rewrite prompt (the prompt id is part of the key), all in one file."""
    return {pid: Recorded(path, live, C.REWRITE_MODEL, pid) for pid in (P.CONDENSE, P.TRANSLATE)}


def make_plans(w: World, settings: list[C.Settings], clients: dict, todo=None) -> None:
    """A query plan per question and per combination of the condense and translate flags in `settings`. Until step
    3 is written, every plan searches with the question as typed (and the report says so)."""
    prompts = (P.load_prompt(P.CONDENSE), P.load_prompt(P.TRANSLATE))
    combos = sorted({(s.condense, s.translate) for s in settings})
    for q in w.questions:
        for condense, translate in combos:
            rw = rewrite.Rewriter(clients, *prompts, qid=q["id"])
            try:
                plan = rewrite.plan_query(q["question"], q.get("history", []), condense, translate, rw)
            except (LookupError, NotImplementedError) as e:   # a missing recording, or step 3 not written yet
                if isinstance(e, NotImplementedError):
                    if todo is not None:
                        todo.add(e, "step 3: the query plan of every run, so no condensing or translation")
                else:
                    w.rewrite_missing.append(f"{q['id']}: {e}")
                plan = rewrite.QueryPlan(language=rewrite.detect_language(q["question"]), question=q["question"],
                                         dense=[q["question"]], lexical=q["question"])
            plan.calls = list(rw.calls)
            w.plans[(q["id"], condense, translate)] = plan
    w.rewrite_calls = sum(getattr(c, "calls", 0) for c in clients.values())


def build(todo, settings: list[C.Settings], live: bool = False, record: bool = False, reembed: bool = False,
          only: set[str] | None = None, chunks: list | None = None, vector_fixtures=(), vector_cache=None,
          rewrites=None) -> World:
    """The index and the plans. `chunks` replaces lab 5's chunks (the M6 checkpoint builds its own index), with
    `vector_fixtures` and `vector_cache` for their vectors; `rewrites` replaces the rewrite recording's path."""
    docs = corpus.load_documents()
    if chunks is None:
        E5.unwritten_steps(docs, todo)                    # lab 5's own steps, if MITRA_V0 is your starter
        chunks = corpus.build_chunks(docs)
    by_id = {c.id: c for c in chunks}
    questions = corpus.load_questions()
    if only:
        questions = [q for q in questions if q["id"] in only]
    w = World(docs=docs, chunks=chunks, by_id=by_id, questions=questions, split=load_split())
    path = rewrites or (C.FIXTURES / "rewrites.jsonl" if (record or not live) else C.OUT / "rewrites.jsonl")
    llm = live_client(C.REWRITE_MODEL) if (live or record) else None
    make_plans(w, settings, rewrite_clients(path, llm), todo)
    emb = embed.Embedder()
    texts = [emb.document(c.title, c.embed_text) for c in chunks]
    queries = sorted({t for p in w.plans.values() for t in p.dense})
    w.query_texts = [emb.query(t) for t in queries]
    vecs, w.info = vectors.embed_texts(texts + w.query_texts, reembed=reembed, fixtures=vector_fixtures,
                                       cache=vector_cache)
    w.info["queries"] = len(queries)
    qvec = dict(zip(queries, vecs[len(chunks):], strict=True))
    w.conn = store.connect()
    w.index = store.setup(w.conn, chunks, vecs[:len(chunks)])
    if w.index.get("missing"):
        todo.items.setdefault(w.index["missing"], "row-level security (lab 5, step 3a)")

    def vector_of(text: str) -> np.ndarray:
        return qvec[text]

    w.retriever = Retriever(w.conn, by_id, vector_of)
    return w
