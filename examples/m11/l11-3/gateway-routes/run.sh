#!/usr/bin/env bash
# One echo backend, two gateway instances (A and B) sharing rate-limit buckets in Valkey.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
free_port() { python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()'; }
BACKEND=$(free_port); GW_A=$(free_port); GW_B=$(free_port)
java backend/EchoBackend.java "$BACKEND" & pids=($!)
# Only instance A trusts the local proxy, so only A adds X-Forwarded-* headers
java -jar target/gateway.jar --server.port="$GW_A" --backend.url="http://127.0.0.1:$BACKEND" --gateway.instance=A \
  --spring.cloud.gateway.server.webmvc.trusted-proxies='127\.0\.0\.1' > gateway-a.log 2>&1 & pids+=($!)
java -jar target/gateway.jar --server.port="$GW_B" --backend.url="http://127.0.0.1:$BACKEND" --gateway.instance=B > gateway-b.log 2>&1 & pids+=($!)
# stop the gateways and wait for them, so they never outlive Valkey; keep their logs only on failure
trap 'kill "${pids[@]}" 2>/dev/null || true; wait "${pids[@]}" 2>/dev/null || true; if [ "${ok:-}" = 1 ]; then rm -f gateway-*.log; fi' EXIT
for p in "$BACKEND" "$GW_A" "$GW_B"; do
  for i in $(seq 1 300); do (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null && break; sleep 0.1; done
done
show() { sed -E "s/\b$BACKEND\b/<backend-port>/g; s/\b$GW_A\b/<gateway-a-port>/g; s/\b$GW_B\b/<gateway-b-port>/g"; }

echo "== 1. GET /api/catalogue/products/RR-SKU-0042 with a Cookie, through A (trusted-proxies set) and B (not set)"
curl -s -H 'Cookie: SESSION=4f1c' "http://127.0.0.1:$GW_A/api/catalogue/products/RR-SKU-0042" | show
curl -s -H 'Cookie: SESSION=4f1c' "http://127.0.0.1:$GW_B/api/catalogue/products/RR-SKU-0042" | show

echo "== 2. Ananya places 5 orders within a minute, alternating gateway A and B"
for i in 1 2 3 4 5; do
  if [ $((i % 2)) -eq 1 ]; then gw=A; port=$GW_A; else gw=B; port=$GW_B; fi
  curl -s -o /dev/null -X POST -H 'X-Customer-Id: ananya' -H 'Content-Type: application/json' -d '{"sku":"RR-SKU-0042","quantity":1}' \
    -w "  order $i via $gw: %{http_code}  X-RateLimit-Remaining: %header{x-ratelimit-remaining}\n" "http://127.0.0.1:$port/api/orders"
done
echo "== 3. Rohan has his own bucket"
curl -s -o /dev/null -X POST -H 'X-Customer-Id: rohan' -d '{}' \
  -w "  order 1 via B: %{http_code}  X-RateLimit-Remaining: %header{x-ratelimit-remaining}\n" "http://127.0.0.1:$GW_B/api/orders"
echo "== 4. No X-Customer-Id: the key resolver finds no key"
curl -s -o /dev/null -X POST -d '{}' -w "  %{http_code}\n" "http://127.0.0.1:$GW_A/api/orders"
echo "== 5. No route matches"
curl -s -o /dev/null -w "  GET /api/payments/RR-PNQ-2027-000123: %{http_code}\n" "http://127.0.0.1:$GW_A/api/payments/RR-PNQ-2027-000123"
echo "== the buckets in Valkey"
valkey-cli -p "$SPRING_DATA_REDIS_PORT" --scan | sort | sed 's/^/  key /'
ok=1
