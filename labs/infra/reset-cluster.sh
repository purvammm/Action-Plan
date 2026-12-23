#!/usr/bin/env bash
# reset-cluster.sh: return a kind cluster to a clean state. CI runs it before
# every `kind` example; you can run it after a messy session instead of
# recreating the cluster.
#   labs/infra/reset-cluster.sh          asks first, unless CI=true
#   labs/infra/reset-cluster.sh --yes    no question
# It works on the current kubectl context, which must be a kind-* context
# (anything else is refused, so a real cluster is never touched by mistake), and:
#   1. deletes every namespace except default, kube-system, kube-public,
#      kube-node-lease and local-path-storage (kind's storage provisioner);
#   2. deletes the workloads, Services, configuration, RBAC and policy objects
#      in default, keeping what Kubernetes itself maintains there (the
#      kubernetes Service, the default ServiceAccount, kube-root-ca.crt);
#   3. deletes cluster-scoped objects the course's examples create
#      (PriorityClasses, ClusterRoles and bindings, StorageClasses, admission
#      policies, IngressClasses, RuntimeClasses, CRDs, PersistentVolumes) when
#      they are labelled app.kubernetes.io/part-of=seatsaathi or named seatsaathi*;
#   4. waits up to 3 minutes for the namespaces to finish terminating.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$here/lib.sh"

say() { printf 'reset-cluster: %s\n' "$*"; }
die() { printf 'reset-cluster: ERROR: %s\n' "$*" >&2; exit 1; }

yes=0
for arg in "$@"; do
  case $arg in
    --yes | -y) yes=1 ;;
    -h | --help) echo "Usage: $(basename "$0") [--yes]"; exit 0 ;;
    *) die "unknown argument $arg (the only option is --yes)" ;;
  esac
done

need kubectl
ctx=$(kubectl config current-context 2>/dev/null || true)
[ -n "$ctx" ] || die "kubectl has no current context; create a cluster with $here/kind-up.sh"
case $ctx in
  kind-*) ;;
  *) die "the current context is '$ctx', not a kind cluster. This script only resets kind clusters." ;;
esac
k() { kubectl --context "$ctx" "$@"; }
k get --raw /readyz >/dev/null 2>&1 || die "the API server for $ctx does not answer; is the cluster running? ($here/kind-up.sh)"

if [ "${CI:-}" != true ] && [ "$yes" -eq 0 ]; then
  if [ -t 0 ]; then
    printf 'Delete every non-system namespace and everything in default on %s? [y/N] ' "$ctx"
    read -r answer
    case $answer in
      y | Y | yes | YES) ;;
      *) say "nothing changed"; exit 1 ;;
    esac
  else
    die "not in CI and no terminal to ask: pass --yes to reset $ctx"
  fi
fi

# ---------------------------------------------------------------- 1. namespaces
keep=" default kube-system kube-public kube-node-lease local-path-storage "
doomed=""
for ns in $(k get namespaces -o jsonpath='{.items[*].metadata.name}'); do
  case $keep in
    *" $ns "*) ;;
    *) doomed="$doomed $ns" ;;
  esac
done
if [ -n "$doomed" ]; then
  say "deleting namespaces:$doomed"
  # shellcheck disable=SC2086
  k delete namespace $doomed --wait=false >/dev/null
else
  say "no namespaces to delete"
fi

# ---------------------------------------------------------------- 2. default
k -n default delete \
  deployments,replicasets,statefulsets,daemonsets,jobs,cronjobs,pods,horizontalpodautoscalers,poddisruptionbudgets,persistentvolumeclaims,secrets,roles,rolebindings,networkpolicies,ingresses,resourcequotas,limitranges,leases \
  --all --ignore-not-found --wait=false >/dev/null
k -n default delete services,endpointslices --field-selector metadata.name!=kubernetes --ignore-not-found --wait=false >/dev/null
k -n default delete configmaps --field-selector metadata.name!=kube-root-ca.crt --ignore-not-found --wait=false >/dev/null
k -n default delete serviceaccounts --field-selector metadata.name!=default --ignore-not-found --wait=false >/dev/null
say "cleared the default namespace"

# ---------------------------------------------------------------- 3. cluster-scoped
kinds=priorityclasses,clusterroles,clusterrolebindings,storageclasses,validatingadmissionpolicies,validatingadmissionpolicybindings,ingressclasses,runtimeclasses,customresourcedefinitions,persistentvolumes
k delete "$kinds" -l app.kubernetes.io/part-of=seatsaathi --ignore-not-found --wait=false >/dev/null
named=""
for obj in $(k get "$kinds" -o name); do
  case $obj in
    */seatsaathi*) named="$named $obj" ;;
  esac
done
if [ -n "$named" ]; then
  # shellcheck disable=SC2086
  k delete $named --ignore-not-found --wait=false >/dev/null
fi
say "removed cluster-scoped objects labelled app.kubernetes.io/part-of=seatsaathi or named seatsaathi*${named:+:$named}"

# ---------------------------------------------------------------- 4. wait
if [ -n "$doomed" ]; then
  left=""
  for _ in $(seq 1 90); do
    left=""
    for ns in $doomed; do
      if k get namespace "$ns" >/dev/null 2>&1; then left="$left $ns"; fi
    done
    [ -z "$left" ] && break
    sleep 2
  done
  if [ -n "$left" ]; then
    say "still terminating after 3 minutes:$left"
    say "check what blocks them with: kubectl get namespace NAME -o jsonpath='{.status.conditions}'"
    exit 1
  fi
fi
say "done: $ctx is clean"
