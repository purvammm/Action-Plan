#!/usr/bin/env bash
# The Diwali sale puts toned milk on the home screen: find the hot key among 50 cached product pages.
set -euo pipefail
valkey-cli() { command valkey-cli -p "${RR_REDIS_PORT:-6379}" "$@"; }
valkey-benchmark() { command valkey-benchmark -p "${RR_REDIS_PORT:-6379}" "$@"; }
say() { echo "\$ $1"; eval "$1"; }

for i in $(seq 1001 1048); do valkey-cli SET "products::RR-SKU-$i" '{"price":"40.00"}' EX 600 > /dev/null; done
valkey-cli SET products::RR-SKU-0042 '{"price":"25.00"}' EX 600 > /dev/null
valkey-cli SET products::RR-SKU-0107 '{"price":"95.00"}' EX 600 > /dev/null

# 1. LFU counters: needs an LFU eviction policy; OBJECT FREQ and --hotkeys read them
say 'valkey-cli CONFIG SET maxmemory-policy allkeys-lfu'
say 'valkey-benchmark -q -n 20000 -c 20 GET products::RR-SKU-0042 > /dev/null'
say 'valkey-benchmark -q -n 2000 -c 2 GET products::RR-SKU-0107 > /dev/null'
say 'valkey-cli OBJECT FREQ products::RR-SKU-0042'
say 'valkey-cli OBJECT FREQ products::RR-SKU-1001'
say "valkey-cli --hotkeys | grep 'hot key found' | head -3"

# 2. Server-side hot key detection (Valkey 9.2): samples commands, reports the last 1-second window
say 'valkey-cli CONFIG SET hotkeys-top-k 3'
say 'valkey-cli CONFIG SET hotkeys-sampling-percentage 10'
valkey-benchmark -q -n 400000 -c 20 GET products::RR-SKU-0042 > /dev/null 2>&1 &
valkey-benchmark -q -n 40000 -c 2 GET products::RR-SKU-0107 > /dev/null 2>&1 &
sleep 2.2
say 'valkey-cli HOTKEYS GET'
wait
