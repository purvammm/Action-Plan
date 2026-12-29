#!/usr/bin/env bash
# verify.sh for lab-m06-order-persistence: order-service persistence.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "orders" (CI and the course sandbox).
# Settings from .env (copy .env.example) are read when the file exists.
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
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }

log="$(mktemp "${TMPDIR:-/tmp}/verify-m06.XXXXXX")"
compose() { docker compose -f "$here/compose.yaml" --profile db "$@"; }
use_docker=false
cleanup() {
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -f "$log"
}
trap cleanup EXIT

# 1. PostgreSQL: Docker Compose on a laptop, or provided from outside.
pg_user="${POSTGRES_USER:-rasoi}"
pg_password="${POSTGRES_PASSWORD:-rasoi}"
if [ "${RR_EXTERNAL_SERVICES:-false}" = "true" ]; then
  pg_port="${RR_PG_PORT:-${POSTGRES_PORT:-5432}}"
  pass "PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port $pg_port"
else
  pg_port="${POSTGRES_PORT:-5432}"
  if ! command -v docker >/dev/null 2>&1; then
    fail "docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true and RR_PG_PORT"
    echo "FAIL"
    exit 1
  fi
  use_docker=true
  if compose up -d --wait >"$log" 2>&1; then
    pass "PostgreSQL 19 started with Docker Compose on port $pg_port"
  else
    fail "docker compose up failed (is port $pg_port free? set POSTGRES_PORT in .env):"
    tail -n 5 "$log" | sed 's/^/        /'
    echo "FAIL"
    exit 1
  fi
fi
# The tests use this database instead of starting a Testcontainers PostgreSQL of their own.
export RR_EXTERNAL_SERVICES=true
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/orders"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Build and test.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

reports="$project/target/surefire-reports"
# count ATTRIBUTE CLASS-GLOB: sums a <testsuite> attribute over the Surefire XML reports.
count() {
  local sum=0 file value
  for file in "$reports"/TEST-$2.xml; do
    [ -f "$file" ] || continue
    value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | head -n 1)"
    sum=$((sum + ${value:-0}))
  done
  echo "$sum"
}
# first_problems: up to three distinct failed assertions or compiler errors from the build log.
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
tests="$(count tests '*')"
failed=$(( $(count failures '*') + $(count errors '*') ))
skipped="$(count skipped '*')"
if [ "$build_status" -eq 0 ] && [ "$tests" -gt 0 ]; then
  pass "./mvnw verify: $tests tests, 0 failed, $skipped skipped ($seconds s)"
else
  fail "./mvnw verify: $tests tests, $failed failed, $skipped skipped ($seconds s); first problems:"
  first_problems
fi

# 3. The order list: 50 orders in 3 statements or fewer (target/lab-report, written by the test).
listing="$project/target/lab-report/listing.csv"
shapes="$project/target/lab-report/listing-breakdown.txt"
if [ -f "$listing" ]; then
  IFS=, read -r orders statements limit <<<"$(tail -n 1 "$listing")"
  breakdown="$(tail -n 1 "$shapes" 2>/dev/null || true)"
  if [ "$orders" -eq 50 ] && [ "$statements" -le "$limit" ]; then
    pass "listing $orders orders: $statements SQL statements (limit $limit): $breakdown"
  else
    fail "listing $orders orders: $statements SQL statements (limit $limit): $breakdown"
  fi
else
  fail "order list: no results in target/lab-report (OrderListQueryCountTest did not run)"
fi

# 4. The race: two concurrent updates of one order, five forced runs, exactly one winner each.
races="$project/target/lab-report/races.csv"
if [ -f "$races" ]; then
  read -r runs won packed cancelled <<<"$(awk -F, '
    NR > 1 { runs++; if ($2 == 2 && $3 == "200+409" && $6 == 1) { won++; if ($4 == "PACKED") p++; else c++ } }
    END { printf "%d %d %d %d\n", runs, won, p, c }' "$races")"
  statuses="$(awk -F, 'NR > 1 { print $3 }' "$races" | sort | uniq -c | awk '{ printf "%s%s x %s", sep, $1, $2; sep = ", " }')"
  if [ "$runs" -ge 5 ] && [ "$won" -eq "$runs" ]; then
    pass "race: exactly one winner in $won of $runs runs (answers 200+409; PACKED won $packed, CANCELLED won $cancelled)"
  else
    fail "race: exactly one winner in $won of $runs runs (answers: $statuses)"
  fi
else
  fail "race: no results in target/lab-report (OrderVersionRaceTest did not run)"
fi

# 5. The HTTP contract, including 409 for an edit of a stale version.
api_tests="$(count tests '*OrderApiTest')"
api_failed=$(( $(count failures '*OrderApiTest') + $(count errors '*OrderApiTest') ))
if [ "$api_tests" -eq 0 ]; then
  fail "API: OrderApiTest did not run"
elif [ "$api_failed" -eq 0 ]; then
  pass "API: list, detail, PATCH 200 with version + 1, stale version 409 problem detail, unknown order 404 ($api_tests of $api_tests tests)"
else
  fail "API: $api_failed of $api_tests OrderApiTest tests failed (version bump, stale version 409, ...)"
fi

# 6. The mapping choices the lab asks for.
main="$project/src/main"
code_only() { grep -vE '^[[:space:]]*(//|\*|/\*|#)' "$1" 2>/dev/null || true; }
to_one="$(cat "$main"/java/in/rasoirush/order/*.java | grep -cE '@(ManyToOne|OneToOne)' || true)"
lazy_to_one="$(cat "$main"/java/in/rasoirush/order/*.java | grep -cE '@(ManyToOne|OneToOne)\(fetch = FetchType\.LAZY' || true)"
if ! code_only "$main/java/in/rasoirush/order/Order.java" | grep -q '@Version'; then
  fail "Order.java has no @Version field yet (step 5)"
elif ! code_only "$main/resources/application.properties" | grep -qE '^spring\.jpa\.open-in-view=false'; then
  fail "spring.jpa.open-in-view=false is missing: lazy loading would happen while the JSON is written"
elif [ "$lazy_to_one" -ne "$to_one" ]; then
  fail "$((to_one - lazy_to_one)) of $to_one to-one associations are EAGER: write @ManyToOne(fetch = FetchType.LAZY, ...)"
else
  pass "mapping: @Version on Order, open-in-view off, $lazy_to_one of $to_one to-one associations lazy"
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
