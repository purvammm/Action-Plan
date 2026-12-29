#!/usr/bin/env bash
# Lab 12a verification (Linux, macOS, WSL 2): the offline tests, then the recorded run replayed through your
# evaluation code, or your own run judged by the syllabus rule. Ends with PASS or FAIL.
# Usage: ./verify.sh [--starter] [--run DIR [--kind intake]] [--live]
#   ./verify.sh            tests on solution/, then fixtures/ replayed: every recorded number must come out of the
#                          code again (offline, no model, a few seconds). It reports the rule for the recorded run.
#   --starter              the same for your starter/ (FAIL until the five steps are done)
#   --run DIR              judge your own run: DIR/test-tuned.jsonl against DIR/test-fewshot.jsonl (or the recorded
#                          baseline). PASS only when the tuned macro-F1 is at least 0.10 above few-shot on the same
#                          240 tickets. Add --kind intake for the notebook's ServiceRequest runs.
#   --live                 re-run the tuned GGUF in Ollama (model pravah-router, or M12_OLLAMA_MODEL) on the 240 test
#                          tickets and judge it by the rule (Ollama must be running; a few minutes on a laptop CPU)
set -u
cd "$(dirname "$0")" || exit 1
PKG=solution
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --starter) PKG=starter ;;
    --live) ARGS+=("--live") ;;
    --run)
      shift
      if [ $# -eq 0 ] || [ ! -d "$1" ]; then echo "--run needs an existing folder"; echo "FAIL"; exit 2; fi
      ARGS+=("--run" "$(cd "$1" && pwd)") ;;
    --kind)
      shift
      ARGS+=("--kind" "${1:-routing}") ;;
    *) echo "unknown option $1 (use --starter, --run DIR, --kind intake, --live)"; echo "FAIL"; exit 2 ;;
  esac
  shift
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/pravah_router" ]; then
  echo "$PKG/pravah_router is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
if [ ! -d ../data/pravah/tickets ]; then
  echo "../data/pravah is missing: keep labs/data/pravah next to this lab, as in the repository"; echo "FAIL"; exit 1
fi
if [ ! -f fixtures/results.json ]; then
  echo "fixtures/ is incomplete (results.json missing): clone the repository to replay the recorded run"; echo "FAIL"; exit 1
fi

echo "Lab 12a verification, step 1 of 2: tests on $PKG/ (no model, no GPU)"
if ! M12_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
  echo "NotImplementedError names the step that a test is waiting for."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 12a verification, step 2 of 2: $([ ${#ARGS[@]} -eq 0 ] && echo "the recorded run replayed" || echo "your run judged") through $PKG/"
cd "$PKG" && uv run --quiet python -m pravah_router.replay ${ARGS[@]+"${ARGS[@]}"}
