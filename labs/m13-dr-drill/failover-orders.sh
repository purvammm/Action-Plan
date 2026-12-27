#!/usr/bin/env bash
# failover-orders.sh: the order part of the failover runbook. It moves the application's writes to Hyderabad:
#   1. checks, in ap-south-2 only, that the kl-orders replica is ACTIVE and answers a read. A failover must never
#      depend on the Region that failed, so nothing here calls Mumbai;
#   2. writes ap-south-2 into $DRILL_DIR/orders-region, the setting the probe reads before every write. In
#      KiranaLoop this is the step that switches the order API's Route 53 failover record or the clients' Region;
#   3. records the time in $DRILL_DIR/failover.json.
# Run it once you have decided that Mumbai is down. The time between fail-primary.sh and this script is the
# decision time, which is usually the largest part of a measured RTO.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
ist() { TZ=Asia/Kolkata date -d "@$1" '+%H:%M:%S'; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }

[ -f "$DRILL_DIR/failure.json" ] && [ -f "$DRILL_DIR/primary-down" ] || stop "Mumbai is not cut off: run ./fail-primary.sh first."
[ "$(cat "$DRILL_DIR/orders-region")" != "$DR_REGION" ] || stop "orders already go to $DR_REGION."

# 1. The recovery Region only
STATUS=$(aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE" --query Table.TableStatus --output text 2> /dev/null || echo missing)
[ "$STATUS" = "ACTIVE" ] || stop "the $TABLE replica in $DR_REGION is $STATUS: the failover cannot go ahead."
STORE=$(aws dynamodb get-item --region "$DR_REGION" --table-name "$TABLE" --consistent-read \
  --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"}}' --query Item.name.S --output text)
[ "$STORE" != "None" ] || stop "the replica in $DR_REGION does not hold store ST-PUN-0042: check the replica before you send orders there."
echo "$TABLE in $DR_REGION: $STATUS, store ST-PUN-0042 is \"$STORE\""

# 2. Switch the application's Region, 3. record the time
echo "$DR_REGION" > "$DRILL_DIR/orders-region"
AT=$(date +%s.%3N)
FAILED=$(jq -r .failedAt "$DRILL_DIR/failure.json")
jq -n --argjson at "$AT" --arg region "$DR_REGION" '{ordersSwitchedAt: $at, ordersRegion: $region}' > "$DRILL_DIR/failover.json"
printf 'Orders now go to %s (switched at %s IST, %.0f s after the failure). Watch the probe: its next writes should be "order %s ok".\n' \
  "$DR_REGION" "$(ist "$AT")" "$(awk -v a="$FAILED" -v b="$AT" 'BEGIN { print b - a }')" "$DR_REGION"
