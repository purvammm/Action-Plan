#!/usr/bin/env bash
# inject-faults.sh: the Phase 2 checkpoint practical. Run it on a working Module 5 tier (base-cdk deployed,
# build-asg.sh run, two healthy targets). It breaks the tier in two places and does not say where:
#   one route that the tier needs disappears, and
#   one security group rule that the load balancer's health checks need disappears.
# Then find both faults from the evidence, fix them with the CLI or the console, write down what showed you each
# one, and run check-fix.sh.
#   ROUTE_FAULT=s3 (the default)   the missing route is on the app side of the tier
#   ROUTE_FAULT=internet           the missing route is on the load balancer's side instead
# It changes nothing outside kl-vpc (tag lab=m05) and creates nothing billable. Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$HERE/../lab-env.sh"
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
q() { aws "$@" --output text; }
FAULT="${ROUTE_FAULT:-s3}"
case "$FAULT" in s3|internet) ;; *) stop "ROUTE_FAULT must be s3 or internet, not $FAULT." ;; esac

if [ "$VPC_ID" = "None" ] || [ "$APP_SG" = "None" ] || [ "$ALB_SG" = "None" ] || [ -z "$APP_SUBNETS" ] || [ -z "$PUBLIC_SUBNETS" ]; then
  stop "the Module 5 base is missing: deploy base-cdk (in AWS Emulator, run ./base-emulator.sh), then run build-asg.sh."
fi
[ "$(q autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --query 'length(AutoScalingGroups)')" = "1" ] \
  || stop "kl-catalogue-asg does not exist: run solution/build-asg.sh (or your starter version) first."
rtbs_of() { q ec2 describe-route-tables --filters "Name=association.subnet-id,Values=$1" --query 'RouteTables[].RouteTableId' | tr '\t' '\n' | sort -u; }

# The route
if [ "$FAULT" = "s3" ]; then
  read -r EP_ID EP_RTBS <<<"$(q ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" Name=vpc-endpoint-type,Values=Gateway \
    --query 'VpcEndpoints[0].[VpcEndpointId, join(`,`, RouteTableIds)]')"
  [ "$EP_ID" != "None" ] || stop "kl-vpc has no S3 gateway endpoint: deploy base-cdk again."
  APP_RTBS=$(rtbs_of "$APP_SUBNETS")
  REMOVE=$(comm -12 <(tr ',' '\n' <<<"${EP_RTBS:-}" | sort -u) <(echo "$APP_RTBS") | paste -sd' ' -)
  # shellcheck disable=SC2086
  if [ -n "$REMOVE" ]; then aws ec2 modify-vpc-endpoint --vpc-endpoint-id "$EP_ID" --remove-route-table-ids $REMOVE >/dev/null; fi
else
  for rtb in $(rtbs_of "$PUBLIC_SUBNETS"); do
    HAS=$(q ec2 describe-route-tables --route-table-ids "$rtb" --query "length(RouteTables[0].Routes[?DestinationCidrBlock=='0.0.0.0/0'])")
    if [ "$HAS" != "0" ]; then aws ec2 delete-route --route-table-id "$rtb" --destination-cidr-block 0.0.0.0/0; fi
  done
fi

# The security group rule
RULES=$(q ec2 describe-security-group-rules --filters "Name=group-id,Values=$APP_SG" \
  --query "SecurityGroupRules[?IsEgress==\`false\` && ReferencedGroupInfo.GroupId=='$ALB_SG'].SecurityGroupRuleId")
if [ -n "$RULES" ] && [ "$RULES" != "None" ]; then
  # shellcheck disable=SC2086
  aws ec2 revoke-security-group-ingress --group-id "$APP_SG" --security-group-rule-ids $RULES >/dev/null
fi

STARTED=$(date -u +%H:%M)
cat <<EOF
Two faults are now in the KiranaLoop storefront tier (from $STARTED UTC). Nothing else changed.
Within a few minutes kl-alb stops serving the catalogue normally and kl-catalogue-asg starts replacing instances.
Collect evidence before you change anything, and note what each piece tells you:
  target health and its reason codes        aws elbv2 describe-target-health --target-group-arn "\$TG_ARN"
  the group's activity history              aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg
  what a new instance printed while booting aws ec2 get-console-output --instance-id i-... --latest --query Output --output text
  the route tables of both subnet tiers, the rules of the security groups, and (optional, charged per analysis)
  a Reachability Analyzer path between the pieces you suspect.
(source ./lab-env.sh first to set TG_ARN and the other names.) When both are fixed, run checkpoint/check-fix.sh;
WAIT=1 makes it wait up to ten minutes for new instances to boot and pass their health checks.
EOF
