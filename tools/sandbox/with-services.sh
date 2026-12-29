#!/usr/bin/env bash
# Starts local services, runs one command, then stops the services.
#
#   tools/sandbox/with-services.sh pg,valkey,kafka -- ./mvnw -q verify
#
# Why this exists: the build sandbox has no working container runtime, and it
# ends every background process when a command finishes. So services are
# started from local binaries (tools/sandbox/setup.sh) and live for exactly
# one command. On a laptop, use Docker Compose and Testcontainers instead.
#
# Ports are picked dynamically (several builds may run at once), unless
# RR_FIXED_PORTS=1, which uses 5432, 6379 and 9092.
#
# Exported to the command:
#   RR_EXTERNAL_SERVICES=true      tells lab tests not to start Testcontainers
#   pg:     PGHOST PGPORT PGUSER PGPASSWORD PGDATABASE, RR_PG_PORT, RR_PG_URL,
#           SPRING_DATASOURCE_URL/USERNAME/PASSWORD (database "rasoi").
#           Databases: rasoi, catalogue, inventory, orders, payments.
#           User rasoi / password rasoi (superuser, local only).
#   valkey: RR_REDIS_HOST RR_REDIS_PORT SPRING_DATA_REDIS_HOST/PORT
#   kafka:  RR_KAFKA_BOOTSTRAP SPRING_KAFKA_BOOTSTRAP_SERVERS (KRaft, 1 node)
#   keycloak: RR_KEYCLOAK_URL (needs WITH_KEYCLOAK=1 tools/sandbox/setup.sh). Starts with an
#           in-memory database (--db=dev-mem), so every run begins without realms;
#           set RR_KEYCLOAK_ARGS to override.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
source "$here/env.sh"
services="${1:-}"; shift || true
[ "${1:-}" = "--" ] && shift
run_dir="$(mktemp -d /tmp/rr-services.XXXXXX)"
pids=()
cleanup() {
  set +e
  if [ -f "$run_dir/pgdata/postmaster.pid" ]; then
    LD_PRELOAD="$RR_PG_SHIM" "$PGHOME/bin/pg_ctl" -D "$run_dir/pgdata" -m immediate stop >/dev/null 2>&1
  fi
  for p in "${pids[@]:-}"; do [ -n "$p" ] && kill "$p" >/dev/null 2>&1; done
  sleep 0.3
  for p in "${pids[@]:-}"; do [ -n "$p" ] && kill -9 "$p" >/dev/null 2>&1; done
  rm -rf "$run_dir"
}
trap cleanup EXIT

free_port() { # prints a free TCP port
  python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()'
}
pick() { if [ "${RR_FIXED_PORTS:-0}" = "1" ]; then echo "$1"; else free_port; fi; }
wait_port() { # host port seconds
  local i=0
  until (exec 3<>"/dev/tcp/$1/$2") 2>/dev/null; do
    i=$((i+1)); [ $i -gt $(( $3 * 10 )) ] && { echo "timeout waiting for $1:$2" >&2; return 1; }
    sleep 0.1
  done
}

if [[ ",$services," == *",pg,"* ]]; then
  PG_PORT="$(pick 5432)"
  mkdir -p "$run_dir/pgdata" && chown nobody "$run_dir/pgdata" && chmod 700 "$run_dir/pgdata"
  LD_PRELOAD="$RR_PG_SHIM" "$PGHOME/bin/initdb" -D "$run_dir/pgdata" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
  cat >> "$run_dir/pgdata/postgresql.conf" <<EOF
listen_addresses = 'localhost'
port = $PG_PORT
unix_socket_directories = '$run_dir'
max_connections = 300
fsync = off
synchronous_commit = off
full_page_writes = off
shared_buffers = 128MB
log_min_messages = warning
${RR_PG_EXTRA_CONF:-}
EOF
  LD_PRELOAD="$RR_PG_SHIM" "$PGHOME/bin/pg_ctl" -D "$run_dir/pgdata" -l "$run_dir/pg.log" -w start >/dev/null
  "$PGHOME/bin/psql" -h localhost -p "$PG_PORT" -U postgres -q -v ON_ERROR_STOP=1 <<'SQL' >/dev/null
