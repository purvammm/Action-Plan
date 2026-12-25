#!/usr/bin/env bash
# cleanup.sh: deletes everything the Module 3 lab created, in dependency order, then runs the sweep.
# Finds resources by their tags and names, so it works without any saved state. Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
q() { aws ec2 "$@" --output text; }
VPC_ID=$(q describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m03 --query 'Vpcs[0].VpcId')

IDS=$(q describe-instances --filters Name=tag:lab,Values=m03 Name=instance-state-name,Values=pending,running,stopping,stopped --query 'Reservations[].Instances[].InstanceId')
if [ -n "$IDS" ]; then
  # shellcheck disable=SC2086
  aws ec2 terminate-instances --instance-ids $IDS --query 'TerminatingInstances[].InstanceId' --output text
  # shellcheck disable=SC2086
  aws ec2 wait instance-terminated --instance-ids $IDS; echo "terminated $IDS"
else echo "instances: none"; fi

for a in $(q describe-network-insights-analyses --query 'NetworkInsightsAnalyses[].[NetworkInsightsAnalysisId,NetworkInsightsPathId]' | awk '{print $1":"$2}'); do
  p=${a#*:}
  if [ "$(q describe-network-insights-paths --network-insights-path-ids "$p" --query 'NetworkInsightsPaths[0].Tags[?Key==`lab`].Value | [0]' 2>/dev/null)" = "m03" ]; then
    aws ec2 delete-network-insights-analysis --network-insights-analysis-id "${a%%:*}" >/dev/null
  fi
done
for p in $(q describe-network-insights-paths --query "NetworkInsightsPaths[?length(Tags[?Key=='lab' && Value=='m03'] || \`[]\`) > \`0\`].NetworkInsightsPathId"); do
  aws ec2 delete-network-insights-path --network-insights-path-id "$p" >/dev/null; echo "deleted Reachability Analyzer path $p"
done

if aws iam get-role --role-name kl-m03-instance-role >/dev/null 2>&1; then
  aws iam remove-role-from-instance-profile --instance-profile-name kl-m03-instance-profile --role-name kl-m03-instance-role 2>/dev/null || true
  aws iam delete-instance-profile --instance-profile-name kl-m03-instance-profile 2>/dev/null || true
  aws iam delete-role-policy --role-name kl-m03-instance-role --policy-name read-lab-bucket 2>/dev/null || true
  aws iam detach-role-policy --role-name kl-m03-instance-role --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore 2>/dev/null || true
  aws iam delete-role --role-name kl-m03-instance-role; echo "deleted role and instance profile kl-m03-instance-*"
else echo "instance role: already gone"; fi

if [ "$VPC_ID" != "None" ]; then
  EPS=$(q describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" --query 'VpcEndpoints[?State!=`deleted`].VpcEndpointId')
  if [ -n "$EPS" ]; then
    # shellcheck disable=SC2086
    aws ec2 delete-vpc-endpoints --vpc-endpoint-ids $EPS --query 'length(Unsuccessful)' --output text >/dev/null
    for _ in $(seq 1 60); do
      left=$(q describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" --query 'length(VpcEndpoints[?State!=`deleted`])')
      [ "$left" = "0" ] && break; sleep 5
    done
    echo "deleted VPC endpoints $EPS"
  fi
  for name in kl-vpce-sg kl-db-sg kl-app-sg kl-alb-sg; do   # each one only references groups deleted after it
    id=$(q describe-security-groups --filters "Name=vpc-id,Values=$VPC_ID" "Name=group-name,Values=$name" --query 'SecurityGroups[0].GroupId')
    if [ "$id" != "None" ]; then
      for _ in 1 2 3 4 5 6; do aws ec2 delete-security-group --group-id "$id" >/dev/null 2>&1 && break; sleep 10; done
      echo "deleted security group $name"
    fi
  done
  for s in $(q describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[].SubnetId'); do aws ec2 delete-subnet --subnet-id "$s"; done
  echo "deleted subnets"
  for r in $(q describe-route-tables --filters "Name=vpc-id,Values=$VPC_ID" --query 'RouteTables[?!(Associations[?Main])].RouteTableId'); do
    aws ec2 delete-route-table --route-table-id "$r"
  done
  echo "deleted route tables"
  for g in $(q describe-internet-gateways --filters "Name=attachment.vpc-id,Values=$VPC_ID" --query 'InternetGateways[].InternetGatewayId'); do
    aws ec2 detach-internet-gateway --internet-gateway-id "$g" --vpc-id "$VPC_ID"
    aws ec2 delete-internet-gateway --internet-gateway-id "$g"; echo "deleted internet gateway $g"
  done
  aws ec2 delete-vpc --vpc-id "$VPC_ID"; echo "deleted kl-vpc $VPC_ID"
else echo "kl-vpc: already gone"; fi

BUCKET="kl-m03-$ACCOUNT_ID"
if aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3 rm "s3://$BUCKET" --recursive --quiet; aws s3api delete-bucket --bucket "$BUCKET"; echo "deleted bucket $BUCKET"
else echo "bucket $BUCKET: already gone"; fi
rm -rf "$HERE/work"
exec "$HERE/../tools/sweep.sh"
