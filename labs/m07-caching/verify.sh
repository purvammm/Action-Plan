#!/usr/bin/env bash
# verify.sh for lab-m07-caching: product pages cached in Redis or Valkey, measured with k6.
#
#   ./verify.sh            checks starter/ (your work)
#   ./verify.sh solution   checks the reference solution
#
# PostgreSQL 19 and Valkey 9.2.2: by default this script starts compose.yaml with Docker and removes
# it again with "docker compose down -v". With RR_EXTERNAL_SERVICES=true it uses a PostgreSQL you
# provide on localhost:RR_PG_PORT (default 5432) with a database "catalogue", and a Redis or Valkey
# on localhost:RR_REDIS_PORT (default 6379) that the tests empty (CI and the course sandbox).
# After the tests it starts the jar twice with the benchmark profile, page cache off and then on,
# and runs bench/product-pages.js with k6 against each: about three minutes in all. k6 must be on
# the PATH. Settings from .env (copy .env.example) are read.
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
indent() { cut -c1-200 | sed 's/^/        /'; }

work="$(mktemp -d "${TMPDIR:-/tmp}/verify-m07.XXXXXX")"
compose() { docker compose -f "$here/compose.yaml" --profile db --profile cache "$@"; }
use_docker=false
app_pid=""
stop_app() {
  if [ -n "$app_pid" ]; then
    kill -TERM "$app_pid" >/dev/null 2>&1 || true
    wait "$app_pid" 2>/dev/null || true
    app_pid=""
  fi
}
cleanup() {
  stop_app
  if [ "$use_docker" = "true" ]; then compose down -v >/dev/null 2>&1 || true; fi
  rm -rf "$work"
}
trap cleanup EXIT

# 1. PostgreSQL and Valkey: Docker Compose on a laptop, or provided from outside.
pg_user="${POSTGRES_USER:-rasoi}"
pg_password="${POSTGRES_PASSWORD:-rasoi}"
if [ "${RR_EXTERNAL_SERVICES:-false}" = "true" ]; then
  pg_port="${RR_PG_PORT:-${POSTGRES_PORT:-5432}}"
  redis_port="${RR_REDIS_PORT:-${REDIS_PORT:-6379}}"
  pass "PostgreSQL and Redis provided from outside (RR_EXTERNAL_SERVICES=true) on ports $pg_port and $redis_port"
else
  pg_port="${POSTGRES_PORT:-5432}"
  redis_port="${REDIS_PORT:-6379}"
  if ! command -v docker >/dev/null 2>&1; then
    fail "docker not found: start Docker Desktop or Docker Engine, or set RR_EXTERNAL_SERVICES=true, RR_PG_PORT and RR_REDIS_PORT"
    echo "FAIL"
    exit 1
  fi
  use_docker=true
  if compose up -d --wait >"$work/compose.log" 2>&1; then
    pass "PostgreSQL 19 and Valkey 9.2.2 started with Docker Compose on ports $pg_port and $redis_port"
  else
    fail "docker compose up failed (are ports $pg_port and $redis_port free? set POSTGRES_PORT and REDIS_PORT in .env):"
    tail -n 5 "$work/compose.log" | indent
    echo "FAIL"
    exit 1
  fi
fi
# The tests and the jar use these instead of starting Testcontainers of their own.
export RR_EXTERNAL_SERVICES=true
export SPRING_DATASOURCE_URL="jdbc:postgresql://localhost:$pg_port/catalogue"
export SPRING_DATASOURCE_USERNAME="$pg_user"
export SPRING_DATASOURCE_PASSWORD="$pg_password"
export SPRING_DATA_REDIS_HOST=localhost
export SPRING_DATA_REDIS_PORT="$redis_port"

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
  ' "$log" | awk '!seen[$0]++ { if (++n <= 3) print }' | indent
}
# failing_classes: "PageCacheTest 2 of 4, ..." for every test class with failures or errors.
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
if [ "$build_status" -eq 0 ] && [ "$failed" -eq 0 ] && [ "$tests" -ge 20 ]; then
  pass "./mvnw verify: $tests tests, 0 failed ($seconds s); 20 or more needed"
elif [ "$build_status" -eq 0 ] && [ "$failed" -eq 0 ]; then
  fail "./mvnw verify: only $tests tests passed ($seconds s); the lab needs 20 or more"
else
  fail "./mvnw verify: $passed of $tests tests passed ($seconds s); failing: $(failing_classes); first problems:"
  first_problems
fi

