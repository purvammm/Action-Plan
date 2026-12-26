#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath and jq programs are single-quoted on purpose
# verify.sh: checks the Module 11 lab. Prints PASS or FAIL per check and exits 1 if any check fails.
#   ./verify.sh              the four stacks and what they hold, a live fan-out of one test event, the two OIDC roles
#   ./verify.sh --destroyed  after cdk destroy --all: no KiranaLoop stacks or named resources left, then the sweep
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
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
published() { [ -n "$1" ] && [ "$1" != "\$LATEST" ] && [ "$2" = PublishedVersions ]; }   # published <version> <SnapStart ApplyOn>
stack_status() { aws cloudformation describe-stacks --stack-name "$1" --query 'Stacks[0].StackStatus' --output text 2> /dev/null || echo NONE; }
queue_url() { aws sqs get-queue-url --queue-name "$1" --query QueueUrl --output text 2> /dev/null || echo None; }
summary() { echo; if [ "$fails" -eq 0 ]; then echo "$1"; else echo "$fails check(s) failed."; fi; [ "$fails" -eq 0 ]; }

if [ "${1:-}" = "--destroyed" ]; then
  for s in $STACKS; do
    st=$(stack_status "$s")
    case "$st" in NONE|DELETE_COMPLETE) pass "stack $s is gone" ;; *) fail "stack $s still exists ($st)" ;; esac
  done
  expect "table $TABLE is gone" "table $TABLE still exists (with -c stage=prod it stays on purpose)" \
    same "$(aws dynamodb list-tables --query "length(TableNames[?@=='$TABLE'])" --output text)" 0
  expect "bus $BUS is gone" "bus $BUS still exists" same "$(aws events list-event-buses --name-prefix "$BUS" --query 'length(EventBuses)' --output text)" 0
  expect "archive $ARCHIVE is gone" "archive $ARCHIVE still exists" same "$(aws events list-archives --name-prefix "$ARCHIVE" --query 'length(Archives)' --output text)" 0
  expect "no kl- queues left" "kl- queues are left" same "$(aws sqs list-queues --queue-name-prefix kl- --query 'length(QueueUrls || `[]`)' --output text)" 0
  expect "API $API_NAME is gone" "API $API_NAME still exists" same "$(aws apigatewayv2 get-apis --query "length(Items[?Name=='$API_NAME'])" --output text)" 0
  expect "no /aws/lambda/kl-* log groups left" "/aws/lambda/kl-* log groups are left" \
    same "$(aws logs describe-log-groups --log-group-name-prefix /aws/lambda/kl- --query 'length(logGroups)' --output text)" 0
  if "$HERE/../tools/sweep.sh" > "$TMP/sweep.txt" 2>&1; then
    pass "sweep: $(tail -1 "$TMP/sweep.txt")"
  else
    grep '^FAIL' "$TMP/sweep.txt" || true
    fail "sweep: something billable or forgotten remains"
  fi
  summary "All checks passed: the environment is gone."
  exit
fi

# 1. The four stacks
for s in $STACKS; do
  st=$(stack_status "$s")
  case "$st" in CREATE_COMPLETE|UPDATE_COMPLETE) pass "stack $s $st" ;; *) fail "stack $s is $st (expected CREATE_COMPLETE or UPDATE_COMPLETE)" ;; esac
done
expect "CDKToolkit (the bootstrap stack) exists" "no CDKToolkit stack: run cdk bootstrap" [ "$(stack_status CDKToolkit)" != NONE ]

# 2. KlNetwork: kl-vpc as in Module 3, no NAT gateway, two gateway endpoints on the private route tables
VPC_ID=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc Name=tag:lab,Values=m11 --query 'Vpcs[0].VpcId' --output text)
if [ "$VPC_ID" = "None" ]; then
  fail "no VPC named kl-vpc with the tag lab=m11"
