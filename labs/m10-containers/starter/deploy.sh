#!/usr/bin/env bash
# deploy.sh VERSION [--fail-health]: deploys kl-catalogue:VERSION to the ECS service kl-catalogue behind kl-alb and
# reports how the deployment ended.
#   ./deploy.sh 1.5.0                 version 1: registers revision 1, creates kl-cluster and the service
#   ./deploy.sh 1.6.0                 version 2: a new revision with the 1.6.0 image, rolled out as a rolling update
#   ./deploy.sh 1.6.0 --fail-health   version 3: the same image with FAIL_HEALTH=true, a deliberately broken release
# Every version goes through the same four steps:
#   1. checks task-definition.json (EXERCISE 4), the deployment configuration (EXERCISE 5), the base and the image;
#   2. registers a new revision of the task definition family kl-catalogue;
#   3. creates kl-cluster and the service the first time, or points the service at the new revision;
#   4. follows the service deployment until it succeeds or the circuit breaker has rolled it back, then prints the
#      service events of this deployment, the tasks and the targets.
# Exit status: 0 when the deployment succeeded, 1 when it failed (rolled back or stopped), 2 for a usage error.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
WORK="$LAB/work"
export LAB_ENV_QUIET=1
# shellcheck source=SCRIPTDIR/../lab-env.sh
. "$LAB/lab-env.sh"
EXPIRES=$(date -u -d '+2 days' +%F 2>/dev/null || date -u +%F)
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP: %s\n' "$*" >&2; exit 1; }
q() { aws "$@" --output text; }
usage() { echo "usage: $0 VERSION [--fail-health]   for example: $0 1.6.0" >&2; exit 2; }

CLUSTER=kl-cluster
SERVICE=kl-catalogue
# EXERCISE 4: task-definition.json lacks two parts (lessons 10.1 and 10.2); this script stops until both are there:
#   a. "runtimePlatform" at task level, with cpuArchitecture ARM64 and operatingSystemFamily LINUX, so that Fargate
#      runs the task on Graviton and pulls the image's arm64 variant;
#   b. a "healthCheck" in the catalogue container: CMD-SHELL with curl -sf http://localhost:8080/health || exit 1,
#      every 10 seconds, a timeout of 5, 3 retries and a startPeriod of 30 seconds while the JVM starts.
# EXERCISE 5: set DEPLOYMENT_CONFIG, the value this script passes to --deployment-configuration every time it runs:
#   the deployment circuit breaker on with rollback, never fewer than 100% of the desired tasks healthy, and at most
#   200% running during a deployment (lesson 10.2). The shorthand syntax is in aws ecs create-service help.
DEPLOYMENT_CONFIG=""
# Seconds after a task starts during which ECS ignores its failed load balancer and container health checks
# (the health check grace period), while the JVM starts.
GRACE=60
WAIT_MINUTES="${WAIT_MINUTES:-25}"
POLL=10
if [ "$ON_EMULATOR" = "1" ]; then POLL=5; fi

VERSION="${1:-}"
FAIL_HEALTH=false
case "${2:-}" in
  "") ;;
  --fail-health) FAIL_HEALTH=true ;;
  *) usage ;;
esac
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || usage
TD="$HERE/task-definition.json"

say "1. Check the files, the base and the image"
jq -e . "$TD" >/dev/null || stop "task-definition.json is not valid JSON (jq . shows where)."
jq -e '.runtimePlatform.cpuArchitecture == "ARM64" and .runtimePlatform.operatingSystemFamily == "LINUX"' "$TD" >/dev/null \
  || stop "task-definition.json: EXERCISE 4 is not done: no runtimePlatform with cpuArchitecture ARM64 and operatingSystemFamily LINUX."