# 3. The stampede, as StampedeTest reported it: 100 cold reads of toned milk at the same moment.
lock_result="$(sed -n 's/^>> stampede, per-key lock: //p' "$log" | head -n 1)"
sync_result="$(sed -n 's/^>> stampede, @Cacheable(sync = true): //p' "$log" | head -n 1)"
lock_loads="$(echo "$lock_result" | sed -n 's/.*, \([0-9]*\) loads\{0,1\} from PostgreSQL.*/\1/p')"
sync_loads="$(echo "$sync_result" | sed -n 's/.*, \([0-9]*\) loads\{0,1\} from PostgreSQL.*/\1/p')"
if [ -z "$lock_result" ]; then
  fail "stampede: StampedeTest reported nothing (it did not compile or did not run)"
elif [ "$lock_loads" = "1" ]; then
  pass "stampede: $lock_result with the per-key lock (@Cacheable(sync = true) on Redis: ${sync_loads:-?} loads)"
else
  fail "stampede: $lock_result with the per-key lock; 1 load expected"
fi

# 4. The real jar. If a test class does not compile, package the service without the tests.
jar="$project/target/catalogue-service-0.1.0-SNAPSHOT.jar"
if [ ! -f "$jar" ]; then
  (cd "$project" && ./mvnw -B -q package -Dmaven.test.skip=true) >"$work/package.log" 2>&1 || true
fi
if [ ! -f "$jar" ]; then
  fail "no jar to start: the main code does not compile (see the first problems above)"
  echo "FAIL"
  exit 1
fi

# start_app true|false: the jar with the benchmark profile on a free port; sets base.
base=""
start_app() {
  local app_log="$work/app-$1.log" port="" _
  java -jar "$jar" --server.port=0 --spring.profiles.active=benchmark --rasoi.catalogue.page-cache="$1" \
    >"$app_log" 2>&1 &
  app_pid=$!
  for _ in $(seq 1 1200); do
    port="$(sed -n 's/.*Tomcat started on port \([0-9][0-9]*\).*/\1/p' "$app_log" | head -n 1)"
    [ -n "$port" ] && break
    kill -0 "$app_pid" 2>/dev/null || break
    sleep 0.1
  done
  if [ -z "$port" ]; then
    fail "catalogue-service did not start with --rasoi.catalogue.page-cache=$1; the end of its output:"
    tail -n 5 "$app_log" | indent
    stop_app
    return 1
  fi
  base="http://localhost:$port"
}
# value KEY FILE: one value from a key=value results file written by bench/product-pages.js.
value() { sed -n "s/^$1=//p" "$2" | head -n 1; }
# status URL [curl options...]: the HTTP status code (000 when nothing answered); body and headers in $work.
status() {
  local url="$1"
  shift
  curl -s -o "$work/body" -D "$work/headers" -w '%{http_code}' --max-time 10 "$@" "$url" 2>/dev/null || true
}
header_value() { tr -d '\r' <"$work/headers" | awk -v name="$1" 'tolower($1) == tolower(name ":") { print $2 }' | tail -n 1; }
json_value() { sed -n "s/.*\"$1\":\"\{0,1\}\([^\",}]*\).*/\1/p" "$work/body" | head -n 1; }
counter() { curl -s --max-time 10 "$base/actuator/metrics/$1" 2>/dev/null | sed -n 's/.*"value":\([0-9.E]*\).*/\1/p' | head -n 1; }

k6_version=""
if command -v k6 >/dev/null 2>&1; then
  k6_version="$(k6 version 2>/dev/null | awk '{ print $2; exit }')"
else
  fail "k6 not found on the PATH: install k6 2.4.0 (https://grafana.com/docs/k6/latest/set-up/install-k6/) and run again"
fi
# bench LABEL: one k6 run against $base; the numbers land in $work/LABEL.txt.
bench() {
  (cd "$work" && k6 run -q -e BASE_URL="$base" -e LABEL="$1" -e OUT="$work" "$here/bench/product-pages.js") \
    >"$work/k6-$1.log" 2>&1 || true
  if [ ! -f "$work/$1.txt" ]; then
    fail "k6 $1: no results; the end of its output:"
    tail -n 3 "$work/k6-$1.log" | indent
    return 1
  fi
}
# summary LABEL: the measured phase's requests and p95, then the hit ratio of the whole run.
summary() {
  local f="$work/$1.txt"
  echo "$(value requests "$f") requests at $(value rate "$f")/s for $(value duration_s "$f") s, p95 $(value p95_ms "$f") ms, failed $(value failed_pct "$f")%; hit ratio $(value hit_ratio_pct "$f")% ($(value page_loads "$f") loads for $(value page_reads "$f") reads, warm-up included)"
}

# 5. Before: the page cache off, so every read builds the page from PostgreSQL.
before_ok=false
if [ -n "$k6_version" ] && start_app false; then
  if bench before; then
    pass "k6 $k6_version, before (page cache off): $(summary before)"
    before_ok=true
  fi
  stop_app
fi

