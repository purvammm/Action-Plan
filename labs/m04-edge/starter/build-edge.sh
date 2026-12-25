#!/usr/bin/env bash
# build-edge.sh (starter): the by-hand part of the Module 4 lab, with four EXERCISE gaps to fill in.
# The script stops with a message for any exercise that is not done yet, before it creates anything.
#
# In front of what base-cdk deployed (the private bucket kl-storefront-<suffix> and kl-alb) it builds:
#   1. the origin access control kl-storefront-oac, so that CloudFront signs its requests to S3 (SigV4);
#   2. the web ACL kl-edge-acl with the rules in edge-acl-rules.json, in the CLOUDFRONT scope, which
#      always lives in us-east-1 whatever Region the origins are in;
#   3. the distribution in dist-config.json: the default *.cloudfront.net certificate, the bucket as the
#      default origin, /api/* to kl-alb with the X-KL-Origin-Verify header, kl-edge-acl attached;
#   4. the bucket policy in bucket-policy.json: only this distribution may read objects, and only over TLS.
# Safe to run again: it reuses the origin access control and the distribution, and re-applies the web ACL
# rules and the bucket policy from the JSON files.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"            # solution/ or starter/: the JSON files sit next to this script
WORK="$(cd "$HERE/.." && pwd)/work"
mkdir -p "$WORK"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
COMMENT='kl-storefront (lab m04)'               # lab-env.sh, verify.sh and cleanup.sh find the distribution by it
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m04 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
WAF=(--scope CLOUDFRONT --region us-east-1)
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
need() { jq -e "$2" "$HERE/$1" >/dev/null || stop "$1: $3"; }

say "0. Check the JSON files and find what base-cdk deployed"
# EXERCISE 2: bucket-policy.json only denies requests without TLS. Add the statement that lets CloudFront read:
#   Allow, principal service cloudfront.amazonaws.com, action s3:GetObject on arn:aws:s3:::BUCKET/*, with the
#   condition StringEquals AWS:SourceArn DISTRIBUTION_ARN (this script replaces both placeholders).
# EXERCISE 3: dist-config.json sends every path to the bucket. Add a cache behaviour for /api/* to the origin
#   alb-api: viewer protocol policy https-only, the managed CachingDisabled cache policy and the managed
#   AllViewerExceptHostHeader origin request policy (lesson 4.3 has both IDs), all seven HTTP methods allowed
#   and GET and HEAD cached.
# EXERCISE 4: edge-acl-rules.json has no rules. Write one rule, kl-rate-per-ip: a rate-based statement that
#   counts per IP address, limit 100 requests in a 60-second evaluation window, action Block with a custom
#   response code 429, and sampled requests and CloudWatch metrics on with the metric name kl-rate-per-ip.
need bucket-policy.json '.Statement | any(.Effect == "Allow" and .Principal.Service == "cloudfront.amazonaws.com")' \
  "EXERCISE 2 is not done: no statement lets cloudfront.amazonaws.com read objects."
need dist-config.json '[.CacheBehaviors.Items[]? | select(.PathPattern == "/api/*" and .TargetOriginId == "alb-api")] | length == 1' \
  "EXERCISE 3 is not done: no /api/* cache behaviour for the origin alb-api."
need edge-acl-rules.json 'any(.[]; .Statement.RateBasedStatement != null)' \
  "EXERCISE 4 is not done: no rate-based rule."
BUCKET=$(aws s3api list-buckets --query "Buckets[?starts_with(Name, 'kl-storefront-')].Name | [0]" --output text)
read -r LB_ARN ALB_DNS <<<"$(aws elbv2 describe-load-balancers \
  --query "LoadBalancers[?LoadBalancerName=='kl-alb'] | [0].[LoadBalancerArn,DNSName]" --output text)"
if [ "$BUCKET" = "None" ] || [ "$LB_ARN" = "None" ]; then
  stop "the base is missing: deploy base-cdk first (in AWS Emulator, run ./base-emulator.sh)."
fi
LISTENER=$(aws elbv2 describe-listeners --load-balancer-arn "$LB_ARN" --query 'Listeners[?Port==`80`].ListenerArn | [0]' --output text)
ORIGIN_VALUE=$(aws elbv2 describe-rules --listener-arn "$LISTENER" --output text --query \
  "Rules[].Conditions[] | [?Field=='http-header' && HttpHeaderConfig.HttpHeaderName=='X-KL-Origin-Verify'].HttpHeaderConfig.Values[] | [0]")
[ "$ORIGIN_VALUE" != "None" ] || stop "kl-alb has no listener rule that checks X-KL-Origin-Verify: deploy base-cdk again."
echo "bucket $BUCKET; load balancer $ALB_DNS; the X-KL-Origin-Verify value comes from its listener rule"

say "1. Origin access control kl-storefront-oac (origin access controls take no tags)"
OAC_ID=$(aws cloudfront list-origin-access-controls \
  --query "OriginAccessControlList.Items[?Name=='kl-storefront-oac'].Id | [0]" --output text)
