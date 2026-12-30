"""Run a package's cost gate (<pkg>/gate.py) on a prompt change, as CI would on every pull request.

    python -m checkpoint.costgate                    solution/'s gate: v13 (must fail) and solution/'s v14
    python -m checkpoint.costgate --pkg starter      your gate on v13 and on your v14

The baseline is v12 as it ran in production (metrics-hourly.jsonl). A candidate is profiled by the replay of
recorded chat inputs (prefix hashes, cache reads, its prompt's length) and, for output tokens, by the evidence run's
measured v14/v13 ratio when out/evidence.json has one, else v12's recorded length (said in the output). v13 itself
is profiled from production, which is the change the gate should have stopped on 8 January.
"""
from __future__ import annotations

import argparse
import json
import sys

from . import data, env, replay


def profiles(pkg: str) -> dict[str, dict]:
    inputs = replay.load_inputs()
    _, text, cap = replay.candidate_prompt(pkg)
    ratio = None
    ev = env.OUT / "evidence.json"
    if ev.exists():
        e = json.loads(ev.read_text(encoding="utf-8"))
        if e.get("package") == pkg and e.get("paired"):
            ratio = e["paired"].get("final_output_ratio")
    v13_out = replay.recorded_profile()["v13"]["output"]
    return {"v12": replay.profile("v12", data.prompt(12), None, measured="v12", inputs=inputs),
            "v13": replay.profile("v13", data.prompt(13), None, measured="v13", inputs=inputs),
            "v14": replay.profile(f"v14 ({pkg})", text, cap, v13_out * ratio if ratio else None, inputs=inputs)
            if text else None}


def run(pkg: str, log=print) -> dict:
    gate = env.load_module(env.package_dir(pkg) / "gate.py", f"m12_{pkg}_gate")
    prof = profiles(pkg)
    out = {}
    for name in ("v13", "v14"):
        cand = prof[name]
        if cand is None:
            out[name] = None
            continue
        results = gate.decide(prof["v12"], cand)
        out[name] = {"passed": gate.passed(results), "results": results, "basis": cand["basis"]}
        log(f"{cand['name']} against v12 ({cand['basis']}): {'PASS' if out[name]['passed'] else 'FAIL'}")
        for r in results:
            log(f"  {'ok  ' if r['ok'] else 'FAIL'} {r['rule']}: {r['detail']}")
    return out


def main(argv: list[str] | None = None) -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--pkg", choices=env.PACKAGES, default="solution")
    a = ap.parse_args(argv)
    out = run(a.pkg)
    good = out["v13"] is not None and not out["v13"]["passed"] and out["v14"] is not None and out["v14"]["passed"]
    print("The gate stops v13 and lets v14 through." if good else "The gate does not yet stop v13 and pass v14.")
    return 0 if good else 1


if __name__ == "__main__":
    sys.exit(main())
