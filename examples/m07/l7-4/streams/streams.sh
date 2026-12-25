#!/usr/bin/env bash
# order-events as a Redis stream with one consumer group, two consumers, a crash and a reclaim.
# --no-raw prints replies the way an interactive valkey-cli does.
set -euo pipefail
valkey-cli() { command valkey-cli --no-raw -p "${RR_REDIS_PORT:-6379}" "$@"; }
say() { echo "\$ $1"; eval "$1"; }
add() { command valkey-cli -p "${RR_REDIS_PORT:-6379}" XADD order-events '*' type OrderPlaced order "$1"; }

say 'valkey-cli XGROUP CREATE order-events notifications $ MKSTREAM'
ID1=$(add RR-PNQ-2027-000123); ID2=$(add RR-BLR-2027-000124); ID3=$(add RR-HYD-2027-000125)
echo "# three OrderPlaced events appended: $ID1, $ID2, $ID3"
say 'valkey-cli XREADGROUP GROUP notifications c1 COUNT 2 STREAMS order-events ">"'
say 'valkey-cli XREADGROUP GROUP notifications c2 COUNT 2 STREAMS order-events ">"'
say "valkey-cli XACK order-events notifications $ID1 $ID3"
echo "# c1 crashes before it acknowledges $ID2"
say 'valkey-cli XPENDING order-events notifications - + 10'
say 'sleep 0.2'
say 'valkey-cli XAUTOCLAIM order-events notifications c2 100 0 COUNT 10'
say 'valkey-cli XPENDING order-events notifications - + 10'
say "valkey-cli XACK order-events notifications $ID2"
say 'valkey-cli XINFO GROUPS order-events'
