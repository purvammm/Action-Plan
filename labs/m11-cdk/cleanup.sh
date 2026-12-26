#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# cleanup.sh: deletes what the Module 11 lab created, newest first, then runs the sweep. Safe to run twice.
#   1. the stacks that cdk destroy --all did not delete: KlApi and KlAsync, then KlData, then KlNetwork. It uses
#      CloudFormation directly, so it works even when the app no longer synthesises. A stack deployed with
#      -c stage=prod has termination protection, and its table and user pool are retained with deletion protection:
#      this script turns both protections off, because the lab is over, and deletes them
#   2. what can outlive a stack: the retained table, user pool and archive, and log groups Lambda created by itself
#   3. only with DELETE_PIPELINE_ROLES=1: kl-github-deploy, kl-github-readonly and the GitHub OIDC provider. They cost
#      nothing and the Phase 4 checkpoint deploys through them, so they stay by default (tagged keep=true)
# It keeps the CDKToolkit stack, which every CDK app in this account and Region reuses.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
stack_status() { aws cloudformation describe-stacks --stack-name "$1" --query 'Stacks[0].StackStatus' --output text 2> /dev/null || echo NONE; }

# 1. Stacks, consumers of KlData first
delete_stacks() {
  local s
  for s in "$@"; do
    case "$(stack_status "$s")" in
      NONE|DELETE_COMPLETE) echo "stack $s: already gone"; continue ;;
    esac
    if [ "$(aws cloudformation describe-stacks --stack-name "$s" --query 'Stacks[0].EnableTerminationProtection' --output text)" = "True" ]; then
      aws cloudformation update-termination-protection --stack-name "$s" --no-enable-termination-protection > /dev/null
      echo "stack $s: termination protection turned off"
    fi
    aws cloudformation delete-stack --stack-name "$s"
  done
  for s in "$@"; do
    if [ "$(stack_status "$s")" != "NONE" ]; then
      aws cloudformation wait stack-delete-complete --stack-name "$s" || echo "stack $s: $(stack_status "$s"); see its events" >&2
      echo "stack $s: deleted"
    fi
  done
}
delete_stacks KlApi KlAsync
delete_stacks KlData
delete_stacks KlNetwork

# 2. What a stack retained, and log groups that nobody declared
if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  TABLE_ARN=$(aws dynamodb describe-table --table-name "$TABLE" --query Table.TableArn --output text)
  if [ "$(aws dynamodb list-tags-of-resource --resource-arn "$TABLE_ARN" --query "Tags[?Key=='lab'].Value | [0]" --output text)" = "m11" ]; then
    aws dynamodb update-table --table-name "$TABLE" --no-deletion-protection-enabled > /dev/null
    aws dynamodb wait table-exists --table-name "$TABLE"
    aws dynamodb delete-table --table-name "$TABLE" > /dev/null
    echo "table $TABLE: retained by the stack (stage=prod); deletion protection off, deleted"
  else
    echo "table $TABLE: belongs to another lab, kept"
  fi
fi
POOL_ID=$(aws cognito-idp list-user-pools --max-results 60 --query "UserPools[?Name=='$POOL_NAME'].Id | [0]" --output text)
if [ "$POOL_ID" != "None" ]; then
  POOL_ARN=$(aws cognito-idp describe-user-pool --user-pool-id "$POOL_ID" --query UserPool.Arn --output text)
  if [ "$(aws cognito-idp list-tags-for-resource --resource-arn "$POOL_ARN" --query 'Tags.lab' --output text 2> /dev/null)" = "m11" ]; then
    aws cognito-idp update-user-pool --user-pool-id "$POOL_ID" --deletion-protection INACTIVE
    aws cognito-idp delete-user-pool --user-pool-id "$POOL_ID"
    echo "user pool $POOL_NAME: retained by the stack (stage=prod); deletion protection off, deleted"
  else
    echo "user pool $POOL_NAME: belongs to another lab, kept"
  fi
fi
if aws events describe-archive --archive-name "$ARCHIVE" > /dev/null 2>&1; then
  aws events delete-archive --archive-name "$ARCHIVE"
  echo "archive $ARCHIVE: deleted (archives cannot be tagged, so the tag search never finds one)"
fi
for g in "/aws/lambda/$FN" "/aws/lambda/$UPI_FN" /aws/vendedlogs/states/kl-order-saga /aws/vendedlogs/kl-orders-api /kl/vpc/kl-vpc/flow-logs; do
  if [ "$(aws logs describe-log-groups --log-group-name-prefix "$g" --query "length(logGroups[?logGroupName=='$g'])" --output text)" = "1" ]; then
    aws logs delete-log-group --log-group-name "$g"
    echo "log group $g: deleted"
  fi
done

# 3. The pipeline roles, only when you ask for it
if [ "${DELETE_PIPELINE_ROLES:-0}" = "1" ]; then
  for r in "$READONLY_ROLE" "$DEPLOY_ROLE"; do
    if aws iam get-role --role-name "$r" > /dev/null 2>&1; then
      for p in $(aws iam list-role-policies --role-name "$r" --query 'PolicyNames[]' --output text); do
        aws iam delete-role-policy --role-name "$r" --policy-name "$p"
      done
      aws iam delete-role --role-name "$r"
      echo "role $r: deleted"
    fi
  done
  OIDC_ARN="arn:aws:iam::$ACCOUNT:oidc-provider/token.actions.githubusercontent.com"
  if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" > /dev/null 2>&1; then
    aws iam delete-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN"
    echo "GitHub OIDC provider: deleted"
  fi
else
  echo "kept: $DEPLOY_ROLE, $READONLY_ROLE and the GitHub OIDC provider (free; DELETE_PIPELINE_ROLES=1 deletes them)"
fi
echo "kept: the CDKToolkit stack and its assets bucket, which every CDK app in this account and Region reuses"
exec "$HERE/../tools/sweep.sh"
