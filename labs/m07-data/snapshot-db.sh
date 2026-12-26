#!/usr/bin/env bash
# snapshot-db.sh: takes the manual snapshot kl-reporting-before-offer of kl-reporting and waits until it is
# available. A manual snapshot stays until you delete it, also after the instance is gone (lesson 7.1), which is
# why cleanup.sh deletes it on purpose. The four lab tags are set on the snapshot itself.
# Safe to run twice: an existing snapshot is reported, not replaced.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
if aws rds describe-db-snapshots --db-snapshot-identifier "$SNAPSHOT" > /dev/null 2>&1; then
  echo "snapshot $SNAPSHOT: already exists"
else
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws rds create-db-snapshot --db-instance-identifier "$DB" --db-snapshot-identifier "$SNAPSHOT" --tags $TAGS_CLI \
    --query 'DBSnapshot.[DBSnapshotIdentifier,SnapshotType,Status]' --output text
fi
aws rds wait db-snapshot-available --db-snapshot-identifier "$SNAPSHOT"
aws rds describe-db-snapshots --db-snapshot-identifier "$SNAPSHOT" \
  --query 'DBSnapshots[0].{Snapshot:DBSnapshotIdentifier,Of:DBInstanceIdentifier,Type:SnapshotType,Status:Status,Engine:EngineVersion,GiB:AllocatedStorage,Encrypted:Encrypted}' --output yaml
