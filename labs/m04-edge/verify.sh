#!/usr/bin/env bash
# verify.sh: checks the Module 4 edge. One PASS, FAIL or SKIP line per check; exits 1 on any FAIL.
#   SKIP_WAF_METRICS=1  skip the BlockedRequests check (for a run before the burst)
# If the rate-based rule is still blocking an address after the burst, it first waits (up to five minutes)
# for the rule to let it through again, because the curl checks would get 429 as well.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
WAF=(--scope CLOUDFRONT --region us-east-1)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
skip() { printf 'SKIP  %s\n' "$1"; }
info() { printf 'INFO  %s\n' "$1"; }
finish() { if [ "$fails" -eq 0 ]; then echo "All checks passed."; else echo "$fails check(s) failed."; exit 1; fi; }
code() { curl -s -o /dev/null -w '%{http_code}' "$@" || true; }
xcache() { curl -s -D - -o /dev/null "$1" | tr -d '\r' | awk 'tolower($1) == "x-cache:" { sub(/^[^:]*: */, ""); print }' || true; }

# The base and the distribution's configuration
if [ "$BUCKET" = "None" ] || [ "$ALB_DNS" = "None" ]; then
  fail "the base is missing: deploy base-cdk (in AWS Emulator, run ./base-emulator.sh)"; finish
fi
pass "base: bucket $BUCKET and load balancer kl-alb"
if [ "$DIST_ID" = "None" ]; then fail "no distribution with the comment \"$LAB_COMMENT\" (run your build-edge.sh)"; finish; fi
CFG=$(aws cloudfront get-distribution --id "$DIST_ID" --output json)
c() { jq -r "$1" <<<"$CFG"; }
[ "$(c .Distribution.Status)" = "Deployed" ] && [ "$(c .Distribution.DistributionConfig.Enabled)" = "true" ] \
  && pass "distribution $DIST_ID is enabled and deployed: https://$DOMAIN/" \
  || fail "distribution $DIST_ID: status $(c .Distribution.Status), enabled $(c .Distribution.DistributionConfig.Enabled)"
[ "$(c .Distribution.DistributionConfig.ViewerCertificate.CloudFrontDefaultCertificate)" = "true" ] \
  && pass "viewers get HTTPS with the default *.cloudfront.net certificate" || fail "the distribution does not use the default certificate"
OAC_ID=$(aws cloudfront list-origin-access-controls --query "OriginAccessControlList.Items[?Name=='kl-storefront-oac'].Id | [0]" --output text)
read -r DEF_OAC DEF_VPP <<<"$(c '.Distribution.DistributionConfig as $d
  | ($d.Origins.Items[] | select(.Id == $d.DefaultCacheBehavior.TargetOriginId)) as $o
  | "\($o.OriginAccessControlId // "none" | if . == "" then "none" else . end) \($d.DefaultCacheBehavior.ViewerProtocolPolicy)"')"
[ "$DEF_OAC" = "$OAC_ID" ] && pass "default behaviour: requests to the bucket are signed by kl-storefront-oac ($OAC_ID)" \
  || fail "default behaviour: origin access control is $DEF_OAC, expected kl-storefront-oac ($OAC_ID)"
[ "$DEF_VPP" = "redirect-to-https" ] && pass "default behaviour: HTTP is redirected to HTTPS" || fail "default behaviour: viewer protocol policy is $DEF_VPP"
read -r API_DOMAIN API_CACHE API_HEADER <<<"$(c '.Distribution.DistributionConfig as $d
  | ([$d.CacheBehaviors.Items[]? | select(.PathPattern == "/api/*")][0]) as $b
  | if $b == null then "none none 0" else ($d.Origins.Items[] | select(.Id == $b.TargetOriginId)) as $o
    | "\($o.DomainName) \($b.CachePolicyId // "none") \([$o.CustomHeaders.Items[]? | select(.HeaderName == "X-KL-Origin-Verify")] | length)" end')"