jq -e '.containerDefinitions[0].healthCheck // {} | (.command[0] == "CMD-SHELL") and ((.command[1] // "") | test("localhost:8080/health"))
    and ((.startPeriod // 0) > 0)' "$TD" >/dev/null \
  || stop "task-definition.json: EXERCISE 4 is not done: no container healthCheck that runs curl against http://localhost:8080/health, with a startPeriod."
[[ "$DEPLOYMENT_CONFIG" == *"deploymentCircuitBreaker={enable=true,rollback=true}"* ]] \
  || stop "EXERCISE 5 is not done: DEPLOYMENT_CONFIG does not turn on the deployment circuit breaker with rollback."
if [ "$VPC_ID" = "None" ] || [ -z "$APP_SUBNETS" ] || [ "$TG_ARN" = "None" ] || [ "$APP_SG" = "None" ] \
    || [ "$EXEC_ROLE_ARN" = "None" ] || [ "$LOG_GROUP" = "None" ]; then
  stop "the base is missing: deploy base-cdk first (in AWS Emulator, run ./base-emulator.sh)."
fi
[ "$REPO_URI" != "None" ] || stop "the repository kl-catalogue does not exist: run setup-ecr.sh first."
aws ecr describe-images --repository-name kl-catalogue --image-ids "imageTag=$VERSION" >/dev/null 2>&1 \
  || stop "kl-catalogue:$VERSION is not in the repository: push it with build-push.sh $VERSION (in AWS Emulator: ./emulator-images.sh $VERSION)."
echo "app subnets $APP_SUBNETS; kl-app-sg $APP_SG; kl-catalogue-tg; image $REPO_URI:$VERSION"

say "2. Register a new revision of the task definition family kl-catalogue"
mkdir -p "$WORK"
jq --arg role "$EXEC_ROLE_ARN" --arg image "$REPO_URI:$VERSION" --arg region "$REGION" --arg fail "$FAIL_HEALTH" \
  --arg expires "$EXPIRES" '
  .executionRoleArn = $role
  | .containerDefinitions[0].image = $image
  | .containerDefinitions[0].logConfiguration.options["awslogs-region"] = $region
  | if $fail == "true" then .containerDefinitions[0].environment += [{name: "FAIL_HEALTH", value: "true"}] else . end
  | .tags = [{key: "project", value: "kiranaloop"}, {key: "lab", value: "m10"}, {key: "owner", value: "purvam"},
             {key: "expires", value: $expires}]' "$TD" > "$WORK/task-definition-$VERSION.json"
REVISION_ARN=$(q ecs register-task-definition --cli-input-json "file://$WORK/task-definition-$VERSION.json" \
  --query taskDefinition.taskDefinitionArn)
REVISION="${REVISION_ARN##*/}"
aws ecs describe-task-definition --task-definition "$REVISION" --output json | jq -r '.taskDefinition
  | "\(.family):\(.revision)  \(.containerDefinitions[0].image | split("/")[1])  \(.runtimePlatform.cpuArchitecture)  \(.cpu) CPU units, \(.memory) MiB  environment: \([.containerDefinitions[0].environment[] | "\(.name)=\(.value)"] | if length == 0 then "none" else join(" ") end)"'

say "3. Point the service at $REVISION"
if [ "$(q ecs describe-clusters --clusters "$CLUSTER" --query "length(clusters[?status=='ACTIVE'])")" = "0" ]; then
  aws ecs create-cluster --cluster-name "$CLUSTER" \
    --capacity-providers FARGATE --default-capacity-provider-strategy capacityProvider=FARGATE,weight=1 \
    --tags key=project,value=kiranaloop key=lab,value=m10 key=owner,value=purvam "key=expires,value=$EXPIRES" >/dev/null
  echo "created cluster $CLUSTER (Fargate only)"
fi
EXISTS=$(q ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" --query "length(services[?status=='ACTIVE'])")
BEFORE=""
if [ "$EXISTS" = "1" ]; then
  BEFORE=$(q ecs list-service-deployments --cluster "$CLUSTER" --service "$SERVICE" --max-results 100 \
    --query 'serviceDeployments[].serviceDeploymentArn')
fi
STARTED=$(date -u +%s)
if [ "$EXISTS" = "0" ]; then
  aws ecs create-service --cluster "$CLUSTER" --service-name "$SERVICE" --task-definition "$REVISION" --desired-count 2 \
    --capacity-provider-strategy capacityProvider=FARGATE,weight=1 \
    --deployment-configuration "$DEPLOYMENT_CONFIG" \
    --network-configuration "awsvpcConfiguration={subnets=[$APP_SUBNETS],securityGroups=[$APP_SG],assignPublicIp=DISABLED}" \
    --load-balancers "targetGroupArn=$TG_ARN,containerName=catalogue,containerPort=8080" \
    --health-check-grace-period-seconds "$GRACE" \
    --propagate-tags SERVICE --enable-ecs-managed-tags \
    --tags key=project,value=kiranaloop key=lab,value=m10 key=owner,value=purvam "key=expires,value=$EXPIRES" >/dev/null
  echo "created service $SERVICE: 2 tasks of $REVISION in the app subnets, no public IP, registered in kl-catalogue-tg"
else
  aws ecs update-service --cluster "$CLUSTER" --service "$SERVICE" --task-definition "$REVISION" \
    --deployment-configuration "$DEPLOYMENT_CONFIG" --health-check-grace-period-seconds "$GRACE" >/dev/null
  echo "updated service $SERVICE to $REVISION"
fi
read -r CB_ON CB_ROLLBACK MIN_HEALTHY MAX_PERCENT <<<"$(q ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].deploymentConfiguration.[deploymentCircuitBreaker.enable, deploymentCircuitBreaker.rollback, minimumHealthyPercent, maximumPercent]')"
echo "deployment configuration: circuit breaker $CB_ON, rollback $CB_ROLLBACK, minimum healthy $MIN_HEALTHY%, maximum $MAX_PERCENT%"
if [ "$CB_ON" != "True" ] || [ "$CB_ROLLBACK" != "True" ]; then
  stop "EXERCISE 5 is not done: the service runs without the circuit breaker and rollback; fix DEPLOYMENT_CONFIG and run this script again."
fi

say "4. Follow the deployment of $REVISION"
ARN=""
for _ in $(seq 1 30); do
  for a in $(q ecs list-service-deployments --cluster "$CLUSTER" --service "$SERVICE" --max-results 100 \
      --query 'serviceDeployments[].serviceDeploymentArn'); do
    if [ "$a" != "None" ] && ! grep -qF "$a" <<<"$BEFORE"; then ARN=$a; fi
  done
  if [ -n "$ARN" ]; then break; fi
  sleep 2
done
[ -n "$ARN" ] || stop "ECS reported no new service deployment for $REVISION; read ./lab-status.sh."
tasks_line() {
  local arns
  arns=$(q ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE" --query taskArns)
  if [ -z "$arns" ] || [ "$arns" = "None" ]; then echo "no tasks"; return 0; fi
  # shellcheck disable=SC2086
  aws ecs describe-tasks --cluster "$CLUSTER" --tasks $arns --output json | jq -r '[.tasks[]
    | {r: (.taskDefinitionArn | split("/")[1]), s: "\(.lastStatus | ascii_downcase) \(.healthStatus | ascii_downcase)"}]
    | group_by(.r) | map("\(.[0].r): " + (group_by(.s) | map("\(length) \(.[0].s)") | join(", "))) | join(" | ")'
}
STATUS=PENDING
LAST=""
DEADLINE=$(( STARTED + WAIT_MINUTES * 60 ))
while :; do
  STATUS=$(q ecs describe-service-deployments --service-deployment-arns "$ARN" --query 'serviceDeployments[0].status')
  LINE="$STATUS  $(tasks_line)"
  if [ "$LINE" != "$LAST" ]; then printf '%s  +%ss  %s\n' "$(date -u +%T)" "$(( $(date -u +%s) - STARTED ))" "$LINE"; LAST=$LINE; fi
  case "$STATUS" in SUCCESSFUL|STOPPED|ROLLBACK_SUCCESSFUL|ROLLBACK_FAILED) break ;; esac
  if [ "$(date -u +%s)" -ge "$DEADLINE" ]; then
    echo "still $STATUS after $WAIT_MINUTES minutes: watch ./lab-status.sh and run verify.sh when it has finished"
    exit 1
  fi
  sleep "$POLL"
done

aws ecs describe-service-deployments --service-deployment-arns "$ARN" --output json > "$WORK/deployment.json"
jq -r '.serviceDeployments[0] | "deployment \(.status): \(.statusReason // "-")",
  "circuit breaker: \(.deploymentCircuitBreaker.status // "-"), \(.deploymentCircuitBreaker.failureCount // 0) failed task(s), threshold \(.deploymentCircuitBreaker.threshold // "-")"' "$WORK/deployment.json"
CREATED=$(jq -r '.serviceDeployments[0].createdAt' "$WORK/deployment.json")
echo "service events of this deployment, oldest first:"
aws ecs describe-services --cluster "$CLUSTER" --services "$SERVICE" --output json | jq -r --arg since "$CREATED" '
  def epoch: capture("^(?<d>[0-9-]+T[0-9:]+)(\\.[0-9]+)?(?<z>Z|[+-][0-9]{2}:?[0-9]{2})?$")
    | (.d + "Z" | fromdateiso8601) - (if (.z // "Z") == "Z" then 0
      else (.z | gsub(":"; "")) as $o | (($o[1:3] | tonumber) * 3600 + ($o[3:5] | tonumber) * 60) * (if $o[0:1] == "+" then 1 else -1 end) end);
  ($since | epoch) as $t0
  | [.services[0].events[] | select((.createdAt | epoch) >= $t0 - 1)] | reverse[]
  | "  \(.createdAt[11:19])  \(.message | sub("^\\(service kl-catalogue\\) "; "") | gsub("arn:aws:elasticloadbalancing:[^)]*targetgroup/"; "") | gsub("/[0-9a-f]{16}\\)"; ")"))"'
