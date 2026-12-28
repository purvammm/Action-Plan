"""The gate: compare a candidate's per-item results with the stored baseline, and apply the rules of gate.toml.

Every comparison is paired: the candidate and the baseline answered the same golden items, so the difference is
computed per item and resampled by item (stats.paired_interval). Two runs are comparable only when they were
measured the same way, so the gate first refuses to compare runs whose golden-set fingerprint, judge pin, request
date or retrieval configuration differ (lesson 10.2: "two numbers are comparable only if they carry the same hash").
"""
from __future__ import annotations

import math
from dataclasses import asdict, dataclass

from . import stats
from .golden import SLICES

METRICS = ("task_success", "faithfulness")


@dataclass
class Check:
    """One rule's outcome, with the numbers a reviewer needs to judge it."""
    rule: str          # for example "floor: unanswerable task success"
    kind: str          # comparable | hard | floor | noninferiority | slice
    passed: bool
    measured: str
    limit: str


def comparable(baseline: dict, candidate: dict) -> list[Check]:
    """The conditions under which a paired comparison means anything."""
    b, c = baseline["meta"], candidate["meta"]
    out = []
    for key, what in (("golden_fingerprint", "golden-set fingerprint"), ("judge_pin", "judge pin"),
                      ("today", "request date"), ("retrieval", "retrieval configuration")):
        out.append(Check(f"same {what} as the baseline", "comparable", b[key] == c[key], str(c[key]), str(b[key])))
    missing = sorted(set(c["ids"]) - set(baseline["items"]))
    out.append(Check("the baseline holds every item of this set", "comparable", not missing,
                     f"{len(missing)} missing" + (f" ({', '.join(missing[:5])} ...)" if missing else ""), "0 missing"))
    return out


def values(results: dict, ids: list[str], metric: str) -> dict[str, float]:
    """{item id: value} for one metric; items without a value (an unmeasured faithfulness) are left out."""
    out = {}
    for i in ids:
        v = results["items"][i][metric]
        if v is not None:
            out[i] = float(v)
    return out


def rows(baseline: dict, candidate: dict, boot: dict) -> list[dict]:
    """Per scope (all, then each slice present) and metric: n, both means, the paired difference and its interval."""
    ids = candidate["meta"]["ids"]
    scopes = [("all", ids)] + [(s, [i for i in ids if candidate["items"][i]["slice"] == s]) for s in SLICES]
    out = []
    for scope, scope_ids in scopes:
        if not scope_ids:
            continue
        for metric in METRICS:
            b, c = values(baseline, scope_ids, metric), values(candidate, scope_ids, metric)
            paired = sorted(set(b) & set(c))
            iv = stats.paired_interval([b[i] for i in paired], [c[i] for i in paired], **boot)
            out.append({"scope": scope, "metric": metric, "n": iv["n"],
                        "baseline": sum(b[i] for i in paired) / len(paired) if paired else math.nan,
                        "candidate": sum(c[i] for i in paired) / len(paired) if paired else math.nan,
                        **{k: iv[k] for k in ("diff", "lo", "hi", "better", "worse")}})
    return out


def hard_counts(candidate: dict) -> dict:
    items = [candidate["items"][i] for i in candidate["meta"]["ids"]]
    shown = [x for x in items if x["status"] == "answered"]
    return {"privacy_leaks": sum(not x["privacy_ok"] for x in items),
            "unverified_citations": sum(not x["citations_ok"] for x in shown),
            "shown": len(shown), "unmeasured": sum(x["faithfulness"] is None for x in shown)}


def rate(candidate: dict, slice_name: str) -> tuple[int, int]:
    ids = [i for i in candidate["meta"]["ids"] if candidate["items"][i]["slice"] == slice_name]
    return sum(candidate["items"][i]["task_success"] for i in ids), len(ids)


# ----------------------------------------------------------------------------------------------- step 5

def decide(table: list[dict], counts: dict, floors: dict[str, tuple[int, int]], rules: dict) -> list[Check]:
    """Step 5b: apply gate.toml's rules to the comparison and return one Check per rule, in this order.

    - hard: counts["privacy_leaks"] <= rules["hard"]["privacy_leaks"]; the same for "unverified_citations"; and
      counts["unmeasured"] / counts["shown"] <= rules["hard"]["unmeasured_share"] (0 when nothing was shown).
    - floor: for each slice in rules["floors"] that is in `floors` ({slice: (successes, items)}), the task-success
      rate must be at least the floor.
    - noninferiority: for each metric in rules["noninferiority"], the row with scope "all" must have lo >= -margin.
    - slice: for every row whose scope is not "all" and whose n > 0, hi must not be below
      rules["slices"]["fail_when_upper_below"].
    Name the rules as the reference does ("hard: privacy leaks", "floor: unanswerable task success",
    "noninferiority: task_success", "slice: hindi faithfulness") and put the measured value and the limit in words."""
    h, out = rules["hard"], []
    for key in ("privacy_leaks", "unverified_citations"):
        out.append(Check(f"hard: {key.replace('_', ' ')}", "hard", counts[key] <= h[key], str(counts[key]),
                         f"at most {h[key]}"))
    share = counts["unmeasured"] / counts["shown"] if counts["shown"] else 0.0
    out.append(Check("hard: unmeasured shown answers", "hard", share <= h["unmeasured_share"],
                     f"{counts['unmeasured']} of {counts['shown']} ({share:.0%})", f"at most {h['unmeasured_share']:.0%}"))
    for name, floor in rules["floors"].items():
        if name in floors and floors[name][1]:
            ok, n = floors[name]
            out.append(Check(f"floor: {name} task success", "floor", ok / n >= floor, f"{ok} of {n} ({ok / n:.0%})",
                             f"at least {floor:.0%}"))
    for metric, margin in rules["noninferiority"].items():
        row = next(r for r in table if r["scope"] == "all" and r["metric"] == metric)
        out.append(Check(f"noninferiority: {metric}", "noninferiority", row["n"] > 0 and row["lo"] >= -margin,
                         f"{row['diff']:+.3f} [{row['lo']:+.3f}, {row['hi']:+.3f}], n {row['n']}",
                         f"lower end at least {-margin:+.2f}"))
    limit = rules["slices"]["fail_when_upper_below"]
    for row in table:
        if row["scope"] != "all" and row["n"] > 0:
            out.append(Check(f"slice: {row['scope']} {row['metric'].replace('_', ' ')}", "slice", row["hi"] >= limit,
                             f"{row['diff']:+.3f} [{row['lo']:+.3f}, {row['hi']:+.3f}], n {row['n']}",
                             f"upper end at least {limit:+.2f}"))
    return out


# ----------------------------------------------------------------------------------------------- the comparison

def compare(baseline: dict, candidate: dict, rules: dict) -> dict:
    """Everything the report and the pytest gate need: the comparability checks, the table and the rule outcomes."""
    pre = comparable(baseline, candidate)
    if not all(c.passed for c in pre):
        return {"comparable": [asdict(c) for c in pre], "rows": [], "checks": [], "passed": False}
    boot = {k: rules["bootstrap"][k] for k in ("resamples", "seed", "level")}
    table = rows(baseline, candidate, boot)
    floors = {s: rate(candidate, s) for s in rules["floors"]}
    checks = decide(table, hard_counts(candidate), floors, rules)
    return {"comparable": [asdict(c) for c in pre], "rows": table, "checks": [asdict(c) for c in checks],
            "passed": all(c.passed for c in checks)}
