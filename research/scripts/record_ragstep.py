#!/usr/bin/env python3
"""Record the data behind the RAG pipeline step-through (widget `ragstep`, lesson 6.1).

  /root/.cache/venvs/course/bin/python research/scripts/record_ragstep.py              # replay, no model calls
  WITH_OLLAMA_PRIVATE=1 /root/.cache/tools/bin/with-ollama \
      /root/.cache/venvs/course/bin/python research/scripts/record_ragstep.py --live --max-minutes 25

Five labelled questions from labs/data/pravah/rag-questions.jsonl, each chosen for a different lesson (an exact
error code, a price-table row, a follow-up, a Hindi question and a superseded-warranty trap), go through lab 6's
pipeline (labs/m06-pravah-mitra-v1/solution, which imports lab 5's `mitra` package) stage by stage: query rewriting
(lab 6's recorded condense and translate calls), the two legs over the rows the session may read (pgvector and BM25),
weighted fusion (alpha 0.8), the cross-encoder (bge-reranker-v2-m3 over the top 20), prompt assembly with lab 5's
grounded prompt, the answer, lab 5's citation check and lab 6's judge v2 (faithfulness and correctness).

Each question runs under the full pipeline and variants that change one stage of it at a time (no rewrite, vectors
only, no reranker, k of 3 or 10); the trap question also runs without the effective-date filter. Nothing is
generated in the browser. A generator or judge request that is byte for byte one that lab 5 or lab 6 recorded (same
chunks in the same order, same prompt and parameters: the request fingerprint matches) replays that recording; any
other request is made with the same model, prompts and parameters (qwen3.5:4b through Ollama, temperature 0, seed 7,
thinking off) when --live is given, and cached in /root/.cache/ragstep/. Cross-encoder scores replay from lab 6's
fixtures/rerank.jsonl when the candidates are the same, and are computed on the CPU otherwise. The recording keeps
every call it made with its key, fingerprint and reply, so a later run replays from the recording itself.

Every variant is complete. This script's own generator and judge calls were made on 29 and 30 December 2026 over
several resumable sessions: `--live --max-minutes N` stops starting calls in time to finish inside the session, and
the next run resumes from the cache. `--only Q:V,...` limits the live calls to some variants, so that two workers
(RAGSTEP_WORKER=a, b, ...: each appends to its own calls file) can share one private Ollama server with two slots,
and `--no-write` records calls without assembling the recording. A replay without --live makes no model call and
writes the same file byte for byte: the recording's date is that of its newest call, not the day it was assembled.

The first stage needs PostgreSQL with pgvector (lab 6's retriever): the script runs that part in a subprocess under
/root/.cache/tools/bin/with-pg for a few seconds, so the shared database is never held during model calls.
Writes research/recordings/ragstep.json.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import subprocess
import sys
import time
from dataclasses import dataclass, replace
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LAB6 = ROOT / "labs" / "m06-pravah-mitra-v1"
LAB5 = ROOT / "labs" / "m05-pravah-mitra-v0"
OUT = ROOT / "research" / "recordings" / "ragstep.json"
CACHE = Path(os.environ.get("RAGSTEP_CACHE", "/root/.cache/ragstep"))
FIRST = CACHE / "first-stage.json"
CALLS = CACHE / f"calls{os.environ.get('RAGSTEP_WORKER', '')}.jsonl"   # each parallel worker appends to its own file
RERANK_CACHE = CACHE / "rerank.jsonl"
WITH_PG = Path("/root/.cache/tools/bin/with-pg")
sys.path[:0] = [str(ROOT / "labs" / "m02-llmkit" / "solution" / "src"), str(LAB6 / "solution")]
sys.dont_write_bytecode = True                   # import the labs without writing __pycache__ into them
os.environ["PYTHONDONTWRITEBYTECODE"] = "1"       # nor do the subprocesses (with-pg, the MCP server)

from mitra_v1 import config as C  # noqa: E402  (puts lab 5's package on the path)

# The questions and why each is here (the widget shows `lesson`; the checks in check_lessons() keep it true).
QUESTIONS = ["RQ-001", "RQ-016", "RQ-023", "RQ-044", "RQ-012"]
TRAP = "RQ-012"                                   # the superseded-warranty trap: also run without the date filter
ROLE = "customer"
RERANK_DEPTH = 20

FULL = C.Settings("full", lexical=True, fusion="weighted", alpha=C.ALPHA, condense=True, translate=True,
                  rerank=RERANK_DEPTH)


@dataclass(frozen=True)
class Variant:
    id: str
    label: str
    settings: C.Settings
    k: int = C.K
    date_filter: bool = True
    note: str = ""


VARIANTS = [
    Variant("full", "Full pipeline", FULL,
            note="Rewrites where a trigger says so, BM25 and vectors fused 0.8 / 0.2, the cross-encoder over the top "
                 "20, and the best 5 chunks to the prompt."),
    Variant("no-rewrite", "No rewrite", replace(FULL, name="no-rewrite", condense=False, translate=False),
            note="The customer's words are searched as typed: no condensed follow-up, no English translation."),
    Variant("vectors-only", "Vectors only", replace(FULL, name="vectors-only", lexical=False, fusion="none"),
            note="The BM25 leg is switched off, so the dense ranking goes straight to the reranker."),
    Variant("no-reranker", "No reranker", replace(FULL, name="no-reranker", rerank=0),
            note="The fused ranking goes straight to the prompt: this is lab 6's shipped v1."),
    Variant("k3", "k = 3", FULL, k=3, note="The full pipeline with three chunks in the prompt instead of five."),
    Variant("k10", "k = 10", FULL, k=10, note="The full pipeline with ten chunks in the prompt instead of five."),
    Variant("no-date-filter", "No date filter", FULL, date_filter=False,
            note="The full pipeline over every row the customer may read, superseded documents included: the "
                 "index the M6 incident left behind."),
]
BY_VARIANT = {v.id: v for v in VARIANTS}


def variants_for(qid: str) -> list[Variant]:
    return [v for v in VARIANTS if v.date_filter or qid == TRAP]


# ----------------------------------------------------------------------------------------------- first stage

def first_stage() -> dict:
    """Under with-pg: lab 6's index and query plans, then both legs and the fusion for every question and variant,
    checked against lab 6's own Retriever.retrieve()."""
    import numpy as np
    from pgvector import HalfVector

    from mitra import evaluate as E5, store
    from mitra_v1 import hybrid, lexical, pipeline
    from mitra_v1.retrieve import Retriever

    class NoDateFilter(Retriever):
        """Lab 6's retriever without the effective-date filter: every row the role may read (row-level security
        still applies), superseded documents included."""
        TAG = "no date filter"

        def readable(self, session):
            key = (session.role, self.TAG)
            if key not in self._readable:
                rows = store.as_role(self.conn, session, f"SELECT id FROM {C.TABLE} ORDER BY id")
                self._readable[key] = [r[0] for r in rows]
            return self._readable[key]

        def bm25(self, session):
            key = (session.role, self.TAG)
            if key not in self._bm25:
                self._bm25[key] = lexical.BM25([lexical.tokenize(self.by_id[i].embed_text)
                                                for i in self.readable(session)])
            return self._bm25[key]

        def dense(self, session, text):
            key = (session.role, self.TAG, text)
            if key not in self._dense:
                rows = store.as_role(self.conn, session, f"SELECT id, embedding <=> %(q)s FROM {C.TABLE}",
                                     {"q": HalfVector(self.vector_of(text))})
                found = {r[0]: float(r[1]) for r in rows}
                self._dense[key] = np.array([1.0 - found[i] for i in self.readable(session)])
            return self._dense[key]

    todo = E5.Todo()
    w = pipeline.build(todo, [v.settings for v in VARIANTS], only=set(QUESTIONS),
                       vector_cache=CACHE / "embeddings.npz")
    if todo.items:
        raise SystemExit(f"lab 6's package reports unwritten steps: {todo.items}")
    nofilter = NoDateFilter(w.conn, w.by_id, w.retriever.vector_of)
    session = store.Session(ROLE)
    out = {"index": w.index, "vectors": {k: v for k, v in w.info.items() if k != "keys"},
           "readable": {"filtered": len(w.retriever.readable(session)), "unfiltered": len(nofilter.readable(session))},
           "runs": {}}
    for q in w.questions:
        for v in variants_for(q["id"]):
            s, retr = v.settings, (w.retriever if v.date_filter else nofilter)
            plan = w.plans[(q["id"], s.condense, s.translate)]
            ids = retr.readable(session)
            dense = np.max([retr.dense(session, t) for t in plan.dense], axis=0) if s.vectors else None
            lex = retr.bm25(session).scores(lexical.tokenize(plan.lexical)) if s.lexical else None
            if dense is not None and lex is not None:
                fused = hybrid.weighted(dense, lex, s.alpha)
            else:
                fused = dense if dense is not None else lex
            ranking = hybrid.order(ids, fused)
            if v.date_filter:                         # the same ranking as lab 6's own code, or stop
                ref = w.retriever.retrieve(replace(s, rerank=0), session, plan)
                assert ref.ids == ranking[:C.RANKING_DEPTH], (q["id"], v.id, ref.ids, ranking[:10])
            pos = {cid: i for i, cid in enumerate(ids)}
            leg_rank = {}
            for name, scores in (("dense", dense), ("lexical", lex)):
                if scores is not None:
                    leg_rank[name] = {cid: r for r, cid in enumerate(hybrid.order(ids, scores), 1)}
            top = ranking[:max(RERANK_DEPTH, C.RANKING_DEPTH)]
            out["runs"][f"{q['id']}|{v.id}"] = {
                "plan": {"language": plan.language, "question": plan.question, "dense": plan.dense,
                         "lexical": plan.lexical, "condensed": plan.condensed, "english": plan.english,
                         "refused": plan.refused, "search": plan.search, "calls": plan.calls},
                "readable": len(ids),
                "dense": None if dense is None else [[c, round(float(dense[pos[c]]), 4)]
                                                     for c in hybrid.order(ids, dense)[:8]],
                "lexical": None if lex is None else [[c, round(float(lex[pos[c]]), 3)]
                                                     for c in hybrid.order(ids, lex)[:8]],
                "fused": [[c, round(float(fused[pos[c]]), 4)] for c in top],
                "legs": {c: [leg_rank.get("dense", {}).get(c), leg_rank.get("lexical", {}).get(c)] for c in top},
                "superseded": {c: r for r, c in enumerate(ranking, 1) if w.by_id[c].valid_to
                               and w.by_id[c].valid_to <= C.TODAY},
            }
    return out


