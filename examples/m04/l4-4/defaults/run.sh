#!/usr/bin/env bash
# The same three failures under three error-handling set-ups.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
J='Content-Type: application/json'
R='X-Correlation-Id: 7f3c9a10'
requests() {
  say "curl -s -i \$BASE/products/RR-SKU-9999 -H '$R' | hb"
  say "curl -s -i -X PUT \$BASE/products/RR-SKU-0042/price -H '$J' -H '$R' -d '{\"price\":' | hb"
  say "curl -s -i -X PUT \$BASE/products/RR-SKU-0042/price -H '$J' -H '$R' -d '{\"price\":32.00}' | hb"
}
echo '### A. Boot defaults'
start; requests; stop
echo '### B. spring.mvc.problemdetails.enabled=true'
start --spring.mvc.problemdetails.enabled=true; requests; stop
echo '### C. B plus renderUnhandledExceptions(true) and an ErrorResponse.Interceptor'
start --spring.mvc.problemdetails.enabled=true --catalogue.problems.render-all=true; requests; stop
echo '# The server log keeps what the client must not see:'
grep -A2 -E 'ERROR .*ProblemDetailExceptionHandler' target/app.log | sed -E 's/^.*ERROR [0-9]+ --- \[[^]]*\] /ERROR /' | grep -v '^$'
