#!/usr/bin/env bash
# The same three services as trace-propagation, with two common mistakes; one order goes through them.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
free_port() { python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()'; }
OTLP=$(free_port); ORDER=$(free_port); INVENTORY=$(free_port); NOTIFY=$(free_port)
python3 tools/otlp_stub.py "$OTLP" > otlp.log & pids=($!)
start() { java -jar target/app.jar --rr.service="$1" --spring.application.name="$1-service" --server.port="$2" \
            --otlp.port="$OTLP" --inventory.base-url="http://127.0.0.1:$INVENTORY" > "$1.log" 2>&1 & pids+=($!); }
start inventory "$INVENTORY"; start notification "$NOTIFY"; start order "$ORDER"
trap 'kill "${pids[@]}" 2>/dev/null || true' EXIT
for p in "$OTLP" "$ORDER" "$INVENTORY" "$NOTIFY"; do
  for i in $(seq 1 300); do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && break; sleep 0.1; done
done
echo "== Rohan's order, the gateway sent traceparent 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
curl -s -o /dev/null -w "  HTTP %{http_code}\n" -X POST -H 'Content-Type: application/json' \
     -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' \
     -d '{"orderId":"RR-BLR-2027-000124","store":"BLR-HSR","sku":"RR-SKU-0042"}' "http://127.0.0.1:$ORDER/orders"
for i in $(seq 1 300); do [ "$(grep -c 'sending SMS' notification.log || true)" -ge 1 ] && break; sleep 0.1; done
sleep 1
kill -TERM "${pids[@]:1}"; wait "${pids[@]:1}" 2>/dev/null || true      # graceful stop flushes the last spans
echo "== log lines: [application] [traceId-spanId] message"
python3 tools/log_lines.py order.log inventory.log notification.log
echo "== per order"
python3 tools/check_logs.py order.log inventory.log notification.log
echo "== spans, rebuilt from what each service exported"
python3 tools/trace_tree.py order.log inventory.log notification.log
rm -f order.log inventory.log notification.log otlp.log
