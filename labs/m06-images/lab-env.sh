# shellcheck shell=bash
# lab-env.sh: source it (source ./lab-env.sh) to set the names this lab uses in your shell:
#   ACCOUNT, ON_EMULATOR          the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   KL_SUFFIX, BUCKET             your suffix and the bucket kl-product-images-$KL_SUFFIX. In your account you must
#                                 export KL_SUFFIX first; in AWS Emulator it defaults to 7f3a, as in lessons 6.4-6.6
#   QUEUE, QUEUE_URL, QUEUE_ARN   kl-image-events-q, the queue that receives the bucket's events
#   DLQ, DLQ_URL, DLQ_ARN         kl-image-events-dlq, its dead-letter queue
#   WORK                          the lab's scratch folder (labs/m06-images/work) for photos and rendered JSON files
# A queue that does not exist yet reads "None". Apart from creating WORK, it only reads.
# The other scripts of the lab source it too.
LAB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAB_REGION="${AWS_REGION:-ap-south-1}"
# AWS Emulator (and some company proxies) use their own certificate authority: let curl trust the same bundle as the CLI.
if [ -n "${AWS_CA_BUNDLE:-}" ]; then export CURL_CA_BUNDLE="$AWS_CA_BUNDLE"; fi
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
if [ -z "${KL_SUFFIX:-}" ]; then
  if [ "$ON_EMULATOR" = "1" ]; then
    KL_SUFFIX=7f3a
  else
    echo "Set your bucket suffix first (lesson 6.1), for example: export KL_SUFFIX=$(od -An -N3 -tx1 /dev/urandom | tr -d ' ')" >&2
    # shellcheck disable=SC2317  # this file is sourced, so return ends it; exit is the fallback if it is run
    return 1 2>/dev/null || exit 1
  fi
fi
export KL_SUFFIX
BUCKET="kl-product-images-$KL_SUFFIX"
QUEUE=kl-image-events-q
DLQ=kl-image-events-dlq
_kl_queue_url() {
  aws sqs get-queue-url --region "$LAB_REGION" --queue-name "$1" --query QueueUrl --output text 2>/dev/null || echo None
}
QUEUE_URL=$(_kl_queue_url "$QUEUE")
# shellcheck disable=SC2034  # used by the scripts that source this file
DLQ_URL=$(_kl_queue_url "$DLQ")
unset -f _kl_queue_url
# shellcheck disable=SC2034  # used by the scripts that source this file
QUEUE_ARN="arn:aws:sqs:$LAB_REGION:$ACCOUNT:$QUEUE"
# shellcheck disable=SC2034
DLQ_ARN="arn:aws:sqs:$LAB_REGION:$ACCOUNT:$DLQ"
WORK="$LAB_DIR/work"
mkdir -p "$WORK"
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  _kl_where=""
  if [ "$ON_EMULATOR" = "1" ]; then _kl_where=" (AWS Emulator)"; fi
  _kl_queues="$QUEUE and $DLQ"
  if [ "$QUEUE_URL" = "None" ]; then _kl_queues="$QUEUE not created yet"; fi
  printf 'account %s%s, bucket %s, queues %s\n' "$ACCOUNT" "$_kl_where" "$BUCKET" "$_kl_queues"
  unset _kl_where _kl_queues
fi
