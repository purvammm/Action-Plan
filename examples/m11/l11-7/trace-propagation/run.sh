#!/usr/bin/env bash
# Starts an OTLP stand-in and three services, sends three orders through them, then prints the evidence.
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
post() { curl -s -o /dev/null -w "  HTTP %{http_code}\n" -X POST -H 'Content-Type: application/json' "$@" "http://127.0.0.1:$ORDER/orders"; }
echo "== 1. Ananya's order, no traceparent from the client"
post -d '{"orderId":"RR-PNQ-2027-000123","store":"PNQ-BANER","sku":"RR-SKU-0042"}'
echo "== 2. Rohan's order, the gateway sent traceparent 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
post -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' \
     -d '{"orderId":"RR-BLR-2027-000124","store":"BLR-HSR","sku":"RR-SKU-0042"}'
echo "== 3. Meera's order, traceparent with flags 00 (the caller did not sample it)"
post -H 'traceparent: 00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-00' \
     -d '{"orderId":"RR-HYD-2027-000125","store":"HYD-GACHI","sku":"RR-SKU-0042"}'
for i in $(seq 1 300); do [ "$(grep -c 'sending SMS' notification.log || true)" -ge 3 ] && break; sleep 0.1; done
sleep 1
kill -TERM "${pids[@]:1}"; wait "${pids[@]:1}" 2>/dev/null || true      # graceful stop flushes the last spans
echo "== log lines: [application] [traceId-spanId] message"
for s in order inventory notification; do
  grep -h -E 'placing|reserving stock|sending SMS' "$s.log" \
    | sed -E 's/^.*(\[[a-z]+-service\]) \[[^]]*\] (\[[^]]*\]) .* : (.*)$/  \1 \2 \3/'
done
echo "== per order"
python3 tools/check_logs.py order.log inventory.log notification.log
echo "== spans, rebuilt from what each service exported"
python3 tools/trace_tree.py order.log inventory.log notification.log
echo "== the OTLP stand-in received"
sort otlp.log | uniq -c | awk '{ $1 = ""; print " " $0 }' | sed -E 's/OTel-OTLP-Exporter-Java\/[0-9.]+/OTel-OTLP-Exporter-Java/' | sort -u
rm -f order.log inventory.log notification.log otlp.log
