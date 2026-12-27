#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR disable=SC2016  # jq and JMESPath expressions in single quotes are literal on purpose
# replicate-storefront.sh (starter): replicates the storefront bucket from Mumbai (ap-south-1) to Hyderabad (ap-south-2).
#   1. the replica bucket kl-storefront-dr-<suffix> in ap-south-2, private (Block Public Access) and tagged;
#   2. versioning on both buckets: S3 Replication needs it on the source and on the destination;
#   3. the role kl-s3-replication-role, which S3 assumes to read the source and write the replicas
#      (replication-role-policy.json, the minimum permissions from the S3 User Guide);
#   4. the replication rule in replication.json: every object, to the replica, delete markers not replicated;
#   5. writes the site files again, because live replication copies only objects written after the rule
#      exists, and waits until the replica holds the same version of each file.
# S3 asks you to wait up to 15 minutes after you first enable versioning on a bucket before you write objects to
# it. In your account the script waits for the rest of those 15 minutes before step 5; use the time to run
# add-origin-group.sh and add-table-replica.sh in a second terminal. SKIP_VERSIONING_WAIT=1 skips the wait.
# Safe to run again.
# Two EXERCISE gaps: 1 below (versioning) and 2 in replication.json (the destination). The script stops at each
# one before it changes anything that depends on it.
# EXERCISE 2: replication.json has a rule with no destination. Add "Destination" with the replica bucket's ARN,
#   written arn:aws:s3:::REPLICA_BUCKET (the script puts the real name in), and the storage class STANDARD.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"            # solution/ or starter/: the JSON files sit next to this script
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
W="$DRILL_DIR/work"
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP  %s\n' "$*" >&2; exit 1; }
need() { jq -e "$2" "$HERE/$1" > /dev/null || stop "$1: $3"; }
versioning() { aws s3api get-bucket-versioning --region "$2" --bucket "$1" --query Status --output text; }

say "0. Check the files, the Region and the base"
need replication.json '.Rules[0].Destination.Bucket == "arn:aws:s3:::REPLICA_BUCKET"' \
  "EXERCISE 2 is not done: the rule has no Destination with the bucket arn:aws:s3:::REPLICA_BUCKET."
[ "$BUCKET" != "None" ] || stop "the storefront bucket is missing: run ./base.sh first."
OPT=$(aws account get-region-opt-status --region-name "$DR_REGION" --query RegionOptStatus --output text)
[ "$OPT" = "ENABLED" ] || stop "$DR_REGION is $OPT: run ./enable-region.sh and wait until it reports ENABLED."
REPLICA="kl-storefront-dr-$SUFFIX"
echo "source $BUCKET ($PRIMARY_REGION), replica $REPLICA ($DR_REGION)"

say "1. Replica bucket in $DR_REGION"
if aws s3api head-bucket --region "$DR_REGION" --bucket "$REPLICA" > /dev/null 2>&1; then
  echo "reusing $REPLICA"
else
  aws s3api create-bucket --region "$DR_REGION" --bucket "$REPLICA" \
    --create-bucket-configuration LocationConstraint="$DR_REGION" > /dev/null
  aws s3api put-public-access-block --region "$DR_REGION" --bucket "$REPLICA" \
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-tagging --region "$DR_REGION" --bucket "$REPLICA" --tagging "$TAGSET"
  echo "created $REPLICA (Block Public Access on)"
fi
echo "location: $(aws s3api get-bucket-location --region "$DR_REGION" --bucket "$REPLICA" --query LocationConstraint --output text)"

say "2. Versioning on both buckets"
FIRST=0
if [ "$(versioning "$BUCKET" "$PRIMARY_REGION")" != "Enabled" ] || [ "$(versioning "$REPLICA" "$DR_REGION")" != "Enabled" ]; then FIRST=1; fi
# EXERCISE 1: turn versioning on for both buckets with two put-bucket-versioning commands: $BUCKET in this
#   Region and $REPLICA in $DR_REGION (add --region "$DR_REGION"). Replication refuses a rule without it.
if [ "$(versioning "$BUCKET" "$PRIMARY_REGION")" != "Enabled" ] || [ "$(versioning "$REPLICA" "$DR_REGION")" != "Enabled" ]; then
  stop "EXERCISE 1 is not done: versioning must be Enabled on $BUCKET and on $REPLICA."
fi
if [ "$FIRST" = "1" ]; then date +%s > "$DRILL_DIR/versioning-enabled-at"; fi
echo "$BUCKET: $(versioning "$BUCKET" "$PRIMARY_REGION"); $REPLICA: $(versioning "$REPLICA" "$DR_REGION")"

