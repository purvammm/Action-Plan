#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# cleanup.sh: deletes everything the Module 12 lab created, newest first, then runs the sweep.
#   1. the dashboard kl-orders and the three alarms (both bill by the hour for as long as they exist)
#   2. the metric filter kl-place-order-errors, the SNS topic kl-ops-alerts (its subscriptions go with it) and the
#      test inbox kl-ops-inbox
#   3. the HTTP API kl-orders-api (its routes, integration, JWT authorizer and stage go with it) and its access log group
#   4. kl-place-order with every version and the alias live, its log group and the role kl-place-order-role
#   5. kl-order-saga (running executions stop) and kl-order-saga-role
#   6. kl-mock-upi-payment, its log group and kl-mock-upi-role
#   7. the base: the stack KlOrdersBase in your account (kl-orders and kl-store-users, both deleted with it), or what
#      base-emulator.sh built in AWS Emulator; a kl-orders table tagged lab=m12 that outlived the stack is deleted too
#   8. the folder work/, including the exported dashboard: copy work/kl-orders-dashboard.json somewhere first
# What cannot be deleted costs nothing more: custom metrics are billed only for hours in which data arrives, and
# X-Ray keeps traces for 30 days at no further charge. Everything is found by name, so it works without saved state.
# Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"

# 1. Dashboard and alarms
if aws cloudwatch get-dashboard --dashboard-name "$DASHBOARD" > /dev/null 2>&1; then
  aws cloudwatch delete-dashboards --dashboard-names "$DASHBOARD"
  echo "dashboard $DASHBOARD: deleted"
else
  echo "dashboard $DASHBOARD: already gone"
fi
for ALARM in "$ALARM_CONFIRM" "$ALARM_API_P99" "$ALARM_5XX"; do
  if [ "$(aws cloudwatch describe-alarms --alarm-names "$ALARM" --query 'length(MetricAlarms)' --output text)" != 0 ]; then
    aws cloudwatch delete-alarms --alarm-names "$ALARM"
    echo "alarm $ALARM: deleted"
  else
    echo "alarm $ALARM: already gone"
  fi
done

# 2. Metric filter, topic and inbox
if [ "$(aws logs describe-metric-filters --log-group-name "$FN_LOGS" --filter-name-prefix "$ERRORS_FILTER" \
  --query 'length(metricFilters)' --output text 2> /dev/null || echo 0)" != 0 ]; then
  aws logs delete-metric-filter --log-group-name "$FN_LOGS" --filter-name "$ERRORS_FILTER"
  echo "metric filter $ERRORS_FILTER: deleted"
else
  echo "metric filter $ERRORS_FILTER: already gone"
fi
if aws sns get-topic-attributes --topic-arn "$TOPIC_ARN" > /dev/null 2>&1; then
  aws sns delete-topic --topic-arn "$TOPIC_ARN"
  echo "topic $TOPIC: deleted"
else
  echo "topic $TOPIC: already gone"
fi
INBOX_URL=$(aws sqs get-queue-url --queue-name "$INBOX" --query QueueUrl --output text 2> /dev/null || echo None)
if [ "$INBOX_URL" != None ]; then
  aws sqs delete-queue --queue-url "$INBOX_URL"
  echo "queue $INBOX: deleted"
else
  echo "queue $INBOX: already gone"
fi

# 3. The API and its access log group
if [ "$API_ID" != "None" ]; then
  aws apigatewayv2 delete-api --api-id "$API_ID"
  echo "$API_NAME: deleted"
else
  echo "$API_NAME: already gone"
fi
delete_log_group() {
  local group
  group=$(aws logs describe-log-groups --log-group-name-prefix "$1" \
    --query "logGroups[?logGroupName=='$1'] | [0].logGroupName" --output text 2> /dev/null || echo None)
  if [ "$group" = "$1" ]; then
    aws logs delete-log-group --log-group-name "$1"
    echo "log group $1: deleted"
  fi
}
delete_log_group "$API_LOGS"

# 4-6. Functions, state machine, log groups and roles
delete_function() {
  if aws lambda get-function --function-name "$1" > /dev/null 2>&1; then
    aws lambda delete-function --function-name "$1" > /dev/null   # versions, aliases and permissions go with it
    echo "$1: deleted"
  else
    echo "$1: already gone"
  fi
  delete_log_group "/aws/lambda/$1"
}
delete_role() {
  if aws iam get-role --role-name "$1" > /dev/null 2>&1; then
    for p in $(aws iam list-role-policies --role-name "$1" --query PolicyNames --output text); do
      aws iam delete-role-policy --role-name "$1" --policy-name "$p"
    done
    for a in $(aws iam list-attached-role-policies --role-name "$1" --query 'AttachedPolicies[].PolicyArn' --output text); do
      aws iam detach-role-policy --role-name "$1" --policy-arn "$a"
    done
    aws iam delete-role --role-name "$1"
    echo "role $1: deleted"
  else
    echo "role $1: already gone"
  fi
}
delete_function "$FN"
delete_role kl-place-order-role
if aws stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" > /dev/null 2>&1; then
  aws stepfunctions delete-state-machine --state-machine-arn "$SAGA_ARN"
  echo "$SAGA: deleted"
else
  echo "$SAGA: already gone"
fi
delete_role kl-order-saga-role
delete_function "$UPI_FN"
delete_role kl-mock-upi-role

# 7. The base
if [ "$ON_EMULATOR" = "0" ] && aws cloudformation describe-stacks --stack-name "$STACK" > /dev/null 2>&1; then
  aws cloudformation delete-stack --stack-name "$STACK"
  echo "stack $STACK: deleting (kl-orders and kl-store-users)"
  aws cloudformation wait stack-delete-complete --stack-name "$STACK"
  echo "stack $STACK: deleted"
fi
POOL_ID=$(aws cognito-idp list-user-pools --max-results 60 --query "UserPools[?Name=='$POOL_NAME'].Id | [0]" --output text)
if [ "$POOL_ID" != "None" ]; then
  aws cognito-idp delete-user-pool --user-pool-id "$POOL_ID"
  echo "user pool $POOL_NAME: deleted"
else
  echo "user pool $POOL_NAME: already gone"
fi
if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  TABLE_LAB=$(aws dynamodb list-tags-of-resource --resource-arn "arn:aws:dynamodb:$REGION:$ACCOUNT:table/$TABLE" \
    --query "Tags[?Key=='lab'].Value | [0]" --output text 2> /dev/null || echo None)
  if [ "$ON_EMULATOR" = "1" ] || [ "$TABLE_LAB" = "m12" ]; then
    aws dynamodb delete-table --table-name "$TABLE" > /dev/null
    aws dynamodb wait table-not-exists --table-name "$TABLE"
    echo "$TABLE: deleted"
  else
    echo "$TABLE: kept, because it is tagged lab=$TABLE_LAB, not lab=m12 (another lab's table)"
  fi
else
  echo "$TABLE: already gone"
fi

# 8. Scratch files
rm -rf "$WORK"
echo "work/: removed"

echo "== sweep"
"$HERE/../tools/sweep.sh"
