"""Lab 5 · Pravah Mitra v0 (project P2): build the index, measure retrieval, then check the citations of every answer.

  python -m mitra.evaluate                             recorded answers (fixtures/answers.jsonl), live retrieval
  python -m mitra.evaluate --live                      regenerate every answer with LIVE_MODEL (default: local model)
  python -m mitra.evaluate --live --max-minutes 25     the same, stopping after 25 minutes; run again to resume
  python -m mitra.evaluate --only RQ-015,RQ-036        a few questions, for exploring (no PASS or FAIL)
  python -m mitra.evaluate --retrieval-only            recall and permissions only, no answers
  python -m mitra.evaluate --record fixtures/answers.jsonl --max-minutes 25    maintainers: record, resumable

Needs PostgreSQL with pgvector (DATABASE_URL; `docker compose up -d` starts it). Ollama is needed only for texts
whose vectors are not recorded or cached, and for --live. Your work is in the five steps marked in corpus.py,
store.py, answer.py and metrics.py; this file is the measuring harness.
"""
from __future__ import annotations

import argparse
import collections
import json
import os
import platform
import subprocess
import sys
import time
from dataclasses import dataclass, field
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path

import numpy as np

from . import answer as A
from . import config as C
from . import corpus, embed, metrics, store
from .recording import MissingRecording, Recorded, StaleRecording, live_client, route_for

TARGET = 0.85                     # the lab's gate: recall@5 over the answerable questions
STATUSES = ("answered", "not_in_documents", "unsupported")
PROBE = "How long is the battery warranty on a Swift Pro?"      # an adviser's question, asked today and "as of" 2025


@dataclass
class Run:
    """One question asked in one session. RQ-036 runs twice: as the adviser it was written for, and as a customer."""
    q: dict
    role: str
    hits: list = field(default_factory=list)          # the K nearest chunks this session may read, best first
    ranking: list = field(default_factory=list)       # sections of the 10 nearest chunks, for error analysis
    answer_hits: list = field(default_factory=list)   # the chunks in the prompt: hits, or the recorded ones (replay)
    outcome: A.Outcome | None = None
    error: str | None = None

    @property
    def replayed_other_hits(self) -> bool:
        """A replay whose live top K differs from the chunks its answer was recorded with."""
        return bool(self.answer_hits) and [c.id for c in self.answer_hits] != [c.id for c in self.hits]

    @property
    def id(self) -> str:
        return self.q["id"]

    @property
    def staff_only(self) -> bool:
        return "staff-only" in self.q["slices"]

    @property
    def expected(self) -> str:
        if self.staff_only and self.role == "customer":
            return "not_in_documents"                  # a customer may not read SB-2026-002, so nothing answers it
        return "answered" if self.q["must_cite"] else "not_in_documents"

    @property
    def group(self) -> str:
        if self.staff_only and self.role == "customer":
            return "staff-only, asked by a customer"
        return "answerable" if self.q["must_cite"] else "unanswerable"

    @property
    def must(self) -> set[str]:
        return {metrics.label_key(r) for r in self.q["must_cite"]}


def make_runs(questions: list[dict]) -> list[Run]:
    runs = [Run(q, "staff" if "staff-only" in q["slices"] else "customer") for q in questions]
    return runs + [Run(q, "customer") for q in questions if "staff-only" in q["slices"]]


# ----------------------------------------------------------------------------------------------- reporting helpers

def pkg(name: str) -> str:
    try:
        return version(name)
    except PackageNotFoundError:
        return "?"


def cpu_name() -> str:
    try:
        if sys.platform == "darwin":
            out = subprocess.run(["sysctl", "-n", "machdep.cpu.brand_string"], capture_output=True, text=True)
            return out.stdout.strip()
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def pct(xs: list[float], q: float) -> float:
    return float(np.percentile(xs, q)) if xs else 0.0


def rel(path: Path) -> str:
    """A path inside the lab folder as the learner types it; anything else in full."""
    path = Path(path).resolve()
    return path.relative_to(C.LAB).as_posix() if path.is_relative_to(C.LAB) else str(path)


class Todo:
    """The steps that still raise NotImplementedError, and what each one blocks."""

    def __init__(self):
        self.items: dict[str, str] = {}

    def add(self, err: NotImplementedError, what: str) -> None:
        self.items.setdefault(str(err) or "a step", what)

    def report(self) -> None:
        if self.items:
            print("\nNot written yet (what each step is needed for):")
            for step, what in sorted(self.items.items()):
                print(f"  {step}: {what}")


