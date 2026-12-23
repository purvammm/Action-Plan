# Research notes

Facts in the course were checked on **23 December 2026** against official sources. The full, machine-readable list (every version, date and price, with its source URL and check date) is `src/content/versions.yaml`; the app shows it on **Settings → Versions & sources**. This file records what the research changed in the course and how outputs were produced.

## How outputs were produced

| Environment | What it is | Used for |
|---|---|---|
| KWOK (local) | A real Kubernetes **1.38.0** control plane (kube-apiserver, etcd 3.6.10, kube-controller-manager, kube-scheduler) started by `tools/kwok/with-cluster.sh`; nodes are simulated by KWOK 0.8.0 | Everything the API server, scheduler and controllers decide: object output, admission and Pod Security rejections, RBAC, rollouts, scheduling events, etcd keys |
| Linux tools (local) | Pinned, checksum-verified kubectl 1.38.0, Helm 4.3.3, Kustomize 5.8.3, kubeconform 0.8.0, hadolint 2.17.0, crane 0.22.1, Syft 1.58.0, cosign 3.1.7 | Client-side generators, registry inspection, linting |
| kind (CI) | GitHub Actions Ubuntu 24.04 runner, kind 0.33.0, Kubernetes 1.37.0, kube-proxy nftables, kindnet | Real containers: probes, logs, OOMKilled, DNS, Services, NetworkPolicy |
| Docker (CI) | Docker Engine 29.10.2 freshly installed with the containerd image store, Compose 5.8.1, buildx 0.39.1 | Builds, layers, runtime flags, Compose |
| Ubuntu host (CI) | Root shell, Linux 7.0, cgroup v2 | Namespaces, cgroups, overlayfs |
| kubeadm (CI) | Single-node kubeadm cluster on Kubernetes 1.37.4 | kubeadm, certificates, etcd backup and restore |

The sandbox used to write the course has no container runtime and no user namespaces, so container-level examples are recorded by `.github/workflows/record.yml` and committed under `research/recordings/examples/`. Every recording stores a hash of the example's commands and files; the build marks an example "stale" if the commands changed after recording.

## What the research changed

| Finding | Source (checked 23 Dec 2026) | Change in the course |
|---|---|---|
| Kubernetes 1.38.0 released 16 Dec 2026; supported minors are 1.38, 1.37 and 1.36; 1.35 ends on 28 Feb 2027; no 1.39 schedule published yet | kubernetes.io/releases, release blog, dl.k8s.io | Teach 1.38; exam labs stay on 1.37; "next release" shown as "about April 2027, schedule not yet published" |
| CKA, CKAD and CKS run on 1.37; US$445; 66% (CKA, CKAD) and 67% (CKS) pass marks; two Killer.sh sessions of 36 hours (not in *-SINGLE registrations); one retake; 12 months; 2-year validity; CKS needs a passed CKA | Linux Foundation exam pages and FAQ | Certification guidance and readiness screen |
| kind 0.33 defaults to `kindest/node:v1.37.0@sha256:a1ed…`; no 1.38 node image was published by 23 Dec 2026; kindnet has enforced NetworkPolicy since kind 0.24 | kind release notes, Docker Hub tags | Labs pin the 1.37.0 image by digest; NetworkPolicy labs run on the default CNI |
| IPVS: the SIG Network post plans removal "in 1.40"; the reference docs say ipvs is **disabled by default from 1.40** (re-enable with `KubeProxyIPVS`) and **removed in 1.43**; iptables is still the default mode in 1.38 | IPVS removal blog (16 Nov 2026), Virtual IPs reference | The course states both and advises setting the mode explicitly |
| containerd 1.7 reached end of life on 30 Sep 2026, but the Kubernetes changelogs do **not** show 1.36 dropping containerd 1.x: 1.37 deferred a kubelet flag removal "to align with containerd v1.7 support", and 1.38 moved the cgroup-driver fallback removal to 1.39 | containerd RELEASES.md, Kubernetes 1.37 and 1.38 changelogs | The prompt's claim (from a secondary source) is corrected in versions.yaml and the lessons |
| kubeadm 1.38 still uses `kubeadm.k8s.io/v1beta4`; a `v1` API exists in the source tree but is disabled; kubeadm 1.38 deploys etcd 3.7.3-0 and pause 3.10.2 | kubeadm source at v1.38.0 | kubeadm lessons and lab use v1beta4 |
| kubelet refuses cgroup v1 by default since 1.35 (`failCgroupV1: true`); kubeadm preflight errors on cgroup v1 | "The Shift to cgroup v2" blog (6 Oct 2026) | M1, M14 and the WSL set-up check |
| Gateway API 1.7.1 (18 Dec 2026); retries in Standard since 1.7.0; TCPRoute and UDPRoute GA in 1.6.0 | gateway-api release notes | M9 and the gallery |
| ingress-nginx archived (last release controller-v1.15.1 on 19 Mar 2026) | GitHub repository metadata | Ingress taught only as legacy, inside "Legacy, for migration" callouts (enforced by the validator) |
| Helm 4.3.3 is a security release with behaviour changes; Helm 3's last feature release was 9 Sep 2026 and it gets security patches through February 2027 | Helm releases and blog | M13; the exact "10 February 2027" date in the prompt could not be confirmed beyond "February 2027" |
| March 2026 Trivy compromise: malicious v0.69.4 (19 Mar), 76 of 77 trivy-action tags and all 7 setup-trivy tags force-pushed, malicious 0.69.5/0.69.6 Docker Hub images (22 Mar); safe versions named; root cause per the advisory was non-atomic credential rotation after a late-February breach; write-ups report a `pull_request_target` workflow as the February entry point | GHSA-69fq-xp46-6x23, SafeDep write-up | M4 lesson 4.4 and the CI workflow (actions pinned to full SHAs) |
| Docker Engine 29: containerd image store default on fresh installs, nftables backend experimental, cgroup v1 deprecated, Docker Content Trust removed from the CLI; Compose v5 delegates builds to Bake | moby and compose release notes | M2, M3; CI enables the containerd image store explicitly because runner images are not fresh installs |
| Docker Desktop is free only for personal use, education, non-commercial open source and businesses under 250 employees and US$10 million revenue | Docker docs | Set-up page and M2 |
| Default BusyBox needs glibc; the static `busybox:1.37-musl` works in distroless and scratch images | CI recording of lesson 2.6 | The image-mount debugging example uses the musl build |
| Managed Kubernetes prices: EKS US$0.10/h (US$0.60 in extended support), GKE US$0.10/h with a US$74.40 monthly free tier, AKS Free/Standard US$0.10/h/Premium US$0.60/h, AKS Automatic control plane US$0.16/h | AWS, Google Cloud and Azure pricing pages; Azure retail prices API | M15 cost comparison |

## Interview and job-market basis

The question bank's topics and "how often asked" ratings follow the brief's A4 and A10 (December 2026 postings and interview reports for platform, DevOps, SRE and back-end roles in Bengaluru, Hyderabad, Pune, the Netherlands, Germany and Ireland) and the sources listed in the prompt pack's `research/sources/04-docker-kubernetes.md` on the `skill-course-prompts` branch. Questions are original; none are copied from question banks.

## Changes to the syllabus

None so far: the course follows the brief's 15 modules, 75 lessons and 16 labs, in the same order and session plan (`src/content/course.yaml`).
