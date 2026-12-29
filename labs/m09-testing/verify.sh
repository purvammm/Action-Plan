#!/usr/bin/env bash
# verify.sh for lab-m09-testing: A test suite for order-service.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "orders" (CI and the course sandbox).
# It runs the whole build once, PIT included, and reports the tests per kind, the build time
# (limit 240 s) and the mutation score of order-domain (70% or more).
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

log="$(mktemp "${TMPDIR:-/tmp}/verify-m09.XXXXXX")"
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

# 2. The whole build, timed: Surefire, Failsafe and PIT. Failed tests and a low mutation score do not
#    stop it here, so that every module reports; this script applies the limits itself.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true -Dpit.threshold=0) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

attr() { # attr ATTRIBUTE FILE: one <testsuite> attribute of a Surefire or Failsafe report
  local value
  value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$2" | head -n 1)"
  echo "${value:-0}"
}
first_problems() { # up to three distinct failed assertions or compiler errors from the build log
  awk '
    /^\[ERROR\] (Failures|Errors): *$/ { block = 1; next }
    block && /^\[ERROR\]   / { if (entry != "") print entry; entry = substr($0, 11); sub(/[ \t]+$/, "", entry); next }
    block && /^\[(ERROR|INFO|WARNING)\]/ { if (entry != "") print entry; entry = ""; block = 0; next }
    block { gsub(/^[ \t]+|[ \t]+$/, ""); if ($0 != "") entry = entry " " $0; next }
    /^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]/ { print substr($0, 9) }
    END { if (entry != "") print entry }
  ' "$log" | awk '!seen[$0]++' | head -n 3 | cut -c1-200 | sed 's/^/        /' || true
}