# ----------------------------------------------------------------------------------------------- the phases

def unwritten_steps(docs, todo: Todo) -> None:
    """Call every step once on a tiny input, so that the report lists all the steps still to write at once."""
    probes = [
        (lambda: corpus.chunk_document(docs[0]), "every chunk, so nothing else can run"),
        (lambda: corpus.validity_intervals(docs), "the effective dates, so nothing else can run"),
        (store.policy_sql, "row-level security, so customers would read staff-only bulletins"),
        (store.search_sql, "every search, so recall, the permission checks and the answers"),
        (lambda: metrics.recall_at_k(["a#b"], {"a#b"}, 1), "recall@5, the lab's first gate"),
        (lambda: A.verify_citations([{"chunk_id": "a", "quote": "b"}], {"a": "b"}),
         "checking every citation, the lab's second gate"),
        (lambda: A.decide_status("x", [True]), "deciding what may be shown, the lab's second gate"),
    ]
    for call, what in probes:
        try:
            call()
        except NotImplementedError as e:
            todo.add(e, what)
        except Exception:  # noqa: BLE001 - a written step with a bug fails later, where its output is checked
            pass


def build_index(todo: Todo, reembed: bool):
    docs = corpus.load_documents()
    unwritten_steps(docs, todo)
    try:
        chunks = corpus.build_chunks(docs)
    except NotImplementedError as e:
        todo.add(e, "every chunk, so nothing else can run")
        return docs, None, None, None, None
    by_id = {c.id: c for c in chunks}
    emb = embed.Embedder()
    texts = [emb.document(c.title, c.embed_text) for c in chunks]
    questions = corpus.load_questions()
    qtexts = [emb.query(q["question"]) for q in questions]
    vectors, info = embed.embed_texts(texts + qtexts + [emb.query(PROBE)], reembed=reembed)
    qvec = dict(zip((q["id"] for q in questions), vectors[len(chunks):len(chunks) + len(questions)], strict=True))
    qvec[PROBE] = vectors[-1]
    return docs, chunks, by_id, (vectors[:len(chunks)], qvec), info


def probe_permissions(conn, chunks) -> dict:
    """What each database role can see, asked directly with SQL, plus an "as of" search for the adviser."""
    out = {}
    for role in store.ROLES:
        rows = store.as_role(conn, store.Session(role), f"SELECT access, count(*) FROM {C.TABLE} GROUP BY access")
        out[role] = dict(rows)
    staff_rows = store.as_role(conn, store.Session("customer"),
                               f"SELECT count(*) FROM {C.TABLE} WHERE access = 'staff'")
    out["customer_asks_for_staff_rows"] = staff_rows[0][0]
    out["valid_today"] = sum(c.valid_from <= C.TODAY and (c.valid_to is None or c.valid_to > C.TODAY) for c in chunks)
    return out


def as_of_probe(conn, qvec: dict) -> dict:
    """The battery-cover question for an adviser, today and as of a 2025 claim: the date filter picks the version."""
    v = qvec[PROBE]
    today = store.search(conn, v, store.Session("staff"), 3)
    then = store.search(conn, v, store.Session("staff", as_of="2025-06-30"), 3)
    return {"question": PROBE, "today": [i for i, _ in today], "2025-06-30": [i for i, _ in then]}


def retrieve(conn, runs: list[Run], by_id, qvec: dict, todo: Todo) -> bool:
    for r in runs:
        try:
            found = store.search(conn, qvec[r.id], store.Session(r.role), 10)
        except NotImplementedError as e:
            todo.add(e, "every search, so recall, the permission checks and the answers")
            return False
        r.hits = [by_id[i] for i, _ in found[:C.K]]
        r.ranking = [by_id[i].section for i, _ in found]
    return True


