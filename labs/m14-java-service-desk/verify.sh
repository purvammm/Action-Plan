#!/usr/bin/env bash
# Lab 14 verification (Linux, macOS, WSL 2). Builds the desk with Maven and runs its unit and integration tests with
# the native-services profile: PostgreSQL with pgvector and Ollama that you started (README, "Start the services"),
# plus lab 8's MCP server and the fake Pravah API, which this script starts and stops. Ends with PASS or FAIL.
#
#   ./verify.sh            solution/: unit tests, then integration tests with the desk's model calls replayed from
#                          fixtures/ and one ticket triaged live by both desks; about 2 to 4 minutes once Maven has
#                          its dependencies
#   ./verify.sh --starter  the same for your starter/
#   ./verify.sh --live     every integration test against the local model, plus the ten tickets through both desks
#                          live (resumable: finished tickets are kept in out/triage-live.jsonl); 5 to 10 minutes on a
#                          laptop CPU
#   ./verify.sh --record   record the fixtures again (only after a deliberate prompt, schema or model change)
set -u
cd "$(dirname "$0")"
PROJECT=solution
MODE=()
for a in "$@"; do
  case "$a" in
    --starter) PROJECT=starter ;;
    --live) MODE+=("-Ddesk.live=true") ;;
    --record) MODE+=("-Ddesk.record=true") ;;
    *) echo "unknown option $a (use --starter, --live or --record)"; echo "FAIL"; exit 2 ;;
  esac
done

fail() { echo "$1"; echo "FAIL"; exit 1; }

for tool in java mvn uv curl; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool is not installed (README, \"Set up\")"
done
JAVA_MAJOR=$(java -XshowSettings:properties -version 2>&1 | sed -n 's/^ *java.specification.version = //p')
[ "${JAVA_MAJOR:-0}" -ge 25 ] 2>/dev/null || fail "JDK 25 or later is needed; java -version reports ${JAVA_MAJOR:-nothing}"
[ -f "$PROJECT/pom.xml" ] || fail "$PROJECT/pom.xml is missing (the course app's download has no solution/: use --starter)"
for need in ../m08-mcp-server ../shared/pravah_api ../data/pravah/docs ../data/pravah/tickets ../m05-pravah-mitra-v0/fixtures; do
  [ -e "$need" ] || fail "$need is missing: keep this lab next to m08-mcp-server/, shared/, data/ and m05-pravah-mitra-v0/, as in the repository"
done

OLLAMA="${OLLAMA_HOST:-http://127.0.0.1:11434}"
case "$OLLAMA" in *://*) ;; *) OLLAMA="http://$OLLAMA" ;; esac
TAGS=$(curl -fsS -m 5 "$OLLAMA/api/tags" 2>/dev/null) || fail "Ollama does not answer at $OLLAMA: start it (ollama serve, or docker compose --profile ollama up -d)"
for model in qwen3.5:4b embeddinggemma:300m; do
  echo "$TAGS" | grep -q "\"$model\"" || fail "Ollama has no $model: ollama pull $model"
done
PGH="${PGHOST:-127.0.0.1}"; PGP="${PGPORT:-5432}"
(exec 3<>"/dev/tcp/$PGH/$PGP") 2>/dev/null || fail "PostgreSQL does not answer on $PGH:$PGP: docker compose up -d (README)"

echo "Lab 14 verification: $PROJECT/ with mvn verify -Pnative-services ${MODE[*]:-}"
uv sync --quiet || fail "uv sync failed (see above)"
mkdir -p out
export OLLAMA_HOST="$OLLAMA"
if ! uv run --quiet python tools/desk_services.py run -- mvn -B -q -f "$PROJECT/pom.xml" verify -Pnative-services ${MODE[@]+"${MODE[@]}"}; then
  if [ "$PROJECT" = starter ]; then
    echo "Work through the steps in order: an UnsupportedOperationException names the step a test is waiting for,"
    echo "and the Javadoc above it says what to write (README, \"The five steps\")."
  fi
  echo "FAIL"; exit 1
fi
echo "PASS"
