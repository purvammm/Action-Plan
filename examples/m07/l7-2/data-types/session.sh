#!/usr/bin/env bash
# A valkey-cli session on catalogue data: strings with TTLs, a hash with a field TTL,
# a counter, a sorted set of best sellers, encodings, and SCAN instead of KEYS.
set -euo pipefail
valkey-cli() { command valkey-cli -p "${RR_REDIS_PORT:-6379}" "$@"; }
say() { echo "\$ $1"; eval "$1"; }

# Strings: a cached product with a 10-minute TTL, then the classic overwrite trap and its fix
say "valkey-cli SET products::RR-SKU-0042 '{\"sku\":\"RR-SKU-0042\",\"price\":\"30.00\"}' EX 600"
say 'valkey-cli TTL products::RR-SKU-0042'
say "valkey-cli SET products::RR-SKU-0042 '{\"sku\":\"RR-SKU-0042\",\"price\":\"25.00\"}'"
say 'valkey-cli TTL products::RR-SKU-0042'
say "valkey-cli SET products::RR-SKU-0042 '{\"sku\":\"RR-SKU-0042\",\"price\":\"25.00\"}' EX 600"
say 'valkey-cli TTL products::RR-SKU-0042'

# A counter is atomic on the server: no read-modify-write race in the application
say 'valkey-cli INCRBY views:RR-SKU-0042:2027-10-29 5'
say 'valkey-cli OBJECT ENCODING views:RR-SKU-0042:2027-10-29'

# A hash keeps fields together; HEXPIRE gives one field its own TTL (Valkey 9.0, Redis 7.4)
say 'valkey-cli HSET product:RR-SKU-0042 name "Toned milk 500 ml" price 30.00 stock:PNQ-BANER 14'
say 'valkey-cli HINCRBY product:RR-SKU-0042 stock:PNQ-BANER -2'
say 'valkey-cli HSET product:RR-SKU-0042 sale_price 25.00'
say 'valkey-cli HEXPIRE product:RR-SKU-0042 21600 FIELDS 1 sale_price'
say 'valkey-cli HTTL product:RR-SKU-0042 FIELDS 2 sale_price price'
say 'valkey-cli OBJECT ENCODING product:RR-SKU-0042'

# A sorted set ranks best sellers at the Baner dark store
say 'valkey-cli ZINCRBY bestsellers:PNQ-BANER:2027-10-29 42 RR-SKU-0042'
say 'valkey-cli ZINCRBY bestsellers:PNQ-BANER:2027-10-29 17 RR-SKU-0107'
say 'valkey-cli ZINCRBY bestsellers:PNQ-BANER:2027-10-29 9 RR-SKU-0518'
say 'valkey-cli ZREVRANGE bestsellers:PNQ-BANER:2027-10-29 0 1 WITHSCORES'

# Find keys without blocking the server: SCAN walks the keyspace in small steps, KEYS does it all at once
say "valkey-cli --scan --pattern 'product*' | sort"
say 'valkey-cli TYPE product:RR-SKU-0042'
