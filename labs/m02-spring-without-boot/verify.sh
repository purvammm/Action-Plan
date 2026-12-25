#!/usr/bin/env bash
# Checks the lab "Spring without Boot" (labs/m02-spring-without-boot).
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
min_tests=14
test_classes="OrderEventsTest ProfilesTest ProxyTest SelfInvocationTest TimingAspectTest"

failed=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failed=$((failed + 1)); }
build_reason() { # the most useful line of a failed Maven log
  local line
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
first_problem() { # first_problem <log>: the first exception message, or the first line, shortened
  local line
  line="$(grep -m 1 -E 'Exception|Error' "$1" | sed -E 's/^Exception in thread "main" //; s/ defined in file \[[^]]*\]//g' || true)"
  if [ -z "$line" ]; then line="$(head -n 1 "$1")"; fi
  printf '%s\n' "$line" | cut -c 1-110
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

# 3. The tests that prove which calls pass through a proxy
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
missing=""
for class in $test_classes; do
  case " $seen " in *" $class "*) ;; *) missing="$missing $class" ;; esac
done
if [ "$passed" -ge "$min_tests" ] && [ "$broken" -eq 0 ] && [ -z "$missing" ]; then
  pass "$passed tests passed in the 5 test classes, 0 failed ($min_tests or more needed)"
else
  fail "$passed tests passed, $broken failed${missing:+, classes that did not run:$missing} ($min_tests or more passing and none failing needed)"
fi

# 4. Spring Framework only: no Spring Boot jar on the runtime classpath
classpath=""
if [ -f target/classpath.txt ]; then classpath="$(tr ':' '\n' < target/classpath.txt | sed 's#.*/##')"; fi
spring_ok=1
for jar in spring-context-7.1.1.jar spring-aop-7.1.1.jar aspectjweaver-1.9.27.jar; do
  printf '%s\n' "$classpath" | grep -q -x "$jar" || spring_ok=0
done
boot="$(printf '%s\n' "$classpath" | grep -c '^spring-boot' || true)"
if [ "$spring_ok" = 1 ] && [ "$boot" = 0 ]; then
  pass "Spring Framework only: spring-context 7.1.1, spring-aop 7.1.1 and aspectjweaver 1.9.27 on the runtime classpath, 0 Spring Boot jars"
else
  fail "runtime classpath (target/classpath.txt) needs spring-context 7.1.1, spring-aop 7.1.1 and aspectjweaver 1.9.27 and no Spring Boot jar"
fi

# 5. The application, started by hand with each profile
run_app() { # run_app <log> <java options...>
  local log="$1"; shift
  if [ -d target/classes ] && [ -f target/classpath.txt ]; then
    "$java_cmd" "$@" -cp "target/classes:$(cat target/classpath.txt)" in.rasoirush.checkout.CheckoutApp > "$log" 2>&1
  else
    echo "not run: the build did not package (no target/classpath.txt)" > "$log"
    return 1
  fi
}

dev_ok=0
if run_app "$work/dev.txt" -Dspring.profiles.active=dev; then dev_ok=1; fi
order_proxy="$(grep -c -E '^orderService +OrderService\$\$SpringCGLIB\$\$[0-9]+ +CGLIB proxy +target OrderService$' "$work/dev.txt" || true)"
pay_proxy="$(grep -c -E '^paySetuClient +\$Proxy[0-9]+ +JDK proxy +target FakePaySetuClient$' "$work/dev.txt" || true)"
importer="$(grep -c -E '^orderImporter +OrderImporter +not a proxy' "$work/dev.txt" || true)"
if [ "$dev_ok" = 1 ] && [ "$order_proxy" = 1 ] && [ "$pay_proxy" = 1 ] && [ "$importer" = 1 ]; then
  pass "app with dev: OrderService is a CGLIB proxy, PaySetuClient a JDK proxy around FakePaySetuClient, OrderImporter no proxy"
else
  fail "app with dev: $( [ "$dev_ok" = 1 ] && echo "unexpected proxies, see the first lines of the CheckoutApp output" || first_problem "$work/dev.txt")"
fi
placed="$(sed -n -E 's/^ +OrderService\.place +([0-9]+) calls.*/\1/p' "$work/dev.txt")"
sms="$(grep -c -E '^ +to [A-Za-z]+ +RR-' "$work/dev.txt" || true)"
if [ "$dev_ok" = 1 ] && [ "${placed:-0}" = 5 ] && [ "$sms" = 5 ]; then
  pass "app with dev: the aspect timed 5 of 5 place() calls (1 direct, 3 imported, 1 repeat) and the listener sent 5 SMS"
else
  fail "app with dev: the aspect timed ${placed:-0} of 5 place() calls and the listener sent $sms of 5 SMS"
fi

perf_ok=0
if run_app "$work/perf.txt" -Dspring.profiles.active=perf -Drasoi.paysetu.stub-delay-ms=200; then perf_ok=1; fi
perf="$(sed -n -E 's/^ +DelayedPaySetuClient\.collect +([0-9]+) calls, [0-9]+ failed, ([0-9]+) ms in total.*/\1 \2/p' "$work/perf.txt")"
perf_calls="${perf%% *}"; perf_ms="${perf##* }"
if [ "$perf_ok" = 1 ] && [ "${perf_calls:-0}" = 5 ] && [ "${perf_ms:-0}" -ge 1000 ]; then
  pass "app with perf: DelayedPaySetuClient answered 5 calls in $perf_ms ms (stub delay 200 ms from -Drasoi.paysetu.stub-delay-ms)"
else
  fail "app with perf: $( [ "$perf_ok" = 1 ] && echo "expected 5 DelayedPaySetuClient calls taking 1000 ms or more, got ${perf_calls:-0} in ${perf_ms:-0} ms" || first_problem "$work/perf.txt")"
fi

if run_app "$work/none.txt"; then none_ok=1; else none_ok=0; fi
refused="$(grep -c "No qualifying bean of type 'in.rasoirush.checkout.payment.PaySetuClient' available" "$work/none.txt" || true)"
if [ "$none_ok" = 0 ] && [ "$refused" -ge 1 ]; then
  pass "app without a profile: start-up fails with no PaySetuClient bean, so no fake can reach production"
else
  fail "app without a profile: expected start-up to fail with no PaySetuClient bean ($(first_problem "$work/none.txt"))"
fi

if [ "$failed" -eq 0 ]; then echo "PASS"; exit 0; fi
echo "FAIL"
exit 1
