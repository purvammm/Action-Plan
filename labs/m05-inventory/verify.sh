#!/usr/bin/env bash
# verify.sh for lab-m05-inventory: inventory-service under row locks.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "inventory" (CI and the course sandbox).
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
skip() { echo "[SKIP] $*"; }

log="$(mktemp "${TMPDIR:-/tmp}/verify-m05.XXXXXX")"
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
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/inventory"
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

# 3. The flash sale: 200 buyers, 50 packs, ten forced races per version (target/lab-report).
csv="$project/target/lab-report/flash-sale.csv"
# summary VARIANT -> "runs correct oversold min max queued_min queued_max"
summary() {
  awk -F, -v variant="$1" '
    NR > 1 && $1 == variant {
      runs++
      if ($9 == 0 && $7 == $4 && $10 == $4 && $11 == $4) correct++
      if ($7 > $4) oversold++
      if (runs == 1 || $7 < min) min = $7
      if (runs == 1 || $7 > max) max = $7
      if (runs == 1 || $5 < qmin) qmin = $5
      if (runs == 1 || $5 > qmax) qmax = $5
    }
    END { printf "%d %d %d %d %d %d %d\n", runs, correct, oversold, min, max, qmin, qmax }' "$csv"
}
confirmed_range() { if [ "$1" = "$2" ]; then echo "$1 confirmed for 50 packs each time"; else echo "$1 to $2 confirmed for 50 packs"; fi; }
queued_range() { if [ "$1" = "$2" ]; then echo "$1"; else echo "$1 to $2"; fi; }

if [ -f "$csv" ]; then
  read -r runs correct oversold min max qmin qmax <<<"$(summary row-lock)"
  if [ "$runs" -eq 0 ]; then
    fail "row lock: RowLockFlashSaleTest did not run"
  elif [ "$correct" -eq "$runs" ] && [ "$runs" -ge 10 ]; then
    pass "row lock: 200 buyers, exactly 50 confirmed, 0 oversold in $correct of $runs runs ($(queued_range "$qmin" "$qmax") buyers queued on the row each run)"
  else
    fail "row lock: correct in $correct of $runs runs, oversold in $oversold ($(confirmed_range "$min" "$max"); $(queued_range "$qmin" "$qmax") buyers queued on the row)"
  fi
  read -r runs correct oversold min max qmin qmax <<<"$(summary no-lock)"
  if [ "$runs" -eq 0 ]; then
    fail "control without the lock: NoLockFlashSaleTest did not run"
  elif [ "$oversold" -eq "$runs" ]; then
    pass "control without the lock: oversold in $oversold of $runs runs ($(confirmed_range "$min" "$max"))"
  else
    fail "control without the lock: oversold in only $oversold of $runs runs, so the race was not forced"
  fi
else
  fail "flash sale: no results in target/lab-report (the tests did not run)"
fi

# 4. The lock must live in PostgreSQL, taken by the SQL the lab asks for.
main="$project/src/main/java/in/rasoirush/inventory"
code_only() { grep -vE '^[[:space:]]*(//|\*|/\*)' "$1" 2>/dev/null || true; }
if ! code_only "$main/StockRepository.java" | grep -qiE 'for[[:space:]]+update'; then
  fail "StockRepository.java has no SELECT ... FOR UPDATE yet (step 2)"
elif ! code_only "$main/ReservationService.java" | grep -q 'lockForUpdate('; then
  fail "ReservationService.reserve() does not call stock.lockForUpdate(...) yet (step 3)"
elif grep -rqwE 'synchronized|ReentrantLock|StampedLock|Semaphore' "$project/src/main/java"; then
  fail "src/main/java uses a JVM lock: it protects one instance only; keep the lock in PostgreSQL"
else
  pass "the lock is in PostgreSQL: StockRepository runs SELECT ... FOR UPDATE, reserve() uses it, no JVM locks"
fi

# 5. Stretch (optional): the SKIP LOCKED pick queue.
pq_tests="$(count tests '*PickQueueTest')"
pq_failed=$(( $(count failures '*PickQueueTest') + $(count errors '*PickQueueTest') ))
pq_skipped="$(count skipped '*PickQueueTest')"
pq_csv="$project/target/lab-report/pick-queue.csv"
pq_value() { awk -F, -v key="$1" '$1 == key { v = $2 } END { print v }' "$pq_csv" 2>/dev/null; }
if [ "$pq_tests" -eq 0 ]; then
  skip "stretch (optional): PickQueueTest did not run"
elif [ "$pq_failed" -gt 0 ]; then
  fail "stretch: SKIP LOCKED pick queue: $pq_failed of $pq_tests tests failed"
elif [ "$pq_skipped" -eq "$pq_tests" ]; then
  skip "stretch (optional): SKIP LOCKED pick queue not done yet (step 6)"
else
  pass "stretch: SKIP LOCKED pick queue: 4 packers claimed $(pq_value tasks_claimed) tasks, $(pq_value claimed_twice) twice; packer B got 5 free tasks in $(pq_value packer_b_wait_ms) ms while packer A held 5"
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
