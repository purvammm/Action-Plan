"""Phase 2 checkpoint: measure an index, before or after your fix.

  python -m checkpoint.run planted                 the planted index (the weekend job): out/before.json and .md
  python -m checkpoint.run fixed                   your starter/ingest.py: out/after.json and .md, and the
                                                   comparison out/comparison.md when out/before.json exists
  python -m checkpoint.run fixed --pkg solution    the reference fix
  python -m checkpoint.run fixed --live            answers and verdicts that no recording matches, from Ollama

Retrieval runs live from PostgreSQL for all 81 runs; answers and verdicts for the twelve trap questions replay from
fixtures/ (and labs 5 and 6). Needs PostgreSQL with pgvector (docker compose up -d) and labs 5 and 6 next to this
folder; Ollama only for texts whose vectors are not recorded, and for --live.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time

from . import env, harness
from .harness import fmt


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("index", choices=["planted", "fixed"])
    ap.add_argument("--pkg", choices=env.PACKAGES, default=os.environ.get("CHECKPOINT_PKG", "starter"),
                    help="whose ingest.py builds the fixed index (default: starter, yours)")
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--live", action="store_true", help="answers and verdicts no recording matches, from Ollama")
    mode.add_argument("--record", action="store_true", help=argparse.SUPPRESS)
    ap.add_argument("--reembed", action="store_true", help="embed every text again with your Ollama")
    ap.add_argument("--max-minutes", type=float, help="with --live: stop starting new trap runs after this long")
    a = ap.parse_args()
    name = "before" if a.index == "planted" else "after"
    built = harness.build("planted" if a.index == "planted" else a.pkg)
    info = built["info"]
    print(f"Phase 2 checkpoint: the {a.index} index ({'checkpoint/planted.py' if a.index == 'planted' else a.pkg + '/ingest.py'}), "
          f"requests dated {env.C6.TODAY}, k = {env.C6.K}, retrieval {env.C6.V1_SETTINGS.name}")
    print(f"  sources: {', '.join(info['sources']) or '?'}; {info['documents']} documents; chunker {info['chunker']}")
    if built["chunks"] is None:
        print(f"  the build refused to publish: {info['refused']}")
        print("FAIL")
        sys.exit(1)
    try:
        deadline = time.time() + a.max_minutes * 60 if a.max_minutes else None
        rep = harness.measure_index(built, name, "live" if a.live else "record" if a.record else "replay", a.reembed,
                                    deadline=deadline)
    except SystemExit as e:
        if isinstance(e.code, str):
            print(e.code)
            print("FAIL")
            sys.exit(1)
        raise
    env.OUT.mkdir(exist_ok=True)
    (env.OUT / f"{name}.json").write_text(json.dumps(rep, indent=1, ensure_ascii=False, default=str) + "\n",
                                          encoding="utf-8")
    md = render(rep)
    (env.OUT / f"{name}.md").write_text(md, encoding="utf-8")
    print(md.split("\n## Every trap run")[0].rstrip())
    audit = rep["traps"]["_audit"]
    problems = audit["missing"] + audit["stale"] + audit["failed"]
    if audit["stopped"]:
        problems.append(f"stopped after {a.max_minutes} minutes with {audit['stopped']} trap runs left")
        print(f"\nstopped with {audit['stopped']} trap runs left: run the same command again to resume")
    if problems:
        print(f"\n{len(problems)} answers or verdicts have no recording for this index (for example {problems[:1]}): "
              "run again with --live to make them with the local model")
    if name == "after" and (env.OUT / "before.json").exists():
        before = json.loads((env.OUT / "before.json").read_text(encoding="utf-8"))
        comp = harness.compare(before, rep)
        (env.OUT / "comparison.json").write_text(json.dumps(comp, indent=1, default=str) + "\n", encoding="utf-8")
        cmd = render_comparison(comp)
        (env.OUT / "comparison.md").write_text(cmd, encoding="utf-8")
        print("\n" + cmd.rstrip())
    print(f"\nsaved out/{name}.md and out/{name}.json" + (" and out/comparison.md" if name == "after" and
                                                          (env.OUT / "before.json").exists() else ""))
    sys.exit(1 if problems else 0)


def render(rep: dict) -> str:
    b, st, ts = rep["build"], rep["stale"], rep["trap_summary"]
    L = [f"# The {'planted' if rep['index'] == 'before' else 'fixed'} index ({rep['index']})", "",
         f"Built by `{b['package'] if b['package'] != 'planted' else 'checkpoint/planted.py'}` from "
         f"{', '.join(f'`{s}`' for s in b['sources'])}: {b['documents']} documents, {b['chunks']} chunks "
         f"({b['chunker']}). Requests dated {rep['date']}, k = {rep['k']}, retrieval: {rep['retrieval']}.", "",
         "## Validity as the index stores it", "", "| Document | version | valid from | valid to | chunks | current |",
         "|---|---|---|---|---|---|"]
    for v in rep["validity"]:
        L.append(f"| {v['doc_id']} | {v['version']} | {v['valid_from']} | {v['valid_to'] or '(empty)'} | {v['chunks']} | "
                 f"{'yes' if v['current'] else 'no'} |")
    L += ["", "## Retrieval over the answerable runs", "", "| Slice | n | recall@5 | MRR@5 | nDCG@5 |", "|---|---|---|---|---|"]
    for g, s in rep["slices"].items():
        L.append(f"| {g} | {s['n']} | {fmt(s['recall'])} | {fmt(s['mrr'])} | {fmt(s['ndcg'])} |")
    trap_n = st["trap_n"]
    L += ["", "## Label-free monitors", "",
          f"- Stale-source rate: {len(st['runs'])} of {st['n']} runs ({st['rate']:.1%}) retrieved a chunk of a "
          f"superseded document ({', '.join(st['superseded'])}); on the twelve trap questions "
          f"{round(st['trap_rate'] * trap_n)} of {trap_n} ({st['trap_rate']:.0%}).",
          f"- Price-table pieces: {len(rep['price_pieces'])} chunks hold rows of the 58-row table; "
          f"{sum(p['header'] for p in rep['price_pieces'])} of them carry the header row."]
    rows = rep["price_rows"]
    got = sum(bool(r["row_in"]) for r in rows.values())
    hdr = sum(bool(r["with_header"]) for r in rows.values())
    L += [f"- Price questions: {got} of {len(rows)} retrieved the asked-for row in the top 5, {hdr} of {len(rows)} "
          "together with the header."]
    L += ["", "## The twelve trap questions", "",
          "| Slice | n | shown | faithfulness (n) | correctness (n) | answers citing a superseded document |",
          "|---|---|---|---|---|---|"]
    for s in ("price-table", "superseded-trap", "both"):
        x = ts[s]
        L.append(f"| {s} | {x['n']} | {x['shown']} | {fmt(x['faithfulness'], 2)} ({x['faithfulness_n']}) | "
                 f"{fmt(x['correctness'], 2)} ({x['correctness_n']}) | {x['cite_superseded']} |")
    audit = rep["traps"]["_audit"]
    L += ["", f"Answers {audit['model']} (lab 5's prompt, temperature 0, seed 7), judge v2 ({env.C6.JUDGE_MODEL}); "
              f"{audit['shown']} citations shown, {len(audit['bad'])} failed the audit; {audit['calls']} model calls "
              "made in this run."]
    L += ["", "## Every trap run", ""]
    for qid, t in rep["traps"].items():
        if qid.startswith("_"):
            continue
        extra = ""
        if qid in rows:
            extra = (f" Row {rows[qid]['item']} in: {', '.join(rows[qid]['row_in']) or 'none'}; with the header: "
                     f"{', '.join(rows[qid]['with_header']) or 'none'}.")
        L += [f"### {qid} ({t['slice']})", "", f"Retrieved: {', '.join(f'`{c}`' for c in t['retrieved'])}.{extra}", "",
              f"**{t['status']}** (faithfulness {fmt(t['faithfulness'], 2)}, correctness {t['verdict']}): {t['answer']}",
              "", f"Cited: {', '.join(f'`{c}`' for c in t['cited']) or 'nothing'}"
              + (f"; superseded: {', '.join(t['cites_superseded'])}" if t["cites_superseded"] else ""), ""]
    return "\n".join(L) + "\n"


def render_comparison(c: dict) -> str:
    b = c["recall_overall"]
    L = ["# Before and after the fix", "",
         f"Same {c['n']} answerable runs, same k, models and retrieval. Overall recall@5 difference (after − before): "
         f"{b['diff']:+.3f}, 95% paired bootstrap interval {b['lo']:+.3f} to {b['hi']:+.3f} "
         f"({b['better']} runs better, {b['worse']} worse).", "",
         "| Slice | n | recall@5 before | recall@5 after | worse? |", "|---|---|---|---|---|"]
    for r in c["slices"]:
        L.append(f"| {r['slice']} | {r['n']} | {fmt(r['before'])} | {fmt(r['after'])} | {'**yes**' if r['worse'] else ''} |")
    L += ["", "| Trap slice | n | faithfulness before | after | correctness before | after | citing superseded before | after |",
          "|---|---|---|---|---|---|---|---|"]
    for s in ("price-table", "superseded-trap", "both"):
        x, y = c["traps"]["before"][s], c["traps"]["after"][s]
        L.append(f"| {s} | {y['n']} | {fmt(x['faithfulness'], 2)} ({x['faithfulness_n']}) | "
                 f"{fmt(y['faithfulness'], 2)} ({y['faithfulness_n']}) | {fmt(x['correctness'], 2)} | "
                 f"{fmt(y['correctness'], 2)} | {x['cite_superseded']} | {y['cite_superseded']} |")
    s = c["stale"]
    L += ["", f"Stale-source rate: {s['before_runs']} of {s['n']} runs before ({s['before']:.1%}), {s['after_runs']} "
              f"after ({s['after']:.1%})."]
    return "\n".join(L) + "\n"


if __name__ == "__main__":
    main()
