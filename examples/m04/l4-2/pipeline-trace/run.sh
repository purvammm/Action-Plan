#!/usr/bin/env bash
# Starts catalogue-service, prints its MVC infrastructure, then traces three requests.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
for _ in $(seq 1 100); do grep -q '^MVC return value handlers' target/app.log && break; sleep 0.1; done
grep '^MVC ' target/app.log
OFFSET=$(stat -c %s target/app.log)
trace() {   # trace '<curl command>': run it, then print the trace lines the request produced
  printf '\n$ %s\n' "$1"
  eval "$1"
  sleep 0.3
  tail -c +$((OFFSET + 1)) target/app.log | grep '^| '
  OFFSET=$(stat -c %s target/app.log)
}
C="curl -s -o /dev/null -w 'HTTP %{http_code}\n' -X POST -H 'Content-Type: application/json'"
trace "$C \$BASE/products/RR-SKU-0042/stock-adjustments -d '{\"delta\":12,\"reason\":\"morning delivery\"}'"
trace "$C \$BASE/products/RR-SKU-0042/stock-adjustments -d '{\"reason\":\"recount\"}'"
trace "$C \$BASE/products/RR-SKU-9999/stock-adjustments -d '{\"delta\":1,\"reason\":\"recount\"}'"
stop