else
  expect "kl-vpc is 10.20.0.0/16" "kl-vpc does not use 10.20.0.0/16" \
    same "$(aws ec2 describe-vpcs --vpc-ids "$VPC_ID" --query 'Vpcs[0].CidrBlock' --output text)" 10.20.0.0/16
  got=$(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" \
    --query 'Subnets[].[Tags[?Key==`Name`].Value | [0], CidrBlock, AvailabilityZone]' --output text | tr '\t' ' ' | sort | paste -sd ';' -)
  want="kl-isolated-1a 10.20.20.0/24 ${REGION}a;kl-isolated-1b 10.20.21.0/24 ${REGION}b;kl-private-1a 10.20.10.0/24 ${REGION}a"
  want="$want;kl-private-1b 10.20.11.0/24 ${REGION}b;kl-public-1a 10.20.0.0/24 ${REGION}a;kl-public-1b 10.20.1.0/24 ${REGION}b"
  expect "six subnets with the Module 3 names, ranges and AZs" "the subnets differ from the Module 3 plan: $got" same "$got" "$want"
  expect "no NAT gateway in kl-vpc" "kl-vpc has a NAT gateway (billed by the hour)" same "$(aws ec2 describe-nat-gateways \
    --filter "Name=vpc-id,Values=$VPC_ID" Name=state,Values=pending,available --query 'length(NatGateways)' --output text)" 0
  expect "no interface endpoints in kl-vpc (they bill by the hour)" "kl-vpc has interface endpoints" same "$(aws ec2 describe-vpc-endpoints \
    --filters "Name=vpc-id,Values=$VPC_ID" Name=vpc-endpoint-type,Values=Interface --query 'length(VpcEndpoints)' --output text)" 0
  PRIVATE_RTBS=$(aws ec2 describe-route-tables --filters "Name=vpc-id,Values=$VPC_ID" \
    "Name=association.subnet-id,Values=$(aws ec2 describe-subnets --filters "Name=vpc-id,Values=$VPC_ID" Name=tag:Name,Values=kl-private-1a,kl-private-1b \
    --query 'Subnets[].SubnetId' --output text | tr '\t' ',')" --query 'RouteTables[].RouteTableId' --output text | tr '\t' '\n' | sort | paste -sd ' ' -)
  for svc in s3 dynamodb; do
    rtbs=$(aws ec2 describe-vpc-endpoints --filters "Name=vpc-id,Values=$VPC_ID" "Name=service-name,Values=com.amazonaws.$REGION.$svc" \
      Name=vpc-endpoint-type,Values=Gateway --query 'VpcEndpoints[0].RouteTableIds' --output text | tr '\t' '\n' | sort | paste -sd ' ' -)
    expect "$svc gateway endpoint on the route tables of kl-private-1a and kl-private-1b" "$svc gateway endpoint: route tables '$rtbs'" \
      same "$rtbs" "$PRIVATE_RTBS"
  done
fi

# 3. KlData: kl-orders with GSI1, the sparse GSI2, point-in-time recovery, TTL and a stream; the user pool
aws dynamodb describe-table --table-name "$TABLE" --output json > "$TMP/table.json" 2> /dev/null || echo '{}' > "$TMP/table.json"
expect "$TABLE: PK and SK, on-demand" "$TABLE is missing, or not PK and SK on demand" jq -e \
  '.Table.KeySchema == [{"AttributeName":"PK","KeyType":"HASH"},{"AttributeName":"SK","KeyType":"RANGE"}] and .Table.BillingModeSummary.BillingMode == "PAY_PER_REQUEST"' "$TMP/table.json"
expect "$TABLE: GSI1 on GSI1PK and GSI1SK, all attributes" "$TABLE has no GSI1 on GSI1PK projecting all attributes" jq -e \
  '[.Table.GlobalSecondaryIndexes[]? | select(.IndexName == "GSI1" and .KeySchema[0].AttributeName == "GSI1PK" and .KeySchema[1].AttributeName == "GSI1SK" and .Projection.ProjectionType == "ALL")] | length == 1' "$TMP/table.json"
expect "$TABLE: sparse GSI2 on GSI2PK and GSI2SK with productName, qty, reorderLevel" "$TABLE has no GSI2 as Module 7 designed it" jq -e \
  '[.Table.GlobalSecondaryIndexes[]? | select(.IndexName == "GSI2" and .KeySchema[0].AttributeName == "GSI2PK" and .Projection.ProjectionType == "INCLUDE"
    and (.Projection.NonKeyAttributes | sort) == ["productName", "qty", "reorderLevel"])] | length == 1' "$TMP/table.json"
