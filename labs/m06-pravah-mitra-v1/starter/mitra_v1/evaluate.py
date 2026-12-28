"""Lab 6 · Pravah Mitra v1 (project P2): v0 against v1 on the 80 labelled questions, retrieval and generation, and
the comparison report (out/report.md and out/report.json).

  python -m mitra_v1.evaluate                          make eval: every recording replayed, the report written
  python -m mitra_v1.evaluate --retrieval-only         retrieval for every configuration; no answers or verdicts
  python -m mitra_v1.evaluate --live                   v0 and v1 answers and the judge again, into out/ (resumable)
  python -m mitra_v1.evaluate --live --max-minutes 25  the same in sessions: run again to resume
  python -m mitra_v1.evaluate --only RQ-021,RQ-044     a few questions, for exploring (no PASS or FAIL)
  python -m mitra_v1.evaluate --rerank-live            score missing cross-encoder pairs (uv sync --extra rerank)
  python -m mitra_v1.evaluate --judge v1               the superseded judge's verdicts, replayed (no PASS or FAIL)
  python -m mitra_v1.evaluate --record --max-minutes 25    maintainers: record into fixtures/

Needs PostgreSQL with pgvector (DATABASE_URL; `docker compose up -d`). Ollama is needed only for texts whose vectors
are not recorded or cached, and for --live. Your work is in the five steps in lexical.py, hybrid.py, rewrite.py,
judge.py and stats.py; this file is the measuring harness.
"""
from __future__ import annotations

import argparse
import copy
import sys
import time
from concurrent.futures import ThreadPoolExecutor

from . import config as C
from . import hybrid, judge as J, lexical, measure, pipeline, report, rewrite, stats
from .recording import MissingRecording, RunClient, StaleRecording, Store, live_client, route_for, runtime
from .rerank import Reranker
from mitra import answer as A  # noqa: E402  (config has put lab 5's package on the path)
from mitra import evaluate as E5  # noqa: E402
from mitra import store  # noqa: E402

STEPS = [
    (lambda: lexical.BM25([["a"], ["b"]]).scores(["a"]), "step 1: BM25, the lexical leg of every hybrid run"),
    (lambda: hybrid.minmax(__import__("numpy").array([1.0, 2.0])), "step 2: min-max, so no fusion can run"),
    (lambda: hybrid.weighted(*[__import__("numpy").array([1.0, 2.0])] * 2, 0.5), "step 2: weighted fusion (v1)"),
    (lambda: hybrid.rrf([["a"]]), "step 2: reciprocal rank fusion (a compared configuration)"),
    (lambda: hybrid.route_codes("E-01", set()), "step 2: the identifier router (a measured option)"),
    (lambda: rewrite.detect_language("x"), "step 3: language detection, so no translation"),
    (lambda: rewrite.added_entities("a", "b"), "step 3: the entity check on every rewrite"),
    (lambda: rewrite.plan_query("x", [], False, False, None), "step 3: the query plan of every run"),
    (lambda: J.faithfulness_score([]), "step 4: faithfulness, the lab's second gate"),
    (lambda: J.correctness_score("correct"), "step 4: correctness"),
    (lambda: J.key_facts("5 years", "5 years"), "step 4: key facts"),
    (lambda: stats.paired_bootstrap([0.0], [1.0], n_boot=2), "step 5: the paired bootstrap behind every interval"),
]


def probe_steps(todo) -> None:
    for call, what in STEPS:
        try:
            call()
        except NotImplementedError as e:
            todo.add(e, what)
        except Exception:  # noqa: BLE001 - a written step with a bug fails in its tests and in the report
            pass


def all_settings() -> list[C.Settings]:
    grid = [C.Settings(f"alpha {a}", lexical=True, fusion="weighted", alpha=a, condense=True, translate=True)
            for a in C.ALPHA_GRID]
    seen, out = set(), []
    for s in [*C.STAGES, *C.OPTIONS, *C.COMPARED, *grid]:
        if s.name not in seen:
            seen.add(s.name)
            out.append(s)
    return out


def key_of(r) -> str:
    return f"{r.id}|{r.role}"


