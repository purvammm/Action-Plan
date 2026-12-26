#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# publish.sh FILE: publishes every entry of FILE to kl-orders-bus with source kl.orders, standing in for the order
# service (in KiranaLoop the pipe kl-orders-outbox of lesson 9.2 publishes from the kl-orders stream).
#   FILE is a JSON array of { "type": "<detail-type>", "detail": { ... }, "note": "<optional, printed>" }.
# One PutEvents call per entry, two seconds apart, so that every event has a second of its own: the replay step
# selects one event by its time. Prints the event ID that EventBridge gives each one.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "usage: ./publish.sh events/orders.json" >&2
  exit 2
fi
jq -e 'type == "array" and all(.[]; (.type | type) == "string" and (.detail | type) == "object")' "$FILE" > /dev/null \
  || { echo "$FILE: expected a JSON array of {\"type\": ..., \"detail\": {...}}" >&2; exit 2; }
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
COUNT=$(jq length "$FILE")
FAILED=0
for i in $(seq 0 $((COUNT - 1))); do
  if [ "$i" -gt 0 ]; then sleep 2; fi
  ENTRY=$(jq -c --argjson i "$i" --arg bus "$BUS" \
    '.[$i] | [{EventBusName: $bus, Source: "kl.orders", DetailType: .type, Detail: (.detail | tojson)}]' "$FILE")
  RESULT=$(aws events put-events --entries "$ENTRY" --output json)
  LABEL=$(jq -r --argjson i "$i" '.[$i] | "\(.type) \(.detail.orderId // "(no orderId)")"' "$FILE")
  NOTE=$(jq -r --argjson i "$i" '.[$i].note // empty' "$FILE")
  if [ "$(jq -r '.FailedEntryCount' <<<"$RESULT")" = "0" ]; then
    printf '%-31s event %s%s\n' "$LABEL" "$(jq -r '.Entries[0].EventId' <<<"$RESULT")" "${NOTE:+  ($NOTE)}"
  else
    printf '%-31s REFUSED: %s\n' "$LABEL" "$(jq -r '.Entries[0] | "\(.ErrorCode): \(.ErrorMessage)"' <<<"$RESULT")"
    FAILED=$((FAILED + 1))
  fi
done
echo "published $((COUNT - FAILED)) of $COUNT event(s) to $BUS"
[ "$FAILED" -eq 0 ]
