#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath and jq programs are single-quoted on purpose
# check.sh: the Phase 4 checkpoint (Module 11). Prints PASS or FAIL per check and exits 1 if any check fails.
#   ./checkpoint/check.sh              the low-stock consumer as deployed, then a live test: an order through
#                                      kl-order-saga takes a stock item below its reorder level, so the item must
#                                      appear in GSI2; a delivery lifts it again, so it must leave GSI2
#   ./checkpoint/check.sh --destroyed  after cdk destroy --all: nothing of the consumer is left
# The live test uses its own items (stock PR-POHA-500G of ST-PUN-0042 and one test order) and deletes them at the end.
# It expects the names the checkpoint asks for: the function kl-low-stock and its queue kl-low-stock-dlq.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$HERE/../lab-env.sh"
LOW_FN=kl-low-stock
LOW_DLQ=kl-low-stock-dlq
STORE=ST-PUN-0042
PRODUCT=PR-POHA-500G
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
fails=0
pass() { echo "PASS $1"; }
fail() { echo "FAIL $1"; fails=$((fails + 1)); }
expect() {   # expect "<pass text>" "<fail text>" command [args...]: PASS if the command succeeds
  local good=$1 bad=$2
  shift 2
  if "$@" > /dev/null 2>&1; then pass "$good"; else fail "$bad"; fi
}
same() { [ "$1" = "$2" ]; }
queue_url() { aws sqs get-queue-url --queue-name "$1" --query QueueUrl --output text 2> /dev/null || echo None; }
summary() { echo; if [ "$fails" -eq 0 ]; then echo "$1"; else echo "$fails check(s) failed."; fi; [ "$fails" -eq 0 ]; }
low_stock_list() {   # the SKs on the store's low-stock list (the sparse GSI2)
  aws dynamodb query --table-name "$TABLE" --index-name GSI2 --key-condition-expression 'GSI2PK = :p' \
    --expression-attribute-values "{\":p\":{\"S\":\"LOWSTOCK#$STORE\"}}" --query 'Items[].SK.S' --output text
}
wait_for_list() {   # wait_for_list yes|no: until the item is (or is no longer) on the list; prints the seconds
  local want=$1 s on
  for s in $(seq 1 60); do
    on=no
    case " $(low_stock_list) " in *"STOCK#$PRODUCT"*) on=yes ;; esac
    if [ "$on" = "$want" ]; then echo "$s"; return 0; fi
    sleep 1
  done
  return 1
}

if [ "${1:-}" = "--destroyed" ]; then
  expect "function $LOW_FN is gone" "function $LOW_FN still exists" \
    same "$(aws lambda list-functions --query "length(Functions[?FunctionName=='$LOW_FN'])" --output text)" 0
  expect "no event source mapping invokes $LOW_FN" "an event source mapping still invokes $LOW_FN" same "$(aws lambda list-event-source-mappings \
    --query "length(EventSourceMappings[?ends_with(FunctionArn, ':function:$LOW_FN')])" --output text)" 0
  expect "log group /aws/lambda/$LOW_FN is gone" "log group /aws/lambda/$LOW_FN is left" same "$(aws logs describe-log-groups \
    --log-group-name-prefix "/aws/lambda/$LOW_FN" --query 'length(logGroups)' --output text)" 0
  expect "queue $LOW_DLQ is gone" "queue $LOW_DLQ is left" same "$(queue_url "$LOW_DLQ")" None
  summary "All checks passed: the low-stock consumer is gone."
  exit
fi

# 1. The function, as KlAsync deployed it
read -r runtime arch handler timeout table role <<< "$(aws lambda get-function-configuration --function-name "$LOW_FN" \
  --query '[Runtime, Architectures[0], Handler, Timeout, Environment.Variables.TABLE_NAME, Role]' --output text 2> /dev/null || echo none)"
expect "function $LOW_FN: python3.15 on arm64, handler low_stock.handler, TABLE_NAME=$TABLE, timeout 10 s" \
  "function $LOW_FN: '${runtime:-none} ${arch:-} ${handler:-} ${table:-} ${timeout:-}'" \
  same "${runtime:-}/${arch:-}/${handler:-}/${table:-}/${timeout:-}" "python3.15/arm64/low_stock.handler/$TABLE/10"
expect "/aws/lambda/$LOW_FN keeps its logs 7 days" "/aws/lambda/$LOW_FN has no 7-day retention" same "$(aws logs describe-log-groups \
  --log-group-name-prefix "/aws/lambda/$LOW_FN" --query 'logGroups[0].retentionInDays' --output text)" 7