if [ "$OAC_ID" = "None" ]; then
  # EXERCISE 1: create the origin access control kl-storefront-oac for an S3 origin, with signing protocol sigv4
  # and signing behaviour always (aws cloudfront create-origin-access-control), and put its Id in OAC_ID.
  # Without it CloudFront sends unsigned requests, and the private bucket refuses every one of them.
  OAC_ID=""
else echo "reusing $OAC_ID"; fi
[ -n "$OAC_ID" ] && [ "$OAC_ID" != "None" ] || stop "EXERCISE 1 is not done: there is no origin access control."

say "2. Web ACL kl-edge-acl in the CLOUDFRONT scope (us-east-1)"
VIS=SampledRequestsEnabled=true,CloudWatchMetricsEnabled=true,MetricName=kl-edge-acl
read -r ACL_ID ACL_ARN <<<"$(aws wafv2 list-web-acls "${WAF[@]}" --query "WebACLs[?Name=='kl-edge-acl'] | [0].[Id,ARN]" --output text)"
if [ "$ACL_ID" = "None" ]; then
  ACL_ARN=$(aws wafv2 create-web-acl --name kl-edge-acl "${WAF[@]}" --default-action Allow={} \
    --rules "file://$HERE/edge-acl-rules.json" --visibility-config "$VIS" --tags "${TAGS[@]}" --query Summary.ARN --output text)
  ACL_ID=${ACL_ARN##*/}
  echo "created $ACL_ARN"
else
  LOCK=$(aws wafv2 get-web-acl --name kl-edge-acl "${WAF[@]}" --id "$ACL_ID" --query LockToken --output text)
  aws wafv2 update-web-acl --name kl-edge-acl "${WAF[@]}" --id "$ACL_ID" --lock-token "$LOCK" --default-action Allow={} \
    --rules "file://$HERE/edge-acl-rules.json" --visibility-config "$VIS" >/dev/null
  echo "reusing $ACL_ARN (rules applied again from edge-acl-rules.json)"
fi
aws wafv2 get-web-acl --name kl-edge-acl "${WAF[@]}" --id "$ACL_ID" --output text --query \
  'WebACL.Rules[].[Name, Statement.RateBasedStatement.AggregateKeyType, Statement.RateBasedStatement.Limit, Statement.RateBasedStatement.EvaluationWindowSec, keys(Action || OverrideAction)[0]]'

say "3. Distribution: the bucket by default, /api/* to kl-alb, the default certificate, kl-edge-acl"
DIST_ID=$(aws cloudfront list-distributions --query "DistributionList.Items[?Comment=='$COMMENT'].Id | [0]" --output text)
if [ "$DIST_ID" = "None" ]; then
  sed -e "s|CALLER_REFERENCE|kl-storefront-$(date +%s)|" -e "s|BUCKET_DOMAIN|$BUCKET.s3.$REGION.amazonaws.com|" \
      -e "s|OAC_ID|$OAC_ID|" -e "s|ALB_DNS|$ALB_DNS|" -e "s|ORIGIN_VALUE|$ORIGIN_VALUE|" -e "s|WEB_ACL_ARN|$ACL_ARN|" \
      "$HERE/dist-config.json" > "$WORK/dist-config.json"
  jq --arg c "$COMMENT" --arg e "$EXPIRES" '{DistributionConfig: (.Comment = $c), Tags: {Items: [
      {Key: "project", Value: "kiranaloop"}, {Key: "lab", Value: "m04"}, {Key: "owner", Value: "purvam"}, {Key: "expires", Value: $e}]}}' \
    "$WORK/dist-config.json" > "$WORK/dist-with-tags.json"
  DIST_ID=$(aws cloudfront create-distribution-with-tags --distribution-config-with-tags "file://$WORK/dist-with-tags.json" \
    --query Distribution.Id --output text)
  echo "created $DIST_ID"
else
  echo "reusing $DIST_ID (this script does not change an existing distribution)"
fi
read -r DOMAIN DIST_ARN <<<"$(aws cloudfront get-distribution --id "$DIST_ID" --query 'Distribution.[DomainName,ARN]' --output text)"
aws cloudfront get-distribution-config --id "$DIST_ID" --output text --query \
  'DistributionConfig.[join(`, `, Origins.Items[].Id), join(`, `, CacheBehaviors.Items[].PathPattern || `[]`), PriceClass]'

say "4. Bucket policy: CloudFront may read objects only for this distribution, and never without TLS"
sed -e "s|BUCKET|$BUCKET|g" -e "s|DISTRIBUTION_ARN|$DIST_ARN|g" "$HERE/bucket-policy.json" > "$WORK/bucket-policy.json"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "file://$WORK/bucket-policy.json"
jq -r '.Statement[] | "\(.Sid): \(.Effect) \(.Action)"' "$WORK/bucket-policy.json"

say "5. Wait until the distribution is deployed to the edge locations (usually a few minutes)"
aws cloudfront wait distribution-deployed --id "$DIST_ID"
echo "Deployed. Storefront: https://$DOMAIN/   API: https://$DOMAIN/api/catalogue?city=pune"