def run_first_stage() -> dict:
    CACHE.mkdir(parents=True, exist_ok=True)
    if os.environ.get("DATABASE_URL"):
        FIRST.write_text(json.dumps(first_stage(), ensure_ascii=False), encoding="utf-8")
    else:
        if not WITH_PG.exists():
            raise SystemExit("the first stage needs PostgreSQL with pgvector: set DATABASE_URL or install with-pg")
        subprocess.run([str(WITH_PG), sys.executable, __file__, "--first-stage"], check=True)
    return json.loads(FIRST.read_text(encoding="utf-8"))


# ----------------------------------------------------------------------------------------------- reranking

class Rerank:
    """Cross-encoder scores for (query, candidate) lists: lab 6's fixture first (same key: run, query, exact
    candidate ids), then this script's cache and the previous recording, then the model on the CPU."""

    def __init__(self, previous: dict):
        from mitra_v1.rerank import Reranker
        self.lab6 = Reranker(LAB6 / "fixtures" / "rerank.jsonl").store
        self.mine = {}
        if RERANK_CACHE.exists():
            for line in RERANK_CACHE.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    self.mine[rec["key"]] = rec
        from mitra_v1 import rerank as R
        ids = [c[0] for c in previous.get("chunks", [])]
        for q in previous.get("questions", []):           # scores this script computed, kept in the recording
            for item in q["variants"].values():
                r = q["reranks"].get(item.get("rerank") or "")
                if r and r["src"] == "here":
                    cands = [ids[i] for i, _ in r["scores"]]
                    key = R.pair_key(f"{q['id']}|{ROLE}", q["stages"][item["stage"]]["plan"]["search"], cands)
                    self.mine.setdefault(key, {"key": key, "candidates": cands, "scores": [s for _, s in r["scores"]],
                                               "seconds": {"10": r["s10"], "20": r["s20"]},
                                               "recorded": r["recorded"]})
        self.model, self.live_calls = None, 0

    def _load(self):
        if self.model is None:
            import torch
            from sentence_transformers import CrossEncoder
            from mitra_v1 import rerank as R
            self.model = CrossEncoder(R.MODEL, device="cpu", max_length=R.MAX_LENGTH,
                                      model_kwargs={"dtype": getattr(torch, R.DTYPE)})
            self.model.predict([("warm-up", "warm-up")])
        return self.model

    def score(self, run_key: str, query: str, cands: list[str], by_id: dict) -> dict:
        from mitra_v1 import rerank as R
        key = R.pair_key(run_key, query, cands)
        if key in self.lab6:
            return {**self.lab6[key], "source": "lab6"}
        if key in self.mine:
            return {**self.mine[key], "source": "here"}
        model = self._load()
        texts = [by_id[c].embed_text for c in cands]
        start = time.perf_counter()
        first = model.predict([(query, t) for t in texts[:10]], batch_size=R.BATCH)
        t10 = time.perf_counter() - start
        rest = model.predict([(query, t) for t in texts[10:]], batch_size=R.BATCH) if len(texts) > 10 else []
        t20 = time.perf_counter() - start
        rec = {"key": key, "query": query, "candidates": cands, "scores": [round(float(x), 6) for x in [*first, *rest]],
               "seconds": {"10": round(t10, 3), "20": round(t20, 3)}, "model": R.MODEL, "dtype": R.DTYPE,
               "max_length": R.MAX_LENGTH, "batch_size": R.BATCH, "device": "cpu",
               "recorded": dt.date.today().isoformat()}
        self.mine[key] = rec
        self.live_calls += 1
        with RERANK_CACHE.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        print(f"  reranked {run_key} ({len(cands)} pairs, {t20:.1f} s)", flush=True)
        return {**rec, "source": "here"}

    def check_against_lab6(self, by_id: dict) -> float | None:
        """Re-score one of lab 6's recorded candidate lists here: the largest absolute difference in score."""
        if self.model is None:
            return None
        rec = next(iter(self.lab6.values()))
        texts = [by_id[c].embed_text for c in rec["candidates"]]
        got = self.model.predict([(rec["query"], t) for t in texts], batch_size=16)
        return max(abs(float(a) - b) for a, b in zip(got, rec["scores"], strict=True))


