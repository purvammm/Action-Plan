#!/usr/bin/env bash
# Records research/recordings/n-plus-one.json for the n-plus-one simulator (lesson 6.3).
#
#   ./record.sh OUT_FILE
#
# Builds a Spring Boot 4.2.1 application (Hibernate ORM 7.4) with the order-history mapping of
# the lesson's worked example, seeds Ananya (10 orders x 3 lines) and Rohan (50 orders x 5 lines)
# and renders each history page five ways: lazy loop, JOIN FETCH, @EntityGraph, batch fetching
# (a second start with default_batch_fetch_size=16) and a DTO projection. datasource-proxy records
# every statement, its bind values and its row count; finish.mjs writes the recording. The
# database starts empty each time, so two runs give the same bytes; meta.recordedAt keeps the
# committed date while the content stays the same.
#
# PostgreSQL: in the course build sandbox (no Docker) the script re-runs itself inside
# tools/sandbox/with-services.sh, which starts PostgreSQL 19 from local binaries. On a laptop,
# start PostgreSQL 19 with Docker first:
#   docker compose -f labs/infra/compose.yaml --profile db up -d --wait
# The application then connects to localhost:5432, database rasoi, user rasoi, password rasoi
# (SPRING_DATASOURCE_URL, _USERNAME and _PASSWORD override that). It drops and recreates its
# tables (ddl-auto=create), so do not point it at a database you care about.
# Needs a JDK 25 and Node.js 20+; Maven comes from ./mvnw.
set -euo pipefail
out="$(realpath -m "${1:?usage: record.sh OUT_FILE}")"
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
if [ "${RR_EXTERNAL_SERVICES:-}" != "true" ] && [ -x "$root/tools/sandbox/with-services.sh" ] \
    && [ -x "${PGHOME:-${COURSE_CACHE:-/root/.cache/course}/pgsql19}/bin/pg_ctl" ]; then
  exec "$root/tools/sandbox/with-services.sh" pg -- "$0" "$out"
fi
cd "$here"
./mvnw -q -ntp -B package -DskipTests
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
java -jar target/app.jar --out="$tmp/run1.json" lazy join-fetch entity-graph projection
java -jar target/app.jar --spring.jpa.properties.hibernate.default_batch_fetch_size=16 --out="$tmp/run2.json" batch
node finish.mjs "$out" "$here/../../recordings/n-plus-one.json" "$tmp/run1.json" "$tmp/run2.json"
