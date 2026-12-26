#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) and '$default' are single-quoted on purpose
# verify.sh: checks the Module 8 lab and prints PASS or FAIL for each check; exits 1 if any check fails.
#   Configuration: kl-orders, kl-store-users, kl-mock-upi-payment, kl-order-saga (Standard, with the compensation),
#   kl-place-order (java25, arm64, SnapStart On for the version behind the alias live, no provisioned concurrency),
#   kl-orders-api (both routes behind the JWT authorizer of kl-store-users, integrated with the alias), log retention
#   and tags.
#   Done: (1) a new order returns 201 with an order ID and its saga confirms it; (2) with a forced payment failure the
#   saga releases the stock (back to its starting value) and marks the order FAILED; (3) a retry with the same
#   Idempotency-Key returns the same order ID and writes no second order.
# The Done checks place real orders through kl-orders.sh: through kl-orders-api in your account, and through LocalApi
# (the same handler on this machine) on AWS Emulator, which cannot run java25 functions. Re-run seed-stock.sh first
# if the atta stock is low: each run uses 2 bags.
set -uo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
cd "$HERE" || exit 1
FAILS=0
pass() { echo "PASS $*"; }
fail() { echo "FAIL $*"; FAILS=$((FAILS + 1)); }
check() { local what="$1"; shift; if "$@" > /dev/null 2>&1; then pass "$what"; else fail "$what"; fi; }
q() { aws "$@" --output text 2> /dev/null; }
atta() { q dynamodb get-item --table-name "$TABLE" --consistent-read --key \
  "{\"PK\":{\"S\":\"STORE#$STORE_ID\"},\"SK\":{\"S\":\"STOCK#PR-ATTA-5KG\"}}" --query Item.qty.N; }
orders() { q dynamodb query --table-name "$TABLE" --consistent-read --select COUNT --key-condition-expression 'PK = :pk AND begins_with(SK, :o)' \
  --expression-attribute-values "{\":pk\":{\"S\":\"STORE#$STORE_ID\"},\":o\":{\"S\":\"ORDER#\"}}" --query Count; }
status_of() {   # $1 order ID, $2 the status expected: GSI1 is eventually consistent, so allow it a few seconds
  local s=None
  for _ in 1 2 3 4 5 6; do
    s=$(q dynamodb query --table-name "$TABLE" --index-name GSI1 --key-condition-expression 'GSI1PK = :o' \
      --expression-attribute-values "{\":o\":{\"S\":\"ORDER#$1\"}}" --query 'Items[0].status.S')
    [ "$s" = "${2:-}" ] && break
    sleep 1
  done
  echo "$s"
}
saga_end() { ./kl-orders.sh wait "$1" 2> /dev/null | head -1 | awk '{print $2}'; }

echo "== Configuration"
check "$TABLE is ACTIVE with GSI1" test "$(q dynamodb describe-table --table-name "$TABLE" \
  --query 'join(`,`, [Table.TableStatus, Table.GlobalSecondaryIndexes[?IndexName==`GSI1`].IndexName | [0]])')" = "ACTIVE,GSI1"
check "$TABLE has TTL on expiresAt (idempotency records and reservations expire)" test \
  "$(q dynamodb describe-time-to-live --table-name "$TABLE" --query TimeToLiveDescription.AttributeName)" = expiresAt
check "user pool $POOL_NAME has the attribute custom:storeId" test "$(q cognito-idp describe-user-pool --user-pool-id "$POOL_ID" \
  --query 'UserPool.SchemaAttributes[?Name==`custom:storeId`].Name | [0]')" = "custom:storeId"
check "app client $CLIENT_NAME is a public client (no secret)" test "$(q cognito-idp describe-user-pool-client --user-pool-id "$POOL_ID" \
  --client-id "$CLIENT_ID" --query 'UserPoolClient.ClientSecret')" = None
check "$UPI_FN runs python3.15" test "$(q lambda get-function-configuration --function-name "$UPI_FN" --query Runtime)" = python3.15
DEF=$(q stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" --query definition)
check "$SAGA is a Standard workflow" test "$(q stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" --query type)" = STANDARD
check "$SAGA has ReserveStock, MockUpiPayment, ConfirmOrder and the compensation ReleaseStock after MockUpiPayment fails" \
  jq -e '(.States | has("ReserveStock") and has("MockUpiPayment") and has("ConfirmOrder") and has("ReleaseStock"))
    and (.States.MockUpiPayment.Catch[0].Next == "ReleaseStock")' <<< "$DEF"
FN_CONF=$(q lambda get-function-configuration --function-name "$FN" --query 'join(`,`, [Runtime, Architectures[0], SnapStart.ApplyOn])')
check "$FN is java25 on arm64 with SnapStart on published versions" test "$FN_CONF" = "java25,arm64,PublishedVersions"
LIVE=$(q lambda get-alias --function-name "$FN" --name "$ALIAS" --query FunctionVersion)
live_ok() { [ -n "$LIVE" ] && [ "$LIVE" != None ] && [ "$LIVE" != '$LATEST' ]; }
check "alias $ALIAS points at a published version (${LIVE:-none}), not \$LATEST" live_ok
check "SnapStart is On for version $LIVE" test "$(q lambda get-function-configuration --function-name "$FN" --qualifier "$LIVE" \
  --query SnapStart.OptimizationStatus)" = On
check "$FN has no provisioned concurrency (it bills by the hour and cannot be combined with SnapStart)" test \
  "$(q lambda list-provisioned-concurrency-configs --function-name "$FN" --query 'length(ProvisionedConcurrencyConfigs)')" = 0
