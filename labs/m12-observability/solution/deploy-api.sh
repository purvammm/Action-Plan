#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) and '$default' are single-quoted on purpose
# deploy-api.sh (solution): the Java 25 function kl-place-order with SnapStart and the HTTP API kl-orders-api, as in
# Module 8, with what Module 12 adds to them:
#   1. the zip from this folder's Maven build: classes at the root, jars in lib/ (LocalApi and LocalTracing left out)
#   2. the log group /aws/lambda/kl-place-order (7 days) and the role kl-place-order-role (least privilege, plus X-Ray
#      writes for active tracing; with the OpenTelemetry layer also CloudWatchLambdaApplicationSignalsExecutionRolePolicy)
#   3. kl-place-order: java25, arm64, 1024 MB, 10 s, SnapStart on published versions, Lambda active tracing, the JSON
#      log format (INFO and above), and, if KL_OTEL_LAYER_ARN is set, the AWS Lambda Layer for OpenTelemetry with
#      AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument
#   4. a new published version (this is when Lambda runs Init and priming and takes the snapshot) and the alias live
#   5. kl-orders-api: one Lambda proxy integration on the alias (payload 2.0, 12 s), a JWT authorizer on
#      kl-store-users, POST /orders and GET /orders/{id}, the $default stage with throttling and JSON access logs in
#      /aws/apigateway/kl-orders-api (7 days), and the invoke permission
# KL_OTEL_LAYER_ARN: the ap-south-1 ARN of the Java layer from the "AWS Lambda Layer for OpenTelemetry ARNs" table at
# https://aws-otel.github.io/docs/getting-started/lambda/ (layer versions change often, so the lab does not pin one).
# AWS Emulator serves no layers of other accounts and cannot run java25, so leave it unset there.
# Run deploy-saga.sh first (the function needs the saga's ARN). Safe to run twice: each run publishes a new version
# and moves live to it, which is how every code or configuration change reaches the API.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
if [ ! -d "$HERE/target/classes" ] || [ ! -d "$HERE/target/lib" ]; then
  echo "deploy-api.sh: build first: (cd $HERE && mvn -q -B package)" >&2
  exit 1
fi
if [ "$POOL_ID" = "None" ] || [ "$CLIENT_ID" = "None" ]; then
  echo "deploy-api.sh: no user pool $POOL_NAME with app client $CLIENT_NAME (deploy base-cdk, or run ./base-emulator.sh)." >&2
  exit 1
fi
OTEL_LAYER="${KL_OTEL_LAYER_ARN:-}"
retry() {   # a new role takes a few seconds to reach Lambda in AWS
  for attempt in 1 2 3 4 5 6 7 8 9 10; do
    if "$@"; then return 0; fi
    [ "$attempt" = 10 ] && return 1
    echo "  (not ready yet, trying again in 3 s)" >&2
    sleep 3
  done
}

# 1. Package: the layout Lambda unpacks fastest; the rehearsal classes stay on your machine
ZIP="$HERE/target/kl-place-order.zip"
rm -f "$ZIP"
(cd "$HERE/target/classes" && zip -q -r -X "$ZIP" . -x 'com/kiranaloop/orders/Local*')
(cd "$HERE/target" && zip -q -r -X "$ZIP" lib)
echo "package: $(unzip -Z1 "$ZIP" | grep -c '^lib/.*\.jar$') jars in lib/, $(unzip -Z1 "$ZIP" | grep -c '\.class$') classes, $(du -h "$ZIP" | cut -f1)"

# 2. Log group with retention, and a role that may do exactly what the handler does, plus sending its trace
aws logs create-log-group --log-group-name "$FN_LOGS" --tags "$TAGS_KV" 2> /dev/null || true
aws logs put-retention-policy --log-group-name "$FN_LOGS" --retention-in-days 7
TABLE_ARN="arn:aws:dynamodb:$REGION:$ACCOUNT:table/$TABLE"
POLICY=$(jq -n -c --arg table "$TABLE_ARN" --arg saga "$SAGA_ARN" --arg logs "arn:aws:logs:$REGION:$ACCOUNT:log-group:$FN_LOGS:*" '{
  Version: "2012-10-17", Statement: [
  {Sid: "Logs", Effect: "Allow", Action: ["logs:CreateLogStream", "logs:PutLogEvents"], Resource: $logs},
  {Sid: "Orders", Effect: "Allow", Action: ["dynamodb:PutItem", "dynamodb:GetItem", "dynamodb:BatchGetItem"], Resource: $table},
  {Sid: "OrderById", Effect: "Allow", Action: "dynamodb:Query", Resource: ($table + "/index/GSI1")},
  {Sid: "Saga", Effect: "Allow", Action: ["states:StartExecution", "states:DescribeStateMachine"], Resource: $saga},
  {Sid: "XRayWrite", Effect: "Allow", Action: ["xray:PutTraceSegments", "xray:PutTelemetryRecords"], Resource: "*"}]}')
