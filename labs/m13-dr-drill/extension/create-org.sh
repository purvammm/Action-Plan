#!/usr/bin/env bash
# create-org.sh: the optional extension, PAID PLAN ONLY. It turns your account into the management account of a
# new organisation, creates one member account and attaches one SCP, kl-region-guardrail, to that account only.
#
#   Creating an organisation moves a Free plan account to the Paid plan at once and for good, and the account can
#   no longer use or earn Free Tier credits: every charge goes to your card, and the account no longer closes when
#   the Free plan ends. Do not run this "to try it". Organizations, SCPs and an empty member account cost nothing in themselves.
#
#   MEMBER_EMAIL=you+kl-dr-sandbox@example.com I_ACCEPT_PAID_PLAN=yes ./create-org.sh
#     MEMBER_EMAIL        an address that no other AWS account uses; it becomes the member account's root user
#                         sign-in (many mail services deliver "you+tag@..." to "you@...")
#     I_ACCEPT_PAID_PLAN  must be yes, or the script stops after showing your plan
# Steps: 1. shows the account plan (GetAccountPlanState); 2. creates the organisation with all features, or reuses
# it; 3. enables SCPs on the root; 4. creates the member account kl-dr-sandbox and waits until it exists; 5. creates
# the SCP from kl-region-guardrail.json (run ./test-scp.sh first) and attaches it to kl-dr-sandbox, never to the
# root. SCPs never restrict the management account, which is why the proof needs a member account.
# Then run ./prove-deny.sh, and ./cleanup-org.sh when you have seen the denied call. Safe to run again.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"
# shellcheck disable=SC2054  # each element is one tag in CLI shorthand, so the commas belong inside it
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m13 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }

[ "$(aws sts get-caller-identity --query Account --output text)" != "000000000000" ] \
  || stop "this is AWS Emulator, which does not implement CreateAccount or CreatePolicy: run ./test-scp.sh here instead."

say "1. Your account plan"
read -r PLAN STATUS CREDITS <<<"$(aws freetier get-account-plan-state --region us-east-1 --output text \
  --query '[accountPlanType, accountPlanStatus, accountPlanRemainingCredits.amount]' 2> /dev/null || echo "unknown unknown unknown")"
echo "plan $PLAN, status $STATUS, remaining credits USD $CREDITS"
if [ "$PLAN" = "FREE" ]; then
  echo "This account is on the Free plan. Creating an organisation moves it to the Paid plan permanently and ends its Free Tier credits."
fi
[ "${I_ACCEPT_PAID_PLAN:-no}" = "yes" ] || stop "set I_ACCEPT_PAID_PLAN=yes only if you accept the Paid plan; otherwise stop here (./test-scp.sh needs no organisation)."
[ -n "${MEMBER_EMAIL:-}" ] || stop "set MEMBER_EMAIL to an address that no other AWS account uses."

say "2. The organisation"
if aws organizations describe-organization > /dev/null 2>&1; then
  echo "reusing organisation $(aws organizations describe-organization --query Organization.Id --output text)"
else
  aws organizations create-organization --feature-set ALL --query 'Organization.[Id, FeatureSet]' --output text
fi
ROOT=$(aws organizations list-roots --query 'Roots[0].Id' --output text)

say "3. SCPs on the root $ROOT"
if [ "$(aws organizations list-roots --output text --query "Roots[0].PolicyTypes[?Type=='SERVICE_CONTROL_POLICY'].Status | [0]")" != "ENABLED" ]; then
  aws organizations enable-policy-type --root-id "$ROOT" --policy-type SERVICE_CONTROL_POLICY > /dev/null
fi
until [ "$(aws organizations list-roots --output text --query "Roots[0].PolicyTypes[?Type=='SERVICE_CONTROL_POLICY'].Status | [0]")" = "ENABLED" ]; do sleep 5; done
echo "SERVICE_CONTROL_POLICY: ENABLED (FullAWSAccess stays attached everywhere; the guardrail only takes permissions away)"

say "4. The member account kl-dr-sandbox"
MEMBER=$(aws organizations list-accounts --output text --query "Accounts[?Name=='kl-dr-sandbox' && State=='ACTIVE'].Id | [0]")
if [ "$MEMBER" = "None" ]; then
  REQ=$(aws organizations create-account --email "$MEMBER_EMAIL" --account-name kl-dr-sandbox --tags "${TAGS[@]}" \
    --query CreateAccountStatus.Id --output text)
  while S=$(aws organizations describe-create-account-status --create-account-request-id "$REQ" --query CreateAccountStatus.State --output text); [ "$S" = "IN_PROGRESS" ]; do
    echo "$(TZ=Asia/Kolkata date '+%H:%M:%S') creating kl-dr-sandbox"; sleep 15
  done
  [ "$S" = "SUCCEEDED" ] || stop "create-account ended $S: $(aws organizations describe-create-account-status --create-account-request-id "$REQ" --query CreateAccountStatus.FailureReason --output text)"
  MEMBER=$(aws organizations describe-create-account-status --create-account-request-id "$REQ" --query CreateAccountStatus.AccountId --output text)
fi
echo "kl-dr-sandbox is account $MEMBER, with the role OrganizationAccountAccessRole that the management account may assume"

say "5. The SCP kl-region-guardrail, attached to kl-dr-sandbox only"
POLICY=$(aws organizations list-policies --filter SERVICE_CONTROL_POLICY --output text --query "Policies[?Name=='kl-region-guardrail'].Id | [0]")
if [ "$POLICY" = "None" ]; then
  POLICY=$(aws organizations create-policy --type SERVICE_CONTROL_POLICY --name kl-region-guardrail \
    --description "Only Mumbai and Hyderabad; global services exempt (KiranaLoop lab m13)" \
    --content "file://$HERE/kl-region-guardrail.json" --tags "${TAGS[@]}" --query Policy.PolicySummary.Id --output text)
fi
if [ "$(aws organizations list-targets-for-policy --policy-id "$POLICY" --output text --query "Targets[?TargetId=='$MEMBER'].TargetId | [0]")" = "None" ]; then
  aws organizations attach-policy --policy-id "$POLICY" --target-id "$MEMBER"
fi
aws organizations list-policies-for-target --target-id "$MEMBER" --filter SERVICE_CONTROL_POLICY --query 'Policies[].Name' --output text
echo "Done. Now run ./prove-deny.sh (SCP changes can take a minute or two to apply everywhere)."
