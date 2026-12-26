#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# setup-pipeline.sh: builds the KiranaLoop product-image pipeline of the Module 6 lab with the AWS CLI.
#   1. the bucket kl-product-images-$KL_SUFFIX (../create-bucket.sh): tags, Block Public Access, ACLs disabled,
#      versioning
#   2. its bucket policy (bucket-policy.json: no plain HTTP, no upload signature older than 15 minutes) and its
#      lifecycle rules (lifecycle.json)
#   3. the queues kl-image-events-dlq and kl-image-events-q: long polling, a dead-letter queue after 5 receives,
#      SSE-SQS, and the queue policy in queue-policy.json that lets this bucket, and only this bucket, send to it
#   4. the event notification in notification.json: every new original.jpg under stores/ goes to kl-image-events-q
# Every call writes the whole setting, so it is safe to run again after you change a file.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"
export EXPIRES
TAGS="project=kiranaloop,lab=m06,owner=purvam,expires=$EXPIRES"
# The JSON files name BUCKET_NAME, QUEUE_ARN and ACCOUNT_ID; fill them in for this account.
render() { sed -e "s|BUCKET_NAME|$BUCKET|g" -e "s|QUEUE_ARN|$QUEUE_ARN|g" -e "s|ACCOUNT_ID|$ACCOUNT|g" "$HERE/$1"; }

# 1. The bucket
"$LAB/create-bucket.sh"

# 2. Bucket policy and lifecycle rules
render bucket-policy.json > "$WORK/bucket-policy.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$WORK/bucket-policy.json"
echo "bucket policy: $(jq -r '[.Statement[].Sid] | join(", ")' "$WORK/bucket-policy.json")"
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" --lifecycle-configuration "file://$HERE/lifecycle.json" > /dev/null
echo "lifecycle rules: $(aws s3api get-bucket-lifecycle-configuration --bucket "$BUCKET" --output json \
  | jq -r '[.Rules[] | "\(.ID) (\(.Status))"] | join(", ")')"

# 3. The dead-letter queue first, because the main queue's redrive policy names it
if [ "$DLQ_URL" = "None" ]; then
  DLQ_URL=$(aws sqs create-queue --queue-name "$DLQ" --tags "$TAGS" --query QueueUrl --output text)
  echo "created queue $DLQ"
fi
aws sqs tag-queue --queue-url "$DLQ_URL" --tags "$TAGS"
aws sqs set-queue-attributes --queue-url "$DLQ_URL" --attributes MessageRetentionPeriod=1209600,SqsManagedSseEnabled=true
if [ "$QUEUE_URL" = "None" ]; then
  QUEUE_URL=$(aws sqs create-queue --queue-name "$QUEUE" --tags "$TAGS" --query QueueUrl --output text)
  echo "created queue $QUEUE"
fi
aws sqs tag-queue --queue-url "$QUEUE_URL" --tags "$TAGS"
render queue-policy.json > "$WORK/queue-policy.json"
jq -n --rawfile policy "$WORK/queue-policy.json" --arg dlq "$DLQ_ARN" '{
  VisibilityTimeout: "60", ReceiveMessageWaitTimeSeconds: "20", MessageRetentionPeriod: "345600",
  SqsManagedSseEnabled: "true", RedrivePolicy: ({deadLetterTargetArn: $dlq, maxReceiveCount: 5} | tostring),
  Policy: $policy}' > "$WORK/queue-attributes.json"
aws sqs set-queue-attributes --queue-url "$QUEUE_URL" --attributes "file://$WORK/queue-attributes.json"
aws sqs get-queue-attributes --queue-url "$QUEUE_URL" --attribute-names All --output json | jq -r '.Attributes
  | "queue \(.QueueArn | split(":") | last): visibility \(.VisibilityTimeout) s, long polling \(.ReceiveMessageWaitTimeSeconds) s, "
  + "kept \(.MessageRetentionPeriod | tonumber / 86400) days, SSE-SQS \(.SqsManagedSseEnabled), "
  + "dead-letter queue \(.RedrivePolicy | fromjson | "\(.deadLetterTargetArn | split(":") | last) after \(.maxReceiveCount) receives")"'

# 4. The event notification. S3 refuses it unless the queue policy lets S3 send, then sends an s3:TestEvent.
#    A queue policy can take up to 60 seconds to reach every SQS server, so a refusal is retried for a minute.
render notification.json > "$WORK/notification.json"
for attempt in 1 2 3 4 5 6 7; do
  if aws s3api put-bucket-notification-configuration --bucket "$BUCKET" \
      --notification-configuration "file://$WORK/notification.json" 2> "$WORK/notification.err"; then break; fi
  if [ "$attempt" = 7 ] || ! grep -q 'Unable to validate' "$WORK/notification.err"; then cat "$WORK/notification.err" >&2; exit 1; fi
  echo "S3 could not validate the queue yet (attempt $attempt); retrying in 10 s"
  sleep 10
done
aws s3api get-bucket-notification-configuration --bucket "$BUCKET" --output json | jq -r '.QueueConfigurations[]
  | "notification \(.Id): \(.Events | join(", ")) for keys "
  + ([.Filter.Key.FilterRules[] | "\(.Name | ascii_downcase) \(.Value)"] | join(" and ")) + " -> \(.QueueArn | split(":") | last)"'
echo "pipeline ready: sign an upload with ./kl-images.sh presign-put, then read the event with ./kl-images.sh events"
