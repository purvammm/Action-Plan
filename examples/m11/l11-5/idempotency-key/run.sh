#!/usr/bin/env bash
# Builds payment-service (with order-service's client and a PaySetu stand-in) and replays the incident.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
PORT=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')
java -jar target/app.jar --server.port="$PORT"
echo "== payment rows in PostgreSQL"
psql -X -q -A -F '  ' -c "select order_id, amount, charge_id from payment order by order_id, charge_id" | sed '$d' | sed 's/^/  /'
