#!/usr/bin/env bash
# cleanup.sh: deletes everything the Module 5 lab created, newest first, then runs the sweep.
#   1. an instance refresh in progress (cancelled), then kl-catalogue-asg with its instances, its lifecycle hook and
#      the policy kl-cpu-50 (with the two alarms that target tracking created)
#   2. the alarm kl-catalogue-5xx and the launch template kl-catalogue-lt with all its versions
#   3. the base stack KlAsgBase (after emptying the JAR bucket), then any part of the base that still exists by name
#      and tag (the AWS Emulator rehearsal builds the base without CloudFormation)
# Finds everything by name and tag, so it works without saved state. Safe to run twice.
#   ASG_ONLY=1 ./cleanup.sh   deletes only 1 and 2 and keeps the base, so you can build the group again
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$HERE/work"
q() { aws "$@" --output text; }
gone() { [ -z "$1" ] || [ "$1" = "None" ]; }
groups() { q autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --query 'length(AutoScalingGroups)'; }

# 1. The group and its instances
RUNNING=$(q autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg \
  --query "InstanceRefreshes[?Status=='Pending' || Status=='InProgress' || Status=='RollbackInProgress'] | [0].InstanceRefreshId" 2>/dev/null || echo None)
if ! gone "$RUNNING"; then
  aws autoscaling cancel-instance-refresh --auto-scaling-group-name kl-catalogue-asg >/dev/null 2>&1 || true
  echo "cancelled instance refresh $RUNNING"
fi
if [ "$(groups)" != "0" ]; then
  IDS=$(q autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --query 'AutoScalingGroups[0].Instances[].InstanceId')
  aws autoscaling delete-auto-scaling-group --auto-scaling-group-name kl-catalogue-asg --force-delete
  echo "deleting kl-catalogue-asg with its instances (${IDS:-none}); this takes a minute or two"
  for _ in $(seq 1 60); do if [ "$(groups)" = "0" ]; then break; fi; sleep 10; done
  echo "deleted kl-catalogue-asg with its lifecycle hook, the policy kl-cpu-50 and its two alarms"
else
  echo "kl-catalogue-asg: already gone"
fi
# Instances that outlived the group (for example detached by hand) still cost money: terminate them too.
LEFT=$(q ec2 describe-instances --filters Name=tag:aws:autoscaling:groupName,Values=kl-catalogue-asg \
  Name=instance-state-name,Values=pending,running,stopping,stopped --query 'Reservations[].Instances[].InstanceId')
if ! gone "$LEFT"; then
  # shellcheck disable=SC2086
  aws ec2 terminate-instances --instance-ids $LEFT >/dev/null
  echo "terminating instances left from kl-catalogue-asg: $LEFT"
fi
ALL=$(q ec2 describe-instances --filters Name=tag:aws:autoscaling:groupName,Values=kl-catalogue-asg \
  Name=instance-state-name,Values=pending,running,shutting-down,stopping,stopped --query 'Reservations[].Instances[].InstanceId')
if ! gone "$ALL"; then
  # shellcheck disable=SC2086
  aws ec2 wait instance-terminated --instance-ids $ALL
  echo "instances terminated: $ALL"
fi

# 2. The alarm and the launch template
if [ "$(q cloudwatch describe-alarms --alarm-names kl-catalogue-5xx --query 'length(MetricAlarms)')" != "0" ]; then
  aws cloudwatch delete-alarms --alarm-names kl-catalogue-5xx; echo "deleted alarm kl-catalogue-5xx"
else echo "alarm kl-catalogue-5xx: already gone"; fi
STRAY=$(q cloudwatch describe-alarms --alarm-name-prefix TargetTracking-kl-catalogue-asg- --query 'MetricAlarms[].AlarmName')
if ! gone "$STRAY"; then
  # shellcheck disable=SC2086
  aws cloudwatch delete-alarms --alarm-names $STRAY; echo "deleted target tracking alarms left behind"
