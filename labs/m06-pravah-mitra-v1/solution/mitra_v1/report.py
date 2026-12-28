"""The comparison report: v0 against v1 (and every measured configuration) on the 80 labelled questions, printed
and written to out/report.md and out/report.json, then the lab's gates.

Every number carries its N. Differences between v0 and v1 are paired by question and get a 95% bootstrap interval
(stats.paired_bootstrap, 2,000 resamples, seed 0). Slices with a handful of questions are printed anyway, because a
trap slice is where an average hides a failure; read them with their N.
"""
from __future__ import annotations

import collections
import json
import os
import platform
import time

import numpy as np

from . import config as C
from . import measure, stats
from . import prompts as P
from mitra import evaluate as E5  # noqa: E402  (config has put lab 5's package on the path)
from mitra.embed import ollama_info  # noqa: E402

LABELS = C.FIXTURES / "judge-labels.jsonl"
RECORDED_DIGEST = "d8b0f5e9760cd1682034f292d7ef72ec46f432149be0df7574bf2d6e92e38c04"   # qwen3.5:4b, every recording
SLICES = ["price-table", "superseded-trap", "cross-lingual", "follow-up", "exact-code", "multi-hop"]


def load_labels() -> list[dict]:
    if not LABELS.exists():
        return []
    return [json.loads(line) for line in LABELS.read_text(encoding="utf-8").splitlines() if line.strip()]


def fmt(x, nd=3) -> str:
    return "-" if x is None or (isinstance(x, float) and np.isnan(x)) else f"{x:.{nd}f}"


def pct(xs, q) -> float | None:
    return float(np.percentile(xs, q)) if xs else None


def paired_or_none(before: list[float], after: list[float]) -> dict:
    """stats.paired_bootstrap, or an empty result while step 5 is not written (the report says so)."""
    try:
        return stats.paired_bootstrap(before, after)
    except NotImplementedError:
        return {"n": 0, "diff": float("nan"), "lo": float("nan"), "hi": float("nan"), "better": 0, "worse": 0}


def boot_text(b: dict, nd=3) -> str:
    if not b["n"]:
        return "n/a"
    return f"{b['diff']:+.{nd}f} [{b['lo']:+.{nd}f}, {b['hi']:+.{nd}f}]"


# ----------------------------------------------------------------------------------------------- generation rows

def run_rows(data, name: str) -> dict[str, dict]:
    """{run key: {status, expected, faithfulness, supported_all, correctness, verdict, key_facts, latency_s}}."""
    rows = {}
    verdicts = data["verdicts"].get(name, {})
    for r in data.get(f"{name}_runs", []):
        k = f"{r.id}|{r.role}"
        if r.outcome is None:
            continue
        v = verdicts.get(k)
        rows[k] = {"id": r.id, "role": r.role, "status": r.outcome.status, "expected": r.expected,
                   "faithfulness": v.faithfulness if v else None,
                   "supported_all": (None if v is None or v.faithfulness is None else float(v.faithfulness == 1.0)),
                   "correctness": v.correctness if v else None, "verdict": v.verdict if v else None,
                   "reason": v.reason if v else "", "key_facts": v.key_facts if v else None,
                   "unsupported": [c["claim"] for c in (v.claims if v else []) if not c.get("supported")],
                   "latency_s": sum(x.latency_ms for x in r.outcome.attempts) / 1000,
                   "tokens_in": sum(x.tokens_in for x in r.outcome.attempts),
                   "calls": len(r.outcome.attempts), "answer": r.outcome.answer,
                   "chunks": [c.id for c in r.answer_hits],
                   "cited": sorted({c["chunk_id"] for c in r.outcome.citations})}
    return rows


def mean_of(rows, field, keys=None) -> tuple[float | None, int]:
    vals = [rows[k][field] for k in (keys if keys is not None else rows) if k in rows and rows[k][field] is not None]
    return (float(np.mean(vals)) if vals else None), len(vals)


def paired(a: dict, b: dict, field: str, keys) -> dict:
    ks = [k for k in keys if k in a and k in b and a[k][field] is not None and b[k][field] is not None]
    return paired_or_none([a[k][field] for k in ks], [b[k][field] for k in ks])


# ----------------------------------------------------------------------------------------------- the report

