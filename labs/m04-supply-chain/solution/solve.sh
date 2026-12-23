#!/usr/bin/env bash
# solve.sh: the reference solution for lab04, end to end and non-interactive.
# CI runs it from the lab folder before ./verify.sh:
#   ./solution/solve.sh && ./verify.sh
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
lab="$(cd "$here/.." && pwd)"
# shellcheck source=../lab.env
source "$lab/lab.env"
"$lab/setup.sh"
export PATH="$HOME/.local/bin:$PATH"
W="$lab/work"
apps="$lab/../apps"
digest() { REGISTRY="$REGISTRY" "$W/digest-of.sh" "seatsaathi/$1" "$2"; }

echo "==> Solution files: strict gate, hardened workflow, image policy"
cp "$here/gate.sh" "$W/gate.sh"
chmod +x "$W/gate.sh"
mkdir -p "$W/ci"
cp "$here/ci/images.yml" "$W/ci/images.yml"
cp "$here/IMAGE-POLICY.md" "$W/IMAGE-POLICY.md"

echo "==> Step 2: pin base images, and prove one pinned copy builds"
"$W/pin-bases.sh"
docker build -q -f "$W/out/pinned/notifier.Dockerfile" -t "$REGISTRY/seatsaathi/notifier:1.0.3-pinned" "$apps/notifier" >/dev/null

echo "==> Steps 3 and 4: SBOMs, two scanners, reconciliation"
mkdir -p "$W/out/sbom" "$W/out/scan"
for item in $SERVICES; do
  svc=${item%%:*}; ver=${item##*:}
  d=$(digest "$svc" "$ver")
  syft -q "registry:$REGISTRY/seatsaathi/$svc@$d" \
    -o spdx-json="$W/out/sbom/$svc.spdx.json" -o cyclonedx-json="$W/out/sbom/$svc.cdx.json"
  trivy image --quiet --image-src remote --scanners vuln --format json \
    --output "$W/out/scan/$svc.trivy.json" "$REGISTRY/seatsaathi/$svc@$d"
  grype "registry:$REGISTRY/seatsaathi/$svc@$d" --by-cve -q -o json --file "$W/out/scan/$svc.grype.json"
  echo "scanned $svc@$d"
done
"$W/reconcile.sh" > "$W/out/reconcile.md"

echo "==> Step 5: planted, mitigated and unsigned test images"
ss=$(digest seat-search 1.4.2)
no=$(digest notifier 1.0.3)
docker build -q --build-arg BASE_IMAGE="$REGISTRY/seatsaathi/seat-search@$ss" -t "$REGISTRY/seatsaathi/$PLANTED" "$W/planted" >/dev/null
docker build -q --build-arg BASE_IMAGE="$REGISTRY/seatsaathi/seat-search@$ss" -t "$REGISTRY/seatsaathi/$MITIGATED" "$W/mitigated" >/dev/null
docker build -q --build-arg BASE_IMAGE="$REGISTRY/seatsaathi/notifier@$no" -t "$REGISTRY/seatsaathi/$UNSIGNED" "$W/unsigned" >/dev/null
for t in "$PLANTED" "$MITIGATED" "$UNSIGNED"; do
  docker push -q "$REGISTRY/seatsaathi/$t" >/dev/null
done

echo "==> Step 6: VEX for the mitigated digest"
"$here/make-vex.sh" "$(digest seat-search "${MITIGATED#*:}")" > "$W/vex/seat-search-mitigated.openvex.json"

echo "==> Step 7: lab key pair and signatures (no transparency log)"
export COSIGN_PASSWORD="${COSIGN_PASSWORD:-lab04-only-password}"
if [ ! -f "$W/keys/cosign.key" ]; then
  (cd "$W/keys" && cosign generate-key-pair >/dev/null)
fi
cosign signing-config create --out "$W/keys/signing-config.json"
for t in $SERVICES "$PLANTED" "$MITIGATED"; do
  svc=${t%%:*}; tag=${t##*:}
  cosign sign --yes --key "$W/keys/cosign.key" --signing-config "$W/keys/signing-config.json" \
    "$REGISTRY/seatsaathi/$svc@$(digest "$svc" "$tag")" >/dev/null
  echo "signed $svc:$tag"
done

echo "==> Step 8: the gate's verdicts"
set +e
"$W/gate.sh" "$REGISTRY/seatsaathi/$PLANTED"; echo "exit $?"
"$W/gate.sh" "$REGISTRY/seatsaathi/$UNSIGNED"; echo "exit $?"
"$W/gate.sh" "$REGISTRY/seatsaathi/seat-search:1.4.2"; echo "exit $?"
"$W/gate.sh" "$REGISTRY/seatsaathi/$MITIGATED" "$W/vex/seat-search-mitigated.openvex.json"; echo "exit $?"
set -e
echo "solve: done. Run ./verify.sh"
