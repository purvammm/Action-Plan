#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # the jq programs in single quotes use their own $variables
# verify.sh: checks the Module 9 lab. One PASS or FAIL line per check (INFO lines only explain); exits 1 on any FAIL.
#   The wiring: kl-orders-bus and its tags; per consumer the rule (enabled, and its pattern tested with a sample
#   OrderPlaced and a sample OrderCancelled), its one target, the queue (long polling, the DLQ after 3 receives),
#   the DLQ (14 days) and the queue policy (events.amazonaws.com for that rule only); the archive (every kl.orders
#   event, 30 days); the stream kl-orders-raw (GZIP into raw/ of the private bucket); the table kl-orders (TTL).
#   Done, from the evidence the steps left: kl-inventory-dlq holds the malformed ORD-2026-000199, moved there from
#   kl-inventory-q after at least 3 receives (it stays, visible again at once); a replay kl-analytics-ord-2026-000188
#   (or -2, -3 ...) COMPLETED for the analytics rule only, over at most one minute, and its copy reached the data lake
#   with replayName set; and ORD-2026-000187, published twice, counts once in ST-PUN-0042's sales for 2026-12-23.
#   Done, live: it publishes a test OrderPlaced, ORD-2026-900001, and finds it in all three queues, then deletes it
#   there. The queues must be empty first, so run the three consumers before verify.sh.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
info() { printf 'INFO  %s\n' "$1"; }
finish() { if [ "$fails" -eq 0 ]; then echo "All checks passed."; exit 0; else echo "$fails check(s) failed."; exit 1; fi; }
check() { if [ "$1" = "1" ]; then pass "$2"; else fail "$3"; fi; }
jt() { local input=$1; shift; if [ "$(jq -r "$@" <<<"$input" 2>/dev/null)" = "true" ]; then echo 1; fi; }   # jt INPUT [jq args] PROGRAM
WHERE=""
if [ "$ON_EMULATOR" = "1" ]; then WHERE=" (AWS Emulator)"; fi
info "account $ACCOUNT$WHERE, Region $REGION, bus $BUS, bucket $BUCKET"

# ---------------------------------------------------------------- the bus, rules, targets, queues, policies
if ! aws events describe-event-bus --name "$BUS" > /dev/null 2>&1; then
  fail "bus $BUS does not exist (run your setup-events.sh)"; finish
fi
BUS_TAGS=$(aws events list-tags-for-resource --resource-arn "$BUS_ARN" --output json 2>/dev/null || echo '{"Tags":[]}')
check "$(jt "$BUS_TAGS" '[.Tags[] | "\(.Key)=\(.Value)"] as $t | (["project=kiranaloop", "lab=m09", "owner=purvam"] - $t | length == 0) and any(.Tags[]; .Key == "expires")')" \
  "bus $BUS with the tags project, lab=m09, owner and expires" "bus $BUS lacks the lab tags (project=kiranaloop, lab=m09, owner=purvam, expires)"
