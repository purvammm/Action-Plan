#!/usr/bin/env bash
# Verifies the M3 lab (balance and cache) and ends with PASS or FAIL: <reason>.
#   bash verify.sh              checks your work in starter/
#   bash verify.sh --solution   checks the model solution in solution/ instead
# It builds the catalogue and runs its tests (sh mvnw -q -B clean verify), starts PostgreSQL, Valkey, three
# instances and HAProxy (docker compose up, with your haproxy.cfg), records every scenario with the Java load
# generator (java -jar catalogue.jar record all, about 2 minutes), then checks the "done when" conditions in
# results/results.csv. It stops what it started: docker compose down -v if the containers were not running
# before, otherwise it only starts app2 again (the kill scenario stops it).
# With SD_EXTERNAL_SERVICES=true (the course's build sandbox) it uses PGHOST/PGPORT, VALKEY_HOST/VALKEY_PORT
# and HAPROXY_BIN/HAPROXY_PORT/HAPROXY_STATS_PORT from the environment and runs the instances as processes.
set -u
cd "$(dirname "$0")" || exit 1
lab=$(pwd)

target=starter
case "${1:-}" in
  "") ;;
  --solution) target=solution ;;
  -h|--help) sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "usage: bash verify.sh [--solution]"; echo "FAIL: unknown option $1"; exit 2 ;;
esac
proj=$target/catalogue
cfg=$target/haproxy/haproxy.cfg
jar=$proj/target/catalogue.jar
results=$target/results/results.csv
MIN_SPEEDUP=5
MIN_AFTER_DOWN=1000
work=$(mktemp -d)
reasons=()
pids=()
compose_started=0
compose_used=0