# 3. Every test class gets one kind, from its module and what its source uses; the numbers come from
#    its Surefire or Failsafe report. "missing" means the class exists but its report does not.
kind_of() { # kind_of MODULE SOURCE
  case "$1" in
    order-domain) echo unit; return ;;
    inventory-provider) grep -q '@Provider(' "$2" && echo contract || echo other; return ;;
  esac
  if grep -q '@PactTestFor' "$2"; then echo contract
  elif grep -q '@EnableWireMock' "$2"; then echo wiremock
  elif grep -q 'ContainersConfig' "$2" && [[ "$2" == *IT.java ]]; then echo testcontainers
  elif grep -qE '@(WebMvcTest|JsonTest|RestClientTest|DataJpaTest)' "$2"; then echo slice
  else echo other; fi
}
table="$(mktemp "${TMPDIR:-/tmp}/verify-m09-kinds.XXXXXX")"
for module in order-domain order-service inventory-provider; do
  while IFS= read -r source; do
    grep -qE '@(Test|ParameterizedTest|TestTemplate)([^A-Za-z]|$)' "$source" || continue
    fqn="$(printf '%s' "${source#"$project/$module/src/test/java/"}" | sed 's/\.java$//; s#/#.#g')"
    report=""
    for dir in surefire-reports failsafe-reports; do
      [ -f "$project/$module/target/$dir/TEST-$fqn.xml" ] && report="$project/$module/target/$dir/TEST-$fqn.xml"
    done
    if [ -n "$report" ]; then
      echo "$(kind_of "$module" "$source") $(basename "$source" .java) $(attr tests "$report") $(( $(attr failures "$report") + $(attr errors "$report") ))"
    else
      echo "$(kind_of "$module" "$source") $(basename "$source" .java) missing 0"
    fi
  done < <(find "$project/$module/src/test/java" -name '*.java' 2>/dev/null | sort)
done >"$table"
all="$(awk '$3 != "missing" { n += $3 } END { print n + 0 }' "$table")"
all_bad="$(awk '{ n += $4 } END { print n + 0 }' "$table")"
if [ "$build_status" -ne 0 ]; then
  fail "build: ./mvnw verify failed after $seconds s; first problems:"
  first_problems
elif [ "$all_bad" -gt 0 ]; then
  fail "build: $all_bad of $all tests fail ($seconds s); first problems:"
  first_problems
elif [ "$seconds" -ge 240 ]; then
  fail "build: $all tests pass, but clean verify with PIT took $seconds s (limit 240 s)"
else
  pass "build: $all tests in 3 modules pass; clean verify with PIT took $seconds s (limit 240 s)"
fi

kind_line() { # kind_line KIND LABEL MIN WHAT HINT
  local n bad classes missing
  n="$(awk -v k="$1" '$1 == k && $3 != "missing" { n += $3 } END { print n + 0 }' "$table")"
  bad="$(awk -v k="$1" '$1 == k { n += $4 } END { print n + 0 }' "$table")"
  classes="$(awk -v k="$1" '$1 == k { printf "%s%s", sep, $2; sep = ", " }' "$table")"
  missing="$(awk -v k="$1" '$1 == k && $3 == "missing" { printf "%s%s", sep, $2; sep = ", " }' "$table")"
  if [ -n "$missing" ]; then
    fail "$2: $missing never ran${5:+ ($5)}"
  elif [ "$n" -ge "$3" ] && [ "$bad" -eq 0 ]; then
    pass "$2: $n tests pass ($4: $classes)"
  elif [ "$n" -eq 0 ]; then
    fail "$2: no tests (want $3 or more${5:+; $5})"
  else
    fail "$2: $n tests, $bad failing (want $3 or more, all passing${5:+; $5}): $classes"
  fi
}
kind_line unit "unit" 15 "order-domain, JUnit 6, AssertJ, Mockito" "step 2"
kind_line slice "slice" 7 "@WebMvcTest, @JsonTest, @RestClientTest" "step 3"
failsafe="step 4"
[ -d "$project/order-service/target/failsafe-reports" ] || failsafe="no *IT class ran: is maven-failsafe-plugin declared in order-service/pom.xml? (step 4)"
kind_line testcontainers "Testcontainers" 3 "PostgreSQL 19 under Failsafe" "$failsafe"
late_callback=no
while IFS= read -r source; do
  grep -q 'REFUND_DUE' "$source" && late_callback=yes
done < <(grep -rlE '@EnableWireMock' "$project/order-service/src/test/java" 2>/dev/null || true)
if [ "$late_callback" = "no" ]; then
  fail "WireMock: no test expects REFUND_DUE after a late PaySetu callback yet (step 5)"
else
  kind_line wiremock "WireMock" 5 "PaySetu and inventory-service stubbed, signed callbacks, a late one included" "$failsafe"
fi

# 4. The contract: what order-service recorded, and what inventory-provider verified.
pact="$project/target/pacts/order-service-inventory-service.json"
interactions=0
[ -f "$pact" ] && interactions="$(grep -o '"description"' "$pact" | wc -l | tr -d ' ')"
consumer_bad="$(awk '$1 == "contract" && $2 !~ /Verification/ { n += $4 } END { print n + 0 }' "$table")"
verified="$(awk '$1 == "contract" && $2 ~ /Verification/ && $3 != "missing" { n += $3 - $4 } END { print n + 0 }' "$table")"
if [ "$interactions" -ge 3 ] && [ "$consumer_bad" -eq 0 ] && [ "$verified" -eq "$interactions" ]; then
  pass "contract: order-service recorded $interactions interactions in target/pacts/order-service-inventory-service.json; inventory-provider verified $verified of $interactions"
else
  fail "contract: $interactions interactions recorded (want 3 or more), $consumer_bad consumer tests failing; inventory-provider verified $verified of $interactions (step 6)"
fi
rm -f "$table"

# 5. PIT on order-domain: the score, and the threshold that fails the build below 70%.
mutations="$project/order-domain/target/pit-reports/mutations.xml"
threshold="$(sed -n 's/.*<mutationThreshold>\([^<]*\)<\/mutationThreshold>.*/\1/p' "$project/order-domain/pom.xml" | head -n 1)"
if [ "$threshold" = '${pit.threshold}' ]; then
  threshold="$(sed -n 's/.*<pit\.threshold>\([0-9]*\)<\/pit\.threshold>.*/\1/p' "$project/order-domain/pom.xml" | head -n 1)"
fi
case "$threshold" in '' | *[!0-9]*) threshold=0 ;; esac
if [ ! -f "$mutations" ]; then
  fail "PIT on order-domain: no report in order-domain/target/pit-reports (did order-domain compile?)"
else
  total="$(grep -o '<mutation ' "$mutations" | wc -l | tr -d ' ')"
  killed="$(grep -o "detected='true'" "$mutations" | wc -l | tr -d ' ')"
  score=0
  [ "$total" -gt 0 ] && score=$(( (killed * 100 + total / 2) / total ))
  survivors="$(grep -E "status='(SURVIVED|NO_COVERAGE)'" "$mutations" |
    sed -E "s/.*<sourceFile>([^<]+)<.*<lineNumber>([0-9]+)<.*<description>([^<]+)<.*/\1:\2 \3/; s/ for in\/[^ ]*$//" | head -n 3 | paste -sd';' - | sed 's/;/; /g' || true)"
  if [ "$threshold" -lt 70 ]; then
    fail "PIT on order-domain: $killed of $total mutants killed ($score%), but order-domain/pom.xml does not fail the build below 70% (mutationThreshold $threshold)"
  elif [ "$score" -ge 70 ]; then
    pass "PIT on order-domain: $killed of $total mutants killed ($score%); the build fails below $threshold%"
  else
    fail "PIT on order-domain: $killed of $total mutants killed ($score%, want 70% or more; step 2); first survivors: $survivors"
  fi
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