fi
LT_ID=$(q ec2 describe-launch-templates --filters Name=launch-template-name,Values=kl-catalogue-lt --query 'LaunchTemplates[0].LaunchTemplateId')
if ! gone "$LT_ID"; then
  aws ec2 delete-launch-template --launch-template-id "$LT_ID" >/dev/null
  echo "deleted launch template kl-catalogue-lt ($LT_ID) with all its versions"
else echo "launch template kl-catalogue-lt: already gone"; fi

if [ "${ASG_ONLY:-0}" = "1" ]; then
  rm -rf "$WORK"
  echo "ASG_ONLY=1: kept the base stack. kl-alb and the interface endpoints are still billed by the hour; run ./cleanup.sh when you finish."
  exit 0
fi

# 3. The base
BUCKET=$(q ssm get-parameter --name /kl/catalogue/artifact-bucket --query Parameter.Value 2>/dev/null || echo None)
if gone "$BUCKET"; then BUCKET=$(q s3api list-buckets --query "Buckets[?starts_with(Name, 'kl-artifacts-')].Name | [0]"); fi
if ! gone "$BUCKET"; then aws s3 rm "s3://$BUCKET" --recursive --quiet; echo "emptied bucket $BUCKET"; fi
if aws cloudformation describe-stacks --stack-name KlAsgBase >/dev/null 2>&1; then
  aws cloudformation delete-stack --stack-name KlAsgBase
  echo "deleting stack KlAsgBase: kl-alb, the endpoints, the bucket, kl-app-role and kl-vpc (about five minutes)"
  if aws cloudformation wait stack-delete-complete --stack-name KlAsgBase; then echo "deleted stack KlAsgBase"
  else
    # Usually a rule or route that was changed by hand (the checkpoint practical does that). Retry and skip it;
    # the name-and-tag pass below removes what is left.
    echo "stack KlAsgBase did not delete cleanly; deleting it again and skipping the resources that failed"
    aws cloudformation delete-stack --stack-name KlAsgBase --deletion-mode FORCE_DELETE_STACK
    aws cloudformation wait stack-delete-complete --stack-name KlAsgBase \
      || echo "stack KlAsgBase is still there: read its events in the CloudFormation console, then run cleanup.sh again"
  fi
else echo "stack KlAsgBase: not found"; fi

# Whatever of the base still exists by name and tag
left=0
LB_ARN=$(q elbv2 describe-load-balancers --query "LoadBalancers[?LoadBalancerName=='kl-alb'].LoadBalancerArn | [0]")
if ! gone "$LB_ARN"; then
  aws elbv2 delete-load-balancer --load-balancer-arn "$LB_ARN"
  aws elbv2 wait load-balancers-deleted --load-balancer-arns "$LB_ARN"
  echo "deleted load balancer kl-alb"; left=1
