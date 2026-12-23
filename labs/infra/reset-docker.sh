#!/usr/bin/env bash
# reset-docker.sh: remove every container, every network Docker did not create
# itself and every volume, but keep images and the build cache. CI runs it
# before every `docker` example.
#   labs/infra/reset-docker.sh          asks first, unless CI=true
#   labs/infra/reset-docker.sh --yes    no question
# On your own machine this also removes kind clusters (their nodes are
# containers) and the kind-registry container with the images pushed to it.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib.sh
source "$here/lib.sh"

say() { printf 'reset-docker: %s\n' "$*"; }
die() { printf 'reset-docker: ERROR: %s\n' "$*" >&2; exit 1; }

yes=0
for arg in "$@"; do
  case $arg in
    --yes | -y) yes=1 ;;
    -h | --help) echo "Usage: $(basename "$0") [--yes]"; exit 0 ;;
    *) die "unknown argument $arg (the only option is --yes)" ;;
  esac
done

need docker
docker info >/dev/null 2>&1 || die "cannot reach the Docker daemon"

if [ "${CI:-}" != true ] && [ "$yes" -eq 0 ]; then
  if [ -t 0 ]; then
    printf 'Remove ALL containers (including kind clusters and kind-registry), networks and volumes? [y/N] '
    read -r answer
    case $answer in
      y | Y | yes | YES) ;;
      *) say "nothing changed"; exit 1 ;;
    esac
  else
    die "not in CI and no terminal to ask: pass --yes"
  fi
fi

containers=$(docker ps -aq)
if [ -n "$containers" ]; then
  say "removing $(printf '%s\n' "$containers" | wc -l | tr -d ' ') container(s) and their anonymous volumes"
  # shellcheck disable=SC2086
  docker rm -f -v $containers >/dev/null
fi
docker network prune -f >/dev/null
volumes=$(docker volume ls -q)
if [ -n "$volumes" ]; then
  say "removing $(printf '%s\n' "$volumes" | wc -l | tr -d ' ') volume(s)"
  # shellcheck disable=SC2086
  docker volume rm $volumes >/dev/null
fi
say "done; kept $(docker image ls -q | sort -u | wc -l | tr -d ' ') image(s) and the build cache"
