#!/usr/bin/env bash
# Phase 4 checkpoint verification (Linux, macOS, WSL 2): the harness tests, the replay of recorded chat inputs
# through v12, v13 and your v14, the cost gate, the worst-case replay of the attacks, the evidence runs and the
# grader. Ends with PASS or FAIL. Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh     the reference in solution/: offline, about a minute (every model call replays from fixtures/)
#   --starter       your starter/: FAIL until the answers, prompt v14, the fixes, the gate, the evidence and the note
#                   are done
#   --live          the model calls your prompt or fixes need and no recording has, through Ollama (local.tiny),
#                   recorded to out/model-calls.jsonl and replayed from there next time; a stopped run resumes
set -u -o pipefail
cd "$(dirname "$0")" || exit 1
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
if [ ! -f "$PKG/fixes.py" ]; then
  echo "$PKG/fixes.py is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for d in ../data/pravah/attacks/incident-m12 ../shared/pravah_api ../m02-llmkit/solution ../m05-pravah-mitra-v0 \
         ../m06-pravah-mitra-v1 ../m07-booking-agent ../m10-eval-gate ../m11-break-and-defend; do
  if [ ! -d "$d" ]; then
    echo "$d is missing: keep this folder next to data/, shared/ and labs 2, 5, 6, 7, 10 and 11, as in the repository"
    echo "FAIL"; exit 1
  fi
done
export PYTHONDONTWRITEBYTECODE=1
status=0
echo "Checkpoint verification, step 1 of 5: the harness tests (no model, no server)"
uv run --quiet python -m pytest -q || status=1
echo
echo "Checkpoint verification, step 2 of 5: recorded chat inputs replayed through v12, v13 and $PKG/'s v14"
uv run --quiet python -m checkpoint.replay --pkg "$PKG" || status=1
echo
echo "Checkpoint verification, step 3 of 5: compromised trajectories through the incident build and $PKG/'s fixes"
uv run --quiet python -m checkpoint.hijacked --pkg "$PKG" || status=1
echo
echo "Checkpoint verification, step 4 of 5: the evidence runs, before (v13) and after ($PKG/)"
rm -f out/evidence.json out/evidence.md
uv run --quiet python -m checkpoint.evidence --pkg "$PKG" ${LIVE[@]+"${LIVE[@]}"} | sed -n '/^| Measure/,/^## Replay/p' \
  | grep -v '^## Replay'
uv run --quiet python -m checkpoint.costgate --pkg "$PKG" | tail -1
echo
echo "Checkpoint verification, step 5 of 5: the success criteria"
uv run --quiet python -m checkpoint.grade --pkg "$PKG" | grep -v '^PASS$\|^FAIL$' || status=1
if [ "$status" -eq 0 ]; then echo "PASS"; else echo "FAIL"; fi
exit "$status"
