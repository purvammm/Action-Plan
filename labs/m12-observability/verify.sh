#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) are single-quoted on purpose
# verify.sh: checks the Module 12 lab and prints PASS or FAIL for each check; exits 1 if any check fails.
#   Configuration: retention on the three log groups, active tracing on both functions and on kl-order-saga, the JSON
#   log format and access logs, the metric filter, the alarms (on the right metrics, with actions on kl-ops-alerts),
#   the dashboard kl-orders.
#   Done: JSON log lines with an order ID and a trace ID; OrdersPlaced with data; kl-order-confirm-p99 went to ALARM
#   with p99 data points above 3,000 ms (the injected delay) and notified kl-ops-alerts, while kl-orders-api-p99 did
#   not; a trace of an order placed during the delay that starts at kl-place-order and shows the slow span in the
#   saga; and the dashboard exported to work/kl-orders-dashboard.json, matching the live one.
# Run it within two hours of the fault: it reads the last two hours of logs, traces and alarm history.
# NOTE lines are information, not checks (for example a layer that only your account can attach).
set -uo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
cd "$HERE" || exit 1
FAILS=0
pass() { echo "PASS $*"; }
fail() { echo "FAIL $*"; FAILS=$((FAILS + 1)); }
note() { echo "NOTE $*"; }
check() { local what="$1"; shift; if "$@" > /dev/null 2>&1; then pass "$what"; else fail "$what"; fi; }
q() { aws "$@" --output text 2> /dev/null; }
NOW=$(date -u +%s)
SINCE=$((NOW - 7200))

echo "== Configuration"
for GROUP in "$FN_LOGS" "$UPI_LOGS" "$API_LOGS"; do
  DAYS=$(q logs describe-log-groups --log-group-name-prefix "$GROUP" --query "logGroups[?logGroupName=='$GROUP'] | [0].retentionInDays")
  if [ -n "$DAYS" ] && [ "$DAYS" != None ] && [ "$DAYS" -le 30 ]; then pass "log group $GROUP keeps logs $DAYS days"; else fail "log group $GROUP has no retention of 30 days or less (${DAYS:-missing})"; fi
done
check "$FN has Lambda active tracing and the JSON log format" test \
  "$(q lambda get-function-configuration --function-name "$FN" --query 'join(`,`, [TracingConfig.Mode, LoggingConfig.LogFormat])')" = "Active,JSON"
check "$UPI_FN has Lambda active tracing" test "$(q lambda get-function-configuration --function-name "$UPI_FN" --query TracingConfig.Mode)" = Active
check "$SAGA sends its traces to X-Ray" test "$(q stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" --query 'to_string(tracingConfiguration.enabled)')" = true
check "$API_NAME writes access logs to $API_LOGS" test \
  "$(q apigatewayv2 get-stage --api-id "$API_ID" --stage-name '$default' --query AccessLogSettings.DestinationArn)" = "arn:aws:logs:$REGION:$ACCOUNT:log-group:$API_LOGS"
LAYERS=$(q lambda get-function-configuration --function-name "$FN" --qualifier "$ALIAS" --query 'length(Layers || `[]`)')
if [ "${LAYERS:-0}" -gt 0 ] 2> /dev/null; then pass "$FN:$ALIAS has $LAYERS layer(s): the OpenTelemetry layer adds spans for the handler and its SDK calls"
else note "$FN:$ALIAS has no OpenTelemetry layer (set KL_OTEL_LAYER_ARN and re-run deploy-api.sh in your account; AWS Emulator has none)"; fi
check "metric filter $ERRORS_FILTER turns ERROR lines into PlaceOrderErrors" test "$(q logs describe-metric-filters --log-group-name "$FN_LOGS" \
  --filter-name-prefix "$ERRORS_FILTER" --query 'metricFilters[0].metricTransformations[0].metricName')" = PlaceOrderErrors
alarm_conf() { q cloudwatch describe-alarms --alarm-names "$1" --query \
  'MetricAlarms[0].join(`,`, [Namespace, MetricName, ExtendedStatistic || Statistic, to_string(Threshold), to_string(length(AlarmActions[?ends_with(@, `:kl-ops-alerts`)])), to_string(length(OKActions[?ends_with(@, `:kl-ops-alerts`)]))])'; }
check "$ALARM_CONFIRM watches the p99 of AWS/States ExecutionTime (above 2,000 ms) and notifies $TOPIC on ALARM and OK" \
  test "$(alarm_conf "$ALARM_CONFIRM")" = "AWS/States,ExecutionTime,p99,2000.0,1,1"
check "$ALARM_API_P99 watches the p99 of AWS/ApiGateway Latency (above 500 ms) and notifies $TOPIC on ALARM and OK" \
  test "$(alarm_conf "$ALARM_API_P99")" = "AWS/ApiGateway,Latency,p99,500.0,1,1"
