#!/usr/bin/env bash
# CREATE INDEX CONCURRENTLY under Flyway: the default lock, a half-built index, and the fixes.
set -uo pipefail
export PGOPTIONS='-c client_min_messages=warning'
"$MVNW" -q -ntp -o package -DskipTests
rm -rf migrations && mkdir migrations

filter() {
  grep -E '^(INFO|ERROR) +Db|^Message|^Detected|^Caused by: org\.flywaydb\.core\.api\.FlywayException' \
    | sed -E 's/^Caused by: org.flywaydb.core.api.FlywayException: //' | awk '!seen[$0]++'
}
start() {
  echo "\$ java -jar target/app.jar $*"
  java -jar target/app.jar "$@" 2>&1 | filter
}
indexes() {
  psql -X -q -P footer=off -c "select indexrelid::regclass as index, indisvalid as valid
                               from pg_index where indrelid = 'product'::regclass and not indisprimary"
}
# Waits until some session matches a condition on pg_stat_activity.
wait_until() {
  for _ in $(seq 1 1200); do
    [ "$(psql -X -q -At -c "select count(*) from pg_stat_activity where $1")" -gt 0 ] && return 0
    sleep 0.05
  done
  echo "timed out waiting for: $1"
}
history() {
  psql -X -q -P footer=off -c "select installed_rank as rank, version, description, success
                               from flyway_schema_history order by installed_rank"
}

echo '== Release 1: the product table'
cp steps/V1__create_product.sql migrations/
start

echo '== Release 2: V2 builds an index concurrently, with the default transactional lock'
cp steps/V2__index_product_name.sql migrations/
echo '$ java -jar target/app.jar'
log="$RR_SERVICES_DIR/release2.log"
java -jar target/app.jar > "$log" 2>&1 &
wait_until "query like '%create index concurrently%' and wait_event_type = 'Lock'"
sleep 2
echo '>> start-up has not finished, and the index build is still waiting. Sessions of the service:'
psql -X -q -P footer=off -c "
  select a.state, a.wait_event_type || ':' || a.wait_event as waiting_for,
         (select string_agg(l.mode, ',') from pg_locks l where l.pid = a.pid and l.locktype = 'advisory') as advisory_lock,
         (select b.state from pg_stat_activity b where b.pid = any(pg_blocking_pids(a.pid))) as blocked_by,
         left(regexp_replace(a.query, '^--[^\n]*\n', ''), 60) as query
  from pg_stat_activity a
  where a.datname = current_database() and a.pid <> pg_backend_pid() and a.state <> 'idle'
  order by a.state desc"
echo '>> cancel the stuck statement on the server:'
psql -X -q -At -c "select 'pg_cancel_backend: ' || pg_cancel_backend(pid) from pg_stat_activity
                   where query like '%create index concurrently%' and pid <> pg_backend_pid()"
wait
filter < "$log"
indexes
history

echo '== V2 rewritten to be safe to re-run, and a session-level lock'
cp steps/V2__index_product_name.fixed.sql migrations/V2__index_product_name.sql
start --spring.flyway.postgresql.transactional-lock=false
indexes

echo '== V3 mixes a transactional and a non-transactional statement'
cp steps/V3__badge_default_and_index.sql migrations/
start --spring.flyway.postgresql.transactional-lock=false
rm -rf migrations
