#!/usr/bin/env bash
# Reference solution for lab07 "SeatSaathi's workloads on kind". Runs every step
# of the lab with the files in this folder and saves the evidence that
# ../verify.sh checks. About 15 minutes with a warm image cache, of which the
# load test takes 4. Safe to re-run: it keeps the PostgreSQL Secret and data,
# and re-creates the Job and the manual settlement run.
#   ./solution/run.sh        (from the lab folder or anywhere else)
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab="$(cd "$here/.." && pwd)"
source "$lab/../infra/lib.sh"
export KUBERC=off
need docker kind kubectl jq curl k6 python3

ns=seatsaathi-prod
ev="$lab/evidence"
mkdir -p "$ev"
step() { printf '\n== %s\n' "$*"; }

step "1. Start ss-local and build the images"
"$lab/../infra/kind-up.sh" --config "$lab/kind-config.yaml"
"$lab/../apps/build-images.sh" seat-search booking-api ticket-pdf-worker settlement

step "2. PostgreSQL as a StatefulSet"
kubectl apply -f "$here/00-namespaces.yaml"
if ! kubectl get secret postgres-credentials -n "$ns" >/dev/null 2>&1; then
  password="$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
  kubectl create secret generic postgres-credentials -n "$ns" \
    --from-literal=username=seatsaathi --from-literal=password="$password"
fi
kubectl apply -f "$here/10-postgres.yaml"
kubectl rollout status statefulset/postgres -n "$ns" --timeout=300s
kubectl get pods,pvc -n "$ns" -l app.kubernetes.io/name=postgres

step "3. Valkey, booking-api and seat-search, with PodDisruptionBudgets"
kubectl apply -f "$here/20-valkey.yaml" -f "$here/30-booking-api.yaml" -f "$here/40-seat-search.yaml"
for d in valkey booking-api seat-search; do
  kubectl rollout status deployment/"$d" -n "$ns" --timeout=420s
done
kubectl get deployments,pdb -n "$ns"
curl -fsS "http://127.0.0.1:30080/api/seats?route=BLR-PNQ&date=2027-03-14" | head -c 300
echo

step "4. A log agent on every node"
kubectl apply -f "$here/50-node-log-agent.yaml"
kubectl rollout status daemonset/node-log-agent -n monitoring --timeout=180s
kubectl get pods -n monitoring -o wide

step "5. The Holi tickets as an indexed Job"
kubectl create configmap holi-ticket-renderer -n "$ns" --from-file=render_batch.py="$here/render_batch.py" \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl delete job holi-tickets -n "$ns" --ignore-not-found --wait=true
kubectl apply -f "$here/60-holi-tickets.yaml"
kubectl wait --for=condition=Complete job/holi-tickets -n "$ns" --timeout=300s
kubectl logs -n "$ns" -l batch.kubernetes.io/job-name=holi-tickets --prefix

step "6. nightly-settlement in IST, and a manual test run"
kubectl apply -f "$here/70-nightly-settlement.yaml"
kubectl get cronjob nightly-settlement -n "$ns"
kubectl delete job settlement-test -n "$ns" --ignore-not-found --wait=true
kubectl create job settlement-test --from=cronjob/nightly-settlement -n "$ns"

step "7. Load on, then ship the broken release r2"
"$lab/load.sh" start 4m
sleep 20
kubectl apply -f "$lab/releases/seat-search-r2.yaml"
kubectl rollout status deployment/seat-search -n "$ns" --timeout=240s 2>&1 | tee "$ev/stalled-rollout.txt" || true

step "8. Diagnose the stall"
kubectl get rs,pods -n "$ns" -l app.kubernetes.io/name=seat-search
kubectl get deployment seat-search -n "$ns" -o jsonpath='{range .status.conditions[*]}{.type}={.status} ({.reason}){"\n"}{end}'
kubectl events -n "$ns" --types=Warning | grep 'Readiness probe failed' | tail -n 3 | tee "$ev/readiness-events.txt" || true

step "9. Roll back under load and make the manifests agree"
kubectl rollout undo deployment/seat-search -n "$ns"
date -u +%s >"$ev/rollback-at"
kubectl rollout status deployment/seat-search -n "$ns" --timeout=180s
kubectl apply -f "$here/40-seat-search.yaml"
kubectl rollout history deployment/seat-search -n "$ns"
"$lab/load.sh" wait

echo
echo "Evidence is in $ev. Now run ./verify.sh"
