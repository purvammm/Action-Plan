#!/usr/bin/env bash
# Run a command against a fresh, real Kubernetes 1.38 control plane (kube-apiserver,
# etcd, kube-controller-manager, kube-scheduler) whose nodes are simulated by KWOK.
#
#   tools/kwok/with-cluster.sh [--nodes kind|none|FILE.yaml] [--audit] [--metrics] [--config-extra FILE] -- COMMAND...
#
# The cluster is created, the command runs with KUBECONFIG set, and the cluster is
# deleted again, all inside this one process. That matters in sandboxes that wipe
# /tmp or kill background processes between commands.
#
# Default nodes mimic a three-node kind cluster called ss-local:
#   ss-local-control-plane (tainted NoSchedule), ss-local-worker, ss-local-worker2.
#
# Tools come from TOOLCACHE (default: ../.toolcache next to the repository), which
# tools/kwok/fetch-tools.sh fills with checksum-verified binaries.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
TOOLCACHE="${TOOLCACHE:-$(cd "$repo/.." && pwd)/.toolcache}"
NODES=kind
AUDIT=0
METRICS=0
EXTRA_CONFIG=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --nodes) NODES="$2"; shift 2 ;;
    --audit) AUDIT=1; shift ;;
    --metrics) METRICS=1; shift ;;
    --config-extra) EXTRA_CONFIG="$2"; shift 2 ;;   # extra kwokctl config documents (for example custom Stage objects)
    --) shift; break ;;
    *) break ;;
  esac
