#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# token.sh: prints a fresh ID token for the test user owner-st-pun-0042 of kl-store-users, and nothing else on stdout.
#   TOKEN=$(./token.sh)
# It creates the user the first time (custom:storeId = ST-PUN-0042, the claim kl-place-order trusts), then sets a new
# random password as an administrator and signs in with it at once (USER_PASSWORD_AUTH). The password lives only in this
# process: nothing is written to a file or to your shell history. The ID token is valid for 60 minutes.
# Why the ID token: it carries custom:storeId, and the JWT authorizer checks its aud (the app client) and iss.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
if [ "$POOL_ID" = "None" ] || [ "$CLIENT_ID" = "None" ]; then
  echo "token.sh: no user pool $POOL_NAME with app client $CLIENT_NAME yet (deploy base-cdk, or run ./base-emulator.sh)." >&2
  exit 1
fi
if ! aws cognito-idp admin-get-user --user-pool-id "$POOL_ID" --username "$TEST_USER" > /dev/null 2>&1; then
  aws cognito-idp admin-create-user --user-pool-id "$POOL_ID" --username "$TEST_USER" --message-action SUPPRESS \
    --user-attributes Name=email,Value="$TEST_USER@example.com" Name=email_verified,Value=true Name=custom:storeId,Value="$STORE_ID" \
    > /dev/null
  echo "token.sh: created the test user $TEST_USER for $STORE_ID" >&2
fi
PASSWORD="Kl-$(head -c 18 /dev/urandom | base64 | tr -d '/+=')-9a"
aws cognito-idp admin-set-user-password --user-pool-id "$POOL_ID" --username "$TEST_USER" --password "$PASSWORD" --permanent
aws cognito-idp initiate-auth --client-id "$CLIENT_ID" --auth-flow USER_PASSWORD_AUTH \
  --auth-parameters "USERNAME=$TEST_USER,PASSWORD=$PASSWORD" --query AuthenticationResult.IdToken --output text
