#!/usr/bin/env bash
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar
