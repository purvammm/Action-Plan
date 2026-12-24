#!/usr/bin/env bash
# verify.sh for lab07 "SeatSaathi's workloads on kind". Checks every workload,
# the evidence of the stalled rollout and its rollback under load, and that the
# cluster really reads nightly-settlement's schedule in IST. Prints PASS or FAIL
# for each check and ends with PASS or FAIL (exit code 0 or 1).
# It takes about two minutes, because it waits for a probe CronJob to fire at
# the next IST minute.
#   ./verify.sh              (Windows: .\verify.ps1)
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"
export KUBERC=off
need kind kubectl jq python3 curl

ns=seatsaathi-prod
ev="$here/evidence"
get() { kubectl get "$@" 2>/dev/null; }

# --- the cluster -------------------------------------------------------------
check "kind cluster ss-local exists" bash -c 'kind get clusters 2>/dev/null | grep -qx ss-local'
ctx="$(kctx 2>/dev/null || true)"
if [[ "$ctx" == "kind-ss-local" ]]; then pass "kubectl context is kind-ss-local"
else fail "kubectl context is '${ctx:-none}', expected kind-ss-local (kubectl config use-context kind-ss-local)"; fi
nodes="$(get nodes --no-headers | wc -l | tr -d ' ')"
ready="$(get nodes --no-headers | awk '$2 == "Ready"' | wc -l | tr -d ' ')"
if [[ "$nodes" == 3 && "$ready" == 3 ]]; then pass "3 nodes are Ready"
else fail "expected 3 Ready nodes, found ${ready:-0} of ${nodes:-0}"; fi

# --- PostgreSQL as a StatefulSet (step 2) ------------------------------------------
sts="$(get statefulset postgres -n "$ns" -o json || true)"
if [[ -n "$sts" ]] && jq -e '.status.readyReplicas == .spec.replicas and .spec.replicas >= 1' <<<"$sts" >/dev/null 2>&1; then
  pass "StatefulSet postgres: all replicas ready"
else fail "StatefulSet postgres is missing or not ready (kubectl get statefulset,pods,pvc -n $ns)"; fi
if [[ "$(get service postgres -n "$ns" -o jsonpath='{.spec.clusterIP}')" == None ]] && jq -e '.spec.serviceName == "postgres"' <<<"$sts" >/dev/null 2>&1; then
  pass "postgres has a headless Service named in spec.serviceName"
else fail "Service postgres must have clusterIP: None and be the StatefulSet's serviceName"; fi
pvc="$(get pvc data-postgres-0 -n "$ns" -o jsonpath='{.status.phase} {.spec.storageClassName}')"
if [[ "$pvc" == "Bound standard" ]]; then pass "claim data-postgres-0 from the volumeClaimTemplate is Bound (StorageClass standard)"
else fail "claim data-postgres-0: '${pvc:-missing}', expected 'Bound standard' (did you add the volumeClaimTemplate named data?)"; fi
applied="$(jq -r '.metadata.annotations["kubectl.kubernetes.io/last-applied-configuration"] // ""' <<<"$sts" 2>/dev/null)"
ssa="$(jq -r '[.metadata.managedFields[]? | select(.operation == "Apply") | .fieldsV1 | tostring] | join(" ")' <<<"$sts" 2>/dev/null)"
if grep -q persistentVolumeClaimRetentionPolicy <<<"$applied$ssa"; then pass "postgres sets persistentVolumeClaimRetentionPolicy explicitly"
else fail "persistentVolumeClaimRetentionPolicy is not in your applied manifest (the server's Retain default does not count; add it and kubectl apply again)"; fi
if kubectl exec -n "$ns" postgres-0 -c postgres -- sh -c 'pg_isready -h 127.0.0.1 -U "$POSTGRES_USER" -d seatsaathi' >/dev/null 2>&1; then
  pass "pg_isready in postgres-0: accepting connections"
else fail "pg_isready in postgres-0 failed (kubectl logs postgres-0 -n $ns)"; fi