sample() {   # sample <detail-type>: an event as EventBridge would deliver it, for test-event-pattern
  jq -nc --arg t "$1" --arg a "$ACCOUNT" --arg r "$REGION" '{version: "0", id: "0f2e7c9a-1b3d-4e5f-8a6b-000000000187",
    "detail-type": $t, source: "kl.orders", account: $a, time: "2026-12-23T04:45:00Z", region: $r, resources: [],
    detail: {orderId: "ORD-2026-000187", storeId: "ST-PUN-0042", items: [{productId: "PR-ATTA-5KG", qty: 4}],
             totalInr: 1060, placedAt: "2026-12-23T10:15:00+05:30"}}'
}
PLACED=$(sample OrderPlaced)
CANCELLED=$(sample OrderCancelled)
for c in $CONSUMERS; do
  RULE_JSON=$(aws events describe-rule --name "kl-$c-orders" --event-bus-name "$BUS" --output json 2>/dev/null || echo '{}')
  if [ "$(jq -r '.State // "missing"' <<<"$RULE_JSON")" != ENABLED ]; then
    fail "rule kl-$c-orders on $BUS is $(jq -r '.State // "missing"' <<<"$RULE_JSON"), not ENABLED"; continue
  fi
  PATTERN=$(jq -r .EventPattern <<<"$RULE_JSON")
  P=$(aws events test-event-pattern --event-pattern "$PATTERN" --event "$PLACED" --query Result --output text)
  X=$(aws events test-event-pattern --event-pattern "$PATTERN" --event "$CANCELLED" --query Result --output text)
  WANT_X=False
  if [ "$c" = analytics ]; then WANT_X=True; fi
  check "$([ "$P" = True ] && [ "$X" = "$WANT_X" ] && echo 1)" \
    "rule kl-$c-orders: ENABLED, matches OrderPlaced$([ "$WANT_X" = True ] && echo " and OrderCancelled (every kl.orders event)" || echo ", not OrderCancelled")" \
    "rule kl-$c-orders: pattern $PATTERN matches OrderPlaced=$P, OrderCancelled=$X (expected True and $WANT_X)"
  TARGETS=$(aws events list-targets-by-rule --rule "kl-$c-orders" --event-bus-name "$BUS" --output json)
  check "$(jt "$TARGETS" --arg q "$(queue_arn "kl-$c-q")" '[.Targets[].Arn] == [$q]')" \
    "rule kl-$c-orders has one target: kl-$c-q" \
    "rule kl-$c-orders targets $(jq -c '[.Targets[].Arn]' <<<"$TARGETS"); expected only $(queue_arn "kl-$c-q")"
  QURL=$(queue_url "kl-$c-q")
  DURL=$(queue_url "kl-$c-dlq")
  if [ "$QURL" = None ] || [ "$DURL" = None ]; then fail "queue kl-$c-q or kl-$c-dlq does not exist"; continue; fi
  QA=$(aws sqs get-queue-attributes --queue-url "$QURL" --attribute-names All --output json | jq '.Attributes')
  check "$(jt "$QA" --arg d "$(queue_arn "kl-$c-dlq")" '(.RedrivePolicy // "{}" | fromjson | .deadLetterTargetArn == $d and .maxReceiveCount == 3) and .ReceiveMessageWaitTimeSeconds == "20"')" \
    "kl-$c-q: long polling 20 s, visibility timeout $(jq -r .VisibilityTimeout <<<"$QA") s, kl-$c-dlq after 3 receives" \
    "kl-$c-q: needs ReceiveMessageWaitTimeSeconds 20 and a RedrivePolicy to kl-$c-dlq with maxReceiveCount 3"
  DRET=$(aws sqs get-queue-attributes --queue-url "$DURL" --attribute-names MessageRetentionPeriod --query Attributes.MessageRetentionPeriod --output text)
  check "$([ "$DRET" = 1209600 ] && echo 1)" "kl-$c-dlq keeps messages 14 days (the source queue: $(( $(jq -r .MessageRetentionPeriod <<<"$QA") / 86400 )))" \
    "kl-$c-dlq keeps messages $DRET s; give it the 14-day maximum (1209600), longer than its source queue"
  QPOLICY=$(jq -r '.Policy // "{\"Statement\":[]}"' <<<"$QA")
  check "$(jq -r --arg q "$(queue_arn "kl-$c-q")" --arg r "$(rule_arn "$c")" 'if (.Statement | length) > 0 and all(.Statement[];
      .Effect == "Allow" and .Principal.Service == "events.amazonaws.com" and .Resource == $q
      and ((.Condition.ArnEquals["aws:SourceArn"] // .Condition.ArnLike["aws:SourceArn"] // "") == $r)) then 1 else 0 end' <<<"$QPOLICY")" \
    "kl-$c-q queue policy: only events.amazonaws.com may send, and only for rule kl-$c-orders" \
    "kl-$c-q queue policy: needs an Allow for events.amazonaws.com pinned with aws:SourceArn $(rule_arn "$c") (and nothing broader)"
done

# ---------------------------------------------------------------- archive, Firehose, bucket, table
ARCH=$(aws events describe-archive --archive-name "$ARCHIVE" --output json 2>/dev/null || echo '{}')
check "$(jt "$ARCH" --arg b "$BUS_ARN" '.State == "ENABLED" and .EventSourceArn == $b and (.EventPattern | fromjson) == {"source": ["kl.orders"]} and .RetentionDays == 30')" \
  "archive $ARCHIVE: ENABLED on $BUS, every kl.orders event, 30 days" \
  "archive $ARCHIVE: $(jq -c '{State, EventPattern, RetentionDays}' <<<"$ARCH"); expected ENABLED, {\"source\":[\"kl.orders\"]}, 30 days"
FH=$(aws firehose describe-delivery-stream --delivery-stream-name "$STREAM" --output json 2>/dev/null || echo '{}')
check "$(jt "$FH" --arg b "arn:aws:s3:::$BUCKET" '.DeliveryStreamDescription | .DeliveryStreamStatus == "ACTIVE" and
    (.Destinations[0].ExtendedS3DestinationDescription | .BucketARN == $b and .CompressionFormat == "GZIP" and .Prefix == "raw/")')" \
  "stream $STREAM: ACTIVE, GZIP into s3://$BUCKET/raw/ (buffer $(jq -r '.DeliveryStreamDescription.Destinations[0].ExtendedS3DestinationDescription.BufferingHints | "\(.SizeInMBs) MiB or \(.IntervalInSeconds) s"' <<<"$FH"))" \
  "stream $STREAM is missing, not ACTIVE, or does not write GZIP to s3://$BUCKET/raw/"
BPA=$(aws s3api get-public-access-block --bucket "$BUCKET" --output json 2>/dev/null || echo '{}')
check "$(jt "$BPA" '.PublicAccessBlockConfiguration | [.BlockPublicAcls, .IgnorePublicAcls, .BlockPublicPolicy, .RestrictPublicBuckets] | all')" \
  "bucket $BUCKET: all four Block Public Access settings on" "bucket $BUCKET is missing or Block Public Access is not fully on"
TTL=$(aws dynamodb describe-time-to-live --table-name "$TABLE" --output json 2>/dev/null || echo '{}')
check "$(jt "$TTL" '.TimeToLiveDescription | .TimeToLiveStatus == "ENABLED" and .AttributeName == "expiresAt"')" \
  "table $TABLE: TTL on expiresAt, so idempotency records expire 35 days after they were written" \
  "table $TABLE is missing or has no TTL on expiresAt"

# ---------------------------------------------------------------- Done: the malformed event in the DLQ
DLQ_URL=$(queue_url kl-inventory-dlq)
if [ "$DLQ_URL" != None ]; then
  DLQ_MSGS=$(aws sqs receive-message --queue-url "$DLQ_URL" --max-number-of-messages 10 --wait-time-seconds 2 \
    --attribute-names All --output json)
  FOUND=$(jq -c --arg src "$(queue_arn kl-inventory-q)" '[.Messages[]? | select(.Attributes.DeadLetterQueueSourceArn == $src)
    | (try (.Body | fromjson) catch {}) as $e | select($e.detail.orderId == "ORD-2026-000199")
    | {count: (.Attributes.ApproximateReceiveCount | tonumber)}] | first // empty' <<<"$DLQ_MSGS")
  jq -r '.Messages[]?.ReceiptHandle' <<<"$DLQ_MSGS" | while IFS= read -r h; do
    aws sqs change-message-visibility --queue-url "$DLQ_URL" --receipt-handle "$h" --visibility-timeout 0
  done
  check "$([ -n "$FOUND" ] && [ "$(jq .count <<<"$FOUND")" -ge 3 ] && echo 1)" \
    "kl-inventory-dlq holds the malformed ORD-2026-000199, moved there from kl-inventory-q (receive count $(jq -r '.count // "?"' <<<"${FOUND:-null}"): every receive adds one, this check's too)" \
    "kl-inventory-dlq does not hold ORD-2026-000199 from kl-inventory-q: publish events/malformed.json and run ./kl-events.sh inventory"
else
  fail "kl-inventory-dlq does not exist"
fi

# ---------------------------------------------------------------- Done: one chosen event replayed
# ListReplays takes one filter at a time (name prefix, state or archive), so jq picks the completed ones
REPLAY=$(aws events list-replays --name-prefix kl-analytics-ord-2026-000188 --output json \
  | jq -r '[.Replays[]? | select(.State == "COMPLETED")] | sort_by(.ReplayStartTime) | last | .ReplayName // empty')
if [ -z "$REPLAY" ]; then
  fail "no COMPLETED replay named kl-analytics-ord-2026-000188…: run solution/replay-one.sh ORD-2026-000188 (or yours)"
else
  RD=$(aws events describe-replay --replay-name "$REPLAY" --output json)
  WINDOW=$(( $(date -u -d "$(jq -r .EventEndTime <<<"$RD")" +%s) - $(date -u -d "$(jq -r .EventStartTime <<<"$RD")" +%s) ))
  check "$(jq -r --arg r "$(rule_arn analytics)" 'if .Destination.FilterArns == [$r] then 1 else 0 end' <<<"$RD" | grep -x 1 > /dev/null && [ "$WINDOW" -le 60 ] && echo 1)" \
    "replay $REPLAY: COMPLETED, $WINDOW s of the archive, to kl-analytics-orders only" \
    "replay $REPLAY: FilterArns $(jq -c .Destination.FilterArns <<<"$RD") over $WINDOW s; expected only the analytics rule and one chosen event"
  COPY=$("$HERE/data-lake.sh" --rows 2>/dev/null | jq -c --arg r "$REPLAY" 'select(.replayName == $r)' | head -n 1 || true)
  check "$([ "$(jq -r '.orderId // empty' <<<"${COPY:-null}")" = ORD-2026-000188 ] && echo 1)" \
    "the replayed copy of ORD-2026-000188 reached the data lake with replayName $REPLAY" \
    "no row with replayName $REPLAY in s3://$BUCKET/raw/: run ./kl-events.sh analytics, wait a minute, then ./data-lake.sh --until $REPLAY"
fi

# ---------------------------------------------------------------- idempotency: ORD-2026-000187 counted once
DAY=$(aws dynamodb get-item --table-name "$TABLE" --consistent-read --output json \
  --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"SALESDAY#2026-12-23"}}' 2>/dev/null || echo '{}')
check "$(jt "$DAY" '.Item.unitsSold.N == "7" and .Item.orders.N == "2"')" \
  "ST-PUN-0042 on 2026-12-23: 7 units in 2 orders, so ORD-2026-000187 counted once although it was published twice" \
  "ST-PUN-0042 on 2026-12-23 shows $(jq -r '"\(.Item.unitsSold.N // "no") units in \(.Item.orders.N // "no") orders"' <<<"$DAY"); expected 7 units in 2 orders after events/orders.json"

# ---------------------------------------------------------------- Done, live: one event reaches all three queues
BUSY=""
for c in $CONSUMERS; do
  URL=$(queue_url "kl-$c-q")
  [ "$URL" = None ] && continue
  N=$(aws sqs get-queue-attributes --queue-url "$URL" --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible \
    --output json | jq '[.Attributes[] | tonumber] | add')
  if [ "$N" != 0 ]; then BUSY="$BUSY kl-$c-q ($N)"; fi
done
if [ -n "$BUSY" ]; then
  fail "not empty:$BUSY. Run those consumers first (./kl-events.sh <consumer>), so that the test event cannot add receives to their messages"
  finish
fi
PROBE=$(jq -nc --arg bus "$BUS" --arg at "$(TZ=Asia/Kolkata date +%FT%T+05:30)" '[{EventBusName: $bus, Source: "kl.orders",
  DetailType: "OrderPlaced", Detail: ({orderId: "ORD-2026-900001", storeId: "ST-PUN-0042", totalInr: 1, placedAt: $at,
  items: [{productId: "PR-VERIFY", qty: 1}], test: "verify.sh"} | tojson)}]')
ID=$(aws events put-events --entries "$PROBE" --query 'Entries[0].EventId' --output text)
info "published the test OrderPlaced ORD-2026-900001 (event $ID)"
for c in $CONSUMERS; do
  URL=$(queue_url "kl-$c-q")
  GOT=""
  for _ in 1 2 3; do
    MSGS=$(aws sqs receive-message --queue-url "$URL" --max-number-of-messages 10 --wait-time-seconds 10 --output json)
    while IFS=$'\t' read -r handle mine; do
      [ -z "$handle" ] && continue
      if [ "$mine" = 1 ]; then
        GOT=1
        aws sqs delete-message --queue-url "$URL" --receipt-handle "$handle"
      else
        aws sqs change-message-visibility --queue-url "$URL" --receipt-handle "$handle" --visibility-timeout 0
      fi
    done < <(jq -r --arg id "$ID" '.Messages[]? | [.ReceiptHandle, (try (if (.Body | fromjson | .id) == $id then "1" else "0" end) catch "0")] | @tsv' <<<"$MSGS")
    [ -n "$GOT" ] && break
  done
  check "$([ -n "$GOT" ] && echo 1)" "the test event reached kl-$c-q (and was deleted there)" \
    "the test event did not reach kl-$c-q within 30 s: check the rule's pattern, its target and the queue policy (FailedInvocations)"
done
finish
