#!/usr/bin/env bash
# Remove what lab05 created.
#   ./cleanup.sh                        deletes the ss-local kind cluster
#   ./cleanup.sh --registry             also removes the kind-registry container
#   ./cleanup.sh --evidence             also deletes this lab's evidence/ folder
# Your evidence/ folder and the local registry are kept by default, because the
# P2 write-up uses the evidence and later labs reuse the registry's images.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/../infra/lib.sh"
# Ignore personal kuberc preferences (for example interactive delete or a v1 file
# that kubectl 1.37 cannot read) so the script behaves the same for everyone.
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

echo "Deleting kind cluster ss-local"
"$here/../infra/kind-down.sh" "${down_args[@]}"
rm -f "$here/seat-search-trace.yaml"
echo "Removed the working copy seat-search-trace.yaml (the starter and solution copies stay)"
if [[ $remove_evidence == 1 ]]; then
  rm -rf "$here/evidence"
  echo "Removed $here/evidence"
else
  echo "Kept $here/evidence; delete it with ./cleanup.sh --evidence"
fi
echo "Cleanup complete."
