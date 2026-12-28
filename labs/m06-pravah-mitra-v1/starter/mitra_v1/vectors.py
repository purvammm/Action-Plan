"""Embeddings for lab 6: lab 5's vectors for the chunks and the 80 questions, plus the rewritten queries.

The contract is lab 5's (`mitra.embed`): the same model, prompts, dimensions and float16 storage, and the same cache
key, so a rewritten query is embedded exactly as lab 5 embedded a question. Vectors are looked up in this order:
lab 5's fixtures/embeddings.npz (182 chunks, 80 questions, one probe), this lab's fixtures/query-embeddings.npz (the
rewrites recorded in the course build), your .cache/embeddings.npz, then Ollama. Vectors from two builds of the
model are never mixed: with another digest, the recorded vectors are used for every text when all are recorded;
otherwise --reembed embeds everything with your model.
"""
from __future__ import annotations

import json
import platform
import time

import numpy as np

from . import config as C
from mitra import embed as E  # noqa: E402  (config has put lab 5's package on the path)

V0_FIXTURE, V0_META = C.V0_FIXTURES / "embeddings.npz", C.V0_FIXTURES / "embeddings.json"
FIXTURE, FIXTURE_META = C.FIXTURES / "query-embeddings.npz", C.FIXTURES / "query-embeddings.json"
MINE, MINE_META = C.CACHE / "embeddings.npz", C.CACHE / "embeddings.json"


def embed_texts(texts: list[str], reembed: bool = False, emb: E.Embedder = E.Embedder(), fixtures=(),
                cache=None) -> tuple[np.ndarray, dict]:
    """Unit vectors for `texts` (inputs with their prompts), and a note of where they came from. `fixtures` adds
    recorded stores (another lab's .npz files, same contract and digest); `cache` replaces .cache/embeddings.npz."""
    global MINE, MINE_META
    if cache is not None:
        MINE, MINE_META = cache, cache.with_suffix(".json")
    server, digest = E.ollama_info(emb.model)
    info = {"model": emb.model, "dims": emb.dims, "server": server, "texts": len(set(texts))}
    recorded = {} if reembed else {**E.load(V0_FIXTURE), **E.load(FIXTURE)}
    for extra in ([] if reembed else fixtures):
        recorded.update(E.load(extra))
    mine = {} if reembed else E.load(MINE)
    fixture_digest = E.recorded_digest(V0_META)
    own = E.recorded_digest(FIXTURE_META)
    if own and fixture_digest and own != fixture_digest:
        raise SystemExit(f"{FIXTURE_META.name} was recorded with digest {own[:12]}, lab 5's vectors with "
                         f"{fixture_digest[:12]}: re-record the query vectors (python -m mitra_v1.evaluate --record-embeddings)")
    if digest and fixture_digest and digest != fixture_digest and not reembed \
            and all(E.key(emb, fixture_digest, t) in recorded for t in texts):
        info["note"] = (f"your {emb.model} has digest {digest[:12]}, not the recorded {fixture_digest[:12]}; "
                        "using the recorded vectors for every text (--reembed uses your model instead)")
        digest = fixture_digest
    if digest is None:
        if reembed:
            raise SystemExit(f"--reembed needs Ollama at {C.OLLAMA_HOST} with {emb.model} pulled")
        known = [d for d in (fixture_digest, E.recorded_digest(MINE_META)) if d]
        digest = next((d for d in known if all(E.key(emb, d, t) in recorded or E.key(emb, d, t) in mine
                                               for t in texts)), known[0] if known else "")
        info["note"] = ("Ollama is not reachable" if server is None else f"{emb.model} is not pulled") + \
            "; using the vectors recorded in fixtures/ (labs 5 and 6) or cached in .cache/"
    info["digest"] = digest
    keys = [E.key(emb, digest, t) for t in texts]
    todo = {k: t for k, t in zip(keys, texts, strict=True) if k not in recorded and k not in mine}
    info["from_fixture"] = len({k for k in keys if k in recorded})
    info["from_cache"] = len({k for k in keys if k in mine and k not in recorded})
    info["embedded"] = len(todo)
    if todo:
        if "note" in info:
            raise SystemExit(f"{len(todo)} texts are not in fixtures/ or .cache/ and {info['note'].split(';')[0]}: "
                             f"start Ollama and run `ollama pull {emb.model}`.")
        start = time.perf_counter()
        new = dict(zip(todo, E.embed_ollama(emb, list(todo.values())).astype(np.float16), strict=True))
        info["seconds"] = time.perf_counter() - start
        E.save(MINE, {**E.load(MINE), **new})
        MINE_META.write_text(json.dumps({"model": emb.model, "digest": digest, "ollama": server}) + "\n",
                             encoding="utf-8")
        mine.update(new)
    store = {**mine, **recorded}
    info["keys"] = keys
    return E.unit16(np.stack([store[k] for k in keys])), info


def record_fixture(texts: list[str], info: dict, machine: str) -> int:
    """Maintainers: write the vectors of `texts` that lab 5 did not record to fixtures/query-embeddings.npz."""
    emb = E.Embedder()
    lab5 = E.load(V0_FIXTURE)
    store = {**E.load(MINE), **E.load(FIXTURE)}
    keys = [E.key(emb, info["digest"], t) for t in dict.fromkeys(texts)]
    wanted = {k: store[k] for k in keys if k not in lab5}
    E.save(FIXTURE, wanted)
    label = {"what": "Unit vectors for lab 6's rewritten queries (condensed follow-ups and English translations) that "
                     "lab 5's fixture does not hold, keyed by mitra.embed.key()",
             "backend": "ollama", "model": emb.model, "digest": info["digest"], "ollama": info["server"],
             "dimensions": emb.dims, "query_prompt": emb.query_prompt, "truncate": False, "vectors": len(wanted),
             "recorded": time.strftime("%Y-%m-%d"), "machine": f"{machine}, {platform.system()}",
             "stored_as": "float16; mitra.embed casts to float32 and re-normalises"}
    FIXTURE_META.write_text(json.dumps(label, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return len(wanted)
