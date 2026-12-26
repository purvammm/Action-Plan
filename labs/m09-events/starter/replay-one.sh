#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2034,SC2317  # START, END, ARCHIVE_ARN and DESTINATION wait for EXERCISE 6
# replay-one.sh ORDER_ID [CONSUMER] (starter, EXERCISE 6 is in start_replay): sends one chosen event from
# kl-orders-archive again, to one consumer only (analytics unless you name another).
#   1. It looks the event up in the data lake: the analytics row of ORDER_ID that is not itself a replay gives the
#      time at which kl-orders-bus received it.
#   2. In your account it refuses to start while that event is less than 10 minutes old: archiving lags, and AWS
#      recommends waiting 10 minutes before replaying recent events.
#   3. It replays exactly that one second of the archive (publish.sh sends events two seconds apart, so no other lab
#      event shares it), with FilterArns set to the consumer's rule kl-<consumer>-orders, so that no other rule sees
#      the copy. The replay is named kl-<consumer>-<order id in lower case>, with -2, -3 ... if that name exists.
#   4. It waits until the replay has finished and prints what EventBridge reports about it.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
stop() { echo "$1" >&2; exit 1; }
ORDER="${1:-}"
CONSUMER="${2:-analytics}"
[[ "$ORDER" =~ ^ORD-[0-9]{4}-[0-9]{6}$ ]] || stop "usage: $0 ORD-2026-000188 [inventory|notifications|analytics]"
case " $CONSUMERS " in *" $CONSUMER "*) ;; *) stop "unknown consumer $CONSUMER (one of: $CONSUMERS)" ;; esac

# 1. When did the bus receive it? The data lake knows.
ROW=$("$LAB/data-lake.sh" --rows | jq -c --arg o "$ORDER" 'select(.orderId == $o and .replayName == null)' | head -n 1)
[ -n "$ROW" ] || stop "no analytics row for $ORDER in s3://$BUCKET/raw/ yet: run ./kl-events.sh analytics, then ./data-lake.sh --until $ORDER"
TIME=$(jq -r .eventTime <<<"$ROW")
TYPE=$(jq -r .type <<<"$ROW")
START="$TIME"
END=$(date -u -d "$TIME + 1 second" +%FT%TZ)

# 2. Give the archive time to catch up (AWS Emulator archives at once)
AGE=$(( $(date -u +%s) - $(date -u -d "$TIME" +%s) ))
if [ "$ON_EMULATOR" != "1" ] && [ "$AGE" -lt 600 ]; then
  stop "$ORDER reached $BUS $((AGE / 60)) minute(s) ago and the archive can lag up to 10 minutes: run this again after $(date -u -d "$TIME + 10 minutes" +%H:%M) UTC."
fi

# 3. A replay of that one second, for one rule
BASE="kl-$CONSUMER-$(tr '[:upper:]' '[:lower:]' <<<"$ORDER")"
NAME="$BASE"
n=1
while grep -qx -- "$NAME" < <(aws events list-replays --name-prefix "$BASE" --query 'Replays[].[ReplayName]' --output text); do
  n=$((n + 1))
  NAME="$BASE-$n"
done
ARCHIVE_ARN=$(aws events describe-archive --archive-name "$ARCHIVE" --query ArchiveArn --output text)
RULE=$(rule_arn "$CONSUMER")
DESTINATION=$(jq -nc --arg bus "$BUS_ARN" --arg rule "$RULE" '{Arn: $bus, FilterArns: [$rule]}')
echo "replaying $TYPE $ORDER (received by $BUS at $TIME) to kl-$CONSUMER-orders only, as $NAME"
# EXERCISE 6: start the replay. Write the aws events start-replay call that replays from the archive ARCHIVE_ARN,
#   with the replay name NAME, the event start and end times START and END, and the destination DESTINATION (the bus,
#   with FilterArns limited to the consumer's rule). Print only its State, as the other scripts do (--query State
#   --output text). Then read the reasoning again: which rules would see the copies without FilterArns, and what
#   would the notifications consumer do with them? (Lesson 9.2.)
start_replay() {
  stop "EXERCISE 6 is not done: write the aws events start-replay call in start_replay() (starter/replay-one.sh)."
}
start_replay

# 4. Wait for the end. AWS replays in one-minute slices of event time; one second takes a minute or two.
STATE=STARTING
for _ in $(seq 1 180); do
  STATE=$(aws events describe-replay --replay-name "$NAME" --query State --output text)
  case "$STATE" in COMPLETED|FAILED|CANCELLED) break ;; esac
  sleep 5
done
aws events describe-replay --replay-name "$NAME" --output json | jq '{ReplayName, State, StateReason, EventStartTime, EventEndTime,
  EventLastReplayedTime, FilterArns: .Destination.FilterArns}'
[ "$STATE" = COMPLETED ] || stop "replay $NAME ended $STATE"
echo "replay $NAME COMPLETED: the copy is in kl-$CONSUMER-q, marked with replay-name $NAME"
