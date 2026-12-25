#!/usr/bin/env bash
# order-service with business meters, scraped the way Prometheus scrapes it.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
java -jar target/app.jar --server.port="$PORT" > app.log 2>&1 &
PID=$!
for _ in $(seq 1 150); do curl -sf "localhost:$PORT/actuator/health" >/dev/null && break; sleep 0.2; done
scrape() { curl -s "localhost:$PORT/actuator/prometheus"; }
say() { echo "\$ curl -s localhost:PORT/actuator/prometheus | $1"; scrape | eval "$1"; }

echo '$ bash traffic.sh PORT      # 30 orders and 2 declined UPI payments'
bash traffic.sh "$PORT"
say "grep -E '^# TYPE rasoi_'"
say "grep -E '^rasoi_orders_placed_total'"
say "grep -E '^rasoi_riders_free'"
say "grep -E '^rasoi_checkout_seconds_(count|sum)\\{.*PNQ-BANER'"
say "grep -c '^rasoi_checkout_seconds_bucket{.*PNQ-BANER'"
say "grep -E '^rasoi_checkout_seconds_bucket\\{.*store=\"PNQ-BANER\",le=\"(0.1|0.3|\\+Inf)\"'"
say "grep -E '^rasoi_basket_value_rupees_bucket'"
say "grep -E '^rasoi_paysetu_call_seconds\\{'"
say "grep -E '^http_server_requests_seconds_count\\{.*uri=\"/checkout\"'"
echo '$ for n in $(seq 1 500); do curl -s -o /dev/null localhost:PORT/orders/RR-PNQ-2027-$n/track; done'
seq -f '%06g' 1 500 | xargs -P 8 -I{} curl -s -o /dev/null "localhost:$PORT/orders/RR-PNQ-2027-{}/track"
say "grep -c '^rasoi_tracking_polls_total'"
say "grep -c '^http_server_requests_seconds_bucket'"
kill "$PID"; wait "$PID" 2>/dev/null
rm -f app.log
