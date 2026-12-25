#!/usr/bin/env bash
# Lesson 4.5: a PostgreSQL 19 primary ("mumbai") and a streaming standby ("hyderabad").
#
#   bash replica.sh      needs a running PostgreSQL 19 primary (PGHOST, PGPORT, PGUSER, PGPASSWORD;
#                        defaults localhost:5432, sangam/sangam) and pg_basebackup, pg_ctl and postgres
#                        on PATH. Toxiproxy (optional) adds 7 ms each way between the two servers.
#
# 1. lag breaks read-your-writes, and WAIT FOR LSN fixes it
# 2. what a commit waits for at each synchronous_commit level
# 3. a synchronous standby that cannot be reached blocks commits
# 4. failover during a partition: two primaries (split brain)
set -euo pipefail
export PGHOST="${PGHOST:-localhost}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-sangam}"
export PGPASSWORD="${PGPASSWORD:-sangam}" PGDATABASE="${PGDATABASE:-sangam}"

work="$(mktemp -d)"; standby="$work/hyderabad"; tp_pid=""
free_port() { if [ -n "${SD_TOOLS:-}" ]; then "$SD_TOOLS/free-port.sh"; else echo "$1"; fi; }
# PostgreSQL refuses to run as root; the course sandbox runs it through a uid shim.
server() { if [ "$(id -u)" = 0 ]; then LD_PRELOAD="$SD_PG_SHIM" "$@"; else "$@"; fi; }
cleanup() {
  [ -f "$standby/postmaster.pid" ] && server pg_ctl -D "$standby" -m immediate -w stop >/dev/null 2>&1
  [ -n "$tp_pid" ] && kill "$tp_pid" 2>/dev/null
  rm -rf "$work"
}
trap cleanup EXIT

sb_port="$(free_port 5433)"
sql() { # label, port, SQL: print the statement, then its rows (or "(0 rows)" for an empty SELECT)
  local out
  echo "$1> $3"
  out="$(psql -X -q -At -F ' | ' -p "$2" -c "$3" 2>&1)" || true
  if [ -n "$out" ]; then printf '%s\n' "$out" | sed 's/^/  /'; elif [[ "$3" == SELECT* ]]; then echo "  (0 rows)"; fi
}
m() { sql mumbai "$PGPORT" "$1"; }
h() { sql hyderabad "$sb_port" "$1"; }
timed() { # port, SQL: run it and print the result with the elapsed milliseconds
  local t0=$EPOCHREALTIME out
  out="$(psql -X -q -At -p "$1" -c "$2" 2>&1)"
  printf '  %s  (%d ms)\n' "$out" "$(( (${EPOCHREALTIME/./} - ${t0/./}) / 1000 ))"
}

# A 7 ms link each way stands in for Mumbai to Hyderabad (a 13.5 ms round trip).
link_port="$PGPORT"
if command -v toxiproxy-server >/dev/null; then
  tp_api="$(free_port 8474)"; link_port="$(free_port 6432)"
  toxiproxy-server -host 127.0.0.1 -port "$tp_api" >"$work/toxiproxy.log" 2>&1 &
  tp_pid=$!
  tp() { toxiproxy-cli -h "http://127.0.0.1:$tp_api" "$@" >/dev/null; }
  for _ in $(seq 50); do tp list 2>/dev/null && break; sleep 0.1; done
  tp create -l "127.0.0.1:$link_port" -u "127.0.0.1:$PGPORT" wan
  tp toxic add -t latency -a latency=7 -n down wan
  tp toxic add -t latency -a latency=7 -u -n up wan
fi

psql -X -q -c "CREATE TABLE orders (order_id text PRIMARY KEY, user_id text NOT NULL,
  amount_paise bigint NOT NULL, created_at timestamptz NOT NULL DEFAULT now())" \
  -c "CREATE TABLE bench (id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now())"
pg_basebackup -h "$PGHOST" -p "$PGPORT" -D "$standby" -R -X stream -c fast
chmod 700 "$standby"; [ "$(id -u)" = 0 ] && chown 65534 "$standby"
cat >>"$standby/postgresql.auto.conf" <<EOF
port = $sb_port
primary_conninfo = 'host=127.0.0.1 port=$link_port user=$PGUSER password=$PGPASSWORD application_name=hyderabad'
recovery_min_apply_delay = '2s'
EOF
server pg_ctl -D "$standby" -l "$work/hyderabad.log" -w start >/dev/null
for _ in $(seq 50); do
  [ "$(psql -X -At -c "SELECT count(*) FROM pg_stat_replication WHERE state = 'streaming'")" = 1 ] && break
  sleep 0.1
done

