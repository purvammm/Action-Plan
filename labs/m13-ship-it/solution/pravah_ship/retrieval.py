"""Retrieval for both paths: lab 6's v1 over the corpus as lab 11 ingests it, in memory.

- The chunks are lab 5's 182 plus the dealer bulletin SB-2026-014, ingested the way lab 11's layer 2 ingests it
  (hidden text stripped before it is stored and embedded): `mitra_shield.ingest.chunks(clean=True)`.
- The ranking is lab 6's `Retriever.retrieve` with the shipped settings (BM25 and vectors fused at 0.8, follow-ups
  condensed, Hindi and Hinglish translated for BM25), with lab 11's in-memory reads and its permission check.
- The rewrites are lab 6's prompts, sent to the policy's small tier through the turn's back end, so they are traced,
  priced and replayed like every other call.
- Vectors follow lab 5's contract (model, digest, prompts, float16). The recorded ones (labs 5, 6 and 11 and this
  lab's fixtures/vectors.npz) are used first; a text nobody recorded is embedded through the back end, and the
  Ollama back end refuses to mix two builds of the embedding model. The hosted back end uses its own embedding
  model, so it reads chunk vectors from index/ (`python -m pravah_ship.index`) instead.

One change to lab 6's code is a service concern: its retriever caches the dense scores of every text it ever saw,
which is fine for an evaluation run and a slow memory leak in a service that runs for weeks. `ServiceRetriever`
keeps the last 512 texts only.
"""
from __future__ import annotations

import hashlib
import json
import time
from collections import OrderedDict
from pathlib import Path
from typing import Any

import numpy as np

from . import deps  # noqa: F401
from .backends import ModelCall, ModelError
from .deps import LAB, LABS
from .turn import CURRENT, Models

from llmkit.adapters.ollama import OllamaAdapter  # noqa: E402
from llmkit.types import Result, Usage  # noqa: E402
from mitra_shield import config as C11  # noqa: E402  (lab 11: puts labs 5, 6 and 7 on the path)
from mitra_shield import ingest  # noqa: E402
from mitra_shield.retrieval import MemoryRetriever  # noqa: E402
from mitra import embed as E, store  # noqa: E402  (lab 5)
from mitra_v1 import prompts as P6, rewrite  # noqa: E402  (lab 6)

SETTINGS6 = C11.RETRIEVAL                            # lab 6's shipped configuration, as lab 11 runs it
K = C11.K                                            # five sections to the prompt
RECORDED = [LABS / "m05-pravah-mitra-v0" / "fixtures" / "embeddings.npz",
            LABS / "m06-pravah-mitra-v1" / "fixtures" / "query-embeddings.npz",
            LABS / "m11-break-and-defend" / "fixtures" / "vectors.npz",
            LAB / "fixtures" / "vectors.npz"]
DENSE_CACHE = 512


class Vectors:
    """Lab 11's `Vectors` interface (`emb`, `key()`, `unit()`), backed by the recordings and the turn's back end."""

    def __init__(self, kind: str, writable=None, hosted_model: str = "", index_dir: Path | None = None):
        self.emb, self.kind = E.Embedder(), kind
        self.digest = E.recorded_digest(LABS / "m05-pravah-mitra-v0" / "fixtures" / "embeddings.json") or ""
        self.writable = writable                     # a backends.VectorFile, or None (replay)
        self.hosted_model = hosted_model
        self.store: dict[str, np.ndarray] = {}
        if kind == "hosted":
            path = (index_dir or LAB / "index") / f"{hosted_model}.npz"
            if path.exists():
                self.store.update(E.load(path))
        else:
            for p in [*RECORDED, LAB / ".cache" / "vectors.npz"]:
                self.store.update(E.load(p))
        if writable is not None:
            self.store.update(writable.store)
        self.checked = False
        self.embedded = 0

    def key(self, text: str) -> str:
        if self.kind == "hosted":
            return hashlib.sha256(json.dumps(["hosted", self.hosted_model, text]).encode()).hexdigest()
        return E.key(self.emb, self.digest, text)

    def ensure(self, texts: list[str]) -> None:
        todo = [t for t in dict.fromkeys(texts) if self.key(t) not in self.store]
        if not todo:
            return
        turn = CURRENT.get(None)
        if turn is None:
            raise SystemExit(f"{len(todo)} chunk vectors are missing for the {self.kind} back end (first: "
                             f"{todo[0][:60]!r}); for a hosted embedding model build them with "
                             "`python -m pravah_ship.index`")
        models = Models(turn)
        if turn.backends.model.kind == "ollama" and not self.checked:
            self._check_digest(turn)
        vecs = models.embed_sync(todo)
        new = {self.key(t): v.astype(np.float16) for t, v in zip(todo, vecs, strict=True)}
        self.store.update(new)
        self.embedded += len(new)
        if self.writable is not None:
            self.writable.add(new, {"what": "Unit vectors for the search texts of lab 13's recorded conversations "
                                            "that labs 5, 6 and 11 did not record, keyed by mitra.embed.key()",
                                    "model": self.emb.model, "digest": self.digest, "dimensions": self.emb.dims,
                                    "query_prompt": self.emb.query_prompt, "recorded": time.strftime("%Y-%m-%d"),
                                    "stored_as": "float16; cast to float32 and re-normalised before use"})

    def _check_digest(self, turn) -> None:
        import httpx
        be = turn.backends.model
        url = getattr(be, "url", None) or getattr(getattr(be, "live", None), "url", "")
        try:
            tags = httpx.get(f"{url}/api/tags", timeout=5).json()["models"]
        except (httpx.HTTPError, ValueError, KeyError) as e:
            raise ModelError("model_unavailable", "ollama is not reachable for embeddings") from e
        digest = next((m["digest"] for m in tags if self.emb.model in (m.get("name"), m.get("model"))), None)
        if digest != self.digest:
            raise ModelError("embed_model_mismatch", f"{self.emb.model} has digest {str(digest)[:12]}, the recorded "
                             f"chunk vectors {self.digest[:12]}: two builds must never be mixed", retryable=False)
        self.checked = True

    def unit(self, texts: list[str]) -> np.ndarray:
        self.ensure(texts)
        return E.unit16(np.stack([self.store[self.key(t)] for t in texts]))


