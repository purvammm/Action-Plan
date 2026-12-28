"""The manual expert's search: lab 6's shipped retrieval over an in-memory index, so nothing needs a database.

Lab 6 (Pravah Mitra v1) searches lab 5's pgvector table and a BM25 index over the rows the session may read, fuses
the two with weights 0.8 and 0.2 after min-max, and rewrites what it searches with: a follow-up is condensed into a
standalone question, and Hindi or Hinglish is translated into English for BM25 while the vectors search with both
texts. This module keeps every one of those decisions and replaces only the storage:

- the chunks are lab 5's 182, rebuilt from labs/data/pravah/docs with lab 5's chunker (`mitra.corpus`);
- each chunk's vector is lab 5's recorded one (`embeddinggemma:300m`, 768 dimensions), found by lab 5's cache key;
- lab 5's SQL filters become two Python conditions: the caller's access level, and the request date between the
  document's `valid_from` and `valid_to`, so a staff bulletin or the superseded warranty v1 never scores;
- the dense leg is a dot product over a 182 x 768 array (exact search, well under a millisecond here).

Search texts need vectors too. Lab 5 recorded its 80 questions and lab 6 its rewrites; the texts of the M9
conversations are recorded in fixtures/query-embeddings.npz. A new text is embedded through Ollama when the run is
live and kept in .cache/; a replay never calls Ollama and stops with a clear error when a vector is missing.
"""
from __future__ import annotations

import json
import time
from dataclasses import dataclass, field
from typing import Any

import numpy as np

from . import config, deps  # noqa: F401  (labs 5 and 6 on the path)

from mitra import corpus, embed as E  # noqa: E402  (lab 5)
from mitra_v1 import config as V1  # noqa: E402  (lab 6)
from mitra_v1 import hybrid, lexical  # noqa: E402
from mitra_v1.rewrite import QueryPlan, Rewriter, added_entities, plan_query  # noqa: E402

ACCESS = {"customer": frozenset({"public"}), "staff": frozenset({"public", "staff"})}
LAB5_VECTORS, LAB5_META = V1.V0_FIXTURES / "embeddings.npz", V1.V0_FIXTURES / "embeddings.json"
LAB6_VECTORS = V1.FIXTURES / "query-embeddings.npz"
MY_VECTORS = config.CACHE / "embeddings.npz"


class MissingVector(LookupError):
    """A replay needed the vector of a search text that was never recorded."""


@dataclass
class Hit:
    chunk: Any                           # lab 5's corpus.Chunk
    score: float

    @property
    def section(self) -> str:
        """doc_id#section_id, the form the scenarios name (a split table's pieces share their section)."""
        return f"{self.chunk.doc_id}#{self.chunk.section_id}"


@dataclass
class Search:
    plan: QueryPlan
    hits: list[Hit]
    vectors: dict[str, str] = field(default_factory=dict)      # search text -> where its vector came from


class QueryVectors:
    """Unit vectors for search texts, by lab 5's cache key: lab 5's fixture, lab 6's, this lab's, .cache/, Ollama."""

    def __init__(self, live: bool = False, record: bool = False) -> None:
        self.emb = E.Embedder()
        self.digest = E.recorded_digest(LAB5_META) or ""
        self.live, self.record = live, record
        self.store: dict[str, np.ndarray] = {}
        for path in (LAB5_VECTORS, LAB6_VECTORS, config.QUERY_VECTORS, MY_VECTORS):
            self.store.update(E.load(path))
        self.embedded: dict[str, np.ndarray] = {}
        self._checked = False

    def key(self, text: str) -> str:
        return E.key(self.emb, self.digest, self.emb.query(text))

    def _check_model(self) -> None:
        """Never mix vectors from two builds of the embedding model (lab 5's rule)."""
        if self._checked:
            return
        _, digest = E.ollama_info(self.emb.model)
        if digest is None:
            raise MissingVector(f"Ollama at {config.OLLAMA_HOST} has no {self.emb.model}: start Ollama and run "
                                f"`ollama pull {self.emb.model}`")
        if digest != self.digest:
            raise MissingVector(f"your {self.emb.model} has digest {digest[:12]}, the recorded chunk vectors "
                                f"{self.digest[:12]}: mixing two builds would make the scores meaningless")
        self._checked = True

    def __call__(self, text: str) -> tuple[np.ndarray, str]:
        k = self.key(text)
        if k in self.store:
            return E.unit16(self.store[k][None, :])[0], "recorded"
        if not self.live:
            raise MissingVector(f"no recorded vector for the search text {text[:60]!r}: run with --live to embed it")
        self._check_model()
        vec = E.embed_ollama(self.emb, [self.emb.query(text)]).astype(np.float16)[0]
        self.store[k] = self.embedded[k] = vec
        E.save(MY_VECTORS, {**E.load(MY_VECTORS), k: vec})
        if self.record:                        # maintainers: keep it with the model-call recordings
            E.save(config.QUERY_VECTORS, {**E.load(config.QUERY_VECTORS), k: vec})
            meta = config.QUERY_VECTORS.with_suffix(".json")
            old = json.loads(meta.read_text(encoding="utf-8")) if meta.exists() else {}
            meta.write_text(json.dumps({
                "what": "Unit vectors for the manual expert's search texts in the M9 conversations that labs 5 and "
                        "6 did not record, keyed by mitra.embed.key()",
                "backend": "ollama", "model": self.emb.model, "digest": self.digest, "dimensions": self.emb.dims,
                "query_prompt": self.emb.query_prompt, "truncate": False,
                "vectors": len(E.load(config.QUERY_VECTORS)), "first_recorded": old.get("first_recorded",
                                                                                        time.strftime("%Y-%m-%d")),
                "recorded": time.strftime("%Y-%m-%d"),
                "stored_as": "float16; cast to float32 and re-normalised before use"}, indent=2) + "\n",
                encoding="utf-8")
        return E.unit16(vec[None, :])[0], "embedded"


