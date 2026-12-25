#!/usr/bin/env bash
# Crash tests: start valkey-server with three persistence settings, write, kill -9, restart, count keys.
# Each server listens only on a Unix socket in a scratch directory, so nothing collides with other servers.
set -euo pipefail
work="$(mktemp -d)"
trap 'kill -9 "${pid:-0}" 2>/dev/null || true; rm -rf "$work"' EXIT
cli() { valkey-cli -s "$work/valkey.sock" "$@"; }
start() {
  valkey-server --port 0 --unixsocket "$work/valkey.sock" --dir "$work/data" --daemonize no \
    --logfile "$work/server.log" "$@" &
  pid=$!
  until cli PING > /dev/null 2>&1; do sleep 0.05; done
}
crash() { kill -9 "$pid"; wait "$pid" 2>/dev/null || true; }

scenario() {   # name, label, then server arguments
  local name="$1" label="$2"; shift 2
  rm -rf "$work/data"; mkdir -p "$work/data"
  start "$@"
  cli SET orders:RR-PNQ-2027-000123:status PLACED > /dev/null
  cli SET orders:RR-PNQ-2027-000124:status PLACED > /dev/null
  if [ "$name" = rdb ]; then
    cli BGSAVE > /dev/null
    until cli INFO persistence | grep -q 'rdb_bgsave_in_progress:0'; do sleep 0.05; done
  fi
  cli SET orders:RR-PNQ-2027-000125:status PLACED > /dev/null
  sleep 1.5                                   # longer than appendfsync everysec
  crash
  start "$@"
  echo "== $label: wrote 3 keys, kill -9, restart: $(cli DBSIZE) keys"
  (cd "$work/data" && find . -type f | sort | sed 's/^/   file /')
  crash
}

scenario none 'no persistence (--save "" --appendonly no)' --save "" --appendonly no
scenario rdb 'RDB: BGSAVE after 2 writes, then a 3rd write' --save "" --appendonly no
scenario aof 'AOF (--appendonly yes --appendfsync everysec)' --save "" --appendonly yes --appendfsync everysec
