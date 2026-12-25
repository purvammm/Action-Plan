#!/usr/bin/env bash
# Push instead of pull: order-service sends its meters (and spans) over OTLP every step.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
free_port() { python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()'; }
PORT=$(free_port); OTLP_PORT=$(free_port)
python3 receiver.py "$OTLP_PORT" > received.jsonl &
RECEIVER=$!
java -jar target/app.jar --server.port="$PORT" --otlp.port="$OTLP_PORT" > app.log 2>&1 &
PID=$!
for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
echo '$ bash traffic.sh PORT      # 30 orders and 2 declined UPI payments, then 6 s of quiet'
bash traffic.sh "$PORT"
sleep 6
kill "$PID"; wait "$PID" 2>/dev/null          # the registry pushes once more on shutdown
sleep 0.5; kill "$RECEIVER"
echo '$ python3 receiver.py summary received.jsonl'
python3 receiver.py summary received.jsonl
rm -f app.log received.jsonl
