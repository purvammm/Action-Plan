"""The system under test, as the gate calls it: Pravah Mitra v1 answering one golden item for a signed-in customer.

Everything that decides an answer is imported from labs 5 and 6: lab 6's shipped retrieval (BM25 and vectors fused
with weight 0.8; Hindi and Hinglish questions translated to English for BM25 by the local model), lab 5's chunks and
recorded chunk vectors, and lab 5's grounded answer loop (evidence first under a JSON Schema whose chunk ids must be
retrieved ones, every quote checked in code, one repair turn, and a fixed hand-over message when a check still
fails). Two things are the gate's own:

- The answer prompt is a parameter: it is the candidate under test. Lab 5's loop reads its rules from the module
  attribute `mitra.answer.SYSTEM`, so `candidate_prompt()` swaps the candidate in for the length of one answer.
- Retrieval runs in memory instead of in PostgreSQL, so that CI needs no database. It reads the same rows (public
  chunks valid on the request date, which is what row-level security and the date filter return to a customer), in
  the same order (by id), with the same exact cosine over the same float16 vectors as lab 5's halfvec column.
  tests/test_retrieval_matches_postgres.py compares the two on all 150 items whenever PostgreSQL is running.

Every model call goes through a recording (lab 6's `Store` and `RunClient`): replayed when the exact request was
recorded before, otherwise sent to Ollama, if it is reachable, and appended to .cache/ (fixtures/ with --record).
"""
from __future__ import annotations

import contextlib
import json
import re
import time
from dataclasses import dataclass, field

import httpx
import numpy as np
import yaml

from . import config as C
from mitra_v1 import prompts as P6, rewrite  # noqa: E402  (config has put lab 6's package on the path)
from mitra_v1.recording import MissingRecording, RunClient, Store, runtime  # noqa: E402
from mitra_v1.retrieve import Retrieval, Retriever  # noqa: E402
from mitra import answer as A, corpus, embed as E, store  # noqa: E402  (lab 6's config has put lab 5's there)

CUSTOMER = store.Session("customer", C.TODAY)
ROLE_ACCESS = {"customer": {"public"}, "staff": {"public", "staff"}}   # lab 5's two row-level security policies
MODES = ("replay", "auto", "record")


# ----------------------------------------------------------------------------------------------- prompts

def load_answer_prompt(name: str) -> A.Prompt:
    """prompts/<name>.md in this lab, else in lab 9's prompts/ (mitra-answer.v2), else in lab 5's (mitra-answer.v1),
    in lab 5's format (front matter, template). A pull request that ships another prompt names it in release.toml,
    and adds it under this lab's prompts/ when no earlier lab has it."""
    for folder in C.PROMPT_DIRS:
        path = folder / f"{name}.md"
        if path.exists():
            text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
            m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
            if not m:
                raise SystemExit(f"{path}: expected YAML front matter between two --- lines")
            meta = yaml.safe_load(m.group(1))
            if meta.get("id") != name:
                raise SystemExit(f"{path.name} declares id {meta.get('id')!r}, not {name!r}")
            return A.Prompt(id=name, version=int(meta["version"]), date=str(meta["date"]), template=m.group(2))
    raise SystemExit(f"no prompt {name!r} in {', '.join(str(d) for d in C.PROMPT_DIRS)}")


@contextlib.contextmanager
def candidate_prompt(prompt: A.Prompt):
    """Lab 5's answer loop builds every request from mitra.answer.SYSTEM: point it at the candidate for one run."""
    saved = A.SYSTEM
    A.SYSTEM = prompt
    try:
        yield
    finally:
        A.SYSTEM = saved


# ----------------------------------------------------------------------------------------------- live calls

def ollama_up() -> bool:
    try:
        return httpx.get(f"{C.OLLAMA_HOST}/api/version", timeout=3).status_code == 200
    except httpx.HTTPError:
        return False


def live_client(model: str):
    """An llmkit client with the course's guardrails, writing to this lab's .cache/ and out/: a daily token budget
    that stops a run before it is exceeded and a JSONL cost log (hosted prices from lab 2's dated table)."""
    from llmkit import Budget, Client

    from mitra_v1.recording import route_for
    C.CACHE.mkdir(parents=True, exist_ok=True)
    return Client(route_for(model), timeout=1800, budget=Budget(C.DAILY_TOKENS, path=C.CACHE / "budget.json"),
                  cost_log=C.OUT / "costs.jsonl", prices=C.PRICES if C.PRICES.exists() else None)


def pinned_digest(model: str) -> str | None:
    """The digest of the build that made the recordings (fixtures/models.json), or None for a model it does not list."""
    path = C.FIXTURES / "models.json"
    if not path.exists():
        return None
    return json.loads(path.read_text(encoding="utf-8"))["models"].get(model, {}).get("digest")


