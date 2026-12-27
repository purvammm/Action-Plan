#!/usr/bin/env bash
# Lab 5 verification (Linux, macOS, WSL 2): the offline tests, then the evaluation. Ends with PASS or FAIL.
# Needs PostgreSQL with pgvector (docker compose up -d); Ollama only for texts whose vectors are not recorded.
# Usage: ./verify.sh [--starter] [--live] [--reembed]
#   ./verify.sh            tests on solution/, then live retrieval from PostgreSQL (recall@5 on the 70 answerable
#                          questions, permissions, dates) and the 81 recorded answers replayed and checked: no model
#                          calls, about five seconds (plus about a minute to embed 263 texts without fixtures/*.npz)
#   --starter              the same for your starter/
#   --live                 regenerate every answer with LIVE_MODEL (default: the local model through Ollama) into
#                          out/answers.jsonl; resumable; one to three hours on a laptop CPU, minutes when hosted
#   --reembed              embed every text again with your Ollama instead of using the recorded vectors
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
if [ ! -d "$PKG/mitra" ]; then
  echo "$PKG/mitra is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
if [ ! -d ../m02-llmkit/solution ]; then
  echo "../m02-llmkit/solution is missing: keep lab 2 next to this lab, as in the repository"; echo "FAIL"; exit 1
fi

echo "Lab 5 verification, step 1 of 2: tests on $PKG/ (no model calls)"
if ! MITRA_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "The first failing test above names the step to fix (test_step1_... is step 1)."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 5 verification, step 2 of 2: the evaluation of $PKG/"
rm -f out/answers.md out/report.json
cd "$PKG" && uv run --quiet python -m mitra.evaluate ${ARGS[@]+"${ARGS[@]}"}
