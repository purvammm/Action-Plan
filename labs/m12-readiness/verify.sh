#!/usr/bin/env bash
# verify.sh for lab-m12-readiness: the production-readiness review.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# Builds and tests both services, then checks every item of readiness/*.md: it must be ticked and
# its evidence must exist (files, lines, Markdown headings, tests that passed in this run). Then it
# checks the fixes themselves, one line per group of the checklist. Needs JDK 25; about two minutes.
# PostgreSQL 19: by default this script starts compose.yaml (profile db) with Docker and removes it
# again with "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you
# provide on localhost:RR_PG_PORT (default 5432) with the databases "catalogue" and "orders".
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
indent() { sed 's/^/        /'; }

log="$(mktemp "${TMPDIR:-/tmp}/verify-m12r.XXXXXX")"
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
    tail -n 5 "$log" | indent
    echo "FAIL"
    exit 1
  fi
fi
# Each service builds its own URL (.../catalogue, .../orders) from POSTGRES_PORT.
unset SPRING_DATASOURCE_URL SPRING_DATASOURCE_USERNAME SPRING_DATASOURCE_PASSWORD PAYSETU_SIGNING_KEY
export RR_EXTERNAL_SERVICES=true POSTGRES_PORT="$pg_port" POSTGRES_USER="$pg_user" POSTGRES_PASSWORD="$pg_password"

# 2. Build and test both services.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q -fae clean verify) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-*.xml; do
    [ -f "$file" ] || continue
    value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | sed -n '1p')"
    sum=$((sum + ${value:-0}))
  done
  echo "$sum"
}
first_problems() {
  awk '
    /^\[ERROR\] (Failures|Errors): *$/ { block = 1; next }
    block && /^\[ERROR\]   / { if (entry != "") print entry; entry = substr($0, 11); sub(/[ \t]+$/, "", entry); next }
    block && /^\[(ERROR|INFO|WARNING)\]/ { if (entry != "") print entry; entry = ""; block = 0; next }
    block { gsub(/^[ \t]+|[ \t]+$/, ""); if ($0 != "") entry = entry " " $0; next }
    /^\[ERROR\] .*\.java:\[[0-9]+,[0-9]+\]/ { print substr($0, 9) }
    END { if (entry != "") print entry }
  ' "$log" | awk '!seen[$0]++' | sed -n '1,3p' | cut -c1-200 | indent
}
tests="$(count tests)"
failed=$(( $(count failures) + $(count errors) ))
if [ "$build_status" -eq 0 ] && [ "$tests" -gt 0 ]; then
  pass "./mvnw verify: $tests tests in 2 services, 0 failed ($seconds s)"
else
  fail "./mvnw verify: $tests tests, $failed failed ($seconds s); first problems:"
  first_problems
fi

# test_status CLASS [METHOD]: passed, failed or missing, from the Surefire reports of this run.
test_status() {
  local file
  file="$(ls "$project"/*/target/surefire-reports/TEST-*."$1".xml 2>/dev/null | sed -n '1p' || true)"
  if [ -z "$file" ]; then echo missing; return; fi
  if [ -z "${2:-}" ]; then
    awk '/<testsuite / {
      t = $0; sub(/.* tests="/, "", t); sub(/".*/, "", t)
      f = $0; sub(/.* failures="/, "", f); sub(/".*/, "", f)
      e = $0; sub(/.* errors="/, "", e); sub(/".*/, "", e)
      print (t > 0 && f + e == 0) ? "passed" : "failed"; exit }' "$file"
    return
  fi
  awk -v m="$2" '
    /<testcase / { inside = index($0, "name=\"" m "\"") > 0; if (inside) { found = 1; if ($0 ~ /\/>[[:space:]]*$/) inside = 0 }; next }
    inside && /<(failure|error)/ { bad = 1 }
    inside && /<\/testcase>/ { inside = 0 }
    END { print found ? (bad ? "failed" : "passed") : "missing" }' "$file"
}
# slug: the anchor GitHub gives a Markdown heading.
slug() { tr '[:upper:]' '[:lower:]' <<<"$1" | sed 's/[^a-z0-9 _-]//g; s/ /-/g'; }

