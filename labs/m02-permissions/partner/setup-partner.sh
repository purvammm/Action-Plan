#!/usr/bin/env bash
# setup-partner.sh: run with ACCOUNT B's credentials. Creates the partner bucket that account A's
# kl-developer role may read, and prints the commands to test the cross-account read from account A.
#   ACCOUNT_A_ID=111122223333 AWS_PROFILE=kl-partner ./setup-partner.sh
#   WITH_POLICY=0 ...  creates the bucket without the bucket policy (to see the read fail first)
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
ACCOUNT_A_ID="${ACCOUNT_A_ID:?Set ACCOUNT_A_ID to your main account ID}"
ACCOUNT_B_ID=$(aws sts get-caller-identity --query Account --output text)
if [ "$ACCOUNT_A_ID" = "$ACCOUNT_B_ID" ]; then echo "These are account A's credentials: use account B's profile." >&2; exit 1; fi
BUCKET="kl-partner-$ACCOUNT_B_ID"
if ! aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$REGION" >/dev/null
fi
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-tagging --bucket "$BUCKET" --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m02},{Key=owner,Value=purvam}]'
printf '{"sku":"PR-ATTA-5KG","name":"Atta 5 kg","price_inr":265}\n' >"$HERE/PR-ATTA-5KG.json"
aws s3api put-object --bucket "$BUCKET" --key catalogue/PR-ATTA-5KG.json --body "$HERE/PR-ATTA-5KG.json" --query ETag --output text
if [ "${WITH_POLICY:-1}" = "1" ]; then
  aws s3api put-bucket-policy --bucket "$BUCKET" --policy "$(sed -e "s/ACCOUNT_A_ID/$ACCOUNT_A_ID/g" -e "s/BUCKET_NAME/$BUCKET/g" "$HERE/partner-bucket-policy.json")"
  echo "bucket policy in place: account A's kl-developer may read catalogue/*"
else
  aws s3api delete-bucket-policy --bucket "$BUCKET"
  echo "no bucket policy: the read from account A must fail"
fi
echo "From account A run: aws s3 cp s3://$BUCKET/catalogue/PR-ATTA-5KG.json - --profile kl-developer"
