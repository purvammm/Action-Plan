#!/usr/bin/env bash
# Valkey 9.2 guards against cache failure modes: one rebuilder per key, negative caching,
# finding a hot key, and splitting it into copies that land on different shards.
# Runs against VALKEY_HOST:VALKEY_PORT (default localhost:6379). With the course's Compose file:
#   VALKEY_CLI="docker compose exec -T valkey valkey-cli" bash guards.sh
set -uo pipefail
CLI=${VALKEY_CLI:-"valkey-cli -h ${VALKEY_HOST:-localhost} -p ${VALKEY_PORT:-6379}"}
show() { echo "valkey> $*"; $CLI --no-raw "$@"; }        # print a command, then run it (replies as in a terminal)
quiet() { $CLI "$@" > /dev/null; }

echo "== 1. One rebuild for all pods: a lock with an owner and a lease"
show SET lock:menu:42 pod-a NX PX 3000                   # pod-a wins and rebuilds menu:42 from PostgreSQL
show SET lock:menu:42 pod-b NX PX 3000                   # pod-b loses: it serves the stale copy or waits a moment
show PTTL lock:menu:42                                   # the lease ends by itself if pod-a dies
show SET menu:42 '{"items":12,"v":8}' EX 300             # pod-a writes the rebuilt menu
show DELIFEQ lock:menu:42 pod-b                          # only the owner can release it (DELIFEQ: Valkey 9.0+)
show DELIFEQ lock:menu:42 pod-a

echo
echo "== 2. Negative caching: remember 'not found' for a short time"
show GET menu:999999                                     # a miss; PostgreSQL has no such menu either
show SET menu:999999 __none__ EX 60                      # cache the absence for 60 s
show GET menu:999999                                     # the next minute of requests stops here
show MEMORY USAGE menu:999999                            # bytes per remembered absence

echo
echo "== 3. Find the hot key (valkey-cli --hotkeys needs an LFU policy)"
show CONFIG SET maxmemory-policy allkeys-lfu
for i in $(seq 1 100); do echo "SET menu:$i {}"; done | $CLI > /dev/null
quiet SET contest:final:meta '{"lockAt":"2027-03-14T14:00:00Z","entries":2000000}'
for i in $(seq 1 3000); do echo "GET contest:final:meta"; done | $CLI > /dev/null   # read by every team save
for r in 1 2 3; do for i in $(seq 1 100); do echo "GET menu:$i"; done; done | $CLI > /dev/null
echo "valkey-cli --hotkeys-count 3"
$CLI --hotkeys-count 3 | sed -n '/Summary/,$p'

echo
echo "== 4. Split the hot key: copies with a suffix hash to different slots, so different shards"
for i in $(seq 0 7); do
  quiet SET "contest:final:meta#$i" '{"lockAt":"2027-03-14T14:00:00Z"}' EX 2
  echo "contest:final:meta#$i -> slot $($CLI CLUSTER KEYSLOT "contest:final:meta#$i")"
done
show CLUSTER KEYSLOT '{contest:final:meta}#1'            # a hash tag hashes only the part in braces...
show CLUSTER KEYSLOT '{contest:final:meta}#2'            # ...so every copy would land on one shard again
