#!/usr/bin/env bash
# setup-guardrails.sh: day-zero guardrails for the KiranaLoop learning account (Module 1 lab).
#
# Creates, and keeps between labs (tag keep=true where the resource takes tags):
#   - SNS topic kl-budget-alerts with an email subscription (the test alert goes through it)
#   - budgets kl-zero-spend (USD 0.01) and kl-monthly (USD 10; 50/80/100% actual, 100% forecast)
#   - a Cost Anomaly Detection monitor for AWS services and a daily email subscription
#   - the multi-Region trail kl-trail with log file validation, writing to kl-trail-<account id>
#
# Usage: EMAIL=you@example.com ./setup-guardrails.sh          (uses AWS_PROFILE if it is set)
# Safe to run again: anything that already exists is kept.
set -euo pipefail

REGION="${AWS_REGION:-ap-south-1}"
EMAIL="${EMAIL:?Set EMAIL to the address that should receive the alerts}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m01 Key=owner,Value=purvam Key=keep,Value=true)
say() { printf '== %s\n' "$*"; }

say "SNS topic kl-budget-alerts"
TOPIC_ARN=$(aws sns create-topic --name kl-budget-alerts --tags "${TAGS[@]}" --query TopicArn --output text)
TOPIC_POLICY=$(jq -n --arg topic "$TOPIC_ARN" --arg acct "$ACCOUNT_ID" '{
  Version: "2012-10-17",
  Statement: [{
    Sid: "AllowAwsBudgetsToPublish", Effect: "Allow",
    Principal: { Service: "budgets.amazonaws.com" }, Action: "SNS:Publish", Resource: $topic,
    Condition: { StringEquals: { "aws:SourceAccount": $acct }, ArnLike: { "aws:SourceArn": ("arn:aws:budgets::" + $acct + ":*") } }
  }]
}')
aws sns set-topic-attributes --topic-arn "$TOPIC_ARN" --attribute-name Policy --attribute-value "$TOPIC_POLICY"
if grep -qF "$EMAIL" <<< "$(aws sns list-subscriptions-by-topic --topic-arn "$TOPIC_ARN" --query 'Subscriptions[].Endpoint' --output text)"; then
  echo "email subscription for $EMAIL already exists"
else
  aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol email --notification-endpoint "$EMAIL" --query SubscriptionArn --output text
fi

say "Budgets kl-zero-spend and kl-monthly"
SUBSCRIBERS=$(jq -n --arg email "$EMAIL" --arg topic "$TOPIC_ARN" \
  '[{SubscriptionType: "EMAIL", Address: $email}, {SubscriptionType: "SNS", Address: $topic}]')
notification() {   # notification ACTUAL|FORECASTED PERCENT
  jq -n --arg type "$1" --argjson pct "$2" --argjson subs "$SUBSCRIBERS" \
    '{Notification: {NotificationType: $type, ComparisonOperator: "GREATER_THAN", Threshold: $pct, ThresholdType: "PERCENTAGE"}, Subscribers: $subs}'
}
budget_exists() { aws budgets describe-budget --account-id "$ACCOUNT_ID" --budget-name "$1" >/dev/null 2>&1; }
if budget_exists kl-zero-spend; then echo "kl-zero-spend already exists"; else
  aws budgets create-budget --account-id "$ACCOUNT_ID" --budget "file://$HERE/zero-spend-budget.json" \
    --notifications-with-subscribers "$(notification ACTUAL 100 | jq -s .)"
fi
# EXERCISE 1: create kl-monthly (monthly-budget.json) unless it exists, with four notifications:
# ACTUAL 50, ACTUAL 80, ACTUAL 100 and FORECASTED 100 percent. Build the list with the notification()
# function and jq -s, the same way kl-zero-spend is created above.

aws budgets describe-budgets --account-id "$ACCOUNT_ID" \
  --query 'Budgets[?starts_with(BudgetName, `kl-`)].[BudgetName,BudgetLimit.Amount,BudgetLimit.Unit,TimeUnit]' --output text

say "Cost Anomaly Detection"
# An account can have only one monitor for AWS services, and new accounts may already have one: reuse it.
MONITOR_ARN=$(aws ce get-anomaly-monitors --region us-east-1 \
  --query 'AnomalyMonitors[?MonitorDimension==`SERVICE`].MonitorArn | [0]' --output text)
if [ -z "$MONITOR_ARN" ] || [ "$MONITOR_ARN" = "None" ]; then
  MONITOR_ARN=$(aws ce create-anomaly-monitor --region us-east-1 \
    --anomaly-monitor '{"MonitorName":"kl-services","MonitorType":"DIMENSIONAL","MonitorDimension":"SERVICE"}' \
    --query MonitorArn --output text)
fi
echo "monitor: $MONITOR_ARN"
# EXERCISE 2: create the anomaly subscription kl-anomaly-email for MONITOR_ARN unless it exists:
# daily emails to $EMAIL when the total impact of an anomaly is at least USD 1
# (ThresholdExpression on ANOMALY_TOTAL_IMPACT_ABSOLUTE). Use --region us-east-1.

say "CloudTrail kl-trail"
BUCKET="kl-trail-$ACCOUNT_ID"
TRAIL_ARN="arn:aws:cloudtrail:$REGION:$ACCOUNT_ID:trail/kl-trail"
if aws s3api head-bucket --bucket "$BUCKET" >/dev/null 2>&1; then
  echo "bucket $BUCKET already exists"
elif [ "$REGION" = "us-east-1" ]; then
  aws s3api create-bucket --bucket "$BUCKET" >/dev/null
else
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$REGION" >/dev/null
fi
aws s3api put-bucket-tagging --bucket "$BUCKET" \
  --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m01},{Key=owner,Value=purvam},{Key=keep,Value=true}]'
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-policy --bucket "$BUCKET" --policy "$(jq -n --arg b "$BUCKET" --arg acct "$ACCOUNT_ID" --arg trail "$TRAIL_ARN" '{
  Version: "2012-10-17",
  Statement: [
    { Sid: "AWSCloudTrailAclCheck", Effect: "Allow", Principal: { Service: "cloudtrail.amazonaws.com" },
      Action: "s3:GetBucketAcl", Resource: ("arn:aws:s3:::" + $b),
      Condition: { StringEquals: { "aws:SourceArn": $trail } } },
    { Sid: "AWSCloudTrailWrite", Effect: "Allow", Principal: { Service: "cloudtrail.amazonaws.com" },
      Action: "s3:PutObject", Resource: ("arn:aws:s3:::" + $b + "/AWSLogs/" + $acct + "/*"),
      Condition: { StringEquals: { "s3:x-amz-acl": "bucket-owner-full-control", "aws:SourceArn": $trail } } }
  ]
}')"
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" \
  --lifecycle-configuration '{"Rules":[{"ID":"expire-after-365-days","Status":"Enabled","Filter":{},"Expiration":{"Days":365}}]}' >/dev/null
# EXERCISE 3: create the trail kl-trail unless it exists: multi-Region, log file validation on,
# writing to $BUCKET, tagged with "${TAGS[@]}".

aws cloudtrail start-logging --name kl-trail
aws cloudtrail get-trail-status --name kl-trail --query 'IsLogging' --output text

say "Done"
echo "1. Open the email from AWS Notifications and confirm the subscription to kl-budget-alerts."
echo "2. Then send the test alert through the same topic that the budgets use:"
echo "   aws sns publish --topic-arn $TOPIC_ARN --subject 'KiranaLoop test alert' --message 'The budget alert path works.'"
