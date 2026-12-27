#!/usr/bin/env bash
# cleanup.sh: deletes what the Module 13 lab created, the replicas first, then the rest, then runs the sweep.
#   Replicas (also with REPLICAS_ONLY=1):
#     0. stops a probe that still runs and ends a drill that is still on (the normal bucket policy goes back)
#     1. the distribution back to one origin: the origin group and s3-hyderabad removed, both behaviours to
#        s3-mumbai, the primary's default connection settings back (in a full clean-up it is also disabled)
#     2. the replication rule of the storefront bucket, the replica bucket kl-storefront-dr-<suffix> in ap-south-2
#        with every object version and delete marker, and the role kl-s3-replication-role
#     3. the kl-orders replica in ap-south-2: DynamoDB deletes that table and its data; waits until it is gone
#   The rest:
#     4. the distribution (once the disable is deployed) and the origin access control kl-storefront-oac
#     5. the storefront bucket kl-storefront-<suffix> with every version
#     6. kl-orders in Mumbai, if this lab created it (tag lab=m13). DynamoDB refuses to delete a table until 24 hours
#        after a replica was added to it; before then the script says when to run it again
#     7. ../tools/sweep.sh
#   REPLICAS_ONLY=1 ./cleanup.sh   steps 0 to 3 only: KiranaLoop as it was before the drill, in Mumbai alone
# The drill's evidence in ~/aws-course/m13-drill (probe log, results, drill record) is kept on purpose.
# Finds everything by name, comment and tag, so it works without saved state. Safe to run again.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
W="$DRILL_DIR/work"
ONLY="${REPLICAS_ONLY:-0}"
say() { printf '== %s\n' "$*"; }
ist() { TZ=Asia/Kolkata date -d "@$1" '+%d %b %H:%M IST'; }
# Delete every object version and delete marker, 1,000 at a time, then the bucket
delete_bucket() {
  local bucket=$1 region=$2 n total=0
  while true; do
    aws s3api list-object-versions --region "$region" --bucket "$bucket" --output json \
      | jq '{Objects: ([.Versions[]?, .DeleteMarkers[]?] | map({Key, VersionId}) | .[:1000]), Quiet: true}' > "$W/delete.json"
    n=$(jq '.Objects | length' "$W/delete.json")
    [ "$n" -gt 0 ] || break
    aws s3api delete-objects --region "$region" --bucket "$bucket" --delete "file://$W/delete.json" > /dev/null
    total=$((total + n))
  done
  aws s3api delete-bucket --region "$region" --bucket "$bucket"
  echo "deleted bucket $bucket ($region) and its $total object version(s) and delete marker(s)"
}

say "0. Stop the probe and end a drill that is still on"
if [ -f "$DRILL_DIR/probe.pid" ] && kill -0 "$(cat "$DRILL_DIR/probe.pid")" 2> /dev/null; then
  kill "$(cat "$DRILL_DIR/probe.pid")"; sleep 2; echo "stopped the probe"
else echo "no probe running"; fi
rm -f "$DRILL_DIR/probe.pid"
if [ -f "$DRILL_DIR/primary-down" ]; then
  rm -f "$DRILL_DIR/primary-down"
  if [ "$BUCKET" != "None" ] && [ "$DIST_ARN" != "None" ]; then
    sed -e "s|BUCKET|$BUCKET|g" -e "s|DISTRIBUTION_ARN|$DIST_ARN|g" "$HERE/policies/storefront-bucket-policy.json" > "$W/bucket-policy.json"
    aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$W/bucket-policy.json"
  fi
  echo "ended the drill that was still on: CloudFront may read $BUCKET again"
fi