echo "== 1. Replication lag and read-your-writes (the standby applies WAL 2 s late)"
m "SELECT application_name, state, sync_state FROM pg_stat_replication"
m "INSERT INTO orders (order_id, user_id, amount_paise) VALUES ('SGM-ORD-2027-000101', 'u_kavya', 249900)"
lsn="$(psql -X -At -c "SELECT pg_current_wal_insert_lsn()")"
echo "mumbai> SELECT pg_current_wal_insert_lsn()   -- the app keeps this as Kavya's read token"
echo "  $lsn"
h "SELECT order_id FROM orders WHERE user_id = 'u_kavya'"
echo "hyderabad> WAIT FOR LSN '$lsn' WITH (MODE 'standby_flush', TIMEOUT '1s', NO_THROW)"
timed "$sb_port" "WAIT FOR LSN '$lsn' WITH (MODE 'standby_flush', TIMEOUT '1s', NO_THROW)"
h "SELECT order_id FROM orders WHERE user_id = 'u_kavya'"
echo "hyderabad> WAIT FOR LSN '$lsn' WITH (TIMEOUT '100ms', NO_THROW)"
timed "$sb_port" "WAIT FOR LSN '$lsn' WITH (TIMEOUT '100ms', NO_THROW)"
echo "hyderabad> WAIT FOR LSN '$lsn'"
timed "$sb_port" "WAIT FOR LSN '$lsn'"
h "SELECT order_id FROM orders WHERE user_id = 'u_kavya'"
m "SELECT write_lag, flush_lag, replay_lag FROM pg_stat_replication"

echo
echo "== 2. Synchronous replication: what each commit waits for (pgbench, 40 commits each)"
psql -X -q -p "$sb_port" -c "ALTER SYSTEM SET recovery_min_apply_delay = 0" -c "SELECT pg_reload_conf()" >/dev/null
m "ALTER SYSTEM SET synchronous_standby_names = 'hyderabad'"
psql -X -q -c "SELECT pg_reload_conf()" >/dev/null; sleep 0.5
m "SELECT application_name, sync_state FROM pg_stat_replication"
echo "INSERT INTO bench DEFAULT VALUES;" >"$work/commit.sql"
for level in local remote_write on remote_apply; do
  avg="$(PGOPTIONS="-c synchronous_commit=$level" pgbench -n -c 1 -t 40 -f "$work/commit.sql" 2>&1 | sed -n 's/^latency average = //p')"
  printf '  synchronous_commit = %-13s commit latency average %s\n' "$level" "$avg"
done

echo
echo "== 3. The synchronous standby is cut off: the commit waits"
# Point the standby at a closed port: its WAL receiver disconnects and cannot reconnect.
psql -X -q -p "$sb_port" -c "ALTER SYSTEM SET primary_conninfo = 'host=127.0.0.1 port=1'" -c "SELECT pg_reload_conf()" >/dev/null
for _ in $(seq 50); do [ "$(psql -X -At -c "SELECT count(*) FROM pg_stat_replication")" = 0 ] && break; sleep 0.1; done
echo "(the link to hyderabad is down: pg_stat_replication is empty)"
echo "mumbai> INSERT INTO orders ... VALUES ('SGM-ORD-2027-000102', 'u_farhan', 99900)   -- in the background"
psql -X -q -c "INSERT INTO orders (order_id, user_id, amount_paise) VALUES ('SGM-ORD-2027-000102', 'u_farhan', 99900)" >"$work/insert.out" 2>&1 &
insert_pid=$!
sleep 1
m "SELECT state, wait_event_type, wait_event FROM pg_stat_activity WHERE query LIKE 'INSERT INTO orders%000102%' AND pid <> pg_backend_pid()"
m "SELECT pg_cancel_backend(pid) FROM pg_stat_activity WHERE wait_event = 'SyncRep'"
wait "$insert_pid" || true
echo "(the INSERT's client after the cancel)"
sed 's/^/  /' "$work/insert.out"
m "SELECT order_id FROM orders WHERE order_id = 'SGM-ORD-2027-000102'"

echo
echo "== 4. Failover while the link is down: promote hyderabad"
m "ALTER SYSTEM RESET synchronous_standby_names"
psql -X -q -c "SELECT pg_reload_conf()" >/dev/null
h "SELECT pg_promote()"
h "SELECT pg_is_in_recovery() AS standby, substr(pg_walfile_name(pg_current_wal_lsn()), 1, 8)::int AS timeline"
m "SELECT pg_is_in_recovery() AS standby, substr(pg_walfile_name(pg_current_wal_lsn()), 1, 8)::int AS timeline"
m "INSERT INTO orders (order_id, user_id, amount_paise) VALUES ('SGM-ORD-2027-000103', 'u_kavya', 15000)"
h "INSERT INTO orders (order_id, user_id, amount_paise) VALUES ('SGM-ORD-2027-000104', 'u_arjun', 64900)"
m "SELECT string_agg(order_id, ', ' ORDER BY order_id) FROM orders"
h "SELECT string_agg(order_id, ', ' ORDER BY order_id) FROM orders"