check "$ALARM_5XX watches AWS/ApiGateway 5xx (5 or more) and notifies $TOPIC on ALARM and OK" \
  test "$(alarm_conf "$ALARM_5XX")" = "AWS/ApiGateway,5xx,Sum,5.0,1,1"
check "$TOPIC delivers to the test inbox $INBOX" test "$(q sns list-subscriptions-by-topic --topic-arn "$TOPIC_ARN" \
  --query "length(Subscriptions[?Protocol=='sqs' && ends_with(Endpoint, ':$INBOX')])")" = 1
LIVE_BODY=$(aws cloudwatch get-dashboard --dashboard-name "$DASHBOARD" --query DashboardBody --output text 2> /dev/null || true)
check "dashboard $DASHBOARD shows the saga's p99 next to the API's" jq -e \
  '(.widgets | map(.properties.metrics // [] | tostring) | join(" ")) as $all | ($all | test("ExecutionTime")) and ($all | test("Latency"))' <<< "$LIVE_BODY"

echo "== Done"
LINES=$(aws logs filter-log-events --log-group-name "$FN_LOGS" --start-time $((SINCE * 1000)) \
  --filter-pattern '{ $.message = "order placed" && $.traceId = "1-*" }' --output json --query 'events[].message' 2> /dev/null || echo '[]')
COUNT=$(jq 'length' <<< "$LINES" 2> /dev/null || echo 0)
if [ "${COUNT:-0}" -gt 0 ]; then
  pass "$FN_LOGS has $COUNT JSON 'order placed' lines with an order ID and a trace ID, for example $(jq -r '.[-1] | fromjson | "\(.orderId) in \(.traceId)"' <<< "$LINES")"
else
  fail "$FN_LOGS has no JSON 'order placed' line with a traceId in the last two hours (place orders with kl-orders.sh)"
fi
ORDERS=$(aws cloudwatch get-metric-data --start-time "$(date -u -d @"$SINCE" +%FT%TZ)" --end-time "$(date -u -d @"$((NOW + 60))" +%FT%TZ)" \
  --metric-data-queries '[{"Id":"orders","Expression":"SUM(SEARCH('"'"'{KiranaLoop/Orders,City,Service} MetricName=\"OrdersPlaced\"'"'"', '"'"'Sum'"'"', 300))"}]' \
  --query 'sum(MetricDataResults[0].Values)' --output text 2> /dev/null || echo 0)
if awk -v n="${ORDERS:-0}" 'BEGIN { exit !(n + 0 > 0) }'; then pass "OrdersPlaced has data: $(printf '%.0f' "$ORDERS") orders in the last two hours (KiranaLoop/Orders, from EMF)"
else fail "OrdersPlaced has no data in the last two hours (is the _aws object at the top level of the line?)"; fi

HISTORY=$(aws cloudwatch describe-alarm-history --alarm-name "$ALARM_CONFIRM" --history-item-type StateUpdate \
  --start-date "$(date -u -d @"$SINCE" +%FT%TZ)" --end-date "$(date -u -d @"$((NOW + 60))" +%FT%TZ)" --output json 2> /dev/null || echo '{}')
