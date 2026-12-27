#!/usr/bin/env bash
# fail-primary.sh: simulates the loss of Mumbai (ap-south-1) for the drill, safely and reversibly.
#   1. storefront: replaces the primary bucket's policy with policies/primary-down-policy.json, which denies
#      s3:GetObject to CloudFront. Mumbai now answers CloudFront with 403, one of the failover codes of the
#      origin group, so CloudFront asks the Hyderabad replica instead (inside the same viewer request);
#   2. orders and heartbeats: creates $DRILL_DIR/primary-down. While it exists, the probe sends every call meant
#      for Mumbai to a closed local port, so its writes fail as if the Region could not be reached. This moment
#      is the failure time of the drill;
#   3. at once, records what Hyderabad already holds: the probe's newest orders in the kl-orders replica and
#      the heartbeat versions in the replica bucket ($DRILL_DIR/failure.json). Mumbai is not really down, so it
#      keeps replicating after this moment; only this snapshot shows what a real loss of Mumbai would have cost
#      (the RPO). It runs within about a second of the failure, so it can miss a write that arrived during it.
# Nothing else changes: kl-orders in Mumbai keeps running. Undo everything with failback.sh.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
W="$DRILL_DIR/work"
ist() { TZ=Asia/Kolkata date -d "@$1" '+%H:%M:%S'; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }

[ -f "$DRILL_DIR/probe.log" ] || stop "no probe log: start ./probe.sh in a second terminal first, and let it run for a minute."
[ ! -f "$DRILL_DIR/primary-down" ] || stop "Mumbai is already cut off (since $(ist "$(jq -r .failedAt "$DRILL_DIR/failure.json" 2> /dev/null || date +%s)") IST): run ./failback.sh to end the drill."
[ "$REPLICA" != "None" ] || stop "no replica bucket kl-storefront-dr-$SUFFIX: finish the replication steps first."
GROUPS_N=$(aws cloudfront get-distribution-config --id "$DIST_ID" --query 'DistributionConfig.OriginGroups.Quantity' --output text)
[ "$GROUPS_N" = "1" ] || stop "distribution $DIST_ID has no origin group: run add-origin-group.sh first, or the storefront goes down with Mumbai."
DAY=$(cat "$DRILL_DIR/day")

# 1. The storefront bucket refuses CloudFront
sed -e "s|BUCKET|$BUCKET|g" "$HERE/policies/primary-down-policy.json" > "$W/primary-down-policy.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$W/primary-down-policy.json"
WEB_AT=$(date +%s.%3N)
# 2. The application loses Mumbai
touch "$DRILL_DIR/primary-down"
AT=$(date +%s.%3N)
# 3. What Hyderabad holds at this moment
aws dynamodb query --region "$DR_REGION" --table-name "$TABLE" --consistent-read \
  --key-condition-expression 'PK = :pk AND begins_with(SK, :p)' --no-scan-index-forward --max-items 100 \
  --expression-attribute-values "{\":pk\":{\"S\":\"STORE#ST-PUN-0042\"},\":p\":{\"S\":\"ORDER#$DAY#ORD-2026-9\"}}" \
  --projection-expression SK --output json > "$W/replica-orders.json"
aws s3api list-object-versions --region "$DR_REGION" --bucket "$REPLICA" --prefix drill/heartbeat.json --output json \
  --query '{versions: Versions[].{versionId: VersionId, lastModified: LastModified}}' > "$W/replica-beats.json"
SNAP_AT=$(date +%s.%3N)
jq -n --argjson at "$AT" --argjson web "$WEB_AT" --argjson snap "$SNAP_AT" --arg table "$TABLE" --arg region "$DR_REGION" \
  --arg bucket "$BUCKET" --arg replica "$REPLICA" --slurpfile o "$W/replica-orders.json" --slurpfile b "$W/replica-beats.json" '{
    failedAt: $at, webDeniedAt: $web, snapshotAt: $snap, primaryBucket: $bucket, table: $table, recoveryRegion: $region,
    ordersInReplica: [$o[0].Items[]?.SK.S | capture("#(?<id>ORD-[0-9-]+)$").id],
    replicaBucket: $replica, heartbeatVersionsInReplica: ($b[0].versions // []) }' > "$DRILL_DIR/failure.json"

printf 'Mumbai cut off at %s IST: CloudFront gets 403 from %s, the probe cannot reach ap-south-1.\n' "$(ist "$AT")" "$BUCKET"
jq -r '"Hyderabad held \(.ordersInReplica | length) drill order(s), newest \(.ordersInReplica[0] // "none"), and \(.heartbeatVersionsInReplica | length) heartbeat version(s), newest written \(.heartbeatVersionsInReplica | map(.lastModified) | max // "never")."' "$DRILL_DIR/failure.json"
printf 'Snapshot taken %.1f s after the failure. Decide, then run ./failover-orders.sh; watch the probe meanwhile.\n' \
  "$(awk -v a="$AT" -v b="$SNAP_AT" 'BEGIN { print b - a }')"