# ----------------------------------------------------------------------------------------------- retrieval

def retrieve_all(w, runs, settings, reranker, todo) -> dict:
    """{settings name: {run key: Retrieval}}, with each configuration's own timings."""
    results, timing = {}, {}
    for s in settings:
        out, secs = {}, []
        for r in runs:
            plan = w.plans[(r.id, s.condense, s.translate)]
            t0 = time.perf_counter()
            try:
                out[key_of(r)] = w.retriever.retrieve(s, store.Session(r.role), plan, reranker, key_of(r))
            except NotImplementedError as e:
                todo.add(e, f"the {s.name} configuration")
                out = None
                break
            secs.append(time.perf_counter() - t0)
        if out is not None:
            results[s.name] = out
            timing[s.name] = secs
    return results, timing


def score_retrieval(runs, results, by_id) -> dict:
    """{settings name: {run key: scores}} over the runs that have must-cite sections."""
    out = {}
    for name, res in results.items():
        out[name] = {key_of(r): measure.score(r.q, [by_id[i].section for i in res[key_of(r)].ids])
                     for r in runs if r.expected == "answered"}
    return out


def choose_alpha(scores: dict, split: dict) -> dict:
    """The dev rule: the alpha with the best dev recall@5, ties broken by dev MRR@5, then by the smaller alpha."""
    rows = []
    for a in C.ALPHA_GRID:
        per = scores.get(f"alpha {a}")
        if per is None:
            continue
        part = {p: [v for k, v in per.items() if split[k.split("|")[0]] == p] for p in ("dev", "test")}
        rows.append({"alpha": a, **{f"{p}_{f}": measure.mean(part[p], f) for p in part for f in ("recall", "mrr")}})
    best = max(rows, key=lambda x: (round(x["dev_recall"], 6), round(x["dev_mrr"], 6), -x["alpha"])) if rows else None
    return {"grid": rows, "chosen": best["alpha"] if best else None}


def as_runs(template, res: dict, by_id) -> list:
    """Fresh lab 5 Run objects whose hits and ranking come from one configuration's retrieval."""
    out = []
    for r in template:
        x = copy.copy(r)
        got = res[key_of(r)]
        x.hits = [by_id[i] for i in got.hits]
        x.ranking = [by_id[i].section for i in got.ids]
        x.answer_hits, x.outcome, x.error = [], None, None
        out.append(x)
    return out


# ----------------------------------------------------------------------------------------------- generation

class Answerer:
    """Answers runs with lab 5's answer loop: replayed from `store_`, or live (appended as each call returns). In a
    replay a recorded answer is used with the chunks it was recorded with, rebuilt from the corpus."""

    def __init__(self, store_, live, model, prompt_id, by_id, label):
        self.store, self.live, self.model, self.prompt_id, self.by_id, self.label = \
            store_, live, model, prompt_id, by_id, label
        self.runtime = runtime(model, live)
        self.stats = {"missing": [], "stale": [], "failed": [], "stopped": 0, "calls": 0}

    def __call__(self, i, n, r) -> None:
        client = RunClient(self.store, self.live, self.model, self.prompt_id, self.runtime)
        r.answer_hits = r.hits
        first = self.store.first_chunks(f"{self.prompt_id}|{self.model}|{r.id}|{r.role}|1")
        if self.live is None and first is not None and first != [c.id for c in r.hits]:
            unknown = [c for c in first if c not in self.by_id]
            if unknown:
                self.stats["stale"].append(f"{r.id} ({r.role}) was recorded with chunks your corpus does not have")
                return
            r.answer_hits = [self.by_id[c] for c in first]
        client.begin(r.id, r.role, [c.id for c in r.answer_hits])
        t0 = time.perf_counter()
        try:
            r.outcome = A.answer_question(client, r.q["question"], r.q.get("history", []), r.answer_hits, C.TODAY,
                                          strict=client.provider != "ollama")
        except MissingRecording as e:
            self.stats["missing"].append(str(e))
            return
        except StaleRecording as e:
            self.stats["stale"].append(str(e))
            return
        except Exception as e:  # noqa: BLE001 - a live back end can fail in many ways; report it
            if self.live is None:
                raise
            self.stats["failed"].append(f"{r.id} ({r.role}): {type(e).__name__}: {str(e)[:200]}")
            return
        self.stats["calls"] += client.calls
        if client.calls:
            print(f"  {self.label} {i:>2}/{n} {r.id} {r.role:<8} {r.outcome.status:<16} "
                  f"{len(r.outcome.attempts)} call(s), {time.perf_counter() - t0:5.0f} s", flush=True)


