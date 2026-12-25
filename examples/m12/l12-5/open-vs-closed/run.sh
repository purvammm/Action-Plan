#!/usr/bin/env bash
# The same 2-second freeze, measured by a closed and by an open load model.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
java -jar target/app.jar --server.port="$PORT" > app.log 2>&1 &
PID=$!
for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
k6 run -q -e PORT="$PORT" -e MODEL=open -e LABEL=warm-up search.js > /dev/null
for model in closed open; do
  echo "\$ k6 run -e MODEL=$model search.js      # the service freezes for 2 s at t = 10 s"
  ( sleep 10; curl -s -o /dev/null -X POST "localhost:$PORT/admin/freeze?ms=2000" ) &
  k6 run -q -e PORT="$PORT" -e MODEL="$model" -e LABEL="$model model" search.js
  wait $!
done
kill "$PID"; wait "$PID" 2>/dev/null
rm -f app.log
