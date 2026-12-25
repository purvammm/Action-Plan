#!/usr/bin/env bash
# Docker Compose support where no container can start, the documented switch-off, and the packaged jar.
# Runs with a local PostgreSQL 19 (SPRING_DATASOURCE_URL is set by the build sandbox).
set -uo pipefail
# The sandbox's service wrapper exports SPRING_DOCKER_COMPOSE_ENABLED=false; clear it to see the default.
unset SPRING_DOCKER_COMPOSE_ENABLED
"$MVNW" -q -ntp -o package -DskipTests || exit 1
short() { sed "s#$PWD/##" | sed 's/^\(.\{150\}\).*/\1 .../'; }

echo '$ ./mvnw -q spring-boot:run'
"$MVNW" -q -ntp -o spring-boot:run 2>&1 | grep -E '^(INFO|ERROR)|^>>|Exception:|^Error' | short | head -5
echo
echo '$ ./mvnw -q spring-boot:run -Dspring-boot.run.arguments=--spring.docker.compose.enabled=false'
"$MVNW" -q -ntp -o spring-boot:run -Dspring-boot.run.arguments=--spring.docker.compose.enabled=false 2>&1 | grep -E '^(INFO|ERROR)|^>>' | short
echo
echo '$ unzip -l target/app.jar | grep -c docker-compose'
unzip -l target/app.jar | grep -c docker-compose
echo '$ java -jar target/app.jar'
java -jar target/app.jar 2>&1 | grep -E '^(INFO|ERROR)|^>>' | short
