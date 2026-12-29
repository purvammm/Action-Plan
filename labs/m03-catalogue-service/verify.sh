#!/usr/bin/env bash
# verify.sh for lab-m03-catalogue-service: catalogue-service with a correlation-ID starter.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19: by default this script starts compose.yaml with Docker and removes it again with
# "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you provide on
# localhost:RR_PG_PORT (default 5432) with a database "catalogue" (CI and the course sandbox).
# The service runs from its real jar, behind tools/DbRelay.java, which the script stops and starts
# again to cut PostgreSQL off; the database itself keeps running. Settings from .env are read.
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

work="$(mktemp -d "${TMPDIR:-/tmp}/verify-m03.XXXXXX")"
compose() { docker compose -f "$here/compose.yaml" --profile db "$@"; }
use_docker=false
relay_pid=""
app_pid=""
cleanup() {
  if [ -n "$app_pid" ]; then kill "$app_pid" >/dev/null 2>&1 || true; fi
  if [ -n "$relay_pid" ]; then kill "$relay_pid" >/dev/null 2>&1 || true; fi
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -rf "$work"
}
trap cleanup EXIT

# Milliseconds since the epoch: GNU date, or perl on macOS.
now_ms() {
  local ms
  ms="$(date +%s%3N 2>/dev/null || true)"
  case "$ms" in
    *[!0-9]* | "") perl -MTime::HiRes=time -e 'printf "%d\n", time * 1000' ;;
    *) echo "$ms" ;;
  esac
}
# took START_MS: "350 ms" below a second, "2.0 s" from one second up.
took() {
  awk -v start="$1" -v now="$(now_ms)" 'BEGIN { d = now - start; if (d < 1000) printf "%d ms", d; else printf "%.1f s", d / 1000 }'
}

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

# 2. Build and test both modules. Failed tests do not stop the build, so every test runs and the
# jar is packaged; the Surefire reports decide.
log="$work/build.log"
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))

# count ATTRIBUTE: sums a <testsuite> attribute over the Surefire XML reports of both modules.
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-*.xml; do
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
tests="$(count tests)"
failed=$(( $(count failures) + $(count errors) ))
if [ "$build_status" -eq 0 ] && [ "$tests" -gt 0 ] && [ "$failed" -eq 0 ]; then
  pass "./mvnw verify: $tests tests in 2 modules, 0 failed ($seconds s)"
else
  fail "./mvnw verify: $tests tests, $failed failed ($seconds s); first problems:"
  first_problems
fi

# 3. The real jar. If a test class does not compile, package the service without the tests.
jar="$project/catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar"
if [ ! -f "$jar" ]; then
  (cd "$project" && ./mvnw -B -q package -Dmaven.test.skip=true) >"$work/package.log" 2>&1 || true
fi
if [ ! -f "$jar" ]; then
  fail "no jar to start: the main code does not compile (see the first problems above)"
  echo "FAIL"
  exit 1
fi

relay_port_file="$work/relay.port"
start_relay() {   # start_relay LISTEN_PORT: the database is reachable through the relay
  rm -f "$relay_port_file"
  java "$here/tools/DbRelay.java" "$1" localhost "$pg_port" "$relay_port_file" >"$work/relay.log" 2>&1 &
  relay_pid=$!
  local i
  for i in $(seq 1 150); do
    [ -s "$relay_port_file" ] && return 0
    sleep 0.1
  done
  return 1
}
stop_relay() {    # every connection through the relay breaks, and new ones are refused
  kill "$relay_pid" >/dev/null 2>&1 || true
  wait "$relay_pid" 2>/dev/null || true
  relay_pid=""
}
if ! start_relay 0; then
  fail "tools/DbRelay.java did not start: $(tail -n 1 "$work/relay.log")"
  echo "FAIL"
  exit 1
fi
relay_port="$(tr -d '[:space:]' <"$relay_port_file")"

app_log="$work/app.log"
SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$relay_port/catalogue" \
  java -jar "$jar" --server.port=0 --spring.profiles.active=prod >"$app_log" 2>"$work/app.err" &
app_pid=$!
app_port=""
for _ in $(seq 1 900); do
  app_port="$(sed -n 's/.*Tomcat started on port \([0-9][0-9]*\).*/\1/p' "$app_log" | head -n 1)"
  [ -n "$app_port" ] && break
  kill -0 "$app_pid" 2>/dev/null || break
  sleep 0.1