echo "tasks now:"
TASKS=$(q ecs list-tasks --cluster "$CLUSTER" --service-name "$SERVICE" --query taskArns)
if [ -n "$TASKS" ] && [ "$TASKS" != "None" ]; then
  # shellcheck disable=SC2086
  aws ecs describe-tasks --cluster "$CLUSTER" --tasks $TASKS --output json | jq -r '.tasks | sort_by(.availabilityZone)[]
    | "  \(.taskArn | split("/")[-1] | .[-8:])  \(.taskDefinitionArn | split("/")[1])  \(.lastStatus)  \(.healthStatus)  \(.availabilityZone)  \([.attachments[0].details[]? | select(.name == "privateIPv4Address") | .value][0] // "-")"'
fi
echo "kl-catalogue-tg now:"
aws elbv2 describe-target-health --target-group-arn "$TG_ARN" --output json | jq -r '.TargetHealthDescriptions[]
  | "  \(.Target.Id):\(.Target.Port)  \(.TargetHealth.State)\(if .TargetHealth.Reason then "  " + .TargetHealth.Reason else "" end)"'
case "$STATUS" in
  SUCCESSFUL)
    echo "RESULT: $REVISION (kl-catalogue:$VERSION$([ "$FAIL_HEALTH" = true ] && echo ', FAIL_HEALTH=true')) is live."
    exit 0 ;;
  ROLLBACK_SUCCESSFUL)
    BACK=$(jq -r '.serviceDeployments[0].rollback.serviceRevisionArn // empty' "$WORK/deployment.json")
    BACK_TD=$( [ -n "$BACK" ] && q ecs describe-service-revisions --service-revision-arns "$BACK" --query 'serviceRevisions[0].taskDefinition' || echo "")
    echo "RESULT: $REVISION failed, and the circuit breaker rolled the service back to ${BACK_TD##*/}."
    exit 1 ;;
  *)
    echo "RESULT: the deployment of $REVISION ended $STATUS; read the events above and ./lab-status.sh."
    exit 1 ;;
esac
