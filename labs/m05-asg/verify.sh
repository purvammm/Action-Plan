#!/usr/bin/env bash
# verify.sh: checks the Module 5 lab. One PASS, FAIL or SKIP line per check; exits 1 on any FAIL.
#   the base: kl-app-sg open to kl-alb-sg only;
#   kl-catalogue-asg: size, subnets, ELB health checks, target group, pinned template version, launch hook, policy;
#   the template version it runs: IMDSv2, no key pair, kl-app-role, arm64 image, user data that reports ready;
#   the fleet: instances in service in two AZs on that version, healthy targets;
#   Done: a scale-out and a scale-in by kl-cpu-50 in the activity history, a Successful instance refresh, and no
#   5xx response from kl-alb while it ran (with requests flowing), then the new version answering through kl-alb.
# AWS Emulator runs the control plane and judges target health from the security group rules, but no instance
# really boots there, so the checks that need CPU metrics or answered requests print SKIP with the reason.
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
skip() { printf 'SKIP  %s\n' "$1"; }
info() { printf 'INFO  %s\n' "$1"; }
finish() { if [ "$fails" -eq 0 ]; then echo "All checks passed."; exit 0; else echo "$fails check(s) failed."; exit 1; fi; }
check() { if [ "$1" = "1" ]; then pass "$2"; else fail "$3"; fi; }
emulator_skip() { skip "$1 (AWS Emulator: $2)"; }
iso() { date -u -d "$1" +%FT%TZ; }

# The base
if [ "$LB_ARN" = "None" ] || [ "$TG_ARN" = "None" ] || [ -z "$APP_SUBNETS" ] || [ "$APP_SG" = "None" ]; then
  fail "the base is missing: deploy base-cdk (in AWS Emulator, run ./base-emulator.sh)"; finish
fi
pass "base: kl-alb, kl-catalogue-tg and the app subnets $APP_SUBNETS"
RULES=$(aws ec2 describe-security-group-rules --filters "Name=group-id,Values=$APP_SG" --output json)
check "$(jq --arg alb "$ALB_SG" '[.SecurityGroupRules[] | select(.IsEgress == false and .FromPort <= 8080 and .ToPort >= 8080
    and .ReferencedGroupInfo.GroupId == $alb)] | if length > 0 then 1 else 0 end' <<<"$RULES")" \
  "kl-app-sg admits 8080 from kl-alb-sg" "kl-app-sg has no inbound rule for 8080 from kl-alb-sg, so every health check times out"
check "$(jq '[.SecurityGroupRules[] | select(.IsEgress == false and (.CidrIpv4 != null or .CidrIpv6 != null))] | if length == 0 then 1 else 0 end' <<<"$RULES")" \
  "kl-app-sg admits no address range, only kl-alb-sg" "kl-app-sg has an inbound rule for an address range; only kl-alb-sg should reach the instances"

# The group
GROUP=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --output json | jq '.AutoScalingGroups[0] // empty')
if [ -z "$GROUP" ]; then fail "kl-catalogue-asg does not exist (run your build-asg.sh)"; finish; fi
g() { jq -r "$1" <<<"$GROUP"; }
check "$([ "$(g .MinSize)" = 2 ] && [ "$(g .MaxSize)" = 4 ] && echo 1)" "kl-catalogue-asg: minimum 2, maximum 4, desired now $(g .DesiredCapacity)" \
  "kl-catalogue-asg: minimum $(g .MinSize) and maximum $(g .MaxSize); the lab uses 2 and 4"
GROUP_SUBNETS=$(g '.VPCZoneIdentifier | split(",") | sort | join(",")')
WANT_SUBNETS=$(tr ',' '\n' <<<"$APP_SUBNETS" | sort | paste -sd, -)
check "$([ "$GROUP_SUBNETS" = "$WANT_SUBNETS" ] && echo 1)" "kl-catalogue-asg launches into the two kl-app subnets ($(g '.AvailabilityZones | sort | join(", ")')), which have no route to the internet" \
  "kl-catalogue-asg uses the subnets $GROUP_SUBNETS; expected the kl-app subnets $WANT_SUBNETS"
