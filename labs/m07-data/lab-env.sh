# shellcheck shell=bash
# lab-env.sh: source it (source ./lab-env.sh) to set the names this lab uses in your shell:
#   ACCOUNT, ON_EMULATOR     the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   TABLE                    kl-orders, the single table
#   DB, RESTORED, SNAPSHOT   kl-reporting, its restored copy kl-reporting-restored, the manual snapshot
#                            kl-reporting-before-offer
#   SECRET                   kl/reporting/admin, the master user and password of kl-reporting
#   DB_SG, SUBNET_GROUP      kl-db-sg and kl-db-subnets from the base (base-cdk, or base-emulator.sh); "None" if
#                            the base is not there yet
#   TUNNEL_ID                the instance kl-db-tunnel (your account only; "None" on AWS Emulator)
#   EXPIRES, TAGS_CLI        the expires date for new resources and the four lab tags in AWS CLI shorthand
#   WORK                     the lab's scratch folder (labs/m07-data/work) for tunnel logs
# Apart from creating WORK, it only reads. The other scripts of the lab source it too.
LAB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAB_REGION="${AWS_REGION:-ap-south-1}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
TABLE=kl-orders
DB=kl-reporting
RESTORED=kl-reporting-restored
SNAPSHOT=kl-reporting-before-offer
SECRET=kl/reporting/admin
SUBNET_GROUP=kl-db-subnets
STACK=KlDataBase
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"
TAGS_CLI="Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=$EXPIRES"
DB_SG=$(aws ec2 describe-security-groups --region "$LAB_REGION" \
  --filters Name=group-name,Values=kl-db-sg Name=tag:lab,Values=m07 \
  --query 'SecurityGroups[0].GroupId' --output text 2>/dev/null || echo None)
if [ -z "$DB_SG" ]; then DB_SG=None; fi
if ! aws rds describe-db-subnet-groups --region "$LAB_REGION" --db-subnet-group-name "$SUBNET_GROUP" > /dev/null 2>&1; then
  SUBNET_GROUP=None
fi
TUNNEL_ID=None
if [ "$ON_EMULATOR" = "0" ]; then
  TUNNEL_ID=$(aws ec2 describe-instances --region "$LAB_REGION" \
    --filters Name=tag:Name,Values=kl-db-tunnel Name=instance-state-name,Values=running \
    --query 'Reservations[0].Instances[0].InstanceId' --output text 2>/dev/null || echo None)
  if [ -z "$TUNNEL_ID" ]; then TUNNEL_ID=None; fi
fi
WORK="$LAB_DIR/work"
mkdir -p "$WORK"
# shellcheck disable=SC2034  # these are used by the scripts that source this file
export TABLE DB RESTORED SNAPSHOT SECRET SUBNET_GROUP STACK EXPIRES TAGS_CLI DB_SG TUNNEL_ID WORK ACCOUNT ON_EMULATOR
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  _kl_where=""
  if [ "$ON_EMULATOR" = "1" ]; then _kl_where=" (AWS Emulator)"; fi
  printf 'account %s%s, Region %s, table %s, databases %s and %s, base: %s and %s\n' "$ACCOUNT" "$_kl_where" \
    "$LAB_REGION" "$TABLE" "$DB" "$RESTORED" "$( [ "$DB_SG" = None ] && echo 'no kl-db-sg' || echo "kl-db-sg $DB_SG")" \
    "$( [ "$SUBNET_GROUP" = None ] && echo 'no kl-db-subnets' || echo kl-db-subnets)"
  unset _kl_where
fi
