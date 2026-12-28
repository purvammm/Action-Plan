#!/usr/bin/env bash
# Lab 8 verification (Linux, macOS, WSL 2): the offline tests, lab 7's agent through the server, then MCP
# Inspector's CLI against the real servers. Ends with PASS or FAIL. Usage: ./verify.sh [--starter] [--live] [--no-inspector]
#   ./verify.sh            tests on solution/ (no model calls): contract tests for every tool over stdio and
#                          Streamable HTTP, the authorisation rejections, the tool-list snapshot; then four of lab 7's
#                          scripted conversations through the server over both transports, every model call replayed
#                          from fixtures/model-calls.jsonl; then MCP Inspector 2.21.0 (needs Node.js and npx)
#   --starter              the same for your starter/
#   --live                 call the local model through Ollama again for lab 7's agent (over stdio), recording to
#                          out/model-calls.jsonl; a stopped run resumes where it stopped: 10 to 25 minutes on a CPU
#   --no-inspector         skip the MCP Inspector step
set -u
cd "$(dirname "$0")"
PKG=solution
ARGS=()
INSPECT=1
for a in "$@"; do
  case "$a" in
    --starter) PKG=starter ;;
    --live) ARGS+=("--live") ;;
    --no-inspector) INSPECT=0 ;;
    *) echo "unknown option $a (use --starter, --live, --no-inspector)"; echo "FAIL"; exit 2 ;;
  esac
done
if ! command -v uv >/dev/null 2>&1; then
  echo "uv is not installed (https://docs.astral.sh/uv/getting-started/installation/)"; echo "FAIL"; exit 1
fi
if [ ! -d "$PKG/pravah_mcp" ]; then
  echo "$PKG/pravah_mcp is missing (the course app's download has no solution/: use --starter, or clone the repository)"
  echo "FAIL"; exit 1
fi
for need in ../shared/pravah_api ../data/pravah/docs ../m07-booking-agent ../m05-pravah-mitra-v0/fixtures; do
  if [ ! -d "$need" ]; then
    echo "$need is missing: keep this lab next to shared/, data/, m05-pravah-mitra-v0/ and m07-booking-agent/, as in the repository"
    echo "FAIL"; exit 1
  fi
done

echo "Lab 8 verification, step 1 of 3: tests on $PKG/ (no model calls; real stdio and HTTP server processes)"
if ! MCP_PKG="$PKG" uv run --quiet python -m pytest -q; then
  echo "Work through the steps in order: tests/test_stepN_*.py check step N on its own (they run first), and a"
  echo "NotImplementedError names the step that a test is waiting for."
  echo "FAIL"; exit 1
fi
echo
echo "Lab 8 verification, step 2 of 3: lab 7's agent through $PKG/ over stdio and Streamable HTTP"
rm -rf out/traces out/stores
if ! (cd "$PKG" && uv run --quiet python -m pravah_mcp.agent_run ${ARGS[@]+"${ARGS[@]}"}); then
  echo "FAIL"; exit 1
fi
echo
echo "Lab 8 verification, step 3 of 3: MCP Inspector's CLI against the real servers"
if [ "$INSPECT" = 0 ]; then
  echo "skipped (--no-inspector)"
elif ! command -v npx >/dev/null 2>&1; then
  echo "skipped: npx was not found (install Node.js 22.23.4+, 24.22.1+ or 26.12.1+ to run MCP Inspector)"
elif ! (cd "$PKG" && uv run --quiet python -m pravah_mcp.inspect_run); then
  echo "FAIL"; exit 1
fi
echo "PASS"
