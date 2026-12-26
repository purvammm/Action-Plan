#!/usr/bin/env bash
# verify.sh: checks the Module 10 lab. One PASS, FAIL, SKIP or INFO line per check; exits 1 on any FAIL.
#   the repository kl-catalogue: immutable tags, scan on push, a lifecycle policy, the images 1.5.0 and 1.6.0, and
#     (in your account) an arm64 image whose user is not root;
#   the service kl-catalogue: Fargate, the app subnets with no public IP, kl-catalogue-tg on port 8080, a health check
#     grace period, rolling updates with 100% minimum healthy and 200% maximum, the circuit breaker with rollback on;
#   the task definition it runs: ARM64 on Linux, 0.5 vCPU and 1 GB, kl-ecs-execution-role, a version tag, awslogs,
#     a container health check and no FAIL_HEALTH;
#   steady state: one deployment, COMPLETED; every task on that revision, RUNNING and HEALTHY; every target healthy;
#     the tasks in two AZs; /api/info through kl-alb answering 1.6.0;
#   Done: version 2 deployed with no failed health checks, and version 3 (FAIL_HEALTH=true) failed and was rolled
#     back by the circuit breaker, as the service events show.
# In AWS Emulator the images are stand-ins from emulator-images.sh, so the image checks print INFO there, and the AZ
# spread prints SKIP because the emulator places every task in one AZ.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
fails=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; fails=$((fails + 1)); }
skip() { printf 'SKIP  %s\n' "$1"; }
info() { printf 'INFO  %s\n' "$1"; }
finish() {
  if [ "$ON_EMULATOR" != "1" ]; then info "kl-alb, its two public IPv4 addresses, the endpoints and the tasks are billed by the hour: run ./cleanup.sh when you are done."; fi
  if [ "$fails" -eq 0 ]; then echo "All checks passed."; exit 0; else echo "$fails check(s) failed."; exit 1; fi
}
check() { if [ "$1" = "1" ]; then pass "$2"; else fail "$3"; fi; }
q() { aws "$@" --output text; }
# shellcheck disable=SC2016  # a jq program, not shell
# Timestamps from the CLI (2026-12-26T18:33:52.756000+05:30) as seconds since 1970
EPOCH='def epoch: capture("^(?<d>[0-9-]+T[0-9:]+)(\\.[0-9]+)?(?<z>Z|[+-][0-9]{2}:?[0-9]{2})?$")
  | (.d + "Z" | fromdateiso8601) - (if (.z // "Z") == "Z" then 0
    else (.z | gsub(":"; "")) as $o | (($o[1:3] | tonumber) * 3600 + ($o[3:5] | tonumber) * 60) * (if $o[0:1] == "+" then 1 else -1 end) end);'

# The base
if [ "$VPC_ID" = "None" ] || [ "$TG_ARN" = "None" ] || [ -z "$APP_SUBNETS" ] || [ "$APP_SG" = "None" ] || [ "$EXEC_ROLE_ARN" = "None" ]; then
  fail "the base is missing: deploy base-cdk (in AWS Emulator, run ./base-emulator.sh)"; finish
fi
pass "base: kl-vpc, kl-alb with kl-catalogue-tg ($(q elbv2 describe-target-groups --target-group-arns "$TG_ARN" --query 'TargetGroups[0].TargetType') targets), kl-ecs-execution-role"

# The repository
if [ "$REPO_URI" = "None" ]; then fail "the repository kl-catalogue does not exist (run setup-ecr.sh)"; finish; fi
read -r MUTABILITY SCAN <<<"$(q ecr describe-repositories --repository-names kl-catalogue \
  --query 'repositories[0].[imageTagMutability, imageScanningConfiguration.scanOnPush]')"
check "$([ "$MUTABILITY" = IMMUTABLE ] && echo 1)" "kl-catalogue has immutable tags" "kl-catalogue has $MUTABILITY tags; a tag must always mean one image (IMMUTABLE)"
check "$([ "$SCAN" = True ] && echo 1)" "kl-catalogue scans every image on push" "kl-catalogue does not scan on push (imageScanningConfiguration scanOnPush=true)"
RULES=$(q ecr get-lifecycle-policy --repository-name kl-catalogue --query lifecyclePolicyText 2>/dev/null || echo '{"rules": []}')
check "$(jq -r '[.rules[] | .selection.tagStatus] | if (index("untagged") != null) and (index("tagged") != null) then 1 else 0 end' <<<"$RULES")" \
  "lifecycle policy: $(jq -r '[.rules | sort_by(.rulePriority)[] | "\(.selection.tagStatus) \(.selection.countType) \(.selection.countNumber)"] | join("; ")' <<<"$RULES")" \
  "kl-catalogue has no lifecycle policy with a rule for untagged images and one for tagged releases (run setup-ecr.sh)"
TAGS=$(q ecr describe-images --repository-name kl-catalogue --query 'imageDetails[].imageTags[]' | tr '\t' '\n' | sort -V | paste -sd' ' -)
check "$(grep -qw '1\.5\.0' <<<"$TAGS" && grep -qw '1\.6\.0' <<<"$TAGS" && echo 1)" "images in kl-catalogue: $TAGS" \
  "kl-catalogue holds the tags \"$TAGS\"; it needs 1.5.0 and 1.6.0"
tag=1.6.0
CFG=$(kl_image_config "$tag" 2>/dev/null || true)
if [ -z "$CFG" ]; then CFG='{}'; fi
ARCH=$(jq -r '.architecture // "unknown"' <<<"$CFG" 2>/dev/null || echo unknown)
USER_ID=$(jq -r '.config.User // ""' <<<"$CFG" 2>/dev/null || echo "")
if [ "$ON_EMULATOR" = "1" ]; then
  info "image $tag: $ARCH, user ${USER_ID:-root} (a stand-in from emulator-images.sh; in your account this checks the image your Dockerfile built)"
else
  check "$([ "$ARCH" = arm64 ] && echo 1)" "image $tag is built for arm64" "image $tag is built for $ARCH; an ARM64 task needs a linux/arm64 image (--platform linux/arm64)"
  check "$([ -n "$USER_ID" ] && [[ "$USER_ID" != 0* ]] && [[ "$USER_ID" != root* ]] && echo 1)" "image $tag runs as user $USER_ID, not root" \
    "image $tag runs as ${USER_ID:-root}; add USER 65534:65534 to the Dockerfile and push a new version"
fi

# The service
SVC=$(aws ecs describe-services --cluster kl-cluster --services kl-catalogue --output json 2>/dev/null \
  | jq '[.services[]? | select(.status == "ACTIVE")][0] // empty' || true)
if [ -z "$SVC" ]; then fail "the service kl-catalogue on kl-cluster does not exist (run deploy.sh 1.5.0)"; finish; fi
s() { jq -r "$1" <<<"$SVC"; }
# Right after a rollback the old deployment can take a minute to drain away: wait up to two minutes
# before reading anything else from the service.
settled() { [ "$(s '.deployments | length')" = 1 ] && [ "$(s '.deployments[0].rolloutState')" = COMPLETED ] && [ "$(s .runningCount)" = "$(s .desiredCount)" ]; }
for i in $(seq 1 12); do
  if settled; then break; fi
  if [ "$i" = 1 ]; then info "kl-catalogue is still settling ($(s '.deployments | length') deployments, $(s .runningCount) of $(s .desiredCount) running): waiting up to two minutes"; fi
  sleep 10
  SVC=$(aws ecs describe-services --cluster kl-cluster --services kl-catalogue --output json | jq '.services[0]')
done
check "$([ "$(s '.capacityProviderStrategy[0].capacityProvider // .launchType // ""')" = FARGATE ] && echo 1)" \
  "kl-catalogue runs on Fargate" "kl-catalogue runs on $(s '.capacityProviderStrategy[0].capacityProvider // .launchType // "unknown capacity"'); the lab uses FARGATE"
SVC_SUBNETS=$(s '.networkConfiguration.awsvpcConfiguration.subnets | sort | join(",")')
WANT_SUBNETS=$(tr ',' '\n' <<<"$APP_SUBNETS" | sort | paste -sd, -)
check "$([ "$SVC_SUBNETS" = "$WANT_SUBNETS" ] && [ "$(s '.networkConfiguration.awsvpcConfiguration.assignPublicIp')" = DISABLED ] && echo 1)" \
  "tasks go into the two kl-app subnets with kl-app-sg and no public IP" \
  "network configuration: subnets $SVC_SUBNETS, public IP $(s '.networkConfiguration.awsvpcConfiguration.assignPublicIp'); expected the kl-app subnets and DISABLED"
check "$(jq -r --arg tg "$TG_ARN" 'if any(.loadBalancers[]?; .targetGroupArn == $tg and .containerName == "catalogue" and .containerPort == 8080) then 1 else 0 end' <<<"$SVC")" \
  "the service registers container catalogue, port 8080, in kl-catalogue-tg (grace period $(s '.healthCheckGracePeriodSeconds // 0') s)" \
  "the service is not attached to kl-catalogue-tg with container catalogue and port 8080"
CB=$(s '.deploymentConfiguration')
check "$(jq -r 'if .deploymentCircuitBreaker.enable == true and .deploymentCircuitBreaker.rollback == true then 1 else 0 end' <<<"$CB")" \
  "deployment circuit breaker on with rollback (threshold $(jq -r '.deploymentCircuitBreaker.thresholdConfiguration | if . then "\(.type) \(.value)" else "default" end' <<<"$CB"))" \
  "deployment circuit breaker: enable $(jq -r '.deploymentCircuitBreaker.enable' <<<"$CB"), rollback $(jq -r '.deploymentCircuitBreaker.rollback' <<<"$CB"); both must be true"
check "$(jq -r 'if .minimumHealthyPercent == 100 and .maximumPercent == 200 then 1 else 0 end' <<<"$CB")" \
  "rolling updates keep 100% healthy and run up to 200% of the tasks" \
  "minimumHealthyPercent $(jq -r .minimumHealthyPercent <<<"$CB") and maximumPercent $(jq -r .maximumPercent <<<"$CB"); the lab uses 100 and 200"

# The task definition the service runs
CURRENT=$(s '.taskDefinition')
TDJ=$(aws ecs describe-task-definition --task-definition "$CURRENT" --output json | jq '.taskDefinition')
t() { jq -r "$1" <<<"$TDJ"; }
REV="$(t .family):$(t .revision)"
check "$([ "$(t '.runtimePlatform.cpuArchitecture')" = ARM64 ] && [ "$(t '.runtimePlatform.operatingSystemFamily')" = LINUX ] && echo 1)" \
  "$REV: runtime platform ARM64 on LINUX" "$REV: runtime platform $(t '.runtimePlatform.cpuArchitecture // "not set (X86_64)"') $(t '.runtimePlatform.operatingSystemFamily // ""'); the lab runs arm64 (Graviton)"
check "$([ "$(t .cpu)" = 512 ] && [ "$(t .memory)" = 1024 ] && [ "$(t .networkMode)" = awsvpc ] && [ "$(t '.requiresCompatibilities | index("FARGATE") != null')" = true ] && echo 1)" \
  "$REV: Fargate, awsvpc, 512 CPU units (0.5 vCPU) and 1024 MiB" "$REV: $(t .cpu) CPU units, $(t .memory) MiB, network mode $(t .networkMode); expected 512, 1024 and awsvpc on FARGATE"
IMAGE=$(t '.containerDefinitions[0].image')
check "$([ "$(t .executionRoleArn)" = "$EXEC_ROLE_ARN" ] && [[ "$IMAGE" == "$REPO_URI:"[0-9]* ]] && echo 1)" \
  "$REV: image ${IMAGE#*/} with a version tag, execution role kl-ecs-execution-role" \
  "$REV: image $IMAGE and execution role $(t .executionRoleArn); expected a version tag in kl-catalogue and kl-ecs-execution-role"
check "$(t 'if (.containerDefinitions[0].healthCheck.command // [] | join(" ") | test("/health")) and .containerDefinitions[0].logConfiguration.logDriver == "awslogs" then 1 else 0 end')" \
  "$REV: container health check on /health every $(t '.containerDefinitions[0].healthCheck.interval // 30') s, logs to $(t '.containerDefinitions[0].logConfiguration.options["awslogs-group"] // "?"')" \
  "$REV: needs a container health check on /health and the awslogs log driver"
check "$(t 'if [.containerDefinitions[0].environment[]? | select(.name == "FAIL_HEALTH" and .value == "true")] | length == 0 then 1 else 0 end')" \
  "$REV: no FAIL_HEALTH, so this is a healthy release" "$REV sets FAIL_HEALTH=true: the service is running the broken version 3"

# Steady state
check "$([ "$(s '.deployments | length')" = 1 ] && [ "$(s '.deployments[0].rolloutState')" = COMPLETED ] && [ "$(s .runningCount)" = "$(s .desiredCount)" ] && [ "$(s .desiredCount)" -ge 2 ] && echo 1)" \
  "steady: one deployment, COMPLETED, $(s .runningCount) of $(s .desiredCount) tasks running" \
  "not steady: $(s '.deployments | length') deployment(s), rollout $(s '.deployments[0].rolloutState'), $(s .runningCount) of $(s .desiredCount) running (./lab-status.sh)"
TASKS=$(q ecs list-tasks --cluster kl-cluster --service-name kl-catalogue --query taskArns)
TJ='{"tasks": []}'
# shellcheck disable=SC2086
if [ -n "$TASKS" ] && [ "$TASKS" != "None" ]; then TJ=$(aws ecs describe-tasks --cluster kl-cluster --tasks $TASKS --output json); fi
check "$(jq -r --arg td "$CURRENT" 'if (.tasks | length) >= 2 and all(.tasks[]; .taskDefinitionArn == $td and .lastStatus == "RUNNING" and .healthStatus == "HEALTHY") then 1 else 0 end' <<<"$TJ")" \
  "every task runs $REV and is RUNNING and HEALTHY ($(jq '.tasks | length' <<<"$TJ") tasks)" \
  "tasks: $(jq -r '[.tasks[] | "\(.taskDefinitionArn | split("/")[1]) \(.lastStatus) \(.healthStatus)"] | join(", ")' <<<"$TJ"); every task should run $REV, RUNNING and HEALTHY"
HEALTH=$(aws elbv2 describe-target-health --target-group-arn "$TG_ARN" --output json)
IPS=$(jq -r '[.tasks[].attachments[0].details[]? | select(.name == "privateIPv4Address") | .value] | sort | join(",")' <<<"$TJ")
TARGETS=$(jq -r '[.TargetHealthDescriptions[] | select(.TargetHealth.State == "healthy") | .Target.Id] | sort | join(",")' <<<"$HEALTH")
OTHERS=$(jq '[.TargetHealthDescriptions[] | select(.TargetHealth.State != "healthy" and .TargetHealth.State != "draining")] | length' <<<"$HEALTH")
DRAINING=$(jq '[.TargetHealthDescriptions[] | select(.TargetHealth.State == "draining")] | length' <<<"$HEALTH")
check "$([ -n "$IPS" ] && [ "$IPS" = "$TARGETS" ] && [ "$OTHERS" = 0 ] && echo 1)" \
  "kl-catalogue-tg: the healthy targets are exactly the tasks' addresses ($TARGETS)$([ "$DRAINING" != 0 ] && echo ", and $DRAINING old target(s) still draining")" \
  "kl-catalogue-tg: $(jq -r '[.TargetHealthDescriptions[] | "\(.Target.Id) \(.TargetHealth.State)"] | join(", ")' <<<"$HEALTH"); expected the tasks ($IPS), all healthy"
AZS=$(jq -r '[.tasks[].availabilityZone] | unique | join(", ")' <<<"$TJ")
if [ "$(jq '[.tasks[].availabilityZone] | unique | length' <<<"$TJ")" -ge 2 ]; then pass "the tasks are spread over two AZs ($AZS)"
elif [ "$ON_EMULATOR" = "1" ]; then skip "AZ spread: every task is in $AZS (AWS Emulator places all tasks in one AZ; AWS spreads them)"
else fail "every task is in $AZS; give the service both kl-app subnets"; fi
INFO_JSON=$(curl -s -m 10 "http://$ALB_DNS/api/info" || true)
SEEN=$(jq -r '.version // empty' <<<"$INFO_JSON" 2>/dev/null || true)
check "$([ "$SEEN" = 1.6.0 ] && echo 1)" "http://$ALB_DNS/api/info answers version $SEEN$([ "$ON_EMULATOR" = 1 ] && echo ' (the stand-in)')" \
  "http://$ALB_DNS/api/info answered \"${INFO_JSON:0:120}\"; expected version 1.6.0"

# Done: the service deployments of version 2 and version 3
LIST=$(aws ecs list-service-deployments --cluster kl-cluster --service kl-catalogue --max-results 100 --output json)
ARNS=$(jq -r '[.serviceDeployments | sort_by(.createdAt)[] | .serviceDeploymentArn] | join(" ")' <<<"$LIST")
SDJ='{"serviceDeployments": []}'
# shellcheck disable=SC2086
if [ -n "$ARNS" ]; then SDJ=$(aws ecs describe-service-deployments --service-deployment-arns $ARNS --output json); fi
REVS=$(jq -r '[.serviceDeployments[].targetServiceRevision.arn, (.serviceDeployments[].rollback.serviceRevisionArn // empty), (.serviceDeployments[].sourceServiceRevisions[]?.arn)] | unique | join(" ")' <<<"$SDJ")
REVMAP='{}'
if [ -n "$REVS" ]; then
  # shellcheck disable=SC2086
  REVMAP=$(aws ecs describe-service-revisions --service-revision-arns $REVS --output json | jq '[.serviceRevisions[] | {key: .serviceRevisionArn, value: .taskDefinition}] | from_entries')
fi
FAILING='[]'
for td in $(jq -r '[.[]] | unique | .[]' <<<"$REVMAP"); do
  if [ "$(aws ecs describe-task-definition --task-definition "$td" --output json | jq '[.taskDefinition.containerDefinitions[0].environment[]? | select(.name == "FAIL_HEALTH" and .value == "true")] | length')" != "0" ]; then
    FAILING=$(jq --arg td "$td" '. + [$td]' <<<"$FAILING")
  fi
done
EVENTS=$(s '.events')
# Version 2: the first successful deployment of the revision the service runs now, which replaced an earlier revision
V2=$(jq --argjson m "$REVMAP" --arg td "$CURRENT" '[.serviceDeployments | sort_by(.createdAt)[]
  | select(.status == "SUCCESSFUL" and $m[.targetServiceRevision.arn] == $td)][0] // empty' <<<"$SDJ")
if [ -z "$V2" ]; then
  fail "version 2: no successful deployment of $REV yet (run deploy.sh 1.6.0)"
else
  FROM=$(jq -r --argjson m "$REVMAP" '[.sourceServiceRevisions[]?.arn | $m[.] | split("/")[1]] | join(", ")' <<<"$V2")
  UNHEALTHY=$(jq -r --argjson ev "$EVENTS" "$EPOCH"' (.startedAt // .createdAt | epoch) as $a | ((.finishedAt // .updatedAt) | epoch) as $b
    | [$ev[] | select((.createdAt | epoch) >= $a and (.createdAt | epoch) <= $b + 5)
      | select(.message | test("unhealthy in|failed container health checks|failed ELB health checks"))] | length' <<<"$V2")
  check "$([ -n "$FROM" ] && [ "$UNHEALTHY" = 0 ] && [ "$(jq -r '.deploymentCircuitBreaker.failureCount // 0' <<<"$V2")" = 0 ] && echo 1)" \
    "version 2: $REV replaced $FROM with no failed health checks (circuit breaker count 0, no unhealthy-task events)" \
    "version 2: $REV replaced ${FROM:-nothing} with $UNHEALTHY health check failure event(s) and a circuit breaker count of $(jq -r '.deploymentCircuitBreaker.failureCount // 0' <<<"$V2")"
fi
# Version 3: the newest deployment of a revision with FAIL_HEALTH=true
V3=$(jq --argjson m "$REVMAP" --argjson f "$FAILING" '[.serviceDeployments | sort_by(.createdAt)[]
  | select(($m[.targetServiceRevision.arn] // "") as $td | any($f[]; . == $td))] | last // empty' <<<"$SDJ")
if [ -z "$V3" ]; then
  fail "version 3: no deployment with FAIL_HEALTH=true yet (run deploy.sh 1.6.0 --fail-health)"
else
  V3_TD=$(jq -r --argjson m "$REVMAP" '$m[.targetServiceRevision.arn] | split("/")[1]' <<<"$V3")
  BACK=$(jq -r --argjson m "$REVMAP" '$m[.rollback.serviceRevisionArn // ""] // "" | split("/") | .[1] // ""' <<<"$V3")
  check "$([ "$(jq -r .status <<<"$V3")" = ROLLBACK_SUCCESSFUL ] && [ "$BACK" = "$REV" ] && echo 1)" \
    "version 3: $V3_TD failed and was rolled back to $BACK ($(jq -r '"circuit breaker \(.deploymentCircuitBreaker.status // "-"), \(.deploymentCircuitBreaker.failureCount // "?") failed tasks, threshold \(.deploymentCircuitBreaker.threshold // "?")"' <<<"$V3"))" \
    "version 3: $V3_TD ended $(jq -r .status <<<"$V3")$(jq -r 'if .statusReason then " (" + .statusReason + ")" else "" end' <<<"$V3")$([ -n "$BACK" ] && echo ", rolled back to $BACK"); expected ROLLBACK_SUCCESSFUL to $REV"
  FAILED_EVENT=$(jq -r --argjson ev "$EVENTS" "$EPOCH"' (.startedAt // .createdAt | epoch) as $a
    | [$ev[] | select((.createdAt | epoch) >= $a - 1 and (.message | test("deployment failed")))] | last | .message // empty' <<<"$V3")
  HEALTH_EVENTS=$(jq -r --argjson ev "$EVENTS" "$EPOCH"' (.startedAt // .createdAt | epoch) as $a
    | [$ev[] | select((.createdAt | epoch) >= $a - 1 and (.message | test("unhealthy in|failed container health checks|failed ELB health checks")))] | length' <<<"$V3")
  check "$([ -n "$FAILED_EVENT" ] && [ "$HEALTH_EVENTS" -gt 0 ] && echo 1)" \
    "service events: $HEALTH_EVENTS health check failure(s), then \"${FAILED_EVENT#(service kl-catalogue) }\"" \
    "service events: no \"deployment failed\" event after version 3 started (the 100 newest events are kept; run verify.sh soon after the rollback)"
fi
finish
