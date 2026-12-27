#!/usr/bin/env bash
# cleanup-org.sh: removes what create-org.sh made, PAID PLAN ONLY:
#   1. detaches kl-region-guardrail from kl-dr-sandbox and deletes the policy;
#   2. closes the member account kl-dr-sandbox. Closing is asynchronous: the account's State is PENDING_CLOSURE,
#      then CLOSED for 90 days, during which AWS Support can reopen it; then it is closed for good and removed;
#   3. keeps the organisation, which costs nothing. You can delete it with `aws organizations delete-organization`
#      only once no member account is left, so after kl-dr-sandbox is permanently closed (up to 90 days). Deleting it
#      does not return the account to the Free plan: the move to the Paid plan is permanent.
# Safe to run again.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
say() { printf '== %s\n' "$*"; }
if ! aws organizations describe-organization > /dev/null 2>&1; then echo "no organisation: nothing to clean up"; exit 0; fi
MEMBER=$(aws organizations list-accounts --output text --query "Accounts[?Name=='kl-dr-sandbox' && State=='ACTIVE'].Id | [0]")
POLICY=$(aws organizations list-policies --filter SERVICE_CONTROL_POLICY --output text --query "Policies[?Name=='kl-region-guardrail'].Id | [0]")

say "1. The SCP kl-region-guardrail"
if [ "$POLICY" = "None" ]; then echo "already deleted"
else
  for target in $(aws organizations list-targets-for-policy --policy-id "$POLICY" --query 'Targets[].TargetId' --output text); do
    aws organizations detach-policy --policy-id "$POLICY" --target-id "$target"; echo "detached from $target"
  done
  aws organizations delete-policy --policy-id "$POLICY"; echo "deleted policy $POLICY"
fi

say "2. The member account kl-dr-sandbox"
if [ "$MEMBER" = "None" ]; then echo "no ACTIVE account named kl-dr-sandbox"
else
  aws organizations close-account --account-id "$MEMBER"
  sleep 10
  echo "closing $MEMBER: $(aws organizations describe-account --account-id "$MEMBER" --query Account.State --output text)"
fi

say "3. The organisation"
aws organizations list-accounts --query 'Accounts[].[Name, Id, State]' --output text
echo "Kept the organisation (no charge). Delete it with aws organizations delete-organization once kl-dr-sandbox has"
echo "left the list above (up to 90 days after closing). The account stays on the Paid plan either way."