class Judge:
    """Verdicts for runs with an outcome, replayed from `store_` or live: {run key: Verdicts} in self.out.

    A run is judged in two steps, faith() and correct(), so that the harness can order the calls for Ollama's
    prompt cache: both versions' faithfulness calls for a question one after the other (two answers citing the same
    chunks share the long prefix), then both correctness calls (they share the question and the reference)."""

    def __init__(self, store_, live, label, judge=J.DEFAULT):
        self.store, self.live, self.label, self.judge = store_, live, label, judge
        self.runtime = runtime(C.JUDGE_MODEL, live)
        self.out, self.info = {}, {"missing": [], "stale": [], "stopped": 0, "calls": 0}
        self.partial, self.broken, self.calls = {}, set(), {}

    def _step(self, r, part) -> None:
        k = key_of(r)
        if r.outcome is None or k in self.broken:
            return
        prompt = J.P.JUDGE_PROMPTS[self.judge][0 if part == "faith" else 1]
        client = RunClient(self.store, self.live, C.JUDGE_MODEL, prompt, self.runtime)
        v = self.partial.setdefault(k, J.Verdicts())
        try:
            if part == "faith":
                J.judge_faithfulness(client, r, v, self.judge)
            else:
                J.judge_correctness(client, r, v, self.judge)
        except NotImplementedError as e:
            self.info.setdefault("todo", str(e))
            self.broken.add(k)
            return
        except (MissingRecording, StaleRecording) as e:
            self.info["missing" if isinstance(e, MissingRecording) else "stale"].append(str(e))
            self.broken.add(k)
            return
        self.info["calls"] += client.calls
        self.calls[k] = self.calls.get(k, 0) + client.calls
        if part == "correct":
            self.out[k] = self.partial.pop(k)
            if self.calls[k]:
                print(f"  judge {self.judge} {self.label:<11} {r.id} {r.role:<8} faithfulness "
                      f"{'-' if v.faithfulness is None else f'{v.faithfulness:.2f}'}, {v.verdict}, "
                      f"{self.calls[k]} call(s), {v.judge_seconds:4.0f} s", flush=True)

    def faith(self, r) -> None:
        self._step(r, "faith")

    def correct(self, r) -> None:
        self._step(r, "correct")


def perturbed_run(lab: dict, base):
    """A calibration item: the base run's question and evidence with a planted answer (fixtures/judge-labels.jsonl),
    or None while the base run has no shown answer."""
    if base is None or base.outcome is None or base.outcome.status != "answered":
        return None
    r = copy.copy(base)
    r.q = {**base.q, "id": lab["item"]}             # its own recording key and its own row in the verdicts
    r.outcome = A.Outcome("answered", lab["answer"], base.outcome.citations, [])
    return r


def run_tasks(tasks: list, parallel: int, deadline: float | None) -> int:
    """Run each task (a list of steps) in a pool; a task that starts after the deadline is skipped whole, and a
    task in flight finishes, so every question is either complete or untouched. Returns the number skipped."""
    skipped = [0]

    def one(steps):
        if deadline and time.time() > deadline:
            skipped[0] += 1
            return
        for step in steps:
            step()

    with ThreadPoolExecutor(max_workers=max(1, parallel)) as pool:
        for f in [pool.submit(one, t) for t in tasks]:
            f.result()
    return skipped[0]


# ----------------------------------------------------------------------------------------------- main