say "1. Replicas: the distribution back to one origin$([ "$ONLY" = "1" ] || echo ", and disabled")"
if [ "$DIST_ID" = "None" ]; then echo "distribution: already gone"
else
  aws cloudfront get-distribution-config --id "$DIST_ID" > "$W/dist.json"
  jq --arg only "$ONLY" '.DistributionConfig
    | .OriginGroups = { Quantity: 0, Items: [] }
    | .Origins.Items |= (map(select(.Id != "s3-hyderabad")) | map(if .Id == "s3-mumbai" then .ConnectionAttempts = 3 | .ConnectionTimeout = 10 else . end))
    | .Origins.Quantity = (.Origins.Items | length)
    | .DefaultCacheBehavior.TargetOriginId = "s3-mumbai"
    | .CacheBehaviors.Items |= map(.TargetOriginId = "s3-mumbai")
    | if $only == "1" then . else .Enabled = false end' "$W/dist.json" > "$W/dist-one-origin.json"
  read -r NORIG NGROUPS ENABLED TARGETS <<<"$(jq -r '.DistributionConfig | "\(.Origins.Quantity) \(.OriginGroups.Quantity // 0) \(.Enabled) \([.DefaultCacheBehavior.TargetOriginId, .CacheBehaviors.Items[]?.TargetOriginId] | unique | join(","))"' "$W/dist.json")"
  if [ "$NORIG" = "1" ] && [ "$NGROUPS" = "0" ] && [ "$TARGETS" = "s3-mumbai" ] && { [ "$ONLY" = "1" ] || [ "$ENABLED" = "false" ]; }; then
    echo "distribution $DIST_ID: already one origin$([ "$ONLY" = "1" ] || echo " and disabled")"
  else
    aws cloudfront update-distribution --id "$DIST_ID" --if-match "$(jq -r .ETag "$W/dist.json")" \
      --distribution-config "file://$W/dist-one-origin.json" > /dev/null
    CHANGES=$([ "$NGROUPS" != "0" ] || [ "$NORIG" != "1" ] && echo "origin group and s3-hyderabad removed")
    if [ "$ONLY" != "1" ]; then CHANGES="${CHANGES:+$CHANGES, }disabled"; fi
    echo "distribution $DIST_ID: $CHANGES; deploying (usually a few minutes)"
  fi
fi

say "2. Replicas: the replication rule, the replica bucket and the replication role"
if [ "$BUCKET" != "None" ] && aws s3api get-bucket-replication --bucket "$BUCKET" > /dev/null 2>&1; then
  aws s3api delete-bucket-replication --bucket "$BUCKET"; echo "deleted the replication rule of $BUCKET"
else echo "replication rule: none"; fi
LEFT=$(aws s3api list-buckets --output text --query "Buckets[?starts_with(Name, 'kl-storefront-dr-')].Name")
if [ -z "$LEFT" ] || [ "$LEFT" = "None" ]; then echo "replica bucket: already gone"; fi
for b in $LEFT; do
  [ "$b" = "None" ] && continue
  delete_bucket "$b" "$DR_REGION"
done
if aws iam get-role --role-name "$REPL_ROLE" > /dev/null 2>&1; then
  for p in $(aws iam list-role-policies --role-name "$REPL_ROLE" --query 'PolicyNames[]' --output text); do
    aws iam delete-role-policy --role-name "$REPL_ROLE" --policy-name "$p"
  done
  aws iam delete-role --role-name "$REPL_ROLE"; echo "deleted role $REPL_ROLE"
else echo "role $REPL_ROLE: already gone"; fi

say "3. Replicas: the $TABLE replica in $DR_REGION"
replica() { aws dynamodb describe-table --table-name "$TABLE" --output text \
  --query "Table.Replicas[?RegionName=='$DR_REGION'].ReplicaStatus | [0]" 2> /dev/null || echo None; }
if [ "$(replica)" = "None" ]; then echo "$TABLE replica in $DR_REGION: none"
else
  if [ "$(replica)" != "DELETING" ]; then
    until [ "$(aws dynamodb describe-table --table-name "$TABLE" --query Table.TableStatus --output text)" = "ACTIVE" ]; do sleep 5; done
    aws dynamodb update-table --table-name "$TABLE" --replica-updates "[{\"Delete\":{\"RegionName\":\"$DR_REGION\"}}]" > /dev/null
    echo "deleting the $TABLE replica in $DR_REGION (DynamoDB deletes that table and its data; a few minutes)"
  fi
  started=$(date +%s)
  while [ "$(replica)" != "None" ] || aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE" > /dev/null 2>&1; do
    if [ $(( $(date +%s) - started )) -gt 1800 ]; then echo "the replica is still there after 30 minutes: check the DynamoDB console in $DR_REGION, then run cleanup.sh again" >&2; exit 1; fi
    sleep 10
  done
  echo "the $TABLE replica in $DR_REGION is gone after $(( $(date +%s) - started )) s"
fi

if [ "$ONLY" = "1" ]; then
  if [ "$DIST_ID" != "None" ]; then aws cloudfront wait distribution-deployed --id "$DIST_ID"; echo "distribution $DIST_ID deployed with one origin"; fi
  echo "REPLICAS_ONLY=1: kept $BUCKET, distribution $DIST_ID and $TABLE in $PRIMARY_REGION (none of them is billed by the hour). Run ./cleanup.sh when you finish."
  exit 0
fi

say "4. The distribution and the origin access control"
if [ "$DIST_ID" != "None" ]; then
  aws cloudfront wait distribution-deployed --id "$DIST_ID"
  aws cloudfront delete-distribution --id "$DIST_ID" --if-match "$(aws cloudfront get-distribution --id "$DIST_ID" --query ETag --output text)"
  echo "deleted distribution $DIST_ID"
fi
OACS=$(aws cloudfront list-origin-access-controls --output text --query "OriginAccessControlList.Items[?Name=='kl-storefront-oac'].Id")
for id in $OACS; do
  [ "$id" = "None" ] && continue
  aws cloudfront delete-origin-access-control --id "$id" --if-match "$(aws cloudfront get-origin-access-control --id "$id" --query ETag --output text)"
  echo "deleted origin access control $id"
done

say "5. The storefront bucket"
if [ "$BUCKET" = "None" ]; then echo "storefront bucket: already gone"; else delete_bucket "$BUCKET" "$PRIMARY_REGION"; fi

say "6. $TABLE in $PRIMARY_REGION"
ARN=$(aws dynamodb describe-table --table-name "$TABLE" --query Table.TableArn --output text 2> /dev/null || echo None)
if [ "$ARN" = "None" ]; then echo "$TABLE: already gone"
elif [ "$(aws dynamodb list-tags-of-resource --resource-arn "$ARN" --query "Tags[?Key=='lab'].Value | [0]" --output text)" != "m13" ]; then
  echo "$TABLE was not created by this lab (no tag lab=m13): kept"
else
  CREATED=$(cat "$DRILL_DIR/replica-created-at" 2> /dev/null || echo 0)
  if [ "$ON_EMULATOR" = "0" ] && [ $(( $(date +%s) - CREATED )) -lt 86400 ]; then
    echo "$TABLE: kept until $(ist $(( CREATED + 86400 ))). DynamoDB refuses to delete a table until 24 hours after a replica"
    echo "was added to it. At this size it costs nothing (on-demand, a few KB of the 25 GB of free storage). Run ./cleanup.sh again then;"
    echo "until then the sweep reports it."
  elif aws dynamodb delete-table --table-name "$TABLE" > /dev/null 2> "$W/delete-table.err"; then
    aws dynamodb wait table-not-exists --table-name "$TABLE"
    rm -f "$DRILL_DIR/replica-created-at"
    echo "deleted $TABLE"
  else
    echo "$TABLE: not deleted yet ($(tail -n 1 "$W/delete-table.err")). Run ./cleanup.sh again later."
  fi
fi
rm -rf "$W" "$DRILL_DIR/versioning-enabled-at"
echo "kept the drill's evidence and record in $DRILL_DIR"

say "7. The sweep"
exec "$HERE/../tools/sweep.sh"