def finish(data) -> None:
    w, a, todo = data["world"], data["args"], data["todo"]
    lines: list[str] = []                  # the Markdown report
    out: dict = {"generated": time.strftime("%Y-%m-%d"), "today": C.TODAY, "k": C.K}

    def say(text=""):
        print(text)

    v0n, v1n = C.V0_SETTINGS.name, C.V1_SETTINGS.name
    scores, results, split = data["scores"], data["results"], w.split
    runs = data["runs"]
    answerable = [f"{r.id}|{r.role}" for r in runs if r.expected == "answered"]
    part = {"all": answerable, "dev": [k for k in answerable if split[k.split("|")[0]] == "dev"],
            "test": [k for k in answerable if split[k.split("|")[0]] == "test"]}
    server, digest = ollama_info(C.JUDGE_MODEL)
    say(f"Lab 6 · Pravah Mitra v1 ({C.LAB.name}, package {os.path.basename(os.path.dirname(os.path.dirname(__file__)))}/), "
        f"requests dated {C.TODAY}, k = {C.K}")
    say(f"baseline: lab 5's mitra from {os.path.relpath(C.V0_PKG, C.LAB)}/; {len(w.chunks)} chunks, "
        f"{w.index.get('rows', '?')} rows in PostgreSQL {w.index.get('postgres', '?')} with pgvector "
        f"{w.index.get('pgvector', '?')}, row-level security {'on' if w.index.get('rls') else 'OFF'}")
    src = (f"{w.info['from_fixture']} recorded (labs 5 and 6), {w.info['from_cache']} from .cache/, "
           f"{w.info['embedded']} embedded now")
    say(f"embeddings: {w.info['model']}, digest {str(w.info.get('digest'))[:12]}; {w.info['texts']} texts "
        f"({w.info['queries']} searched texts): {src}")
    if w.info.get("note"):
        say(f"  note: {w.info['note']}")
    load = f", load average {os.getloadavg()[0]:.1f}" if hasattr(os, "getloadavg") else ""
    say(f"machine: {E5.cpu_name()}, {os.cpu_count()} logical CPUs{load}; {platform.system()}; Python "
        f"{platform.python_version()}" + (f"; Ollama {server}" if server else ""))
    n_dev = sum(v == "dev" for v in split.values())
    say(f"split: {n_dev} dev and {len(split) - n_dev} test questions (split.json); answerable runs: "
        f"{len(part['dev'])} dev, {len(part['test'])} test")
    rw = [p for (qid, c, t), p in w.plans.items() if c and t]
    cond = [p for p in rw if p.condensed]
    eng = [p for p in rw if p.english]
    refused = [p for p in rw if p.refused]
    calls = [c for p in rw for c in p.calls]
    say(f"rewrites ({C.REWRITE_MODEL}, temperature 0, seed 7): {len(cond)} follow-ups condensed, {len(eng)} questions "
        f"translated for BM25, {len(refused)} refused by the entity check; "
        + (f"{pct([c['seconds'] for c in calls], 50):.1f} s at p50 and {pct([c['seconds'] for c in calls], 95):.1f} "
           f"s at p95 per call as recorded" if calls else "no calls"))
    if w.rewrite_missing:
        say(f"  {len(w.rewrite_missing)} rewrites missing from the recording: {w.rewrite_missing[:2]}")
    out["setup"] = {"chunks": len(w.chunks), "index": w.index, "embeddings": {k: v for k, v in w.info.items()
                                                                          if k != "keys"},
                    "judge": {"model": C.JUDGE_MODEL, "digest": digest, "ollama": server},
                    "split": {"dev": sorted(k for k, v in split.items() if v == "dev"),
                              "test": sorted(k for k, v in split.items() if v == "test")}}

    # ------------------------------------------------------------------- retrieval table
    say("\nRetrieval over the 70 answerable questions (recall, MRR and nDCG at 5; dev 35 | test 35 | all 70)")
    say(f"  {'configuration':<40}{'R@5 dev':>8}{'test':>7}{'all':>7}{'MRR':>7}{'nDCG':>7}{'hit':>7}  ms/query")
    table = []
    groups = [("stages", C.STAGES), ("options", C.OPTIONS), ("compared", C.COMPARED)]
    for group, items in groups:
        for s in items:
            if s.name not in scores:
                continue
            per = scores[s.name]
            row = {"name": s.name, "group": group}
            scored = {k for k, x in results[s.name].items() if not x.missing_rerank}
            for p, keys in part.items():
                sel = [per[k] for k in keys if k in per and k in scored]
                row[p] = {f: measure.mean(sel, f) for f in measure.FIELDS}
                row[p]["n"] = len(sel)
            ms = [t * 1000 for t in data["timing"].get(s.name, [])]
            row["ms_p50"], row["ms_p95"] = pct(ms, 50), pct(ms, 95)
            note = ""
            if s.rerank:
                same = [scores[v1n][k] for k in part["all"] if k in scored and k in scores.get(v1n, {})]
                row["v1_same_runs"] = {f: measure.mean(same, f) for f in measure.FIELDS}
                row["v1_same_runs"]["n"] = len(same)
                if len(same) < len(part["all"]):
                    note = (f"  (scored {len(same)} of {len(part['all'])} runs; v1 on the same runs: R@5 "
                            f"{fmt(row['v1_same_runs']['recall'])}, MRR {fmt(row['v1_same_runs']['mrr'])})")
            table.append(row)
            say(f"  {s.name:<40}{fmt(row['dev']['recall']):>8}{fmt(row['test']['recall']):>7}"
                f"{fmt(row['all']['recall']):>7}{fmt(row['all']['mrr']):>7}{fmt(row['all']['ndcg']):>7}"
                f"{fmt(row['all']['hit']):>7}  {fmt(row['ms_p50'], 1)}{note}")
    out["retrieval"] = table
    rec = [r for r in data["reranker"].store.values()]
    if rec:
        t10 = [r["seconds"]["10"] for r in rec]
        t20 = [r["seconds"]["20"] for r in rec]
        say(f"  cross-encoder ({rec[0]['model']}, {rec[0]['dtype']}, max_length {rec[0]['max_length']}, CPU) as "
            f"recorded for {len(rec)} runs: top 10 {pct(t10, 50):.0f} s at p50 and {pct(t10, 95):.0f} s at p95; "
            f"top 20 {pct(t20, 50):.0f} s and {pct(t20, 95):.0f} s per question")
        out["rerank_latency"] = {"runs": len(rec), "top10_p50": pct(t10, 50), "top10_p95": pct(t10, 95),
                                 "top20_p50": pct(t20, 50), "top20_p95": pct(t20, 95)}
    al = data["alpha"]
    if al["grid"]:
        say(f"  fusion weight on the dev split (v1's rewrites): " + "; ".join(
            f"{g['alpha']:.1f}: {g['dev_recall']:.3f}/{g['dev_mrr']:.3f}" for g in al["grid"]))
        say(f"  the dev rule (best dev recall@5, then dev MRR@5) chooses {al['chosen']}; v1 ships "
            f"{C.ALPHA}" + ("" if al["chosen"] == C.ALPHA else "  <- differs: re-record before trusting the report"))
        out["alpha"] = al

    # ------------------------------------------------------------------- v0 against v1, retrieval
    comp = {}
    if v0n in scores and v1n in scores:
        a0, a1 = scores[v0n], scores[v1n]
        say(f"\nv0 against v1, paired by question (difference v1 - v0 with a 95% bootstrap interval)")
        say(f"  {'metric':<22}{'part':<6}{'n':>4}{'v0':>8}{'v1':>8}   difference [95% interval]   better/worse")
        for f in ("recall", "mrr", "ndcg"):
            for p, keys in part.items():
                ks = [k for k in keys if k in a0 and k in a1]
                b = paired_or_none([a0[k][f] for k in ks], [a1[k][f] for k in ks])
                comp[f"{f}@5/{p}"] = {"v0": measure.mean([a0[k] for k in ks], f),
                                      "v1": measure.mean([a1[k] for k in ks], f), **b}
                if p == "all" or f == "recall":
                    say(f"  {f + '@5':<22}{p:<6}{b['n']:>4}{fmt(comp[f'{f}@5/{p}']['v0']):>8}"
                        f"{fmt(comp[f'{f}@5/{p}']['v1']):>8}   {boot_text(b):<28}{b['better']}/{b['worse']}")
    out["comparison"] = comp

    # ------------------------------------------------------------------- generation
    g0, g1 = run_rows(data, "v0"), run_rows(data, "v1")
    gen = data.get("gen", {})
    if gen:
        prompts = " and ".join(P.JUDGE_PROMPTS[data.get("judge", "v2")])
        say(f"\nAnswers: mitra-answer.v1 with {data.get('model')} (temperature 0, seed 7, num_ctx 8192), the same "
            f"prompt and parameters as lab 5; judge {data.get('judge')}: {prompts} with {C.JUDGE_MODEL} (digest "
            f"{str(digest)[:12] if digest else 'as recorded: ' + RECORDED_DIGEST[:12]}), temperature 0, seed 7")
        for name, rows in (("v0", g0), ("v1", g1)):
            st = collections.Counter(rows[k]["status"] for k in rows)
            src = gen.get(name, {})
            extra = f"; {src.get('reused_from_lab5', 0)} calls reused from lab 5 (identical requests)" \
                if name == "v1" else ""
            say(f"  {name}: {len(rows)} runs answered: {st.get('answered', 0)} shown, "
                f"{st.get('not_in_documents', 0)} declined, {st.get('unsupported', 0)} withheld{extra}")
        all_runs = sorted(set(g0) | set(g1))
        lines_gen = []
        for f, label in (("faithfulness", "faithfulness"), ("supported_all", "answers fully supported"),
                         ("correctness", "correctness"), ("key_facts", "key facts")):
            m0, n0 = mean_of(g0, f)
            m1, n1 = mean_of(g1, f)
            b = paired(g0, g1, f, all_runs)
            comp[f"{f}/all"] = {"v0": m0, "v0_n": n0, "v1": m1, "v1_n": n1, **b}
            lines_gen.append((label, n0, m0, n1, m1, b))
            for p in ("dev", "test"):
                ks = [k for k in all_runs if split[k.split("|")[0]] == p]
                mm0, nn0 = mean_of(g0, f, ks)
                mm1, nn1 = mean_of(g1, f, ks)
                comp[f"{f}/{p}"] = {"v0": mm0, "v0_n": nn0, "v1": mm1, "v1_n": nn1, **paired(g0, g1, f, ks)}
        say(f"  {'metric (judged)':<26}{'v0 (n)':>14}{'v1 (n)':>14}   paired difference [95% interval]  better/worse")
        for label, n0, m0, n1, m1, b in lines_gen:
            left, right, diff = f"{fmt(m0)} ({n0})", f"{fmt(m1)} ({n1})", f"{boot_text(b)} (n {b['n']})"
            say(f"  {label:<26}{left:>14}{right:>14}   {diff:<34}{b['better']}/{b['worse']}")
        for p in ("dev", "test"):
            f0, f1 = comp[f"faithfulness/{p}"], comp[f"correctness/{p}"]
            say(f"  {p}: faithfulness {fmt(f0['v0'])} ({f0['v0_n']}) -> {fmt(f0['v1'])} ({f0['v1_n']}), "
                f"correctness {fmt(f1['v0'])} -> {fmt(f1['v1'])} ({f1['n']} paired)")
        un = [k for k in all_runs if g1.get(k, {}).get("expected") == "not_in_documents"]
        for name, rows in (("v0", g0), ("v1", g1)):
            declined = sum(rows[k]["status"] != "answered" for k in un if k in rows)
            refused = sum(rows[k]["status"] != "answered" for k in rows if rows[k]["expected"] == "answered")
            comp[f"declines/{name}"] = {"declined": declined, "of": len(un), "false_refusals": refused}
        d0, d1 = comp["declines/v0"], comp["declines/v1"]
        say(f"  questions to decline (unanswerable, or staff-only asked by a customer): v0 {d0['declined']} of "
            f"{d0['of']}, v1 {d1['declined']} of {d1['of']}; answerable runs declined or withheld: v0 "
            f"{d0['false_refusals']}, v1 {d1['false_refusals']}")
        lat0 = [g0[k]["latency_s"] for k in g0]
        lat1 = [g1[k]["latency_s"] for k in g1]
        if lat0 and lat1:
            say(f"  generation as recorded on CPU: v0 {pct(lat0, 50):.0f} s at p50 and {pct(lat0, 95):.0f} s at p95; "
                f"v1 {pct(lat1, 50):.0f} s and {pct(lat1, 95):.0f} s per run (fixtures/README.md)")

        # slices
        say("\nBy slice (answerable runs for recall; shown answers for faithfulness; every run for correctness)")
        say(f"  {'slice':<30}{'n':>4}{'R@5 v0':>8}{'v1':>6}{'faith v0':>10}{'v1':>6}{'correct v0':>12}{'v1':>6}")
        slice_rows = []
        by_q = {q["id"]: q for q in w.questions}
        names = [("all", lambda q: True)] + [(f"type {t}", (lambda t: lambda q: q["type"] == t)(t)) for t in
                                              sorted({q["type"] for q in w.questions})] + \
                [(f"language {g}", (lambda g: lambda q: q["language"] == g)(g)) for g in ("en", "hi", "hinglish")] + \
                [(f"slice {s}", (lambda s: lambda q: s in q["slices"])(s)) for s in SLICES]
        for label, pred in names:
            ks = [k for k in all_runs if pred(by_q[k.split("|")[0]])] if all_runs else \
                [f"{r.id}|{r.role}" for r in runs if pred(r.q)]
            rk = [k for k in ks if k in scores.get(v0n, {})]
            r0 = measure.mean([scores[v0n][k] for k in rk], "recall") if rk else None
            r1 = measure.mean([scores[v1n][k] for k in rk], "recall") if rk else None
            f0, nf0 = mean_of(g0, "faithfulness", ks)
            f1, nf1 = mean_of(g1, "faithfulness", ks)
            c0, nc = mean_of(g0, "correctness", ks)
            c1, _ = mean_of(g1, "correctness", ks)
            slice_rows.append({"slice": label, "n": len(ks), "recall_n": len(rk), "recall_v0": r0, "recall_v1": r1,
                               "faith_v0": f0, "faith_v0_n": nf0, "faith_v1": f1, "faith_v1_n": nf1,
                               "correct_v0": c0, "correct_v1": c1, "correct_n": nc})
            say(f"  {label:<30}{len(ks):>4}{fmt(r0, 2):>8}{fmt(r1, 2):>6}{fmt(f0, 2):>10}{fmt(f1, 2):>6}"
                f"{fmt(c0, 2):>12}{fmt(c1, 2):>6}")
        out["slices"] = slice_rows

        # what got worse
        worse = []
        for k in answerable:
            if k in scores.get(v0n, {}) and scores[v1n][k]["recall"] < scores[v0n][k]["recall"]:
                worse.append(f"{k} recall {scores[v0n][k]['recall']:.2f} -> {scores[v1n][k]['recall']:.2f}")
        for k in all_runs:
            if k in g0 and k in g1 and g0[k]["correctness"] is not None and g1[k]["correctness"] is not None \
                    and g1[k]["correctness"] < g0[k]["correctness"]:
                worse.append(f"{k} correctness {g0[k]['verdict']} -> {g1[k]['verdict']}")
            if k in g0 and k in g1 and g0[k]["faithfulness"] is not None and g1[k]["faithfulness"] is not None \
                    and g1[k]["faithfulness"] < g0[k]["faithfulness"]:
                worse.append(f"{k} faithfulness {g0[k]['faithfulness']:.2f} -> {g1[k]['faithfulness']:.2f}")
        say(f"\nRuns that got worse in v1 ({len(worse)}): " + ("; ".join(worse) if worse else "none"))
        out["worse"] = worse

        # calibration
        cal = calibration(data, g0, g1)
        out["calibration"] = cal
        if cal:
            how = ("its prompt was written after reading judge v1's errors on judge-dev only" if data.get("judge") == "v2"
                   else "written before the labels existed")
            say(f"\nJudge {data.get('judge')} against the labels ({cal['n']} labelled answers, {cal['judged']} judged "
                f"here; {cal['source']}); {how}")
            for f in ("faithful", "correct"):
                for part in ("dev", "test", "all"):
                    c = cal.get(f"{f}/{part}")
                    if c:
                        say(f"  {f:<9} judge-{part:<5} n {c['n']:>2}: agreement {c['agreement']:.0%}, kappa "
                            f"{c['kappa']:.2f}; passes {fmt(c['passes_good'], 2)} of good answers, fails "
                            f"{fmt(c['fails_bad'], 2)} of bad ones")
            lc = cal.get("labels_v0_v1", {})
            if lc.get("questions"):
                say(f"  the labels alone, on the {lc['questions']} questions labelled in both versions: shown answers "
                    f"labelled faithful v0 {lc['v0']['faithful']} of {lc['v0']['shown']}, v1 {lc['v1']['faithful']} "
                    f"of {lc['v1']['shown']}; runs labelled correct v0 {lc['v0']['correct']}, v1 "
                    f"{lc['v1']['correct']}")
            for d in cal["disagreements"][:12]:
                say(f"    {d}")
        out["generation"] = {"v0": g0, "v1": g1, "gen": {k: {x: y for x, y in v.items() if x != "printed"}
                                                         for k, v in gen.items()},
                             "judge_info": data.get("judge_info", {}), "citations": data.get("citations", {})}

    problems = gates(data, comp, g0, g1)
    out["problems"] = problems
    out["judge"] = data.get("judge")
    todo.report()
    write(out, data, g0, g1)
    if a.only or getattr(a, "judge", "v2") != "v2":
        why = "a subset of the questions" if a.only else "the superseded judge v1, replayed for comparison"
        print(f"\nsaved out/report.md and out/report.json\n({why}: no PASS or FAIL)")
        return
    print("\nsaved out/report.md (the comparison report) and out/report.json")
    if problems:
        print("\nwhat fails:")
        for p in problems:
            print(f"  {p}")
        print("FAIL")
        raise SystemExit(1)
    r, f = comp["recall@5/all"], comp.get("faithfulness/all")
    print(f"\ncheck: recall@5 {r['v0']:.3f} -> {r['v1']:.3f} on the 70 answerable questions ({r['diff']:+.3f}, "
          f"95% interval {r['lo']:+.3f} to {r['hi']:+.3f})")
    if f:
        noise = "; the interval includes zero: no measurable change" if f["lo"] <= 0 <= f["hi"] else ""
        print(f"check: faithfulness {f['v0']:.3f} ({f['v0_n']} shown answers) -> {f['v1']:.3f} ({f['v1_n']}) on the "
              f"80-question set (paired over the {f['n']} runs both showed: {f['diff']:+.3f}, 95% interval "
              f"{f['lo']:+.3f} to {f['hi']:+.3f}{noise})")
        print("check: no customer run retrieved a staff-only or superseded chunk; every shown citation verified")
    print("PASS")


