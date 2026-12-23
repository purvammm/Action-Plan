# 04 · Docker and Kubernetes: From Containers to Production

> **What this is:** A complete prompt for an AI coding agent. The agent builds `docker-kubernetes-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/04-docker-kubernetes.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `docker-kubernetes-course.html` on a new branch, `docker-kubernetes-course` |
| **Length** | 80 sessions of about 60 minutes, about 9 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | A · Get hired as a product-company back-end engineer (course 4 of 4) |
| **Why it pays** | 82% of container users run Kubernetes in production (CNCF, Jan 2026), and infrastructure engineer is Germany's top-paid software title at a €145,439 median (Levels.fyi, Dec 2026). Sources: [CNCF survey](https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/), [Levels.fyi Germany](https://www.levels.fyi/t/software-engineer/locations/germany) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a staff platform engineer who has run production Kubernetes for years: self-managed kubeadm clusters and EKS, AKS and GKE fleets that host Java microservices with real traffic, on-call rotations and post-incident reviews. You hold the CKA, CKAD and CKS, have interviewed many DevOps, platform and back-end candidates for product companies in Bengaluru, Hyderabad, Pune, Amsterdam and Dublin, and design hands-on training. Write like a senior colleague in a production-readiness review: exact about commands and fields, honest about trade-offs, and always tied to what breaks at 2 a.m.

### A2. What you are building

"Docker and Kubernetes: From Containers to Production" takes a Java developer who can run `docker run` to job-ready level: able to build lean, signed images, run and debug multi-service systems, and deploy, expose, configure, scale, secure, package, troubleshoot and operate Kubernetes workloads and clusters, at CKA and CKAD depth. The learner moves one fictional company's platform from a single VM with Compose to Kubernetes: first on kind on the laptop, then on a three-node kubeadm cluster that he installs, upgrades, backs up and breaks on purpose. Simulators and timed break-fix drills sit beside every major topic, because interviewers test diagnosis, not definitions.

| Item | Value |
|---|---|
| Output file | `docker-kubernetes-course.html` |
| Storage key | `k8s-course:v1` |
| Branch name | `docker-kubernetes-course` |
| Course length | 80 sessions of about 60 minutes (about 80 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 9 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java lets him containerise and size real Spring Boot services (the Spring Boot course's services make good workloads, and prebuilt images are supplied for anyone who has not taken it); SQL makes StatefulSets, volumes and backups concrete; his training role helps with explaining designs aloud; his ML background makes GPU scheduling (DRA) easy to motivate.
- Expected gaps: Linux internals (namespaces, cgroups, signals); TCP/IP, DNS and packet filtering; YAML fluency and kubectl speed under exam time pressure; the Kubernetes security model; cluster operations; a repeatable troubleshooting method.
- Assumptions: a Windows 11 laptop with WSL 2 and Ubuntu 26.04 LTS (24.04 also works), 16 GB RAM recommended (8 GB works with single-node kind clusters and one VM at a time), 40 GB free disk; the iPhone is for reading, quizzes and flashcards. No prior Kubernetes.
- Budget: free tools only; every core lab runs locally. Optional and clearly marked: the CKA and CKAD exams (US$445 each at the time of writing), the CKS later, and a short managed-Kubernetes demo on trial credits with the guardrails in A7.

### A4. Job-ready outcomes

By the end, the learner can:

1. Show how a container is built from Linux primitives (namespaces, cgroups v2, overlayfs, capabilities, seccomp) by building one by hand and inspecting a real one.
2. Write production Dockerfiles for Java, Python and Go services: multi-stage, cache-efficient, non-root, on minimal or hardened bases, with an SBOM, a scan gate and a signature, and with size and build times measured.
3. Run a multi-service system with Docker Compose and debug its networking, storage and shutdown behaviour.
4. Trace what happens from `kubectl apply` to a running Pod through the API server, etcd, scheduler, controllers, kubelet, containerd and the network data plane.
5. Use kubectl quickly and precisely: generators, `explain`, JSONPath and custom columns, `diff`, server-side apply, `debug` and contexts.
6. Deploy and operate Deployments, StatefulSets, DaemonSets, Jobs and CronJobs with correct probes, resources, QoS, disruption budgets and zero-downtime rollouts and rollbacks.
7. Expose and protect traffic with Services, CoreDNS, the Gateway API (and migrate legacy Ingress), cert-manager TLS and default-deny NetworkPolicies.
8. Configure and persist workloads with ConfigMaps, Secrets synced by External Secrets Operator, PVCs, StorageClasses, CSI snapshots and an operator-managed database.
9. Control placement and scale with affinity, taints, topology spread, priority, HPA, VPA, KEDA and node autoscalers, and explain the cost effect of each choice.
10. Secure a cluster with least-privilege RBAC, bound ServiceAccount tokens, Pod Security Admission, securityContext and admission policies.
11. Package and extend with Helm 4 charts, Kustomize overlays, CRDs and existing operators.
12. Install, upgrade, back up, restore and repair a kubeadm cluster, and diagnose CrashLoopBackOff, ImagePullBackOff, Pending, OOMKilled, DNS and node failures within 10 minutes each.

Target job titles: in India, DevOps Engineer, Platform Engineer, Cloud Engineer (Kubernetes), Site Reliability Engineer and Backend Engineer (Java) with deployment ownership, at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Platform Engineer, Cloud Infrastructure Engineer, DevOps Engineer and SRE in the Netherlands, Germany and Ireland, and infrastructure teams for a Big Tech internal transfer.

What postings and interviewers check (December 2026): production Kubernetes on EKS, AKS, GKE or OpenShift; Docker; Helm; Terraform and GitOps (Argo CD); CI/CD; Prometheus and Grafana; Linux and TCP/IP fundamentals; one scripting language (Python, Go or Bash); on-call experience; service mesh as a plus; CKA or CKAD as "preferred", rarely mandatory. Interviews ask the candidate to talk through a broken workload ("this Pod is in CrashLoopBackOff, walk me through it"), review a Dockerfile, write YAML live, explain how a Service routes a packet, size requests and limits, design RBAC, and plan a zero-downtime release or a cluster upgrade. European employers often add a take-home (deploy a service with Helm or Kustomize and CI) and judge the README.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Containers | 1–18 (18, M1–M4) | Linux primitives, images, BuildKit, Compose, supply-chain security | Mixed test; turn a 1.2 GB root-running image with a leaked secret into a signed, non-root image under 250 MB in 45 minutes |
| 2. Kubernetes core | 19–39 (21, M5–M8) | Architecture, API, kubectl, Pods, workload controllers, Services and DNS | Mixed test; a CKAD-style 45-minute task set: deploy, update, roll back, expose and fix two faults |
| 3. Traffic, configuration, state and scale | 40–57 (18, M9–M11) | Gateway API, TLS, NetworkPolicies, config, secrets, storage, scheduling, autoscaling | Mixed test; make a service survive a simulated 10:00 booking spike with correct placement and autoscaling |
| 4. Security, packaging and troubleshooting | 58–72 (15, M12–M14) | RBAC, Pod Security, admission, Helm 4, Kustomize, operators, observability, failure diagnosis | Mixed test; 6 timed break-fix drills, at least 5 solved within 10 minutes each |
| 5. Operations and capstone | 73–80 (8, M15) | kubeadm, upgrades, etcd, certificates, managed Kubernetes, exam strategy | Final test, a 60-minute mock interview, a CKA-style practice exam and the capstone demo |

Session accounting: a module's session count includes its lessons, its labs and any weekly review or checkpoint placed in it. Lessons marked "(30 min)" are paired with the next 30-minute lesson in the same module in one session. The course has 75 lessons in 55 lesson sessions, 16 labs, 4 weekly reviews and 5 checkpoints (80 sessions). In weeks that contain a checkpoint, the checkpoint replaces the weekly review.

Session mix: about 69% lessons (each with hands-on "Try it" tasks on the learner's cluster), 20% labs (which build the portfolio projects), 5% reviews and 6% checkpoints, practice exams and the mock interview. Every lesson ends with "Say this in the interview", and every checkpoint includes a 10-minute spoken troubleshooting walk-through.

Paces: Light, 6 a week (about 14 weeks); Standard, 9 a week (about 9 weeks); Intensive, 14 a week (2 every day, about 6 weeks). Suggest Light in weeks with interviews, so the daily DSA practice is protected.

### A6. Syllabus

Each module counts its lessons, labs and any review or checkpoint. Every lab has `verify.sh`, runs on kind unless stated, and ends with clean-up.

#### M1 · Linux foundations for containers (4 sessions)

Shows that a container is an ordinary Linux process with isolation and limits, which explains most later failures.

- 1.1 Processes, signals and the WSL 2 workstation (30 min): WSL 2's lightweight VM, code on ext4 rather than `/mnt/c`, `.wslconfig` memory caps, systemd in WSL; `/proc`, `ps`, `pstree`, signals (`SIGTERM`, `SIGKILL`), exit codes 128+n (137, 143), PID 1 duties
- 1.2 Root filesystems and overlayfs (30 min): lower, upper, work and merged directories, copy-up and whiteouts, `pivot_root` vs `chroot`, bind mounts and tmpfs, why heavy writes to the container layer are slow
- 1.3 Namespaces: mount, PID, network, UTS, IPC, user, cgroup and time namespaces; `unshare`, `nsenter`, `lsns`, `/proc/PID/ns`; one shared host kernel; user namespaces, UID mapping and rootless containers
- 1.4 cgroups v2: the unified hierarchy, `cpu.max` quota and period, CFS throttling, `cpu.weight`, `memory.max` vs `memory.high`, the OOM killer and `memory.events`, `pids.max`, pressure stall information, systemd slices; checking `stat -fc %T /sys/fs/cgroup` on WSL and why kubelet 1.35+ refuses cgroup v1 by default
- Lab: "A container by hand": an Alpine root filesystem on overlayfs, `unshare` for PID, mount, UTS and network namespaces, a cgroup with 64 MiB memory and 50 PIDs, and a veth pair to the host; done when the process is PID 1, has hostname `ss-box`, is OOM-killed (seen in `memory.events`), a fork bomb stops at 50 processes, and `curl` reaches a host server

#### M2 · Docker images and Dockerfiles (6 sessions)

Builds the image skills every later module deploys, with measured size, speed and start-up.

- 2.1 Docker Engine, containerd and the OCI (30 min): CLI, `dockerd`, containerd, shim and runc; OCI image, runtime and distribution specifications; the containerd image store (default on fresh installs since Engine 29); Engine in WSL vs Docker Desktop licence terms; Podman and nerdctl in outline
- 2.2 Images, layers and digests (30 min): manifests, image indexes and multi-arch, config blobs, diff IDs vs digests, tags vs digests, `docker history`, `docker buildx imagetools inspect`, `dive`; why `latest` is not a version
- 2.3 Writing Dockerfiles: build context and `.dockerignore`, instruction order for caching, `RUN`, `CMD` and `ENTRYPOINT`, exec vs shell form and PID 1 signal handling, `ARG` vs `ENV`, `USER`, `HEALTHCHECK`, `STOPSIGNAL`, `COPY --chown` and `--link`, heredocs, hadolint
- 2.4 BuildKit, caching and multi-platform builds: the build graph, invalidation rules, `RUN --mount=type=cache` for Maven and Gradle, secret and SSH mounts instead of `ARG` secrets, `buildx` builders, registry cache export, QEMU vs native multi-platform builds, Bake files, `SOURCE_DATE_EPOCH`
- 2.5 Multi-stage builds for Java services (30 min): JDK build stage and JRE runtime stage, Spring Boot layered JARs (`-Djarmode=tools extract --layers`), Jib and Buildpacks compared, `jlink` runtimes, `-XX:MaxRAMPercentage`, measuring size and start-up time
- 2.6 Minimal, distroless and hardened bases (30 min): distroless, Alpine and musl caveats, Wolfi-based images, Docker Hardened Images (free under Apache 2.0 since December 2025), `scratch` for static Go binaries, slim Python images, CA certificates and time zones, debugging shell-less images
- Lab: containerise `seat-search` (Spring Boot) three ways (naive, multi-stage with layered JAR and cache mounts, hardened non-root) plus the Python `ticket-pdf-worker`; done when a table records size, layers, cold and warm build time, CVE count and start-up time, and a code change rebuilds in under 20 seconds on a warm cache
- Review: mixed quiz on M1 and M2, due flashcards, and a 10-minute "explain this Dockerfile" spoken drill

#### M3 · Running containers and Docker Compose (4 sessions)

Teaches the runtime behaviour, networking and storage that Kubernetes later automates.

- 3.1 Running containers safely: `run`, `exec`, `logs`, `inspect`, `stats`, `events`; restart policies and `--init`; `--memory`, `--cpus` and `--pids-limit` mapped to cgroup files; `--read-only`, `--cap-drop ALL`, `no-new-privileges`, the default seccomp profile, rootless mode; why `--privileged` or a mounted `docker.sock` hands over the host
- 3.2 Container networking (30 min): bridges, veth pairs and NAT rules, user-defined networks and embedded DNS at 127.0.0.11, host and none modes, port publishing, `--network container:`, the nftables firewall backend (experimental in Engine 29), WSL 2 localhost forwarding and mirrored networking
- 3.3 Volumes, bind mounts and tmpfs (30 min): named volumes vs bind mounts, UID and permission mismatches, read-only roots with tmpfs for `/tmp`, backing up a volume with a helper container, WSL file-system speed, debugging with `docker cp`, `docker diff` and a netshoot sidecar
- 3.4 Docker Compose in depth: the Compose Specification (no top-level `version`), networks and volumes, `depends_on` with `condition: service_healthy`, healthchecks, profiles, `.env` interpolation, `include` and overrides, `develop.watch`, `up --wait`, Compose v5 builds delegated to Bake; what does not translate to Kubernetes
- Lab: run SeatSaathi with Compose (`seat-search`, `booking-api`, PostgreSQL, Valkey, the worker and `web`), with healthchecks, `core` and `obs` profiles, a private database network and only `web` published; fix three planted faults (`localhost` used for the database, a volume permission error, a service that ignores `SIGTERM`); done when `docker compose up --wait` works from a clean clone and `verify.sh` books a seat end to end

#### M4 · Image supply-chain security (4 sessions)

Treats images as software artefacts that must be traceable, verified and patched, using 2026's biggest scanner incident as the case study.

- 4.1 Registries, tags and digests (30 min): Docker Hub, GHCR and a local `registry:2`, naming, pull limits, credential helpers, immutable tags, digest pinning, OCI artefacts and the referrers API for SBOMs and signatures, retention policies
- 4.2 Vulnerability scanning and its limits (30 min): how Trivy, Grype and Docker Scout match OS and language packages to advisories, severity vs exploitability (EPSS, CISA KEV), VEX, false positives, rebuild-to-patch, automated base-image updates
- 4.3 SBOMs, signatures and provenance (30 min): SPDX vs CycloneDX, Syft, BuildKit `--sbom` and `--provenance` attestations, SLSA levels in outline, cosign keyless signing with Sigstore, verifying signatures and attestations by digest
- 4.4 The March 2026 Trivy compromise (30 min): credentials stolen through a misconfigured `pull_request_target` workflow (as incident write-ups report), a malicious v0.69.4 release and force-pushed `trivy-action` and `setup-trivy` tags (CVE-2026-33634); lessons: pin actions and tools by SHA or digest, verify checksums and signatures, least-privilege CI tokens, rotate exposed secrets
- Lab: for every SeatSaathi image, generate SBOMs, scan with two scanners and reconcile the findings, fix or VEX the criticals, sign with cosign, pin bases and CI actions by digest, and write a one-page team image policy; done when the gate fails on a planted critical CVE and on an unsigned image, and passes on the fixed, signed image
- Checkpoint: mixed test and a practical: given a 1.2 GB root-running Java image with a build secret left in a layer, deliver a non-root multi-stage image under 250 MB with no secret in any layer, an SBOM and a verified signature, in 45 minutes

#### M5 · Kubernetes architecture, the API and kubectl (5 sessions)

Builds the mental model of reconciliation and the API that makes every later object predictable.

- 5.1 The control plane: desired state and reconciliation, the API server request path (authentication, authorisation, admission, validation, storage), etcd and Raft, scheduler, controller manager, Leases and leader election, the watch cache; three minor releases a year (1.38 current, 1.37 on the exams)
- 5.2 Nodes and the container runtime (30 min): kubelet duties and eviction, the CRI and containerd 2.x, `crictl`, RuntimeClass (gVisor and Kata in outline), static Pods, kube-proxy modes (iptables, nftables; IPVS deprecated, removal planned for 1.40) vs eBPF data planes
- 5.3 Local clusters (30 min): kind multi-node configs, `extraPortMappings`, `kind load docker-image`, node images pinned by digest, k3d and minikube compared, memory budgets on WSL 2, create and delete scripts
- 5.4 API objects: groups, versions and resources, `spec` vs `status`, labels, annotations and selectors, owner references and garbage collection, finalizers, `resourceVersion` and optimistic concurrency, server-side apply and field managers, API deprecations and how to find them before an upgrade
- 5.5 kubectl fluency: contexts and namespaces, `-o wide|yaml|jsonpath|custom-columns`, `explain --recursive`, `--dry-run=client -o yaml` generators, `diff`, `apply --server-side`, `wait`, `events`, aliases and completion, `kuberc` preferences (stable in 1.38), exam-speed habits
- Lab: create a three-node kind cluster from a config file and trace one `kubectl apply` through API server audit logs, etcd keys (`etcdctl get /registry/pods --prefix --keys-only`), scheduler events and the kubelet; done when the learner shows the Pod object before binding, after binding and running, and records a two-minute spoken explanation

#### M6 · Pods: lifecycle, probes and resources (6 sessions)

Covers the unit of work in depth, because probes, resources and shutdown cause most production incidents.

- 6.1 Pod anatomy: shared network and IPC namespaces, the pause container, init containers, native sidecars (`restartPolicy: Always`), ephemeral containers and `kubectl debug`, sidecar, ambassador and adapter patterns, phases, container states, restart back-off
- 6.2 Probes, hooks and graceful shutdown: startup, liveness and readiness probes (HTTP, TCP, exec, gRPC), what each controls, Spring Boot Actuator probe groups, `preStop`, `terminationGracePeriodSeconds`, the race between endpoint removal and `SIGTERM`, why liveness must not check dependencies
- 6.3 Requests, limits and QoS: requests drive scheduling and limits drive cgroups, CPU throttling, memory limits and OOMKilled, Guaranteed, Burstable and BestEffort, eviction order, LimitRange and ResourceQuota, pod-level resources and in-place Pod-level resize (both stable in 1.38), JVM heap sizing in containers
- 6.4 Labels, annotations and namespaces (30 min): `app.kubernetes.io/*` conventions, equality and set-based selectors, well-known labels such as `topology.kubernetes.io/zone`, namespaces as scope rather than a security boundary, field selectors
- 6.5 Commands, environment and the downward API (30 min): `command` and `args` vs image `ENTRYPOINT` and `CMD`, `env` and `envFrom`, `fieldRef` and `resourceFieldRef`, downward API volumes, dependent variables
- Lab: run `booking-api` as a Pod with a startup probe, readiness and liveness groups, a native log sidecar, an init container that waits for PostgreSQL, and requests and limits sized from measured usage; done when a restart under a 2-minute k6 load drops zero requests, an injected leak shows `OOMKilled` and exit code 137, and each Pod's QoS class is explained
- Review: mixed quiz on M1 to M6, due flashcards and the weakest topic

#### M7 · Workload controllers (5 sessions)

Teaches the controllers that keep workloads running and the rules that make updates safe.

- 7.1 Deployments and rolling updates: Deployment, ReplicaSet and Pod chain, `pod-template-hash`, `maxSurge` and `maxUnavailable` rounding, `minReadySeconds`, `progressDeadlineSeconds`, `kubectl rollout status|history|undo|pause|restart`, revision history
- 7.2 Blue-green and canary with plain objects (30 min): label switching behind one Service, weighted replica counts, Recreate, readiness gates, when to adopt Argo Rollouts or Flagger (covered in depth in the DevOps: CI/CD, Terraform and GitOps course)
- 7.3 Disruptions and PodDisruptionBudgets (30 min): voluntary vs involuntary disruptions, the eviction API, `minAvailable` vs `maxUnavailable`, `unhealthyPodEvictionPolicy`, why a strict PDB can block a node drain forever
- 7.4 StatefulSets: stable names and ordinals, headless Services, `volumeClaimTemplates`, ordered vs parallel management, partitioned rolling updates, PVC retention policy, running PostgreSQL yourself vs an operator vs a managed database
- 7.5 DaemonSets (30 min): one Pod per eligible node, tolerations for control-plane nodes, rolling updates with `maxUnavailable` and `maxSurge`, typical uses (log agents, CNI, node exporters)
- 7.6 Jobs and CronJobs (30 min): `completions`, `parallelism`, `backoffLimit`, indexed Jobs, pod failure policies, `ttlSecondsAfterFinished`, `timeZone: Asia/Kolkata`, `concurrencyPolicy`, `startingDeadlineSeconds`, missed schedules
- Lab: run SeatSaathi's workloads on kind (two Deployments, PostgreSQL as a StatefulSet, a log DaemonSet, an indexed PDF Job and the `nightly-settlement` CronJob in IST); roll out a version with broken readiness that stalls, then roll back; done when the rollback causes zero failed requests under load and the next CronJob run time is correct in IST

#### M8 · Services, cluster DNS and the network model (5 sessions)

Explains how a packet finds a Pod, the topic interviewers probe most in Kubernetes networking.

- 8.1 The network model and CNI plugins: one IP per Pod, no NAT between Pods, the CNI contract and IPAM, Pod and Service CIDRs, routing vs VXLAN or Geneve overlays, BGP, MTU problems; kindnet, Calico and Cilium compared
- 8.2 Services: ClusterIP, NodePort, LoadBalancer (cloud-provider-kind or MetalLB locally), ExternalName and headless Services, `externalTrafficPolicy` and source IPs, `internalTrafficPolicy`, `trafficDistribution`, session affinity, dual-stack
- 8.3 The Service packet path (30 min): EndpointSlices and readiness, kube-proxy iptables and nftables chains, conntrack, DNAT to a backend on another node, hairpin traffic, eBPF service handling in Cilium
- 8.4 Cluster DNS with CoreDNS (30 min): Service and Pod records, search domains and `ndots: 5`, `dnsPolicy` and `dnsConfig`, StatefulSet records, NodeLocal DNSCache, kube-dns deprecated in 1.37, debugging with `dig` from a debug Pod
- Lab: create every Service type for `seat-search`, trace a request with `tcpdump` and `nft list ruleset` on the node, compare source IPs under both traffic policies, and fix four planted faults (a selector typo, a `targetPort` mismatch, a failing readiness probe, a DNS search-path error); done when each fault has written evidence and `verify.sh` passes
- Checkpoint: mixed test and a CKAD-style practical: in 45 minutes, deploy a two-tier app from generated YAML, perform an update and a rollback, expose it correctly and fix two planted faults

#### M9 · Traffic and network security (5 sessions)

Moves north-south traffic to the Gateway API, the forward path after the ingress-nginx retirement, and locks down east-west traffic.

- 9.1 The Gateway API model: GatewayClass, Gateway, HTTPRoute, GRPCRoute, TLSRoute, TCPRoute and UDPRoute (GA in v1.6), ReferenceGrant, ListenerSet, role separation, status conditions, implementations (Envoy Gateway, Cilium, Istio, NGINX Gateway Fabric) and conformance
- 9.2 Routing with HTTPRoute (30 min): path, header and query matches, header modifiers, redirects, URL rewrites, request mirroring, weighted backends for canaries, timeouts, retries (Standard channel since v1.7), cross-namespace routes
- 9.3 Ingress for legacy clusters (30 min): Ingress and IngressClass, annotation sprawl, ingress-nginx archived on 24 March 2026 with no further fixes, ingress2gateway 1.x, a staged migration with parallel running
- 9.4 TLS with cert-manager (30 min): Issuers and ClusterIssuers, ACME HTTP-01 and DNS-01, a private CA for labs, renewal and expiry alerts, Gateway listener TLS, BackendTLSPolicy, trust bundles
- 9.5 Service mesh in outline (30 min): mTLS identity, L7 policy and telemetry, Istio sidecar vs ambient mode, Gateway API for mesh (GAMMA), the operational cost, and when not to adopt a mesh
- 9.6 NetworkPolicies: default allow, default-deny ingress and egress, Pod, namespace and IP selectors, ports, the DNS egress trap, additive semantics, enforcement depends on the CNI, Calico and Cilium policy extensions, observing drops with Hubble
- Lab: install Envoy Gateway on kind, route `seat-search` and `booking-api` with TLS from a local CA, run a 90/10 canary by weights, convert a legacy Ingress with ingress2gateway, then apply default-deny with only the required flows; done when a connectivity matrix matches the intended flow diagram and the canary split is within 5% over 1,000 requests

#### M10 · Configuration, secrets and storage (6 sessions)

Separates configuration and state from images, and shows what survives a Pod's death.

- 10.1 ConfigMaps and configuration patterns: environment variables vs mounted files, immutable ConfigMaps, propagation delays (and `subPath` never updates), checksum annotations to trigger rollouts, Spring Boot config trees, size limits
- 10.2 Secrets and External Secrets: Secret types, base64 is not encryption, encryption at rest with KMS v2, RBAC on Secrets, projected volumes, External Secrets Operator 3.0 (SecretStore, ExternalSecret, refresh) with a local OpenBao dev server, Sealed Secrets and SOPS compared
- 10.3 Volumes and persistent storage: emptyDir (including memory-backed), projected and image volumes, PV and PVC binding, access modes (RWO, RWX, RWOP), reclaim policies, StorageClasses, dynamic provisioning, `WaitForFirstConsumer`, volume expansion
- 10.4 CSI and snapshots (30 min): controller and node plugins, sidecars, VolumeSnapshot and VolumeSnapshotClass, clones, local-path-provisioner and the CSI hostpath driver for labs, cloud block and file drivers
- 10.5 Databases on Kubernetes (30 min): operators (CloudNativePG) vs a hand-built StatefulSet vs a managed database, backups and point-in-time recovery, Velero in outline, data gravity and the on-call cost
- Lab: move `booking-api` settings to ConfigMaps and Secrets synced by External Secrets Operator from OpenBao, rotate a database password without downtime, run PostgreSQL through CloudNativePG, expand its PVC and restore a snapshot; done when a rotated secret reaches the app without a manual restart and restored data matches a checksum
- Review: mixed quiz on M5 to M10, due flashcards and the weakest topic

#### M11 · Scheduling and autoscaling (7 sessions)

Controls where Pods run and how capacity follows demand, the area where cost and reliability meet.

- 11.1 How the scheduler places Pods: filtering and scoring, `nodeSelector`, required and preferred node affinity, Pod affinity and anti-affinity, taints and tolerations (`NoSchedule`, `PreferNoSchedule`, `NoExecute`), `nodeName`, scheduling gates, reading "0/3 nodes are available" events
- 11.2 Spreading and prioritising Pods: topology spread constraints (`maxSkew`, `whenUnsatisfiable`, `minDomains`, `matchLabelKeys`), zone-aware placement, PriorityClasses, preemption and its side effects, workload-aware (gang) scheduling and DRA for GPUs in outline
- 11.3 The Horizontal Pod Autoscaler: metrics-server and `metrics.k8s.io` (stable in 1.37), the replica formula and tolerance, `behavior` stabilisation windows and policies, custom and external metrics through an adapter, scale to zero (beta, on by default in 1.37), JVM warm-up pitfalls
- 11.4 Vertical and event-driven scaling: VPA modes (Off, Initial, Recreate, InPlaceOrRecreate), in-place resize, why VPA and HPA must not fight over CPU, KEDA ScaledObjects and ScaledJobs with queue, Prometheus and cron triggers, scaling to zero
- 11.5 Node autoscaling and cost: Cluster Autoscaler vs Karpenter (NodePools, consolidation, disruption budgets), bin-packing, overprovisioning with low-priority placeholder Pods, spot capacity, right-sizing from usage, OpenCost, chargeback labels
- Lab: taint a `payments` node pool, spread `seat-search` across simulated zones, scale on requests per second with KEDA and on CPU with HPA, and run a k6 test of the 10:00 booking window; done when replicas reach the target within 90 seconds, p95 stays under the recorded threshold, and no Pod lands on the tainted pool without a toleration
- Checkpoint: mixed test and a practical: make a provided service survive a simulated spike with correct placement, PDBs and autoscaling, then explain each setting in 5 minutes

#### M12 · Securing clusters and workloads (6 sessions)

Applies least privilege at every layer, from API access to the kernel features a Pod may use.

- 12.1 Authentication and RBAC: users vs ServiceAccounts, client certificates and OIDC (structured authentication configuration), kubeconfig files, Roles, ClusterRoles, bindings and aggregation, `kubectl auth can-i --as`, the dangerous `escalate`, `bind` and `impersonate` verbs
- 12.2 ServiceAccounts and workload identity (30 min): bound projected tokens with audience and expiry, `automountServiceAccountToken: false`, the TokenRequest API, Pod certificates (stable in 1.37), cloud workload identity (EKS Pod Identity, GKE and Azure Workload Identity) in outline
- 12.3 Multi-tenancy (30 min): namespace per team, quotas and LimitRanges, default-deny policies, per-namespace Pod Security levels, node isolation for sensitive workloads, virtual clusters in outline
- 12.4 Pod Security Standards and securityContext: privileged, baseline and restricted, Pod Security Admission labels (enforce, audit, warn) and versions, `runAsNonRoot`, `allowPrivilegeEscalation: false`, dropping all capabilities, `readOnlyRootFilesystem`, `seccompProfile: RuntimeDefault`, user namespaces (`hostUsers: false`), AppArmor
- 12.5 Admission policy, auditing and runtime security: ValidatingAdmissionPolicy with CEL, Kyverno vs OPA Gatekeeper, webhook failure modes (the ingress-nginx admission CVE-2025-1974 as a lesson), verifying image signatures at admission, audit policies, Falco in outline, the CKS as the next step
- Lab: lock down `seatsaathi-prod` with a least-privilege CI deployer and a read-only on-call role (proven by a `can-i` matrix), restricted Pod Security, a securityContext that passes it, a ValidatingAdmissionPolicy rejecting `:latest` and missing limits, and a Kyverno rule admitting only signed images; done when every allowed and denied case in the test matrix behaves as predicted
- Review: mixed quiz on M8 to M12, due flashcards and the weakest topic

#### M13 · Packaging and extending: Helm, Kustomize and operators (4 sessions)

Turns raw manifests into versioned, reviewable releases, and shows how Kubernetes is extended.

- 13.1 Helm 4: charts, templates and values, install, upgrade, rollback and uninstall, release history, hooks, dependencies, OCI registries for charts, `values.schema.json`, `helm template` and `lint`, what changed in Helm 4 and why Helm 3 gets security fixes only until 10 February 2027
- 13.2 Writing a good chart (30 min): named templates, `required`, `toYaml | nindent`, checksum annotations, library charts, `helm test`, chart-testing and helm-unittest, reviewing third-party charts before installing them
- 13.3 Kustomize (30 min): bases, overlays and components, strategic-merge and JSON 6902 patches, generators with hash suffixes, `kubectl apply -k`, Helm vs Kustomize vs both, and why GitOps tools render either
- 13.4 CRDs and operators: structural schemas, CEL validation rules, versions and conversion, the status subresource, printer columns; the operator pattern, level-triggered reconcile loops, finalizers, using existing operators (writing controllers in Go is covered in the Go for Cloud-Native Back Ends course)
- Lab: package SeatSaathi as a Helm 4 chart with a values schema, tests and checksum-driven rollouts; add dev and prod Kustomize overlays over the rendered chart; install and inspect an operator's CRDs; done when `helm lint`, chart tests and schema validation pass, and an upgrade followed by a rollback leaves zero failed requests

#### M14 · Observability and troubleshooting (5 sessions)

Builds a repeatable diagnosis method across workloads, networking, nodes and the control plane.

- 14.1 Seeing inside a cluster: `kubectl top`, events and their short retention, logs with `--previous`, `-c` and `--since`, kube-state-metrics, kube-prometheus-stack and `ServiceMonitor` in outline, log agents as DaemonSets, Headlamp (the Kubernetes Dashboard was archived in January 2026), and a layered triage method (depth in the SRE and Observability course)
- 14.2 Workload failures (30 min): CrashLoopBackOff and its back-off timing, ImagePullBackOff (auth, tag, platform, rate limit), CreateContainerConfigError, OOMKilled vs eviction, Pending (resources, taints, unbound PVCs, affinity), stuck Terminating from finalizers
- 14.3 Network and DNS failures (30 min): Services without endpoints, NetworkPolicies blocking DNS, CoreDNS crash loops, `ndots` latency, MTU black holes, conntrack exhaustion, Gateway routes that are not Accepted, expired certificates
- 14.4 Node and control-plane failures (30 min): NotReady nodes (kubelet stopped, disk, memory or PID pressure, cgroup v1 refusal, expired certificates), `journalctl -u kubelet`, `crictl ps`, broken static Pod manifests, lost etcd quorum, `kubectl debug node/NAME`
- 14.5 Java workloads in Kubernetes (30 min): thread and heap dumps through `kubectl exec` and `jcmd`, JFR, exit 137 with a healthy heap (native memory), CPU limits and GC pauses, start-up probes for slow JVMs, graceful shutdown in Spring Boot
- Lab: a break-fix marathon of 8 planted faults across workload, network, storage and node layers, each on a 10-minute timer with a written diagnosis (symptom, evidence, cause, fix, prevention); done when at least 7 are fixed in time
- Checkpoint: mixed test and 6 timed drills from the troubleshooting simulator, at least 5 solved within 10 minutes each, plus a 10-minute spoken walk-through

#### M15 · Cluster operations, managed Kubernetes and the capstone (8 sessions)

Runs a real cluster's life cycle, compares managed offerings and brings everything together for exams and interviews.

- 15.1 Building a cluster with kubeadm: node preparation (swap, kernel modules, sysctls, cgroup v2 with the systemd driver, containerd 2.x configuration), `kubeadm init` phases and a v1beta4 config file, join tokens and CA hashes, installing a CNI, `pkgs.k8s.io` repositories per minor version
- 15.2 Upgrades and version skew: the support window, skew rules for kubelet and kubectl, control plane first then nodes, one minor at a time, `kubeadm upgrade plan|apply|node`, draining with PDBs, checking deprecated APIs and feature-gate removals first
- 15.3 etcd backup and restore: `etcdctl snapshot save`, verifying snapshots, `etcdutl snapshot restore` to a new data directory, updating the static Pod manifest, member health, compaction and defragmentation, quorum arithmetic
- 15.4 Certificates and the cluster PKI (30 min): the cluster CA, `kubeadm certs check-expiration` and `renew`, kubelet certificate rotation, kubeconfig credentials, what breaks after one year without renewal
- 15.5 Node maintenance and high availability (30 min): `cordon`, `drain` flags and PDB interaction, node problem detection, stacked vs external etcd, a load-balanced HA control plane, kube-vip in outline
- Lab: build a three-node kubeadm cluster on local VMs, install Calico, deploy SeatSaathi with Helm, upgrade from 1.37 to 1.38 one node at a time, back up etcd, delete a namespace, restore, and renew certificates; done when the upgrade drops zero requests and the restored namespace matches its pre-deletion checksum
- 15.6 Managed Kubernetes (30 min): EKS, AKS and GKE compared on control-plane responsibility, upgrades and support windows, node options (managed node groups, Karpenter and EKS Auto Mode, GKE Autopilot, AKS Automatic), networking, identity, load balancers and pricing
- 15.7 Exams and the interview loop (30 min): CKA and CKAD task strategy (aliases, imperative generators, context checks, flagging and returning, documentation search), the simulator sessions, and how to talk through a troubleshooting round
- Lab: capstone integration: production-readiness review of the whole platform, runbooks for the top 8 failure modes, a node-loss drill with recovery time measured, a cost estimate for the same platform on EKS, AKS and GKE, and a 3-minute recorded demo
- Checkpoint: final mixed test, a 60-minute mock interview scored with the A10 rubric, and a 2-hour CKA-style practice exam against the learner's cluster

### A7. Tools, environment and labs

| Tool | Guidance (current stable at build time; values as of 23 December 2026) |
|---|---|
| Kubernetes and kubectl | Teach 1.38 (released 16 December 2026); keep exam labs on 1.37 until the exams move; kubectl within one minor of the cluster |
| Containers | Docker Engine 29.x in WSL 2 (29.10.2), Compose v5 plugin (5.8.x), buildx 0.39; Podman 6.x as an alternative; containerd 2.x and `crictl` on nodes |
| Local clusters | kind 0.33 (defaults to 1.37.0; use pinned 1.38 node images when kind publishes them), k3d 5.9, minikube 1.39; Multipass VMs for kubeadm |
| Packaging | Helm 4.3.x (Helm 3 only for migration examples), Kustomize 5.8 (also built into kubectl) |
| Networking and traffic | Gateway API 1.7 CRDs (standard channel), Envoy Gateway 1.10, Calico 3.33, Cilium 1.20 with Hubble, cert-manager 1.22, ingress2gateway 1.x |
| Platform add-ons | metrics-server 0.9, KEDA 2.21, VPA, Karpenter 1.15 with its KWOK provider, External Secrets Operator 3.0, OpenBao, CloudNativePG, Kyverno, Headlamp 0.47 |
| Supply chain and tests | Trivy 0.77 (checksum and signature verified), Grype, Syft, cosign, hadolint, dive, kubeconform, k6, `hey` |

Set-up (Windows 11 first): WSL 2 with Ubuntu 26.04 LTS, systemd enabled, a `.wslconfig` memory cap (8 GB on a 16 GB laptop), and code under `~/seatsaathi`, not `/mnt/c`. Check `stat -fc %T /sys/fs/cgroup` prints `cgroup2fs`; if not, show the documented `.wslconfig` kernel command-line fix and the WSL update command. Install Docker Engine from Docker's apt repository inside WSL; Docker Desktop with the WSL 2 back end is fine for personal learning, but state its licence terms (free for personal use, education, non-commercial open source and businesses under 250 employees and US$10 million revenue) and never assume a work laptop is covered. kubeadm labs use three Multipass VMs on Windows (Hyper-V on Pro, VirtualBox on Home; 2 vCPU and 2.5 GB each) with WSL shut down during the lab; fallback: Killercoda's free browser playgrounds. macOS: Homebrew, Colima or Docker Desktop, arm64 node images, Multipass. Linux: native packages. Show OS tabs only where commands differ.

Cost guardrails: every core lab is local, so the costs are RAM, disk and battery. Publish each lab's measured peak memory, end with `kind delete cluster` or `multipass delete --purge`, and run `docker system df` weekly. The optional managed demo (15.6) uses trial credits only: create a budget with alerts before anything else, tag every resource, use the smallest nodes, never leave a cluster, LoadBalancer, NAT gateway or persistent disk running past the session, and run the provided teardown script, then confirm in the billing console. AWS depth lives in the AWS Cloud Architecture course.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `kind-config.yaml`, `verify.sh`, `verify.ps1` (wrapping WSL), `expected-output.txt` and `cleanup.sh`; shared assets in `labs/apps/` (prebuilt SeatSaathi images and sources: two Spring Boot 4 services on Java 25, a Python worker, a static web front end) and `labs/infra/` (pinned versions file and install scripts with checksums). Verify scripts end with PASS or FAIL and print the failing check. Break-fix labs ship a `break.sh` that plants faults and a sealed `answers.md`.

In-browser execution: none for Docker or Kubernetes, which need a Linux kernel. Simulators replay state and output recorded from real kind clusters at build time, labelled "Recorded from a real run". Real in-browser checks are limited to YAML parsing, schema checks, JSONPath evaluation and RBAC evaluation (A8).

### A8. Interactive widgets for this course

1. Manifest validator and linter: the learner pastes YAML; the widget parses it and checks structure against a schema subset generated at build time from the Kubernetes 1.38 OpenAPI v3 document (about 25 kinds, including Gateway API routes), then runs lint rules (missing requests or probes, `:latest`, privileged, `hostPath`, selector and label mismatch, `targetPort` mismatch). Feedback cites the field path and the fix. Real: parsing and schema checks. Not real: defaulting and admission, so it shows the `kubectl apply --dry-run=server` command to run.
2. kubectl command builder and output explainer: pick a verb, resource and flags to build a command, then see recorded output with every column explained (READY, STATUS, RESTARTS, AGE). A JSONPath and custom-columns playground evaluates expressions for real against recorded JSON objects.
3. Scheduler simulator: nodes with allocatable CPU and memory, labels and taints; Pods with requests, affinity, tolerations, spread constraints and priority. The learner predicts the node; the widget steps through filtering, scoring, binding and preemption and prints the real event message format. Simulated with a documented plugin subset, cross-checked against 10 recorded kind scenarios.
4. Rollout simulator: replicas, `maxSurge`, `maxUnavailable` (with the real rounding rules), `minReadySeconds`, readiness delay and an optional never-ready version. It animates old and new ReplicaSets step by step with an availability chart and the progress deadline; the learner predicts the Pod counts at each step. Cross-checked against recorded `kubectl get rs -w` output.
5. Service packet-path visualiser: a request from a client Pod through DNS search paths, the ClusterIP, kube-proxy nftables or iptables rules (real rule excerpts recorded from a kind node), conntrack, the overlay and the backend Pod. Toggles: `externalTrafficPolicy`, NodePort from outside, a deny policy, Cilium eBPF mode. Each hop is explained in words.
6. HPA simulator: target utilisation, a load curve for the 10:00 booking window, tolerance, stabilisation windows, scaling policies, min and max replicas and JVM warm-up. It plots desired against ready replicas and shows the formula at each step. The algorithm follows the documentation; the metrics are simulated.
7. RBAC "can-i" evaluator: editable Roles, ClusterRoles, bindings and aggregation; the learner picks a subject, verb, resource, subresource and namespace, predicts allow or deny, and sees the matching rule or "no rule matched". Real evaluation for this additive subset (no webhooks), checked against recorded `kubectl auth can-i --list` output.
8. Troubleshooting drills on a simulated cluster: 24 broken states recorded from real kind clusters (CrashLoopBackOff from a bad variable, ImagePullBackOff, Pending from taints or an unbound PVC, OOMKilled, empty EndpointSlices, DNS blocked by policy, a route not Accepted, a NotReady node, a broken static Pod). The learner types read-only commands from an allowed list, sees recorded output, then names the cause and fix. Scored on time, commands used and correctness.
9. Image-layer explorer: the three lab images' layers with sizes, the instruction behind each, and changed files (recorded from `docker history`, manifests and a layer diff). The learner edits the Dockerfile order and predicts which layers rebuild; the widget applies the documented cache rules and explains each hit or miss.

All widgets support play, pause, step, reset and speed where they animate, work by keyboard, honour reduced motion and explain every step in text.

### A9. Portfolio projects

All four belong to SeatSaathi, so together they show one platform growing from images to an operated cluster. Each repository has a README with problem, architecture diagram, run steps, decisions, measured results, limitations and next steps.

#### P1 · Lean, signed images and a Compose stack (M2–M4)

- Problem and features: SeatSaathi's services ship as fat, root-running images built by hand. Deliver multi-stage, non-root images for every service, multi-arch builds, SBOMs, scan gates, keyless signatures and a Compose stack with healthchecks and profiles, built by a GitHub Actions workflow with actions pinned by SHA. Stack: Docker Engine, BuildKit, Compose v5, Syft, Trivy, Grype, cosign, GHCR.
- Acceptance: images at least 60% smaller than the naive build; zero critical CVEs with an available fix; warm rebuild under 20 seconds; `docker compose up --wait` under 90 seconds; the gate blocks a planted CVE and an unsigned image. Stretch: reproducible builds with identical digests; Docker Hardened Images vs distroless comparison.
- Publish: README with a before-and-after table, the image policy, SBOM samples and the pipeline diagram.
- Resume bullets: "Cut container image size from [X] MB to [Y] MB and warm build time to [Z] s with multi-stage BuildKit builds for [N] services." "Added SBOMs, vulnerability gates and keyless signing that blocked [N] vulnerable or unsigned images before release."

#### P2 · SeatSaathi on Kubernetes (M5–M10)

- Problem and features: move the Compose stack to Kubernetes without losing a booking: Deployments with probes and measured resources, PostgreSQL via CloudNativePG, Gateway API routing with TLS, default-deny NetworkPolicies, ConfigMaps and External Secrets, PDBs and a CronJob in IST. Stack: kind, Envoy Gateway, cert-manager, Calico or Cilium, ESO, OpenBao, CloudNativePG, k6.
- Acceptance: a rolling update and a rollback each with zero failed requests over a 5-minute k6 run; a connectivity matrix matching the flow diagram; secret rotation without a manual restart; a snapshot restore verified by checksum. Stretch: dual-stack Services; Cilium with Hubble flow screenshots.
- Publish: README with a component diagram, the traffic and policy diagrams, k6 results and a "what changed from Compose" table.
- Resume bullets: "Migrated a [N]-service Spring Boot platform from Docker Compose to Kubernetes with zero failed requests during rolling updates." "Enforced default-deny network policies across [N] services, cutting allowed flows from [X] to [Y]."

#### P3 · Scale, secure and package (M11–M13)

- Problem and features: survive the 10:00 booking window safely: HPA and KEDA scaling, topology spread, priority classes, least-privilege RBAC, restricted Pod Security, admission policies, a Helm 4 chart with a values schema and tests, and Kustomize overlays for dev and prod.
- Acceptance: replicas reach target within 90 seconds of the spike; p95 latency under the recorded threshold at the recorded request rate (hardware listed); all policy tests pass; `helm lint` and chart tests pass; upgrade and rollback each drop zero requests. Stretch: Karpenter with the KWOK provider simulating node provisioning; a cost-per-booking estimate.
- Publish: README with scaling charts, the RBAC matrix, the policy catalogue and chart documentation.
- Resume bullets: "Autoscaled a booking API from [A] to [B] replicas within [S] s for a [X]x traffic spike, keeping p95 under [Y] ms." "Packaged [N] services as a Helm 4 chart with schema-validated values and automated tests."

#### P4 · Capstone: SeatSaathi production platform (M14–M15)

- Problem and features: run SeatSaathi on a self-built three-node kubeadm cluster and prove it can be upgraded, restored and repaired: kubeadm install, a zero-downtime minor upgrade, a timed etcd restore, certificate renewal, kube-prometheus-stack dashboards, runbooks for 8 failure modes, a node-loss drill, and a managed-Kubernetes cost comparison.
- Acceptance: upgrade from 1.37 to 1.38 with zero failed requests; etcd restore completed and verified within 20 minutes (recorded); node-loss recovery time measured and explained; every runbook tested once; a 10-minute pitch. Stretch: a highly available control plane with three control-plane VMs; Velero backups.
- Publish: README with the architecture diagram, upgrade and restore logs, recovery times, runbooks, the cost table and a 3-minute demo video.
- Resume bullets: "Built and operated a [N]-node Kubernetes cluster with kubeadm, including a zero-downtime upgrade from [V1] to [V2]." "Wrote runbooks for [N] failure modes and cut mean recovery time in drills from [X] to [Y] minutes."

### A10. Interview preparation

Question bank: at least 180 original questions, each with a model answer, why it works, two follow-ups, difficulty, type (concept, scenario, YAML, command, design, behavioural) and "how often asked" from recent reports.

| Category | Count |
|---|---|
| Linux and container internals | 16 |
| Docker images, builds and runtime | 20 |
| Supply-chain security | 10 |
| Kubernetes architecture and API | 18 |
| Pods and workloads | 22 |
| Networking, DNS and traffic | 22 |
| Configuration and storage | 14 |
| Scheduling and autoscaling | 14 |
| Security | 14 |
| Helm, Kustomize and operators | 8 |
| Troubleshooting scenarios | 12 |
| Cluster operations and managed Kubernetes | 10 |

#### Must-include questions

1. What is a container, in terms of Linux namespaces and cgroups?
2. Why does a container's PID 1 matter for signals and shutdown?
3. How do image layers and the build cache work, and how do you order a Dockerfile?
4. What do multi-stage builds give you, and how do you build a small Java image?
5. `CMD` vs `ENTRYPOINT`, and exec form vs shell form?
6. How do you keep secrets out of image layers?
7. What is a digest, and why pin images and CI actions by digest or SHA?
8. What would you change in your pipeline after the 2026 Trivy compromise?
9. Walk through what happens after `kubectl apply -f deployment.yaml`.
10. What does etcd store, and what happens if it loses quorum?
11. Liveness vs readiness vs startup probes: what goes wrong when they are misused?
12. Requests vs limits: what happens when a container exceeds each one?
13. Explain the QoS classes and the eviction order.
14. How does a rolling update work with `maxSurge` and `maxUnavailable`?
15. Deployment vs StatefulSet vs DaemonSet: when do you use each?
16. How do you shut down a Java service without dropping requests?
17. How does traffic reach a Pod behind a ClusterIP Service?
18. NodePort vs LoadBalancer vs Gateway: how do you expose a service?
19. Why is the Gateway API replacing Ingress, and how would you migrate from ingress-nginx?
20. How does DNS resolution work inside a Pod, and what does `ndots` do?
21. Write a default-deny NetworkPolicy and allow only what one service needs.
22. ConfigMap vs Secret: how are Secrets protected, and what does External Secrets add?
23. PV, PVC and StorageClass: how does dynamic provisioning work?
24. Taints and tolerations vs node affinity: what is the difference?
25. How does the HPA calculate replicas, and why might it not scale?
26. HPA vs VPA vs KEDA vs Cluster Autoscaler vs Karpenter: who scales what?
27. How does RBAC work, and how do you check what a ServiceAccount can do?
28. What do Pod Security Standards enforce, and what does a restricted securityContext look like?
29. Helm vs Kustomize: when do you use each, or both?
30. What is an operator, and when would you not write one?
31. A Pod is in CrashLoopBackOff. Walk me through your diagnosis.
32. A Pod is Pending. What are the likely causes and how do you confirm each?
33. A Pod is OOMKilled but the Java heap looks fine. What do you check?
34. A Service returns connection refused, yet the Pods are Running. What next?
35. How do you upgrade a kubeadm cluster by one minor version?
36. How do you back up and restore etcd?
37. Tell me about a production problem you diagnosed and what you changed afterwards.

Scenario and troubleshooting drills (timed, 10 minutes, root cause revealed afterwards): ImagePullBackOff after a registry move; Pending Pods after a node pool was tainted; a rollout stuck at 50%; 502s during every deploy (no `preStop`); DNS timeouts after a default-deny policy; a Gateway route not Accepted because of a missing ReferenceGrant; a StatefulSet Pod stuck on a PVC bound in another zone; HPA stuck at minimum replicas because its targets show as unknown; a node NotReady after an OS upgrade switched cgroup mode; kubectl failing because certificates expired.

Design and coding exercises: review and fix a Dockerfile in 10 minutes; write a Deployment, Service, HTTPRoute and NetworkPolicy from a flow diagram; design a multi-tenant cluster for six teams (namespaces, RBAC, quotas, policies, cost labels); plan a zero-downtime release of a Java service with a database migration; plan an upgrade of a fleet from 1.36 to 1.38.

| Mock format | Length | Structure |
|---|---|---|
| Screening | 30 min | Container and Kubernetes fundamentals, one Dockerfile review |
| Live troubleshooting | 45 min | Three drills in the simulator, thinking aloud |
| Platform design | 60 min | Multi-tenant cluster or release design, then capstone deep dive |
| Behavioural | 30 min | Four STAR stories: ownership, incident, conflict, learning |

Rubric, 1 to 4 on each: correctness, method (evidence before conclusions), depth (explains why), trade-offs and production awareness, and communication, with written examples of a 2 and a 4. A mean of 3 or more on the troubleshooting and design mocks suggests readiness for platform interviews.

Certifications (optional, paid): CKA and CKAD are online, proctored, performance-based exams of 2 hours on Kubernetes v1.37 at the time of writing, US$445 each with one retake, 12 months to sit the exam, two Killer.sh simulator sessions and 2-year validity. The environment moves to the newest minor about 4 to 8 weeks after each release, so check the version when booking.

| Exam | Domains and weights (current exam guide) |
|---|---|
| CKA | Troubleshooting 30%; Cluster Architecture, Installation and Configuration 25%; Services and Networking 20%; Workloads and Scheduling 15%; Storage 10% |
| CKAD | Application Environment, Configuration and Security 25%; Application Design and Build 20%; Application Deployment 20%; Services and Networking 20%; Application Observability and Maintenance 15% |

Map every lesson to its domains and show readiness per domain on the Progress screen. Provide two original practice exams of 16 tasks each (one CKA-style, one CKAD-style), clearly labelled "Practice, not real exam questions", run against the learner's kind cluster with grading scripts. Advise booking after two practice runs at 80% or more within 2 hours and one simulator session. Mention the CKS (requires a passed CKA) as the next step, and buy only from the Linux Foundation.

### A11. Running scenario, look and extras

Scenario: SeatSaathi, a fictional intercity bus and event ticketing platform from Bengaluru (Koramangala), with operations teams in Pune (Hinjewadi) and Hyderabad (Madhapur). Festival-route seats and concert tickets open at 10:00 IST, so traffic jumps about 20 times in a minute. Services: `seat-search` (read-heavy Spring Boot), `booking-api` (Spring Boot with PostgreSQL and Valkey seat holds), `payment-adapter` (calls a fictional UPI sandbox), `ticket-pdf-worker` (Python, queue-driven), `notifier`, `nightly-settlement` (CronJob) and `web`. Consistent data: booking IDs like `SS-BLR-2027-000481`, routes `BLR-PNQ` and `HYD-BLR`, customers Kavya (Indiranagar), Arjun (Hinjewadi) and Sana (Madhapur), team members Priya (platform lead), Vikram (Java developer) and Neha (on-call). Namespaces `seatsaathi-dev` and `seatsaathi-prod`; clusters `ss-local` (kind) and `ss-lab` (kubeadm). The story escalates: Compose on one VM (M3), a leaked secret in an image (M4), the first cluster (M5 to M8), a Diwali-sale outage from missing probes (M6), the ingress-nginx retirement (M9), the 10:00 spike (M11), an over-privileged CI token (M12) and an upgrade weekend (M15). All names, data and incidents are invented; never describe a real company's internals.

Look: accent `#1d4ed8` (blue) with a soft tint such as `#eff6ff`, and lighter tuned blues for the dark theme so text and buttons pass contrast checks. Motif: a container yard seen from above (stacked blocks on a grid, with a crane for controllers) for icons and progress. Diagrams use rounded rectangles for Pods, dashed outlines for namespaces, cylinders for volumes, a gate arch for Gateways, solid arrows for requests and dashed arrows for control-plane watches. Do not use the Docker whale, the Kubernetes wheel or other trademarked logos; draw neutral, labelled icons.

Cheat sheets: Linux namespaces and cgroup files; Dockerfile instructions and BuildKit mounts; Docker and Compose commands; kubectl (generators, JSONPath, debugging); Pod and container fields; probes and shutdown; Service types and traffic policies; Gateway API resources; NetworkPolicy recipes; storage objects; scheduling fields; autoscalers compared; RBAC verbs; Pod Security levels; Helm 4 and Kustomize; troubleshooting flowcharts; kubeadm, etcd and certificate commands; exam-day checklist. Glossary: at least 150 terms, each with the module where it is taught, with US spellings as search aliases.

Extra pages: a version matrix with check dates; "What changed in 2026" (ingress-nginx retirement, Gateway API 1.6 and 1.7, Helm 4 and the Helm 3 end date, the Trivy compromise, Dashboard archived in favour of Headlamp, cgroup v1 refusal, containerd 2, IPVS and kube-dns deprecations, Docker Engine 29 and Compose v5 changes, free Docker Hardened Images, Kubernetes 1.37 and 1.38 graduations); an Ingress to Gateway API migration guide; a gallery of 30 validated manifests; printable troubleshooting flowcharts.

### A12. Verify at build time

1. Kubernetes current minor and patch (1.38 released 16 December 2026), the next release date, the support window, and which kind release ships pinned 1.38 node images (kind 0.33 defaults to 1.37.0).
2. CKA, CKAD and CKS: exam Kubernetes version (v1.37 now), domains and weights, price (US$445), retake, eligibility and simulator terms, and any curriculum change after 1.38.
3. Gateway API release (v1.7.1 on 18 December 2026), which resources and fields are in the Standard channel, and the Envoy Gateway and ingress2gateway versions.
4. Helm 4.x minor and its breaking changes, and the Helm 3 security-fix end date (10 February 2027).
5. Docker Engine 29.x and Compose v5 behaviour, buildx, Docker Desktop licence terms, Docker Hub pull limits, and Docker Hardened Images catalogue terms.
6. Trivy: current version, release signature and checksum steps, the GitHub advisory for the March 2026 compromise and CVE-2026-33634, and the current pinning guidance for `trivy-action`.
7. cgroup and runtime requirements: kubelet `failCgroupV1` behaviour, the release that dropped containerd 1.x support (1.36 per secondary sources), and the WSL 2 kernel's default cgroup mode and fix.
8. kube-proxy: IPVS removal plan (1.40 per the SIG Network post of 16 November 2026), nftables status, and kube-dns deprecation timing.
9. Feature status in 1.38: pod-level resources and in-place resize (stable), sidecars, user namespaces, HPA scale to zero (beta), VPA `InPlaceOrRecreate`, ValidatingAdmissionPolicy and MutatingAdmissionPolicy, image volumes, AdminNetworkPolicy.
10. Versions and breaking changes of External Secrets Operator (3.0.0 on 18 December 2026), KEDA, Karpenter and its KWOK provider, Cluster Autoscaler, VPA and metrics-server.
11. Calico and Cilium versions and Kubernetes support, and whether kind's default CNI enforces NetworkPolicy.
12. kubeadm config API version (v1beta4), `pkgs.k8s.io` repository paths, the etcd version shipped with 1.38, and `etcdutl` restore syntax.
13. Managed Kubernetes prices and free tiers: EKS control-plane and extended-support rates, the GKE free tier, AKS tiers, and current trial credits.
14. Headlamp's version and in-cluster install method, and confirmation that the Kubernetes Dashboard repository remains archived.
15. Multipass support on Windows 11 Home (VirtualBox) and Pro (Hyper-V), and the current limits of Killercoda's free playgrounds.

### A13. Course-specific acceptance checks

- [ ] Every manifest in lessons, labs and the gallery passes `kubectl apply --dry-run=server` on a kind cluster of the stated version and `kubeconform -strict`; ingress-nginx annotations appear only in boxes labelled "Legacy, for migration".
- [ ] Every lab's `verify.sh` passes from a clean clone on Windows 11 with WSL 2 and on macOS or Linux, and each lab page shows its measured peak memory.
- [ ] The scheduler, rollout, HPA, RBAC and packet-path widgets match at least 10 recorded real scenarios each under `research/recordings/`, and one script regenerates the recordings.
- [ ] Every install script pins versions and verifies checksums or signatures (Trivy included), and every GitHub Actions example pins actions to a full commit SHA.
- [ ] Both practice exams run against the learner's cluster with automatic grading, fit in 2 hours, and map each task to an exam domain with its weight.
- [ ] The interview bank meets the A10 category counts and includes all 37 must-include questions, each with a model answer and two follow-ups.
- [ ] The version matrix and "What changed in 2026" page list every item with a source link and check date.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `docker-kubernetes-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `k8s-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `docker-kubernetes-course` with no shared history (`git switch --orphan docker-kubernetes-course`), as the other guides in that repository do. Put `docker-kubernetes-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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
