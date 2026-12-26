#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# data-lake.sh: reads what Firehose (kl-orders-raw) delivered to s3://kl-analytics-$KL_SUFFIX/raw/ and prints one
# line per analytics row: when EventBridge received the event, its type, order, store, total and, for a replayed
# copy, the replay's name.
#   ./data-lake.sh                     the rows delivered so far
#   ./data-lake.sh --until TEXT        first wait (up to --timeout seconds, default 120) until a row contains TEXT,
#                                      for example an order ID or a replay name. Firehose writes an object when
#                                      its buffer reaches 1 MiB or 60 seconds have passed, whichever comes first.
#   ./data-lake.sh --rows              the rows as JSON lines, exactly as the analytics consumer wrote them
# Objects never change once written, so it keeps a copy of each in work/lake/ and downloads only new ones.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
UNTIL=""
TIMEOUT=120
MODE=table
while [ $# -gt 0 ]; do
  case "$1" in
    --until) UNTIL="${2:?--until needs a value}"; shift 2 ;;
    --timeout) TIMEOUT="${2:?--timeout needs a number of seconds}"; shift 2 ;;
    --rows) MODE=rows; shift ;;
    *) echo "usage: ./data-lake.sh [--until TEXT] [--timeout SECONDS] [--rows]" >&2; exit 2 ;;
  esac
done
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
LAKE="$WORK/lake"
mkdir -p "$LAKE"
if ! aws s3api head-bucket --bucket "$BUCKET" > /dev/null 2>&1; then
  echo "bucket $BUCKET does not exist (run setup-events.sh first; is KL_SUFFIX right?)" >&2
  exit 1
fi
fetch() {
  local key file
  aws s3api list-objects-v2 --bucket "$BUCKET" --prefix raw/ --query 'Contents[].[Key]' --output text 2>/dev/null \
    | sed -e '/^None$/d' > "$LAKE/keys.txt"
  while IFS= read -r key; do
    [ -z "$key" ] && continue
    file="$LAKE/$(tr '/' '_' <<<"$key")"
    if [ ! -s "$file" ]; then aws s3 cp "s3://$BUCKET/$key" "$file" --only-show-errors; fi
  done < "$LAKE/keys.txt"
  : > "$LAKE/rows.jsonl"
  while IFS= read -r key; do
    [ -z "$key" ] && continue
    gunzip -c "$LAKE/$(tr '/' '_' <<<"$key")" >> "$LAKE/rows.jsonl"
  done < "$LAKE/keys.txt"
}
fetch
if [ -n "$UNTIL" ]; then
  START=$SECONDS
  until grep -qF -- "$UNTIL" "$LAKE/rows.jsonl"; do
    if [ $((SECONDS - START)) -ge "$TIMEOUT" ]; then
      echo "no row with \"$UNTIL\" reached $BUCKET/raw/ within $TIMEOUT s" >&2
      exit 1
    fi
    sleep 5
    fetch
  done
  if [ "$MODE" = table ]; then echo "\"$UNTIL\" arrived in the data lake after waiting $((SECONDS - START)) s"; fi
fi
if [ "$MODE" = rows ]; then cat "$LAKE/rows.jsonl"; exit 0; fi
echo "s3://$BUCKET/raw/: $(grep -c . "$LAKE/keys.txt" || true) object(s), $(grep -c . "$LAKE/rows.jsonl" || true) row(s)"
printf '%-21s %-15s %-16s %-12s %9s  %s\n' eventTime type orderId storeId totalInr replayName
jq -rs 'sort_by(.eventTime, (.replayName // "")) | .[] |
  [.eventTime, .type, (.orderId // "-"), (.storeId // "-"), ((.totalInr // "-") | tostring), (.replayName // "-")] | @tsv' \
  "$LAKE/rows.jsonl" | while IFS=$'\t' read -r t ty o s tot r; do
  printf '%-21s %-15s %-16s %-12s %9s  %s\n' "$t" "$ty" "$o" "$s" "$tot" "$r"
done
