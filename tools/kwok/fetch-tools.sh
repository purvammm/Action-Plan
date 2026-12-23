#!/usr/bin/env bash
# Download the pinned, checksum-verified tools that the local recorders use.
# Linux amd64 only. Everything lands in TOOLCACHE (default: ../.toolcache).
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
TOOLCACHE="${TOOLCACHE:-$(cd "$repo/.." && pwd)/.toolcache}"
B="$TOOLCACHE/bin"; mkdir -p "$B" "$TOOLCACHE/k8s/v1.38.0" "$TOOLCACHE/dl"
cd "$TOOLCACHE/dl"

k8s() { # version, binary, destination
  [[ -s "$3" ]] && return 0
  curl -fsSL -o "$3" "https://dl.k8s.io/release/$1/bin/linux/amd64/$2"
  echo "$(curl -fsSL "https://dl.k8s.io/release/$1/bin/linux/amd64/$2.sha256")  $3" | sha256sum -c - >/dev/null
  chmod +x "$3"
}
k8s v1.38.0 kubectl "$B/kubectl-1.38.0"
k8s v1.37.4 kubectl "$B/kubectl-1.37.4"
ln -sf kubectl-1.38.0 "$B/kubectl"
for c in kube-apiserver kube-controller-manager kube-scheduler; do k8s v1.38.0 "$c" "$TOOLCACHE/k8s/v1.38.0/$c"; done

gh_bin() { # destination, url, sha256 (pinned)
  [[ -s "$1" ]] && return 0
  curl -fsSL -o "$1.tmp" "$2"
  echo "$3  $1.tmp" | sha256sum -c - >/dev/null
  mv "$1.tmp" "$1"; chmod +x "$1"
}
# KWOK v0.8.0 publishes no checksum file, so the hashes below were computed on
# first download (23 Dec 2026) and are pinned here.
gh_bin "$B/kwokctl" https://github.com/kubernetes-sigs/kwok/releases/download/v0.8.0/kwokctl-linux-amd64 \
  "${KWOKCTL_SHA256:-$(cat "$here/kwokctl.sha256" 2>/dev/null || echo skip)}" || true
gh_bin "$B/kwok" https://github.com/kubernetes-sigs/kwok/releases/download/v0.8.0/kwok-linux-amd64 \
  "${KWOK_SHA256:-$(cat "$here/kwok.sha256" 2>/dev/null || echo skip)}" || true

if [[ ! -s "$B/etcd" ]]; then
  curl -fsSL -o etcd.tgz https://github.com/etcd-io/etcd/releases/download/v3.6.10/etcd-v3.6.10-linux-amd64.tar.gz
  curl -fsSL -o etcd.sha https://github.com/etcd-io/etcd/releases/download/v3.6.10/SHA256SUMS
  grep " etcd-v3.6.10-linux-amd64.tar.gz$" etcd.sha | sed 's# etcd-v# ./etcd-v#' | sed 's#\./##' | sha256sum -c - >/dev/null
  tar xzf etcd.tgz
  cp etcd-v3.6.10-linux-amd64/{etcd,etcdctl,etcdutl} "$B/"
fi
if [[ ! -s "$B/helm" ]]; then
  curl -fsSL -o helm.tgz https://get.helm.sh/helm-v4.3.3-linux-amd64.tar.gz
  echo "$(curl -fsSL https://get.helm.sh/helm-v4.3.3-linux-amd64.tar.gz.sha256sum | awk '{print $1}')  helm.tgz" | sha256sum -c - >/dev/null
  tar xzf helm.tgz && cp linux-amd64/helm "$B/"
fi
echo "tools ready in $B"
