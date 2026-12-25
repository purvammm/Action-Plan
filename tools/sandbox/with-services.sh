#!/usr/bin/env bash
# Starts local services on free ports, runs one command, then stops the services
# and deletes their data. Sandbox-only (docs/ENV.md): on a laptop the labs use
# Docker Compose. Install the services first with tools/sandbox/setup.sh.
#
#   tools/sandbox/with-services.sh postgres -- psql -c 'select version()'
#   tools/sandbox/with-services.sh postgres,valkey,kafka -- ./mvnw -q -B verify
#
# Services (comma-separated, in any order): postgres, valkey, kafka, haproxy.
# Every run gets fresh, empty services; nothing is kept afterwards.
# Exit code: the command's; 125 when a service cannot start (details on stderr).
#
# Exported to the command:
#   always    SD_EXTERNAL_SERVICES=true, SD_SERVICES_DIR (this run's temporary folder,
#             deleted afterwards), SD_FREE_PORT (tools/sandbox/free-port.sh) and the
#             bash function sd_free_port [count]
#   postgres  PGHOST=localhost PGPORT PGUSER=sangam PGPASSWORD=sangam PGDATABASE=sangam,
#             SD_PG_PORT, SD_PG_URL=jdbc:postgresql://localhost:<port>/sangam.
#             Databases sangam, payments, bookings, catalogue, owned by sangam (a
#             superuser). fsync=off and max_connections=300; SD_PG_EXTRA_CONF adds
#             postgresql.conf lines (for example SD_PG_EXTRA_CONF='fsync = on').
#   valkey    VALKEY_HOST=localhost VALKEY_PORT, SD_VALKEY_URL=redis://localhost:<port>
#   kafka     KAFKA_BOOTSTRAP=localhost:<port> (KRaft, one node, topics auto-created,
#             transactions allowed with replication factor 1)
#   haproxy   HAPROXY_BIN, HAPROXY_PORT, HAPROXY_STATS_PORT (free ports; start HAProxy
#             with your own config, adding -dR so it never shares a port, see docs/ENV.md)
#
# Ports are free ports chosen by the kernel, because other developers share
# this network namespace. SD_FIXED_PORTS=1 uses 5432, 6379, 9092 (controller
# 9093), 8080 and 8404 instead, one run at a time (a lock per port).
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export SD_TOOLS="$here"
# shellcheck source=tools/sandbox/env.sh
source "$here/env.sh"

usage() { sed -n '2,30p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 125; }
note() { printf 'with-services: %s\n' "$*" >&2; }
fail() { note "$*"; exit 125; }

services="${1:-}"
[ "$#" -gt 0 ] && shift
[ "${1:-}" = "--" ] && shift
[ "$#" -gt 0 ] || usage
want_pg=0 want_valkey=0 want_kafka=0 want_haproxy=0
IFS=',' read -r -a list <<<"$services"
for s in "${list[@]}"; do
  case "${s// /}" in
    postgres) want_pg=1 ;;
    valkey) want_valkey=1 ;;
    kafka) want_kafka=1 ;;
    haproxy) want_haproxy=1 ;;
    ''|none) ;;
    *) fail "unknown service '$s' (use postgres, valkey, kafka, haproxy)" ;;
  esac
done

root="${SD_SERVICES_ROOT:-/tmp}"
[ -w "$root" ] || root="${TMPDIR:-/tmp}"
run_dir="$(mktemp -d "$root/sd-services.XXXXXX")"
pg_data="$run_dir/pgdata"
valkey_pid="" kafka_pid="" cmd_pid=""