check "$([ "$(g .HealthCheckType)" = ELB ] && [ "$(g .HealthCheckGracePeriod)" -gt 0 ] && echo 1)" \
  "ELB health checks with a grace period of $(g .HealthCheckGracePeriod) s" \
  "health check type $(g .HealthCheckType) with a grace period of $(g .HealthCheckGracePeriod) s; use ELB and a grace period above 0"
check "$(jq -r --arg tg "$TG_ARN" 'if any(.TargetGroupARNs[]?; . == $tg) then 1 else 0 end' <<<"$GROUP")" \
  "the group registers its instances in kl-catalogue-tg" "the group is not attached to kl-catalogue-tg"
VERSION=$(g '.LaunchTemplate.Version // "none"')
check "$([[ "$VERSION" =~ ^[0-9]+$ ]] && [ "$(g .LaunchTemplate.LaunchTemplateName)" = kl-catalogue-lt ] && echo 1)" \
  "the group is pinned to kl-catalogue-lt version $VERSION" "the group uses kl-catalogue-lt version $VERSION; pin a version number, not \$Latest or \$Default"
HOOK=$(aws autoscaling describe-lifecycle-hooks --auto-scaling-group-name kl-catalogue-asg --lifecycle-hook-names kl-launch-ready \
  --output text --query 'LifecycleHooks[0].[LifecycleTransition, DefaultResult, HeartbeatTimeout]')
check "$([[ "$HOOK" == autoscaling:EC2_INSTANCE_LAUNCHING*ABANDON* ]] && echo 1)" \
  "lifecycle hook kl-launch-ready holds each new instance until its user data reports (ABANDON after ${HOOK##*[[:space:]]} s)" \
  "no launch lifecycle hook kl-launch-ready with the default result ABANDON (found: ${HOOK:-none})"
POLICY=$(aws autoscaling describe-policies --auto-scaling-group-name kl-catalogue-asg --policy-names kl-cpu-50 --output json | jq '.ScalingPolicies[0] // {}')
check "$(jq -r 'if .PolicyType == "TargetTrackingScaling" and .TargetTrackingConfiguration.PredefinedMetricSpecification.PredefinedMetricType == "ASGAverageCPUUtilization" then 1 else 0 end' <<<"$POLICY")" \
  "kl-cpu-50 keeps the group's average CPU near $(jq -r '.TargetTrackingConfiguration.TargetValue // 0 | floor' <<<"$POLICY")%" \
  "no target tracking policy kl-cpu-50 on ASGAverageCPUUtilization"

# The template version the group runs
LTD=$(aws ec2 describe-launch-template-versions --launch-template-name kl-catalogue-lt --versions "$VERSION" --output json \
  | jq '.LaunchTemplateVersions[0].LaunchTemplateData // {}')
l() { jq -r "$1" <<<"$LTD"; }
check "$([ "$(l .MetadataOptions.HttpTokens)" = required ] && [ "$(l '.MetadataOptions.HttpPutResponseHopLimit // 0')" = 1 ] && echo 1)" \
  "version $VERSION requires IMDSv2 with a hop limit of 1" "version $VERSION does not require IMDSv2 with a hop limit of 1 (HttpTokens: $(l '.MetadataOptions.HttpTokens // "optional"'))"
check "$([ "$(l '.KeyName // ""')" = "" ] && [ "$(l '.IamInstanceProfile.Name // ""')" = kl-app-role ] && echo 1)" \
  "version $VERSION has no key pair and uses the instance profile kl-app-role" \
  "version $VERSION: key pair \"$(l '.KeyName // ""')\", instance profile \"$(l '.IamInstanceProfile.Name // ""')\"; expected none and kl-app-role"
IMAGE=$(aws ec2 describe-images --image-ids "$(l '.ImageId // "ami-none"')" --output text --query 'Images[0].[Architecture, Name]' 2>/dev/null || echo "none")
check "$([[ "$IMAGE" == arm64* ]] && [[ "$(l '.InstanceType // ""')" == t4g.* ]] && echo 1)" "version $VERSION: $(l .InstanceType) on ${IMAGE#*[[:space:]]}" \
  "version $VERSION: instance type $(l '.InstanceType // "none"') on image \"$IMAGE\"; the lab uses t4g.small on an arm64 AL2023 image"
