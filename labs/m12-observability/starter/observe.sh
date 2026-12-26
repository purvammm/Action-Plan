#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# shellcheck disable=SC2016  # JMESPath literals (backticks) are single-quoted on purpose
# observe.sh (starter): the observability layer of the order API, on top of what deploy-saga.sh and deploy-api.sh
# built. Run it after deploy-api.sh; it is safe to run again (everything is created or overwritten).
# Two EXERCISE gaps: 3 (the latency alarm, below) and 4 (in dashboard.jq); the script stops at each until it is done.
#   1. retention: 7 days on the three log groups of the lab (the two functions and the API's access log)
#   2. a metric filter: every ERROR line that kl-place-order prints becomes a PlaceOrderErrors data point
#   3. the SNS topic kl-ops-alerts, with the SQS queue kl-ops-inbox subscribed as a test inbox that scripts can read
#      (and your email address too if KL_ALERT_EMAIL is set: confirm the link AWS sends, or nothing arrives)
#   4. three alarms, each notifying kl-ops-alerts when it fires and when it recovers:
#        kl-order-confirm-p99  p99 of AWS/States ExecutionTime of kl-order-saga above 2,000 ms in 3 of 5 minutes:
#                              how long a store owner waits for the confirmation, which a slow payment really slows
#        kl-orders-api-p99     p99 of AWS/ApiGateway Latency of kl-orders-api above 500 ms in 3 of 5 minutes:
#                              the synchronous path, which answers 201 before the saga runs
#        kl-orders-api-5xx     5 or more 5xx answers from kl-orders-api in 2 of 3 minutes
#      Missing data counts as not breaching: no orders means nothing is slow, and no 5xx means no errors.
#   5. the dashboard kl-orders from dashboard.jq, tagged like everything else
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
if [ "$API_ID" = "None" ] || ! aws stepfunctions describe-state-machine --state-machine-arn "$SAGA_ARN" > /dev/null 2>&1; then
  echo "observe.sh: run deploy-saga.sh and deploy-api.sh first (no $SAGA or no $API_NAME yet)." >&2
  exit 1
fi
STARTED=$(date -u +%s)
mkdir -p "$WORK"

# 1. Retention on every log group of the lab: a log group without one keeps (and bills) its logs forever
for GROUP in "$FN_LOGS" "$UPI_LOGS" "$API_LOGS"; do
  aws logs create-log-group --log-group-name "$GROUP" --tags "$TAGS_KV" 2> /dev/null || true
  aws logs put-retention-policy --log-group-name "$GROUP" --retention-in-days 7
done
aws logs describe-log-groups --log-group-name-prefix /aws/ \
  --query "logGroups[?contains(['$FN_LOGS', '$UPI_LOGS', '$API_LOGS'], logGroupName)].[logGroupName, retentionInDays, logGroupClass]" --output text

# 2. A metric filter on the handler's JSON lines: no parsing, because every line has a level key
aws logs put-metric-filter --log-group-name "$FN_LOGS" --filter-name "$ERRORS_FILTER" --filter-pattern '{ $.level = "ERROR" }' \
  --metric-transformations "metricName=PlaceOrderErrors,metricNamespace=$NAMESPACE,metricValue=1,defaultValue=0,unit=Count"
aws logs describe-metric-filters --log-group-name "$FN_LOGS" --filter-name-prefix "$ERRORS_FILTER" \
  --query 'metricFilters[].[filterName, filterPattern, metricTransformations[0].metricName]' --output text

# 3. Where the alarms send their notifications
# shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
aws sns create-topic --name "$TOPIC" --tags $TAGS_CLI --query TopicArn --output text > /dev/null
INBOX_URL=$(aws sqs create-queue --queue-name "$INBOX" --tags "$TAGS_KV" --query QueueUrl --output text)
INBOX_ARN=$(aws sqs get-queue-attributes --queue-url "$INBOX_URL" --attribute-names QueueArn --query Attributes.QueueArn --output text)
# SNS may send to the queue only from kl-ops-alerts; without this policy the notifications are dropped silently
jq -n --arg q "$INBOX_ARN" --arg t "$TOPIC_ARN" '{Policy: ({Version: "2012-10-17", Statement: [{Sid: "FromKlOpsAlerts",
  Effect: "Allow", Principal: {Service: "sns.amazonaws.com"}, Action: "sqs:SendMessage", Resource: $q,
  Condition: {ArnEquals: {"aws:SourceArn": $t}}}]} | tostring), MessageRetentionPeriod: "86400"}' > "$WORK/inbox-attributes.json"
aws sqs set-queue-attributes --queue-url "$INBOX_URL" --attributes "file://$WORK/inbox-attributes.json"
aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol sqs --notification-endpoint "$INBOX_ARN" --query SubscriptionArn --output text > /dev/null
if [ -n "${KL_ALERT_EMAIL:-}" ]; then
  aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol email --notification-endpoint "$KL_ALERT_EMAIL" --query SubscriptionArn --output text
  echo "email subscription for $KL_ALERT_EMAIL: open the message from AWS Notifications and confirm it"
