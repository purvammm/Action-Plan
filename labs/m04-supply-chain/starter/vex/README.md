# VEX statements for lab04

Put one OpenVEX document per image here, named after the image, for example
`seat-search-mitigated.openvex.json`. Both scanners read the same file:
`trivy image --vex <file>` and `grype --by-cve --vex <file>`.

Rules the team follows (they are also checked by `verify.sh`):

- The product is the image **digest**: `pkg:oci/<name>@sha256:<64 hex>`. Never a tag.
- Each statement names one vulnerability. Add the GitHub advisory ID in `aliases`
  so Grype matches it even without `--by-cve`.
- `not_affected` needs a `justification` (one of `component_not_present`,
  `vulnerable_code_not_present`, `vulnerable_code_not_in_execute_path`,
  `vulnerable_code_cannot_be_controlled_by_adversary`,
  `inline_mitigations_already_exist`) and an `impact_statement` a reviewer can check.
- A rebuilt image has a new digest, so its statements must be reviewed and re-issued.

Skeleton (replace the digest and fill in the reasons):

```json
{
  "@context": "https://openvex.dev/ns/v0.2.0",
  "@id": "https://seatsaathi.test/vex/seat-search/1.4.2-mitigated",
  "author": "SeatSaathi platform team",
  "timestamp": "2026-12-23T10:30:00+05:30",
  "version": 1,
  "statements": [
    {
      "vulnerability": {"name": "CVE-2021-44228", "aliases": ["GHSA-jfh8-c2jp-5v3q"]},
      "products": [
        {
          "@id": "pkg:oci/seat-search@sha256:<digest of seat-search:1.4.2-mitigated>",
          "subcomponents": [{"@id": "pkg:maven/org.apache.logging.log4j/log4j-core@2.14.1"}]
        }
      ],
      "status": "not_affected",
      "justification": "vulnerable_code_not_present",
      "impact_statement": "Say what was removed and how you checked it."
    }
  ]
}
```