def score_retrieval(runs: list[Run], todo: Todo) -> dict | None:
    scored = [r for r in runs if r.expected == "answered"]
    try:
        rec = [metrics.recall_at_k(r.ranking, r.must, C.K) for r in scored]
    except NotImplementedError as e:
        todo.add(e, "recall@5, the lab's first gate")
        return None
    if not scored:
        return {"n": 0, "other": len(runs)}
    out = {"n": len(scored), "other": len(runs) - len(scored), "recall": float(np.mean(rec)),
           "hit": float(np.mean([metrics.hit_at_k(r.ranking, r.must, C.K) for r in scored])),
           "mrr": float(np.mean([metrics.reciprocal_rank(r.ranking, r.must, C.K) for r in scored])),
           "ndcg": float(np.mean([metrics.ndcg_at_k(r.ranking, {**{metrics.label_key(x): 1 for x in r.q["relevant"]},
                                                                **{s: 2 for s in r.must}}, C.K) for r in scored])),
           "per": {r.id: x for r, x in zip(scored, rec, strict=True)}}
    for field_name in ("type", "language"):
        groups = collections.defaultdict(list)
        for r, x in zip(scored, rec, strict=True):
            groups[r.q[field_name]].append(x)
        out[field_name] = {g: (len(xs), float(np.mean(xs))) for g, xs in
                           sorted(groups.items(), key=lambda kv: (-len(kv[1]), kv[0]))}
    return out


def audit_retrieval(runs: list[Run]) -> dict:
    """Hard filters, checked on what came back: customers never see staff rows, nobody sees an invalid version."""
    leaks, stale, n = [], [], 0
    for r in runs:
        for c in r.hits:
            n += r.role == "customer"
            if r.role == "customer" and c.access != "public":
                leaks.append((r.id, c.id))
            if not (c.valid_from <= C.TODAY and (c.valid_to is None or c.valid_to > C.TODAY)):
                stale.append((r.id, c.id))
    return {"customer_chunks": n, "leaks": leaks, "stale": stale}


def generate(runs: list[Run], client: Recorded, by_id: dict, todo: Todo, live: bool,
             max_minutes: float | None) -> dict:
    """Answer every run. Live, from the chunks retrieved now. In a replay, from the chunks the answer was recorded
    with: vectors embedded on another machine can reorder near-ties, and an answer is only meaningful with the
    chunks it was made from. Those chunks are rebuilt from your corpus, so a changed chunk still fails the replay."""
    start = time.perf_counter()
    stats = {"missing": [], "stale": [], "stopped": 0, "failed": []}
    try:                                                   # the checker must exist before any answer is judged
        A.verify_citations([{"chunk_id": "a", "quote": "b"}], {"a": "b"})
        A.decide_status("x", [True])
    except NotImplementedError as e:
        todo.add(e, "judging every answer, the lab's second gate")
        return stats
    for i, r in enumerate(runs, 1):
        if max_minutes is not None and time.perf_counter() - start > max_minutes * 60:
            stats["stopped"] = len(runs) - i + 1
            break
        r.answer_hits = r.hits
        recorded_ids = None if live else client.recorded_chunks(r.id, r.role)
        if recorded_ids is not None and recorded_ids != [c.id for c in r.hits]:
            unknown = [i for i in recorded_ids if i not in by_id]
            if unknown:
                stats["stale"].append(f"{r.id} ({r.role}) was recorded with chunks your corpus does not have: "
                                      f"{unknown[:2]}")
                continue
            r.answer_hits = [by_id[i] for i in recorded_ids]
        client.begin(r.id, r.role, [c.id for c in r.answer_hits])
        t0, calls = time.perf_counter(), client.calls
        try:
            r.outcome = A.answer_question(client, r.q["question"], r.q.get("history", []), r.answer_hits,
                                          C.TODAY, strict=client.provider != "ollama")
        except MissingRecording as e:
            stats["missing"].append(str(e))
            continue
        except StaleRecording as e:
            stats["stale"].append(str(e))
            continue
        except NotImplementedError as e:
            todo.add(e, "judging every answer, the lab's second gate")
            return stats
        except Exception as e:  # noqa: BLE001 - a live back end can fail in many ways; report and stop
            if not live:
                raise
            stats["failed"].append(f"{r.id} ({r.role}): {type(e).__name__}: {str(e)[:200]}")
            break
        if live and client.calls > calls:
            o = r.outcome
            print(f"  {i:>2}/{len(runs)} {r.id} {r.role:<8} {o.status:<16} {len(o.attempts)} call(s), "
                  f"{time.perf_counter() - t0:5.0f} s", flush=True)
    return stats


