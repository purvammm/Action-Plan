#!/usr/bin/env bash
# cleanup.sh: removes the Module 1 rehearsal resources and keeps the guardrails
# (budgets, anomaly alerts, the kl-budget-alerts topic, kl-trail and its bucket). Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

BUCKET="kl-m01-rehearsal-$ACCOUNT_ID"
if aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3 rm "s3://$BUCKET" --recursive --quiet
  aws s3api delete-bucket --bucket "$BUCKET"
  echo "deleted bucket $BUCKET"
else
  echo "bucket $BUCKET: already gone"
fi
QUEUE_URL=$(aws sqs get-queue-url --queue-name kl-m01-rehearsal --query QueueUrl --output text 2>/dev/null || true)
if [ -n "$QUEUE_URL" ]; then aws sqs delete-queue --queue-url "$QUEUE_URL"; echo "deleted queue kl-m01-rehearsal"
else echo "queue kl-m01-rehearsal: already gone"; fi

exec "$HERE/../tools/sweep.sh"
