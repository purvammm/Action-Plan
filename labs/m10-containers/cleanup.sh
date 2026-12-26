#!/usr/bin/env bash
# cleanup.sh: deletes everything the Module 10 lab created, newest first, then runs the sweep.
#   1. the service kl-catalogue: scaled to zero tasks first, so nothing starts replacements, then deleted
#   2. every revision of the task definition family kl-catalogue: deregistered, then deleted
#   3. the cluster kl-cluster
#   4. every image in the repository kl-catalogue, then the repository
#   5. the base stack KlContainersBase, then any part of the base that still exists by name and tag (the AWS Emulator
#      rehearsal builds the base without CloudFormation)
# Finds everything by name and tag, so it works without saved state. Safe to run twice.
#   SERVICE_ONLY=1 ./cleanup.sh   deletes only 1 to 4 and keeps the base, which is still billed by the hour
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$HERE/work"
q() { aws "$@" --output text; }
gone() { [ -z "$1" ] || [ "$1" = "None" ]; }
# Deleted ECS clusters, services and task definitions can stay visible for a while (INACTIVE). Removing the lab's
# tags first keeps them out of the sweep's search for project=kiranaloop.
untag() { aws ecs untag-resource --resource-arn "$1" --tag-keys project lab owner expires >/dev/null 2>&1 || true; }
VPC_ID=$(q ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m10 --query 'Vpcs[0].VpcId')

# 1. The service
ACTIVE=$(q ecs describe-services --cluster kl-cluster --services kl-catalogue \
  --query "length(services[?status=='ACTIVE'])" 2>/dev/null || echo 0)
if [ "$ACTIVE" = "1" ]; then
  aws ecs update-service --cluster kl-cluster --service kl-catalogue --desired-count 0 >/dev/null
  echo "scaled kl-catalogue to 0 tasks; waiting for them to stop"
  aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue \
    || echo "kl-catalogue is not stable yet; deleting it anyway"
  untag "$(q ecs describe-services --cluster kl-cluster --services kl-catalogue --query 'services[0].serviceArn')"
  aws ecs delete-service --cluster kl-cluster --service kl-catalogue --force >/dev/null
  aws ecs wait services-inactive --cluster kl-cluster --services kl-catalogue || true
  echo "deleted service kl-catalogue"
else
  echo "service kl-catalogue: already gone"
fi
# Tasks started by hand with run-task are not part of the service: stop them too.
if [ "$(q ecs describe-clusters --clusters kl-cluster --query "length(clusters[?status=='ACTIVE'])")" = "1" ]; then
  LEFT=$(q ecs list-tasks --cluster kl-cluster --desired-status RUNNING --query taskArns)
  for t in $LEFT; do
    if ! gone "$t"; then aws ecs stop-task --cluster kl-cluster --task "$t" --reason "lab cleanup" >/dev/null; echo "stopped task ${t##*/}"; fi
  done
fi
# Each stopped task gives its network interface back a little later; the subnets and groups cannot go before that.
if ! gone "$VPC_ID"; then
  for _ in $(seq 1 36); do
    ENIS=$(q ec2 describe-network-interfaces --filters "Name=vpc-id,Values=$VPC_ID" \
      --query "NetworkInterfaces[?starts_with(Description, 'arn:aws:ecs:')].NetworkInterfaceId")
    if gone "$ENIS"; then break; fi
    sleep 5
  done
  if ! gone "${ENIS:-}"; then echo "task network interfaces still attached: $ENIS (the base deletion retries them)"; fi
fi

# 2. The task definition revisions
for arn in $(q ecs list-task-definitions --family-prefix kl-catalogue --status ACTIVE --query taskDefinitionArns); do
  if ! gone "$arn"; then
    untag "$arn"
    aws ecs deregister-task-definition --task-definition "$arn" >/dev/null
    echo "deregistered ${arn##*/}"
  fi
done
INACTIVE=$(q ecs list-task-definitions --family-prefix kl-catalogue --status INACTIVE --query taskDefinitionArns)
if ! gone "$INACTIVE"; then
  # DeleteTaskDefinitions takes at most 10 revisions per call.
  # shellcheck disable=SC2086
  printf '%s\n' $INACTIVE | xargs -n 10 aws ecs delete-task-definitions --output text --query 'taskDefinitions[].[family,revision]' --task-definitions \
    | awk '{ printf "deleted task definition %s:%s\n", $1, $2 }'
