#!/usr/bin/env bash
# ci-kubeadm-up.sh: CI ONLY. Build a fresh single-node kubeadm cluster for the
# `kubeadm` examples on a GitHub Actions Ubuntu 24.04 runner, as root:
#   sudo -E bash labs/infra/ci-kubeadm-up.sh
# It refuses to run unless CI=true (or --yes), because it turns swap off,
# rewrites /etc/containerd/config.toml and wipes /etc/kubernetes.
#
# Every run (safe to repeat; each run ends with a new, empty cluster):
#   1. swap off; kernel modules overlay and br_netfilter; bridge and forwarding sysctls
#   2. containerd 2.x: Docker's containerd.io package is installed if the runner
#      has none or 1.x; kubelet, kubeadm and kubectl KUBEADM_CI_VERSION (1.37.4)
#      from the pkgs.k8s.io v1.37 repository, held at that version
#   3. kubeadm reset of the cluster from an earlier run, if there is one
#   4. containerd config from `containerd config default` with the CRI plugin on,
#      SystemdCgroup = true and kubeadm's pause image
#   5. /usr/local/bin/kubeadm-1.38: the kubeadm KUBEADM_UPGRADE_VERSION (1.38.0)
#      binary, SHA-256 checked, for `kubeadm upgrade` examples
#   6. kubeadm init from a kubeadm.k8s.io/v1beta4 config: node ss-cp1, cluster
#      ss-lab, Pod CIDR 192.168.0.0/16, kube-proxy in iptables mode (the mode
#      Calico's default iptables data plane expects)
#   7. Calico CALICO_VERSION (3.33.1) from its manifest (SHA-256 pinned in
#      checksums.txt), the control-plane taint removed so Pods run on the node
#   8. waits until the node, Calico and CoreDNS are Ready
# kubectl is configured for root (/root/.kube/config) and for the sudo user
# when that user has no other kubeconfig. Output goes to stdout; CI can keep it.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=versions.env
source "$here/versions.env"

CRI=unix:///run/containerd/containerd.sock
NODE=ss-cp1
CLUSTER=ss-lab
POD_CIDR=192.168.0.0/16
SERVICE_CIDR=10.96.0.0/12
export KUBECONFIG=/etc/kubernetes/admin.conf
export KUBERC=off
export DEBIAN_FRONTEND=noninteractive

say() { printf 'ci-kubeadm-up: %s\n' "$*"; }
warn() { printf 'ci-kubeadm-up: WARNING: %s\n' "$*" >&2; }
die() { printf 'ci-kubeadm-up: ERROR: %s\n' "$*" >&2; exit 1; }
pinned() { awk -v k="$1" '$1 !~ /^#/ && $2 == k { v = $1 } END { if (v != "") print v }' "$here/checksums.txt"; }

yes=0
for arg in "$@"; do
  case $arg in
    --yes) yes=1 ;;
    -h | --help) sed -n '2,27p' "$0"; exit 0 ;;
    *) die "unknown argument $arg" ;;
  esac
done
[ "$(id -u)" -eq 0 ] || die "run as root: sudo -E bash $0"
[ "${CI:-}" = true ] || [ "$yes" -eq 1 ] || die "this script is for CI runners only (it turns swap off and wipes /etc/kubernetes). Set CI=true or pass --yes on a throwaway VM."
# shellcheck source=/dev/null
. /etc/os-release
[ "${ID:-}" = ubuntu ] || die "needs Ubuntu (found ${PRETTY_NAME:-unknown})"
[ "${VERSION_ID:-}" = 24.04 ] || warn "written for Ubuntu 24.04; this is $PRETTY_NAME"
arch=$(dpkg --print-architecture)
case $arch in amd64 | arm64) ;; *) die "unsupported architecture $arch" ;; esac
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
start=$SECONDS

# ---------------------------------------------------------------- 1. host settings
if [ -n "$(swapon --show --noheadings 2>/dev/null)" ]; then
  swapoff -a
  say "turned swap off"
fi
if grep -Eq '^[^#].*[[:space:]]swap[[:space:]]' /etc/fstab; then
  sed -i.bak -E 's/^([^#].*[[:space:]]swap[[:space:]].*)$/# \1/' /etc/fstab
  say "commented out swap in /etc/fstab (backup in /etc/fstab.bak)"
