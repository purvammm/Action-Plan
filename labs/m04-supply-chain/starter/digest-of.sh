#!/usr/bin/env bash
# digest-of.sh REPOSITORY TAG
# Prints the digest a tag points to in the lab registry, using only the registry
# API: one HEAD request for the manifest, nothing is pulled. Example:
#   ./digest-of.sh seatsaathi/booking-api 2.3.0
# Set REGISTRY to use another plain-HTTP registry (default localhost:5001).
set -euo pipefail
registry="${REGISTRY:-localhost:5001}"
repo="${1:?usage: digest-of.sh REPOSITORY TAG}"
tag="${2:?usage: digest-of.sh REPOSITORY TAG}"

digest="$(curl -fsSI \
  -H 'Accept: application/vnd.oci.image.index.v1+json' \
  -H 'Accept: application/vnd.oci.image.manifest.v1+json' \
  -H 'Accept: application/vnd.docker.distribution.manifest.list.v2+json' \
  -H 'Accept: application/vnd.docker.distribution.manifest.v2+json' \
  "http://${registry}/v2/${repo}/manifests/${tag}" \
  | tr -d '\r' | awk -F': ' 'tolower($1) == "docker-content-digest" {print $2}')" || true

if [[ ! "$digest" =~ ^sha256:[0-9a-f]{64}$ ]]; then
  echo "digest-of.sh: ${registry}/${repo}:${tag} not found" >&2
  exit 1
fi
echo "$digest"
