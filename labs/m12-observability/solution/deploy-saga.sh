#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) are single-quoted on purpose
# deploy-saga.sh (solution): the mock UPI gateway and kl-order-saga from saga/ next to it, with tracing on.
#   1. the log group /aws/lambda/kl-mock-upi-payment, kept 7 days (never a log group without retention)
#   2. the role kl-mock-upi-role (its log group, and X-Ray writes for active tracing) and the Python function
#      kl-mock-upi-payment from saga/upi.py, with Lambda active tracing and KL_PAYMENT_DELAY_MS=0 (no injected delay)
#   3. the role kl-order-saga-role: exactly the actions the states call, on exactly kl-orders and that function,
#      plus the four X-Ray actions Step Functions needs to send its trace
#   4. saga/saga.json validated, then the Standard state machine kl-order-saga created or updated with X-Ray tracing
# Safe to run twice: what exists is updated, not duplicated, and an injected delay is kept. Works against AWS Emulator
# and your account.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
DEF="$HERE/saga/saga.json"
jq empty "$DEF" 2> /dev/null || { echo "saga/saga.json is not valid JSON (jq empty saga/saga.json shows where)." >&2; exit 1; }
mkdir -p "$WORK"
TRUST_LAMBDA='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
TRUST_STATES='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"states.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
UPI_ARN="arn:aws:lambda:$REGION:$ACCOUNT:function:$UPI_FN"
TABLE_ARN="arn:aws:dynamodb:$REGION:$ACCOUNT:table/$TABLE"
XRAY_WRITE='{"Sid": "XRayWrite", "Effect": "Allow", "Action": ["xray:PutTraceSegments", "xray:PutTelemetryRecords"], "Resource": "*"}'

# The saga's execution role: two transactions and two updates on kl-orders, one function, and its trace
SAGA_POLICY=$(jq -n -c --arg table "$TABLE_ARN" --arg fn "$UPI_ARN" '{Version: "2012-10-17", Statement: [
  {Sid: "StockAndOrders", Effect: "Allow", Action: ["dynamodb:UpdateItem", "dynamodb:PutItem", "dynamodb:DeleteItem"], Resource: $table},
  {Sid: "MockUpi", Effect: "Allow", Action: "lambda:InvokeFunction", Resource: [$fn, ($fn + ":*")]},
  {Sid: "XRay", Effect: "Allow", Action: ["xray:PutTraceSegments", "xray:PutTelemetryRecords", "xray:GetSamplingRules",
    "xray:GetSamplingTargets"], Resource: "*"}]}')
SAGA_TRACING="enabled=true"

role() {   # role NAME TRUST POLICY: create the role once, (re)write its one inline policy, print its ARN
  if ! aws iam get-role --role-name "$1" > /dev/null 2>&1; then
    # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
    aws iam create-role --role-name "$1" --assume-role-policy-document "$2" --tags $TAGS_CLI > /dev/null
  fi
  aws iam put-role-policy --role-name "$1" --policy-name "$1-access" --policy-document "$3"
  aws iam get-role --role-name "$1" --query Role.Arn --output text
}
retry() {   # a new role takes a few seconds to reach Lambda and Step Functions in AWS
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    if "$@"; then return 0; fi
    [ "$attempt" = 10 ] && return 1
    echo "  (not ready yet, trying again in 3 s)" >&2
    sleep 3
  done
}

# 1. Log group with retention, before Lambda creates one without it
aws logs create-log-group --log-group-name "$UPI_LOGS" --tags "$TAGS_KV" 2> /dev/null || true
aws logs put-retention-policy --log-group-name "$UPI_LOGS" --retention-in-days 7
echo "log group $UPI_LOGS: retention 7 days"

# 2. The mock UPI gateway: a Python function, because a test must be able to force each outcome and inject a delay
UPI_POLICY=$(jq -n -c --arg logs "arn:aws:logs:$REGION:$ACCOUNT:log-group:$UPI_LOGS:*" --argjson xray "$XRAY_WRITE" \
  '{Version: "2012-10-17", Statement: [{Sid: "Logs", Effect: "Allow", Action: ["logs:CreateLogStream", "logs:PutLogEvents"], Resource: $logs}, $xray]}')
UPI_ROLE=$(role kl-mock-upi-role "$TRUST_LAMBDA" "$UPI_POLICY")
(cd "$HERE/saga" && rm -f "$WORK/upi.zip" && zip -q -X "$WORK/upi.zip" upi.py)
if aws lambda get-function --function-name "$UPI_FN" > /dev/null 2>&1; then
  aws lambda update-function-code --function-name "$UPI_FN" --zip-file "fileb://$WORK/upi.zip" --query FunctionName --output text > /dev/null
  aws lambda wait function-updated-v2 --function-name "$UPI_FN"
  aws lambda update-function-configuration --function-name "$UPI_FN" --tracing-config Mode=Active \
    --query FunctionName --output text > /dev/null   # the environment, and so any injected delay, stays as it is
  echo "$UPI_FN: code updated"
else
  retry aws lambda create-function --function-name "$UPI_FN" --runtime python3.15 --architectures arm64 \
    --handler upi.handler --role "$UPI_ROLE" --zip-file "fileb://$WORK/upi.zip" --timeout 5 --memory-size 128 \
    --tracing-config Mode=Active --environment 'Variables={KL_PAYMENT_DELAY_MS=0}' \
    --tags "$TAGS_KV" --query FunctionName --output text > /dev/null
  echo "$UPI_FN: created"
fi
aws lambda wait function-active-v2 --function-name "$UPI_FN"
aws lambda wait function-updated-v2 --function-name "$UPI_FN"
aws lambda get-function-configuration --function-name "$UPI_FN" --query '[FunctionName, Runtime, Architectures[0], TracingConfig.Mode]' --output text
DELAY=$(aws lambda get-function-configuration --function-name "$UPI_FN" --query 'Environment.Variables.KL_PAYMENT_DELAY_MS' --output text)
echo "$UPI_FN: injected delay ${DELAY/None/0} ms"

# 3. The saga's execution role
SAGA_ROLE=$(role kl-order-saga-role "$TRUST_STATES" "$SAGA_POLICY")

# 4. Validate first (CI should do the same), then create or update the Standard workflow, with X-Ray tracing
aws stepfunctions validate-state-machine-definition --definition "file://$DEF" --query '[result, length(diagnostics)]' --output text
if aws stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" > /dev/null 2>&1; then
  aws stepfunctions update-state-machine --state-machine-arn "$SAGA_ARN" --definition "file://$DEF" --role-arn "$SAGA_ROLE" \
    --tracing-configuration "$SAGA_TRACING" > /dev/null
  echo "$SAGA: updated"
else
  # shellcheck disable=SC2086  # TAGS_SFN holds four key=...,value=... words
  retry aws stepfunctions create-state-machine --name "$SAGA" --type STANDARD --definition "file://$DEF" \
    --role-arn "$SAGA_ROLE" --tracing-configuration "$SAGA_TRACING" --tags $TAGS_SFN --query stateMachineArn --output text > /dev/null
  echo "$SAGA: created"
fi
aws stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" \
  --query '[name, type, status, join(`=`, [`tracing`, to_string(tracingConfiguration.enabled)])]' --output text
echo "states: $(jq -r '.States | keys_unsorted | join(" ")' "$DEF")"
