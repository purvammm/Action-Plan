# shellcheck shell=bash
# lab-env.sh: source it (source ./lab-env.sh) to set the names this lab uses in your shell:
#   ACCOUNT, ON_EMULATOR   the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   TABLE                  kl-orders, the single table (from base-cdk, or base-emulator.sh)
#   POOL_ID, CLIENT_ID     the user pool kl-store-users and its app client kl-store-app ("None" until they exist)
#   STORE_ID, TEST_USER    ST-PUN-0042 and its owner's test user, owner-st-pun-0042
#   FN, ALIAS, UPI_FN      kl-place-order, its alias live, and kl-mock-upi-payment
#   SAGA, SAGA_ARN         kl-order-saga and its ARN
#   API_NAME, API_ID, API_URL   kl-orders-api, its ID and its endpoint ("None" until it exists)
#   KL_CODE                the Maven project LocalApi and kl-orders.sh run: solution/ unless you export
#                          KL_CODE="$PWD/starter" once your exercises are done
#   EXPIRES, TAGS_*        the expires date for new resources and the four lab tags in each CLI's format
# It only reads. The other scripts of the lab source it too.
LAB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAB_REGION="${AWS_REGION:-ap-south-1}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
TABLE=kl-orders
POOL_NAME=kl-store-users
CLIENT_NAME=kl-store-app
STORE_ID=ST-PUN-0042
TEST_USER=owner-st-pun-0042
FN=kl-place-order
ALIAS=live
UPI_FN=kl-mock-upi-payment
SAGA=kl-order-saga
SAGA_ARN="arn:aws:states:$LAB_REGION:$ACCOUNT:stateMachine:$SAGA"
API_NAME=kl-orders-api
STACK=KlOrdersBase
KL_CODE="${KL_CODE:-$LAB_DIR/solution}"
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"
TAGS_CLI="Key=project,Value=kiranaloop Key=lab,Value=m08 Key=owner,Value=purvam Key=expires,Value=$EXPIRES"   # IAM, DynamoDB
TAGS_KV="project=kiranaloop,lab=m08,owner=purvam,expires=$EXPIRES"                                         # Lambda, API Gateway, Logs, Cognito
TAGS_SFN="key=project,value=kiranaloop key=lab,value=m08 key=owner,value=purvam key=expires,value=$EXPIRES"   # Step Functions
POOL_ID=$(aws cognito-idp list-user-pools --region "$LAB_REGION" --max-results 60 \
  --query "UserPools[?Name=='$POOL_NAME'].Id | [0]" --output text 2> /dev/null || echo None)
CLIENT_ID=None
if [ -n "$POOL_ID" ] && [ "$POOL_ID" != "None" ]; then
  CLIENT_ID=$(aws cognito-idp list-user-pool-clients --region "$LAB_REGION" --user-pool-id "$POOL_ID" --max-results 60 \
    --query "UserPoolClients[?ClientName=='$CLIENT_NAME'].ClientId | [0]" --output text 2> /dev/null || echo None)
else
  POOL_ID=None
fi
API_ID=$(aws apigatewayv2 get-apis --region "$LAB_REGION" --query "Items[?Name=='$API_NAME'].ApiId | [0]" --output text 2> /dev/null || echo None)
API_URL=None
if [ -n "$API_ID" ] && [ "$API_ID" != "None" ]; then
  API_URL=$(aws apigatewayv2 get-api --region "$LAB_REGION" --api-id "$API_ID" --query ApiEndpoint --output text)
else
  API_ID=None
fi
# shellcheck disable=SC2034  # these are used by the scripts that source this file
export ACCOUNT ON_EMULATOR TABLE POOL_NAME CLIENT_NAME STORE_ID TEST_USER FN ALIAS UPI_FN SAGA SAGA_ARN API_NAME STACK \
  KL_CODE EXPIRES TAGS_CLI TAGS_KV TAGS_SFN POOL_ID CLIENT_ID API_ID API_URL
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  _kl_where=""
  if [ "$ON_EMULATOR" = "1" ]; then _kl_where=" (AWS Emulator)"; fi
  printf 'account %s%s, Region %s, table %s, user pool %s, app client %s, API %s\n' "$ACCOUNT" "$_kl_where" \
    "$LAB_REGION" "$TABLE" "$POOL_ID" "$CLIENT_ID" "$API_ID"
  unset _kl_where
fi
