#!/usr/bin/env bash
# kind-up.sh: create (or reuse) a kind cluster wired to the course's local registry.
#   labs/infra/kind-up.sh                              ss-local from kind-ss-local.yaml
#   labs/infra/kind-up.sh --config FILE [--name NAME]  a lab's own kind config
#   labs/infra/kind-up.sh --no-registry                no local registry
#   labs/infra/kind-up.sh --metrics-server             also install metrics-server
# The cluster name is --name, else the config's top-level name:, else ss-local.
# kind resolves relative extraMounts paths from your current directory, so a lab
# with mounts should pass a copy of its config with absolute paths.
#
# Steps, following the kind local-registry guide
# (https://kind.sigs.k8s.io/docs/user/local-registry/):
#   1. start kind-registry (registry:3.1.5 on 127.0.0.1:5001) with registry-up.sh
#   2. create the cluster; an existing one is reused and its stopped nodes started
#   3. connect the registry to the cluster's "kind" Docker network
#   4. write /etc/containerd/certs.d/localhost:5001/hosts.toml on every node, so
#      localhost:5001/... images are pulled from http://kind-registry:5000
#   5. apply the local-registry-hosting ConfigMap in kube-public (KEP-1755)
#   6. wait until every node is Ready
#   7. with --metrics-server: apply metrics-server's release manifest (SHA-256
#      pinned in checksums.txt) with --kubelet-insecure-tls added, because kind's
#      kubelets serve self-signed certificates, and wait for it to be available
# Safe to re-run.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$here/lib.sh"

say() { printf 'kind-up: %s\n' "$*"; }
warn() { printf 'kind-up: WARNING: %s\n' "$*" >&2; }
die() { printf 'kind-up: ERROR: %s\n' "$*" >&2; exit 1; }
usage() {
  echo "Usage: $(basename "$0") [--config FILE] [--name NAME] [--no-registry] [--metrics-server]"
}

config="$here/kind-ss-local.yaml"
name=""
registry=1
metrics=0
while [ $# -gt 0 ]; do
  case $1 in
    --config) [ $# -ge 2 ] || die "--config needs a file"; config=$2; shift 2 ;;
    --config=*) config=${1#*=}; shift ;;
    --name) [ $# -ge 2 ] || die "--name needs a cluster name"; name=$2; shift 2 ;;
    --name=*) name=${1#*=}; shift ;;
    --no-registry) registry=0; shift ;;
    --metrics-server) metrics=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) usage >&2; die "unknown argument: $1" ;;
  esac
done
[ -f "$config" ] || die "kind config not found: $config"
if [ -z "$name" ]; then
  name=$(awk '/^name:[[:space:]]/ { v = $2; gsub(/["\047]/, "", v); print v; exit }' "$config")
fi
name=${name:-ss-local}
ctx="kind-$name"
k() { kubectl --context "$ctx" "$@"; }

need docker kind kubectl
docker info >/dev/null 2>&1 || die "cannot reach the Docker daemon. Start Docker (Ubuntu: sudo systemctl start docker; Docker Desktop: open it; macOS with Colima: colima start) and check that 'docker info' works without sudo."
kind_version=$(kind version 2>/dev/null | awk '{ print $2 }')
if [ "$kind_version" != "$KIND_VERSION" ]; then
  warn "kind is ${kind_version:-unknown}, the course pins $KIND_VERSION: run $here/install-tools.sh kind"
fi

cluster_exists() {
  local c
  for c in $(kind get clusters 2>/dev/null); do
    [ "$c" = "$1" ] && return 0
  done
  return 1
}

# ---------------------------------------------------------------- 1. registry
if [ "$registry" -eq 1 ]; then
  "$here/registry-up.sh"
fi

# ---------------------------------------------------------------- 2. cluster
if cluster_exists "$name"; then
  say "cluster $name already exists: reusing it (to apply a changed config, delete it first with $here/kind-down.sh --name $name)"
  for node in $(kind get nodes --name "$name"); do
    if [ "$(docker container inspect -f '{{.State.Running}}' "$node" 2>/dev/null || echo missing)" = false ]; then
      say "starting stopped node $node"
      docker start "$node" >/dev/null
    fi
  done
  kind export kubeconfig --name "$name" >/dev/null
else
  say "creating kind cluster $name from $config"
  if ! kind create cluster --name "$name" --config "$config"; then
    cat >&2 <<EOF
kind-up: ERROR: kind create cluster failed. Common causes:
  - cgroup v1 on WSL: 'stat -fc %T /sys/fs/cgroup' must print cgroup2fs (see the set-up page)
  - "too many open files": raise fs.inotify.max_user_watches and max_user_instances (set-up page)
  - port 30080 or 30443 is already in use by another cluster or program
  - not enough memory or disk: 'docker system df', then 'docker system prune'
