"""The Phase 4 checkpoint's cost gate on the frozen prompt, as JSON.

Runs inside the checkpoint's locked environment, from its folder, after `python -m checkpoint.evidence --pkg
solution` has written evidence.json to CHECKPOINT_OUT (the runner sets that variable for both, so nothing is written
to the checkpoint's own out/):

    python shims/ckpt_cost.py --pkg solution --out DIR

It calls the checkpoint's own `costgate.run`, which profiles v12 (production, the baseline), v13 (the incident) and
the package's v14 and applies the package's gate.py to v13 and v14, and stores the results and the profiles.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path.cwd().resolve()))   # labs/m12-checkpoint, which holds the checkpoint package


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pkg", default="solution")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    from checkpoint import costgate
    lines: list[str] = []

    def log(s: str) -> None:
        lines.append(s)
        print(s)

    res = costgate.run(a.pkg, log=log)
    prof = costgate.profiles(a.pkg)
    good = res["v13"] is not None and not res["v13"]["passed"] and res["v14"] is not None and res["v14"]["passed"]
    doc = {"package": a.pkg, "results": res, "profiles": prof, "lines": lines, "stops_v13_passes_v14": good}
    (out / "costgate.json").write_text(json.dumps(doc, indent=1, ensure_ascii=False, default=str) + "\n",
                                       encoding="utf-8")
    print("The gate stops v13 and lets v14 through." if good else "The gate does not stop v13 and pass v14.")
    return 0 if good else 1


if __name__ == "__main__":
    sys.exit(main())
