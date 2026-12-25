#!/usr/bin/env bash
# emulator-hooks.sh (AWS Emulator only): plays the instances' part of a boot. In AWS each instance's user data
# installs Java with dnf, copies the JAR from S3, starts the service and, once /health answers, completes the launch
# lifecycle hook kl-launch-ready with CONTINUE. Nothing really boots in the emulator, so for every instance of
# kl-catalogue-asg that waits in Pending:Wait this script reports what its user data would report:
#   CONTINUE   when the route table of the instance's subnet sends S3 traffic to a gateway endpoint;
#   ABANDON    when it does not, because dnf and the JAR download would time out (no NAT gateway in kl-vpc).
#   --quiet    print nothing (roll-out.sh uses it while it follows an instance refresh in the emulator)
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
if [ "$(aws sts get-caller-identity --query Account --output text)" != "000000000000" ]; then
  echo "emulator-hooks.sh is only for AWS Emulator. In your account the user data completes kl-launch-ready." >&2
  exit 1
fi
QUIET=0
if [ "${1:-}" = "--quiet" ]; then QUIET=1; fi
say() { if [ "$QUIET" = 0 ]; then echo "$*"; fi; }
count=0
for ID in $(aws autoscaling describe-auto-scaling-instances --output text --query \
    "AutoScalingInstances[?AutoScalingGroupName=='kl-catalogue-asg' && LifecycleState=='Pending:Wait'].InstanceId"); do
  SUBNET=$(aws ec2 describe-instances --instance-ids "$ID" --query 'Reservations[0].Instances[0].SubnetId' --output text)
  S3_ROUTES=$(aws ec2 describe-route-tables --filters "Name=association.subnet-id,Values=$SUBNET" --output text \
    --query "length(RouteTables[0].Routes[?DestinationPrefixListId != null && starts_with(GatewayId, 'vpce-')])")
  if [ "$S3_ROUTES" != "0" ]; then RESULT=CONTINUE; else RESULT=ABANDON; fi
  aws autoscaling complete-lifecycle-action --auto-scaling-group-name kl-catalogue-asg --lifecycle-hook-name kl-launch-ready \
    --lifecycle-action-result "$RESULT" --instance-id "$ID"
  count=$((count + 1))
  if [ "$RESULT" = CONTINUE ]; then
    say "$ID: kl-launch-ready completed with CONTINUE (in AWS its user data does this once /health answers)"
  else
    say "$ID: kl-launch-ready completed with ABANDON: $SUBNET has no route to the S3 gateway endpoint, so in AWS dnf would time out and the user data would give up"
  fi
done
if [ "$count" = 0 ]; then say "no instance of kl-catalogue-asg is waiting in Pending:Wait"; fi
if [ "$QUIET" = 0 ] && [ "$count" -gt 0 ]; then sleep 3; fi   # let the group move them on
exit 0
