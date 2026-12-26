#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# cleanup.sh: deletes everything the Module 6 lab created, newest first, then runs the sweep.
#   1. the event notification of kl-product-images-$KL_SUFFIX (an empty configuration)
#   2. the queues kl-image-events-q and kl-image-events-dlq, with any messages still in them
#   3. every object version, delete marker and incomplete multipart upload in the bucket, then the bucket.
#      `aws s3 rb --force` is not enough for a versioned bucket: it deletes current objects only, which adds delete
#      markers and leaves every version behind, so the bucket is never empty.
#   4. the scratch folder work/
# Finds everything by name, so it works without saved state. Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
EXISTS=0
if aws s3api head-bucket --bucket "$BUCKET" > /dev/null 2>&1; then EXISTS=1; fi

# 1. The event notification, so that nothing more is sent while the queues go
if [ "$EXISTS" = "1" ]; then
  aws s3api put-bucket-notification-configuration --bucket "$BUCKET" --notification-configuration '{}'
  echo "removed the event notification of $BUCKET"
fi

# 2. The queues
for url in "$QUEUE_URL" "$DLQ_URL"; do
  if [ "$url" != "None" ]; then
    LEFT=$(aws sqs get-queue-attributes --queue-url "$url" --attribute-names ApproximateNumberOfMessages \
      --query Attributes.ApproximateNumberOfMessages --output text)
    aws sqs delete-queue --queue-url "$url"
    echo "deleted queue ${url##*/} (it held about $LEFT message(s))"
  fi
done
if [ "$QUEUE_URL" = "None" ] && [ "$DLQ_URL" = "None" ]; then echo "queues $QUEUE and $DLQ: already gone"; fi

# 3. The bucket: all versions and delete markers in batches of up to 1,000, incomplete uploads, then the bucket
if [ "$EXISTS" = "1" ]; then
  total=0
  while true; do
    # --max-items 500 keeps versions plus delete markers under delete-objects' limit of 1,000 keys per call
    aws s3api list-object-versions --bucket "$BUCKET" --max-items 500 --output json \
      | jq '{Objects: ([(.Versions // [])[], (.DeleteMarkers // [])[]] | map({Key, VersionId})), Quiet: true}' > "$WORK/delete.json"
    n=$(jq '.Objects | length' "$WORK/delete.json")
    if [ "$n" = "0" ]; then break; fi
    ERRORS=$(aws s3api delete-objects --bucket "$BUCKET" --delete "file://$WORK/delete.json" --output json | jq -r '.Errors[]? | "\(.Key) \(.Code)"')
    if [ -n "$ERRORS" ]; then
      echo "S3 refused to delete some versions (Object Lock or a bucket policy?):" >&2
      echo "$ERRORS" >&2
      exit 1
    fi
    total=$((total + n))
  done
  echo "deleted $total object version(s) and delete marker(s) from $BUCKET"
  while IFS=$'\t' read -r key upload; do
    [ -z "$key" ] && continue
    aws s3api abort-multipart-upload --bucket "$BUCKET" --key "$key" --upload-id "$upload"
    echo "aborted the incomplete multipart upload of $key"
  done < <(aws s3api list-multipart-uploads --bucket "$BUCKET" --output json | jq -r '.Uploads[]? | [.Key, .UploadId] | @tsv')
  aws s3api delete-bucket --bucket "$BUCKET"
  echo "deleted bucket $BUCKET"
else
  echo "bucket $BUCKET: already gone"
fi

# 4. Scratch files: test photos and the JSON files rendered for this account
rm -rf "$WORK"
exec "$HERE/../tools/sweep.sh"
