#!/usr/bin/env bash
# Records research/recordings/isolation-lab.json for the isolation-lab simulator (lesson 5.4).
#
#   ./record.sh OUT_FILE
#
# Builds a small Java 25 program (plain JDBC, PostgreSQL JDBC 42.7.15 from the Boot 4.2.1 parent) that
# drives two sessions, A and B, through every interleaving of five scenarios (lost update, conditional
# UPDATE, SELECT ... FOR UPDATE, phantom, write skew) at READ COMMITTED, REPEATABLE READ and SERIALIZABLE:
# 228 runs. Each statement's result or error is kept; a third connection reports lock waits from
# pg_stat_activity, so the transcript order never depends on thread timing. The tables are reset
# before every run, so two runs give the same bytes; meta.recordedAt keeps the committed date while
# the content stays the same.
#
# PostgreSQL: in the course build sandbox (no Docker) the script re-runs itself inside
# tools/sandbox/with-services.sh, which starts PostgreSQL 19 from local binaries. On a laptop,
# start PostgreSQL 19 with Docker first:
#   docker compose -f labs/infra/compose.yaml --profile db up -d --wait
# The program then connects to localhost:5432, database rasoi, user rasoi, password rasoi
# (PGHOST, PGPORT, PGDATABASE, PGUSER and PGPASSWORD override that). It drops and recreates the
# tables stock, customer_order, store and rider, so do not point it at a database you care about.
# Needs a JDK 25; Maven comes from ./mvnw.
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
mkdir -p "$(dirname "$out")"
java -jar target/app.jar "$out" "$here/../../recordings/isolation-lab.json"