USERDATA=$(l '.UserData // ""' | base64 -d 2>/dev/null || true)
APP_VERSION=$(sed -n 's/^APP_VERSION=//p' <<<"$USERDATA" | head -n 1)
check "$(grep -q 'java-25-amazon-corretto-headless' <<<"$USERDATA" && grep -q 'complete-lifecycle-action' <<<"$USERDATA" && echo 1)" \
  "version $VERSION user data installs Corretto 25, starts kl-catalogue ${APP_VERSION:-?} and reports to kl-launch-ready" \
  "version $VERSION user data does not install java-25-amazon-corretto-headless and complete the lifecycle action"

# The fleet
INSTANCES=$(g '[.Instances[] | select(.LifecycleState == "InService")]')
IN_SERVICE=$(jq length <<<"$INSTANCES")
check "$([ "$IN_SERVICE" -ge "$(g .MinSize)" ] && echo 1)" "$IN_SERVICE instance(s) in service" "only $IN_SERVICE instance(s) in service; the minimum is $(g .MinSize) (./lab-status.sh shows why)"
check "$(jq -r --arg v "$VERSION" 'if length > 0 and all(.[]; .LaunchTemplate.Version == $v) then 1 else 0 end' <<<"$INSTANCES")" \
  "every instance in service runs version $VERSION" "instances in service run versions $(jq -r '[.[].LaunchTemplate.Version] | unique | join(", ")' <<<"$INSTANCES"), not only $VERSION"
SPREAD=$(jq '[.[].AvailabilityZone] | unique | length' <<<"$INSTANCES")
if [ "$SPREAD" -ge 2 ]; then pass "the instances are spread over $SPREAD AZs"
elif [ "$ON_EMULATOR" = "1" ]; then emulator_skip "AZ spread: all instances in one AZ" "it places replacement instances in one AZ; AWS balances them"
else fail "all instances in service are in one AZ"; fi
HEALTH=$(aws elbv2 describe-target-health --target-group-arn "$TG_ARN" --output json)
HEALTHY=$(jq '[.TargetHealthDescriptions[] | select(.TargetHealth.State == "healthy")] | length' <<<"$HEALTH")
STATES=$(jq -r '[.TargetHealthDescriptions[] | .TargetHealth.State + (if .TargetHealth.Reason then " (" + .TargetHealth.Reason + ")" else "" end)] | group_by(.) | map("\(length) \(.[0])") | join(", ")' <<<"$HEALTH")
check "$([ "$HEALTHY" -ge 2 ] && [ "$HEALTHY" = "$(jq '.TargetHealthDescriptions | length' <<<"$HEALTH")" ] && echo 1)" \
  "kl-catalogue-tg: $HEALTHY targets, all healthy" "kl-catalogue-tg: ${STATES:-no targets}; every target should be healthy"

# Done, part 1: the policy scaled out and back in
ACTS=$(aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg --output json)
moves() { jq -r --arg dir "$1" '[.Activities[] | (.Cause // "") | capture("triggered policy kl-cpu-50 changing the desired capacity from (?<a>[0-9]+) to (?<b>[0-9]+)")
    | select(($dir == "out" and (.b | tonumber) > (.a | tonumber)) or ($dir == "in" and (.b | tonumber) < (.a | tonumber))) | "\(.a) to \(.b)"] | unique | join(", ")' <<<"$ACTS"; }
if [ "$ON_EMULATOR" = "1" ]; then
  emulator_skip "scale-out and scale-in by kl-cpu-50" "it does not evaluate CloudWatch alarms, so target tracking never acts there"
