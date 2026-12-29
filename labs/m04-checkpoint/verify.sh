#!/usr/bin/env bash
# Checks the M4 checkpoint practical "Two endpoints from an OpenAPI spec" (labs/m04-checkpoint).
#
#   ./verify.sh            checks starter/, where you work
#   ./verify.sh solution   checks the model solution
#
# Prints one [PASS] or [FAIL] line per check and ends with PASS or FAIL. The practical needs JDK 25
# and nothing else: no database, no containers, so the script never calls Docker.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
which="${1:-starter}"
case "$which" in
  starter | solution) ;;
  *) echo "usage: ./verify.sh [starter|solution]" >&2; exit 2 ;;
esac
project="$here/$which"

failures=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failures=$((failures + 1)); }
work="$(mktemp -d "${TMPDIR:-/tmp}/verify-cp-m04.XXXXXX")"
trap 'rm -rf "$work"' EXIT

# 1. The JDK that ./mvnw will use
java_cmd="java"
if [ -n "${JAVA_HOME:-}" ]; then java_cmd="$JAVA_HOME/bin/java"; fi
java_version="$("$java_cmd" -version 2>&1 | sed -n 's/.*version "\([^"]*\)".*/\1/p' | head -n 1 || true)"
if [ "${java_version%%.*}" = "25" ]; then
  pass "Java 25 ($java_version)"
else
  fail "Java 25 is needed, found: ${java_version:-no java on PATH or JAVA_HOME}"
fi

# 2. The specification and the acceptance tests are fixed: you implement them, you do not edit them.
# SHA-256 of each file with line endings normalised to LF, so a Windows checkout gives the same hash.
sha256() {
  if command -v sha256sum >/dev/null 2>&1; then tr -d '\r' <"$1" | sha256sum | cut -d ' ' -f 1
  else tr -d '\r' <"$1" | shasum -a 256 | cut -d ' ' -f 1; fi
}
given="
e9e5269e03b87db06d135d82bebdf10a22d3bb6ebfe4094f671976be7ae261e4 openapi.yaml
b4c3b71ca89046283dbf0603d7eaca08b43dbaf45e6150b95ffb57df8c188067 src/test/java/in/rasoirush/order/AcceptanceTest.java
976beb3535b61b5721920b74e3f5fd11fb3d39722efccf0cbc8e245021d8d1af src/test/java/in/rasoirush/order/ListDeliverySlotsTest.java
95894f663f3160073fe76e65e92d3e83d9147013ba1f2ff348780487664b4c85 src/test/java/in/rasoirush/order/ReserveDeliverySlotTest.java
6d7a161b7835b6c72830d920fbef44f5a49bdbe0020a6bcd97b15f402b28e0ad src/test/java/in/rasoirush/order/ProblemDetailsTest.java"
changed=""
checked=0
while read -r hash file; do
  [ -n "$file" ] || continue
  checked=$((checked + 1))
  if [ ! -f "$project/$file" ]; then changed="$changed $file (missing)"
  elif [ "$(sha256 "$project/$file")" != "$hash" ]; then changed="$changed $file"; fi
done <<<"$given"
if [ -z "$changed" ]; then
  pass "openapi.yaml and the $(( checked - 1 )) acceptance test files are as given"
else
  fail "changed:$changed; the specification and the acceptance tests are fixed (restore them with git checkout)"
fi

# 3. Build and run the acceptance tests. Failed tests do not stop the build; the reports decide.
start=$(date +%s)
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$work/build.log" 2>&1
build_status=$?
set -e
secs=$(( $(date +%s) - start ))
reports="$project/target/surefire-reports"
attr() { # attr NAME CLASS: one attribute of a test class's <testsuite>, 0 when the report is missing
  local file="$reports/TEST-in.rasoirush.order.$2.xml" value=""
  [ -f "$file" ] && value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | head -n 1)"
  echo "${value:-0}"
}
if [ "$build_status" -eq 0 ]; then
  pass "./mvnw verify: BUILD SUCCESS in ${secs} s"
else
  fail "./mvnw verify: BUILD FAILURE after ${secs} s; the first compiler errors:"
  grep -E '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' "$work/build.log" | head -n 3 | sed -E 's#^\[ERROR\] .*/(src/)#        \1#' | cut -c1-200 || true
fi

# first_failure CLASS: the first failed test of a class and its message, from the Surefire report
first_failure() {
  local file="$reports/TEST-in.rasoirush.order.$1.xml"
  [ -f "$file" ] || return 0
  awk '/<testcase / { match($0, /name="[^"]*"/); name = substr($0, RSTART + 6, RLENGTH - 7) }
       /<(failure|error) / { if (match($0, /message="[^"]*"/)) msg = substr($0, RSTART + 9, RLENGTH - 10); print name ": " msg; exit }' "$file" |
    sed -e 's/&#10;/ /g; s/&quot;/"/g; s/&lt;/</g; s/&gt;/>/g; s/&amp;/\&/g' | tr -s ' ' | cut -c1-180
}
check_class() { # check_class CLASS LABEL
  local tests bad
  tests="$(attr tests "$1")"
  bad=$(( $(attr failures "$1") + $(attr errors "$1") + $(attr skipped "$1") ))
  if [ "$tests" -gt 0 ] && [ "$bad" -eq 0 ]; then
    pass "$2: $tests of $tests acceptance tests pass"
  else
    fail "$2: $(( tests - bad )) of $tests acceptance tests pass; first failure:"
    echo "        $(first_failure "$1")"
  fi
}
check_class ListDeliverySlotsTest "listDeliverySlots, GET /stores/{storeCode}/delivery-slots"
check_class ReserveDeliverySlotTest "reserveDeliverySlot, POST /stores/{storeCode}/slot-reservations"
check_class ProblemDetailsTest "every problem detail (problem+json, instance, no internals)"

if [ "$failures" -eq 0 ]; then echo "PASS"; exit 0; fi
echo "FAIL"
exit 1
