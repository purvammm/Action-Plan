# shellcheck shell=bash disable=SC2034  # the variables are used by the scripts that source this file
# lab-env.sh: source it (source ./lab-env.sh) to find this lab's resources by name and set, in your shell:
#   ACCOUNT, ON_EMULATOR      the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   PRIMARY_REGION, DR_REGION ap-south-1 (Mumbai) and ap-south-2 (Hyderabad, opt-in)
#   BUCKET, REPLICA           kl-storefront-<suffix> in Mumbai and kl-storefront-dr-<suffix> in Hyderabad
#                             ("None" until base.sh and replicate-storefront.sh have created them)
#   SUFFIX                    the <suffix> of the storefront bucket (KL_SUFFIX if you set it, else from the bucket)
#   DIST_ID, DOMAIN, DIST_ARN the distribution with the comment "kl-storefront (lab m13)"
#   OAC_ID                    the origin access control kl-storefront-oac
#   TABLE                     kl-orders
#   REPL_ROLE                 kl-s3-replication-role, the role S3 assumes to replicate the storefront bucket
#   DRILL_DIR                 where the drill keeps its evidence: probe log, failure snapshot, results
#                             (default ~/aws-course/m13-drill; it survives cleanup.sh on purpose)
#   EXPIRES, TAGS, TAGSET     the expires date for new resources; the four lab tags as an array of CLI
#                             shorthand (TAGS) and as an S3 tag set (TAGSET)
# It only reads, apart from creating DRILL_DIR. Every script of the lab sources it.
LAB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PRIMARY_REGION="${AWS_REGION:-ap-south-1}"
DR_REGION="${DR_REGION:-ap-south-2}"
LAB_COMMENT='kl-storefront (lab m13)'
TABLE=kl-orders
REPL_ROLE=kl-s3-replication-role
DRILL_DIR="${DRILL_DIR:-$HOME/aws-course/m13-drill}"
mkdir -p "$DRILL_DIR/work"
# AWS Emulator (and some company proxies) use their own certificate authority: let curl trust the CLI's bundle.
if [ -n "${AWS_CA_BUNDLE:-}" ]; then export CURL_CA_BUNDLE="$AWS_CA_BUNDLE"; fi
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"
# shellcheck disable=SC2054  # each element is one tag in CLI shorthand, so the commas belong inside it
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m13 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES")
TAGSET="TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m13},{Key=owner,Value=purvam},{Key=expires,Value=$EXPIRES}]"

if [ -n "${KL_SUFFIX:-}" ]; then
  SUFFIX="$KL_SUFFIX"
  BUCKET=None
  if aws s3api head-bucket --bucket "kl-storefront-$SUFFIX" > /dev/null 2>&1; then BUCKET="kl-storefront-$SUFFIX"; fi
else
  BUCKET=$(aws s3api list-buckets --output text --query \
    "Buckets[?starts_with(Name, 'kl-storefront-') && !starts_with(Name, 'kl-storefront-dr-')].Name | [0]")
  SUFFIX=None
  if [ "$BUCKET" != "None" ]; then SUFFIX="${BUCKET#kl-storefront-}"; fi
fi
REPLICA=None
if [ "$SUFFIX" != "None" ] && aws s3api head-bucket --bucket "kl-storefront-dr-$SUFFIX" --region "$DR_REGION" > /dev/null 2>&1; then
  REPLICA="kl-storefront-dr-$SUFFIX"
fi
read -r DIST_ID DOMAIN DIST_ARN <<<"$(aws cloudfront list-distributions --output text \
  --query "DistributionList.Items[?Comment=='$LAB_COMMENT'] | [0].[Id,DomainName,ARN]")"
DIST_ID="${DIST_ID:-None}"; DOMAIN="${DOMAIN:-None}"; DIST_ARN="${DIST_ARN:-None}"
OAC_ID=$(aws cloudfront list-origin-access-controls --output text \
  --query "OriginAccessControlList.Items[?Name=='kl-storefront-oac'].Id | [0]")
OAC_ID="${OAC_ID:-None}"
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  printf 'account      %s%s\nstorefront   %s (Mumbai)  replica %s (Hyderabad)\ndistribution %s  https://%s/\ndrill files  %s\n' \
    "$ACCOUNT" "$([ "$ON_EMULATOR" = 1 ] && echo ' (AWS Emulator)')" "$BUCKET" "$REPLICA" "$DIST_ID" "$DOMAIN" "$DRILL_DIR"
fi
