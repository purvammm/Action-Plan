#!/usr/bin/env bash
# setup-permissions.sh: builds the KiranaLoop permission model for the Module 2 lab.
#
#   ./setup-permissions.sh                 uses solution/policies
#   SET=starter ./setup-permissions.sh     uses your edited starter/policies
#
# Creates (all tagged project=kiranaloop, lab=m02): buckets kl-dev-<account> and kl-invoices-<account>,
# roles kl-developer, kl-readonly-auditor, kl-app-role and kl-github-deploy (with the GitHub OIDC
# provider), the KMS key alias/kl-app, the secret kl/orders/db, and CLI profiles for the three roles
# you can assume (skipped when NO_PROFILES=1). Safe to run again: existing resources are updated.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
SET="${SET:-solution}"
POLICIES="$HERE/$SET/policies"
LAB_USER="${LAB_USER:-purvam}"
SOURCE_PROFILE="${SOURCE_PROFILE:-kl-dev}"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
EXPIRES=$(date -u -d '+7 days' +%F 2>/dev/null || date -u +%F)
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m02 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
mkdir -p "$HERE/work"
say() { printf '== %s\n' "$*"; }
# render FILE: drop "_exercise" notes, fill in the account ID and the lab user
render() {
  jq -c 'walk(if type == "object" then del(._exercise) else . end)' "$POLICIES/$1" |
    sed -e "s/ACCOUNT_ID/$ACCOUNT_ID/g" -e "s/LAB_USER/$LAB_USER/g"
}

say "Buckets"
for b in "kl-dev-$ACCOUNT_ID" "kl-invoices-$ACCOUNT_ID"; do
  if aws s3api head-bucket --bucket "$b" >/dev/null 2>&1; then echo "$b exists"
  else aws s3api create-bucket --bucket "$b" --create-bucket-configuration "LocationConstraint=$REGION" >/dev/null; echo "$b created"; fi
  aws s3api put-public-access-block --bucket "$b" \
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-tagging --bucket "$b" \
    --tagging "TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m02},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}]"
done
aws s3api put-bucket-policy --bucket "kl-invoices-$ACCOUNT_ID" --policy "$(render invoices-bucket-policy.json)"
printf '%%PDF-1.4 sample invoice ORD-2026-000187 for store ST-PUN-0042\n' >"$HERE/work/ORD-2026-000187.pdf"
aws s3api put-object --bucket "kl-invoices-$ACCOUNT_ID" --key invoices/ORD-2026-000187.pdf \
  --body "$HERE/work/ORD-2026-000187.pdf" --query ETag --output text >/dev/null
echo "uploaded invoices/ORD-2026-000187.pdf"

say "Roles"
role() {   # role NAME TRUST_FILE POLICY_FILE
  if aws iam get-role --role-name "$1" >/dev/null 2>&1; then
    aws iam update-assume-role-policy --role-name "$1" --policy-document "$(render "$2")"
    echo "$1 updated"
  else
    aws iam create-role --role-name "$1" --assume-role-policy-document "$(render "$2")" \
      --max-session-duration 3600 --tags "${TAGS[@]}" --query Role.Arn --output text
  fi
  aws iam put-role-policy --role-name "$1" --policy-name "$1-permissions" --policy-document "$(render "$3")"
}
OIDC_ARN="arn:aws:iam::$ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
if ! aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" >/dev/null 2>&1; then
  aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com \
    --client-id-list sts.amazonaws.com --tags "${TAGS[@]}" --query OpenIDConnectProviderArn --output text
fi
role kl-developer trust-human.json developer.json
role kl-readonly-auditor trust-human.json auditor.json
role kl-app-role trust-app.json app.json
role kl-github-deploy trust-github.json github-deploy.json

say "KMS key alias/kl-app"
KEY_ID=$(aws kms describe-key --key-id alias/kl-app --query KeyMetadata.KeyId --output text 2>/dev/null || true)
if [ -z "$KEY_ID" ]; then
  # A new role can take a few seconds to become usable in a key policy: retry.
  for attempt in 1 2 3 4 5 6; do
    if KEY_ID=$(aws kms create-key --description "KiranaLoop app data key (lab m02)" --policy "$(render key-policy.json)" \
        --tags TagKey=project,TagValue=kiranaloop TagKey=lab,TagValue=m02 TagKey=owner,TagValue=purvam \
        --query KeyMetadata.KeyId --output text 2>/dev/null); then break; fi
    echo "key policy not accepted yet (attempt $attempt), waiting 10 s"; sleep 10
  done
  aws kms create-alias --alias-name alias/kl-app --target-key-id "$KEY_ID"
  echo "created key $KEY_ID"
else
  aws kms put-key-policy --key-id "$KEY_ID" --policy-name default --policy "$(render key-policy.json)"
  echo "key $KEY_ID exists, policy updated"
fi
aws kms encrypt --key-id alias/kl-app --plaintext fileb://<(printf 'ST-PUN-0042 credit limit INR 50000') \
  --query CiphertextBlob --output text | base64 -d >"$HERE/work/sample.enc"
echo "wrote work/sample.enc"

say "Secret kl/orders/db"
if aws secretsmanager describe-secret --secret-id kl/orders/db >/dev/null 2>&1; then
  echo "kl/orders/db exists"
else
  PASSWORD=$(head -c 24 /dev/urandom | base64 | tr -d '/+=' | cut -c1-24)
  aws secretsmanager create-secret --name kl/orders/db --kms-key-id alias/kl-app \
    --secret-string "$(jq -nc --arg p "$PASSWORD" '{engine:"postgres",host:"kl-orders.internal",port:5432,username:"kl_orders_app",password:$p}')" \
    --tags "${TAGS[@]}" --query ARN --output text
fi
aws secretsmanager put-resource-policy --secret-id kl/orders/db --resource-policy "$(render secret-policy.json)" \
  --block-public-policy --query Name --output text

if [ "${NO_PROFILES:-0}" = "1" ]; then
  say "Skipping CLI profiles (NO_PROFILES=1)"
else
  say "CLI profiles kl-developer, kl-readonly-auditor, kl-app"
  MFA_SERIAL=$(aws iam list-mfa-devices --user-name "$LAB_USER" --query 'MFADevices[0].SerialNumber' --output text)
  for p in kl-developer:kl-developer kl-readonly-auditor:kl-readonly-auditor kl-app:kl-app-role; do
    name=${p%%:*}; r=${p#*:}
    aws configure set role_arn "arn:aws:iam::$ACCOUNT_ID:role/$r" --profile "$name"
    aws configure set source_profile "$SOURCE_PROFILE" --profile "$name"
    aws configure set mfa_serial "$MFA_SERIAL" --profile "$name"
    aws configure set region "$REGION" --profile "$name"
    aws configure set duration_seconds 3600 --profile "$name"
    echo "profile $name -> role $r (MFA $MFA_SERIAL)"
  done
fi
say "Done. Next: fill in starter/predictions.csv, then run ./run-checks.sh"
