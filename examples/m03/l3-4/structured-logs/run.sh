#!/usr/bin/env bash
# Starts catalogue-service on port 18081, sends three requests, then prints what it logged.
# Run it through tools/sandbox/port-lock.sh 18081 so that parallel builds never share the port.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1

start() {   # start the jar with extra arguments and wait until port 18081 accepts connections
  java -jar target/app.jar "$@" > app.log 2>&1 &
  APP=$!
  for _ in $(seq 1 150); do (exec 3<>/dev/tcp/127.0.0.1/18081) 2>/dev/null && return 0; sleep 0.2; done
  echo "catalogue-service did not start"; cat app.log; exit 1
}
stop() { kill "$APP"; wait "$APP" 2>/dev/null; }
show() { tr -d '\r' | grep -i -e '^HTTP/' -e '^x-correlation-id' -e '^{'; echo; }

start
echo '$ curl -si -H "X-Correlation-Id: c-7f3a9c21-baner" localhost:18081/products/RR-SKU-0042'
curl -si -H "X-Correlation-Id: c-7f3a9c21-baner" localhost:18081/products/RR-SKU-0042 | show
echo '$ curl -si localhost:18081/products/RR-SKU-0042'
curl -si localhost:18081/products/RR-SKU-0042 | show
echo "\$ curl -si -X POST -H 'Content-Type: application/json' -d '{\"otp\":\"4821\"}' localhost:18081/orders/RR-PNQ-2027-000123/delivery"
curl -si -X POST -H 'Content-Type: application/json' -d '{"otp":"4821"}' localhost:18081/orders/RR-PNQ-2027-000123/delivery | show
stop
echo '$ cat app.log'
cat app.log
echo '$ grep -c 4821 app.log'
grep -c 4821 app.log

for format in logstash gelf; do
  start --logging.structured.format.console=$format
  curl -s -o /dev/null -H "X-Correlation-Id: c-7f3a9c21-baner" localhost:18081/products/RR-SKU-0042
  stop
  echo "\$ cat app.log    # started with --logging.structured.format.console=$format"
  cat app.log
done
rm -f app.log
