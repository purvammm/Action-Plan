#!/usr/bin/env bash
# verify.sh for the module 8 checkpoint practical: a planted N+1 and a BOLA bug.
#
#   ./verify.sh            checks starter/, where you work
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "orders" (CI and the course sandbox).
# It copies verify-probe/CheckpointProbeTest.java into the project for the build and deletes it
# afterwards: that class finds both bugs on its own, whatever tests you wrote.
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

log="$(mktemp "${TMPDIR:-/tmp}/verify-cp-m08.XXXXXX")"
probe_dir="$project/src/test/java/in/rasoirush/order/verifyprobe"
compose() { docker compose -f "$here/compose.yaml" --profile db "$@"; }
use_docker=false
cleanup() {
  rm -rf "$probe_dir"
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
export RR_EXTERNAL_SERVICES=true
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/orders"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Build and test, with the probe added. Failed tests do not stop the build, so every class reports.
mkdir -p "$probe_dir"
cp "$here/verify-probe/CheckpointProbeTest.java" "$probe_dir/"
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

reports="$project/target/surefire-reports"
count() { # count ATTRIBUTE CLASS-GLOB: sums a <testsuite> attribute over the Surefire XML reports
  local sum=0 file value
  for file in "$reports"/TEST-$2.xml; do
    [ -f "$file" ] || continue
    value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | head -n 1)"
    sum=$((sum + ${value:-0}))
  done
  echo "$sum"
}
first_problems() { # up to three distinct failed assertions or compiler errors from the build log
  awk '
    /^\[ERROR\] (Failures|Errors): *$/ { block = 1; next }
    block && /^\[ERROR\]   / { if (entry != "") print entry; entry = substr($0, 11); sub(/[ \t]+$/, "", entry); next }
    block && /^\[(ERROR|INFO|WARNING)\]/ { if (entry != "") print entry; entry = ""; block = 0; next }
    block { gsub(/^[ \t]+|[ \t]+$/, ""); if ($0 != "") entry = entry " " $0; next }
    /^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]/ { print substr($0, 9) }
    END { if (entry != "") print entry }
  ' "$log" | grep -v 'CheckpointProbeTest' | awk '!seen[$0]++' | head -n 3 | cut -c1-200 | sed 's/^/        /' || true
}
all_tests="$(count tests '*')"
probe_tests="$(count tests '*CheckpointProbeTest')"
tests=$((all_tests - probe_tests))
failed=$(( $(count failures '*') + $(count errors '*') - $(count failures '*CheckpointProbeTest') - $(count errors '*CheckpointProbeTest') ))
classes=0
for file in "$reports"/TEST-*.xml; do
  [ -f "$file" ] || continue
  case "$file" in *CheckpointProbeTest.xml) ;; *) classes=$((classes + 1)) ;; esac
done
if [ "$build_status" -ne 0 ]; then
  fail "./mvnw verify: the build failed ($seconds s); first problems:"
  first_problems
elif [ "$failed" -eq 0 ] && [ "$tests" -gt 0 ]; then
  pass "./mvnw verify: your $tests tests in $classes test classes pass ($seconds s)"
else
  fail "./mvnw verify: $failed of your $tests tests fail ($seconds s); first problems:"
  first_problems
fi

# 3. The probe's findings (target/verify-probe/checkpoint.csv), independent of your tests.
csv="$project/target/verify-probe/checkpoint.csv"
if [ ! -f "$csv" ]; then
  fail "N+1 and BOLA: the probe did not run (see the first problems above)"
else
  IFS=, read -r _ status orders lines listed_orders listed_lines statements limit shapes <<<"$(grep '^listing,[0-9]' "$csv" | tail -n 1)"
  if [ "${status:-0}" != 200 ]; then
    fail "N+1: GET /orders as ananya answered ${status:-nothing} instead of 200"
  elif [ "$listed_orders" != "$orders" ] || [ "$listed_lines" != "$lines" ]; then
    fail "N+1: GET /orders as ananya listed $listed_orders of $orders orders and $listed_lines of $lines lines: the page must stay complete"
  elif [ "$statements" -le "$limit" ]; then
    pass "N+1: GET /orders as ananya lists $orders orders and $lines lines in $statements SQL statement(s) (limit $limit): $shapes"
  else
    fail "N+1: GET /orders as ananya took $statements SQL statements for $orders orders (limit $limit): $shapes"
  fi
  IFS=, read -r _ checked leaked not_found own <<<"$(grep '^ownership,[0-9]' "$csv" | tail -n 1)"
  if [ "${leaked:-1}" -eq 0 ] && [ "${not_found:-0}" -eq "${checked:-0}" ] && [ "${own:-0}" = 200 ]; then
    pass "BOLA: rohan got 404 for all $checked of ananya's orders on GET /orders/{id}; ananya 200 for her own"
  else
    fail "BOLA: rohan read ${leaked:-?} of ananya's ${checked:-?} orders on GET /orders/{id} (404 for ${not_found:-?}); ananya got ${own:-?} for her own"
  fi
fi

# 4. Your tests: one counts SQL statements, one uses two users. Helpers and the probe do not count.
mine=()
while IFS= read -r file; do
  case "$(basename "$file")" in
    StatementLog.java | Customers.java | ContainersConfig.java | OrderServiceTest.java | CheckpointProbeTest.java) ;;
    *) mine+=("$file") ;;
  esac
done < <(find "$project/src/test/java" -name '*.java' 2>/dev/null | sort)
counting="" owners=""
for file in "${mine[@]:-}"; do
  [ -n "$file" ] || continue
  name="$(basename "$file" .java)"
  if grep -qE 'StatementLog\.record|QueryCountHolder|getPrepareStatementCount|getQueryExecutionCount|StatementInspector' "$file"; then
    counting="${counting:+$counting, }$name"
  fi
  users="$( { grep -owE 'ANANYA|ROHAN|MEERA' "$file" || true; grep -oE 'subject\("[^"]+"\)' "$file" || true; } | sort -u | wc -l | tr -d ' ')"
  if [ "$users" -ge 2 ] && grep -qE 'NOT_FOUND|isNotFound|404' "$file"; then
    owners="${owners:+$owners, }$name"
  fi
done
if [ -n "$counting" ] && [ -n "$owners" ]; then
  pass "your tests: a query-count test ($counting) and a two-user ownership test ($owners)"
else
  [ -n "$counting" ] || fail "your tests: none counts SQL statements yet (write the query-count test first: StatementLog.record or Hibernate statistics)"
  [ -n "$owners" ] || fail "your tests: none checks that a second user gets 404 for the first user's order yet (write the two-user test first)"
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
