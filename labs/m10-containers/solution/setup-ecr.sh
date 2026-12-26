#!/usr/bin/env bash
# setup-ecr.sh: creates the private repository kl-catalogue with the settings lesson 10.3 recommends, then its
# lifecycle policy:
#   1. immutable tags (a tag such as 1.6.0 always means one image), basic scanning on push, AES-256 encryption
#      (a KMS key could only be chosen now, at creation) and the lab's tags;
#   2. the rules in lifecycle-policy.json, previewed first and then applied.
# It checks lifecycle-policy.json (EXERCISE 3) before it creates anything. Safe to run twice: it keeps the
# repository and replaces the policy.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=SCRIPTDIR/../lab-env.sh
. "$LAB/lab-env.sh"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
POLICY="$HERE/lifecycle-policy.json"
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP: %s\n' "$*" >&2; exit 1; }
q() { aws "$@" --output text; }

say "0. Check lifecycle-policy.json"
jq -e . "$POLICY" >/dev/null || stop "lifecycle-policy.json is not valid JSON (jq . shows where)."
jq -e '[.rules[] | select(.selection.tagStatus == "untagged" and .selection.countType == "sinceImagePushed"
    and .action.type == "expire")] | length > 0' "$POLICY" >/dev/null \
  || stop "lifecycle-policy.json: EXERCISE 3 is not done: no rule that expires untagged images some days after their push."
jq -e '[.rules[] | select(.selection.tagStatus == "tagged" and .selection.countType == "imageCountMoreThan"
    and (.selection.countNumber >= 10) and .action.type == "expire")] | length > 0' "$POLICY" >/dev/null \
  || stop "lifecycle-policy.json: EXERCISE 3 is not done: no rule that keeps a number of tagged release images (at least 10)."
jq -r '.rules | sort_by(.rulePriority)[] | "rule \(.rulePriority): \(.description)"' "$POLICY"

say "1. The repository kl-catalogue"
if [ "$REPO_URI" = "None" ]; then
  aws ecr create-repository --repository-name kl-catalogue \
    --image-tag-mutability IMMUTABLE \
    --image-scanning-configuration scanOnPush=true \
    --encryption-configuration encryptionType=AES256 \
    --tags Key=project,Value=kiranaloop Key=lab,Value=m10 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES" >/dev/null
  echo "created kl-catalogue"
else
  echo "reusing kl-catalogue"
fi
read -r NAME MUTABILITY SCAN ENCRYPTION <<<"$(q ecr describe-repositories --repository-names kl-catalogue \
  --query 'repositories[0].[repositoryName, imageTagMutability, imageScanningConfiguration.scanOnPush, encryptionConfiguration.encryptionType]')"
echo "$NAME: tags $MUTABILITY, scan on push $SCAN, encryption $ENCRYPTION"
if [ "$MUTABILITY" != "IMMUTABLE" ] || [ "$SCAN" != "True" ]; then
  stop "EXERCISE 2 is not done: kl-catalogue needs immutable tags and scan on push. Fix the create-repository command, delete the repository (aws ecr delete-repository --repository-name kl-catalogue --force) and run this script again."
fi
echo "registry: $REGISTRY (repository URI $REGISTRY/kl-catalogue)"

say "2. Preview the lifecycle policy, then apply it"
q ecr start-lifecycle-policy-preview --repository-name kl-catalogue --lifecycle-policy-text "file://$POLICY" --query status
STATUS=IN_PROGRESS
for _ in $(seq 1 30); do
  STATUS=$(q ecr get-lifecycle-policy-preview --repository-name kl-catalogue --query status)
  if [ "$STATUS" != "IN_PROGRESS" ]; then break; fi
  sleep 2
done
q ecr get-lifecycle-policy-preview --repository-name kl-catalogue \
  --query '[status, summary.expiringImageTotalCount]' | awk '{ print "preview " $1 ": " ($2 == "None" ? 0 : $2) " image(s) would expire now" }'
aws ecr put-lifecycle-policy --repository-name kl-catalogue --lifecycle-policy-text "file://$POLICY" >/dev/null
q ecr get-lifecycle-policy --repository-name kl-catalogue --query lifecyclePolicyText \
  | jq -r '.rules | sort_by(.rulePriority)[] | "applied rule \(.rulePriority): \(.selection.tagStatus), \(.selection.countType) \(.selection.countNumber)\(if .selection.countUnit then " " + .selection.countUnit else "" end) -> \(.action.type)"'