say "3. Role $REPL_ROLE"
if ! aws iam get-role --role-name "$REPL_ROLE" > /dev/null 2>&1; then
  aws iam create-role --role-name "$REPL_ROLE" --tags "${TAGS[@]}" --description "S3 Replication of the KiranaLoop storefront" \
    --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"s3.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > /dev/null
  echo "created $REPL_ROLE (trusted by s3.amazonaws.com)"
  if [ "$ON_EMULATOR" = "0" ]; then sleep 10; fi   # a new role takes a few seconds to reach every Region
fi
sed -e "s|SOURCE_BUCKET|$BUCKET|g" -e "s|REPLICA_BUCKET|$REPLICA|g" "$HERE/replication-role-policy.json" > "$W/replication-role-policy.json"
aws iam put-role-policy --role-name "$REPL_ROLE" --policy-name kl-storefront-replication \
  --policy-document "file://$W/replication-role-policy.json"
ROLE_ARN=$(aws iam get-role --role-name "$REPL_ROLE" --query Role.Arn --output text)
jq -r '.Statement[] | "\(.Sid): \(.Action | join(", "))"' "$W/replication-role-policy.json"

say "4. Replication rule"
sed -e "s|ROLE_ARN|$ROLE_ARN|g" -e "s|REPLICA_BUCKET|$REPLICA|g" "$HERE/replication.json" > "$W/replication.json"
aws s3api put-bucket-replication --bucket "$BUCKET" --replication-configuration "file://$W/replication.json"
aws s3api get-bucket-replication --bucket "$BUCKET" --output text --query \
  'ReplicationConfiguration.Rules[0].[ID, Status, Destination.Bucket, DeleteMarkerReplication.Status, Destination.ReplicationTime.Status || `RTC off`]'

say "5. Write the site again, so that live replication copies it"
if [ -f "$DRILL_DIR/versioning-enabled-at" ] && [ "$ON_EMULATOR" = "0" ] && [ "${SKIP_VERSIONING_WAIT:-0}" != "1" ]; then
  left=$(( $(cat "$DRILL_DIR/versioning-enabled-at") + 900 - $(date +%s) ))
  if [ "$left" -gt 0 ]; then
    echo "Versioning was enabled less than 15 minutes ago: waiting $(( (left + 59) / 60 )) minute(s), until $(TZ=Asia/Kolkata date -d "@$(( $(date +%s) + left ))" '+%H:%M IST')."
    echo "Meanwhile, in a second terminal: solution/add-origin-group.sh, then solution/add-table-replica.sh (or your starter versions)."
    while [ "$left" -gt 0 ]; do
      sleep $(( left < 60 ? left : 60 ))
      left=$(( left - 60 ))
      if [ "$left" -gt 0 ]; then echo "  $(( (left + 59) / 60 )) minute(s) to go"; fi
    done
  fi
fi
aws s3 cp "$LAB/site/index.html" "s3://$BUCKET/index.html" --content-type text/html --cache-control max-age=300 --only-show-errors
aws s3 cp "$LAB/site/catalogue.json" "s3://$BUCKET/catalogue.json" --content-type application/json --cache-control max-age=300 --only-show-errors
printf '{"seq": 0, "writtenAt": "%s"}\n' "$(TZ=Asia/Kolkata date +%FT%T%:z)" > "$W/heartbeat.json"
aws s3api put-object --bucket "$BUCKET" --key drill/heartbeat.json --body "$W/heartbeat.json" --content-type application/json > /dev/null
started=$(date +%s)
for key in index.html catalogue.json drill/heartbeat.json; do
  want=$(aws s3api head-object --bucket "$BUCKET" --key "$key" --query VersionId --output text)
  while true; do
    got=$(aws s3api head-object --region "$DR_REGION" --bucket "$REPLICA" --key "$key" --query VersionId --output text 2> /dev/null || echo none)
    if [ "$got" = "$want" ]; then break; fi
    if [ $(( $(date +%s) - started )) -gt 900 ]; then stop "$key has not reached $REPLICA in 15 minutes: read 'Replication does not copy' in the lab's failures."; fi
    sleep 5
  done
  printf '%-22s source %-9s replica %-7s same version %s\n' "$key" \
    "$(aws s3api head-object --bucket "$BUCKET" --key "$key" --query ReplicationStatus --output text)" \
    "$(aws s3api head-object --region "$DR_REGION" --bucket "$REPLICA" --key "$key" --query ReplicationStatus --output text)" "$want"
done
echo "Replicated in $(( $(date +%s) - started )) s. New and changed objects now follow to $DR_REGION by themselves."