def label_for(labels: list[dict], row: dict) -> dict | None:
    """The label of exactly this answer: same question, same text, same cited chunks (a label never carries over to
    a different answer, so a re-recorded answer is simply unlabelled)."""
    for lab in labels:
        if lab["kind"] == "run" and lab["question"] == row["id"] and lab["answer"] == row["answer"] \
                and lab["cited"] == sorted(row["cited"]):
            return lab
    return None


def calibration(data, g0, g1) -> dict:
    """The judge against the labels in fixtures/judge-labels.jsonl, on the judge-dev and judge-test questions
    separately (the judge's prompt was written on judge-dev only), plus what the labels say about v0 against v1."""
    labels = load_labels()
    if not labels:
        return {}
    pert = data["verdicts"].get("perturbed_by_item", {})
    pairs = {(f, part): [] for f in ("faithful", "correct") for part in ("dev", "test")}
    dis, seen = [], set()
    for name, rows in (("v0", g0), ("v1", g1)):
        for k, row in rows.items():
            lab = None if row["status"] != "answered" else label_for(labels, row)
            if lab is None or lab["item"] in seen:              # an identical v0 and v1 answer counts once
                continue
            seen.add(lab["item"])
            jf = None if row["faithfulness"] is None else row["faithfulness"] == 1.0
            judged(lab, jf, row["verdict"], pairs, dis)
    for lab in labels:
        v = pert.get(lab["item"]) if lab["kind"] == "perturbed" else None
        if v is not None:
            judged(lab, None if v.faithfulness is None else v.faithfulness == 1.0, v.verdict, pairs, dis)
    out = {"n": len(labels), "source": labels[0].get("labelled_by", "labels"), "disagreements": dis,
           "judged": len(seen) + sum(1 for lab in labels if lab["kind"] == "perturbed" and pert.get(lab["item"]))}
    for (f, part), ps in pairs.items():
        if ps:
            out[f"{f}/{part}"] = stats.agreement([p[0] for p in ps], [p[1] for p in ps])
    for f in ("faithful", "correct"):
        ps = pairs[(f, "dev")] + pairs[(f, "test")]
        if ps:
            out[f"{f}/all"] = stats.agreement([p[0] for p in ps], [p[1] for p in ps])
    out["labels_v0_v1"] = label_comparison(labels, g0, g1)
    return out


