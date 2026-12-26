#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # JMESPath literals in --query use backticks inside single quotes
# cleanup.sh: deletes everything the Module 9 lab created, newest first, then runs the sweep.
#   1. replays still running on kl-orders-archive are cancelled (finished replays cost nothing and EventBridge
#      deletes them after 90 days; there is no call to delete one)
#   2. the Firehose stream kl-orders-raw, then the role kl-firehose-delivery, then every object in
#      kl-analytics-$KL_SUFFIX and the bucket
#   3. the archive kl-orders-archive (archives cannot be tagged, so the sweep would not see one left behind)
#   4. per consumer: the rule's targets, the rule kl-<c>-orders; then the bus kl-orders-bus
#   5. per consumer: the queue kl-<c>-q and its dead-letter queue kl-<c>-dlq, with any messages still in them
#   6. the table kl-orders if this lab created it (tag lab=m09); if an earlier lab's table was reused, only the
#      items this lab wrote: the IDEMPOTENCY#kl-inventory# and IDEMPOTENCY#kl-notifications# claims and the
#      SALESDAY# figures
#   7. the scratch folder work/
# Finds everything by name, so it works without saved state. Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"

# 1. Replays in progress
ARCHIVE_ARN=$(aws events describe-archive --archive-name "$ARCHIVE" --query ArchiveArn --output text 2>/dev/null || echo None)
if [ "$ARCHIVE_ARN" != None ]; then
  # ListReplays takes one filter at a time, so jq keeps the unfinished ones
  while IFS= read -r r; do
    [ -z "$r" ] && continue
    aws events cancel-replay --replay-name "$r" > /dev/null && echo "cancelled replay $r"
  done < <(aws events list-replays --event-source-arn "$ARCHIVE_ARN" --output json \
    | jq -r '.Replays[]? | select(.State == "STARTING" or .State == "RUNNING") | .ReplayName')
fi

# 2. Analytics: the stream first, so that nothing more lands in the bucket, then the role and the bucket
if aws firehose describe-delivery-stream --delivery-stream-name "$STREAM" > /dev/null 2>&1; then
  aws firehose delete-delivery-stream --delivery-stream-name "$STREAM"
  for _ in $(seq 1 60); do
    aws firehose describe-delivery-stream --delivery-stream-name "$STREAM" > /dev/null 2>&1 || break
    sleep 2
  done
  echo "deleted stream $STREAM"
else
  echo "stream $STREAM: already gone"
fi
if aws iam get-role --role-name "$ROLE" > /dev/null 2>&1; then
  for p in $(aws iam list-role-policies --role-name "$ROLE" --query 'PolicyNames[]' --output text); do
    aws iam delete-role-policy --role-name "$ROLE" --policy-name "$p"
  done
  aws iam delete-role --role-name "$ROLE"
  echo "deleted role $ROLE"
else
  echo "role $ROLE: already gone"
fi
if aws s3api head-bucket --bucket "$BUCKET" > /dev/null 2>&1; then
  N=$(aws s3api list-objects-v2 --bucket "$BUCKET" --query 'length(Contents || `[]`)' --output text)
  aws s3 rm "s3://$BUCKET" --recursive --only-show-errors
  aws s3api delete-bucket --bucket "$BUCKET"
  echo "deleted bucket $BUCKET and the $N object(s) in it"
else
  echo "bucket $BUCKET: already gone"
fi

# 3. The archive (this also removes the managed rule EventBridge added to the bus for it)
if [ "$ARCHIVE_ARN" != None ]; then
  aws events delete-archive --archive-name "$ARCHIVE"
  echo "deleted archive $ARCHIVE"
else
  echo "archive $ARCHIVE: already gone"
fi

# 4. Rules (targets first: a rule with targets cannot be deleted), then the bus
if aws events describe-event-bus --name "$BUS" > /dev/null 2>&1; then
  for c in $CONSUMERS; do
    if aws events describe-rule --name "kl-$c-orders" --event-bus-name "$BUS" > /dev/null 2>&1; then
      IDS=$(aws events list-targets-by-rule --rule "kl-$c-orders" --event-bus-name "$BUS" --query 'Targets[].Id' --output text)
      if [ -n "$IDS" ] && [ "$IDS" != None ]; then
        # shellcheck disable=SC2086  # one argument per target ID
        aws events remove-targets --rule "kl-$c-orders" --event-bus-name "$BUS" --ids $IDS > /dev/null
      fi
      aws events delete-rule --name "kl-$c-orders" --event-bus-name "$BUS"
      echo "deleted rule kl-$c-orders"
    fi
  done
  aws events delete-event-bus --name "$BUS"
  echo "deleted bus $BUS"
else
  echo "bus $BUS: already gone"
fi

# 5. The queues
for c in $CONSUMERS; do
  for q in "kl-$c-q" "kl-$c-dlq"; do
    URL=$(queue_url "$q")
    if [ "$URL" != None ]; then
      LEFT=$(aws sqs get-queue-attributes --queue-url "$URL" --attribute-names ApproximateNumberOfMessages \
        --query Attributes.ApproximateNumberOfMessages --output text)
      aws sqs delete-queue --queue-url "$URL"
      echo "deleted queue $q (it held about $LEFT message(s))"
    else
      echo "queue $q: already gone"
    fi
  done
done

# 6. The table, or only this lab's items in a table that an earlier lab created
if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  TABLE_ARN=$(aws dynamodb describe-table --table-name "$TABLE" --query Table.TableArn --output text)
  LAB_TAG=$(aws dynamodb list-tags-of-resource --resource-arn "$TABLE_ARN" --query "Tags[?Key=='lab'].Value | [0]" --output text)
  if [ "$LAB_TAG" = m09 ]; then
    aws dynamodb delete-table --table-name "$TABLE" > /dev/null
    aws dynamodb wait table-not-exists --table-name "$TABLE"
    echo "deleted table $TABLE (this lab created it)"
  else
    aws dynamodb scan --table-name "$TABLE" --projection-expression 'PK, SK' --output json \
      --filter-expression 'begins_with(PK, :inv) OR begins_with(PK, :sms) OR begins_with(SK, :day)' \
      --expression-attribute-values '{":inv":{"S":"IDEMPOTENCY#kl-inventory#"},":sms":{"S":"IDEMPOTENCY#kl-notifications#"},":day":{"S":"SALESDAY#"}}' \
      | jq -c '.Items[]' > "$WORK/lab-items.jsonl"
    while IFS= read -r key; do
      aws dynamodb delete-item --table-name "$TABLE" --key "$key"
    done < "$WORK/lab-items.jsonl"
    echo "table $TABLE belongs to lab ${LAB_TAG:-?}: kept it, deleted the $(grep -c . "$WORK/lab-items.jsonl" || true) item(s) this lab wrote"
  fi
else
  echo "table $TABLE: already gone"
fi

# 7. Scratch files
rm -rf "$WORK"
exec "$HERE/../tools/sweep.sh"
