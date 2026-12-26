#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# inject-delay.sh MS: the fault this lab must catch, a slow UPI switch. From the next invocation on, every call of
# kl-mock-upi-payment waits MS milliseconds before it answers (it reads KL_PAYMENT_DELAY_MS). 0 removes the delay.
#   ./inject-delay.sh 3000    every payment, and so every saga, takes about 3 seconds longer
#   ./inject-delay.sh 0       back to normal
# kl-order-saga invokes the function by name ($LATEST), so the change applies at once; the function's other
# environment variables are kept. The saga gives MockUpiPayment 10 seconds and the function itself 5, so keep MS
# below 5000 unless you also want to see timeouts and retries.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
MS="${1:-}"
if ! [[ "$MS" =~ ^[0-9]+$ ]] || [ "$MS" -gt 9000 ]; then
  echo "usage: ./inject-delay.sh MILLISECONDS (0 to 9000), for example ./inject-delay.sh 3000" >&2
  exit 2
fi
if ! aws lambda get-function --function-name "$UPI_FN" > /dev/null 2>&1; then
  echo "inject-delay.sh: no $UPI_FN yet: run deploy-saga.sh first." >&2
  exit 1
fi
CURRENT=$(aws lambda get-function-configuration --function-name "$UPI_FN" --query 'Environment.Variables' --output json)
ENVIRONMENT=$(jq -c --arg ms "$MS" '{Variables: ((if . == null then {} else . end) + {KL_PAYMENT_DELAY_MS: $ms})}' <<< "$CURRENT")
aws lambda update-function-configuration --function-name "$UPI_FN" --environment "$ENVIRONMENT" \
  --query FunctionName --output text > /dev/null
aws lambda wait function-updated-v2 --function-name "$UPI_FN"
echo "$(date -u +%H:%M:%S) $UPI_FN: KL_PAYMENT_DELAY_MS=$(aws lambda get-function-configuration --function-name "$UPI_FN" \
  --query 'Environment.Variables.KL_PAYMENT_DELAY_MS' --output text) (every payment now waits that long)"