fi
TG_ARN=$(q elbv2 describe-target-groups --query "TargetGroups[?TargetGroupName=='kl-catalogue-tg'].TargetGroupArn | [0]")
if ! gone "$TG_ARN"; then aws elbv2 delete-target-group --target-group-arn "$TG_ARN"; echo "deleted target group kl-catalogue-tg"; left=1; fi
VPC_ID=$(q ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m05 --query 'Vpcs[0].VpcId')
if ! gone "$VPC_ID"; then
  EPS=$(q ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" --query 'VpcEndpoints[].VpcEndpointId')
  if ! gone "$EPS"; then
    # shellcheck disable=SC2086
    aws ec2 delete-vpc-endpoints --vpc-endpoint-ids $EPS >/dev/null
    for _ in $(seq 1 30); do
      if [ "$(q ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" --query "length(VpcEndpoints[?State!='deleted'])")" = "0" ]; then break; fi
      sleep 10
    done
    echo "deleted the VPC endpoints"
  fi
  # A rule that names another group stops that group from being deleted, so empty all of them first.
  SGS=$(q ec2 describe-security-groups --filters "Name=vpc-id,Values=$VPC_ID" --query "SecurityGroups[?GroupName!='default'].GroupId")
  for sg in $SGS; do
    IN=$(aws ec2 describe-security-groups --group-ids "$sg" --query 'SecurityGroups[0].IpPermissions' --output json)
    OUT=$(aws ec2 describe-security-groups --group-ids "$sg" --query 'SecurityGroups[0].IpPermissionsEgress' --output json)
    if [ "$(jq length <<<"$IN")" != "0" ]; then aws ec2 revoke-security-group-ingress --group-id "$sg" --ip-permissions "$IN" >/dev/null; fi
    if [ "$(jq length <<<"$OUT")" != "0" ]; then aws ec2 revoke-security-group-egress --group-id "$sg" --ip-permissions "$OUT" >/dev/null; fi
  done
  for sg in $SGS; do
    for _ in 1 2 3 4 5 6; do if aws ec2 delete-security-group --group-id "$sg" >/dev/null 2>&1; then break; fi; sleep 10; done
  done
  for s in $(q ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[].SubnetId'); do aws ec2 delete-subnet --subnet-id "$s"; done
  for rtb in $(q ec2 describe-route-tables --filters "Name=vpc-id,Values=$VPC_ID" --query 'RouteTables[?!(Associations[?Main])].RouteTableId'); do
    aws ec2 delete-route-table --route-table-id "$rtb"
  done
  for igw in $(q ec2 describe-internet-gateways --filters "Name=attachment.vpc-id,Values=$VPC_ID" --query 'InternetGateways[].InternetGatewayId'); do
    aws ec2 detach-internet-gateway --internet-gateway-id "$igw" --vpc-id "$VPC_ID"
    aws ec2 delete-internet-gateway --internet-gateway-id "$igw"
  done
  aws ec2 delete-vpc --vpc-id "$VPC_ID"
  echo "deleted kl-vpc $VPC_ID with its security groups, subnets, route tables and internet gateway"; left=1
fi
BUCKET=$(q s3api list-buckets --query "Buckets[?starts_with(Name, 'kl-artifacts-')].Name | [0]")
if ! gone "$BUCKET"; then aws s3 rb "s3://$BUCKET" --force >/dev/null; echo "deleted bucket $BUCKET"; left=1; fi
if aws ssm get-parameter --name /kl/catalogue/artifact-bucket >/dev/null 2>&1; then
  aws ssm delete-parameter --name /kl/catalogue/artifact-bucket; echo "deleted parameter /kl/catalogue/artifact-bucket"; left=1
fi
if aws iam get-instance-profile --instance-profile-name kl-app-role >/dev/null 2>&1; then
  for role in $(q iam get-instance-profile --instance-profile-name kl-app-role --query 'InstanceProfile.Roles[].RoleName'); do
    aws iam remove-role-from-instance-profile --instance-profile-name kl-app-role --role-name "$role"
  done
  aws iam delete-instance-profile --instance-profile-name kl-app-role; echo "deleted instance profile kl-app-role"; left=1
fi
if aws iam get-role --role-name kl-app-role >/dev/null 2>&1; then
  for p in $(q iam list-role-policies --role-name kl-app-role --query PolicyNames); do aws iam delete-role-policy --role-name kl-app-role --policy-name "$p"; done
  for arn in $(q iam list-attached-role-policies --role-name kl-app-role --query 'AttachedPolicies[].PolicyArn'); do
    aws iam detach-role-policy --role-name kl-app-role --policy-arn "$arn"
  done
  aws iam delete-role --role-name kl-app-role; echo "deleted role kl-app-role"; left=1
fi
if [ "$left" = "0" ]; then echo "base leftovers by name and tag: none"; fi
rm -rf "$WORK"
exec "$HERE/../tools/sweep.sh"