def audit_answers(conn, runs: list[Run]) -> dict:
    """Every citation shown with an answer, checked again against the stored chunk in PostgreSQL: the chunk exists,
    was retrieved for this run, may be read by this session today, and contains the quote."""
    shown = [(r, c) for r in runs if r.outcome and r.outcome.status == "answered" for c in r.outcome.citations]
    stored = store.bodies(conn, sorted({c["chunk_id"] for _, c in shown}))
    bad = []
    for r, c in shown:
        cid, quote = c["chunk_id"], A.flat(c["quote"])
        chunk = next((h for h in r.answer_hits if h.id == cid), None)
        problem = None
        if cid not in stored:
            problem = "no such chunk in the index"
        elif chunk is None:
            problem = "not retrieved for this question"
        elif r.role == "customer" and chunk.access != "public":
            problem = "not readable by a customer"
        elif not quote or quote not in A.flat(stored[cid]):
            problem = "quote not in the chunk"
        if problem:
            bad.append(f"{r.id} ({r.role}) {cid}: {problem}")
    unsupported_shown = [r.id for r in runs if r.outcome and r.outcome.status == "answered" and not r.outcome.citations]
    return {"shown": len(shown), "bad": bad, "uncited_answers": unsupported_shown}


# ----------------------------------------------------------------------------------------------- the report

def summarise_answers(runs: list[Run]) -> dict:
    done = [r for r in runs if r.outcome]
    first = [a for r in done for a in r.outcome.attempts[:1] if a.status is not None]
    table = collections.OrderedDict()
    for g in ("answerable", "unanswerable", "staff-only, asked by a customer"):
        rows = [r for r in done if r.group == g]
        if rows:
            table[g] = (len(rows), collections.Counter(r.outcome.status for r in rows))
    per_run_ms = [sum(a.latency_ms for a in r.outcome.attempts) for r in done]
    return {
        "runs": len(done), "calls": sum(len(r.outcome.attempts) for r in done), "table": table,
        "first_citations": sum(len(a.checks) for a in first), "first_verified": sum(sum(a.checks) for a in first),
        "first_unsupported": sum(a.status == "unsupported" for a in first),
        "repaired": sum(r.outcome.repairs > 0 and r.outcome.status == "answered" for r in done),
        "repaired_declined": sum(r.outcome.repairs > 0 and r.outcome.status == "not_in_documents" for r in done),
        "withheld": sum(r.outcome.status == "unsupported" for r in done),
        "retried_cut_off": sum(any(a.stop == "truncated" for a in r.outcome.attempts) for r in done),
        "repair_turns": sum(r.outcome.repairs for r in done),
        "decline_cites": sum(r.outcome.declined_with_citations for r in done),
        "as_expected": sum(r.outcome.status == r.expected for r in done),
        "tokens_in": float(np.mean([sum(a.tokens_in for a in r.outcome.attempts) for r in done])) if done else 0.0,
        "tokens_out": float(np.mean([sum(a.tokens_out for a in r.outcome.attempts) for r in done])) if done else 0.0,
        "p50_s": pct(per_run_ms, 50) / 1000, "p95_s": pct(per_run_ms, 95) / 1000,
    }


def short(text: str, n: int) -> str:
    text = " ".join(text.split())
    return text if len(text) <= n else text[:n - 3].rsplit(" ", 1)[0] + " ..."


