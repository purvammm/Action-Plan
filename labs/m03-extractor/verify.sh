#!/usr/bin/env bash
# Lab 3 verification (Linux, macOS, WSL 2). Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh            offline: the test suite on solution/, then a replay of extractor.v3 over the 57 scored
#                          emails from fixtures/responses.jsonl. No model, no network, a few seconds.
#   ./verify.sh --starter  the test suite on your starter/; if it passes, a live run of your extractor on the 20 test
#                          emails with your local model through Ollama: about 12 minutes at 35 s per email on 8 CPU
#                          cores, and up to twice that on a slower laptop.
#   ./verify.sh --live     after the tests, a hosted run on the 20 test emails with LIVE_MODEL (its key in .env).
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
PROMPT="${PROMPT:-v3}"
MODEL="${MODEL:-qwen3.5:4b}"
LIVE_MODEL="${LIVE_MODEL:-gemini:gemini-3.5-flash-lite}"
HOST="${OLLAMA_HOST:-http://127.0.0.1:11434}"
case "$HOST" in *://*) ;; *) HOST="http://$HOST" ;; esac
export OLLAMA_HOST="$HOST"

command -v uv >/dev/null 2>&1 || { echo "FAIL: uv is not installed (see the lab page's set-up)"; exit 1; }
[ -d "$PKG/extractor" ] || { echo "FAIL: $PKG/extractor is missing; clone the course repository (downloads leave out solution/)"; exit 1; }
[ -d ../m02-llmkit/solution ] || { echo "FAIL: ../m02-llmkit/solution is missing; keep lab 2 next to this lab"; exit 1; }

echo "Lab 3 verification: tests on $PKG/ (offline, no model calls)"
if ! EXTRACTOR_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "FAIL ($PKG): fix the first failing test above; its name and message give the step"
  exit 1
fi

evaluate() { PYTHONPATH="$PKG" uv run --quiet python -m extractor.evaluate --out out "$@"; }

if [ "$LIVE" = 1 ]; then
  echo "Hosted run: extractor.$PROMPT on the 20 test emails with $LIVE_MODEL (synthetic emails only)"
  if evaluate --prompt "$PROMPT" --split test --model "$LIVE_MODEL" --min-accuracy 0.85; then
    echo "PASS ($PKG, live)"; else echo "FAIL ($PKG, live)"; exit 1; fi
elif [ "$PKG" = starter ]; then
  if ! curl -fsS -m 5 "$HOST/api/version" >/dev/null 2>&1; then
    echo "FAIL: Ollama is not reachable at $HOST. Start it (ollama serve, or the Ollama app) and run: ollama pull $MODEL"
    exit 1
  fi
  if ! curl -fsS -m 5 "$HOST/api/tags" 2>/dev/null | grep -qF "\"$MODEL\""; then
    echo "FAIL: $MODEL is not pulled. Run: ollama pull $MODEL"; exit 1
  fi
  echo "Live run: your extractor.$PROMPT on the 20 test emails with $MODEL (about 12 minutes at 35 s per email on 8 CPU cores)"
  if evaluate --prompt "$PROMPT" --split test --model "$MODEL" --min-accuracy 0.85; then
    echo "PASS (starter)"; else echo "FAIL (starter)"; exit 1; fi
else
  echo "Replay of the recorded run in fixtures/responses.jsonl (no model calls)"
  if evaluate --split all --replay fixtures/responses.jsonl --quiet --min-accuracy 0.90; then
    echo "PASS (solution)"; else echo "FAIL (solution)"; exit 1; fi
fi
