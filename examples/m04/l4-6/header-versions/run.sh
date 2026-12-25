#!/usr/bin/env bash
# One URI, two representations, chosen by the API-Version header.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
start
export SHOW_HEADERS=deprecation,sunset,link
P="\$BASE/products/RR-SKU-0042"
say "curl -s -i $P | hb"
say "curl -s -i $P -H 'API-Version: 1' | hb"
say "curl -s -i $P -H 'API-Version: 2.0' | hb"
say "curl -s -i $P -H 'API-Version: 3.0' | hb"
say "curl -s \$BASE/stores -H 'API-Version: 2.0'; echo"
stop
