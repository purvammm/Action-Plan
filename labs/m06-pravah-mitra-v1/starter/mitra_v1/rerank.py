"""The cross-encoder option (lesson 6.1): BAAI/bge-reranker-v2-m3 (the course's hf.rerank) scores (question, chunk)
pairs for the first stage's top 20.

A cross-encoder reads the question and one chunk together, so nothing can be precomputed and every candidate costs a
forward pass. The recording runs in float32: on the build machine's CPU (Intel Xeon Platinum 8175M, AVX-512 without
the bfloat16 or AMX instructions) bfloat16 is emulated and took 1.25 s per pair against 0.34 s in float32, with the
same scores to four decimals; lesson 6.1 measured the reverse (0.3 s against 1.1 s) on a CPU with native bfloat16.
Measure on your own hardware before you pick a dtype. The scores do not depend on the other candidates, so one
recording of the top 20 also gives the top-10 variant (its first ten candidates, timed separately).

Offline, scores replay from fixtures/rerank.jsonl, keyed by the run, the text searched and the exact candidate ids:
a different first stage asks for different pairs and finds no recording (the report counts those runs). Live
scoring needs the optional extra (`uv sync --extra rerank`: sentence-transformers and a CPU build of PyTorch, about
1 GB) and downloads the model (about 2.3 GB) on first use.
"""
from __future__ import annotations

import hashlib
import json
import time
from pathlib import Path

MODEL = "BAAI/bge-reranker-v2-m3"        # the course's hf.rerank
MAX_LENGTH, BATCH, DTYPE, DEPTH = 512, 16, "float32", 20


def pair_key(run_key: str, query: str, cands: list[str]) -> str:
    blob = json.dumps([query, cands], ensure_ascii=False)
    return f"{run_key}|{hashlib.sha256(blob.encode('utf-8')).hexdigest()[:12]}"


class Reranker:
    """Recorded cross-encoder scores; with `live`, scores missing pairs and appends them to `path`."""

    def __init__(self, path: Path, live: bool = False):
        self.path, self.live, self.model, self.calls = path, live, None, 0
        self.store: dict[str, dict] = {}
        if path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    self.store[rec["key"]] = rec

    def _load(self):
        if self.model is None:
            try:
                import torch
                from sentence_transformers import CrossEncoder
            except ImportError:
                raise SystemExit("live reranking needs the optional extra: uv sync --extra rerank") from None
            self.model = CrossEncoder(MODEL, device="cpu", max_length=MAX_LENGTH,
                                      model_kwargs={"dtype": getattr(torch, DTYPE)})
            self.model.predict([("warm-up", "warm-up")])
        return self.model

    def scores(self, run_key: str, query: str, cands: list[str], by_id: dict) -> list[float] | None:
        key = pair_key(run_key, query, cands)
        rec = self.store.get(key)
        if rec is None and self.live:
            model = self._load()
            texts = [by_id[c].embed_text for c in cands]
            start = time.perf_counter()
            first = model.predict([(query, t) for t in texts[:10]], batch_size=BATCH)
            t10 = time.perf_counter() - start
            rest = model.predict([(query, t) for t in texts[10:]], batch_size=BATCH) if len(texts) > 10 else []
            t20 = time.perf_counter() - start
            rec = {"key": key, "query": query, "candidates": cands,
                   "scores": [round(float(x), 6) for x in [*first, *rest]],
                   "seconds": {"10": round(t10, 3), "20": round(t20, 3)}, "model": MODEL, "dtype": DTYPE,
                   "max_length": MAX_LENGTH, "batch_size": BATCH, "device": "cpu",
                   "recorded": time.strftime("%Y-%m-%d")}
            self.store[key] = rec
            self.calls += 1
            self.path.parent.mkdir(parents=True, exist_ok=True)
            with self.path.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(rec, ensure_ascii=False, separators=(",", ":")) + "\n")
        return None if rec is None else list(rec["scores"])

    def seconds(self, run_key: str, query: str, cands: list[str], depth: int) -> float | None:
        rec = self.store.get(pair_key(run_key, query, cands))
        return None if rec is None else rec["seconds"].get(str(depth))