# --- Deployments and PDBs (step 3) -----------------------------------------------
deploy_ok() { # name replicas
  get deployment "$1" -n "$ns" -o json | jq -e --argjson n "$2" \
    '.status.availableReplicas == $n and .status.updatedReplicas == $n and .spec.replicas == $n' >/dev/null 2>&1
}
if deploy_ok valkey 1; then pass "Deployment valkey: 1/1 available"
else fail "Deployment valkey is not available (kubectl describe deployment valkey -n $ns)"; fi
for d in booking-api:2 seat-search:3; do
  name=${d%%:*} n=${d##*:}
  if deploy_ok "$name" "$n"; then pass "Deployment $name: $n/$n available and up to date"
  else fail "Deployment $name is not $n/$n available and up to date (kubectl get deployment,rs,pods -n $ns -l app.kubernetes.io/name=$name)"; fi
  strat="$(get deployment "$name" -n "$ns" -o jsonpath='{.spec.strategy.rollingUpdate.maxSurge}/{.spec.strategy.rollingUpdate.maxUnavailable}')"
  if [[ "$strat" == "1/0" ]]; then pass "Deployment $name rolls out with maxSurge 1 and maxUnavailable 0"
  else fail "Deployment $name: maxSurge/maxUnavailable is '${strat:-unset}', expected 1/0"; fi
  pdb="$(get pdb "$name" -n "$ns" -o jsonpath='{.spec.maxUnavailable}/{.spec.unhealthyPodEvictionPolicy}')"
  if [[ "$pdb" == "1/AlwaysAllow" ]]; then pass "PodDisruptionBudget $name: maxUnavailable 1, unhealthy Pods always evictable"
  else fail "PodDisruptionBudget $name: '${pdb:-missing}', expected maxUnavailable 1 and unhealthyPodEvictionPolicy AlwaysAllow"; fi
done
timing="$(get deployment seat-search -n "$ns" -o jsonpath='{.spec.minReadySeconds} {.spec.progressDeadlineSeconds}')"
read -r mrs pds <<<"${timing:-0 0}"
if [[ "${mrs:-0}" -ge 5 && "${pds:-0}" -ge 60 && "${pds:-0}" -le 600 ]]; then pass "seat-search: minReadySeconds $mrs, progressDeadlineSeconds $pds"
else fail "seat-search: minReadySeconds '${mrs:-}' (need 5 or more) and progressDeadlineSeconds '${pds:-}' (need 60 to 600)"; fi
code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 'http://127.0.0.1:30080/api/seats?route=BLR-PNQ&date=2027-03-14' 2>/dev/null)"
if [[ "$code" == 200 ]]; then pass "seat-search answers 200 on http://127.0.0.1:30080/api/seats"
else fail "GET http://127.0.0.1:30080/api/seats?route=BLR-PNQ&date=2027-03-14 returned '${code:-nothing}', expected 200"; fi

# --- the stalled release and the rollback (steps 7 to 9) ---------------------------
path="$(get deployment seat-search -n "$ns" -o jsonpath='{.spec.template.spec.containers[0].readinessProbe.httpGet.path}')"
if [[ "$path" == /actuator/health/readiness ]]; then pass "seat-search's current template probes /actuator/health/readiness"
else fail "seat-search's current readiness path is '${path:-unset}' (roll back with kubectl rollout undo, step 9)"; fi
bad="$(get rs -n "$ns" -l app.kubernetes.io/name=seat-search -o json | jq -r '[.items[] | select(.spec.template.spec.containers[0].readinessProbe.httpGet.path == "/actuator/health/ready")][0] | select(. != null) | "\(.metadata.annotations["deployment.kubernetes.io/revision"]) \(.spec.replicas)"' 2>/dev/null)"
cur="$(get deployment seat-search -n "$ns" -o jsonpath='{.metadata.annotations.deployment\.kubernetes\.io/revision}')"
read -r bad_rev bad_replicas <<<"${bad:-0 -1}"
if [[ "$bad_rev" -gt 0 && "$bad_replicas" == 0 && "${cur:-0}" -gt "$bad_rev" ]]; then
  pass "the broken release r2 is kept as revision $bad_rev with 0 replicas, and revision $cur rolled it back"
