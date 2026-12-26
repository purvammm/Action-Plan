# shellcheck shell=bash disable=SC2034
# lab-env.sh: source it (source ./lab-env.sh) to find this lab's resources by name and tag and set, in your shell:
#   ACCOUNT, ON_EMULATOR          the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   VPC_ID                        kl-vpc (tag lab=m10)
#   APP_SUBNETS, PUBLIC_SUBNETS   comma-separated IDs of the kl-app and kl-public subnets, in AZ order
#   ALB_SG, APP_SG, VPCE_SG       kl-alb-sg, kl-app-sg, kl-vpce-sg
#   LB_ARN, ALB_DNS, TG_ARN       kl-alb, its DNS name, and kl-catalogue-tg
#   EXEC_ROLE_ARN, LOG_GROUP      kl-ecs-execution-role and /ecs/kl-catalogue
#   REGISTRY, REPO_URI            your private registry, and the repository kl-catalogue in it
# A name that does not exist yet reads "None" (an empty list for the subnets). It only reads; it never changes anything.
# The other scripts of the lab source it too.
LAB_REGION="${AWS_REGION:-ap-south-1}"
# AWS Emulator (and some company proxies) use their own certificate authority: let curl trust the same bundle as the CLI.
if [ -n "${AWS_CA_BUNDLE:-}" ]; then export CURL_CA_BUNDLE="$AWS_CA_BUNDLE"; fi
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
VPC_ID=$(aws ec2 describe-vpcs --region "$LAB_REGION" --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m10 \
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
TG_ARN=$(aws elbv2 describe-target-groups --region "$LAB_REGION" \
  --query "TargetGroups[?TargetGroupName=='kl-catalogue-tg'].TargetGroupArn | [0]" --output text)
EXEC_ROLE_ARN=$(aws iam get-role --role-name kl-ecs-execution-role --query Role.Arn --output text 2>/dev/null || echo None)
LOG_GROUP=$(aws logs describe-log-groups --region "$LAB_REGION" --log-group-name-prefix /ecs/kl-catalogue \
  --query "logGroups[?logGroupName=='/ecs/kl-catalogue'].logGroupName | [0]" --output text)
REGISTRY="$ACCOUNT.dkr.ecr.$LAB_REGION.amazonaws.com"
REPO_URI=None
if aws ecr describe-repositories --region "$LAB_REGION" --repository-names kl-catalogue >/dev/null 2>&1; then
  REPO_URI="$REGISTRY/kl-catalogue"
fi
# kl_image_config TAG: prints the image configuration of kl-catalogue:TAG for linux/arm64 (architecture, user,
# entrypoint, environment) as JSON, read from the registry without pulling any layer. It handles a single image and
# an image index (a multi-platform tag). It only reads.
kl_image_config() {
  local m d url
  local types=(application/vnd.oci.image.index.v1+json application/vnd.docker.distribution.manifest.list.v2+json
    application/vnd.oci.image.manifest.v1+json application/vnd.docker.distribution.manifest.v2+json)
  m=$(aws ecr batch-get-image --region "$LAB_REGION" --repository-name kl-catalogue --image-ids "imageTag=$1" \
    --accepted-media-types "${types[@]}" --query 'images[0].imageManifest' --output text 2>/dev/null) || return 1
  if [ -z "$m" ] || [ "$m" = "None" ]; then return 1; fi
  d=$(jq -r '[.manifests[]? | select(.platform.os == "linux" and .platform.architecture == "arm64") | .digest][0] // empty' <<<"$m")
  if [ -n "$d" ]; then
    m=$(aws ecr batch-get-image --region "$LAB_REGION" --repository-name kl-catalogue --image-ids "imageDigest=$d" \
      --accepted-media-types "${types[@]}" --query 'images[0].imageManifest' --output text) || return 1
  fi
  d=$(jq -r '.config.digest // empty' <<<"$m")
  if [ -z "$d" ]; then return 1; fi
  url=$(aws ecr get-download-url-for-layer --region "$LAB_REGION" --repository-name kl-catalogue --layer-digest "$d" \
    --query downloadUrl --output text) || return 1
  curl -sf "$url"
}
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  printf 'account       %s%s\nkl-vpc        %s\napp subnets   %s\nkl-alb        %s\ntarget group  %s\nexecution role %s\nrepository    %s\n' \
    "$ACCOUNT" "$([ "$ON_EMULATOR" = 1 ] && echo ' (AWS Emulator)')" "$VPC_ID" "${APP_SUBNETS:-None}" "$ALB_DNS" \
    "${TG_ARN##*:}" "${EXEC_ROLE_ARN##*/}" "$REPO_URI"
fi