cleaned=0
cleanup() {
  local p
  [ "$cleaned" -eq 1 ] && return
  cleaned=1
  for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done
  for p in "${pids[@]}"; do wait "$p" 2>/dev/null; done
  if [ "$compose_used" -eq 1 ]; then
    if [ "$compose_started" -eq 1 ]; then
      echo "Clean-up: docker compose down -v"
      docker compose down -v >/dev/null 2>&1
    else
      echo "Clean-up: docker compose up -d app2 (the containers were running before, so they stay)"
      docker compose up -d app2 >/dev/null 2>&1
    fi
  fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
# finish <exit code> <last line>: stop what this script started first, so PASS or FAIL stays the last line.
finish() {
  cleanup
  echo "$2"
  exit "$1"
}

for f in "$proj/pom.xml" "$proj/mvnw" "$cfg"; do
  [ -f "$f" ] || { echo "FAIL: $f is missing; download the lab files again"; exit 1; }
done

# ------------------------------------------------------------------ Java 25
if ! command -v java >/dev/null 2>&1; then
  echo "FAIL: java is not on PATH; install JDK 25 (course set-up: sdk install java 25.0.5.1-tem)"; exit 1
fi
spec=$(java -XshowSettings:properties -version 2>&1 | awk -F'= ' '/java.specification.version/ { print $2; exit }')
echo "Java: $(java -version 2>&1 | head -1) (specification ${spec:-unknown})"
if [ -z "$spec" ] || [ "${spec%%.*}" -lt 25 ] 2>/dev/null; then
  echo "FAIL: Java ${spec:-unknown} found; the catalogue needs Java 25 or later (course set-up)"; exit 1
fi

# ------------------------------------------------------------------ build and tests
echo
echo "Build and tests: $proj (sh mvnw -q -B clean verify)"
( cd "$proj" && sh ./mvnw -q -B clean verify -Dmaven.test.failure.ignore=true ) >"$work/build.log" 2>&1
reports=$proj/target/surefire-reports
if ls "$reports"/*.txt >/dev/null 2>&1; then
  read -r t f e s < <(cat "$reports"/*.txt | awk -F'[:,]' '/^Tests run:/ { t += $2; f += $4; e += $6; s += $8 } END { print t + 0, f + 0, e + 0, s + 0 }')
  echo "  Tests run: $t, Failures: $f, Errors: $e, Skipped: $s"
  failing=$(cat "$reports"/*.txt | awk '/<<< (FAILURE|ERROR)!/ && !/^Tests run:/ { n = $1; sub(/^example\.sangam\.[a-z]+\./, "", n); printf "%s%s", sep, n; sep = ", " }')
  [ -n "$failing" ] && echo "  failing: $failing"
  if [ "$f" -gt 0 ] || [ "$e" -gt 0 ] || [ "$t" -eq 0 ]; then
    reasons+=("$((f + e)) of $t tests fail (the test names above say which lab step is missing)")
  fi
elif grep -q 'COMPILATION ERROR' "$work/build.log"; then
  grep -E '^\[ERROR\] .*\.java:\[' "$work/build.log" | head -10 | sed 's/^/  /'
  echo "FAIL: $proj does not compile (the compiler errors are above)"; exit 1
else
  tail -20 "$work/build.log" | sed 's/^/  /'
  echo "FAIL: the build of $proj stopped before the tests (its last lines are above; the first run needs Maven Central)"; exit 1
fi
[ -f "$jar" ] || { tail -20 "$work/build.log" | sed 's/^/  /'; echo "FAIL: $jar was not built (the build's last lines are above)"; exit 1; }

# ------------------------------------------------------------------ services
echo
if [ "${SD_EXTERNAL_SERVICES:-}" = "true" ]; then
  for v in PGPORT VALKEY_PORT HAPROXY_BIN HAPROXY_PORT HAPROXY_STATS_PORT; do
    [ -n "${!v:-}" ] || { finish 1 "FAIL: SD_EXTERNAL_SERVICES=true but $v is not set (run it inside with-services.sh postgres,valkey,haproxy)"; }
  done
  read -r p1 p2 p3 < <("${SD_FREE_PORT:-$lab/../../tools/sandbox/free-port.sh}" 3 | tr '\n' ' ')
  echo "Services: PostgreSQL localhost:$PGPORT, Valkey ${VALKEY_HOST:-localhost}:$VALKEY_PORT (given); three instances and HAProxy started here"
  export APP1_ADDR=127.0.0.1:$p1 APP2_ADDR=127.0.0.1:$p2 APP3_ADDR=127.0.0.1:$p3
  export LB_BIND=127.0.0.1:$HAPROXY_PORT STATS_BIND=127.0.0.1:$HAPROXY_STATS_PORT
  if ! "$HAPROXY_BIN" -c -f "$cfg" >"$work/haproxy-check.log" 2>&1; then
    grep -E 'ALERT|parsing' "$work/haproxy-check.log" | head -8 | sed 's/^/  /'
    finish 1 "FAIL: HAProxy rejects $cfg (the errors above name the line)"
  fi
  for n in 1 2 3; do
    port_var=p$n
    INSTANCE=app$n HOST=127.0.0.1 PORT=${!port_var} PGDATABASE=catalogue ADMIN_ENABLED=true \
      java -Xmx128m -jar "$jar" serve >"$work/app$n.log" 2>&1 &
    pids+=($!)
  done
  "$HAPROXY_BIN" -dR -f "$cfg" >"$work/haproxy.log" 2>&1 &
  pids+=($!)
  export LB_URL=http://127.0.0.1:$HAPROXY_PORT STATS_URL="http://127.0.0.1:$HAPROXY_STATS_PORT/stats;csv"
  export APP_URLS=app1=http://127.0.0.1:$p1,app2=http://127.0.0.1:$p2,app3=http://127.0.0.1:$p3
else
  if ! docker compose version >/dev/null 2>&1; then
    finish 1 "FAIL: docker compose does not answer; start Docker Desktop (or the Docker Engine in WSL) and check docker compose version"
  fi
  export LAB_SIDE=$target
  compose_used=1
  if [ -z "$(docker compose ps --status running --quiet 2>/dev/null)" ]; then compose_started=1; fi
  echo "Services: docker compose with LAB_SIDE=$target (PostgreSQL, Valkey, app1 to app3, HAProxy)"
  if ! docker compose run --rm --no-deps haproxy haproxy -c -f /usr/local/etc/haproxy/haproxy.cfg >"$work/haproxy-check.log" 2>&1; then
    grep -E 'ALERT|parsing' "$work/haproxy-check.log" | head -8 | sed 's/^/  /'
    finish 1 "FAIL: HAProxy rejects $cfg (the errors above name the line)"
  fi
  docker compose up -d postgres valkey >"$work/compose.log" 2>&1 \
    && docker compose up -d --force-recreate --no-deps app1 app2 app3 haproxy >>"$work/compose.log" 2>&1
  if [ $? -ne 0 ]; then
    tail -15 "$work/compose.log" | sed 's/^/  /'
    finish 1 "FAIL: docker compose up did not start the lab (its messages are above)"
  fi
fi

# ------------------------------------------------------------------ record every scenario
echo
echo "Recording: java -jar catalogue/target/catalogue.jar record all (in $target/, about 2 minutes)"
( cd "$target" && java -jar catalogue/target/catalogue.jar record all --out results ) | sed 's/^/  /'
recorded=${PIPESTATUS[0]}
if [ "$recorded" -ne 0 ] || [ ! -f "$results" ]; then
  if [ "${SD_EXTERNAL_SERVICES:-}" = "true" ]; then
    for n in 1 2 3; do tail -3 "$work/app$n.log" | sed "s/^/  app$n: /"; done
    grep -E 'ALERT' "$work/haproxy.log" | tail -3 | sed 's/^/  haproxy: /'
  else
    docker compose ps -a 2>/dev/null | sed 's/^/  /'
  fi
  finish 1 "FAIL: the recorder could not run every scenario (its last lines and the services' state are above)"
fi

# ------------------------------------------------------------------ the done-when conditions, from results.csv
echo
echo "Done when, from $results"
LC_ALL=C awk -F, -v minspeed="$MIN_SPEEDUP" -v minafter="$MIN_AFTER_DOWN" '
  NR == 1 { for (i = 1; i <= NF; i++) col[$i] = i; next }
  { for (c in col) v[$1, c] = $(col[c]); seen[$1] = 1 }
  function g(s, c) { return v[s, c] }
  END {
    # 0. the comparison is recorded
    if (!seen["lb-roundrobin"] || !seen["lb-leastconn"]) print "fail|round robin and least connections are not both recorded"
    else if (g("lb-leastconn", "algorithm") != "leastconn") print "fail|be_catalogue still balances with " g("lb-leastconn", "algorithm") ", not leastconn (lab step 3)"
    else print "ok|round robin p95 " g("lb-roundrobin", "p95_ms") " ms against least connections p95 " g("lb-leastconn", "p95_ms") " ms with app3 slow"
    # 1. no request fails after the health-check interval
    if (!seen["kill"]) print "fail|the kill scenario is not recorded"
    else if (g("kill", "down_at_s") == "") print "fail|HAProxy never marked the killed app2 DOWN, and " g("kill", "errors_after_down") " requests failed after the kill (add the health checks, lab step 4)"
    else if (g("kill", "errors_after_down") + 0 > 0) print "fail|" g("kill", "errors_after_down") " requests failed after HAProxy marked app2 DOWN"
    else if (g("kill", "requests_after_down") + 0 < minafter) print "fail|app2 went DOWN only at " g("kill", "down_at_s") " s, leaving " g("kill", "requests_after_down") " requests after it (" minafter " needed: check faster, inter 1s fall 2)"
    else print "ok|no request failed after app2 went DOWN: killed at " g("kill", "killed_at_s") " s, DOWN at " g("kill", "down_at_s") " s, 0 errors in the " g("kill", "requests_after_down") " requests after (" g("kill", "errors_in_window") " in between)"
    # 2. cached p95 at least 5 times lower
    if (!seen["nocache"] || !seen["cached"]) print "fail|the cache scenarios are not both recorded"
    else if (g("nocache", "errors") + 0 > 0 || g("cached", "errors") + 0 > 0) print "fail|the cache scenarios had errors (" g("nocache", "errors") " without the cache, " g("cached", "errors") " with it)"
    else {
      n = g("nocache", "p95_ms") + 0; c = g("cached", "p95_ms") + 0; r = (c > 0) ? n / c : 0
      if (r >= minspeed) printf "ok|cached p95 %.1f ms against %.1f ms without the cache: %.1f times lower\n", c, n, r
      else printf "fail|cached p95 %.1f ms against %.1f ms without the cache is only %.1f times lower (%d needed; hit ratio %s%%, lab step 6)\n", c, n, r, minspeed, g("cached", "hit_ratio_pct")
    }
    # 3. a replayed stampede makes one database call
    if (!seen["stampede"]) print "fail|the stampede is not recorded"
    else if (g("stampede", "errors") + 0 > 0) print "fail|" g("stampede", "errors") " of the stampede requests failed"
    else if (g("stampede", "stale") + 0 > 0) print "fail|" g("stampede", "stale") " stampede responses showed the old price (invalidate the menu after the commit, lab step 6)"
    else if (g("stampede", "db_calls") + 0 != 1) print "fail|the replayed stampede made " g("stampede", "db_calls") " database calls, not 1 (request coalescing, lab step 7)"
    else print "ok|the replayed stampede made 1 database call for " g("stampede", "requests") " requests (through HAProxy: " g("stampede-lb", "db_calls") ", one per instance)"
  }' "$results" >"$work/checks.txt"
while IFS='|' read -r state text; do
  if [ "$state" = ok ]; then echo "  ok    $text"; else echo "  todo  $text"; reasons+=("$text"); fi
done <"$work/checks.txt"

echo
if [ ${#reasons[@]} -eq 0 ]; then finish 0 "PASS"; fi
msg=""
for r in "${reasons[@]}"; do msg="${msg:+$msg; }$r"; done
finish 1 "FAIL: $msg"