[ "$API_DOMAIN" = "$ALB_DNS" ] && pass "/api/* behaviour: origin kl-alb" || fail "/api/* behaviour: origin is $API_DOMAIN, expected kl-alb ($ALB_DNS)"
[ "$API_CACHE" = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad" ] && pass "/api/* behaviour: managed CachingDisabled policy, so no API answer is cached" \
  || fail "/api/* behaviour: cache policy $API_CACHE is not CachingDisabled"
[ "$API_HEADER" = "1" ] && pass "/api/* origin: CloudFront adds the X-KL-Origin-Verify header" || fail "/api/* origin: no X-KL-Origin-Verify custom header"
WEB_ACL=$(c .Distribution.DistributionConfig.WebACLId)
[ -n "$ACL_ARN" ] && [ "$WEB_ACL" = "$ACL_ARN" ] && pass "kl-edge-acl is attached to the distribution" \
  || fail "the distribution's web ACL is \"$WEB_ACL\", not kl-edge-acl"

RULE=None
RULE_METRIC=None
if [ "$ACL_ID" = "None" ]; then fail "web ACL kl-edge-acl not found (CLOUDFRONT scope, us-east-1)"
else
  read -r RULE LIMIT WINDOW ACTION RULE_METRIC <<<"$(aws wafv2 get-web-acl --name kl-edge-acl "${WAF[@]}" --id "$ACL_ID" --output text --query \
    'WebACL.Rules[?Statement.RateBasedStatement] | [0].[Name, Statement.RateBasedStatement.Limit, Statement.RateBasedStatement.EvaluationWindowSec, keys(Action || `{}`)[0], VisibilityConfig.MetricName]')"
  [ "$RULE" != "None" ] && [ "${ACTION:-}" = "Block" ] && pass "kl-edge-acl: rule $RULE blocks an IP address that sends more than $LIMIT requests in $WINDOW s" \
    || fail "kl-edge-acl has no rate-based rule with a Block action"
fi

# The bucket
BPA=$(aws s3api get-public-access-block --bucket "$BUCKET" --output text \
  --query 'PublicAccessBlockConfiguration.[BlockPublicAcls,IgnorePublicAcls,BlockPublicPolicy,RestrictPublicBuckets]' 2>/dev/null | tr -s '\t' ' ' || true)
[ "$BPA" = "True True True True" ] && pass "bucket: all four Block Public Access settings are on" || fail "bucket: Block Public Access is not fully on (${BPA:-none})"
POLICY=$(aws s3api get-bucket-policy --bucket "$BUCKET" --query Policy --output text 2>/dev/null || echo '{}')
[ "$(jq --arg arn "$DIST_ARN" '[.Statement[]? | select(.Effect == "Allow" and .Principal.Service == "cloudfront.amazonaws.com"
    and .Condition.StringEquals["AWS:SourceArn"] == $arn)] | length' <<<"$POLICY")" -ge 1 ] \
  && pass "bucket policy: CloudFront may read objects only for distribution $DIST_ID" \
  || fail "bucket policy: no Allow for cloudfront.amazonaws.com with AWS:SourceArn $DIST_ARN"
[ "$(jq '[.Statement[]? | select(.Effect == "Deny" and .Condition.Bool["aws:SecureTransport"] == "false")] | length' <<<"$POLICY")" -ge 1 ] \
  && pass "bucket policy: requests without TLS are denied" || fail "bucket policy: no aws:SecureTransport deny statement"

# Requests through the edge, and around it
if [ "$RULE" != "None" ]; then
  for i in $(seq 1 20); do
    BLOCKING=$(aws wafv2 get-rate-based-statement-managed-keys "${WAF[@]}" --web-acl-name kl-edge-acl --web-acl-id "$ACL_ID" \
      --rule-name "$RULE" --output json | jq '[.ManagedKeysIPV4.Addresses[]?, .ManagedKeysIPV6.Addresses[]?] | length')
    if [ "$BLOCKING" = "0" ]; then break; fi
    if [ "$i" = "1" ]; then info "$RULE is still blocking $BLOCKING address(es), probably yours after the burst; waiting until it lets them through"; fi
    sleep 15
  done
fi
FIRST=$(xcache "https://$DOMAIN/")
HIT=""
for i in 2 3 4; do
  NEXT=$(xcache "https://$DOMAIN/")
  case "$NEXT" in "Hit from cloudfront"|"RefreshHit from cloudfront") HIT="request $i: $NEXT"; break ;; esac
done
[ -n "$HIT" ] && pass "/ is served from the edge cache (request 1: ${FIRST:-no X-Cache}, $HIT)" \
  || fail "no cache hit for / in four requests (last X-Cache: ${NEXT:-none})"
STATUS=$(code "$BUCKET_URL")
[ "$STATUS" = "403" ] && pass "direct request to the bucket is refused: $STATUS" || fail "direct request to the bucket returned $STATUS, expected 403"
STATUS=$(curl -s -o "$TMP/body" -D "$TMP/headers" -w '%{http_code}' "https://$DOMAIN/api/catalogue?city=pune" || true)
API_XCACHE=$(tr -d '\r' < "$TMP/headers" | awk 'tolower($1) == "x-cache:" { sub(/^[^:]*: */, ""); print }')
if [ "$STATUS" = "200" ] && grep -q PR-ATTA-5KG "$TMP/body"; then
  pass "/api/catalogue through CloudFront: 200 from kl-catalogue-fn (X-Cache: ${API_XCACHE:-none})"