if ! aws iam get-role --role-name kl-place-order-role > /dev/null 2>&1; then
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws iam create-role --role-name kl-place-order-role --tags $TAGS_CLI > /dev/null --assume-role-policy-document \
    '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
fi
aws iam put-role-policy --role-name kl-place-order-role --policy-name kl-place-order-access --policy-document "$POLICY"
if [ -n "$OTEL_LAYER" ]; then   # the layer sends spans and Application Signals metrics on the function's behalf
  aws iam attach-role-policy --role-name kl-place-order-role \
    --policy-arn arn:aws:iam::aws:policy/CloudWatchLambdaApplicationSignalsExecutionRolePolicy
fi
ROLE_ARN=$(aws iam get-role --role-name kl-place-order-role --query Role.Arn --output text)

# 3. The function. SnapStart applies to published versions only, never to $LATEST.
ENV_VARS="Variables={TABLE_NAME=$TABLE,SAGA_ARN=$SAGA_ARN}"
LAYER_ARGS=()
if [ -n "$OTEL_LAYER" ]; then
  ENV_VARS="Variables={TABLE_NAME=$TABLE,SAGA_ARN=$SAGA_ARN,AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument,OTEL_SERVICE_NAME=$FN}"
  LAYER_ARGS=(--layers "$OTEL_LAYER")
fi
LOGGING="LogFormat=JSON,ApplicationLogLevel=INFO,SystemLogLevel=INFO"
if aws lambda get-function --function-name "$FN" > /dev/null 2>&1; then
  aws lambda update-function-code --function-name "$FN" --zip-file "fileb://$ZIP" --query FunctionName --output text > /dev/null
  aws lambda wait function-updated-v2 --function-name "$FN"
  aws lambda update-function-configuration --function-name "$FN" --environment "$ENV_VARS" "${LAYER_ARGS[@]}" \
    --snap-start ApplyOn=PublishedVersions --tracing-config Mode=Active --logging-config "$LOGGING" \
    --query FunctionName --output text > /dev/null
  aws lambda wait function-updated-v2 --function-name "$FN"
  echo "$FN: code and configuration updated"
else
  retry aws lambda create-function --function-name "$FN" --runtime java25 --architectures arm64 \
    --handler com.kiranaloop.orders.PlaceOrderHandler --memory-size 1024 --timeout 10 \
    --role "$ROLE_ARN" --zip-file "fileb://$ZIP" --environment "$ENV_VARS" "${LAYER_ARGS[@]}" \
    --snap-start ApplyOn=PublishedVersions --tracing-config Mode=Active --logging-config "$LOGGING" \
    --tags "$TAGS_KV" --query FunctionName --output text > /dev/null
  aws lambda wait function-active-v2 --function-name "$FN"
  echo "$FN: created"
fi
if [ -z "$OTEL_LAYER" ]; then
  echo "$FN: no OpenTelemetry layer (KL_OTEL_LAYER_ARN is not set): Lambda active tracing only"
fi

# 4. Publish: Lambda runs Init and beforeCheckpoint now, snapshots the result, then the version becomes Active
VERSION=$(aws lambda publish-version --function-name "$FN" --description "kl-place-order $(date -u +%FT%TZ)" --query Version --output text)
aws lambda wait function-active-v2 --function-name "$FN:$VERSION"
if aws lambda get-alias --function-name "$FN" --name "$ALIAS" > /dev/null 2>&1; then
  aws lambda update-alias --function-name "$FN" --name "$ALIAS" --function-version "$VERSION" --query Name --output text > /dev/null
else
  aws lambda create-alias --function-name "$FN" --name "$ALIAS" --function-version "$VERSION" --query Name --output text > /dev/null
fi
ALIAS_ARN="arn:aws:lambda:$REGION:$ACCOUNT:function:$FN:$ALIAS"
aws lambda get-function-configuration --function-name "$FN" --qualifier "$ALIAS" \
  --query '[FunctionName, Version, Runtime, Architectures[0], SnapStart.OptimizationStatus, TracingConfig.Mode, LoggingConfig.LogFormat, length(Layers || `[]`)]' --output text

# 5. The API: create it once, then make every part match this script
if [ "$API_ID" = "None" ]; then
  API_ID=$(aws apigatewayv2 create-api --name "$API_NAME" --protocol-type HTTP --tags "$TAGS_KV" --query ApiId --output text)
  echo "$API_NAME: created"
fi
INT_ID=$(aws apigatewayv2 get-integrations --api-id "$API_ID" --query 'Items[0].IntegrationId' --output text)
if [ "$INT_ID" = "None" ]; then
  INT_ID=$(aws apigatewayv2 create-integration --api-id "$API_ID" --integration-type AWS_PROXY --integration-uri "$ALIAS_ARN" \
    --payload-format-version 2.0 --timeout-in-millis 12000 --query IntegrationId --output text)
