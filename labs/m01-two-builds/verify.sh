#!/usr/bin/env bash
# Checks the lab "One build, two tools" (labs/m01-two-builds).
#
#   ./verify.sh            checks starter/, where you work
#   ./verify.sh solution   checks the reference solution
#
# Both builds run in a fresh copy of the project with no target/, build/ or
# .gradle/ folders, as after a clean clone. Prints one [PASS] or [FAIL] line
# per check and ends with PASS or FAIL. This lab needs no containers, so the
# script never calls Docker.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
which="${1:-starter}"
case "$which" in
  starter | solution) ;;
  *) echo "usage: ./verify.sh [starter|solution]" >&2; exit 2 ;;
esac
project="$here/$which"
jars="com.fasterxml.jackson.core:jackson-annotations:2.21 tools.jackson.core:jackson-core:3.1.9 tools.jackson.core:jackson-databind:3.1.9"
test_libraries='junit|assertj|byte-buddy|opentest4j|apiguardian'

failed=0
pass() { echo "[PASS] $*"; }
fail() { echo "[FAIL] $*"; failed=$((failed + 1)); }
build_reason() { # the most useful line of a failed Maven log
  local line
  line="$(grep -m 1 -E "^\[ERROR\] .*'dependencies\.dependency\.version' .* is missing" "$1" | sed -E "s/^\[ERROR\] *//; s/ @ line.*//" || true)"
  if [ -n "$line" ]; then echo "$line" | cut -c 1-120; return; fi
  line="$(grep -m 1 -E '^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]' "$1" | sed -E 's/^\[ERROR\] .*\/([^/]+\.java)/\1/' || true)"
  if [ -n "$line" ]; then echo "compilation error: $line" | cut -c 1-120; return; fi
  line="$(grep -E '^\[ERROR\] Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$' "$1" | tail -n 1 | sed 's/^\[ERROR\] //' || true)"
  if [ -n "$line" ]; then echo "test failures ($line)"; return; fi
  line="$(grep -m 1 -E '^\[ERROR\] (Rule [0-9]+:|Failed to execute goal)' "$1" | sed 's/^\[ERROR\] //' || true)"
  echo "${line:-see the Maven log}" | cut -c 1-120
}
attr() { # attr <name> <testsuite start tag>: prints the attribute value, 0 if absent
  local found
  found="$(printf '%s' "$2" | sed -n "s/.* $1=\"\([^\"]*\)\".*/\1/p")"
  printf '%s' "${found:-0}"
}
count_tests() { # count_tests <glob of report folders>: prints "<total> <broken> <reports>"
  local total=0 broken=0 reports=0 report suite
  for report in $1; do
    [ -f "$report" ] || continue
    suite="$(grep -m 1 -o '<testsuite [^>]*>' "$report" || true)"
    total=$(( total + $(attr tests "$suite") - $(attr skipped "$suite") ))
    broken=$(( broken + $(attr failures "$suite") + $(attr errors "$suite") ))
    reports=$(( reports + 1 ))
  done
  echo "$total $broken $reports"
}
components() { # components <bom.json>: group:name:version of every jar and project, sorted
  { grep -o '"purl" *: *"pkg:maven/[^"]*"' "$1" || true; } | { grep -v 'type=pom' || true; } \
    | sed -E 's/.*"pkg:maven\/([^/]+)\/([^@]+)@([^?"]+).*/\1:\2:\3/' | LC_ALL=C sort -u
}
third_party() { { grep -v '^in\.rasoirush:' || true; } | tr '\n' ' ' | sed 's/ $//'; }

work="$(mktemp -d "${TMPDIR:-/tmp}/rr-verify.XXXXXX")"
trap 'rm -rf "$work"' EXIT

