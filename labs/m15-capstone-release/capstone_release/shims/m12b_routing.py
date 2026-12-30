"""Lab 12b's routing report, recomputed from its fixtures, as JSON and Markdown in the release's work folder.

Runs inside lab 12b's locked environment, from its folder, with M12B_OUT pointing at the work folder (lab 12b's own
setting for its outputs):

    python shims/m12b_routing.py --out DIR

It calls lab 12b's `report.collect()` (serving percentiles at 1, 4 and 16 users; quality, latency percentiles and
cost per 1,000 conversations for each routing policy; the price table's date) and its `report.markdown()`.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

LAB = Path.cwd().resolve()                      # labs/m12-serve-route


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(LAB / "solution"))
    from pravah_serve import report
    res = report.collect()
    (out / "routing.json").write_text(json.dumps(res, indent=1, ensure_ascii=False, default=str) + "\n",
                                      encoding="utf-8")
    (out / "report.md").write_text(report.markdown(res), encoding="utf-8")
    print(report.text(res))
    return 0


if __name__ == "__main__":
    sys.exit(main())
