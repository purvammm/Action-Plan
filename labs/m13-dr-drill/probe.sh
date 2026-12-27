#!/usr/bin/env bash
# probe.sh: the drill's probe. It stands in for KiranaLoop's users and its order API and, about once a second:
#   web    GETs https://<distribution>/drill/heartbeat.json through CloudFront (curl) and logs the HTTP status, the
#          time taken, which bucket answered (S3's x-amz-replication-status header: REPLICA means the Hyderabad
#          replica) and the heartbeat number it saw;
#   order  writes one order, ORD-2026-9nnnnn for store ST-PUN-0042, to kl-orders in the Region the application
#          uses: $DRILL_DIR/orders-region (ap-south-1 until failover-orders.sh switches it);
#   beat   every fifth second, writes a new, numbered version of drill/heartbeat.json to the Mumbai bucket, so that
#          the replica's versions show how far storefront replication had got when Mumbai failed.
# While $DRILL_DIR/primary-down exists (fail-primary.sh creates it), every call the probe makes to Mumbai goes to
# https://127.0.0.1:9, a local port where nothing listens, so it fails the way calls fail when a Region cannot be
# reached. CloudFront's reads from Mumbai are cut differently, by a bucket policy deny (see fail-primary.sh).
# The CLI's retries are off (AWS_MAX_ATTEMPTS=1), so every failure shows up in the log instead of behind a retry.
# Log: $DRILL_DIR/probe.log, one line per check: epoch seconds, time in IST, kind, details.
#   ./probe.sh               starts a new drill (archiving a finished one), or continues the current one
#   PROBE_MINUTES=30         stops by itself after this many minutes (default 20); Ctrl+C stops it at once
#   PROBE_QUIET=1            writes only to the log (the rehearsal uses it)
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
export AWS_MAX_ATTEMPTS=1
DRILL="$DRILL_DIR"
W="$DRILL/work"
LOG="$DRILL/probe.log"
MINUTES="${PROBE_MINUTES:-20}"
QUIET="${PROBE_QUIET:-0}"
DEAD="https://127.0.0.1:9"

[ "$DIST_ID" != "None" ] && [ "$BUCKET" != "None" ] || { echo "Run ./base.sh first: no distribution or storefront bucket." >&2; exit 1; }
if [ -f "$DRILL/probe.pid" ] && kill -0 "$(cat "$DRILL/probe.pid")" 2> /dev/null; then
  echo "A probe is already running (process $(cat "$DRILL/probe.pid")). Stop it with Ctrl+C in its terminal first." >&2; exit 1
fi
if [ -f "$DRILL/failback.json" ]; then           # the last drill is finished: keep its evidence, start a new one
  old="$DRILL/archive/$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$old"
  for f in probe.log failure.json failover.json failback.json replication-latency.json drill-result.json drill-record.md day orders-region; do
    if [ -f "$DRILL/$f" ]; then mv "$DRILL/$f" "$old/"; fi
  done
  echo "Archived the previous drill in $old"
fi
[ -f "$DRILL/orders-region" ] || echo "$PRIMARY_REGION" > "$DRILL/orders-region"
[ -f "$DRILL/day" ] || TZ=Asia/Kolkata date +%F > "$DRILL/day"
DAY=$(cat "$DRILL/day")
SEQ=$(cat "$DRILL/seq" 2> /dev/null || echo 0)       # order and heartbeat numbers continue across drills,
BEAT=$(cat "$DRILL/beat" 2> /dev/null || echo 0)     # so that every order ID stays unique
echo $$ > "$DRILL/probe.pid"

log() {
  local stamp line
  stamp=$(TZ=Asia/Kolkata date '+%s.%3N %H:%M:%S.%3N')
  line="$stamp $*"
  echo "$line" >> "$LOG"
  if [ "$QUIET" != "1" ]; then echo "$line"; fi
}
reason() {
  local e
  e=$(tr -d '\r' < "$W/probe-err")
  case "$e" in
    *"Could not connect"*) echo "no-connection" ;;
    *AccessDenied*) echo "access-denied" ;;
    *"timed out"*|*Timeout*) echo "timeout" ;;
    *ResourceNotFound*) echo "not-found" ;;
    *ConditionalCheckFailed*) echo "duplicate" ;;
    *) printf '%s' "$e" | grep -oE '[A-Za-z]+(Exception|Error)' | head -n 1 || echo "error" ;;
  esac
}
stopped() { log "note probe stopped"; rm -f "$DRILL/probe.pid"; exit 0; }
trap stopped INT TERM

