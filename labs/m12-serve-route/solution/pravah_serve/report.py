"""The lab's report: every number, recomputed from the recordings in fixtures/.

    uv run python -m pravah_serve.report                  # prints the report and writes out/report.md
    uv run python -m pravah_serve.report --write          # maintainers: also store fixtures/results.json

Four parts, matching the syllabus's "done when" and what lab 13 needs:

1. Serving: time to first token, inter-token latency, time per output token, output tokens per second and request
   latency p50, p95 and p99 at 1, 4 and 16 concurrent users (fixtures/bench/), with the CPU, threads and load average.
2. Routing: for each policy, triage quality on the 240 test tickets, golden-set quality of its answer tier, latency
   percentiles and cost per 1,000 conversations (policies.py), the cascade's threshold and coverage, and each policy
   against the reference policy with paired intervals.
3. Lab 13: every triage system on lab 13's path decision (paths.py), and lab 13's replay soak with the recommended
   policy and two variants (fixtures/lab13/soak.json, from tools/lab13_soak.py).
4. The rebuilt model: lab 12a's training record, the GGUF export and how often the rebuilt model gives lab 12a's
   recorded replies (fixtures/rebuild/).
"""
from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from . import config as C
from . import paths as PA
from . import policies as PO
from .common import read_jsonl, write_json
from .metrics import summarise


def bench_results(folder=None) -> dict[str, Any]:
    folder = folder or C.FIXTURES / "bench"
    out = {}
    for meta_path in sorted(folder.glob("c*.meta.json")):
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        recs = read_jsonl(meta_path.with_name(meta_path.name.replace(".meta.json", ".jsonl")))
        s = summarise(recs, meta["wall_s"])
        out[f"c{meta['users']:02d}"] = {
            "users": meta["users"], "summary": s, "load_average": meta["load_average"],
            "threads": meta.get("server", {}).get("threads"), "slots": meta.get("server", {}).get("slots"),
            "cpu": meta["machine"]["cpu"], "logical_cpus": meta["machine"]["logical_cpus"],
            "physical_cores": meta["machine"]["physical_cores"], "recorded": meta["recorded"],
            "server_version": meta.get("server", {}).get("version"),
            "server_counters": meta.get("server", {}).get("counters", {}),
            "gguf_sha256": meta.get("gguf", {}).get("sha256")}
    return out


def rebuild_results() -> dict[str, Any]:
    _, D, _, E = C.router()
    from pravah_router import ollama_check as OC
    rows = D.load_split("test")
    folder = C.FIXTURES / "rebuild"
    old = E.load_predictions(C.M12A_LAB / "fixtures" / "test-ollama.jsonl", rows)
    old_tf = E.load_predictions(C.M12A_LAB / "fixtures" / "test-tuned.jsonl", rows)
    new = E.load_predictions(folder / "test-ollama.jsonl", rows)
    served = E.load_predictions(C.FIXTURES / "triage" / "test-tuned.jsonl", rows)
    counts = lambda a: {k: v for k, v in a.items() if k != "differences"}            # noqa: E731
    train = json.loads((folder / "train-summary.json").read_text(encoding="utf-8"))
    export = json.loads((folder / "export-Q8_0.json").read_text(encoding="utf-8"))
    original = json.loads((C.M12A_LAB / "fixtures" / "train-short.json").read_text(encoding="utf-8"))
    s_new, s_old = E.score_system(rows, new, "routing"), E.score_system(rows, old, "routing")
    return {
        "training": {k: train[k] for k in ("steps_run", "planned_steps", "stopped", "best_by_validation_loss",
                                           "wall_minutes", "cpu_core_minutes", "dtype", "config", "peak_rss_gb")}
        | {"evals": [(e["step"], e["val_loss"]) for e in train["evals"]],
           "lab12a_evals": [(e["step"], e["val_loss"]) for e in original["evals"]],
           "lab12a_dtype": original.get("dtype"), "lab12a_steps_run": original.get("steps_run"),
           "sessions": [{k: s.get(k) for k in ("minutes", "cpu_core_minutes", "load_average", "threads")}
                        for s in train["sessions"]]},
        "export": {"gguf_bytes": export["gguf"]["bytes"], "gguf_sha256": export["gguf"]["sha256"],
                   "bf16_bytes": export["gguf_bf16"]["bytes"], "adapter": export["adapter"],
                   "minutes": export["minutes"],
                   "lab12a_gguf_sha256": json.loads((C.M12A_LAB / "fixtures" / "export-Q8_0.json")
                                                    .read_text(encoding="utf-8"))["gguf"]["sha256"]},
        "agreement_with_lab12a_ollama": counts(OC.agreement(rows, old, new)),
        "agreement_with_lab12a_transformers": counts(OC.agreement(rows, old_tf, new)),
        "llama_server_vs_ollama": counts(OC.agreement(rows, new, served)),
        "rebuilt_in_ollama": {"macro_f1": s_new["macro_f1"], "accuracy": s_new["accuracy"],
                              "fields": s_new["fields"]["mean"]},
        "lab12a_in_ollama": {"macro_f1": s_old["macro_f1"], "accuracy": s_old["accuracy"],
                             "fields": s_old["fields"]["mean"]},
    }


