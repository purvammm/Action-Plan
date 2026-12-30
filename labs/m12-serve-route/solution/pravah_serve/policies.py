"""Every routing policy scored the same way, from recordings: triage quality on the 240 test tickets, golden-set
quality of its answer tier, latency percentiles, and cost per 1,000 conversations.

    uv run python -m pravah_serve.policies              # the table, from fixtures/ (offline)
    uv run python -m pravah_serve.policies --live       # from out/live/ after a --live run

A policy (routing/policies.toml) names who triages ("balanced", "low" or "small", the tuned model), who gets the
tickets the small model is unsure of (`escalate`), how the threshold is set, and which tier answers open questions
and runs bookings. The cascade's threshold is chosen on the validation split (cascade.py) and applied to test once.

Triage quality is lab 12a's scorer, unchanged: macro-F1 over the 12 intents, intent accuracy, accuracy of the five
routing fields and the share of valid JSON, on the same 240 tickets for every policy. Each policy is also compared
with the reference policy (the first in policies.toml) on the same tickets and golden items: the difference with a
95% paired bootstrap interval (lab 12a's for macro-F1, lab 10's for accuracy and task success). Golden-set quality
is lab 10's (golden.py). Latency is per request as recorded: the small model's from llama-server with one user, an
escalated ticket's as the small model's plus the escalation tier's, a stand-in's as it ran on the build CPU (the
cold first request of a recording session left out). Cost is cost.py's.
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

import numpy as np

from . import cascade as K
from . import config as C
from . import cost as CO
from . import golden as G
from . import paths as PA
from .common import read_jsonl
from .metrics import percentiles


def triage_path(system: str, split: str, live: bool = False) -> Path:
    if system == "tuned" or not live:
        return C.FIXTURES / "triage" / f"{split}-{system}.jsonl"
    return C.OUT / "live" / "triage" / f"{split}-{system}.jsonl"


def load(system: str, split: str, rows: list[dict[str, Any]], live: bool = False) -> list[dict[str, Any]]:
    """Recorded replies in the order of `rows` (every ticket exactly once), or a clear error."""
    path = triage_path(system, split, live)
    recs = {r["id"]: r for r in read_jsonl(path)}
    missing = [r["id"] for r in rows if r["id"] not in recs]
    if missing:
        raise SystemExit(f"{path}: {len(missing)} of {len(rows)} tickets missing (first {missing[0]}); "
                         "record them first (README, steps)")
    return [recs[r["id"]] for r in rows]


def predicted(recs) -> list[str]:
    _, _, _, E = C.router()
    return [E.predicted_intent(E.normalise(E.parse_output(r["output"])[0])) for r in recs]


def intents_ok(rows, recs) -> list[bool]:
    return [p == row["intent"] for row, p in zip(rows, predicted(recs))]


def confidences(recs) -> list[float]:
    return [K.intent_confidence(r.get("tokens") or [], r.get("logprobs") or []) for r in recs]


def triage_profile(recs: list[dict[str, Any]]) -> dict[str, float]:
    """A tier's measured triage call: mean input and output tokens, the stable prefix (the tokens the server
    reused from the previous ticket, the same for every warm request) and the share a hosted cache can serve."""
    warm = [r for r in recs if not r.get("cold")]
    prefix = int(np.median([r.get("n_cached_tokens") or 0 for r in warm])) if warm else 0
    tokens_in = float(np.mean([r["n_prompt_tokens"] for r in recs]))
    return {"input": tokens_in, "output": float(np.mean([r["n_output_tokens"] for r in recs])),
            "stable_prefix": prefix, "cached_tokens": CO.cacheable(prefix),
            "cached_share": CO.cacheable(prefix) / tokens_in}


def seconds(recs: list[dict[str, Any]]) -> list[float]:
    return [r["seconds"] for r in recs if not r.get("cold")]


def score(rows, recs) -> dict[str, Any]:
    _, _, _, E = C.router()
    s = E.score_system(rows, recs, "routing")
    return {k: s[k] for k in ("macro_f1", "accuracy", "valid_json", "invalid_intent")} | \
        {"fields": s["fields"], "by_language": s["by_language"], "intents": s["intents"]}


def recording_load(system: str, split: str, live: bool = False) -> dict[str, Any] | None:
    """The load average of each recording session (the build CPU was shared), from the sidecar .meta.json."""
    import json
    meta_path = triage_path(system, split, live).with_suffix(".meta.json")
    if not meta_path.exists():
        return None
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    sessions = meta.get("sessions", [])
    means = [s["load_average"]["mean"] for s in sessions if s.get("load_average")]
    return {"sessions": len(sessions), "load_mean": float(np.mean(means)) if means else None,
            "load_max": max((s["load_average"]["max"] for s in sessions if s.get("load_average")), default=None),
            "threads": sorted({s.get("machine", {}).get("threads") for s in sessions} - {None}),
            "minutes": round(sum(s.get("minutes", 0) for s in sessions), 2)}


def compare(rows, ref_preds: list[str], preds: list[str], ref_golden: dict, golden: dict) -> dict[str, Any]:
    """This policy minus the reference policy, on the same 240 tickets and the same golden items."""
    _, D, _, E = C.router()
    from evalgate import stats as S                 # lab 10 (golden.py has put it on the path)

    gold = [r["intent"] for r in rows]
    diffs = E.paired_bootstrap(gold, ref_preds, preds, D.intent_ids())
    ok_ref = [float(p == g) for p, g in zip(ref_preds, gold)]
    ok = [float(p == g) for p, g in zip(preds, gold)]
    ids = sorted(golden["items"])
    ts = S.paired_interval([float(ref_golden["items"][i]["task_success"]) for i in ids],
                           [float(golden["items"][i]["task_success"]) for i in ids])
    return {"macro_f1": {"diff": E.macro_f1(gold, preds, D.intent_ids()) - E.macro_f1(gold, ref_preds, D.intent_ids()),
                         "lo": float(np.percentile(diffs, 2.5)), "hi": float(np.percentile(diffs, 97.5))},
            "accuracy": S.paired_interval(ok_ref, ok), "golden_task_success": ts}


def evaluate(live: bool = False) -> dict[str, Any]:
    pol = C.policies()
    _, D, _, E = C.router()
    test, val = D.load_split("test"), D.load_split("validation")
    tiers = sorted(pol["tiers"])
    routes = C.live_routes() if live else {t: pol["tiers"][t]["hosted"] for t in tiers}
    tuned_t, tuned_v = load("tuned", "test", test), load("tuned", "validation", val)
    conf_t, conf_v = confidences(tuned_t), confidences(tuned_v)
    ok_t, ok_v = intents_ok(test, tuned_t), intents_ok(val, tuned_v)
    tier_recs = {t: load(t, "test", test, live) for t in tiers}
    tier_profiles = {t: triage_profile(tier_recs[t]) for t in tiers}
    systems = {"tuned": score(test, tuned_t)} | {t: score(test, tier_recs[t]) for t in tiers}

    gold_cache: dict[str, dict] = {}

    def golden_for(tier: str) -> dict[str, Any]:
        gen = G.generator(tier, live)
        if gen not in gold_cache:
            gold_cache[gen] = G.results(tier, live)
        return gold_cache[gen]

    shares = CO.branch_shares(test, pol["branches"])
    out: dict[str, Any] = {"tiers": {}, "systems": {}, "policies": {}, "shares": shares,
                           "routes": routes, "live": live}
    wf = pol["cache"]["write_factor"]
    for t in tiers:
        tp = tier_profiles[t]
        p_ = CO.price(routes[t])
        out["tiers"][t] = {"route": routes[t], "stand_in": None if live else pol["tiers"][t]["stand_in"],
                           "triage_usd_per_1000": {
                               "developer_message": 1000 * CO.call_usd(p_, tp["input"], tp["output"], tp["cached_share"], wf),
                               "instructions": 1000 * CO.call_usd(p_, tp["input"], tp["output"], 0.0, 1.0)
                               if pol["tiers"][t].get("instructions_uncached") else None},
                           "stand_in_key": None if live else pol["tiers"][t]["stand_in_key"],
                           "answers": G.generator(tier=t, live=live), "triage_profile": tier_profiles[t],
                           "price": CO.price(routes[t]), "latency_s": percentiles(seconds(tier_recs[t])),
                           "recording": recording_load(t, "test", live)}
    for name, s in systems.items():
        out["systems"][name] = {k: v for k, v in s.items() if k != "intents"}
    out["tuned"] = {"confidence_curve_validation": K.curve(conf_v, ok_v, (0.5, 0.7, 0.8, 0.9, 0.95, 0.99)),
                    "confidence_curve_test": K.curve(conf_t, ok_t, (0.5, 0.7, 0.8, 0.9, 0.95, 0.99)),
                    "latency_s": percentiles(seconds(tuned_t)),
                    "prompt_tokens_mean": float(np.mean([r["n_prompt_tokens"] for r in tuned_t])),
                    "output_tokens_mean": float(np.mean([r["n_output_tokens"] for r in tuned_t])),
                    "recording": recording_load("tuned", "test")}

    preds: dict[str, list[str]] = {}
    for p in pol["policy"]:
        res: dict[str, Any] = {"title": p["title"], "triage": p["triage"], "answers": p["answers"]}
        if p["triage"] == "small":
            esc = p.get("escalate")
            if esc:
                th = p.get("threshold", "validation")
                if th == "validation":
                    target = p["target"]
                    if target == "escalation-tier":
                        target = sum(intents_ok(val, load(esc, "validation", val, live))) / len(val)
                    choice = K.choose_threshold(conf_v, ok_v, float(target))
                    choice["target"] = float(target)
                else:
                    choice = {"threshold": float(th), "target": None}
                t_ = choice["threshold"]
                kept = [c >= t_ for c in conf_t]
                combined = K.combine(conf_t, tuned_t, tier_recs[esc], t_)
                lat = [a["seconds"] + (0 if k else b["seconds"]) for a, b, k in zip(tuned_t, tier_recs[esc], kept)
                       if k or not b.get("cold")]
                cov, sel, _ = K.coverage_accuracy(conf_t, ok_t, t_)
                res.update(escalate=esc, threshold=choice, coverage_test=cov, selective_accuracy_test=sel,
                           escalated_share=1 - cov)
            else:
                combined, lat = tuned_t, [r["seconds"] for r in tuned_t]
                res.update(escalated_share=0.0)
        else:
            combined, lat = tier_recs[p["triage"]], seconds(tier_recs[p["triage"]])
        s = score(test, combined)
        preds[p["id"]] = predicted(combined)
        res["triage_quality"] = {k: v for k, v in s.items() if k != "intents"}
        res["triage_latency_s"] = percentiles(lat)
        gq = golden_for(p["answers"])
        res["golden"] = {"generator": gq["generator"], **{k: gq["summary"][k] for k in (
            "n", "successes", "task_success", "faithfulness", "faithfulness_shown", "shown", "seconds_p50",
            "seconds_p95", "seconds_p99")}}
        res["cost_usd_per_1000"] = CO.policy_cost(p, tier_profiles, res.get("escalated_share", 0.0), shares,
                                                   pol["profiles"], routes, pol["small"], pol["cache"]["write_factor"])
        res["cost_inr_per_1000"] = res["cost_usd_per_1000"]["total"] * pol["fx"]["usd_inr"]
        out["policies"][p["id"]] = res

    ref = pol["policy"][0]["id"]
    out["reference"] = ref
    for pid, res in out["policies"].items():
        if pid != ref:
            res["vs_reference"] = compare(test, preds[ref], preds[pid], golden_for(out["policies"][ref]["answers"]),
                                          golden_for(res["answers"]))
            saved = out["policies"][ref]["cost_usd_per_1000"]["total"] - res["cost_usd_per_1000"]["total"]
            lost = -res["vs_reference"]["accuracy"]["diff"] * 1000            # more misrouted per 1,000
            res["vs_reference"]["usd_saved_per_1000"] = saved
            res["vs_reference"]["misrouted_more_per_1000"] = lost
            res["vs_reference"]["break_even_usd_per_misroute"] = saved / lost if lost > 0 else None

    # Lab 13's path decision (answer or agent) for every triage system, and the recommended policy file.
    doc = PA.load_policy()
    gold = {"validation": [r["intent"] for r in val], "test": [r["intent"] for r in test]}
    tf_v, cf_v = PA.tfidf_predictions(val)
    tf_t, cf_t = PA.tfidf_predictions(test)
    bal_v = predicted(load("balanced", "validation", val, live))
    sys_paths = {"tuned": {"validation": predicted(tuned_v), "test": predicted(tuned_t)},
                 "tfidf": {"validation": tf_v, "test": tf_t},
                 "balanced": {"validation": bal_v, "test": preds[ref]}}
    sys_paths |= {pid: {"test": preds[pid]} for pid in out["policies"] if pid != ref}
    out["paths"] = PA.analyse(sys_paths, {"tuned": {"validation": conf_v, "test": conf_t},
                                          "tfidf": {"validation": cf_v, "test": cf_t}}, gold, doc)
    out["paths"]["tfidf_intent_accuracy"] = {
        "validation": sum(a == b for a, b in zip(tf_v, gold["validation"])) / len(val),
        "test": sum(a == b for a, b in zip(tf_t, gold["test"])) / len(test)}
    out["router_policy"] = {"version": doc["version"], "policy": doc["policy"], "classifier": doc["classifier"]["kind"],
                            "single_tier": doc.get("single_tier"), "tiers": doc.get("tiers"),
                            "threshold": doc.get("threshold"), "path_threshold": doc.get("path_threshold"),
                            "problems": PA.check_policy(doc)}
    out["golden"] = {gen: {"tier_generator": gen, "summary": g["summary"], "fingerprint": g["golden_fingerprint"]}
                     for gen, g in gold_cache.items()}
    out["prices_checked"] = CO.price_table()["checked"]
    return out


def table(ev: dict[str, Any]) -> str:
    lines = [f"{'policy':<14}{'macro-F1':>9}{'accuracy':>9}{'fields':>8}{'golden':>9}{'faithful':>9}"
             f"{'triage p50/p95/p99 s':>22}{'USD/1,000':>11}{'INR/1,000':>11}"]
    for pid, r in ev["policies"].items():
        q, g, lat = r["triage_quality"], r["golden"], r["triage_latency_s"]
        lines.append(f"{pid:<14}{q['macro_f1']:>9.3f}{q['accuracy']:>9.3f}{q['fields']['mean']:>8.3f}"
                     f"{g['successes']:>5}/{g['n']:<3}{g['faithfulness']:>9.3f}"
                     f"{lat['p50']:>8.2f}/{lat['p95']:.2f}/{lat['p99']:.2f}"
                     f"{r['cost_usd_per_1000']['total']:>11.2f}{r['cost_inr_per_1000']:>11.0f}")
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Score and price every routing policy from recordings.")
    ap.add_argument("--live", action="store_true")
    args = ap.parse_args(argv)
    print(table(evaluate(args.live)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
