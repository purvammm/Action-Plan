#!/usr/bin/env bash
# prove-deny.sh: the extension's proof, PAID PLAN ONLY (after create-org.sh). It signs in to the member account
# kl-dr-sandbox as its OrganizationAccountAccessRole, a role with full administrator permissions, and shows that
# kl-region-guardrail still wins:
#   1. who it is (sts get-caller-identity in the member account);
#   2. allowed: dynamodb list-tables in ap-south-1;
#   3. denied: the same call in us-west-2, with "explicit deny in a service control policy" in the error;
#   4. the management account is not restricted: the same us-west-2 call with your own session succeeds.
# Every call only lists; nothing is created. Exits 0 when the denied action is proven.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; exit 1; }
MEMBER=$(aws organizations list-accounts --output text --query "Accounts[?Name=='kl-dr-sandbox' && State=='ACTIVE'].Id | [0]")
[ "$MEMBER" != "None" ] || fail "no ACTIVE member account kl-dr-sandbox: run ./create-org.sh first"
CREDS=$(aws sts assume-role --role-arn "arn:aws:iam::$MEMBER:role/OrganizationAccountAccessRole" --role-session-name kl-prove-deny \
  --query 'Credentials.[AccessKeyId, SecretAccessKey, SessionToken]' --output text)
read -r KEY SECRET TOKEN <<<"$CREDS"
member() { env -u AWS_PROFILE AWS_ACCESS_KEY_ID="$KEY" AWS_SECRET_ACCESS_KEY="$SECRET" AWS_SESSION_TOKEN="$TOKEN" aws "$@"; }

WHO=$(member sts get-caller-identity --query Arn --output text)
pass "signed in to the member account as $WHO"
member dynamodb list-tables --region ap-south-1 > /dev/null && pass "allowed: dynamodb:ListTables in ap-south-1"
for attempt in 1 2 3 4 5 6; do
  if OUT=$(member dynamodb list-tables --region us-west-2 2>&1); then
    if [ "$attempt" = "6" ]; then fail "dynamodb:ListTables in us-west-2 was allowed: is kl-region-guardrail attached to $MEMBER? (list-policies-for-target)"; fi
    sleep 20; continue                          # a newly attached SCP can take a minute or two to apply
  fi
  if grep -q "explicit deny in a service control policy" <<<"$OUT"; then
    pass "denied: dynamodb:ListTables in us-west-2"
    printf '      %s\n' "$(grep -o 'is not authorized.*' <<<"$OUT" | head -n 1)"
    break
  fi
  fail "us-west-2 failed for another reason: $OUT"
done
aws dynamodb list-tables --region us-west-2 > /dev/null && pass "the management account itself is not restricted by SCPs (the same call with your own session works)"
echo "Proven: an administrator in a member account cannot act outside ap-south-1 and ap-south-2. Run ./cleanup-org.sh next."
