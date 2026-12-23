#!/usr/bin/env bash
# verify.sh for lab05 "Trace one kubectl apply". Checks the cluster, the audit
# trail, etcd, the Pod and the evidence files you saved; prints PASS or FAIL for
# each check and ends with PASS or FAIL (exit code 0 or 1).
#   ./verify.sh              (Windows: .\verify.ps1)
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"
# Ignore personal kuberc preferences (for example interactive delete or a v1 file
# that kubectl 1.37 cannot read) so the script behaves the same for everyone.
export KUBERC=off
need docker kind kubectl jq

ns=seatsaathi-dev
pod=seat-search-trace
cp_node=ss-local-control-plane
audit_log=/var/log/kubernetes/audit/kube-apiserver-audit.log
ev="$here/evidence"

# --- the cluster -----------------------------------------------------------
check "kind cluster ss-local exists" bash -c 'kind get clusters 2>/dev/null | grep -qx ss-local'
ctx="$(kctx 2>/dev/null || true)"
if [[ "$ctx" == "kind-ss-local" ]]; then pass "kubectl context is kind-ss-local"
else fail "kubectl context is '${ctx:-none}', expected kind-ss-local (kubectl config use-context kind-ss-local)"; fi
ready="$(kubectl get nodes --no-headers 2>/dev/null | awk '$2 == "Ready"' | wc -l | tr -d ' ')"
if [[ "$ready" == 3 ]]; then pass "3 nodes are Ready"
else fail "expected 3 Ready nodes, found ${ready:-0}"; fi

# --- auditing ----------------------------------------------------------------
check "audit policy is mounted on $cp_node" docker exec "$cp_node" test -s /etc/kubernetes/audit/audit-policy.yaml
check "kube-apiserver runs with --audit-policy-file" docker exec "$cp_node" grep -q -- '--audit-policy-file=/etc/kubernetes/audit/audit-policy.yaml' /etc/kubernetes/manifests/kube-apiserver.yaml
trace="$(docker exec "$cp_node" cat "$audit_log" 2>/dev/null \
  | jq -c --arg ns "$ns" --arg pod "$pod" 'select(.objectRef.namespace == $ns and .objectRef.name == $pod)
      | {user: .user.username, verb, sub: (.objectRef.subresource // ""), code: .responseStatus.code}' 2>/dev/null)"
has() { [[ -n "$trace" ]] && jq -e -s "$1" <<<"$trace" >/dev/null 2>&1; }
if has 'any(.[]; (.verb == "create" or .verb == "patch") and .sub == "" and .code == 201)'; then pass "audit log: $pod was created (201 Created)"
else fail "audit log: no create event with code 201 for $ns/$pod (was the cluster created with ./start-cluster.sh?)"; fi
if has 'any(.[]; .verb == "create" and .sub == "binding" and .user == "system:kube-scheduler" and .code == 201)'; then pass "audit log: system:kube-scheduler created the pods/binding"
else fail "audit log: no pods/binding by system:kube-scheduler (did you remove the scheduling gate?)"; fi
if has 'any(.[]; .verb == "patch" and .sub == "status" and (.user | startswith("system:node:")))'; then pass "audit log: the kubelet (system:node:*) patched pods/status"
else fail "audit log: no pods/status patch by a system:node:* user yet"; fi

# --- etcd ----------------------------------------------------------------------
keys="$("$here/node-etcdctl.sh" get "/registry/pods/$ns/" --prefix --keys-only 2>/dev/null || true)"
if grep -qx "/registry/pods/$ns/$pod" <<<"$keys"; then pass "etcd: key /registry/pods/$ns/$pod exists"
else fail "etcd: key /registry/pods/$ns/$pod not found (run ./node-etcdctl.sh get /registry/pods --prefix --keys-only)"; fi

# --- the Pod now -----------------------------------------------------------
phase="$(kubectl get pod "$pod" -n "$ns" -o jsonpath='{.status.phase}' 2>/dev/null || true)"
node="$(kubectl get pod "$pod" -n "$ns" -o jsonpath='{.spec.nodeName}' 2>/dev/null || true)"
gates="$(kubectl get pod "$pod" -n "$ns" -o jsonpath='{.spec.schedulingGates}' 2>/dev/null || true)"
if [[ "$phase" == Running && "$node" == ss-local-worker* && -z "$gates" ]]; then pass "Pod $pod is Running on $node with no scheduling gates"
else fail "Pod $pod: phase=${phase:-missing}, node=${node:-none}, gates=${gates:-none}"; fi
if [[ -n "$node" ]] && docker exec "$node" crictl pods --name "$pod" -q 2>/dev/null | grep -q .; then pass "crictl on $node shows the Pod's sandbox"
else fail "crictl on ${node:-the node} shows no sandbox for $pod"; fi

# --- your evidence -------------------------------------------------------------
f1="$ev/01-before-binding.yaml"; f2="$ev/02-after-binding.yaml"; f3="$ev/03-running.yaml"
if [[ -s "$f1" ]] && grep -q '^  schedulingGates:' "$f1" && ! grep -q '^  nodeName:' "$f1" && grep -q '^  phase: Pending' "$f1"; then
  pass "evidence: 01-before-binding.yaml shows the gate, no nodeName and phase Pending"
else fail "evidence: 01-before-binding.yaml is missing or was saved after binding (lab step 4)"; fi
if [[ -s "$f2" ]] && grep -q '^  nodeName: ' "$f2" && ! grep -q '^  schedulingGates:' "$f2"; then pass "evidence: 02-after-binding.yaml shows spec.nodeName"
else fail "evidence: 02-after-binding.yaml is missing or has no nodeName (lab step 6)"; fi
if [[ -s "$f3" ]] && grep -q '^  phase: Running' "$f3"; then pass "evidence: 03-running.yaml shows phase Running"
else fail "evidence: 03-running.yaml is missing or not Running (lab step 7)"; fi
uid1="$(awk '/^  uid: /{print $2; exit}' "$f1" 2>/dev/null)"
uid3="$(awk '/^  uid: /{print $2; exit}' "$f3" 2>/dev/null)"
if [[ -n "$uid1" && "$uid1" == "$uid3" ]]; then pass "evidence: before and after files show the same Pod (uid $uid1)"
else fail "evidence: before and after files come from different Pods; redo lab steps 4 to 9 in one sitting"; fi
if grep -q 'Scheduled' "$ev/04-events.txt" 2>/dev/null && grep -q 'Started' "$ev/04-events.txt" 2>/dev/null; then pass "evidence: 04-events.txt has the scheduler's Scheduled and the kubelet's Started events"
else fail "evidence: 04-events.txt is missing the Scheduled or Started event (lab step 8)"; fi
if grep -qx "/registry/pods/$ns/$pod" "$ev/05-etcd-keys.txt" 2>/dev/null; then pass "evidence: 05-etcd-keys.txt lists the Pod's etcd key"
else fail "evidence: 05-etcd-keys.txt does not list /registry/pods/$ns/$pod (lab step 5)"; fi
if grep -q '"pods/binding"' "$ev/06-audit-trace.txt" 2>/dev/null && grep -q 'system:kube-scheduler' "$ev/06-audit-trace.txt" 2>/dev/null; then pass "evidence: 06-audit-trace.txt includes the scheduler's binding"
else fail "evidence: 06-audit-trace.txt is missing or has no pods/binding line (lab step 9)"; fi

echo "INFO: the two-minute spoken explanation is self-checked; tick it on the lab page."
summary
