#!/usr/bin/env bash
# shellcheck disable=SC2016  # the JMESPath literal in single quotes is literal on purpose
# test-scp.sh: tests the extension's SCP, kl-region-guardrail.json, before anything is attached anywhere.
# The IAM policy simulator evaluates an administrator (Allow * on *) together with the SCP for five requests and
# compares each decision with the one the guardrail is meant to give. It needs no organisation, so it is safe on
# the Free plan and runs in AWS Emulator. The simulator does not know the document is an SCP: it treats it as one
# more policy, which gives the same answer for a deny-list guardrail like this one, because an explicit deny wins
# wherever it is written. Exits 1 if a decision differs from the expected one.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
SCP="$HERE/kl-region-guardrail.json"
ADMIN='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"*","Resource":"*"}]}'
printf 'kl-region-guardrail.json: %s characters without white space (an SCP may have up to 10,240)\n' "$(jq -c . "$SCP" | wc -c)"
fails=0
# expect ACTION REGION DECISION   (allowed, or explicitDeny)
expect() {
  local got by
  read -r got by <<<"$(aws iam simulate-custom-policy --policy-input-list "$ADMIN" "$(jq -c . "$SCP")" --action-names "$1" \
    --context-entries "ContextKeyName=aws:RequestedRegion,ContextKeyValues=$2,ContextKeyType=string" --output text \
    --query 'EvaluationResults[0].[EvalDecision, MatchedStatements[0].SourcePolicyId || `-`]')"
  if [ "$got" = "$3" ]; then printf 'PASS  %-26s %-11s %-13s decided by %s\n' "$1" "$2" "$got" "$by"
  else printf 'FAIL  %-26s %-11s %-13s expected %s\n' "$1" "$2" "$got" "$3"; fails=$((fails + 1)); fi
}
expect dynamodb:ListTables ap-south-1 allowed
expect dynamodb:ListTables ap-south-2 allowed
expect dynamodb:ListTables us-west-2 explicitDeny
expect ec2:RunInstances us-east-1 explicitDeny
expect iam:CreateRole us-east-1 allowed
echo "PolicyInputList.1 is the administrator policy, PolicyInputList.2 the SCP."
if [ "$fails" -gt 0 ]; then echo "$fails decision(s) differ: fix kl-region-guardrail.json before you attach it."; exit 1; fi
echo "All five decisions match: the guardrail denies other Regions and leaves IAM, a global service, alone."
