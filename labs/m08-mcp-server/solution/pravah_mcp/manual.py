"""search_manual: an exact, in-memory vector search over lab 5's index, so the server needs no PostgreSQL.

Lab 5 stores 182 chunks of the Pravah documents in pgvector and enforces permissions and effective dates in SQL
(lesson 5.4). This module rebuilds the same chunks from labs/data/pravah/docs with the same rule (one chunk per
level-2 section, long tables split by rows), checks every chunk against lab 5's fingerprints
(m05-pravah-mitra-v0/fixtures/chunks.json), and takes each chunk's vector from lab 5's recorded embeddings
(fixtures/embeddings.npz, `embeddinggemma:300m`, 768 dimensions) by the same cache key. Search is a dot product
over a 182 x 768 float32 array with the same two filters lab 5's SQL applies: the caller's access level and the
date. At this size that is well under a millisecond, and the order is the one lab 5's `ORDER BY distance, id`
gives. For tens of thousands of chunks, or documents that change while the server runs, use lab 5's pgvector
index instead and keep the filters in the database.

Queries need a vector too. The 80 labelled questions of lab 5 (and its adviser probe) are already in lab 5's
fixture, which is what the offline tests use. Any other query is embedded through Ollama (`OLLAMA_HOST`) and kept
in .cache/; without Ollama such a search fails with an error the host can show, and the other tools still work.
Vectors from two builds of the embedding model are never mixed: if your Ollama has a different build (digest),
the chunks are embedded again with it first (about a minute on a laptop CPU, once).
"""
from __future__ import annotations

import hashlib
import json
import re
import time
from dataclasses import dataclass
from pathlib import Path

import httpx
import numpy as np
import yaml

from . import config

SECTION = re.compile(r"^## (.+?) \{#([\w-]+)\}\n(.*?)(?=^## |\Z)", re.M | re.S)
TABLE_LINES, ROWS_PER_PIECE = 30, 20                # lab 5's sections-v1 chunker
DIMS = 768
DOC_PROMPT, QUERY_PROMPT = "title: {title} | text: ", "task: search result | query: "   # lab 5's Embedder
ACCESS = {"customer": frozenset({"public"}), "staff": frozenset({"public", "staff"})}


class ManualUnavailable(RuntimeError):
    """The index or a query vector cannot be built here (no lab 5 fixtures and no Ollama)."""


@dataclass(frozen=True)
class Chunk:
    id: str                         # doc_id#section_id, or doc_id#section_id/2 for a piece of a long table
    doc_id: str
    title: str                      # the section heading
    doc_title: str
    version: str
    valid_from: str                 # ISO dates; valid_to is None while nothing replaces the document
    valid_to: str | None
    access: str                     # public | staff
    language: str
    text: str

    def embed_input(self) -> str:
        """Exactly what lab 5 embedded: its document prompt, then the contextual header and the text."""
        return DOC_PROMPT.format(title=self.title) + f"{self.doc_title} > {self.title}\n{self.text}"


# ----------------------------------------------------------------------------------------------- the chunks

def load_chunks(docs: Path | None = None) -> list[Chunk]:
    """Every chunk of every document under docs/ and docs/bulletins/, in path order, as lab 5 builds them."""
    root = docs or config.DATA / "docs"
    paths = sorted([*root.glob("*.md"), *root.glob("bulletins/*.md")], key=lambda p: p.relative_to(root).as_posix())
    metas, bodies = [], []
    for path in paths:
        m = re.match(r"---\n(.*?)\n---\n(.*)", path.read_text(encoding="utf-8").replace("\r\n", "\n"), re.S)
        if not m:
            raise ValueError(f"{path.name}: no YAML front matter")
        metas.append(yaml.safe_load(m.group(1)))
        bodies.append(m.group(2))
    by_id = {meta["doc_id"]: meta for meta in metas}
    replaced_by = {meta["supersedes"]: meta["doc_id"] for meta in metas if meta.get("supersedes")}
    chunks = []
    for meta, body in zip(metas, bodies, strict=True):
        newer = meta.get("superseded_by") or replaced_by.get(meta["doc_id"])
        if newer is not None and newer not in by_id:
            raise ValueError(f"{meta['doc_id']} is superseded by {newer}, which is not in the corpus")
        valid_to = str(by_id[newer]["effective_date"]) if newer else None
        for title, sid, text in SECTION.findall(body):
            lines = text.strip().splitlines()
            pieces = ["\n".join(lines)]
            if sum(line.startswith("|") for line in lines) > TABLE_LINES:
                start = next(i for i, line in enumerate(lines) if line.startswith("|"))
                head, rows = lines[start:start + 2], lines[start + 2:]
                pieces = ["\n".join(lines[:start] + head + rows[:ROWS_PER_PIECE])]
                pieces += ["\n".join(head + rows[i:i + ROWS_PER_PIECE])
                           for i in range(ROWS_PER_PIECE, len(rows), ROWS_PER_PIECE)]
            for n, piece in enumerate(pieces, 1):
                chunks.append(Chunk(id=f"{meta['doc_id']}#{sid}" + (f"/{n}" if len(pieces) > 1 else ""),
                                    doc_id=meta["doc_id"], title=title, doc_title=str(meta["title"]),
                                    version=str(meta["version"]), valid_from=str(meta["effective_date"]),
                                    valid_to=valid_to, access=meta["access"], language=meta["language"],
                                    text=piece))
    return chunks


