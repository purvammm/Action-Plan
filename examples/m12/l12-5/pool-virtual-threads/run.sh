#!/usr/bin/env bash
# Order history on match night: 400 requests a second, each holding a connection for about 50 ms.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
run() { # label rate [extra Spring Boot arguments]
  local label="$1" rate="$2"; shift 2
  echo "== $label, $rate requests/s"
  java -jar target/app.jar --server.port="$PORT" "$@" > app.log 2>&1 &
  local pid=$!
  for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
  k6 run -q -e PORT="$PORT" -e RATE=150 -e DURATION=5s history.js > /dev/null   # warm up the JIT first
  k6 run -q -e PORT="$PORT" -e RATE="$rate" history.js
  local waiting; waiting=$(grep -o 'waiting=[0-9]*' app.log | sort -t= -k2 -n | tail -1)
  echo "  log: $(grep -c 'pool-timeout:' app.log) pool-timeout warnings, largest queue: ${waiting:-none}"
  [ "${SHOW_MESSAGE:-0}" = 1 ] && echo "  log: $(grep -m1 -o 'HikariPool-1 - Connection is not available.*' app.log)"
  kill "$pid"; wait "$pid" 2>/dev/null
}
run "platform threads (Tomcat's 200), pool of 10" 400
SHOW_MESSAGE=1 run "virtual threads, pool of 10" 400 --spring.threads.virtual.enabled=true
run "virtual threads, pool of 25, @ConcurrencyLimit 25" 400 --spring.threads.virtual.enabled=true \
    --spring.datasource.hikari.maximum-pool-size=25 --orders.history.max-concurrent=25
run "virtual threads, pool of 25, @ConcurrencyLimit 25" 800 --spring.threads.virtual.enabled=true \
    --spring.datasource.hikari.maximum-pool-size=25 --orders.history.max-concurrent=25
rm -f app.log