expect "$TABLE: point-in-time recovery ENABLED" "$TABLE: point-in-time recovery is not enabled" same "$(aws dynamodb describe-continuous-backups \
  --table-name "$TABLE" --query 'ContinuousBackupsDescription.PointInTimeRecoveryDescription.PointInTimeRecoveryStatus' --output text 2> /dev/null)" ENABLED
expect "$TABLE: TTL on expiresAt" "$TABLE: TTL is not on expiresAt" same "$(aws dynamodb describe-time-to-live --table-name "$TABLE" \
  --query 'TimeToLiveDescription.AttributeName' --output text 2> /dev/null)" expiresAt
expect "$TABLE: stream with new and old images" "$TABLE has no NEW_AND_OLD_IMAGES stream" jq -e \
  '.Table.StreamSpecification.StreamViewType == "NEW_AND_OLD_IMAGES"' "$TMP/table.json"
tags=$(aws dynamodb list-tags-of-resource --resource-arn "$(jq -r '.Table.TableArn // "none"' "$TMP/table.json")" \
  --query 'Tags[].[Key, Value]' --output text 2> /dev/null | tr '\t' '=' | sort | paste -sd ' ' - || true)
case "$tags" in *expires=20*lab=m11*owner=purvam*project=kiranaloop*) pass "$TABLE carries the four course tags" ;; *) fail "$TABLE tags are incomplete: '$tags'" ;; esac
POOL_ID=$(aws cognito-idp list-user-pools --max-results 60 --query "UserPools[?Name=='$POOL_NAME'].Id | [0]" --output text)
CLIENT_ID=None
if [ "$POOL_ID" != "None" ]; then
  CLIENT_ID=$(aws cognito-idp list-user-pool-clients --user-pool-id "$POOL_ID" --max-results 60 \
    --query "UserPoolClients[?ClientName=='$CLIENT_NAME'].ClientId | [0]" --output text)
fi
expect "user pool $POOL_NAME with the app client $CLIENT_NAME" "no user pool $POOL_NAME with the app client $CLIENT_NAME" [ "$CLIENT_ID" != None ]

# 4. KlApi: the JWT authorizer on both routes, the alias live on a SnapStart version, the saga
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='$API_NAME'].ApiId | [0]" --output text)
if [ "$API_ID" = "None" ]; then
  fail "no HTTP API $API_NAME"