def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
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
    mode.add_argument("--live", action="store_true", help="answers and verdicts again with LIVE_MODEL, into out/")
    mode.add_argument("--record", action="store_true", help=argparse.SUPPRESS)
    mode.add_argument("--retrieval-only", action="store_true", help="retrieval for every configuration only")
    ap.add_argument("--only", help="comma-separated question ids, for exploring (no PASS or FAIL)")
    ap.add_argument("--max-minutes", type=float, help="stop starting new runs after this many minutes (resume later)")
    ap.add_argument("--parallel", type=int, default=1, help="runs in flight at once against one model server")
    ap.add_argument("--rerank-live", action="store_true", help="score cross-encoder pairs that are not recorded")
    ap.add_argument("--reembed", action="store_true", help="ignore recorded and cached vectors; embed everything now")
    ap.add_argument("--record-embeddings", action="store_true", help=argparse.SUPPRESS)
    ap.add_argument("--skip-v0", action="store_true", help=argparse.SUPPRESS)
    ap.add_argument("--no-judge", action="store_true", help=argparse.SUPPRESS)   # maintainers: answers only
    ap.add_argument("--judge", choices=J.JUDGES, default=J.DEFAULT,
                    help="the judge version: v2 (default, behind the gates) or the superseded v1, replayed")
    a = ap.parse_args()
    deadline = time.time() + a.max_minutes * 60 if a.max_minutes else None
    only = set(a.only.split(",")) if a.only else None

    todo = E5.Todo()
    probe_steps(todo)
    settings = all_settings()
    w = pipeline.build(todo, settings, live=a.live, record=a.record, reembed=a.reembed, only=only)
    if a.record_embeddings:
        n = pipeline.vectors.record_fixture(w.query_texts, w.info, f"{E5.cpu_name()}, {__import__('os').cpu_count()} "
                                                                    "logical CPUs")
        print(f"recorded {n} query vectors in fixtures/query-embeddings.npz")
    runs = E5.make_runs(w.questions)
    reranker = Reranker(C.FIXTURES / "rerank.jsonl", live=a.rerank_live)
    results, timing = retrieve_all(w, runs, settings, reranker, todo)
    scores = score_retrieval(runs, results, w.by_id)
    alpha = choose_alpha(scores, w.split)
    v0_name, v1_name = C.V0_SETTINGS.name, C.V1_SETTINGS.name
    data = {"world": w, "runs": runs, "results": results, "timing": timing, "scores": scores, "alpha": alpha,
            "reranker": reranker, "todo": todo, "args": a, "gen": {}, "verdicts": {}, "judge_info": {}}
    if v0_name in results and v1_name in results:
        v0_runs = as_runs(runs, results[v0_name], w.by_id)
        v1_runs = as_runs(runs, results[v1_name], w.by_id)
        data["v0_runs"], data["v1_runs"] = v0_runs, v1_runs
        data["audit"] = {"v0": E5.audit_retrieval(v0_runs), "v1": E5.audit_retrieval(v1_runs)}
        if not a.retrieval_only:
            answer_generation(data, w, a, deadline)
    report.finish(data)


