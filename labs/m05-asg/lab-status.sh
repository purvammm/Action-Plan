#!/usr/bin/env bash
# lab-status.sh: one screen about kl-catalogue-asg: capacity, each instance with its target health, the average CPU
# of the last minutes, the target tracking alarms, the latest activities and the latest instance refresh.
# It only reads, so run it as often as you like, for example in a second terminal during the load test:
#   watch -n 20 ./lab-status.sh
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"

GROUP=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --output json)
if [ "$(jq '.AutoScalingGroups | length' <<<"$GROUP")" = "0" ]; then
  echo "kl-catalogue-asg does not exist yet: run build-asg.sh."
  exit 0
fi
HEALTH='{"TargetHealthDescriptions": []}'
if [ "$TG_ARN" != "None" ]; then HEALTH=$(aws elbv2 describe-target-health --target-group-arn "$TG_ARN" --output json); fi
jq -r --argjson h "$HEALTH" '.AutoScalingGroups[0]
  | "kl-catalogue-asg  desired \(.DesiredCapacity)  min \(.MinSize)  max \(.MaxSize)  launch template \(.LaunchTemplate.LaunchTemplateName) version \(.LaunchTemplate.Version)",
    (.Instances | sort_by(.AvailabilityZone, .InstanceId)[] | . as $i
     | ([$h.TargetHealthDescriptions[] | select(.Target.Id == $i.InstanceId) | .TargetHealth][0] // {State: "not registered"}) as $t
     | "  \(.InstanceId)  \(.AvailabilityZone)  \(.LifecycleState)  \(.HealthStatus)  v\(.LaunchTemplate.Version)  target \($t.State)\(if $t.Reason then " (\($t.Reason))" else "" end)")' <<<"$GROUP"

CPU=$(aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name CPUUtilization \
  --dimensions Name=AutoScalingGroupName,Value=kl-catalogue-asg --statistics Average --period 60 \
  --start-time "$(date -u -d '-10 min' +%FT%TZ)" --end-time "$(date -u +%FT%TZ)" --output json \
  | jq -r '[.Datapoints | sort_by(.Timestamp)[] | .Average | floor | tostring] | if length == 0 then "no data yet" else join(" ") end')
if [ "$ON_EMULATOR" = "1" ] && [ "$CPU" = "no data yet" ]; then CPU="none (AWS Emulator publishes no EC2 metrics)"; fi
echo "average CPU %, one value per minute, oldest first: $CPU"
aws cloudwatch describe-alarms --alarm-name-prefix TargetTracking-kl-catalogue-asg- --output json | jq -r '
  [.MetricAlarms[] | "\([.AlarmName | capture("-(?<k>Alarm(High|Low))-")][0].k // .AlarmName) \(.StateValue)"]
  | if length == 0 then "target tracking alarms: none (no policy yet)" else "target tracking alarms: " + join(", ") end'
echo "latest activities, newest first:"
aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg --output json | jq -r '
  .Activities[:4][] | "  \(.StartTime[11:19])  \(.StatusCode)  \(.Description)\([(.Cause // "")
  | capture("(?<p>triggered policy [^ ]+ changing the desired capacity from [0-9]+ to [0-9]+)")][0].p // "" | if . == "" then "" else "  [" + . + "]" end)"'
aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg --output json | jq -r '
  (.InstanceRefreshes | sort_by(.StartTime) | last) // empty
  | "latest instance refresh: \(.Status) \(.PercentageComplete // 0)% to version \(.DesiredConfiguration.LaunchTemplate.Version // "?"), started \((.StartTime // "")[11:19]) UTC"'
