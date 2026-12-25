#!/usr/bin/env bash
# Builds the monolith and runs RegistryDemo against PostgreSQL 19, then shows the registry table.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar
echo "== the registry table that Spring Modulith created"
psql -X -q -c '\d event_publication' | grep -E '^ [a-z_]+ ' | awk -F'|' '{gsub(/ +$/, "", $1); gsub(/^ +| +$/, "", $2); print "  " $1 " " $2}'
