#!/usr/bin/env bash
# Lab 9 verification (Linux, macOS, WSL 2): the offline tests, then the 30 scripted conversations through the team
# graph. Ends with PASS or FAIL. Usage: ./verify.sh [--starter] [--sqlite] [--live]
#   ./verify.sh            tests on solution/ (no model, no database), then the 30 conversations through the real
#                          graph, the real MCP server and the real fake API, with every model call replayed from
#                          fixtures/model-calls.jsonl, checkpoints in Postgres (docker compose up -d) and three
#                          processes killed with SIGKILL and resumed: offline, about 90 seconds
#   --starter              the same for your starter/
#   --sqlite               checkpoints in out/checkpoints.db instead of Postgres (no Docker needed)
#   --live                 call the local model through Ollama again for every model call, recording to
#                          out/model-calls.jsonl (a stopped run resumes where it stopped): 2 to 4 hours on a laptop CPU
set -u
cd "$(dirname "$0")"
PKG=solution
ARGS=()
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --sqlite) ARGS+=("--sqlite") ;;
    --live) ARGS+=("--live") ;;
    *) echo "unknown option $a (use --starter, --sqlite, --live)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/pravah_graph" ]; then
  echo "$PKG/pravah_graph is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for d in ../shared/pravah_api ../data/pravah/agent-scenarios ../m02-llmkit/solution ../m05-pravah-mitra-v0 \
         ../m06-pravah-mitra-v1 ../m07-booking-agent ../m08-mcp-server; do
  if [ ! -d "$d" ]; then
    echo "$d is missing: this lab imports labs 2 and 5 to 8, the shared API and the course data; keep it next to"
    echo "them, as in the repository"
    echo "FAIL"; exit 1
  fi
done

echo "Lab 9 verification, step 1 of 2: tests on $PKG/ (no model calls, no database)"
if ! GRAPH_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own, and a NotImplementedError"
  echo "names the step that a test is waiting for."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 9 verification, step 2 of 2: the 30 scripted conversations through $PKG/"
rm -rf out/traces out/stores out/report.json
cd "$PKG" && uv run --quiet python -m pravah_graph.run ${ARGS[@]+"${ARGS[@]}"}