# 1. The JDK that both wrappers will use
java_cmd="java"
if [ -n "${JAVA_HOME:-}" ]; then java_cmd="$JAVA_HOME/bin/java"; fi
java_version="$("$java_cmd" -version 2>&1 | sed -n 's/.*version "\([^"]*\)".*/\1/p' | head -n 1 || true)"
if [ "${java_version%%.*}" = "25" ]; then
  pass "Java 25 ($java_version)"
else
  fail "Java 25 is needed, found: ${java_version:-no java on PATH or JAVA_HOME}"
fi

# A clean copy: no build output from earlier runs
copy="$work/$which"
mkdir -p "$copy"
cp -R "$project/." "$copy/"
find "$copy" -type d \( -name target -o -name build -o -name .gradle \) -prune -exec rm -rf {} +
cd "$copy"

# 2. Maven: build, enforcer rules, BOM imports, tests, SBOM
start=$(date +%s)
maven_ok=0
if ./mvnw -B -ntp verify > "$work/maven.log" 2>&1; then maven_ok=1; fi
secs=$(( $(date +%s) - start ))
mkdir -p "$project/target" && cp "$work/maven.log" "$project/target/verify-maven.log"
if [ "$maven_ok" = 1 ]; then
  pass "./mvnw verify in a clean copy: BUILD SUCCESS in ${secs} s"
else
  fail "./mvnw verify in a clean copy: BUILD FAILURE after ${secs} s, $(build_reason "$work/maven.log")"
fi

missing_rules=""
for rule in RequireJavaVersion RequireMavenVersion DependencyConvergence RequireUpperBoundDeps BannedDependencies; do
  grep -q -E "Rule [0-9]+: [a-z.]*\.$rule passed" "$work/maven.log" || missing_rules="$missing_rules $rule"
done
if [ -z "$missing_rules" ] && ! grep -q -E 'Rule [0-9]+: .* failed' "$work/maven.log"; then
  pass "enforcer: 5 rules passed (Java 25, Maven 3.9+, dependency convergence, upper bounds, banned dependencies)"
else
  fail "enforcer: rules that did not pass:${missing_rules:- see target/verify-maven.log}"
fi

flat_pom="$(tr -d ' \t\r\n' < pom.xml | sed 's/<dependency>/\
<dependency>/g')"
imports=""
for bom in jackson-bom junit-bom; do
  if printf '%s\n' "$flat_pom" | grep "<artifactId>$bom</artifactId>" | grep -q '<scope>import</scope>'; then
    imports="$imports $bom"
  fi
done
if [ "$imports" = " jackson-bom junit-bom" ]; then
  pass "pom.xml imports both BOMs (scope import): tools.jackson:jackson-bom, org.junit:junit-bom"
else
  fail "pom.xml must import tools.jackson:jackson-bom and org.junit:junit-bom with <scope>import</scope> (found:${imports:- none})"
fi

read -r m_tests m_broken m_reports <<< "$(count_tests '*/target/surefire-reports/TEST-*.xml')"
if [ "$maven_ok" = 1 ] && [ "$m_tests" -gt 0 ] && [ "$m_broken" -eq 0 ]; then
  pass "Maven ran $m_tests tests in $m_reports test classes, 0 failed"
else
  fail "Maven ran $m_tests tests in $m_reports test classes, $m_broken failed"
fi

maven_jars=""
if [ -f order-cli/target/bom.json ] && [ -f target/bom.json ]; then
  maven_components="$(components order-cli/target/bom.json)"
  maven_jars="$(printf '%s\n' "$maven_components" | third_party)"
  has_rules="$(printf '%s\n' "$maven_components" | grep -c '^in\.rasoirush:order-rules:' || true)"
  if [ "$maven_jars" = "$jars" ] && [ "$has_rules" = 1 ] && ! grep -q -E "$test_libraries" order-cli/target/bom.json; then
    pass "Maven SBOM order-cli/target/bom.json: order-rules plus $maven_jars, no test libraries (aggregate in target/bom.json)"
  else
    fail "Maven SBOM order-cli/target/bom.json lists: $(printf '%s\n' "$maven_components" | tr '\n' ' ')"
  fi
else
  fail "Maven SBOM missing: expected target/bom.json and order-cli/target/bom.json from the CycloneDX plugin"
fi

# 3. Gradle: build twice for the configuration cache, tests, catalogue, SBOM
./gradlew --no-daemon -q help > "$work/gradle-help.log" 2>&1 || true   # compiles the build scripts once
start=$(date +%s)
gradle_ok=0
if ./gradlew --no-daemon build cyclonedxBom > "$work/gradle1.log" 2>&1; then gradle_ok=1; fi
secs=$(( $(date +%s) - start ))
cp "$work/gradle1.log" "$project/target/verify-gradle.log"
tasks1="$(grep -m 1 -E 'actionable tasks?:' "$work/gradle1.log" || true)"
if [ "$gradle_ok" = 1 ] && grep -q 'Configuration cache entry stored' "$work/gradle1.log"; then
  pass "./gradlew build cyclonedxBom in a clean copy: BUILD SUCCESSFUL in ${secs} s ($tasks1), configuration cache entry stored"
elif [ "$gradle_ok" = 1 ]; then
  fail "./gradlew build passed but stored no configuration cache entry (set org.gradle.configuration-cache=true)"
else
  reason="$(sed -n '/^\* What went wrong:/,/^$/p' "$work/gradle1.log" | sed '1d;/^$/d' | tail -n 1 | sed 's/^ *//' | cut -c 1-110 || true)"
  fail "./gradlew build cyclonedxBom in a clean copy: BUILD FAILED after ${secs} s: ${reason:-see target/verify-gradle.log}"
fi

if [ "$gradle_ok" = 1 ] && ./gradlew --no-daemon build cyclonedxBom > "$work/gradle2.log" 2>&1 \
   && grep -q 'Configuration cache entry reused' "$work/gradle2.log"; then
  pass "second Gradle run: configuration cache entry reused, $(grep -m 1 -E 'actionable tasks?:' "$work/gradle2.log")"
else
  fail "second Gradle run did not reuse the configuration cache entry"
fi

read -r g_tests g_broken g_reports <<< "$(count_tests '*/build/test-results/test/TEST-*.xml')"
if [ "$gradle_ok" = 1 ] && [ "$g_tests" -gt 0 ] && [ "$g_broken" -eq 0 ] && [ "$g_tests" = "$m_tests" ]; then
  pass "Gradle ran $g_tests tests in $g_reports test classes, 0 failed, the same count as Maven"
else
  fail "Gradle ran $g_tests tests in $g_reports test classes, $g_broken failed (Maven ran $m_tests)"
fi

scripts="settings.gradle.kts build.gradle.kts order-rules/build.gradle.kts order-cli/build.gradle.kts"
pinned="$(cat $scripts 2>/dev/null | grep -c -E '"[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+:[0-9][^"]*"|\) version "' || true)"
if [ -f gradle/libs.versions.toml ] && [ "$pinned" = 0 ]; then
  pass "version catalogue: every version in gradle/libs.versions.toml, 0 hard-coded in the 4 build scripts"
else
  fail "version catalogue: $pinned hard-coded versions in the build scripts (move them to gradle/libs.versions.toml)"
fi

gradle_jars=""
if [ -f build/reports/cyclonedx/bom.json ]; then
  gradle_components="$(components build/reports/cyclonedx/bom.json)"
  gradle_jars="$(printf '%s\n' "$gradle_components" | third_party)"
  projects="$(printf '%s\n' "$gradle_components" | grep -c -E '^in\.rasoirush:order-(rules|cli):' || true)"
  if [ "$gradle_jars" = "$jars" ] && [ "$projects" = 2 ] && ! grep -q -E "$test_libraries" build/reports/cyclonedx/bom.json; then
    pass "Gradle SBOM build/reports/cyclonedx/bom.json: order-cli, order-rules plus $gradle_jars, no test libraries"
  else
    fail "Gradle SBOM build/reports/cyclonedx/bom.json lists: $(printf '%s\n' "$gradle_components" | tr '\n' ' ')"
  fi
else
  fail "Gradle SBOM missing: expected build/reports/cyclonedx/bom.json from ./gradlew cyclonedxBom"
fi

if [ -n "$maven_jars" ] && [ "$maven_jars" = "$gradle_jars" ]; then
  pass "both SBOMs list the same 3 third-party jars"
else
  fail "the SBOMs disagree: Maven [${maven_jars}] Gradle [${gradle_jars}]"
fi

if [ "$failed" -eq 0 ]; then echo "PASS"; exit 0; fi
echo "FAIL"
exit 1