fi

# 3. The cluster
if [ "$(q ecs describe-clusters --clusters kl-cluster --query "length(clusters[?status=='ACTIVE'])")" = "1" ]; then
  untag "$(q ecs describe-clusters --clusters kl-cluster --query 'clusters[0].clusterArn')"
  aws ecs delete-cluster --cluster kl-cluster >/dev/null
  echo "deleted cluster kl-cluster"
else
  echo "cluster kl-cluster: already gone"
fi

# 4. The images, then the repository
if aws ecr describe-repositories --repository-names kl-catalogue >/dev/null 2>&1; then
  IDS=$(aws ecr list-images --repository-name kl-catalogue --query 'imageIds' --output json)
  if [ "$(jq length <<<"$IDS")" != "0" ]; then
    jq -c '. as $all | range(0; length; 100) | $all[.:(. + 100)]' <<<"$IDS" | while read -r chunk; do
      aws ecr batch-delete-image --repository-name kl-catalogue --image-ids "$chunk" --output json \
        | jq -r '"deleted \(.imageIds | length) image ID(s) from kl-catalogue\(if (.failures | length) > 0 then ", \(.failures | length) failure(s)" else "" end)"'
    done
  fi
  aws ecr delete-repository --repository-name kl-catalogue --force >/dev/null
  echo "deleted repository kl-catalogue"
else
  echo "repository kl-catalogue: already gone"
fi

if [ "${SERVICE_ONLY:-0}" = "1" ]; then
  rm -rf "$WORK"
  echo "SERVICE_ONLY=1: kept the base. kl-alb and the interface endpoints are still billed by the hour; run ./cleanup.sh when you finish."
  exit 0
fi

# 5. The base
if aws cloudformation describe-stacks --stack-name KlContainersBase >/dev/null 2>&1; then
  aws cloudformation delete-stack --stack-name KlContainersBase
  echo "deleting stack KlContainersBase: kl-alb, the endpoints, the log group, the role and kl-vpc (about five minutes)"
  if aws cloudformation wait stack-delete-complete --stack-name KlContainersBase; then echo "deleted stack KlContainersBase"
  else
    # Usually a task network interface that was still attached, or a rule changed by hand. Retry and skip it;
    # the name-and-tag pass below removes what is left.
    echo "stack KlContainersBase did not delete cleanly; deleting it again and skipping the resources that failed"
    aws cloudformation delete-stack --stack-name KlContainersBase --deletion-mode FORCE_DELETE_STACK
    aws cloudformation wait stack-delete-complete --stack-name KlContainersBase \
      || echo "stack KlContainersBase is still there: read its events in the CloudFormation console, then run cleanup.sh again"
  fi
else echo "stack KlContainersBase: not found"; fi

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
VPC_ID=$(q ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m10 --query 'Vpcs[0].VpcId')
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
if [ "$(q logs describe-log-groups --log-group-name-prefix /ecs/kl-catalogue --query "length(logGroups[?logGroupName=='/ecs/kl-catalogue'])")" != "0" ]; then
  aws logs delete-log-group --log-group-name /ecs/kl-catalogue; echo "deleted log group /ecs/kl-catalogue"; left=1
fi
if aws iam get-role --role-name kl-ecs-execution-role >/dev/null 2>&1; then
  for p in $(q iam list-role-policies --role-name kl-ecs-execution-role --query PolicyNames); do
    aws iam delete-role-policy --role-name kl-ecs-execution-role --policy-name "$p"
  done
  for arn in $(q iam list-attached-role-policies --role-name kl-ecs-execution-role --query 'AttachedPolicies[].PolicyArn'); do
    aws iam detach-role-policy --role-name kl-ecs-execution-role --policy-arn "$arn"
  done
  aws iam delete-role --role-name kl-ecs-execution-role; echo "deleted role kl-ecs-execution-role"; left=1
fi
if [ "$left" = "0" ]; then echo "base leftovers by name and tag: none"; fi
rm -rf "$WORK"
exec "$HERE/../tools/sweep.sh"
