#!/usr/bin/env bash
# Records research/recordings/tx-propagation.json for the tx-propagation simulator (lesson 6.5).
#
#   ./record.sh OUT_FILE
#
# Builds a Spring Boot 4.2.1 application (Hibernate ORM 7.4, JpaTransactionManager and
# JdbcTransactionManager at DEBUG) and runs ten propagation scenarios against PostgreSQL, each on
# empty tables. finish.mjs numbers the volatile identities (EntityManager and connection hashes,
# backend PIDs) by first appearance and attaches the source snippets, so two runs give the same
# bytes; meta.recordedAt keeps the committed date while the content stays the same.
#
# PostgreSQL: in the course build sandbox (no Docker) the script re-runs itself inside
# tools/sandbox/with-services.sh, which starts PostgreSQL 19 from local binaries. On a laptop,
# start PostgreSQL 19 with Docker first:
#   docker compose -f labs/infra/compose.yaml --profile db up -d --wait
# The application then connects to localhost:5432, database rasoi, user rasoi, password rasoi
# (SPRING_DATASOURCE_URL, _USERNAME and _PASSWORD override that).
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
java -jar target/app.jar --out="$tmp/run1.json" \
  required-joins required-inner-fails requires-new-inner-fails requires-new-outer-fails \
  self-invocation checked-default checked-rollback-for nested-jpa nested-jdbc
java -jar target/app.jar --demo.nested-allowed=true --out="$tmp/run2.json" nested-jpa
node finish.mjs "$out" "$here/../../recordings/tx-propagation.json" "$tmp/run1.json" "$tmp/run2.json"
