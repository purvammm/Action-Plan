#!/usr/bin/env bash
# M3 checkpoint verification (Linux, macOS, WSL 2). Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh            the reference solution, offline: contract tests and its own tests, then a replay of its
#                          recorded run on the 5 dev and the 10 test emails, graded by grade.py (a few seconds)
#   ./verify.sh --starter  yours: the contract tests and tests/test_mine.py, then your one test run is graded
#                          (out/starter-test.predictions.jsonl) and your changelog must hold measured results
#   ./verify.sh --live     after the tests, a hosted run on the 5 dev emails with LIVE_MODEL (its key in .env)
set -u
cd "$(dirname "$0")"
PKG=solution
LIVE=0
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) LIVE=1 ;;
    *) echo "unknown option $a (use --starter, --live)"; exit 2 ;;
  esac
done
if [ -f .env ]; then set -a; . ./.env; set +a; fi
LIVE_MODEL="${LIVE_MODEL:-gemini:gemini-3.5-flash-lite}"

command -v uv >/dev/null 2>&1 || { echo "FAIL: uv is not installed (see lab 2's set-up)"; exit 1; }
[ -d "$PKG/roadside" ] || { echo "FAIL: $PKG/roadside is missing; clone the course repository (downloads leave out solution/)"; exit 1; }
[ -d ../m02-llmkit/solution ] || { echo "FAIL: ../m02-llmkit/solution is missing; keep lab 2 next to this folder"; exit 1; }

echo "M3 checkpoint verification: tests on $PKG/ (offline, no model calls)"
if ! CHECKPOINT_PKG="$PKG" uv run --quiet python -m pytest -q tests "$PKG/tests"; then
  echo "FAIL ($PKG): fix the first failing test above; its name gives the task"
  exit 1
fi

evaluate() { PYTHONPATH=".:$PKG" uv run --quiet python -m roadside.evaluate --quiet --check --out out "$@"; }

if [ "$LIVE" = 1 ]; then
  echo "Hosted run on the 5 dev emails with $LIVE_MODEL (synthetic emails only)"
  if evaluate --split dev --model "$LIVE_MODEL"; then echo "PASS ($PKG, live)"; else echo "FAIL ($PKG, live)"; exit 1; fi
elif [ "$PKG" = starter ]; then
  PRED=out/starter-test.predictions.jsonl
  if [ ! -f "$PRED" ]; then
    echo "FAIL (starter): the tests pass; now run the test split once:"
    echo "  PYTHONPATH=.:starter uv run python -m roadside.evaluate --split test --record out/starter-answers.jsonl"
    exit 1
  fi
  echo "Your test run, graded once ($PRED)"
  uv run --quiet python grade.py "$PRED" --split test || { echo "FAIL (starter): grading failed"; exit 1; }
  if ! PYTHONPATH=".:starter" uv run --quiet python -c "import sys
from roadside.prompt import load
sys.exit(0 if any(isinstance(c, dict) and c.get('measured') for c in load().changelog) else 1)"; then
    echo "FAIL (starter): add a 'measured' entry with these results to the changelog in prompts/roadside/1.0.0.yaml"
    exit 1
  fi
  echo "PASS (starter)"
else
  for s in dev test; do
    echo "Replay of the reference's recorded run: $s split"
    evaluate --split "$s" --replay solution/fixtures/responses.jsonl || { echo "FAIL (solution)"; exit 1; }
  done
  echo "PASS (solution)"
fi
