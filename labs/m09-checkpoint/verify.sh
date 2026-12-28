#!/usr/bin/env bash
# Phase 3 checkpoint verification (Linux, macOS, WSL 2): the harness tests, the rehearsal build (before), your fix
# (after), the comparison and the grader. Ends with PASS or FAIL. Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh     the reference fix in solution/: about 15 seconds, no model calls (every call replays from fixtures/)
#   --starter       your starter/: FAIL until the fix, your tests, the regression scenario and the note are done
#   --live          the model calls your fix needs and no recording has, through Ollama (qwen3.5:4b), recorded to
#                   out/model-calls.jsonl; a fix takes 2 to 10 minutes on a laptop CPU, and a rerun replays them
set -u -o pipefail
cd "$(dirname "$0")"
PKG=solution
LIVE=()
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) LIVE=(--live) ;;
    *) echo "unknown option $a (use --starter, --live)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/booking" ]; then
  echo "$PKG/booking is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for d in ../shared/pravah_api ../data/pravah/agent-scenarios ../m07-booking-agent; do
  if [ ! -d "$d" ]; then
    echo "$d is missing: keep this folder next to shared/, data/ and m07-booking-agent/, as in the repository"
    echo "FAIL"; exit 1
  fi
done
status=0
echo "Checkpoint verification, step 1 of 4: the harness tests (no model, no server)"
uv run --quiet python -m pytest -q || status=1
echo
echo "Checkpoint verification, step 2 of 4: before, the rehearsal build (checkpoint/broken), replayed"
rm -rf out/before "out/after-$PKG" out/comparison.md
uv run --quiet python -m checkpoint.run before --pkg "$PKG"
echo
echo "Checkpoint verification, step 3 of 4: after, $PKG/ on the same scenarios"
uv run --quiet python -m checkpoint.run after --pkg "$PKG" ${LIVE[@]+"${LIVE[@]}"}
echo
echo "Checkpoint verification, step 4 of 4: the comparison (out/comparison.md) and the success criteria"
uv run --quiet python -m checkpoint.run compare --pkg "$PKG" | sed -n '/^| Scenario/,/^$/p'
uv run --quiet python -m checkpoint.grade --pkg "$PKG" | grep -v '^PASS$\|^FAIL$' || status=1
if [ "$status" -eq 0 ]; then echo "PASS"; else echo "FAIL"; fi
exit "$status"
