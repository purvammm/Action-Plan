#!/usr/bin/env bash
# build-vpc.sh: builds the KiranaLoop VPC (Module 3 lab) with the AWS CLI.
#
# kl-vpc 10.20.0.0/16 in ap-south-1a and ap-south-1b:
#   public   10.20.0.0/24  10.20.1.0/24   route 0.0.0.0/0 -> internet gateway
#   private  10.20.10.0/24 10.20.11.0/24  local + S3 gateway endpoint (no NAT, no internet route)
#   isolated 10.20.20.0/24 10.20.21.0/24  local only
# plus kl-alb-sg, kl-app-sg, kl-db-sg and kl-vpce-sg, interface endpoints for Session Manager
# (ssm and ssmmessages; ec2messages too with EC2MESSAGES=1) in ap-south-1a only, a bucket with one
# object, and a t4g.micro instance in the private subnet with no public IP and an SSM instance role.
# Safe to run again: it reuses resources tagged lab=m03 that already exist.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
INSTANCE_TYPE="${INSTANCE_TYPE:-t4g.micro}"
AMI_PARAM="${AMI_PARAM:-/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64}"
BUCKET="kl-m03-$ACCOUNT_ID"
mkdir -p "$HERE/work"
say() { printf '== %s\n' "$*"; }
tags() { echo "ResourceType=$1,Tags=[{Key=Name,Value=$2},{Key=project,Value=kiranaloop},{Key=lab,Value=m03},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}]"; }
find_id() {   # find_id describe-command query-path Name
  aws ec2 "$1" --filters "Name=tag:Name,Values=$3" Name=tag:lab,Values=m03 --query "$2" --output text
}

say "VPC kl-vpc"
VPC_ID=$(find_id describe-vpcs 'Vpcs[0].VpcId' kl-vpc)
if [ "$VPC_ID" = "None" ]; then
  VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "$(tags vpc kl-vpc)" --query Vpc.VpcId --output text)
  aws ec2 wait vpc-available --vpc-ids "$VPC_ID"
fi
aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-support '{"Value":true}'
aws ec2 modify-vpc-attribute --vpc-id "$VPC_ID" --enable-dns-hostnames '{"Value":true}'
echo "$VPC_ID"

say "Subnets"
subnet() {   # subnet NAME CIDR AZ
  local id
  id=$(find_id describe-subnets 'Subnets[0].SubnetId' "$1")
  if [ "$id" = "None" ]; then
    id=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block "$2" --availability-zone "$3" \
      --tag-specifications "$(tags subnet "$1")" --query Subnet.SubnetId --output text)
  fi
  echo "$id"
}
PUB_A=$(subnet kl-public-1a 10.20.0.0/24 ap-south-1a);    PUB_B=$(subnet kl-public-1b 10.20.1.0/24 ap-south-1b)
APP_A=$(subnet kl-private-1a 10.20.10.0/24 ap-south-1a);  APP_B=$(subnet kl-private-1b 10.20.11.0/24 ap-south-1b)
DATA_A=$(subnet kl-isolated-1a 10.20.20.0/24 ap-south-1a); DATA_B=$(subnet kl-isolated-1b 10.20.21.0/24 ap-south-1b)
printf '%s\n' "public $PUB_A $PUB_B" "private $APP_A $APP_B" "isolated $DATA_A $DATA_B"

say "Internet gateway and route tables"
IGW_ID=$(find_id describe-internet-gateways 'InternetGateways[0].InternetGatewayId' kl-igw)
if [ "$IGW_ID" = "None" ]; then
  IGW_ID=$(aws ec2 create-internet-gateway --tag-specifications "$(tags internet-gateway kl-igw)" --query InternetGateway.InternetGatewayId --output text)
  aws ec2 attach-internet-gateway --internet-gateway-id "$IGW_ID" --vpc-id "$VPC_ID"