done
if [ -z "$app_port" ]; then
  fail "catalogue-service did not start with --spring.profiles.active=prod; the end of its output:"
  tail -n 5 "$app_log" "$work/app.err" | cut -c1-200 | sed 's/^/        /'
  echo "FAIL"
  exit 1
fi
base="http://localhost:$app_port"

# Boot's start-up line: The following 3 profiles are active: "prod", "json-logs", "pg-large-pool"
profiles="$(grep -o 'are active: [^}]*' "$app_log" | head -n 1 | sed 's/^are active: //; s/\\"//g; s/".*//' || true)"
case "$profiles" in
  *prod*json-logs*pg-large-pool*) pass "profile group: --spring.profiles.active=prod started with $profiles" ;;
  *) fail "profile group: expected prod, json-logs, pg-large-pool; the log says: ${profiles:-no active profiles}" ;;
esac

# status URL [curl options...]: prints the HTTP status code (000 when nothing answered in time)
status() {
  local url="$1"
  shift
  curl -s -o "$work/body" -w '%{http_code}' --max-time 10 "$@" "$url" 2>/dev/null || true
}
header_value() { tr -d '\r' <"$work/headers" | awk -v name="$1" 'tolower($1) == tolower(name ":") { print $2 }' | tail -n 1; }

# 4. Two requests: one with the gateway's correlation ID and a bearer token, one without either.
sent_id="c-7f3a9c21-baner"
token="rr-demo-token-7f3a9c21"
code_a="$(status "$base/products/RR-SKU-0042" -D "$work/headers" -H "X-Correlation-Id: $sent_id" -H "Authorization: Bearer $token")"
echo_a="$(header_value X-Correlation-Id)"
code_b="$(status "$base/products/RR-SKU-0107" -D "$work/headers")"
echo_b="$(header_value X-Correlation-Id)"

# 5. Readiness waits for PostgreSQL; liveness never asks it.
ready="$(status "$base/actuator/health/readiness")"
ready_body="$(cat "$work/body")"
live="$(status "$base/actuator/health/liveness")"
if [ "$ready" = "200" ] && [ "$live" = "200" ]; then
  case "$ready_body" in
    *'"db":{"status":"UP"}'*) pass "PostgreSQL reachable: readiness 200 (db UP), liveness 200" ;;
    *) pass "PostgreSQL reachable: readiness 200, liveness 200 (readiness does not list db)" ;;
  esac
else
  fail "PostgreSQL reachable, yet readiness answered $ready and liveness $live"
fi

stop_relay
cut_at="$(now_ms)"
went_down=false
ready="000"
while [ "$(( $(now_ms) - cut_at ))" -lt 15000 ]; do
  ready="$(status "$base/actuator/health/readiness")"
  if [ "$ready" = "503" ]; then went_down=true; break; fi
  sleep 0.25
done
down_after="$(took "$cut_at")"
ready_body="$(cat "$work/body" 2>/dev/null || true)"
live="$(status "$base/actuator/health/liveness")"
product_at="$(now_ms)"
code_c="$(status "$base/products/RR-SKU-0311")"
product_took="$(took "$product_at")"
product_note="GET /products/RR-SKU-0311 $code_c in $product_took"
[ "$code_c" = "000" ] && product_note="GET /products/RR-SKU-0311 gave no answer within 10 s"
if [ "$went_down" = "true" ] && [ "$live" = "200" ]; then
  case "$ready_body" in
    *'"db":{"status":"DOWN"}'*) pass "PostgreSQL unreachable: readiness 503 (db DOWN) after $down_after, liveness 200, $product_note" ;;
    *) pass "PostgreSQL unreachable: readiness 503 after $down_after, liveness 200, $product_note" ;;
  esac
elif [ "$went_down" = "true" ]; then
  fail "PostgreSQL unreachable: readiness 503, but liveness answered $live: a database blip would restart the pod"
else
  case "$ready_body" in
    *'"db"'*) fail "PostgreSQL unreachable for 15 s, yet readiness answered $ready (liveness $live), $product_note" ;;
    *) fail "PostgreSQL unreachable for 15 s, yet readiness answered $ready: it does not check the database (liveness $live, $product_note)" ;;
  esac
