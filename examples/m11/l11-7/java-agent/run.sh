#!/usr/bin/env bash
# The same three services, without Boot's tracing starter, each started with the OpenTelemetry Java agent.
set -euo pipefail
"$MVNW" -q -ntp package -DskipTests             # also copies the agent jar to target/agent/
free_port() { python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()'; }
ORDER=$(free_port); INVENTORY=$(free_port); NOTIFY=$(free_port)
pids=()
start() {
  java -javaagent:target/agent/opentelemetry-javaagent.jar \
       -Dotel.service.name="$1-service" \
       -Dotel.traces.exporter=logging-otlp -Dotel.metrics.exporter=none -Dotel.logs.exporter=none \
       -Dotel.bsp.schedule.delay=200 \
       -jar target/app.jar --rr.service="$1" --spring.application.name="$1-service" --server.port="$2" \
       --inventory.base-url="http://127.0.0.1:$INVENTORY" > "$1.log" 2>&1 & pids+=($!)
}
start inventory "$INVENTORY"; start notification "$NOTIFY"; start order "$ORDER"
trap 'kill "${pids[@]}" 2>/dev/null || true' EXIT
for p in "$ORDER" "$INVENTORY" "$NOTIFY"; do
  for i in $(seq 1 600); do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && break; sleep 0.1; done
done
echo "== what the JVM printed before Spring started (order-service)"
grep -h -m1 'Sharing is only supported' order.log | sed 's/^/  /'
grep -h -m1 -o 'opentelemetry-javaagent - version: .*' order.log | sed 's/^/  /'
echo "== Rohan's order, the gateway sent traceparent 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
curl -s -o /dev/null -w "  HTTP %{http_code}\n" -X POST -H 'Content-Type: application/json' \
     -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' \
     -d '{"orderId":"RR-BLR-2027-000124","store":"BLR-HSR","sku":"RR-SKU-0042"}' "http://127.0.0.1:$ORDER/orders"
for i in $(seq 1 300); do [ "$(grep -c 'sending SMS' notification.log || true)" -ge 1 ] && break; sleep 0.1; done
sleep 2
kill -TERM "${pids[@]}"; wait "${pids[@]}" 2>/dev/null || true
echo "== log lines: [application] [trace_id-span_id] message"
for s in order inventory notification; do
  grep -h -E 'placing|reserving stock|sending SMS' "$s.log" \
    | sed -E 's/^.*(\[[a-z]+-service\]) \[[^]]*\] (\[[^]]*\]) .* : (.*)$/  \1 \2 \3/'
done
echo "== spans, rebuilt from what the agents exported (OpenTelemetry semantic conventions)"
python3 tools/trace_tree.py order.log inventory.log notification.log
[ -n "${KEEP_LOGS:-}" ] || rm -f order.log inventory.log notification.log
