#!/usr/bin/env bash
# build-asg.sh (starter): the by-hand part of the Module 5 lab, step one, with four EXERCISE gaps to fill in
# here and in the files next to it. It stops with a message for any exercise that is not done yet: for 1, 2 and 4
# before it creates anything, for 3 (the command in section 3) once the launch template exists.
#
# On top of what base-cdk deployed (kl-vpc, kl-alb with kl-catalogue-tg, the endpoints, the JAR bucket, kl-app-role):
#   1. uploads the catalogue service JAR as kl-catalogue-1.4.0.jar;
#   2. creates version 1 of the launch template kl-catalogue-lt from launch-template.json and user-data.sh:
#      the latest AL2023 arm64 AMI as a literal ID, t4g.small, IMDSv2 required, no key pair, kl-app-sg, kl-app-role;
#   3. creates the Auto Scaling group kl-catalogue-asg: two to four instances in the two app subnets, pinned to
#      version 1, registered in kl-catalogue-tg, ELB health checks and the launch lifecycle hook kl-launch-ready;
#   4. adds the target tracking policy kl-cpu-50 from cpu-target.json.
# Safe to run again: it reuses the launch template and the group, uploads the JAR again and re-applies the policy.
#   APP_VERSION=1.4.0 (the default)   the version the user data passes to the service, and the JAR's name
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"            # solution/ or starter/: the files sit next to this script
LAB="$(cd "$HERE/.." && pwd)"
WORK="$LAB/work"
mkdir -p "$WORK"
JAR="$LAB/../shared/catalogue-service/target/kl-catalogue.jar"
APP_VERSION="${APP_VERSION:-1.4.0}"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
TAGS="{Key=project,Value=kiranaloop},{Key=lab,Value=m05},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}"
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
need() { jq -e "$2" "$HERE/$1" >/dev/null 2>&1 || stop "$1: $3"; }
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"

say "0. Check the files and find what base-cdk deployed"
# EXERCISE 1: user-data.sh installs nothing yet and never learns the bucket's name. Add the two lines it describes.
# EXERCISE 2: launch-template.json lets the instances use IMDSv1. Add "MetadataOptions" that keep the endpoint enabled,
#   require session tokens (IMDSv2) and set the PUT response hop limit to 1, so that a container on the instance
#   cannot reach the metadata service (lesson 5.1).
# EXERCISE 3: in section 3, write the create-auto-scaling-group command.
# EXERCISE 4: cpu-target.json is empty. Write a target tracking configuration that keeps the group's average CPU
#   (the predefined metric ASGAverageCPUUtilization) at 50 percent, with scale-in allowed (lesson 5.4).
bash -n "$HERE/user-data.sh" || stop "user-data.sh has a syntax error (bash -n shows the line)."
grep -q '^dnf install -y java-25-amazon-corretto-headless' "$HERE/user-data.sh" \
  || stop "user-data.sh: EXERCISE 1 is not done: no dnf line that installs java-25-amazon-corretto-headless."
grep -q '^BUCKET=$(aws ssm get-parameter --name /kl/catalogue/artifact-bucket' "$HERE/user-data.sh" \
  || stop "user-data.sh: EXERCISE 1 is not done: BUCKET is not read from /kl/catalogue/artifact-bucket."
need launch-template.json '.MetadataOptions.HttpTokens == "required" and .MetadataOptions.HttpPutResponseHopLimit == 1' \
  "EXERCISE 2 is not done: the template does not require IMDSv2 with a hop limit of 1."
need cpu-target.json '.PredefinedMetricSpecification.PredefinedMetricType == "ASGAverageCPUUtilization" and (.TargetValue | type) == "number"' \
  "EXERCISE 4 is not done: no target tracking configuration for the group's average CPU."
if [ "$VPC_ID" = "None" ] || [ -z "$APP_SUBNETS" ] || [ "$TG_ARN" = "None" ] || [ "$APP_SG" = "None" ] || [ "$BUCKET" = "None" ]; then
  stop "the base is missing: deploy base-cdk first (in AWS Emulator, run ./base-emulator.sh)."
fi
[ -f "$JAR" ] || stop "$JAR is missing: build it with (cd ../shared/catalogue-service && mvn -q package)."
echo "app subnets $APP_SUBNETS; kl-app-sg $APP_SG; kl-catalogue-tg; JAR bucket $BUCKET"

say "1. Upload the JAR as kl-catalogue-$APP_VERSION.jar"
aws s3 cp "$JAR" "s3://$BUCKET/kl-catalogue-$APP_VERSION.jar" --only-show-errors
aws s3api head-object --bucket "$BUCKET" --key "kl-catalogue-$APP_VERSION.jar" --query ContentLength --output text \
  | awk -v k="s3://$BUCKET/kl-catalogue-$APP_VERSION.jar" '{ print k ": " $1 " bytes" }'

say "2. Launch template kl-catalogue-lt, version 1"
LT_ID=$(aws ec2 describe-launch-templates --filters Name=launch-template-name,Values=kl-catalogue-lt \
  --query 'LaunchTemplates[0].LaunchTemplateId' --output text)
