"""Lab 10's gate as `make gate` runs it, with its outputs in the release's work folder instead of lab 10's out/.

Runs inside lab 10's locked environment (uv run --project ../m10-eval-gate --locked), from lab 10's folder:

    python shims/m10_gate.py --out DIR [--prompt mitra-answer-hotfix.v1]   # evalgate.run, then pytest gate/
    python shims/m10_gate.py --out DIR --calibrate                         # the judge's and checks' agreement

Nothing of lab 10 is copied: its package is imported and only config.OUT and config.CACHE are pointed at DIR, so the
same run, the same rules (gate/test_gate.py) and the same JUnit report come out, and two releases can run at once.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys
from pathlib import Path

LAB = Path.cwd().resolve()                      # labs/m10-eval-gate (the runner starts us there)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--prompt", default=None)
    ap.add_argument("--set", default="smoke")
    ap.add_argument("--live", action="store_true", help="let unrecorded calls go to Ollama (default: replay only)")
    ap.add_argument("--calibrate", action="store_true")
    a = ap.parse_args()
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    pkg = os.environ.get("GATE_PKG", "solution")
    sys.path.insert(0, str(LAB / pkg))
    from evalgate import config as C
    C.OUT, C.CACHE = out, out / ".cache"
    if a.calibrate:
        return calibrate(out)
    from evalgate import run
    sys.argv = ["evalgate.run", "--set", a.set, *(["--prompt", a.prompt] if a.prompt else []),
                *([] if a.live else ["--offline"])]
    try:
        run.main()
        run_exit = 0
    except SystemExit as e:
        run_exit = e.code if isinstance(e.code, int) else 1
    pytest_exit = None
    if run_exit == 0:
        import pytest
        os.environ["GATE_PKG"] = pkg
        pytest_exit = int(pytest.main([str(LAB / "gate"), "-q", "--tb=no", "-rf", "-p", "no:cacheprovider",
                                       f"--junitxml={out / 'eval-report.xml'}"]))
    (out / "exit.json").write_text(json.dumps({"run_exit": run_exit, "pytest_exit": pytest_exit}) + "\n")
    print(f"gate exit: run {run_exit}, rules {pytest_exit}")
    return 0 if run_exit == 0 and pytest_exit == 0 else 2


def clean(d: dict) -> dict:
    return {k: (None if isinstance(v, float) and math.isnan(v) else v) for k, v in d.items()}


def calibrate(out: Path) -> int:
    """The agreement of the gate's two graders with the shipped labels (and yours, when complete), as JSON."""
    from evalgate import calibrate as K, stats
    shipped, mine = K.jsonl(K.SHIPPED), K.jsonl(K.MINE)
    graded = K.verdicts_for(shipped)

    def agree(labels: list[dict], key: str) -> dict:
        return clean(stats.agreement([bool(x[key]) for x in labels],
                                     [graded[(x["prompt"], x["id"])][key] for x in labels]))

    res = {"shipped": {"n": len(shipped), "labelled_by": shipped[0].get("labelled_by") if shipped else None,
                       "judge": agree(shipped, "faithful"), "checks": agree(shipped, "success")}}
    if mine and len(mine) == len(shipped) and all("faithful" in x and "success" in x for x in mine):
        by_item = {x["item"]: x for x in mine}
        yours = [{**s, "faithful": by_item[s["item"]]["faithful"], "success": by_item[s["item"]]["success"]}
                 for s in shipped]
        res["mine"] = {"n": len(yours), "labelled_by": "you", "judge": agree(yours, "faithful"),
                       "checks": agree(yours, "success")}
    (out / "calibration.json").write_text(json.dumps(res, indent=1) + "\n", encoding="utf-8")
    for who, r in res.items():
        print(f"calibration ({who}, {r['n']} labels): judge kappa {r['judge']['kappa']:.2f}, agreement "
              f"{r['judge']['agreement']:.0%}; checks kappa {r['checks']['kappa']:.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
