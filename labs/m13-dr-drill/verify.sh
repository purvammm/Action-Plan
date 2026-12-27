#!/usr/bin/env bash
# shellcheck disable=SC2016  # jq and JMESPath expressions in single quotes are literal on purpose
# verify.sh: checks the Module 13 DR drill. One PASS, FAIL or INFO line per check; exits 1 on any FAIL.
#   ./verify.sh                  after the drill: the replica bucket and its replication rule, the origin group with
#                                its failover criteria, the kl-orders replica ACTIVE in ap-south-2, a finished
#                                failback, and the drill record with the measured RTO and RPO and a failback plan
#   ./verify.sh --after-cleanup  after cleanup.sh: no replica bucket, no kl-orders replica, the distribution back to
#                                one origin (or deleted), no replication role, and the drill record still kept
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
MODE="${1:-}"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
info() { printf 'INFO  %s\n' "$1"; }
check() { if [ "$1" = "1" ]; then pass "$2"; else fail "$3"; fi; }
finish() { if [ "$fails" -eq 0 ]; then echo "All checks passed."; exit 0; fi; echo "$fails check(s) failed."; exit 1; }
succeeds() { if "$@" > /dev/null 2>&1; then echo 1; else echo 0; fi; }
RECORD="$DRILL_DIR/drill-record.md"
RESULT="$DRILL_DIR/drill-result.json"
DIST_CFG() { aws cloudfront get-distribution-config --id "$DIST_ID" --output json; }