ALIAS_ARN="arn:aws:lambda:$REGION:$ACCOUNT:function:$FN:$ALIAS"
check "$API_NAME integrates with $FN:$ALIAS, payload 2.0, 12 s (above the function's 10 s, below the API's 30 s)" test \
  "$(q apigatewayv2 get-integrations --api-id "$API_ID" --query 'join(`,`, [Items[0].IntegrationUri, Items[0].PayloadFormatVersion, to_string(Items[0].TimeoutInMillis)])')" \
  = "$ALIAS_ARN,2.0,12000"
AUTH=$(q apigatewayv2 get-authorizers --api-id "$API_ID" --query 'Items[?AuthorizerType==`JWT`] | [0] | join(`,`, [AuthorizerId, JwtConfiguration.Issuer, JwtConfiguration.Audience[0]])')
check "$API_NAME has a JWT authorizer for $POOL_NAME and $CLIENT_NAME" test "${AUTH#*,}" = "https://cognito-idp.$REGION.amazonaws.com/$POOL_ID,$CLIENT_ID"
for ROUTE in 'POST /orders' 'GET /orders/{id}'; do
  check "route $ROUTE requires that JWT authorizer" test "$(q apigatewayv2 get-routes --api-id "$API_ID" \
    --query "Items[?RouteKey=='$ROUTE'] | [0] | join(',', [AuthorizationType, AuthorizerId])")" = "JWT,${AUTH%%,*}"
done
for GROUP in "/aws/lambda/$FN" "/aws/lambda/$UPI_FN"; do
  check "log group $GROUP keeps logs 7 days or less" test "$(q logs describe-log-groups --log-group-name-prefix "$GROUP" \
    --query "logGroups[?logGroupName=='$GROUP'] | [0].retentionInDays")" -le 7
done
check "$FN is tagged project=kiranaloop, lab=m08" test "$(q lambda list-tags --resource "arn:aws:lambda:$REGION:$ACCOUNT:function:$FN" \
  --query 'join(`,`, [Tags.project, Tags.lab])')" = "kiranaloop,m08"
check "$SAGA is tagged project=kiranaloop, lab=m08" test "$(q stepfunctions list-tags-for-resource --resource-arn "$SAGA_ARN" \
  --query 'join(`,`, [tags[?key==`project`].value | [0], tags[?key==`lab`].value | [0]])')" = "kiranaloop,m08"

echo "== Done"
if [ "$ON_EMULATOR" = "1" ]; then echo "(orders go through LocalApi on this machine: AWS Emulator cannot run java25 functions)"; fi
KEY="verify-$(date +%s)-$RANDOM"
START=$(atta)
OUT=$(./kl-orders.sh place --key "$KEY" --item PR-ATTA-5KG:2 2> /dev/null)
CODE=$(grep -o '^HTTP [0-9]*' <<< "$OUT" | awk '{print $2}')
ORDER=$(tail -1 <<< "$OUT" | jq -r '.orderId // empty' 2> /dev/null)
if [ "$CODE" = 201 ] && [ -n "$ORDER" ]; then pass "POST /orders answered 201 with order ID $ORDER"; else fail "POST /orders answered ${CODE:-nothing}, not 201 with an order ID"; fi
if [ -n "$ORDER" ]; then
  END=$(saga_end "$ORDER")
  ST=$(status_of "$ORDER" CONFIRMED)
  if [ "$END" = SUCCEEDED ] && [ "$ST" = CONFIRMED ] && [ "$(atta)" = $((START - 2)) ]; then
    pass "the saga confirmed $ORDER and took 2 bags of atta ($START -> $((START - 2)))"
  else
    fail "the saga of $ORDER ended ${END:-nowhere}, order status $ST, atta $START -> $(atta)"
  fi
fi

BEFORE=$(atta)
OUT=$(./kl-orders.sh place --vpa st-pun-0042@okdecline --item PR-ATTA-5KG:5 2> /dev/null)
DECLINED=$(tail -1 <<< "$OUT" | jq -r '.orderId // empty' 2> /dev/null)
if [ -n "$DECLINED" ]; then
  END=$(saga_end "$DECLINED")
  NOW=$(atta)
  ST=$(status_of "$DECLINED" FAILED)
  if [ "$END" = FAILED ] && [ "$NOW" = "$BEFORE" ] && [ "$ST" = FAILED ]; then
    pass "forced payment failure: $DECLINED is FAILED and ReleaseStock put the stock back ($BEFORE -> $NOW)"
  else
    fail "forced payment failure: saga ${END:-not found}, atta $BEFORE -> $NOW, order status $ST"
  fi
else
  fail "the order with a declining payer was not accepted: $(tail -1 <<< "$OUT")"
fi

COUNT=$(orders)
OUT=$(./kl-orders.sh place --key "$KEY" --item PR-ATTA-5KG:2 2> /dev/null)
AGAIN=$(tail -1 <<< "$OUT" | jq -r '.orderId // empty' 2> /dev/null)
if [ -n "$ORDER" ] && [ "$AGAIN" = "$ORDER" ] && [ "$(orders)" = "$COUNT" ]; then
  pass "a retry with the same Idempotency-Key returned $AGAIN again, and $STORE_ID still has $COUNT orders"
else
  fail "a retry with the same Idempotency-Key returned '${AGAIN:-nothing}' (first: '$ORDER'); orders $COUNT -> $(orders)"
fi

echo "== $FAILS check(s) failed"
[ "$FAILS" = 0 ]
