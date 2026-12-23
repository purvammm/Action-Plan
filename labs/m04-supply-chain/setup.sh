#!/usr/bin/env bash
# setup.sh: prepare lab04 "Sign, scan and gate every SeatSaathi image". Safe to re-run.
#   1. installs pinned, verified trivy, syft, grype and cosign (../infra/install-tools.sh)
#   2. starts the shared registry on localhost:5001 if nothing answers there
#   3. builds and pushes every SeatSaathi image (../apps/build-images.sh)
#   4. copies starter/ to work/ the first time (work/ is git-ignored)
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=../infra/versions.env
source "$here/../infra/versions.env"
# shellcheck source=lab.env
source "$here/lab.env"
export PATH="$HOME/.local/bin:$PATH"

echo "==> Installing pinned, checksum- and signature-verified tools"
"$here/../infra/install-tools.sh" trivy syft grype cosign
for t in docker jq curl trivy syft grype cosign; do
  command -v "$t" >/dev/null 2>&1 || { echo "setup: $t is not on PATH (is ~/.local/bin in PATH?)" >&2; exit 1; }
done

echo "==> Registry at $REGISTRY"
if curl -fsS "http://$REGISTRY/v2/" >/dev/null 2>&1; then
  echo "already answering"
elif docker inspect kind-registry >/dev/null 2>&1; then
  docker start kind-registry >/dev/null
else
  # Same container name and port as ../infra/kind-up.sh, so later kind labs reuse it.
  docker run -d --restart=always --name kind-registry -p "127.0.0.1:${REGISTRY##*:}:5000" "${REGISTRY_IMAGE:-registry:3.1.5}" >/dev/null
fi
for _ in $(seq 1 30); do curl -fsS "http://$REGISTRY/v2/" >/dev/null 2>&1 && break; sleep 1; done
curl -fsS "http://$REGISTRY/v2/" >/dev/null || { echo "setup: registry at $REGISTRY does not answer" >&2; exit 1; }

echo "==> Building and pushing the SeatSaathi images"
"$here/../apps/build-images.sh"

echo "==> Working copy"
if [ -d "$here/work" ]; then
  echo "work/ already exists; your changes are left alone"
else
  cp -R "$here/starter" "$here/work"
  echo "copied starter/ to work/"
fi
chmod +x "$here"/work/*.sh
mkdir -p "$here/work/out" "$here/work/keys" "$here/work/vex"

echo "==> Images in $REGISTRY"
for item in $SERVICES; do
  svc=${item%%:*}; ver=${item##*:}
  printf '%-28s %s\n' "$svc:$ver" "$(REGISTRY="$REGISTRY" "$here/work/digest-of.sh" "seatsaathi/$svc" "$ver")"
done
echo "setup: done. Continue with step 1 in README.md."
