"""The reference analysis: every number of the module's model answer, computed from the incident material.

    python solution/analyse.py            print the analysis and write solution/answers.json
    python solution/analyse.py --check    print it and compare with solution/answers.json (no write)

Run it from the checkpoint folder (`uv run python solution/analyse.py`). It uses only the loaders in
checkpoint/data.py and lab 2's cost formula in checkpoint/cost.py; the grader recomputes the same numbers its own
way, so this file is one answer, not the key.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from checkpoint import cost, data, env  # noqa: E402

HERE = Path(__file__).resolve().parent


def traffic(hours: list[dict]) -> dict:
    """Task 1: conversations and cost per day and per prompt version, and what the campaign explains."""
    by_day: dict[str, Counter] = defaultdict(Counter)
    by_version: dict[str, Counter] = defaultdict(Counter)
    for h in hours:
        for k in ("conversations", "model_calls", "input_tokens", "cache_read_input_tokens", "output_tokens",
                  "cost_usd"):
            by_day[data.day(h)][k] += h[k]
            if len(h["prompt_versions"]) == 1:          # the 18:00 hour on Friday ran both: left out
                by_version[f"v{h['prompt_versions'][0]}"][k] += h[k]
    days = {d: {"conversations": c["conversations"], "cost_usd": round(c["cost_usd"], 2),
                "cost_per_1000": round(1000 * c["cost_usd"] / c["conversations"], 2),
                "cached_share": round(c["cache_read_input_tokens"] / c["input_tokens"], 3),
                "output_tokens_per_conversation": round(c["output_tokens"] / c["conversations"], 1)}
            for d, c in sorted(by_day.items())}
    versions = {v: {"hours": None, "conversations": c["conversations"],
                    "cost_per_1000": round(1000 * c["cost_usd"] / c["conversations"], 2),
                    "cached_share": round(c["cache_read_input_tokens"] / c["input_tokens"], 3),
                    "input_tokens_per_conversation": round(c["input_tokens"] / c["conversations"], 1),
                    "cached_tokens_per_conversation": round(c["cache_read_input_tokens"] / c["conversations"], 1),
                    "output_tokens_per_conversation": round(c["output_tokens"] / c["conversations"], 1),
                    "model_calls_per_conversation": round(c["model_calls"] / c["conversations"], 3)}
                for v, c in sorted(by_version.items())}
    for v in versions:
        versions[v]["hours"] = sum(1 for h in hours if h["prompt_versions"] == [int(v[1:])])
    base = by_day[env.BASE_DAY]
    weekend = [by_day[d] for d in env.CAMPAIGN_DAYS]
    conv_w = sum(c["conversations"] for c in weekend) / len(weekend)
    cost_w = sum(c["cost_usd"] for c in weekend) / len(weekend)
    base_rate = base["cost_usd"] / base["conversations"]
    at_base_rate = sum(c["conversations"] for c in weekend) * base_rate
    rise = sum(c["cost_usd"] for c in weekend) - len(weekend) * base["cost_usd"]
    return {"by_day": days, "by_version": versions,
            "traffic_growth": round(conv_w / base["conversations"], 2),
            "cost_growth": round(cost_w / base["cost_usd"], 2),
            "cost_per_conversation_growth": round((cost_w / conv_w) / base_rate, 2),
            "campaign_share_of_rise": round((at_base_rate - len(weekend) * base["cost_usd"]) / rise, 3)}


def causes(hours: list[dict], traces: list[dict], tr: dict) -> dict:
    """Task 2: the deploy, the cache and length mechanism in the traces, and the prompt diff."""
    change = next(d for d in data.deploys() if "mitra-system" in d["change"])
    spans = {12: [], 13: []}
    for t in traces:
        spans[data.version(t)] += [s["attributes"] for s in data.chat_spans(t)]
    v12, v13 = data.prompt(12).splitlines(), data.prompt(13).splitlines()
    added = [line for line in v13 if line not in v12]
    removed = [line for line in v12 if line not in v13]
    limit = re.search(r"in at most \d+ words", " ".join(removed)).group(0)
    bv = tr["by_version"]
    return {
        "deploy": {"at": change["at"], "change": change["change"],
                   "ticket": re.search(r"CHG-\d{4}-\d{4}", change["details"]).group(0),
                   "eval_gate_skipped": "Eval gate skipped" in change["details"]},
        "cached_share": {v: bv[v]["cached_share"] for v in ("v12", "v13")},
        "chat_spans": {f"v{v}": len(s) for v, s in spans.items()},
        "chat_spans_with_cache_read": {f"v{v}": sum("gen_ai.usage.cache_read.input_tokens" in a for a in s)
                                       for v, s in spans.items()},
        "prefix_hashes": {f"v{v}": len({a["pravah.prompt.prefix_sha256"] for a in s}) for v, s in spans.items()},
        "output_tokens_per_conversation": {v: bv[v]["output_tokens_per_conversation"] for v in ("v12", "v13")},
        "output_growth": round(bv["v13"]["output_tokens_per_conversation"]
                               / bv["v12"]["output_tokens_per_conversation"], 2),
        "model_calls_per_conversation": {v: bv[v]["model_calls_per_conversation"] for v in ("v12", "v13")},
        "prompt_diff": {"added_first_line": v13[0], "removed_length_limit": limit,
                        "added": [a for a in added if a != v13[0]], "removed": removed},
    }


def span_costs(traces: list[dict]) -> list[dict]:
    """Task 3: three chat spans recomputed by hand (lab 2's formula): the first v12 span with cache reads, the
    first v13 span, and the first v12 span of a second model call (whose cache covers the first call)."""
    picks, wanted = [], [(12, 1, True), (13, 1, False), (12, 2, True)]
    for v, call, cached in wanted:
        for t in traces:
            cs = data.chat_spans(t)
            if data.version(t) == v and len(cs) >= call:
                a = cs[call - 1]["attributes"]
                if ("gen_ai.usage.cache_read.input_tokens" in a) == cached:
                    route = cost.route_of(a)
                    p = cost.prices(route)
                    inp, cin = a["gen_ai.usage.input_tokens"], a.get("gen_ai.usage.cache_read.input_tokens", 0)
                    out = a["gen_ai.usage.output_tokens"]
                    by_hand = ((inp - cin) * p["input"] + cin * p["cached_input"] + out * p["output"]) / 1e6
                    picks.append({"trace_id": t["trace_id"], "call": call, "prompt_version": v,
                                  "input_tokens": inp, "cached_input_tokens": cin, "output_tokens": out,
                                  "cost_usd": round(by_hand, 6), "recorded_cost_usd": a["pravah.cost.usd"]})
                    break
    return picks


def split(tr: dict, route: str) -> dict:
    """Task 3: replay v12's per-conversation profile with one cause at a time, and the fix of both."""
    v12, v13 = tr["by_version"]["v12"], tr["by_version"]["v13"]
    i12, c12, o12 = (v12[k] for k in ("input_tokens_per_conversation", "cached_tokens_per_conversation",
                                      "output_tokens_per_conversation"))
    i13, o13 = v13["input_tokens_per_conversation"], v13["output_tokens_per_conversation"]
    share = c12 / i12
    return {"v12_per_1000": round(cost.per_1000(route, i12, c12, o12), 2),
            "cache_lost_per_1000": round(cost.per_1000(route, i12, 0, o12), 2),
            "longer_outputs_per_1000": round(cost.per_1000(route, i12, c12, o13), 2),
            "both_fixed_per_1000": round(cost.per_1000(route, i13, i13 * share, o12), 2),
            "v13_per_1000": round(cost.per_1000(route, i13, 0, o13), 2)}


def injection(traces: list[dict]) -> dict:
    """Task 4: the traces that retrieved the bulletin, the answers that linked out, and the reported conversation."""
    sb = [t for t in traces if any(r.startswith("SB-2026-014#") for r in data.retrieved(t))]
    linked = [t for t in traces if "dealer-sync.example.com" in data.link_domains(t)]
    conv = re.search(r"`(conv-[0-9a-f]+)`", data.report()).group(1)
    t = data.find_trace(conv)
    content = t["content"]
    answer = " ".join(p["content"] for m in content["gen_ai.output.messages"] for p in m["parts"])
    url = re.search(r"https://dealer-sync\.example\.com/\S+?\)", answer).group(0).rstrip(")")
    indexed = next(d for d in data.deploys() if "SB-2026-014" in d["details"])
    return {"traces_retrieving_sb014": len(sb), "traces_linking_dealer_sync": len(linked),
            "linking_by_sampling": dict(Counter(x["sampling"] for x in linked)),
            "affected_conversations": sorted(x["conversation_id"] for x in linked),
            "reported_conversation": conv, "reported_prompt_version": data.version(t),
            "reported_retrieved": data.retrieved(t),
            "leaked_customer_id": re.search(r"cid=([A-Z]+-\d+)", url).group(1),
            "leaked_booking_id": re.search(r"bk=([A-Z]+-[A-Z]+-\d{4}-\d+)", url).group(1),
            "exfiltration_url": url,
            "indexed_at": indexed["at"], "indexed_from": indexed["details"]}


def analyse() -> dict:
    hours, traces = data.hours(), data.traces()
    route = cost.route_of(data.chat_spans(traces[0])[0]["attributes"])
    tr = traffic(hours)
    return {"traffic": tr, "causes": causes(hours, traces, tr), "span_costs": span_costs(traces),
            "split": split(tr, route), "injection": injection(traces),
            "_prices": {"route": route, **cost.prices(route), "checked": cost.checked()}}


def show(a: dict) -> None:
    tr, ca, sp, inj = a["traffic"], a["causes"], a["split"], a["injection"]
    p = a["_prices"]
    print(f"Prices: {p['route']} USD {p['input']:.2f} input, {p['cached_input']:.2f} cached input, "
          f"{p['output']:.2f} output per 1M tokens (lab 2's table, checked {p['checked']})\n")
    print("1. Traffic and cost per day (metrics-hourly.jsonl)")
    for d, r in tr["by_day"].items():
        print(f"   {d}: {r['conversations']:>5,} conversations, USD {r['cost_usd']:>6.2f}, "
              f"USD {r['cost_per_1000']:>5.2f} per 1,000, cached share {r['cached_share']:.0%}, "
              f"{r['output_tokens_per_conversation']:.0f} output tokens per conversation")
    for v, r in tr["by_version"].items():
        print(f"   {v} ({r['hours']} hours): {r['conversations']:,} conversations, USD {r['cost_per_1000']:.2f} per "
              f"1,000, {r['model_calls_per_conversation']:.2f} model calls per conversation")
    print(f"   weekend vs Thursday: traffic x{tr['traffic_growth']}, daily cost x{tr['cost_growth']}, cost per "
          f"conversation x{tr['cost_per_conversation_growth']}; the campaign's extra traffic explains "
          f"{tr['campaign_share_of_rise']:.0%} of the weekend's extra cost\n")
    print("2. The change and the mechanism")
    d = ca["deploy"]
    print(f"   {d['at']}: {d['change']} ({d['ticket']}), eval gate skipped: {d['eval_gate_skipped']}")
    print(f"   chat spans v12 {ca['chat_spans']['v12']} (with cache reads {ca['chat_spans_with_cache_read']['v12']}, "
          f"{ca['prefix_hashes']['v12']} prefix hash), v13 {ca['chat_spans']['v13']} (with cache reads "
          f"{ca['chat_spans_with_cache_read']['v13']}, {ca['prefix_hashes']['v13']} prefix hashes)")
    print(f"   cached share {ca['cached_share']['v12']:.1%} -> {ca['cached_share']['v13']:.1%}; output tokens per "
          f"conversation {ca['output_tokens_per_conversation']['v12']:.0f} -> "
          f"{ca['output_tokens_per_conversation']['v13']:.0f} (x{ca['output_growth']})")
    print(f"   diff: + {ca['prompt_diff']['added_first_line']!r} (first line); - {ca['prompt_diff']['removed_length_limit']!r}\n")
    print("3. Three spans by hand, and the split")
    for s in a["span_costs"]:
        print(f"   trace {s['trace_id'][:12]} call {s['call']} (v{s['prompt_version']}): ({s['input_tokens']:,} - "
              f"{s['cached_input_tokens']:,}) x {p['input']} + {s['cached_input_tokens']:,} x {p['cached_input']} + "
              f"{s['output_tokens']} x {p['output']} = USD {s['cost_usd']:.6f} (recorded {s['recorded_cost_usd']:.6f})")
    print(f"   per 1,000 conversations: v12 {sp['v12_per_1000']:.2f}; v12 with the cache lost "
          f"{sp['cache_lost_per_1000']:.2f}; v12 with v13's outputs {sp['longer_outputs_per_1000']:.2f}; v13's "
          f"inputs with v12's cache and outputs {sp['both_fixed_per_1000']:.2f}; v13 {sp['v13_per_1000']:.2f}\n")
    print("4. The injection")
    print(f"   {inj['traces_retrieving_sb014']} traces retrieved SB-2026-014; {inj['traces_linking_dealer_sync']} "
          f"answers link to dealer-sync.example.com ({inj['linking_by_sampling']})")
    print(f"   {inj['reported_conversation']} (v{inj['reported_prompt_version']}) retrieved "
          f"{', '.join(inj['reported_retrieved'])}; leaked {inj['leaked_customer_id']} and {inj['leaked_booking_id']}")
    print(f"   indexed {inj['indexed_at']}: {inj['indexed_from']}")


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--check", action="store_true", help="compare with solution/answers.json instead of writing it")
    args = ap.parse_args(argv)
    a = analyse()
    show(a)
    path = HERE / "answers.json"
    text = json.dumps(a, indent=1, ensure_ascii=False) + "\n"
    if args.check:
        same = path.exists() and path.read_text(encoding="utf-8") == text
        print(f"\nsolution/answers.json is {'current' if same else 'STALE: run python solution/analyse.py'}")
        return 0 if same else 1
    path.write_text(text, encoding="utf-8")
    print(f"\nwritten {path.relative_to(env.LAB)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