# 2. The event source mapping: the stream of kl-orders, stock items only, failures parked
STREAM=$(aws dynamodb describe-table --table-name "$TABLE" --query Table.LatestStreamArn --output text 2> /dev/null || echo none)
DLQ_ARN="arn:aws:sqs:$REGION:$ACCOUNT:$LOW_DLQ"
aws lambda list-event-source-mappings --function-name "$LOW_FN" --output json > "$TMP/esm.json" 2> /dev/null || echo '{}' > "$TMP/esm.json"
expect "one event source mapping on the $TABLE stream, Enabled, from LATEST" "no single Enabled mapping from LATEST on $STREAM" jq -e --arg s "$STREAM" \
  '[.EventSourceMappings[]?] | length == 1 and .[0].EventSourceArn == $s and .[0].State == "Enabled" and .[0].StartingPosition == "LATEST"' "$TMP/esm.json"
expect "its filter passes only stock items with a new image (SK prefix STOCK#, NewImage.qty exists)" "its filter is not the stock-items filter" jq -e \
  '.EventSourceMappings[0].FilterCriteria.Filters | length == 1 and (.[0].Pattern | fromjson
    | .dynamodb.Keys.SK.S == [{"prefix": "STOCK#"}] and .dynamodb.NewImage.qty.N == [{"exists": true}])' "$TMP/esm.json"
expect "failures: partial batch responses, bisect, 3 retries, then $LOW_DLQ" "the mapping does not retry 3 times and park failures in $LOW_DLQ" \
  jq -e --arg dlq "$DLQ_ARN" '.EventSourceMappings[0] | .FunctionResponseTypes == ["ReportBatchItemFailures"] and .BisectBatchOnFunctionError == true
    and .MaximumRetryAttempts == 3 and .DestinationConfig.OnFailure.Destination == $dlq' "$TMP/esm.json"
Q=$(queue_url "$LOW_DLQ")
read -r retention waiting <<< "$(aws sqs get-queue-attributes --queue-url "$Q" --attribute-names MessageRetentionPeriod ApproximateNumberOfMessages \
  --query 'Attributes.[MessageRetentionPeriod, ApproximateNumberOfMessages]' --output text 2> /dev/null || echo none)"
expect "$LOW_DLQ keeps messages 14 days and is empty" "$LOW_DLQ: retention '${retention:-none}' s, ${waiting:-?} message(s)" same "${retention:-}/${waiting:-}" 1209600/0

# 3. The role: DynamoDB only for UpdateItem on the table and for reading its stream
ROLE_NAME="${role:-none}"
ROLE_NAME="${ROLE_NAME##*/}"
: > "$TMP/statements.json"
for p in $(aws iam list-role-policies --role-name "$ROLE_NAME" --query 'PolicyNames[]' --output text 2> /dev/null || true); do
  aws iam get-role-policy --role-name "$ROLE_NAME" --policy-name "$p" --query 'PolicyDocument.Statement' --output json >> "$TMP/statements.json"
done
attached=$(aws iam list-attached-role-policies --role-name "$ROLE_NAME" --query 'length(AttachedPolicies)' --output text 2> /dev/null || echo none)
expect "the role may use DynamoDB only for UpdateItem on $TABLE and reading its stream, with no managed policy" \
  "the role's DynamoDB permissions are wider (or a managed policy is attached)" jq -e -s --arg t "arn:aws:dynamodb:$REGION:$ACCOUNT:table/$TABLE" \
  --arg s "$STREAM" --arg attached "$attached" '[add[] | (.Action | if type == "string" then [.] else . end) as $a
      | (.Resource | if type == "string" then [.] else . end) as $r | $a[] | select(startswith("dynamodb:")) | {action: ., resources: $r}]
    | (map(.action) | unique) == ["dynamodb:DescribeStream", "dynamodb:GetRecords", "dynamodb:GetShardIterator", "dynamodb:ListStreams", "dynamodb:UpdateItem"]
      and (map(select(.action == "dynamodb:UpdateItem") | .resources) | add) == [$t]
      and (map(select(.action == "dynamodb:GetRecords") | .resources) | add) == [$s]
      and $attached == "0"' "$TMP/statements.json"

# 4. Live: an order takes the stock below its reorder level, then a delivery lifts it again
if [ "$fails" -ne 0 ]; then
  echo "SKIP live test: fix the FAIL lines above first"
  summary "All checks passed."
  exit
