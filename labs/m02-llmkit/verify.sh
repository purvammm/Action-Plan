#!/usr/bin/env bash
# Lab 2 verification: the offline suite (recorded fixtures plus your local Ollama) against solution/ or, with
# --starter, against your starter. --live adds one tiny call per hosted provider that has a key in .env.
# Usage: ./verify.sh [--starter] [--live]
set -u
cd "$(dirname "$0")"
PKG=solution
ARGS=(tests -q -p no:cacheprovider)
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) ARGS+=(--live) ;;
    *) echo "unknown option $a (use --starter, --live)"; exit 2 ;;
  esac
done
HOST="${OLLAMA_HOST:-http://127.0.0.1:11434}"
case "$HOST" in *://*) ;; *) HOST="http://$HOST" ;; esac
MODEL="${LLMKIT_TEST_MODEL:-qwen3.5:0.8b}"
if ! curl -fsS -m 5 "$HOST/api/version" >/dev/null 2>&1; then
  echo "FAIL: Ollama is not reachable at $HOST. Start it (ollama serve, or the Ollama app) and run: ollama pull $MODEL"
  exit 1
fi
export PYTHONPATH="$PKG/src" OLLAMA_HOST="$HOST" LLMKIT_TEST_MODEL="$MODEL"
echo "llmkit from $PKG/, local model $MODEL at $HOST"
if uv run --quiet python -m pytest "${ARGS[@]}"; then
  echo "PASS ($PKG)"
else
  echo "FAIL ($PKG): fix the first failing test above; its name tells you the step"
  exit 1
fi