def lab13_soak() -> dict[str, Any] | None:
    """Lab 13's replay soak per policy variant (recorded by tools/lab13_soak.py), and whether the recommended
    policy file still has the content that ran."""
    path = C.FIXTURES / "lab13" / "soak.json"
    if not path.exists():
        return None
    rec = json.loads(path.read_text(encoding="utf-8"))
    import hashlib
    now = hashlib.sha256(json.dumps(PA.load_policy(), sort_keys=True).encode("utf-8")).hexdigest()[:16]
    rec["recommended_unchanged"] = rec["variants"]["recommended"]["policy_sha256_16"] == now
    return rec


def lesson_12_7(ev: dict[str, Any], bench: dict[str, Any]) -> dict[str, Any]:
    """The numbers lesson 12.7 marks as waiting for this lab: the hosted tiers' triage accuracy (stand-ins), the
    tuned model's coverage at the validated threshold, and what one server carried at 1, 4 and 16 users."""
    c = ev["policies"]["cascade"]
    return {"accuracy_large": ev["systems"]["balanced"]["accuracy"], "accuracy_low": ev["systems"]["low"]["accuracy"],
            "small_accuracy": ev["systems"]["tuned"]["accuracy"], "threshold": c["threshold"]["threshold"],
            "coverage_validation": c["threshold"]["coverage"], "coverage_test": c["coverage_test"],
            "selective_accuracy_validation": c["threshold"]["selective_accuracy"],
            "selective_accuracy_test": c["selective_accuracy_test"],
            "requests_per_s": {b["users"]: b["summary"]["requests_per_s"] for b in bench.values()},
            "latency_p95_s": {b["users"]: b["summary"]["e2e_ms"]["p95"] / 1000 for b in bench.values()}}


def collect(live: bool = False) -> dict[str, Any]:
    ev = PO.evaluate(live)
    for p in ev["policies"].values():
        p["triage_quality"].pop("by_language", None)
    bench = bench_results()
    return {"bench": bench, "policies": ev["policies"], "reference": ev["reference"], "tiers": ev["tiers"],
            "systems": ev["systems"], "tuned": ev["tuned"], "shares": ev["shares"], "golden": ev["golden"],
            "paths": ev["paths"], "router_policy": ev["router_policy"], "lab13_soak": lab13_soak(),
            "prices_checked": ev["prices_checked"], "rebuild": rebuild_results(), "lesson_12_7": lesson_12_7(ev, bench)}


def _ms(x: float) -> str:
    return f"{x:,.0f}"


def _pct(x: float) -> str:
    return f"{100 * x:.1f}%"