if [ "$MODE" = "--after-cleanup" ]; then
  LEFT=$(aws s3api list-buckets --output text --query "Buckets[?starts_with(Name, 'kl-storefront-dr-')].Name")
  check "$([ -z "$LEFT" ] || [ "$LEFT" = "None" ] && echo 1 || echo 0)" "no replica bucket kl-storefront-dr-* is left" \
    "replica bucket(s) still exist: $LEFT (run ./cleanup.sh)"
  MUMBAI=$(aws dynamodb describe-table --region "$PRIMARY_REGION" --table-name "$TABLE" --output text \
    --query 'length(Table.Replicas || `[]`)' 2> /dev/null || echo gone)
  check "$([ "$MUMBAI" = "0" ] || [ "$MUMBAI" = "gone" ] && echo 1 || echo 0)" \
    "$TABLE has no replica ($([ "$MUMBAI" = "gone" ] && echo "the table is deleted" || echo "the table in $PRIMARY_REGION is a single-Region table again"))" \
    "$TABLE in $PRIMARY_REGION still lists $MUMBAI replica(s)"
  check "$([ "$(succeeds aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE")" = "0" ] && echo 1 || echo 0)" \
    "no $TABLE table in $DR_REGION" "$TABLE still exists in $DR_REGION"
  if [ "$DIST_ID" = "None" ]; then
    pass "the distribution \"$LAB_COMMENT\" is deleted, so no origin group points at Hyderabad"
  else
    read -r NORIG NGROUPS TARGET <<<"$(DIST_CFG | jq -r '.DistributionConfig | "\(.Origins.Quantity) \(.OriginGroups.Quantity // 0) \(.DefaultCacheBehavior.TargetOriginId)"')"
    check "$([ "$NORIG" = "1" ] && [ "$NGROUPS" = "0" ] && [ "$TARGET" = "s3-mumbai" ] && echo 1 || echo 0)" \
      "distribution $DIST_ID is back to one origin (s3-mumbai) and no origin group" \
      "distribution $DIST_ID has $NORIG origin(s), $NGROUPS origin group(s), default behaviour to $TARGET"
  fi
  check "$([ "$(succeeds aws iam get-role --role-name "$REPL_ROLE")" = "0" ] && echo 1 || echo 0)" "no role $REPL_ROLE" "role $REPL_ROLE still exists"
  if [ "$BUCKET" != "None" ]; then
    check "$([ "$(succeeds aws s3api get-bucket-replication --bucket "$BUCKET")" = "0" ] && echo 1 || echo 0)" \
      "$BUCKET has no replication rule" "$BUCKET still has a replication rule"
  fi
  # probe.sh moves a finished drill into archive/ when a new one starts, so the newest archived record counts too
  if [ ! -f "$RECORD" ]; then RECORD=$(find "$DRILL_DIR/archive" -name drill-record.md 2> /dev/null | sort | tail -n 1); fi
  check "$([ -n "$RECORD" ] && [ -f "$RECORD" ] && echo 1 || echo 0)" "the drill record is kept: $RECORD" \
    "no drill record in $DRILL_DIR or its archive (run ./measure.sh after a drill)"
  finish
fi

# 1. The recovery Region and the two buckets
OPT=$(aws account get-region-opt-status --region-name "$DR_REGION" --query RegionOptStatus --output text)
check "$([ "$OPT" = "ENABLED" ] && echo 1 || echo 0)" "$DR_REGION is enabled for this account" "$DR_REGION is $OPT (run ./enable-region.sh)"
if [ "$BUCKET" = "None" ]; then fail "no storefront bucket kl-storefront-<suffix> (run ./base.sh)"; finish; fi
V=$(aws s3api get-bucket-versioning --bucket "$BUCKET" --query Status --output text)
check "$([ "$V" = "Enabled" ] && echo 1 || echo 0)" "$BUCKET ($PRIMARY_REGION): versioning Enabled" "$BUCKET: versioning is $V"
if [ "$REPLICA" = "None" ]; then
  fail "no replica bucket kl-storefront-dr-$SUFFIX in $DR_REGION (run replicate-storefront.sh)"
else
  LOC=$(aws s3api get-bucket-location --region "$DR_REGION" --bucket "$REPLICA" --query LocationConstraint --output text)
  RV=$(aws s3api get-bucket-versioning --region "$DR_REGION" --bucket "$REPLICA" --query Status --output text)
  BPA=$(aws s3api get-public-access-block --region "$DR_REGION" --bucket "$REPLICA" --output text \
    --query 'PublicAccessBlockConfiguration.[BlockPublicAcls,IgnorePublicAcls,BlockPublicPolicy,RestrictPublicBuckets]' 2> /dev/null | tr -s '\t' ' ' || true)
  check "$([ "$LOC" = "$DR_REGION" ] && [ "$RV" = "Enabled" ] && [ "$BPA" = "True True True True" ] && echo 1 || echo 0)" \
    "$REPLICA: in $LOC, versioning $RV, Block Public Access on" "$REPLICA: Region $LOC, versioning $RV, Block Public Access ${BPA:-off}"
fi

# 2. The replication rule, and an object that it copied
RULE=$(aws s3api get-bucket-replication --bucket "$BUCKET" --output json 2> /dev/null || echo '{}')
read -r RROLE RSTATUS RDEST RDEL <<<"$(jq -r '.ReplicationConfiguration as $c | ($c.Rules // [])[0] as $r
  | "\($c.Role // "none" | split("/") | last) \($r.Status // "none") \($r.Destination.Bucket // "none") \($r.DeleteMarkerReplication.Status // "none")"' <<<"$RULE")"
check "$([ "$RROLE" = "$REPL_ROLE" ] && [ "$RSTATUS" = "Enabled" ] && [ "$RDEST" = "arn:aws:s3:::kl-storefront-dr-$SUFFIX" ] && echo 1 || echo 0)" \
  "replication rule on $BUCKET: Enabled, to $RDEST, role $RROLE (delete markers: $RDEL)" \
  "replication rule on $BUCKET: status $RSTATUS, destination $RDEST, role $RROLE"
if [ "$REPLICA" != "None" ]; then
  SRC=$(aws s3api head-object --bucket "$BUCKET" --key index.html --query '[VersionId,ReplicationStatus]' --output text 2> /dev/null || echo "none none")
  DST=$(aws s3api head-object --region "$DR_REGION" --bucket "$REPLICA" --key index.html --query '[VersionId,ReplicationStatus]' --output text 2> /dev/null || echo "none none")
  read -r SV SS <<<"$SRC"; read -r DV DS <<<"$DST"
  check "$([ "$SS" = "COMPLETED" ] && [ "$DS" = "REPLICA" ] && [ "$SV" = "$DV" ] && echo 1 || echo 0)" \
    "index.html: source $SS, replica $DS, same version ID" "index.html: source $SV $SS, replica $DV $DS"
fi

# 3. The origin group
if [ "$DIST_ID" = "None" ]; then fail "no distribution with the comment \"$LAB_COMMENT\" (run ./base.sh)"; finish; fi
CFG=$(aws cloudfront get-distribution --id "$DIST_ID" --output json)
c() { jq -r "$1" <<<"$CFG"; }
read -r GID MEMBERS CODES <<<"$(c '.Distribution.DistributionConfig.OriginGroups as $g | if ($g.Quantity // 0) == 0 then "none none none"
  else ($g.Items[0] | "\(.Id) \([.Members.Items[].OriginId] | join(",")) \(.FailoverCriteria.StatusCodes.Items | sort | map(tostring) | join(","))") end')"
HAS_CODES=$(c '.Distribution.DistributionConfig.OriginGroups.Items[0].FailoverCriteria.StatusCodes.Items // [] | ([403, 500, 502, 503, 504] - .) | length == 0')
check "$([ "$MEMBERS" = "s3-mumbai,s3-hyderabad" ] && [ "$HAS_CODES" = "true" ] && echo 1 || echo 0)" \
  "origin group $GID: primary s3-mumbai, secondary s3-hyderabad, fails over on $CODES" \
  "origin group: ${GID} with members ${MEMBERS} and failover codes ${CODES} (needs 403, 500, 502, 503 and 504)"
read -r TDEF TDRILL <<<"$(c '.Distribution.DistributionConfig | "\(.DefaultCacheBehavior.TargetOriginId) \([.CacheBehaviors.Items[]? | select(.PathPattern == "/drill/*") | .TargetOriginId][0] // "none")"')"
check "$([ "$TDEF" = "$GID" ] && [ "$TDRILL" = "$GID" ] && echo 1 || echo 0)" "the default and /drill/* behaviours send requests to $GID" \
  "behaviours go to $TDEF (default) and $TDRILL (/drill/*), not to the origin group"
read -r HDOMAIN HOAC <<<"$(c '.Distribution.DistributionConfig.Origins.Items[] | select(.Id == "s3-hyderabad") | "\(.DomainName) \(.OriginAccessControlId)"')"
check "$([ "$HDOMAIN" = "kl-storefront-dr-$SUFFIX.s3.$DR_REGION.amazonaws.com" ] && [ "$HOAC" = "$OAC_ID" ] && echo 1 || echo 0)" \
  "origin s3-hyderabad: $HDOMAIN, signed by kl-storefront-oac" "origin s3-hyderabad: ${HDOMAIN:-missing}, origin access control ${HOAC:-none}"
check "$([ "$(c .Distribution.Status)" = "Deployed" ] && echo 1 || echo 0)" "distribution $DIST_ID is deployed" "distribution $DIST_ID is $(c .Distribution.Status)"
if [ "$REPLICA" != "None" ]; then
  RPOL=$(aws s3api get-bucket-policy --region "$DR_REGION" --bucket "$REPLICA" --query Policy --output text 2> /dev/null || echo '{}')
  check "$(jq --arg arn "$DIST_ARN" '[.Statement[]? | select(.Effect == "Allow" and .Principal.Service == "cloudfront.amazonaws.com"
      and .Condition.StringEquals["AWS:SourceArn"] == $arn)] | length >= 1' <<<"$RPOL" | sed 's/true/1/;s/false/0/')" \
    "replica bucket policy: only distribution $DIST_ID may read" "replica bucket policy: no Allow for this distribution's ARN"
