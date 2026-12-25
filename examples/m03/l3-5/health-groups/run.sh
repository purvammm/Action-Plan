#!/usr/bin/env bash
# Health, liveness and readiness of catalogue-service with PostgreSQL up, then unreachable.
# Run with a PostgreSQL 19 service (SPRING_DATASOURCE_URL set) through port-lock.sh 18084.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1

start() {
  java -jar target/app.jar > app.log 2>&1 &
  APP=$!
  for _ in $(seq 1 150); do (exec 3<>/dev/tcp/127.0.0.1/18084) 2>/dev/null && return; sleep 0.2; done
  echo "catalogue-service did not start"; cat app.log; exit 1
}
probe() {   # body and status code of one health path
  echo "\$ curl -s -w ' HTTP %{http_code}\n' localhost:18084/actuator/$1"
  curl -s -w ' HTTP %{http_code}\n' "localhost:18084/actuator/$1"
}
tour() { probe health; probe health/liveness; probe health/readiness; }

echo "# PostgreSQL 19 is running and SPRING_DATASOURCE_URL points at it"
start; tour; kill "$APP"; wait "$APP" 2>/dev/null
echo
echo '# Same jar, but nothing listens at the database address'
export SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:1/catalogue
echo "\$ export SPRING_DATASOURCE_URL=$SPRING_DATASOURCE_URL"
start; tour; kill "$APP"; wait "$APP" 2>/dev/null
rm -f app.log