def fingerprint(chunk: Chunk) -> str:
    """Lab 5's chunk fingerprint (tools/record_chunks.py): SHA-256 over [heading, text], first 16 hex digits."""
    return hashlib.sha256(json.dumps([chunk.title, chunk.text], ensure_ascii=False).encode("utf-8")).hexdigest()[:16]


def differences_from_lab5(chunks: list[Chunk]) -> list[str]:
    """Chunk ids whose text differs from lab 5's index, or that one side lacks; empty when they agree."""
    path = config.M05 / "fixtures" / "chunks.json"
    if not path.exists():
        return [f"{path} is missing"]
    recorded = json.loads(path.read_text(encoding="utf-8"))["chunks"]
    mine = {c.id: fingerprint(c) for c in chunks}
    return sorted({i for i in recorded.keys() | mine.keys() if recorded.get(i) != mine.get(i)})


# ----------------------------------------------------------------------------------------------- vectors

def vector_key(digest: str, text: str) -> str:
    """Lab 5's cache key (mitra/embed.py): back end, model, digest, dimensions and the exact input."""
    return hashlib.sha256(json.dumps(["ollama", config.EMBED_MODEL, digest, DIMS, text]).encode()).hexdigest()


def read_npz(path: Path) -> dict[str, np.ndarray]:
    if not path.exists():
        return {}
    with np.load(path) as z:
        return dict(zip(z["keys"].tolist(), z["vectors"], strict=True))


