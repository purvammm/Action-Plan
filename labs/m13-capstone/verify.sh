#!/usr/bin/env bash
# verify.sh for lab-m13-capstone: the Rasoi Rush platform, end to end.
#
#   ./verify.sh            checks starter/ (your capstone)
#   ./verify.sh solution   checks the reference solution
#
# 1. ./mvnw verify: the unit, slice and Testcontainers tests of the six services.
# 2. One command starts the stack: "java -jar system-tests/target/system-tests.jar start". On a laptop
#    that is docker compose up --wait with every profile; with RR_EXTERNAL_SERVICES=true (CI, the course
#    sandbox) it starts the PaySetu stub and the services as JVMs against the PostgreSQL, Valkey and
#    Kafka you provide (RR_PG_PORT, RR_REDIS_PORT, RR_KAFKA_BOOTSTRAP).
# 3. The system tests: compose file, saga, trace, rate limit, k6 load and memory, kill and recover,
#    relay crash, duplicate delivery, payment timeout, ledger, start-up, dashboards, docs.
# 4. The stack is always stopped again (docker compose down -v, or the JVMs are stopped).
# Settings from .env (copy .env.example) are read when the file exists. It takes about 10 minutes.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
which="${1:-starter}"
project="$here/$which"
if [ ! -f "$project/pom.xml" ]; then
  echo "[FAIL] no Maven project in $project (run ./verify.sh or ./verify.sh solution)"
  echo "FAIL"
  exit 1
fi
if [ -f "$here/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$here/.env"
  set +a
fi

failures=0
printed=0
log="$(mktemp "${TMPDIR:-/tmp}/verify-m13.XXXXXX")"
results="$project/system-tests/target/system-report/results.txt"
stack_jar="$project/system-tests/target/system-tests.jar"
started_stack=false
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }

# Prints the lines the Java side added to results.txt since the last call, and counts its failures.
show_results() {
  [ -f "$results" ] || return 0
  local total
  total="$(wc -l < "$results" | tr -d ' ')"
  if [ "$total" -gt "$printed" ]; then
    tail -n "+$((printed + 1))" "$results"
    failures=$((failures + $(tail -n "+$((printed + 1))" "$results" | grep -c '^\[FAIL\]' || true)))
    printed="$total"
  fi
}
cleanup() {
  if [ "$started_stack" = "true" ] && [ -f "$stack_jar" ]; then
    (cd "$project" && java -jar "$stack_jar" stop) >/dev/null 2>&1 || true
  fi
  rm -f "$log"
}
trap cleanup EXIT

if [ "${RR_EXTERNAL_SERVICES:-false}" = "true" ]; then
  export RR_PLATFORM=local
else
  export RR_PLATFORM=compose
  if ! command -v docker >/dev/null 2>&1; then
    fail "docker not found: start Docker Desktop or Docker Engine, or provide the services and set RR_EXTERNAL_SERVICES=true"
    echo "FAIL"
    exit 1
  fi
fi

# 1. Build and test the services. A failing test does not stop the build, so the stack can still start.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-*.xml; do
    [ -f "$file" ] || continue
    value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | head -n 1)"
    sum=$((sum + ${value:-0}))
  done
  echo "$sum"
}
first_problems() {
  awk '
    /^\[ERROR\] (Failures|Errors): *$/ { block = 1; next }
    block && /^\[ERROR\]   / { if (entry != "") print entry; entry = substr($0, 11); sub(/[ \t]+$/, "", entry); next }
    block && /^\[(ERROR|INFO|WARNING)\]/ { if (entry != "") print entry; entry = ""; block = 0; next }
    block { gsub(/^[ \t]+|[ \t]+$/, ""); if ($0 != "") entry = entry " " $0; next }
    /^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]/ { print substr($0, 9) }
    END { if (entry != "") print entry }
  ' "$log" | awk '!seen[$0]++' | head -n 3 | cut -c1-200 | sed 's/^/        /' || true
}
tests="$(count tests)"
failed=$(( $(count failures) + $(count errors) ))
skipped="$(count skipped)"
if [ "$build_status" -eq 0 ] && [ "$tests" -gt 0 ] && [ "$failed" -eq 0 ]; then
  pass "build: ./mvnw verify, 7 modules, $tests tests, 0 failed, $skipped skipped ($seconds s)"
else
  fail "build: ./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
  first_problems
fi
if [ ! -f "$stack_jar" ]; then
  fail "no system-tests.jar: the build did not get that far"
  echo "FAIL"
  exit 1
fi

# 2. One command starts the stack.
started_stack=true
set +e
(cd "$project" && java -jar "$stack_jar" start) >>"$log" 2>&1
start_status=$?
set -e
show_results
if [ "$start_status" -ne 0 ]; then
  fail "platform: the stack did not start: $(grep -m 1 -E 'Exception|Error' "$log" | cut -c1-220)"
  echo "FAIL"
  exit 1
fi

# 3. The system tests, in order; each writes its own line.
set +e
(cd "$project" && ./mvnw -B -q -pl system-tests surefire:test -DskipSystemTests=false) >>"$log" 2>&1
set -e
show_results

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
