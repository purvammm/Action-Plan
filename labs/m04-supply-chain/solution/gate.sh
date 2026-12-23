#!/usr/bin/env bash
# gate.sh IMAGE_REF [VEX_FILE]: admit an image to the release path only if
#   1. it is signed with the team key, and
#   2. neither Trivy nor Grype reports a Critical with a fix available, and Grype
#      reports nothing listed in CISA KEV, after the optional VEX file is applied.
#
#   IMAGE_REF  localhost:5001/<repository>:<tag> or localhost:5001/<repository>@sha256:<digest>
#   VEX_FILE   optional OpenVEX document, read by both scanners
#   GATE_KEY   environment variable: public key to trust (default keys/cosign.pub next to this script)
#
# Exit codes: 0 admitted, 1 refused, 2 usage or tool error.
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
key="${GATE_KEY:-$here/keys/cosign.pub}"

usage() { echo "usage: gate.sh IMAGE_REF [VEX_FILE]" >&2; exit 2; }
[ $# -ge 1 ] && [ $# -le 2 ] || usage
ref=$1
vex=${2:-}
[ -z "$vex" ] || [ -f "$vex" ] || { echo "gate: VEX file $vex not found" >&2; exit 2; }
[ -f "$key" ] || { echo "gate: public key $key not found" >&2; exit 2; }
for t in cosign trivy grype jq curl; do
  command -v "$t" >/dev/null 2>&1 || { echo "gate: $t is not installed" >&2; exit 2; }
done
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

# 1. Resolve the reference to one digest and use only the digest from here on.
#    A tag could move between the check and the deployment; a digest cannot.
if [[ "$ref" =~ ^([^/]+)/(.+)@(sha256:[0-9a-f]{64})$ ]]; then
  registry=${BASH_REMATCH[1]}; repo=${BASH_REMATCH[2]}; digest=${BASH_REMATCH[3]}
elif [[ "$ref" =~ ^([^/]+)/([^@]+):([A-Za-z0-9_][A-Za-z0-9_.-]{0,127})$ ]]; then
  registry=${BASH_REMATCH[1]}; repo=${BASH_REMATCH[2]}; tag=${BASH_REMATCH[3]}
  digest=$(REGISTRY="$registry" "$here/digest-of.sh" "$repo" "$tag") || { echo "gate: $ref not found in $registry" >&2; exit 2; }
else
  usage
fi
image="$registry/$repo@$digest"
echo "gate: checking $image${vex:+ with VEX $(basename "$vex")}"

# 2. Signature first: an unsigned image is refused before any scanning.
if ! cosign verify --key "$key" --rekor-threshold=0 "$image" >/dev/null 2>"$tmp/cosign.err"; then
  reason=$(grep -m1 -iE 'error' "$tmp/cosign.err" | cut -c1-140)
  echo "REFUSED: no valid signature from the team key (${reason:-cosign verify failed})"
  exit 1
fi
echo "ok: signature verified with $(basename "$key")"

# 3. Two scanners on the same digest, straight from the registry, both reading the VEX file.
vex_args=()
[ -n "$vex" ] && vex_args=(--vex "$vex")
if ! trivy image --quiet --image-src remote --scanners vuln --severity CRITICAL --ignore-unfixed \
     ${vex_args[@]+"${vex_args[@]}"} --format json --output "$tmp/trivy.json" "$image" 2>"$tmp/trivy.err"; then
  echo "gate: Trivy failed: $(tail -n 1 "$tmp/trivy.err")" >&2
  exit 2
fi
if ! grype "registry:$image" --by-cve ${vex_args[@]+"${vex_args[@]}"} -q -o json --file "$tmp/grype.json" 2>"$tmp/grype.err"; then
  echo "gate: Grype failed: $(tail -n 1 "$tmp/grype.err")" >&2
  exit 2
fi

trivy_found=$(jq -r '[.Results[]?.Vulnerabilities[]?.VulnerabilityID] | unique | join(" ")' "$tmp/trivy.json")
grype_found=$(jq -r '[.matches[] | select(.vulnerability.severity == "Critical" and .vulnerability.fix.state == "fixed") | .vulnerability.id] | unique | join(" ")' "$tmp/grype.json")
kev_found=$(jq -r '[.matches[] | select((.vulnerability.knownExploited // []) | length > 0) | .vulnerability.id] | unique | join(" ")' "$tmp/grype.json")
suppressed=$(jq -r '[.ignoredMatches[]? | select(any(.appliedIgnoreRules[]?; .namespace == "vex")) | .vulnerability.id] | unique | join(" ")' "$tmp/grype.json")

# 4. The verdict.
status=0
if [ -n "$trivy_found" ]; then echo "REFUSED: Trivy reports fixable Critical: $trivy_found"; status=1; fi
if [ -n "$grype_found" ]; then echo "REFUSED: Grype reports fixable Critical: $grype_found"; status=1; fi
if [ -n "$kev_found" ]; then echo "REFUSED: Grype reports findings in CISA KEV: $kev_found"; status=1; fi
[ -n "$suppressed" ] && echo "note: suppressed by VEX: $suppressed"
if [ "$status" -eq 0 ]; then
  echo "ADMITTED: $image"
fi
exit "$status"
