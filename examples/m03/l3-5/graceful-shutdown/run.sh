#!/usr/bin/env bash
# SIGTERM arrives while an invoice request is in flight. Run through port-lock.sh 18085.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1

scenario() {   # $@: extra arguments for the jar
  echo "\$ java -jar target/app.jar $*"
  java -jar target/app.jar "$@" > app.log 2>&1 &
  APP=$!
  for _ in $(seq 1 150); do (exec 3<>/dev/tcp/127.0.0.1/18085) 2>/dev/null && break; sleep 0.2; done
  sleep 0.5
  echo '$ curl -s localhost:18085/orders/RR-PNQ-2027-000123/invoice &     # takes 3 s'
  curl -s -w '[HTTP %{http_code}]' localhost:18085/orders/RR-PNQ-2027-000123/invoice > inflight.txt 2>&1 &
  CURL=$!
  sleep 1
  echo '$ kill -TERM <pid>     # what Kubernetes sends during a rolling deploy'
  kill -TERM "$APP"
  sleep 0.3
  echo '$ curl -s -m 2 localhost:18085/orders/RR-PNQ-2027-000124       # a new request, sent during shutdown'
  curl -s -m 2 -w '[HTTP %{http_code}]' localhost:18085/orders/RR-PNQ-2027-000124; echo ", curl exit code $?"
  wait "$CURL"; code=$?
  echo "in-flight invoice request: $(cat inflight.txt), curl exit code $code"
  wait "$APP"; echo "order-service exit code: $?"
  sed 's/^/  app.log | /' app.log
  echo
}

scenario
scenario --server.shutdown=immediate
scenario --spring.lifecycle.timeout-per-shutdown-phase=1s
rm -f app.log inflight.txt
