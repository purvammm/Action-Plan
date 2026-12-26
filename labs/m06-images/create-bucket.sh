#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# create-bucket.sh: creates the bucket kl-product-images-$KL_SUFFIX for the Module 6 lab, or applies its settings
# again if it already exists: the lab tags, all four Block Public Access settings, Object Ownership
# BucketOwnerEnforced (ACLs disabled) and versioning. Default encryption stays SSE-S3, which every new bucket has.
# Run it first in your account: after versioning is enabled for the first time, S3 can take up to 15 minutes to
# apply it everywhere, and AWS recommends waiting that long before the first PUT or DELETE. setup-pipeline.sh
# calls it again; that changes nothing.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"

if aws s3api head-bucket --bucket "$BUCKET" > /dev/null 2>&1; then
  echo "bucket $BUCKET: already exists in this account; applying its settings again"
else
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$REGION" > /dev/null
  echo "created bucket $BUCKET in $REGION"
fi
aws s3api put-bucket-tagging --bucket "$BUCKET" --tagging \
  "TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m06},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}]"
echo "tags: project=kiranaloop lab=m06 owner=purvam expires=$EXPIRES"

# New buckets already have all four settings on; setting them here makes the intent explicit and repairs drift.
aws s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api get-public-access-block --bucket "$BUCKET" --output json \
  | jq -r '.PublicAccessBlockConfiguration | "Block Public Access: " + (to_entries | map("\(.key)=\(.value)") | join(" "))'
aws s3api put-bucket-ownership-controls --bucket "$BUCKET" --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'
echo "Object Ownership: $(aws s3api get-bucket-ownership-controls --bucket "$BUCKET" \
  --query 'OwnershipControls.Rules[0].ObjectOwnership' --output text) (ACLs disabled)"

if [ "$(aws s3api get-bucket-versioning --bucket "$BUCKET" --query Status --output text)" = "Enabled" ]; then
  echo "versioning: Enabled"
else
  aws s3api put-bucket-versioning --bucket "$BUCKET" --versioning-configuration Status=Enabled
  echo "versioning: Enabled now; in your account, allow up to 15 minutes before the first uploads"
fi
aws s3api get-bucket-encryption --bucket "$BUCKET" --output json | jq -r '.ServerSideEncryptionConfiguration.Rules[0]
  | "default encryption: \(.ApplyServerSideEncryptionByDefault.SSEAlgorithm); blocked types: \((.BlockedEncryptionTypes.EncryptionType // ["none"]) | join(", "))"'
