#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# restore-db.sh (solution): restores the manual snapshot kl-reporting-before-offer into a NEW instance,
# kl-reporting-restored, and waits until it is available. A restore copies the data, not the settings (lesson 7.1):
# without these options RDS would attach the VPC's default security group, make the copy public if its VPC had an
# internet gateway and, from the CLI, enrol it in Extended Support. So the command names every setting that
# matters, and then prints them.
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
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws rds restore-db-instance-from-db-snapshot --db-snapshot-identifier "$SNAPSHOT" \
    --db-instance-identifier "$RESTORED" --db-instance-class db.t4g.micro --storage-type gp3 \
    --db-subnet-group-name "$SUBNET_GROUP" --vpc-security-group-ids "$DB_SG" \
    --availability-zone "$REGION"a --no-multi-az --no-publicly-accessible \
    --backup-retention-period 0 \
    --engine-lifecycle-support open-source-rds-extended-support-disabled \
    --no-deletion-protection --copy-tags-to-snapshot \
    --tags $TAGS_CLI \
    --query 'DBInstance.[DBInstanceIdentifier,DBInstanceStatus]' --output text
  echo "$RESTORED: restoring; in your account this takes about 5 to 15 minutes, billed by the hour like the source"
fi
aws rds wait db-instance-available --db-instance-identifier "$RESTORED"
aws rds describe-db-instances --db-instance-identifier "$RESTORED" --query 'DBInstances[0].{Status:DBInstanceStatus,Class:DBInstanceClass,AZ:AvailabilityZone,MultiAZ:MultiAZ,Public:PubliclyAccessible,SubnetGroup:DBSubnetGroup.DBSubnetGroupName,SecurityGroup:VpcSecurityGroups[0].VpcSecurityGroupId,ParameterGroup:DBParameterGroups[0].DBParameterGroupName,Backups:BackupRetentionPeriod,ExtendedSupport:EngineLifecycleSupport,DeletionProtection:DeletionProtection,Database:DBName}' --output yaml
