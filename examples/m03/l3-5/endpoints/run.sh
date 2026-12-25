#!/usr/bin/env bash
# A tour of catalogue-service's Actuator endpoints on port 18083 (run through port-lock.sh 18083).
set -uo pipefail
# No -o here: the CycloneDX goal skips itself when Maven runs offline.
"$MVNW" -q -ntp package -DskipTests || exit 1
java -jar target/app.jar > app.log 2>&1 &
APP=$!
for _ in $(seq 1 150); do (exec 3<>/dev/tcp/127.0.0.1/18083) 2>/dev/null && break; sleep 0.2; done
say() { echo "\$ $1"; eval "$1"; }

say "curl -s localhost:18083/actuator | jq -r '._links | keys | join(\" \")'"
for i in 1 2 3; do curl -s -o /dev/null localhost:18083/products/RR-SKU-0042; done
echo '$ for i in 1 2 3; do curl -s -o /dev/null localhost:18083/products/RR-SKU-0042; done'
say "curl -s -G localhost:18083/actuator/metrics/http.server.requests --data-urlencode 'tag=uri:/products/{sku}' | jq -c '[.measurements[] | select(.statistic == \"COUNT\")]'"
say "curl -s localhost:18083/actuator/prometheus | grep '^http_server_requests_seconds_count'"
say "curl -s localhost:18083/actuator/sbom; echo"
say "curl -s localhost:18083/actuator/sbom/application | jq -r '.components | length'"
say "curl -s localhost:18083/actuator/sbom/application | jq -r '.components[] | select(.name == \"tomcat-embed-core\" or .name == \"spring-webmvc\") | .purl'"
say "curl -s -H 'Accept: text/plain' localhost:18083/actuator/threaddump | head -2"
for e in env heapdump shutdown; do
  say "curl -s -o /dev/null -w '%{http_code}\n' localhost:18083/actuator/$e"
done

kill "$APP"; wait "$APP" 2>/dev/null
rm -f app.log
