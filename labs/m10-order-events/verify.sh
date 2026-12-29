#!/usr/bin/env bash
# verify.sh for lab-m10-order-events: HTTP interface client and Kafka.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# Kafka 4.4 and PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it
# again with "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses the Kafka in
# SPRING_KAFKA_BOOTSTRAP_SERVERS (default localhost:9092) and a PostgreSQL on localhost:RR_PG_PORT
# (default 5432) with a database "rasoi" (CI and the course sandbox). Settings from .env (copy
# .env.example) are read when the file exists. The outage drill always keeps the consumer down 120 s.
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
outage=120

failures=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }

log="$(mktemp "${TMPDIR:-/tmp}/verify-m10.XXXXXX")"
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
# The tests and the drill use these services instead of starting Testcontainers of their own.
export RR_EXTERNAL_SERVICES=true
export SPRING_KAFKA_BOOTSTRAP_SERVERS="$kafka"
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/rasoi"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Build and test. Test failures do not stop the build, so the outage drill always runs.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true -Drr.drill.outage-seconds="$outage") >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

# count ATTRIBUTE: sums a <testsuite> attribute over all Surefire and Failsafe reports.
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-*.xml "$project"/*/target/failsafe-reports/TEST-*.xml; do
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
  for file in "$project"/*/target/surefire-reports/TEST-*.xml "$project"/*/target/failsafe-reports/TEST-*.xml; do
    [ -f "$file" ] || continue
    awk '
      /<testcase / {
        name = $0; sub(/.*<testcase[^>]* name="/, "", name); sub(/".*/, "", name)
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
# passed CLASS#METHOD...: true when every named test ran and passed.
passed() {
  local t
  for t in "$@"; do
    grep -qx "$t PASS" <<<"$all_results" || return 1
  done
}
# value MODULE KEY: a number or word a test wrote to MODULE/target/lab-report/MODULE.csv.
value() { awk -F, -v key="$2" '$1 == key { v = $2 } END { print v }' "$project/$1/target/lab-report/$1.csv" 2>/dev/null || true; }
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
  pass "./mvnw verify: $tests tests, 0 failed, $skipped skipped, outage drill included ($seconds s)"
else
  fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
  first_problems
fi

# 3. order-service: the HTTP interface client, its error mapping, and OrderPlaced.
props="$project/order-service/src/main/resources/application.properties"
setting() { awk -v key="spring.http.serviceclient.inventory.$1" 'index($0, key "=") == 1 { print substr($0, length(key) + 2); exit }' "$props" 2>/dev/null || true; }
connect="$(setting connect-timeout)"; read_timeout="$(setting read-timeout)"
if passed InventoryClientTest#isAnHttpInterfaceProxyInTheInventoryGroup InventoryClientTest#sendsTheIdempotencyKeyAndTheCallerHeader \
    InventoryClientTest#theReadTimeoutCutsOffASlowInventory; then
  pass "InventoryClient: HTTP interface proxy in group \"inventory\" (connect ${connect:-?}, read ${read_timeout:-?}, X-Caller header); a 1 s inventory answer was cut off after $(value order-service client_slow_inventory_ms) ms"
elif ! passed InventoryClientTest#isAnHttpInterfaceProxyInTheInventoryGroup; then
  fail "InventoryClient is not an HTTP interface proxy in group \"inventory\" yet (beans: $(value order-service inventory_bean); step 2)"
elif ! passed InventoryClientTest#theReadTimeoutCutsOffASlowInventory; then
  fail "a 1 s inventory answer took $(value order-service client_slow_inventory_ms) ms: the inventory group has no read timeout (step 2)"
else
  fail "requests to inventory lack the X-Caller or Idempotency-Key header (step 2)"
fi

if passed InventoryClientTest#mapsInsufficientStockToOutOfStockException InventoryClientTest#mapsServerErrorsToInventoryUnavailable \
    OrderApiTest#outOfStockIs409AndPublishesNothing OrderApiTest#inventoryServerErrorIs503WithRetryAfter OrderApiTest#aSlowInventoryIs503WithinTheBudget; then
  pass "error mapping: 409 insufficient-stock -> 409 problem detail, 503 -> 503 with Retry-After: $(value order-service inventory_503_retry_after), a 1 s inventory -> 503 after $(value order-service slow_inventory_ms) ms; no OrderPlaced for any of them"
else
  fail "error mapping: inventory's 409 became $(value order-service out_of_stock_status), its 503 became $(value order-service inventory_503_status), a 1 s inventory got $(value order-service slow_inventory_status) after $(value order-service slow_inventory_ms) ms (expected 409, 503, 503; step 3)"
fi