else fail "/api/catalogue through CloudFront returned $STATUS: $(head -c 150 "$TMP/body")"; fi
STATUS=$(code "http://$ALB_DNS/api/catalogue?city=pune")
[ "$STATUS" = "403" ] && pass "direct request to kl-alb (no origin header) is refused: $STATUS" \
  || fail "kl-alb answered $STATUS to a direct /api/* request, expected 403"

# The burst in the WAF metrics
if [ "${SKIP_WAF_METRICS:-0}" = "1" ]; then skip "WAF BlockedRequests metric (SKIP_WAF_METRICS=1)"
elif [ "$RULE" = "None" ]; then fail "WAF BlockedRequests metric: there is no rate-based rule to measure"
else
  # Web ACLs for CloudFront report to CloudWatch in us-east-1, once a minute, with the dimensions WebACL and
  # Rule (no Region). list-metrics returns the exact dimensions once it knows the metric, which can take up to
  # 15 minutes for a new one; until then these two are used.
  DIMS=$(aws cloudwatch list-metrics --region us-east-1 --namespace AWS/WAFV2 --metric-name BlockedRequests \
    --dimensions Name=WebACL,Value=kl-edge-acl "Name=Rule,Value=$RULE_METRIC" --query 'Metrics[0].Dimensions' --output json)
  if [ "$DIMS" = "null" ]; then DIMS="[{\"Name\":\"WebACL\",\"Value\":\"kl-edge-acl\"},{\"Name\":\"Rule\",\"Value\":\"$RULE_METRIC\"}]"; fi
  BLOCKED=0
  for i in 1 2 3 4 5 6 7; do
    BLOCKED=$(aws cloudwatch get-metric-statistics --region us-east-1 --namespace AWS/WAFV2 --metric-name BlockedRequests \
      --dimensions "$DIMS" --statistics Sum --period 300 --start-time "$(date -u -d '-3 hours' +%FT%TZ)" \
      --end-time "$(date -u +%FT%TZ)" --query 'sum(Datapoints[].Sum)' --output text)
    if awk -v b="$BLOCKED" 'BEGIN { exit !(b > 0) }'; then break; fi
    if [ "$i" = "1" ]; then info "no BlockedRequests datapoint yet (WAF reports once a minute); checking again for up to three minutes"; fi
    if [ "$i" -lt 7 ]; then sleep 30; fi
  done
  if awk -v b="$BLOCKED" 'BEGIN { exit !(b > 0) }'; then
    pass "CloudWatch AWS/WAFV2 BlockedRequests for $RULE_METRIC in the last 3 hours: ${BLOCKED%.0}"
  else fail "CloudWatch has no blocked requests for $RULE_METRIC in the last 3 hours: run the burst, then verify.sh again"; fi
fi
finish