stop_pid() { # pid: TERM, then KILL if it is still there after ~2 s
  local p="$1" i
  [ -n "$p" ] && kill -0 "$p" 2>/dev/null || return 0
  kill -TERM "$p" 2>/dev/null || true
  for i in $(seq 1 20); do kill -0 "$p" 2>/dev/null || return 0; sleep 0.1; done
  kill -KILL "$p" 2>/dev/null || true
}
cleanup() {
  set +e
  if [ -f "$pg_data/postmaster.pid" ]; then
    LD_PRELOAD="$SD_PG_SHIM" "$PGHOME/bin/pg_ctl" -D "$pg_data" -m immediate -w -t 20 stop >/dev/null 2>&1 \
      || kill -KILL "$(head -1 "$pg_data/postmaster.pid" 2>/dev/null)" 2>/dev/null
  fi
  stop_pid "$kafka_pid"
  stop_pid "$valkey_pid"
  rm -rf "$run_dir"
}
trap cleanup EXIT
on_signal() { # forward to the command, then exit (the EXIT trap stops the services)
  [ -n "$cmd_pid" ] && kill -"$1" "$cmd_pid" 2>/dev/null
  exit "$2"
}
trap 'on_signal INT 130' INT
trap 'on_signal TERM 143' TERM
trap 'on_signal HUP 129' HUP

fixed() { [ "${SD_FIXED_PORTS:-0}" = "1" ]; }
# With fixed ports, hold a lock per port for the whole run, so two runs never share one.
lock_port() {
  local d="$WORK/run/port-locks" fd
  mkdir -p "$d"
  exec {fd}>"$d/$1.lock"
  flock -w "${SD_FIXED_PORTS_WAIT:-900}" "$fd" || fail "port $1 is still locked by another run"
}
# take_ports <count> <fixed port…>: sets PORTS to <count> free ports (or the fixed ones, locked)
take_ports() {
  local n="$1" p
  shift
  if fixed; then
    PORTS=("$@")
    for p in "$@"; do lock_port "$p"; done
  else
    mapfile -t PORTS < <("$here/free-port.sh" "$n")
    [ "${#PORTS[@]}" = "$n" ] || fail "cannot find $n free ports"
  fi
}
elapsed() { echo "$(( ($(date +%s%N) - $1) / 1000000 )) ms"; }
attempts() { if fixed; then echo 1; else echo 3; fi; }
need() { [ -x "$1" ] || fail "$2 is not installed: run tools/sandbox/setup.sh $3"; }
in_use() { grep -qiE 'address already in use|could not bind|BindException' "$@" 2>/dev/null; }

# ---------------------------------------------------------------- postgres
start_postgres() {
  need "$PGHOME/bin/postgres" "PostgreSQL" postgres
  [ -f "$SD_PG_SHIM" ] || fail "the PostgreSQL shim $SD_PG_SHIM is missing: run tools/sandbox/setup.sh postgres"
  local t0 port try ok=0 locale
  t0="$(date +%s%N)"
  mkdir -p "$pg_data" && chmod 700 "$pg_data"
  chown 65534 "$pg_data" 2>/dev/null || true   # the shim reports uid 65534; the data folder must match
  printf 'sangam\n' >"$run_dir/pgpass"
  # The official postgres image initialises with en_US.utf8; use it too when this OS has it.
  locale=C.UTF-8
  if locale -a 2>/dev/null | grep -qx 'en_US.utf8'; then locale=en_US.UTF-8; fi
  LD_PRELOAD="$SD_PG_SHIM" "$PGHOME/bin/initdb" -D "$pg_data" -U sangam --pwfile="$run_dir/pgpass" \
    --auth-local=trust --auth-host=scram-sha-256 -E UTF8 --locale="$locale" --no-sync --no-instructions \
    >"$run_dir/initdb.log" 2>&1 || { tail -n 20 "$run_dir/initdb.log" >&2; fail "initdb failed"; }
  rm -f "$run_dir/pgpass"
  {
    echo "# with-services.sh"
    echo "listen_addresses = '127.0.0.1'"
    echo "unix_socket_directories = '$run_dir'"
    echo "max_connections = 300"
    echo "fsync = off"
    if [ -n "${SD_PG_EXTRA_CONF:-}" ]; then echo "# SD_PG_EXTRA_CONF"; printf '%s\n' "$SD_PG_EXTRA_CONF"; fi
  } >>"$pg_data/postgresql.conf"
  for try in $(seq 1 "$(attempts)"); do
    take_ports 1 5432
    port="${PORTS[0]}"
    : >"$run_dir/postgres.log"
    if LD_PRELOAD="$SD_PG_SHIM" "$PGHOME/bin/pg_ctl" -D "$pg_data" -l "$run_dir/postgres.log" -o "-p $port" \
      -w -t 60 start >/dev/null 2>&1; then ok=1; break; fi
    in_use "$run_dir/postgres.log" || break
    note "postgres: port $port was taken meanwhile; trying another"
  done
  [ "$ok" = 1 ] || { tail -n 20 "$run_dir/postgres.log" >&2; fail "PostgreSQL did not start"; }
  "$PGHOME/bin/psql" -h "$run_dir" -p "$port" -U sangam -d postgres -X -q -v ON_ERROR_STOP=1 \
    -c 'CREATE DATABASE sangam' -c 'CREATE DATABASE payments' \
    -c 'CREATE DATABASE bookings' -c 'CREATE DATABASE catalogue' >"$run_dir/createdb.log" 2>&1 \
    || { cat "$run_dir/createdb.log" >&2; fail "cannot create the databases"; }
  export PGHOST=localhost PGPORT="$port" PGUSER=sangam PGPASSWORD=sangam PGDATABASE=sangam
  export SD_PG_PORT="$port" SD_PG_URL="jdbc:postgresql://localhost:$port/sangam"
  note "postgres $("$PGHOME/bin/postgres" -V | awk '{print $NF}') on localhost:$port ($(elapsed "$t0"))"
}

