#!/usr/bin/env bash
# Create the ss-local kind cluster for lab05: one control plane, two workers and
# API server auditing (see kind-config.yaml and audit/audit-policy.yaml).
#   ./start-cluster.sh            (works from any directory)
# Safe to re-run: an existing ss-local that already has auditing is reused.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"
# Ignore personal kuberc preferences (for example interactive delete or a v1 file
# that kubectl 1.37 cannot read) so the script behaves the same for everyone.
export KUBERC=off
need docker kind kubectl

name=ss-local
cp_node="$name-control-plane"
policy="$here/audit/audit-policy.yaml"
audit_log=/var/log/kubernetes/audit/kube-apiserver-audit.log
[[ -s "$policy" ]] || { echo "Missing audit policy: $policy" >&2; exit 1; }

# kind resolves a relative extraMounts hostPath from the current directory, not
# from the config file, so give it a copy of the config with an absolute path.
cfg="$(mktemp "${TMPDIR:-/tmp}/kind-lab05.XXXXXX")"
trap 'rm -f "$cfg"' EXIT
sed "s|hostPath: ./audit|hostPath: $here/audit|" "$here/kind-config.yaml" >"$cfg"

if kind get clusters 2>/dev/null | grep -qx "$name"; then
  if docker exec "$cp_node" test -s /etc/kubernetes/audit/audit-policy.yaml 2>/dev/null; then
    echo "Cluster $name already exists with lab05 auditing; reusing it."
  else
    echo "Cluster $name already exists but was created without the lab05 audit settings." >&2
    echo "Delete it first (./cleanup.sh, or kind delete cluster --name $name), then run this script again." >&2
    exit 1
  fi
fi

echo "Creating or updating $name from kind-config.yaml (audit policy from $here/audit)"
"$here/../infra/kind-up.sh" --config "$cfg" --name "$name"
kubectl config use-context "kind-$name" >/dev/null

echo "Waiting for the API server to write its audit log"
for _ in $(seq 1 60); do
  docker exec "$cp_node" test -s "$audit_log" 2>/dev/null && break
  sleep 2
done
if ! docker exec "$cp_node" test -s "$audit_log" 2>/dev/null; then
  echo "No audit log at $audit_log on $cp_node after 2 minutes." >&2
  echo "Check: docker exec $cp_node grep audit /etc/kubernetes/manifests/kube-apiserver.yaml" >&2
  exit 1
fi
echo "Audit flags in the API server's static Pod manifest:"
docker exec "$cp_node" grep -E -- '--audit-' /etc/kubernetes/manifests/kube-apiserver.yaml
kubectl get nodes -o wide
