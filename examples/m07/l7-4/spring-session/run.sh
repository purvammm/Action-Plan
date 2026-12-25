#!/usr/bin/env bash
set -euo pipefail
valkey-cli() { command valkey-cli -p "$SPRING_DATA_REDIS_PORT" "$@"; }
say() { echo "\$ $1"; eval "$1"; }
"$MVNW" -q -ntp -o package -DskipTests
say 'java -jar target/app.jar'
KEY="$(valkey-cli --scan --pattern 'rasoi:session:sessions:*' | head -1)"
echo "\$ valkey-cli --scan --pattern 'rasoi:session:*'"
valkey-cli --scan --pattern 'rasoi:session:*'
say "valkey-cli TYPE $KEY"
say "valkey-cli HKEYS $KEY | sort"
say "valkey-cli TTL $KEY"