fi
aws sns list-subscriptions-by-topic --topic-arn "$TOPIC_ARN" --query 'Subscriptions[].[Protocol, Endpoint]' --output text

# 4. The alarms. All three notify on ALARM and on OK, so people also hear when it is over.
# shellcheck disable=SC2206  # TAGS_CLI holds four Key=...,Value=... words, one array element each
alarm_args=(--alarm-actions "$TOPIC_ARN" --ok-actions "$TOPIC_ARN" --tags $TAGS_CLI)
aws cloudwatch put-metric-alarm --alarm-name "$ALARM_API_P99" "${alarm_args[@]}" \
  --alarm-description "kl-orders-api answers slowly: p99 Latency above 500 ms in 3 of 5 minutes" \
  --namespace AWS/ApiGateway --metric-name Latency --dimensions Name=ApiId,Value="$API_ID" --extended-statistic p99 \
  --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 500 \
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching
aws cloudwatch put-metric-alarm --alarm-name "$ALARM_5XX" "${alarm_args[@]}" \
  --alarm-description "kl-orders-api fails requests: 5 or more 5xx answers in 2 of 3 minutes" \
  --namespace AWS/ApiGateway --metric-name 5xx --dimensions Name=ApiId,Value="$API_ID" --statistic Sum \
  --period 60 --evaluation-periods 3 --datapoints-to-alarm 2 --threshold 5 \
  --comparison-operator GreaterThanOrEqualToThreshold --treat-missing-data notBreaching
# EXERCISE 3: the latency alarm, on what a slow payment really slows. kl-place-order answers 201 before kl-order-saga
#   runs, so the Latency of kl-orders-api cannot see a slow payment; the saga's ExecutionTime can (AWS/States publishes
#   it for every state machine at no charge: the time from the start to the close of each execution). Create the
#   alarm "$ALARM_CONFIRM" with aws cloudwatch put-metric-alarm and "${alarm_args[@]}" (actions and tags), modelled
#   on "$ALARM_API_P99" above: --namespace AWS/States --metric-name ExecutionTime
#   --dimensions Name=StateMachineArn,Value="$SAGA_ARN", the p99 statistic (--extended-statistic p99), a 60-second
#   period, 3 of the last 5 periods (--evaluation-periods 5 --datapoints-to-alarm 3), --threshold 2000 with
#   GreaterThanThreshold, and --treat-missing-data notBreaching (no orders means nothing is slow), plus an
#   --alarm-description that tells the person on call what it means. The check below stops this script until this
#   run has created or updated that alarm.
UPDATED=$(aws cloudwatch describe-alarms --alarm-names "$ALARM_CONFIRM" --query 'MetricAlarms[?Namespace==`AWS/States` && ExtendedStatistic==`p99`] | [0].AlarmConfigurationUpdatedTimestamp' --output text)
if [ "$UPDATED" = "None" ] || [ "$(date -u -d "$UPDATED" +%s)" -lt "$((STARTED - 5))" ]; then
  echo "observe.sh: EXERCISE 3 is not done: this run did not create or update $ALARM_CONFIRM on the p99 of AWS/States ExecutionTime." >&2
  exit 1
fi
aws cloudwatch describe-alarms --alarm-names "$ALARM_CONFIRM" "$ALARM_API_P99" "$ALARM_5XX" \
  --query 'MetricAlarms[].[AlarmName, Namespace, MetricName, ExtendedStatistic || Statistic, Threshold, StateValue, length(AlarmActions)]' --output text

# 5. The dashboard: built from dashboard.jq, checked, sent, tagged
BODY="$WORK/kl-orders-body.json"
jq -n --arg region "$REGION" --arg account "$ACCOUNT" --arg api "$API_ID" --arg saga "$SAGA_ARN" \
  --arg fn "$FN" --arg upi "$UPI_FN" --arg logs "$FN_LOGS" -f "$HERE/dashboard.jq" > "$BODY"
jq -e 'any(.widgets[]; (.properties.metrics // []) | tostring | test("ExecutionTime"))' "$BODY" > /dev/null \
  || { echo "observe.sh: EXERCISE 4 is not done: dashboard.jq has no graph of kl-order-saga ExecutionTime." >&2; exit 1; }
aws cloudwatch put-dashboard --dashboard-name "$DASHBOARD" --dashboard-body "file://$BODY" --query 'length(DashboardValidationMessages)' --output text \
  | sed 's/^/dashboard validation messages: /'
# shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
aws cloudwatch tag-resource --resource-arn "arn:aws:cloudwatch::$ACCOUNT:dashboard/$DASHBOARD" --tags $TAGS_CLI
echo "dashboard $DASHBOARD: $(jq '.widgets | length' "$BODY") widgets, $(wc -c < "$BODY") bytes"
