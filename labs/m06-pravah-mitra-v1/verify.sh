#!/usr/bin/env bash
# Lab 6 verification (Linux, macOS, WSL 2): the offline tests, then the evaluation (what `make eval` runs). Ends with
# PASS or FAIL. Needs PostgreSQL with pgvector (docker compose up -d); Ollama only for texts whose vectors are not
# recorded, and for --live.
# Usage: ./verify.sh [--starter] [--live] [--reembed]
#   ./verify.sh     tests on solution/, then retrieval for every configuration, live from PostgreSQL, and every
#                   answer and verdict replayed from fixtures/ (labs 5 and 6): no model calls, about ten seconds
#   --starter       the same for your starter/
#   --live          v0 and v1 answers and the judge's verdicts again with LIVE_MODEL (default: the local model) into
#                   out/; resumable; several hours on a laptop CPU (use `make live` to run it in 25-minute sessions)
#   --reembed       embed every text again with your Ollama instead of using the recorded vectors
set -u
cd "$(dirname "$0")"
PKG=solution
ARGS=()
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live|--reembed) ARGS+=("$a") ;;
    *) echo "unknown option $a (use --starter, --live, --reembed)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/mitra_v1" ]; then
  echo "$PKG/mitra_v1 is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
if [ ! -d ../m05-pravah-mitra-v0 ] || [ ! -d ../m02-llmkit/solution ]; then
  echo "../m05-pravah-mitra-v0 or ../m02-llmkit/solution is missing: keep labs 2 and 5 next to this lab, as in the repository"
  echo "FAIL"; exit 1
fi

echo "Lab 6 verification, step 1 of 2: tests on $PKG/ (no model calls)"
if ! MITRA_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "The first failing test above names the step to fix (test_step1_... is step 1)."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 6 verification, step 2 of 2: the evaluation of $PKG/ (make eval)"
rm -f out/report.md out/report.json
cd "$PKG" && uv run --quiet python -m mitra_v1.evaluate ${ARGS[@]+"${ARGS[@]}"}
