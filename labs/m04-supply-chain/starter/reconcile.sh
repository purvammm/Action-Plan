#!/usr/bin/env bash
# reconcile.sh [SCAN_DIR]: compare Trivy and Grype reports image by image.
#
# Reads <service>.trivy.json and <service>.grype.json from SCAN_DIR (default
# work/out/scan) and prints a Markdown report: counts per scanner, which Critical
# CVEs both scanners agree on, which only one of them reports, and which have a
# fix. Run Grype with --by-cve so both reports use CVE IDs; a GHSA ID left in
# Grype's column is an advisory with no CVE alias.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
scan="${1:-$here/out/scan}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

shopt -s nullglob
reports=("$scan"/*.trivy.json)
if [ ${#reports[@]} -eq 0 ]; then
  echo "reconcile.sh: no *.trivy.json reports in $scan" >&2
  exit 1
fi

trivy_ids() { # file severity -> sorted unique CVE IDs
  jq -r --arg s "$2" '[.Results[]?.Vulnerabilities[]? | select(.Severity == $s) | .VulnerabilityID] | unique | .[]' "$1"
}
grype_ids() { # file severity -> sorted unique IDs
  jq -r --arg s "$2" '[.matches[]? | select(.vulnerability.severity == $s) | .vulnerability.id] | unique | .[]' "$1"
}
join_ids() { paste -sd' ' - | sed 's/^$/none/'; }

echo "# Scanner reconciliation"
echo
echo "Generated $(date -u +%Y-%m-%dT%H:%MZ) from $(basename "$scan")/. C = Critical, H = High (unique CVE IDs)."
echo
echo "| Image | Trivy C / H | Grype C / H | Critical in both | Only Trivy | Only Grype | Critical with a fix |"
echo "|---|---|---|---|---|---|---|"
for t in "${reports[@]}"; do
  svc=$(basename "$t" .trivy.json)
  g="$scan/$svc.grype.json"
  if [ ! -f "$g" ]; then
    echo "| $svc | Grype report missing | | | | | |"
    continue
  fi
  trivy_ids "$t" CRITICAL | sort -u > "$tmp/$svc.tc"
  grype_ids "$g" Critical | sort -u > "$tmp/$svc.gc"
  th=$(trivy_ids "$t" HIGH | wc -l)
  gh=$(grype_ids "$g" High | wc -l)
  # Fixable: Trivy has a FixedVersion, or Grype's fix state is "fixed".
  {
    jq -r '.Results[]?.Vulnerabilities[]? | select(.Severity == "CRITICAL" and (.FixedVersion // "") != "") | .VulnerabilityID' "$t"
    jq -r '.matches[]? | select(.vulnerability.severity == "Critical" and .vulnerability.fix.state == "fixed") | .vulnerability.id' "$g"
  } | sort -u > "$tmp/$svc.fix"
  echo "| $svc | $(wc -l < "$tmp/$svc.tc") / $th | $(wc -l < "$tmp/$svc.gc") / $gh | $(comm -12 "$tmp/$svc.tc" "$tmp/$svc.gc" | wc -l) | $(comm -23 "$tmp/$svc.tc" "$tmp/$svc.gc" | wc -l) | $(comm -13 "$tmp/$svc.tc" "$tmp/$svc.gc" | wc -l) | $(wc -l < "$tmp/$svc.fix") |"
done

echo
echo "## Critical findings by image"
for t in "${reports[@]}"; do
  svc=$(basename "$t" .trivy.json)
  [ -f "$scan/$svc.grype.json" ] || continue
  echo
  echo "### $svc"
  echo
  echo "- Both scanners: $(comm -12 "$tmp/$svc.tc" "$tmp/$svc.gc" | join_ids)"
  echo "- Only Trivy: $(comm -23 "$tmp/$svc.tc" "$tmp/$svc.gc" | join_ids)"
  echo "- Only Grype: $(comm -13 "$tmp/$svc.tc" "$tmp/$svc.gc" | join_ids)"
  echo "- With a fixed version: $(join_ids < "$tmp/$svc.fix")"
  if [ -s "$tmp/$svc.tc" ] || [ -s "$tmp/$svc.gc" ]; then
    echo
    echo "| CVE | Package | Installed | Fixed in | Reported by |"
    echo "|---|---|---|---|---|"
    {
      jq -r '.Results[]?.Vulnerabilities[]? | select(.Severity == "CRITICAL") | [.VulnerabilityID, .PkgName, .InstalledVersion, (.FixedVersion // "none"), "Trivy"] | @tsv' "$t"
      jq -r '.matches[]? | select(.vulnerability.severity == "Critical") | [.vulnerability.id, .artifact.name, .artifact.version, ((.vulnerability.fix.versions // []) | join(", ") | if . == "" then "none" else . end), "Grype"] | @tsv' "$scan/$svc.grype.json"
    } | sort -u | awk -F'\t' '{print "| " $1 " | " $2 " | " $3 " | " $4 " | " $5 " |"}'
  fi
done
