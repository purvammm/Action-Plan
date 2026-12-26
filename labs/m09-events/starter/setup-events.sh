#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# setup-events.sh (starter): the KiranaLoop OrderPlaced fan-out of the Module 9 lab, with three EXERCISE gaps in the
# JSON files next to it (EXERCISE 4 and 5 are in the Java consumers under src/, EXERCISE 6 in replay-one.sh). It
# checks the files first and stops with a message, before it creates anything, while an exercise is not done.
# When they are done it creates, in this order:
#   0. the table kl-orders, only if it does not exist yet (PK and SK, on-demand, TTL on expiresAt)
#   1. per consumer (inventory, notifications, analytics): the dead-letter queue kl-<c>-dlq (14 days), then the
#      queue kl-<c>-q (visibility timeout 10 s, long polling 20 s, 4 days, SSE-SQS, the redrive policy of EXERCISE 1)
#   2. the bus kl-orders-bus (a Custom Event Bus - Classic)
#   3. per consumer: the rule kl-<c>-orders with its pattern from rules.json, the queue policy of EXERCISE 2, then
#      the rule's one target, the queue
#   4. the archive kl-orders-archive of EXERCISE 3
#   5. the analytics landing zone: the bucket kl-analytics-$KL_SUFFIX (private, 30-day expiry), the role
#      kl-firehose-delivery and the Firehose stream kl-orders-raw (GZIP JSON lines under raw/, 1 MiB or 60 s)
# Every resource gets the tags project, lab=m09, owner and expires (EXPIRES, default in two days); archives cannot
# be tagged. Safe to run again: it creates what is missing and writes every setting again.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
EXPIRES="${EXPIRES:-$EXPIRES_DEFAULT}"
SQS_TAGS="project=kiranaloop,lab=m09,owner=purvam,expires=$EXPIRES"
# shellcheck disable=SC2054  # each array element is one Key=...,Value=... tag in the CLI shorthand
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m09 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
stop() { echo "$1" >&2; exit 1; }
need() { jq -e "$2" "$HERE/$1" > /dev/null 2>&1 || stop "$1: $3"; }
for f in redrive-policy.json queue-policy.json archive.json rules.json; do
  jq empty "$HERE/$f" 2>/dev/null || stop "$f is not valid JSON (jq empty $f shows where)."
done
# EXERCISE 1: redrive-policy.json is empty, so a message that always fails would be received again and again for
#   the 4 days the queue keeps it and then vanish, with nobody told. Write the redrive policy that every queue gets:
#   deadLetterTargetArn DLQ_ARN (the script fills in each queue's own kl-<c>-dlq) and maxReceiveCount 3, so that a
#   message is parked after three receives without a delete (lesson 9.1).
# EXERCISE 2: queue-policy.json lets events.amazonaws.com send to the queue for any rule, on any bus, in any account.
#   Add a Condition that pins it to the consumer's own rule: ArnEquals with aws:SourceArn RULE_ARN (the confused-
#   deputy protection of lessons 2.3 and 9.2). Remember the other half: with no queue policy at all, PutEvents
#   succeeds and the queue receives nothing.
# EXERCISE 3: archive.json has only a description. Add the EventPattern that keeps every event whose source is
#   kl.orders, and RetentionDays 30. The classic bus stores no events of its own: without an archive there is
#   nothing to replay (lesson 9.2).
need redrive-policy.json '.deadLetterTargetArn == "DLQ_ARN" and .maxReceiveCount == 3' \
  "EXERCISE 1 is not done: no redrive policy to DLQ_ARN with maxReceiveCount 3."