fi
START_MS=$(($(date +%s) * 1000))
ORDER="ORD-2026-9$(date -u +%H%M%S)"
ORDER_SK="ORDER#$(date -u +%F)#$ORDER"
KEY='{"PK":{"S":"STORE#'"$STORE"'"},"SK":{"S":"STOCK#'"$PRODUCT"'"}}'
aws dynamodb put-item --table-name "$TABLE" --item '{"PK":{"S":"STORE#'"$STORE"'"},"SK":{"S":"STOCK#'"$PRODUCT"'"},
  "productName":{"S":"Poha, 500 g"},"qty":{"N":"14"},"reorderLevel":{"N":"12"}}'
aws dynamodb put-item --table-name "$TABLE" --item "$(jq -nc --arg pk "STORE#$STORE" --arg sk "$ORDER_SK" --arg id "$ORDER" --arg store "$STORE" \
  --arg at "$(date -u +%FT%TZ)" '{PK: {S: $pk}, SK: {S: $sk}, GSI1PK: {S: ("ORDER#" + $id)}, GSI1SK: {S: "ORDER"}, orderId: {S: $id},
    storeId: {S: $store}, status: {S: "PLACED"}, totalInr: {N: "250"}, placedAt: {S: $at}}')"
INPUT=$(jq -nc --arg id "$ORDER" --arg store "$STORE" --arg sk "$ORDER_SK" --arg p "$PRODUCT" \
  '{orderId: $id, storeId: $store, orderSk: $sk, items: [{productId: $p, qty: 5}], totalInr: 250, upiVpa: "sharmakirana@okaxis"}')
EXEC=$(aws stepfunctions start-execution --state-machine-arn "arn:aws:states:$REGION:$ACCOUNT:stateMachine:$SAGA" --name "$ORDER" \
  --input "$INPUT" --query executionArn --output text)
status=RUNNING
for _ in $(seq 1 60); do
  status=$(aws stepfunctions describe-execution --execution-arn "$EXEC" --query status --output text)
  [ "$status" = RUNNING ] || break
  sleep 1
done
qty=$(aws dynamodb get-item --table-name "$TABLE" --key "$KEY" --query 'Item.qty.N' --output text)
expect "order $ORDER: $SAGA $status, ReserveStock took 5 packs of $PRODUCT (14 -> $qty, reorder level 12)" \
  "order $ORDER: $SAGA ended $status with qty $qty (expected SUCCEEDED and 9)" same "$status/$qty" SUCCEEDED/9
if secs=$(wait_for_list yes); then
  pass "$PRODUCT is on the low-stock list of $STORE (GSI2) after $secs s"
else
  fail "$PRODUCT did not appear in GSI2 within 60 s: read the function's log (aws logs tail /aws/lambda/$LOW_FN)"
fi
aws dynamodb update-item --table-name "$TABLE" --key "$KEY" --update-expression 'SET qty = qty + :n' \
  --expression-attribute-values '{":n":{"N":"20"}}'
if secs=$(wait_for_list no); then
  pass "a delivery of 20 packs (9 -> 29) takes it off the list after $secs s"
else
  fail "$PRODUCT is still in GSI2 60 s after the delivery"
fi
logged=$(aws logs filter-log-events --log-group-name "/aws/lambda/$LOW_FN" --start-time "$START_MS" --filter-pattern "\"$PRODUCT\"" \
  --query 'events[].message' --output text 2> /dev/null || true)
case "$logged" in
  *'"action": "low"'*'"action": "restocked"'*) pass "$LOW_FN logged both decisions (low, restocked)" ;;
  *) fail "$LOW_FN did not log both decisions for $PRODUCT" ;;
esac
expect "$LOW_DLQ is still empty" "$LOW_DLQ received a failed batch: read it with aws sqs receive-message" same "$(aws sqs get-queue-attributes \
  --queue-url "$Q" --attribute-names ApproximateNumberOfMessages --query Attributes.ApproximateNumberOfMessages --output text)" 0
for sk in "STOCK#$PRODUCT" "$ORDER_SK" "RESERVATION#$ORDER"; do
  aws dynamodb delete-item --table-name "$TABLE" --key '{"PK":{"S":"STORE#'"$STORE"'"},"SK":{"S":"'"$sk"'"}}'
done
echo "test items deleted: STOCK#$PRODUCT, $ORDER and its reservation"
summary "All checks passed: the low-stock consumer works."
