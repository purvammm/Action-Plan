#!/usr/bin/env bash
# Two packers edit RR-SKU-0042 from the same version; then a shallow ETag on the price list.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
export SHOW_HEADERS=etag
P="\$BASE/products/RR-SKU-0042"
J='Content-Type: application/json'
echo '# Both packers read version 3'
say "curl -s -i $P | hb"
say "curl -s -i $P -H 'If-None-Match: \"v3\"' | hb"
echo '# Packer A saves first, packer B saves from the stale copy'
say "curl -s -i -X PUT $P -H '$J' -H 'If-Match: \"v3\"' -d '{\"name\":\"Toned milk 500 ml\",\"price\":32.00}' | hb"
say "curl -s -i -X PUT $P -H '$J' -H 'If-Match: \"v3\"' -d '{\"name\":\"Toned milk 500 ml\",\"price\":28.00}' | hb"
say "curl -s -i -X PUT $P -H '$J' -d '{\"name\":\"Toned milk 500 ml\",\"price\":28.00}' | hb"
echo '# ShallowEtagHeaderFilter: an ETag from the body hash'
say "curl -s -i \$BASE/stores/PNQ-BANER/price-list | hb"
say "curl -s -i \$BASE/stores/PNQ-BANER/price-list -H 'If-None-Match: \"03c82d070b18a8101142350557fe63432\"' | hb"
say "curl -s \$BASE/price-list-builds; echo"
stop