need queue-policy.json 'any(.Statement[]; .Effect == "Allow" and .Principal.Service == "events.amazonaws.com"
    and .Action == "sqs:SendMessage" and ((.Condition.ArnEquals["aws:SourceArn"] // .Condition.ArnLike["aws:SourceArn"]) == "RULE_ARN"))' \
  "EXERCISE 2 is not done: the queue policy is not pinned to the consumer's rule (aws:SourceArn RULE_ARN)."
need archive.json '.EventPattern.source == ["kl.orders"] and .RetentionDays == 30' \
  "EXERCISE 3 is not done: the archive needs EventPattern {\"source\": [\"kl.orders\"]} and RetentionDays 30."
need rules.json '[.inventory, .notifications, .analytics] | all(type == "object")' "rules.json needs a pattern per consumer."
# The JSON files name QUEUE_ARN, RULE_ARN and DLQ_ARN; fill them in for one consumer in this account.
render() { sed -e "s|QUEUE_ARN|$2|g" -e "s|RULE_ARN|$3|g" -e "s|DLQ_ARN|$4|g" "$HERE/$1"; }

# 0. The table for the consumers' idempotency records
if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  echo "table $TABLE: already exists (an earlier lab's?); this lab only adds items, and cleanup.sh removes only those"
else
  aws dynamodb create-table --table-name "$TABLE" --billing-mode PAY_PER_REQUEST \
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE --tags "${TAGS[@]}" > /dev/null
  aws dynamodb wait table-exists --table-name "$TABLE"
  aws dynamodb update-time-to-live --table-name "$TABLE" \
    --time-to-live-specification Enabled=true,AttributeName=expiresAt > /dev/null
  echo "created table $TABLE: on-demand, TTL on expiresAt"
fi

# 1. Dead-letter queues first, because each queue's redrive policy names its DLQ
ensure_queue() {   # ensure_queue <name> <attributes file>
  local url
  url=$(queue_url "$1")
  if [ "$url" = "None" ]; then
    aws sqs create-queue --queue-name "$1" --tags "$SQS_TAGS" --attributes "file://$2" > /dev/null
    echo "created queue $1"
  else
    aws sqs set-queue-attributes --queue-url "$url" --attributes "file://$2"
    aws sqs tag-queue --queue-url "$url" --tags "$SQS_TAGS"
    echo "queue $1: already exists, settings written again"
  fi
}
jq -n '{MessageRetentionPeriod: "1209600", SqsManagedSseEnabled: "true"}' > "$WORK/dlq-attributes.json"
for c in $CONSUMERS; do
  ensure_queue "kl-$c-dlq" "$WORK/dlq-attributes.json"
  render redrive-policy.json "" "" "$(queue_arn "kl-$c-dlq")" > "$WORK/redrive-$c.json"
  jq -n --rawfile r "$WORK/redrive-$c.json" '{VisibilityTimeout: "10", ReceiveMessageWaitTimeSeconds: "20",
    MessageRetentionPeriod: "345600", SqsManagedSseEnabled: "true", RedrivePolicy: ($r | fromjson | tojson)}' > "$WORK/queue-$c.json"
  ensure_queue "kl-$c-q" "$WORK/queue-$c.json"
done

# 2. The bus
if aws events describe-event-bus --name "$BUS" > /dev/null 2>&1; then
  echo "bus $BUS: already exists"
else
  aws events create-event-bus --name "$BUS" --tags "${TAGS[@]}" > /dev/null
  echo "created bus $BUS"
fi
aws events tag-resource --resource-arn "$BUS_ARN" --tags "${TAGS[@]}"

# 3. One rule per consumer; the queue policy admits only that rule; then the target
for c in $CONSUMERS; do
  PATTERN=$(jq -c --arg c "$c" '.[$c]' "$HERE/rules.json")
  RULE=$(aws events put-rule --name "kl-$c-orders" --event-bus-name "$BUS" --event-pattern "$PATTERN" \
    --state ENABLED --query RuleArn --output text)
  aws events tag-resource --resource-arn "$RULE" --tags "${TAGS[@]}"
  render queue-policy.json "$(queue_arn "kl-$c-q")" "$RULE" "" > "$WORK/queue-policy-$c.json"
  aws sqs set-queue-attributes --queue-url "$(queue_url "kl-$c-q")" \
    --attributes "$(jq -n --rawfile p "$WORK/queue-policy-$c.json" '{Policy: ($p | fromjson | tojson)}')"
  FAILED=$(aws events put-targets --event-bus-name "$BUS" --rule "kl-$c-orders" \
    --targets "Id=kl-$c-q,Arn=$(queue_arn "kl-$c-q")" --query FailedEntryCount --output text)
  [ "$FAILED" = "0" ] || stop "put-targets failed for kl-$c-orders"
  echo "rule kl-$c-orders: $PATTERN -> kl-$c-q (its queue policy admits this rule only)"
done

# 4. The archive: without it there is nothing to replay
ARCHIVE_PATTERN=$(jq -c '.EventPattern' "$HERE/archive.json")
DAYS=$(jq -r '.RetentionDays' "$HERE/archive.json")
DESCRIPTION=$(jq -r '.Description // "kl-orders-bus archive"' "$HERE/archive.json")
if aws events describe-archive --archive-name "$ARCHIVE" > /dev/null 2>&1; then
  aws events update-archive --archive-name "$ARCHIVE" --event-pattern "$ARCHIVE_PATTERN" --retention-days "$DAYS" \
    --description "$DESCRIPTION" > /dev/null
  echo "archive $ARCHIVE: already exists, pattern and retention written again"
else
  aws events create-archive --archive-name "$ARCHIVE" --event-source-arn "$BUS_ARN" --event-pattern "$ARCHIVE_PATTERN" \
    --retention-days "$DAYS" --description "$DESCRIPTION" > /dev/null
  echo "created archive $ARCHIVE: $ARCHIVE_PATTERN for $DAYS days"
fi

# 5. Analytics: a private bucket, the role Firehose writes with, and the stream
if aws s3api head-bucket --bucket "$BUCKET" > /dev/null 2>&1; then
  echo "bucket $BUCKET: already exists in this account"
else
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$REGION" > /dev/null
  echo "created bucket $BUCKET"
fi
aws s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-tagging --bucket "$BUCKET" --tagging \
  "TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m09},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}]"
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration \
  '{"Rules":[{"ID":"lab-data-30-days","Status":"Enabled","Filter":{},"Expiration":{"Days":30}}]}' > /dev/null
if aws iam get-role --role-name "$ROLE" > /dev/null 2>&1; then
  echo "role $ROLE: already exists"
else
  aws iam create-role --role-name "$ROLE" --tags "${TAGS[@]}" --assume-role-policy-document \
    '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"firehose.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > /dev/null
  echo "created role $ROLE (trusted by firehose.amazonaws.com)"
fi
aws iam put-role-policy --role-name "$ROLE" --policy-name write-analytics-bucket --policy-document \
  "$(jq -nc --arg b "arn:aws:s3:::$BUCKET" '{Version: "2012-10-17", Statement: [{Effect: "Allow",
    Action: ["s3:AbortMultipartUpload", "s3:GetBucketLocation", "s3:GetObject", "s3:ListBucket",
             "s3:ListBucketMultipartUploads", "s3:PutObject"], Resource: [$b, ($b + "/*")]}]}')"
