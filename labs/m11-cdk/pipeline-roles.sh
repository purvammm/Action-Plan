#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# pipeline-roles.sh: the two roles that the GitHub Actions workflows of purvammm/kiranaloop-platform assume (lesson 11.5).
#   kl-github-deploy    the deploy role of Module 2, with a new trust policy: only jobs of the production environment,
#                       only from main, in the immutable sub format; permission unchanged: assume the CDK bootstrap roles
#   kl-github-readonly  new: pull requests and main; permission: assume the CDK lookup role only (read, diff)
# Module 2 trusted repo:purvammm/kiranaloop-platform:ref:refs/heads/main. A repository created after 15 July 2026 sends
# repo:purvammm@<owner ID>/kiranaloop-platform@<repository ID>:..., so that policy denies every job. This script reads
# both IDs with gh api (or takes KL_GITHUB_OWNER_ID and KL_GITHUB_REPO_ID), creates the GitHub OIDC provider if Module 2's
# cleanup deleted it, creates or updates both roles, and prints the three repository variables the workflows read.
# Both roles and the provider are tagged keep=true: they cost nothing, and the Phase 4 checkpoint deploys through them.
# Safe to run again.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
stop() { echo "pipeline-roles.sh: $1" >&2; exit 1; }
OWNER="${GITHUB_REPO%%/*}"
NAME="${GITHUB_REPO#*/}"

# 1. The immutable IDs of the repository
if [ -n "${KL_GITHUB_OWNER_ID:-}" ] && [ -n "${KL_GITHUB_REPO_ID:-}" ]; then
  OWNER_ID="$KL_GITHUB_OWNER_ID"
  REPO_ID="$KL_GITHUB_REPO_ID"
  echo "IDs from the environment: owner $OWNER_ID, repository $REPO_ID"
else
  command -v gh > /dev/null || stop "install the GitHub CLI (gh) and run gh auth login, or set KL_GITHUB_OWNER_ID and KL_GITHUB_REPO_ID"
  IDS=$(gh api "repos/$GITHUB_REPO" --jq '"\(.owner.id) \(.id)"' 2> /dev/null) \
    || stop "gh api cannot read $GITHUB_REPO: create the repository first (and sign in with gh auth login)"
  read -r OWNER_ID REPO_ID <<< "$IDS"
  echo "IDs from gh api repos/$GITHUB_REPO: owner $OWNER_ID, repository $REPO_ID"
fi
[[ "$OWNER_ID" =~ ^[0-9]+$ && "$REPO_ID" =~ ^[0-9]+$ ]] || stop "owner and repository IDs must be numbers"
SUB="repo:$OWNER@$OWNER_ID/$NAME@$REPO_ID"

# 2. The OIDC provider (Module 2 created it; its cleanup.sh deleted it)
# shellcheck disable=SC2054  # each array element is one Key=...,Value=... tag in the CLI shorthand
TAGS=(Key=project,Value=kiranaloop Key=lab,Value=m11 Key=owner,Value=purvam "Key=expires,Value=$EXPIRES" Key=keep,Value=true)
OIDC_ARN="arn:aws:iam::$ACCOUNT:oidc-provider/token.actions.githubusercontent.com"
if aws iam get-open-id-connect-provider --open-id-connect-provider-arn "$OIDC_ARN" > /dev/null 2>&1; then
  echo "OIDC provider token.actions.githubusercontent.com: exists"
else
  aws iam create-open-id-connect-provider --url https://token.actions.githubusercontent.com \
    --client-id-list sts.amazonaws.com --tags "${TAGS[@]}" > /dev/null
  echo "OIDC provider token.actions.githubusercontent.com: created"
fi

# 3. Trust policies: audience, the repository by its IDs, and for deploys the environment plus the branch
trust() {   # trust <sub condition as JSON> [ref]
  jq -n --arg oidc "$OIDC_ARN" --argjson sub "$1" --arg ref "${2:-}" '{Version: "2012-10-17", Statement: [{
    Sid: "GitHubActionsKiranaLoopPlatform", Effect: "Allow", Principal: {Federated: $oidc},
    Action: "sts:AssumeRoleWithWebIdentity",
    Condition: {StringEquals: ({"token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": $sub}
      + (if $ref == "" then {} else {"token.actions.githubusercontent.com:ref": $ref} end))}}]}'
}
permissions() {   # permissions <role ARN pattern the role may assume>
  jq -n --arg arn "$1" '{Version: "2012-10-17", Statement: [{Sid: "AssumeCdkBootstrapRoles", Effect: "Allow",
    Action: "sts:AssumeRole", Resource: $arn}]}'
}
role() {   # role <name> <trust JSON> <permissions JSON> <description>
  if aws iam get-role --role-name "$1" > /dev/null 2>&1; then
    aws iam update-assume-role-policy --role-name "$1" --policy-document "$2"
    aws iam tag-role --role-name "$1" --tags "${TAGS[@]}"
    echo "$1: trust policy updated"
  else
    aws iam create-role --role-name "$1" --assume-role-policy-document "$2" --description "$4" \
      --max-session-duration 3600 --tags "${TAGS[@]}" > /dev/null
    echo "$1: created"
  fi
  aws iam put-role-policy --role-name "$1" --policy-name "$1-permissions" --policy-document "$3"
}
role "$DEPLOY_ROLE" "$(trust "\"$SUB:environment:production\"" refs/heads/main)" \
  "$(permissions "arn:aws:iam::$ACCOUNT:role/cdk-hnb659fds-*")" \
  "GitHub Actions: deploy jobs of the production environment of $GITHUB_REPO on main"
role "$READONLY_ROLE" "$(trust "[\"$SUB:pull_request\", \"$SUB:ref:refs/heads/main\"]")" \
  "$(permissions "arn:aws:iam::$ACCOUNT:role/cdk-hnb659fds-lookup-role-$ACCOUNT-$REGION")" \
  "GitHub Actions: pull request and main jobs of $GITHUB_REPO (cdk diff through the CDK lookup role)"

# 4. What the workflows read (role ARNs are not secrets)
echo "trusted sub for deploys: $SUB:environment:production (and ref refs/heads/main)"
echo "trusted sub for reads:   $SUB:pull_request, $SUB:ref:refs/heads/main"
echo "Set the repository variables once:"
echo "  gh variable set KL_DEPLOY_ROLE_ARN --repo $GITHUB_REPO --body arn:aws:iam::$ACCOUNT:role/$DEPLOY_ROLE"
echo "  gh variable set KL_READONLY_ROLE_ARN --repo $GITHUB_REPO --body arn:aws:iam::$ACCOUNT:role/$READONLY_ROLE"
echo "  gh variable set KL_ACCOUNT_ID --repo $GITHUB_REPO --body $ACCOUNT"