# 3. Every item of every readiness file: ticked, and every piece of evidence exists.
for review in "$project"/readiness/*.md; do
  name="readiness/$(basename "$review")"
  dir="$(dirname "$review")"
  items=0 ticked=0 empty=0 files=0 sections=0 passing=0
  first="" broken=""
  current="" group=""
  while IFS= read -r line || [ -n "$line" ]; do
    if [[ "$line" =~ ^##\ [0-9]+\.\ (.*)$ ]]; then group="${BASH_REMATCH[1]}"; continue; fi
    if [[ "$line" =~ ^-\ \[([\ xX])\]\ (.*)$ ]]; then
      items=$((items + 1))
      [ "${BASH_REMATCH[1]}" != " " ] && ticked=$((ticked + 1))
      current="$group: ${BASH_REMATCH[2]}"
      if [ "${BASH_REMATCH[1]}" = " " ] && [ -z "$first" ]; then first="not ticked: $current"; fi
      continue
    fi
    [[ "$line" =~ ^[[:space:]]+Evidence:(.*)$ ]] || continue
    evidence="${BASH_REMATCH[1]}"
    refs=0
    while IFS= read -r target; do
      [ -n "$target" ] || continue
      refs=$((refs + 1))
      path="${target%%#*}"; frag=""; [[ "$target" == *"#"* ]] && frag="${target#*#}"
      if [ ! -f "$dir/$path" ]; then broken="$broken; $target (no such file)"; continue; fi
      if [[ "$frag" =~ ^L([0-9]+)(-L([0-9]+))?$ ]]; then
        last="${BASH_REMATCH[3]:-${BASH_REMATCH[1]}}"
        length="$(wc -l <"$dir/$path" | tr -d ' ')"
        if [ "$last" -gt "$length" ] || [ "${BASH_REMATCH[1]}" -gt "$last" ]; then broken="$broken; $target (the file has $length lines)"; continue; fi
        files=$((files + 1))
      elif [ -n "$frag" ]; then
        found=no
        while IFS= read -r heading; do [ "$(slug "$heading")" = "$frag" ] && found=yes; done \
          < <(sed -n 's/^#\{1,6\} \(.*\)$/\1/p' "$dir/$path")
        if [ "$found" = no ]; then broken="$broken; $target (no such heading)"; continue; fi
        sections=$((sections + 1))
      else
        files=$((files + 1))
      fi
    done < <(grep -oE '\]\([^)]*\)' <<<"$evidence" | sed 's/^](//; s/)$//' || true)
    while IFS= read -r ref; do
      [ -n "$ref" ] || continue
      refs=$((refs + 1))
      class="${ref%%#*}"; method=""; [[ "$ref" == *"#"* ]] && method="${ref#*#}"
      status="$(test_status "$class" "$method")"
      if [ "$status" = passed ]; then passing=$((passing + 1)); else broken="$broken; test:$ref ($status)"; fi
    done < <(grep -o '`test:[A-Za-z0-9_#]*`' <<<"$evidence" | sed 's/^`test://; s/`$//' || true)
    if [ "$refs" -eq 0 ]; then
      empty=$((empty + 1))
      [ -z "$first" ] && first="no evidence: $current"
    fi
  done <"$review"
  broken="${broken#; }"
  if [ "$items" -gt 0 ] && [ "$ticked" -eq "$items" ] && [ "$empty" -eq 0 ] && [ -z "$broken" ]; then
    pass "$name: $ticked of $items items ticked, each with evidence: $files file links, $sections runbook sections, $passing passing tests"
  else
    fail "$name: $ticked of $items items ticked, $empty without evidence${broken:+, evidence not found: $(cut -c1-160 <<<"$broken")}"
    [ -n "$first" ] && echo "        first: $(cut -c1-150 <<<"$first")"
  fi
done

# 4. The fixes themselves, one line per group of the checklist.
op="$project/order-service/src/main/resources/application.properties"
cp="$project/catalogue-service/src/main/resources/application.properties"
has() { grep -q "^$2" "$1" 2>/dev/null; }
said() { grep -o ">> $1.*" "$log" | sed -n '1p' | sed "s/^>> //" || true; }
group() { # NAME STATUS MESSAGE-IF-PASSED MESSAGE-IF-FAILED
  if [ "$2" = ok ]; then pass "$1: $3"; else fail "$1: $4"; fi
}

missing=""
for key in catalogue.connect-timeout catalogue.read-timeout paysetu.connect-timeout paysetu.read-timeout; do
  has "$op" "spring.http.serviceclient.$key=" || missing="$missing spring.http.serviceclient.$key"
done
for file in "$op" "$cp"; do has "$file" "spring.datasource.hikari.connection-timeout=" || missing="$missing hikari.connection-timeout($(basename "$(dirname "$(dirname "$(dirname "$(dirname "$file")")")")"))"; done
status=ok; [ -z "$missing" ] && [ "$(test_status TimeoutTest)" = passed ] || status=bad
group "Timeouts" "$status" "$(said 'PaySetu hanging'); $(said 'catalogue-service hanging')" \
  "TimeoutTest $(test_status TimeoutTest)${missing:+; missing:$missing}"

group "Retries" "$([ "$(test_status RetryTest)" = passed ] && echo ok)" "$(said 'PaySetu answered 503'); a 401 was not retried" \
  "RetryTest $(test_status RetryTest): a retried collect needs the same Idempotency-Key, and a 4xx must not be retried"

group "Idempotency" "$([ "$(test_status IdempotencyTest)" = passed ] && echo ok)" \
  "a retried POST /orders returned the same order, a failed payment was resumed, a request without a key got 400 (IdempotencyTest)" \
  "IdempotencyTest $(test_status IdempotencyTest)"

probes=""
for module in catalogue-service order-service; do
  report="$(ls "$project/$module"/target/surefire-reports/TEST-*.ProbesTest.xml 2>/dev/null | sed -n '1p' || true)"
  [ -n "$report" ] && grep -q ' failures="0"' "$report" && grep -q ' errors="0"' "$report" || probes="$probes $module"
done
group "Probes" "$([ -z "$probes" ] && echo ok)" "liveness is the process only and readiness includes PostgreSQL, in both services (ProbesTest)" \
  "ProbesTest failed in$probes: liveness must not include db, readiness must"

status=ok; for file in "$op" "$cp"; do has "$file" "logging.structured.format.console=" || status=bad; done
[ "$(test_status LogPrivacyTest)" = passed ] || status=bad
group "Logs" "$status" "structured JSON in both services; the checkout log names the order, not the UPI ID (LogPrivacyTest)" \
  "logging.structured.format.console in both services, and no UPI ID in the logs: LogPrivacyTest $(test_status LogPrivacyTest)"

group "Metrics" "$([ "$(test_status SearchMetricsTest)" = passed ] && echo ok)" "$(said '30 different searches') (SearchMetricsTest)" \
  "$(said '30 different searches'): tag by outcome, never by query (SearchMetricsTest $(test_status SearchMetricsTest))"

status=ok; for file in "$op" "$cp"; do has "$file" 'management.tracing.sampling.probability=${TRACING_SAMPLING_PROBABILITY:' || status=bad; done
[ "$(test_status TracePropagationTest)" = passed ] || status=bad
group "Traces" "$status" "traceparent reaches catalogue-service (TracePropagationTest); sampling comes from TRACING_SAMPLING_PROBABILITY in both services" \
  "TracePropagationTest $(test_status TracePropagationTest); set management.tracing.sampling.probability=\${TRACING_SAMPLING_PROBABILITY:0.1} in both services"

sections=""
for wanted in order-service.md#checkoutp99slow order-service.md#highservererrorratio catalogue-service.md#searchp95slow \
    catalogue-service.md#highservererrorratio README.md#rasoiservicedown; do
  file="$project/runbooks/${wanted%%#*}"; found=no
  if [ -f "$file" ]; then
    while IFS= read -r heading; do [ "$(slug "$heading")" = "${wanted#*#}" ] && found=yes; done < <(sed -n 's/^## \(.*\)$/\1/p' "$file")
  fi
  [ "$found" = yes ] || sections="$sections $wanted"
done
group "Runbooks" "$([ -z "$sections" ] && echo ok)" "a section for every alert of both services (CheckoutP99Slow, SearchP95Slow, HighServerErrorRatio, RasoiServiceDown)" \
  "runbooks/ has no section for:$sections"

leaked="$( (grep -rlE 'psk_live_[A-Za-z0-9]{8,}' "$project" --include='*.properties' --include='*.java' --include='*.yaml' \
  --include='*.yml' --include='*.md' 2>/dev/null || true) | (grep -v '/target/' || true) | wc -l | tr -d ' ')"
status=ok; [ "$leaked" -eq 0 ] && has "$op" 'paysetu.signing-key=${PAYSETU_SIGNING_KEY}$' && [ "$(test_status SecretsTest)" = passed ] || status=bad
group "Secrets" "$status" "no PaySetu key in the repository; without PAYSETU_SIGNING_KEY order-service refuses to start (SecretsTest)" \
  "a PaySetu key in $leaked file(s); SecretsTest $(test_status SecretsTest): paysetu.signing-key=\${PAYSETU_SIGNING_KEY} with no default"

group "Safe migrations" "$([ "$(test_status MigrationLintTest)" = passed ] && echo ok)" "$(said '[0-9]* migrations checked'); Flyway applied them to PostgreSQL in the tests" \
  "$(said '[0-9]* migrations checked' | cut -c1-160)"

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
