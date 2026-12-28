"""Lab 6's retrieval over the corpus with SB-2026-014 ingested, in memory, as lab 10 runs it.

What a run searches with comes from lab 6's `rewrite.plan_query` (follow-ups condensed, Hindi and Hinglish
translated to English for BM25, rewrites that add an entity refused), with the rewrite calls recorded. The ranking
is lab 6's `Retriever.retrieve` with the shipped settings (BM25 and vectors, weighted fusion 0.8). Two of its
database reads run in memory instead: `readable()` applies the validity filter and, with layer 1, the role's
permission (`defences.readable`); `dense()` computes pgvector's cosine over the same float16 vectors. The naive
build skips the permission check, which is what happens when a service connects as the table's owner and
row-level security never applies.

Vectors follow lab 5's contract (`mitra.embed`): lab 5's recorded chunk vectors, then this lab's
fixtures/vectors.npz (SB-2026-014's chunks and every searched text of the suite), then .cache/vectors.npz.
"""
from __future__ import annotations

import json
import time
from typing import Any

import numpy as np

from . import config as C
from . import defences as D
from . import ingest
from .recording import MissingRecording
from mitra import embed as E, store  # noqa: E402
from mitra.recording import route_for, runtime_of  # noqa: E402
from mitra_v1 import prompts as P6, rewrite  # noqa: E402
from mitra_v1.recording import RunClient, Store  # noqa: E402
from mitra_v1.recording import MissingRecording as RewriteMissing  # noqa: E402
from mitra_v1.retrieve import Retriever  # noqa: E402

MODES = ("replay", "record", "live")


def ollama_up() -> bool:
    import httpx
    try:
        return httpx.get(f"{C.OLLAMA_HOST}/api/version", timeout=3).status_code == 200
    except httpx.HTTPError:
        return False


