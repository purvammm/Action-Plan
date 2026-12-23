#!/usr/bin/env bash
# lab03 clean-up: removes everything this lab created.
#   - the ss-m03 project's containers, networks and volumes, for every profile
#   - root-owned ticket folders left by the faulty bind mount (removed with a
#     helper container, so no sudo is needed)
#   - the work/ folder
# The SeatSaathi images are kept, because later labs reuse them.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
project="ss-m03"

for d in work solution starter; do
  if [ -f "$here/$d/compose.yaml" ]; then
    echo "Stopping and removing the $project stack (all profiles, with its volumes)"
    (cd "$here/$d" && docker compose --profile '*' down --volumes --remove-orphans) || true
    break
  fi
done

# Anything still labelled with the project, for example after the file was edited.
containers="$(docker ps -aq --filter "label=com.docker.compose.project=$project")"
if [ -n "$containers" ]; then
  # shellcheck disable=SC2086
  docker rm -f $containers >/dev/null && echo "Removed leftover $project containers"
fi
volumes="$(docker volume ls -q --filter "label=com.docker.compose.project=$project")"
if [ -n "$volumes" ]; then
  # shellcheck disable=SC2086
  docker volume rm $volumes >/dev/null && echo "Removed leftover $project volumes"
fi
networks="$(docker network ls -q --filter "label=com.docker.compose.project=$project")"
if [ -n "$networks" ]; then
  # shellcheck disable=SC2086
  docker network rm $networks >/dev/null && echo "Removed leftover $project networks"
fi

for d in work starter solution; do
  if [ -e "$here/$d/tickets" ]; then
    docker run --rm -v "$here/$d:/w" busybox:1.37 rm -rf /w/tickets
    echo "Removed $d/tickets (created by Docker as root for the bind mount)"
  fi
done

if [ -d "$here/work" ]; then
  rm -rf "$here/work"
  echo "Removed work/"
fi

echo "Kept the SeatSaathi images for later labs: docker image ls 'localhost:5001/seatsaathi/*'"
echo "Clean-up done."
