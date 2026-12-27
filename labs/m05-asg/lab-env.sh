# shellcheck shell=bash
# shellcheck disable=SC2034  # the variables set here are for the shell that sources this file
# lab-env.sh: source it (source ./lab-env.sh) to find this lab's resources by name and tag and set, in your shell:
#   ACCOUNT, ON_EMULATOR          the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   VPC_ID                        kl-vpc (tag lab=m05)
#   APP_SUBNETS, PUBLIC_SUBNETS   comma-separated IDs of the kl-app and kl-public subnets, in AZ order
#   ALB_SG, APP_SG, VPCE_SG       kl-alb-sg, kl-app-sg, kl-vpce-sg
#   LB_ARN, LB_DIM, ALB_DNS       kl-alb, its CloudWatch dimension value (app/kl-alb/...) and its DNS name
#   TG_ARN                        kl-catalogue-tg
#   BUCKET                        the JAR bucket, read from the parameter /kl/catalogue/artifact-bucket
# A name that does not exist yet reads "None" (an empty list for the subnets). It only reads; it never changes anything.
# The other scripts of the lab source it too.
LAB_REGION="${AWS_REGION:-ap-south-1}"
# AWS Emulator (and some company proxies) use their own certificate authority: let curl trust the same bundle as the CLI.
if [ -n "${AWS_CA_BUNDLE:-}" ]; then export CURL_CA_BUNDLE="$AWS_CA_BUNDLE"; fi
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
VPC_ID=$(aws ec2 describe-vpcs --region "$LAB_REGION" --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m05 \
  --query 'Vpcs[0].VpcId' --output text)
_kl_subnets() {
  aws ec2 describe-subnets --region "$LAB_REGION" --filters "Name=vpc-id,Values=$VPC_ID" "Name=tag:aws-cdk:subnet-name,Values=$1" \
    --query 'sort_by(Subnets, &AvailabilityZone)[].SubnetId' --output text | tr '\t' ','
}
_kl_sg() {
  aws ec2 describe-security-groups --region "$LAB_REGION" --filters "Name=vpc-id,Values=$VPC_ID" "Name=group-name,Values=$1" \
    --query 'SecurityGroups[0].GroupId' --output text
}
APP_SUBNETS=$(_kl_subnets kl-app)
PUBLIC_SUBNETS=$(_kl_subnets kl-public)
ALB_SG=$(_kl_sg kl-alb-sg)
APP_SG=$(_kl_sg kl-app-sg)
VPCE_SG=$(_kl_sg kl-vpce-sg)
unset -f _kl_subnets _kl_sg
read -r LB_ARN ALB_DNS <<<"$(aws elbv2 describe-load-balancers --region "$LAB_REGION" \
  --query "LoadBalancers[?LoadBalancerName=='kl-alb'] | [0].[LoadBalancerArn,DNSName]" --output text)"
ALB_DNS="${ALB_DNS:-None}"
LB_DIM="${LB_ARN#*:loadbalancer/}"
TG_ARN=$(aws elbv2 describe-target-groups --region "$LAB_REGION" \
  --query "TargetGroups[?TargetGroupName=='kl-catalogue-tg'].TargetGroupArn | [0]" --output text)
BUCKET=$(aws ssm get-parameter --region "$LAB_REGION" --name /kl/catalogue/artifact-bucket \
  --query Parameter.Value --output text 2>/dev/null || echo None)
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  printf 'account       %s%s\nkl-vpc        %s\napp subnets   %s\nkl-alb        %s\ntarget group  %s\nJAR bucket    %s\n' \
    "$ACCOUNT" "$([ "$ON_EMULATOR" = 1 ] && echo ' (AWS Emulator)')" "$VPC_ID" "${APP_SUBNETS:-None}" "$ALB_DNS" \
    "${TG_ARN##*:}" "$BUCKET"
fi
