# shellcheck shell=bash disable=SC2034  # the names are used by the scripts that source this file
# lab-env.sh: source it (source ./lab-env.sh) to set the names this lab uses in your shell:
#   ACCOUNT, ON_EMULATOR          the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   LAB_REGION                    ap-south-1 unless AWS_REGION says otherwise
#   BUS, BUS_ARN, ARCHIVE         kl-orders-bus (a Custom Event Bus - Classic) and its archive kl-orders-archive
#   CONSUMERS                     inventory notifications analytics: rule kl-<c>-orders, queue kl-<c>-q, DLQ kl-<c>-dlq
#   TABLE                         kl-orders, where the inventory and notifications consumers keep their idempotency
#                                 records (and inventory its daily sales figures)
#   KL_SUFFIX, BUCKET             your suffix (lesson 6.1) and the analytics bucket kl-analytics-$KL_SUFFIX. In your
#                                 account you must export KL_SUFFIX first; in AWS Emulator it defaults to 7f3a
#   STREAM, ROLE                  the Firehose stream kl-orders-raw and the role kl-firehose-delivery it writes with
#   WORK                          the lab's scratch folder (labs/m09-events/work), git-ignored
# Functions: queue_url <name> (prints None if the queue does not exist), queue_arn <name>, rule_arn <consumer>.
# Apart from creating WORK, it only reads. The other scripts of the lab source it too.
LAB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAB_REGION="${AWS_REGION:-ap-south-1}"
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
BUS=kl-orders-bus
BUS_ARN="arn:aws:events:$LAB_REGION:$ACCOUNT:event-bus/$BUS"
ARCHIVE=kl-orders-archive
CONSUMERS="inventory notifications analytics"
TABLE=kl-orders
BUCKET="kl-analytics-$KL_SUFFIX"
STREAM=kl-orders-raw
ROLE=kl-firehose-delivery
EXPIRES_DEFAULT="$(date -u -d '+2 days' +%F)"
queue_url() {
  aws sqs get-queue-url --region "$LAB_REGION" --queue-name "$1" --query QueueUrl --output text 2>/dev/null || echo None
}
queue_arn() { echo "arn:aws:sqs:$LAB_REGION:$ACCOUNT:$1"; }
rule_arn() { echo "arn:aws:events:$LAB_REGION:$ACCOUNT:rule/$BUS/kl-$1-orders"; }
WORK="$LAB_DIR/work"
mkdir -p "$WORK"
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  _kl_where=""
  if [ "$ON_EMULATOR" = "1" ]; then _kl_where=" (AWS Emulator)"; fi
  printf 'account %s%s, Region %s, bus %s, bucket %s\n' "$ACCOUNT" "$_kl_where" "$LAB_REGION" "$BUS" "$BUCKET"
  unset _kl_where
fi
