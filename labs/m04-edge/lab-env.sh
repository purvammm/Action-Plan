# shellcheck shell=bash
# shellcheck disable=SC2034  # the variables set here are for the shell that sources this file
# lab-env.sh: source it (source ./lab-env.sh) to find this lab's resources by name and set, in your shell:
#   DOMAIN, DIST_ID, DIST_ARN   the distribution with the comment "kl-storefront (lab m04)"
#   BUCKET, BUCKET_URL          the storefront bucket and the direct (non-CloudFront) URL of its page
#   ALB_DNS                     the DNS name of kl-alb
#   ACL_ID, ACL_ARN             the web ACL kl-edge-acl (CLOUDFRONT scope, us-east-1)
# A name that does not exist yet reads "None". It only reads; it never creates or changes anything.
# verify.sh and cleanup.sh use the same names.
LAB_COMMENT='kl-storefront (lab m04)'
LAB_REGION="${AWS_REGION:-ap-south-1}"
# AWS Emulator (and some company proxies) use their own certificate authority: let curl trust the same bundle as the CLI.
if [ -n "${AWS_CA_BUNDLE:-}" ]; then export CURL_CA_BUNDLE="$AWS_CA_BUNDLE"; fi
BUCKET=$(aws s3api list-buckets --query "Buckets[?starts_with(Name, 'kl-storefront-')].Name | [0]" --output text)
if [ -n "${AWS_ENDPOINT_URL:-}" ]; then
  BUCKET_URL="$AWS_ENDPOINT_URL/$BUCKET/index.html"                 # AWS Emulator serves S3 on its own address
else
  BUCKET_URL="https://$BUCKET.s3.$LAB_REGION.amazonaws.com/index.html"
fi
ALB_DNS=$(aws elbv2 describe-load-balancers --region "$LAB_REGION" \
  --query "LoadBalancers[?LoadBalancerName=='kl-alb'].DNSName | [0]" --output text)
read -r DIST_ID DOMAIN DIST_ARN <<<"$(aws cloudfront list-distributions \
  --query "DistributionList.Items[?Comment=='$LAB_COMMENT'] | [0].[Id,DomainName,ARN]" --output text)"
read -r ACL_ID ACL_ARN <<<"$(aws wafv2 list-web-acls --scope CLOUDFRONT --region us-east-1 \
  --query "WebACLs[?Name=='kl-edge-acl'] | [0].[Id,ARN]" --output text)"
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  printf 'distribution %s  https://%s/\nbucket       %s\nkl-alb       %s\nkl-edge-acl  %s\n' \
    "$DIST_ID" "${DOMAIN:-}" "$BUCKET" "$ALB_DNS" "$ACL_ID"
fi
