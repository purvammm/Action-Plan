#!/usr/bin/env bash
# Lab 7 verification (Linux, macOS, WSL 2): the offline tests, then the 20 scripted conversations. Ends with PASS or
# FAIL. Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh            tests on solution/ (no model calls), then the 20 conversations through the real loop and
#                          the real fake API, with every model call replayed from fixtures/model-calls.jsonl and each
#                          conversation checked by the scenario checker: offline, a few seconds
#   --starter              the same for your starter/
#   --live                 call the local model through Ollama again for every model call, recording to
#                          out/model-calls.jsonl (a stopped run resumes where it stopped): 40 to 90 minutes on a
#                          laptop CPU
set -u
cd "$(dirname "$0")"
PKG=solution
ARGS=()
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) ARGS+=("--live") ;;
    *) echo "unknown option $a (use --starter, --live)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/booking_agent" ]; then
  echo "$PKG/booking_agent is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
if [ ! -d ../shared/pravah_api ] || [ ! -d ../data/pravah/agent-scenarios ]; then
  echo "../shared/pravah_api or ../data/pravah is missing: keep this lab next to shared/ and data/, as in the repository"
  echo "FAIL"; exit 1
fi

echo "Lab 7 verification, step 1 of 2: tests on $PKG/ (no model calls)"
if ! BOOKING_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
  echo "NotImplementedError names the step that a test is waiting for."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 7 verification, step 2 of 2: the 20 scripted conversations through $PKG/"
rm -rf out/traces out/report.json
cd "$PKG" && uv run --quiet python -m booking_agent.run ${ARGS[@]+"${ARGS[@]}"}
