#!/usr/bin/env bash
# base-emulator.sh: creates in AWS Emulator what base-cdk deploys in your account, with the same names and tags,
# so that you can rehearse the lab before anything is billed:
#   kl-vpc 10.20.0.0/16: public subnets kl-public (10.20.0.0/24, 10.20.1.0/24) with a route to an internet gateway,
#     isolated app subnets kl-app (10.20.10.0/24, 10.20.11.0/24) with no route out, no NAT gateway;
#   the S3 gateway endpoint on the app route tables (policy: the AL2023 repositories and the JAR bucket), and the
#     interface endpoints ssm, ssmmessages and autoscaling in the first app subnet, behind kl-vpce-sg;
#   kl-alb-sg (80 from anywhere, 8080 out to kl-app-sg), kl-app-sg (8080 from kl-alb-sg), kl-vpce-sg (443 from kl-app-sg);
#   kl-alb (HTTP 80) forwarding to kl-catalogue-tg (instances, HTTP 8080, /health every 10 s, 2 checks either way);
#   the JAR bucket kl-artifacts-<random>, the parameter /kl/catalogue/artifact-bucket and the role kl-app-role.
# It refuses to run against a real account: there, deploy base-cdk instead.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
TAGS="{Key=project,Value=kiranaloop},{Key=lab,Value=m05},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}"
KV=(Key=project,Value=kiranaloop Key=lab,Value=m05 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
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
ALB_SG=$(sg kl-alb-sg "kl-alb: HTTP 80 from the allowed callers, 8080 to the catalogue instances")
APP_SG=$(sg kl-app-sg "kl-catalogue instances: 8080 from kl-alb-sg only")
VPCE_SG=$(sg kl-vpce-sg "Interface endpoints: HTTPS from the catalogue instances")
ALL_OUT='IpProtocol=-1,IpRanges=[{CidrIp=0.0.0.0/0}]'
aws ec2 authorize-security-group-ingress --group-id "$ALB_SG" --ip-permissions 'IpProtocol=tcp,FromPort=80,ToPort=80,IpRanges=[{CidrIp=0.0.0.0/0,Description=HTTP from 0.0.0.0/0}]' >/dev/null
aws ec2 revoke-security-group-egress --group-id "$ALB_SG" --ip-permissions "$ALL_OUT" >/dev/null
aws ec2 authorize-security-group-egress --group-id "$ALB_SG" --ip-permissions "IpProtocol=tcp,FromPort=8080,ToPort=8080,UserIdGroupPairs=[{GroupId=$APP_SG,Description=kl-alb to the catalogue instances}]" >/dev/null
aws ec2 authorize-security-group-ingress --group-id "$APP_SG" --ip-permissions "IpProtocol=tcp,FromPort=8080,ToPort=8080,UserIdGroupPairs=[{GroupId=$ALB_SG,Description=kl-catalogue requests and health checks from kl-alb}]" >/dev/null
aws ec2 revoke-security-group-egress --group-id "$VPCE_SG" --ip-permissions "$ALL_OUT" >/dev/null
aws ec2 authorize-security-group-ingress --group-id "$VPCE_SG" --ip-permissions "IpProtocol=tcp,FromPort=443,ToPort=443,UserIdGroupPairs=[{GroupId=$APP_SG,Description=HTTPS from kl-app-sg}]" >/dev/null
echo "kl-alb-sg $ALB_SG, kl-app-sg $APP_SG, kl-vpce-sg $VPCE_SG"

say "JAR bucket and the parameter /kl/catalogue/artifact-bucket"
BUCKET="kl-artifacts-$(python3 -c 'import secrets; print(secrets.token_hex(4))')"
aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint="$REGION" >/dev/null
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-tagging --bucket "$BUCKET" --tagging "TagSet=[$TAGS]"
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "$(jq -cn --arg b "$BUCKET" '{Version: "2012-10-17", Statement: [{Sid: "TlsOnly",
  Effect: "Deny", Principal: {AWS: "*"}, Action: "s3:*", Resource: ["arn:aws:s3:::\($b)", "arn:aws:s3:::\($b)/*"],
  Condition: {Bool: {"aws:SecureTransport": "false"}}}]}')"