else
  aws apigatewayv2 get-authorizers --api-id "$API_ID" --query "Items[?Name=='kl-store-users'] | [0]" --output json > "$TMP/authorizer.json"
  expect "$API_NAME: the JWT authorizer trusts $POOL_NAME and only its app client" "$API_NAME: the JWT authorizer does not trust $POOL_NAME and $CLIENT_NAME" \
    jq -e --arg iss "https://cognito-idp.$REGION.amazonaws.com/$POOL_ID" --arg aud "$CLIENT_ID" \
    '.AuthorizerType == "JWT" and .JwtConfiguration.Issuer == $iss and .JwtConfiguration.Audience == [$aud]' "$TMP/authorizer.json"
  AUTH_ID=$(jq -r '.AuthorizerId // "none"' "$TMP/authorizer.json")
  routes=$(aws apigatewayv2 get-routes --api-id "$API_ID" --query "Items[?AuthorizationType=='JWT' && AuthorizerId=='$AUTH_ID'].RouteKey" \
    --output text | tr '\t' '\n' | sort | paste -sd ',' -)
  expect "$API_NAME: both routes require the JWT authorizer" "$API_NAME: routes with the authorizer: '$routes'" same "$routes" "GET /orders/{id},POST /orders"
  integration=$(aws apigatewayv2 get-integrations --api-id "$API_ID" --query 'Items[0].[IntegrationUri, PayloadFormatVersion, TimeoutInMillis]' --output text)
  case "$integration" in *":function:$FN:$ALIAS"*2.0*12000) pass "$API_NAME: integration on $FN:$ALIAS, payload 2.0, 12 s" ;; *) fail "$API_NAME: integration $integration" ;; esac
  URL=$(aws apigatewayv2 get-api --api-id "$API_ID" --query ApiEndpoint --output text)
  CURL=(curl -s -o /dev/null -w '%{http_code}' --max-time 15)
  if [ "$ON_EMULATOR" = "1" ]; then CURL+=(--cacert "$AWS_CA_BUNDLE"); fi
  code=$("${CURL[@]}" -X POST "$URL/orders" -H 'Content-Type: application/json' -d '{"items":[{"productId":"PR-ATTA-5KG","qty":1}]}' || echo 000)
  expect "POST /orders without a token: 401 from the authorizer, before any code runs" "POST /orders without a token answered $code, not 401" same "$code" 401
fi
read -r runtime arch version snap <<< "$(aws lambda get-function-configuration --function-name "$FN:$ALIAS" \
  --query '[Runtime, Architectures[0], Version, SnapStart.ApplyOn]' --output text 2> /dev/null || echo none)"
expect "$FN: java25 on arm64" "$FN: runtime ${runtime:-none}, architecture ${arch:-none}" same "${runtime:-}/${arch:-}" java25/arm64
expect "$FN:$ALIAS is published version ${version:-none}, SnapStart on published versions" "$FN:$ALIAS: version '${version:-}', SnapStart '${snap:-}'" \
  published "${version:-}" "${snap:-}"
expect "/aws/lambda/$FN keeps its logs 7 days" "/aws/lambda/$FN has no 7-day retention" same "$(aws logs describe-log-groups \
  --log-group-name-prefix "/aws/lambda/$FN" --query 'logGroups[0].retentionInDays' --output text)" 7
aws stepfunctions describe-state-machine --state-machine-arn "arn:aws:states:$REGION:$ACCOUNT:stateMachine:$SAGA" --output json \
  > "$TMP/saga.json" 2> /dev/null || echo '{}' > "$TMP/saga.json"
expect "$SAGA: Standard workflow, logging ALL" "$SAGA is missing, not Standard or not logging ALL" jq -e \
  '.type == "STANDARD" and .loggingConfiguration.level == "ALL"' "$TMP/saga.json"
expect "$SAGA: table and payment function filled in, a failed payment goes to ReleaseStock" "$SAGA: placeholders left, or no compensation" \
  jq -e --arg t "$TABLE" '(.definition | test("[$][{]") | not) and (.definition | fromjson
    | (.States.ConfirmOrder.Arguments.TableName == $t) and (.States.MockUpiPayment.Catch | tostring | contains("ReleaseStock")))' "$TMP/saga.json"

# 5. KlAsync: the bus, the archive, and per consumer a rule, a queue with its DLQ and a policy for that rule only
expect "bus $BUS" "no bus $BUS" same "$(aws events describe-event-bus --name "$BUS" --query Name --output text 2> /dev/null)" "$BUS"
archive=$(aws events describe-archive --archive-name "$ARCHIVE" --query '[State, RetentionDays, EventPattern]' --output text 2> /dev/null || echo none)
case "$archive" in ENABLED*30*kl.orders*) pass "archive $ARCHIVE: every kl.orders event for 30 days" ;; *) fail "archive $ARCHIVE: $archive" ;; esac
SAMPLE=$(jq -c --arg account "$ACCOUNT" --arg region "$REGION" '{id: "7f3c9a12-0000-4000-8000-000000000187", "detail-type": "OrderPlaced",
  source: "kl.orders", account: $account, time: "2026-12-23T04:45:00Z", region: $region, resources: [], detail: .}' "$HERE/events/order-placed.json")