fi
route_table() {   # route_table NAME SUBNET...
  local name=$1 id s
  shift
  id=$(find_id describe-route-tables 'RouteTables[0].RouteTableId' "$name")
  if [ "$id" = "None" ]; then
    id=$(aws ec2 create-route-table --vpc-id "$VPC_ID" --tag-specifications "$(tags route-table "$name")" --query RouteTable.RouteTableId --output text)
  fi
  for s in "$@"; do aws ec2 associate-route-table --route-table-id "$id" --subnet-id "$s" --query AssociationId --output text >/dev/null 2>&1 || true; done
  echo "$id"
}
RTB_PUB=$(route_table kl-rtb-public "$PUB_A" "$PUB_B")
aws ec2 create-route --route-table-id "$RTB_PUB" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW_ID" --query Return --output text >/dev/null 2>&1 || true
RTB_APP=$(route_table kl-rtb-private "$APP_A" "$APP_B")
# EXERCISE 1: create the isolated route table kl-rtb-isolated for DATA_A and DATA_B (route_table function),
# store its ID in RTB_DATA, and give it no routes beyond the local route.
RTB_DATA=""
printf '%s\n' "igw $IGW_ID" "public $RTB_PUB (0.0.0.0/0 -> igw)" "private $RTB_APP (local + S3 endpoint)" "isolated $RTB_DATA (local only)"

say "Security groups"
sg() {   # sg NAME DESCRIPTION
  local id
  id=$(aws ec2 describe-security-groups --filters "Name=vpc-id,Values=$VPC_ID" "Name=group-name,Values=$1" --query 'SecurityGroups[0].GroupId' --output text)
  if [ "$id" = "None" ]; then
    id=$(aws ec2 create-security-group --group-name "$1" --description "$2" --vpc-id "$VPC_ID" \
      --tag-specifications "$(tags security-group "$1")" --query GroupId --output text)
  fi
  echo "$id"
}
allow() { aws ec2 authorize-security-group-ingress --group-id "$1" "${@:2}" >/dev/null 2>&1 || true; }
ALB_SG=$(sg kl-alb-sg "KiranaLoop load balancer"); APP_SG=$(sg kl-app-sg "KiranaLoop app tier")
DB_SG=$(sg kl-db-sg "KiranaLoop data tier");      VPCE_SG=$(sg kl-vpce-sg "KiranaLoop interface endpoints")
allow "$ALB_SG" --protocol tcp --port 443 --cidr 0.0.0.0/0
allow "$APP_SG" --protocol tcp --port 8080 --source-group "$ALB_SG"
allow "$DB_SG" --protocol tcp --port 5432 --source-group "$APP_SG"
# EXERCISE 2: let the app tier reach the interface endpoints: kl-vpce-sg must accept TCP 443 from kl-app-sg.
printf '%s\n' "kl-alb-sg $ALB_SG" "kl-app-sg $APP_SG" "kl-db-sg $DB_SG" "kl-vpce-sg $VPCE_SG"