def serving_table(bench: dict[str, Any]) -> list[str]:
    rows = ["| Users | Requests | TTFT p50 / p95 / p99 (ms) | ITL p50 / p95 (ms) | TPOT p50 (ms) | Output tokens/s "
            "| Requests/s | Latency p50 / p95 / p99 (s) | Load average (mean, max) |",
            "|---|---|---|---|---|---|---|---|---|"]
    for b in bench.values():
        s = b["summary"]
        t, i, p, e = s["ttft_ms"], s["itl_ms"], s["tpot_ms"], s["e2e_ms"]
        rows.append(f"| {b['users']} | {s['requests']} ({s['errors']} errors) | {_ms(t['p50'])} / {_ms(t['p95'])} / "
                    f"{_ms(t['p99'])} | {_ms(i['p50'])} / {_ms(i['p95'])} | {_ms(p['p50'])} | "
                    f"{s['output_tokens_per_s']:.1f} | {s['requests_per_s']:.2f} | {e['p50'] / 1000:.2f} / "
                    f"{e['p95'] / 1000:.2f} / {e['p99'] / 1000:.2f} | {b['load_average']['mean']:.1f}, "
                    f"{b['load_average']['max']:.1f} |")
    return rows


def policy_table(res: dict[str, Any]) -> list[str]:
    rows = ["| Policy | Triage macro-F1 | Intent accuracy | Routing fields | Golden task success | Golden "
            "faithfulness | Triage latency p50 / p95 / p99 (s) | USD per 1,000 conversations | INR per 1,000 |",
            "|---|---|---|---|---|---|---|---|---|"]
    for pid, r in res["policies"].items():
        q, g, lat = r["triage_quality"], r["golden"], r["triage_latency_s"]
        rows.append(f"| `{pid}` | {q['macro_f1']:.3f} | {q['accuracy']:.3f} | {q['fields']['mean']:.3f} | "
                    f"{g['successes']}/{g['n']} ({g['task_success']:.3f}) | {g['faithfulness']:.3f} | "
                    f"{lat['p50']:.2f} / {lat['p95']:.2f} / {lat['p99']:.2f} | "
                    f"{r['cost_usd_per_1000']['total']:.2f} | {r['cost_inr_per_1000']:,.0f} |")
    return rows


def answer_latency_table(res: dict[str, Any]) -> list[str]:
    rows = ["| Answer tier | Stand-in | Golden items | Answer latency p50 / p95 / p99 (s) |", "|---|---|---|---|"]
    seen = set()
    for r in res["policies"].values():
        g = r["golden"]
        if g["generator"] in seen:
            continue
        seen.add(g["generator"])
        rows.append(f"| {r['answers']} | `{g['generator']}` | {g['n']} | {g['seconds_p50']:.1f} / {g['seconds_p95']:.1f}"
                    f" / {g['seconds_p99']:.1f} |")
    return rows


def comparison_table(res: dict[str, Any]) -> list[str]:
    ref = res["reference"]
    rows = [f"| Policy minus `{ref}` | Macro-F1 [95% interval] | Intent accuracy [95%] | Golden task success [95%] "
            "| USD saved per 1,000 | Misrouted more per 1,000 | Break-even USD per misroute |", "|---|---|---|---|---|---|---|"]
    for pid, r in res["policies"].items():
        v = r.get("vs_reference")
        if not v:
            continue
        m, a, g = v["macro_f1"], v["accuracy"], v["golden_task_success"]
        be = v["break_even_usd_per_misroute"]
        rows.append(f"| `{pid}` | {m['diff']:+.3f} [{m['lo']:+.3f}, {m['hi']:+.3f}] | {a['diff']:+.3f} "
                    f"[{a['lo']:+.3f}, {a['hi']:+.3f}] | {g['diff']:+.3f} [{g['lo']:+.3f}, {g['hi']:+.3f}] | "
                    f"{v['usd_saved_per_1000']:.2f} | {v['misrouted_more_per_1000']:.0f} | "
                    f"{'-' if be is None else f'{be:.4f}'} |")
    return rows


