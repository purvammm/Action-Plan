#!/usr/bin/env bash
# A migration waiting for an ACCESS EXCLUSIVE lock blocks every later query on the table.
# Three psql sessions: a forgotten open transaction, the migration, and the checkout.
set -uo pipefail
export PGOPTIONS='-c client_min_messages=warning'
out="$RR_SERVICES_DIR"
psql -X -q -f catalogue.sql

now() { date +%s.%N; }
secs() { awk -v a="$1" -v b="$2" 'BEGIN { printf "%.1f s", b - a }'; }
# Waits until some session matches a condition on pg_stat_activity.
wait_until() {
  for _ in $(seq 1 400); do
    [ "$(psql -X -q -At -c "select count(*) from pg_stat_activity where $1")" -gt 0 ] && return 0
    sleep 0.05
  done
  echo "timed out waiting for: $1"
}

# An analyst's session: reads the table, then sits "idle in transaction" for 6 s.
forgotten_transaction() {
  printf 'begin;\nselect count(*) from product;\n\\! sleep 6\ncommit;\n' \
    | PGAPPNAME=analyst psql -X -q > /dev/null
}
# The checkout path of catalogue-service: one indexed read.
checkout() {
  local t0; t0=$(now)
  PGAPPNAME=checkout psql -X -q -At -c "select price from product where sku = 'RR-SKU-0042'" > /dev/null
  echo ">> checkout read the price after $(secs "$t0" "$(now)")" > "$out/checkout.txt"
}
# The migration, with an optional lock_timeout.
migrate() {
  local t0; t0=$(now)
  if PGAPPNAME=migration PGOPTIONS="-c lock_timeout=$1 -c client_min_messages=warning" \
       psql -X -q -v ON_ERROR_STOP=1 -c "alter table product add column $2 text" 2>&1; then
    echo ">> migration ($2) finished after $(secs "$t0" "$(now)")"
  else
    echo ">> migration ($2) gave up after $(secs "$t0" "$(now)")"
  fi
}
queue() {
  psql -X -q -P footer=off -c "
    select a.application_name as session, a.state, coalesce(a.wait_event_type, '-') as waiting_for,
           coalesce((select string_agg(b.application_name, ', ') from pg_stat_activity b
                     where b.pid = any(pg_blocking_pids(a.pid))), '-') as blocked_by,
           left(a.query, 45) as query
    from pg_stat_activity a where a.application_name in ('analyst', 'migration', 'checkout')
    order by a.backend_start"
}

echo '== 1. The migration waits for the lock, and the checkout queues behind it'
forgotten_transaction & analyst=$!
wait_until "application_name = 'analyst' and state = 'idle in transaction'"
migrate 0 badge > "$out/migration.txt" &
wait_until "application_name = 'migration' and wait_event_type = 'Lock'"
checkout &
wait_until "application_name = 'checkout' and wait_event_type = 'Lock'"
queue
wait
cat "$out/migration.txt" "$out/checkout.txt"

echo '== 2. The same situation, with lock_timeout = 1s on the migration'
forgotten_transaction & analyst=$!
wait_until "application_name = 'analyst' and state = 'idle in transaction'"
migrate 1s category > "$out/migration.txt" & migration=$!
wait_until "application_name = 'migration' and wait_event_type = 'Lock'"
checkout & lookup=$!
wait "$migration" "$lookup"
cat "$out/migration.txt" "$out/checkout.txt"
echo '>> the deploy retries the migration once the forgotten transaction has ended'
wait "$analyst"
migrate 1s category
