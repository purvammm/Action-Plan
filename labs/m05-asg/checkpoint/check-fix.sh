#!/usr/bin/env bash
# check-fix.sh: the fix check for the Phase 2 checkpoint practical. One PASS, FAIL or SKIP line per check; exits 1 on
# any FAIL. It checks the end state, whichever faults inject-faults.sh put in:
#   1. every app route table sends S3 traffic to the S3 gateway endpoint (dnf and the JAR download need it)
#   2. every public route table sends 0.0.0.0/0 to the internet gateway (kl-alb answers the internet through it)
#   3. kl-app-sg admits 8080 from kl-alb-sg, and the fix did not open it to an address range instead
#   4. kl-catalogue-asg has its minimum number of instances in service
#   5. kl-catalogue-tg: every target healthy, at least two
#   WAIT=1   wait up to ten minutes for checks 4 and 5 (new instances need about four minutes after the fixes)
# In AWS Emulator, which judges target health from the security group rules, it first plays the boot of any new
# instance with ../emulator-hooks.sh, as the instances' own user data would in AWS.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$HERE/../lab-env.sh"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
skip() { printf 'SKIP  %s\n' "$1"; }
q() { aws "$@" --output text; }
rtbs_of() { q ec2 describe-route-tables --filters "Name=association.subnet-id,Values=$1" --query 'RouteTables[].RouteTableId' | tr '\t' '\n' | sort -u; }

if [ "$VPC_ID" = "None" ] || [ -z "$APP_SUBNETS" ] || [ -z "$PUBLIC_SUBNETS" ] || [ "$APP_SG" = "None" ] || [ "$TG_ARN" = "None" ]; then
  fail "the Module 5 base is missing (kl-vpc, its subnets, kl-app-sg or kl-catalogue-tg)"; echo "1 check(s) failed."; exit 1
fi

# 1. The app route tables
EP_ID=$(q ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" Name=vpc-endpoint-type,Values=Gateway --query 'VpcEndpoints[0].VpcEndpointId')
for rtb in $(rtbs_of "$APP_SUBNETS"); do
  ROUTE=$(q ec2 describe-route-tables --route-table-ids "$rtb" --query "RouteTables[0].Routes[?GatewayId=='$EP_ID' && DestinationPrefixListId != null] | [0].DestinationPrefixListId")
  if [ "$EP_ID" != "None" ] && [ "$ROUTE" != "None" ]; then pass "app route table $rtb: S3 ($ROUTE) goes to the gateway endpoint $EP_ID"
  else fail "app route table $rtb has no route to the S3 gateway endpoint, so new instances cannot install Java or fetch the JAR"; fi
done

# 2. The public route tables
for rtb in $(rtbs_of "$PUBLIC_SUBNETS"); do
  TARGET=$(q ec2 describe-route-tables --route-table-ids "$rtb" --query "RouteTables[0].Routes[?DestinationCidrBlock=='0.0.0.0/0'] | [0].GatewayId")
  if [[ "$TARGET" == igw-* ]]; then pass "public route table $rtb: 0.0.0.0/0 goes to the internet gateway $TARGET"
  else fail "public route table $rtb has no 0.0.0.0/0 route to the internet gateway, so kl-alb cannot answer callers on the internet"; fi
done

# 3. kl-app-sg
RULES=$(aws ec2 describe-security-group-rules --filters "Name=group-id,Values=$APP_SG" --output json)
FROM_ALB=$(jq --arg alb "$ALB_SG" '[.SecurityGroupRules[] | select(.IsEgress == false and .FromPort <= 8080 and .ToPort >= 8080 and .ReferencedGroupInfo.GroupId == $alb)] | length' <<<"$RULES")
RANGES=$(jq -r '[.SecurityGroupRules[] | select(.IsEgress == false and (.CidrIpv4 != null or .CidrIpv6 != null)) | (.CidrIpv4 // .CidrIpv6)] | join(", ")' <<<"$RULES")
if [ "$FROM_ALB" -ge 1 ] && [ -z "$RANGES" ]; then pass "kl-app-sg admits 8080 from kl-alb-sg ($ALB_SG) and no address range"
elif [ "$FROM_ALB" -ge 1 ]; then fail "kl-app-sg admits 8080 from kl-alb-sg but also from $RANGES: remove the address range, the group reference is the fix"
else fail "kl-app-sg has no inbound rule for 8080 from kl-alb-sg, so the health checks time out"; fi

# 4 and 5. The group and its targets, after the fixes have had time to work. In AWS the new instances boot by
# themselves; in AWS Emulator emulator-hooks.sh plays their boot, and reports ABANDON while the S3 route is missing.
DEADLINE=$(( $(date +%s) + 600 ))
while :; do
  if [ "$ON_EMULATOR" = "1" ]; then "$HERE/../emulator-hooks.sh" --quiet; sleep 2; fi
  read -r MIN IN_SERVICE <<<"$(q autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg \
    --query "AutoScalingGroups[0].[MinSize, length(Instances[?LifecycleState=='InService'])]")"
  HEALTH=$(aws elbv2 describe-target-health --target-group-arn "$TG_ARN" --output json)
  HEALTHY=$(jq '[.TargetHealthDescriptions[] | select(.TargetHealth.State == "healthy")] | length' <<<"$HEALTH")
  TOTAL=$(jq '.TargetHealthDescriptions | length' <<<"$HEALTH")
  READY=0
  if [ "$MIN" != "None" ] && [ "$IN_SERVICE" -ge "$MIN" ] && [ "$HEALTHY" -ge 2 ] && [ "$HEALTHY" = "$TOTAL" ]; then READY=1; fi
  if [ "$READY" = "1" ] || [ "${WAIT:-0}" != "1" ] || [ "$(date +%s)" -ge "$DEADLINE" ]; then break; fi
  printf 'INFO  waiting: %s in service, %s of %s targets healthy\n' "$IN_SERVICE" "$HEALTHY" "$TOTAL"
  sleep 30
done
if [ "$MIN" = "None" ]; then fail "kl-catalogue-asg does not exist"
elif [ "$IN_SERVICE" -ge "$MIN" ]; then pass "kl-catalogue-asg: $IN_SERVICE instance(s) in service (minimum $MIN)"
else fail "kl-catalogue-asg: $IN_SERVICE instance(s) in service, minimum $MIN (the activity history says why; WAIT=1 waits)"; fi
STATES=$(jq -r '[.TargetHealthDescriptions[] | .TargetHealth.State + (if .TargetHealth.Reason then " (" + .TargetHealth.Reason + ")" else "" end)] | group_by(.) | map("\(length) \(.[0])") | join(", ")' <<<"$HEALTH")
if [ "$HEALTHY" -ge 2 ] && [ "$HEALTHY" = "$TOTAL" ]; then pass "kl-catalogue-tg: $HEALTHY of $TOTAL targets healthy"
else fail "kl-catalogue-tg: ${STATES:-no targets}; expected at least two targets, all healthy (WAIT=1 waits for new instances)"; fi

if [ "$fails" -eq 0 ]; then echo "All checks passed: the tier is whole again."; else echo "$fails check(s) failed."; exit 1; fi
