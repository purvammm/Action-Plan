#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) and '$default' are single-quoted on purpose
# base-emulator.sh: builds in AWS Emulator what base-cdk deploys in your account, with the same names and tags:
#   - kl-orders: keys PK/SK, on-demand, GSI1 (GSI1PK/GSI1SK, ALL: an order by its ID), the sparse GSI2 (GSI2PK/GSI2SK,
#     INCLUDE productName, qty, reorderLevel: low stock) and TTL on expiresAt (Module 7's design)
#   - the user pool kl-store-users with the custom attribute storeId, and its public app client kl-store-app
# The emulator's CloudFormation runs only part of what CDK synthesises, so this uses plain CLI calls.
# It refuses to run against a real account, and it is safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
if [ "$ON_EMULATOR" != "1" ]; then
  echo "base-emulator.sh is for AWS Emulator only (this shell talks to account $ACCOUNT). Deploy base-cdk instead." >&2
  exit 1
fi

if aws dynamodb describe-table --table-name "$TABLE" > /dev/null 2>&1; then
  echo "$TABLE: already exists"
else
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws dynamodb create-table --table-name "$TABLE" --billing-mode PAY_PER_REQUEST \
    --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \
      AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \
      AttributeName=GSI2PK,AttributeType=S AttributeName=GSI2SK,AttributeType=S \
    --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \
    --global-secondary-indexes \
      'IndexName=GSI1,KeySchema=[{AttributeName=GSI1PK,KeyType=HASH},{AttributeName=GSI1SK,KeyType=RANGE}],Projection={ProjectionType=ALL}' \
      'IndexName=GSI2,KeySchema=[{AttributeName=GSI2PK,KeyType=HASH},{AttributeName=GSI2SK,KeyType=RANGE}],Projection={ProjectionType=INCLUDE,NonKeyAttributes=[productName,qty,reorderLevel]}' \
    --tags $TAGS_CLI --query 'TableDescription.TableName' --output text > /dev/null
  aws dynamodb wait table-exists --table-name "$TABLE"
  aws dynamodb update-time-to-live --table-name "$TABLE" \
    --time-to-live-specification Enabled=true,AttributeName=expiresAt > /dev/null
  echo "$TABLE: created"
fi
aws dynamodb describe-table --table-name "$TABLE" \
  --query 'Table.[TableName, TableStatus, BillingModeSummary.BillingMode, join(`,`, GlobalSecondaryIndexes[].IndexName)]' --output text
aws dynamodb describe-time-to-live --table-name "$TABLE" \
  --query 'TimeToLiveDescription.[TimeToLiveStatus, AttributeName]' --output text

if [ "$POOL_ID" = "None" ]; then
  POOL_ID=$(aws cognito-idp create-user-pool --pool-name "$POOL_NAME" \
    --admin-create-user-config AllowAdminCreateUserOnly=true \
    --policies 'PasswordPolicy={MinimumLength=12,RequireUppercase=true,RequireLowercase=true,RequireNumbers=true,RequireSymbols=true}' \
    --schema Name=storeId,AttributeDataType=String,Mutable=false \
    --user-pool-tags "$TAGS_KV" --query UserPool.Id --output text)
  echo "$POOL_NAME: created"
else
  echo "$POOL_NAME: already exists"
fi
if [ "$CLIENT_ID" = "None" ]; then
  # A public client (no secret), as a mobile app would be. USER_PASSWORD_AUTH lets token.sh sign the test user in
  # from a terminal; the store app itself would use managed login with PKCE (lesson 8.5).
  aws cognito-idp create-user-pool-client --user-pool-id "$POOL_ID" --client-name "$CLIENT_NAME" \
    --explicit-auth-flows ALLOW_USER_SRP_AUTH ALLOW_USER_PASSWORD_AUTH ALLOW_REFRESH_TOKEN_AUTH \
    --access-token-validity 60 --id-token-validity 60 --refresh-token-validity 30 \
    --token-validity-units AccessToken=minutes,IdToken=minutes,RefreshToken=days \
    --prevent-user-existence-errors ENABLED --query UserPoolClient.ClientName --output text > /dev/null
  echo "$CLIENT_NAME: created"
else
  echo "$CLIENT_NAME: already exists"
fi
aws cognito-idp describe-user-pool --user-pool-id "$POOL_ID" \
  --query 'UserPool.[Name, Policies.PasswordPolicy.MinimumLength, AdminCreateUserConfig.AllowAdminCreateUserOnly, SchemaAttributes[?Name==`custom:storeId`].Name | [0]]' --output text
