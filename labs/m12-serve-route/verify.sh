#!/usr/bin/env bash
# Lab 12b verification (Linux, macOS, WSL 2): the offline tests, then the recorded run replayed through your code:
# serving percentiles at 1, 4 and 16 users, every routing policy's quality, latency and cost per 1,000
# conversations, lab 13's path decision and the recommended policy file. Ends with PASS or FAIL.
# Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh            tests on solution/, then fixtures/ replayed: every number in fixtures/results.json must
#                          come out of the code again (offline, no model, about 15 seconds)
#   --starter              the same for your starter/ (FAIL until the five steps are done)
#   --live                 the tests, then llama-server with the tuned GGUF (a sample of the test tickets and a
#                          short load test) and the low tier's stand-in in Ollama; needs llama-server on PATH (or
#                          LLAMA_SERVER), lab 12a's GGUF and a running Ollama with the course's local.tiny model
set -u
cd "$(dirname "$0")" || exit 1
PKG=solution
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --starter) PKG=starter ;;
    --live) ARGS+=("--live") ;;
    *) echo "unknown option $1 (use --starter or --live)"; echo "FAIL"; exit 2 ;;
  esac
  shift
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/pravah_serve" ]; then
  echo "$PKG/pravah_serve is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for dep in ../data/pravah/tickets ../m12-small-model/solution/pravah_router ../m10-eval-gate/solution/evalgate \
           ../m06-pravah-mitra-v1 ../m05-pravah-mitra-v0 ../m02-llmkit/solution; do
  if [ ! -e "$dep" ]; then
    echo "$dep is missing: this lab imports labs 2, 5, 6, 10 and 12a and the shared data; keep the course's labs/"
    echo "folder together, as in the repository"; echo "FAIL"; exit 1
  fi
done
if [ ! -f fixtures/results.json ]; then
  echo "fixtures/ is incomplete (results.json missing): clone the repository to replay the recorded run"; echo "FAIL"; exit 1
fi

echo "Lab 12b verification, step 1 of 2: tests on $PKG/ (no model, no GPU)"
if ! M12B_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own, and a NotImplementedError"
  echo "names the step that a test is waiting for."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 12b verification, step 2 of 2: $([ ${#ARGS[@]} -eq 0 ] && echo "the recorded run replayed" || echo "llama-server and Ollama, live") through $PKG/"
cd "$PKG" && uv run --quiet python -m pravah_serve.replay ${ARGS[@]+"${ARGS[@]}"}
