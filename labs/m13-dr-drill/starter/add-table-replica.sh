#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # jq and JMESPath expressions in single quotes are literal on purpose
# add-table-replica.sh (starter): turns kl-orders into a global table with a replica in Hyderabad (ap-south-2).
#   1. checks that kl-orders is ACTIVE in Mumbai;
#   2. adds the replica: DynamoDB creates kl-orders in ap-south-2 with the same keys and GSI1, copies the existing
#      items, then replicates every change in both directions, usually within a second (multi-Region eventual
#      consistency: concurrent writes to one item are settled by last writer wins);
#   3. waits until the replica is ACTIVE and tags it, because tags are not copied to replicas;
#   4. writes one order in Mumbai and times how long it takes to appear in Hyderabad.
# Adding a replica can take several minutes; the script prints the status every 20 seconds. Safe to run again.
# One EXERCISE gap (4), in step 2; the script stops there until it is done.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
replica_status() { aws dynamodb describe-table --table-name "$TABLE" --output text \
  --query "Table.Replicas[?RegionName=='$DR_REGION'].ReplicaStatus | [0]"; }

say "1. $TABLE in $PRIMARY_REGION"
STATUS=$(aws dynamodb describe-table --table-name "$TABLE" --query Table.TableStatus --output text 2> /dev/null || echo missing)
[ "$STATUS" != "missing" ] || stop "$TABLE does not exist in $PRIMARY_REGION: run ./base.sh first."
OPT=$(aws account get-region-opt-status --region-name "$DR_REGION" --query RegionOptStatus --output text)
[ "$OPT" = "ENABLED" ] || stop "$DR_REGION is $OPT: run ./enable-region.sh and wait until it reports ENABLED."
echo "$TABLE is $STATUS; replica in $DR_REGION: $(replica_status)"

say "2. Add the replica in $DR_REGION"
CREATED_NOW=0
if [ "$(replica_status)" = "None" ]; then
  # EXERCISE 4: add the replica with one aws dynamodb update-table command on $TABLE in this Region, whose
  #   --replica-updates list holds one Create action for the Region $DR_REGION (JSON:
  #   [{"Create":{"RegionName":"..."}}]).
  CREATED_NOW=1
else
  echo "the replica already exists"
fi
[ "$(replica_status)" != "None" ] || stop "EXERCISE 4 is not done: $TABLE has no replica in $DR_REGION."
# cleanup.sh needs this: DynamoDB refuses to delete kl-orders until 24 hours after the replica was added
if [ "$CREATED_NOW" = "1" ]; then date +%s > "$DRILL_DIR/replica-created-at"; fi

say "3. Wait until the replica is ACTIVE, then tag it"
started=$(date +%s)
while S=$(replica_status); [ "$S" != "ACTIVE" ]; do
  if [ $(( $(date +%s) - started )) -gt 1800 ]; then stop "the replica is still $S after 30 minutes: check the DynamoDB console in $DR_REGION."; fi
  echo "$(TZ=Asia/Kolkata date '+%H:%M:%S') replica $S"
  sleep 20
done
until [ "$(aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE" --query Table.TableStatus --output text 2> /dev/null)" = ACTIVE ]; do sleep 5; done
until [ "$(aws dynamodb describe-table --table-name "$TABLE" --query Table.TableStatus --output text)" = ACTIVE ]; do sleep 5; done
REPLICA_ARN=$(aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE" --query Table.TableArn --output text)
aws dynamodb tag-resource --region "$DR_REGION" --resource-arn "$REPLICA_ARN" --tags "${TAGS[@]}"
echo "replica ACTIVE after $(( $(date +%s) - started )) s: $REPLICA_ARN"
for r in "$PRIMARY_REGION" "$DR_REGION"; do
  aws dynamodb describe-table --region "$r" --table-name "$TABLE" --output text \
    --query "['$r', Table.TableStatus, Table.GlobalTableVersion, join(',', Table.GlobalSecondaryIndexes[].IndexName), Table.StreamSpecification.StreamViewType || 'no stream shown']"
done

say "4. Write an order in $PRIMARY_REGION, read it in $DR_REGION"
DAY=$(TZ=Asia/Kolkata date +%F)
KEY="{\"PK\":{\"S\":\"STORE#ST-PUN-0042\"},\"SK\":{\"S\":\"ORDER#$DAY#ORD-2026-000190\"}}"
t0=$(date +%s%N)
aws dynamodb put-item --table-name "$TABLE" --item "{\"PK\":{\"S\":\"STORE#ST-PUN-0042\"},\"SK\":{\"S\":\"ORDER#$DAY#ORD-2026-000190\"},\"GSI1PK\":{\"S\":\"ORDER#ORD-2026-000190\"},\"GSI1SK\":{\"S\":\"ORDER\"},\"type\":{\"S\":\"order\"},\"totalInr\":{\"N\":\"2450\"}}"
until [ "$(aws dynamodb get-item --region "$DR_REGION" --table-name "$TABLE" --consistent-read --key "$KEY" --query 'Item.SK.S' --output text)" != "None" ]; do
  if [ $(( ($(date +%s%N) - t0) / 1000000000 )) -gt 60 ]; then stop "ORD-2026-000190 did not reach $DR_REGION within a minute."; fi
done
echo "ORD-2026-000190 written in $PRIMARY_REGION was readable in $DR_REGION after $(( ($(date +%s%N) - t0) / 1000000 )) ms (an upper bound: each CLI call itself takes a few hundred ms)"
