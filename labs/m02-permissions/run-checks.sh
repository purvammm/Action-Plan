#!/usr/bin/env bash
# run-checks.sh: tries ten actions as the lab roles and compares the outcome with your predictions.
#
#   ./run-checks.sh                     live: assumes each role through its CLI profile (MFA prompts)
#   MODE=simulate ./run-checks.sh       asks the IAM policy simulator instead (identity policies only)
#   PREDICTIONS=solution/predictions.csv ./run-checks.sh
#
# Writes work/results.csv and exits 1 if any outcome differs from the prediction.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
MODE="${MODE:-live}"
PREDICTIONS="${PREDICTIONS:-$HERE/starter/predictions.csv}"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
DEV="kl-dev-$ACCOUNT_ID"; INV="kl-invoices-$ACCOUNT_ID"
KEY_ARN=$(aws kms describe-key --key-id alias/kl-app --query KeyMetadata.Arn --output text)
SECRET_ARN=$(aws secretsmanager describe-secret --secret-id kl/orders/db --query ARN --output text)
mkdir -p "$HERE/work"
printf 'hello from kl-developer\n' >"$HERE/work/hello.txt"

# num | profile | role | IAM action | resource ARN | Region | CLI arguments for the live attempt
CHECKS=(
  "1|kl-developer|kl-developer|s3:PutObject|arn:aws:s3:::$DEV/hello.txt|$REGION|s3api put-object --bucket $DEV --key hello.txt --body $HERE/work/hello.txt"
  "2|kl-developer|kl-developer|s3:GetObject|arn:aws:s3:::$INV/invoices/ORD-2026-000187.pdf|$REGION|s3api get-object --bucket $INV --key invoices/ORD-2026-000187.pdf $HERE/work/out-2.pdf"
  "3|kl-developer|kl-developer|ec2:DescribeInstances|*|us-west-2|ec2 describe-instances --region us-west-2"
  "4|kl-developer|kl-developer|secretsmanager:GetSecretValue|$SECRET_ARN|$REGION|secretsmanager get-secret-value --secret-id kl/orders/db"
  "5|kl-readonly-auditor|kl-readonly-auditor|cloudtrail:LookupEvents|*|$REGION|cloudtrail lookup-events --max-results 1"
  "6|kl-readonly-auditor|kl-readonly-auditor|s3:GetBucketPolicy|arn:aws:s3:::$INV|$REGION|s3api get-bucket-policy --bucket $INV"
  "7|kl-readonly-auditor|kl-readonly-auditor|s3:GetObject|arn:aws:s3:::$INV/invoices/ORD-2026-000187.pdf|$REGION|s3api get-object --bucket $INV --key invoices/ORD-2026-000187.pdf $HERE/work/out-7.pdf"
  "8|kl-readonly-auditor|kl-readonly-auditor|kms:Decrypt|$KEY_ARN|$REGION|kms decrypt --ciphertext-blob fileb://$HERE/work/sample.enc"
  "9|kl-app|kl-app-role|secretsmanager:GetSecretValue|$SECRET_ARN|$REGION|secretsmanager get-secret-value --secret-id kl/orders/db"
  "10|kl-app|kl-app-role|s3:ListAllMyBuckets|*|$REGION|s3api list-buckets"
)

attempt() {   # prints Allow, Deny or Error
  local profile=$1 role=$2 action=$3 resource=$4 region=$5 cli=$6 out rc=0
  if [ "$MODE" = "simulate" ]; then
    out=$(aws iam simulate-principal-policy --policy-source-arn "arn:aws:iam::$ACCOUNT_ID:role/$role" \
      --action-names "$action" --resource-arns "$resource" \
      --context-entries "ContextKeyName=aws:RequestedRegion,ContextKeyValues=$region,ContextKeyType=string" \
      --query 'EvaluationResults[0].EvalDecision' --output text 2>&1) || rc=$?
    if [ "$rc" -ne 0 ]; then echo "Error"; elif [ "$out" = "allowed" ]; then echo "Allow"; else echo "Deny"; fi
    return 0
  fi
  # shellcheck disable=SC2086  # the CLI arguments are meant to split into words
  out=$(aws --profile "$profile" $cli --output json 2>&1) || rc=$?
  if [ "$rc" -eq 0 ]; then echo "Allow"
  elif printf '%s' "$out" | grep -qE 'AccessDenied|UnauthorizedOperation|not authorized|AccessDeniedException'; then echo "Deny"
  else printf 'Error: %s\n' "$(printf '%s' "$out" | head -n 1 | cut -c1-60)" >&2; echo "Error"; fi
}

printf 'Mode: %s, predictions: %s\n\n' "$MODE" "${PREDICTIONS#"$HERE"/}"
printf '%-3s %-20s %-34s %-9s %-7s %s\n' "#" "principal" "action" "predicted" "actual" "match"
echo "num,principal,action,predicted,actual,match" >"$HERE/work/results.csv"
matches=0
for c in "${CHECKS[@]}"; do
  IFS='|' read -r num profile role action resource region cli <<<"$c"
  predicted=$(awk -F, -v n="$num" 'NR > 1 && $1 == n { print $5 }' "$PREDICTIONS")
  actual=$(attempt "$profile" "$role" "$action" "$resource" "$region" "$cli")
  if [ "$predicted" = "$actual" ]; then match=yes; matches=$((matches + 1)); else match=NO; fi
  label=$action; [ "$region" != "$REGION" ] && label="$action ($region)"
  printf '%-3s %-20s %-34s %-9s %-7s %s\n' "$num" "$role" "$label" "${predicted:--}" "$actual" "$match"
  echo "$num,$role,$action,${predicted:-},$actual,$match" >>"$HERE/work/results.csv"
done
printf '\n%s of %s outcomes match your predictions. Saved work/results.csv\n' "$matches" "${#CHECKS[@]}"
[ "$matches" -eq "${#CHECKS[@]}" ]
