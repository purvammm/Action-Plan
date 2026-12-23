# 12 · DevOps: CI/CD, Terraform and GitOps

> **What this is:** A complete prompt for an AI coding agent. The agent builds `devops-cicd-terraform-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/12-devops-cicd-terraform-gitops.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `devops-cicd-terraform-course.html` on a new branch, `devops-cicd-terraform-course` |
| **Length** | 80 sessions of about 60 minutes, about 9 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | D · Production ownership (course 1 of 4) |
| **Why it pays** | DevOps engineers report ₹8.8–9.7 LPA at 2–6 years (AmbitionBox, self-reported), and platform engineering managers reach ₹75.6 LPA at 15+ years (TeamLease Digital, 2026); the pay grows with platform ownership. Sources: [Masai on AmbitionBox DevOps pay](https://www.masaischool.com/resources/devops-engineer-salary-in-india), [TeamLease via MSN](https://www.msn.com/en-in/news/other/india-faces-53-60-talent-gap-in-genai-and-cloud-teamlease-digital/ar-AA2dcA8J) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a staff platform engineer who has built and run delivery platforms for Java and Python services for many years: GitHub Actions and Jenkins pipelines, Terraform and OpenTofu estates on AWS, and Argo CD fleets. You have hired DevOps and platform engineers in Bengaluru and in Europe, so you know which skills separate a candidate who has followed tutorials from one who can be trusted with production. You also design hands-on technical training, and every lab you write ends in a check the learner can run.

### A2. What you are building

**Green Pipeline** is a course app that takes a Java developer who has never owned a delivery pipeline to the level of a job-ready DevOps or platform engineer. The learner builds the delivery system of one fictional company from scratch: Linux and Git fluency, a hardened GitHub Actions pipeline, infrastructure as code with Terraform and OpenTofu, configuration with Ansible, GitOps with Argo CD, a signed and verified software supply chain, progressive delivery, and finally a golden-path platform with Backstage. The core experience is a daily 60-minute session that mixes a short lesson, a simulator or a hands-on lab on the learner's laptop, and spaced review, with four portfolio projects that grow into one capstone.

| Item | Value |
|---|---|
| Output file | `devops-cicd-terraform-course.html` |
| Storage key | `devops-course:v1` |
| Branch name | `devops-cicd-terraform-course` |
| Course length | 80 sessions of about 60 minutes (about 80 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 9 weeks |

### A3. Who it is for

The learner is Purvam Prajapati, a software engineer at TCS in India (B.Tech in Computer Science, currently in a technical training role). He is comfortable with Java and SQL/PL-SQL, knows basic Python, and has done academic machine-learning and computer-vision work. His goal is a product-company engineering role in India in 2027, then possibly Europe (Netherlands, Germany, Ireland) or a Big Tech internal transfer. He studies on weekday evenings and weekends alongside a full-time job and practises DSA every day, so each session must fit in about 60 minutes.

What helps: he reads Java build output fluently, understands Maven-style dependency trees, writes SQL, and has seen enterprise change processes from the inside. Service-company projects often run Jenkins, so he may already have clicked "Build Now" without owning the Jenkinsfile.

Gaps to expect: Linux beyond basic commands, shell scripting that fails safely, Git beyond add, commit and push, YAML-based pipeline design, cloud identity (IAM, OIDC), state-based infrastructure tools, Kubernetes basics, and security thinking about pipelines. Treat these as first-time topics and use worked examples before independent tasks.

Assumptions for the agent:

- Machine: Windows 11 with WSL 2 (Ubuntu 24.04 or 26.04 LTS) as the main environment, 16 GB RAM assumed, 8 GB minimum with the lighter lab variants. Give macOS and Linux differences only where commands differ.
- Docker: Docker Engine inside WSL 2 is the default. Docker Desktop is free only for personal use, education, non-commercial open source and small businesses (fewer than 250 employees and under US$10 million revenue), so mention its licence terms and offer Engine or Rancher Desktop as the alternative.
- Accounts: a personal GitHub account (free plan), an AWS account for a few IaC labs (free tier only, with the guardrails in A7), and optionally an HCP Terraform free organisation.
- Budget: free tools and free tiers only. Optional paid items, clearly marked: the HashiCorp Terraform Associate exam fee and the GitHub Actions (GH-200) exam fee. Every cloud lab must also have a zero-cost local path.

### A4. Job-ready outcomes

By the end, the learner can:

1. Design, build and secure a GitHub Actions pipeline for a Java service that builds, tests, scans, versions and publishes a container image, with least-privilege permissions, actions pinned to commit SHAs, OIDC instead of stored cloud keys, and a median pull-request run under 8 minutes.
2. Read, write and review a Jenkinsfile (declarative pipeline, shared library step) and map it to an equivalent GitHub Actions workflow.
3. Use Git in depth: explain the object model, choose between merge and rebase, recover lost work with the reflog, find a regression with `git bisect run`, and justify a branching strategy (trunk-based development by default) to a team.
4. Write Bash and Python automation that fails safely, is idempotent and is tested (bats, pytest), and lint it in CI.
5. Provision cloud infrastructure with Terraform and with OpenTofu: modules, remote state with locking, environments, import, drift detection, refactoring with `moved` blocks, `terraform test`, and policy as code (Conftest and Terraform Policy), driven by plan-on-PR and apply-on-merge workflows.
6. Explain the Terraform licence change, the OpenTofu fork and the current feature differences, and choose between them for a given organisation.
7. Configure servers idempotently with Ansible roles, test them with Molecule, and say when immutable images make configuration management unnecessary.
8. Deploy to Kubernetes with GitOps: Argo CD Applications and ApplicationSets, Kustomize overlays, promotion by pull request, self-healing and drift handling, and compare the approach with Flux.
9. Manage secrets without putting them in Git (Vault or OpenBao, SOPS, External Secrets) and run a leaked-secret response: revoke, rotate, purge, prevent.
10. Secure the software supply chain: generate SBOMs, scan dependencies and images with severity gates, sign images keylessly with cosign, attach provenance, verify signatures at deploy time, and place the result on the SLSA levels.
11. Release safely with rolling, blue-green and canary strategies, automated canary analysis, feature flags through OpenFeature, and expand-and-contract database migrations.
12. Measure delivery with the five DORA metrics, build a golden path with Backstage, and explain cost drivers of CI and cloud environments with FinOps basics.

Target job titles: DevOps Engineer, Platform Engineer, Cloud/DevOps Engineer, Build and Release Engineer, Infrastructure Engineer, CI/CD Engineer, and in Europe also Platform Engineer (Developer Experience) and Cloud Engineer. In India the same roles appear as SDE (DevOps/Infra), Member of Technical Staff (Platform) or Engineer II (DevOps) at product companies and global capability centres in Bengaluru, Hyderabad and Pune.

What recent postings and interviewers check (December 2026 research, see the sources file):

- Terraform in depth, especially state: where it lives, how it is locked, how to recover from drift or a broken apply, and how to structure modules and environments.
- GitHub Actions or another CI system designed by the candidate, not just used: caching, reuse, environments, and pipeline security (permissions, OIDC, pinning).
- GitOps with Argo CD, plus enough Kubernetes to debug a failed rollout.
- AWS (most common in Indian postings), then Azure and GCP; IAM and networking basics.
- Scripting in Bash and Python, Linux troubleshooting under pressure.
- Supply-chain security and secrets handling as everyday expectations rather than specialist skills.
- Platform thinking: golden paths, self-service, developer experience and adoption metrics.
- Scenario rounds: "a deploy failed at 2 a.m., walk me through it", "two engineers ran apply at the same time", "a secret was pushed to a public repository".

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Foundations | 18 (M1–M3) | DevOps ways of working, DORA metrics, Linux, Bash and Python automation, Git in depth | Mixed test, then a timed Git and Linux repair task: recover a broken branch and fix a failing systemd service with a script |
| 2. Continuous integration | 13 (M4–M5) | GitHub Actions in depth and its security, builds, artefacts, tests, quality gates, Jenkins | Mixed test, then fix a vulnerable, slow workflow: it must pass zizmor and actionlint and cut run time by a stated amount |
| 3. Infrastructure as code | 17 (M6–M8) | Terraform and OpenTofu, modules, state, testing, policy, pipelines, Ansible | Mixed test, then repair a Terraform repository with drift, a failing policy and a refactor that would destroy a resource |
| 4. Continuous delivery and security | 18 (M9–M11) | GitOps with Argo CD, secrets, supply chain, release strategies, feature flags | Mixed test, then ship a signed image through GitOps with a canary that must abort on a bad build |
| 5. Platform and job readiness | 14 (M12–M13) | Platform engineering, Backstage, FinOps, capstone, interview practice | Final mixed test and a 60-minute mock interview with a design and a troubleshooting part |

Session counting rules for the planner: every numbered lesson is one session; every **Lab**, **Review**, **Checkpoint** and **Mock interview** line is one session unless it states otherwise; a **Project** line states its own count. Each module heading gives the total, and the totals add up to 80.

Session mix at Standard pace:

- Lessons: 55 sessions (about 69%). Each lesson includes its "Try it" practice and, where listed, a simulator.
- Labs: 12 sessions (15%). Every lab is also a milestone of one of the four portfolio projects (A9).
- Reviews: 5 weekly review sessions (6%), placed in M2, M4, M6, M9 and M12 at Standard pace.
- Checkpoints: 5 sessions (6%), one per phase. In a week that holds a checkpoint, its mixed test also counts as that week's review and pulls in the due flashcards.
- Project work and interview practice: 2 capstone project sessions and 1 mock interview (4%), plus the interview lessons in M13. Mock-interview questions also appear in every review.

Paces: **Light** 6 sessions a week (1 on four weekdays, 1 on each weekend day; about 14 weeks); **Standard** 9 a week (about 9 weeks); **Intensive** 14 a week (2 a day; about 6 weeks). At Light and Intensive pace the planner floats the review sessions so that there is still one per calendar week.

### A6. Syllabus

#### M1 · DevOps foundations and delivery metrics (5 sessions)

Sets up the vocabulary, the running scenario and the metrics the rest of the course improves, so every later tool has a reason.

- 1.1 What DevOps is and is not: CALMS, the three ways (flow, feedback, continual learning), "you build it, you run it", how DevOps, SRE and platform engineering differ and overlap, team topologies (stream-aligned, platform, enabling, complicated-subsystem teams) and their interaction modes
- 1.2 Flow and value streams: lead time versus cycle time, batch size, work in progress, queues and hand-offs, a value-stream map of Tiffin Tracks' Friday release from commit to production, toil, change approval boards versus peer review
- 1.3 The five DORA metrics: change lead time, deployment frequency, failed deployment recovery time, change fail rate and deployment rework rate; throughput versus instability; how to compute each from Git, CI and incident data; Goodhart's law; what the 2025 DORA report found about AI as an amplifier and its seven-capability AI model; DORA's decision not to run a 2026 survey
- 1.4 The delivery toolchain map: Git, CI, artefact registry, infrastructure as code, GitOps controller, runtime and feedback, which course module owns each box, and where the other courses in the pack take over (Kubernetes depth, observability depth, AWS depth)
- Lab: Build the DORA calculator script in Python over a CSV of 90 days of Tiffin Tracks deployments and incidents; done when the five metrics match the provided expected JSON and the learner can explain one surprising value.

#### M2 · Linux, Bash and Python for DevOps (7 sessions)

Gives the command-line and scripting fluency that every pipeline step, container and server in the course depends on.

- 2.1 WSL 2, files and access: WSL 2 set-up and `systemd=true` in `/etc/wsl.conf`, where to keep files (Linux file system, not `/mnt/c`), the file-system hierarchy, users and groups, `chmod`, `chown`, `umask`, setuid and sticky bits, `sudo` with least privilege, SSH keys (ed25519), `ssh-agent` and `~/.ssh/config`, `scp` versus `rsync`
- 2.2 Processes and services: `ps`, `top`, signals (SIGTERM versus SIGKILL), exit codes, job control; systemd units, `systemctl`, `journalctl -u -f`, restart policies, timers versus cron, hardening options (`User=`, `ProtectSystem=`, `NoNewPrivileges=`)
- 2.3 Text, JSON and network tools: `grep`, `sed`, `awk`, `cut`, `sort`, `uniq`, `xargs`, `find`, pipes and redirection, `jq` and `yq`; `ip`, `ss -tlnp`, `curl -v` with timing output, `dig`, `nc`, `openssl s_client`, common HTTP status codes and what they suggest
- 2.4 Bash that fails safely: shebang, `set -euo pipefail` and its traps, quoting, arrays, functions, `trap` for clean-up, `mktemp`, `getopts`, retries with backoff, waiting for a health endpoint, idempotent scripts, ShellCheck, shfmt and bats tests
- 2.5 Python automation with uv: `uv init`, `uv add`, lock files and `uv run`, a CLI with argparse or Typer, `subprocess.run` without `shell=True`, `pathlib`, logging, HTTP calls with timeouts and retries, calling the GitHub REST API through `gh api` or httpx, pytest and ruff
- Lab: Run `menu-api` as a hardened systemd service in WSL 2, write `wait-for-healthy.sh` (Bash, bats-tested) and `release-notes.py` (Python, pytest-tested), then diagnose four injected faults (port in use, wrong permissions, missing environment variable, disk full); done when `systemctl is-active menu-api` prints `active`, `curl -f localhost:8080/actuator/health` returns 200, and both test suites and ShellCheck pass.
- Review: weekly mixed review of M1–M2, due flashcards and the weakest topic.

#### M3 · Git in depth (6 sessions)

Turns Git from a backup tool into the system of record that trunk-based delivery, code review and GitOps rely on.

- 3.1 The object model: blobs, trees, commits, tags, refs, `HEAD`, the index, how the commit graph forms, `git cat-file`, the reflog; the planned Git 3.0 defaults (SHA-256, reftable, `main`) and GitHub's SHA-256 preview
- 3.2 Merging, rebasing and cherry-picking: fast-forward and three-way merges, conflict resolution and `rerere`, interactive rebase (squash, fixup, reword, `--autosquash`), why not to rebase shared history, `push --force-with-lease`, cherry-picking hotfixes to a release branch
- 3.3 Recovery and investigation: `restore`, `reset` (soft, mixed, hard) versus `revert`, recovering commits from the reflog, `git bisect run` with a test script, `blame -w -C`, `stash`, worktrees for parallel fixes
- 3.4 Branching, reviews and large repositories: trunk-based development with short-lived branches and feature flags, GitHub Flow, GitFlow and when it still fits, release branches, merge queues, Conventional Commits, CODEOWNERS, rulesets and required checks, signed commits with SSH keys, pre-commit hooks, monorepo trade-offs with sparse checkout, partial clone, Git LFS and path filters, purging a secret from history with `git filter-repo` (after rotating it)
- Lab: Git surgery on a prepared repository: recover a "lost" commit, bisect a regression in `order-api` automatically, split a messy branch with interactive rebase, resolve a conflict and cherry-pick the fix to `release/1.4`; done when `labs/m03/verify.sh` confirms the expected commit graph and test results.
- Checkpoint: Phase 1 mixed test (Linux, scripting, Git, DORA) and the timed repair task in A5.

#### M4 · GitHub Actions in depth (7 sessions)

Builds the continuous-integration backbone of the course and its security model, because pipelines are now a main attack path into companies.

- 4.1 Workflow anatomy: events (`push`, `pull_request`, `workflow_dispatch` with typed inputs, `schedule`, `workflow_run`), jobs, steps, runners, contexts and `${{ }}` expressions, `needs`, `if`, `concurrency` groups with `cancel-in-progress`, the `GITHUB_TOKEN`, reading logs and re-running failed jobs, debug logging, actionlint
- 4.2 Matrices, services, caches and artefacts: `strategy.matrix` with `include` and `exclude`, `fail-fast`, `max-parallel`, service containers for PostgreSQL, cache keys and restore keys, setup-java caching for Maven and Gradle, upload and download of artefacts and retention, job outputs through `GITHUB_OUTPUT`, `GITHUB_ENV`, job summaries through `GITHUB_STEP_SUMMARY`
- 4.3 Reuse at scale: composite, JavaScript and container actions and their metadata, reusable workflows (`workflow_call` inputs, secrets and outputs), organisation workflow templates, YAML anchors, versioning and releasing your own actions, path filters and change detection for monorepos
- 4.4 Environments and runners: environments with required reviewers, wait timers and branch policies, environment secrets and variables, deployment concurrency; GitHub-hosted runners (the current `ubuntu-latest` image, arm64 runners, larger runners), self-hosted and ephemeral runners, Actions Runner Controller in outline, why self-hosted runners never serve public repositories, billing per minute and the 2026 price changes
- 4.5 Pipeline security: least-privilege `permissions`, `pull_request` versus `pull_request_target` ("pwn requests"), script injection through untrusted contexts and the environment-variable fix, pinning third-party actions to full commit SHAs, Dependabot for actions, organisation allow-lists, artifact attestations, the March 2025 `tj-actions/changed-files` and March 2026 Trivy compromises as case studies, OIDC federation to AWS with `id-token: write` and a trust policy restricted by repository, branch and environment, zizmor
- Lab: Build CI for `menu-api` (Maven): build, unit tests, integration tests against a PostgreSQL service container, a matrix on JDK 21 and 25, cached dependencies, a test summary, then harden it (permissions, SHA pins, Dependabot, zizmor) and replace a stored AWS key with OIDC to a read-only role; done when the pull request shows green checks and a summary table, zizmor and actionlint report no findings, and the AWS step works with no stored secret.
- Review: weekly mixed review of M3–M4, due flashcards and the weakest topic.

#### M5 · Builds, artefacts, quality gates and Jenkins (6 sessions)

Covers what a pipeline produces and how it decides that a build is good enough, including the Jenkins estates the learner will meet in Indian enterprises.

- 5.1 Java builds and container images in CI: Maven lifecycle and Gradle tasks, wrappers, dependency locking, reproducible builds, multi-module builds, why Maven 4 is not yet the default; multi-stage Dockerfiles for Java, Jib, layered JARs, BuildKit cache, multi-architecture images with buildx, non-root users and small runtime images (Docker depth lives in the Docker and Kubernetes course)
- 5.2 Versioning, registries and promotion: semantic versioning, tags from Git, Conventional Commits to changelogs, mutable tags versus digests, GitHub Container Registry and Maven repositories, "build once, deploy many", artefact retention and clean-up
- 5.3 Tests and quality gates: the test pyramid in CI, Testcontainers, contract tests (Pact) in outline, smoke tests after deploy, flaky-test quarantine, sharding, JaCoCo coverage, SonarQube quality gates on new code with pull-request decoration (SonarQube Cloud or a commercial Server edition; Community Build analyses only the main branch), Spotless and Checkstyle, when to block and when to warn, measuring pipeline duration at p50 and p90
- 5.4 Jenkins pipelines as code and migration: controller and agents, the Java 21 or 25 requirement of current LTS releases, declarative Jenkinsfile (agents, stages, `environment`, `withCredentials`, `when`, `post`, `parallel`, `input`, timeouts), multibranch pipelines, shared libraries, Configuration as Code, plugin hygiene, mapping Jenkins concepts to GitHub Actions and the GitHub Actions Importer
- Lab: Build, test and publish `order-api` (Gradle) as a multi-architecture image to GHCR with semantic-version and digest tags, send coverage to a local SonarQube Community Build with a quality gate (it has no pull-request analysis, so the CI job waits for the gate result), and run the same pipeline as a Jenkinsfile on Jenkins LTS in Docker with Configuration as Code; done when the image has OCI labels for version and commit, the gate blocks a pull request that drops coverage on new code, and the Jenkins run is green.
- Checkpoint: Phase 2 mixed test and the workflow repair task in A5.

#### M6 · Terraform and OpenTofu foundations (6 sessions)

Introduces declarative infrastructure and the state model, which is the most-interviewed topic in DevOps hiring.

- 6.1 Why infrastructure as code: declarative versus imperative tools, idempotence, Terraform, OpenTofu, Pulumi, CloudFormation and CDK, Crossplane in one line each; the 2023 change of Terraform's licence to the Business Source License, the OpenTofu fork under the Linux Foundation (a CNCF Sandbox project since April 2025), IBM's acquisition of HashiCorp, and what each means for users; current feature differences between the two tools
- 6.2 HCL and the core workflow: providers and the dependency lock file, resources and data sources, variables (types, validation, `sensitive`, `ephemeral`), outputs, locals, `init`, `fmt`, `validate`, `plan`, `apply`, `destroy`, reading a plan (create, update in place, replace, destroy) and why `-target` is an emergency tool
- 6.3 Expressions and meta-arguments: `count` versus `for_each` (and why index-based addresses shift), `for` expressions, conditionals, dynamic blocks, built-in functions and `terraform console`, `depends_on`, `lifecycle` (`create_before_destroy`, `prevent_destroy`, `ignore_changes`, `replace_triggered_by`), preconditions, postconditions and `check` blocks
- 6.4 State, backends and locking: what state records and why it exists, resource addresses, `state list`, `show`, `mv`, `rm`, `moved` and `removed` blocks, refresh-only plans, secrets in state, ephemeral resources and write-only attributes, the S3 backend with native lock files (and why DynamoDB locking is deprecated), state encryption in OpenTofu, HCP Terraform as a backend, `force-unlock` and when it is safe
- Lab: Provision Tiffin Tracks' dev foundation in AWS `ap-south-1` (VPC, subnets, S3 artefact bucket with versioning and encryption, IAM role for GitHub OIDC) with remote state in S3 and native locking, then run the same configuration with `tofu`; a local path uses the Docker, MinIO and Kubernetes providers instead of AWS; done when a second `plan` reports no changes, two parallel applies show the lock working, and `labs/m06/cleanup.sh` leaves no resources tagged `course=devops`.
- Review: weekly mixed review of M5–M6, due flashcards and the weakest topic.

#### M7 · Terraform at scale: modules, testing, policy and pipelines (5 sessions)

Moves from one working configuration to the practices that let a team change shared infrastructure safely.

- 7.1 Modules and environments: module structure and input and output contracts, sources and versions (registry, Git refs, variables in module sources in recent Terraform), composition over "god modules", directory-per-environment versus workspaces, tfvars, splitting state by lifecycle and blast radius, Terragrunt and Terramate in outline, HCP Terraform projects and Stacks in outline
- 7.2 Import, drift and refactoring: `import` blocks with `-generate-config-out`, bulk discovery with `terraform query` and `list` blocks, drift detection with scheduled `plan -detailed-exitcode`, refactoring with `moved` blocks, provider upgrades and the lock file
- 7.3 Testing infrastructure code: `terraform test` and `tofu test` with `run` blocks, plan-only assertions versus apply tests, mock providers, TFLint, Trivy configuration scanning and Checkov, cost estimates in pull requests (Infracost) in outline
- 7.4 Policy as code and IaC pipelines: Rego basics for OPA and Conftest against plan JSON, Terraform Policy (HCL-based, generally available in Terraform 1.17, run locally with the `-policies` flag and enforced in HCP Terraform) and Sentinel in outline, enforcement levels; plan on pull request with a comment, saved plan files, apply on merge behind environment approval, OIDC credentials, concurrency and locks in CI, Atlantis and HCP Terraform run workflows in outline
- Lab: Turn the M6 configuration into versioned modules with `terraform test` suites, add a Conftest policy that rejects public buckets and untagged resources, and wire a plan-on-PR and apply-on-merge workflow with OIDC; done when a pull request that adds a public bucket fails the policy check and a compliant pull request applies only after approval.

#### M8 · Configuration management with Ansible (6 sessions)

Covers the mutable-server world that still runs much of Indian enterprise IT, and when to replace it with immutable images.

- 8.1 Where Ansible fits: mutable versus immutable infrastructure, Ansible versus cloud-init versus Packer images, the agentless SSH model, inventories (static and dynamic for AWS), ad-hoc commands, `ansible-core` versus the Ansible community package and how their versions relate
- 8.2 Playbooks and idempotence: tasks and modules (`apt`, `copy`, `template`, `systemd_service`, `user`), handlers, variables and precedence, facts, conditionals and loops, `--check` and `--diff`, `become`
- 8.3 Roles, collections and templates: role layout, `defaults` versus `vars`, Jinja2 templates, tags, collections (`community.general`, `amazon.aws`) and `requirements.yml`
- 8.4 Testing and secrets: ansible-lint, Molecule with the Docker driver, Ansible Vault versus an external secret manager, execution environments and AWX or Ansible Automation Platform in outline
- Lab: Configure two Ubuntu containers acting as Tiffin Tracks' legacy VMs with a role that installs Java 25, deploys `menu-api` as a systemd service behind nginx, and templates its configuration; done when a second run reports `changed=0`, Molecule tests pass and ansible-lint is clean.
- Checkpoint: Phase 3 mixed test and the Terraform repair task in A5.

#### M9 · GitOps with Argo CD (6 sessions)

Replaces push-based deployment scripts with continuous reconciliation from Git, the delivery model most Kubernetes teams now expect.

- 9.1 GitOps principles and repository design: the OpenGitOps principles (declarative, versioned and immutable, pulled automatically, continuously reconciled), push versus pull delivery, application repository versus configuration repository, one folder per environment, promotion by pull request, who changes image tags and how
- 9.2 Just enough Kubernetes for GitOps: kind clusters, namespaces, Deployments, Services, ConfigMaps, `kubectl apply` and `diff`, Kustomize bases and overlays, Helm charts and values (Helm 4 in outline); full depth stays in the Docker and Kubernetes course
- 9.3 Argo CD core: installation, `Application` and `AppProject`, manual and automated sync, prune and self-heal, sync waves and hooks, health assessment, diffing and `ignoreDifferences`, RBAC and SSO in outline, the `argocd` CLI
- 9.4 Argo CD at scale and Flux: ApplicationSets (list, Git and cluster generators), app of apps, multiple clusters, notifications, image promotion (Argo CD Image Updater, Kargo) in outline, recovering an Argo CD instance; Flux concepts (`GitRepository`, `Kustomization`, `HelmRelease`) and when teams choose Flux instead
- Lab: Install Argo CD on kind, deploy `menu-api` to `dev` and `staging` with Kustomize overlays generated by an ApplicationSet, promote a new image tag by pull request, then edit a live Deployment by hand and watch self-heal revert it; done when both Applications are Synced and Healthy and the drift is reverted without manual action.
- Review: weekly mixed review of M7–M9, due flashcards and the weakest topic.

#### M10 · Secrets and software supply-chain security (6 sessions)

Teaches the controls that stop leaked credentials and tampered artefacts from reaching production.

- 10.1 Secrets management: secret types and lifetimes, why Git is never a secret store, detection with gitleaks and GitHub secret scanning with push protection, the rotation playbook (revoke, rotate, purge, prevent), Vault concepts (secrets engines, dynamic secrets, leases, policies, auth methods), Vault's licence and OpenBao, AWS Secrets Manager and Parameter Store
- 10.2 Secrets in GitOps: SOPS with age keys, Sealed Secrets, External Secrets Operator, how each works with Argo CD and Flux, and how to choose
- 10.3 Dependencies, scanning and SBOMs: Dependabot and Renovate, OSV-Scanner, Trivy and Grype, SPDX and CycloneDX SBOMs with Syft, severity gates and exceptions with expiry dates, VEX and reachability in outline, licence compliance
- 10.4 Signing, provenance and SLSA: Sigstore (Fulcio, Rekor), keyless signing with cosign using GitHub OIDC and the Sigstore bundle format, GitHub artifact attestations, in-toto provenance, verifying at deploy time with a Kyverno `ImageValidatingPolicy` (Kyverno 1.20 no longer runs legacy `ClusterPolicy` `verifyImages` rules) or the Sigstore policy controller, SLSA Build levels and the newer Source track
- 10.5 Threat-modelling the delivery pipeline: the OWASP Top 10 CI/CD Security Risks, poisoned pipeline execution, dependency confusion and typosquatting, the 2024 xz backdoor and the 2025 npm worm campaigns as public case studies, OpenSSF Scorecard, branch protection and review as security controls
- Lab: Run the secret-leak hunt on the sample repository (find, classify, rotate, purge), then add SBOM generation, a Trivy gate on critical findings, keyless cosign signing and provenance to the `order-api` pipeline, and a Kyverno policy on kind that admits only images signed by that workflow; done when an unsigned image is rejected and the signed one deploys.

#### M11 · Release strategies, feature flags and promotion (6 sessions)

Separates deploying from releasing, so the learner can ship often without large blast radius.

- 11.1 Deployment strategies and databases: recreate, rolling (`maxSurge`, `maxUnavailable`), blue-green, canary and shadow releases; rollback versus roll forward; expand-and-contract schema changes with Flyway or Liquibase; backward-compatible APIs and events
- 11.2 Progressive delivery: Argo Rollouts canary steps, analysis templates that query Prometheus, automatic abort and promotion, traffic shifting through an ingress or the Gateway API, Flagger in outline; the success signals to measure (error rate, latency) with observability depth left to the SRE course
- 11.3 Feature flags: release, operations, experiment and permission toggles, the OpenFeature API, providers and evaluation context, flagd as a local provider, kill switches, testing with flags, removing stale flags
- 11.4 Environments and promotion: dev, staging and production parity, ephemeral preview environments per pull request, promotion gates (tests, approvals, change windows), configuration per environment, release trains versus continuous deployment, audit evidence for regulated teams such as RBI-regulated payment companies
- Lab: Release `menu-api` v2 as a canary with Argo Rollouts on kind (10%, 50%, 100%) with an analysis step on a Prometheus success-rate query, inject errors into v2 and watch the automatic abort, then dark-launch a feature behind an OpenFeature flag served by flagd; done when the bad version rolls back with no manual step and the flag can switch the feature off without a deploy.
- Checkpoint: Phase 4 mixed test and the signed-canary task in A5.

#### M12 · Platform engineering and FinOps (6 sessions)

Turns the learner's pipelines and modules into a self-service product for other developers and puts a price on delivery.

- 12.1 Internal developer platforms: the platform as a product, golden paths, the thinnest viable platform, self-service with guardrails, the CNCF platform maturity model, measuring adoption (DORA metrics plus developer-experience surveys), when a platform team is premature
- 12.2 Backstage: the software catalogue (`catalog-info.yaml`, entities, ownership), software templates for golden paths, TechDocs, plugins, the new frontend system, and lighter alternatives
- 12.3 FinOps for DevOps engineers: the FinOps lifecycle (inform, optimise, operate), tagging and cost allocation, AWS Budgets and cost anomaly detection, CI minutes and runner costs, schedules for non-production environments, spot capacity, rightsizing, cost per order as a unit metric
- 12.4 Operating the delivery system: pipeline observability (duration, queue time, failure causes), a DORA dashboard from real data, incident response when CI or the registry is down, runbooks, on-call for platform teams, reviewing AI-generated pipeline and Terraform code safely
- Lab: Build a Backstage software template that scaffolds a new Java service with the reusable CI workflow, a Dockerfile, a Kustomize overlay and an Argo CD Application, registers it in the catalogue and opens a pull request; done when a new service goes from template to Synced in `dev` in under 15 minutes and appears in the catalogue with an owner.
- Review: weekly mixed review of M10–M12, due flashcards and the weakest topic.

#### M13 · Capstone and interview readiness (8 sessions)

Joins the projects into one portfolio story and rehearses the interview formats the learner will face.

- 13.1 DevOps interview formats: recruiter screen, tooling deep dive, troubleshooting scenario round, delivery-platform design round, take-home infrastructure task, behavioural round; what Indian product companies, global capability centres and European employers each emphasise
- 13.2 Designing a delivery platform aloud: requirements and constraints, environments, branching, CI stages, artefacts, IaC layout, GitOps flow, secrets, supply-chain controls, release strategy, rollback, metrics; the trade-offs to state and the numbers to give
- 13.3 Troubleshooting drills: a failing pipeline, a stuck state lock, an Argo CD sync loop, a leaked secret, a slow build, a canary that will not promote; the method (observe, form hypotheses, test the cheapest first, fix, prevent recurrence)
- 13.4 Your story: STAR stories from the four projects, résumé bullets with real numbers, README and architecture diagram quality, a GitHub profile that shows the work, and whether certifications are worth the fee for the target roles
- Project (2 sessions): finish the capstone (A9, P4): integrate the earlier projects, record the demo, publish the README with metrics.
- Mock interview: a 60-minute mock with a 25-minute platform design, a 25-minute troubleshooting scenario and a 10-minute behavioural question, scored with the A10 rubric.
- Checkpoint: final mixed test across all modules and review of the mock scores, with a repair plan for the two weakest areas.

### A7. Tools, environment and labs

Toolchain (use the current stable release at build time; versions at the time of writing in brackets):

| Area | Tools |
|---|---|
| Shell and scripting | WSL 2 with Ubuntu LTS, Bash, ShellCheck, shfmt, bats-core, jq, yq, Python via uv (Python 3.14 or 3.15), pytest, ruff |
| Git and GitHub | Git 2.x (Git 3.0 not released), GitHub CLI `gh`, pre-commit, gitleaks |
| CI | GitHub Actions (hosted runners; `ubuntu-latest` is Ubuntu 26.04 since November 2026), actionlint, zizmor, `act` for limited local runs, Jenkins LTS in Docker (Java 21 or 25 required) |
| Builds | Temurin JDK 25 LTS (and 21 for the matrix), Maven 3.10.x, Gradle (current 9.x release), Docker Engine with BuildKit and buildx, Jib |
| Quality | SonarQube Community Build in Docker (or SonarQube Server 2026.1 LTA if the learner has access), JaCoCo, Testcontainers |
| IaC | Terraform 1.17.x and OpenTofu 1.13.x side by side (install both with `tenv` or the official packages), TFLint, Trivy, Checkov, Conftest with OPA, Infracost (free tier, optional) |
| Configuration | Ansible community package 15 (ansible-core 2.22), ansible-lint, Molecule with the Docker driver |
| GitOps and delivery | kind, kubectl, Kustomize, Helm 4, Argo CD 3.6, Argo Rollouts, Flux 2.10 (outline lab only), flagd, Prometheus (for analysis templates) |
| Supply chain and secrets | Syft, Grype, Trivy, OSV-Scanner, cosign 3.x, Kyverno, SOPS with age, OpenBao (or Vault Community Edition) in dev mode, External Secrets Operator |
| Platform | Backstage (Node.js LTS and Yarn as its docs require) |

Set-up path (Windows 11 first):

1. Install WSL 2 and Ubuntu LTS, enable systemd in `/etc/wsl.conf`, keep all lab files under `~/labs` inside the Linux file system for speed.
2. Install Docker Engine inside WSL 2 (or Docker Desktop with the WSL 2 back end, noting its licence terms). For SonarQube, set `vm.max_map_count` as its documentation requires.
3. Install the CLI tools with one provided script, `labs/setup/install.sh`, that pins versions and prints them; a matching `labs/setup/versions.txt` is generated for the Versions & sources page.
4. Give kind clusters a memory budget: one control-plane node, about 4 GB for the Argo CD labs; stop clusters after each session with `kind delete cluster`.
5. macOS: Homebrew equivalents and Docker Desktop or Colima; Linux: native packages. Show a tab only where commands differ.

Accounts and cost guardrails:

- GitHub Free: keep course repositories public where they hold no secrets (public repositories use standard hosted runners for free), or private within the monthly included usage. Never attach a self-hosted runner to a public repository.
- AWS: create a budget at zero spend and another at ₹500 with e-mail alerts before the first lab; enable MFA on the root user and work through an IAM Identity Center user or the OIDC role; tag every resource with `course=devops` and `lab=mNN`; use only free-tier eligible resources. Never leave running: NAT gateways, load balancers, EKS clusters, RDS instances, unattached Elastic IPs or any public IPv4 address, EC2 instances outside the free allowance. Each AWS lab ends with `terraform destroy` and a tag-based check script that lists anything left. Every AWS lab has a local alternative (MinIO, Docker and kind providers) that reaches the same learning goal.
- HCP Terraform: optional free organisation for the remote-run lesson; stay within the free tier's managed-resource limit.

Lab conventions:

- Repository layout: `labs/mNN-short-name/` with `README.md` (goal, steps, expected output), `starter/`, `solution/`, `verify.sh` (prints PASS or FAIL per check and exits non-zero on failure) and, for cloud labs, `cleanup.sh`.
- The fictional company's code lives in `labs/tiffin-tracks/` (`menu-api`, `order-api`, `rider-notifier`, `web`) and every lab starts from a tagged state of it, so learners who skip a lab can still continue.
- Each lab's `verify.sh` is run in CI in the course repository against `solution/`, so the answers are known to work.

In-browser execution: none of the real tools can run in the browser offline, so no runtime is loaded. The page performs real computation only where it is honest: YAML parsing and a documented subset of workflow lint rules, a deterministic Git graph model, a small HCL-subset plan model, DORA calculations on files the learner supplies, and regex-based secret detection over the embedded sample repository. Everything else is a labelled simulation, and every lab provides copyable commands and downloadable starter files.

### A8. Interactive widgets for this course

1. **Pipeline designer and workflow validator.** Shows a job graph built from blocks (checkout, setup, build, test, scan, publish, deploy) and the generated workflow YAML side by side. The learner drags jobs, sets `needs`, matrices, permissions and triggers, or pastes their own YAML. Feedback: errors for invalid structure in a documented subset (unknown keys, `needs` cycles, `uses` and `run` in one step, bad matrix includes), the matrix job count, and security findings (unpinned third-party actions, missing `permissions`, `pull_request_target` that checks out the pull request head, untrusted context inside `run`). Real: YAML parsing and the rule checks. Simulated: the run timeline and durations. The page states that actionlint and zizmor are the full checks.
2. **Git commit-graph visualiser.** Shows the commit graph, branches, tags, `HEAD`, the index and the reflog. The learner types commands (`commit`, `switch`, `branch`, `merge`, `rebase`, `rebase -i` steps, `cherry-pick`, `reset`, `revert`, `reflog`) or works through 12 "reach this target graph" puzzles. Feedback: the graph updates step by step with an explanation of each change, and puzzles are checked against the target. Real: a deterministic model of Git's graph operations. Simulated: no real repository or file contents.
3. **Terraform plan and state simulator.** Shows configuration (an HCL subset), the state file and the "real" infrastructure as three panes, plus the resource dependency graph. The learner edits configuration, changes the real side by hand (drift), adds `moved` or `import` blocks, or switches `count` to `for_each`. Feedback: the plan with create, update, replace and destroy symbols, the order and parallelism of operations, and warnings such as "this rename destroys the database". Real: the planning logic over the modelled resources. Simulated: providers and the cloud.
4. **Blue-green and canary traffic simulator.** Shows two versions with sliders for error rate and latency, a traffic split over time, analysis thresholds and a running count of failed user requests. The learner chooses the strategy, step weights, pause lengths and abort rules. Feedback: when the analysis aborts, how many users saw errors, and how the result compares with a big-bang deploy. Simulated, with the model and its assumptions documented on the page.
5. **DORA metrics calculator.** Shows the five metrics, their definitions and 12-week trends. The learner loads the sample Tiffin Tracks data or a CSV or JSON export of their own deployments and incidents. Feedback: computed metrics, the records each one used, and data-quality warnings (missing incident links, duplicate deploys). Real computation, following the definitions on dora.dev.
6. **Secret-leak hunt.** Shows a small sample repository with files and commit history containing planted fake credentials (cloud keys, tokens, a private key, a database URL in an old commit). The learner marks each finding, classifies it, and orders the response steps. Feedback: found and missed items, false positives, and whether the learner rotated before purging history. Real: the regex detector and the scoring. The fake secrets are deliberately invalid and are listed in the lab README.
7. **GitOps reconciliation-loop simulator.** Shows Git's desired state, the cluster's live state and the controller loop on a timeline. The learner commits changes, edits the cluster by hand, deletes resources, and toggles automated sync, self-heal and prune. Feedback: Synced or OutOfSync, Healthy or Degraded, and what happens on the next reconciliation tick (with an accelerated clock). Simulated.
8. **Supply-chain verifier walkthrough.** Shows keyless signing step by step (workflow identity token, short-lived certificate, signature, transparency-log entry) and then a verification policy. The learner chooses which identity and issuer constraints to enforce and tests the policy against five images (signed by the right workflow, by a fork, unsigned, re-tagged, tampered). Feedback: admitted or rejected with the reason, and a warning when the policy would accept a fork's signature. Simulated with fixed sample data.

Every widget follows Part B for controls, keyboard use, reduced motion and step explanations.

### A9. Portfolio projects

**P1 · Green CI for a Java service** (M2–M5)

- Problem: Tiffin Tracks ships `menu-api` and `order-api` by copying JAR files to a server; builds are slow and nobody trusts them.
- Required features: reusable workflow for Java services; build and tests with Testcontainers; JDK matrix; dependency caching; SonarQube gate; semantic versioning from Conventional Commits; multi-architecture image to GHCR; least-privilege permissions, SHA-pinned actions, Dependabot, zizmor; OIDC to AWS; an equivalent Jenkinsfile.
- Stack: GitHub Actions, Maven and Gradle, Docker buildx, SonarQube Community Build, Jenkins LTS.
- Milestones: M2 lab (scripts), M4 lab (CI and hardening), M5 lab (artefacts, gates, Jenkins).
- Acceptance criteria: median pull-request pipeline under 8 minutes with a warm cache (measured over 10 runs); zero long-lived cloud secrets in the repository settings; zizmor and actionlint clean; quality gate blocks a coverage drop; every image traceable to a commit by label and digest.
- Stretch: test sharding; merge queue; a custom composite action published with a release tag.
- Publish: README with pipeline diagram, before-and-after durations, security controls table, how to reuse the workflow.
- Résumé bullets: "Built a reusable GitHub Actions pipeline for [N] Java services that cut median PR feedback time from [X] to [Y] minutes with caching and parallel tests." "Removed all long-lived cloud credentials from CI by moving [N] workflows to OIDC federation, and enforced SHA-pinned actions with automated updates."

**P2 · Tiffin Tracks infrastructure as code** (M6–M8)

- Problem: the AWS account was built by hand and nobody knows what is in it.
- Required features: versioned modules for network, storage and IAM; dev and staging environments with separate state; remote state with locking; `terraform test` suites; Conftest policies; plan-on-PR and apply-on-merge with approval; drift detection job; the same code verified with OpenTofu; an Ansible role for the legacy VMs.
- Stack: Terraform, OpenTofu, AWS free tier (or the local providers), GitHub Actions, Conftest, TFLint, Trivy, Ansible, Molecule.
- Milestones: M6 lab (foundation and state), M7 lab (modules, tests, policy, pipeline), M8 lab (Ansible).
- Acceptance criteria: all tests and policies pass in CI; a drift job detects a manual change within one scheduled run; no plan changes after apply; clean-up leaves zero tagged resources; Ansible second run reports `changed=0`; estimated monthly cost recorded (target ₹0 within the free tier).
- Stretch: import an existing hand-made bucket with config generation; publish one module to a private registry; Infracost comment on pull requests.
- Publish: README with module diagram, state layout, policy list, a "how to recover from a stuck lock" runbook, test output.
- Résumé bullets: "Codified [N] AWS resources into tested Terraform modules with policy checks, cutting environment set-up from [X] hours to [Y] minutes." "Introduced plan-on-PR and drift detection that caught [N] out-of-band changes in [period]."

**P3 · GitOps delivery with a verified supply chain** (M9–M11)

- Problem: deployments are pushed by scripts with admin credentials, and nobody can prove what is running.
- Required features: Argo CD with ApplicationSets for dev, staging and prod namespaces; Kustomize overlays; promotion by pull request; SOPS-encrypted secrets; SBOMs; Trivy gate; keyless signing and provenance; Kyverno admission of signed images only; Argo Rollouts canary with Prometheus analysis; an OpenFeature flag.
- Stack: kind, Argo CD, Argo Rollouts, Kustomize, SOPS and age, Syft, Trivy, cosign, Kyverno, flagd, Prometheus.
- Milestones: M9 lab (GitOps), M10 lab (supply chain), M11 lab (progressive delivery).
- Acceptance criteria: unsigned or fork-signed images are rejected; a bad canary aborts automatically within the analysis window; manual drift is reverted within one reconciliation interval; every production change is a merged pull request; no plain-text secret in any repository (gitleaks clean).
- Stretch: Flux version of the same set-up with a comparison note; Kargo-style multi-stage promotion; SLSA Build Level 3 claim with reasons.
- Publish: README with the delivery flow diagram, a threat model table, a recorded canary abort, verification commands.
- Résumé bullets: "Moved [N] services to GitOps with Argo CD, making every production change a reviewed pull request and reducing failed deployment recovery time from [X] to [Y] minutes." "Added SBOMs, signing and admission verification so that only images built by the release workflow could run, blocking [N] unsigned images in testing."

**P4 · Capstone: the Tiffin Tracks golden path** (M12–M13)

- Problem: each new service takes a week of copy-paste set-up; leaders want delivery metrics.
- Required features: a Backstage template that creates a service with P1's workflow, P2's module call and P3's GitOps application; catalogue entries with owners; a DORA dashboard computed from the GitHub API for the demo period; a cost report per environment; runbooks for the five most likely platform failures.
- Stack: everything above plus Backstage.
- Milestones: M12 lab, M13 project sessions.
- Acceptance criteria: template to running service in dev in under 15 minutes (timed); the five DORA metrics computed from real demo data; documentation that a new engineer can follow without help (tested by the learner on a clean WSL instance); all labs' `verify.sh` pass.
- Stretch: preview environments per pull request; an AI-review step for Terraform plans with a human approval rule.
- Publish: README with architecture diagram, a 5-minute demo video, the DORA dashboard screenshot, a decision log (Terraform or OpenTofu, Argo CD or Flux, and why).
- Résumé bullets: "Built a self-service golden path (Backstage, GitHub Actions, Terraform, Argo CD) that reduced new-service set-up from [X] days to [Y] minutes." "Instrumented delivery with the five DORA metrics; deployment frequency rose from [X] to [Y] per week while change fail rate stayed under [Z]%."

### A10. Interview preparation

Question bank: at least 180 questions with model answers, follow-ups and "why this answer works":

| Category | Count |
|---|---|
| DevOps culture, flow and DORA | 10 |
| Linux and networking | 20 |
| Bash and Python automation | 10 |
| Git | 18 |
| CI/CD and GitHub Actions (including security) | 25 |
| Builds, artefacts, testing, quality gates, Jenkins | 12 |
| Terraform and OpenTofu | 25 |
| Ansible | 8 |
| GitOps and Kubernetes delivery | 14 |
| Secrets and supply-chain security | 14 |
| Release strategies and feature flags | 8 |
| Platform engineering and FinOps | 6 |
| Behavioural (STAR, tied to the projects) | 10 |

Must-include questions:

1. What problem does Terraform state solve, and what can go wrong with it?
2. Two engineers run `terraform apply` on the same configuration at once. What happens, and how do you prevent it?
3. Someone changed a resource in the console. How do you detect and handle the drift?
4. `count` versus `for_each`: when does `count` cause a resource to be destroyed unexpectedly?
5. How do you rename a resource or move it into a module without destroying it?
6. How would you structure Terraform for dev, staging and prod? Workspaces or directories, and why?
7. How do you bring existing infrastructure under Terraform management?
8. How do you keep secrets out of Terraform state, and what do ephemeral values change?
9. Why did OpenTofu fork from Terraform, and how would you choose between them today?
10. How do you test Terraform code before it reaches production?
11. Walk me through a CI/CD pipeline you would design for a Java microservice.
12. How do you make a slow pipeline fast? Name the first five things you check.
13. What is the risk of `pull_request_target`, and how do you use it safely?
14. Why pin actions to a commit SHA rather than a tag?
15. How does OIDC from GitHub Actions to AWS work, and how do you restrict which workflows can assume the role?
16. What is script injection in a workflow, and how do you prevent it?
17. When would you use a reusable workflow, and when a composite action?
18. When are self-hosted runners worth it, and what are the security risks?
19. Explain "build once, deploy many". Why deploy by digest rather than by tag?
20. Merge versus rebase: what does each do to history, and when do you use which?
21. How do you find which commit introduced a bug among 500 commits?
22. You ran `git reset --hard` and lost work. How do you get it back?
23. What is trunk-based development, and what makes it safe?
24. Explain GitOps. How is it different from running `kubectl apply` in a pipeline?
25. Argo CD shows an application OutOfSync after every sync. What could cause it?
26. How do you promote a release from staging to production in a GitOps set-up?
27. How do you manage secrets in a GitOps repository?
28. A secret was pushed to a public repository. What do you do, in order?
29. What is an SBOM, and what do you do with it after you generate it?
30. How does keyless signing with cosign work, and how do you verify the signer?
31. What do the SLSA levels mean in practice for a build pipeline?
32. Blue-green versus canary: costs, risks and when to choose each.
33. How do you change a database schema without downtime?
34. What are feature flags for, and how do you stop them becoming technical debt?
35. Which DORA metrics would you show leadership, and how would you avoid gaming them?
36. A process on a server will not start and the port seems taken. How do you investigate?
37. What does `set -euo pipefail` do, and where does it still fail you?
38. What is idempotence, and why does it matter for Ansible and Terraform?

Scenario and troubleshooting drills (timed, with model walk-throughs): a red pipeline after a dependency bump; a cache that restores stale artefacts; a stuck state lock after a cancelled job; a plan that wants to replace the production database; an Argo CD sync loop caused by a mutating webhook; a canary that never promotes; a Jenkins agent out of disk; a leaked token in an old commit; a Dependabot pull request that breaks the build; a deploy that passed CI but fails health checks.

Design exercises: design the delivery platform for 30 microservices across three environments; design Terraform layout and state for two AWS accounts and two regions; design secrets handling for GitOps with audit requirements; design a migration from Jenkins to GitHub Actions for 200 jobs without stopping releases.

Mock-interview formats:

- Tooling deep dive (45 minutes): 6 to 8 questions from the bank with follow-ups, timer per question.
- Troubleshooting round (45 minutes): one evolving scenario revealed in stages; the learner states hypotheses before seeing each new clue.
- Platform design round (45 minutes): one design exercise with a whiteboard-style canvas and prompts for numbers and trade-offs.
- Full mock (60 minutes): the M13 format.
- Rubric (self-scored 1 to 4 per dimension, with descriptors): problem framing and clarifying questions; technical depth and accuracy; safety, security and failure handling; trade-offs and alternatives; communication and structure. The app shows the trend across mocks and links low scores to lessons.

Certification mapping (all optional):

- **HashiCorp Certified: Terraform Associate (004).** Objectives: IaC with Terraform; Terraform fundamentals; core workflow; Terraform configuration; modules; state management; maintaining infrastructure; HCP Terraform. HashiCorp publishes objectives rather than percentage weights, so map lessons to objectives instead of inventing weights. Format at the time of writing: online proctored, about one hour, true/false and multiple-choice questions, valid two years, USD 70.50 plus taxes. Include a practice exam of 57 original questions labelled "Practice, not official", timed at 60 minutes, with the objective for each question. Note that 004 targets an older Terraform minor than the course uses, and list the topics that differ.
- **GitHub Actions (GH-200).** Domains from the current study guide (skills measured as of January 2026): author and manage workflows (20–25%); consume and troubleshoot workflows (15–20%); author and maintain actions (15–20%); manage GitHub Actions for the enterprise (20–25%); secure and optimise automation (10–15%). Passing score 700. Include a practice exam of 50 original questions weighted to those ranges, with enterprise-only topics (runner groups, policies, IP allow lists) explained because a personal account cannot try them.
- Booking advice: book only after scoring 80% or more on two practice attempts a week apart; check the current price in India on the exam page; schedule a morning slot on a weekend; run the online proctoring system check on the laptop the day before. Kubernetes and AWS certifications are covered by their own courses in the pack.

### A11. Running scenario, look and extras

Running scenario: **Tiffin Tracks**, a fictional Pune start-up that runs a lunch-box (dabba) subscription and delivery service for offices in Pune and Bengaluru, with UPI payments through a simulated gateway. Services: `menu-api` (Java 25, Spring Boot, Maven), `order-api` (Java 25, Spring Boot, Gradle, PostgreSQL), `rider-notifier` (Python worker) and `web` (static front end). Infrastructure runs in AWS `ap-south-1` (Mumbai) in the labs, and locally on kind. People: Asha (platform lead), Ravi (backend developer), Meera (QA lead) and Imran (head of engineering, who wants DORA numbers). The story starts with Friday-evening releases copied to one server by SSH and approved in a chat group, a hand-built AWS account, and a leaked key in old history. Each module fixes one part, and the capstone ends with a golden path that a new team uses in minutes. All data, names and incidents are invented.

Look: accent `#4d7c0f` (lime green, "pipeline passed") with a soft tint such as `#f2f8e6` for callouts and selected states; adjust shades so text and buttons pass WCAG 2.2 AA in both themes (use a lighter lime for text on the dark theme). Visual motif: railway signals and track junctions. Pipeline stages are stations, a green signal means passed, amber means waiting for approval, red means failed, and branches and merges are drawn as track points, which also suits the Git graph. Status is never shown by colour alone: each signal also has a shape and a label.