done
[[ $# -gt 0 ]] || { echo "usage: $0 [--nodes kind|none|FILE] [--audit] [--metrics] -- COMMAND..." >&2; exit 2; }

[[ -x "$TOOLCACHE/bin/kwokctl" ]] || "$here/fetch-tools.sh" >&2

work="$(mktemp -d "${TMPDIR:-/tmp}/kwok.XXXXXX")"
export HOME="$work/home" KWOK_WORKDIR="$work/kwok" KWOK_KUBE_VERSION=v1.38.0
mkdir -p "$HOME"
export PATH="$TOOLCACHE/bin:$PATH"
name="ss$$r$RANDOM"
# The sandbox has no default route, so the API server needs an explicit,
# non-loopback advertise address. Any local address works.
adv="${KWOK_ADVERTISE_ADDRESS:-$(awk '/32 host LOCAL/ {print prev} {prev=$2}' /proc/net/fib_trie 2>/dev/null | grep -v '^127\.' | head -1)}"
adv="${adv:-10.0.0.1}"

cat >"$work/kwokctl.yaml" <<EOF
apiVersion: config.kwok.x-k8s.io/v1alpha1
kind: KwokctlConfiguration
options:
  cacheDir: $TOOLCACHE/kwok-cache
  kubeApiserverBinary: $TOOLCACHE/k8s/v1.38.0/kube-apiserver
  kubeControllerManagerBinary: $TOOLCACHE/k8s/v1.38.0/kube-controller-manager
  kubeSchedulerBinary: $TOOLCACHE/k8s/v1.38.0/kube-scheduler
  kwokControllerBinary: $TOOLCACHE/bin/kwok
  etcdBinary: $TOOLCACHE/bin/etcd
componentsPatches:
- name: kube-apiserver
  extraArgs:
  - {key: advertise-address, value: "$adv"}
  - {key: endpoint-reconciler-type, value: none}
  - {key: service-cluster-ip-range, value: 10.96.0.0/16}
- name: kube-controller-manager
  extraArgs:
  - {key: node-monitor-grace-period, value: 40s}
  - {key: horizontal-pod-autoscaler-sync-period, value: 5s}
EOF

extra=()
if [[ $AUDIT == 1 ]]; then
  cat >"$work/audit.yaml" <<'EOF'
apiVersion: audit.k8s.io/v1
kind: Policy
omitStages: ["RequestReceived"]
rules:
- level: None
  users: ["system:kube-scheduler", "system:kube-controller-manager", "system:apiserver"]
  verbs: ["get", "list", "watch"]
- level: Metadata
EOF
  extra+=(--kube-audit-policy "$work/audit.yaml")
fi
[[ $METRICS == 1 ]] && extra+=(--enable metrics-server)

cleanup() {
  kwokctl delete cluster --name "$name" >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

# Several clusters may start at once (parallel recorders), so every port is
# picked at random and creation is retried on a clash.
free_port() { local p; for _ in $(seq 1 50); do p=$(( 20000 + RANDOM % 40000 )); (exec 3<>/dev/tcp/127.0.0.1/$p) 2>/dev/null || { echo $p; return; }; done; echo $(( 20000 + RANDOM % 40000 )); }
created=0
for attempt in 1 2 3 4; do
  P_API=$(free_port); P_ETCD=$(free_port); P_KCM=$(free_port); P_SCHED=$(free_port); P_KWOK=$(free_port); P_PEER=$(free_port)
  cp "$work/kwokctl.yaml" "$work/kwokctl-run.yaml"
  cat >>"$work/kwokctl-run.yaml" <<EOF
- name: etcd
  extraArgs:
  - {key: listen-peer-urls, value: "http://127.0.0.1:$P_PEER"}
  - {key: initial-advertise-peer-urls, value: "http://127.0.0.1:$P_PEER"}
  - {key: initial-cluster, value: "node0=http://127.0.0.1:$P_PEER"}
EOF
  cfgs=(--config "$work/kwokctl-run.yaml")
  [[ -n "$EXTRA_CONFIG" ]] && cfgs+=(--config "$EXTRA_CONFIG")
  if kwokctl create cluster --name "$name" --runtime binary "${cfgs[@]}" \
      --kube-apiserver-port "$P_API" --etcd-port "$P_ETCD" --kube-controller-manager-port "$P_KCM" \
      --kube-scheduler-port "$P_SCHED" --controller-port "$P_KWOK" \
      "${extra[@]}" --wait 45s >"$work/create.log" 2>&1; then created=1; break; fi
  kwokctl delete cluster --name "$name" >/dev/null 2>&1 || true
  sleep $(( RANDOM % 3 + 1 ))
done
if [[ $created != 1 ]]; then
  echo "kwokctl create failed:" >&2; tail -20 "$work/create.log" >&2
  tail -20 "$KWOK_WORKDIR/clusters/$name/logs/kube-apiserver.log" >&2 || true
  exit 1
fi
export KUBECONFIG="$KWOK_WORKDIR/clusters/$name/kubeconfig.yaml"
export KWOK_CLUSTER_DIR="$KWOK_WORKDIR/clusters/$name" KWOK_CLUSTER_NAME="$name"
# etcdctl talks to this cluster's etcd (the real data store behind the API server).
mkdir -p "$work/bin"
printf '#!/usr/bin/env bash\nexec "%s" --endpoints=http://127.0.0.1:%s "$@"\n' "$TOOLCACHE/bin/etcdctl" "$P_ETCD" >"$work/bin/etcdctl"
chmod +x "$work/bin/etcdctl"
export PATH="$work/bin:$PATH"
# Make kubectl output look like a kind cluster called ss-local.
kubectl config rename-context "kwok-$name" kind-ss-local >/dev/null 2>&1 || true

node() { # name, extra labels (yaml lines), spec lines (yaml), cpu, mem, ip, podCIDR
  cat <<EOF | kubectl apply -f - >/dev/null
apiVersion: v1
kind: Node
metadata:
  name: $1
  annotations:
    kwok.x-k8s.io/node: fake
    node.alpha.kubernetes.io/ttl: "0"
  labels:
    kubernetes.io/hostname: $1
    kubernetes.io/os: linux
    kubernetes.io/arch: amd64
    beta.kubernetes.io/os: linux
    beta.kubernetes.io/arch: amd64
$2
spec:
  podCIDR: $7
  podCIDRs: [$7]
$3
status:
  addresses:
  - {type: InternalIP, address: $6}
  - {type: Hostname, address: $1}
  allocatable: {cpu: "$4", memory: $5, pods: "110", ephemeral-storage: 100Gi}
  capacity: {cpu: "$4", memory: $5, pods: "110", ephemeral-storage: 100Gi}
  nodeInfo:
    architecture: amd64
    containerRuntimeVersion: containerd://2.4.4
    kernelVersion: 6.18.68.2-microsoft-standard-WSL2
    kubeProxyVersion: v1.38.0
    kubeletVersion: v1.38.0
    operatingSystem: linux
    osImage: Debian GNU/Linux 13 (trixie)
EOF
}

case "$NODES" in
  none) ;;
  kind)
    node ss-local-control-plane "    node-role.kubernetes.io/control-plane: \"\"" \
      "  taints: [{key: node-role.kubernetes.io/control-plane, effect: NoSchedule}]" 4 8Gi 172.18.0.4 10.244.0.0/24
    node ss-local-worker "" "" 4 8Gi 172.18.0.2 10.244.1.0/24
    node ss-local-worker2 "" "" 4 8Gi 172.18.0.3 10.244.2.0/24
    ;;
  *) kubectl apply -f "$NODES" >/dev/null ;;
esac
# Wait until the default ServiceAccount exists, or Pod creation races and fails.
for _ in $(seq 1 50); do kubectl get serviceaccount default >/dev/null 2>&1 && break; sleep 0.2; done
if [[ "$NODES" != none ]]; then
  kubectl wait --for=condition=Ready nodes --all --timeout=30s >/dev/null 2>&1 || true
fi

set +e
"$@"
rc=$?
set -e
exit $rc
