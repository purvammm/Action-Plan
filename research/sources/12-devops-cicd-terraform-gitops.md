# Sources: 12 · DevOps: CI/CD, Terraform and GitOps

Sources consulted while writing [`prompts/12-devops-cicd-terraform-gitops.md`](../../prompts/12-devops-cicd-terraform-gitops.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026 to fact-check Part A (`devops-cicd-terraform-course.md`). Dates are those shown on the page or release; "n.d." means none was shown. "Search snippet" means only the search-result extract was read, and its date comes from the URL or the search result. Secondary sources are marked; facts that rest only on them stay in A12.

## Terraform, OpenTofu and HCP Terraform

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| hashicorp/terraform releases (GitHub) | https://github.com/hashicorp/terraform/releases | v1.17.0 21 Oct 2026; v1.17.3 2 Dec 2026 | Confirmed Terraform 1.17.x as the current line (A7) |
| Terraform v1.14.0 release notes | https://github.com/hashicorp/terraform/releases/tag/v1.14.0 | 19 Nov 2025 | Confirmed `terraform query`, list blocks in `.tfquery.hcl` files and `action` blocks (7.2, A12 item 1) |
| Terraform v1.15.0 release notes | https://github.com/hashicorp/terraform/releases/tag/v1.15.0 | 29 Apr 2026 | Confirmed variables and locals in module `source` and `version` (7.1, A12 item 1) |
| Terraform v1.17.0 release notes | https://github.com/hashicorp/terraform/releases/tag/v1.17.0 | 21 Oct 2026 | Terraform Policy is generally available and the `-policies` flag on `plan`, `apply` and `query` works in standard builds; variables in provider requirements. Corrected 7.4, which tied general availability to HCP Terraform only |
| Terraform policy (HashiCorp Developer) | https://developer.hashicorp.com/terraform/policy | n.d. | HCL policy syntax, local testing with the `tfpolicy` CLI, enforcement through HCP Terraform policy sets (7.4) |
| S3 backend (Terraform documentation) | https://developer.hashicorp.com/terraform/language/backend/s3 | n.d. | `use_lockfile` native locking; DynamoDB locking is deprecated and due for removal in a later minor release (6.4) |
| hashicorp/terraform LICENSE history (GitHub) | https://github.com/hashicorp/terraform/commits/main/LICENSE | Commits of 11 and 17 Mar 2026 | Terraform 1.6.0 and later stay under the Business Source License; the named licensor changed from HashiCorp to IBM in March 2026 (6.1) |
| IBM Completes Acquisition of HashiCorp (IBM Newsroom, search snippet) | https://newsroom.ibm.com/2025-02-27-ibm-completes-acquisition-of-hashicorp,-creates-comprehensive,-end-to-end-hybrid-cloud-platform | 27 Feb 2025 | Acquisition completed (6.1) |
| opentofu/opentofu releases (GitHub) | https://github.com/opentofu/opentofu/releases | v1.13.0 30 Sep 2026; v1.13.13 and v1.12.15 22 Dec 2026 | Confirmed OpenTofu 1.13.x as current, with 1.12 still patched (A7, A12 item 2) |
| OpenTofu v1.10.0 and v1.11.0 release notes | https://github.com/opentofu/opentofu/releases/tag/v1.11.0 | 24 Jun 2025; 9 Dec 2025 | Native S3 locking and OCI registries (1.10); ephemeral values, write-only attributes and the `enabled` meta-argument (1.11) (6.4, A12 item 2) |
| OpenTofu project page (CNCF, search snippet) | https://www.cncf.io/projects/opentofu/ | Accepted 23 Apr 2025 | Sandbox maturity level. Corrected 6.1 to add the CNCF status |
| KubeCon + CloudNativeCon North America 2026: OpenTofu Day (CNCF blog, search snippet) | https://www.cncf.io/blog/2026/10/02/kubecon-cloudnativecon-north-america-2026-join-the-cloud-native-community-at-opentofu-day/ | 2 Oct 2026 | Still a Sandbox project in October 2026; client-side state encryption is an OpenTofu-only feature (6.1, 6.4) |
| Continuing HCP Terraform's enhanced free tier experience (HashiCorp blog, search snippet) | https://www.hashicorp.com/en/blog/continuing-hcp-terraform-s-enhanced-free-tier-experience | Dec 2025 | The legacy Free plan ended on 31 March 2026 and remaining organisations moved to the enhanced Free tier (A7, A12 item 12) |
| Manage your HCP Terraform plan (HashiCorp docs, search snippet) | https://developer.hashicorp.com/terraform/cloud-docs/overview/manage-plan | n.d. | Free plans are capped at 500 managed resources; the product is still called HCP Terraform (A7) |
| Terraform Associate certification page (HashiCorp) | https://developer.hashicorp.com/certifications/terraform-associate | n.d. (read 23 Dec 2026) | 004: the eight objectives as listed, multiple choice, online proctored, 1 hour, valid 2 years, tests Terraform 1.12, US$70.50 plus taxes, no published weights (A10) |
| Terraform Associate 004 Certification Without the Guesswork (iSecPrep, secondary, search snippet) | https://www.isecprep.com/2026/09/15/terraform-associate-004-certification-without-the-guesswork/ | 15 Sep 2026 | Reports 57 items. HashiCorp does not publish a count, so the count stays in A12 item 3 |

## Git and GitHub Actions

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| GH-200 study guide (Microsoft Learn) | https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/gh-200 | Last updated 5 Feb 2026 | Skills measured as of January 2026, the five domains and their weights, passing score 700 (A10) |
| actions/runner-images README (GitHub) | https://github.com/actions/runner-images | n.d. (read 23 Dec 2026) | `ubuntu-latest` maps to Ubuntu 26.04 (A7) |
| Ubuntu 26 generally available and latest migration (GitHub changelog, search snippet) | https://blog.github.com/changelog/2026-09-17-ubuntu-26-generally-available-and-latest-migration/ | 17 Sep 2026 | The label moved between 19 October and 19 November 2026 (A7) |
| `ubuntu-latest` label will use Ubuntu 26.04 in November 2026 (actions/runner-images issue 14748, search snippet) | https://github.com/actions/runner-images/issues/14748 | 17 Sep 2026 | Same rollout window (A7) |
| Pricing changes for GitHub Actions (GitHub) | https://github.com/resources/insights/2026-pricing-changes-for-github-actions | Original announcement 16 Dec 2025 | Hosted-runner prices cut by up to 39% from 1 January 2026; the self-hosted platform charge was postponed; standard runners on public repositories stay free (4.4, A7, A12 item 6) |
| Actions: YAML anchors and non-public workflow templates (GitHub changelog, search snippet) | https://blog.github.com/changelog/2025-09-18-actions-yaml-anchors-and-non-public-workflow-templates/ | 18 Sep 2025 | YAML anchors work in workflows (4.3) |
| GHSA-mrrh-fwg8-r2c3, tj-actions/changed-files (GitHub Advisory Database) | https://github.com/advisories/GHSA-mrrh-fwg8-r2c3 | 15 Mar 2025 | CVE-2025-30066, the March 2025 compromise (4.5) |
| GHSA-69fq-xp46-6x23, Trivy ecosystem supply chain was briefly compromised (GitHub Advisory Database) | https://github.com/advisories/GHSA-69fq-xp46-6x23 | 24 Mar 2026 | CVE-2026-33634, affecting Trivy 0.69.4, `trivy-action` before 0.35.0 and `setup-trivy` before 0.2.6. Added to 4.5 as a case study because the course runs Trivy in CI |
| SHA-256 Git repositories are now in public preview (GitHub changelog, search snippet) | https://blog.github.com/changelog/2026-12-03-sha-256-git-repositories-are-now-in-public-preview/ | 3 Dec 2026 | GitHub's SHA-256 preview (3.1) |
| Git v2.98 release notes (git/git) | https://github.com/git/git/blob/v2.98.0/Documentation/RelNotes/2.98.0.adoc | Tagged 21 Dec 2026 | Git 3.0 is not released; 2.98 is meant to be the third-last release before 3.0 (A7, 3.1) |
| BreakingChanges (git/git at v2.98.0) | https://github.com/git/git/blob/v2.98.0/Documentation/BreakingChanges.adoc | n.d. | Planned Git 3.0 defaults: SHA-256, reftable and `main` (3.1) |

## Builds, quality gates and Jenkins

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| apache/maven releases (GitHub) | https://github.com/apache/maven/releases | 3.10.0 1 Oct 2026; 3.10.3 10 Dec 2026; 4.0.0-rc-7 24 Sep 2026 | Maven 3.10.x is current and Maven 4 is still a release candidate (5.1, A7) |
| gradle/gradle releases (GitHub) | https://github.com/gradle/gradle/releases | 9.9.4 10 Dec 2026 | Gradle 9.x is current (A7) |
| Java Support Policy (Jenkins, search snippet) | https://www.jenkins.io/doc/administration/requirements/java/ | n.d. | Java 17 support ended with LTS 2.541.3 (March 2026); Java 21 and 25 are supported (5.4, A7) |
| Jenkins LTS 2.555.1 changelog (search snippet) | https://www.jenkins.io/changelog-stable/2.555.1 | Apr 2026 | Java 21 or 25 is required (5.4, A7, A12 item 11) |
| SonarQube Server 2026.1 LTA: pull request analysis (Sonar docs, search snippet) | https://docs.sonarsource.com/sonarqube-server/2026.1/analyzing-source-code/pull-request-analysis/introduction | n.d. | 2026.1 is the current LTA (A7, A12 item 11) |
| Release SonarQube 2026.1 LTA (SonarSource/docker-sonarqube pull request 841, search snippet) | https://github.com/SonarSource/docker-sonarqube/pull/841 | Jan 2026 | LTA Docker images published (A7) |
| GitHub integration (SonarQube Server docs, search snippet) | https://docs.sonarsource.com/sonarqube-server/8.9/alm-integration/github-integration | n.d. | Community Build analyses only the main branch; branch and pull-request analysis need Developer Edition or above. Corrected 5.3 and clarified the M5 lab |
| SonarQube Cloud subscription plans (Sonar docs) | https://docs.sonarsource.com/sonarqube-cloud/administering-sonarcloud/managing-subscription/subscription-plans | n.d. | Free plan: main-branch and pull-request analysis; OSS plan: free branch and pull-request analysis for public repositories (5.3) |
| SonarQube Cloud pull request analysis (Sonar docs, search snippet) | https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/pull-request-analysis | n.d. | On the Free plan, pull-request analysis covers only pull requests that target the main branch (5.3) |

## GitOps and delivery

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| argoproj/argo-cd releases (GitHub) | https://github.com/argoproj/argo-cd/releases | v3.6.7, v3.5.13 and v3.4.19 on 15 Dec 2026 | Argo CD 3.6 is current and three minors are patched (A7, A12 item 7) |
| fluxcd/flux2 releases (GitHub) | https://github.com/fluxcd/flux2/releases | v2.10.0 26 Oct 2026; v2.10.2 10 Dec 2026 | Corrected Flux 2.9 to 2.10 (A7) |
| argoproj/argo-rollouts releases (GitHub) | https://github.com/argoproj/argo-rollouts/releases | v1.11.0 9 Dec 2026 | Current Argo Rollouts release for A12 item 7 |
| helm/helm releases (GitHub) | https://github.com/helm/helm/releases | v4.0.0 12 Nov 2025; v4.3.3 6 Dec 2026 | Helm 4 is the current major (9.2, A7) |
| Migrating to CEL Policies (Kyverno docs) | https://kyverno.io/docs/guides/migration-to-cel/ | n.d. | `ClusterPolicy` and `Policy` were deprecated in 1.19 and removed in 1.20; `verifyImages` rules map to `ImageValidatingPolicy`. Corrected 10.4 and A12 item 7 |
| kyverno/kyverno v1.20.0 release (GitHub) | https://github.com/kyverno/kyverno/releases/tag/v1.20.0 | 12 Nov 2026 | Current Kyverno release (10.4, A12 item 7) |
| Announcing Kyverno release 1.19 (Kyverno blog, search snippet) | https://kyverno.io/blog/2026/08/20/announcing-kyverno-release-1.19/ | 20 Aug 2026 | The CEL-based policy types cover everything `ClusterPolicy` did, including image verification (10.4) |
| Backstage v1.49.0 release notes (search snippet) | https://backstage.io/docs/releases/v1.49.0/ | n.d. | New apps use the new frontend system by default, with a `--legacy` flag for the old one (12.2, A12 item 15) |
| backstage/backstage releases (GitHub) | https://github.com/backstage/backstage/releases | v1.58.0 15 Dec 2026 | Current Backstage release (A12 item 15) |

## Secrets and supply chain

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| sigstore/cosign releases (GitHub) | https://github.com/sigstore/cosign/releases | v3.1.7 17 Dec 2026 | cosign 3.x is current (A7, A12 item 10) |
| SLSA specification v1.2 | https://slsa.dev/spec/v1.2/ | n.d. | v1.2 is the current version, with Build and Source tracks (10.4, A12 item 10) |
| Announcing OpenBao v2.7 (OpenBao blog, search snippet) | https://openbao.org/blog/release-v2-7-0/ | Oct 2026 | OpenBao 2.7 is the current minor (10.1, A12 item 9) |
| openbao/openbao releases (GitHub) | https://github.com/openbao/openbao/releases | v2.7.4 17 Dec 2026 | Current OpenBao patch (A12 item 9) |
| OpenBao (OpenSSF project page, search snippet) | https://openssf.org/projects/openbao/ | n.d. | OpenBao is an OpenSSF project aiming at an OSI-approved licence (10.1) |
| Vault Fork OpenBao Adds External Keys and Quantum-Ready TLS (InfoQ, secondary, search snippet) | https://www.infoq.com/news/2026/11/vault-fork-openbao-27/ | Nov 2026 | The fork followed Vault's 2023 move to the BSL; OpenBao is MPL 2.0 (10.1) |
| getsops/sops releases (GitHub) | https://github.com/getsops/sops/releases | v3.13.3 23 Jul 2026 | SOPS is maintained (10.2, A12 item 9) |
| Widespread Supply Chain Compromise Impacting npm Ecosystem (CISA, search snippet) | https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem | 23 Sep 2025 | The 2025 npm worm (Shai-Hulud) case study (10.5) |

## Configuration and Python

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| ansible (PyPI) | https://pypi.org/project/ansible/ | 15.0.0 17 Nov 2026; 15.1.0 1 Dec 2026 | Corrected community package 14 to 15; 15.x depends on ansible-core 2.22 (A7) |
| ansible-core (PyPI) | https://pypi.org/project/ansible-core/ | 2.22.0 2 Nov 2026; 2.22.1 30 Nov 2026 | Corrected 2.21 to 2.22; needs Python 3.13 or later and lists 3.13 to 3.15 (A7, A12 item 13) |
| Python release-cycle data (python.org PEPs API) | https://peps.python.org/api/release-cycle.json | n.d. | 3.15 first released on 9 Oct 2026; 3.13 now gets security fixes only. Corrected A7 to Python 3.14 or 3.15 |

## DORA

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| DORA's software delivery performance metrics (dora.dev guide) | https://dora.dev/guides/dora-metrics/ | Last updated 5 Jan 2026 | The five metric names as written in 1.3 |
| DORA research | https://dora.dev/research/ | n.d. | The 2025 finding that AI acts as an amplifier; no 2026 report listed (1.3) |
| DORA AI Capabilities Model | https://dora.dev/ai/capabilities-model/ | n.d. | Seven capabilities that amplify the benefits of AI (1.3) |
| ROI of AI-assisted Software Development report (DORA) | https://dora.dev/ai/roi/report/ | Last updated 22 Apr 2026 | A newer DORA publication; added to A12 item 14 |
| What's next for DORA? (LeadDev, secondary) | https://leaddev.com/reporting/whats-next-for-dora | Dec 2026 | DORA said in a September LinkedIn post that it would not run the survey this year; Google gave no reason beyond a move to more qualitative research. Reworded 1.3; stays in A12 item 14 |
| DORA benchmarks by performance band (Dotwork, secondary, search snippet) | https://dotwork.com/engineering-delivery/benchmarks | Dec 2026 | Same September 2026 announcement; no newer benchmark set (1.3) |

## Environment, licences and job market

| Source | URL | Date shown | What it confirmed or corrected |
|---|---|---|---|
| Docker Desktop license agreement (Docker docs) | https://docs.docker.com/subscription-billing/desktop-license/ | n.d. | Free for personal use, education, non-commercial open source and businesses with fewer than 250 employees and under US$10 million revenue. Corrected A3 |
| Ubuntu 26.04.1 LTS (Resolute Raccoon) release page | https://releases.ubuntu.com/26.04/ | Files dated 27 Aug 2026 | Ubuntu 26.04 LTS is available for WSL 2 (A3) |
| DevOps Engineer, Dhruv Technology, Bengaluru (Jobaaj, secondary, search snippet) | https://www.jobaaj.com/job/dhruv-technology-system-solution-devops-engineer-bengaluru-8-to-12-years-2361578 | Dec 2026 | EKS, Terraform, Argo CD and Prometheus (A4) |
| Lead DevOps Engineer, Sonata Software, Bengaluru (Jobaaj, secondary, search snippet) | https://www.jobaaj.com/job/sonata-software-lead-devops-engineer-bengaluru-10-to-15-years-2361576 | Dec 2026 | Terraform, GitHub Actions and AWS ECS (A4) |
| Senior DevOps Engineer, PCSION Web, Bengaluru (TechJunction, secondary, search snippet) | https://techjunction.co/job/20126-senior-devops-engineer-aws-eks-ecr-vpc-lambda-kubernetes-argocd-gitops-terraform-ansible-jenkins-github-actions-kafka-grafana-aiops-hybrid-pcsion-web-bengaluru/ | Dec 2026 | AWS, Argo CD with GitOps, Terraform, Ansible, Jenkins and GitHub Actions (A4) |

## Not verified here (covered by A12)

- The primary DORA announcement of the survey pause (a LinkedIn post) was not reached; only secondary reports confirm it (A12 item 14).
- Terraform Associate 004 question count (A12 item 3) and the GH-200 price in India (A12 item 4).
- OpenTofu support window (A12 item 2); current action major versions, the JavaScript-action Node.js runtime and cache limits (A12 item 5).
- Kubernetes versions supported by kind node images and Argo CD (A12 item 7), Helm 4 chart compatibility (A12 item 8), Vault Community Edition version and External Secrets Operator status (A12 item 9), cosign 3.x flags (A12 item 10), SonarQube memory and Java requirements (A12 item 11).
- AWS Free Tier terms for new accounts and `ap-south-1` prices for NAT gateways and public IPv4 addresses (A12 item 12).
