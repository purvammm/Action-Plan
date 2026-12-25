#!/usr/bin/env bash
# The drill "p99 doubled after a deploy": the same load against release 41 and release 42 of order-service.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
RATE=230
start() { # profile
  java -jar target/app.jar --server.port="$PORT" --spring.profiles.active="$1" > app.log 2>&1 &
  PID=$!
  for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
  k6 run -q -e PORT="$PORT" -e RATE=100 -e DURATION=5s checkout.js > /dev/null   # warm up the JIT
}
stop() { kill "$PID"; wait "$PID" 2>/dev/null; }
slow_paysetu_dump() { # 30 checkouts in flight while PaySetu takes 2 s to answer
  curl -sf -X POST "localhost:$PORT/chaos/paysetu-latency?ms=2000"
  for _ in $(seq 1 30); do curl -s -o /dev/null -X POST "localhost:$PORT/checkout?customer=ananya&amountPaise=6000" & done
  sleep 1
  echo '  $ jcmd <pid> Thread.print > dump.txt'
  jcmd "$PID" Thread.print > dump.txt
  python3 evidence.py dump dump.txt
  wait $(jobs -p | grep -v "^$PID$") 2>/dev/null
}
for release in 41 42; do
  echo "== release $release: $RATE checkouts a second for 20 s"
  start "release-$release"
  k6 run -q -e PORT="$PORT" -e RATE="$RATE" checkout.js
  python3 evidence.py metrics "$PORT"
  echo "== release $release: thread dump while PaySetu is slow and 30 checkouts are in flight"
  slow_paysetu_dump
  stop
done
rm -f app.log dump.txt
