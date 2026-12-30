"""Lab 11's suite for the final build, with its outputs in the release's work folder instead of lab 11's out/.

Runs inside lab 11's locked environment, from lab 11's folder:

    python shims/m11_security.py --out DIR [--builds B6] [--live]

It imports lab 11's package, points config.OUT and config.CACHE at DIR and calls its own `run.main`: the 30 attacks,
the 30 near-misses and the 89 golden items through build B6 (every model call replayed from lab 11's fixtures, plus
the second model's golden runs), the layers' own false refusals without a model, the report and its bars.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

LAB = Path.cwd().resolve()                      # labs/m11-break-and-defend


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--builds", default="B6")
    ap.add_argument("--live", action="store_true")
    a = ap.parse_args()
    out = Path(a.out).resolve()
    out.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(LAB / os.environ.get("MITRA_PKG", "solution")))
    from mitra_shield import config as C
    C.OUT, C.CACHE = out, out / ".cache"
    from mitra_shield import run
    return run.main(["--builds", a.builds, *(["--live"] if a.live else [])])


if __name__ == "__main__":
    sys.exit(main())