aws ssm put-parameter --name /kl/catalogue/artifact-bucket --type String --value "$BUCKET" --tags "${KV[@]}" \
  --description "Bucket with the kl-catalogue JARs; the launch template's user data reads it at boot" >/dev/null
echo "$BUCKET (Block Public Access on, TLS only), named in /kl/catalogue/artifact-bucket"

say "VPC endpoints: S3 gateway on the app route tables; ssm, ssmmessages and autoscaling in kl-app-1a"
POLICY=$(jq -cn --arg b "$BUCKET" --arg r "$REGION" '{Version: "2012-10-17", Statement: [{Sid: "PackagesAndTheJarOnly",
  Effect: "Allow", Principal: {AWS: "*"}, Action: "s3:GetObject",
  Resource: ["arn:aws:s3:::al2023-repos-\($r)-de612dc2/*", "arn:aws:s3:::\($b)/*"]}]}')
aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --vpc-endpoint-type Gateway --service-name "com.amazonaws.$REGION.s3" \
  --route-table-ids "${APP_RTBS[@]}" --policy-document "$POLICY" --tag-specifications "$(spec vpc-endpoint kl-vpce-s3)" >/dev/null
for svc in ssm ssmmessages autoscaling; do
  aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --vpc-endpoint-type Interface --service-name "com.amazonaws.$REGION.$svc" \
    --subnet-ids "${APP[0]}" --security-group-ids "$VPCE_SG" --private-dns-enabled \
    --tag-specifications "$(spec vpc-endpoint "kl-vpce-$svc")" >/dev/null
done
q ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" --query 'VpcEndpoints[].[VpcEndpointType,ServiceName]' | sort

say "kl-alb (HTTP 80) forwarding to kl-catalogue-tg (instances, HTTP 8080, /health)"
LB_ARN=$(q elbv2 create-load-balancer --name kl-alb --type application --scheme internet-facing --subnets "${PUBLIC[@]}" \
  --security-groups "$ALB_SG" --tags "${KV[@]}" --query 'LoadBalancers[0].LoadBalancerArn')
aws elbv2 modify-load-balancer-attributes --load-balancer-arn "$LB_ARN" \
  --attributes Key=routing.http.drop_invalid_header_fields.enabled,Value=true >/dev/null
TG_ARN=$(q elbv2 create-target-group --name kl-catalogue-tg --protocol HTTP --port 8080 --vpc-id "$VPC_ID" --target-type instance \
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

say "Instance role and instance profile kl-app-role"
aws iam create-role --role-name kl-app-role --tags "${KV[@]}" \
  --description "kl-catalogue instances: Session Manager, read the JAR, report ready to Auto Scaling" \
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
aws iam attach-role-policy --role-name kl-app-role --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam put-role-policy --role-name kl-app-role --policy-name kl-catalogue-boot --policy-document "$(jq -cn --arg b "$BUCKET" \
  --arg r "$REGION" --arg a "$ACCOUNT" '{Version: "2012-10-17", Statement: [
    {Sid: "ReadTheJar", Effect: "Allow", Action: "s3:GetObject", Resource: "arn:aws:s3:::\($b)/kl-catalogue-*.jar"},
    {Sid: "ReportReady", Effect: "Allow", Action: "autoscaling:CompleteLifecycleAction",
     Resource: "arn:aws:autoscaling:\($r):\($a):autoScalingGroup:*:autoScalingGroupName/kl-catalogue-asg"}]}')"
aws iam create-instance-profile --instance-profile-name kl-app-role --tags "${KV[@]}" >/dev/null
aws iam add-role-to-instance-profile --instance-profile-name kl-app-role --role-name kl-app-role
echo "kl-app-role: AmazonSSMManagedInstanceCore plus kl-catalogue-boot (read kl-catalogue-*.jar, complete the launch hook)"