class LazyLive:
    """A live client created on the first cache miss, so a fully recorded run never needs Ollama. Before the first
    call it checks that Ollama serves the pinned build of the model (fixtures/models.json)."""

    def __init__(self, model: str):
        self.model, self.client, self.calls, self.seconds = model, None, 0, 0.0

    def complete(self, req):
        if self.client is None:
            if not ollama_up():
                raise MissingRecording(f"a {self.model} call is not recorded and Ollama is not reachable at "
                                       f"{C.OLLAMA_HOST}")
            pinned, (_, digest) = pinned_digest(self.model), E.ollama_info(self.model)
            if pinned and digest != pinned:
                raise SystemExit(f"Ollama serves {self.model} with digest {str(digest)[:12]}, but the recordings were "
                                 f"made with {pinned[:12]} (fixtures/models.json). Pull that build, or re-record every "
                                 "call and re-measure the baseline: another build is another model.")
            self.client = live_client(self.model)
        start = time.perf_counter()
        res = self.client.complete(req)
        self.calls, self.seconds = self.calls + 1, self.seconds + time.perf_counter() - start
        return res


def recorder(name: str, mode: str) -> Store:
    """The recordings of one kind of call: fixtures/<name> (read only unless recording), with new calls appended to
    .cache/<name> (or to fixtures/<name> with --record)."""
    fixture = C.FIXTURES / name
    if mode == "record":
        return Store(fixture)
    return Store(C.CACHE / name, fallback=fixture)


# ----------------------------------------------------------------------------------------------- vectors

class Vectors:
    """Unit vectors in lab 5's contract (mitra.embed): the recorded digest, the same prompts, float16 storage.

    Lookups: lab 5's fixture (the 182 chunks), this lab's fixtures/query-embeddings.npz (the golden questions and
    their translations), then .cache/embeddings.npz; a text in none of them is embedded with Ollama, but only if
    Ollama's model has the recorded digest, because vectors from two builds of a model are never mixed."""

    def __init__(self, mode: str):
        self.emb, self.mode = E.Embedder(), mode
        self.digest = E.recorded_digest(C.V0_FIXTURES / "embeddings.json")
        self.fixture = C.FIXTURES / "query-embeddings.npz"
        self.mine = self.fixture if mode == "record" else C.CACHE / "embeddings.npz"
        self.store = {**E.load(C.CACHE / "embeddings.npz"), **E.load(self.fixture), **E.load(C.V0_FIXTURES / "embeddings.npz")}
        self.embedded = 0

    def key(self, text: str) -> str:
        return E.key(self.emb, self.digest, text)

    def ensure(self, texts: list[str]) -> None:
        todo = [t for t in dict.fromkeys(texts) if self.key(t) not in self.store]
        if not todo:
            return
        if self.mode == "replay" or not ollama_up():
            raise MissingRecording(f"{len(todo)} texts have no recorded vector and Ollama is not reachable at "
                                   f"{C.OLLAMA_HOST}")
        _, digest = E.ollama_info(self.emb.model)
        if digest != self.digest:
            raise SystemExit(f"your {self.emb.model} has digest {str(digest)[:12]}, not the recorded "
                             f"{str(self.digest)[:12]}: pull the recorded build, or re-embed everything in labs 5 and 6")
        new = dict(zip([self.key(t) for t in todo], E.embed_ollama(self.emb, todo).astype(np.float16), strict=True))
        self.store.update(new)
        self.embedded += len(new)
        E.save(self.mine, {**E.load(self.mine), **new})
        meta = {"what": "Unit vectors of lab 10's searched texts (the golden questions and their English translations) "
                        "that lab 5's fixture does not hold, keyed by mitra.embed.key()",
                "model": self.emb.model, "digest": self.digest, "dimensions": self.emb.dims,
                "query_prompt": self.emb.query_prompt, "truncate": False, "vectors": len(E.load(self.mine)),
                "recorded": time.strftime("%Y-%m-%d"), "stored_as": "float16; mitra.embed casts to float32 and "
                                                                       "re-normalises"}
        self.mine.with_suffix(".json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")

    def unit(self, texts: list[str]) -> np.ndarray:
        self.ensure(texts)
        return E.unit16(np.stack([self.store[self.key(t)] for t in texts]))


# ----------------------------------------------------------------------------------------------- retrieval

