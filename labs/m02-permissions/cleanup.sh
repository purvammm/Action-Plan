#!/usr/bin/env bash
# cleanup.sh: deletes everything the Module 2 lab created, newest first, then runs the sweep. Safe to run twice.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

# The secret goes first: it is encrypted with the key. A 7-day recovery window lets you undo a mistake
# with restore-secret; the secret is not listed or usable while it waits.
if grep -q None <<< "$(aws secretsmanager describe-secret --secret-id kl/orders/db --query DeletedDate --output text 2>/dev/null)"; then
  WHEN=$(aws secretsmanager delete-secret --secret-id kl/orders/db --recovery-window-in-days 7 --query DeletionDate --output text)
  echo "secret kl/orders/db scheduled for deletion on $WHEN (restore-secret undoes it until then)"
else echo "secret kl/orders/db: already deleted or scheduled"; fi

# KMS keys are never deleted at once: 7 days is the shortest waiting period, and you can cancel until then.
KEY_ID=$(aws kms describe-key --key-id alias/kl-app --query KeyMetadata.KeyId --output text 2>/dev/null || true)
if [ -n "$KEY_ID" ]; then
  aws kms delete-alias --alias-name alias/kl-app
  STATE=$(aws kms schedule-key-deletion --key-id "$KEY_ID" --pending-window-in-days 7 --query KeyState --output text)
  echo "key $KEY_ID is $STATE for 7 days (cancel-key-deletion undoes it until then)"
else echo "key alias/kl-app: already gone"; fi

for r in kl-github-deploy kl-app-role kl-readonly-auditor kl-developer; do
  if aws iam get-role --role-name "$r" >/dev/null 2>&1; then
    for p in $(aws iam list-role-policies --role-name "$r" --query 'PolicyNames[]' --output text); do
      aws iam delete-role-policy --role-name "$r" --policy-name "$p"
    done
    aws iam delete-role --role-name "$r"; echo "deleted role $r"
  else echo "role $r: already gone"; fi
done
OIDC_ARN="arn:aws:iam::$ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" >/dev/null 2>&1; then
  aws iam delete-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN"; echo "deleted the GitHub OIDC provider"
fi

for b in "kl-invoices-$ACCOUNT_ID" "kl-dev-$ACCOUNT_ID"; do
  if aws s3api head-bucket --bucket "$b" >/dev/null 2>&1; then
    aws s3 rm "s3://$b" --recursive --quiet
    aws s3api delete-bucket --bucket "$b"; echo "deleted bucket $b"
  else echo "bucket $b: already gone"; fi
done
rm -rf "$HERE/work"
echo "The CLI profiles kl-developer, kl-readonly-auditor and kl-app stay in ~/.aws/config; they are harmless without the roles."
exec "$HERE/../tools/sweep.sh"
