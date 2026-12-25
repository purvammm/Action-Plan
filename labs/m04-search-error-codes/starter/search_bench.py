"""Lab 4 · Search the error codes (Pravah Mitra, project P2).

Indexes the 400 Pravah FAQ entries and the 40 dashboard error codes, searches them exactly with NumPy and
approximately with pgvector HNSW and Qdrant HNSW at three ef_search values, and reports recall@10 against exact
search with p50 and p95 latency per query. Then it compares vector search with BM25 on error-code lookups and on
labelled questions. It prints both tables and writes out/recall_latency.csv, out/code_lookups.csv and
out/recall_latency.png.

  uv run python starter/search_bench.py              local embeddings through Ollama, cached in .cache/
  uv run python starter/search_bench.py --reembed    ignore recorded and cached vectors; embed everything now
  uv run python starter/search_bench.py --live       a hosted embedding model instead (needs OPENAI_API_KEY)

Needs PostgreSQL with pgvector (DATABASE_URL) and Qdrant (QDRANT_URL): `docker compose up -d` starts both.
Your work is in the seven functions under "the five steps"; everything else is the measuring harness.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import platform
import re
import subprocess
import sys
import time
from collections.abc import Callable
from contextlib import ExitStack
from dataclasses import dataclass
from datetime import date
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

import httpx
import numpy as np

LAB = Path(__file__).resolve().parent.parent
DATA = LAB.parent / "data" / "pravah"
OUT = LAB / "out"
CACHE = LAB / ".cache" / "embeddings.npz"          # your own vectors, written on first use
FIXTURE = LAB / "fixtures" / "embeddings.npz"      # vectors recorded in the course build (see fixtures/README.md)
FIXTURE_META = LAB / "fixtures" / "embeddings.json"


def load_dotenv(path: Path) -> None:
    """Read KEY=VALUE lines from .env without overriding variables that are already set."""
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.strip().partition("=")
            if sep and not key.startswith("#"):
                os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_dotenv(LAB / ".env")
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql://pravah:pravah@localhost:5432/pravah")
QDRANT_URL = os.environ.get("QDRANT_URL", "http://localhost:6333")
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
if "://" not in OLLAMA_HOST:
    OLLAMA_HOST = "http://" + OLLAMA_HOST

K = 10                         # recall@10, hit@10: every search returns ten results
EF_VALUES = (10, 20, 40)       # query-time candidate lists: pgvector hnsw.ef_search, Qdrant hnsw_ef
M, EF_CONSTRUCTION = 16, 64    # HNSW build settings, the same in both engines (pgvector's defaults)
ROUNDS = 3                     # timed rounds over all queries, after one warm-up round
NAME = "lab4_kb"               # the PostgreSQL table and the Qdrant collection


@dataclass(frozen=True)
class Embedder:
    """The embedding contract (lesson 4.1): change any field and every vector must be recomputed."""
    backend: str               # "ollama" or "openai"
    model: str
    dims: int
    query_prompt: str          # prepended to every query
    doc_prompt: str            # prepended to every document


# The model card's retrieval prompts. Ollama does not add them; another model needs its own (or none).
LOCAL = Embedder("ollama", "embeddinggemma:300m", 768, "task: search result | query: ", "title: none | text: ")
# --live: OpenAI's small embedding model, shortened to the same 768 dimensions; it takes no prompts.
HOSTED = Embedder("openai", os.environ.get("LIVE_EMBED_MODEL", "text-embedding-3-small"), 768, "", "")

# Error-code lookups as customers type them: every template is filled with all 40 codes.
CODE_TEMPLATES = {
    "en": "What does {} mean?",
    "en-short": "{} on my Swift, what now?",
    "hi": "डैशबोर्ड पर {} दिख रहा है, इसका क्या मतलब है?",
    "hinglish": "Scooter pe {} aa raha hai, kya karun?",
}


# ----------------------------------------------------------------------------------------------- the five steps

def exact_top_k(doc_vectors: np.ndarray, query_vector: np.ndarray, k: int) -> np.ndarray:
    """Step 1: row indexes of the k documents most similar to the query, most similar first.

    The rows of doc_vectors and the query are unit vectors, so cosine similarity is a dot product (lesson 4.3).
    """
    # Step 1: score all documents with one matrix-vector product, take the k best with np.argpartition, then
    #   sort only those k by score, highest first.
    raise NotImplementedError("Step 1: exact_top_k")


def recall_at_k(found: list[str], truth: list[str]) -> float:
    """Step 2: the share of the true top-k ids (from exact search) that an approximate search returned."""
    # Step 2: count the ids that appear in both lists and divide by len(truth).
    raise NotImplementedError("Step 2: recall_at_k")


def pgvector_index_sql() -> str:
    """Step 3a: the CREATE INDEX statement for an HNSW index on lab4_kb.embedding that serves cosine distance
    (the <=> operator), built with m = M and ef_construction = EF_CONSTRUCTION (lesson 4.4)."""
    # Step 3: CREATE INDEX lab4_kb_hnsw ON lab4_kb USING hnsw (embedding <operator class>) WITH (m = ...,
    #   ef_construction = ...); the operator class must match <=>.
    raise NotImplementedError("Step 3: pgvector_index_sql")


def pgvector_search_sql() -> str:
    """Step 3b: a query with two parameters, the query vector and then k, that returns the ids of the k rows
    nearest by cosine distance, written so that the HNSW index can serve it."""
    # Step 3: SELECT id FROM lab4_kb ... ORDER BY the distance operator itself, ascending, with a LIMIT; use %s
    #   for the vector and %s for k.
    raise NotImplementedError("Step 3: pgvector_search_sql")


def qdrant_collection_config(dims: int) -> dict:
    """Step 4a: keyword arguments for QdrantClient.create_collection: cosine vectors of `dims` dimensions, an HNSW
    graph with m = M and ef_construct = EF_CONSTRUCTION, and the two thresholds that otherwise keep a collection
    this small out of the graph (lesson 4.4)."""
    # Step 4: from qdrant_client import models; return vectors_config=models.VectorParams(...),
    #   hnsw_config=models.HnswConfigDiff(...) and optimizers_config=models.OptimizersConfigDiff(...); both
    #   thresholds are in KB and must be below the collection's 1,320 KB of vectors (10 is the smallest
    #   allowed).
    raise NotImplementedError("Step 4: qdrant_collection_config")


def qdrant_search(client, query_vector: np.ndarray, k: int, ef: int | None) -> list[int]:
    """Step 4b: the point ids of the k nearest points. Search the HNSW graph with a candidate list of `ef`
    (Qdrant's hnsw_ef); ef=None asks for exact search."""
    # Step 4: client.query_points(NAME, query=..., limit=k, search_params=..., with_payload=False) with
    #   models.SearchParams(hnsw_ef=ef), or exact=True when ef is None; return the hits' ids.
    raise NotImplementedError("Step 4: qdrant_search")


def tokenise(text: str) -> list[str]:
    """Step 5: lower-case BM25 tokens (lesson 4.5). A code typed as E-17, E17, e17 or BRK-03 becomes one token with a
    hyphen ("e-17", "brk-03"); Devanagari words stay whole with their vowel signs (U+0900 to U+0963, so the danda
    stays out); everything else splits on non-word characters."""
    # Step 5: lower-case the text, rewrite every code to one form with re.sub (e17 -> e-17), then re.findall
    #   tokens with a pattern that keeps codes and Devanagari words (\u0900-\u0963) whole.
    raise NotImplementedError("Step 5: tokenise")


# ----------------------------------------------------------------------------------------------- data

def read_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def section_key(doc_id: str, section_id: str) -> str:
    """A citation key; a Hindi document counts as its English source (labs/data/pravah/README.md)."""
    return f"{doc_id.removesuffix('.hi')}#{section_id}"


def load_corpus() -> tuple[list[dict], list[dict]]:
    """440 documents (400 FAQ entries, 40 error codes) and 240 queries (160 code lookups, 80 RAG questions).

    Every document carries the section it was written from. A query's answer is the set of sections it must cite,
    so a result counts as relevant when it was written from one of them."""
    faq = read_jsonl(DATA / "faq.jsonl")
    codes = read_jsonl(DATA / "error-codes.jsonl")
    docs = [{"id": f["id"], "text": f"{f['question']} {f['answer']}", "label": f["question"],
             "section": section_key(f["source"]["doc_id"], f["source"]["section_id"])} for f in faq]
    docs += [{"id": c["code"], "text": f"{c['code']} {c['title']}. {c['meaning']}", "label": c["title"],
              "section": section_key("error-code-reference", c["code"].lower())} for c in codes]
    queries = [{"text": template.format(c["code"]), "slice": slice_name, "code": c["code"],
                "answers": {section_key("error-code-reference", c["code"].lower())}}
               for slice_name, template in CODE_TEMPLATES.items() for c in codes]
    queries += [{"text": r["question"], "slice": "questions", "code": None,
                 "answers": {section_key(s["doc_id"], s["section_id"]) for s in r["must_cite"]}}
                for r in read_jsonl(DATA / "rag-questions.jsonl")]
    return docs, queries


# ----------------------------------------------------------------------------------------------- embeddings

def cache_key(emb: Embedder, digest: str, prompt: str, text: str) -> str:
    """Everything that changes a vector is in the key, so a new model, digest or prompt never hits a stale vector."""
    return hashlib.sha256(json.dumps([emb.backend, emb.model, digest, emb.dims, prompt, text]).encode()).hexdigest()


def load_vectors(path: Path) -> dict[str, np.ndarray]:
    if not path.exists():
        return {}
    with np.load(path) as z:
        return dict(zip(z["keys"].tolist(), z["vectors"].astype(np.float32), strict=True))


def save_vectors(path: Path, store: dict[str, np.ndarray], dtype=np.float32) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    keys = sorted(store)
    tmp = path.with_name(path.stem + ".tmp.npz")
    np.savez_compressed(tmp, keys=np.array(keys), vectors=np.stack([store[k] for k in keys]).astype(dtype))
    tmp.replace(path)


def ollama_info(model: str) -> tuple[str | None, str | None]:
    """(Ollama version, digest of `model`); None for what cannot be found."""
    try:
        server = httpx.get(f"{OLLAMA_HOST}/api/version", timeout=5).json()["version"]
        tags = httpx.get(f"{OLLAMA_HOST}/api/tags", timeout=5).json()["models"]
    except (httpx.HTTPError, ValueError, KeyError):
        return None, None
    return server, next((m["digest"] for m in tags if model in (m.get("name"), m.get("model"))), None)


def embed_ollama(emb: Embedder, texts: list[str]) -> np.ndarray:
    out = []
    for i in range(0, len(texts), 32):
        r = httpx.post(f"{OLLAMA_HOST}/api/embed", timeout=600,
                       json={"model": emb.model, "input": texts[i:i + 32], "truncate": False})
        r.raise_for_status()                       # truncate: false turns a silently cut text into an error
        out += r.json()["embeddings"]
    return np.asarray(out, dtype=np.float32)


def embed_openai(emb: Embedder, texts: list[str]) -> tuple[np.ndarray, int]:
    from openai import OpenAI                       # only --live needs the SDK
    client = OpenAI()                               # reads OPENAI_API_KEY (and OPENAI_BASE_URL) from the environment
    out, tokens = [], 0
    for i in range(0, len(texts), 256):
        resp = client.embeddings.create(model=emb.model, input=texts[i:i + 256], dimensions=emb.dims)
        out += [d.embedding for d in sorted(resp.data, key=lambda d: d.index)]
        tokens += resp.usage.prompt_tokens
    return np.asarray(out, dtype=np.float32), tokens


def embed_all(emb: Embedder, docs: list[dict], queries: list[dict],
              reembed: bool) -> tuple[np.ndarray, np.ndarray, dict]:
    """Document and query vectors (unit length), reusing recorded and cached vectors unless `reembed`."""
    info = {"model": emb.model, "dims": emb.dims, "backend": emb.backend}
    if emb.backend == "ollama":
        server, digest = ollama_info(emb.model)
        info["server"] = server
        if digest is None:
            if reembed:
                raise SystemExit(f"--reembed needs Ollama at {OLLAMA_HOST} with {emb.model} pulled "
                                 f"(ollama pull {emb.model}).")
            meta = json.loads(FIXTURE_META.read_text(encoding="utf-8")) if FIXTURE_META.exists() else {}
            digest = meta.get("digest", "")       # nothing can be embedded now: only the recorded vectors can match
            info["note"] = ("Ollama is not reachable" if server is None else f"{emb.model} is not pulled") + \
                           "; using the vectors recorded in fixtures/"
    else:
        server, digest = None, ""
    info["digest"] = digest
    items = [(emb.doc_prompt, d["text"]) for d in docs] + [(emb.query_prompt, q["text"]) for q in queries]
    keys = [cache_key(emb, digest, p, t) for p, t in items]
    recorded = {} if reembed else load_vectors(FIXTURE)
    mine = {} if reembed else load_vectors(CACHE)
    info["from_fixture"] = sum(k in recorded for k in set(keys))
    info["from_cache"] = sum(k in mine and k not in recorded for k in set(keys))
    todo = {}
    for k, (p, t) in zip(keys, items, strict=True):
        if k not in recorded and k not in mine:
            todo[k] = p + t
    info["embedded"] = len(todo)
    if todo:
        if emb.backend == "ollama" and (server is None or "note" in info):
            raise SystemExit(f"{len(todo)} texts are not in fixtures/ or .cache/ and {info['note'].split(';')[0]}: "
                             f"start Ollama and run `ollama pull {emb.model}`.")
        start = time.perf_counter()
        if emb.backend == "ollama":
            new = embed_ollama(emb, list(todo.values()))
        else:
            new, info["tokens"] = embed_openai(emb, list(todo.values()))
        info["seconds"] = time.perf_counter() - start
        mine.update(zip(todo, new, strict=True))
        save_vectors(CACHE, {**load_vectors(CACHE), **dict(zip(todo, new, strict=True))})
    store = {**mine, **recorded}                   # a recorded vector wins, so the counts above stay true
    V = np.stack([store[k] for k in keys]).astype(np.float32)
    V /= np.linalg.norm(V, axis=1, keepdims=True)  # unit length, so a dot product is the cosine (lesson 4.1)
    info["keys"] = keys
    return V[:len(docs)], V[len(docs):], info


# ----------------------------------------------------------------------------------------------- measuring

@dataclass
class Setting:
    """One row of the results table: how to search, and what to run before each block of queries."""
    engine: str
    search: str
    setting: str
    plan: str
    run: Callable[[np.ndarray], list[str]]
    before: Callable[[], object] | None = None     # for example SET hnsw.ef_search on the connection


class Bench:
    """Collects the settings to measure, their rows, and the steps that are not written yet."""

    def __init__(self, ids: list[str], Q: np.ndarray):
        self.ids, self.Q = ids, Q
        self.settings: list[Setting] = []
        self.rows: list[dict] = []
        self.todo: dict[str, str] = {}
        self.truth: list[list[str]] | None = None

    def missing(self, err: NotImplementedError, what: str) -> None:
        self.todo.setdefault(str(err) or "a step", what)

    def recall(self, results: list[list[str]]) -> float | None:
        if self.truth is None:
            return None
        try:
            return float(np.mean([recall_at_k(r, t) for r, t in zip(results, self.truth, strict=True)]))
        except NotImplementedError as e:
            self.missing(e, "recall@10 in every row")
            return None

    def measure(self) -> None:
        """Warm every setting up once, then time ROUNDS rounds in which each setting runs all queries in turn, so a
        burst of load on the machine spreads over every row instead of landing on one."""
        ready = []
        for s in self.settings:
            try:
                if s.before:
                    s.before()
                for q in self.Q:
                    s.run(q)
                ready.append(s)
            except NotImplementedError as e:
                self.missing(e, f"the {s.engine} {s.search} rows")
        times = {id(s): [] for s in ready}
        results = {}
        for _ in range(ROUNDS):
            for s in ready:
                if s.before:
                    s.before()
                found = []
                for q in self.Q:
                    start = time.perf_counter_ns()
                    found.append(s.run(q))
                    times[id(s)].append((time.perf_counter_ns() - start) / 1e6)
                results[id(s)] = found
        for s in ready:
            ms = np.array(times[id(s)])
            self.rows.append({"engine": s.engine, "search": s.search, "setting": s.setting,
                              "recall": self.recall(results[id(s)]), "p50": float(np.percentile(ms, 50)),
                              "p95": float(np.percentile(ms, 95)), "samples": len(ms), "plan": s.plan})


def probe_steps(bench: Bench) -> None:
    """List every step function that still raises NotImplementedError, before anything depends on it."""
    probes = [
        (lambda: exact_top_k(np.eye(3, dtype=np.float32), np.ones(3, dtype=np.float32), 1),
         "exact search, the ground truth of every recall figure"),
        (lambda: recall_at_k(["a"], ["a"]), "recall@10 in every row"),
        (pgvector_index_sql, "the pgvector HNSW rows"),
        (pgvector_search_sql, "every pgvector row"),
        (lambda: qdrant_collection_config(768), "every Qdrant row"),
        (lambda: qdrant_search(None, np.ones(3, dtype=np.float32), 1, None), "the Qdrant rows"),
        (lambda: tokenise("E-17"), "the BM25 columns"),
    ]
    for probe, what in probes:
        try:
            probe()
        except NotImplementedError as e:
            bench.missing(e, what)
        except Exception:  # noqa: BLE001 - written: it failed only because the probe has no real client
            pass


TOKENISER_CASES = [                                # the contract of step 5, as in lesson 4.5's exercise
    ("बैटरी चार्ज नहीं हो रही", ["बैटरी", "चार्ज", "नहीं", "हो", "रही"]),
    ("E-17 aa raha hai", ["e-17", "aa", "raha", "hai"]),
    ("e17 ya E-17?", ["e-17", "ya", "e-17"]),
    ("BRK-03 ka price", ["brk-03", "ka", "price"]),
    ("Swift Pro: 28 psi", ["swift", "pro", "28", "psi"]),
    ("MH12ZZ0042 ki booking", ["mh12zz0042", "ki", "booking"]),
    ("स्कूटर रुक गया। E17", ["स्कूटर", "रुक", "गया", "e-17"]),
]


def self_checks(D: np.ndarray, Q: np.ndarray) -> list[str]:
    """Contract tests for the steps whose mistakes the tables cannot show; returns the failures."""
    failures = []
    try:
        for q in Q[:20]:
            scores = D @ q
            got = scores[np.asarray(exact_top_k(D, q, K))]
            if len(got) != K or not np.allclose(got, -np.sort(-scores)[:K], atol=1e-6):
                failures.append("exact_top_k does not return the k best documents, most similar first (step 1)")
                break
    except NotImplementedError:
        pass
    try:
        for found, truth, want in ((["a", "b", "c"], ["a", "b", "d", "e"], 0.5), (["b", "a"], ["a", "b"], 1.0),
                                   (["x"], ["y"], 0.0)):
            if abs(recall_at_k(found, truth) - want) > 1e-9:
                failures.append(f"recall_at_k({found}, {truth}) should be {want} (step 2)")
    except NotImplementedError:
        pass
    try:
        for text, want in TOKENISER_CASES:
            if (got := tokenise(text)) != want:
                failures.append(f"tokenise({text!r}) returned {got}, expected {want} (step 5)")
    except NotImplementedError:
        pass
    return failures


def add_numpy(bench: Bench, D: np.ndarray) -> None:
    try:
        bench.truth = [[bench.ids[j] for j in exact_top_k(D, q, K)] for q in bench.Q]
    except NotImplementedError as e:
        bench.missing(e, "exact search, the ground truth of every recall figure")
        return
    bench.settings.append(Setting("NumPy", "exact", "-", "matrix product",
                                  lambda q: [bench.ids[j] for j in exact_top_k(D, q, K)]))


def masked(url: str) -> str:
    return re.sub(r"://([^:/@]+):[^@]*@", r"://\1:***@", url)


def pg_connect():
    import psycopg
    from pgvector.psycopg import register_vector
    try:
        conn = psycopg.connect(DATABASE_URL, autocommit=True, connect_timeout=10)
    except psycopg.OperationalError as e:
        raise SystemExit(f"Cannot reach PostgreSQL at {masked(DATABASE_URL)} ({str(e).strip().splitlines()[0]}). "
                         "Start it with `docker compose up -d` in the lab folder, or set DATABASE_URL.") from None
    conn.execute("CREATE EXTENSION IF NOT EXISTS vector")
    register_vector(conn)                          # numpy arrays now travel as pgvector values
    return conn


def pg_plan(conn, sql: str, q: np.ndarray) -> str:
    """The plan's node lines without vector literals, with the access method of any index it uses, such as
    'Limit > Index Scan using lab4_kb_hnsw on lab4_kb [hnsw]'."""
    lines = [r[0] for r in conn.execute("EXPLAIN (COSTS OFF) " + sql, (q, K))]
    plan = " > ".join(line.replace("->", "").strip() for line in lines if ":" not in line)
    used = re.search(r"Index (?:Only )?Scan using (\S+)", plan)
    if used:
        am = conn.execute("SELECT am.amname FROM pg_class c JOIN pg_am am ON am.oid = c.relam WHERE c.relname = %s",
                          (used.group(1),)).fetchone()
        plan += f" [{am[0] if am else '?'}]"
    return plan


def learner_sql(conn, sql: str, params=None, step: str = "Step 3"):
    """Run SQL written in step 3, turning a database error into a short message instead of a traceback."""
    import psycopg
    try:
        return conn.execute(sql, params)
    except psycopg.Error as e:
        raise SystemExit(f"{step}: PostgreSQL rejected {sql!r}: {str(e).strip().splitlines()[0]}") from None


def add_pgvector(bench: Bench, D: np.ndarray, info: dict, stack: ExitStack) -> None:
    with pg_connect() as conn:
        info["postgres"] = conn.execute("SHOW server_version").fetchone()[0].split()[0]
        info["pgvector"] = conn.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()[0]
        conn.execute(f"DROP TABLE IF EXISTS {NAME}")
        conn.execute(f"CREATE TABLE {NAME} (id text PRIMARY KEY, embedding vector({D.shape[1]}) NOT NULL)")
        # A vector(768) value is 3,080 bytes, above PostgreSQL's 2 KB TOAST threshold, so by default it is moved
        # out of the row. PLAIN keeps it inline, as the pgvector README recommends for speed.
        conn.execute(f"ALTER TABLE {NAME} ALTER COLUMN embedding SET STORAGE PLAIN")
        with conn.cursor().copy(f"COPY {NAME} (id, embedding) FROM STDIN WITH (FORMAT BINARY)") as copy:
            copy.set_types(["text", "vector"])
            for doc_id, v in zip(bench.ids, D, strict=True):
                copy.write_row((doc_id, v))
        conn.execute(f"ANALYZE {NAME}")
        try:
            sql = pgvector_search_sql()
        except NotImplementedError as e:
            bench.missing(e, "every pgvector row")
            return
        learner_sql(conn, sql, (bench.Q[0], K))    # fail early, with a clear message, if the query is wrong
        has_index = False
        try:
            index_sql = pgvector_index_sql()
            start = time.perf_counter()
            learner_sql(conn, index_sql)
            info["pg_build_s"] = time.perf_counter() - start
            info["pg_indexes"] = ", ".join(f"{name} ({am}, {size})" for name, am, size in conn.execute(
                "SELECT c.relname, am.amname, pg_size_pretty(pg_relation_size(c.oid)) FROM pg_index i "
                "JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_am am ON am.oid = c.relam "
                "WHERE i.indrelid = %s::regclass AND NOT i.indisprimary ORDER BY c.relname", (NAME,))) or "none"
            info["pg_default_plan"] = pg_plan(conn, sql, bench.Q[0])
            has_index = True
        except NotImplementedError as e:
            bench.missing(e, "the pgvector HNSW rows")

    def search(conn):
        return lambda q: [row[0] for row in conn.execute(sql, (q, K), prepare=True)]

    # Each mode has its own connection, so no prepared statement keeps a plan made under the other's settings.
    exact = stack.enter_context(pg_connect())
    exact.execute("SET enable_indexscan = off")    # exact search, the pgvector README's recall check
    bench.settings.append(Setting("pgvector", "exact", "-", pg_plan(exact, sql, bench.Q[0]), search(exact)))
    if not has_index:
        return
    hnsw = stack.enter_context(pg_connect())
    hnsw.execute("SET enable_seqscan = off")       # measure the index although the planner prefers a table scan
    plan = pg_plan(hnsw, sql, bench.Q[0])
    for ef in EF_VALUES:
        # SET cannot take a bind parameter; set_config() can.
        def set_ef(ef=ef):
            return hnsw.execute("SELECT set_config('hnsw.ef_search', %s, false)", (str(ef),))
        bench.settings.append(Setting("pgvector", "HNSW", f"ef_search={ef}", plan, search(hnsw), before=set_ef))


def qdrant_connect(grpc: bool):
    from qdrant_client import QdrantClient
    return QdrantClient(url=QDRANT_URL, prefer_grpc=grpc, timeout=60)


def add_qdrant(bench: Bench, D: np.ndarray, info: dict, stack: ExitStack) -> None:
    from qdrant_client import models
    client = qdrant_connect(grpc=True)             # gRPC on port 6334: binary, lower overhead than REST
    stack.callback(client.close)
    try:
        info["qdrant"] = client.info().version
        if client.collection_exists(NAME):
            client.delete_collection(NAME)
    except Exception as e:  # noqa: BLE001 - connection errors come from httpx or grpc
        raise SystemExit(f"Cannot reach Qdrant at {QDRANT_URL} ({type(e).__name__}). "
                         "Start it with `docker compose up -d` in the lab folder, or set QDRANT_URL.") from None
    try:
        config = qdrant_collection_config(D.shape[1])
    except NotImplementedError as e:
        bench.missing(e, "every Qdrant row")
        return
    try:
        client.create_collection(NAME, **config)
    except Exception as e:  # noqa: BLE001 - the server's validation error arrives over gRPC or HTTP
        detail = getattr(e, "details", lambda: None)() or str(e)
        raise SystemExit("Step 4: Qdrant rejected the collection settings: "
                         + detail.strip().splitlines()[-1][:300]) from None
    start = time.perf_counter()
    for i in range(0, len(D), 128):
        client.upsert(NAME, wait=True, points=[models.PointStruct(id=j, vector=D[j].tolist())
                                               for j in range(i, min(i + 128, len(D)))])
    while True:                                    # the optimizer builds the graph in the background
        coll = client.get_collection(NAME)
        indexed = coll.indexed_vectors_count or 0
        waited = time.perf_counter() - start
        if coll.status == models.CollectionStatus.GREEN and (indexed >= len(D) or waited > 10) or waited > 120:
            break
        time.sleep(0.2)
    info["qdrant_build_s"] = waited
    hnsw = coll.config.hnsw_config
    data_kb = len(D) * D.shape[1] * 4 / 1024
    if indexed < len(D):
        plan = f"full scan: {indexed} of {len(D)} vectors indexed"
    elif hnsw.full_scan_threshold >= data_kb:
        plan = f"full scan: full_scan_threshold {hnsw.full_scan_threshold} KB >= {data_kb:.0f} KB of vectors"
    else:
        plan = f"HNSW graph, {indexed} of {len(D)} vectors, m={hnsw.m} ef_construct={hnsw.ef_construct}"
    info["qdrant_plan"] = plan
    rest = qdrant_connect(grpc=False)              # the same searches over REST and JSON, for the protocol's share
    stack.callback(rest.close)

    def search(c, ef):
        return lambda q: [bench.ids[p] for p in qdrant_search(c, q, K, ef)]

    bench.settings.append(Setting("Qdrant", "exact", "-", "full scan (exact=True)", search(client, None)))
    for ef in EF_VALUES:
        bench.settings.append(Setting("Qdrant", "HNSW", f"hnsw_ef={ef}", plan, search(client, ef)))
    bench.settings.append(Setting("Qdrant", "HNSW over REST", f"hnsw_ef={EF_VALUES[-1]}", plan,
                                  search(rest, EF_VALUES[-1])))


def run_lookups(bench: Bench, docs: list[dict], queries: list[dict], D: np.ndarray) -> tuple[list[dict], list[dict]]:
    """hit@1 and hit@10 per slice for exact vector search and BM25, plus the code lookups where they disagree."""
    from rank_bm25 import BM25Okapi
    try:
        bm25 = BM25Okapi([tokenise(d["text"]) for d in docs])
    except NotImplementedError as e:
        bench.missing(e, "the BM25 columns")
        bm25 = None
    sections = [d["section"] for d in docs]
    stats: dict[str, dict] = {}
    disagree = []
    for q, qv in zip(queries, bench.Q, strict=True):
        relevant = {j for j, s in enumerate(sections) if s in q["answers"]}
        if not relevant:                           # unanswerable, or answered only by documents outside this index
            continue
        s = stats.setdefault(q["slice"], {"n": 0, "example": q["text"], "vec1": [], "vec10": [], "bm1": [], "bm10": []})
        s["n"] += 1
        vec = lex = None
        if bench.truth is not None:
            vec = [int(j) for j in exact_top_k(D, qv, K)]
            s["vec1"].append(vec[0] in relevant)
            s["vec10"].append(bool(relevant & set(vec)))
        if bm25 is not None:
            scores = bm25.get_scores(tokenise(q["text"]))
            lex = [int(j) for j in np.argsort(-scores, kind="stable")[:K] if scores[j] > 0]
            s["bm1"].append(bool(lex) and lex[0] in relevant)
            s["bm10"].append(bool(relevant & set(lex)))
        if q["code"] and vec and lex and (vec[0] in relevant) != (lex[0] in relevant):
            disagree.append({"query": q["text"], "slice": q["slice"], "vectors": docs[vec[0]], "bm25": docs[lex[0]],
                             "winner": "BM25" if lex[0] in relevant else "vectors"})
    def share(xs: list) -> float | None:
        return float(np.mean(xs)) if xs else None

    table = [{"slice": name, "queries": s["n"], "example": s["example"], "vectors_hit1": share(s["vec1"]),
              "bm25_hit1": share(s["bm1"]), "vectors_hit10": share(s["vec10"]), "bm25_hit10": share(s["bm10"])}
             for name, s in stats.items()]
    return table, disagree


# ----------------------------------------------------------------------------------------------- reporting

def pkg(name: str) -> str:
    try:
        return version(name)
    except PackageNotFoundError:
        return "?"


def cpu_name() -> str:
    try:
        if sys.platform == "darwin":
            brand = subprocess.run(["sysctl", "-n", "machdep.cpu.brand_string"], capture_output=True, text=True)
            return brand.stdout.strip()
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def fmt(x: float | None, spec: str) -> str:
    return "-" if x is None else format(x, spec)


def short_plan(plan: str) -> str:
    for marker, label in (("Index Scan", "index scan"), ("Seq Scan", "seq scan"), ("HNSW graph", "HNSW graph"),
                          ("full scan", "full scan")):
        if marker in plan:
            return label
    return plan


def print_report(bench: Bench, lookups: list[dict], disagree: list[dict], failures: list[str], docs, queries,
                 info: dict) -> None:
    n_code = sum(q["code"] is not None for q in queries)
    n_err = sum(d["id"].startswith("E-") for d in docs)
    print("Lab 4 · Search the error codes")
    print(f"corpus: {len(docs)} documents ({len(docs) - n_err} FAQ entries, {n_err} error codes); "
          f"queries: {len(queries)} ({n_code} code lookups, {len(queries) - n_code} RAG questions)")
    src = (f"{info['from_fixture']} recorded in fixtures/, {info['from_cache']} from .cache/, "
           f"{info['embedded']} embedded now")
    if info.get("seconds"):
        src += f" in {info['seconds']:.1f} s ({info['embedded'] / info['seconds']:.1f} texts/s)"
    if info.get("tokens"):
        src += f", {info['tokens']:,} input tokens"
    digest = f", digest {info['digest'][:12]}" if info.get("digest") else ""
    print(f"embeddings: {info['model']}{digest}, {info['dims']} dims\n  {src}")
    if info.get("note"):
        print(f"  note: {info['note']}")
    load = f", load average {os.getloadavg()[0]:.1f}" if hasattr(os, "getloadavg") else ""
    print(f"machine: {cpu_name()}, {os.cpu_count()} logical CPUs{load}; {platform.system()} {platform.release()}")
    print(f"software: Python {platform.python_version()}, numpy {pkg('numpy')}, psycopg {pkg('psycopg')}, "
          f"pgvector-python {pkg('pgvector')}, qdrant-client {pkg('qdrant-client')}, rank-bm25 {pkg('rank-bm25')}")
    print(f"servers: PostgreSQL {info.get('postgres', '?')} with pgvector {info.get('pgvector', '?')}, "
          f"Qdrant {info.get('qdrant', '?')}" + (f", Ollama {info['server']}" if info.get("server") else ""))
    if "pg_default_plan" in info:
        print(f"pgvector: index {info['pg_indexes']} built in {info['pg_build_s']:.2f} s\n"
              f"  the planner's own choice at {len(docs)} rows: {info['pg_default_plan']}")
    if "qdrant_plan" in info:
        print(f"Qdrant: {info['qdrant_plan']} (ready after {info['qdrant_build_s']:.1f} s)")

    print(f"\nRecall@10 against exact search, and latency per query ({len(bench.Q)} queries x {ROUNDS} rounds "
          "after a warm-up round)")
    print(f"{'engine':<10}{'search':<16}{'setting':<14}{'recall@10':>10}{'p50 ms':>9}{'p95 ms':>9}  plan")
    for r in bench.rows:
        print(f"{r['engine']:<10}{r['search']:<16}{r['setting']:<14}{fmt(r['recall'], '.3f'):>10}"
              f"{r['p50']:>9.2f}{r['p95']:>9.2f}  {short_plan(r['plan'])}")

    print("\nCode lookups and questions: share with a relevant document first (hit@1) and in the top 10 (hit@10)")
    print(f"{'slice':<11}{'n':>4}{'vectors@1':>11}{'BM25@1':>8}{'vectors@10':>12}{'BM25@10':>9}  example")
    for r in lookups:
        example = "RAG questions (en, hi, hinglish)" if r["slice"] == "questions" else r["example"]
        print(f"{r['slice']:<11}{r['queries']:>4}{fmt(r['vectors_hit1'], '.3f'):>11}{fmt(r['bm25_hit1'], '.3f'):>8}"
              f"{fmt(r['vectors_hit10'], '.3f'):>12}{fmt(r['bm25_hit10'], '.3f'):>9}  {example}")
    for winner, title, prefer in (("BM25", "Vectors miss the code but BM25 ranks it first", ("en-short", "hinglish")),
                                  ("vectors", "BM25 misses the code but vectors rank it first", ("en", "hinglish"))):
        cases = [d for d in disagree if d["winner"] == winner]
        if not cases:
            continue
        print(f"\n{title} in {len(cases)} of {n_code} code lookups, for example:")
        examples = [next(d for d in cases if d["slice"] == s) for s in prefer if any(d["slice"] == s for d in cases)]
        for d in examples or cases[:1]:            # the first case of each preferred slice
            print(f"  \"{d['query']}\"")
            for engine in ("vectors", "BM25"):
                doc = d[engine.lower()]
                label = doc["label"] if len(doc["label"]) <= 66 else doc["label"][:63].rsplit(" ", 1)[0] + " ..."
                print(f"     {engine:<8} {doc['id']:<9} {label}")
    if failures:
        print("\nSelf-checks that failed:")
        for f in failures:
            print(f"  {f}")
    if bench.todo:
        print("\nNot written yet (the rows above that need them are missing):")
        for step, what in sorted(bench.todo.items()):
            print(f"  {step}: needed for {what}")


def write_outputs(bench: Bench, lookups: list[dict], failures: list[str], title: str) -> list[str]:
    OUT.mkdir(exist_ok=True)
    (OUT / "checks.json").write_text(json.dumps({"self_check_failures": failures, "not_written": bench.todo},
                                                indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    with (OUT / "recall_latency.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["engine", "search", "setting", "recall_at_10", "p50_ms", "p95_ms", "samples", "plan"])
        for r in bench.rows:
            w.writerow([r["engine"], r["search"], r["setting"], fmt(r["recall"], ".4f"), f"{r['p50']:.3f}",
                        f"{r['p95']:.3f}", r["samples"], r["plan"]])
    with (OUT / "code_lookups.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["slice", "queries", "vectors_hit1", "bm25_hit1", "vectors_hit10", "bm25_hit10", "example"])
        for r in lookups:
            w.writerow([r["slice"], r["queries"], fmt(r["vectors_hit1"], ".4f"), fmt(r["bm25_hit1"], ".4f"),
                        fmt(r["vectors_hit10"], ".4f"), fmt(r["bm25_hit10"], ".4f"), r["example"]])
    plot(bench.rows, lookups, OUT / "recall_latency.png", title)
    return ["out/recall_latency.png", "out/recall_latency.csv", "out/code_lookups.csv"]


def plot(rows: list[dict], lookups: list[dict], path: Path, title: str) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    fig, (left, right) = plt.subplots(1, 2, figsize=(13, 5), gridspec_kw={"width_ratios": [1.3, 1]})
    for (engine, search), style in {("pgvector", "HNSW"): "o-", ("Qdrant", "HNSW"): "s-",
                                    ("Qdrant", "HNSW over REST"): "D"}.items():
        pts = [r for r in rows if r["engine"] == engine and r["search"] == search and r["recall"] is not None]
        if pts:
            left.plot([r["p95"] for r in pts], [r["recall"] for r in pts], style, label=f"{engine} {search}")
            for r in pts:
                left.annotate(r["setting"].split("=")[1], (r["p95"], r["recall"]), textcoords="offset points",
                              xytext=(6, -12), fontsize=9)
    for r in rows:
        if r["search"] == "exact" and r["recall"] is not None:
            left.plot(r["p95"], r["recall"], "x", markersize=9, label=f"{r['engine']} exact")
    if left.get_legend_handles_labels()[0]:
        left.set_xscale("log")
        left.legend(fontsize=9, loc="lower left")
    else:
        left.text(0.5, 0.5, "no recall figures yet: finish steps 1 to 4", ha="center", transform=left.transAxes)
    left.set_xlabel("p95 latency per query, ms (log scale; labels are ef_search / hnsw_ef)")
    left.set_ylabel("recall@10 against exact search")
    left.set_title("Approximate search: recall against latency")
    left.grid(True, which="both", alpha=0.3)
    names = [r["slice"] for r in lookups]
    x = np.arange(len(names))
    for offset, key, label in ((-0.2, "vectors_hit1", "vectors (exact search)"), (0.2, "bm25_hit1", "BM25")):
        right.bar(x + offset, [r[key] or 0 for r in lookups], 0.4, label=label)
    right.set_xticks(x, [f"{n}\n(n={r['queries']})" for n, r in zip(names, lookups, strict=True)], fontsize=9)
    right.set_ylim(0, 1.05)
    right.set_ylabel("hit@1: a relevant document ranked first")
    right.set_title("Code lookups and questions")
    right.legend(fontsize=9)
    fig.suptitle(title, fontsize=10)
    fig.tight_layout()
    fig.savefig(path, dpi=110)
    plt.close(fig)


def record_fixture(info: dict, D: np.ndarray, Q: np.ndarray) -> None:
    """Maintainers only: store this run's vectors as the recorded fixture (float16, about 1 MB)."""
    vectors = np.vstack([D, Q])
    save_vectors(FIXTURE, dict(zip(info["keys"], vectors, strict=True)), dtype=np.float16)
    FIXTURE_META.write_text(json.dumps({
        "what": "Unit vectors for Lab 4's 440 documents and 240 queries, keyed by cache_key() in search_bench.py",
        "backend": info["backend"], "model": info["model"], "digest": info["digest"], "ollama": info.get("server"),
        "dimensions": info["dims"], "document_prompt": LOCAL.doc_prompt, "query_prompt": LOCAL.query_prompt,
        "truncate": False, "vectors": len(set(info["keys"])), "recorded": date.today().isoformat(),
        "machine": f"{cpu_name()}, {os.cpu_count()} logical CPUs, {platform.system()}",
        "stored_as": "float16; search_bench.py casts to float32 and re-normalises",
    }, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"recorded {len(set(info['keys']))} vectors in {FIXTURE.relative_to(LAB)}")


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):         # Devanagari output, even when Windows redirects to a file
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--live", action="store_true", help="embed with the hosted model (needs OPENAI_API_KEY)")
    ap.add_argument("--reembed", action="store_true", help="ignore recorded and cached vectors")
    ap.add_argument("--record-fixture", action="store_true", help=argparse.SUPPRESS)
    args = ap.parse_args()

    docs, queries = load_corpus()
    emb = HOSTED if args.live else LOCAL
    if args.live and not os.environ.get("OPENAI_API_KEY"):
        raise SystemExit("--live needs OPENAI_API_KEY (copy .env.example to .env and fill it in).")
    D, Q, info = embed_all(emb, docs, queries, args.reembed)
    if args.record_fixture and emb is LOCAL:
        record_fixture(info, D, Q)

    bench = Bench([d["id"] for d in docs], Q)
    probe_steps(bench)
    with ExitStack() as stack:                     # closes the database connections at the end
        add_numpy(bench, D)
        add_pgvector(bench, D, info, stack)
        add_qdrant(bench, D, info, stack)
        bench.measure()
    lookups, disagree = run_lookups(bench, docs, queries, D)
    failures = self_checks(D, Q)
    print_report(bench, lookups, disagree, failures, docs, queries, info)
    title = (f"Lab 4: {len(docs)} Pravah documents, {len(queries)} queries, {emb.model} ({emb.dims} dims), "
             f"{cpu_name()}, {date.today().isoformat()}")
    saved = write_outputs(bench, lookups, failures, title)
    print("\nsaved " + ", ".join(saved))


if __name__ == "__main__":
    main()
