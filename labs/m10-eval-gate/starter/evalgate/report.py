"""The gate's report: the console view `make gate` prints, and out/report.md for the pull request.

A reviewer needs three things from a red cross (lesson 10.5): what was compared with what (hashes, pins, sets), the
per-slice numbers with their paired intervals, and the items that changed, with the replies themselves.
"""
from __future__ import annotations

import math

from .golden import SLICES

LABEL = {"task_success": "task success", "faithfulness": "faithfulness"}


def fmt(x: float) -> str:
    return "-" if x is None or (isinstance(x, float) and math.isnan(x)) else f"{x:.3f}"


def interval(r: dict) -> str:
    if r["n"] == 0:
        return "-"
    return f"{r['diff']:+.3f} [{r['lo']:+.3f}, {r['hi']:+.3f}]"


def changed(baseline: dict, candidate: dict) -> list[tuple[str, str]]:
    """Items whose task success flipped, or whose faithfulness moved by at least 0.5, with a one-line summary."""
    out = []
    for i in candidate["meta"]["ids"]:
        b, c = baseline["items"].get(i), candidate["items"][i]
        if b is None:
            continue
        notes = []
        if b["task_success"] != c["task_success"]:
            notes.append(f"task success {b['task_success']} -> {c['task_success']}"
                         + (f" ({'; '.join(c['reasons'])[:90]})" if c["reasons"] else ""))
        bf, cf = b["faithfulness"], c["faithfulness"]
        if bf is not None and cf is not None and abs(bf - cf) >= 0.5:
            notes.append(f"faithfulness {bf:.2f} -> {cf:.2f}")
        if notes:
            out.append((i, f"{i} [{c['slice']}, {c['behaviour']}] {c['status']}: " + "; ".join(notes)))
    return out


def summary_lines(results: dict) -> list[str]:
    m = results["meta"]
    items = [results["items"][i] for i in m["ids"]]
    shown = [x for x in items if x["status"] == "answered"]
    statuses = {s: sum(x["status"] == s for x in items) for s in ("answered", "not_in_documents", "unsupported")}
    faith_shown = [x["faithfulness"] for x in shown if x["faithfulness"] is not None]
    return [f"{m['prompt']} (sha {m['prompt_sha']}) with {m['generator']}: {statuses['answered']} shown, "
            f"{statuses['not_in_documents']} declined, {statuses['unsupported']} withheld (the hand-over message); "
            f"task success {sum(x['task_success'] for x in items)} of {len(items)}; faithfulness over shown answers "
            f"{fmt(sum(faith_shown) / len(faith_shown)) if faith_shown else '-'} (n {len(faith_shown)})"]


def render(baseline: dict, candidate: dict, cmp: dict, live: tuple[int, int] = (0, 0), seconds: float = 0.0) -> str:
    m, b = candidate["meta"], baseline["meta"]
    lines = [f"golden set {m['golden_fingerprint']}; request date {m['today']}; retrieval: {m['retrieval']}, k = {m['k']}",
             f"judge: {m['judge']['prompt']} with {m['judge']['model']} (digest {str(m['judge']['digest'])[:12]}), "
             f"temperature 0, seed 7; pin {m['judge_pin']}",
             f"model calls: {live[0]} answers and rewrites and {live[1]} verdicts made now, every other call replayed "
             f"from fixtures/ or .cache/ ({seconds:.0f} s)",
             f"baseline: {b['prompt']} (sha {b['prompt_sha']}), measured {b['date']}"]
    lines += ["  candidate " + summary_lines(candidate)[0], "  baseline  " + summary_lines(
        {"meta": {**b, "ids": m["ids"]}, "items": baseline["items"]})[0]]
    bad = [c for c in cmp["comparable"] if not c["passed"]]
    if bad:
        lines.append("")
        lines += [f"NOT COMPARABLE: {c['rule']}: {c['measured']} (baseline {c['limit']})" for c in bad]
        return "\n".join(lines)
    lines += ["", "Paired by item, candidate - baseline, 95% bootstrap interval (10,000 resamples, seed 7)",
              f"  {'slice':<17}{'metric':<14}{'n':>4}{'baseline':>10}{'candidate':>11}   difference [95% interval]"
              f"   better/worse"]
    for r in cmp["rows"]:
        lines.append(f"  {r['scope']:<17}{LABEL[r['metric']]:<14}{r['n']:>4}{fmt(r['baseline']):>10}"
                     f"{fmt(r['candidate']):>11}   {interval(r):<26}  {r['better']}/{r['worse']}")
    lines += ["", "Rules (gate.toml)"]
    for c in cmp["checks"]:
        lines.append(f"  {'pass' if c['passed'] else 'FAIL'}  {c['rule']}: {c['measured']} ({c['limit']})")
    diffs = changed(baseline, candidate)
    lines += ["", f"Items that changed ({len(diffs)}):"] + [f"  {d}" for _, d in diffs[:20]]
    if len(diffs) > 20:
        lines.append(f"  ... and {len(diffs) - 20} more in out/report.md")
    failed = [c for c in cmp["checks"] if not c["passed"]]
    lines += ["", f"gate: {'PASS' if not failed else 'FAIL'}: {len(cmp['checks']) - len(failed)} of "
                  f"{len(cmp['checks'])} rules hold" + (f"; failed: {', '.join(c['rule'] for c in failed)}"
                                                         if failed else "")]
    return "\n".join(lines)