fi
printf 'overlay\nbr_netfilter\n' >/etc/modules-load.d/k8s.conf
modprobe overlay
modprobe br_netfilter
cat >/etc/sysctl.d/99-kubernetes.conf <<'EOF'
net.bridge.bridge-nf-call-iptables  = 1
net.bridge.bridge-nf-call-ip6tables = 1
net.ipv4.ip_forward                 = 1
EOF
sysctl --system >/dev/null

# ---------------------------------------------------------------- 2. packages
containerd_major() { containerd --version 2>/dev/null | awk '{ v = $3; sub(/^v/, "", v); split(v, p, "."); print p[1] }'; }
apt_updated=0
apt_update() { [ "$apt_updated" -eq 1 ] || { apt-get update -q >/dev/null; apt_updated=1; }; }

if [ "$(containerd_major)" != 2 ]; then
  if [ ! -e /etc/apt/sources.list.d/docker.list ] && [ ! -e /etc/apt/sources.list.d/docker.sources ]; then
    say "adding Docker's apt repository (for containerd.io 2.x)"
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    cat >/etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: ${UBUNTU_CODENAME:-$VERSION_CODENAME}
Components: stable
Architectures: $arch
Signed-By: /etc/apt/keyrings/docker.asc
EOF
    apt_updated=0
  fi
  apt_update
  cver=$(apt-cache madison containerd.io | awk '$3 ~ /^2\./ && v == "" { v = $3 } END { print v }')
  [ -n "$cver" ] || die "no containerd.io 2.x package in Docker's apt repository"
  say "installing containerd.io $cver"
  apt-get install -y -q --allow-change-held-packages containerd.io="$cver" >/dev/null
fi
say "containerd: $(containerd --version | awk '{ print $3 }')"

