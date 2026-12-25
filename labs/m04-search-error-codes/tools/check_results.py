"""Check Lab 4's outputs in out/: the shape of both tables, the plans behind them, the recall target and the plot.
Prints the problems it finds and ends with PASS or FAIL. verify.sh and verify.ps1 run it after search_bench.py.

  uv run python tools/check_results.py
"""
from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "out"
EF = (10, 20, 40)
TARGET = 0.95            # HNSW recall@10 at the highest ef must reach 0.95 of exact search's recall
ROWS = {                 # (engine, search, setting) -> the step that produces the row
    ("NumPy", "exact", "-"): 1,
    ("pgvector", "exact", "-"): 3,
    **{("pgvector", "HNSW", f"ef_search={e}"): 3 for e in EF},
    ("Qdrant", "exact", "-"): 4,
    **{("Qdrant", "HNSW", f"hnsw_ef={e}"): 4 for e in EF},
    ("Qdrant", "HNSW over REST", f"hnsw_ef={EF[-1]}"): 4,
}
SLICES = {"en": 40, "en-short": 40, "hi": 40, "hinglish": 40, "questions": 68}
MIN_SAMPLES = 240


def number(value: str) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def read(name: str, problems: list[str]) -> list[dict]:
    path = OUT / name
    if not path.exists():
        problems.append(f"out/{name} is missing: search_bench.py did not get far enough to write it")
        return []
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def check_recall_table(problems: list[str]) -> dict:
    rows = {(r["engine"], r["search"], r["setting"]): r for r in read("recall_latency.csv", problems)}
    if not rows and (OUT / "recall_latency.csv").exists():
        problems.append("out/recall_latency.csv has no rows yet: finish steps 1 to 4")
        return {}
    for key, step in ROWS.items():
        if key not in rows:
            problems.append(f"missing row {' '.join(key)} (step {step})")
    for key in rows:
        if key not in ROWS:
            problems.append(f"unexpected row {' '.join(key)}")
    recall = {}
    unindexed: dict[tuple[str, str], list[str]] = {}
    for key, r in rows.items():
        name = " ".join(key)
        rec, p50, p95, n = number(r["recall_at_10"]), number(r["p50_ms"]), number(r["p95_ms"]), number(r["samples"])
        if rec is None or not 0 <= rec <= 1:
            problems.append(f"{name}: recall@10 is {r['recall_at_10']!r}, not a number from 0 to 1 (steps 1 and 2)")
        else:
            recall[key] = rec
        if p50 is None or p95 is None or p50 <= 0 or p95 < p50:
            problems.append(f"{name}: latencies p50={r['p50_ms']} p95={r['p95_ms']} must be positive with p95 >= p50")
        if n is None or n < MIN_SAMPLES:
            problems.append(f"{name}: {r['samples']} timed queries, at least {MIN_SAMPLES} expected")
        plan = r["plan"]
        if key == ("pgvector", "exact", "-") and "Seq Scan" not in plan:
            problems.append(f"{name}: expected a sequential scan, the plan was {plan!r}")
        if key[:2] == ("pgvector", "HNSW") and not ("Index Scan using" in plan and "[hnsw]" in plan):
            unindexed.setdefault(("pgvector", plan), []).append(key[2])
        if key[0] == "Qdrant" and key[1].startswith("HNSW") and not plan.startswith("HNSW graph"):
            unindexed.setdefault(("Qdrant", plan), []).append(f"{key[1]} {key[2]}")
    for (engine, plan), settings in unindexed.items():
        if engine == "pgvector":
            problems.append(f"pgvector HNSW ({', '.join(settings)}): no HNSW index was used, the plan was {plan!r}. "
                            "Build the index USING hnsw with the operator class for <=>, and ORDER BY the distance "
                            "operator itself, ascending, with LIMIT (step 3)")
        else:
            problems.append(f"Qdrant ({', '.join(settings)}): no HNSW graph was searched ({plan}). Lower "
                            "indexing_threshold and full_scan_threshold below the collection's vector data (step 4)")
    truth = recall.get(("NumPy", "exact", "-"))
    if truth is not None and truth != 1.0:
        problems.append(f"NumPy exact search must have recall 1.000 against itself, not {truth:.3f} (step 2)")
    for key in (("pgvector", "exact", "-"), ("Qdrant", "exact", "-")):
        if key in recall and recall[key] < 0.99:
            problems.append(f"{' '.join(key)}: recall {recall[key]:.3f}; an exact search must agree with NumPy. "
                            "Check that the stored vectors and the distance are cosine")
    best = {}
    for engine, setting in (("pgvector", f"ef_search={EF[-1]}"), ("Qdrant", f"hnsw_ef={EF[-1]}")):
        key = (engine, "HNSW", setting)
        if key in recall and truth is not None:
            best[engine] = recall[key]
            if recall[key] < TARGET * truth:
                problems.append(f"{engine} HNSW at {setting}: recall@10 {recall[key]:.3f} is below "
                                f"{TARGET} x exact search ({TARGET * truth:.3f})")
    return best