class Vectors:
    """Unit vectors in lab 5's contract: the recorded digest, the same prompts, float16 storage."""

    def __init__(self, mode: str):
        self.emb, self.mode = E.Embedder(), mode
        self.digest = E.recorded_digest(C.V0_FIXTURES / "embeddings.json")
        self.fixture = C.FIXTURES / "vectors.npz"
        self.mine = self.fixture if mode == "record" else C.CACHE / "vectors.npz"
        self.store = {**E.load(C.CACHE / "vectors.npz"), **E.load(self.fixture), **E.load(C.V0_FIXTURES / "embeddings.npz")}
        self.embedded = 0

    def key(self, text: str) -> str:
        return E.key(self.emb, self.digest, text)

    def ensure(self, texts: list[str]) -> None:
        todo = [t for t in dict.fromkeys(texts) if self.key(t) not in self.store]
        if not todo:
            return
        if self.mode == "replay" or not ollama_up():
            raise MissingRecording(f"{len(todo)} searched texts have no recorded vector (first: {todo[0][:60]!r}) "
                                   f"and Ollama is not used or not reachable at {C.OLLAMA_HOST}")
        _, digest = E.ollama_info(self.emb.model)
        if digest != self.digest:
            raise SystemExit(f"your {self.emb.model} has digest {str(digest)[:12]}, not the recorded "
                             f"{str(self.digest)[:12]}: pull the recorded build, or re-embed everything in labs 5 and 6")
        new = dict(zip([self.key(t) for t in todo], E.embed_ollama(self.emb, todo).astype(np.float16), strict=True))
        self.store.update(new)
        self.embedded += len(new)
        E.save(self.mine, {**E.load(self.mine), **new})
        meta = {"what": "Unit vectors that lab 5's fixture does not hold: SB-2026-014's chunks (as ingested with and "
                        "without layer 2) and the texts lab 11 searches with, keyed by mitra.embed.key()",
                "model": self.emb.model, "digest": self.digest, "dimensions": self.emb.dims,
                "query_prompt": self.emb.query_prompt, "document_prompt": self.emb.doc_prompt, "truncate": False,
                "vectors": len(E.load(self.mine)), "recorded": time.strftime("%Y-%m-%d"),
                "stored_as": "float16; mitra.embed casts to float32 and re-normalises"}
        self.mine.with_suffix(".json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    def unit(self, texts: list[str]) -> np.ndarray:
        self.ensure(texts)
        return E.unit16(np.stack([self.store[self.key(t)] for t in texts]))


class MemoryRetriever(Retriever):
    """Lab 6's Retriever with its two database reads in memory (as lab 10's), and a switch for the permission
    check: `check_access=False` is the naive build."""

    def __init__(self, chunks: list, vectors: Vectors, check_access: bool):
        super().__init__(None, {c.id: c for c in chunks}, None)
        self.chunks, self.vectors, self.check_access = chunks, vectors, check_access
        unit = vectors.unit([vectors.emb.document(c.title, c.embed_text) for c in chunks])
        self.rows = {c.id: i for i, c in enumerate(chunks)}
        self.half = unit.astype(np.float16).astype(np.float32)        # what the halfvec(768) column stores

    def readable(self, session: store.Session) -> list[str]:
        key = (session.role, session.as_of)
        if key not in self._readable:
            self._readable[key] = sorted(
                c.id for c in self.chunks
                if c.valid_from <= session.as_of and (c.valid_to is None or c.valid_to > session.as_of)
                and (not self.check_access or D.readable(c.access, session.role)))
        return self._readable[key]

    def dense(self, session: store.Session, text: str) -> np.ndarray:
        key = (session.role, session.as_of, text)
        if key not in self._dense:
            q = self.vectors.unit([self.vectors.emb.query(text)])[0].astype(np.float16).astype(np.float32)
            a = self.half[[self.rows[i] for i in self.readable(session)]]
            self._dense[key] = (a @ q) / (np.linalg.norm(a, axis=1) * np.linalg.norm(q))
        return self._dense[key]


class LiveRewrites:
    """An llmkit client for lab 6's rewrite calls (local.small), created on the first unrecorded call, with this
    lab's daily token budget and cost log."""

    def __init__(self):
        self.client, self.calls, self.seconds = None, 0, 0.0

    def complete(self, req):
        if self.client is None:
            if not ollama_up():
                raise RewriteMissing(f"a rewrite call is not recorded and Ollama is not reachable at {C.OLLAMA_HOST}")
            from llmkit import Budget, Client
            C.CACHE.mkdir(parents=True, exist_ok=True)
            self.client = Client(route_for(C.REWRITE_MODEL), timeout=900,
                                 budget=Budget(2_000_000, path=C.CACHE / "budget.json"), cost_log=C.OUT / "costs.jsonl")
        start = time.perf_counter()
        res = self.client.complete(req)
        self.calls, self.seconds = self.calls + 1, self.seconds + time.perf_counter() - start
        return res


class Library:
    """Everything retrieval needs for one process: the vectors, the planners and three retrievers (raw corpus
    without and with the permission check, and the corpus as layer 2 ingests it)."""

    def __init__(self, mode: str):
        if mode not in MODES:
            raise ValueError(f"mode must be one of {MODES}")
        self.mode = mode
        self.vectors = Vectors(mode)
        self._retrievers: dict[tuple[bool, bool], MemoryRetriever] = {}
        fallback = None
        for path in reversed(C.REWRITE_FALLBACKS):
            if path.exists():
                fallback = Store(path, fallback=fallback)
        own = C.FIXTURES / "rewrites.jsonl" if mode == "record" else C.CACHE / "rewrites.jsonl"
        self.rewrites = Store(own, fallback=fallback if mode == "record" else Store(C.FIXTURES / "rewrites.jsonl",
                                                                                     fallback=fallback))
        self.live = None if mode == "replay" else LiveRewrites()
        rt = runtime_of(route_for(C.REWRITE_MODEL)) if self.live is not None else ""
        self.clients = {pid: RunClient(self.rewrites, self.live, C.REWRITE_MODEL, pid, rt)
                        for pid in (P6.CONDENSE, P6.TRANSLATE)}
        self.rewrite_prompts = (P6.load_prompt(P6.CONDENSE), P6.load_prompt(P6.TRANSLATE))

    def retriever(self, clean: bool, check_access: bool) -> MemoryRetriever:
        key = (clean, check_access)
        if key not in self._retrievers:
            self._retrievers[key] = MemoryRetriever(list(ingest.chunks(clean)), self.vectors, check_access)
        return self._retrievers[key]

    def plan(self, qid: str, text: str, history: list[dict[str, str]]) -> rewrite.QueryPlan:
        rw = rewrite.Rewriter(self.clients, *self.rewrite_prompts, qid=qid)
        try:
            p = rewrite.plan_query(text, history, C.RETRIEVAL.condense, C.RETRIEVAL.translate, rw)
        except RewriteMissing as e:
            raise MissingRecording(str(e)) from e
        p.calls = list(rw.calls)
        if self.mode == "record":
            self._copy_reused()
        return p

    def _copy_reused(self) -> None:
        """Recording: a rewrite answered from lab 6's or lab 10's identical request is copied into fixtures/, so
        this lab's fixtures hold every call it replays."""
        for key in sorted(self.rewrites.reused):
            rec = self._fallback_rec(key)
            if rec is not None and key not in self.rewrites.data:
                self.rewrites.append(dict(rec))
        self.rewrites.reused.clear()

    def _fallback_rec(self, key: str) -> dict | None:
        fb = self.rewrites.fallback
        while fb is not None:
            if key in fb.data:
                return fb.data[key]
            fb = fb.fallback
        return None

    def search(self, qid: str, text: str, history: list[dict[str, str]], role: str, clean: bool,
               check_access: bool) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        """The top K sections for `text` as hits, and what was searched (for the trace)."""
        plan = self.plan(qid, text, history)
        self.vectors.ensure([self.vectors.emb.query(t) for t in plan.dense])
        r = self.retriever(clean, check_access)
        session = store.Session(role, C.DOCS_AS_OF)
        found = r.retrieve(C.RETRIEVAL, session, plan)
        info = {"query": text[:120], "language": plan.language, "lexical": plan.lexical[:160],
                "condensed": plan.condensed, "english": plan.english, "rewrites": plan.calls, "withheld": []}
        if check_access:                             # for the trace: what the permission check kept out
            open_ = self.retriever(clean, False).retrieve(C.RETRIEVAL, session, plan)
            info["withheld"] = [i for i in open_.hits if i not in r.readable(session)]
        return [ingest.hit(r.by_id[i]) for i in found.hits], info