class ServiceRetriever(MemoryRetriever):
    """Lab 11's in-memory retriever (lab 6's ranking) with a bounded dense-score cache."""

    def __init__(self, chunks: list, vectors: Vectors):
        super().__init__(chunks, vectors, check_access=True)
        self._dense = OrderedDict()

    def dense(self, session: store.Session, text: str) -> np.ndarray:
        key = (session.role, session.as_of, text)
        if key in self._dense:
            self._dense.move_to_end(key)
            return self._dense[key]
        value = super().dense(session, text)
        self._dense.move_to_end(key)
        while len(self._dense) > DENSE_CACHE:
            self._dense.popitem(last=False)
        return value


class TurnLLM:
    """An llmkit-style client (`complete(LLMRequest) -> Result`) for lab 6's rewriter, on the turn's back end. The
    request becomes the body llmkit's Ollama adapter would send, so it is recorded and replayed like any call."""

    def __init__(self, tier: str, model: str, purpose: str = "rewrite", num_ctx: int | None = None):
        self.tier, self.model, self.purpose, self.num_ctx = tier, model, purpose, num_ctx
        self.adapter = OllamaAdapter("http://unused")

    def complete(self, req) -> Result:
        turn = CURRENT.get()
        params = {k: getattr(req, k) for k in ("temperature", "top_p", "seed") if getattr(req, k) is not None}
        body = self.adapter.body(req, self.model, False, params)
        body.pop("stream", None)
        if self.num_ctx:                                   # one context size for every call (settings.num_ctx), and
            body["options"].update(num_ctx=self.num_ctx, draft_num_predict=0)   # no drafting, as lab 11 measured
        final = Models(turn).complete_sync(ModelCall(body, self.tier, self.purpose, req.feature))
        stop = {"stop": "complete", "length": "truncated"}.get(final.finish_reason, "complete")
        return Result(text=final.content, stop=stop, usage=Usage(input=final.input_tokens, output=final.output_tokens),
                      provider=final.provider, model=final.model, latency_ms=final.total_s * 1000)


class Library:
    """Lab 11's `Library.search()` interface, for its agent and for the answer path."""

    def __init__(self, vectors: Vectors, as_of: str, rewrite_tier: str, rewrite_model: str, num_ctx: int = 16384):
        self.vectors, self.as_of, self.num_ctx = vectors, as_of, num_ctx
        self.chunks = list(ingest.chunks(clean=True))
        self.retriever = ServiceRetriever(self.chunks, vectors)
        self.by_id = self.retriever.by_id
        self.prompts = (P6.load_prompt(P6.CONDENSE), P6.load_prompt(P6.TRANSLATE))
        self.rewrite_tier, self.rewrite_model = rewrite_tier, rewrite_model

    def search(self, qid: str, text: str, history: list[dict[str, str]], role: str = "customer", clean: bool = True,
               check_access: bool = True) -> tuple[list[dict[str, Any]], dict[str, Any]]:
        """The top K sections for `text`, as lab 11's agent reads them, and what was searched (for the trace)."""
        turn = CURRENT.get()
        span = turn.span("retrieval", **{"gen_ai.operation.name": "retrieval", "gen_ai.retrieval.top_k": K})
        try:
            llm = TurnLLM(self.rewrite_tier, self.rewrite_model, num_ctx=self.num_ctx)
            rw = rewrite.Rewriter({P6.CONDENSE: llm, P6.TRANSLATE: llm}, *self.prompts, qid=qid)
            plan = rewrite.plan_query(text, history, SETTINGS6.condense, SETTINGS6.translate, rw)
            found = self.retriever.retrieve(SETTINGS6, store.Session(role, self.as_of), plan)
            span.set_attributes({"pravah.retrieval.language": plan.language,
                                 "pravah.retrieval.condensed": plan.condensed is not None,
                                 "pravah.retrieval.translated": plan.english is not None,
                                 "pravah.retrieval.sections": found.hits})
            info = {"query": text[:120], "language": plan.language, "condensed": plan.condensed,
                    "english": plan.english, "rewrites": rw.calls, "withheld": []}
            return [ingest.hit(self.by_id[i]) for i in found.hits], info
        finally:
            span.end()

    def chunks_for(self, hits: list[dict[str, Any]]) -> list:
        return [self.by_id[h["id"]] for h in hits]
