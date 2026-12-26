#!/usr/bin/env bash
# create-db.sh: creates the reporting database kl-reporting (RDS for PostgreSQL 17) for the Module 7 lab.
#   1. the secret kl/reporting/admin: user kl_admin and a generated 32-character password (never printed)
#   2. the DB instance kl-reporting: db.t4g.micro, 20 GiB gp3, encrypted, Single-AZ in ap-south-1a (the AZ of
#      kl-db-tunnel, so tunnel traffic stays in one AZ), in kl-db-subnets behind kl-db-sg, not publicly
#      accessible, database klreports, automated backups off (this copy lives for half an hour; the lab tests a
#      manual snapshot), Extended Support off, no deletion protection (cleanup.sh must be able to delete it), and the
#      four lab tags, copied to every snapshot
# It returns as soon as RDS accepts the request; creation takes about 5 to 10 minutes in your account. WAIT=1 waits
# until the instance is available. Safe to run twice: it leaves an existing secret and instance alone.
# Billed by the hour from now on: run cleanup.sh when you finish.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
if [ "$DB_SG" = "None" ] || [ "$SUBNET_GROUP" = "None" ]; then
  echo "The base is missing (no kl-db-sg or kl-db-subnets): deploy base-cdk first (base-emulator.sh on AWS Emulator)." >&2
  exit 1
fi

# 1. The master password lives only in Secrets Manager
if aws secretsmanager describe-secret --secret-id "$SECRET" > /dev/null 2>&1; then
  echo "secret $SECRET: already exists"
else
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws secretsmanager create-secret --name "$SECRET" --description "kl-reporting master user (Module 7 lab)" \
    --secret-string "$(aws secretsmanager get-random-password --password-length 32 --exclude-punctuation \
      --query RandomPassword --output text | jq -Rc '{username: "kl_admin", password: .}')" \
    --tags $TAGS_CLI > /dev/null
  echo "secret $SECRET: created (user kl_admin, a generated password)"
fi

# 2. The instance
STATUS=$(aws rds describe-db-instances --db-instance-identifier "$DB" --query 'DBInstances[0].DBInstanceStatus' --output text 2>/dev/null || echo none)
if [ "$STATUS" != "none" ]; then
  echo "$DB: already exists ($STATUS)"
else
  PW=$(aws secretsmanager get-secret-value --secret-id "$SECRET" --query SecretString --output text | jq -r .password)
  # shellcheck disable=SC2086  # TAGS_CLI holds four Key=...,Value=... words
  aws rds create-db-instance --db-instance-identifier "$DB" \
    --engine postgres --engine-version 17 --db-instance-class db.t4g.micro \
    --storage-type gp3 --allocated-storage 20 --storage-encrypted \
    --db-subnet-group-name "$SUBNET_GROUP" --vpc-security-group-ids "$DB_SG" \
    --availability-zone "$REGION"a --no-multi-az --no-publicly-accessible \
    --db-name klreports --master-username kl_admin --master-user-password "$PW" \
    --backup-retention-period 0 \
    --engine-lifecycle-support open-source-rds-extended-support-disabled \
    --no-deletion-protection --copy-tags-to-snapshot \
    --tags $TAGS_CLI \
    --query 'DBInstance.[DBInstanceIdentifier,DBInstanceStatus,DBInstanceClass]' --output text
  unset PW
  echo "$DB: creating; in your account this takes about 5 to 10 minutes and is billed by the hour from now on"
fi
if [ "${WAIT:-0}" = "1" ]; then
  aws rds wait db-instance-available --db-instance-identifier "$DB"
  aws rds describe-db-instances --db-instance-identifier "$DB" --query 'DBInstances[0].{Status:DBInstanceStatus,Engine:EngineVersion,Class:DBInstanceClass,Storage:StorageType,GiB:AllocatedStorage,Encrypted:StorageEncrypted,AZ:AvailabilityZone,MultiAZ:MultiAZ,Public:PubliclyAccessible,SubnetGroup:DBSubnetGroup.DBSubnetGroupName,SecurityGroup:VpcSecurityGroups[0].VpcSecurityGroupId,Backups:BackupRetentionPeriod,ExtendedSupport:EngineLifecycleSupport,DeletionProtection:DeletionProtection}' --output yaml
fi
