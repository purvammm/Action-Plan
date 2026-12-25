#!/usr/bin/env bash
# Checks the M1 checkpoint practical "Repair a broken build and fix a race"
# (labs/m01-checkpoint).
#
#   ./verify.sh            checks starter/, where you work
#   ./verify.sh solution   checks the reference solution
#
# Prints one [PASS] or [FAIL] line per check and ends with PASS or FAIL.
# This practical needs no containers, so the script never calls Docker.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
which="${1:-starter}"
case "$which" in
  starter | solution) ;;
  *) echo "usage: ./verify.sh [starter|solution]" >&2; exit 2 ;;
esac
project="$here/$which"
runs=20

failed=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failed=$((failed + 1)); }
build_reason() { # the most useful line of a failed Maven log
  local line
  line="$(grep -m 1 -E '^\[ERROR\] Rule [0-9]+: .* failed' "$1" | sed -E 's/^\[ERROR\] Rule [0-9]+: [a-z.]*\.([A-Za-z]+) failed.*/enforcer rule \1 failed/' || true)"
  if [ -n "$line" ]; then echo "$line"; return; fi
  line="$(grep -m 1 -E '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' "$1" | sed -E 's/^\[ERROR\] .*\/([^/]+\.java)/\1/' || true)"
  if [ -n "$line" ]; then echo "compilation error: $line" | cut -c 1-120; return; fi
  line="$(grep -E '^\[ERROR\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$' "$1" | tail -n 1 | sed 's/^\[ERROR\] //' || true)"
  if [ -n "$line" ]; then echo "test failures ($line)"; return; fi
  line="$(grep -m 1 -E '^\[ERROR\] Failed to execute goal' "$1" | sed 's/^\[ERROR\] //' || true)"
  echo "${line:-see target/verify-build.log}" | cut -c 1-120
}
attr() { # attr <name> <testsuite start tag>: prints the attribute value, 0 if absent
  local found
  found="$(printf '%s' "$2" | sed -n "s/.* $1=\"\([^\"]*\)\".*/\1/p")"
  printf '%s' "${found:-0}"
}
work="$(mktemp -d "${TMPDIR:-/tmp}/rr-verify.XXXXXX")"
trap 'rm -rf "$work"' EXIT
cd "$project"

