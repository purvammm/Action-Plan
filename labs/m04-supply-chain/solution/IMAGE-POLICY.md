# SeatSaathi container image policy

Owner: platform team (Priya). Applies to every image deployed to `seatsaathi-dev` and `seatsaathi-prod`. Last reviewed 23 December 2026.

## Base images

- Java services: a `jlink` runtime on `gcr.io/distroless/base-debian13` or an `eclipse-temurin` JRE. Python services: `python:3.13-slim`. `web`: `nginxinc/nginx-unprivileged`. Docker Hardened Images or distroless are preferred whenever a service is rebuilt.
- A new base needs a pull request approved by the platform team, with Trivy and Grype results for it attached.
- Every image is rebuilt at least weekly, even without code changes, so base fixes reach production.

## Pinning

- Bases are written `name:tag@sha256:<index digest>`; Renovate opens a pull request when the tag moves.
- Every GitHub Action is pinned to a full 40-character commit SHA with the version in a comment, and its `action.yml` is checked for actions it uses by tag.
- CI tools are installed at pinned versions and verified with their checksum file and Sigstore bundle against the exact release-workflow identity.
- Deployments reference images by digest. Release tags are never re-pushed.

## Scanning and the gate

- Trivy and Grype scan every image digest when it is built, and every running image nightly.
- The gate refuses an image if either scanner reports a Critical with a fixed version, or if anything in it is listed in CISA KEV, unless a VEX statement covers that finding.
- Findings are compared by CVE ID (`grype --by-cve`). A finding counts if either scanner reports it.
- A Critical with no fix does not block, but it gets an owner and a decision within 7 days.

## VEX and exceptions

- VEX is allowed for `not_affected` (with a justification and an impact statement a reviewer can check) or `fixed`. It is never used for a finding nobody has analysed.
- VEX files live in `security/vex/`, one per image, name the image by digest, and need platform-team approval through CODEOWNERS. A rebuild means a new digest and a new review.
- VEX for a Critical or KEV finding expires after 14 days, by which time the component is upgraded or removed.
- Anything else that cannot be fixed in time is a dated exception, approved by Priya, for at most 30 days:

| Image | Finding | Reason | Owner | Expires |
|---|---|---|---|---|
| seat-search 1.4.2-mitigated | CVE-2021-44228, CVE-2021-45046 | Lab exercise only, never deployed | platform | 2027-01-06 |

## Signing and verification

- CI signs each image digest keylessly with cosign after the gate passes. Clusters trust only `https://github.com/<owner>/<repo>/.github/workflows/images.yml@refs/heads/main` with issuer `https://token.actions.githubusercontent.com`.
- Laptop and lab keys are for local testing, use a signing config without a transparency log, and are never trusted by a cluster.
- Admission policy (module 12) rejects any Pod whose image digest lacks that signature.

## CI pipeline

- Workflows run on `push` and `pull_request`. `pull_request_target` is not allowed.
- `permissions: contents: read` heads every workflow. Only build and sign jobs get `packages: write`; only the sign job gets `id-token: write`.
- Third-party actions never run in a job that holds write tokens or cloud credentials. Personal access tokens are not used in workflows.
- `actions/checkout` always sets `persist-credentials: false`.

## Secrets and incidents

- Secrets reach builds only through BuildKit secret mounts, never `ARG`, `ENV` or copied files.
- If a secret may be exposed, everything the affected job could reach is revoked in one change before anything is re-issued, the old credentials are tested to fail, and only then do pipelines restart.

## Ownership and review

- Each image has an owning team in CODEOWNERS. Fix within 48 hours for KEV, 7 days for a fixable Critical, 30 days for a High.
- The platform team reviews this policy every quarter and after any advisory affecting a tool we use.
