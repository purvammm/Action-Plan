#!/usr/bin/env bash
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
echo '$ java -jar target/app.jar'
java -jar target/app.jar
echo
echo '$ java -jar target/app.jar --rr.caching=off'
java -jar target/app.jar --rr.caching=off