def check_lookup_table(problems: list[str]) -> None:
    rows = {r["slice"]: r for r in read("code_lookups.csv", problems)}
    empty: dict[str, list[str]] = {}
    for name, n in SLICES.items():
        r = rows.get(name)
        if r is None:
            if (OUT / "code_lookups.csv").exists():
                problems.append(f"code_lookups.csv: missing slice {name}")
            continue
        if number(r["queries"]) != n:
            problems.append(f"code_lookups.csv: slice {name} has {r['queries']} queries, {n} expected")
        values = {}
        for col in ("vectors_hit1", "vectors_hit10", "bm25_hit1", "bm25_hit10"):
            v = number(r[col])
            if v is None or not 0 <= v <= 1:
                empty.setdefault(col.split("_")[0], []).append(name)
            values[col] = v
        for engine in ("vectors", "bm25"):
            at1, at10 = values[f"{engine}_hit1"], values[f"{engine}_hit10"]
            if at1 is not None and at10 is not None and at10 < at1:
                problems.append(f"code_lookups.csv: {name} {engine} hit@10 {at10} is below hit@1 {at1}")
    for engine, step in (("vectors", 1), ("bm25", 5)):
        if engine in empty:
            slices = sorted(set(empty[engine]), key=list(SLICES).index)
            problems.append(f"code_lookups.csv: no {engine} hit@1 and hit@10 for {', '.join(slices)} (step {step})")


def check_plot(problems: list[str]) -> int:
    path = OUT / "recall_latency.png"
    if not path.exists():
        problems.append("out/recall_latency.png is missing")
        return 0
    data = path.read_bytes()
    if not data.startswith(b"\x89PNG\r\n\x1a\n") or len(data) < 10_000:
        problems.append(f"out/recall_latency.png is not a complete PNG plot ({len(data)} bytes)")
    return len(data)


def check_self_checks(problems: list[str]) -> None:
    path = OUT / "checks.json"
    if not path.exists():
        problems.append("out/checks.json is missing: search_bench.py did not get far enough to write it")
        return
    problems.extend(json.loads(path.read_text(encoding="utf-8")).get("self_check_failures", []))


def main() -> int:
    problems: list[str] = []
    check_self_checks(problems)
    best = check_recall_table(problems)
    check_lookup_table(problems)
    size = check_plot(problems)
    if problems:
        print("check:")
        for p in problems:
            print(f" - {p}")
        print(f"FAIL ({len(problems)} problem{'s' if len(problems) > 1 else ''})")
        return 1
    print(f"check: {len(ROWS)} result rows and {len(SLICES)} lookup slices; plans used the HNSW index and graph; "
          f"plot {size // 1024} KB")
    print(f"check: HNSW recall@10 at ef {EF[-1]}: " + ", ".join(f"{e} {r:.3f}" for e, r in best.items())
          + f" (target {TARGET:.3f} of exact search)")
    print("PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
