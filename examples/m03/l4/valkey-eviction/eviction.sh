#!/usr/bin/env bash
# Valkey 9.2 as a cache: TTLs, a memory limit, and what LRU and LFU keep when a one-off job floods the cache.
# Runs against VALKEY_HOST:VALKEY_PORT (default localhost:6379). With the course's Compose file:
#   VALKEY_CLI="docker compose exec -T valkey valkey-cli" bash eviction.sh
set -uo pipefail
CLI=${VALKEY_CLI:-"valkey-cli -h ${VALKEY_HOST:-localhost} -p ${VALKEY_PORT:-6379}"}
show() { echo "valkey> $*"; $CLI "$@"; }                   # print a command, then run it
quiet() { $CLI "$@" > /dev/null; }
menu=$(printf '{"restaurant":"m_sangam_cafe","items":%0960d}' 0)   # a 1 KB menu document
load() { for i in $(seq "$1" "$2"); do echo "SET menu:$i $menu"; done | $CLI | grep -v '^$' | sort | uniq -c; }
reads() { for r in $(seq 1 "$3"); do for i in $(seq "$1" "$2"); do echo "GET menu:$i"; done; done | $CLI > /dev/null; }
count() { for i in $(seq "$1" "$2"); do echo "EXISTS menu:$i"; done | $CLI | awk '{ n += $1 } END { print n }'; }
stats() { $CLI INFO stats | grep -E '^(expired_keys|evicted_keys):' | tr -d '\r'; }
fresh() {                                                  # empty the cache and allow about 600 menus
  quiet FLUSHALL SYNC; quiet CONFIG SET maxmemory 0; sleep 0.2
  used=$($CLI INFO memory | awk -F: '/^used_memory:/ { print $2 }' | tr -d '\r')
  quiet CONFIG SET maxmemory $((used + 600 * 1100)); quiet CONFIG RESETSTAT
}

echo "== 1. TTLs"
show SET menu:42 '{"items":12,"v":7}' EX 300
show TTL menu:42
show SET menu:42 '{"items":13,"v":8}'                      # a plain SET drops the TTL
show TTL menu:42
show SET menu:42 '{"items":14,"v":9}' EX 300
show SET menu:42 '{"items":15,"v":10}' KEEPTTL             # new value, same TTL
show TTL menu:42
show SET score:final '{"over":"14.2","runs":121}' PX 1500
sleep 2
show GET score:final                                       # expired: an empty reply
stats

echo
echo "== 2. A memory limit with the default policy"
show CONFIG GET maxmemory                                  # 0 = no limit (the default)
quiet SET menu:0 "$menu"
show MEMORY USAGE menu:0                                   # one 1 KB menu with its key and overhead
fresh
show CONFIG GET maxmemory-policy
echo "(writing 1,000 menus; identical replies counted)"
load 1 1000
stats

# Sections 3 and 4 tell the same story: menus 1-100 are hot (read 100 times each), then a
# one-off job writes 700 other menus once each, more than the cache holds.
echo
echo "== 3. allkeys-lru: the one-off job flushes the hot menus"
fresh
show CONFIG SET maxmemory-policy allkeys-lru
load 1 100
reads 1 100 100
sleep 2                                                    # the LRU clock counts whole seconds
show OBJECT IDLETIME menu:7                                # seconds since the last read
load 501 1200
sleep 1                                                    # evicted memory is freed in the background
echo "hot menus 1-100 still cached:  $(count 1 100) of 100"
echo "job's menus still cached:      $(count 501 1200) of 700"
stats

echo
echo "== 4. allkeys-lfu: the same job, and the hot menus stay"
fresh
show CONFIG SET maxmemory-policy allkeys-lfu
load 1 100
show OBJECT FREQ menu:7                                    # just written: new keys start at 5
reads 1 100 100
show OBJECT FREQ menu:7                                    # 100 reads later: a logarithmic counter
sleep 2
load 501 1200
sleep 1
echo "hot menus 1-100 still cached:  $(count 1 100) of 100"
echo "job's menus still cached:      $(count 501 1200) of 700"
stats