# ---------------------------------------------------------------- valkey
start_valkey() {
  need "$VALKEY_HOME/bin/valkey-server" "Valkey" valkey
  local t0 port try i ok=0
  t0="$(date +%s%N)"
  mkdir -p "$run_dir/valkey"
  for try in $(seq 1 "$(attempts)"); do
    take_ports 1 6379
    port="${PORTS[0]}"
    : >"$run_dir/valkey.log"
    "$VALKEY_HOME/bin/valkey-server" --port "$port" --bind 127.0.0.1 --daemonize no \
      --save "" --appendonly no --dir "$run_dir/valkey" --logfile "$run_dir/valkey.log" </dev/null &
    valkey_pid=$!
    # Wait for this server's own log line: a PING could be answered by another
    # developer's server that took the port first.
    for i in $(seq 1 400); do
      if grep -q 'Ready to accept connections' "$run_dir/valkey.log" 2>/dev/null; then ok=1; break; fi
      kill -0 "$valkey_pid" 2>/dev/null || break
      sleep 0.025
    done
    [ "$ok" = 1 ] && break
    stop_pid "$valkey_pid"; valkey_pid=""
    in_use "$run_dir/valkey.log" || break
    note "valkey: port $port was taken meanwhile; trying another"
  done
  [ "$ok" = 1 ] || { tail -n 20 "$run_dir/valkey.log" >&2; fail "Valkey did not start"; }
  export VALKEY_HOST=localhost VALKEY_PORT="$port" SD_VALKEY_URL="redis://localhost:$port"
  note "valkey $("$VALKEY_HOME/bin/valkey-server" --version | sed -n 's/.*v=\([^ ]*\).*/\1/p') on localhost:$port ($(elapsed "$t0"))"
}

