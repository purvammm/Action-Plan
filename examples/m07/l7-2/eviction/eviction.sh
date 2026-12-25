#!/usr/bin/env bash
# Fills a Valkey capped at 8 MB with 10,000 cached product pages of 1 KB each, under different
# eviction policies, with and without TTLs, and reports what the server did.
set -euo pipefail
valkey-cli() { command valkey-cli -p "${RR_REDIS_PORT:-6379}" "$@"; }
page="$(printf '%*s' 1000 '' | tr ' ' 'x')"
resp() { printf '*%d\r\n' "$#"; for a in "$@"; do printf '$%d\r\n%s\r\n' "${#a}" "$a"; done; }
fill() {   # 10,000 SETs through --pipe; with "half-ttl", every second key gets EX 600
  for i in $(seq 1 10000); do
    if [ "$1" = half-ttl ] && [ $((i % 2)) -eq 0 ]; then resp SET "products::page:$i" "$page" EX 600
    else resp SET "products::page:$i" "$page"; fi
  done | { valkey-cli --pipe 2>&1 || true; } | tail -1 | sed 's/, replies.*//'
}
run() {   # policy, ttl mode
  valkey-cli FLUSHALL > /dev/null
  valkey-cli CONFIG RESETSTAT > /dev/null
  valkey-cli CONFIG SET maxmemory 8mb > /dev/null
  valkey-cli CONFIG SET maxmemory-policy "$1" > /dev/null
  local result keyspace evicted
  result="$(fill "$2")"
  keyspace="$(valkey-cli INFO keyspace | grep '^db0' | cut -d, -f1-2 | sed 's/db0://')"
  evicted="$(valkey-cli INFO stats | grep '^evicted_keys' | tr -d '\r')"
  printf '%-12s %-9s  write %-14s %-24s %s\n' "$1" "$2" "$result" "$keyspace" "$evicted"
}
echo "maxmemory 8mb, 10,000 SETs of 1 KB"
run noeviction none
run allkeys-lru none
run volatile-lru none
run volatile-lru half-ttl
run allkeys-lfu none