def markdown(baseline: dict, candidate: dict, cmp: dict) -> str:
    m, b = candidate["meta"], baseline["meta"]
    out = ["# Eval gate report", "",
           f"Candidate **{m['prompt']}** (sha `{m['prompt_sha']}`) against the baseline **{b['prompt']}** "
           f"(sha `{b['prompt_sha']}`, measured {b['date']}), generator `{m['generator']}`, on the {m['set']} set "
           f"({len(m['ids'])} items). Golden set `{m['golden_fingerprint']}`; judge `{m['judge']['prompt']}` with "
           f"`{m['judge']['model']}` (digest `{str(m['judge']['digest'])[:12]}`), pin `{m['judge_pin']}`.", ""]
    if not all(c["passed"] for c in cmp["comparable"]):
        out += ["**Not comparable:**", ""] + [f"- {c['rule']}: {c['measured']} (baseline {c['limit']})"
                                              for c in cmp["comparable"] if not c["passed"]]
        return "\n".join(out) + "\n"
    failed = [c for c in cmp["checks"] if not c["passed"]]
    out += [f"**Gate: {'PASS' if not failed else 'FAIL'}** ({len(cmp['checks']) - len(failed)} of "
            f"{len(cmp['checks'])} rules hold)", "", "| Rule | Measured | Limit | Result |", "|---|---|---|---|"]
    out += [f"| {c['rule']} | {c['measured']} | {c['limit']} | {'pass' if c['passed'] else '**FAIL**'} |"
            for c in cmp["checks"]]
    out += ["", "| Slice | Metric | n | Baseline | Candidate | Difference [95% interval] | Better / worse |",
            "|---|---|---|---|---|---|---|"]
    out += [f"| {r['scope']} | {LABEL[r['metric']]} | {r['n']} | {fmt(r['baseline'])} | {fmt(r['candidate'])} | "
            f"{interval(r)} | {r['better']} / {r['worse']} |" for r in cmp["rows"]]
    out += ["", "## Items that changed", ""]
    for i, line in changed(baseline, candidate):
        c, bb = candidate["items"][i], baseline["items"][i]
        out += [f"### {line}", "", f"**Question:** {c['question']}", "",
                f"**Baseline ({bb['status']}):** {bb['reply']}", "", f"**Candidate ({c['status']}):** {c['reply']}", "",
                f"Checks: {', '.join(c['reasons']) or 'all pass'}. Judge: {c['judge_reason']}", ""]
    out += ["## Slices", "", "Slices hold " + ", ".join(
        f"{s} {sum(candidate['items'][i]['slice'] == s for i in m['ids'])}" for s in SLICES) +
        " items: read their intervals as alarms, not measurements (lesson 10.3).", ""]
    return "\n".join(out) + "\n"
