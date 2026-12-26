#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# restore-db.sh (starter): restores the manual snapshot kl-reporting-before-offer into a NEW instance,
# kl-reporting-restored, and waits until it is available. One EXERCISE gap: the restore command itself.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=../lab-env.sh
. "$LAB/lab-env.sh"
STATUS=$(aws rds describe-db-instances --db-instance-identifier "$RESTORED" --query 'DBInstances[0].DBInstanceStatus' --output text 2> /dev/null || echo none)
if [ "$STATUS" != "none" ]; then
  echo "$RESTORED: already exists ($STATUS)"
else
  # EXERCISE 5: write the aws rds restore-db-instance-from-db-snapshot command that restores "$SNAPSHOT" into
  #   "$RESTORED". A restore copies the data, not the settings (lesson 7.1), so name every setting that matters:
  #   the class db.t4g.micro and gp3 storage; the subnet group "$SUBNET_GROUP" and only the security group "$DB_SG";
  #   the AZ "$REGION"a, Single-AZ and not publicly accessible; automated backups off (0) and Extended Support off
  #   (open-source-rds-extended-support-disabled); no deletion protection; copy tags to snapshots; and the lab tags
  #   ($TAGS_CLI, unquoted on purpose). verify.sh checks these settings. Then delete the two lines below.
  echo "restore-db.sh: EXERCISE 5 is not done: write the restore-db-instance-from-db-snapshot command first." >&2
  exit 1
fi
aws rds wait db-instance-available --db-instance-identifier "$RESTORED"
aws rds describe-db-instances --db-instance-identifier "$RESTORED" --query 'DBInstances[0].{Status:DBInstanceStatus,Class:DBInstanceClass,AZ:AvailabilityZone,MultiAZ:MultiAZ,Public:PubliclyAccessible,SubnetGroup:DBSubnetGroup.DBSubnetGroupName,SecurityGroup:VpcSecurityGroups[0].VpcSecurityGroupId,ParameterGroup:DBParameterGroups[0].DBParameterGroupName,Backups:BackupRetentionPeriod,ExtendedSupport:EngineLifecycleSupport,DeletionProtection:DeletionProtection,Database:DBName}' --output yaml