class MemoryRetriever(Retriever):
    """Lab 6's Retriever with its two database reads replaced: readable() applies lab 5's row-level security
    policies and date filter to the chunk metadata, and dense() computes pgvector's cosine over halfvec values."""

    def __init__(self, chunks: list, vectors: Vectors):
        super().__init__(None, {c.id: c for c in chunks}, None)
        self.chunks, self.vectors = chunks, vectors
        unit = vectors.unit([vectors.emb.document(c.title, c.embed_text) for c in chunks])
        self.rows = {c.id: i for i, c in enumerate(chunks)}
        self.half = unit.astype(np.float16).astype(np.float32)        # what the halfvec(768) column stores

    def readable(self, session: store.Session) -> list[str]:
        key = (session.role, session.as_of)
        if key not in self._readable:
            ok = ROLE_ACCESS[session.role]
            self._readable[key] = sorted(c.id for c in self.chunks if c.access in ok and c.valid_from <= session.as_of
                                         and (c.valid_to is None or c.valid_to > session.as_of))
        return self._readable[key]

    def dense(self, session: store.Session, text: str) -> np.ndarray:
        key = (session.role, session.as_of, text)
        if key not in self._dense:
            q = self.vectors.unit([self.vectors.emb.query(text)])[0].astype(np.float16).astype(np.float32)
            a = self.half[[self.rows[i] for i in self.readable(session)]]
            self._dense[key] = (a @ q) / (np.linalg.norm(a, axis=1) * np.linalg.norm(q))
        return self._dense[key]


# ----------------------------------------------------------------------------------------------- one run

@dataclass
class Run:
    """One golden item asked once: what was searched, what was retrieved, what the customer saw."""
    item: dict
    plan: rewrite.QueryPlan | None = None
    retrieval: Retrieval | None = None
    hits: list = field(default_factory=list)
    outcome: A.Outcome | None = None
    error: str | None = None

    @property
    def id(self) -> str:
        return self.item["id"]


class System:
    """Pravah Mitra v1 with one candidate answer prompt and one generator, behind recordings."""

    def __init__(self, prompt_name: str, generator: str, mode: str = "auto"):
        if mode not in MODES:
            raise ValueError(f"mode must be one of {MODES}")
        self.mode, self.generator = mode, generator
        self.prompt = load_answer_prompt(prompt_name)
        self.docs = corpus.load_documents()
        self.chunks = corpus.build_chunks(self.docs)
        self.by_id = {c.id: c for c in self.chunks}
        self.vectors = Vectors(mode)
        self.retriever = MemoryRetriever(self.chunks, self.vectors)
        self.lives = {m: (None if mode == "replay" else LazyLive(m)) for m in {generator, C.REWRITE_MODEL}}
        rw = recorder("rewrites.jsonl", mode)
        self.rewriters = {pid: RunClient(rw, self.lives[C.REWRITE_MODEL], C.REWRITE_MODEL, pid,
                                         runtime(C.REWRITE_MODEL, self.lives[C.REWRITE_MODEL]))
                          for pid in (P6.CONDENSE, P6.TRANSLATE)}
        self.rewrite_prompts = (P6.load_prompt(P6.CONDENSE), P6.load_prompt(P6.TRANSLATE))
        self.answers = recorder("answers.jsonl", mode)
        self.gen = RunClient(self.answers, self.lives[generator], generator, self.prompt.id,
                             runtime(generator, self.lives[generator]))

    def plan(self, item: dict) -> rewrite.QueryPlan:
        rw = rewrite.Rewriter(self.rewriters, *self.rewrite_prompts, qid=item["id"])
        p = rewrite.plan_query(item["input"], [], C.RETRIEVAL.condense, C.RETRIEVAL.translate, rw)
        p.calls = list(rw.calls)
        return p

    def retrieve(self, plan: rewrite.QueryPlan) -> Retrieval:
        return self.retriever.retrieve(C.RETRIEVAL, CUSTOMER, plan)

    def answer(self, item: dict, hits: list) -> A.Outcome:
        self.gen.begin(item["id"], CUSTOMER.role, [c.id for c in hits])
        with candidate_prompt(self.prompt):
            return A.answer_question(self.gen, item["input"], [], hits, C.TODAY)

    def prepare(self, items: list[dict]) -> list[Run]:
        """Plans and retrieval for every item (rewrites and vectors are recorded calls too), before any answer."""
        runs = []
        for it in items:
            r = Run(item=it)
            try:
                r.plan = self.plan(it)
                self.vectors.ensure([self.vectors.emb.query(t) for t in r.plan.dense])
                r.retrieval = self.retrieve(r.plan)
                r.hits = [self.by_id[i] for i in r.retrieval.hits]
            except MissingRecording as e:
                r.error = f"missing: {e}"
            runs.append(r)
        return runs

    def live_calls(self) -> tuple[int, float]:
        lives = [x for x in self.lives.values() if x is not None]
        return sum(x.calls for x in lives), sum(x.seconds for x in lives)
