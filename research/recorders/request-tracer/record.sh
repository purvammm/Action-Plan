#!/usr/bin/env bash
# Records research/recordings/request-tracer.json for the request-tracer simulator (lesson 4.2).
#
#   ./record.sh OUT_FILE
#
# Builds catalogue-service on Spring Boot 4.2.1 (Spring MVC, Spring Security 7 JWT resource
# server, Framework 7 API versioning, the M04 lab's problem details) with trace hooks at every
# stage of the request path. On start-up it sends one good and seventeen faulty requests to
# itself over real HTTP and records each response (status, headers, body) and the stages the
# request passed. Tokens are signed with an RSA key generated at start-up, so no Keycloak is
# needed. finish.mjs replaces the random port in URLs; nothing else is volatile, so two runs give
# the same bytes; meta.recordedAt keeps the committed date while the content stays the same.
# Needs a JDK 25 and Node.js 20+; Maven comes from ./mvnw. No database.
set -euo pipefail
out="$(realpath -m "${1:?usage: record.sh OUT_FILE}")"
here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
./mvnw -q -ntp -B package -DskipTests
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# The WARN line Spring MVC logs for the DELETE request is expected; keep the console quiet.
java -jar target/app.jar --out="$tmp/raw.json" --logging.level.org.springframework.web.servlet.PageNotFound=ERROR
node finish.mjs "$out" "$here/../../recordings/request-tracer.json" "$tmp/raw.json"
