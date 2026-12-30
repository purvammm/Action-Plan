"""The cost dashboard, generated from the spans: requests, p50 and p95 latency, errors and cost per 1,000
conversations, per minute, plus the alert rules of alerts.yaml evaluated over the same rows.

    uv run python -m pravah_ship.dashboard --spans ../out/soak/spans.jsonl          # the soak test's spans
    uv run python -m pravah_ship.dashboard --phoenix http://127.0.0.1:6006           # what Phoenix stored

Phoenix keeps the GenAI attributes as sent (and adds its OpenInference copies, such as llm.token_count.prompt), so
the same code reads either source. One trace is one request: its `invoke_agent` root gives the latency, the status
and the conversation; its inference spans give the tokens that cost.py prices (step 3). Writes dashboard.md,
dashboard.json and dashboard.html (inline SVG, no scripts, nothing fetched) next to the spans, or to --out.
"""
from __future__ import annotations

import argparse
import json
import statistics
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

import yaml

from .deps import LAB, LABS

# A request the client abandoned ("cancelled") is not a service error; it is counted on its own.
ERROR_STATUSES = frozenset({"error", "internal_error", "model_unavailable", "not_recorded", "deadline_exceeded",
                            "rate_limited", "budget_exceeded", "busy", "embed_model_mismatch", "model_auth"})


def percentile(values: list[float], q: float) -> float | None:
    """Linear interpolation between the closest ranks (numpy's default method); None for no values."""
    xs = sorted(values)
    if not xs:
        return None
    k = (len(xs) - 1) * q / 100
    lo, hi = int(k), min(int(k) + 1, len(xs) - 1)
    return xs[lo] + (xs[hi] - xs[lo]) * (k - lo)


# ================================================================================================ spans
def load_spans_file(path: Path) -> list[dict[str, Any]]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def _ns(iso: str) -> int:
    return int(datetime.fromisoformat(iso.replace("Z", "+00:00")).timestamp() * 1e9)


def load_spans_phoenix(base: str, project: str) -> list[dict[str, Any]]:
    """Every span of a Phoenix project through its REST API, in this module's record shape."""
    import httpx
    out, cursor = [], None
    with httpx.Client(base_url=base, timeout=60) as px:
        while True:
            params = {"limit": 1000} | ({"cursor": cursor} if cursor else {})
            page = px.get(f"/v1/projects/{project}/spans", params=params)
            page.raise_for_status()
            body = page.json()
            for s in body["data"]:
                out.append({"name": s["name"], "trace_id": s["context"]["trace_id"],
                            "span_id": s["context"]["span_id"], "parent_id": s.get("parent_id"),
                            "start_ns": _ns(s["start_time"]), "end_ns": _ns(s["end_time"]),
                            "status": s.get("status_code", "UNSET"), "attributes": s.get("attributes") or {}})
            cursor = body.get("next_cursor")
            if not cursor:
                return out


def requests_from_spans(spans: list[dict[str, Any]], book) -> list[dict[str, Any]]:
    """One record per trace with an invoke_agent root: start (s from the first), latency, error, cost, conversation."""
    from .cost import trace_cost
    by_trace: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for s in spans:
        by_trace[s["trace_id"]].append(s)
    roots = []
    for tid, group in by_trace.items():
        root = next((s for s in group if s["name"].startswith("invoke_agent") and not s.get("parent_id")), None)
        if root is not None:
            roots.append((root, group))
    if not roots:
        return []
    t0 = min(r["start_ns"] for r, _ in roots)
    out = []
    for root, group in sorted(roots, key=lambda x: x[0]["start_ns"]):
        a = root["attributes"]
        status = str(a.get("pravah.status", ""))
        if status == "cancelled":
            continue                                   # the client went away: no latency, no error
        out.append({"start_s": (root["start_ns"] - t0) / 1e9, "latency_s": (root["end_ns"] - root["start_ns"]) / 1e9,
                    "error": root["status"] == "ERROR" or status in ERROR_STATUSES, "status": status,
                    "cost_usd": trace_cost(group, book), "conversation": a.get("gen_ai.conversation.id", root["trace_id"]),
                    "path": a.get("pravah.route.path"), "tier": a.get("pravah.route.tier"),
                    "ttft_s": a.get("pravah.ttft_s")})
    return out


