#!/usr/bin/env bash
# lab03: plant the three faults. Copies the team's Compose project (starter/,
# which contains the faults) into work/, where you investigate and fix it.
#
#   ./break.sh           create work/ (does nothing if it already exists)
#   ./break.sh --force   remove work/ and the running lab stack, then start again
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -e "$here/work" ]; then
  if [ "${1:-}" = "--force" ]; then
    echo "Removing the old work/ folder and the lab stack first"
    "$here/cleanup.sh"
  else
    echo "work/ already exists. Keep working there, or start again with: ./break.sh --force"
    exit 0
  fi
fi

mkdir -p "$here/work"
cp -a "$here/starter/." "$here/work/"
echo "Planted 3 faults in work/compose.yaml (a copy of starter/)."
echo "Next:  cd work && docker compose up --wait --wait-timeout 60"
