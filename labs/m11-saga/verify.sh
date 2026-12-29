#!/usr/bin/env bash
# verify.sh for lab-m11-saga: the place-order saga.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# Kafka 4.4 and PostgreSQL 19 with the databases orders, inventory and payments: by default this script
# starts compose.yaml with Docker and removes it again with "docker compose down -v". With
# RR_EXTERNAL_SERVICES=true it uses the Kafka in SPRING_KAFKA_BOOTSTRAP_SERVERS (default localhost:9092)
# and a PostgreSQL on localhost:RR_PG_PORT (default 5432) that has those databases (CI and the course
# sandbox). Settings from .env (copy .env.example) are read when the file exists. The chaos run always
# places 1,000 orders.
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
orders=1000

failures=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }

log="$(mktemp "${TMPDIR:-/tmp}/verify-m11.XXXXXX")"
compose() { docker compose -f "$here/compose.yaml" --profile db --profile kafka "$@"; }
use_docker=false
cleanup() {
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -f "$log"
}
trap cleanup EXIT

# 1. Kafka and PostgreSQL: Docker Compose on a laptop, or provided from outside.
pg_user="${POSTGRES_USER:-rasoi}"
pg_password="${POSTGRES_PASSWORD:-rasoi}"
if [ "${RR_EXTERNAL_SERVICES:-false}" = "true" ]; then
  kafka="${SPRING_KAFKA_BOOTSTRAP_SERVERS:-localhost:${KAFKA_PORT:-9092}}"
  pg_port="${RR_PG_PORT:-${POSTGRES_PORT:-5432}}"
  pass "Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka $kafka, PostgreSQL port $pg_port"
else
  kafka="localhost:${KAFKA_PORT:-9092}"
  pg_port="${POSTGRES_PORT:-5432}"
  if ! command -v docker >/dev/null 2>&1; then
    fail "docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true, SPRING_KAFKA_BOOTSTRAP_SERVERS and RR_PG_PORT"
    echo "FAIL"
    exit 1
  fi
  use_docker=true
  if compose up -d --wait >"$log" 2>&1; then
    pass "Kafka 4.4 and PostgreSQL 19 started with Docker Compose (Kafka $kafka, PostgreSQL port $pg_port)"
  else
    fail "docker compose up failed (are ports ${KAFKA_PORT:-9092} and $pg_port free? set KAFKA_PORT and POSTGRES_PORT in .env):"
    tail -n 5 "$log" | sed 's/^/        /'
    echo "FAIL"
    exit 1
  fi
fi
# The tests use these services instead of starting Testcontainers of their own.
export RR_EXTERNAL_SERVICES=true
export SPRING_KAFKA_BOOTSTRAP_SERVERS="$kafka"
export RR_PG_PORT="$pg_port"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Build and test. Test failures do not stop the build, so the chaos run always happens.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true -Drr.chaos.orders="$orders") >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

# count ATTRIBUTE: sums a <testsuite> attribute over all Surefire reports.
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-*.xml; do
    [ -f "$file" ] || continue
    value="$(awk -v attr="$1" 'match($0, "<testsuite [^>]*[[:space:]]" attr "=\"[0-9]+\"") {
      v = substr($0, RSTART, RLENGTH); sub(/.*="/, "", v); sub(/"$/, "", v); print v; exit }' "$file")"
    sum=$((sum + ${value:-0}))
  done
  echo "$sum"
}
# results: one line per test method, "Class#method PASS|FAIL".
results() {
  local file
  for file in "$project"/*/target/surefire-reports/TEST-*.xml; do
    [ -f "$file" ] || continue
    awk '
      /<testcase / {
        name = $0; sub(/.*<testcase[^>]* name="/, "", name); sub(/".*/, "", name); sub(/\(.*$/, "", name)
        cls = $0; sub(/.* classname="/, "", cls); sub(/".*/, "", cls); sub(/.*\./, "", cls)
        state = "PASS"; open = 1
        if ($0 ~ /\/>[[:space:]]*$/) { print cls "#" name " " state; open = 0 }
        next
      }
      open && /<(failure|error)[ >]/ { state = "FAIL" }
      open && /<skipped/ { state = "SKIP" }
      open && /<\/testcase>/ { print cls "#" name " " state; open = 0 }
    ' "$file"
  done
}
all_results="$(results)"
passed() {
  local t
  for t in "$@"; do
    grep -qx "$t PASS" <<<"$all_results" || return 1
  done
}
# v KEY: a number or word the tests wrote to saga-tests/target/lab-report/saga.csv.
v() { awk -F, -v key="$1" '$1 == key { x = $2 } END { print x }' "$project/saga-tests/target/lab-report/saga.csv" 2>/dev/null || true; }
first_problems() {
  awk '
    /^\[ERROR\] (Failures|Errors): *$/ { block = 1; next }
    block && /^\[ERROR\]   / { if (entry != "") print entry; entry = substr($0, 11); sub(/[ \t]+$/, "", entry); next }
    block && /^\[(ERROR|INFO|WARNING)\]/ { if (entry != "") print entry; entry = ""; block = 0; next }
    block { gsub(/^[ \t]+|[ \t]+$/, ""); if ($0 != "") entry = entry " " $0; next }
    /^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]/ { print substr($0, 9) }
    END { if (entry != "") print entry }
  ' "$log" | awk '!seen[$0]++ && ++n <= 3' | cut -c1-200 | sed 's/^/        /' || true
}