# ----------------------------------------------------------------------------------------------- model calls

class Missing(LookupError):
    """A call that no recording holds, outside --live or after the time budget."""


class Calls:
    """This script's own model calls: /root/.cache/ragstep/calls.jsonl plus the previous recording's `calls`,
    keyed by (recording key, request fingerprint)."""

    def __init__(self, previous: dict):
        self.data: dict[tuple[str, str], dict] = {}
        for path in sorted(CACHE.glob("calls*.jsonl")):
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.strip():
                    rec = json.loads(line)
                    self.data[(rec["key"], rec["request_sha"])] = rec
        # The previous recording keeps the calls this script made (answers' attempts and judge calls marked
        # "here", with key, fingerprint and the raw reply), so a later run replays them without a model.
        kept = [(at, at.get("raw")) for a in previous.get("answers", {}).values() for at in a["attempts"]]
        for v in previous.get("verdicts", {}).values():
            for c in v.get("jcalls", []):         # a parsed reply rebuilt as JSON replays the same verdict
                faith = c["key"].startswith("mitra-judge-faithfulness")
                parsed = ({"verdicts": [{"evidence": x["ev"], "supported": x["ok"]} for x in v["claims"]]} if faith
                          else {"reason": v["reason"], "verdict": v["verdict"]})
                kept.append((c, c.get("raw", json.dumps(parsed, ensure_ascii=False))))
        runtime = previous.get("models", {}).get("runtime", "")
        for c, text in kept:
            if c.get("src") == "here" and text is not None:
                self.data.setdefault((c["key"], c["sha"]), {
                    "key": c["key"], "request_sha": c["sha"], "text": text, "stop": c["stop"], "input": c["in"],
                    "output": c["out"], "latency_ms": c["ms"], "recorded": c["recorded"], "model": C.CHAT_MODEL,
                    "runtime": runtime})
        self.used: dict[tuple[str, str], dict] = {}

    def append(self, rec: dict) -> None:
        self.data[(rec["key"], rec["request_sha"])] = rec
        with CALLS.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")