if [ "$LT_ID" = "None" ]; then
  # The public parameter always names the newest AL2023 image; the template stores the literal ID it resolves to now,
  # so version 1 means the same image for as long as it exists.
  AMI_ID=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 \
    --query Parameter.Value --output text)
  sed "s/^APP_VERSION=.*/APP_VERSION=$APP_VERSION/" "$HERE/user-data.sh" > "$WORK/user-data-$APP_VERSION.sh"
  jq --arg ami "$AMI_ID" --arg sg "$APP_SG" --arg ud "$(base64 -w0 "$WORK/user-data-$APP_VERSION.sh")" --arg e "$EXPIRES" '
      .ImageId = $ami | .SecurityGroupIds = [$sg] | .UserData = $ud
      | .TagSpecifications |= map(.Tags += [{Key: "project", Value: "kiranaloop"}, {Key: "lab", Value: "m05"},
          {Key: "owner", Value: "purvam"}, {Key: "expires", Value: $e}])' "$HERE/launch-template.json" > "$WORK/lt-v1.json"
  LT_ID=$(aws ec2 create-launch-template --launch-template-name kl-catalogue-lt --version-description "kl-catalogue $APP_VERSION" \
    --launch-template-data "file://$WORK/lt-v1.json" --tag-specifications "ResourceType=launch-template,Tags=[$TAGS]" \
    --query LaunchTemplate.LaunchTemplateId --output text)
  echo "created $LT_ID with version 1"
else
  echo "reusing $LT_ID"
fi
aws ec2 describe-launch-template-versions --launch-template-name kl-catalogue-lt --versions 1 --output text --query \
  'LaunchTemplateVersions[0].[VersionDescription, LaunchTemplateData.ImageId, LaunchTemplateData.InstanceType, LaunchTemplateData.MetadataOptions.HttpTokens, LaunchTemplateData.IamInstanceProfile.Name, LaunchTemplateData.KeyName || `no key pair`]'
AMI_ID=$(aws ec2 describe-launch-template-versions --launch-template-name kl-catalogue-lt --versions 1 \
  --query 'LaunchTemplateVersions[0].LaunchTemplateData.ImageId' --output text)
aws ec2 describe-images --image-ids "$AMI_ID" --query 'Images[0].[Name, Architecture]' --output text

say "3. Auto Scaling group kl-catalogue-asg: two to four instances in two AZs behind kl-catalogue-tg"
# The grace period starts when an instance goes into service, which the launch hook delays until /health answers,
# so 120 seconds only has to cover the first two health checks of the load balancer.
GRACE=120
if [ "$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg \
    --query 'length(AutoScalingGroups)' --output text)" = "0" ]; then
  # EXERCISE 3: create the group kl-catalogue-asg with aws autoscaling create-auto-scaling-group:
  #   launch template kl-catalogue-lt pinned to Version=1 (never $Latest); minimum 2, maximum 4, desired 2;
  #   the subnets in $APP_SUBNETS (--vpc-zone-identifier takes the comma-separated list as it is);
  #   the target group $TG_ARN; ELB health checks with the grace period $GRACE; a default instance warmup of 60 s;
  #   one launch lifecycle hook (--lifecycle-hook-specification-list) named kl-launch-ready for the transition
  #   autoscaling:EC2_INSTANCE_LAUNCHING, heartbeat timeout 300 s, default result ABANDON;
  #   and the tags Name=kl-catalogue, project=kiranaloop, lab=m05, owner=purvam and expires=$EXPIRES, each with
  #   PropagateAtLaunch=true so that the instances carry them too.
  # Without the hook an instance goes into service before Java is even installed; without ELB health checks the
  # group never replaces an instance whose service has died.
  if [ "$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg \
      --query 'length(AutoScalingGroups)' --output text)" = "0" ]; then
    stop "EXERCISE 3 is not done: there is no Auto Scaling group kl-catalogue-asg."
  fi
  aws autoscaling enable-metrics-collection --auto-scaling-group-name kl-catalogue-asg --granularity 1Minute
  echo "created kl-catalogue-asg (health check grace period $GRACE s)"
else
  echo "reusing kl-catalogue-asg"
fi
aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg --output text --query \
  'AutoScalingGroups[0].[join(`-`, [to_string(MinSize), to_string(MaxSize)]), DesiredCapacity, HealthCheckType, HealthCheckGracePeriod, LaunchTemplate.Version, join(`,`, sort(AvailabilityZones))]' \
  | awk -F'\t' '{ print "size " $1 ", desired " $2 ", health checks " $3 " (grace " $4 " s), template version " $5 ", AZs " $6 }'
aws autoscaling describe-lifecycle-hooks --auto-scaling-group-name kl-catalogue-asg --output text \
  --query 'LifecycleHooks[].[LifecycleHookName, LifecycleTransition, HeartbeatTimeout, DefaultResult]'

say "4. Target tracking policy kl-cpu-50 from cpu-target.json"
aws autoscaling put-scaling-policy --auto-scaling-group-name kl-catalogue-asg --policy-name kl-cpu-50 \
  --policy-type TargetTrackingScaling --target-tracking-configuration "file://$HERE/cpu-target.json" >/dev/null
aws cloudwatch describe-alarms --alarm-name-prefix TargetTracking-kl-catalogue-asg- --output json | jq -r '.MetricAlarms[]
  | "\(.AlarmName | sub("-[0-9a-f]{8}-[0-9a-f-]{27}$"; "-<id>")): \(.MetricName) \(if .ComparisonOperator == "GreaterThanThreshold" then ">" else "<" end) \(.Threshold) for \(.EvaluationPeriods) x \(.Period) s"'

if [ "$ON_EMULATOR" = "1" ]; then
  echo "Next in AWS Emulator: ./emulator-hooks.sh plays the instances' part of the boot, then ./lab-status.sh."
else
  echo "Next: the instances boot (about three minutes). Wait for two healthy targets, then look:"
  echo "  aws elbv2 wait target-in-service --target-group-arn $TG_ARN && ./lab-status.sh"
fi