# 6. After: the page cache on, same jar, same load. Then the live checks on the same jar.
if start_app true; then
  if [ -n "$k6_version" ] && bench after; then
    hit="$(value hit_ratio_pct "$work/after.txt")"
    errors="$(value failed_pct "$work/after.txt")"
    if [ "$errors" = "0.0" ] && awk -v h="$hit" 'BEGIN { exit !(h + 0 >= 90) }'; then
      pass "k6 $k6_version, after (page cache on): $(summary after); 90% or more needed"
    else
      fail "k6 $k6_version, after (page cache on): $(summary after); 90% or more and no failed requests needed"
    fi
    if [ "$before_ok" = "true" ]; then
      p95_before="$(value p95_ms "$work/before.txt")"
      p95_after="$(value p95_ms "$work/after.txt")"
      ratio="$(awk -v b="$p95_before" -v a="$p95_after" 'BEGIN { if (a + 0 > 0) printf "%.1f", b / a; else print "n/a" }')"
      if awk -v r="$ratio" 'BEGIN { exit !(r + 0 >= 5) }'; then
        pass "p95: cached reads $ratio times faster ($p95_before ms before, $p95_after ms after); 5 times or more needed"
      else
        fail "p95: cached reads only $ratio times faster ($p95_before ms before, $p95_after ms after); 5 times or more needed"
      fi
    fi
  fi

  # Eviction: a cached page, a PUT, and the next read must come from PostgreSQL with the new version.
  sku="RR-SKU-0230"
  code_a="$(status "$base/products/$sku")"
  etag_a="$(header_value ETag)"
  name="$(json_value name)" category="$(json_value category)" price="$(json_value price)"
  loads_a="$(counter catalogue.product.page.loads)"
  status "$base/products/$sku" >/dev/null
  loads_b="$(counter catalogue.product.page.loads)"
  new_price="$(awk -v p="$price" 'BEGIN { printf "%.2f", p + 1 }')"
  code_put="$(status "$base/products/$sku" -X PUT -H "If-Match: $etag_a" -H 'Content-Type: application/json' \
    --data "{\"name\": \"$name\", \"category\": \"$category\", \"price\": $new_price}")"
  etag_put="$(header_value ETag)"
  code_c="$(status "$base/products/$sku")"
  etag_c="$(header_value ETag)"
  loads_c="$(counter catalogue.product.page.loads)"
  if [ "$code_a" != "200" ] || [ "$code_put" != "204" ] || [ "$code_c" != "200" ]; then
    fail "eviction: GET /products/$sku answered $code_a, PUT $code_put and the next GET $code_c; expected 200, 204, 200"
  elif [ "$loads_a" != "$loads_b" ]; then
    fail "eviction: a second read of $sku loaded it from PostgreSQL again: the page is not cached, so there is nothing to evict"
  elif [ "$etag_c" != "$etag_put" ]; then
    fail "eviction: PUT /products/$sku answered 204 $etag_put, but the next read still showed $etag_c from the cache"
  else
    pass "eviction: PUT /products/$sku under If-Match $etag_a answered 204 $etag_put; the next read loaded $etag_c from PostgreSQL ($new_price)"
  fi

  # Idempotency: one price adjustment sent twice, then its key with another body, then no key at all.
  sku="RR-SKU-0518"
  key="verify-$(date +%s)-$$"
  adjust() {   # adjust PERCENT [KEY]
    local headers=(-H 'Content-Type: application/json')
    if [ -n "${2:-}" ]; then headers+=(-H "Idempotency-Key: \"$2\""); fi
    status "$base/products/$sku/price-adjustments" -X POST "${headers[@]}" \
      --data "{\"percent\": $1, \"reason\": \"verify.sh\"}"
  }
  code_1="$(adjust -10 "$key")"
  body_1="$(cat "$work/body")"
  old_price="$(json_value oldPrice)" adjusted="$(json_value newPrice)"
  code_2="$(adjust -10 "$key")"
  body_2="$(cat "$work/body")"
  code_3="$(adjust -20 "$key")"
  code_4="$(adjust -10)"
  status "$base/products/$sku" >/dev/null
  price_now="$(json_value price)"
  if [ "$code_1" != "201" ] || [ "$code_2" != "201" ]; then
    fail "idempotency: the same adjustment sent twice answered $code_1 and $code_2; expected 201 twice"
  elif [ "$body_1" != "$body_2" ] || [ "$price_now" != "$adjusted" ]; then
    fail "idempotency: the retry was applied again: $sku went from $old_price to $price_now, expected $adjusted"
  elif [ "$code_3" != "422" ] || [ "$code_4" != "400" ]; then
    fail "idempotency: the key with another body answered $code_3 (expected 422), no key $code_4 (expected 400)"
  else
    pass "idempotency: one adjustment sent twice answered 201 twice with the same body, and $sku fell once ($old_price to $price_now); the key with another body 422, no key 400"
  fi
  stop_app
fi

if [ "$failures" -eq 0 ]; then
  echo "PASS"
  exit 0
fi
echo "FAIL"
exit 1