# The newest move to ALARM: its reason lists the breaching data points, for example
# "3 out of the last 5 datapoints [3612.0 (26/12/26 18:29:00), ...] were greater than the threshold (2000.0)".
FIRED=$(jq -r '[.AlarmHistoryItems[]? | .HistoryData | fromjson | select(.newState.stateValue == "ALARM") | .newState.stateReason]
  | (first // "") | [scan("([0-9]+(\\.[0-9]+)?) \\(") | .[0] | tonumber] | min // empty' <<< "$HISTORY" 2> /dev/null)
if [ -n "$FIRED" ] && awk -v v="$FIRED" 'BEGIN { exit !(v >= 3000) }'; then
  pass "$ALARM_CONFIRM went to ALARM with every breaching p99 data point at $(printf '%.0f' "$FIRED") ms or more: the injected 3-second delay"
else
  fail "$ALARM_CONFIRM has not gone to ALARM with p99 data points above 3,000 ms in the last two hours (./inject-delay.sh 3000, then ./kl-orders.sh load)"
fi
STATE=$(q cloudwatch describe-alarms --alarm-names "$ALARM_CONFIRM" --query 'MetricAlarms[0].StateValue')
DELAY=$(q lambda get-function-configuration --function-name "$UPI_FN" --query 'Environment.Variables.KL_PAYMENT_DELAY_MS')
note "$ALARM_CONFIRM is $STATE now, and the injected delay is ${DELAY/None/0} ms"
API_FIRED=$(aws cloudwatch describe-alarm-history --alarm-name "$ALARM_API_P99" --history-item-type StateUpdate \
  --start-date "$(date -u -d @"$SINCE" +%FT%TZ)" --end-date "$(date -u -d @"$((NOW + 60))" +%FT%TZ)" --output json 2> /dev/null \
  | jq '[.AlarmHistoryItems[]? | .HistoryData | fromjson | select(.newState.stateValue == "ALARM")] | length' 2> /dev/null || echo 0)
if [ "$ON_EMULATOR" = "1" ]; then
  note "$ALARM_API_P99 had no data to judge in AWS Emulator: the rehearsal's orders went through LocalApi, not kl-orders-api"
elif [ "${API_FIRED:-0}" = 0 ] && [ "$(q cloudwatch describe-alarms --alarm-names "$ALARM_API_P99" --query 'MetricAlarms[0].StateValue')" != ALARM ]; then
  pass "$ALARM_API_P99 never fired: the API answered before the slow payment, so its latency could not show the delay"
else
  fail "$ALARM_API_P99 went to ALARM too: something slowed the synchronous path as well (see the dashboard's API panel)"
fi
INBOX_URL=$(q sqs get-queue-url --queue-name "$INBOX" --query QueueUrl)
WAITING=$(q sqs get-queue-attributes --queue-url "$INBOX_URL" --attribute-names ApproximateNumberOfMessages ApproximateNumberOfMessagesNotVisible \
  --query 'sum([to_number(Attributes.ApproximateNumberOfMessages), to_number(Attributes.ApproximateNumberOfMessagesNotVisible)])')
if [ "${WAITING:-0}" != None ] && awk -v n="${WAITING:-0}" 'BEGIN { exit !(n + 0 > 0) }'; then pass "$TOPIC delivered $(printf '%.0f' "$WAITING") notification(s) to $INBOX"
else fail "no notification from $TOPIC in $INBOX (the queue policy must allow sns.amazonaws.com from the topic)"; fi

# The newest traces that lasted 3 seconds or more; the first that starts at the function proves the trace header
# travelled into kl-order-saga and shows where the time went.
SLOW=$(q xray get-trace-summaries --start-time "$SINCE" --end-time "$((NOW + 60))" --filter-expression 'duration >= 3' \
  --query 'TraceSummaries[].Id' | tr '\t' '\n' | grep -v '^None$' | tail -10)
FOUND=""
for TRACE in $(tac <<< "$SLOW"); do
  WATERFALL=$(aws xray batch-get-traces --trace-ids "$TRACE" --output json 2> /dev/null | python3 "$HERE/trace-waterfall.py" --slow-ms 2900)
  RC=$?
  if [ "$RC" = 0 ] && [ "$(sed -n '3p' <<< "$WATERFALL" | awk '{print $1}')" = "$FN" ]; then FOUND="$TRACE"; break; fi
done
if [ -n "$FOUND" ]; then
  SPAN=$(tail -1 <<< "$WATERFALL" | sed 's/^slow span: //')
  pass "trace $FOUND starts at $FN and shows the slow span: $SPAN"
  ROOT_MS=$(sed -n '3p' <<< "$WATERFALL" | awk '{print $3}' | tr -d 'ms')
  if [ "$ON_EMULATOR" = "1" ]; then
    note "in AWS Emulator $FN waits for the saga (${ROOT_MS} ms): the emulator runs a Standard workflow inside StartExecution until its first Wait state; in your account it answers in well under a second"
  elif [ "${ROOT_MS:-0}" -lt 1000 ] 2> /dev/null; then
    pass "$FN itself answered in ${ROOT_MS} ms: the delay was in the saga, after the 201"
  else
    fail "$FN itself took ${ROOT_MS} ms in that trace: something on the synchronous path was slow as well"
  fi
else
  fail "no trace of the last two hours that starts at $FN and has a span of 2,900 ms or more below it (is the trace header passed to StartExecution, and is tracing on for $SAGA?)"
fi

EXPORT="$WORK/kl-orders-dashboard.json"
if [ -s "$EXPORT" ] && jq -e '.widgets | length > 0' "$EXPORT" > /dev/null 2>&1 \
  && [ "$(jq -S -c . "$EXPORT")" = "$(jq -S -c . <<< "$LIVE_BODY" 2> /dev/null)" ]; then
  pass "the dashboard is exported as JSON: ${EXPORT#"$HERE"/} has the $(jq '.widgets | length' "$EXPORT") widgets of $DASHBOARD"
else
  fail "no export of $DASHBOARD in ${EXPORT#"$HERE"/} that matches the live dashboard (aws cloudwatch get-dashboard ... > ${EXPORT#"$HERE"/})"
fi
check "$DASHBOARD is tagged project=kiranaloop, lab=m12" test "$(q cloudwatch list-tags-for-resource \
  --resource-arn "arn:aws:cloudwatch::$ACCOUNT:dashboard/$DASHBOARD" --query 'join(`,`, [Tags[?Key==`project`].Value | [0], Tags[?Key==`lab`].Value | [0]])')" = "kiranaloop,m12"

echo "== $FAILS check(s) failed"
[ "$FAILS" = 0 ]