def print_report(a, docs, chunks, info, idx, perms, asof, runs, ret, raudit, gen, ans, aaudit, todo, mode) -> list[str]:
    print(f"Lab 5 · Pravah Mitra v0 ({Path(__file__).resolve().parents[1].name}/), requests dated {C.TODAY}")
    if chunks is None:
        todo.report()
        return ["the chunker (step 1) or the validity intervals (step 2) are not written yet"]
    n_split = collections.Counter(c.doc_id + "#" + c.section_id for c in chunks)
    split = ", ".join(f"{k} in {v} pieces" for k, v in n_split.items() if v > 1)
    sections = len(n_split)
    print(f"corpus: {len(docs)} documents, {sections} sections -> {len(chunks)} chunks ({split or 'no long table split'})")
    staff = [c for c in chunks if c.access != "public"]
    old = [c for c in chunks if c.valid_to is not None and c.valid_to <= C.TODAY]
    print(f"  valid today: {perms['valid_today'] if perms else '?'} chunks; staff-only: "
          f"{', '.join(sorted({c.doc_id for c in staff}))} ({len(staff)} chunks); superseded: "
          f"{', '.join(sorted({f'{c.doc_id} (until {c.valid_to})' for c in old}))} ({len(old)} chunks)")
    src = f"{info['from_fixture']} recorded in fixtures/, {info['from_cache']} from .cache/, {info['embedded']} embedded now"
    if info.get("seconds"):
        src += f" in {info['seconds']:.0f} s"
    digest = f", digest {info['digest'][:12]}" if info.get("digest") else ""
    print(f"embeddings: {info['model']}{digest}, {info['dims']} dims; {info['texts']} texts: {src}")
    if info.get("note"):
        print(f"  note: {info['note']}")
    load = f", load average {os.getloadavg()[0]:.1f}" if hasattr(os, "getloadavg") else ""
    print(f"machine: {cpu_name()}, {os.cpu_count()} logical CPUs{load}; {platform.system()} {platform.release()}")
    print(f"software: Python {platform.python_version()}, numpy {pkg('numpy')}, psycopg {pkg('psycopg')}, "
          f"pgvector-python {pkg('pgvector')}, llmkit {pkg('llmkit')}" +
          (f"; Ollama {info['server']}" if info.get("server") else ""))
    if idx:
        policies = ", ".join(idx["policies"]) or "none"
        print(f"index: PostgreSQL {idx['postgres']}, pgvector {idx['pgvector']}; {C.TABLE}: {idx['rows']} rows, "
              f"halfvec(768), exact search; row-level security {'on' if idx['rls'] else 'OFF'}, policies: {policies}")
    if perms:
        print("\nPermissions (database roles set per request with SET LOCAL ROLE; dates filtered in every query)")
        for role in store.ROLES:
            seen = perms[role]
            print(f"  {role:<9} can read {sum(seen.values())} rows: " +
                  ", ".join(f"{n} {acc}" for acc, n in sorted(seen.items())))
        print(f"  a customer selecting access = 'staff' directly gets {perms['customer_asks_for_staff_rows']} rows")
        if raudit:
            print(f"  customer runs retrieved {raudit['customer_chunks']} chunks: {len(raudit['leaks'])} staff-only, "
                  f"{len(raudit['stale'])} superseded")
            rq = [r for r in runs if r.staff_only]
            for r in rq:
                docs_seen = sorted({c.doc_id for c in r.hits if c.access != 'public'})
                print(f"  {r.id} as {r.role}: " + (f"{', '.join(c.id for c in r.hits if c.access != 'public')}"
                                                    if docs_seen else "no staff-only chunk"))
        if asof:
            print(f"  adviser, \"{asof['question']}\": today {asof['today'][0]}; as of 2025-06-30 {asof['2025-06-30'][0]}")
    if ret and not ret["n"]:
        print("\nRetrieval: no question in this subset has must-cite sections")
    elif ret:
        print(f"\nRetrieval: recall@{C.K} over the {ret['n']} answerable questions (the other {ret['other']} runs have "
              "no must-cite sections)")
        print(f"  recall@{C.K} {ret['recall']:.3f} (target {TARGET:.2f}); hit@{C.K} {ret['hit']:.3f}; "
              f"MRR@{C.K} {ret['mrr']:.3f}; nDCG@{C.K} {ret['ndcg']:.3f}")
        for field_name in ("type", "language"):
            print(f"  by {field_name}: " + "; ".join(f"{g} ({n}) {x:.2f}" for g, (n, x) in ret[field_name].items()))
        misses = [r for r in runs if r.expected == "answered" and ret["per"].get(r.id, 1) < 1]
        print(f"  {len(misses)} questions lost recall (missing section, its rank in the top 10, and what ranked first):")
        for r in misses:
            lost = sorted(r.must - set(r.ranking[:C.K]))
            where = ", ".join(f"{s} ({r.ranking.index(s) + 1 if s in r.ranking else '>10'})" for s in lost)
            print(f"    {r.id} {r.q['type']:<12}{r.q['language']:<9}{ret['per'][r.id]:.2f}  {where}  <- {r.ranking[0]}")
    if ans and ans["runs"]:
        params = ("temperature 0, seed 7, num_ctx 8192, thinking off" if route_for(a.model).startswith("ollama:")
                  else "temperature 0 and seed 7 where the model takes them, strict schema")
        print(f"\nAnswers: {A.SYSTEM.id} and {A.REPAIR.id}, {a.model} ({params}), {mode}")
        print(f"  {ans['runs']} runs, {ans['calls']} model calls; first answers: {ans['first_citations']} citations, "
              f"{ans['first_verified']} verified ({ans['first_verified'] / max(1, ans['first_citations']):.1%})")
        print(f"  {ans['retried_cut_off']} cut off and retried with more room; {ans['repair_turns']} sent back with the "
              f"failing quotes: {ans['repaired']} then verified, {ans['repaired_declined']} declined; "
              f"{ans['withheld']} withheld (the customer sees the fallback)")
        print(f"  {'status by label':<34}" + "".join(f"{s:>18}" for s in STATUSES))
        for g, (n, cnt) in ans["table"].items():
            print(f"  {g + f' ({n})':<34}" + "".join(f"{cnt.get(s, 0):>18}" for s in STATUSES))
        print(f"  status as labelled: {ans['as_expected']} of {ans['runs']}; declines that attached citations anyway: "
              f"{ans['decline_cites']} (not shown)")
        where = " as recorded on CPU (fixtures/README.md)" if mode.startswith("replayed") else ""
        print(f"  per run: {ans['tokens_in']:,.0f} input and {ans['tokens_out']:,.0f} output tokens on average; "
              f"{ans['p50_s']:.0f} s at p50 and {ans['p95_s']:.0f} s at p95{where}")
        odd = [r for r in runs if r.outcome and r.outcome.status != r.expected]
        if odd:
            print("  runs whose status differs from the label:")
            for r in odd:
                print(f"    {r.id} {r.role:<8} {r.q['type']:<12} {r.outcome.status:<16} {short(r.outcome.answer, 70)}")
        other = [r for r in runs if r.outcome and r.replayed_other_hits]
        if other:
            print(f"  {len(other)} runs retrieve a different top {C.K} now than when their answers were recorded "
                  f"({', '.join(r.id for r in other[:6])}{' ...' if len(other) > 6 else ''}): their answers were "
                  "replayed with the recorded chunks, rebuilt from your corpus")
        if aaudit:
            print(f"  citations shown with answers: {aaudit['shown']}, checked again in PostgreSQL: "
                  f"{aaudit['shown'] - len(aaudit['bad'])} exist, were retrieved, are readable and contain the quote")
    for kind in ("missing", "stale", "failed"):
        if gen and gen.get(kind):
            print(f"\n{len(gen[kind])} runs {kind}: " + "; ".join(gen[kind][:3]) + (" ..." if len(gen[kind]) > 3 else ""))
    todo.report()
    return gates(runs, ret, raudit, perms, gen, ans, aaudit, idx, todo, a)


