# Sources: 04 · Docker and Kubernetes: From Containers to Production

Sources consulted while writing [`prompts/04-docker-kubernetes.md`](../../prompts/04-docker-kubernetes.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026. Dates are those shown on the page or release; "n.d." means none was shown.

| Source | URL | Date shown | What it informed |
|---|---|---|---|
| Kubernetes v1.38: The Lotus of the Heart (Kubernetes blog) | https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/ | 16 Dec 2026 | Current minor; pod-level resources and in-place Pod-level resize, kuberc, WebSocket streaming and DRA partitionable devices stable; kubectl variable removals; feature-gate removals (M5, M6, A12) |
| Kubernetes v1.37: Garhwal (Kubernetes blog) | https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/ | 26 Aug 2026 | metrics.k8s.io and Pod certificates stable, HPA scale to zero beta and on by default, kube-dns deprecation (M8, M11, M12) |
| Scheduling the removal of the kube-proxy IPVS backend (Kubernetes blog) | https://kubernetes.io/blog/2026/11/16/ipvs-removal/ | 16 Nov 2026 | IPVS deprecated since 1.35, removal planned for 1.40; nftables GA since 1.33 (M5, M8, A12) |
| The Shift to cgroup v2 in Kubernetes (Kubernetes blog, search snippet) | https://kubernetes.io/blog/2026/10/06/kubernetes-cgroups-v2-shift/ | 6 Oct 2026 | kubelet refuses cgroup v1 by default from 1.35 via `failCgroupV1` (M1, M14, A12) |
| containerd 1.7 reaches end of life (DEV Community, secondary) | https://dev.to/devopsdaily/containerd-17-reaches-end-of-life-what-breaks-on-2x-23ej | 2026 | Claim that 1.35 was the last release supporting containerd 1.x; kept in A12 for verification |
| Certified Kubernetes Administrator (Linux Foundation) | https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/ | n.d. (read 23 Dec 2026) | CKA on v1.37, US$445, 2 hours, one retake, 12-month eligibility, Killer.sh sessions, domains and weights (A10) |
| Certified Kubernetes Application Developer (Linux Foundation) | https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/ | n.d. (read 23 Dec 2026) | CKAD on v1.37, price, format, domains and weights (A10) |
| Certified Kubernetes Security Specialist (Linux Foundation) | https://training.linuxfoundation.org/certification/certified-kubernetes-security-specialist/ | Modified 25 Nov 2026 | CKS requires a passed CKA; v1.37; domain topics (M12, A10) |
| cncf/curriculum (GitHub) | https://github.com/cncf/curriculum | n.d. | Current curriculum versions for CKA, CKAD and CKS (v1.37) and the wider CNCF exam list |
| kubernetes-sigs/kind releases, v0.33.0 notes | https://github.com/kubernetes-sigs/kind/releases | 26 Aug 2026 | kind 0.33 defaults to Kubernetes 1.37.0; digest-pinned node images (A7, A12) |
| kubernetes/ingress-nginx repository (GitHub API) | https://github.com/kubernetes/ingress-nginx | Archived; last push 23 Mar 2026 | Retirement status (M9) |
| Ingress-NGINX retirement and ingress2gateway 1.0 (DEV Community, secondary) | https://dev.to/x4nent/ingress-nginx-is-officially-retired-complete-gateway-api-migration-guide-with-ingress2gateway-10-lg9 | 2026 | Archive date 24 March 2026 and the migration timeline (M9) |
| kubernetes-sigs/ingress2gateway releases | https://github.com/kubernetes-sigs/ingress2gateway/releases | v1.0.0 20 Mar 2026; v1.2.0 7 Jul 2026 | Migration tool versions (M9, A7) |
| kubernetes-sigs/gateway-api releases (v1.6.0, v1.7.0, v1.7.1) | https://github.com/kubernetes-sigs/gateway-api/releases | 29 Jun 2026; 29 Oct 2026; 18 Dec 2026 | TCPRoute and UDPRoute GA in v1.6; HTTPRoute retries in Standard in v1.7; current patch (M9, A12) |
| Gateway API v1.6 (Kubernetes blog, search snippet) | https://kubernetes.io/blog/2026/08/03/gateway-api-v1-6-release/ | 3 Aug 2026 | Route graduations (M9) |
| helm/helm releases (v4.0.0, v4.3.3, v3.22.2) | https://github.com/helm/helm/releases | 12 Nov 2025; 6 Dec 2026 | Helm 4 GA date and current versions (M13, A7) |
| Security Release: Helm v4.3.3 and v3.22.2 (Helm blog, search snippet) | https://helm.sh/ko/blog/security-release-v4.3.3-v3.22.2/ | Dec 2026 | Helm 3 security fixes until 10 February 2027 (M13, A12) |
| Trivy ecosystem supply chain temporarily compromised (GitHub advisory GHSA-69fq-xp46-6x23) | https://github.com/aquasecurity/trivy/security/advisories/GHSA-69fq-xp46-6x23 | Mar 2026 | 19 March 2026 malicious v0.69.4 release and force-pushed action tags (M4) |
| Trivy supply chain compromise write-up (SafeDep) | https://safedep.io/trivy-teampcp-supply-chain-compromise/ | Mar 2026 | Reported `pull_request_target` entry point and impact window (M4) |
| CVE-2026-33634 summary (Brandefense) | https://brandefense.io/knowledge-hub/vulnerabilities/cve-2026-33634/ | 2026 | CVE identifier and CISA KEV listing (M4, A12) |
| aquasecurity/trivy releases | https://github.com/aquasecurity/trivy/releases | v0.77.0 1 Dec 2026 | Current Trivy version (A7) |
| Docker Engine v29.0.0 release notes (moby/moby) | https://github.com/moby/moby/releases/tag/docker-v29.0.0 | 10 Nov 2025 | containerd image store default on fresh installs, cgroup v1 deprecated, nftables experimental, Docker Content Trust removed from the CLI (M2, M3) |
| moby/moby releases | https://github.com/moby/moby/releases | docker-v29.10.2 10 Dec 2026 | Current Engine version (A7) |
| docker/compose v5.0.0 release notes | https://github.com/docker/compose/releases/tag/v5.0.0 | 2 Dec 2025 | Builds delegated to Bake, SDK use; v5.8.1 current (M3, A7) |
| Docker Desktop license agreement (Docker docs, search snippet) | https://docs.docker.com/subscription-billing/desktop-license/ | 2026 | Free-use conditions: under 250 employees and under US$10 million revenue (M2, A7) |
| Docker Makes Hardened Images Free, Open and Transparent (Docker press release) | https://www.docker.com/press-release/docker-makes-hardened-images-free-open-and-transparent-for-everyone/ | Dec 2025 | Hardened Images free under Apache 2.0 (M2) |
| Docker Hardened Images documentation | https://docs.docker.com/dhi | 2026 | Catalogue scope and positioning (M2) |
| kubernetes-retired/dashboard (GitHub API) | https://github.com/kubernetes-retired/dashboard | Archived; last push 21 Jan 2026 | Dashboard retirement; Headlamp as the replacement (M14) |
| kubernetes-sigs/headlamp releases | https://github.com/kubernetes-sigs/headlamp/releases | v0.47.0 21 Dec 2026 | Current Headlamp version (A7) |
| external-secrets/external-secrets releases | https://github.com/external-secrets/external-secrets/releases | v3.0.0 18 Dec 2026 | ESO 3.0 (M10, A12) |
| GitHub release pages for containerd, Cilium, Calico, cert-manager, Envoy Gateway, KEDA, Karpenter, metrics-server, etcd, Podman, k3d, minikube, Kustomize, Syft and Grype | https://github.com/containerd/containerd/releases (and each project's releases page) | Latest releases Nov to Dec 2026 | Version guidance table (A7) |
| Platform and SRE job postings in Bengaluru (Indeed India, Built In) | https://in.indeed.com/viewjob?jk=cd730e3c6cd31a7c | Nov 2026 | What postings ask for: Kubernetes on EKS or GKE, IaC, GitOps, observability, on-call (A4) |
| Kubernetes interview question reports (Weekday, PracHub, Verve Copilot) | https://www.weekday.works/post/kubernetes-interview-questions | 2026 | Troubleshooting-led interview style (A4, A10) |
| WSL 2 and cgroup v2 notes (GitHub projects and microsoft/WSL issues) | https://github.com/spurin/wsl-cgroupsv2 | n.d. | Risk that WSL setups run hybrid cgroups; set-up check and fix (A7, A12) |
| Skills research for this pack (internal) | [research/skills-research.md](../skills-research.md) | 23 Dec 2026 | CNCF survey and pay evidence for why this course is in the pack |
