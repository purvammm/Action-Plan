#!/usr/bin/env bash
# verify.sh for lab-m12-observability: images, observability and load.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# Needs JDK 25 (java, jcmd, jfr), k6 and curl on the PATH, and about five minutes.
# PostgreSQL 19: by default this script starts compose.yaml (profile db) with Docker and removes it
# again with "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you
# provide on localhost:RR_PG_PORT (default 5432) with the databases "catalogue" and "orders", and
# skips the checks that need Docker. Settings from .env (copy .env.example) are read when it exists.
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
indent() { sed 's/^/        /'; }

tmp="$(mktemp -d "${TMPDIR:-/tmp}/verify-m12.XXXXXX")"
log="$tmp/build.log"
pids=()
compose() { docker compose -f "$here/compose.yaml" "$@"; }
use_docker=false
cleanup() {
  set +e
  for pid in "${pids[@]:-}"; do [ -n "$pid" ] && kill "$pid" >/dev/null 2>&1; done
  sleep 1
  for pid in "${pids[@]:-}"; do [ -n "$pid" ] && kill -9 "$pid" >/dev/null 2>&1; done
  if [ "$use_docker" = "true" ]; then compose --profile db --profile obs --profile apps down -v >/dev/null 2>&1; fi
  rm -rf "$tmp"
}
trap cleanup EXIT

catalogue_jar="$project/catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar"
order_jar="$project/order-service/target/order-service-0.1.0-SNAPSHOT.jar"
search_rate="${SEARCH_RATE:-60}"
checkout_rate="${CHECKOUT_RATE:-40}"

# 0. Tools: JDK 25 with jcmd and jfr, k6, curl.
missing=""
java_settings="$(java -XshowSettings:properties -version 2>&1 || true)"
[[ "$java_settings" == *"java.specification.version = 25"* ]] || missing="$missing JDK-25"
for tool in jcmd jfr k6 curl; do command -v "$tool" >/dev/null 2>&1 || missing="$missing $tool"; done
if [ -n "$missing" ]; then
  fail "missing on the PATH:$missing (JDK 25 from SDKMAN!, k6 2.4.0 from grafana.com/docs/k6)"
  echo "FAIL"
  exit 1
fi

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
  if compose --profile db up -d --wait >"$log" 2>&1; then
    pass "PostgreSQL 19 started with Docker Compose on port $pg_port"
  else
    fail "docker compose up failed (is port $pg_port free? set POSTGRES_PORT in .env):"
    tail -n 5 "$log" | indent
    echo "FAIL"
    exit 1
  fi
fi
# Each service builds its own URL (.../catalogue, .../orders) from POSTGRES_PORT, so a shared
# SPRING_DATASOURCE_URL must not override both. The tests skip Testcontainers.
unset SPRING_DATASOURCE_URL SPRING_DATASOURCE_USERNAME SPRING_DATASOURCE_PASSWORD
export RR_EXTERNAL_SERVICES=true POSTGRES_PORT="$pg_port" POSTGRES_USER="$pg_user" POSTGRES_PASSWORD="$pg_password"