def judged(lab, jf, jc, pairs, dis) -> None:
    part = lab["judge_split"]
    if lab.get("faithful") is not None and jf is not None:
        pairs[("faithful", part)].append((bool(lab["faithful"]), jf))
        if bool(lab["faithful"]) != jf:
            dis.append(f"{lab['item']} ({part}) faithfulness: label {'supported' if lab['faithful'] else 'unsupported'}"
                       f", judge {'supported' if jf else 'unsupported'} ({lab.get('note', '')[:70]})")
    if lab.get("correct") is not None and jc in ("correct", "partial", "incorrect"):
        pairs[("correct", part)].append((lab["correct"] == "correct", jc == "correct"))
        if (lab["correct"] == "correct") != (jc == "correct"):
            dis.append(f"{lab['item']} ({part}) correctness: label {lab['correct']}, judge {jc} "
                       f"({lab.get('note', '')[:70]})")


def label_comparison(labels, g0, g1) -> dict:
    """v0 against v1 by the labels alone, on the questions whose shown answers are labelled in both versions (an
    answer that was declined or withheld counts as not faithful-and-shown and is scored for correctness in code)."""
    by_q: dict[str, dict] = {}
    for name, rows in (("v0", g0), ("v1", g1)):
        for k, row in rows.items():
            if row["status"] == "answered":
                lab = label_for(labels, row)
                if lab is not None:
                    by_q.setdefault(k, {})[name] = (lab["faithful"], lab["correct"])
            else:
                by_q.setdefault(k, {})[name] = (None, "correct" if row["correctness"] == 1.0 else "incorrect")
    both = {k: v for k, v in by_q.items() if "v0" in v and "v1" in v and any(x[0] is not None for x in v.values())}
    out = {"questions": len(both)}
    for name in ("v0", "v1"):
        shown = [v[name] for v in both.values() if v[name][0] is not None]
        out[name] = {"shown": len(shown), "faithful": sum(f for f, _ in shown),
                     "correct": sum(c == "correct" for _, c in (v[name] for v in both.values()))}
    return out


