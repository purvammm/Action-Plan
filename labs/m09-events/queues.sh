#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# queues.sh: one line per consumer with the messages waiting in its queue and its dead-letter queue.
#   visible    messages a consumer can receive now
#   in flight  received but not deleted yet (hidden for the visibility timeout)
# SQS reports approximate counts; in AWS they can lag by a minute, in AWS Emulator they are exact.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
counts() {
  local url
  url=$(queue_url "$1")
  if [ "$url" = "None" ]; then echo "- -"; return; fi
  aws sqs get-queue-attributes --queue-url "$url" \
    --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible --output json \
    | jq -r '.Attributes | "\(.ApproximateNumberOfMessages) \(.ApproximateNumberOfMessagesNotVisible)"'
}
printf '%-20s %7s %9s   %-22s %7s\n' queue visible "in flight" "dead-letter queue" visible
for c in $CONSUMERS; do
  read -r v f < <(counts "kl-$c-q")
  read -r dv _ < <(counts "kl-$c-dlq")
  printf '%-20s %7s %9s   %-22s %7s\n' "kl-$c-q" "$v" "$f" "kl-$c-dlq" "$dv"
done