else fail "no rolled-back r2 ReplicaSet found (apply releases/seat-search-r2.yaml, let it stall, then kubectl rollout undo)"; fi
if grep -q 'exceeded its progress deadline' "$ev/stalled-rollout.txt" 2>/dev/null; then pass "evidence: stalled-rollout.txt shows the progress deadline was exceeded"
else fail "evidence: stalled-rollout.txt is missing or does not say 'exceeded its progress deadline' (step 7)"; fi
k6code="$(cat "$ev/k6-exit-code" 2>/dev/null || true)"
if [[ "$k6code" == 0 ]]; then pass "k6 zero-downtime run ended with exit code 0: no failed requests"
else fail "k6 exit code is '${k6code:-missing}' (see evidence/k6-rollback.txt; ./load.sh wait)"; fi
t0="$(cat "$ev/k6-started-at" 2>/dev/null || echo 0)"
t1="$(cat "$ev/k6-finished-at" 2>/dev/null || echo 0)"
tr="$(cat "$ev/rollback-at" 2>/dev/null || echo -1)"
if [[ "$t0" -gt 0 && "$tr" -gt "$t0" && "$t1" -gt "$tr" ]]; then pass "the rollback ran $((tr - t0)) s into the $((t1 - t0)) s k6 run"
else fail "evidence: rollback-at is not inside the k6 run (start the load first, then roll back while it runs)"; fi

# --- the log agent DaemonSet (step 4) ------------------------------------------------
ds="$(get daemonset node-log-agent -n monitoring -o json || true)"
desired="$(jq -r '.status.desiredNumberScheduled // 0' <<<"${ds:-{\}}" 2>/dev/null)"
avail="$(jq -r '.status.numberAvailable // 0' <<<"${ds:-{\}}" 2>/dev/null)"
if [[ "${desired:-0}" == "$nodes" && "${avail:-0}" == "$nodes" ]]; then pass "DaemonSet node-log-agent: $avail/$nodes nodes have an available agent"
else fail "DaemonSet node-log-agent: ${avail:-0} available, ${desired:-0} desired, $nodes nodes (does it tolerate the control-plane taint?)"; fi
if get pods -n monitoring -l app.kubernetes.io/name=node-log-agent --field-selector spec.nodeName=ss-local-control-plane -o name | grep -q .; then
  pass "an agent runs on ss-local-control-plane"
else fail "no agent on ss-local-control-plane (add the node-role.kubernetes.io/control-plane toleration)"; fi
if jq -e '[.spec.template.spec.containers[0].volumeMounts[]? | select(.mountPath == "/var/log")][0].readOnly == true' <<<"${ds:-{\}}" >/dev/null 2>&1; then
  pass "the agent mounts the node's /var/log read-only"
else fail "the agent must mount /var/log with readOnly: true"; fi
wait_for "an agent reports SeatSaathi container logs" 60 bash -c \
  "kubectl logs -n monitoring -l app.kubernetes.io/name=node-log-agent --tail=40 --prefix 2>/dev/null | grep -q '_seatsaathi-prod_'"

# --- the indexed Job (step 5) --------------------------------------------------------
job="$(get job holi-tickets -n "$ns" -o json || true)"
if [[ -n "$job" ]] && jq -e '.spec.completionMode == "Indexed" and .spec.completions == 4 and .spec.parallelism == 2' <<<"$job" >/dev/null 2>&1; then
  pass "Job holi-tickets is Indexed with 4 completions, 2 at a time"
else fail "Job holi-tickets is missing or not Indexed with completions 4 and parallelism 2 (deleted by its TTL? re-apply it)"; fi
if jq -e '.status.completedIndexes == "0-3" and any(.status.conditions[]?; .type == "Complete" and .status == "True")' <<<"${job:-{\}}" >/dev/null 2>&1; then
  pass "Job holi-tickets is Complete with completedIndexes 0-3"
else fail "Job holi-tickets has not completed every index (kubectl get pods -n $ns -l batch.kubernetes.io/job-name=holi-tickets)"; fi
if jq -e 'any(.spec.podFailurePolicy.rules[]?; .action == "FailIndex" and (.onExitCodes.values // [] | index(42) != null)) and .spec.backoffLimitPerIndex == 2' <<<"${job:-{\}}" >/dev/null 2>&1; then
  pass "holi-tickets fails an index at once on exit code 42 and retries others twice per index"
else fail "holi-tickets needs backoffLimitPerIndex 2 and a FailIndex rule for exit code 42"; fi
log2="$(kubectl logs -n "$ns" -l batch.kubernetes.io/job-name=holi-tickets,batch.kubernetes.io/job-completion-index=2 --tail=5 2>/dev/null)"
if grep -q 'route=HYD-BLR' <<<"$log2"; then pass "index 2 rendered the HYD-BLR tickets"
else fail "the logs of index 2 do not show route=HYD-BLR"; fi