def cost_table(res: dict[str, Any]) -> list[str]:
    rows = ["| Policy | Triage | Escalations | Self-hosted GPU | Answers | Bookings | Total (USD per 1,000) |",
            "|---|---|---|---|---|---|---|"]
    for pid, r in res["policies"].items():
        c = r["cost_usd_per_1000"]
        cell = lambda k: f"{c[k]:.3f}" if k in c else "-"                          # noqa: E731
        rows.append(f"| `{pid}` | {cell('triage')} | {cell('escalations')} | {cell('gpu')} | {cell('answers')} | "
                    f"{cell('bookings')} | {c['total']:.2f} |")
    return rows


def tier_table(res: dict[str, Any]) -> list[str]:
    rows = ["| Tier | Priced as | Triage stand-in | Answer stand-in | Triage input / output tokens | Cached share "
            "| Triage USD per 1,000 (prompt as developer message; as instructions) | Recording: minutes, threads, "
            "load average mean (max) |", "|---|---|---|---|---|---|---|---|"]
    for name, t in res["tiers"].items():
        p, rec, u = t["triage_profile"], t["recording"] or {}, t["triage_usd_per_1000"]
        alt = "same" if u["instructions"] is None else f"{u['instructions']:.2f}"
        rows.append(f"| {name} | `{t['route']}` | `{t['stand_in']}` | `{t['answers']}` | {p['input']:,.0f} / "
                    f"{p['output']:.1f} | {_pct(p['cached_share'])} | {u['developer_message']:.2f}; {alt} | "
                    f"{rec.get('minutes')}, {', '.join(str(x) for x in rec.get('threads', []))}, "
                    f"{rec.get('load_mean', 0):.1f} ({rec.get('load_max')}) |")
    return rows


def paths_table(res: dict[str, Any]) -> list[str]:
    s = res["paths"]["systems"]
    rows = ["| Triage system | Validation | Test | Notes |", "|---|---|---|---|"]
    t, f = s["tuned"], s["tfidf"]
    rows.append(f"| tuned router, every ticket on its intent's path | {_pct(t['validation']['all'])} | "
                f"{_pct(t['test']['all'])} | |")
    rows.append(f"| tuned router, path threshold {t['chosen']['threshold']:g} (best on validation) | "
                f"{_pct(t['chosen']['path_accuracy'])} | {_pct(t['chosen']['test'])} | `classifier.kind: model` |")
    rows.append(f"| lab 13's TF-IDF, path threshold 0.35 (lab 13's) | {_pct(f['at_lab13']['validation'])} | "
                f"{_pct(f['at_lab13']['test'])} | the recommended policy |")
    rows.append(f"| lab 13's TF-IDF, path threshold {f['chosen']['threshold']:g} (best on validation) | "
                f"{_pct(f['chosen']['path_accuracy'])} | {_pct(f['chosen']['test'])} | no read-only default |")
    rows.append(f"| balanced stand-in (few-shot) | {_pct(s['balanced']['validation']['all'])} | "
                f"{_pct(s['balanced']['test']['all'])} | a hosted call per turn |")
    for pid in ("cascade", "all-low", "small-low"):
        if pid in s:
            rows.append(f"| policy `{pid}` | - | {_pct(s[pid]['test']['all'])} | |")
    return rows


def soak_table(soak: dict[str, Any] | None) -> list[str]:
    if not soak:
        return ["Lab 13's soak was not recorded (tools/lab13_soak.py)."]
    rows = ["| Variant | Policy | Tiers | Requests (errors) | USD per 1,000 conversations | Alerts fired |",
            "|---|---|---|---|---|---|"]
    for name, v in soak["variants"].items():
        tiers = f"single: {v['single_tier']}" if v["policy"] == "single" else ", ".join(f"{k} {t}" for k, t in v["tiers"].items())
        rows.append(f"| {name} | `{v['policy']}`, {v['classifier']} | {tiers} | {v['requests']} ({v['errors']}) | "
                    f"{v['cost_per_1000_conversations_usd']:.2f} | {', '.join(v['alerts_fired']) or 'none'} |")
    return rows


