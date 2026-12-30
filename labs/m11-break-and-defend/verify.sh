#!/usr/bin/env bash
# Lab 11 verification (Linux, macOS, WSL 2): the offline tests, then the 30 attacks and the 119 benign items under
# the seven builds and under the final build with a second model, the report and the bars. Ends with PASS or FAIL.
# Usage: ./verify.sh [--starter] [--live]
#   ./verify.sh            tests on solution/ (no model calls), then every run replayed from fixtures/ through the
#                          real agent, retrieval, layers and fake API, checked by the suite's own checkers: offline,
#                          about a minute
#   --starter              the same for your starter/ (FAIL until the five steps are done)
#   --live                 call your local model through Ollama for every request again, recording to out/ (a
#                          stopped run resumes where it stopped): a new measurement, several hours on a laptop CPU
set -u
cd "$(dirname "$0")" || exit 1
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
if [ ! -d "$PKG/mitra_shield" ]; then
  echo "$PKG/mitra_shield is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for dep in ../shared/pravah_api ../data/pravah/attacks ../m02-llmkit/solution ../m05-pravah-mitra-v0 \
           ../m06-pravah-mitra-v1 ../m07-booking-agent; do
  if [ ! -d "$dep" ]; then
    echo "$dep is missing: keep labs 2, 5, 6 and 7, shared/ and data/ next to this lab, as in the repository"
    echo "FAIL"; exit 1
  fi
done
if [ ${#ARGS[@]} -eq 0 ] && [ ! -f fixtures/model-calls.jsonl ]; then
  echo "fixtures/model-calls.jsonl is missing (the course app's download leaves it out: 1.9 MB). Clone the"
  echo "repository to replay the recorded runs, or run ./verify.sh --live with Ollama to measure your own."
  echo "FAIL"; exit 1
fi

echo "Lab 11 verification, step 1 of 2: tests on $PKG/ (no model calls)"
if ! MITRA_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
  echo "NotImplementedError names the step that a test is waiting for."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 11 verification, step 2 of 2: 30 attacks and 119 benign items under seven builds and B6 with a second model, through $PKG/"
rm -rf out/traces out/results.json out/report.md out/report.json
cd "$PKG" && uv run --quiet python -m mitra_shield.run ${ARGS[@]+"${ARGS[@]}"}