for c in $CONSUMERS; do
  RULE_ARN=$(aws events describe-rule --name "kl-$c-orders" --event-bus-name "$BUS" --query Arn --output text 2> /dev/null || echo none)
  Q=$(queue_url "kl-$c-q")
  if [ "$RULE_ARN" = "none" ] || [ "$Q" = "None" ]; then fail "consumer $c: rule kl-$c-orders or queue kl-$c-q missing"; continue; fi
  QUEUE_ARN="arn:aws:sqs:$REGION:$ACCOUNT:kl-$c-q"
  DLQ_ARN="arn:aws:sqs:$REGION:$ACCOUNT:kl-$c-dlq"
  matches=$(aws events test-event-pattern --event-pattern "$(aws events describe-rule --name "kl-$c-orders" --event-bus-name "$BUS" \
    --query EventPattern --output text)" --event "$SAMPLE" --query Result --output text)
  expect "kl-$c-orders matches a sample OrderPlaced" "kl-$c-orders does not match OrderPlaced from kl.orders" same "$matches" True
  targets=$(aws events list-targets-by-rule --rule "kl-$c-orders" --event-bus-name "$BUS" --query 'Targets[].[Arn, DeadLetterConfig.Arn]' --output text | tr '\t' ' ')
  expect "kl-$c-orders: one target, kl-$c-q, and kl-$c-dlq for events it cannot deliver" "kl-$c-orders targets: $targets" same "$targets" "$QUEUE_ARN $DLQ_ARN"
  aws sqs get-queue-attributes --queue-url "$Q" --attribute-names RedrivePolicy Policy --output json > "$TMP/queue.json"
  expect "kl-$c-q: moves a message to kl-$c-dlq after 3 receives" "kl-$c-q: no redrive to kl-$c-dlq after 3 receives" jq -e --arg dlq "$DLQ_ARN" \
    '.Attributes.RedrivePolicy | fromjson | .deadLetterTargetArn == $dlq and (.maxReceiveCount | tonumber) == 3' "$TMP/queue.json"
  expect "kl-$c-q: its policy admits only kl-$c-orders, and only over TLS" "kl-$c-q: the policy does not limit senders to kl-$c-orders over TLS" \
    jq -e --arg rule "$RULE_ARN" '.Attributes.Policy | fromjson | .Statement as $s
      | ([$s[] | select(.Effect == "Allow")] | length == 1)
      and ([$s[] | select(.Effect == "Allow" and .Principal.Service == "events.amazonaws.com" and .Condition.ArnEquals["aws:SourceArn"] == $rule)] | length == 1)
      and ([$s[] | select(.Effect == "Deny" and .Condition.Bool["aws:SecureTransport"] == "false")] | length == 1)' "$TMP/queue.json"
  expect "kl-$c-dlq keeps messages 14 days" "kl-$c-dlq does not keep messages 14 days" same "$(aws sqs get-queue-attributes --queue-url \
    "$(queue_url "kl-$c-dlq")" --attribute-names MessageRetentionPeriod --query Attributes.MessageRetentionPeriod --output text 2> /dev/null)" 1209600
done

# 6. Live: one test OrderPlaced must reach all three queues through the policies that the CDK wrote
if [ "$ON_EMULATOR" = "1" ]; then
  echo "SKIP live fan-out test: AWS Emulator 1.0.1367 applies the queues' TLS-only Deny to EventBridge's own deliveries, so nothing arrives; run verify.sh in your account"
