#!/usr/bin/env bash
# Checks the M11 checkpoint practical "Make an inconsistent order flow consistent" (labs/m11-checkpoint).
#
#   ./verify.sh            checks starter/, where you work
#   ./verify.sh solution   checks the reference solution
#
# Besides your own tests, it runs a check of its own (checks/ConsistencyCheckTest.java, copied into the
# project for this run only) that injects the four failures and measures the damage. Kafka 4.4 and
# PostgreSQL 19 with a database "orders": compose.yaml with Docker by default, or with
# RR_EXTERNAL_SERVICES=true the Kafka in SPRING_KAFKA_BOOTSTRAP_SERVERS and a PostgreSQL on RR_PG_PORT.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
which="${1:-starter}"
case "$which" in
  starter | solution) ;;
  *) echo "usage: ./verify.sh [starter|solution]" >&2; exit 2 ;;
esac
project="$here/$which"
if [ -f "$here/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . "$here/.env"
  set +a
fi

failures=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }

log="$(mktemp "${TMPDIR:-/tmp}/verify-cp11.XXXXXX")"
check_dir="$project/src/test/java/in/rasoirush/checkout/check"
compose() { docker compose -f "$here/compose.yaml" --profile db --profile kafka "$@"; }
use_docker=false
cleanup() {
  rm -rf "$check_dir"
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -f "$log"
}
trap cleanup EXIT

# 1. Kafka and PostgreSQL.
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
export RR_EXTERNAL_SERVICES=true
export SPRING_KAFKA_BOOTSTRAP_SERVERS="$kafka"
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/orders"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Your tests and the script's own check, in one build.
mkdir -p "$check_dir"
cp "$here/checks/ConsistencyCheckTest.java" "$check_dir/"
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))
rm -rf "$check_dir"

results() {
  local file
  for file in "$project"/target/surefire-reports/TEST-*.xml; do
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
passed() { grep -qx "ConsistencyCheckTest#$1 PASS" <<<"$all_results"; }
v() { awk -F, -v key="$1" '$1 == key { x = $2 } END { print x }' "$project/target/lab-report/consistency.csv" 2>/dev/null || true; }

yours="$(grep -v '^ConsistencyCheckTest#' <<<"$all_results" | grep -c . || true)"
yours_failed="$(grep -v '^ConsistencyCheckTest#' <<<"$all_results" | grep -c ' FAIL$' || true)"
classes="$(grep -v '^ConsistencyCheckTest#' <<<"$all_results" | sed 's/#.*//' | sort -u | tr '\n' ' ' | sed 's/ $//' || true)"
if [ "$build_status" -ne 0 ] && [ -z "$all_results" ]; then
  fail "./mvnw verify: the build failed before any test ran ($seconds s):"
  grep -E '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' "$log" | head -n 3 | cut -c1-200 | sed 's/^/        /' || true
elif [ "$yours" -ge 5 ] && [ "$yours_failed" -eq 0 ]; then
  pass "your tests: $yours passed ($classes) ($seconds s)"
else
  fail "your tests: $yours ran, $yours_failed failed ($classes); write a failing test for each of the four faults first (5 or more passing needed)"
fi

# 3. The script's own check: each failure injected into your code.
if passed dualWrite; then
  pass "dual write: an order that crashed after writing its event left $(v dual_write_reservations) reservations and no order row"
else
  fail "dual write: an order that rolled back after its event left $(v dual_write_reservations) reservation(s) for an order that does not exist (a ghost event)"
fi
if passed relayCrash; then
  pass "relay crash: OrderPlaced went through the outbox and was published twice; $(v relay_reservations) reservation"
else
  fail "relay crash: $(v relay_outbox_rows) outbox rows for the order (the event was not written to the outbox), $(v relay_reservations) reservations"
fi
if passed duplicateDelivery; then
  pass "duplicate delivery: the same event arrived twice; $(v duplicate_reservations) reservation"
else
  fail "duplicate delivery: the same event arrived twice; $(v duplicate_reservations) reservations (expected 1)"
fi
if passed paymentTimeout; then
  pass "payment timeout: PaySetu answered after 1.5 s, $(v timeout_requests) requests carried one key; $(v timeout_debits) debit, order $(v timeout_status)"
else
  fail "payment timeout: $(v timeout_requests) requests to PaySetu, $(v timeout_debits) debits for one order (expected 1), order $(v timeout_status)"
fi
if passed compensation; then
  pass "compensation: the declined order is $(v decline_status) and holds $(v decline_held_units) units; its reservation was released"
else
  fail "compensation: the declined order is $(v decline_status) and still holds $(v decline_held_units) units of stock"
fi

if [ "$failures" -eq 0 ]; then echo "PASS"; exit 0; fi
echo "FAIL"
exit 1
