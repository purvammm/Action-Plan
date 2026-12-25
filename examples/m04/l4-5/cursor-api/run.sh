#!/usr/bin/env bash
# catalogue-service on PostgreSQL: offset vs keyset pages, merge patch, and a 202 import.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
J='Content-Type: application/json'
echo '# Before anything changes: offset page 0 and keyset page 1 hold the same rows'
say "curl -s \"\$BASE/products?page=0&size=3\" | jq -c '{skus: [.content[].sku], page}'"
say "curl -s \"\$BASE/products/scroll?limit=3\" | jq -c '{skus: [.items[].sku], next}'"
NEXT=$(curl -s "$BASE/products/scroll?limit=3" | jq -r .next)
echo '# A new product arrives that sorts first'
say "curl -s -o /dev/null -w '%{http_code}\n' -X POST \$BASE/products -H '$J' -d '{\"sku\":\"RR-SKU-0733\",\"name\":\"A2 cow milk 1 l\",\"price\":90.00}'"
echo '# Second page, both ways'
say "curl -s \"\$BASE/products?page=1&size=3\" | jq -c '[.content[].sku]'"
say "curl -s \"\$BASE/products/scroll?limit=3&cursor=$NEXT\" | jq -c '[.items[].sku]'"
echo '# JSON Merge Patch: change the name, remove the badge, leave the price alone'
M='Content-Type: application/merge-patch+json'
say "curl -s -X PATCH \$BASE/products/RR-SKU-0042 -H '$M' -d '{\"name\":\"Toned milk 500 ml pouch\",\"badge\":null}'; echo"
say "curl -s -o /dev/null -w '%{http_code}\n' -X PATCH \$BASE/products/RR-SKU-0042 -H '$M' -d '{\"price\":null}'"
echo '# A long-running import: 202 Accepted and a status resource'
export SHOW_HEADERS=location,retry-after
say "curl -s -i -X POST \$BASE/imports -H '$J' -d '{\"rows\":[{\"sku\":\"RR-SKU-0042\",\"price\":31.00},{\"sku\":\"RR-SKU-0311\",\"price\":39.00}]}' | hb"
say "curl -s \$BASE/imports/imp-0001; echo"
sleep 2
say "curl -s \$BASE/imports/imp-0001; echo"
stop