say "VPC endpoints"
endpoint() {   # endpoint SERVICE TYPE NAME
  local id
  id=$(aws ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" "Name=service-name,Values=com.amazonaws.$REGION.$1" \
    "Name=vpc-endpoint-state,Values=pending,available" --query 'VpcEndpoints[0].VpcEndpointId' --output text)
  if [ "$id" != "None" ]; then echo "$id"; return; fi
  if [ "$2" = "Gateway" ]; then
    aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --service-name "com.amazonaws.$REGION.$1" --route-table-ids "$RTB_APP" \
      --tag-specifications "$(tags vpc-endpoint "$3")" --query VpcEndpoint.VpcEndpointId --output text
  else
    aws ec2 create-vpc-endpoint --vpc-id "$VPC_ID" --vpc-endpoint-type Interface --service-name "com.amazonaws.$REGION.$1" \
      --subnet-ids "$APP_A" --security-group-ids "$VPCE_SG" --private-dns-enabled \
      --tag-specifications "$(tags vpc-endpoint "$3")" --query VpcEndpoint.VpcEndpointId --output text
  fi
}
# EXERCISE 3: create the S3 gateway endpoint (endpoint function, type Gateway, name kl-vpce-s3) so the private
# route table gets the prefix-list route. Without it the instance cannot reach S3: there is no NAT.
INTERFACE="ssm ssmmessages"
if [ "${EC2MESSAGES:-0}" = "1" ]; then INTERFACE="$INTERFACE ec2messages"; fi
for svc in $INTERFACE; do endpoint "$svc" Interface "kl-vpce-$svc"; done

say "Bucket $BUCKET"
if ! aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$REGION" >/dev/null
fi
aws s3api put-bucket-tagging --bucket "$BUCKET" \
  --tagging "TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m03},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}]"
printf 'Hello from the KiranaLoop private subnet\n' >"$HERE/work/hello.txt"
aws s3 cp "$HERE/work/hello.txt" "s3://$BUCKET/hello.txt" --only-show-errors
echo "s3://$BUCKET/hello.txt"

say "Instance role kl-m03-instance-role"
if ! aws iam get-role --role-name kl-m03-instance-role >/dev/null 2>&1; then
  aws iam create-role --role-name kl-m03-instance-role --tags Key=project,Value=kiranaloop Key=lab,Value=m03 Key=owner,Value=purvam \
    --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' \
    --query Role.Arn --output text
  aws iam attach-role-policy --role-name kl-m03-instance-role --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
  aws iam create-instance-profile --instance-profile-name kl-m03-instance-profile --query InstanceProfile.Arn --output text
  aws iam add-role-to-instance-profile --instance-profile-name kl-m03-instance-profile --role-name kl-m03-instance-role
  sleep "${IAM_WAIT:-15}"   # a new instance profile takes a few seconds before EC2 can use it
fi
aws iam put-role-policy --role-name kl-m03-instance-role --policy-name read-lab-bucket --policy-document \
  "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:ListBucket\",\"s3:GetObject\"],\"Resource\":[\"arn:aws:s3:::$BUCKET\",\"arn:aws:s3:::$BUCKET/*\"]}]}"

say "Instance kl-m03-app"
INSTANCE_ID=$(aws ec2 describe-instances --filters Name=tag:Name,Values=kl-m03-app Name=tag:lab,Values=m03 \
  Name=instance-state-name,Values=pending,running --query 'Reservations[0].Instances[0].InstanceId' --output text)
if [ "$INSTANCE_ID" = "None" ]; then
  AMI_ID=$(aws ssm get-parameter --name "$AMI_PARAM" --query Parameter.Value --output text)
  INSTANCE_ID=$(aws ec2 run-instances --image-id "$AMI_ID" --instance-type "$INSTANCE_TYPE" --subnet-id "$APP_A" \
    --security-group-ids "$APP_SG" --no-associate-public-ip-address --iam-instance-profile Name=kl-m03-instance-profile \
    --metadata-options HttpTokens=required,HttpEndpoint=enabled \
    --block-device-mappings 'DeviceName=/dev/xvda,Ebs={VolumeSize=8,VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}' \
    --tag-specifications "$(tags instance kl-m03-app)" "$(tags volume kl-m03-app-root)" \
    --query 'Instances[0].InstanceId' --output text)
fi
aws ec2 wait instance-running --instance-ids "$INSTANCE_ID"
aws ec2 describe-instances --instance-ids "$INSTANCE_ID" \
  --query 'Reservations[0].Instances[0].[InstanceId,InstanceType,Placement.AvailabilityZone,PrivateIpAddress,PublicIpAddress || `"none"`]' --output text
say "Done. Session Manager needs a few minutes after first boot: run ./verify.sh, then connect with"
echo "aws ssm start-session --target $INSTANCE_ID"
