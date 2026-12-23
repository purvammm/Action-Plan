#!/usr/bin/env bash
# make-vex.sh DIGEST: print the OpenVEX document for seat-search:1.4.2-mitigated.
#
# The mitigated image carries log4j-core 2.14.1 with JndiLookup.class deleted
# (Apache's December 2021 mitigation), so the code behind CVE-2021-44228 and
# CVE-2021-45046 is not present. Scanners still match the JAR by version, which
# is exactly the case VEX exists for. The statements cover this digest only.
set -euo pipefail
digest="${1:?usage: make-vex.sh sha256:<digest of seat-search:1.4.2-mitigated>}"
[[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "make-vex.sh: not a digest: $digest" >&2; exit 2; }

jq -n --arg digest "$digest" --arg now "$(date -u +%Y-%m-%dT%H:%M:%SZ)" '
  def statement($cve; $ghsa): {
    vulnerability: {name: $cve, aliases: [$ghsa]},
    products: [{
      "@id": ("pkg:oci/seat-search@" + $digest),
      subcomponents: [{"@id": "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1"}]
    }],
    status: "not_affected",
    justification: "vulnerable_code_not_present",
    impact_statement: "org/apache/logging/log4j/core/lookup/JndiLookup.class was deleted from log4j-core-2.14.1.jar at build time (checked with unzip -l in the Dockerfile), so JNDI lookups cannot run. Valid for this digest only; the agent is to be upgraded or removed within 14 days."
  };
  {
    "@context": "https://openvex.dev/ns/v0.2.0",
    "@id": ("https://seatsaathi.test/vex/seat-search/" + ($digest | ltrimstr("sha256:") | .[0:12])),
    author: "SeatSaathi platform team",
    timestamp: $now,
    version: 1,
    statements: [
      statement("CVE-2021-44228"; "GHSA-jfh8-c2jp-5v3q"),
      statement("CVE-2021-45046"; "GHSA-7rjr-3q55-vv33")
    ]
  }'
