#!/usr/bin/env bash
# cleanup.sh: deletes everything the Module 4 lab created, newest first, then runs the sweep.
#   1. the distribution: disable it, wait until that change is deployed, then delete it
#   2. the origin access control kl-storefront-oac
#   3. the web ACL kl-edge-acl in us-east-1
#   4. the base stack KlEdgeBase (after emptying the storefront bucket), then any part of the base that
#      still exists by name and tag (the AWS Emulator rehearsal builds the base without CloudFormation)
# Finds everything by comment, name and tag, so it works without saved state. Safe to run twice.
#   EDGE_ONLY=1 ./cleanup.sh   deletes only 1 to 3 and keeps the base, so you can build the edge again
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$HERE/work"
mkdir -p "$WORK"
COMMENT='kl-storefront (lab m04)'
WAF=(--scope CLOUDFRONT --region us-east-1)
q() { aws "$@" --output text; }
gone() { [ -z "$1" ] || [ "$1" = "None" ]; }

IDS=$(q cloudfront list-distributions --query "DistributionList.Items[?Comment=='$COMMENT'].Id")
if gone "$IDS"; then echo "distribution: already gone"; fi
for DIST_ID in $IDS; do
  gone "$DIST_ID" && continue
  aws cloudfront get-distribution-config --id "$DIST_ID" > "$WORK/dist.json"
  if [ "$(jq -r .DistributionConfig.Enabled "$WORK/dist.json")" = "true" ]; then
    jq '.DistributionConfig | .Enabled = false' "$WORK/dist.json" > "$WORK/disabled.json"
    aws cloudfront update-distribution --id "$DIST_ID" --if-match "$(jq -r .ETag "$WORK/dist.json")" \
      --distribution-config "file://$WORK/disabled.json" >/dev/null
    echo "disabled distribution $DIST_ID; waiting until that is deployed (usually a few minutes)"
  fi
  aws cloudfront wait distribution-deployed --id "$DIST_ID"
  aws cloudfront delete-distribution --id "$DIST_ID" --if-match "$(q cloudfront get-distribution --id "$DIST_ID" --query ETag)"
  echo "deleted distribution $DIST_ID"
done

OACS=$(q cloudfront list-origin-access-controls --query "OriginAccessControlList.Items[?Name=='kl-storefront-oac'].Id")
if gone "$OACS"; then echo "origin access control kl-storefront-oac: already gone"; fi
for id in $OACS; do
  gone "$id" && continue
  aws cloudfront delete-origin-access-control --id "$id" --if-match "$(q cloudfront get-origin-access-control --id "$id" --query ETag)"
  echo "deleted origin access control $id"
done

ACL_ID=$(q wafv2 list-web-acls "${WAF[@]}" --query "WebACLs[?Name=='kl-edge-acl'] | [0].Id")
if gone "$ACL_ID"; then echo "web ACL kl-edge-acl: already gone"
else
  deleted=0
  for _ in $(seq 1 12); do   # the association with a deleted distribution can take a little while to clear
    LOCK=$(q wafv2 get-web-acl --name kl-edge-acl "${WAF[@]}" --id "$ACL_ID" --query LockToken)
    if aws wafv2 delete-web-acl --name kl-edge-acl "${WAF[@]}" --id "$ACL_ID" --lock-token "$LOCK" 2>"$WORK/waf.err"; then deleted=1; break; fi
    sleep 10
  done
  if [ "$deleted" = "1" ]; then echo "deleted web ACL kl-edge-acl (us-east-1)"
  else echo "could not delete kl-edge-acl yet ($(tail -n 1 "$WORK/waf.err")): run cleanup.sh again in a few minutes"; fi
fi

if [ "${EDGE_ONLY:-0}" = "1" ]; then
  rm -rf "$WORK"
  echo "EDGE_ONLY=1: kept the base stack. kl-alb is still billed by the hour; run ./cleanup.sh when you finish."
  exit 0
fi

BUCKET=$(q s3api list-buckets --query "Buckets[?starts_with(Name, 'kl-storefront-')].Name | [0]")
if ! gone "$BUCKET"; then aws s3 rm "s3://$BUCKET" --recursive --quiet; echo "emptied bucket $BUCKET"; fi
if aws cloudformation describe-stacks --stack-name KlEdgeBase >/dev/null 2>&1; then
  aws cloudformation delete-stack --stack-name KlEdgeBase
  echo "deleting stack KlEdgeBase: kl-alb, kl-catalogue-fn, the bucket and kl-vpc (a few minutes)"
  if aws cloudformation wait stack-delete-complete --stack-name KlEdgeBase; then echo "deleted stack KlEdgeBase"
  else echo "stack KlEdgeBase did not delete cleanly: read its events in the CloudFormation console, then run cleanup.sh again"; fi
else echo "stack KlEdgeBase: not found"; fi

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
if aws lambda get-function --function-name kl-catalogue-fn >/dev/null 2>&1; then
  aws lambda delete-function --function-name kl-catalogue-fn >/dev/null; echo "deleted function kl-catalogue-fn"; left=1
fi
if aws iam get-role --role-name kl-catalogue-fn-role >/dev/null 2>&1; then
  aws iam delete-role --role-name kl-catalogue-fn-role; echo "deleted role kl-catalogue-fn-role"; left=1
fi
if [ "$(q logs describe-log-groups --log-group-name-prefix /aws/lambda/kl-catalogue-fn --query 'length(logGroups)')" != "0" ]; then
  aws logs delete-log-group --log-group-name /aws/lambda/kl-catalogue-fn; echo "deleted log group /aws/lambda/kl-catalogue-fn"; left=1
fi
BUCKET=$(q s3api list-buckets --query "Buckets[?starts_with(Name, 'kl-storefront-')].Name | [0]")
if ! gone "$BUCKET"; then aws s3 rb "s3://$BUCKET" --force >/dev/null; echo "deleted bucket $BUCKET"; left=1; fi
VPC_ID=$(q ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m04 --query 'Vpcs[0].VpcId')
if ! gone "$VPC_ID"; then
  SG_ID=$(q ec2 describe-security-groups --filters "Name=vpc-id,Values=$VPC_ID" Name=group-name,Values=kl-alb-sg --query 'SecurityGroups[0].GroupId')
  if ! gone "$SG_ID"; then
    for _ in 1 2 3 4 5 6; do aws ec2 delete-security-group --group-id "$SG_ID" >/dev/null 2>&1 && break; sleep 10; done
  fi
  for s in $(q ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" --query 'Subnets[].SubnetId'); do aws ec2 delete-subnet --subnet-id "$s"; done
  for r in $(q ec2 describe-route-tables --filters "Name=vpc-id,Values=$VPC_ID" --query 'RouteTables[?!(Associations[?Main])].RouteTableId'); do
    aws ec2 delete-route-table --route-table-id "$r"
  done
  for g in $(q ec2 describe-internet-gateways --filters "Name=attachment.vpc-id,Values=$VPC_ID" --query 'InternetGateways[].InternetGatewayId'); do
    aws ec2 detach-internet-gateway --internet-gateway-id "$g" --vpc-id "$VPC_ID"
    aws ec2 delete-internet-gateway --internet-gateway-id "$g"
  done
  aws ec2 delete-vpc --vpc-id "$VPC_ID"; echo "deleted kl-vpc $VPC_ID with its subnets, route table and internet gateway"; left=1
fi
if [ "$left" = "0" ]; then echo "base leftovers by name and tag: none"; fi
rm -rf "$WORK"
exec "$HERE/../tools/sweep.sh"