Cheat sheets (printable, one page each): Linux and networking commands; Bash safety patterns; Git everyday and recovery commands; GitHub Actions syntax, contexts and expressions; workflow security checklist; Terraform and OpenTofu CLI and HCL; state operations and recovery; Ansible modules and playbook patterns; kubectl, Kustomize and Argo CD essentials; supply-chain commands (Syft, Trivy, cosign); release strategies compared; DORA definitions.

Glossary: at least 120 terms, each with a one-line definition, the module where it is taught and a "not to be confused with" note where useful (for example artefact versus image, deploy versus release, drift versus divergence).

Extra pages: **Terraform versus OpenTofu** (a dated feature table with links to both changelogs); **Jenkins to GitHub Actions** mapping table; **Troubleshooting trees** for pipelines, state, GitOps sync and canaries; **Workflow gallery** of 12 annotated, validated workflows (Java CI, monorepo, release, Terraform plan and apply, scheduled drift check, reusable workflow, and others).

### A12. Verify at build time

1. Current Terraform release and recent features (Terraform Policy, `query` and `list` blocks, actions, variables in module sources and provider requirements), and which Terraform version the Terraform Associate 004 exam targets.
2. Current OpenTofu release, its support window, and the feature differences listed in lessons 6.1 and 6.4 (state encryption, `enabled` meta-argument, ephemeral values, early evaluation).
3. Terraform Associate 004 objectives, format, question count, price and validity on the HashiCorp certification page.
4. GH-200 skills outline (version date and weights), passing score and price in India.
5. GitHub Actions: the image behind `ubuntu-latest` and other labels, the Node.js runtime used by JavaScript actions, the current major versions of `actions/checkout`, `setup-java`, `cache`, `upload-artifact` and `download-artifact`, and cache size limits.
6. GitHub Actions billing: per-minute prices, included usage per plan, and the status of the postponed self-hosted runner platform charge.
7. Argo CD current minor and supported versions, Argo Rollouts and Kyverno versions (and Kyverno's current image-verification policy type), and the Kubernetes versions supported by kind node images and by Argo CD.
8. Flux current version and Helm 4 status (chart compatibility, Kustomize and Argo CD support).
9. Vault Community Edition licence and version, OpenBao current release, SOPS and External Secrets Operator status.
10. cosign 3.x flags and bundle defaults, GitHub artifact attestation commands, and the current SLSA specification version and levels.
11. SonarQube Community Build and Server LTA versions, memory requirements and Java version; Jenkins LTS Java requirement and current LTS line.
12. AWS Free Tier terms for new accounts, current prices in `ap-south-1` for NAT gateways and public IPv4 addresses, and HCP Terraform free-tier limits; LocalStack's current licence if it is mentioned at all.
13. Ansible community package and ansible-core versions and their supported Python versions.
14. DORA's latest published research and metric definitions on dora.dev (the 2025 report, the 2026 ROI of AI-assisted Software Development report, the 2026 survey pause, any newer publication).
15. Backstage current release and the status of the new frontend system for new apps.

### A13. Course-specific acceptance checks

- [ ] The workflow validator flags every planted issue in the 10 provided bad workflows (unpinned action, missing permissions, unsafe `pull_request_target`, script injection, `needs` cycle, invalid matrix and others) and raises no error on the 12 gallery workflows, which also pass actionlint and zizmor in the course repository's CI.
- [ ] Every IaC lab was run with both Terraform and OpenTofu at the versions on the Versions & sources page, the outputs shown are real, and each difference between the two tools is noted in the lab.
- [ ] Every cloud lab has a cost warning, a budget step before first use, a tested `cleanup.sh` and a local zero-cost alternative that reaches the same "done" check.
- [ ] All 12 Git-graph puzzles are solvable in the visualiser, and their target graphs match what real Git produces for the model solution (checked by a script that replays the commands in a temporary repository).
- [ ] The planted secrets in the leak-hunt repository are invalid, are listed in the lab README, are all detected by the page's detector and by gitleaks, and do not block pushing the course repository to GitHub.
- [ ] Both practice exams exist with the stated question counts, map every question to an official objective or domain, are labelled as practice, and contain no copied exam content.
- [ ] Module session totals add up to 80, and the planner places a review or checkpoint in every calendar week at all three paces.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `devops-cicd-terraform-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `devops-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `devops-cicd-terraform-course` with no shared history (`git switch --orphan devops-cicd-terraform-course`), as the other guides in that repository do. Put `devops-cicd-terraform-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.