# 1. The JDK that ./mvnw will use
java_cmd="java"
if [ -n "${JAVA_HOME:-}" ]; then java_cmd="$JAVA_HOME/bin/java"; fi
java_version="$("$java_cmd" -version 2>&1 | sed -n 's/.*version "\([^"]*\)".*/\1/p' | head -n 1 || true)"
if [ "${java_version%%.*}" = "25" ]; then
  pass "Java 25 ($java_version)"
else
  fail "Java 25 is needed, found: ${java_version:-no java on PATH or JAVA_HOME}"
fi

# 2. The whole build from scratch, plus each module's runtime classpath
find . -name target -type d -prune -exec rm -rf {} +   # no stale reports from an earlier run
start=$(date +%s)
build_ok=0
if ./mvnw -B -ntp clean verify org.apache.maven.plugins:maven-dependency-plugin:3.11.0:list \
     -DincludeScope=runtime -DoutputFile=target/runtime-deps.txt > "$work/build.log" 2>&1; then
  build_ok=1
fi
secs=$(( $(date +%s) - start ))
mkdir -p target && cp "$work/build.log" target/verify-build.log
if [ "$build_ok" = 1 ]; then
  pass "./mvnw clean verify: BUILD SUCCESS in ${secs} s"
else
  fail "./mvnw clean verify: BUILD FAILURE after ${secs} s, $(build_reason target/verify-build.log)"
fi

# 3. The team's enforcer rules still run, and pass, in every module
ran="$(grep -c -E -- '--- enforcer:[0-9.]+:enforce' target/verify-build.log || true)"
broken_rules="$(sed -n -E 's/^\[ERROR\] Rule [0-9]+: [a-z.]*\.([A-Za-z]+) failed.*/\1/p' target/verify-build.log | sort -u | tr '\n' ' ' || true)"
missing_rules=""
for rule in RequireJavaVersion DependencyConvergence BannedDependencies; do
  grep -q -E "Rule [0-9]+: [a-z.]*\.$rule passed" target/verify-build.log || missing_rules="$missing_rules $rule"
done
passes="$(grep -c -E 'Rule [0-9]+: [a-z.]*\.(DependencyConvergence|BannedDependencies) passed' target/verify-build.log || true)"
if [ -n "$broken_rules" ]; then
  fail "enforcer: ${broken_rules% } failed"
elif [ "$ran" -lt 3 ]; then
  fail "enforcer: ran in $ran of 3 modules (the build stopped before the others)"
elif [ -z "$missing_rules" ] && [ "$passes" -ge 6 ]; then
  pass "enforcer: Java 25, dependency convergence and banned test libraries passed in all 3 modules"
else
  fail "enforcer: rules missing from the build:${missing_rules:- check the enforcer configuration in pom.xml}"
fi

# 4. What ships: no test library on a runtime classpath, one commons-lang3 version
summary=""; problems=""
for module in stock-core stock-report; do
  list="$module/target/runtime-deps.txt"
  if [ ! -f "$list" ]; then problems="$problems $module (not listed: the build stopped first)"; continue; fi
  deps="$(sed -n -E 's/^ +([^: ]+):([^: ]+):[^: ]+:([^: ]+):[a-z]+.*/\2 \3/p' "$list" | tr '\n' ',' | sed 's/,$//; s/,/, /g' || true)"
  summary="$summary $module [${deps:-no libraries}],"
  if grep -q -E '^ +(org\.junit|org\.assertj)' "$list"; then problems="$problems $module (test library)"; fi
done
lang3="$(cat stock-*/target/runtime-deps.txt 2>/dev/null | sed -n -E 's/^ +org\.apache\.commons:commons-lang3:jar:([^:]+):.*/\1/p' | sort -u | tr '\n' ' ' | sed 's/ $//' || true)"
if [ -z "$problems" ] && [ -n "$lang3" ] && [ "${lang3// /}" = "$lang3" ]; then
  pass "runtime classpaths:${summary%,}; no test libraries, one commons-lang3 ($lang3)"
else
  fail "runtime classpaths:${problems:- more than one commons-lang3 version ($lang3)}"
fi

# 5. The stress test ran, and passed 20 runs in a row
stress="$(ls stock-core/target/surefire-reports/TEST-*StockCounterStress*.xml 2>/dev/null | head -n 1 || true)"
if [ -n "$stress" ]; then
  pass "the stress test ran: $(basename "$stress" .xml | sed 's/^TEST-//')"
  suite="$(grep -m 1 -o '<testsuite [^>]*>' "$stress" || true)"
  total="$(attr tests "$suite")"
  bad=$(( $(attr failures "$suite") + $(attr errors "$suite") + $(attr skipped "$suite") ))
  good=$(( total - bad ))
  if [ "$total" -ge "$runs" ] && [ "$bad" -eq 0 ]; then
    pass "stress test: $good of $runs runs in a row passed (200 customers on virtual threads, 100 units, 0 oversold)"
  else
    message="$(grep -m 1 -o '<failure message="[^"]*"' "$stress" | sed -e 's/^<failure message="//; s/"$//' \
      -e 's/&#10;/ /g; s/&quot;/"/g; s/&lt;/</g; s/&gt;/>/g; s/&amp;/\&/g' | tr -s ' ' || true)"
    fail "stress test: $good of $runs runs passed${message:+, first failure: $message}"
  fi
else
  fail "the stress test did not run: no Surefire report for StockCounterStress in stock-core/target/surefire-reports"
  fail "stress test: 0 of $runs runs passed"
fi

# 6. The unit tests
total=0; broken=0; classes=0
for report in stock-*/target/surefire-reports/TEST-*.xml; do
  [ -f "$report" ] || continue
  case "$report" in *StockCounterStress*) continue ;; esac
  suite="$(grep -m 1 -o '<testsuite [^>]*>' "$report" || true)"
  total=$(( total + $(attr tests "$suite") ))
  broken=$(( broken + $(attr failures "$suite") + $(attr errors "$suite") ))
  classes=$(( classes + 1 ))
done
noun="test classes"; [ "$classes" = 1 ] && noun="test class"
if [ "$total" -ge 6 ] && [ "$broken" -eq 0 ]; then
  pass "$total unit tests passed in $classes $noun"
else
  fail "unit tests: $total ran in $classes $noun, $broken failed (6 or more passing needed)"
fi

if [ "$failed" -eq 0 ]; then echo "PASS"; exit 0; fi
echo "FAIL"
exit 1
