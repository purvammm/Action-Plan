#!/usr/bin/env bash
# setup-ecr.sh: creates the private repository kl-catalogue with the settings lesson 10.3 recommends, then its
# lifecycle policy:
#   1. immutable tags (a tag such as 1.6.0 always means one image), basic scanning on push, AES-256 encryption
#      (a KMS key could only be chosen now, at creation) and the lab's tags;
#   2. the rules in lifecycle-policy.json, previewed first and then applied.
# It checks lifecycle-policy.json (EXERCISE 3) before it creates anything. Safe to run twice: it keeps the
# repository and replaces the policy.
#
# EXERCISE 2: in section 1, write the create-repository command (the comment there lists what it needs).
# EXERCISE 3: lifecycle-policy.json has no rules yet. Write two (lesson 10.3), each with a description:
#   rule 1 (rulePriority 1): expire untagged images 7 days after they were pushed
#     (tagStatus untagged, countType sinceImagePushed, countUnit days, countNumber 7);
#   rule 2 (rulePriority 2): keep the 20 newest tagged images and expire older ones
#     (tagStatus tagged, tagPatternList ["*"], countType imageCountMoreThan, countNumber 20).
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=SCRIPTDIR/../lab-env.sh
. "$LAB/lab-env.sh"
# shellcheck disable=SC2034  # the create-repository command you write in EXERCISE 2 uses it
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
  # EXERCISE 2: create the repository kl-catalogue with aws ecr create-repository: immutable tags
  #   (--image-tag-mutability), basic scanning of every image on push (--image-scanning-configuration), AES-256
  #   encryption (--encryption-configuration encryptionType=AES256), and the tags project=kiranaloop, lab=m10,
  #   owner=purvam and expires=$EXPIRES (--tags Key=...,Value=... ...). Send its output to /dev/null.
  if ! aws ecr describe-repositories --repository-names kl-catalogue >/dev/null 2>&1; then
    stop "EXERCISE 2 is not done: there is no repository kl-catalogue yet."
  fi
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