Collect logs with: kind export logs ./kind-logs --name $name
EOF
    exit 1
  fi
fi

# A restarted node takes a few seconds before the API server answers.
for _ in $(seq 1 60); do
  k get --raw /readyz >/dev/null 2>&1 && break
  sleep 2
done
k get --raw /readyz >/dev/null 2>&1 || die "the API server of $name did not become ready within 2 minutes; try: $here/kind-down.sh --name $name, then run this script again"

# ---------------------------------------------------------------- 3-5. registry wiring
if [ "$registry" -eq 1 ]; then
  if [ "$(docker container inspect -f '{{json .NetworkSettings.Networks.kind}}' "$KIND_REGISTRY_NAME")" = null ]; then
    docker network connect kind "$KIND_REGISTRY_NAME"
    say "connected $KIND_REGISTRY_NAME to the kind network"
  fi
  certs_dir="/etc/containerd/certs.d/localhost:$KIND_REGISTRY_PORT"
  for node in $(kind get nodes --name "$name"); do
    docker exec "$node" mkdir -p "$certs_dir"
    printf '[host."http://%s:5000"]\n' "$KIND_REGISTRY_NAME" | docker exec -i "$node" cp /dev/stdin "$certs_dir/hosts.toml"
  done
  say "nodes pull localhost:$KIND_REGISTRY_PORT/... from http://$KIND_REGISTRY_NAME:5000 ($certs_dir/hosts.toml)"
  k apply -f - >/dev/null <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: local-registry-hosting
  namespace: kube-public
data:
  localRegistryHosting.v1: |
    host: "localhost:$KIND_REGISTRY_PORT"
    help: "https://kind.sigs.k8s.io/docs/user/local-registry/"
EOF
  say "applied ConfigMap kube-public/local-registry-hosting"
fi

# ---------------------------------------------------------------- 6. nodes Ready
say "waiting for every node to be Ready (up to 5 minutes)"
if ! k wait --for=condition=Ready nodes --all --timeout=300s >/dev/null; then
  k get nodes -o wide >&2 || true
  die "not every node of $name became Ready; see 'kubectl describe node' and: kind export logs ./kind-logs --name $name"
fi

# ---------------------------------------------------------------- 7. metrics-server
if [ "$metrics" -eq 1 ]; then
  url="https://github.com/kubernetes-sigs/metrics-server/releases/download/$METRICS_SERVER_VERSION/components.yaml"
  tmp=$(mktemp -d "${TMPDIR:-/tmp}/kind-up.XXXXXX")
  trap 'rm -rf "$tmp"' EXIT
  curl -fsSL --proto '=https' --proto-redir '=https' --retry 3 -o "$tmp/components.yaml" "$url" || die "download failed: $url"
  if command -v sha256sum >/dev/null 2>&1; then got=$(sha256sum "$tmp/components.yaml" | awk '{ print $1 }'); else got=$(shasum -a 256 "$tmp/components.yaml" | awk '{ print $1 }'); fi
  pin=$(awk -v k="$url" '$1 !~ /^#/ && $2 == k { v = $1 } END { if (v != "") print v }' "$here/checksums.txt")
  if [ -z "$pin" ]; then
    warn "checksums.txt has no pinned hash for $url; applying it unpinned"
  elif [ "$got" != "$pin" ]; then
    die "metrics-server's components.yaml hashes to $got, but checksums.txt pins $pin; not applying it"
  fi
  # kind's kubelets use self-signed serving certificates, so metrics-server must
  # skip verifying them. Add the flag once, after --secure-port=10250.
  awk '
    { print }
    /^[[:space:]]*- --secure-port=10250[[:space:]]*$/ && !added {
      match($0, /^[[:space:]]*/); printf "%s- --kubelet-insecure-tls\n", substr($0, 1, RLENGTH); added = 1
    }
    END { if (!added) exit 3 }' "$tmp/components.yaml" >"$tmp/metrics-server.yaml" ||
    die "could not find --secure-port=10250 in metrics-server's manifest to add --kubelet-insecure-tls"
  say "installing metrics-server $METRICS_SERVER_VERSION (with --kubelet-insecure-tls for kind)"
  k apply -f "$tmp/metrics-server.yaml" >/dev/null
  k -n kube-system rollout status deployment/metrics-server --timeout=180s >/dev/null ||
    die "metrics-server did not become available; see: kubectl -n kube-system describe deployment metrics-server"
  say "metrics-server is available (kubectl top nodes works after its first scrape, about 15 s)"
fi

k get nodes -o wide
if [ "$registry" -eq 1 ]; then
  say "cluster $name is ready: context $ctx, registry localhost:$KIND_REGISTRY_PORT"
else
  say "cluster $name is ready: context $ctx (no local registry)"
fi
