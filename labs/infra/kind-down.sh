#!/usr/bin/env bash
# kind-down.sh: delete a kind cluster and, if asked, the local registry.
#   labs/infra/kind-down.sh                    deletes ss-local
#   labs/infra/kind-down.sh --name NAME        deletes cluster NAME
#   labs/infra/kind-down.sh --registry         also removes kind-registry and its
#                                              storage (every image pushed to it)
# The registry is kept by default because later labs reuse the images in it.
# Safe to re-run: a cluster or registry that is already gone is reported, not an error.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$here/lib.sh"

say() { printf 'kind-down: %s\n' "$*"; }

name=ss-local
registry=0
while [ $# -gt 0 ]; do
  case $1 in
    --name) [ $# -ge 2 ] || { echo "kind-down: --name needs a cluster name" >&2; exit 2; }; name=$2; shift 2 ;;
    --name=*) name=${1#*=}; shift ;;
    --registry) registry=1; shift ;;
    -h | --help) echo "Usage: $(basename "$0") [--name NAME] [--registry]"; exit 0 ;;
    *) echo "kind-down: unknown argument $1 (use --name NAME and/or --registry)" >&2; exit 2 ;;
  esac
done

need docker kind

found=0
for c in $(kind get clusters 2>/dev/null); do
  [ "$c" = "$name" ] && found=1
done
if [ "$found" -eq 1 ]; then
  say "deleting kind cluster $name (its node containers and the kind-$name kubectl context)"
  kind delete cluster --name "$name"
else
  say "no kind cluster named $name; nothing to delete"
fi

if docker container inspect "$KIND_REGISTRY_NAME" >/dev/null 2>&1; then
  if [ "$registry" -eq 1 ]; then
    docker rm -f -v "$KIND_REGISTRY_NAME" >/dev/null
    say "removed $KIND_REGISTRY_NAME and its storage volume; rebuild images with labs/apps/build-images.sh"
  else
    say "kept $KIND_REGISTRY_NAME and the images pushed to it (remove it with --registry)"
  fi
elif [ "$registry" -eq 1 ]; then
  say "no $KIND_REGISTRY_NAME container; nothing to remove"
fi
say "check what Docker still uses on disk with: docker system df"
