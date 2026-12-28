#!/usr/bin/env bash
# Phase 2 checkpoint verification (Linux, macOS, WSL 2): the build tests, the planted index (before), your fixed
# index (after) and the grader. Ends with PASS or FAIL. Needs PostgreSQL with pgvector (docker compose up -d) and
# labs 2, 5 and 6 next to this folder; Ollama only for texts whose vectors are not recorded, and for --live.
# Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh     the reference fix in solution/: about ten seconds, no model calls (every answer and verdict
#                   replays from fixtures/ and from labs 5 and 6)
#   --starter       your starter/: FAIL until the fix, the monitor and the incident note are done
#   --live          answers and verdicts that no recording matches (a fix that retrieves differently) from the local
#                   model through Ollama, about two minutes per trap question on a laptop CPU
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
if [ ! -f "$PKG/ingest.py" ]; then
  echo "$PKG/ingest.py is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
if [ ! -d ../m06-pravah-mitra-v1 ] || [ ! -d ../m05-pravah-mitra-v0 ] || [ ! -d ../m02-llmkit/solution ]; then
  echo "labs 2, 5 and 6 must sit next to this folder, as in the repository"; echo "FAIL"; exit 1
fi
status=0
echo "Checkpoint verification, step 1 of 4: the build tests on $PKG/ (no model calls, no database)"
CHECKPOINT_PKG="$PKG" uv run --quiet python -m pytest -q || status=1
echo
echo "Checkpoint verification, step 2 of 4: the planted index, before the fix"
uv run --quiet python -m checkpoint.run planted > /dev/null || { echo "the planted run failed: run it alone to see why"; status=1; }
echo "  written out/before.md and out/before.json"
echo
echo "Checkpoint verification, step 3 of 4: the fixed index built by $PKG/ingest.py"
uv run --quiet python -m checkpoint.run fixed --pkg "$PKG" ${LIVE[@]+"${LIVE[@]}"} | sed -n '/^# Before and after/,$p' || status=1
echo
echo "Checkpoint verification, step 4 of 4: the success criteria"
uv run --quiet python -m checkpoint.grade --pkg "$PKG" | grep -v '^PASS$\|^FAIL$' || status=1
if [ "$status" -eq 0 ]; then echo "PASS"; else echo "FAIL"; fi
exit "$status"