elif [ "$fails" -eq 0 ]; then
  ID="ORD-2026-9$(date -u +%H%M%S)"
  DETAIL=$(jq -c --arg id "$ID" '.orderId = $id' "$HERE/events/order-placed.json")
  aws events put-events --query FailedEntryCount --output text > /dev/null --entries \
    "$(jq -nc --arg bus "$BUS" --arg d "$DETAIL" '[{Source: "kl.orders", DetailType: "OrderPlaced", EventBusName: $bus, Detail: $d}]')"
  for c in $CONSUMERS; do
    Q=$(queue_url "kl-$c-q")
    found=no
    for _ in 1 2 3; do
      MSG=$(aws sqs receive-message --queue-url "$Q" --max-number-of-messages 10 --wait-time-seconds 10 --output json)
      [ -n "$MSG" ] || MSG='{}'
      HANDLE=$(jq -r --arg id "$ID" '[.Messages[]? | select((.Body | fromjson | .detail.orderId) == $id)][0].ReceiptHandle // empty' <<< "$MSG")
      if [ -n "$HANDLE" ]; then
        aws sqs delete-message --queue-url "$Q" --receipt-handle "$HANDLE"
        found=yes
        break
      fi
    done
    expect "test event $ID reached kl-$c-q (and was deleted)" "test event $ID did not reach kl-$c-q within 30 s" same "$found" yes
  done
else
  echo "SKIP live fan-out test: fix the FAIL lines above first"
fi

# 7. The OIDC roles: the repository pinned by its immutable IDs (lesson 11.5)
OWNER="${GITHUB_REPO%%/*}"
NAME="${GITHUB_REPO#*/}"
for r in "$DEPLOY_ROLE" "$READONLY_ROLE"; do
  aws iam get-role --role-name "$r" --query Role.AssumeRolePolicyDocument --output json > "$TMP/trust-$r.json" 2> /dev/null || echo '{}' > "$TMP/trust-$r.json"
done
expect "$DEPLOY_ROLE trusts only the production environment of $GITHUB_REPO on main, by owner and repository ID" \
  "$DEPLOY_ROLE does not trust repo:$OWNER@<owner ID>/$NAME@<repository ID>:environment:production with ref refs/heads/main (run ./pipeline-roles.sh)" \
  jq -e --arg p "^repo:$OWNER@[0-9]+/$NAME@[0-9]+:environment:production$" '.Statement[0] as $s
    | ($s.Principal.Federated | endswith(":oidc-provider/token.actions.githubusercontent.com"))
    and $s.Condition.StringEquals["token.actions.githubusercontent.com:aud"] == "sts.amazonaws.com"
    and ($s.Condition.StringEquals["token.actions.githubusercontent.com:sub"] | type == "string" and test($p))
    and $s.Condition.StringEquals["token.actions.githubusercontent.com:ref"] == "refs/heads/main"' "$TMP/trust-$DEPLOY_ROLE.json"
expect "$READONLY_ROLE trusts pull requests and main of $GITHUB_REPO, by owner and repository ID" \
  "$READONLY_ROLE is not limited to pull_request and ref:refs/heads/main of $GITHUB_REPO (run ./pipeline-roles.sh)" \
  jq -e --arg p "^repo:$OWNER@[0-9]+/$NAME@[0-9]+:(pull_request|ref:refs/heads/main)$" '.Statement[0].Condition.StringEquals as $c
    | $c["token.actions.githubusercontent.com:aud"] == "sts.amazonaws.com"
    and ($c["token.actions.githubusercontent.com:sub"] | type == "array" and length == 2 and all(test($p)))' "$TMP/trust-$READONLY_ROLE.json"
expect "$READONLY_ROLE may assume the CDK lookup role and nothing else" "$READONLY_ROLE may assume more than the CDK lookup role" \
  same "$(aws iam get-role-policy --role-name "$READONLY_ROLE" --policy-name "$READONLY_ROLE-permissions" \
    --query 'PolicyDocument.Statement[].Resource' --output text 2> /dev/null)" "arn:aws:iam::$ACCOUNT:role/cdk-hnb659fds-lookup-role-$ACCOUNT-$REGION"

summary "All checks passed."
