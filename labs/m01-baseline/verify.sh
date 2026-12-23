#!/usr/bin/env bash
# verify.sh: checks the Module 1 day-zero baseline. One PASS or FAIL line per check;
# exits 1 if any check fails. Set EXPECTED_USER if your IAM user is not called purvam.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
EXPECTED_USER="${EXPECTED_USER:-purvam}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ARN=$(aws sts get-caller-identity --query Arn --output text)
case "$ARN" in
  *":root") fail "signed in as the root user ($ARN): use the IAM user and aws login" ;;
  *":user/$EXPECTED_USER") pass "identity is the IAM user $EXPECTED_USER ($ARN)" ;;
  *) fail "identity is $ARN, expected the IAM user $EXPECTED_USER" ;;
esac

read -r ROOT_MFA ROOT_KEYS <<<"$(aws iam get-account-summary \
  --query 'SummaryMap.[AccountMFAEnabled,AccountAccessKeysPresent]' --output text)"
if [ "$ROOT_MFA" = "1" ]; then pass "root user has MFA"; else fail "root user has no MFA (AccountMFAEnabled=$ROOT_MFA)"; fi
if [ "$ROOT_KEYS" = "0" ]; then pass "root user has no access keys"; else fail "root user has access keys: delete them"; fi
USER_KEYS=$(aws iam list-access-keys --user-name "$EXPECTED_USER" --query 'length(AccessKeyMetadata)' --output text 2>/dev/null || echo "unknown")
if [ "$USER_KEYS" = "0" ]; then pass "IAM user $EXPECTED_USER has no access keys"; else fail "IAM user $EXPECTED_USER access keys: $USER_KEYS (expected 0)"; fi

for b in kl-zero-spend kl-monthly; do
  if aws budgets describe-budget --account-id "$ACCOUNT_ID" --budget-name "$b" >/dev/null 2>&1; then
    pass "budget $b exists"; else fail "budget $b is missing"; fi
done
N=$(aws budgets describe-notifications-for-budget --account-id "$ACCOUNT_ID" --budget-name kl-monthly \
  --query 'length(Notifications)' --output text 2>/dev/null || echo 0)
if [ "$N" = "4" ]; then pass "kl-monthly has 4 notifications"; else fail "kl-monthly has $N notifications (expected 4: 50/80/100% actual, 100% forecast)"; fi

MON=$(aws ce get-anomaly-monitors --region us-east-1 --query 'length(AnomalyMonitors)' --output text 2>/dev/null || echo 0)
if [ "$MON" -ge 1 ]; then pass "Cost Anomaly Detection monitor exists"; else fail "no Cost Anomaly Detection monitor"; fi
SUB=$(aws ce get-anomaly-subscriptions --region us-east-1 \
  --query 'length(AnomalySubscriptions[?SubscriptionName==`kl-anomaly-email`])' --output text 2>/dev/null || echo 0)
if [ "$SUB" -ge 1 ]; then pass "anomaly subscription kl-anomaly-email exists"; else fail "anomaly subscription kl-anomaly-email is missing"; fi

read -r MULTI VALID <<<"$(aws cloudtrail describe-trails --trail-name-list kl-trail \
  --query 'trailList[0].[IsMultiRegionTrail,LogFileValidationEnabled]' --output text 2>/dev/null || echo "None None")"
if [ "$MULTI" = "True" ]; then pass "kl-trail is multi-Region"; else fail "kl-trail is missing or not multi-Region"; fi
if [ "$VALID" = "True" ]; then pass "kl-trail validates log files"; else fail "kl-trail log file validation is off"; fi
LOGGING=$(aws cloudtrail get-trail-status --name kl-trail --query IsLogging --output text 2>/dev/null || echo False)
if [ "$LOGGING" = "True" ]; then pass "kl-trail is logging"; else fail "kl-trail is not logging"; fi

SUBS=$(aws sns list-subscriptions --query 'Subscriptions[?ends_with(TopicArn, `:kl-budget-alerts`)].SubscriptionArn' --output text)
case "$SUBS" in
  "") fail "no email subscription on kl-budget-alerts" ;;
  *PendingConfirmation*) fail "the alert email is not confirmed yet: open the email from AWS Notifications" ;;
  *) pass "alert email subscription on kl-budget-alerts is confirmed" ;;
esac

SWEEP_LOG=$(mktemp)
if "$HERE/../tools/sweep.sh" >"$SWEEP_LOG" 2>&1; then pass "sweep: nothing billable left"
else fail "sweep found resources (details in $SWEEP_LOG)"; fi

if [ "$fails" -eq 0 ]; then echo "All checks passed."; else echo "$fails check(s) failed."; exit 1; fi
