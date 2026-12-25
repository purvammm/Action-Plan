#!/usr/bin/env bash
# Checks the lab "Rasoi Rush order rules" (labs/m01-order-rules).
#
#   ./verify.sh            checks starter/, where you work
#   ./verify.sh solution   checks the reference solution
#
# Prints one [PASS] or [FAIL] line per check and ends with PASS or FAIL.
# This lab needs no containers, so the script never calls Docker.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
which="${1:-starter}"
case "$which" in
  starter | solution) ;;
  *) echo "usage: ./verify.sh [starter|solution]" >&2; exit 2 ;;
esac
project="$here/$which"
min_tests=25
test_classes="DeliveryPromiseTest MoneyTest OrderLifecycleTest OrderTest PricingTest StockFanOutTest"

failed=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failed=$((failed + 1)); }
build_reason() { # the most useful line of a failed Maven log
  local line
  line="$(grep -m 1 -E '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' "$1" | sed -E 's/^\[ERROR\] .*\/([^/]+\.java)/\1/' || true)"
  if [ -n "$line" ]; then echo "compilation error: $line" | cut -c 1-120; return; fi
  line="$(grep -E '^\[ERROR\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$' "$1" | tail -n 1 | sed 's/^\[ERROR\] //' || true)"
  if [ -n "$line" ]; then echo "test failures ($line)"; return; fi
  line="$(grep -m 1 -E '^\[ERROR\] (Rule [0-9]+:|Failed to execute goal)' "$1" | sed 's/^\[ERROR\] //' || true)"
  echo "${line:-see target/verify-build.log}" | cut -c 1-120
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

# 2. Build and run every test from scratch
start=$(date +%s)
build_ok=0
if ./mvnw -B -ntp clean verify > "$work/build.log" 2>&1; then build_ok=1; fi
secs=$(( $(date +%s) - start ))
mkdir -p target && cp "$work/build.log" target/verify-build.log
if [ "$build_ok" = 1 ]; then
  pass "./mvnw verify: BUILD SUCCESS in ${secs} s"
else
  fail "./mvnw verify: BUILD FAILURE after ${secs} s, $(build_reason target/verify-build.log)"
fi

# 3. Count the tests from the Surefire reports
attr() { # attr <name> <testsuite start tag>: prints the attribute value, 0 if absent
  local found
  found="$(printf '%s' "$2" | sed -n "s/.* $1=\"\([^\"]*\)\".*/\1/p")"
  printf '%s' "${found:-0}"
}
total=0; broken=0; skipped=0; seen=""
for report in target/surefire-reports/TEST-*.xml; do
  [ -f "$report" ] || continue
  suite="$(grep -m 1 -o '<testsuite [^>]*>' "$report" || true)"
  total=$(( total + $(attr tests "$suite") ))
  broken=$(( broken + $(attr failures "$suite") + $(attr errors "$suite") ))
  skipped=$(( skipped + $(attr skipped "$suite") ))
  name="$(attr name "$suite")"
  seen="$seen ${name##*.}"
done
passed=$(( total - broken - skipped ))
if [ "$passed" -ge "$min_tests" ] && [ "$broken" -eq 0 ]; then
  pass "$passed tests passed, 0 failed ($min_tests or more needed)"
else
  fail "$passed tests passed, $broken failed, $skipped skipped ($min_tests or more passing and none failing needed)"
fi
missing=""
for class in $test_classes; do
  case " $seen " in *" $class "*) ;; *) missing="$missing $class" ;; esac
done
if [ -z "$missing" ]; then
  pass "all 6 test classes ran: $test_classes"
else
  fail "test classes that did not run:$missing"
fi

# 4. A plain Java library: nothing on the runtime classpath but the JDK
if ./mvnw -B -q -ntp org.apache.maven.plugins:maven-dependency-plugin:3.11.0:list \
     -DincludeScope=runtime -DoutputFile="$work/runtime.txt" > "$work/deps.log" 2>&1; then
  libraries="$(grep -c -E '^ +[^ ]+:[^ ]+:' "$work/runtime.txt" || true)"
  if [ "$libraries" = "0" ]; then
    pass "plain Java: the runtime classpath holds 0 libraries"
  else
    fail "plain Java: the runtime classpath holds $libraries libraries: $(grep -E '^ +[^ ]+:' "$work/runtime.txt" | tr -s ' ' | tr '\n' ' ')"
  fi
else
  fail "plain Java: ./mvnw dependency:list failed (see the POM)"
fi

# 5. The demo, end to end
if [ -d target/classes ] && "$java_cmd" -cp target/classes in.rasoirush.rules.Demo > "$work/demo.txt" 2>&1; then
  demo_ok=1
else
  demo_ok=0
fi
bill="$(grep -c -E 'total .?187\.75$' "$work/demo.txt" || true)"
delivered="$(grep -c 'Delivered\[took=PT18M, onTime=true\]' "$work/demo.txt" || true)"
refund="$(grep -c 'refund PAYSETU-UPI-9K4D' "$work/demo.txt" || true)"
fanout="$(sed -n 's/.*best answer: \([A-Z-]*\) with \([0-9]*\) units after \([0-9]*\) ms.*/\1 \2 \3/p' "$work/demo.txt")"
fan_store="${fanout%% *}"
fan_ms="${fanout##* }"
if [ "$demo_ok" = 1 ] && [ "$bill" = 1 ] && [ "$delivered" = 1 ] && [ "$refund" = 1 ] \
   && [ "$fan_store" = "PNQ-BANER" ] && [ "$fan_ms" -lt 900 ]; then
  pass "demo: bill 187.75, delivered in 18 min on time, late UPI payment refunded, best stock answer PNQ-BANER after $fan_ms ms (timeout 400 ms)"
else
  problem="$(grep -m 1 -E 'Exception|Error' "$work/demo.txt" | cut -c 1-110 || true)"
  if [ -z "$problem" ]; then
    problem="unexpected output, run: java -cp target/classes in.rasoirush.rules.Demo"
  fi
  fail "demo: $problem"
fi

if [ "$failed" -eq 0 ]; then echo "PASS"; exit 0; fi
echo "FAIL"
exit 1
