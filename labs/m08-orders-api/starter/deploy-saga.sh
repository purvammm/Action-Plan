#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# deploy-saga.sh (starter): the mock UPI gateway and kl-order-saga, from saga/ next to it. One EXERCISE gap,
# in saga/saga.json; this script checks it before it creates anything.
#   1. the log group /aws/lambda/kl-mock-upi-payment, kept 7 days (never a log group without retention)
#   2. the role kl-mock-upi-role (logs only) and the Python function kl-mock-upi-payment from saga/upi.py
#   3. the role kl-order-saga-role: exactly the actions the states call, on exactly kl-orders and that function
#   4. saga/saga.json validated, then the Standard state machine kl-order-saga created or updated
# Safe to run twice: what exists is updated, not duplicated. Works against AWS Emulator and your account.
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
# EXERCISE 4: saga/saga.json has no compensation yet. Add three states, modelled on ReserveStock and WhyNotReserved:
#   - ReleaseStock: a Task on arn:aws:states:::aws-sdk:dynamodb:transactWriteItems whose TransactItems add every
#     line's qty back to its STOCK# item (SET qty = qty + :n, no condition) and Delete the RESERVATION#<orderId> item
#     with the ConditionExpression attribute_exists(PK), so that a second run changes nothing. Output: the input.
#     Retry the four transient DynamoDb.* errors (MaxAttempts 6, MaxDelaySeconds 30, JitterStrategy FULL); Catch
#     DynamoDb.TransactionCanceledException with Output merging releaseConflict ($contains on the Cause, as in
#     ReserveStock) and Next WhyNotReleased. Next (on success): MarkOrderFailed.
#   - WhyNotReleased: a Choice; releaseConflict true goes to ReleaseBackOff, the Default to MarkOrderFailed.
#   - ReleaseBackOff: a Wait of 1 second, then ReleaseStock again.
#   Then point the Catch of MockUpiPayment (States.ALL) at ReleaseStock instead of MarkOrderFailed.
jq -e '(.States.ReleaseStock.Resource == "arn:aws:states:::aws-sdk:dynamodb:transactWriteItems")
    and (.States.ReleaseStock.Arguments.TransactItems | test("qty \\+ :n") and test("attribute_exists\\(PK\\)") and test("RESERVATION#"))
    and (.States.ReleaseStock.Next == "MarkOrderFailed")
    and (.States.WhyNotReleased.Type == "Choice") and (.States.ReleaseBackOff.Next == "ReleaseStock")
    and (.States.MockUpiPayment.Catch[0].Next == "ReleaseStock")' "$DEF" > /dev/null \
  || { echo "saga/saga.json: EXERCISE 4 is not done: no ReleaseStock compensation (with WhyNotReleased and ReleaseBackOff) behind the Catch of MockUpiPayment." >&2; exit 1; }
WORK="$LAB/work"
mkdir -p "$WORK"
TRUST_LAMBDA='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
TRUST_STATES='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"states.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
UPI_ARN="arn:aws:lambda:$REGION:$ACCOUNT:function:$UPI_FN"
TABLE_ARN="arn:aws:dynamodb:$REGION:$ACCOUNT:table/$TABLE"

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
LOG_GROUP="/aws/lambda/$UPI_FN"
aws logs create-log-group --log-group-name "$LOG_GROUP" --tags "$TAGS_KV" 2> /dev/null || true
aws logs put-retention-policy --log-group-name "$LOG_GROUP" --retention-in-days 7
echo "log group $LOG_GROUP: retention 7 days"

# 2. The mock UPI gateway: a Python function, because a test must be able to force each outcome
UPI_ROLE=$(role kl-mock-upi-role "$TRUST_LAMBDA" "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"logs:CreateLogStream\",\"logs:PutLogEvents\"],\"Resource\":\"arn:aws:logs:$REGION:$ACCOUNT:log-group:$LOG_GROUP:*\"}]}")
(cd "$HERE/saga" && zip -q -X "$WORK/upi.zip" upi.py)
if aws lambda get-function --function-name "$UPI_FN" > /dev/null 2>&1; then
  aws lambda update-function-code --function-name "$UPI_FN" --zip-file "fileb://$WORK/upi.zip" --query FunctionName --output text > /dev/null
  echo "$UPI_FN: code updated"
else
  retry aws lambda create-function --function-name "$UPI_FN" --runtime python3.15 --architectures arm64 \
    --handler upi.handler --role "$UPI_ROLE" --zip-file "fileb://$WORK/upi.zip" --timeout 5 --memory-size 128 \
    --tags "$TAGS_KV" --query FunctionName --output text > /dev/null
  echo "$UPI_FN: created"
fi
aws lambda wait function-active-v2 --function-name "$UPI_FN"
aws lambda wait function-updated-v2 --function-name "$UPI_FN"
aws lambda get-function-configuration --function-name "$UPI_FN" --query '[FunctionName, Runtime, Architectures[0], State]' --output text

# 3. The saga's execution role: two transactions and two updates on kl-orders, one function
SAGA_POLICY=$(jq -n -c --arg table "$TABLE_ARN" --arg fn "$UPI_ARN" '{Version: "2012-10-17", Statement: [
  {Sid: "StockAndOrders", Effect: "Allow", Action: ["dynamodb:UpdateItem", "dynamodb:PutItem", "dynamodb:DeleteItem"], Resource: $table},
  {Sid: "MockUpi", Effect: "Allow", Action: "lambda:InvokeFunction", Resource: [$fn, ($fn + ":*")]}]}')
SAGA_ROLE=$(role kl-order-saga-role "$TRUST_STATES" "$SAGA_POLICY")

# 4. Validate first (CI should do the same), then create or update the Standard workflow
aws stepfunctions validate-state-machine-definition --definition "file://$DEF" --query '[result, length(diagnostics)]' --output text
if aws stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" > /dev/null 2>&1; then
  aws stepfunctions update-state-machine --state-machine-arn "$SAGA_ARN" --definition "file://$DEF" --role-arn "$SAGA_ROLE" > /dev/null
  echo "$SAGA: updated"
else
  # shellcheck disable=SC2086  # TAGS_SFN holds four key=...,value=... words
  retry aws stepfunctions create-state-machine --name "$SAGA" --type STANDARD --definition "file://$DEF" \
    --role-arn "$SAGA_ROLE" --tags $TAGS_SFN --query stateMachineArn --output text > /dev/null
  echo "$SAGA: created"
fi
aws stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" --query '[name, type, status]' --output text
echo "states: $(jq -r '.States | keys_unsorted | join(" ")' "$DEF")"