if aws firehose describe-delivery-stream --delivery-stream-name "$STREAM" > /dev/null 2>&1; then
  echo "stream $STREAM: already exists"
else
  CONFIG=$(jq -nc --arg role "arn:aws:iam::$ACCOUNT:role/$ROLE" --arg b "arn:aws:s3:::$BUCKET" '{RoleARN: $role,
    BucketARN: $b, Prefix: "raw/", ErrorOutputPrefix: "errors/!{firehose:error-output-type}/", CompressionFormat: "GZIP",
    BufferingHints: {SizeInMBs: 1, IntervalInSeconds: 60}}')
  # A new role can take a few seconds before Firehose may assume it: retry that refusal for up to a minute
  for attempt in $(seq 1 12); do
    if OUT=$(aws firehose create-delivery-stream --delivery-stream-name "$STREAM" --delivery-stream-type DirectPut \
        --extended-s3-destination-configuration "$CONFIG" --tags "${TAGS[@]}" 2>&1); then break; fi
    if [ "$attempt" = 12 ] || ! grep -qi 'assume\|role' <<<"$OUT"; then stop "$OUT"; fi
    sleep 5
  done
  echo "created stream $STREAM"
fi
for _ in $(seq 1 90); do
  STATUS=$(aws firehose describe-delivery-stream --delivery-stream-name "$STREAM" \
    --query DeliveryStreamDescription.DeliveryStreamStatus --output text)
  [ "$STATUS" = ACTIVE ] && break
  sleep 2
done
[ "$STATUS" = ACTIVE ] || stop "stream $STREAM is $STATUS, not ACTIVE, after three minutes"
echo "stream $STREAM: ACTIVE, GZIP JSON lines to s3://$BUCKET/raw/ when 1 MiB or 60 s is reached"
echo "events pipeline ready: $BUS -> kl-inventory-q, kl-notifications-q, kl-analytics-q -> $STREAM; archive $ARCHIVE"
