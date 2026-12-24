#!/usr/bin/env bash
# verify.sh: checks the Module 2 permission model. One PASS or FAIL line per check; exits 1 on any FAIL.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
trust() { aws iam get-role --role-name "$1" --query Role.AssumeRolePolicyDocument --output json 2>/dev/null || echo '{}'; }

for r in kl-developer kl-readonly-auditor kl-app-role kl-github-deploy; do
  if aws iam get-role --role-name "$r" >/dev/null 2>&1; then pass "role $r exists"; else fail "role $r is missing"; fi
done
for r in kl-developer kl-readonly-auditor; do
  if trust "$r" | jq -e '[.Statement[] | select(.Effect == "Allow") | .Condition.Bool["aws:MultiFactorAuthPresent"] == "true"] | all' >/dev/null; then
    pass "$r can be assumed only with MFA"; else fail "$r trust policy does not require MFA"; fi
done
if trust kl-github-deploy | jq -e '.Statement[0] | (.Principal.Federated | endswith("oidc-provider/token.actions.githubusercontent.com"))
    and .Condition.StringEquals["token.actions.githubusercontent.com:aud"] == "sts.amazonaws.com"
    and .Condition.StringEquals["token.actions.githubusercontent.com:sub"] == "repo:purvammm/kiranaloop-platform:ref:refs/heads/main"' >/dev/null; then
  pass "kl-github-deploy trusts only the main branch of purvammm/kiranaloop-platform"
else fail "kl-github-deploy trust is not limited to repo purvammm/kiranaloop-platform, branch main"; fi
APP=$(aws iam get-role-policy --role-name kl-app-role --policy-name kl-app-role-permissions --query PolicyDocument --output json 2>/dev/null || echo '{}')
if printf '%s' "$APP" | jq -e '[.Statement[] | select(.Action == "secretsmanager:GetSecretValue" or .Action == ["secretsmanager:GetSecretValue"]) | .Resource | tostring | test("secret:kl/orders/db-")] | length == 1 and all' >/dev/null; then
  pass "kl-app-role reads only the secret kl/orders/db"; else fail "kl-app-role secret permission is not limited to kl/orders/db"; fi
KEY_ID=$(aws kms describe-key --key-id alias/kl-app --query KeyMetadata.KeyId --output text 2>/dev/null || true)
if [ -n "$KEY_ID" ]; then
  pass "KMS key alias/kl-app exists"
  if aws kms get-key-policy --key-id "$KEY_ID" --policy-name default --query Policy --output text |
      jq -e --arg r "arn:aws:iam::$ACCOUNT_ID:role/kl-app-role" '[.Statement[] | select(.Principal.AWS == $r)] | length >= 1' >/dev/null; then
    pass "the key policy names kl-app-role"; else fail "the key policy has no statement for kl-app-role"; fi
else fail "KMS key alias/kl-app is missing"; fi
SP=$(aws secretsmanager get-resource-policy --secret-id kl/orders/db --query ResourcePolicy --output text 2>/dev/null || echo None)
if [ "$SP" != "None" ] && printf '%s' "$SP" | jq -e '[.Statement[] | select(.Effect == "Deny" and (.Action | tostring | test("GetSecretValue")) and .Condition.StringNotEquals["aws:PrincipalArn"] != null)] | length >= 1' >/dev/null; then
  pass "the secret's resource policy denies every principal except kl-app-role"; else fail "the secret kl/orders/db has no Deny for other principals"; fi
RESULTS="$HERE/work/results.csv"
if [ -f "$RESULTS" ]; then
  rows=$(($(wc -l <"$RESULTS") - 1)); ok=$(awk -F, 'NR > 1 && $6 == "yes"' "$RESULTS" | wc -l | tr -d ' ')
  if [ "$rows" -eq 10 ] && [ "$ok" -eq 10 ]; then pass "all 10 outcomes in work/results.csv match the predictions"
  else fail "work/results.csv: $ok of $rows outcomes match (run ./run-checks.sh after filling in predictions)"; fi
else fail "work/results.csv is missing: run ./run-checks.sh"; fi

if [ "$fails" -eq 0 ]; then echo "All checks passed."; else echo "$fails check(s) failed."; exit 1; fi