def write_npz(path: Path, store: dict[str, np.ndarray]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    keys = sorted(store)
    tmp = path.with_name(path.stem + ".tmp.npz")
    np.savez_compressed(tmp, keys=np.array(keys), vectors=np.stack([store[k] for k in keys]).astype(np.float16))
    tmp.replace(path)


def unit16(vectors: np.ndarray) -> np.ndarray:
    """Round to float16 (the stored precision), then re-normalise in float32, as lab 5 does."""
    v = np.asarray(vectors, dtype=np.float16).astype(np.float32)
    return v / np.linalg.norm(v, axis=-1, keepdims=True)


def local_digest() -> str | None:
    """The digest of the embedding model in your Ollama, or None when Ollama or the model is not there."""
    try:
        tags = httpx.get(f"{config.OLLAMA_HOST}/api/tags", timeout=5).json()["models"]
    except (httpx.HTTPError, ValueError, KeyError):
        return None
    return next((m["digest"] for m in tags if config.EMBED_MODEL in (m.get("name"), m.get("model"))), None)


def embed_ollama(texts: list[str]) -> np.ndarray:
    out = []
    for i in range(0, len(texts), 16):
        r = httpx.post(f"{config.OLLAMA_HOST}/api/embed", timeout=600,
                       json={"model": config.EMBED_MODEL, "input": texts[i:i + 16], "truncate": False})
        r.raise_for_status()
        out += r.json()["embeddings"]
    return np.asarray(out, dtype=np.float32)


# ----------------------------------------------------------------------------------------------- step 2

def top_k(vectors: np.ndarray, chunks: list[Chunk], query: np.ndarray, *, as_of: str, access: frozenset[str],
          k: int) -> list[tuple[int, float]]:
    """Step 2: the k chunks nearest to `query` that the caller may read and that are valid on `as_of`.

    - `vectors` holds one unit-length float32 row per chunk and `query` is unit length too, so `vectors @ query`
      is the cosine similarity of every chunk;
    - keep chunk i only when chunks[i].access is in `access`, chunks[i].valid_from <= as_of, and
      chunks[i].valid_to is None or as_of < chunks[i].valid_to (ISO dates compare correctly as strings): the
      filters lab 5 enforces in SQL, so a superseded policy and staff-only bulletins never reach a customer;
    - order by similarity, highest first, breaking ties by chunk id in ascending order (lab 5's
      `ORDER BY distance, id`), and return at most k pairs (index into `chunks`, similarity as a Python float).
    """
    scores = vectors @ query
    keep = [i for i, c in enumerate(chunks)
            if c.access in access and c.valid_from <= as_of and (c.valid_to is None or as_of < c.valid_to)]
    keep.sort(key=lambda i: (-float(scores[i]), chunks[i].id))
    return [(i, float(scores[i])) for i in keep[:k]]


# ----------------------------------------------------------------------------------------------- the index

class ManualIndex:
    """The chunks, their unit vectors and the digest of the embedding model that made them."""

    FIXTURE = property(lambda self: config.M05 / "fixtures" / "embeddings.npz")

    def __init__(self, chunks: list[Chunk], vectors: np.ndarray, digest: str, source: str) -> None:
        self.chunks, self.vectors, self.digest, self.source = chunks, vectors, digest, source
        self._queries: dict[str, np.ndarray] = {}

    @classmethod
    def load(cls, allow_embedding: bool = True) -> "ManualIndex":
        """Lab 5's recorded vectors when they cover every chunk; else yours from .cache/; else embed with Ollama."""
        chunks = load_chunks()
        texts = [c.embed_input() for c in chunks]
        meta_path = config.M05 / "fixtures" / "embeddings.json"
        candidates = []
        if meta_path.exists():
            candidates.append((json.loads(meta_path.read_text(encoding="utf-8"))["digest"],
                               config.M05 / "fixtures" / "embeddings.npz", "lab 5's recorded vectors"))
        mine = config.CACHE / "chunk-vectors.json"
        if mine.exists():
            candidates.append((json.loads(mine.read_text(encoding="utf-8"))["digest"],
                               config.CACHE / "chunk-vectors.npz", "vectors embedded here (.cache/)"))
        for digest, path, source in candidates:
            store = read_npz(path)
            keys = [vector_key(digest, t) for t in texts]
            if all(k in store for k in keys):
                return cls(chunks, unit16(np.stack([store[k] for k in keys])), digest, source)
        digest = local_digest() if allow_embedding else None
        if digest is None:
            raise ManualUnavailable(
                f"no vectors cover the {len(chunks)} chunks (lab 5's fixtures/embeddings.npz is missing or out of "
                f"date) and {config.EMBED_MODEL} is not reachable at {config.OLLAMA_HOST} to embed them")
        return cls._embed_all(chunks, texts, digest)

    @classmethod
    def _embed_all(cls, chunks: list[Chunk], texts: list[str], digest: str) -> "ManualIndex":
        started = time.perf_counter()
        vectors = embed_ollama(texts).astype(np.float16)
        write_npz(config.CACHE / "chunk-vectors.npz",
                  {vector_key(digest, t): v for t, v in zip(texts, vectors, strict=True)})
        (config.CACHE / "chunk-vectors.json").write_text(json.dumps(
            {"model": config.EMBED_MODEL, "digest": digest, "chunks": len(texts),
             "seconds": round(time.perf_counter() - started, 1)}) + "\n", encoding="utf-8")
        return cls(chunks, unit16(vectors), digest, "vectors embedded here (.cache/)")

    def query_vector(self, query: str) -> np.ndarray:
        """The unit vector of one query: from lab 5's fixture, then .cache/, then Ollama (and kept in .cache/)."""
        text = QUERY_PROMPT + query
        key = vector_key(self.digest, text)
        if key in self._queries:
            return self._queries[key]
        found = read_npz(self.FIXTURE).get(key)
        if found is None:
            found = read_npz(config.CACHE / "query-vectors.npz").get(key)
        if found is None:
            digest = local_digest()
            if digest is None:
                raise ManualUnavailable(f"this query is not in the recorded vectors and {config.EMBED_MODEL} is not "
                                        f"reachable at {config.OLLAMA_HOST}")
            if digest != self.digest:            # another build of the model: never mix two builds in one search
                rebuilt = ManualIndex._embed_all(self.chunks, [c.embed_input() for c in self.chunks], digest)
                self.vectors, self.digest, self.source = rebuilt.vectors, digest, rebuilt.source
                self._queries.clear()
                key = vector_key(digest, text)
            found = embed_ollama([text])[0].astype(np.float16)
            cached = read_npz(config.CACHE / "query-vectors.npz")
            cached[key] = found
            write_npz(config.CACHE / "query-vectors.npz", cached)
        self._queries[key] = unit16(found)
        return self._queries[key]

    def search(self, query: str, *, as_of: str, role: str = "customer", k: int = config.MANUAL_K
               ) -> list[tuple[Chunk, float]]:
        hits = top_k(self.vectors, self.chunks, self.query_vector(query), as_of=as_of, access=ACCESS[role], k=k)
        return [(self.chunks[i], score) for i, score in hits]


_INDEX: ManualIndex | None = None


def index() -> ManualIndex:
    """The process's index, built on first use, so the other tools work even where search cannot."""
    global _INDEX
    if _INDEX is None:
        _INDEX = ManualIndex.load()
    return _INDEX


def main() -> None:
    """python -m pravah_mcp.manual "question": the passages search_manual would return to a customer today."""
    import sys
    idx = index()
    print(f"{len(idx.chunks)} chunks from {idx.source}; differences from lab 5's index: "
          f"{differences_from_lab5(idx.chunks) or 'none'}")
    for question in sys.argv[1:]:
        for chunk, score in idx.search(question, as_of="2027-01-11"):
            print(f"  {score:.3f} {chunk.id}  {chunk.title}")


if __name__ == "__main__":
    main()