if passed OrderApiTest#placesAnOrderAndPublishesOrderPlacedKeyedByItsId OrderEventsAckTest#anOrderIsConfirmedOnlyAfterTheBrokerAcknowledgedItsEvent; then
  pass "OrderPlaced: on order-events with the order ID as key, sent before the 201; an unacknowledged send -> $(value order-service unacknowledged_status), not 201"
else
  fail "OrderPlaced: record key $(value order-service record_key) (expected the order ID); an unacknowledged send answered $(value order-service unacknowledged_status) (expected 503; step 4)"
fi

# 4. notification-service: errors, the dead-letter topic and duplicates.
if passed PoisonPillTest#aPoisonMessageReachesTheDltWithItsHeadersAndTheNextRecordStillGetsItsSms \
    ErrorHandlingTest#aShortSmsProviderOutageIsRetriedWithBackOffNotLost ErrorHandlingTest#anInvalidPhoneNumberGoesToTheDltWithoutRetries; then
  pass "consumer errors: poison message on order-events-dlt with its bytes and headers ($(value notification-service poison_headers_kept)), the next record got its SMS; SMS provider down 6 s -> $(value notification-service blip_attempts) attempts over $(value notification-service blip_span_ms) ms, 1 SMS; invalid phone -> DLT after $(value notification-service invalid_phone_dlt_ms) ms"
else
  problems=""
  passed PoisonPillTest#aPoisonMessageReachesTheDltWithItsHeadersAndTheNextRecordStillGetsItsSms || problems="$problems; poison message not on order-events-dlt with its headers"
  passed ErrorHandlingTest#aShortSmsProviderOutageIsRetriedWithBackOffNotLost || problems="$problems; SMS provider down 6 s -> $(value notification-service blip_sms) SMS after $(value notification-service blip_attempts) attempts over $(value notification-service blip_span_ms) ms"
  passed ErrorHandlingTest#anInvalidPhoneNumberGoesToTheDltWithoutRetries || problems="$problems; invalid phone not on the DLT within 10 s"
  fail "consumer errors: ${problems#; } (step 5)"
fi

if passed IdempotentConsumerTest#theSameEventDeliveredThreeTimesSendsOneSms; then
  pass "idempotent consumer: one event delivered 3 times -> $(value notification-service duplicate_sms) SMS"
else
  fail "idempotent consumer: one event delivered 3 times -> $(value notification-service duplicate_sms) SMS (step 6)"
fi

# 5. The outage drill (outage-drill/target/lab-report/outage-drill.csv).
d() { value outage-drill "$1"; }
if [ ! -f "$project/outage-drill/target/lab-report/outage-drill.csv" ]; then
  fail "outage drill: no results in outage-drill/target/lab-report (the drill did not run)"
else
  refused="$(d orders_refused)"
  refused_note=""; [ "${refused:-0}" != "0" ] && refused_note="; $refused not placed (no 201)"
  if [ "$(d crash_exit_code)" = "137" ] && [ "${outage}" = "$(d outage_seconds)" ] && [ "$(d orders_during_outage)" -gt 0 ] 2>/dev/null; then
    pass "outage drill: notification-service halted after $(d crash_order) (exit code 137) and stayed down $(d outage_seconds) s; $(d orders_during_outage) orders placed meanwhile (p95 $(d outage_p95_ms) ms)${refused_note}"
  else
    fail "outage drill: the crash or the outage did not happen as planned (exit code $(d crash_exit_code), down $(d outage_seconds) s, $(d orders_during_outage) orders placed meanwhile${refused_note})"
  fi
  if [ "$(d lost)" = "0" ] && [ "$(d doubled)" = "0" ] && [ "$(d orders_placed)" -gt 0 ] 2>/dev/null; then
    pass "nothing lost: $(d orders_placed) of $(d orders_placed) orders have exactly 1 SMS; $(d duplicates_absorbed) duplicate deliveries absorbed (crash redelivery: $(d crash_redelivery_absorbed), resent events: $(d resent_absorbed) of $(d resent))"
  else
    fail "outage drill: $(d lost) of $(d orders_placed) orders lost, $(d doubled) with 2 or more SMS (up to $(d max_sms_per_order)); $(d duplicates_absorbed) duplicate deliveries absorbed"
  fi
  if [ "$(d poison_on_dlt)" = "true" ] && [ "$(d poison_headers_kept)" = "true" ] && [ "$(d poison_bytes_kept)" = "true" ] && [ "$(d lag_after)" = "0" ]; then
    pass "poison message from the outage: on order-events-dlt (partition $(d poison_dlt_partition)) with its original bytes and headers, $(d poison_exception); consumer lag 0, backlog cleared $(d catch_up_seconds) s after the restart"
  else
    fail "poison message from the outage: on order-events-dlt: $(d poison_on_dlt), headers kept: $(d poison_headers_kept); consumer lag $(d lag_after)"
  fi
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
