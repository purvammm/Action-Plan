#!/usr/bin/env bash
# enable-region.sh: opts the account in to Hyderabad (ap-south-2) and waits until AWS has finished.
#
# ap-south-2 is an opt-in Region: until you enable it, nothing can be created there. Enabling is free, but AWS
# first prepares your account in the Region (for example it copies your IAM users, roles and policies there),
# which takes a few minutes for most accounts and sometimes several hours. Run this at the start of the
# session, or the day before, and do the AWS Emulator rehearsal while you wait.
#   WAIT_MINUTES=30 ./enable-region.sh   how long to wait before giving up (default 20; run it again later)
# Safe to run again: an enabled Region is left as it is.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
DR_REGION="${DR_REGION:-ap-south-2}"
WAIT_MINUTES="${WAIT_MINUTES:-20}"
status() { aws account get-region-opt-status --region "$REGION" --region-name "$DR_REGION" --query RegionOptStatus --output text; }

S=$(status)
echo "$DR_REGION is $S"
case "$S" in
  ENABLED|ENABLED_BY_DEFAULT) echo "Nothing to do: you can create resources in $DR_REGION."; exit 0 ;;
  DISABLING) echo "A disable request is still running; wait until it ends, then run this again." >&2; exit 1 ;;
  DISABLED) aws account enable-region --region "$REGION" --region-name "$DR_REGION"
            echo "requested at $(TZ=Asia/Kolkata date '+%H:%M:%S IST'): AWS is preparing $DR_REGION for this account" ;;
esac
deadline=$(( $(date +%s) + WAIT_MINUTES * 60 ))
while S=$(status); [ "$S" != "ENABLED" ]; do
  if [ "$(date +%s)" -ge "$deadline" ]; then
    echo "$DR_REGION is still $S after $WAIT_MINUTES minutes. That is normal for some accounts: rehearse in AWS Emulator and run this again later." >&2
    exit 1
  fi
  echo "$(TZ=Asia/Kolkata date '+%H:%M:%S') $S"
  sleep 20
done
echo "$(TZ=Asia/Kolkata date '+%H:%M:%S') $DR_REGION is ENABLED"
aws ec2 describe-regions --region "$REGION" --all-regions --region-names "$DR_REGION" \
  --query 'Regions[0].[RegionName,OptInStatus]' --output text
