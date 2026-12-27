"""Embeddings from the local embedding model through Ollama, cached by a key that covers everything that changes a
vector (lesson 4.2): the model, its digest, the dimensions and the exact input, prompt included.

fixtures/embeddings.npz holds the vectors recorded in the course build; .cache/embeddings.npz holds yours. Vectors
are stored and used as float16 values (re-normalised in float32), so a vector embedded on your machine goes through
exactly the same rounding as a recorded one.
"""
from __future__ import annotations

import hashlib
import json
import platform
import time
from dataclasses import dataclass

import httpx
import numpy as np

from .config import CACHE, EMBED_MODEL, FIXTURES, OLLAMA_HOST

FIXTURE, FIXTURE_META = FIXTURES / "embeddings.npz", FIXTURES / "embeddings.json"
MINE, MINE_META = CACHE / "embeddings.npz", CACHE / "embeddings.json"


@dataclass(frozen=True)
class Embedder:
    """The embedding contract: change any field and every vector must be recomputed."""
    model: str = EMBED_MODEL
    dims: int = 768
    query_prompt: str = "task: search result | query: "       # the model card's retrieval prompts (lesson 4.1)
    doc_prompt: str = "title: {title} | text: "

    def document(self, title: str, text: str) -> str:
        return self.doc_prompt.format(title=title) + text

    def query(self, question: str) -> str:
        return self.query_prompt + question


def key(emb: Embedder, digest: str, text: str) -> str:
    return hashlib.sha256(json.dumps(["ollama", emb.model, digest, emb.dims, text]).encode()).hexdigest()


def load(path) -> dict[str, np.ndarray]:
    if not path.exists():
        return {}
    with np.load(path) as z:
        return dict(zip(z["keys"].tolist(), z["vectors"], strict=True))


def save(path, store: dict[str, np.ndarray]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    keys = sorted(store)
    tmp = path.with_name(path.stem + ".tmp.npz")
    np.savez_compressed(tmp, keys=np.array(keys), vectors=np.stack([store[k] for k in keys]).astype(np.float16))
    tmp.replace(path)


def recorded_digest(meta_path) -> str | None:
    try:
        return json.loads(meta_path.read_text(encoding="utf-8")).get("digest")
    except (OSError, ValueError):
        return None


def ollama_info(model: str) -> tuple[str | None, str | None]:
    """(Ollama version, digest of `model`); None for what cannot be found."""
    try:
        version = httpx.get(f"{OLLAMA_HOST}/api/version", timeout=5).json()["version"]
        tags = httpx.get(f"{OLLAMA_HOST}/api/tags", timeout=5).json()["models"]
    except (httpx.HTTPError, ValueError, KeyError):
        return None, None
    return version, next((m["digest"] for m in tags if model in (m.get("name"), m.get("model"))), None)


def embed_ollama(emb: Embedder, texts: list[str]) -> np.ndarray:
    out = []
    for i in range(0, len(texts), 16):
        r = httpx.post(f"{OLLAMA_HOST}/api/embed", timeout=600,
                       json={"model": emb.model, "input": texts[i:i + 16], "truncate": False})
        r.raise_for_status()                    # truncate: false turns a silently shortened text into an error
        out += r.json()["embeddings"]
    return np.asarray(out, dtype=np.float32)


def unit16(vectors: np.ndarray) -> np.ndarray:
    """Round to float16 (the stored precision), then re-normalise in float32 so a dot product is the cosine."""
    v = np.asarray(vectors, dtype=np.float16).astype(np.float32)
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def embed_texts(texts: list[str], reembed: bool = False, emb: Embedder = Embedder()) -> tuple[np.ndarray, dict]:
    """Unit vectors for `texts` (inputs with their prompts), from fixtures/, then .cache/, then Ollama."""
    server, digest = ollama_info(emb.model)
    info = {"model": emb.model, "dims": emb.dims, "server": server, "texts": len(set(texts))}
    recorded = {} if reembed else load(FIXTURE)
    mine = {} if reembed else load(MINE)
    fixture_digest = recorded_digest(FIXTURE_META)
    if digest and fixture_digest and digest != fixture_digest and not reembed \
            and all(key(emb, fixture_digest, t) in recorded for t in texts):
        # Another build of the model. Every text was recorded, so use the recorded vectors for all of them: one
        # model throughout, and the same retrieval the recorded answers were made with. Mixing is never allowed.
        info["note"] = (f"your {emb.model} has digest {digest[:12]}, not the recorded {fixture_digest[:12]}; "
                        "using the recorded vectors for every text (--reembed uses your model instead)")
        digest = fixture_digest
    if digest is None:
        if reembed:
            raise SystemExit(f"--reembed needs Ollama at {OLLAMA_HOST} with {emb.model} pulled (ollama pull {emb.model})")
        # Nothing can be embedded now: use the digest under which every text was recorded (or cached by you).
        known = [d for d in (recorded_digest(FIXTURE_META), recorded_digest(MINE_META)) if d]
        digest = next((d for d in known if all(key(emb, d, t) in recorded or key(emb, d, t) in mine for t in texts)),
                      known[0] if known else "")
        info["note"] = ("Ollama is not reachable" if server is None else f"{emb.model} is not pulled") + \
            "; using the vectors recorded in fixtures/ or cached in .cache/"
    info["digest"] = digest
    keys = [key(emb, digest, t) for t in texts]
    todo = {k: t for k, t in zip(keys, texts, strict=True) if k not in recorded and k not in mine}
    info["from_fixture"] = len({k for k in keys if k in recorded})
    info["from_cache"] = len({k for k in keys if k in mine and k not in recorded})
    info["embedded"] = len(todo)
    if todo:
        if "note" in info:
            raise SystemExit(f"{len(todo)} texts are not in fixtures/ or .cache/ and {info['note'].split(';')[0]}: "
                             f"start Ollama and run `ollama pull {emb.model}`.")
        start = time.perf_counter()
        new = dict(zip(todo, embed_ollama(emb, list(todo.values())).astype(np.float16), strict=True))
        info["seconds"] = time.perf_counter() - start
        save(MINE, {**load(MINE), **new})
        MINE_META.write_text(json.dumps({"model": emb.model, "digest": digest, "ollama": server}) + "\n",
                             encoding="utf-8")
        mine.update(new)
    store = {**mine, **recorded}                 # a recorded vector wins, so the counts above stay true
    info["keys"] = keys
    return unit16(np.stack([store[k] for k in keys])), info


def record_fixture(keys: list[str], info: dict, machine: str) -> int:
    """Maintainers: write exactly the vectors behind `keys` to fixtures/, with a label saying how they were made."""
    store = {**load(MINE), **load(FIXTURE)}
    wanted = {k: store[k] for k in dict.fromkeys(keys)}
    save(FIXTURE, wanted)
    emb = Embedder()
    label = {"what": "Unit vectors for lab 5's chunks, its 80 labelled questions and the as-of probe question, keyed "
                     "by embed.key() in solution/mitra/embed.py",
             "backend": "ollama", "model": emb.model, "digest": info["digest"], "ollama": info["server"],
             "dimensions": emb.dims, "document_prompt": emb.doc_prompt, "query_prompt": emb.query_prompt,
             "truncate": False, "vectors": len(wanted), "recorded": time.strftime("%Y-%m-%d"),
             "machine": f"{machine}, {platform.system()}",
             "stored_as": "float16; embed.py casts to float32 and re-normalises"}
    FIXTURE_META.write_text(json.dumps(label, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return len(wanted)
