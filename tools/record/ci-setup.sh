#!/usr/bin/env bash
# CI only (GitHub Actions ubuntu-24.04): install the pinned toolchain the recordings need.
#   tools/record/ci-setup.sh docker   Docker Engine 29.10.2 with the containerd image store, buildx, Compose
#   tools/record/ci-setup.sh tools    pinned CLIs via labs/infra/install-tools.sh (kind, kubectl, helm, ...)
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
want_docker="29.10.2"

setup_docker() {
  sudo install -m 0755 -d /etc/apt/keyrings
  sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  sudo chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update -qq
  ver=$(apt-cache madison docker-ce | awk '{print $3}' | grep "^5:${want_docker}-" | head -1)
  [[ -n "$ver" ]] || { echo "docker-ce ${want_docker} not found in the apt repository" >&2; apt-cache madison docker-ce | head -5 >&2; exit 1; }
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --allow-downgrades --allow-change-held-packages \
    "docker-ce=$ver" "docker-ce-cli=$ver" containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
  # Engine 29 uses the containerd image store on fresh installs. The runner image is not a
  # fresh install, so switch it on explicitly to match what learners get.
  sudo mkdir -p /etc/docker
  echo '{"features": {"containerd-snapshotter": true}}' | sudo tee /etc/docker/daemon.json >/dev/null
  sudo systemctl restart docker
  docker version --format 'Docker Engine {{.Server.Version}}'
  docker info --format '{{.DriverStatus}}' | head -c 300; echo
  docker compose version
  docker buildx version
}

setup_tools() {
  bash "$repo/labs/infra/install-tools.sh"
  echo "$HOME/.local/bin" >> "${GITHUB_PATH:-/dev/null}"
  export PATH="$HOME/.local/bin:$PATH"
  kind version; kubectl version --client; helm version --short
}

for what in "$@"; do
  case "$what" in
    docker) setup_docker ;;
    tools) setup_tools ;;
    *) echo "unknown: $what" >&2; exit 2 ;;
  esac
done
