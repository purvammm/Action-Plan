#!/usr/bin/env bash
# Content negotiation, caching headers and the 4xx codes Spring MVC produces by itself.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
P="\$BASE/products/RR-SKU-0042"

export SHOW_HEADERS=content-type,cache-control,last-modified,vary,allow,accept
say "curl -s -i $P | hb"
say "curl -s -i $P -H 'If-Modified-Since: Mon, 04 Jan 2027 05:30:00 GMT' | hb"
say "curl -s -i \$BASE/stores/PNQ-BANER/price-list -H 'Accept: text/csv' | hb"
say "curl -s -i \$BASE/stores/PNQ-BANER/price-list -H 'Accept: application/json' | hb"
export SHOW_HEADERS=content-type,allow,accept
say "curl -s -i $P -H 'Accept: application/xml' | hb"
say "curl -s -i $P -H 'Accept: text/plain;foo' | hb"
say "curl -s -i -X PUT $P/price -H 'Content-Type: text/plain' -d '32.00' | hb"
say "curl -s -i -X DELETE $P | hb"
say "curl -s -i \$BASE/products/RR-SKU-9999 | hb"
stop