CREATE ROLE rasoi LOGIN PASSWORD 'rasoi' SUPERUSER;
CREATE DATABASE rasoi OWNER rasoi;
CREATE DATABASE catalogue OWNER rasoi;
CREATE DATABASE inventory OWNER rasoi;
CREATE DATABASE orders OWNER rasoi;
CREATE DATABASE payments OWNER rasoi;
SQL
  export PGHOST=localhost PGPORT="$PG_PORT" PGUSER=rasoi PGPASSWORD=rasoi PGDATABASE=rasoi
  export RR_PG_PORT="$PG_PORT" RR_PG_URL="jdbc:postgresql://localhost:$PG_PORT/rasoi"
  export SPRING_DATASOURCE_URL="$RR_PG_URL" SPRING_DATASOURCE_USERNAME=rasoi SPRING_DATASOURCE_PASSWORD=rasoi
fi

if [[ ",$services," == *",valkey,"* ]]; then
  RP="$(pick 6379)"
  "$VALKEY_HOME/bin/valkey-server" --port "$RP" --bind 127.0.0.1 --save "" --appendonly no \
    --daemonize no --logfile "$run_dir/valkey.log" &
  pids+=($!)
  wait_port 127.0.0.1 "$RP" 20
  export RR_REDIS_HOST=localhost RR_REDIS_PORT="$RP" SPRING_DATA_REDIS_HOST=localhost SPRING_DATA_REDIS_PORT="$RP"
fi

if [[ ",$services," == *",kafka,"* ]]; then
  KP="$(pick 9092)"; KC="$(free_port)"
  mkdir -p "$run_dir/kafka-logs"
  cat > "$run_dir/kraft.properties" <<EOF
process.roles=broker,controller
node.id=1
controller.quorum.bootstrap.servers=localhost:$KC
listeners=PLAINTEXT://localhost:$KP,CONTROLLER://localhost:$KC
advertised.listeners=PLAINTEXT://localhost:$KP
controller.listener.names=CONTROLLER
listener.security.protocol.map=CONTROLLER:PLAINTEXT,PLAINTEXT:PLAINTEXT
log.dirs=$run_dir/kafka-logs
num.partitions=3
offsets.topic.replication.factor=1
transaction.state.log.replication.factor=1
transaction.state.log.min.isr=1
share.coordinator.state.topic.replication.factor=1
share.coordinator.state.topic.min.isr=1
group.initial.rebalance.delay.ms=0
auto.create.topics.enable=true
EOF
  KAFKA_HEAP_OPTS="-Xms256m -Xmx512m" "$KAFKA_HOME/bin/kafka-storage.sh" format --standalone \
    -t "$("$KAFKA_HOME/bin/kafka-storage.sh" random-uuid)" -c "$run_dir/kraft.properties" >/dev/null
  KAFKA_HEAP_OPTS="-Xms256m -Xmx512m" LOG_DIR="$run_dir/kafka-app-logs" \
    "$KAFKA_HOME/bin/kafka-server-start.sh" "$run_dir/kraft.properties" > "$run_dir/kafka.out" 2>&1 &
  pids+=($!)
  wait_port 127.0.0.1 "$KP" 60
  sleep 2
  export RR_KAFKA_BOOTSTRAP="localhost:$KP" SPRING_KAFKA_BOOTSTRAP_SERVERS="localhost:$KP"
fi

if [[ ",$services," == *",keycloak,"* ]]; then
  KCP="$(pick 8180)"
  KC_BOOTSTRAP_ADMIN_USERNAME=admin KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
    "$KEYCLOAK_HOME/bin/kc.sh" start-dev --http-port "$KCP" ${RR_KEYCLOAK_ARGS:---db=dev-mem} > "$run_dir/keycloak.out" 2>&1 &
  pids+=($!)
  wait_port 127.0.0.1 "$KCP" 240
  export RR_KEYCLOAK_URL="http://localhost:$KCP"
fi

export RR_EXTERNAL_SERVICES=true
# Spring Boot: do not try to start Docker Compose services in the sandbox.
export SPRING_DOCKER_COMPOSE_ENABLED=false
export RR_SERVICES_DIR="$run_dir"
set +e
"$@"
exit $?