fi

# 4. The kl-orders replica
REPL=$(aws dynamodb describe-table --table-name "$TABLE" --output text --query "Table.Replicas[?RegionName=='$DR_REGION'].ReplicaStatus | [0]" 2> /dev/null || echo missing)
TSTATUS=$(aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE" --query Table.TableStatus --output text 2> /dev/null || echo missing)
check "$([ "$REPL" = "ACTIVE" ] && [ "$TSTATUS" = "ACTIVE" ] && echo 1 || echo 0)" "$TABLE: replica in $DR_REGION ACTIVE" \
  "$TABLE: replica in $DR_REGION is $REPL, table there $TSTATUS (run add-table-replica.sh)"
if [ "$TSTATUS" = "ACTIVE" ]; then
  ARN=$(aws dynamodb describe-table --region "$DR_REGION" --table-name "$TABLE" --query Table.TableArn --output text)
  LABTAG=$(aws dynamodb list-tags-of-resource --region "$DR_REGION" --resource-arn "$ARN" --query "Tags[?Key=='lab'].Value | [0]" --output text)
  check "$([ "$LABTAG" = "m13" ] && echo 1 || echo 0)" "the replica carries the lab tags (lab=$LABTAG), so the sweep finds it" \
    "the replica in $DR_REGION has no lab tag (tags are not copied to replicas)"
fi

# 5. The drill: failback finished, and the orders written in Hyderabad are in Mumbai
if [ ! -f "$DRILL_DIR/failure.json" ]; then
  fail "no drill yet: run probe.sh, fail-primary.sh, failover-orders.sh, failback.sh and measure.sh"; finish
fi
DONE=$([ -f "$DRILL_DIR/failback.json" ] && [ ! -f "$DRILL_DIR/primary-down" ] && [ "$(cat "$DRILL_DIR/orders-region" 2> /dev/null)" = "$PRIMARY_REGION" ] && echo 1 || echo 0)
check "$DONE" "failback finished: Mumbai serves again and orders go to $PRIMARY_REGION" "the drill has not ended: run ./failback.sh"
HTTP=$(curl -s -o /dev/null -D "$DRILL_DIR/work/verify-headers" -w '%{http_code}' "https://$DOMAIN/drill/heartbeat.json" || true)
SERVED=$(awk 'tolower($1) == "x-amz-replication-status:" { print $2 }' "$DRILL_DIR/work/verify-headers" 2> /dev/null | tr -d '\r')
check "$([ "$HTTP" = "200" ] && [ "$SERVED" != "REPLICA" ] && echo 1 || echo 0)" \
  "the storefront answers $HTTP through CloudFront from the Mumbai bucket (x-amz-replication-status: ${SERVED:-none})" \
  "the storefront through CloudFront answered $HTTP$([ "$SERVED" = "REPLICA" ] && echo ", from the Hyderabad replica: the Mumbai bucket still refuses CloudFront")"
LASTHYD=$(awk -v r="$DR_REGION" '$3 == "order" && $4 == r && $5 == "ok" { id = $6 } END { print id }' "$DRILL_DIR/probe.log")
if [ -n "$LASTHYD" ]; then
  FOUND=$(aws dynamodb query --table-name "$TABLE" --consistent-read --key-condition-expression 'PK = :pk AND begins_with(SK, :p)' \
    --expression-attribute-values "{\":pk\":{\"S\":\"STORE#ST-PUN-0042\"},\":p\":{\"S\":\"ORDER#$(cat "$DRILL_DIR/day")#$LASTHYD\"}}" \
    --query 'Items[0].writtenIn.S' --output text 2> /dev/null || echo None)
  check "$([ "$FOUND" = "$DR_REGION" ] && echo 1 || echo 0)" "$LASTHYD, written in $DR_REGION during the failover, is in $PRIMARY_REGION" \
    "$LASTHYD, written in $DR_REGION, is not readable in $PRIMARY_REGION"
else
  fail "the probe log has no order written in $DR_REGION: run ./failover-orders.sh during the drill"
fi

# 6. The drill record
if [ ! -f "$RESULT" ] || [ ! -f "$RECORD" ]; then
  fail "no drill-result.json or drill-record.md in $DRILL_DIR (run ./measure.sh)"; finish
fi
NUMS=$(jq -r '[.orders.rto.seconds, .orders.rpo.seconds, .storefront.rto.seconds, .storefront.rpo.seconds] | map(type == "number") | all' "$RESULT")
check "$([ "$NUMS" = "true" ] && echo 1 || echo 0)" "drill-result.json: RTO and RPO computed for the orders and the storefront" \
  "drill-result.json lacks a computed RTO or RPO (a phase of the drill is missing: read measure.sh's output)"
ROWS=0
for k in orders storefront; do
  read -r RPO RTO <<<"$(jq -r --arg k "$k" '.[$k] | "\(.rpo.display) \(.rto.display)"' "$RESULT")"
  NAME=$([ "$k" = orders ] && echo kl-orders || echo storefront)
  if grep -qiE "^\| [^|]*${NAME}[^|]* \| [^|]+ \| $RPO \| [^|]+ \| $RTO \|" "$RECORD"; then ROWS=$((ROWS + 1)); fi
  info "$k: RPO $RPO (target $(jq -r --arg k "$k" '.[$k].rpo.target' "$RESULT") s), RTO $RTO (target $(jq -r --arg k "$k" '.[$k].rto.target' "$RESULT") s)"
done
check "$([ "$ROWS" = "2" ] && echo 1 || echo 0)" "drill-record.md shows the measured RTO and RPO of both components" \
  "drill-record.md does not show the values in drill-result.json: run ./measure.sh again instead of editing the numbers"
PLAN=$(awk '/^## Failback plan/ { on = 1; next } on && /^## / { on = 0 } on' "$RECORD")
STEPS=$(grep -cE '^[0-9]+\. ' <<<"$PLAN" || true)
check "$([ "$STEPS" -ge 4 ] && ! grep -q 'EXERCISE' <<<"$PLAN" && echo 1 || echo 0)" "drill-record.md has a failback plan of $STEPS numbered steps" \
  "the failback plan in drill-record.md is not finished ($STEPS numbered steps, EXERCISE 5 still open?): write it, then run ./measure.sh again"
finish
