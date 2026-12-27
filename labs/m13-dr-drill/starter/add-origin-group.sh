#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # jq and JMESPath expressions in single quotes are literal on purpose
# add-origin-group.sh (starter): puts both storefront buckets behind one CloudFront origin group.
#   1. the replica bucket's policy: only this distribution may read objects, and only over TLS;
#   2. the distribution: a second origin s3-hyderabad (the replica bucket, signed by the same origin access
#      control kl-storefront-oac), the origin group in origin-group.json (primary s3-mumbai, secondary
#      s3-hyderabad, and the status codes that make CloudFront try the secondary), the default and /drill/*
#      behaviours pointed at the group, and a faster give-up on the primary: 1 connection attempt of 4 seconds
#      instead of the default 3 attempts of 10 seconds;
#   3. waits until the change is deployed, then reads the heartbeat through CloudFront and shows which bucket
#      answered (S3 adds x-amz-replication-status: COMPLETED in the source bucket, REPLICA in the replica).
# Safe to run again: it rebuilds the same configuration from the distribution's current one.
# One EXERCISE gap (3), in origin-group.json; the script checks it before it changes the distribution.
# EXERCISE 3: origin-group.json lists no failover status codes, so CloudFront would never try Hyderabad. List the
#   codes that should make CloudFront ask the secondary: 403 (what S3 answers when a bucket policy denies
#   CloudFront, and for a missing object when CloudFront may not list the bucket) and the 5xx codes 500, 502,
#   503 and 504. Set Quantity to the number of codes.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
W="$DRILL_DIR/work"
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
need() { jq -e "$2" "$HERE/$1" > /dev/null || stop "$1: $3"; }

say "0. Check origin-group.json and find the distribution and the replica"
need origin-group.json '.FailoverCriteria.StatusCodes as $s | ($s.Items | length) > 0 and $s.Quantity == ($s.Items | length)
    and ([403, 500, 502, 503, 504] - $s.Items | length) == 0' \
  "EXERCISE 3 is not done: list 403 and the 5xx codes 500, 502, 503 and 504 in StatusCodes.Items, with a matching Quantity."
need origin-group.json '[.Members.Items[].OriginId] == ["s3-mumbai", "s3-hyderabad"]' \
  "the members must be s3-mumbai first (the primary), then s3-hyderabad (the secondary)."
[ "$DIST_ID" != "None" ] || stop "no distribution with the comment \"$LAB_COMMENT\": run ./base.sh first."
[ "$REPLICA" != "None" ] || stop "the replica bucket kl-storefront-dr-$SUFFIX is missing: run replicate-storefront.sh first."
echo "distribution $DIST_ID, primary $BUCKET, secondary $REPLICA"

say "1. Replica bucket policy: only distribution $DIST_ID reads, only over TLS"
sed -e "s|BUCKET|$REPLICA|g" -e "s|DISTRIBUTION_ARN|$DIST_ARN|g" "$LAB/policies/storefront-bucket-policy.json" > "$W/replica-policy.json"
aws s3api put-bucket-policy --region "$DR_REGION" --bucket "$REPLICA" --policy "file://$W/replica-policy.json"
jq -r '.Statement[] | "\(.Sid): \(.Effect) \(.Action)"' "$W/replica-policy.json"

say "2. Second origin, origin group and behaviours"
aws cloudfront get-distribution-config --id "$DIST_ID" > "$W/distribution-current.json"
if [ ! -f "$W/distribution-before-dr.json" ]; then cp "$W/distribution-current.json" "$W/distribution-before-dr.json"; fi
jq --arg domain "$REPLICA.s3.$DR_REGION.amazonaws.com" --arg oac "$OAC_ID" --slurpfile group "$HERE/origin-group.json" '
  .DistributionConfig
  | .Origins.Items |= ( map(select(.Id != "s3-hyderabad"))
      | map(if .Id == "s3-mumbai" then .ConnectionAttempts = 1 | .ConnectionTimeout = 4 else . end)
      + [ { Id: "s3-hyderabad", DomainName: $domain, OriginPath: "", OriginAccessControlId: $oac,
            S3OriginConfig: { OriginAccessIdentity: "" }, ConnectionAttempts: 3, ConnectionTimeout: 10 } ] )
  | .Origins.Quantity = (.Origins.Items | length)
  | .OriginGroups = { Quantity: 1, Items: [ $group[0] ] }
  | .DefaultCacheBehavior.TargetOriginId = $group[0].Id
  | .CacheBehaviors.Items |= map(.TargetOriginId = $group[0].Id)' "$W/distribution-current.json" > "$W/distribution-dr.json"
aws cloudfront update-distribution --id "$DIST_ID" --if-match "$(jq -r .ETag "$W/distribution-current.json")" \
  --distribution-config "file://$W/distribution-dr.json" --query Distribution.Status --output text
aws cloudfront get-distribution-config --id "$DIST_ID" --output json --query '{
  origins: DistributionConfig.Origins.Items[].[Id, DomainName, OriginAccessControlId, ConnectionAttempts, ConnectionTimeout],
  group: DistributionConfig.OriginGroups.Items[0].[Id, Members.Items[].OriginId, FailoverCriteria.StatusCodes.Items],
  behaviours: [DistributionConfig.DefaultCacheBehavior.TargetOriginId, DistributionConfig.CacheBehaviors.Items[].[PathPattern, TargetOriginId]][] }'

say "3. Wait until the change is deployed (usually a few minutes in your account), then ask CloudFront"
aws cloudfront wait distribution-deployed --id "$DIST_ID"
curl -s -D "$W/headers" -o "$W/body" -w 'GET /drill/heartbeat.json: %{http_code} in %{time_total} s\n' "https://$DOMAIN/drill/heartbeat.json"
STATUS=$(tr -d '\r' < "$W/headers" | awk 'tolower($1) == "x-amz-replication-status:" { print $2 }')
if [ "$STATUS" = "REPLICA" ]; then echo "answered by the replica in $DR_REGION (x-amz-replication-status: REPLICA)"
else echo "answered by the primary in $PRIMARY_REGION (x-amz-replication-status: ${STATUS:-none})"; fi
echo "Deployed. CloudFront now tries $BUCKET first and $REPLICA when the primary answers one of the listed codes or does not answer."