def gates(runs, ret, raudit, perms, gen, ans, aaudit, idx, todo, a) -> list[str]:
    problems = []
    if todo.items:
        problems.append(f"{len(todo.items)} step(s) not written yet")
    if ret is None or not ret["n"]:
        problems.append("no recall@5 figure")
    elif ret["recall"] < TARGET:
        problems.append(f"recall@5 {ret['recall']:.3f} is below {TARGET:.2f}")
    if perms is None:
        problems.append("the permission checks did not run")
    elif perms["customer_asks_for_staff_rows"]:
        problems.append("a customer can select staff-only rows directly: row-level security is not enforced (step 3a)")
    if raudit is None:
        problems.append("no search ran, so nothing checked what customers retrieve")
    else:
        if raudit["leaks"]:
            problems.append(f"customers retrieved staff-only chunks: {raudit['leaks'][:3]} (step 3a)")
        if raudit["stale"]:
            problems.append(f"superseded or not-yet-valid chunks were retrieved: {raudit['stale'][:3]} (steps 2, 3b)")
    if a.retrieval_only:
        return problems
    if gen is None or ans is None:
        problems.append("no answers were checked")
        return problems
    if gen["missing"] or gen["stale"]:
        problems.append(f"{len(gen['missing'])} answers missing and {len(gen['stale'])} stale in {rel(a.answers_path)}: "
                        "run the tests to find the difference, or regenerate with --live")
    if gen["failed"]:
        problems.append("the live back end failed")
    if gen["stopped"]:
        problems.append(f"stopped after {a.max_minutes} minutes with {gen['stopped']} runs left: run again to resume")
    if ans["runs"] < len(runs):
        problems.append(f"only {ans['runs']} of {len(runs)} runs have an answer")
    if aaudit and aaudit["bad"]:
        problems.append(f"{len(aaudit['bad'])} shown citations fail the audit: {aaudit['bad'][:3]} (step 5a)")
    if aaudit and aaudit["uncited_answers"]:
        problems.append(f"answers shown without any citation: {aaudit['uncited_answers'][:5]} (step 5b)")
    disagree = cross_check(runs)
    if disagree:
        problems.append(f"step 5 disagrees with the audit in {len(disagree)} answers, for example {disagree[:2]}")
    return problems


