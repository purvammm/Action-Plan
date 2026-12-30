#!/usr/bin/env bash
# Lab 10 verification (Linux, macOS, WSL 2): the offline tests, then the gate exactly as CI runs it, three times: on
# the release's prompt, which must pass; on mitra-answer.v2, the prompt lab 13's service ships, as a pull request that
# names it in release.toml would run it (its verdict is reported, pass or fail); and on the rush hotfix, which must
# fail. Ends with PASS or FAIL.
# Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh     tests on solution/, then `make gate` three times on the 40-item smoke set, every model call
#                   replayed from fixtures/ (no Ollama needed, about 30 seconds), then the judge's calibration
#   --starter       the same for your starter/
#   --live          let the gate send unrecorded calls to Ollama (for example after you change a prompt)
set -u
cd "$(dirname "$0")" || exit 1
PKG=solution
OFFLINE=1
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) OFFLINE= ;;
    *) echo "unknown option $a (use --starter, --live)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if ! command -v make >/dev/null 2>&1; then
  echo "make is not installed (sudo apt install make; on macOS: xcode-select --install)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/evalgate" ]; then
  echo "$PKG/evalgate is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for dep in ../m06-pravah-mitra-v1 ../m05-pravah-mitra-v0 ../m09-langgraph-agent/prompts ../m02-llmkit/solution ../data/pravah; do
  if [ ! -d "$dep" ]; then
    echo "$dep is missing: keep labs 2, 5, 6 and 9 and data/ next to this lab, as in the repository"; echo "FAIL"; exit 1
  fi
done

echo "Lab 10 verification, step 1 of 4: tests on $PKG/ (no model calls)"
if ! GATE_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "The first failing test above names the step to fix (test_step2_... is step 2)."
  echo "FAIL"; exit 1
fi

echo
echo "Lab 10 verification, step 2 of 4: the gate as CI runs it (make gate), on the release's prompt"
make --no-print-directory gate PKG="$PKG" OFFLINE="$OFFLINE"
current=$?
echo "exit code $current (0 = the gate passes)"

echo
echo "Lab 10 verification, step 3 of 4: the same gate on the prompt lab 13 ships (make gate PROMPT=mitra-answer.v2)"
rm -f out/report.json
make --no-print-directory gate PKG="$PKG" OFFLINE="$OFFLINE" PROMPT=mitra-answer.v2
shipped=$?
shipped_ran=no
if grep -q '"prompt": "mitra-answer.v2"' out/report.json 2>/dev/null; then shipped_ran=yes; fi
echo "exit code $shipped (0 = it may ship; non-zero after a complete run = the gate blocks it)"

echo
echo "Lab 10 verification, step 4 of 4: the same gate on the rush hotfix (make gate PROMPT=mitra-answer-hotfix.v1)"
make --no-print-directory gate PKG="$PKG" OFFLINE="$OFFLINE" PROMPT=mitra-answer-hotfix.v1
hotfix=$?
echo "exit code $hotfix (non-zero = the gate fails, which is what blocks the merge)"

echo
echo "The judge's calibration (make calibrate)"
(cd "$PKG" && uv run --quiet python -m evalgate.calibrate) || true

echo
verdict="blocked"
if [ "$shipped" -eq 0 ]; then verdict="passes"; fi
if [ "$current" -eq 0 ] && [ "$hotfix" -ne 0 ] && [ "$shipped_ran" = yes ] && [ -f out/eval-report.xml ] \
   && grep -q "FAIL" out/report.md; then
  echo "check: the release's prompt passes the gate and the hotfix fails it, on the same 40 golden items; the gate"
  echo "reached a verdict on mitra-answer.v2, the prompt lab 13 ships: $verdict (exit $shipped)"
  echo "PASS"
else
  echo "check: expected the release's prompt to pass (exit 0, got $current), the hotfix to fail (got $hotfix) and a"
  echo "complete run on mitra-answer.v2 (complete: $shipped_ran)"
  echo "FAIL"; exit 1
fi