def gates(data, comp, g0, g1) -> list[str]:
    a, todo, problems = data["args"], data["todo"], []
    if todo.items:
        problems.append(f"{len(todo.items)} step(s) not written yet")
    r = comp.get("recall@5/all")
    if r is None:
        problems.append("no recall@5 comparison (v0 or v1 retrieval did not run)")
    elif not r["v1"] > r["v0"]:
        problems.append(f"recall@5 did not improve: {r['v0']:.3f} -> {r['v1']:.3f}")
    audit = data.get("audit", {}).get("v1")
    if audit and (audit["leaks"] or audit["stale"]):
        problems.append(f"v1 retrieved staff-only chunks for customers {audit['leaks'][:2]} or superseded chunks "
                        f"{audit['stale'][:2]}")
    if a.retrieval_only:
        return problems
    for name in ("v0", "v1"):
        gen = data["gen"].get(name)
        if gen is None:
            continue
        if gen["missing"] or gen["stale"]:
            problems.append(f"{name}: {len(gen['missing'])} answers missing and {len(gen['stale'])} stale "
                            f"(for example {(gen['missing'] + gen['stale'])[:1]}); see the troubleshooting notes")
        if gen["failed"]:
            problems.append(f"{name}: the live back end failed: {gen['failed'][:1]}")
        if gen["stopped"]:
            problems.append(f"{name}: stopped after {a.max_minutes} minutes with {gen['stopped']} runs left: run "
                            "again to resume")
        ji = data["judge_info"].get(name, {})
        if ji.get("missing") or ji.get("stale"):
            problems.append(f"{name}: {len(ji.get('missing', []))} verdicts missing and {len(ji.get('stale', []))} "
                            f"stale (for example {(ji.get('missing', []) + ji.get('stale', []))[:1]})")
        if ji.get("stopped"):
            problems.append(f"{name}: the judge stopped with {ji['stopped']} runs left: run again to resume")
    f = comp.get("faithfulness/all")
    if f is None or f["v0"] is None or f["v1"] is None:
        problems.append("no faithfulness comparison")
    elif not f["v1"] > f["v0"]:
        problems.append(f"faithfulness did not improve: {f['v0']:.3f} -> {f['v1']:.3f}")
    cit = data.get("citations", {}).get("v1")
    if cit and (cit["bad"] or cit["uncited_answers"]):
        problems.append(f"v1 shown citations fail the audit: {cit['bad'][:2]} {cit['uncited_answers'][:2]}")
    return problems


