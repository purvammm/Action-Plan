#!/usr/bin/env bash
# cleanup-partner.sh: run with ACCOUNT B's credentials to delete the partner bucket, then sweep account B.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
BUCKET="kl-partner-$(aws sts get-caller-identity --query Account --output text)"
if aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3 rm "s3://$BUCKET" --recursive --quiet && aws s3api delete-bucket --bucket "$BUCKET" && echo "deleted $BUCKET"
else echo "$BUCKET: already gone"; fi
rm -f "$HERE/PR-ATTA-5KG.json"
exec "$HERE/../../tools/sweep.sh"