else
  OUT=$(moves out); IN=$(moves in)
  check "$([ -n "$OUT" ] && echo 1)" "activity history: kl-cpu-50 scaled out ($OUT)" "activity history: no scale-out by kl-cpu-50 yet (run the load test for at least five minutes)"
  check "$([ -n "$IN" ] && echo 1)" "activity history: kl-cpu-50 scaled in ($IN)" "activity history: no scale-in by kl-cpu-50 yet (it needs about 15 quiet minutes after the load stops)"
fi

# Done, part 2: an instance refresh with no 5xx response
REFRESH=$(aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg --output json | jq '.InstanceRefreshes | sort_by(.StartTime) | last // empty')
if [ -z "$REFRESH" ]; then fail "no instance refresh yet (run your roll-out.sh)"; finish; fi
r() { jq -r "$1" <<<"$REFRESH"; }
check "$([ "$(r .Status)" = Successful ] && [ "$(r '.DesiredConfiguration.LaunchTemplate.Version // ""')" = "$VERSION" ] && echo 1)" \
  "instance refresh $(r .InstanceRefreshId | cut -c1-8) to version $VERSION: Successful ($(r '.StartTime[11:19]') to $(r '(.EndTime // "")[11:19]') UTC)" \
  "latest instance refresh: $(r .Status) to version $(r '.DesiredConfiguration.LaunchTemplate.Version // "?"')$(r 'if .StatusReason then " (" + .StatusReason + ")" else "" end')"
if [ "$ON_EMULATOR" = "1" ]; then
  emulator_skip "5xx responses from kl-alb during the refresh" "no instance runs there to answer, so every request through kl-alb gets 502"
  emulator_skip "kl-catalogue ${APP_VERSION:-?} answering through kl-alb" "the same reason"
  finish
fi
if [ "$(r .Status)" = Successful ]; then
  START=$(iso "$(r .StartTime)")
  END=$(iso "@$(( $(date -u -d "$(r .EndTime)" +%s) + 60 ))")
  metric() { aws cloudwatch get-metric-statistics --namespace AWS/ApplicationELB --metric-name "$1" --dimensions "Name=LoadBalancer,Value=$LB_DIM" \
    --statistics Sum --period 60 --start-time "$START" --end-time "$END" --output json | jq '[.Datapoints[].Sum] | add // 0 | floor'; }
  # The load balancer publishes once a minute, a minute or two late: wait for the end of the refresh to show up.
  for i in 1 2 3 4 5 6 7; do
    REQUESTS=$(metric RequestCount)
    LATE=$(( $(date -u +%s) - $(date -u -d "$(r .EndTime)" +%s) ))
    if [ "$LATE" -gt 180 ] || [ "$i" = 7 ]; then break; fi
    if [ "$i" = 1 ]; then info "the refresh ended ${LATE} s ago; waiting up to three minutes for the last load balancer metrics"; fi
    sleep 30
  done
  ELB5=$(metric HTTPCode_ELB_5XX_Count); TGT5=$(metric HTTPCode_Target_5XX_Count)
  if [ "$REQUESTS" -eq 0 ]; then
    fail "kl-alb served no requests during the refresh, so zero 5xx proves nothing: run the probe (java load/KlLoad.java) during the next refresh"
  else
    check "$([ "$ELB5" -eq 0 ] && [ "$TGT5" -eq 0 ] && echo 1)" "kl-alb during the refresh: $REQUESTS requests, 0 load balancer 5xx, 0 target 5xx" \
      "kl-alb during the refresh: $REQUESTS requests, $ELB5 load balancer 5xx and $TGT5 target 5xx; expected none"
  fi
fi
INFO_JSON=$(curl -s -m 10 "http://$ALB_DNS/api/info" || true)
SEEN=$(jq -r '.version // empty' <<<"$INFO_JSON" 2>/dev/null || true)
check "$([ -n "$SEEN" ] && [ "$SEEN" = "${APP_VERSION:-}" ] && echo 1)" \
  "http://$ALB_DNS/api/info answers kl-catalogue $SEEN from $(jq -r '.host + " in " + .az' <<<"$INFO_JSON")" \
  "http://$ALB_DNS/api/info answered \"${INFO_JSON:0:120}\"; expected version ${APP_VERSION:-?}"
finish