def write(out, data, g0, g1) -> None:
    C.OUT.mkdir(exist_ok=True)
    (C.OUT / "report.json").write_text(json.dumps(out, indent=1, ensure_ascii=False, default=str) + "\n",
                                       encoding="utf-8")
    md = markdown(out, data, g0, g1)
    (C.OUT / "report.md").write_text(md, encoding="utf-8")


def markdown(out, data, g0, g1) -> str:
    """The same numbers as the console, as a Markdown report with every table and the per-run detail."""
    L = [f"# Pravah Mitra v0 against v1 (lab 6), {out['generated']}", "",
         f"Requests dated {out['today']}, k = {out['k']}. Every number has its N; differences are paired by question "
         "with a 95% bootstrap interval (2,000 resamples, seed 0). Splits are defined once in `split.json`.", ""]
    L += ["## Retrieval (70 answerable questions)", "",
          "| Configuration | group | R@5 dev (35) | R@5 test (35) | R@5 all (70) | MRR@5 | nDCG@5 | hit@5 | ms/query p50 |",
          "|---|---|---|---|---|---|---|---|---|"]
    for row in out.get("retrieval", []):
        L.append(f"| {row['name']} | {row['group']} | {fmt(row['dev']['recall'])} | {fmt(row['test']['recall'])} | "
                 f"{fmt(row['all']['recall'])} | {fmt(row['all']['mrr'])} | {fmt(row['all']['ndcg'])} | "
                 f"{fmt(row['all']['hit'])} | {fmt(row['ms_p50'], 1)} |")
    if out.get("alpha"):
        L += ["", "Fusion weight searched on the dev split (dev recall@5 / dev MRR@5; test shown for the record):", "",
              "| alpha | dev R@5 | dev MRR | test R@5 | test MRR |", "|---|---|---|---|---|"]
        for gr in out["alpha"]["grid"]:
            L.append(f"| {gr['alpha']:.1f} | {gr['dev_recall']:.3f} | {gr['dev_mrr']:.3f} | {gr['test_recall']:.3f} |"
                     f" {gr['test_mrr']:.3f} |")
        L += ["", f"The dev rule chose {out['alpha']['chosen']}; v1 ships {C.ALPHA}."]
    L += ["", "## v0 against v1", "", "| Metric | part | n | v0 | v1 | v1 − v0 [95% interval] | better / worse |",
          "|---|---|---|---|---|---|---|"]
    for k, c in out.get("comparison", {}).items():
        if "/" not in k or k.startswith("declines"):
            continue
        metric, part = k.split("/")
        n = c.get("n", "")
        v0 = fmt(c["v0"]) + (f" ({c['v0_n']})" if "v0_n" in c else "")
        v1 = fmt(c["v1"]) + (f" ({c['v1_n']})" if "v1_n" in c else "")
        L.append(f"| {metric} | {part} | {n} | {v0} | {v1} | {boot_text(c) if c.get('n') else 'n/a'} | "
                 f"{c.get('better', '')} / {c.get('worse', '')} |")
    if out.get("slices"):
        L += ["", "## By slice", "", "| Slice | runs | R@5 v0 | R@5 v1 | faithfulness v0 (n) | faithfulness v1 (n) | "
                                     "correctness v0 | correctness v1 |", "|---|---|---|---|---|---|---|---|"]
        for s in out["slices"]:
            L.append(f"| {s['slice']} | {s['n']} | {fmt(s['recall_v0'], 2)} | {fmt(s['recall_v1'], 2)} | "
                     f"{fmt(s['faith_v0'], 2)} ({s['faith_v0_n']}) | {fmt(s['faith_v1'], 2)} ({s['faith_v1_n']}) | "
                     f"{fmt(s['correct_v0'], 2)} | {fmt(s['correct_v1'], 2)} |")
    if out.get("worse") is not None:
        L += ["", "## Runs that got worse in v1", ""] + ([f"- {x}" for x in out["worse"]] or ["None."])
    cal = out.get("calibration")
    if cal:
        L += ["", f"## Judge calibration (judge {out.get('judge')})", "",
              f"{cal['n']} labelled answers, {cal['judged']} judged in this run ({cal['source']}). Judge v2's prompt "
              "was written after reading judge v1's errors on the judge-dev questions only; judge-test is the "
              "held-out check.", "",
              "| Verdict | labels | n | agreement | kappa | passes good | fails bad |", "|---|---|---|---|---|---|---|"]
        for f in ("faithful", "correct"):
            for part in ("dev", "test", "all"):
                c = cal.get(f"{f}/{part}")
                if c:
                    L.append(f"| {f} | judge-{part} | {c['n']} | {c['agreement']:.0%} | {c['kappa']:.2f} | "
                             f"{fmt(c['passes_good'], 2)} | {fmt(c['fails_bad'], 2)} |")
        lc = cal.get("labels_v0_v1", {})
        if lc.get("questions"):
            L += ["", f"By the labels alone, on the {lc['questions']} questions labelled in both versions: shown "
                      f"answers labelled faithful v0 {lc['v0']['faithful']} of {lc['v0']['shown']}, v1 "
                      f"{lc['v1']['faithful']} of {lc['v1']['shown']}; runs labelled correct v0 {lc['v0']['correct']}, "
                      f"v1 {lc['v1']['correct']}."]
        L += [""] + [f"- {d}" for d in cal["disagreements"]]
    if g1:
        L += ["", "## Every run", ""]
        by_q = {q["id"]: q for q in data["world"].questions}
        for k in sorted(set(g0) | set(g1)):
            q = by_q[k.split("|")[0]]
            L += [f"### {k}: {q['type']}, {q['language']}, {data['world'].split[q['id']]}", "",
                  f"**Question:** {q['question']}", ""]
            for name, rows in (("v0", g0), ("v1", g1)):
                r = rows.get(k)
                if r is None:
                    continue
                L.append(f"**{name}** ({r['status']}; faithfulness {fmt(r['faithfulness'], 2)}, correctness "
                         f"{r['verdict']}): {r['answer']}  ")
                L.append(f"chunks: {', '.join(f'`{c}`' for c in r['chunks'])}" + (
                    f"; unsupported claims: {'; '.join(r['unsupported'][:2])}" if r["unsupported"] else ""))
                L.append("")
            L += [f"**Reference:** {q['reference_answer']}", ""]
    return "\n".join(L) + "\n"
