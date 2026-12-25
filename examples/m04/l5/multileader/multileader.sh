#!/usr/bin/env bash
# Lesson 4.5: two PostgreSQL 19 leaders ("mumbai" and "hyderabad") with logical replication in both
# directions, and one row changed on both sides while the link between them is down.
#
#   bash multileader.sh     needs initdb, pg_ctl, postgres and psql of PostgreSQL 19 on PATH
#                           (it starts its own two servers on free ports and deletes them afterwards)
set -euo pipefail
work="$(mktemp -d)"
free_port() { if [ -n "${SD_TOOLS:-}" ]; then "$SD_TOOLS/free-port.sh"; else echo "$1"; fi; }
# PostgreSQL refuses to run as root; the course sandbox runs it through a uid shim.
server() { if [ "$(id -u)" = 0 ]; then LD_PRELOAD="$SD_PG_SHIM" "$@"; else "$@"; fi; }
cleanup() {
  for n in mumbai hyderabad; do
    [ -f "$work/$n/postmaster.pid" ] && server pg_ctl -D "$work/$n" -m immediate -w stop >/dev/null 2>&1
  done
  rm -rf "$work"
}
trap cleanup EXIT

declare -A port=([mumbai]="$(free_port 5441)" [hyderabad]="$(free_port 5442)")
for n in mumbai hyderabad; do
  mkdir -p "$work/$n"; chmod 700 "$work/$n"; [ "$(id -u)" = 0 ] && chown 65534 "$work/$n"
  server initdb -D "$work/$n" -U sangam --auth=trust --no-sync --no-instructions >/dev/null
  cat >>"$work/$n/postgresql.conf" <<EOF
port = ${port[$n]}
listen_addresses = '127.0.0.1'
unix_socket_directories = '$work'
wal_level = logical
track_commit_timestamp = on
EOF
  server pg_ctl -D "$work/$n" -l "$work/$n.log" -w start >/dev/null
done

sql() { # node, SQL: print the statement and its rows
  echo "$1> $2"
  psql -X -q -At -F ' | ' -h 127.0.0.1 -p "${port[$1]}" -U sangam -d postgres -c "$2" 2>&1 | sed 's/^/  /'
}
quiet() { psql -X -q -At -h 127.0.0.1 -p "${port[$1]}" -U sangam -d postgres -c "$2"; }
other() { if [ "$1" = mumbai ]; then echo hyderabad; else echo mumbai; fi; }
for n in mumbai hyderabad; do
  quiet "$n" "CREATE TABLE addresses (user_id text PRIMARY KEY, line1 text NOT NULL, pin text NOT NULL)"
  quiet "$n" "CREATE PUBLICATION addresses_pub FOR TABLE addresses"
done
for n in mumbai hyderabad; do
  o="$(other "$n")"
  # origin = none: forward only changes made on the other node, so nothing loops back.
  quiet "$n" "CREATE SUBSCRIPTION from_$o CONNECTION 'host=127.0.0.1 port=${port[$o]} user=sangam dbname=postgres'
    PUBLICATION addresses_pub WITH (origin = none, copy_data = false)" 2>/dev/null
done
wait_for() { # node, SQL, expected value
  for _ in $(seq 100); do [ "$(quiet "$1" "$2")" = "$3" ] && return 0; sleep 0.1; done
  echo "timed out waiting on $1 for: $2" >&2; return 1
}

echo "== 1. Both nodes accept writes; each change reaches the other node"
sql mumbai "INSERT INTO addresses VALUES ('u_kavya', 'Flat 4B, Koregaon Park', '411001')"
wait_for hyderabad "SELECT pin FROM addresses WHERE user_id = 'u_kavya'" 411001
sql hyderabad "SELECT * FROM addresses"

echo
echo "== 2. The link is down; Kavya fixes her pin code in the app (Mumbai) while support edits it in Hyderabad"
for n in mumbai hyderabad; do quiet "$n" "ALTER SUBSCRIPTION from_$(other "$n") DISABLE"; done
sleep 0.5
sql mumbai "UPDATE addresses SET pin = '411004' WHERE user_id = 'u_kavya'"
sql hyderabad "UPDATE addresses SET line1 = 'Flat 4B, Lane 7, Koregaon Park' WHERE user_id = 'u_kavya'"
sql mumbai "SELECT * FROM addresses"
sql hyderabad "SELECT * FROM addresses"

echo
echo "== 3. The link is back: each node applies the other's update"
for n in mumbai hyderabad; do quiet "$n" "ALTER SUBSCRIPTION from_$(other "$n") ENABLE"; done
wait_for mumbai "SELECT confl_update_origin_differs FROM pg_stat_subscription_stats" 1
wait_for hyderabad "SELECT confl_update_origin_differs FROM pg_stat_subscription_stats" 1
sql mumbai "SELECT * FROM addresses"
sql hyderabad "SELECT * FROM addresses"
sql mumbai "SELECT subname, confl_update_origin_differs FROM pg_stat_subscription_stats"
echo "(mumbai's server log)"
grep -h -A1 'conflict detected' "$work/mumbai.log" | sed -E 's/^.*(LOG|DETAIL): +/  \1: /'