class ManualIndex:
    """Lab 5's chunks and recorded vectors in memory, searched the way lab 6's v1 searches them."""

    def __init__(self, chunks: list[Any], vectors: np.ndarray) -> None:
        self.chunks, self.vectors = chunks, vectors
        self._bm25: dict[tuple[str, str], lexical.BM25] = {}

    @classmethod
    def load(cls) -> "ManualIndex":
        chunks = corpus.build_chunks(corpus.load_documents(config.DATA / "docs"))
        emb, digest = E.Embedder(), E.recorded_digest(LAB5_META) or ""
        recorded = E.load(LAB5_VECTORS)
        missing = [c.id for c in chunks if E.key(emb, digest, emb.document(c.title, c.embed_text)) not in recorded]
        if missing:
            raise SystemExit(f"{len(missing)} chunks have no recorded vector in {LAB5_VECTORS} (for example "
                             f"{missing[0]}): lab 5's fixtures and labs/data/pravah/docs must match")
        vectors = E.unit16(np.stack([recorded[E.key(emb, digest, emb.document(c.title, c.embed_text))]
                                     for c in chunks]))
        return cls(chunks, vectors)

    def readable(self, role: str, as_of: str) -> list[int]:
        """Indices of the chunks `role` may read on `as_of`: lab 5's row-level security and date filter."""
        allowed = ACCESS.get(role, ACCESS["customer"])
        return [i for i, c in enumerate(self.chunks)
                if c.access in allowed and c.valid_from <= as_of and (c.valid_to is None or c.valid_to > as_of)]

    def bm25(self, role: str, as_of: str) -> lexical.BM25:
        key = (role, as_of)
        if key not in self._bm25:
            self._bm25[key] = lexical.BM25([lexical.tokenize(self.chunks[i].embed_text)
                                            for i in self.readable(role, as_of)])
        return self._bm25[key]

    # ------------------------------------------------------------------------------------------- step 5
    def search(self, plan: QueryPlan, query_vectors: list[np.ndarray], role: str, as_of: str,
               k: int = config.MANUAL_K) -> list[Hit]:
        """Step 5: lab 6's v1 ranking in NumPy, over the chunks `role` may read on `as_of` only.

        ids = self.readable(role, as_of). The dense score of a chunk is its best dot product with any of the query
        vectors (each is a unit vector, so that is the cosine); the lexical score is
        self.bm25(role, as_of).scores(lexical.tokenize(plan.lexical)), in the same order as ids. Fuse them with
        hybrid.weighted(dense, lex, V1.ALPHA), rank with hybrid.order() over the chunk ids (ties broken by id),
        and return the first k as Hit(chunk, fused score).
        """
        ids = self.readable(role, as_of)
        dense = np.max(np.stack([self.vectors[ids] @ q for q in query_vectors]), axis=0)
        lex = self.bm25(role, as_of).scores(lexical.tokenize(plan.lexical))
        fused = hybrid.weighted(dense, lex, V1.ALPHA)
        position = {self.chunks[i].id: n for n, i in enumerate(ids)}
        ranking = hybrid.order([self.chunks[i].id for i in ids], fused)[:k]
        return [Hit(self.chunks[ids[position[cid]]], float(fused[position[cid]])) for cid in ranking]


def retrieve(index: ManualIndex, vectors: QueryVectors, question: str, history: list[dict[str, str]],
             rewriter: Rewriter, role: str, as_of: str, task: str | None = None) -> Search:
    """Lab 6's v1 query plan (condense follow-ups, translate Hindi and Hinglish), then the search.

    With a team there is one more rewrite: the supervisor's task for the manual expert. It joins the search texts
    (one more vector, and BM25 reads it too) unless it adds a code, model, centre or brand that the conversation
    does not contain, lab 6's rule for every rewrite. "Does the warranty cover replacing my brake pads?" then finds
    the warranty policy's exclusions first, where the customer's words alone found the price list and the manuals.
    """
    plan = plan_query(question, history, condense=True, translate=True, rewriter=rewriter)
    if task and task.strip() != question.strip():
        conversation = " ".join([*(h["content"] for h in history), question])
        extra = added_entities(conversation, task)
        if extra:
            plan.refused.append(f"task: {', '.join(extra)}")
        else:
            plan.dense = [*plan.dense, task]
            plan.lexical = f"{plan.lexical} {task}"
    found = [vectors(text) for text in plan.dense]
    hits = index.search(plan, [v for v, _ in found], role, as_of)
    return Search(plan, hits, {text: source for text, (_, source) in zip(plan.dense, found, strict=True)})


def prompts():
    """Lab 6's rewrite prompts, from lab 6's prompts/ folder."""
    from mitra_v1.prompts import CONDENSE, TRANSLATE, load_prompt
    return load_prompt(CONDENSE), load_prompt(TRANSLATE)
