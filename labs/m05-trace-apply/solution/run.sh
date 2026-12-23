#!/usr/bin/env bash
# Reference solution for lab05 "Trace one kubectl apply". Runs every step of the
# lab and saves the evidence that ../verify.sh checks. Safe to re-run: it
# deletes and re-creates the trace Pod each time.
#   ./solution/run.sh        (from the lab folder or anywhere else)
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab="$(cd "$here/.." && pwd)"
source "$lab/../infra/lib.sh"
# Ignore personal kuberc preferences (for example interactive delete or a v1 file
# that kubectl 1.37 cannot read) so the script behaves the same for everyone.
export KUBERC=off
need docker kind kubectl jq

ns=seatsaathi-dev
pod=seat-search-trace
cp_node=ss-local-control-plane
audit_log=/var/log/kubernetes/audit/kube-apiserver-audit.log
ev="$lab/evidence"
mkdir -p "$ev"
step() { printf '\n== %s\n' "$*"; }

step "1. Create ss-local with API server auditing"
"$lab/start-cluster.sh"

step "2. Build the seat-search image and push it to localhost:5001"
"$lab/../apps/build-images.sh" seat-search

step "3. The control plane as Pods and Leases"
kubectl get pods -n kube-system -o wide --field-selector spec.nodeName="$cp_node"
kubectl get leases -n kube-system

step "4. Apply the gated Pod and save it before binding"
kubectl create namespace "$ns" --dry-run=client -o yaml | kubectl apply -f -
kubectl delete pod "$pod" -n "$ns" --ignore-not-found --wait=true --timeout=120s
kubectl apply -f "$here/seat-search-trace.yaml"
kubectl get pod "$pod" -n "$ns" -o wide
kubectl get pod "$pod" -n "$ns" -o yaml >"$ev/01-before-binding.yaml"

step "5. Find the Pod in etcd from inside the control-plane node"
"$lab/node-etcdctl.sh" get /registry/pods --prefix --keys-only | grep -v '^$' | tee "$ev/05-etcd-keys.txt"

step "6. Remove the scheduling gate and save the Pod after binding"
kubectl patch pod "$pod" -n "$ns" --type=json -p='[{"op":"remove","path":"/spec/schedulingGates"}]'
kubectl wait pod/"$pod" -n "$ns" --for=condition=PodScheduled --timeout=60s
kubectl get pod "$pod" -n "$ns" -o yaml >"$ev/02-after-binding.yaml"

step "7. Wait for the kubelet to run it and save it again"
kubectl wait pod/"$pod" -n "$ns" --for=jsonpath='{.status.phase}'=Running --timeout=180s
kubectl get pod "$pod" -n "$ns" -o wide
kubectl get pod "$pod" -n "$ns" -o yaml >"$ev/03-running.yaml"

step "8. Scheduler and kubelet events"
kubectl events -n "$ns" --for pod/"$pod" | tee "$ev/04-events.txt"

step "9. This Pod's audit trail"
docker exec "$cp_node" cat "$audit_log" \
  | jq -c --arg ns "$ns" --arg pod "$pod" '
      select(.objectRef.namespace == $ns and .objectRef.name == $pod)
      | {time: .stageTimestamp, user: .user.username, verb,
         resource: (.objectRef.resource + (if .objectRef.subresource then "/" + .objectRef.subresource else "" end)),
         code: .responseStatus.code}' \
  | tee "$ev/06-audit-trace.txt"
echo "Authorisation and admission annotations on the create request:"
docker exec "$cp_node" cat "$audit_log" \
  | jq -c --arg ns "$ns" --arg pod "$pod" '
      select(.objectRef.namespace == $ns and .objectRef.name == $pod and .verb == "create" and .objectRef.subresource == null)
      | .annotations' | tail -n 1

step "10. The node's view through the CRI"
node="$(kubectl get pod "$pod" -n "$ns" -o jsonpath='{.spec.nodeName}')"
{ docker exec "$node" crictl pods --name "$pod"; docker exec "$node" crictl ps --name seat-search; } | tee "$ev/07-node-crictl.txt"
echo "Recent kubelet log lines about the Pod (the kubelet logs little for healthy Pods):"
docker exec "$node" journalctl -u kubelet --no-pager --since "-15min" | grep -F "$pod" | tail -n 5 || true

step "11. resourceVersion and the etcd revision"
kubectl get pod "$pod" -n "$ns" -o jsonpath='resourceVersion={.metadata.resourceVersion}{"\n"}'
"$lab/node-etcdctl.sh" get "/registry/pods/$ns/$pod" -w json | jq '.kvs[0] | {create_revision, mod_revision, version}'

echo
echo "Evidence is in $ev. Record your two-minute explanation (starter/explanation-outline.md), then run ./verify.sh."
