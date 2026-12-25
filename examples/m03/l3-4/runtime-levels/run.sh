#!/usr/bin/env bash
# Changes the level of the "pricing" log group on a running catalogue-service, then resets it.
# Run it through tools/sandbox/port-lock.sh 18082.
set -uo pipefail
"$MVNW" -q -ntp -o package -DskipTests || exit 1

java -jar target/app.jar > app.log 2>&1 &
APP=$!
for _ in $(seq 1 150); do (exec 3<>/dev/tcp/127.0.0.1/18082) 2>/dev/null && break; sleep 0.2; done

SEEN=0
logged() {   # print the lines the application logged since the last call
  sleep 0.3
  tail -n +$((SEEN + 1)) app.log | sed 's/^/  app.log | /'
  SEEN=$(wc -l < app.log)
}
say() { echo "\$ $1"; out=$(eval "$1"); echo "$out"; }
level() {   # POST a level (or {} to clear it) to the pricing group
  say "curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Content-Type: application/json' -d '$1' localhost:18082/actuator/loggers/pricing"
}

say 'curl -s localhost:18082/products/RR-SKU-0042/price'
logged
say 'curl -s localhost:18082/actuator/loggers/pricing'
level '{"configuredLevel":"DEBUG"}'
say 'curl -s "localhost:18082/products/RR-SKU-0042/price?store=BLR-HSR"'
logged
say 'curl -s localhost:18082/actuator/loggers/in.rasoirush.catalogue.pricing'
level '{}'
say 'curl -s localhost:18082/actuator/loggers/pricing'
say 'curl -s localhost:18082/products/RR-SKU-0042/price'
logged
echo '  (nothing logged: with no level of its own, the group inherits root, WARN)'
level '{"configuredLevel":"INFO"}'
say 'curl -s localhost:18082/products/RR-SKU-0042/price'
logged

kill "$APP"; wait "$APP" 2>/dev/null
rm -f app.log
