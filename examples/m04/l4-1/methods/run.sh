#!/usr/bin/env bash
# Sends each method twice (where it matters) to order-service on a free local port.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
J='Content-Type: application/json'

echo '# PUT twice: same state'
say "curl -s -X PUT \$BASE/carts/ananya/items/RR-SKU-0042 -H '$J' -d '{\"quantity\":2}'; echo"
say "curl -s -X PUT \$BASE/carts/ananya/items/RR-SKU-0042 -H '$J' -d '{\"quantity\":2}'; echo"
echo '# POST twice: two orders'
for i in 1 2; do
  say "curl -s -o /dev/null -w '%{http_code} %header{location}\n' -X POST \$BASE/orders -H '$J' -d '{\"customer\":\"ananya\",\"sku\":\"RR-SKU-0042\",\"quantity\":2}'"
done
say "curl -s \"\$BASE/orders?customer=ananya\" | jq -r '.[].orderNumber'"
echo '# DELETE twice: same state, different status'
say "curl -s -o /dev/null -w '%{http_code}\n' -X DELETE \$BASE/carts/ananya/items/RR-SKU-0042"
say "curl -s -o /dev/null -w '%{http_code}\n' -X DELETE \$BASE/carts/ananya/items/RR-SKU-0042"
echo '# The same search with GET and with QUERY'
say "curl -s \"\$BASE/products?category=dairy&maxPrice=40\" | jq -c 'map(.sku)'"
say "curl -s -X QUERY \$BASE/products -H '$J' -d '{\"store\":\"PNQ-BANER\",\"maxPrice\":40,\"categories\":[\"dairy\"]}' | jq -c 'map(.sku)'"
say "curl -s -i -X OPTIONS \$BASE/products | grep -i -E '^(allow|accept-query):'"
say "curl -s -o /dev/null -w '%{http_code}\n' -X QUERY \$BASE/products -H 'Content-Type: text/plain' -d 'dairy'"
stop
