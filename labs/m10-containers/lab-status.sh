#!/usr/bin/env bash
# lab-status.sh: one screen about the ECS service kl-catalogue: desired and running tasks, its deployments, each
# task with its revision, health, AZ and address, the targets in kl-catalogue-tg, the latest service deployment and
# the latest service events. It only reads, so run it as often as you like, for example in a second terminal:
#   watch -n 10 ./lab-status.sh
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
q() { aws "$@" --output text; }

SVC=$(aws ecs describe-services --cluster kl-cluster --services kl-catalogue --output json 2>/dev/null \
  | jq '[.services[]? | select(.status == "ACTIVE")][0] // empty' || true)
if [ -z "$SVC" ]; then
  echo "The service kl-catalogue does not exist yet: run deploy.sh 1.5.0."
  exit 0
fi
jq -r '"kl-catalogue on kl-cluster: desired \(.desiredCount), running \(.runningCount), pending \(.pendingCount); task definition \(.taskDefinition | split("/")[1])",
  (.deployments[] | "  deployment \(.status) \(.taskDefinition | split("/")[1]): \(.rolloutState // "-"), \(.runningCount) running of \(.desiredCount)\(if .failedTasks > 0 then ", \(.failedTasks) failed" else "" end)")' <<<"$SVC"
TASKS=$(q ecs list-tasks --cluster kl-cluster --service-name kl-catalogue --query taskArns)
if [ -n "$TASKS" ] && [ "$TASKS" != "None" ]; then
  # shellcheck disable=SC2086
  aws ecs describe-tasks --cluster kl-cluster --tasks $TASKS --output json | jq -r '.tasks | sort_by(.availabilityZone)[]
    | "  task \(.taskArn | split("/")[-1] | .[-8:])  \(.taskDefinitionArn | split("/")[1])  \(.lastStatus)  \(.healthStatus)  \(.availabilityZone)  \([.attachments[0].details[]? | select(.name == "privateIPv4Address") | .value][0] // "-")"'
else
  echo "  no tasks"
fi
if [ "$TG_ARN" != "None" ]; then
  aws elbv2 describe-target-health --target-group-arn "$TG_ARN" --output json | jq -r '
    if (.TargetHealthDescriptions | length) == 0 then "kl-catalogue-tg: no targets"
    else "kl-catalogue-tg: " + ([.TargetHealthDescriptions[] | "\(.Target.Id) \(.TargetHealth.State)\(if .TargetHealth.Reason then " (" + .TargetHealth.Reason + ")" else "" end)"] | join(", ")) end'
fi
LATEST=$(aws ecs list-service-deployments --cluster kl-cluster --service kl-catalogue --max-results 100 --output json \
  | jq -r '.serviceDeployments | sort_by(.createdAt) | last | .serviceDeploymentArn // empty')
if [ -n "$LATEST" ]; then
  aws ecs describe-service-deployments --service-deployment-arns "$LATEST" --output json | jq -r '.serviceDeployments[0]
    | "latest service deployment: \(.status), circuit breaker \(.deploymentCircuitBreaker.status // "-") \(.deploymentCircuitBreaker.failureCount // 0)/\(.deploymentCircuitBreaker.threshold // "-")\(if .statusReason then ": " + .statusReason else "" end)"'
fi
echo "latest service events, newest first:"
jq -r '.events[:6][] | "  \(.createdAt[11:19])  \(.message | sub("^\\(service kl-catalogue\\) "; "") | gsub("arn:aws:elasticloadbalancing:[^)]*targetgroup/"; "") | gsub("/[0-9a-f]{16}\\)"; ")"))"' <<<"$SVC"