# --- the CronJob in IST (step 6) ------------------------------------------------------
cj="$(get cronjob nightly-settlement -n "$ns" -o json || true)"
if [[ -n "$cj" ]] && jq -e '.spec.schedule == "30 1 * * *" and .spec.timeZone == "Asia/Kolkata"' <<<"$cj" >/dev/null 2>&1; then
  pass "CronJob nightly-settlement runs at 30 1 * * * in Asia/Kolkata"
else fail "CronJob nightly-settlement needs schedule \"30 1 * * *\" and timeZone Asia/Kolkata"; fi
if jq -e '.spec.concurrencyPolicy == "Forbid" and (.spec.startingDeadlineSeconds // 0) >= 10 and .spec.failedJobsHistoryLimit == 3 and .spec.successfulJobsHistoryLimit == 3 and (.spec.jobTemplate.spec.activeDeadlineSeconds // 0) > 0' <<<"${cj:-{\}}" >/dev/null 2>&1; then
  pass "nightly-settlement: Forbid, a starting deadline, history 3 and 3, and an active deadline"
else fail "nightly-settlement needs concurrencyPolicy Forbid, startingDeadlineSeconds, both history limits at 3 and jobTemplate activeDeadlineSeconds"; fi

# The probe: a CronJob with the same time zone, scheduled for the next IST
# minute. Its Job is created suspended, so no Pod ever starts. The scheduled-
# timestamp annotation shows which instant the controller chose.
probe=ist-clock-check
kubectl delete cronjob "$probe" -n "$ns" --ignore-not-found >/dev/null 2>&1
kubectl delete jobs -n "$ns" -l app.kubernetes.io/name="$probe" --ignore-not-found >/dev/null 2>&1
read -r pmin phour pexpect <<<"$(python3 -c 'from datetime import datetime, timedelta; from zoneinfo import ZoneInfo
t = (datetime.now(ZoneInfo("Asia/Kolkata")) + timedelta(seconds=90)).replace(second=0, microsecond=0)
print(t.minute, t.hour, t.isoformat())')"
if [[ -n "${pexpect:-}" ]] && kubectl apply -f - >/dev/null 2>&1 <<EOF
apiVersion: batch/v1
kind: CronJob
metadata:
  name: $probe
  namespace: $ns
  labels: {app.kubernetes.io/name: $probe, app.kubernetes.io/part-of: seatsaathi}
spec:
  schedule: "$pmin $phour * * *"
  timeZone: Asia/Kolkata
  jobTemplate:
    metadata:
      labels: {app.kubernetes.io/name: $probe}
    spec:
      suspend: true
      template:
        spec:
          restartPolicy: Never
          containers:
            - {name: noop, image: busybox:1.37, command: ["true"]}
EOF
then
  echo "INFO: waiting up to 150 s for the probe CronJob to fire at $pexpect"
  got=""
  for _ in $(seq 1 75); do
    got="$(get jobs -n "$ns" -l app.kubernetes.io/name="$probe" -o jsonpath='{.items[0].metadata.annotations.batch\.kubernetes\.io/cronjob-scheduled-timestamp}')"
    [[ -n "$got" ]] && break
    sleep 2
  done
  if [[ "$got" == "$pexpect" ]]; then pass "the cluster fires Asia/Kolkata schedules at IST wall-clock time ($got)"
  else fail "probe CronJob: expected a Job scheduled at $pexpect, got '${got:-none}'"; fi
else
  fail "could not create the IST probe CronJob (is python3 3.9 or newer installed?)"
fi
kubectl delete cronjob "$probe" -n "$ns" --ignore-not-found >/dev/null 2>&1
kubectl delete jobs -n "$ns" -l app.kubernetes.io/name="$probe" --ignore-not-found >/dev/null 2>&1

next="$(python3 -c 'from datetime import datetime, timedelta, timezone; from zoneinfo import ZoneInfo
ist = ZoneInfo("Asia/Kolkata"); now = datetime.now(ist)
run = now.replace(hour=1, minute=30, second=0, microsecond=0)
run = run if run > now else run + timedelta(days=1)
print(run.strftime("%Y-%m-%d %H:%M IST"), "=", run.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"))' 2>/dev/null)"
[[ -n "$next" ]] && echo "INFO: next nightly-settlement run: $next"
if get job settlement-test -n "$ns" >/dev/null; then
  echo "INFO: manual run settlement-test: $(get job settlement-test -n "$ns" -o jsonpath='succeeded={.status.succeeded} failed={.status.failed} active={.status.active}')"
fi
summary