# ================================================================================================ step 4
def minute_rows(requests: list[dict[str, Any]], window_s: float = 60.0) -> list[dict[str, Any]]:
    """Step 4: the dashboard's rows, one per window of `window_s` seconds (by request start), in order.

    Each request is {"start_s", "latency_s", "error", "cost_usd", "conversation"}. A row is
    {"minute": index of the window (int(start_s // window_s)), "requests": count, "errors": count of error True,
     "error_rate": errors / requests, "p50_s" and "p95_s": percentile() of the latencies of the requests without an
     error (None when there are none), "conversations": number of distinct conversation ids in the window,
     "cost_usd": sum of cost_usd, "cost_per_1000_conversations": cost_usd / conversations * 1000}.
    Round error_rate to 4 places, the latencies to 3, cost_usd to 6 and cost per 1,000 conversations to 4. Leave
    out windows with no requests."""
    windows: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for r in requests:
        windows[int(r["start_s"] // window_s)].append(r)
    rows = []
    for m in sorted(windows):
        rs = windows[m]
        ok = [r["latency_s"] for r in rs if not r["error"] and r["latency_s"] is not None]
        errors = sum(1 for r in rs if r["error"])
        convs = len({r["conversation"] for r in rs})
        cost = sum(r["cost_usd"] or 0.0 for r in rs)
        p50, p95 = percentile(ok, 50), percentile(ok, 95)
        rows.append({"minute": m, "requests": len(rs), "errors": errors, "error_rate": round(errors / len(rs), 4),
                     "p50_s": None if p50 is None else round(p50, 3), "p95_s": None if p95 is None else round(p95, 3),
                     "conversations": convs, "cost_usd": round(cost, 6),
                     "cost_per_1000_conversations": round(cost / convs * 1000, 4)})
    return rows


# ================================================================================================ step 5
def load_rules(path: Path | None = None) -> dict[str, Any]:
    return yaml.safe_load((path or LAB / "alerts.yaml").read_text(encoding="utf-8"))


def evaluate_alerts(rows: list[dict[str, Any]], rules: dict[str, Any]) -> list[dict[str, Any]]:
    """Step 5: which windows each rule of alerts.yaml fires for.

    Return one {"rule": id, "severity": severity, "fired": [the "minute" of every row it fires for]} per rule, in
    the file's order. A row's cost per conversation is cost_usd / conversations. The kinds:
    - "ratio": the row has at least min_conversations, there is a baseline, and its cost per conversation is more
      than `above` times the baseline: the median cost per conversation of the previous `baseline_windows` rows
      that had at least min_conversations each (no such row: no baseline, no alert).
    - "burn": the spend per hour, cost_usd * 60 / rules["window_minutes"], is above usd_per_hour.
    - "rate": the row has at least min_requests and its error_rate is above `above`."""
    window = float(rules.get("window_minutes", 1))
    out = []
    for rule in rules["rules"]:
        fired = []
        for i, row in enumerate(rows):
            if rule["kind"] == "ratio":
                if row["conversations"] < rule["min_conversations"]:
                    continue
                prev = [r["cost_usd"] / r["conversations"] for r in rows[max(0, i - rule["baseline_windows"]):i]
                        if r["conversations"] >= rule["min_conversations"]]
                if prev and row["cost_usd"] / row["conversations"] > rule["above"] * statistics.median(prev):
                    fired.append(row["minute"])
            elif rule["kind"] == "burn":
                if row["cost_usd"] * 60 / window > rule["usd_per_hour"]:
                    fired.append(row["minute"])
            elif rule["kind"] == "rate":
                if row["requests"] >= rule["min_requests"] and row["error_rate"] > rule["above"]:
                    fired.append(row["minute"])
        out.append({"rule": rule["id"], "severity": rule.get("severity", "page"), "fired": fired})
    return out


# ================================================================================================ output
def summary(requests: list[dict[str, Any]]) -> dict[str, Any]:
    ok = [r["latency_s"] for r in requests if not r["error"]]
    convs = {r["conversation"] for r in requests}
    cost = sum(r["cost_usd"] for r in requests)
    return {"requests": len(requests), "errors": sum(r["error"] for r in requests),
            "error_rate": round(sum(r["error"] for r in requests) / max(1, len(requests)), 5),
            "p50_s": percentile(ok, 50), "p95_s": percentile(ok, 95), "conversations": len(convs),
            "cost_usd": round(cost, 6), "cost_per_1000_conversations": round(cost / max(1, len(convs)) * 1000, 4)}


def render_md(total: dict[str, Any], rows: list[dict[str, Any]], alerts: list[dict[str, Any]], source: str,
              prices: str) -> str:
    f = lambda v, d=2: "" if v is None else f"{v:.{d}f}"
    lines = [f"# Pravah Mitra cost dashboard ({source})", "",
             f"{total['requests']} requests in {total['conversations']} conversations; {total['errors']} errors "
             f"({total['error_rate']:.2%}); p50 {f(total['p50_s'])} s, p95 {f(total['p95_s'])} s; USD "
             f"{total['cost_usd']:.4f} at hosted prices (checked {prices}), **USD "
             f"{total['cost_per_1000_conversations']:.3f} per 1,000 conversations**.", "",
             "| Minute | Requests | Errors | p50 (s) | p95 (s) | Conversations | Cost (USD) | per 1,000 conv. |",
             "|---|---|---|---|---|---|---|---|"]
    lines += [f"| {r['minute']} | {r['requests']} | {r['errors']} | {f(r['p50_s'])} | {f(r['p95_s'])} | "
              f"{r['conversations']} | {r['cost_usd']:.4f} | {r['cost_per_1000_conversations']:.3f} |" for r in rows]
    lines += ["", "| Alert rule | Severity | Fired for minutes |", "|---|---|---|"]
    lines += [f"| {a['rule']} | {a['severity']} | {', '.join(map(str, a['fired'])) or 'none'} |" for a in alerts]
    return "\n".join(lines) + "\n"


def render_html(total: dict[str, Any], rows: list[dict[str, Any]], alerts: list[dict[str, Any]], source: str) -> str:
    """A static page: four bar charts as inline SVG, readable without scripts or network."""
    def bars(key: str, label: str, unit: str) -> str:
        vals = [r[key] or 0 for r in rows]
        top = max(vals) or 1
        w, h, n = 640, 120, max(1, len(vals))
        bw = w / n
        rects = "".join(f'<rect x="{i * bw:.1f}" y="{h - v / top * h:.1f}" width="{max(1, bw - 2):.1f}" '
                        f'height="{v / top * h:.1f}" fill="#6d28d9"><title>minute {rows[i]["minute"]}: {v}</title>'
                        f'</rect>' for i, v in enumerate(vals))
        return (f'<figure><figcaption>{label} (max {top:g} {unit})</figcaption><svg viewBox="0 0 {w} {h}" '
                f'role="img" aria-label="{label} per minute">{rects}</svg></figure>')
    fired = "".join(f"<li>{a['rule']}: {', '.join(map(str, a['fired'])) or 'none'}</li>" for a in alerts)
    return ("<!doctype html><html lang=\"en\"><meta charset=\"utf-8\"><title>Pravah Mitra cost dashboard</title>"
            "<style>body{font:15px system-ui;margin:24px;max-width:720px}svg{width:100%;height:120px;"
            "background:#f5f3ff}figure{margin:16px 0}</style>"
            f"<h1>Pravah Mitra cost dashboard</h1><p>{source}: {total['requests']} requests, "
            f"{total['errors']} errors, p95 {total['p95_s'] or 0:.2f} s, USD {total['cost_per_1000_conversations']:.3f} "
            "per 1,000 conversations at hosted prices.</p>"
            + bars("requests", "Requests per minute", "requests") + bars("p95_s", "p95 latency", "s")
            + bars("errors", "Errors per minute", "errors")
            + bars("cost_per_1000_conversations", "Cost per 1,000 conversations", "USD")
            + f"<h2>Alerts</h2><ul>{fired}</ul></html>\n")


def build(spans: list[dict[str, Any]], out: Path, source: str) -> dict[str, Any]:
    from llmkit import PriceTable
    from .cost import PriceBook
    from .router import Policy
    book = PriceBook(PriceTable.load(LABS / "m02-llmkit" / "prices.json"),
                     Policy.load(LAB / "router-policy.yaml").price_as)
    requests = requests_from_spans(spans, book)
    rules = load_rules()
    rows = minute_rows(requests, 60.0 * float(rules.get("window_minutes", 1)))
    alerts = evaluate_alerts(rows, rules)
    total = summary(requests)
    out.mkdir(parents=True, exist_ok=True)
    (out / "dashboard.md").write_text(render_md(total, rows, alerts, source, book.checked), encoding="utf-8")
    (out / "dashboard.html").write_text(render_html(total, rows, alerts, source), encoding="utf-8")
    doc = {"source": source, "spans": len(spans), "total": total, "minutes": rows, "alerts": alerts,
           "prices_checked": book.checked}
    (out / "dashboard.json").write_text(json.dumps(doc, indent=2) + "\n", encoding="utf-8")
    return doc


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="The cost dashboard and alert rules, from spans.")
    ap.add_argument("--spans", help="a spans.jsonl file written by the service (PRAVAH_SPANS_FILE)")
    ap.add_argument("--phoenix", help="read the spans from this Phoenix instead, e.g. http://127.0.0.1:6006")
    ap.add_argument("--project", default="pravah-lab13")
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    if args.phoenix:
        spans, source = load_spans_phoenix(args.phoenix, args.project), f"Phoenix project {args.project}"
        out = Path(args.out or LAB / "out" / "dashboard")
    else:
        path = Path(args.spans or LAB / "out" / "soak" / "spans.jsonl")
        spans, source = load_spans_file(path), path.name
        out = Path(args.out or path.parent)
    doc = build(spans, out, source)
    t = doc["total"]
    print(f"dashboard from {len(spans)} spans ({source}): {t['requests']} requests, {t['errors']} errors, "
          f"p50 {t['p50_s'] or 0:.2f} s, p95 {t['p95_s'] or 0:.2f} s, USD {t['cost_per_1000_conversations']:.3f} "
          f"per 1,000 conversations; alerts fired: "
          + (", ".join(a["rule"] for a in doc["alerts"] if a["fired"]) or "none"))
    print(f"wrote {out / 'dashboard.md'}, dashboard.html and dashboard.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