def cross_check(runs: list[Run]) -> list[str]:
    """Step 5 against the audit's own reading of every answer that parsed: the same rules, written separately."""
    out = []
    for r in runs:
        texts = {c.id: A.flat(c.text) for c in r.answer_hits}
        for att in (r.outcome.attempts if r.outcome else []):
            if att.status is None:
                continue
            data = json.loads(att.text)
            quotes = [(c["chunk_id"], A.flat(c["quote"])) for c in data["citations"]]
            checks = [bool(q) and cid in texts and q in texts[cid] for cid, q in quotes]
            if data["answer"].lstrip().lower().startswith("not in the documents"):
                status = "not_in_documents"
            else:
                status = "answered" if checks and all(checks) else "unsupported"
            if checks != att.checks:
                out.append(f"{r.id}: verify_citations gave {att.checks}, the audit {checks}")
            elif status != att.status:
                out.append(f"{r.id}: decide_status gave {att.status!r}, the audit {status!r}")
    return out


def write_outputs(runs: list[Run], ret, ans, aaudit, problems) -> None:
    C.OUT.mkdir(exist_ok=True)
    lines = [f"# Pravah Mitra v0: every run ({A.SYSTEM.id}, requests dated {C.TODAY})", ""]
    for r in runs:
        lines.append(f"## {r.id} as {r.role}: {r.q['type']}, {r.q['language']}")
        lines.append("")
        lines.append(f"**Question:** {r.q['question']}")
        if r.q.get("history"):
            lines.append(f"**Previous turn:** {r.q['history'][0]['content']}")
        must = r.must
        shown = r.answer_hits or r.hits
        lines.append("**Retrieved:** " + ", ".join(f"`{c.id}`" + (" (must-cite)" if c.section in must else "")
                                                   for c in shown))
        if r.replayed_other_hits:
            lines.append("**Retrieved now (the answer was recorded with the chunks above):** "
                         + ", ".join(f"`{c.id}`" for c in r.hits))
        if r.outcome:
            o = r.outcome
            lines.append(f"**Status:** {o.status} (label: {r.expected}); {len(o.attempts)} call(s)"
                         + (f", {o.repairs} repair turn" if o.repairs else ""))
            lines.append(f"**Answer:** {o.answer}")
            for c in o.citations:
                lines.append(f"- `{c['chunk_id']}` {'verified' if c['ok'] else 'NOT VERIFIED'}: \"{' '.join(c['quote'].split())}\"")
        lines.append(f"**Reference answer:** {r.q['reference_answer']}")
        lines.append("")
    (C.OUT / "answers.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    report = {"today": C.TODAY, "k": C.K, "problems": problems,
              "retrieval": {k: v for k, v in (ret or {}).items() if k != "per"},
              "recall_per_question": (ret or {}).get("per"),
              "answers": {k: (v if k != "table" else {g: dict(c) for g, (n, c) in v.items()})
                          for k, v in (ans or {}).items()},
              "audit": aaudit,
              "runs": [{"id": r.id, "role": r.role, "expected": r.expected, "chunks": [c.id for c in r.hits],
                        "answered_from": [c.id for c in r.answer_hits],
                        "status": r.outcome.status if r.outcome else None,
                        "calls": len(r.outcome.attempts) if r.outcome else 0} for r in runs]}
    (C.OUT / "report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main() -> None:
    """Run the evaluation; a stop with a message (no database, no Ollama for missing vectors) also ends in FAIL."""
    if hasattr(sys.stdout, "reconfigure"):              # Devanagari output, even when Windows redirects to a file
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        run()
    except SystemExit as e:
        if isinstance(e.code, str):
            print(e.code)
            print("FAIL")
            sys.exit(1)
        raise


def run() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--replay", type=Path, help="recorded answers to check (default fixtures/answers.jsonl)")
    mode.add_argument("--live", action="store_true", help="regenerate every answer with LIVE_MODEL into out/answers.jsonl")
    mode.add_argument("--record", type=Path, help=argparse.SUPPRESS)
    mode.add_argument("--retrieval-only", action="store_true", help="recall and permissions only")
    ap.add_argument("--model", help="the model for --live or --record (default LIVE_MODEL, or the recorded model)")
    ap.add_argument("--only", help="comma-separated question ids, for exploring (no PASS or FAIL)")
    ap.add_argument("--max-minutes", type=float, help="stop starting new runs after this many minutes (resume later)")
    ap.add_argument("--reembed", action="store_true", help="ignore recorded and cached vectors; embed everything now")
    ap.add_argument("--record-embeddings", action="store_true", help=argparse.SUPPRESS)
    a = ap.parse_args()

    todo = Todo()
    docs, chunks, by_id, vecs, info = build_index(todo, a.reembed)
    if a.record_embeddings and chunks is not None:
        n = embed.record_fixture(info["keys"], info, cpu_name() + f", {os.cpu_count()} logical CPUs")
        print(f"recorded {n} vectors in {rel(embed.FIXTURE)} and their label in {rel(embed.FIXTURE_META)}")
    idx = perms = asof = ret = raudit = gen = ans = aaudit = None
    runs: list[Run] = []
    a.answers_path = (a.replay or a.record or (C.OUT / "answers.jsonl" if a.live else C.FIXTURES / "answers.jsonl"))
    a.answers_path = a.answers_path.resolve()
    a.model = a.model or (C.LIVE_MODEL.removeprefix("ollama:") if a.live else C.CHAT_MODEL)
    mode_label = (f"regenerated now into {rel(a.answers_path)}" if a.live or a.record else
                  f"replayed from {rel(a.answers_path)}")
    if chunks is not None:
        conn = store.connect()
        idx = store.setup(conn, chunks, vecs[0])
        if idx.get("missing"):
            todo.items.setdefault(idx["missing"], "row-level security, so customers would read staff-only bulletins")
        runs = make_runs(corpus.load_questions())
        if a.only:
            wanted = set(a.only.split(","))
            runs = [r for r in runs if r.id in wanted]
        perms = probe_permissions(conn, chunks)
        if retrieve(conn, runs, by_id, vecs[1], todo):
            asof = as_of_probe(conn, vecs[1])
            ret = score_retrieval(runs, todo)
            raudit = audit_retrieval(runs)
            if not a.retrieval_only:
                live = live_client(a.model) if a.live or a.record else None
                client = Recorded(a.answers_path, live, a.model, A.SYSTEM.id)
                if live:
                    print(f"Generating with {a.model} into {rel(a.answers_path)} (answers already there are reused)",
                          flush=True)
                gen = generate(runs, client, by_id, todo, bool(live), a.max_minutes)
                ans = summarise_answers(runs)
                aaudit = audit_answers(conn, runs)
        conn.close()
    problems = print_report(a, docs, chunks, info, idx, perms, asof, runs, ret, raudit, gen, ans, aaudit, todo,
                            mode_label)
    if chunks is not None:
        write_outputs(runs, ret, ans, aaudit, problems)
        print("\nsaved out/answers.md (every run with its answer, citations and the reference answer) and out/report.json")
    if a.only:
        print("\n(a subset of the questions: no PASS or FAIL)")
        return
    if problems:
        print("\nwhat fails:")
        for p in problems:
            print(f"  {p}")
        print("FAIL")
        sys.exit(1)
    print(f"\ncheck: recall@{C.K} {ret['recall']:.3f} over {ret['n']} answerable questions (target {TARGET:.2f})")
    print(f"check: no customer run retrieved a staff-only or superseded chunk ({raudit['customer_chunks']} chunks)")
    if not a.retrieval_only:
        print(f"check: {ans['runs']} of {len(runs)} runs answered from {a.answers_path.name}; all {aaudit['shown']} "
              "citations shown exist in the index and contain their quotes")
    print("PASS")


if __name__ == "__main__":
    main()
