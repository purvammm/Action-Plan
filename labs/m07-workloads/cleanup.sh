#!/usr/bin/env bash
# Remove what lab07 created.
#   ./cleanup.sh                 stop a running k6, delete the ss-local cluster and work/
#   ./cleanup.sh --registry      also remove the kind-registry container and its images
#   ./cleanup.sh --evidence      also delete this lab's evidence/ folder
# Deleting the cluster deletes PostgreSQL's volume with it: the local-path
# provisioner keeps its data inside the node containers. The registry and
# evidence/ are kept by default, because later labs reuse the images and your
# P2 write-up uses the evidence.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"
export KUBERC=off
need docker kind

down_args=(--name ss-local)
remove_evidence=0
for arg in "$@"; do
  case "$arg" in
    --registry) down_args+=(--registry) ;;
    --evidence) remove_evidence=1 ;;
    *) echo "unknown option: $arg (use --registry and/or --evidence)" >&2; exit 2 ;;
  esac
done

if [ -f "$here/evidence/k6.pid" ] && kill -0 "$(cat "$here/evidence/k6.pid")" 2>/dev/null; then
  kill "$(cat "$here/evidence/k6.pid")" && echo "Stopped the running k6 load test"
fi
echo "Deleting kind cluster ss-local (and with it PostgreSQL's data)"
"$here/../infra/kind-down.sh" "${down_args[@]}"
rm -rf "$here/work"
echo "Removed the working copy work/ (starter/ and solution/ stay)"
if [ "$remove_evidence" = 1 ]; then
  rm -rf "$here/evidence"
  echo "Removed $here/evidence"
else
  echo "Kept $here/evidence; delete it with ./cleanup.sh --evidence"
fi
echo "Cleanup complete."
