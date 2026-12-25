#!/usr/bin/env bash
# Lab 4 verification: runs the reference solution (or your starter with --starter), then checks out/.
# Needs PostgreSQL with pgvector and Qdrant (docker compose up -d); Ollama only for texts that fixtures/ lacks.
# Usage: ./verify.sh [--starter] [--reembed] [--live]
#   --reembed  embed every text again with your local Ollama instead of reusing recorded or cached vectors
#   --live     embed with the hosted model instead (needs OPENAI_API_KEY in .env; about 41,000 input tokens)
set -u
cd "$(dirname "$0")"
TARGET=solution/search_bench.py
ARGS=()
for a in "$@"; do
  case "$a" in
    --starter) TARGET=starter/search_bench.py ;;
    --reembed|--live) ARGS+=("$a") ;;
    *) echo "unknown option $a (use --starter, --reembed, --live)"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "FAIL: uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"
  exit 1
fi
if [ ! -f "$TARGET" ]; then
  echo "FAIL: $TARGET is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  exit 1
fi
rm -rf out
if ! uv run --quiet python "$TARGET" ${ARGS[@]+"${ARGS[@]}"}; then
  echo "FAIL: $TARGET did not finish (see the message above)"
  exit 1
fi
uv run --quiet python tools/check_results.py
