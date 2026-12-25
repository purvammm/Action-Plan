#!/usr/bin/env bash
# Actuator behind its own chain, masked values, and the audit trail Spring Security feeds.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
SPRING_DATASOURCE_PASSWORD=pg-demo-secret start   # a secret in the environment, as in production
OPS=oncall:rasoi-demo-2027
code() { curl -s -o /dev/null -w '%{http_code}\n' "$@"; }

echo '# Who may see what'
echo -n 'GET /actuator/health    anonymous -> '; curl -s "$BASE/actuator/health"; echo
echo -n 'GET /actuator/health    oncall    -> '; curl -s -u "$OPS" "$BASE/actuator/health" | jq -c '{status, components: (.components | keys)}'
echo -n 'GET /actuator/env       anonymous -> '; code "$BASE/actuator/env"
echo -n 'GET /actuator/env       ananya    -> '; code -u ananya:rasoi-demo-2027 "$BASE/actuator/env"
echo -n 'GET /actuator/heapdump  oncall    -> '; code -u "$OPS" "$BASE/actuator/heapdump"
echo -n 'GET /actuator/env/spring.datasource.password oncall -> '
curl -s -u "$OPS" "$BASE/actuator/env/spring.datasource.password" | jq -c '.property'
echo '# Three wrong passwords for ananya, then the audit trail'
for _ in 1 2 3; do code -u ananya:guess "$BASE/orders/RR-PNQ-2027-000123" > /dev/null; done
curl -s -u "$OPS" "$BASE/actuator/auditevents" |
  jq -r '.events[] | [.type, .principal, (.data.type // .data.details.remoteAddress // "")] | @tsv' | sort | uniq -c
stop