# ---------------------------------------------------------------- kafka
start_kafka() {
  need "$KAFKA_HOME/bin/kafka-server-start.sh" "Kafka" kafka
  local t0 try i ok=0 kp kc cluster props="$run_dir/kraft.properties"
  t0="$(date +%s%N)"
  local heap="${SD_KAFKA_HEAP_OPTS:--Xms256m -Xmx512m}"
  for try in $(seq 1 "$(attempts)"); do
    take_ports 2 9092 9093
    kp="${PORTS[0]}" kc="${PORTS[1]}"
    rm -rf "$run_dir/kafka-data" "$run_dir/kafka-app-logs"
    cat >"$props" <<EOF
# with-services.sh: a single KRaft node (broker and controller)
process.roles=broker,controller
node.id=1
controller.quorum.bootstrap.servers=localhost:$kc
listeners=PLAINTEXT://localhost:$kp,CONTROLLER://localhost:$kc
advertised.listeners=PLAINTEXT://localhost:$kp
controller.listener.names=CONTROLLER
inter.broker.listener.name=PLAINTEXT
listener.security.protocol.map=CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT
log.dirs=$run_dir/kafka-data
auto.create.topics.enable=true
offsets.topic.replication.factor=1
transaction.state.log.replication.factor=1
transaction.state.log.min.isr=1
share.coordinator.state.topic.replication.factor=1
share.coordinator.state.topic.min.isr=1
group.initial.rebalance.delay.ms=0
EOF
    # A Kafka cluster id is 16 random bytes in URL-safe base64 (what kafka-storage.sh random-uuid prints).
    cluster="$(python3 -c 'import base64,uuid
while True:
    s = base64.urlsafe_b64encode(uuid.uuid4().bytes).decode().rstrip("=")
    if not s.startswith("-"): print(s); break')"
    KAFKA_HEAP_OPTS="$heap" "$KAFKA_HOME/bin/kafka-storage.sh" format --standalone -t "$cluster" -c "$props" >"$run_dir/kafka-format.log" 2>&1 \
      || { tail -n 20 "$run_dir/kafka-format.log" >&2; fail "kafka-storage.sh format failed"; }
    KAFKA_HEAP_OPTS="$heap" LOG_DIR="$run_dir/kafka-app-logs" "$KAFKA_HOME/bin/kafka-server-start.sh" "$props" >"$run_dir/kafka.log" 2>&1 </dev/null &
    kafka_pid=$!
    for i in $(seq 1 1200); do
      if grep -q 'Kafka Server started' "$run_dir/kafka.log" 2>/dev/null; then ok=1; break; fi
      kill -0 "$kafka_pid" 2>/dev/null || break
      sleep 0.1
    done
    [ "$ok" = 1 ] && break
    stop_pid "$kafka_pid"; kafka_pid=""
    in_use "$run_dir/kafka.log" || break
    note "kafka: port $kp or $kc was taken meanwhile; trying others"
  done
  [ "$ok" = 1 ] || { grep -E 'ERROR|Exception' "$run_dir/kafka.log" | tail -n 20 >&2; fail "Kafka did not start"; }
  export KAFKA_BOOTSTRAP="localhost:$kp"
  note "kafka $(basename "$KAFKA_HOME"/libs/kafka-clients-*.jar .jar | sed 's/kafka-clients-//') (KRaft) on localhost:$kp ($(elapsed "$t0"))"
}

# ---------------------------------------------------------------- haproxy
reserve_haproxy() {
  need "$HAPROXY_HOME/bin/haproxy" "HAProxy" haproxy
  take_ports 2 8080 8404
  export HAPROXY_BIN="$HAPROXY_HOME/bin/haproxy"
  export HAPROXY_PORT="${PORTS[0]}" HAPROXY_STATS_PORT="${PORTS[1]}"
  note "haproxy $("$HAPROXY_BIN" -v | head -1 | awk '{print $3}'): HAPROXY_PORT=$HAPROXY_PORT HAPROXY_STATS_PORT=$HAPROXY_STATS_PORT (start it with your config)"
}

[ "$want_pg" = 1 ] && start_postgres
[ "$want_valkey" = 1 ] && start_valkey
[ "$want_kafka" = 1 ] && start_kafka
[ "$want_haproxy" = 1 ] && reserve_haproxy

export SD_EXTERNAL_SERVICES=true SD_SERVICES_DIR="$run_dir" SD_FREE_PORT="$here/free-port.sh"
export -f sd_free_port

# The command runs in the background so that signals reach this script at once;
# `<&0` keeps its standard input (a background job would otherwise get /dev/null).
set +e
"$@" <&0 &
cmd_pid=$!
wait "$cmd_pid"
rc=$?
cmd_pid=""
exit "$rc"
