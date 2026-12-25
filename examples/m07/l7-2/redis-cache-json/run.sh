#!/usr/bin/env bash
# Runs catalogue-service twice against Valkey: with Boot's default value serialiser, then with JSON.
set -euo pipefail
valkey-cli() { command valkey-cli -p "$SPRING_DATA_REDIS_PORT" "$@"; }
say() { echo "\$ $1"; eval "$1"; }
"$MVNW" -q -ntp -o package -DskipTests

say 'java -jar target/app.jar'
say 'valkey-cli --scan'
echo
say 'java -jar target/app.jar --spring.profiles.active=json'
say 'valkey-cli --scan | sort'
for key in products::RR-SKU-0042 products::RR-SKU-9999 stock::PNQ-BANER:RR-SKU-0042; do
  say "valkey-cli TTL $key"
done
say 'valkey-cli GET products::RR-SKU-0042'
say 'valkey-cli --no-raw GET products::RR-SKU-9999'