want=${KUBEADM_CI_VERSION#v}
minor=v$(echo "$want" | cut -d. -f1,2)
have_kubeadm=$(kubeadm version -o short 2>/dev/null || true)
have_kubelet=$(kubelet --version 2>/dev/null | awk '{ print $2 }' || true)
if [ "$have_kubeadm" != "$KUBEADM_CI_VERSION" ] || [ "$have_kubelet" != "$KUBEADM_CI_VERSION" ] || [ "$(/usr/bin/kubectl version --client -o json 2>/dev/null | awk -F'"' '/gitVersion/ { print $4 }')" != "$KUBEADM_CI_VERSION" ]; then
  say "installing kubelet, kubeadm and kubectl $want from pkgs.k8s.io ($minor)"
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://pkgs.k8s.io/core:/stable:/$minor/deb/Release.key" | gpg --dearmor --yes -o /etc/apt/keyrings/kubernetes-apt-keyring.gpg
  echo "deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/$minor/deb/ /" >/etc/apt/sources.list.d/kubernetes.list
  apt_updated=0
  apt_update
  pkg=$(apt-cache madison kubeadm | awk -v w="$want" 'index($3, w "-") == 1 && v == "" { v = $3 } END { print v }')
  [ -n "$pkg" ] || die "kubeadm $want is not in https://pkgs.k8s.io/core:/stable:/$minor/deb/"
  apt-get install -y -q --allow-change-held-packages --allow-downgrades \
    kubelet="$pkg" kubeadm="$pkg" kubectl="$pkg" cri-tools conntrack socat ethtool >/dev/null
  apt-mark hold kubelet kubeadm kubectl >/dev/null
fi
systemctl enable kubelet >/dev/null 2>&1
# The runner image ships its own kubectl in /usr/local/bin, which comes first on
# sudo's PATH; point it at the packaged one so examples see the cluster's version.
if [ -e /usr/local/bin/kubectl ] && [ "$(readlink -f /usr/local/bin/kubectl)" != /usr/bin/kubectl ]; then
  ln -sf /usr/bin/kubectl /usr/local/bin/kubectl
  say "pointed /usr/local/bin/kubectl at /usr/bin/kubectl ($KUBEADM_CI_VERSION)"
fi
say "kubeadm $(kubeadm version -o short), kubelet $(kubelet --version | awk '{ print $2 }'), kubectl $(kubectl version --client -o json | awk -F'"' '/gitVersion/ { print $4 }')"

# ---------------------------------------------------------------- 3. reset
if [ -e /etc/kubernetes/admin.conf ] || [ -e /etc/kubernetes/manifests/kube-apiserver.yaml ] || [ -d /var/lib/etcd/member ]; then
  say "resetting the cluster from the previous run (kubeadm reset)"
  kubeadm reset -f --cri-socket "$CRI" >"$tmp/reset.log" 2>&1 || { cat "$tmp/reset.log" >&2; warn "kubeadm reset reported errors; continuing"; }
fi
# kubeadm reset leaves CNI configuration and Calico's state behind.
rm -rf /etc/cni/net.d/* /var/lib/calico /root/.kube/config

# ---------------------------------------------------------------- 4. containerd config
pause=$(kubeadm config images list --kubernetes-version "$KUBEADM_CI_VERSION" 2>/dev/null | awk '/\/pause:/')
[ -n "$pause" ] || die "kubeadm did not report its pause image"
containerd config default >"$tmp/config.toml"
sed -i -E 's/^([[:space:]]*SystemdCgroup = )false/\1true/' "$tmp/config.toml"
sed -i -E "s#^([[:space:]]*sandbox = ).*#\1'$pause'#" "$tmp/config.toml"
grep -q 'SystemdCgroup = true' "$tmp/config.toml" || die "could not set SystemdCgroup = true in containerd's default config"
grep -q "sandbox = '$pause'" "$tmp/config.toml" || die "could not set the sandbox image in containerd's default config"
if ! grep -q '^disabled_plugins = \[\]' "$tmp/config.toml"; then
  warn "containerd's default config disables some plugins; check that cri is not one of them"
fi
mkdir -p /etc/containerd
if ! cmp -s "$tmp/config.toml" /etc/containerd/config.toml; then
  install -m 0644 "$tmp/config.toml" /etc/containerd/config.toml
  systemctl restart containerd
  say "wrote /etc/containerd/config.toml (CRI on, SystemdCgroup = true, sandbox $pause) and restarted containerd"
fi
systemctl enable containerd >/dev/null 2>&1
for _ in $(seq 1 30); do
  crictl --runtime-endpoint "$CRI" info >/dev/null 2>&1 && break
  sleep 1
done
crictl --runtime-endpoint "$CRI" info >/dev/null 2>&1 || die "containerd's CRI endpoint $CRI does not answer"
cat >/etc/crictl.yaml <<EOF
runtime-endpoint: $CRI
image-endpoint: $CRI
timeout: 10
EOF

# ---------------------------------------------------------------- 5. kubeadm for upgrades
next_minor=$(echo "${KUBEADM_UPGRADE_VERSION#v}" | cut -d. -f1,2)
dest=/usr/local/bin/kubeadm-$next_minor
url="https://dl.k8s.io/release/$KUBEADM_UPGRADE_VERSION/bin/linux/$arch/kubeadm"
pin=$(pinned "$url")
if [ -x "$dest" ] && [ -n "$pin" ] && [ "$(sha256sum "$dest" | awk '{ print $1 }')" = "$pin" ]; then
  say "$dest is kubeadm $KUBEADM_UPGRADE_VERSION already"
else
  curl -fsSL --retry 3 -o "$tmp/kubeadm" "$url"
  got=$(sha256sum "$tmp/kubeadm" | awk '{ print $1 }')
  published=$(curl -fsSL --retry 3 "$url.sha256" | awk '{ print $1 }')
  [ "$got" = "$published" ] || die "kubeadm $KUBEADM_UPGRADE_VERSION: SHA-256 $got does not match $url.sha256 ($published)"
  [ -n "$pin" ] || die "checksums.txt has no pinned hash for $url"
  [ "$got" = "$pin" ] || die "kubeadm $KUBEADM_UPGRADE_VERSION: SHA-256 $got does not match checksums.txt ($pin)"
  install -m 0755 "$tmp/kubeadm" "$dest"
  say "installed $dest (kubeadm $KUBEADM_UPGRADE_VERSION, SHA-256 matches dl.k8s.io and checksums.txt)"
fi

# ---------------------------------------------------------------- 6. kubeadm init
mkdir -p /etc/kubernetes
cat >/etc/kubernetes/ss-kubeadm-config.yaml <<EOF
apiVersion: kubeadm.k8s.io/v1beta4
kind: InitConfiguration
nodeRegistration:
  name: $NODE
  criSocket: $CRI
  imagePullPolicy: IfNotPresent
---
apiVersion: kubeadm.k8s.io/v1beta4
kind: ClusterConfiguration
clusterName: $CLUSTER
kubernetesVersion: $KUBEADM_CI_VERSION
networking:
  podSubnet: $POD_CIDR
  serviceSubnet: $SERVICE_CIDR
---
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
cgroupDriver: systemd
---
apiVersion: kubeproxy.config.k8s.io/v1alpha1
kind: KubeProxyConfiguration
mode: iptables
EOF
say "pulling control-plane images for $KUBEADM_CI_VERSION"
kubeadm config images pull --config /etc/kubernetes/ss-kubeadm-config.yaml >/dev/null
say "kubeadm init (node $NODE, cluster $CLUSTER, Pod CIDR $POD_CIDR)"
if ! kubeadm init --config /etc/kubernetes/ss-kubeadm-config.yaml >"$tmp/init.log" 2>&1; then
  tail -n 40 "$tmp/init.log" >&2
  journalctl -u kubelet --no-pager -n 30 >&2 || true
  die "kubeadm init failed"
fi

mkdir -p /root/.kube
install -m 0600 /etc/kubernetes/admin.conf /root/.kube/config
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ]; then
  user_home=$(getent passwd "$SUDO_USER" | cut -d: -f6)
  user_cfg="$user_home/.kube/config"
  if [ ! -s "$user_cfg" ] || grep -q "kubernetes-admin@$CLUSTER" "$user_cfg"; then
    install -d -m 0700 -o "$SUDO_USER" "$user_home/.kube"
    install -m 0600 -o "$SUDO_USER" /etc/kubernetes/admin.conf "$user_cfg"
    say "kubeconfig written for root and $SUDO_USER (context kubernetes-admin@$CLUSTER)"
  else
    warn "kept $user_cfg because it holds other clusters; use KUBECONFIG=/etc/kubernetes/admin.conf for this one"
  fi
fi

# ---------------------------------------------------------------- 7. Calico, taint
calico_url="https://raw.githubusercontent.com/projectcalico/calico/$CALICO_VERSION/manifests/calico.yaml"
curl -fsSL --retry 3 -o "$tmp/calico.yaml" "$calico_url"
got=$(sha256sum "$tmp/calico.yaml" | awk '{ print $1 }')
pin=$(pinned "$calico_url")
[ -n "$pin" ] || die "checksums.txt has no pinned hash for $calico_url"
[ "$got" = "$pin" ] || die "calico.yaml hashes to $got, but checksums.txt pins $pin; not applying it"
say "applying Calico $CALICO_VERSION (server-side apply: its CRDs are too large for client-side apply)"
kubectl apply --server-side --force-conflicts -f "$tmp/calico.yaml" >/dev/null

taints=$(kubectl get node "$NODE" -o jsonpath='{.spec.taints[*].key}')
case " $taints " in
  *" node-role.kubernetes.io/control-plane "*)
    kubectl taint node "$NODE" node-role.kubernetes.io/control-plane:NoSchedule- >/dev/null
    say "removed the control-plane taint so Pods can run on $NODE" ;;
esac

# ---------------------------------------------------------------- 8. wait
say "waiting for $NODE, Calico and CoreDNS"
kubectl -n kube-system rollout status daemonset/calico-node --timeout=300s >/dev/null || die "calico-node did not become ready"
kubectl wait --for=condition=Ready "node/$NODE" --timeout=300s >/dev/null || die "$NODE did not become Ready"
kubectl -n kube-system rollout status deployment/calico-kube-controllers --timeout=300s >/dev/null || die "calico-kube-controllers did not become ready"
kubectl -n kube-system rollout status deployment/coredns --timeout=300s >/dev/null || die "CoreDNS did not become ready"
kubectl get nodes -o wide
say "cluster $CLUSTER is ready in $((SECONDS - start)) s (kubectl context kubernetes-admin@$CLUSTER; $dest for upgrade examples)"