web() {
  local out code t origin beat
  out=$(curl -s -m 5 -D "$W/probe-h" -o "$W/probe-b" -w '%{http_code} %{time_total}' "https://$DOMAIN/drill/heartbeat.json" 2> /dev/null) || true
  code=${out%% *}; t=${out##* }
  origin=-; beat=-
  if [ "$code" = "200" ]; then
    if grep -qi '^x-amz-replication-status: *REPLICA' "$W/probe-h"; then origin=hyderabad; else origin=mumbai; fi
    beat=$(jq -r '.seq // "-"' "$W/probe-b" 2> /dev/null || echo -)
  fi
  log "web ${code:-000} $origin beat=$beat ${t:-0}s"
}

order() {
  local region id endpoint=()
  region=$(cat "$DRILL/orders-region")
  if [ "$region" != "$LAST_REGION" ]; then log "note orders now go to $region"; LAST_REGION=$region; fi
  SEQ=$((SEQ + 1)); echo "$SEQ" > "$DRILL/seq"
  id=$(printf 'ORD-2026-9%05d' "$SEQ")
  if [ -f "$DRILL/primary-down" ] && [ "$region" = "$PRIMARY_REGION" ]; then endpoint=(--endpoint-url "$DEAD"); fi
  if aws dynamodb put-item --region "$region" "${endpoint[@]}" --table-name "$TABLE" \
      --cli-connect-timeout 2 --cli-read-timeout 3 --condition-expression 'attribute_not_exists(PK)' --item \
      "{\"PK\":{\"S\":\"STORE#ST-PUN-0042\"},\"SK\":{\"S\":\"ORDER#$DAY#$id\"},\"GSI1PK\":{\"S\":\"ORDER#$id\"},\"GSI1SK\":{\"S\":\"ORDER\"},\"type\":{\"S\":\"order\"},\"drill\":{\"BOOL\":true},\"seq\":{\"N\":\"$SEQ\"},\"writtenIn\":{\"S\":\"$region\"},\"totalInr\":{\"N\":\"1250\"}}" \
      > /dev/null 2> "$W/probe-err"; then
    log "order $region ok $id seq=$SEQ"
  else
    log "order $region fail $id seq=$SEQ $(reason)"
  fi
}

beat() {
  local endpoint=() ver
  BEAT=$((BEAT + 1)); echo "$BEAT" > "$DRILL/beat"
  printf '{"seq": %d, "writtenAt": "%s"}\n' "$BEAT" "$(TZ=Asia/Kolkata date +%FT%T.%3N%:z)" > "$W/probe-beat.json"
  if [ -f "$DRILL/primary-down" ]; then endpoint=(--endpoint-url "$DEAD"); fi
  if ver=$(aws s3api put-object --region "$PRIMARY_REGION" "${endpoint[@]}" --bucket "$BUCKET" --key drill/heartbeat.json \
      --body "$W/probe-beat.json" --content-type application/json --cli-connect-timeout 2 --cli-read-timeout 3 \
      --query VersionId --output text 2> "$W/probe-err"); then
    log "beat ok seq=$BEAT version=$ver"
  else
    log "beat fail seq=$BEAT $(reason)"
  fi
}

LAST_REGION=$(cat "$DRILL/orders-region")
log "note probe started: GET https://$DOMAIN/drill/heartbeat.json, orders to $TABLE in $LAST_REGION, heartbeats to $BUCKET"
end=$(( $(date +%s) + MINUTES * 60 ))
i=0
while [ "$(date +%s)" -lt "$end" ]; do
  t0=$(date +%s%N)
  web
  order
  if [ $((i % 5)) -eq 0 ]; then beat; fi
  i=$((i + 1))
  ms=$(( ($(date +%s%N) - t0) / 1000000 ))
  if [ "$ms" -lt 1000 ]; then sleep "$(awk -v m="$ms" 'BEGIN { printf "%.3f", (1000 - m) / 1000 }')"; fi
done
log "note probe stopped after $MINUTES minutes"
rm -f "$DRILL/probe.pid"