fi

if ! start_relay "$relay_port"; then
  fail "tools/DbRelay.java did not start again on port $relay_port"
fi
if [ "$went_down" = "true" ]; then
  back_at="$(now_ms)"
  back=false
  while [ "$(( $(now_ms) - back_at ))" -lt 15000 ]; do
    ready="$(status "$base/actuator/health/readiness")"
    if [ "$ready" = "200" ]; then back=true; break; fi
    sleep 0.25
  done
  if [ "$back" = "true" ] && kill -0 "$app_pid" 2>/dev/null; then
    pass "PostgreSQL reachable again: readiness 200 after $(took "$back_at"), same process, no restart"
  else
    fail "PostgreSQL reachable again, but readiness still answered $ready after 15 s"
  fi
else
  fail "PostgreSQL reachable again: not checked, because readiness never went down"
fi

# 6. Graceful shutdown on SIGTERM, as Kubernetes sends it, then read the whole JSON log.
kill -TERM "$app_pid" >/dev/null 2>&1 || true
for _ in $(seq 1 300); do
  kill -0 "$app_pid" 2>/dev/null || break
  sleep 0.1
done
wait "$app_pid" 2>/dev/null || true
app_pid=""
stop_relay

total="$(grep -c '' "$app_log" || true)"
json="$(grep -c '^{.*}$' "$app_log" || true)"
with_id="$(grep -c '"correlationId":"[^"]*"' "$app_log" || true)"
outside="$(grep -c '"correlationId":"none"' "$app_log" || true)"
inside=$(( with_id - outside ))
lines_a="$(grep -c '"sku":"RR-SKU-0042"' "$app_log" || true)"
lines_a_ok="$(grep '"sku":"RR-SKU-0042"' "$app_log" | grep -c "\"correlationId\":\"$sent_id\"" || true)"
lines_b="$(grep -c '"sku":"RR-SKU-0107"' "$app_log" || true)"
lines_b_ok=0
if [ -n "$echo_b" ]; then
  lines_b_ok="$(grep '"sku":"RR-SKU-0107"' "$app_log" | grep -c "\"correlationId\":\"$echo_b\"" || true)"
fi

if [ "$code_a" != "200" ] || [ "$code_b" != "200" ]; then
  fail "requests: GET /products/RR-SKU-0042 answered $code_a and GET /products/RR-SKU-0107 $code_b, expected 200"
elif [ "$echo_a" != "$sent_id" ]; then
  fail "correlation ID: sent X-Correlation-Id $sent_id, the response carried '${echo_a:-no such header}'"
elif [ "${#echo_b}" -ne 36 ]; then
  fail "correlation ID: a request without X-Correlation-Id got '${echo_b:-no such header}' back, expected a fresh UUID"
elif [ "$lines_a" -eq 0 ] || [ "$lines_a_ok" -ne "$lines_a" ] || [ "$lines_b" -eq 0 ] || [ "$lines_b_ok" -ne "$lines_b" ]; then
  fail "correlation ID: $lines_a_ok of $lines_a log lines of the request with $sent_id carry it; $lines_b_ok of $lines_b lines of the other request carry its UUID"
else
  pass "correlation ID: $sent_id echoed and on $lines_a_ok of $lines_a lines of its request; the request without one got $echo_b, on $lines_b_ok of $lines_b lines"
fi

if [ "$total" -eq 0 ]; then
  fail "JSON log: the service wrote no log lines"
elif [ "$json" -ne "$total" ]; then
  fail "JSON log: only $json of $total lines are JSON objects (is the json-logs profile active?)"
elif [ "$with_id" -ne "$total" ]; then
  fail "JSON log: $with_id of $total lines have correlationId ($inside inside requests, $outside outside with \"none\")"
else
  pass "JSON log: all $total lines have correlationId ($inside inside requests, $outside outside a request with \"none\")"
fi

leaks="$(grep -c -- "$token" "$app_log" || true)"
if [ "$leaks" -eq 0 ]; then
  pass "secrets: the bearer token sent in Authorization appears in 0 of $total log lines"
else
  fail "secrets: the bearer token sent in Authorization appears in $leaks log lines"
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