class Replay:
    """An llmkit-style client for lab 5's answer loop and lab 6's judge. A request whose fingerprint equals a
    recorded one (lab 6's fixtures, then lab 5's, then this script's own calls) replays it; otherwise, with a live
    client and time left, the model is called and the call is kept. Keys follow lab 5: prompt | model | run | n."""

    def __init__(self, prompt_id: str, labs: list[tuple[str, dict]], mine: Calls, live, deadline: float | None,
                 reserve: float = 0):
        self.prompt_id, self.labs, self.mine, self.live, self.deadline = prompt_id, labs, mine, live, deadline
        self.reserve = reserve                    # seconds a call may need; none starts later than deadline - reserve
        self.model, self.run, self.attempt, self.chunks, self.log = C.CHAT_MODEL, "", 0, [], []
        self.provider = "ollama"

    def begin(self, qid: str, role: str, chunk_ids: list[str]) -> None:
        self.run, self.attempt, self.chunks = f"{qid}|{role}", 0, list(chunk_ids)

    def complete(self, req):
        from llmkit import Result, Usage
        from mitra.recording import fingerprint
        self.attempt += 1
        key, sha = f"{self.prompt_id}|{self.model}|{self.run}|{self.attempt}", fingerprint(req)
        rec, source = None, None
        for name, store in self.labs:
            r = store.get(key)
            if r is not None and r["request_sha"] == sha:
                rec, source = r, name
                break
        if rec is None and (key, sha) in self.mine.data:
            rec, source = self.mine.data[(key, sha)], "here"
        if rec is None:
            # A call on a busy shared CPU can take minutes: start one only if it can finish inside the session.
            if self.live is None or (self.deadline and time.time() + self.reserve > self.deadline):
                raise Missing(key)
            try:
                res = self.live.complete(req)
            except Exception as e:  # noqa: BLE001 - a busy shared server fails in many ways; resume next time
                print(f"  {key}: the model call failed ({type(e).__name__}: {str(e)[:160]})", flush=True)
                raise Missing(f"{key} (the call failed; run again)") from None
            rec = {"key": key, "chunks": self.chunks, "text": res.text, "stop": res.stop, "input": res.usage.input,
                   "output": res.usage.output, "latency_ms": round(res.latency_ms, 1), "model": self.model,
                   "params": {k: v for k, v in req.model_dump().items()
                              if k in ("temperature", "seed", "max_output_tokens", "options")},
                   "recorded": dt.date.today().isoformat(), "request_sha": sha, "runtime": RUNTIME.get("ollama", "")}
            self.mine.append(rec)
            source = "here"
            print(f"  {key}: {res.usage.input} in, {res.usage.output} out, {res.latency_ms / 1000:.0f} s", flush=True)
        if source == "here":
            self.mine.used[(key, sha)] = rec
        self.log.append({"source": source, "key": key, "sha": sha, "recorded": rec["recorded"], "text": rec["text"],
                         "stop": rec["stop"], "in": rec["input"], "out": rec["output"], "ms": rec["latency_ms"],
                         "runtime": rec.get("runtime", "")})
        return Result(text=rec["text"], stop=rec["stop"], usage=Usage(input=rec["input"], output=rec["output"]),
                      provider="ollama", model=self.model, latency_ms=rec["latency_ms"])


RUNTIME: dict[str, str] = {}


def live_client():
    """llmkit's client for the local model, with a daily token budget and a cost log kept in the cache folder."""
    from llmkit import Budget, Client
    from mitra.recording import route_for, runtime_of
    RUNTIME["ollama"] = runtime_of(route_for(C.CHAT_MODEL))
    return Client(route_for(C.CHAT_MODEL), timeout=1800, budget=Budget(1_500_000, path=CACHE / "budget.json"),
                  cost_log=CACHE / "costs.jsonl")


def read_jsonl(path: Path) -> dict:
    from mitra_v1.recording import read_any
    return read_any(path)


# ----------------------------------------------------------------------------------------------- one question

def context_of(run: dict, v: Variant, rr: Rerank, by_id: dict) -> tuple[list[str], dict | None]:
    """The chunk ids that go into the prompt, and the reranker's record when the variant reranks."""
    ranking = [c for c, _ in run["fused"]]
    if not v.settings.rerank:
        return ranking[:v.k], None
    cands = ranking[:RERANK_DEPTH]
    rec = rr.score(f"{run['qid']}|{ROLE}", run["plan"]["search"], cands, by_id)
    sc = dict(zip(rec["candidates"], rec["scores"], strict=True))
    order = sorted(cands, key=lambda c: (-sc[c], c))
    return order[:v.k], rec