def markdown(res: dict[str, Any]) -> str:
    b1 = next(iter(res["bench"].values()))
    rb = res["rebuild"]
    a, at = rb["agreement_with_lab12a_ollama"], rb["agreement_with_lab12a_transformers"]
    c = res["policies"]["cascade"]
    soak = res.get("lab13_soak")
    lines = ["# Lab 12b report: serve and route", "",
             "## 1. Serving the tuned router", "",
             f"Lab 12a's tuned router (GGUF Q8_0, rebuilt) in llama.cpp's llama-server ({b1['server_version']}) on "
             f"{b1['cpu']} ({b1['physical_cores']} cores, {b1['logical_cpus']} logical CPUs), {b1['threads']} threads, "
             "one slot per user, continuous batching; closed-loop users sending routing requests built from distinct "
             "tickets, streamed. The CPU was shared with other jobs: the load average is in the last column. Not a "
             "GPU: the vLLM path for a T4 is in gpu/ and was not run in the build sandbox.", "",
             *serving_table(res["bench"]), "",
             "## 2. Routing policies", "",
             f"Triage on the 240 test tickets; answers on the {c['golden']['n']}-item golden smoke set (lab 10). The "
             f"hosted tiers are **local stand-ins** priced at the hosted rates (prices checked {res['prices_checked']}); "
             "the low tier's stand-in is a smaller model than the balanced tier's, so the gap between them is a "
             "property of the stand-ins. Latency is as recorded on the shared build CPU. The GPU price is "
             "illustrative.", "",
             *policy_table(res), "", *answer_latency_table(res), "", *cost_table(res), "", *tier_table(res), "",
             f"Cascade threshold {c['threshold']['threshold']:.2f}, chosen on validation (coverage "
             f"{c['threshold']['coverage']:.3f}, selective accuracy {c['threshold']['selective_accuracy']:.3f} against a "
             f"target of {c['threshold']['target']:.3f}, the balanced stand-in's accuracy there); on test: coverage "
             f"{c['coverage_test']:.3f}, selective accuracy {c['selective_accuracy_test']:.3f}.", "",
             *comparison_table(res), "",
             "## 3. Lab 13's routing decision", "",
             "Share of tickets sent to their gold intent's path (`answer` or `agent`), the decision lab 13's router "
             "makes; below the path threshold a ticket goes to `answer`, the read-only default.", "",
             *paths_table(res), "",
             f"Recommended policy: `routing/router-policy.yaml` ({res['router_policy']['version']}, "
             f"`{res['router_policy']['policy']}`, classifier `{res['router_policy']['classifier']}`), lab 13's checks: "
             f"{'; '.join(res['router_policy']['problems']) or 'pass'}. Lab 13's 60-second replay soak per variant"
             + ("" if not soak else f" (recorded {soak['recorded']}; recommended policy "
                f"{'unchanged since' if soak['recommended_unchanged'] else 'CHANGED after'} the soak)") + ":", "",
             *soak_table(soak), "",
             "## 4. The rebuilt model", "",
             f"{rb['training']['steps_run']} of {rb['training']['planned_steps']} steps ({rb['training']['dtype']}), best "
             f"{rb['training']['best_by_validation_loss']['adapter']} (validation loss "
             f"{rb['training']['best_by_validation_loss']['val_loss']}), {rb['training']['wall_minutes']} minutes, "
             f"{rb['training']['cpu_core_minutes']} core-minutes. Training is not bit-reproducible across machines: "
             f"the GGUF's SHA-256 differs from lab 12a's. Against lab 12a's recorded Ollama replies on the 240 test "
             f"tickets: same prompt tokens {a['same_prompt_tokens']}, same reply {a['same_reply']}, same intent "
             f"{a['same_intent']} (against its transformers replies: {at['same_reply']} and {at['same_intent']}). "
             f"Macro-F1 {rb['rebuilt_in_ollama']['macro_f1']:.3f} against lab 12a's {rb['lab12a_in_ollama']['macro_f1']:.3f}. "
             f"llama-server and Ollama gave the same reply on {rb['llama_server_vs_ollama']['same_reply']} of 240."]
    return "\n".join(lines) + "\n"