# 2. Build and test both services.
started="$(date +%s)"
set +e
(cd "$project" && ./mvnw -B -q -fae clean verify) >"$log" 2>&1
build_status=$?
set -e
seconds=$(( $(date +%s) - started ))
# count ATTRIBUTE: sums a <testsuite> attribute over the Surefire XML reports of both modules.
count() {
  local sum=0 file value
  for file in "$project"/*/target/surefire-reports/TEST-*.xml; do
    [ -f "$file" ] || continue
    value="$(sed -n "s/.*<testsuite [^>]*[[:space:]]$1=\"\([0-9]*\)\".*/\1/p" "$file" | sed -n '1p')"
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
if [ ! -f "$catalogue_jar" ] || [ ! -f "$order_jar" ]; then
  (cd "$project" && ./mvnw -B -q -DskipTests package) >"$log" 2>&1 || true
fi
if [ ! -f "$catalogue_jar" ] || [ ! -f "$order_jar" ]; then
  fail "no jars in */target: the build does not compile, so nothing else can be checked"
  echo "FAIL"
  exit 1
fi

# 3. Layered jars and OCI images built by Jib, without a Docker daemon.
layers_ok=0
for jar in "$catalogue_jar" "$order_jar"; do
  if [ "$(java -Djarmode=tools -jar "$jar" list-layers 2>/dev/null | tr '\n' ' ')" = "dependencies spring-boot-loader snapshot-dependencies application " ]; then
    layers_ok=$((layers_ok + 1))
  fi
done
if [ "$layers_ok" -eq 2 ]; then
  pass "layered jars: both list dependencies, spring-boot-loader, snapshot-dependencies, application"
else
  fail "layered jars: only $layers_ok of 2 jars list the four default layers (java -Djarmode=tools -jar ... list-layers)"
fi
set +e
(cd "$project" && ./mvnw -B -q compile jib:buildTar) >"$log" 2>&1
jib_status=$?
set -e
if [ "$jib_status" -ne 0 ]; then
  fail "images: ./mvnw compile jib:buildTar failed (it pulls eclipse-temurin:25-jre, so it needs the internet):"
  grep -m 3 -E '^\[ERROR\]' "$log" | cut -c1-200 | indent
else
  problems=""
  sizes=""
  for service in catalogue-service order-service; do
    tarball="$project/$service/target/jib-image.tar"
    config="$(tar -xOf "$tarball" config.json 2>/dev/null || true)"
    grep -q '"User":"10001:10001"' <<<"$config" || problems="$problems $service runs as root (no <user>);"
    grep -q 'MaxRAMPercentage=' <<<"$config" || problems="$problems $service has no -XX:MaxRAMPercentage;"
    sizes="$sizes${sizes:+, }$service $(( $(wc -c <"$tarball") / 1048576 )) MB"
  done
  if [ -z "$problems" ]; then
    pass "images: 2 OCI tarballs from Jib, no Docker daemon ($sizes); user 10001:10001, -XX:MaxRAMPercentage set"
  else
    fail "images:$problems see step 3"
  fi
fi

# 4. Start the system: PaySetu stub, an OTLP sink standing in for the collector, both services.
free_port() {
  local port
  for _ in $(seq 1 100); do
    port=$(( 20000 + RANDOM % 40000 ))
    if ! (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null && [[ " ${used_ports:-} " != *" $port "* ]]; then
      used_ports="${used_ports:-} $port"
      echo "$port"
      return
    fi
  done
  echo 0
}
used_ports=""
cat_port="$(free_port)"; used_ports="$used_ports $cat_port"
ord_port="$(free_port)"; used_ports="$used_ports $ord_port"
pay_port="$(free_port)"; used_ports="$used_ports $pay_port"
sink_port="$(free_port)"
spans="$tmp/spans.txt"
: >"$spans"
mkdir -p "$tmp/results"                                  # k6 and Startup.java write their numbers here
java "$here/tools/OtlpSink.java" "$sink_port" "$spans" >"$tmp/sink.log" 2>&1 &
pids+=($!)
java "$here/paysetu-stub/PaySetuStub.java" "$pay_port" 50 >"$tmp/paysetu.log" 2>&1 &
pids+=($!)
# The services read these through their application.properties placeholders, as on your machine.
export OTLP_ENDPOINT="http://127.0.0.1:$sink_port" CATALOGUE_URL="http://127.0.0.1:$cat_port" \
  PAYSETU_URL="http://127.0.0.1:$pay_port" CATALOGUE_PORT="$cat_port" ORDER_PORT="$ord_port"
# ready PORT SECONDS: waits for HTTP 200 on the readiness probe; prints the seconds it took.
ready() {
  local i
  for i in $(seq 1 $(( $2 * 10 ))); do
    if curl -sf -o /dev/null "http://127.0.0.1:$1/actuator/health/readiness"; then
      echo "$(( i / 10 )).$(( i % 10 ))"
      return 0
    fi
    sleep 0.1
  done
  return 1
}
(cd "$tmp" && exec java -jar "$catalogue_jar") >"$tmp/catalogue.log" 2>&1 &
cat_pid=$!
pids+=("$cat_pid")
(cd "$tmp" && exec java -jar "$order_jar") >"$tmp/order.log" 2>&1 &
ord_pid=$!
pids+=("$ord_pid")
running=true
if cat_ready="$(ready "$cat_port" 120)" && ord_ready="$(ready "$ord_port" 120)"; then
  both="$(awk -v a="$cat_ready" -v b="$ord_ready" 'BEGIN { printf "%.1f", a + b }')"
  pass "services: catalogue-service and order-service ready $both s after launch; PaySetu stub and OTLP sink running"
else
  running=false
  fail "services did not become ready; the end of their logs:"
  tail -n 4 "$tmp/catalogue.log" | cut -c1-200 | indent
  tail -n 4 "$tmp/order.log" | cut -c1-200 | indent
fi

order_json='{"customer":"ananya","storeCode":"PNQ-BANER","upiId":"ananya@paysetu","lines":[{"sku":"RR-SKU-0042","quantity":2},{"sku":"RR-SKU-0107","quantity":1}]}'
if [ "$running" = "true" ]; then
  # 5. Traces: one order with a known, sampled traceparent; its spans must reach the sink from both services.
  trace_id="4bf92f3577b34da6a3ce929d0e0e4736"
  status="$(curl -s -o "$tmp/order.json" -w '%{http_code}' -H 'Content-Type: application/json' \
    -H "traceparent: 00-$trace_id-00f067aa0ba902b7-01" -d "$order_json" "http://127.0.0.1:$ord_port/orders" || true)"
  curl -s -o /dev/null -H 'Content-Type: application/json' \
    -d '{"customer":"rohan","storeCode":"BLR-HSR","upiId":"rohan@paysetu","lines":[{"sku":"RR-SKU-0999","quantity":1}]}' \
    "http://127.0.0.1:$ord_port/orders" || true
  services_seen=""
  for _ in $(seq 1 30); do
    services_seen="$(awk -v t="$trace_id" '$1 == t { print $2 }' "$spans" | sort -u | tr '\n' ' ')"
    [ "$services_seen" = "catalogue-service order-service " ] && break
    sleep 0.5
  done
  span_count="$(awk -v t="$trace_id" '$1 == t' "$spans" | wc -l | tr -d ' ')"
  if [ "$status" != "201" ]; then
    fail "traces: POST /orders answered $status instead of 201"
  elif [ "$services_seen" = "catalogue-service order-service " ]; then
    pass "traces: the order's trace ${trace_id:0:8}... has $span_count spans from order-service and catalogue-service (OTLP/HTTP)"
  elif [ ! -s "$spans" ]; then
    fail "traces: no spans arrived in 15 s: set management.opentelemetry.otlp.endpoint=\${OTLP_ENDPOINT:http://localhost:4318} (step 4)"
  else
    fail "traces: the order's trace reached the sink from '${services_seen:-no service}' only (step 4)"
  fi

  # 6. Metrics: histogram buckets on both services and the checkout timer with its outcome tag.
  cat_scrape="$(curl -s "http://127.0.0.1:$cat_port/actuator/prometheus" || true)"
  ord_scrape="$(curl -s "http://127.0.0.1:$ord_port/actuator/prometheus" || true)"
  cat_buckets="$(grep -c '^http_server_requests_seconds_bucket' <<<"$cat_scrape" || true)"
  ord_buckets="$(grep -c '^http_server_requests_seconds_bucket' <<<"$ord_scrape" || true)"
  outcomes="$( (grep -o '^rasoi_checkout_seconds_bucket{[^}]*outcome="[a-z_]*"' <<<"$ord_scrape" || true) | sed 's/.*outcome="//; s/"$//' | sort -u | tr '\n' ' ')"
  if [ "$cat_buckets" -gt 0 ] && [ "$ord_buckets" -gt 0 ] && [[ "$outcomes" == *placed* ]] && [[ "$outcomes" == *rejected* ]]; then
    pass "metrics: http.server.requests buckets on both services ($cat_buckets and $ord_buckets lines), rasoi.checkout buckets for outcomes: ${outcomes% }"
  else
    fail "metrics: http.server.requests buckets: catalogue $cat_buckets, order $ord_buckets lines; rasoi.checkout bucket outcomes: '${outcomes% }' (step 2)"
  fi

  # value KEY FILE: one value from a key=value results file written by the k6 scripts.
  value() { if [ -f "$2" ]; then sed -n "s/^$1=//p" "$2" | sed -n '1p'; fi; }
  below() { awk -v a="$1" -v b="$2" 'BEGIN { exit !(a + 0 < b + 0) }'; }

  # 7. Bug 1: search under an open model while JFR records, then the share of samples in per-request normalising.
  jcmd "$cat_pid" JFR.start name=verify settings=profile >/dev/null 2>&1 || true
  (cd "$tmp" && k6 run -q -e CATALOGUE_URL="http://127.0.0.1:$cat_port" -e RATE="$search_rate" -e WARMUP=10s \
    -e DURATION=20s -e LABEL=verify-search "$here/load/search.js") >"$tmp/k6-search.log" 2>&1 || true
  jcmd "$cat_pid" JFR.stop name=verify filename="$tmp/search.jfr" >/dev/null 2>&1 || true
  result="$tmp/results/verify-search.txt"
  p95="$(value p95_ms "$result")"; failed_pct="$(value failed_pct "$result")"
  share="$(java "$here/tools/JfrHotspots.java" "$tmp/search.jfr" --share \
    in.rasoirush.catalogue.SearchText.terms,java.text.Normalizer.normalize 2>/dev/null || echo 100)"
  samples="$( (java "$here/tools/JfrHotspots.java" "$tmp/search.jfr" 2>/dev/null || true) | sed -n 's/.*: \([0-9,]*\) execution samples.*/\1/p')"
  if [ -z "$p95" ]; then
    fail "search (bug 1): k6 produced no results:"
    tail -n 3 "$tmp/k6-search.log" | indent
  elif below "$share" 5 && below "$p95" 100 && [ "$failed_pct" = "0.0" ]; then
    pass "search (bug 1): $search_rate/s for 20 s, p95 $p95 ms, 0% failed; JFR: names normalised per request in $share% of $samples samples"
  else
    fail "search (bug 1): $search_rate/s for 20 s, p95 $p95 ms, $failed_pct% failed; JFR: names normalised per request in $share% of $samples samples (step 5)"
  fi

  # 8. Bug 2: checkouts under an open model, with a thread dump in the middle of the run.
  (cd "$tmp" && k6 run -q -e ORDER_URL="http://127.0.0.1:$ord_port" -e RATE="$checkout_rate" -e WARMUP=10s \
    -e DURATION=20s -e LABEL=verify-checkout "$here/load/checkout.js") >"$tmp/k6-checkout.log" 2>&1 &
  k6_pid=$!
  sleep 22
  jcmd "$ord_pid" Thread.print >"$tmp/threads.txt" 2>/dev/null || true
  wait "$k6_pid" || true
  # Threads that wait for a monitor inside Rasoi Rush code, and the class of the most contended monitor.
  read -r blocked monitor <<<"$(awk 'BEGIN { RS = "" }
    /java.lang.Thread.State: BLOCKED/ && /at in\.rasoirush\./ {
      n++
      if (match($0, /waiting to lock <0x[0-9a-f]+> \(a [^)]+\)/)) { m = substr($0, RSTART, RLENGTH); sub(/.*\(a /, "", m); sub(/\)$/, "", m); c[m]++ }
    }
    END { best = "-"; for (k in c) if (c[k] > c[best]) best = k; printf "%d %s\n", n, best }' "$tmp/threads.txt")"
  result="$tmp/results/verify-checkout.txt"
  p95="$(value p95_ms "$result")"; failed_pct="$(value failed_pct "$result")"; never="$(value never_sent "$result")"
  # The stub counts how many collects it was serving at the same moment: 1 means they queued behind a lock.
  stats="$(curl -s "http://127.0.0.1:$pay_port/stats" || true)"
  in_flight="$(sed -n 's/.*"maxInFlight":\([0-9]*\).*/\1/p' <<<"$stats")"
  if [ -z "$p95" ]; then
    fail "checkout (bug 2): k6 produced no results:"
    tail -n 3 "$tmp/k6-checkout.log" | indent
  elif below "$p95" 1000 && [ "$failed_pct" = "0.0" ] && [ "$(( ${never:-0} * 100 ))" -le "$(( checkout_rate * 20 ))" ] \
      && [ "${blocked:-0}" -le 2 ] && [ "${in_flight:-0}" -ge 2 ]; then
    pass "checkout (bug 2): $checkout_rate/s for 20 s, p95 $p95 ms, 0% failed; collects in flight at PaySetu: up to $in_flight; thread dump: $blocked request threads BLOCKED"
  else
    fail "checkout (bug 2): $checkout_rate/s for 20 s, p95 $p95 ms, $failed_pct% failed, $never never sent; collects in flight at PaySetu: at most ${in_flight:-0}; thread dump: $blocked threads BLOCKED on ${monitor} (step 6)"
  fi
fi
# The start-up runs need the CPU: stop the services, the stub and the sink.
for pid in "${pids[@]}"; do kill "$pid" >/dev/null 2>&1 || true; done
wait 2>/dev/null || true
pids=()

# 9. Three start-up times of catalogue-service: plain JVM, JDK 25 AOT cache, AOT cache + Spring AOT.
set +e
(cd "$project" && ./mvnw -B -q -pl catalogue-service -Pnative -DskipTests package) >"$log" 2>&1 &&
  (cd "$tmp" && java "$here/tools/Startup.java" "$catalogue_jar" 3) >"$tmp/startup.log" 2>&1
startup_status=$?
set -e
startup="$tmp/results/startup.txt"
if [ "$startup_status" -eq 0 ] && [ -f "$startup" ]; then
  pass "start-up of catalogue-service (median of 3): plain JVM $(sed -n 's/^plain_s=//p' "$startup") s, AOT cache $(sed -n 's/^aot_cache_s=//p' "$startup") s, AOT cache + Spring AOT $(sed -n 's/^aot_cache_spring_aot_s=//p' "$startup") s"
else
  fail "start-up measurement failed:"
  tail -n 4 "$tmp/startup.log" "$log" 2>/dev/null | grep -v '^==>' | cut -c1-200 | indent
fi

# 10. The report: p95 before and after each fix, three start-up times, and no blanks left.
report="$project/report.md"
cell() { awk -F'|' -v row="$1" -v col="$2" 'index($2, row) == 2 { v = $(col + 1); gsub(/[^0-9.]/, "", v); print v; exit }' "$report"; }
if [ ! -f "$report" ]; then
  fail "report.md is missing in $which/"
else
  blanks="$( (grep -o '___' "$report" || true) | wc -l | tr -d ' ')"
  sb="$(cell 'search hot spot' 4)"; sa="$(cell 'search hot spot' 5)"
  cb="$(cell 'checkout lock' 4)"; ca="$(cell 'checkout lock' 5)"
  t1="$(cell 'plain JVM' 2)"; t2="$(cell 'JDK 25 AOT cache' 2)"; t3="$(cell 'AOT cache + Spring AOT' 2)"
  if [ "$blanks" -gt 0 ]; then
    fail "report.md: $blanks values still blank (___); fill them in steps 5 to 7"
  elif [ -z "$sb" ] || [ -z "$sa" ] || [ -z "$cb" ] || [ -z "$ca" ] || [ -z "$t1" ] || [ -z "$t2" ] || [ -z "$t3" ]; then
    fail "report.md: a p95 or start-up value is not a number"
  elif ! below "$sa" "$sb" || ! below "$ca" "$cb"; then
    fail "report.md: p95 after a fix must be lower than before (search $sb -> $sa ms, checkout $cb -> $ca ms)"
  else
    pass "report.md: p95 search $sb -> $sa ms, checkout $cb -> $ca ms; start-up $t1 s, $t2 s, $t3 s"
  fi
fi

# 11. Docker only: the images in Compose with Prometheus, Tempo and Grafana.
if [ "$use_docker" != "true" ]; then
  skip "observability stack and images in Docker: no Docker here (RR_EXTERNAL_SERVICES=true); with Docker this check loads both images, starts compose.yaml with profiles db, obs and apps, and asks Prometheus, Tempo and Grafana"
elif [ "$jib_status" -ne 0 ]; then
  fail "observability stack: not run, the images were not built"
else
  for service in catalogue-service order-service; do docker load -i "$project/$service/target/jib-image.tar" >"$log" 2>&1 || true; done
  if ! compose --profile db --profile obs --profile apps up -d --wait >"$log" 2>&1; then
    fail "observability stack: docker compose up failed (ports 8081, 8083, 8089, 3000, 3200, 4317, 4318 or 9090 in use?):"
    tail -n 4 "$log" | indent
  elif ! ready 8081 120 >/dev/null || ! ready 8083 120 >/dev/null; then
    fail "observability stack: the containers of catalogue-service and order-service did not become ready (docker compose logs order-service)"
  else
    trace_id="0af7651916cd43dd8448eb211c80319c"
    curl -s -o /dev/null -H 'Content-Type: application/json' -H "traceparent: 00-$trace_id-b7ad6b7169203331-01" \
      -d "$order_json" "http://localhost:8083/orders" || true
    sleep 15
    up="$( (curl -s "http://localhost:${PROMETHEUS_PORT:-9090}/api/v1/query" --data-urlencode 'query=up{job="rasoi-services"} == 1' || true) \
      | (grep -o 'host.docker.internal:808[13]' || true) | sort -u | wc -l | tr -d ' ')"
    trace="$(curl -s "http://localhost:${TEMPO_PORT:-3200}/api/v2/traces/$trace_id" || true)"
    in_trace=0
    for service in order-service catalogue-service; do grep -q "\"$service\"" <<<"$trace" && in_trace=$((in_trace + 1)); done
    dashboard="$( (curl -s "http://localhost:${GRAFANA_PORT:-3000}/api/dashboards/uid/rasoi-red" || true) | grep -c '"uid":"rasoi-red"' || true)"
    if [ "$up" = "2" ] && [ "$in_trace" = "2" ] && [ "$dashboard" -ge 1 ]; then
      pass "observability stack: both images run as containers, Prometheus scrapes both (up), Tempo holds the order's trace from 2 services, Grafana has the RED dashboard"
    else
      fail "observability stack: Prometheus targets up: $up of 2, services in the Tempo trace: $in_trace of 2, Grafana dashboard: $dashboard of 1"
    fi
  fi
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
