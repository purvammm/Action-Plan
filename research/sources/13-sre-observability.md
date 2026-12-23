# Sources: 13 · Site Reliability Engineering and Observability

Sources consulted while writing [`prompts/13-sre-observability.md`](../../prompts/13-sre-observability.md), with the date shown on each page where there was one. Pages were read on 22–23 December 2026.

Consulted on 23 December 2026. Dates are those shown on the page or release; "n.d." means none was shown.

| Source | URL | Date shown | What it informed |
|---|---|---|---|
| Google SRE books page | https://sre.google/books/ | n.d. (read 23 Dec 2026) | Free first-edition books and the new second edition (M1, A12) |
| 10 Years of the SRE book: Announcing the second edition (Google Cloud blog) | https://cloud.google.com/blog/products/devops-sre/sre-book-second-edition | 13 Oct 2026 | Second edition themes (burn-rate alerting, OpenTelemetry, AI in operations) and that it is a paid book (M1, M13, A12) |
| Prometheus long-term support page | https://prometheus.io/docs/introduction/release-cycle/ | n.d. (read 23 Dec 2026) | 3.13 LTS supported to 31 July 2027; six-week release cycle (M3, A7, A12) |
| prometheus/prometheus v3.17.0 release notes | https://github.com/prometheus/prometheus/releases/tag/v3.17.0 | 11 Dec 2026 | Current version, PromQL and Remote-Write 2.0 changes, items deprecated for 4.0 (M3, M4) |
| Prometheus 3 migration guide (3.17 docs) | https://prometheus.io/docs/prometheus/3.17/migration/ | n.d. | Native histograms stable, scraping enabled with `scrape_native_histograms` (M3, M4) |
| GitHub release pages for Alertmanager, node_exporter, blackbox_exporter, Grafana, Loki, Tempo, Pyroscope, Alloy, Mimir, Thanos, VictoriaMetrics, Perses, Sloth and Pyrra | https://github.com/prometheus/alertmanager/releases (and each project's releases page) | Latest releases Sep to Dec 2026 | Version guidance table; Loki 4.0 still in release candidate; Tempo 3.x (A7, A12) |
| Promtail documentation (Grafana Loki docs) | https://grafana.com/docs/loki/latest/send-data/promtail/ | Mar 2026 | Promtail end of life on 2 March 2026; Alloy as the replacement (M6, A12) |
| grafana/agent and grafana/oncall repositories (GitHub API) | https://github.com/grafana/oncall | Archived; last push 24 Mar 2026 | Grafana Agent and OnCall OSS archived (A11, A12) |
| OpenTelemetry Profiles enters public alpha (OpenTelemetry blog) | https://opentelemetry.io/blog/2026/profiles-alpha/ | 2026 | Profiles signal status (M7, A12) |
| Declarative configuration is stable (OpenTelemetry blog) | https://opentelemetry.io/blog/2026/stable-declarative-config/ | 2026 | Declarative configuration status (M7) |
| The OpenTelemetry Java agent 3.0 is almost here (OpenTelemetry blog) | https://opentelemetry.io/blog/2026/java-agent-3.0-preview/ | 2026 | Agent 3.0 in preview and its convention defaults (M7, A12) |
| Exploring the OpenTelemetry instrumentation ecosystem (OpenTelemetry blog, search snippet) | https://opentelemetry.io/blog/2026/exploring-instrumentation-ecosystem/ | 2026 | HTTP conventions stable in November 2023, database in May 2025 (M7) |
| RPC semantic convention stability migration guide | https://opentelemetry.io/docs/specs/semconv/non-normative/rpc-migration/ | n.d. | RPC (gRPC) conventions stable (M7) |
| GitHub release pages for opentelemetry-collector-releases, opentelemetry-java-instrumentation, opentelemetry-java, semantic-conventions and opentelemetry-ebpf-instrumentation | https://github.com/open-telemetry/opentelemetry-collector-releases/releases | 0.167.0 11 Dec 2026; agent 2.34.0 18 Nov 2026; semconv 1.46.0 14 Dec 2026; OBI 1.0.0 30 Oct 2026 | OpenTelemetry versions (A7, A12) |
| Jaeger download page | https://www.jaegertracing.io/download/ | 2026 | Jaeger v1 end of life on 31 December 2025; v2 built on the Collector (M7, A12) |
| grafana/k6 v2.0.0 release notes | https://github.com/grafana/k6/releases/tag/v2.0.0 | 11 May 2026 | k6 2.x breaking changes; 1.x line still patched (M10, A12) |
| gatling/gatling releases | https://github.com/gatling/gatling/releases | 3.17.0 15 Dec 2026 | Gatling version (A7) |
| Chaos Mesh and LitmusChaos releases | https://github.com/chaos-mesh/chaos-mesh/releases | 2.8.10 15 Dec 2026; Litmus 3.33.0 15 Oct 2026 | Chaos tooling versions (M12, A7) |
| OpenSearch and Elasticsearch releases | https://github.com/opensearch-project/OpenSearch/releases | 3.10.1 24 Nov 2026; Elasticsearch 9.5.9 22 Dec 2026 | Log-store versions (M6, A12) |
| async-profiler releases | https://github.com/async-profiler/async-profiler/releases | v4.6 19 Oct 2026 | Profiler version (M7, M9) |
| Prometheus Certified Associate (Linux Foundation) | https://training.linuxfoundation.org/certification/prometheus-certified-associate/ | n.d. (read 23 Dec 2026) | Price, format, domains and weights (A10) |
| OpenTelemetry Certified Associate (Linux Foundation) | https://training.linuxfoundation.org/certification/opentelemetry-certified-associate-otca/ | n.d. (read 23 Dec 2026) | Price, format, domains and weights (A10) |
| SRE job postings in Bengaluru and Europe (Indeed India, Built In, Greenhouse EU) | https://in.indeed.com/viewjob?jk=5f537bff755a3a52 | Nov to Dec 2026 | Skills postings ask for: SLOs, Prometheus, Grafana, OpenTelemetry, Kubernetes, Linux, paid on-call, AI workloads (A4) |
| SRE interview guides (DataInterview, Coditioning, TechScreen) | https://www.datainterview.com/blog/site-reliability-engineer-interview-prep | 2026 (reviewed Oct 2026) | Loop structure: troubleshooting, Linux internals, NALSD, reliability maths; report that Google bars AI tools (A4, A10, M13) |
| How Ready Are Language Model Agents for Oncall? (arXiv) | https://arxiv.org/html/2607.28545v1 | Jul 2026 | Evidence that LLM agents invent root causes in incident reports (M13 AI-assisted operations) |
| Why Do AI Agents Systematically Fail at Cloud Root Cause Analysis? (arXiv) | https://arxiv.org/pdf/2602.09937v1 | Feb 2026 | Common failure modes of AI root-cause analysis (M13) |
| Skills research for this pack (internal) | [research/skills-research.md](../skills-research.md) | 23 Dec 2026 | Pay and demand evidence for SRE roles in India and Europe |
