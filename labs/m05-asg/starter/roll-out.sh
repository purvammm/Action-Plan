#!/usr/bin/env bash
# roll-out.sh (starter): the by-hand part of the Module 5 lab, step two: roll out a new version with an instance
# refresh. EXERCISE 5 is in refresh-prefs.json; the script stops before it changes anything until it is done.
#   1. uploads the same build as kl-catalogue-1.5.0.jar (the service reports the version that its user data passes
#      in APP_VERSION, so the label is what changes between the two versions here);
#   2. creates the next version of kl-catalogue-lt: the AL2023 AMI looked up again (AWS publishes new images every
#      few weeks) and the user data with the new APP_VERSION;
#   3. creates the alarm kl-catalogue-5xx: target 5xx responses on kl-alb in two of three minutes;
#   4. starts an instance refresh to that version with refresh-prefs.json, then follows it and prints every change
#      of status until it ends. Exit code 1 unless the refresh ends Successful.
# Run a probe at the same time (java load/KlLoad.java ...) to see the versions answer and to count 5xx responses.
# Safe to run again: it reuses a template version with the same description and a refresh that is in progress.
#   APP_VERSION=1.5.0 (the default)   the version to roll out
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"            # solution/ or starter/: the files sit next to this script
LAB="$(cd "$HERE/.." && pwd)"
WORK="$LAB/work"
mkdir -p "$WORK"
JAR="$LAB/../shared/catalogue-service/target/kl-catalogue.jar"
APP_VERSION="${APP_VERSION:-1.5.0}"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
KV=(Key=project,Value=kiranaloop Key=lab,Value=m05 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
need() { jq -e "$2" "$HERE/$1" >/dev/null 2>&1 || stop "$1: $3"; }
asg() { aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --output text --query "AutoScalingGroups[0].$1"; }
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"

say "0. Check the files and find the group"
# EXERCISE 5: refresh-prefs.json only skips instances that already match. Add the preferences that make the refresh
#   launch a replacement before it terminates an old instance (minimum healthy 100 percent, maximum healthy 150),
#   and roll back by itself (AutoRollback) when the alarm kl-catalogue-5xx fires (AlarmSpecification). Lesson 5.4
#   shows the same file; predict what each setting changes in the output of section 5 before you run it.
need refresh-prefs.json '.MinHealthyPercentage == 100 and .MaxHealthyPercentage > 100 and .AutoRollback == true
    and ((.AlarmSpecification.Alarms // []) | index("kl-catalogue-5xx")) != null' \
  "EXERCISE 5 is not done: the preferences must launch before terminating (100% and more than 100%) and roll back on kl-catalogue-5xx."
bash -n "$HERE/user-data.sh" || stop "user-data.sh has a syntax error."
CURRENT=$(asg LaunchTemplate.Version)
[ "$CURRENT" != "None" ] || stop "kl-catalogue-asg does not exist: run build-asg.sh first."
[ "$LB_DIM" != "None" ] || stop "kl-alb is missing: deploy base-cdk first (in AWS Emulator, run ./base-emulator.sh)."
[ -f "$JAR" ] || stop "$JAR is missing: build it with (cd ../shared/catalogue-service && mvn -q package)."
echo "kl-catalogue-asg runs kl-catalogue-lt version $CURRENT"

say "1. Upload the JAR as kl-catalogue-$APP_VERSION.jar"
aws s3 cp "$JAR" "s3://$BUCKET/kl-catalogue-$APP_VERSION.jar" --only-show-errors
echo "s3://$BUCKET/kl-catalogue-$APP_VERSION.jar"

say "2. Launch template kl-catalogue-lt: a new version for kl-catalogue $APP_VERSION"
NEW=$(aws ec2 describe-launch-template-versions --launch-template-name kl-catalogue-lt --output text \
  --query "LaunchTemplateVersions[?VersionDescription=='kl-catalogue $APP_VERSION'] | [0].VersionNumber")
if [ "$NEW" = "None" ]; then
  AMI_ID=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 \
    --query Parameter.Value --output text)
  OLD_AMI=$(aws ec2 describe-launch-template-versions --launch-template-name kl-catalogue-lt --versions "$CURRENT" \
    --query 'LaunchTemplateVersions[0].LaunchTemplateData.ImageId' --output text)
  sed "s/^APP_VERSION=.*/APP_VERSION=$APP_VERSION/" "$HERE/user-data.sh" > "$WORK/user-data-$APP_VERSION.sh"
  jq -n --arg ami "$AMI_ID" --arg ud "$(base64 -w0 "$WORK/user-data-$APP_VERSION.sh")" '{ImageId: $ami, UserData: $ud}' \
    > "$WORK/lt-$APP_VERSION.json"
  NEW=$(aws ec2 create-launch-template-version --launch-template-name kl-catalogue-lt --source-version "$CURRENT" \
    --version-description "kl-catalogue $APP_VERSION" --launch-template-data "file://$WORK/lt-$APP_VERSION.json" \
    --query LaunchTemplateVersion.VersionNumber --output text)
  if [ "$AMI_ID" = "$OLD_AMI" ]; then
    echo "created version $NEW from version $CURRENT: new user data; the AMI stays $AMI_ID, still the newest AL2023 image"
  else
    echo "created version $NEW from version $CURRENT: new user data and the newer AMI $AMI_ID (was $OLD_AMI)"
  fi
else
  echo "reusing version $NEW (kl-catalogue $APP_VERSION)"
fi
aws ec2 describe-launch-template-versions --launch-template-name kl-catalogue-lt --output text \
  --query 'LaunchTemplateVersions[].[VersionNumber, VersionDescription, LaunchTemplateData.ImageId]' | sort -n

say "3. Alarm kl-catalogue-5xx: target 5xx responses on kl-alb in two of three minutes"
aws cloudwatch put-metric-alarm --alarm-name kl-catalogue-5xx \
  --alarm-description "kl-catalogue roll-outs: an instance refresh rolls back when kl-alb sees target 5xx responses" \
  --namespace AWS/ApplicationELB --metric-name HTTPCode_Target_5XX_Count --dimensions "Name=LoadBalancer,Value=$LB_DIM" \
  --statistic Sum --period 60 --evaluation-periods 3 --datapoints-to-alarm 2 --threshold 0 \
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching --tags "${KV[@]}"
aws cloudwatch describe-alarms --alarm-names kl-catalogue-5xx --output text \
  --query 'MetricAlarms[0].[AlarmName, MetricName, Threshold, StateValue]'

say "4. Instance refresh to version $NEW: launch before terminating, roll back if kl-catalogue-5xx fires"
REFRESH_ID=$(aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg --output text \
  --query "InstanceRefreshes[?Status=='Pending' || Status=='InProgress'] | [0].InstanceRefreshId")
if [ "$REFRESH_ID" != "None" ]; then
  echo "following instance refresh $REFRESH_ID, already in progress"
elif [ "$CURRENT" = "$NEW" ]; then
  echo "kl-catalogue-asg already runs version $NEW: nothing to roll out"
  exit 0
else
  REFRESH_ID=$(aws autoscaling start-instance-refresh --auto-scaling-group-name kl-catalogue-asg \
    --desired-configuration "{\"LaunchTemplate\":{\"LaunchTemplateName\":\"kl-catalogue-lt\",\"Version\":\"$NEW\"}}" \
    --preferences "file://$HERE/refresh-prefs.json" --query InstanceRefreshId --output text)
  echo "started instance refresh $REFRESH_ID"
fi

say "5. Follow the refresh: each line is a change (in AWS about ten minutes for two instances)"
PAUSE=15
if [ "$ON_EMULATOR" = "1" ]; then PAUSE=3; fi
DEADLINE=$(( $(date +%s) + 2700 ))
LAST=""
while :; do
  # In AWS the new instances' user data completes kl-launch-ready; in the emulator this plays their part.
  if [ "$ON_EMULATOR" = "1" ]; then "$LAB/emulator-hooks.sh" --quiet; fi
  read -r STATUS PCT <<<"$(aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg \
    --instance-refresh-ids "$REFRESH_ID" --output text --query 'InstanceRefreshes[0].[Status, PercentageComplete]')"
  # The fleet in one line, for example "InService v1 x2, Pending:Wait v2 x1"
  FLEET=$(asg 'Instances[].[LifecycleState, LaunchTemplate.Version]' | awk 'NF && $1 != "None" { print $1 " v" $2 }' \
    | sort | uniq -c | awk '{ printf "%s%s %s x%d", (NR > 1 ? ", " : ""), $2, $3, $1 }')
  NOW="$STATUS ${PCT/None/0}% | ${FLEET:-no instances}"
  if [ "$NOW" != "$LAST" ]; then printf '%s  %s\n' "$(date -u +%H:%M:%S)" "$NOW"; LAST="$NOW"; fi
  case "$STATUS" in Successful|Failed|Cancelled|RollbackSuccessful|RollbackFailed) break ;; esac
  [ "$(date +%s)" -lt "$DEADLINE" ] || stop "the refresh is still $STATUS after 45 minutes: aws autoscaling describe-instance-refreshes shows why."
  sleep "$PAUSE"
done
aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg --instance-refresh-ids "$REFRESH_ID" \
  --output json | jq -r '.InstanceRefreshes[0] | "refresh \(.Status): \(.StartTime[11:19]) to \((.EndTime // "")[11:19]) UTC\(if .StatusReason then "; " + .StatusReason else "" end)"'
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --output text \
  --query 'AutoScalingGroups[0].Instances[].[InstanceId, AvailabilityZone, LifecycleState, LaunchTemplate.Version]' | sort -k2
[ "$STATUS" = "Successful" ] || exit 1
