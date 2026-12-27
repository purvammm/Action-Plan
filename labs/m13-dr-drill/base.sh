#!/usr/bin/env bash
# shellcheck disable=SC2016  # jq and JMESPath expressions in single quotes are literal on purpose
# base.sh: builds the primary side of KiranaLoop in Mumbai (ap-south-1) that the drill protects. It is what the
# Module 4 and Module 7 labs built, cut down to what a DR drill needs, and it is not this lab's topic:
#   1. the private storefront bucket kl-storefront-<suffix> (Block Public Access, tags) with the page,
#      catalogue.json and drill/heartbeat.json from site/;
#   2. the origin access control kl-storefront-oac and the distribution "kl-storefront (lab m13)": default
#      certificate, the bucket as its only origin (s3-mumbai), CachingOptimized for the pages and a /drill/*
#      behaviour with CachingDisabled, so that every probe request reaches an origin;
#   3. the bucket policy: only this distribution may read objects, and only over TLS;
#   4. the table kl-orders (on-demand, PK and SK, GSI1 to find an order by ID) with a store and three orders.
# It runs against AWS Emulator or your account. KL_SUFFIX picks the bucket suffix (default: a random one).
# Safe to run again: it reuses what exists.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
W="$DRILL_DIR/work"
say() { printf '== %s\n' "$*"; }

say "1. Storefront bucket in $REGION"
if [ "$BUCKET" = "None" ]; then
  SUFFIX="${KL_SUFFIX:-$(python3 -c 'import secrets; print(secrets.token_hex(3))')}"
  BUCKET="kl-storefront-$SUFFIX"
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint="$REGION" > /dev/null
  aws s3api put-public-access-block --bucket "$BUCKET" \
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-tagging --bucket "$BUCKET" --tagging "$TAGSET"
  echo "created $BUCKET (Block Public Access on). Keep the suffix for later sessions: export KL_SUFFIX=$SUFFIX"
else
  echo "reusing $BUCKET"
fi
aws s3 cp "$HERE/site/index.html" "s3://$BUCKET/index.html" --content-type text/html --cache-control max-age=300 --only-show-errors
aws s3 cp "$HERE/site/catalogue.json" "s3://$BUCKET/catalogue.json" --content-type application/json --cache-control max-age=300 --only-show-errors
printf '{"seq": 0, "writtenAt": "%s"}\n' "$(TZ=Asia/Kolkata date +%FT%T%:z)" > "$W/heartbeat.json"
aws s3api put-object --bucket "$BUCKET" --key drill/heartbeat.json --body "$W/heartbeat.json" --content-type application/json > /dev/null
aws s3api list-objects-v2 --bucket "$BUCKET" --query 'Contents[].[Key,Size]' --output text

say "2. Origin access control and distribution"
if [ "$OAC_ID" = "None" ]; then
  OAC_ID=$(aws cloudfront create-origin-access-control --origin-access-control-config \
    Name=kl-storefront-oac,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3 \
    --query OriginAccessControl.Id --output text)
  echo "created origin access control $OAC_ID"
else
  echo "reusing origin access control $OAC_ID"
fi
if [ "$DIST_ID" = "None" ]; then
  sed -e "s|CALLER_REFERENCE|kl-storefront-m13-$(date +%s)|" -e "s|BUCKET_DOMAIN|$BUCKET.s3.$REGION.amazonaws.com|" \
      -e "s|OAC_ID|$OAC_ID|" "$HERE/policies/storefront-distribution.json" > "$W/distribution.json"
  jq --arg e "$EXPIRES" '{DistributionConfig: ., Tags: {Items: [{Key: "project", Value: "kiranaloop"},
      {Key: "lab", Value: "m13"}, {Key: "owner", Value: "purvam"}, {Key: "expires", Value: $e}]}}' \
    "$W/distribution.json" > "$W/distribution-with-tags.json"
  DIST_ID=$(aws cloudfront create-distribution-with-tags --distribution-config-with-tags "file://$W/distribution-with-tags.json" \
    --query Distribution.Id --output text)
  echo "created distribution $DIST_ID"
else
  echo "reusing distribution $DIST_ID"
fi
read -r DOMAIN DIST_ARN <<<"$(aws cloudfront get-distribution --id "$DIST_ID" --query 'Distribution.[DomainName,ARN]' --output text)"

say "3. Bucket policy: only this distribution reads, only over TLS"
sed -e "s|BUCKET|$BUCKET|g" -e "s|DISTRIBUTION_ARN|$DIST_ARN|g" "$HERE/policies/storefront-bucket-policy.json" > "$W/bucket-policy.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$W/bucket-policy.json"
jq -r '.Statement[] | "\(.Sid): \(.Effect) \(.Action)"' "$W/bucket-policy.json"

say "4. Table $TABLE in $REGION"
if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  echo "reusing $TABLE"
else
  aws dynamodb create-table --table-name "$TABLE" --billing-mode PAY_PER_REQUEST \
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
      AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
    --global-secondary-indexes 'IndexName=GSI1,KeySchema=[{AttributeName=GSI1PK,KeyType=HASH},{AttributeName=GSI1SK,KeyType=RANGE}],Projection={ProjectionType=ALL}' \
    --tags "${TAGS[@]}" > /dev/null
  aws dynamodb wait table-exists --table-name "$TABLE"
  echo "created $TABLE"
fi
item() { aws dynamodb put-item --table-name "$TABLE" --item "$1"; }
item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"PROFILE"},"type":{"S":"store"},"name":{"S":"Shree Ganesh Kirana"},"city":{"S":"Pune"},"pin":{"S":"411038"}}'
for n in 187 188 189; do
  item "{\"PK\":{\"S\":\"STORE#ST-PUN-0042\"},\"SK\":{\"S\":\"ORDER#2026-12-23#ORD-2026-000$n\"},\"GSI1PK\":{\"S\":\"ORDER#ORD-2026-000$n\"},\"GSI1SK\":{\"S\":\"ORDER\"},\"type\":{\"S\":\"order\"},\"totalInr\":{\"N\":\"$((n * 10))\"}}"
done
aws dynamodb describe-table --table-name "$TABLE" --output text \
  --query 'Table.[TableName,TableStatus,BillingModeSummary.BillingMode,length(GlobalSecondaryIndexes),length(Replicas || `[]`)]'

say "5. Wait until the distribution is deployed (usually a few minutes in your account)"
aws cloudfront wait distribution-deployed --id "$DIST_ID"
STATUS=$(curl -s -o /dev/null -w '%{http_code}' "https://$DOMAIN/" || true)
echo "Deployed. https://$DOMAIN/ answers $STATUS; the bucket, the distribution and $TABLE live only in $REGION so far."
