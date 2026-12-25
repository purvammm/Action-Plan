#!/usr/bin/env bash
# Builds the monolith, places two orders and reads what reached Kafka as delivery-service would.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar | grep -E '^(==|  )'
