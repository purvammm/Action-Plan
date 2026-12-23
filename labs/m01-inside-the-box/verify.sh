#!/usr/bin/env bash
# Lab 1 verification: runs the solution (or your starter with --starter), then checks the outputs.
# Usage: ./verify.sh [--starter]
set -u
cd "$(dirname "$0")"
TARGET=solution/inside_the_box.py
[ "${1:-}" = "--starter" ] && TARGET=starter/inside_the_box.py
rm -rf out
if ! uv run --quiet python "$TARGET" --out out; then echo "FAIL: the script did not run (see the error above)"; exit 1; fi
uv run --quiet python - <<'PY'
import csv, sys
from pathlib import Path
out = Path("out")
problems = []
for name in ("token_counts.csv", "top10.csv", "sweep.csv", "token_counts.png", "sweep.png"):
    if not (out / name).exists():
        problems.append(f"missing out/{name}")
if not problems:
    got = list(csv.DictReader(open(out / "token_counts.csv", encoding="utf-8")))
    want = list(csv.DictReader(open("fixtures/token_counts.expected.csv", encoding="utf-8")))
    for g, w in zip(got, want):
        for k in ("form", "words", "o200k_base", "qwen3.5"):
            if str(g[k]) != str(w[k]):
                problems.append(f"{w['form']}: {k} = {g[k]}, expected {w[k]}")
    top = list(csv.DictReader(open(out / "top10.csv", encoding="utf-8")))
    probs = [float(r["probability"]) for r in top]
    if len(top) != 10 or probs != sorted(probs, reverse=True):
        problems.append("top10.csv must hold 10 rows sorted by probability")
    sw = list(csv.DictReader(open(out / "sweep.csv", encoding="utf-8")))
    if len(sw) != 12:
        problems.append("sweep.csv must hold 12 rows (4 temperatures x 3 top-p values)")
if problems:
    print("FAIL"); [print(" -", p) for p in problems]; sys.exit(1)
print("PASS")
PY
