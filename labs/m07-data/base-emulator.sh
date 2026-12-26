#!/usr/bin/env bash
# base-emulator.sh: builds the lab's base network in AWS Emulator with plain CLI calls, because the emulator's
# CloudFormation runs only part of what base-cdk synthesises. In your account, deploy base-cdk instead.
#   kl-vpc 10.20.0.0/16 with the isolated subnets kl-app (10.20.10.0/24, 10.20.11.0/24) and kl-data
#   (10.20.20.0/24, 10.20.21.0/24); the security groups kl-app-sg, kl-db-sg (5432 from kl-app-sg only) and
#   kl-vpce-sg; and the DB subnet group kl-db-subnets over the two kl-data subnets.
# Left out, because the emulator does not need them: the Session Manager endpoints and the instance kl-db-tunnel.
# AWS Emulator's databases listen on 127.0.0.1, so you reach them without a tunnel.
# Safe to run twice: it reuses what exists.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
if [ "$ON_EMULATOR" != "1" ]; then
  echo "base-emulator.sh is for AWS Emulator only (this shell talks to account $ACCOUNT). Deploy base-cdk instead:" >&2
  echo "  (cd base-cdk && cdk deploy)" >&2
  exit 1
fi
TAGSPEC() { printf 'ResourceType=%s,Tags=[{Key=Name,Value=%s},{Key=project,Value=kiranaloop},{Key=lab,Value=m07},{Key=owner,Value=purvam},{Key=expires,Value=%s}]' "$1" "$2" "$EXPIRES"; }

VPC=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m07 --query 'Vpcs[0].VpcId' --output text)
if [ "$VPC" = "None" ]; then
  VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "$(TAGSPEC vpc kl-vpc)" --query Vpc.VpcId --output text)
fi
echo "kl-vpc: $VPC (10.20.0.0/16)"

subnet() {   # name cidr az
  local id
  id=$(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC" "Name=cidr-block,Values=$2" --query 'Subnets[0].SubnetId' --output text)
  if [ "$id" = "None" ]; then
    id=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block "$2" --availability-zone "$3" \
      --tag-specifications "$(TAGSPEC subnet "$1")" --query Subnet.SubnetId --output text)
  fi
  echo "$id"
}
APP_A=$(subnet kl-app-1a 10.20.10.0/24 ap-south-1a)
APP_B=$(subnet kl-app-1b 10.20.11.0/24 ap-south-1b)
DATA_A=$(subnet kl-data-1a 10.20.20.0/24 ap-south-1a)
DATA_B=$(subnet kl-data-1b 10.20.21.0/24 ap-south-1b)
echo "subnets: kl-app $APP_A $APP_B, kl-data $DATA_A $DATA_B"

group() {   # name description
  local id
  id=$(aws ec2 describe-security-groups --filters "Name=vpc-id,Values=$VPC" "Name=group-name,Values=$1" --query 'SecurityGroups[0].GroupId' --output text)
  if [ "$id" = "None" ]; then
    id=$(aws ec2 create-security-group --vpc-id "$VPC" --group-name "$1" --description "$2" \
      --tag-specifications "$(TAGSPEC security-group "$1")" --query GroupId --output text)
  fi
  echo "$id"
}
APP_SG=$(group kl-app-sg "kl-db-tunnel and the app tier: out to kl-db-sg on 5432 and to the endpoints on 443")
DB_SG=$(group kl-db-sg "kl-reporting: PostgreSQL 5432 from kl-app-sg only")
VPCE_SG=$(group kl-vpce-sg "Session Manager endpoints: HTTPS 443 from kl-app-sg")
rule() {   # group port source
  aws ec2 authorize-security-group-ingress --group-id "$1" \
    --ip-permissions "IpProtocol=tcp,FromPort=$2,ToPort=$2,UserIdGroupPairs=[{GroupId=$3}]" > /dev/null 2>&1 || true
}
rule "$DB_SG" 5432 "$APP_SG"
rule "$VPCE_SG" 443 "$APP_SG"
echo "security groups: kl-app-sg $APP_SG, kl-db-sg $DB_SG (5432 from kl-app-sg), kl-vpce-sg $VPCE_SG (443 from kl-app-sg)"

if ! aws rds describe-db-subnet-groups --db-subnet-group-name kl-db-subnets > /dev/null 2>&1; then
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws rds create-db-subnet-group --db-subnet-group-name kl-db-subnets \
    --db-subnet-group-description "KiranaLoop isolated data subnets (Module 7 lab)" \
    --subnet-ids "$DATA_A" "$DATA_B" --tags $TAGS_CLI > /dev/null
fi
# shellcheck disable=SC2016  # the backticks are a JMESPath literal, not a shell expansion
aws rds describe-db-subnet-groups --db-subnet-group-name kl-db-subnets \
  --query 'DBSubnetGroups[0].[DBSubnetGroupName, join(`, `, Subnets[].SubnetAvailabilityZone.Name)]' --output text \
  | awk '{ print "DB subnet group: " $1 " in " $2 " " $3 }'
echo "base ready in AWS Emulator (no endpoints and no kl-db-tunnel: connect.sh reaches the databases directly)"
