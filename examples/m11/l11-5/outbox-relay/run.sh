#!/usr/bin/env bash
# Builds order-service (with an inventory-service consumer) and runs OutboxDemo on PostgreSQL and Kafka.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar | grep -E '^(==|  )'
