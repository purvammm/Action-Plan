#!/usr/bin/env bash
# Builds the app and runs the claims against PostgreSQL (SPRING_DATASOURCE_URL comes from the sandbox).
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar
