#!/usr/bin/env bash
# Lab 15b verification (Linux, macOS, WSL 2). Offline: this lab calls no model. Ends with PASS or FAIL.
# Usage: ./verify.sh [--starter | --round] [--scores PATH] [--live]
#   ./verify.sh            the reference: score.py's tests, the solution passes the interviewer's tests, the shipped
#                          starter fails them without crashing, and the sample score file gives the illustrative
#                          scorecard in examples/ byte for byte (a few seconds)
#   ./verify.sh --starter  yours: score.py's tests, your coding round (core tests and your own tests) and your
#                          score file, scores/mine.toml (or --scores PATH), written to out/scorecard.md and .json
#   ./verify.sh --round    only your coding round's tests: run it at minute 23 of the round
#   --live                 accepted for the course's convention; nothing here calls a model
set -u
cd "$(dirname "$0")" || exit 1
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
export PYTHONDONTWRITEBYTECODE=1 PYTHONUTF8=1
uv run --quiet python verify.py "$@"
status=$?
if [ "$status" -gt 1 ]; then echo "FAIL (verify.py did not run to the end: exit $status)"; fi
exit "$status"