def answer_and_judge(q: dict, ctx: list[str], by_id: dict, clients: dict):
    """Lab 5's answer loop on these chunks, then lab 6's judge v2 on what a customer would see."""
    from mitra import answer as A, evaluate as E5
    from mitra_v1 import judge as J
    gen = clients["answer"]
    gen.log = []
    gen.begin(q["id"], ROLE, ctx)
    outcome = A.answer_question(gen, q["question"], q.get("history", []), [by_id[i] for i in ctx], C.TODAY,
                                strict=False)
    answer_log = list(gen.log)
    run = E5.Run(q, ROLE)
    run.answer_hits, run.outcome = [by_id[i] for i in ctx], outcome
    v = J.Verdicts()
    for part in ("faith", "correct"):
        clients[part].log = []
    J.judge_faithfulness(clients["faith"], run, v)
    J.judge_correctness(clients["correct"], run, v)
    return outcome, answer_log, v, {"faith": list(clients["faith"].log), "correct": list(clients["correct"].log)}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--live", action="store_true", help="make the model calls that are not recorded (needs Ollama)")
    ap.add_argument("--max-minutes", type=float, default=25, help="stop starting new model calls after this long")
    ap.add_argument("--first-stage", action="store_true", help=argparse.SUPPRESS)
    ap.add_argument("--partial", action="store_true",
                    help="with variants missing, write a work copy to the cache instead of failing "
                         "(never the recording)")
    ap.add_argument("--only", help="comma-separated question:variant pairs to record live (parallel workers)")
    ap.add_argument("--no-write", action="store_true", help="record calls only; do not write the recording")
    a = ap.parse_args()
    if a.first_stage:
        FIRST.write_text(json.dumps(first_stage(), ensure_ascii=False), encoding="utf-8")
        return
    deadline = time.time() + a.max_minutes * 60 if a.live else None
    only = {x.strip() for x in a.only.split(",")} if a.only else None
    # Parallel workers reuse the first stage the last full run computed, so they never queue for the database.
    first = json.loads(FIRST.read_text(encoding="utf-8")) if a.no_write and FIRST.exists() else run_first_stage()
    previous = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}

    from mitra import corpus
    from mitra_v1 import measure, prompts as P
    docs = corpus.load_documents()
    chunks = corpus.build_chunks(docs)
    by_id = {c.id: c for c in chunks}
    questions = {q["id"]: q for q in corpus.load_questions() if q["id"] in QUESTIONS}
    rr = Rerank(previous)
    mine = Calls(previous)
    live = live_client() if a.live else None
    answers_lab = [("lab6", read_jsonl(LAB6 / "fixtures" / "answers.jsonl")),
                   ("lab5", read_jsonl(LAB5 / "fixtures" / "answers.jsonl"))]
    judge_lab = [("lab6", read_jsonl(LAB6 / "fixtures" / "judge.jsonl"))]
    # Lab 5 keys every attempt of a run, repair turns included, under the answer prompt's id, so one client serves
    # the whole answer loop.
    clients = {"answer": Replay("mitra-answer.v1", answers_lab, mine, live, deadline, reserve=480),
               "faith": Replay(P.FAITHFULNESS, judge_lab, mine, live, deadline, reserve=180),
               "correct": Replay(P.CORRECTNESS, judge_lab, mine, live, deadline, reserve=120)}

    results, missing = {}, []
    # The most telling variants first, so that a session cut short by --max-minutes has recorded what matters most:
    # every question's full pipeline, then the trap and the stage switches, then k = 3 and the long k = 10 prompts.
    rank = {"full": 0, "no-date-filter": 1, "no-reranker": 1, "no-rewrite": 2, "vectors-only": 3, "k3": 4, "k10": 5}
    todo = sorted(((qid, v) for qid in QUESTIONS for v in variants_for(qid)),
                  key=lambda x: (rank[x[1].id], QUESTIONS.index(x[0])))
    for qid, v in todo:
        q = questions[qid]
        run = {**first["runs"][f"{qid}|{v.id}"], "qid": qid}
        ctx, rec = context_of(run, v, rr, by_id)
        sections = [by_id[c].section for c in ctx]
        metrics = measure.score(q, sections, v.k)
        entry = {"run": run, "context": ctx, "rerank": rec, "metrics": metrics}
        for c in clients.values():                # with --only, other variants replay and never call the model
            c.live = live if only is None or f"{qid}:{v.id}" in only else None
        try:
            entry["outcome"], entry["answer_log"], entry["verdicts"], entry["judge_log"] = \
                answer_and_judge(q, ctx, by_id, clients)
        except Missing as e:
            missing.append((qid, v.id, str(e)))
        results[(qid, v.id)] = entry
        print(f"{qid} {v.id:<15} recall@{v.k} {metrics['recall']:.2f}  ctx {', '.join(ctx)}"
              + ("" if "outcome" not in entry else
                 f"\n    {entry['outcome'].status}, faithfulness {entry['verdicts'].faithfulness}, "
                 f"{entry['verdicts'].verdict}; answer from {sorted({x['source'] for x in entry['answer_log']})}"),
              flush=True)
    if rr.live_calls:
        diff = rr.check_against_lab6(by_id)
        print(f"cross-encoder here vs lab 6's recorded scores, largest difference: {diff:.2e}")
    if missing:
        print(f"\n{len(missing)} variants still need model calls (run with --live):")
        for q, v, e in missing:
            print(f"  {q} {v}: {e}")
        if a.no_write or not a.partial:
            sys.exit(1)
    if a.no_write:
        return
    if missing:                                   # --partial: a work file for checking a run, never the recording
        part = CACHE / "ragstep.partial.json"
        part.write_text(json.dumps(assemble(first, questions, results, by_id, rr, mine, previous),
                                   ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"wrote {part} (partial); {OUT.relative_to(ROOT)} is unchanged")
        return
    rec = assemble(first, questions, results, by_id, rr, mine, previous)
    check_lessons(rec, by_id)
    OUT.write_text(json.dumps(rec, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size / 1024:.0f} KB)")


# ----------------------------------------------------------------------------------------------- the recording

def assemble(first: dict, questions: dict, results: dict, by_id: dict, rr: Rerank, mine: Calls,
             previous: dict) -> dict:
    """The recording the widget replays, normalised so that it stays small: documents and chunks once (texts only
    for chunks that reached a prompt), each question's distinct first stages and rerankings once, and answers and
    verdicts once per distinct generator request. Calls this script made keep their key, fingerprint and reply."""
    from mitra import answer as A
    from mitra_v1 import judge as J, prompts as P, rewrite as RW
    doc_ix: dict[str, int] = {}
    docs: list[dict] = []
    chunk_ix: dict[str, int] = {}
    chunks: list[list] = []
    in_prompt: set[str] = set()

    def ix(cid: str) -> int:
        if cid not in chunk_ix:
            c = by_id[cid]
            if c.doc_id not in doc_ix:
                doc_ix[c.doc_id] = len(docs)
                docs.append({"id": c.doc_id, "title": c.doc_title, "version": c.version, "from": c.valid_from,
                             "to": c.valid_to, "access": c.access, "lang": c.language})
            chunk_ix[cid] = len(chunks)
            chunks.append([cid, doc_ix[c.doc_id], c.title, None])
        return chunk_ix[cid]

    def first_stage_of(run: dict) -> dict:
        out = {"plan": {k: run["plan"][k] for k in ("language", "condensed", "english", "refused", "dense",
                                                     "lexical", "search")},
               "rewrites": [{"prompt": c["prompt"], "s": round(c["seconds"], 1), "in": c["input"], "out": c["output"]}
                            for c in run["plan"]["calls"]],
               "readable": run["readable"],
               "dense": [[ix(c), s] for c, s in run["dense"]] if run["dense"] else None,
               "lexical": [[ix(c), round(s, 2)] for c, s in run["lexical"]] if run["lexical"] else None,
               "fused": [[ix(c), s] for c, s in run["fused"][:RERANK_DEPTH]],
               "legs": [run["legs"][c] for c, _ in run["fused"][:RERANK_DEPTH]]}
        sup = sorted(run["superseded"].items(), key=lambda kv: kv[1])
        if sup and sup[0][1] <= 50:
            out["superseded"] = [[ix(c), rank] for c, rank in sup[:5]]
        return out

    answers, verdicts, out_q = {}, {}, []
    for qid in QUESTIONS:
        q = questions[qid]
        stages, reranks, qv = {}, {}, {}
        for v in variants_for(qid):
            e = results[(qid, v.id)]
            fs = first_stage_of(e["run"])
            sid = next((k for k, x in stages.items() if x == fs), None)
            if sid is None:
                sid = f"s{len(stages) + 1}"
                stages[sid] = fs
            item = {"stage": sid, "context": [ix(c) for c in e["context"]], "k": v.k,
                    "metrics": {k: round(x, 4) for k, x in e["metrics"].items()}}
            in_prompt.update(e["context"])
            if v.settings.rerank and e["rerank"]:
                r = e["rerank"]
                rx = {"scores": [[ix(c), s] for c, s in zip(r["candidates"], r["scores"], strict=True)],
                      "s10": r["seconds"]["10"], "s20": r["seconds"]["20"], "src": r["source"],
                      "recorded": r["recorded"]}
                rid = next((k for k, x in reranks.items() if x == rx), None)
                if rid is None:
                    rid = f"r{len(reranks) + 1}"
                    reranks[rid] = rx
                item["rerank"] = rid
            if "outcome" in e:
                o, log, vd, jlog = e["outcome"], e["answer_log"], e["verdicts"], e["judge_log"]
                aid = log[0]["sha"]
                item["answer"] = aid
                if aid not in answers:
                    answers[aid] = {"status": o.status, "repairs": o.repairs, "attempts": [
                        {"raw": at.text, "stop": at.stop, "in": at.tokens_in, "out": at.tokens_out,
                         "ms": round(at.latency_ms), "status": at.status, "checks": at.checks, "problem": at.problem,
                         "key": c["key"], "sha": c["sha"], "src": c["source"], "recorded": c["recorded"]}
                        for at, c in zip(o.attempts, log, strict=True)]}
                    calls = jlog["faith"] + jlog["correct"]
                    verdicts[aid] = {
                        "faith": vd.faithfulness, "claims": [{"c": c["claim"], "ok": c["supported"],
                                                             "ev": c.get("evidence", "")} for c in vd.claims],
                        "correct": vd.correctness, "verdict": vd.verdict, "reason": vd.correct_reason,
                        "key_facts": vd.key_facts, "failures": vd.failures,
                        "jcalls": [judge_call(c) for c in calls]}
            qv[v.id] = item
        out_q.append({"id": qid, "q": q["question"], "history": q.get("history", []), "lang": q["language"],
                      "type": q["type"], "reference": q["reference_answer"],
                      "must": sorted({f"{r['doc_id'].removesuffix('.hi')}#{r['section_id']}" for r in q["must_cite"]}),
                      **LESSONS.get(qid, {}), "stages": stages, "reranks": reranks, "variants": qv})
    for cid in in_prompt:
        chunks[chunk_ix[cid]][3] = by_id[cid].text
    gen = {k: v for k, v in A.GEN.items() if k != "options"}
    # The recording's date is that of the newest call or reranking in it, so a replay on a later day writes the same
    # bytes.
    dates = [at["recorded"] for a in answers.values() for at in a["attempts"]]
    dates += [c["recorded"] for v in verdicts.values() for c in v["jcalls"]]
    dates += [r["recorded"] for q in out_q for r in q["reranks"].values()]
    return {
        "recorded": max(dates), "source": "research/scripts/record_ragstep.py",
        "lab": "labs/m06-pravah-mitra-v1", "today": C.TODAY, "role": ROLE,
        "models": {
            "generator": {"model": C.CHAT_MODEL, "key": "local.small", "prompt": A.SYSTEM.id, "repair": A.REPAIR.id,
                          "params": {**gen, **A.GEN["options"], "think": False}, "prompt_text": A.SYSTEM.text},
            "rewriter": {"model": C.REWRITE_MODEL, "key": "local.small", "prompts": [P.CONDENSE, P.TRANSLATE],
                         "params": {**{k: v for k, v in RW.GEN.items() if k != "options"}, **RW.GEN["options"]}},
            "embedder": {"model": C.EMBED_MODEL, "key": "local.embed", "dims": 768},
            "reranker": {"model": "BAAI/bge-reranker-v2-m3", "key": "hf.rerank", "dtype": "float32",
                         "max_length": 512, "device": "cpu", "depth": RERANK_DEPTH},
            "judge": {"model": C.JUDGE_MODEL, "key": "local.small", "prompts": list(P.JUDGE_PROMPTS["v2"]),
                      "params": {**{k: v for k, v in J.GEN.items() if k != "options"}, **J.GEN["options"]}},
            "runtime": next((c["runtime"] for c in mine.used.values() if c.get("runtime")),
                            previous.get("models", {}).get("runtime", "ollama 0.40.25")),
        },
        "index": {**{k: first["index"][k] for k in ("postgres", "pgvector", "rows")},
                  "readable": first["readable"]["filtered"], "unfiltered": first["readable"]["unfiltered"],
                  "superseded": sum(1 for c in by_id.values() if c.valid_to and c.valid_to <= C.TODAY),
                  "staff": sum(1 for c in by_id.values() if c.access == "staff"), "alpha": C.ALPHA},
        "variants": [{"id": v.id, "label": v.label, "note": v.note, "k": v.k} for v in VARIANTS],
        "fallback": A.FALLBACK, "decline": A.DECLINE,
        "docs": docs, "chunks": chunks, "questions": out_q, "answers": answers, "verdicts": verdicts,
        "facts": FACTS,
    }


FACTS = [  # what the widget relies on, with where and when it was checked
    {"fact": "BAAI/bge-reranker-v2-m3 is a multilingual cross-encoder that scores a (query, passage) pair; "
             "sentence-transformers' CrossEncoder truncates pairs at max_length (512 here)",
     "source": "m06.bge_reranker and m06.st.crossencoder in src/content/m06/facts.yaml", "checked": "2026-12-25",
     "status": "verified"},
    {"fact": "every retrieval number, rewrite, answer and verdict comes from lab 6's code and fixtures or from calls "
             "made by this script with lab 6's model, prompts and parameters",
     "source": "labs/m06-pravah-mitra-v1 (fixtures/README.md)", "checked": "2026-12-29", "status": "sandbox"},
    {"fact": "on 29 December 2026 the shared build machine decoded qwen3.5:4b at 0.4 to 2 tokens a second during "
             "this recording; one answer call took up to 17 minutes",
     "source": "Ollama 0.40.25 server log, private port",
     "checked": "2026-12-29", "status": "sandbox"},
    {"fact": "on 30 December 2026 the 28 calls that completed the last 11 variants took 16 s to 15 minutes each, up "
             "to two requests at a time on a private Ollama server, while other jobs raised the 8-core machine's load "
             "average to 20; 43 minutes of wall-clock time in three sessions",
     "source": "this script's call log (/root/.cache/ragstep/calls-*.jsonl) and uptime", "checked": "2026-12-30",
     "status": "sandbox"},
]


def judge_call(c: dict) -> dict:
    """One judge call as kept in the recording. A parsed reply is enough to replay it (no later request contains
    it), so the raw text is kept only for a call this script made whose reply did not parse."""
    out = {"key": c["key"], "sha": c["sha"], "src": c["source"], "recorded": c["recorded"], "stop": c["stop"],
           "in": c["in"], "out": c["out"], "ms": round(c["ms"])}
    if c["source"] == "here":
        try:
            json.loads(c["text"])
            ok = c["stop"] != "truncated"
        except ValueError:
            ok = False
        if not ok:
            out["raw"] = c["text"]
    return out


LESSONS: dict[str, dict] = {
    "RQ-001": {"lesson": (
        "An exact dashboard code is the easy case. Both legs rank error-code-reference#e-35 first, and the "
        "cross-encoder gives it 0.971 against at most 0.315 for any other candidate, so every variant answers "
        "correctly with verified quotes. What changes is cost: the k = 10 prompt is 3,285 tokens against 1,209 at "
        "k = 5 and 831 at k = 3, for the same answer.")},
    "RQ-016": {"lesson": (
        "The price is one row, ACC-08, near the end of a 58-row table, in piece 3 of the price list. The "
        "cross-encoder prefers the two manuals' accessory sections, which mention a floor mat but say prices are "
        "in the price list. At k = 3 the price piece falls out and the model declines. At k = 5 it is fourth, and "
        "the model quotes the table header and the ACC-08 row as one passage, which the chunk does not contain as "
        "written; after the repair turn the customer gets the hand-over message instead of the right ₹449. At k = 10 "
        "all three pieces of the table are in a 5,031-token prompt and the same misquote survives the repair: more "
        "context did not help. Without the reranker the model quotes the row alone and it verifies. Section-level "
        "recall is 1.00 in every variant except k = 3."),
        "needs": {"text": "| ACC-08 | Floor mat |",
                  "label": "the floor-mat row ACC-08, in piece 3 of the price table"}},
    "RQ-023": {"lesson": (
        "\u201cIt\u201d is E-17, named only in the earlier turn. Condensed, the question finds "
        "manual-swift-pro#monsoon-care "
        "at #2 after fusion; searched as typed, the section is not in the top 20 at all. The cross-encoder then "
        "pushes it to #7, below the E-17 bulletin and the error-code entry, which say much the same: recall@5 is 0, "
        "yet the answer is faithful and close to the reference. The correctness judge calls it incorrect for adding "
        "the warranty's floorboard condition, which the reference leaves out but does not contradict. The verdict "
        "does not follow recall: searched as typed and at k = 3, both with recall 0, the answers are judged correct, "
        "while lab 6's v1, with recall 1.00, is only partial. Read verdicts, do not only count them.")},
    "RQ-044": {"lesson": (
        "A Hindi question over English documents. Translated for BM25, it finds the roadside guide's flooded-scooter "
        "section at #2 after fusion; as typed, neither labelled section is in the top 10. The translation also "
        "dropped \u201cabove\u201d (\u090a\u092a\u0930) from \u201csubmerged above the floorboard\u201d, which costs "
        "nothing here because "
        "generation reads the customer's own words. Searched as typed, and with vectors only (the same five chunks), "
        "the Hindi warranty summary comes first and the answer turns it round: \u201c\u0939\u093e\u0901, "
        "\u0935\u093e\u0930\u0902\u091f\u0940 \u092e\u093f\u0932\u0947\u0917\u0940\u201d (yes, the warranty applies) "
        "to a scooter submerged above the floorboard, though the line it quotes says \u201c\u0921\u0942\u092c\u093e "
        "\u0928 \u0939\u094b\u201d (not submerged). Both quotes verify and the faithfulness judge supports both "
        "sentences; only the correctness judge, which reads the reference answer, catches it. The faithfulness judge "
        "also marks the right \u201cno\u201d unsupported in all four variants that give it. In Hindi, read the "
        "claims, not the score.")},
    "RQ-012": {"lesson": (
        "The superseded-warranty trap: version 1 ended the warranty when the scooter was sold; version 2 passes it on "
        "if the transfer is registered within 30 days. Without the date filter, version 1's cover table is back in "
        "the index and the cross-encoder ranks it first (0.747, above version 2's 0.538). This time the model "
        "followed prompt rule 4 and answered from version 2, but only the filter in SQL guarantees that. The "
        "reranker also moves the labelled transfer section from #1 to #15, #16 or #17 in every reranked variant, "
        "and no shown "
        "answer says the one thing the buyer must still do: register the transfer with Pravah within 30 days. At "
        "k = 10 a misquoted row of the cover table survives the repair turn, so the customer gets the hand-over.")},
}


def check_lessons(rec: dict, by_id: dict) -> None:
    """The facts the lesson texts rely on; a re-recording that changes one fails here instead of shipping a stale
    sentence."""
    ids = [c[0] for c in rec["chunks"]]
    Q = {q["id"]: q for q in rec["questions"]}

    def var(qid, vid):
        return Q[qid]["variants"][vid]

    def answer(qid, vid):
        return rec["answers"][var(qid, vid)["answer"]]

    def verdict(qid, vid):
        return rec["verdicts"][var(qid, vid)["answer"]]

    def stage(qid, vid):
        return Q[qid]["stages"][var(qid, vid)["stage"]]

    def fused_rank(qid, vid, cid, n=20):
        top = [ids[i] for i, _ in stage(qid, vid)["fused"][:n]]
        return top.index(cid) + 1 if cid in top else None

    def reranked(qid, vid):
        r = Q[qid]["reranks"][var(qid, vid)["rerank"]]
        return [(ids[c], s) for c, s in sorted(r["scores"], key=lambda x: (-x[1], ids[x[0]]))]

    e35 = "error-code-reference#e-35"
    full1 = stage("RQ-001", "full")
    assert full1["dense"][0][0] == ids.index(e35) and full1["lexical"][0][0] == ids.index(e35)
    top = reranked("RQ-001", "full")
    assert top[0] == (e35, top[0][1]) and round(top[0][1], 3) == 0.971 and round(top[1][1], 3) == 0.315
    assert [answer("RQ-001", v)["attempts"][0]["in"] for v in ("k10", "full", "k3")] == [3285, 1209, 831]
    assert all(verdict("RQ-001", v)["verdict"] == "correct" for v in Q["RQ-001"]["variants"])

    def cites(a, n=-1):                       # an attempt's citations with the check's result for each
        at = a["attempts"][n]
        return [(c["chunk_id"], c["quote"], ok) for c, ok in zip(json.loads(at["raw"])["citations"], at["checks"],
                                                                  strict=True)]

    def header_and_row(a):                    # every attempt quotes the price table's header and row ACC-08 as one
        return all([(c, "| Code |" in q and "ACC-08" in q, ok) for c, q, ok in cites(a, n)]
                   == [("price-list-2026#price-table/3", True, False)] for n in range(len(a["attempts"])))

    assert answer("RQ-016", "k3")["status"] == "not_in_documents"
    for v in ("full", "k10"):
        assert answer("RQ-016", v)["status"] == "unsupported" and answer("RQ-016", v)["repairs"] == 1, v
        assert header_and_row(answer("RQ-016", v)), v
    pieces = {c for c in by_id if c.startswith("price-list-2026#price-table/")}
    assert len(pieces) == 3 and pieces <= {ids[c] for c in var("RQ-016", "k10")["context"]}
    assert answer("RQ-016", "k10")["attempts"][0]["in"] == 5031
    row = cites(answer("RQ-016", "no-reranker"))
    assert answer("RQ-016", "no-reranker")["status"] == "answered" and len(row) == 1
    assert row[0][1].strip("| ").startswith("ACC-08") and "| Code |" not in row[0][1]
    assert [c for c, _ in reranked("RQ-016", "full")].index("price-list-2026#price-table/3") == 3
    assert all((x["metrics"]["recall"] == 1) == (v != "k3") for v, x in Q["RQ-016"]["variants"].items())
    assert fused_rank("RQ-023", "full", "manual-swift-pro#monsoon-care") == 2
    assert fused_rank("RQ-023", "no-rewrite", "manual-swift-pro#monsoon-care") is None
    assert [c for c, _ in reranked("RQ-023", "full")].index("manual-swift-pro#monsoon-care") == 6
    assert verdict("RQ-023", "full")["faith"] == 1 and verdict("RQ-023", "full")["verdict"] == "incorrect"
    rv = {v: (x["metrics"]["recall"], verdict("RQ-023", v)["verdict"]) for v, x in Q["RQ-023"]["variants"].items()}
    assert rv["no-rewrite"] == rv["k3"] == (0, "correct") and rv["no-reranker"] == (1, "partial"), rv
    assert fused_rank("RQ-044", "full", "roadside-assistance#flooded-scooter") == 2
    assert all(fused_rank("RQ-044", "no-rewrite", c, 10) is None for c in Q["RQ-044"]["must"])
    english = stage("RQ-044", "full")["plan"]["english"]
    assert "floorboard" in english and "above" not in english
    typed, vec = var("RQ-044", "no-rewrite"), var("RQ-044", "vectors-only")
    assert typed["context"] == vec["context"] and typed["answer"] == vec["answer"]
    assert ids[typed["context"][0]] == "warranty-v2.hi#summary"
    yes, no_ = "\u0939\u093e\u0901, \u0935\u093e\u0930\u0902\u091f\u0940 \u092e\u093f\u0932\u0947\u0917\u0940", \
        "\u0935\u093e\u0930\u0902\u091f\u0940 \u0928\u0939\u0940\u0902"      # "yes, warranty applies", "warranty not"
    above, was_under, not_under = "\u090a\u092a\u0930", "\u0921\u0942\u092c\u093e \u0925\u093e", \
        "\u0921\u0942\u092c\u093e \u0928 \u0939\u094b"                            # above, was submerged, not submerged
    turned = shown_text(answer("RQ-044", "no-rewrite"))
    assert turned.startswith(yes) and above in turned and was_under in turned
    quoted = cites(answer("RQ-044", "no-rewrite"))
    assert all(ok for _, _, ok in quoted)
    assert any(c == "warranty-v2.hi#summary" and not_under in q for c, q, _ in quoted)
    assert verdict("RQ-044", "no-rewrite")["faith"] == 1 and verdict("RQ-044", "no-rewrite")["verdict"] == "incorrect"
    no = [v for v in Q["RQ-044"]["variants"] if shown_text(answer("RQ-044", v)).startswith(no_)]
    assert len(no) == 4 and all(not verdict("RQ-044", v)["claims"][0]["ok"] for v in no), no
    nd = reranked("RQ-012", "no-date-filter")
    assert nd[0][0] == "warranty-v1#coverage-periods" and round(nd[0][1], 3) == 0.747 and round(nd[1][1], 3) == 0.538
    assert "version 2" in shown_text(answer("RQ-012", "no-date-filter"))
    assert fused_rank("RQ-012", "full", "warranty-v2#transfer") == 1
    for v, x in Q["RQ-012"]["variants"].items():
        if x.get("rerank"):
            assert [c for c, _ in reranked("RQ-012", v)].index("warranty-v2#transfer") + 1 in (15, 16, 17), v
        if answer("RQ-012", v)["status"] == "answered":
            assert "Pravah" not in shown_text(answer("RQ-012", v)), v
    k10 = answer("RQ-012", "k10")
    assert k10["status"] == "unsupported" and k10["repairs"] == 1
    assert all([c for c, _, ok in cites(k10, n) if not ok] == ["warranty-v2#coverage-periods"] for n in (0, 1))
    print("lesson checks: every fact in the lesson texts holds")


def shown_text(a: dict) -> str:
    """The answer a customer sees for a recorded answer (the last attempt's parsed answer)."""
    try:
        return json.loads(a["attempts"][-1]["raw"])["answer"]
    except (ValueError, KeyError):
        return ""


if __name__ == "__main__":
    main()
