#!/usr/bin/env bash
# SET ... NX PX for an idempotency key and for a lock with an owner token.
# --no-raw prints replies the way an interactive valkey-cli does: OK, (nil), (integer) 1.
set -euo pipefail
valkey-cli() { command valkey-cli --no-raw -p "${RR_REDIS_PORT:-6379}" "$@"; }
say() { echo "\$ $1"; eval "$1"; }
KEY=idem:payments:8e03978e-40d5-43e8-bc93-6894a57f9324

echo "# 1. Idempotency key for POST /payments: the first request claims it for 24 hours"
say "valkey-cli SET $KEY IN_PROGRESS NX PX 86400000"
say "valkey-cli SET $KEY IN_PROGRESS NX PX 86400000"
say "valkey-cli GET $KEY"
say "valkey-cli SET $KEY '201 {\"paymentId\":\"pay-000001\"}' XX KEEPTTL"
say "valkey-cli GET $KEY"

echo "# 2. A lock is a key with an owner token and a lease"
say 'valkey-cli SET lock:price-sync:RR-SKU-0042 worker-a:7f3c NX PX 3000'
say 'valkey-cli SET lock:price-sync:RR-SKU-0042 worker-b:91d2 NX PX 3000'
say 'valkey-cli DELIFEQ lock:price-sync:RR-SKU-0042 worker-b:91d2'
say 'valkey-cli DELIFEQ lock:price-sync:RR-SKU-0042 worker-a:7f3c'
say 'valkey-cli SET lock:price-sync:RR-SKU-0042 worker-b:91d2 NX PX 3000'
say "valkey-cli EVAL \"if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end\" 1 lock:price-sync:RR-SKU-0042 worker-b:91d2"

echo "# 3. The lease ends while worker-a is paused, and worker-b takes the lock"
say 'valkey-cli SET lock:price-sync:RR-SKU-0042 worker-a:7f3c NX PX 200'
say 'sleep 0.3'
say 'valkey-cli SET lock:price-sync:RR-SKU-0042 worker-b:91d2 NX PX 3000'
say 'valkey-cli GET lock:price-sync:RR-SKU-0042'

echo "# 4. Fencing tokens: every new holder gets a larger number to send with its writes"
say 'valkey-cli INCR fence:price-sync:RR-SKU-0042'
say 'valkey-cli INCR fence:price-sync:RR-SKU-0042'
