#!/usr/bin/env bash
# registry-up.sh: start (or reuse) the course's local image registry.
#   labs/infra/registry-up.sh
# Runs REGISTRY_IMAGE (registry:3.1.5, from versions.env) as the container
# kind-registry, published on 127.0.0.1:5001 only, as in the kind local-registry
# guide (https://kind.sigs.k8s.io/docs/user/local-registry/). If a kind cluster
# exists, the registry is also connected to the "kind" Docker network so nodes
# can pull from it. kind-up.sh calls this script; labs that only need the
# registry (for example lab04) can call it on its own. Safe to re-run: a running
# registry is left alone and a stopped one is started, so pushed images survive.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$here/lib.sh"

say() { printf 'registry-up: %s\n' "$*"; }
warn() { printf 'registry-up: WARNING: %s\n' "$*" >&2; }

case "${1:-}" in
  "") ;;
  -h | --help) echo "Usage: $(basename "$0")   (starts $KIND_REGISTRY_NAME on 127.0.0.1:$KIND_REGISTRY_PORT)"; exit 0 ;;
  *) echo "registry-up: unknown argument $1 (the script takes none)" >&2; exit 2 ;;
esac

need docker curl
docker info >/dev/null 2>&1 || { echo "registry-up: cannot reach the Docker daemon; start Docker and check that 'docker info' works without sudo" >&2; exit 1; }

name=$KIND_REGISTRY_NAME
port=$KIND_REGISTRY_PORT
state=$(docker container inspect -f '{{.State.Running}}' "$name" 2>/dev/null || echo missing)
case $state in
  true)
    say "$name is already running" ;;
  false)
    docker start "$name" >/dev/null
    say "started the existing $name container (images pushed earlier are still there)" ;;
  *)
    say "starting $name from $REGISTRY_IMAGE on 127.0.0.1:$port"
    docker run -d --restart=always -p "127.0.0.1:$port:5000" --network bridge \
      --name "$name" "$REGISTRY_IMAGE" >/dev/null ;;
esac

image=$(docker container inspect -f '{{.Config.Image}}' "$name")
if [ "$image" != "$REGISTRY_IMAGE" ]; then
  warn "$name runs $image, not the pinned $REGISTRY_IMAGE. To replace it (this deletes the images pushed to it): $here/kind-down.sh --registry, then run this script again"
fi
ports=$(docker port "$name" 5000/tcp 2>/dev/null || true)
case $ports in
  *":$port"*) ;;
  *) warn "$name does not publish port 5000 on $port (it publishes: ${ports:-nothing}); remove it with $here/kind-down.sh --registry and run this script again" ;;
esac

if [ "$(docker network inspect kind -f '{{.Name}}' 2>/dev/null || true)" = kind ] &&
  [ "$(docker container inspect -f '{{json .NetworkSettings.Networks.kind}}' "$name")" = null ]; then
  docker network connect kind "$name"
  say "connected $name to the kind network"
fi

for _ in $(seq 1 30); do
  if curl -fsS --max-time 2 "http://127.0.0.1:$port/v2/" >/dev/null 2>&1; then
    say "registry ready: push images as localhost:$port/seatsaathi/<service>:<version>"
    exit 0
  fi
  sleep 1
done
echo "registry-up: $name is running but http://127.0.0.1:$port/v2/ did not answer within 30 s; check: docker logs $name" >&2
exit 1
