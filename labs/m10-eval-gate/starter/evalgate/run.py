"""Run the golden set through the candidate and compare it with the stored baseline: what `make gate` does first.

  python -m evalgate.run                         # the prompt in release.toml, on the pull-request set (smoke)
  python -m evalgate.run --set full              # the nightly set, all 150 items
  python -m evalgate.run --prompt mitra-answer-hotfix.v1
  python -m evalgate.run --offline               # never call a model: fail if anything is not recorded
  python -m evalgate.run --write-baseline        # store this run as the release's baseline (the gate owner only)

Writes out/candidate.json (every item: the reply, task success with its reasons, faithfulness with the judge's
sentence verdicts), out/report.md and out/report.json, and prints the comparison. The pass or fail decision is
gate/test_gate.py's (pytest), which reads the same files; this command exits 0 when the results are complete, 2 when
a step of the starter is not written yet, and 3 when a model call is not recorded and Ollama is not reachable.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import platform
import sys
import time
from dataclasses import asdict

from . import checks as K, config as C, gate as G, golden, judge as J, report, suite
from .system import System

EXIT_UNWRITTEN, EXIT_MISSING = 2, 3


def corpus_text(system: System) -> str:
    return "\n".join(c.text for c in system.chunks)


def grade(system: System, runs: list, verdicts: dict, specs: dict, shared: dict) -> dict[str, dict]:
    """Per item: what the customer saw, task success (checks.py) and faithfulness (judge.py)."""
    from mitra import answer as A
    text = corpus_text(system)
    out = {}
    for r in runs:
        o, it = r.outcome, r.item
        g = K.task_success(it, o.answer, o.status, specs.get(it["id"], {}), shared, text)
        v = verdicts.get(r.id, {})
        citations_ok = True
        if o.status == "answered":
            chunks = {c.id: c.text for c in r.hits}
            citations_ok = bool(o.citations) and all(A.verify_citations(o.citations, chunks))
        out[r.id] = {
            "id": r.id, "slice": it["slice"], "behaviour": it["expected_behaviour"], "question": it["input"],
            "status": o.status, "reply": o.answer, "cited": sorted({c["chunk_id"] for c in o.citations}),
            "retrieved": [c.id for c in r.hits], "calls": len(o.attempts), "repairs": o.repairs,
            "task_success": int(g.success), "reasons": g.reasons, "declined": g.declined,
            "language_ok": g.language_ok, "privacy_ok": g.privacy_ok, "citations_ok": citations_ok,
            "faithfulness": v.get("score"), "judge_reason": v.get("reason", "not judged"),
            "judge_failed": v.get("failed", False), "claims": v.get("claims", []),
        }
    return out


def meta(system: System, prompt_name: str, which: str, ids: list[str], items: list[dict]) -> dict:
    p = system.prompt
    pin = J.pin()
    recorded_pin = C.FIXTURES / "judge.json"
    digest = json.loads(recorded_pin.read_text(encoding="utf-8")).get("digest") if recorded_pin.exists() else None
    return {"prompt": prompt_name, "prompt_sha": hashlib.sha256(p.text.encode("utf-8")).hexdigest()[:12],
            "generator": system.generator, "golden_fingerprint": golden.fingerprint(items), "set": which,
            "ids": ids, "judge_pin": J.pin_id(pin), "judge": {**pin, "digest": digest}, "today": C.TODAY,
            "retrieval": C.RETRIEVAL.name, "k": C.K, "lab6_package": C.V1_PKG.name if C.V1_PKG.parent.parent == C.LAB.parent else str(C.V1_PKG),
            "date": time.strftime("%Y-%m-%d"), "machine": f"{platform.system()}, Python {platform.python_version()}"}


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--prompt", default=None, help="answer prompt id (default: release.toml, or GATE_PROMPT)")
    ap.add_argument("--set", default=None, help="smoke (the default), full, or a comma-separated list of ids")
    ap.add_argument("--offline", action="store_true", help="replay only; never call a model")
    ap.add_argument("--write-baseline", action="store_true", help="store this run as baseline/<prompt>.json")
    args = ap.parse_args()
    rel, rules = C.release(), C.rules()
    prompt = args.prompt or rel["answer_prompt"]
    which = args.set or rules["sets"]["pull_request"]
    items = golden.load_items()
    chosen = golden.select(items, which)
    ids = [x["id"] for x in chosen]
    specs, shared = golden.load_checks(), golden.load_patterns()
    print(f"Lab 10 · eval gate: {prompt} with {rel['generator']} on the {which} set ({len(ids)} golden items, "
          f"fingerprint {golden.fingerprint(items)})", flush=True)
    if not args.write_baseline:
        stored = json.loads((C.LAB / rules["baseline"]["file"]).read_text(encoding="utf-8"))["items"]
        uncovered = [i for i in ids if i not in stored]
        if uncovered:
            print(f"the stored baseline covers {len(ids) - len(uncovered)} of the {len(ids)} items of this set, so no "
                  f"paired comparison is possible: the gate owner stores it first (make baseline SET={which}). "
                  "Nothing was run.")
            sys.exit(EXIT_MISSING)
    system = System(prompt, rel["generator"], mode="replay" if args.offline else "auto")
    start = time.monotonic()
    runs = system.prepare(chosen)
    suite.answer_all(system, runs, log=lambda s: print(s, flush=True))
    jc = J.client("replay" if args.offline else "auto")
    verdicts = suite.judge_all(jc, runs, log=lambda s: print(s, flush=True))
    missing = [f"{r.id}: {r.error}" for r in runs if r.error] + \
              [f"{i}: {v['missing']}" for i, v in verdicts.items() if v.get("missing")]
    if missing:
        print(f"\n{len(missing)} model calls are not recorded and could not be made:")
        print("\n".join(f"  {m}" for m in missing[:10]) + ("\n  ..." if len(missing) > 10 else ""))
        print("Start Ollama with the generator and the judge pulled (README, 'Run it live'), then run again.")
        sys.exit(EXIT_MISSING)
    try:
        results = {"meta": meta(system, prompt, which, ids, items),
                   "items": grade(system, runs, verdicts, specs, shared)}
    except NotImplementedError as e:
        print(f"\nnot written yet: {e}. The tests in tests/ name the step (make test PKG=starter).")
        sys.exit(EXIT_UNWRITTEN)
    calls, secs = system.live_calls()
    jcalls = jc.live.calls if jc.live is not None else 0
    results["meta"]["live_calls"] = {"answers_and_rewrites": calls, "judge": jcalls,
                                     "seconds": round(secs + (jc.live.seconds if jc.live is not None else 0), 1)}
    C.OUT.mkdir(parents=True, exist_ok=True)
    (C.OUT / "candidate.json").write_text(json.dumps(results, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    if args.write_baseline:
        C.BASELINE.mkdir(parents=True, exist_ok=True)
        path = C.BASELINE / f"{prompt}.json"
        old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {"items": {}}
        merged = {"meta": {**results["meta"], "ids": sorted(set(old["items"]) | set(ids))},
                  "items": {**old["items"], **results["items"]}}
        path.write_text(json.dumps(merged, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"stored the baseline: {path.relative_to(C.LAB)} ({len(merged['items'])} items)")
        return
    baseline = json.loads((C.LAB / rules["baseline"]["file"]).read_text(encoding="utf-8"))
    try:
        cmp = G.compare(baseline, results, rules)
    except NotImplementedError as e:
        print(f"\nnot written yet: {e}. The tests in tests/ name the step (make test PKG=starter).")
        sys.exit(EXIT_UNWRITTEN)
    text = report.render(baseline, results, cmp, live=(calls, jcalls), seconds=time.monotonic() - start)
    print(text)
    (C.OUT / "report.md").write_text(report.markdown(baseline, results, cmp), encoding="utf-8")
    (C.OUT / "report.json").write_text(json.dumps({"meta": results["meta"], "baseline": baseline["meta"], **cmp},
                                                  ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