def answer_generation(data, w, a, deadline) -> None:
    """v0 and v1 answers, the judge's verdicts, the calibration items and the citation audits.

    One task per question: its v0 and v1 answers, then both faithfulness verdicts and those of its planted
    calibration answers, then the correctness verdicts. Questions with labelled answers come first, so that an
    interrupted live run has the judge's calibration before anything else."""
    todo = data["todo"]
    try:
        A.verify_citations([{"chunk_id": "a", "quote": "b"}], {"a": "b"})
        A.decide_status("x", [True])
    except NotImplementedError as e:
        todo.add(e, "lab 5's citation checks (finish lab 5 first)")
        return
    live = live_client(C.LIVE_MODEL) if (a.live or a.record) else None
    model = C.LIVE_MODEL.removeprefix("ollama:") if a.live else C.CHAT_MODEL
    prompt = A.SYSTEM.id
    if a.live:
        v0_store = Store(C.OUT / "answers-v0.jsonl")
        v1_store = Store(C.OUT / "answers.jsonl", fallback=v0_store)   # an identical request: v0's answer
        judge_store = Store(C.OUT / "judge.jsonl")
    else:
        v0_store = Store(C.V0_FIXTURES / "answers.jsonl")
        v1_store = Store(C.FIXTURES / "answers.jsonl", fallback=C.V0_FIXTURES / "answers.jsonl")
        judge_store = Store(C.FIXTURES / ("judge.jsonl" if a.judge == "v2" or a.record else "judge-v1.jsonl.gz"))
        if a.judge == "v1" and not judge_store.data:
            raise SystemExit("judge v1's verdicts are in fixtures/judge-v1.jsonl.gz, which the course app's download "
                             "does not carry (it has text files only): clone the repository to replay them")
    v0_live = live if a.live else None              # v0 is lab 5's recording unless everything is regenerated
    if live:
        print(f"Generating with {model} (answers already recorded are reused; --parallel {a.parallel})", flush=True)
    judge_live = live_client(C.JUDGE_MODEL) if (a.live or a.record) else None
    ans0 = Answerer(v0_store, v0_live, model, prompt, w.by_id, "v0")
    ans1 = Answerer(v1_store, live, model, prompt, w.by_id, "v1")
    jud0, jud1 = (Judge(judge_store, judge_live, name, a.judge) for name in ("v0", "v1"))
    jcal = Judge(judge_store, judge_live, "calibration", a.judge)
    labels = report.load_labels()
    labelled = {lab["question"] for lab in labels}
    planted: dict[str, list] = {}
    for lab in labels:
        if lab["kind"] == "perturbed":
            planted.setdefault(lab["run"].split(":", 1)[1], []).append(lab)
    pairs = list(zip(data["v0_runs"], data["v1_runs"], strict=True))
    n = len(pairs)
    cal: dict[str, object] = {}                     # item -> its planted run, built once its base run is answered

    def build_planted(lab, base):
        r = perturbed_run(lab, base)
        if r is not None:
            cal[lab["item"]] = r
            jcal.faith(r)

    tasks = []
    for i in sorted(range(n), key=lambda i: (pairs[i][1].id not in labelled, i)):
        r0, r1 = pairs[i]
        steps = [] if a.skip_v0 else [lambda i=i, r=r0: ans0(i + 1, n, r)]
        steps.append(lambda i=i, r=r1: ans1(i + 1, n, r))
        if not a.no_judge:
            base = {"v0": r0, "v1": r1}
            labs = planted.get(key_of(r0), [])
            steps += [] if a.skip_v0 else [lambda r=r0: jud0.faith(r)]
            steps += [lambda r=r1: jud1.faith(r)]
            steps += [lambda lab=lab, base=base: build_planted(lab, base[lab["run"].split(":")[0]]) for lab in labs]
            steps += [] if a.skip_v0 else [lambda r=r0: jud0.correct(r)]
            steps += [lambda r=r1: jud1.correct(r)]
            steps += [lambda lab=lab: jcal.correct(cal[lab["item"]]) if lab["item"] in cal else None for lab in labs]
        tasks.append(steps)
    stopped = run_tasks(tasks, a.parallel, deadline)
    for ans, jud, name in ((ans0, jud0, "v0"), (ans1, jud1, "v1")):
        if name == "v0" and a.skip_v0:
            continue
        ans.stats["stopped"] = jud.info["stopped"] = stopped
        data["gen"][name], data["verdicts"][name], data["judge_info"][name] = ans.stats, jud.out, jud.info
    data["gen"]["v1"]["reused_from_lab5"] = len(v1_store.reused)
    for jud in (jud0, jud1, jcal):
        if jud.info.get("todo"):
            todo.items.setdefault(jud.info["todo"], "step 4: faithfulness, the lab's second gate")
    if not a.no_judge:
        jcal.info["stopped"] = stopped
        data["verdicts"]["perturbed_by_item"] = {item: jcal.out.get(key_of(r)) for item, r in cal.items()}
        data["judge_info"]["perturbed"] = jcal.info
    data["judge"] = a.judge
    data["citations"] = {name: E5.audit_answers(w.conn, data[f"{name}_runs"]) for name in ("v0", "v1")
                         if name in data["gen"]}
    data["model"] = model
    data["route"] = route_for(C.LIVE_MODEL if a.live else C.CHAT_MODEL)


if __name__ == "__main__":
    main()