else
  aws apigatewayv2 update-integration --api-id "$API_ID" --integration-id "$INT_ID" --integration-uri "$ALIAS_ARN" \
    --payload-format-version 2.0 --timeout-in-millis 12000 > /dev/null
fi
ISSUER="https://cognito-idp.$REGION.amazonaws.com/$POOL_ID"
AUTH_ID=$(aws apigatewayv2 get-authorizers --api-id "$API_ID" --query "Items[?Name=='kl-store-users'].AuthorizerId | [0]" --output text)
if [ "$AUTH_ID" = "None" ]; then
  AUTH_ID=$(aws apigatewayv2 create-authorizer --api-id "$API_ID" --name kl-store-users --authorizer-type JWT \
    --identity-source '$request.header.Authorization' \
    --jwt-configuration "Audience=$CLIENT_ID,Issuer=$ISSUER" --query AuthorizerId --output text)
else   # a re-deployed base has a new pool ID: trust the current pool and app client
  aws apigatewayv2 update-authorizer --api-id "$API_ID" --authorizer-id "$AUTH_ID" \
    --jwt-configuration "Audience=$CLIENT_ID,Issuer=$ISSUER" > /dev/null
fi
for ROUTE in 'POST /orders' 'GET /orders/{id}'; do
  ROUTE_ID=$(aws apigatewayv2 get-routes --api-id "$API_ID" --query "Items[?RouteKey=='$ROUTE'].RouteId | [0]" --output text)
  if [ "$ROUTE_ID" = "None" ]; then
    aws apigatewayv2 create-route --api-id "$API_ID" --route-key "$ROUTE" --target "integrations/$INT_ID" \
      --authorization-type JWT --authorizer-id "$AUTH_ID" --query '[RouteKey, AuthorizationType]' --output text
  else
    aws apigatewayv2 update-route --api-id "$API_ID" --route-id "$ROUTE_ID" --target "integrations/$INT_ID" \
      --authorization-type JWT --authorizer-id "$AUTH_ID" --query '[RouteKey, AuthorizationType]' --output text
  fi
done
# Access logs: one JSON line per request. An HTTP API sends no traces to X-Ray, so its side of a slow request is here
# and in its metrics; requestId is the apiRequestId of the function's log line, lambdaRequestId its requestId.
aws logs create-log-group --log-group-name "$API_LOGS" --tags "$TAGS_KV" 2> /dev/null || true
aws logs put-retention-policy --log-group-name "$API_LOGS" --retention-in-days 7
ACCESS_LOG=$(jq -n -c --arg arn "arn:aws:logs:$REGION:$ACCOUNT:log-group:$API_LOGS" '{DestinationArn: $arn, Format: ({
  requestId: "$context.requestId", routeKey: "$context.routeKey", status: "$context.status",
  responseLatency: "$context.responseLatency", integrationLatency: "$context.integrationLatency",
  lambdaRequestId: "$context.integration.requestId", integrationError: "$context.integrationErrorMessage",
  authorizerError: "$context.authorizer.error", requestTime: "$context.requestTime"} | tojson)}')
if ! aws apigatewayv2 get-stage --api-id "$API_ID" --stage-name '$default' > /dev/null 2>&1; then
  aws apigatewayv2 create-stage --api-id "$API_ID" --stage-name '$default' --auto-deploy \
    --default-route-settings ThrottlingRateLimit=20,ThrottlingBurstLimit=40 --access-log-settings "$ACCESS_LOG" \
    --tags "$TAGS_KV" > /dev/null
else
  aws apigatewayv2 update-stage --api-id "$API_ID" --stage-name '$default' --access-log-settings "$ACCESS_LOG" > /dev/null
fi
# API Gateway may invoke the alias, from this API only (a second run replaces the statement)
aws lambda remove-permission --function-name "$FN" --qualifier "$ALIAS" --statement-id kl-orders-api > /dev/null 2>&1 || true
aws lambda add-permission --function-name "$FN" --qualifier "$ALIAS" --statement-id kl-orders-api \
  --action lambda:InvokeFunction --principal apigateway.amazonaws.com \
  --source-arn "arn:aws:execute-api:$REGION:$ACCOUNT:$API_ID/*" > /dev/null
aws apigatewayv2 get-integrations --api-id "$API_ID" --query 'Items[0].[IntegrationType, IntegrationUri, PayloadFormatVersion, TimeoutInMillis]' --output text
echo "access log: $(aws apigatewayv2 get-stage --api-id "$API_ID" --stage-name '$default' --query 'AccessLogSettings.DestinationArn' --output text | sed 's/.*log-group://')"
echo "$API_NAME: $(aws apigatewayv2 get-api --api-id "$API_ID" --query ApiEndpoint --output text)"
