#!/usr/bin/env bash
# gate.sh IMAGE_REF [VEX_FILE]: the image gate as Priya found it in her review.
#
# What is wrong with it: it scans a tag (which can move before the image is
# deployed), it never checks a signature, it ignores Grype, and `|| true` means it
# admits everything, whatever Trivy finds.
#
# Specification for the strict gate (lab step 8):
#   1. Accept localhost:5001/<repository>:<tag> or localhost:5001/<repository>@sha256:<digest>.
#      Resolve a tag to its digest once (./digest-of.sh) and use only the digest afterwards.
#   2. Refuse unless `cosign verify --key keys/cosign.pub --rekor-threshold=0 <name>@<digest>`
#      succeeds. Print "REFUSED: no valid signature from the team key".
#   3. Scan the digest from the registry with Trivy:
#        trivy image --quiet --image-src remote --scanners vuln --severity CRITICAL --ignore-unfixed
#      and with Grype (JSON output, so you can filter it with jq):
#        grype registry:<name>@<digest> --by-cve
#      passing --vex VEX_FILE to both when it is given.
#   4. Refuse, naming the scanner and the CVE IDs, if Trivy reports any finding, if Grype reports
#      a Critical whose fix state is "fixed", or if Grype marks any finding as known exploited
#      (CISA KEV, the knownExploited field). For example:
#      "REFUSED: Trivy reports fixable Critical: CVE-2021-44228".
#   5. Otherwise print "ADMITTED: <name>@<digest>".
#   Exit codes: 0 admitted, 1 refused, 2 usage or tool error.
set -euo pipefail
ref="${1:?usage: gate.sh IMAGE_REF [VEX_FILE]}"
trivy image --quiet --severity HIGH,CRITICAL "$ref" || true
echo "ADMITTED: $ref"
