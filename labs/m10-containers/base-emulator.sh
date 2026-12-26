#!/usr/bin/env bash
# base-emulator.sh: creates in AWS Emulator what base-cdk deploys in your account, with the same names and tags,
# so that you can rehearse the lab before anything is billed:
#   kl-vpc 10.20.0.0/16: public subnets kl-public (10.20.0.0/24, 10.20.1.0/24) with a route to an internet gateway,
#     isolated app subnets kl-app (10.20.10.0/24, 10.20.11.0/24) with no route out, no NAT gateway;
#   the S3 gateway endpoint on the app route tables (policy: the ECR layer bucket only), and the interface endpoints
#     ecr.api, ecr.dkr and logs in the first app subnet, behind kl-vpce-sg;
#   kl-alb-sg (80 from anywhere, 8080 out to kl-app-sg), kl-app-sg (8080 from kl-alb-sg), kl-vpce-sg (443 from kl-app-sg);
#   kl-alb (HTTP 80) forwarding to kl-catalogue-tg (target type ip, HTTP 8080, /health every 10 s, 2 checks either way);
#   the log group /ecs/kl-catalogue (14 days) and the task execution role kl-ecs-execution-role.
# It refuses to run against a real account: there, deploy base-cdk instead.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
TAGS="{Key=project,Value=kiranaloop},{Key=lab,Value=m10},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}"
# shellcheck disable=SC2054  # each element is one Key=...,Value=... argument; the commas belong to it
KV=(Key=project,Value=kiranaloop Key=lab,Value=m10 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
say() { printf '== %s\n' "$*"; }
q() { aws "$@" --output text; }
spec() { printf 'ResourceType=%s,Tags=[{Key=Name,Value=%s},%s%s]' "$1" "$2" "$TAGS" "${3:+,$3}"; }

ACCOUNT=$(q sts get-caller-identity --query Account)
if [ "$ACCOUNT" != "000000000000" ]; then
  echo "This script is only for AWS Emulator (account 000000000000). In your account: cd base-cdk && cdk deploy." >&2
  exit 1
fi
if [ "$(q elbv2 describe-load-balancers --query "length(LoadBalancers[?LoadBalancerName=='kl-alb'])")" != "0" ]; then
  echo "kl-alb already exists in AWS Emulator: nothing to do."; exit 0
fi

say "kl-vpc: public and app subnets in two AZs, an internet gateway, no NAT gateway"
VPC_ID=$(q ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "$(spec vpc kl-vpc)" --query Vpc.VpcId)
aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-support '{"Value":true}'
aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-hostnames '{"Value":true}'
IGW_ID=$(q ec2 create-internet-gateway --tag-specifications "$(spec internet-gateway kl-igw)" --query InternetGateway.InternetGatewayId)
aws ec2 attach-internet-gateway --vpc-id "$VPC_ID" --internet-gateway-id "$IGW_ID"
PUBLIC=(); APP=(); APP_RTBS=()
for row in public:a:10.20.0.0/24 public:b:10.20.1.0/24 app:a:10.20.10.0/24 app:b:10.20.11.0/24; do
  IFS=: read -r group az cidr <<<"$row"
  if [ "$group" = public ]; then type=Public; else type=Isolated; fi
  subnet=$(q ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block "$cidr" --availability-zone "$REGION$az" --query Subnet.SubnetId \
    --tag-specifications "$(spec subnet "kl-$group-1$az" "{Key=aws-cdk:subnet-name,Value=kl-$group},{Key=aws-cdk:subnet-type,Value=$type}")")
  rtb=$(q ec2 create-route-table --vpc-id "$VPC_ID" --tag-specifications "$(spec route-table "kl-rtb-$group-1$az")" --query RouteTable.RouteTableId)
  aws ec2 associate-route-table --route-table-id "$rtb" --subnet-id "$subnet" >/dev/null
  if [ "$group" = public ]; then
    aws ec2 create-route --route-table-id "$rtb" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" >/dev/null
    PUBLIC+=("$subnet")
  else
    APP+=("$subnet"); APP_RTBS+=("$rtb")
  fi
done
echo "$VPC_ID: public subnets ${PUBLIC[*]}, app subnets ${APP[*]}"

say "Security groups kl-alb-sg, kl-app-sg and kl-vpce-sg"
sg() { q ec2 create-security-group --vpc-id "$VPC_ID" --group-name "$1" --description "$2" --tag-specifications "$(spec security-group "$1")" --query GroupId; }
ALB_SG=$(sg kl-alb-sg "kl-alb: HTTP 80 from the allowed callers, 8080 to the catalogue tasks")
APP_SG=$(sg kl-app-sg "kl-catalogue tasks: 8080 from kl-alb-sg only")
VPCE_SG=$(sg kl-vpce-sg "Interface endpoints: HTTPS from the catalogue tasks")
ALL_OUT='IpProtocol=-1,IpRanges=[{CidrIp=0.0.0.0/0}]'
aws ec2 authorize-security-group-ingress --group-id "$ALB_SG" --ip-permissions 'IpProtocol=tcp,FromPort=80,ToPort=80,IpRanges=[{CidrIp=0.0.0.0/0,Description=HTTP from 0.0.0.0/0}]' >/dev/null
aws ec2 revoke-security-group-egress --group-id "$ALB_SG" --ip-permissions "$ALL_OUT" >/dev/null
aws ec2 authorize-security-group-egress --group-id "$ALB_SG" --ip-permissions "IpProtocol=tcp,FromPort=8080,ToPort=8080,UserIdGroupPairs=[{GroupId=$APP_SG,Description=kl-alb to the catalogue tasks}]" >/dev/null
aws ec2 authorize-security-group-ingress --group-id "$APP_SG" --ip-permissions "IpProtocol=tcp,FromPort=8080,ToPort=8080,UserIdGroupPairs=[{GroupId=$ALB_SG,Description=kl-catalogue requests and health checks from kl-alb}]" >/dev/null
aws ec2 revoke-security-group-egress --group-id "$VPCE_SG" --ip-permissions "$ALL_OUT" >/dev/null
aws ec2 authorize-security-group-ingress --group-id "$VPCE_SG" --ip-permissions "IpProtocol=tcp,FromPort=443,ToPort=443,UserIdGroupPairs=[{GroupId=$APP_SG,Description=HTTPS from kl-app-sg}]" >/dev/null
echo "kl-alb-sg $ALB_SG, kl-app-sg $APP_SG, kl-vpce-sg $VPCE_SG"

say "VPC endpoints: S3 gateway on the app route tables; ecr.api, ecr.dkr and logs in kl-app-1a"
POLICY=$(jq -cn --arg r "$REGION" '{Version: "2012-10-17", Statement: [{Sid: "EcrImageLayersOnly",
  Effect: "Allow", Principal: {AWS: "*"}, Action: "s3:GetObject", Resource: "arn:aws:s3:::prod-\($r)-starport-layer-bucket/*"}]}')
aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --vpc-endpoint-type Gateway --service-name "com.amazonaws.$REGION.s3" \
  --route-table-ids "${APP_RTBS[@]}" --policy-document "$POLICY" --tag-specifications "$(spec vpc-endpoint kl-vpce-s3)" >/dev/null
for svc in ecr.api ecr.dkr logs; do
  aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --vpc-endpoint-type Interface --service-name "com.amazonaws.$REGION.$svc" \
    --subnet-ids "${APP[0]}" --security-group-ids "$VPCE_SG" --private-dns-enabled \
    --tag-specifications "$(spec vpc-endpoint "kl-vpce-${svc/./-}")" >/dev/null
done
q ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" --query 'VpcEndpoints[].[VpcEndpointType,ServiceName]' | sort

say "kl-alb (HTTP 80) forwarding to kl-catalogue-tg (target type ip, HTTP 8080, /health)"
LB_ARN=$(q elbv2 create-load-balancer --name kl-alb --type application --scheme internet-facing --subnets "${PUBLIC[@]}" \
  --security-groups "$ALB_SG" --tags "${KV[@]}" --query 'LoadBalancers[0].LoadBalancerArn')
aws elbv2 modify-load-balancer-attributes --load-balancer-arn "$LB_ARN" \
  --attributes Key=routing.http.drop_invalid_header_fields.enabled,Value=true >/dev/null
TG_ARN=$(q elbv2 create-target-group --name kl-catalogue-tg --protocol HTTP --port 8080 --vpc-id "$VPC_ID" --target-type ip \
  --health-check-protocol HTTP --health-check-path /health --health-check-interval-seconds 10 --health-check-timeout-seconds 5 \
  --healthy-threshold-count 2 --unhealthy-threshold-count 2 --matcher HttpCode=200 --tags "${KV[@]}" \
  --query 'TargetGroups[0].TargetGroupArn')
aws elbv2 modify-target-group-attributes --target-group-arn "$TG_ARN" \
  --attributes Key=deregistration_delay.timeout_seconds,Value=30 >/dev/null
aws elbv2 create-listener --load-balancer-arn "$LB_ARN" --protocol HTTP --port 80 \
  --default-actions "Type=forward,TargetGroupArn=$TG_ARN" >/dev/null
q elbv2 describe-load-balancers --load-balancer-arns "$LB_ARN" --query 'LoadBalancers[0].[LoadBalancerName,Scheme,State.Code,DNSName]'
q elbv2 describe-target-groups --target-group-arns "$TG_ARN" \
  --query 'TargetGroups[0].[TargetGroupName,TargetType,Protocol,Port,HealthCheckPath,HealthCheckIntervalSeconds,HealthyThresholdCount,UnhealthyThresholdCount]'

say "Log group /ecs/kl-catalogue (14 days) and the task execution role kl-ecs-execution-role"
aws logs create-log-group --log-group-name /ecs/kl-catalogue --tags "project=kiranaloop,lab=m10,owner=purvam,expires=$EXPIRES"
aws logs put-retention-policy --log-group-name /ecs/kl-catalogue --retention-in-days 14
aws iam create-role --role-name kl-ecs-execution-role --tags "${KV[@]}" \
  --description "ECS task execution role for kl-catalogue: pull images from ECR and write logs to CloudWatch" \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ecs-tasks.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
aws iam attach-role-policy --role-name kl-ecs-execution-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy
q logs describe-log-groups --log-group-name-prefix /ecs/kl-catalogue --query 'logGroups[0].[logGroupName,retentionInDays]'
q iam list-attached-role-policies --role-name kl-ecs-execution-role --query 'AttachedPolicies[0].PolicyName' \
  | sed 's/^/kl-ecs-execution-role: /'
