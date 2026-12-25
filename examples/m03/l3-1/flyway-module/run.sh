#!/usr/bin/env bash
# Builds and starts the same application three times, each with a different way
# of adding Flyway, against an empty PostgreSQL schema each time.
set -euo pipefail
export PGOPTIONS='-c client_min_messages=warning'
for p in flyway-core-only flyway-starter classic; do
  echo "\$ ./mvnw -q -P $p package -DskipTests && java -jar target/app.jar"
  "$MVNW" -q -ntp -o -P "$p" package -DskipTests
  psql -X -q -c 'drop schema public cascade' -c 'create schema public'
  echo ">> app.jar holds $(unzip -l target/app.jar | grep -c 'BOOT-INF/lib/spring-boot-') spring-boot-* jars"
  java -jar target/app.jar
  echo
done
