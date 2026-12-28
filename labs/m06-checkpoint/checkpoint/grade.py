"""Grade the Phase 2 checkpoint against its success criteria (src/content/m06/module.yaml, `checkpoint`).

  python -m checkpoint.grade                  your starter/ (after `run planted` and `run fixed`)
  python -m checkpoint.grade --pkg solution   the reference fix

Reads out/before.json and out/after.json, calls your ingest.py's validate() on the planted sources and on a source
list without warranty v2, checks your monitor.py on both runs, measures the healthy index (lab 5's chunks with lab
6's retrieval) for the recall comparison and reads your INCIDENT.md. Ends with PASS or FAIL; the incident note's
quality beyond these checks is self-checked against the model answer in the course app.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

from . import env, harness
from mitra_v1 import stats  # noqa: E402
from mitra import corpus  # noqa: E402

SENTENCE = re.compile(r"[^.!?]*[.!?](?=\s|$)")


def check(results: list, name: str, ok: bool, evidence: str) -> None:
    results.append((name, ok, evidence))


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", choices=env.PACKAGES, default=os.environ.get("CHECKPOINT_PKG", "starter"))
    a = ap.parse_args()
    paths = {n: env.OUT / f"{n}.json" for n in ("before", "after")}
    missing = [f"out/{p.name}" for p in paths.values() if not p.exists()]
    if missing:
        print(f"{' and '.join(missing)} missing: run `python -m checkpoint.run planted` and "
              f"`python -m checkpoint.run fixed --pkg {a.pkg}` first")
        print("FAIL")
        sys.exit(1)
    before, after = (json.loads(p.read_text(encoding="utf-8")) for p in paths.values())
    res: list = []
    trap = harness.trap_ids()

    # 1. the same questions, k and models on both sides, with N for every number
    same = (set(before["per_run"]) == set(after["per_run"]) and before["k"] == after["k"]
            and before["retrieval"] == after["retrieval"] and after["build"]["package"] == a.pkg
            and before["build"]["package"] == "planted")
    comp = harness.compare(before, after)
    b = comp["recall_overall"]
    check(res, "1. before and after on the same runs, k and models", same,
          f"{comp['n']} answerable runs, k = {after['k']}, {after['retrieval']}; recall@5 "
          f"{before['slices']['all']['recall']:.3f} -> {after['slices']['all']['recall']:.3f} "
          f"({b['diff']:+.3f}, 95% interval {b['lo']:+.3f} to {b['hi']:+.3f}); price-table "
          f"{harness.fmt(before['slices']['slice price-table']['recall'])} -> "
          f"{harness.fmt(after['slices']['slice price-table']['recall'])} (n 6), superseded-trap "
          f"{harness.fmt(before['slices']['slice superseded-trap']['recall'])} -> "
          f"{harness.fmt(after['slices']['slice superseded-trap']['recall'])} (n 6)")

    # 2. the price table keeps its header, and the price questions retrieve their row with it
    pieces = after["price_pieces"]
    rows = after["price_rows"]
    ok = bool(pieces) and all(p["header"] for p in pieces) and all(r["with_header"] for r in rows.values())
    check(res, "2. every price-table piece carries its header; price questions retrieve it", ok,
          f"{sum(p['header'] for p in pieces)} of {len(pieces)} pieces with the header; "
          f"{sum(bool(r['with_header']) for r in rows.values())} of {len(rows)} price questions got their row with "
          f"it (before: {sum(bool(r['with_header']) for r in before['price_rows'].values())} of 6)")

    # 3. no superseded-trap answer cites warranty-v1, and the stale-source rate is 0
    t = {k: v for k, v in after["traps"].items() if not k.startswith("_")}
    cites = [k for k, v in t.items() if v["slice"] == "superseded-trap" and v["cites_superseded"]]
    shown = sum(v["status"] == "answered" for k, v in t.items() if v["slice"] == "superseded-trap")
    ok = not cites and after["stale"]["rate"] == 0 and not after["traps"]["_audit"]["missing"]
    check(res, "3. no superseded-trap answer cites warranty-v1; stale-source rate 0", ok,
          f"{len(cites)} of {shown} shown superseded-trap answers cite a superseded document; stale-source rate "
          f"{after['stale']['rate']:.1%} of {after['stale']['n']} runs (before {before['stale']['rate']:.1%}); "
          f"{len(after['traps']['_audit']['missing'])} answers or verdicts unrecorded")

    # 4. correctness on the superseded traps improves; faithfulness reported beside it
    s0, s1 = before["trap_summary"]["superseded-trap"], after["trap_summary"]["superseded-trap"]
    ok = s0["correctness"] is not None and s1["correctness"] is not None and s1["correctness"] > s0["correctness"]
    check(res, "4. superseded-trap correctness improves (faithfulness beside it)", ok,
          f"correctness {harness.fmt(s0['correctness'], 2)} -> {harness.fmt(s1['correctness'], 2)} (n {s1['n']}); "
          f"faithfulness {harness.fmt(s0['faithfulness'], 2)} ({s0['faithfulness_n']}) -> "
          f"{harness.fmt(s1['faithfulness'], 2)} ({s1['faithfulness_n']})")

    # 5. the build refuses a superseded document that would be current, and a missing expected document
    ingest = harness.load_ingest(a.pkg)
    verdicts = {}
    for name, docs in (("archive merged in", ingest.load_documents([env.DATA / "docs", env.ARCHIVE])),
                       ("warranty-v2 missing", [d for d in ingest.load_documents() if d.doc_id != "warranty-v2"]),
                       ("the published documents", ingest.load_documents())):
        try:
            ingest.validate(docs)
            verdicts[name] = "accepted"
        except ValueError as e:
            verdicts[name] = f"refused ({str(e)[:90]})"
    ok = verdicts["archive merged in"].startswith("refused") and verdicts["warranty-v2 missing"].startswith(
        "refused") and verdicts["the published documents"] == "accepted" and (env.LAB / "tests" / "test_build.py").exists()
    check(res, "5. the build fails on a superseded-but-current or missing document (tests/test_build.py)", ok,
          "; ".join(f"{k}: {v}" for k, v in verdicts.items()))

    # 6. overall recall@5 against the healthy index, and no slice worse than before
    healthy = harness.measure_index({"chunks": corpus.build_chunks(corpus.load_documents()), "chunker": "sections-v1",
                                     "info": {"package": "lab 5"}}, "healthy", answers=False)
    keys = sorted(healthy["per_run"])
    h = stats.paired_bootstrap([healthy["per_run"][k]["recall"] for k in keys],
                               [after["per_run"][k]["recall"] for k in keys])
    worse = [f"{r['slice']} {r['before']:.3f} -> {r['after']:.3f} (n {r['n']})" for r in comp["slices"] if r["worse"]]
    check(res, "6. overall recall@5 within its interval of the healthy index", h["hi"] >= 0,
          f"after {after['slices']['all']['recall']:.3f} against the healthy index's "
          f"{healthy['slices']['all']['recall']:.3f}: difference {h['diff']:+.3f}, 95% interval {h['lo']:+.3f} to "
          f"{h['hi']:+.3f}; slices worse than before: {'; '.join(worse) or 'none'}")

    # 7. the stale-source monitor and the canaries
    mon = harness.load_module(a.pkg, "monitor")
    superseded = set(harness.registry())
    try:
        flagged = mon.stale_sources(before["retrieved"], superseded)
        ok = set(flagged) == set(before["stale"]["runs"]) and mon.stale_source_rate(after["retrieved"], superseded) == 0 \
            and set(mon.CANARIES) == set(trap)
        ev = (f"flags {len(flagged)} of {len(before['retrieved'])} runs before (expected "
              f"{len(before['stale']['runs'])}), rate after {mon.stale_source_rate(after['retrieved'], superseded):.1%}; "
              f"{len(set(mon.CANARIES) & set(trap))} of 12 trap questions are canaries")
    except NotImplementedError as e:
        ok, ev = False, f"not written yet ({e})"
    check(res, "7. the stale-source monitor and the twelve canaries", ok, ev)

    # 8. the incident note: about five sentences, both root causes with chunk ids from the before run
    note = env.LAB / a.pkg / "INCIDENT.md"
    text = note.read_text(encoding="utf-8") if note.exists() else ""
    body = re.sub(r"(?m)^#.*$", "", re.sub(r"<!--.*?-->", "", text, flags=re.S)).strip()
    n = len(SENTENCE.findall(body))
    seen = {c for ids in before["retrieved"].values() for c in ids}
    price = sorted(c for c in set(re.findall(r"price-list-2026#[\w/-]+", body)) if c in seen)
    stale = sorted(c for c in set(re.findall(r"warranty-v1#[\w/-]+", body)) if c in seen)
    ok = 4 <= n <= 7 and price and stale and re.search(r"\b(test|monitor|canar)", body, re.I)
    check(res, "8. the incident note names both root causes with chunk ids and a prevention", bool(ok),
          f"{n} sentences; price-table chunk ids from the before run: {', '.join(price) or 'none'}; warranty-v1 "
          f"chunk ids: {', '.join(stale) or 'none'}")

    print(f"Phase 2 checkpoint: grading {a.pkg}/ against out/before.json and out/after.json")
    for name, ok, ev in res:
        print(f"  {'pass' if ok else 'FAIL'}  {name}\n        {ev}")
    passed = sum(ok for _, ok, _ in res)
    print(f"\n{passed} of {len(res)} criteria met")
    print("PASS" if passed == len(res) else "FAIL")
    sys.exit(0 if passed == len(res) else 1)


if __name__ == "__main__":
    main()