def text(res: dict[str, Any]) -> str:
    out = ["Serving (llama-server, tuned router, CPU):"]
    for b in res["bench"].values():
        s = b["summary"]
        out.append(f"  {b['users']:>2} users, {s['requests']} requests: TTFT p50 {s['ttft_ms']['p50']:,.0f} ms, "
                   f"p95 {s['ttft_ms']['p95']:,.0f} ms; ITL p50 {s['itl_ms']['p50']:,.0f} ms; "
                   f"{s['output_tokens_per_s']:.1f} output tokens/s; latency p50 {s['e2e_ms']['p50'] / 1000:.2f} s, "
                   f"p95 {s['e2e_ms']['p95'] / 1000:.2f} s, p99 {s['e2e_ms']['p99'] / 1000:.2f} s "
                   f"(load {b['load_average']['mean']:.1f})")
    out.append("Routing policies (hosted tiers by local stand-ins, priced at the hosted rates):")
    out.append("  " + PO.table(res).replace("\n", "\n  "))
    c = res["policies"]["cascade"]
    out.append(f"Cascade: threshold {c['threshold']['threshold']:.2f} from validation; on test it keeps "
               f"{c['coverage_test']:.1%} of tickets at {c['selective_accuracy_test']:.3f} accuracy")
    for pid, r in res["policies"].items():
        v = r.get("vs_reference")
        if v:
            out.append(f"  {pid} minus {res['reference']}: accuracy {v['accuracy']['diff']:+.3f} "
                       f"[{v['accuracy']['lo']:+.3f}, {v['accuracy']['hi']:+.3f}], golden "
                       f"{v['golden_task_success']['diff']:+.3f}, saves USD {v['usd_saved_per_1000']:.2f} per 1,000")
    s = res["paths"]["systems"]
    out.append(f"Lab 13's path decision on test: tuned router {s['tuned']['chosen']['test']:.1%} (threshold "
               f"{s['tuned']['chosen']['threshold']:g}), TF-IDF {s['tfidf']['at_lab13']['test']:.1%} (0.35); "
               f"recommended policy: {res['router_policy']['version']} ({res['router_policy']['classifier']})")
    soak = res.get("lab13_soak")
    if soak:
        out.append("Lab 13 replay soak: " + "; ".join(
            f"{n} USD {v['cost_per_1000_conversations_usd']:.2f} per 1,000, alerts {', '.join(v['alerts_fired']) or 'none'}"
            for n, v in soak["variants"].items()))
    rb = res["rebuild"]
    a = rb["agreement_with_lab12a_ollama"]
    out.append(f"Rebuilt model: same reply as lab 12a's recorded Ollama run on {a['same_reply']}/240 test tickets, "
               f"same intent on {a['same_intent']}/240")
    return "\n".join(out)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Recompute the report from fixtures/.")
    ap.add_argument("--write", action="store_true", help="store fixtures/results.json (maintainers)")
    args = ap.parse_args(argv)
    res = collect()
    print(text(res))
    C.OUT.mkdir(parents=True, exist_ok=True)
    (C.OUT / "report.md").write_text(markdown(res), encoding="utf-8")
    if args.write:
        write_json(C.FIXTURES / "results.json", res)
        print(f"wrote {C.FIXTURES / 'results.json'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