tests="$(count tests)"
failed=$(( $(count failures) + $(count errors) ))
skipped="$(count skipped)"
if [ "$build_status" -eq 0 ] && [ "$tests" -gt 0 ] && [ "$failed" -eq 0 ]; then
  pass "./mvnw verify: $tests tests, 0 failed, $skipped skipped, chaos run included ($seconds s)"
else
  fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
  first_problems
fi

# 3. The saga's paths, Resilience4j and traces, from SagaTest, ResilienceTest and TraceTest.
if passed SagaTest#everyPathEndsInAFinalStateWithTheRightMoneyAndStock; then
  pass "saga paths: $(v saga_paths) of 7 orders end right (capture, decline, slow PaySetu, late capture, very late capture, meal kits, no kits); slow PaySetu -> $(v slow_paysetu_debits) debit, very late capture -> $(v very_late_refunds) refund"
else
  fail "saga paths: $(v saga_paths) of 7 orders end right; slow PaySetu -> $(v slow_paysetu_debits) debits (step 2), declined payment -> reservation $(v declined_released) (step 4), very late capture -> $(v very_late_refunds) refunds (step 4)"
fi

props="$project/payment-service/src/main/resources/payment-service.properties"
jitter="$(awk -F= '$1 == "resilience4j.retry.instances.paysetu.randomized-wait-factor" { print $2; exit }' "$props" 2>/dev/null || true)"
if passed ResilienceTest#aDeclineIsNeverRetried ResilienceTest#theBreakerOpensDuringAPaySetuOutageAndClosesAfterIt && [ -n "$jitter" ]; then
  pass "Resilience4j: a decline reached PaySetu $(v decline_requests) time; in a PaySetu outage $(v outage_paysetu_requests) of up to $(( $(v outage_orders) * 3 )) requests reached it, breaker $(v breaker_states); retry jitter (randomized-wait-factor $jitter)"
else
  fail "Resilience4j: a decline reached PaySetu $(v decline_requests) times (expected 1); in a PaySetu outage $(v outage_paysetu_requests) requests reached it, breaker transitions $(v breaker_states); retry jitter: ${jitter:-not configured} (step 3)"
fi

if passed TraceTest#eachOrderIsOneConnectedTraceAcrossTheThreeServices; then
  pass "traces: $(v trace_connected) of $(v trace_orders) orders are one connected trace over order-, inventory- and payment-service; $(v trace_stray_spans) Kafka or HTTP spans outside them"
else
  fail "traces: $(v trace_connected) of $(v trace_orders) orders are one connected trace; $(v trace_stray_spans) Kafka or HTTP spans started traces of their own (step 5)"
fi

# 4. The chaos run.
if [ -z "$(v chaos_orders)" ]; then
  fail "chaos: no results in saga-tests/target/lab-report/saga.csv (the chaos run did not finish)"
else
  if [ "$(v chaos_orders)" = "$orders" ] && [ "$(v chaos_relay_crashes)" -gt 0 ] 2>/dev/null && [ "$(v chaos_duplicates_injected)" -gt 0 ] 2>/dev/null && [ "$(v chaos_payment_timeouts)" -gt 0 ] 2>/dev/null; then
    pass "chaos: $(v chaos_orders) orders in $(v chaos_seconds) s with $(v chaos_relay_crashes) relay crashes ($(v chaos_relay_rows_resent) rows sent twice), $(v chaos_duplicates_injected) duplicate deliveries, $(v chaos_payment_timeouts) PaySetu timeouts, $(v chaos_payments_pending) late payments, $(v chaos_payments_declined) declines, $(v chaos_out_of_stock) out of stock"
  else
    fail "chaos: the faults were not injected as planned ($(v chaos_orders) orders, $(v chaos_relay_crashes) relay crashes, $(v chaos_duplicates_injected) duplicates, $(v chaos_payment_timeouts) timeouts)"
  fi
  if [ "$(v chaos_charged_twice)" = "0" ] && [ "$(v chaos_refunded_twice)" = "0" ] && [ "$(v chaos_money_wrong)" = "0" ]; then
    pass "no double charge: 0 orders debited twice, 0 refunded twice; money matches the outcome of all $(v chaos_orders) ($(v chaos_completed) completed, $(v chaos_cancelled) cancelled, $(v chaos_refunded) refunded)"
  else
    fail "money: $(v chaos_charged_twice) orders debited more than once, $(v chaos_refunded_twice) refunded more than once, $(v chaos_money_wrong) whose money does not match their outcome (steps 2 and 4)"
  fi
  if [ "$(v chaos_stock_rows_wrong)" = "0" ] && [ "$(v chaos_reservation_wrong)" = "0" ] && [ "$(v chaos_not_final)" = "0" ] && [ "$(v chaos_status_mismatch)" = "0" ] && [ "$(v chaos_outbox_pending)" = "0" ]; then
    pass "stock and state: $(v chaos_stock_rows) of $(v chaos_stock_rows) store/SKU rows agree with the reservations, every reservation matches its order, every order final, 0 unpublished outbox rows"
  else
    fail "stock and state: $(v chaos_stock_rows_wrong) store/SKU rows and $(v chaos_reservation_wrong) reservations disagree with the orders, $(v chaos_not_final) orders not final, $(v chaos_outbox_pending) unpublished outbox rows (step 4)"
  fi
  if [ "$(v chaos_traces_connected)" = "$(v chaos_orders)" ]; then
    pass "traces under chaos: $(v chaos_traces_connected) of $(v chaos_orders) orders are one connected trace"
  else
    fail "traces under chaos: $(v chaos_traces_connected) of $(v chaos_orders) orders are one connected trace (step 5)"
  fi
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
