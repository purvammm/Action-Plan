#!/usr/bin/env bash
# verify.sh for lab-m04-catalogue-api: the catalogue API, its contract and its tests.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "catalogue" (CI and the course sandbox).
# The contract checks run Spectral 6.17.1 and oasdiff 1.46.0 with npx (Node.js 18 or later), or
# their Docker images when npx is missing. Settings from .env (copy .env.example) are read.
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

work="$(mktemp -d "${TMPDIR:-/tmp}/verify-m04.XXXXXX")"
compose() { docker compose -f "$here/compose.yaml" --profile db "$@"; }
use_docker=false
cleanup() {
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -rf "$work"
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
  if compose up -d --wait >"$work/compose.log" 2>&1; then
    pass "PostgreSQL 19 started with Docker Compose on port $pg_port"
  else
    fail "docker compose up failed (is port $pg_port free? set POSTGRES_PORT in .env):"
    tail -n 5 "$work/compose.log" | sed 's/^/        /'
    echo "FAIL"
    exit 1
  fi
fi
# The tests use this database instead of starting a Testcontainers PostgreSQL of their own.
export RR_EXTERNAL_SERVICES=true
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/catalogue"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"

# 2. Build and test. Failed tests do not stop the build, so every test runs; the reports decide.
log="$work/build.log"
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

reports="$project/target/surefire-reports"
# count ATTRIBUTE: sums a <testsuite> attribute over the Surefire XML reports.
count() {
  local sum=0 file value
  for file in "$reports"/TEST-*.xml; do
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
  ' "$log" | awk '!seen[$0]++ { if (++n <= 3) print }' | cut -c1-200 | sed 's/^/        /'
}
# failing_classes: "PaginationTest 2 of 8, ..." for every test class with failures or errors.
failing_classes() {
  local file name tests bad list=""
  # Byte order, as verify.ps1 sorts, whatever the locale.
  for file in $(printf '%s\n' "$reports"/TEST-*.xml | LC_ALL=C sort); do
    [ -f "$file" ] || continue
    name="$(basename "$file" .xml | sed 's/^TEST-//; s/.*\.//')"
    tests="$(sed -n 's/.*<testsuite [^>]*[[:space:]]tests="\([0-9]*\)".*/\1/p' "$file" | head -n 1)"
    bad=$(( $(sed -n 's/.*<testsuite [^>]*[[:space:]]failures="\([0-9]*\)".*/\1/p' "$file" | head -n 1) \
          + $(sed -n 's/.*<testsuite [^>]*[[:space:]]errors="\([0-9]*\)".*/\1/p' "$file" | head -n 1) ))
    if [ "$bad" -gt 0 ]; then list="$list, $name $bad of $tests"; fi
  done
  echo "${list#, }"
}
tests="$(count tests)"
failed=$(( $(count failures) + $(count errors) ))
passed=$(( tests - failed - $(count skipped) ))
if [ "$build_status" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$tests" -ge 30 ]; then
  pass "./mvnw verify: $tests tests, 0 failed ($seconds s); 30 or more needed"
elif [ "$build_status" -eq 0 ] && [ "$failed" -eq 0 ]; then
  fail "./mvnw verify: only $tests tests passed ($seconds s); the lab needs 30 or more"
else
  fail "./mvnw verify: $passed of $tests tests passed ($seconds s); failing: $(failing_classes); first problems:"
  first_problems
fi

# 3. The two contracts, written by OpenApiDocumentsTest from springdoc's /v3/api-docs/v1 and /v2.
v1="target/openapi/catalogue-v1.json"
v2="target/openapi/catalogue-v2.json"
operations() { grep -c '"operationId"' "$project/$1" 2>/dev/null || true; }
documents_ok=false
if [ -f "$project/$v1" ] && [ -f "$project/$v2" ]; then
  openapi="$(sed -n 's/^ *"openapi" *: *"\([^"]*\)".*/\1/p' "$project/$v1" | head -n 1)"
  pass "OpenAPI: springdoc wrote $v1 ($(operations "$v1") operations) and $v2 ($(operations "$v2") operations), OpenAPI ${openapi:-?}"
  documents_ok=true
else
  fail "OpenAPI: $v1 and $v2 were not written (OpenApiDocumentsTest did not pass)"
fi

# Spectral and oasdiff: npx (Node.js), or the pinned Docker images.
if command -v npx >/dev/null 2>&1; then
  spectral() { (cd "$project" && npx --yes @stoplight/spectral-cli@6.17.1 "$@"); }
  oasdiff() { (cd "$project" && npx --yes @oasdiff/oasdiff@1.46.0 "$@"); }
  tools="npx"
elif command -v docker >/dev/null 2>&1; then
  spectral() { docker run --rm -v "$project:/tmp/project" -w /tmp/project stoplight/spectral:6.17.1 "$@"; }
  oasdiff() { docker run --rm -v "$project:/tmp/project" -w /tmp/project tufin/oasdiff:v1.46.0 "$@"; }
  tools="docker"
else
  tools=""
fi

if [ "$documents_ok" != "true" ]; then
  fail "Spectral: nothing to lint"
  fail "oasdiff: nothing to compare"
elif [ -z "$tools" ]; then
  fail "Spectral and oasdiff need Node.js 18 or later (npx) or Docker; install one and run again"
else
  # 4. Lint both documents with the house ruleset; any warning fails, as in CI.
  summary="" lint_failed=false
  for doc in "$v1" "$v2"; do
    set +e
    spectral lint "$doc" --ruleset .spectral.yaml --fail-severity=warn >"$work/lint.txt" 2>"$work/lint.err"
    lint_status=$?
    set -e
    # Spectral's summary line: "✖ 2 problems (1 error, 1 warning, 0 infos, 0 hints)"
    problems="$(sed -n 's/.*✖ [0-9]* problems\{0,1\} (\([0-9]* errors\{0,1\}\), \([0-9]* warnings\{0,1\}\),.*/\1 and \2/p' "$work/lint.txt" | head -n 1)"
    if [ "$lint_status" -eq 0 ]; then
      summary="$summary, $(basename "$doc") 0 problems"
    else
      lint_failed=true
      summary="$summary, $(basename "$doc") ${problems:-failed (exit $lint_status)}"
      grep -E '^ +[0-9]+:[0-9]+ +(error|warning)' "$work/lint.txt" | head -n 3 | sed 's/^ */        /' >>"$work/lint-first.txt" || true
    fi
  done
  if [ "$lint_failed" = "false" ]; then
    pass "Spectral 6.17.1 ($tools): ${summary#, } (house ruleset .spectral.yaml, warnings fail)"
  else
    fail "Spectral 6.17.1 ($tools): ${summary#, }; first problems:"
    awk '!seen[$0]++' "$work/lint-first.txt"
  fi

  # 5. The v1 to v2 change must be additive: no breaking change at error level.
  set +e
  oasdiff breaking "$v1" "$v2" --fail-on ERR >"$work/breaking.txt" 2>"$work/oasdiff.err"
  breaking_status=$?
  oasdiff changelog "$v1" "$v2" >"$work/changelog.txt" 2>>"$work/oasdiff.err"
  set -e
  changes="$(sed -n 's/^\([0-9]*\) changes: \([0-9]*\) error, \([0-9]*\) warning, \([0-9]*\) info.*/\1 \2 \3 \4/p' "$work/changelog.txt" | head -n 1)"
  read -r total errors warnings infos <<<"${changes:-0 0 0 0}"
  added="$(grep -c 'added the optional property\|added the new\|added the path\|added the endpoint' "$work/changelog.txt" || true)"
  noun="changes"; [ "$total" = "1" ] && noun="change"
  if [ "$breaking_status" -eq 0 ] && [ "$added" -gt 0 ]; then
    pass "oasdiff 1.46.0 ($tools): v1 to v2 is additive: 0 breaking changes, $total $noun in all, $added of them additions"
  elif [ "$breaking_status" -eq 0 ]; then
    fail "oasdiff 1.46.0 ($tools): v2 adds nothing to v1 yet ($total $noun in all): the two documents describe the same API"
  else
    fail "oasdiff 1.46.0 ($tools): v1 to v2 has $errors breaking change(s):"
    grep -A 2 '^error' "$work/breaking.txt" | grep -v '^--$' | head -n 6 | sed 's/^[[:space:]]*/        /'
  fi
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
