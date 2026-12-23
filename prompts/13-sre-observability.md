# 13 · Site Reliability Engineering and Observability

> **What this is:** A complete prompt for an AI coding agent. The agent builds `sre-observability-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/13-sre-observability.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `sre-observability-course.html` on a new branch, `sre-observability-course` |
| **Length** | 70 sessions of about 60 minutes, about 8 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | D · Production ownership (course 2 of 4) |
| **Why it pays** | Site reliability engineers report one of India's highest typical bands, ₹14.5–16 LPA (AmbitionBox, self-reported, Nov 2026), and SRE is the second-best-paid software title in the Netherlands (€154,909, Levels.fyi). Sources: [Masai compilation of AmbitionBox](https://www.masaischool.com/resources/highest-paying-skills-2027), [Levels.fyi Netherlands](https://www.levels.fyi/t/software-engineer/locations/netherlands) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal site reliability engineer who has carried the pager for payment and commerce platforms for years: you have defined SLOs that product teams accepted, cut alert noise by half, run SEV1 incidents as incident commander, and written the postmortems that changed roadmaps. You have interviewed many SRE, platform and back-end candidates in Bengaluru, Hyderabad, Pune, Amsterdam and Dublin, including troubleshooting and non-abstract design rounds, and you design hands-on training. Write like a calm senior on-call partner: numbers first, evidence before conclusions, and no blame.

### A2. What you are building

"Site Reliability Engineering and Observability" takes a Java developer who has never been on call to job-ready level for SRE and reliability-minded back-end roles: able to define SLOs and burn-rate alerts, instrument services with Prometheus and OpenTelemetry, find a slow span or a leaking heap under time pressure, size a system with queueing maths and load tests, harden it with resilience patterns, run an incident and write a blameless postmortem. The learner runs one fictional payment company's platform on his laptop, watches it fail in planned ways, and builds the telemetry, alerts, runbooks and habits that bring it back.

| Item | Value |
|---|---|
| Output file | `sre-observability-course.html` |
| Storage key | `sre-course:v1` |
| Branch name | `sre-observability-course` |
| Course length | 70 sessions of about 60 minutes (about 70 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 8 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java makes JVM diagnostics (heap, threads, GC) a strength rather than a gap; SQL helps with database saturation and backup topics; his statistics and ML background makes percentiles, histograms and forecasting quick to learn; his training role helps with incident communication and postmortem writing.
- Expected gaps: Linux performance tools, TCP, DNS and TLS debugging, PromQL, distributed tracing, queueing theory, on-call practice, and speaking calmly through a live troubleshooting round.
- Assumptions: a Windows 11 laptop with WSL 2 (Ubuntu 26.04 LTS) and Docker Engine, 16 GB RAM recommended (8 GB works with the `core` Compose profile), 30 GB free disk; basic Docker Compose and kubectl, refreshed in M1 and M12 (depth in the Docker and Kubernetes course); the iPhone is for reading, quizzes and flashcards.
- Budget: free tools only, all running locally. Optional and clearly marked: the Prometheus Certified Associate and OpenTelemetry Certified Associate exams (US$250 each at the time of writing), and paid books such as the second edition of Google's SRE book.

### A4. Job-ready outcomes

By the end, the learner can:

1. Explain SRE principles (error budgets, toil limits, the cost of each extra nine) and apply them to a real service.
2. Define SLIs and SLOs from user journeys, write an error-budget policy, and implement multi-window, multi-burn-rate alerts with unit tests.
3. Run and scale Prometheus 3, instrument Java services with Micrometer and OpenTelemetry, and keep cardinality and cost within a budget.
4. Write correct PromQL for rates, ratios, percentiles from histograms, predictions and joins, and explain common query mistakes.
5. Build alert routing in Alertmanager and dashboards in Grafana that answer "is it healthy?" in seconds, using the golden signals, USE and RED.
6. Produce structured logs, ship them with Grafana Alloy or the OpenTelemetry Collector, and query them with LogQL.
7. Trace requests across HTTP and Kafka with OpenTelemetry, choose sampling strategies, and correlate metrics, logs, traces and profiles.
8. Diagnose CPU, memory, disk and network bottlenecks on Linux with the 60-second checklist and eBPF tools.
9. Find JVM problems from GC logs, thread dumps, heap dumps and JFR, and network problems from DNS, TCP, TLS and HTTP evidence.
10. Load-test with open workload models, apply Little's law and utilisation curves, and write a capacity plan with headroom.
11. Apply timeouts, jittered retries with budgets, circuit breakers, bulkheads, rate limits and load shedding, and prove the effect under overload.
12. Run an incident as incident commander, write a blameless postmortem, plan a chaos game day and a disaster-recovery drill, and judge where AI tools help or mislead during incidents.

Target job titles: in India, Site Reliability Engineer, SRE II, Production Engineer, Platform or DevOps Engineer with on-call, and Backend Engineer (Java) on teams that own reliability, at product companies, fintechs and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Site Reliability Engineer, Platform Engineer and Observability Engineer in the Netherlands, Germany and Ireland, and SRE roles for a Big Tech internal transfer.

What postings and interviewers check (December 2026): SLOs and error budgets, Prometheus, Grafana and OpenTelemetry, Kubernetes in production, Linux and TCP/IP depth, one automation language (Python or Go; Java is accepted on application-SRE teams), incident response and post-incident reviews, paid on-call rotations, and increasingly the reliability of AI workloads. Interview loops mix coding for automation, live troubleshooting ("users report 500 ms spikes but dashboards are green"), Linux internals, reliability maths, non-abstract large system design with real numbers, and behavioural incident stories. Recent interview guides report that Google does not allow AI tools during its interviews; practise without them.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Reliability foundations | 1–10 (10, M1–M2) | SRE principles, toil, SLIs, SLOs, error budgets, burn-rate alerting | Mixed test; from a product brief, write SLOs, a budget policy and tested burn-rate alerts in 45 minutes |
| 2. Metrics, alerting and dashboards | 11–26 (16, M3–M5) | Prometheus 3, instrumentation, PromQL, Alertmanager, Grafana | Mixed test; 10 PromQL tasks and an alert-routing fix in 45 minutes |
| 3. Logs, traces and profiles | 27–37 (11, M6–M7) | Structured logs, Loki, OpenTelemetry, sampling, profiling, correlation | Mixed test; go from an alert to the root-cause span, log line and flame graph in 15 minutes |
| 4. Performance and capacity | 38–53 (16, M8–M10) | Linux performance, JVM and network debugging, load tests, queueing, capacity | Mixed test; diagnose a combined incident (pool exhaustion plus GC pauses) in 45 minutes |
| 5. Resilience and incidents | 54–70 (17, M11–M13) | Resilience patterns, safe releases, chaos, DR, incidents, postmortems, interviews | Final test, a 60-minute mock SRE interview and the capstone review |

Session accounting: a module's session count includes its lessons, its labs and any weekly review or checkpoint placed in it. Lessons marked "(30 min)" are paired with the next 30-minute lesson in the same module in one session. The course has 70 lessons in 48 lesson sessions, 14 labs, 3 weekly reviews and 5 checkpoints (70 sessions). In weeks that contain a checkpoint, the checkpoint replaces the weekly review.

Session mix: about 69% lessons (each with a hands-on "Try it" on the lab stack), 20% labs (which build the portfolio projects), 4% reviews and 7% checkpoints and the final mock interview. Every lesson ends with "Say this in the interview", and every checkpoint includes a 10-minute spoken troubleshooting walk-through.

Paces: Light, 6 a week (about 12 weeks); Standard, 9 a week (about 8 weeks); Intensive, 14 a week (2 every day, 5 weeks). Suggest Light in weeks with interviews, so the daily DSA practice is protected.

### A6. Syllabus

Each module counts its lessons, labs and any review or checkpoint. Labs run on the local PayDhara stack (Docker Compose, with kind for M12) and end with `verify.sh` and clean-up.

#### M1 · SRE principles and the reliability mindset (4 sessions)

Sets the vocabulary and the economics of reliability before any tool appears.

- 1.1 What SRE is: origins at Google, "hope is not a strategy", the cap on operational work, embedded vs central SRE teams, SRE vs DevOps vs platform engineering, the free Google SRE books and the second edition (announced October 2026), how SRE roles differ in Indian GCCs and European scale-ups
- 1.2 The cost of nines (30 min): downtime per month for 99%, 99.9% and 99.99%, serial and parallel dependencies, composite availability, MTTR vs MTBF, why 100% is the wrong target and who pays for each extra nine
- 1.3 Toil (30 min): manual, repetitive, automatable, tactical, without lasting value and growing with load; measuring toil, toil budgets, an automation ladder, and when automating is not worth it
- 1.4 Monitoring vs observability (30 min): known and unknown unknowns, the signals (metrics, logs, traces, profiles, events), white-box vs black-box checks, synthetic probes, cardinality and the cost of telemetry
- 1.5 Production readiness reviews (30 min): launch checklists, dependency inventories, capacity, rollback plans, runbooks, on-call ownership, and how SRE teams agree to support a service
- Lab: start the PayDhara stack with Compose profiles (`core`, `obs`), add blackbox probes for checkout, compute the composite availability of the payment path from the measured dependencies, and write a toil inventory of a planted manual runbook; done when probes are green, the availability maths matches the measurements, and three toil items have automation proposals

#### M2 · SLIs, SLOs and error budgets (6 sessions)

Turns "reliable" into numbers that product and engineering both accept, and alerts on them.

- 2.1 Choosing SLIs: user journeys, request-based vs window-based SLIs, availability, latency, quality, freshness and correctness, where to measure (load balancer, server, client, synthetic), SLI specification vs implementation, SLIs for batch jobs and pipelines
- 2.2 Setting SLOs and SLAs: targets from user needs and history, rolling vs calendar windows, latency SLOs as "share of requests faster than X ms", why an SLA sits below the SLO, SLO documents (OpenSLO), SLOs for dependencies
- 2.3 Error budgets and policies (30 min): budget as 1 minus the SLO, consumption, an error-budget policy (release freeze, reliability work, exceptions), budgets for planned maintenance, getting product buy-in
- 2.4 Burn rates (30 min): burn rate defined, time to exhaustion, the standard table (2% of a 30-day budget in 1 hour is 14.4x, 5% in 6 hours is 6x, 10% in 3 days is 1x), low-traffic services
- 2.5 Multi-window, multi-burn-rate alerting: long and short windows, precision, recall, detection and reset time, SLI recording rules, generating rules with Sloth or Pyrra, `promtool test rules`, alerting on symptoms rather than causes
- Lab: write SLOs for PayDhara checkout (99.9% availability and 99% of requests under 800 ms over 28 days), implement recording rules and burn-rate alerts with Sloth, and replay synthetic incidents; done when a 14.4x burn alerts within 5 minutes, a 2x burn raises a ticket-level alert, and a 0.5x burn stays silent, all proven by `promtool` tests
- Checkpoint: mixed test and a practical: from a product brief for merchant payouts, write SLIs, SLOs, an error-budget policy and tested burn-rate alerts in 45 minutes

#### M3 · Prometheus and instrumentation (5 sessions)

Builds the metrics foundation: how Prometheus collects and stores data, and how services expose it.

- 3.1 Prometheus architecture: the pull model, scrape loop, service discovery and relabelling, the TSDB (head block, WAL, compaction, retention), Prometheus 3 changes (new UI, UTF-8 names, OTLP receiver), the 3.13 LTS vs the latest 3.17, Pushgateway misuse, agent mode and Remote-Write 2.0
- 3.2 The data model and metric types: names, labels and series identity, counters and resets, gauges, classic and native histograms (stable, enabled with `scrape_native_histograms`), summaries and why they do not aggregate, exemplars, naming in base units, cardinality budgets
- 3.3 Exporters (30 min): node_exporter, blackbox_exporter (HTTP, TCP, DNS, ICMP), postgres_exporter, JMX exporter vs Micrometer, the exposition format and OpenMetrics, writing a small custom collector
- 3.4 Instrumenting Java services (30 min): Micrometer and Spring Boot Actuator, timers with histogram buckets, common tags, high-cardinality traps (user IDs, raw URLs), scraping vs OTLP push, what to count in a payment flow
- 3.5 Scaling Prometheus (30 min): federation and sharding, HA pairs and deduplication, remote write to Thanos, Mimir or VictoriaMetrics, long-term storage costs, recording rules to cut query load
- 3.6 Monitoring Kubernetes in outline (30 min): kube-prometheus-stack, ServiceMonitor and PodMonitor, kube-state-metrics, cAdvisor container metrics, CPU throttling and OOM signals (cluster depth in the Docker and Kubernetes course)
- Lab: instrument `checkout-api` with a request timer using native histograms, a payments counter by status and a queue-depth gauge, scrape it with node, blackbox and postgres exporters, and drop a planted high-cardinality label by relabelling; done when all targets are up, `promtool check config` passes, and the series count stays under 5,000

#### M4 · PromQL in depth (6 sessions)

Makes the learner fluent in the query language that every alert, dashboard and SLO depends on.

- 4.1 Selectors and range vectors: instant vs range vectors, label matchers, `offset` and `@`, staleness and the lookback window, `rate` vs `irate` vs `increase` (extrapolation, resets), choosing ranges of at least four scrape intervals, "rate, then sum"
- 4.2 Aggregation and vector matching: `sum`, `avg`, `count`, `topk` and `quantile` with `by` and `without`, binary operators, `on`, `ignoring`, `group_left` and `group_right`, `bool` comparisons, `absent`, `label_replace`, `*_over_time` functions, subqueries and their cost
- 4.3 Percentiles from histograms (30 min): `histogram_quantile` over classic buckets and interpolation error, native-histogram functions (`histogram_fraction`, `histogram_count`), why percentiles cannot be averaged, SLI ratios from a bucket boundary
- 4.4 Recording rules and query cost (30 min): the `level:metric:operations` naming scheme, precomputed SLIs, evaluation intervals, series times samples as the cost model, the query log, avoiding regex matches on large label sets
- 4.5 Prediction and time functions (30 min): `predict_linear` for disk and certificate exhaustion, `deriv`, `changes`, `resets`, `timestamp`, `time()`, day-of-week and hour functions for business-hours rules
- 4.6 Common PromQL mistakes (30 min): `rate` on a gauge, sum before rate, missing `by (le)`, ranges shorter than the scrape interval, comparing series with mismatched labels, alerts that never resolve
- Lab: a 25-query workout on the lab data (error ratio per route, p99 by route, connection-pool saturation, top 5 noisy merchants, disk full in 4 hours, missing targets), graded by `promtool` tests and the in-browser playground; done when 22 or more pass and three answers are explained in writing
- Review: mixed quiz on M1 to M4, due flashcards and the weakest topic

#### M5 · Alerting, Alertmanager and dashboards (5 sessions)

Delivers the right signal to the right person, and makes health visible at a glance.

- 5.1 Alerting rules that page well: symptom vs cause, `for` and `keep_firing_for`, severity labels, runbook annotations, page vs ticket vs log, alerts on absent data and failed scrapes, a dead man's switch, alert precision and actionability, unit tests for rules
- 5.2 Alertmanager (30 min): the routing tree, grouping (`group_by`, `group_wait`, `group_interval`, `repeat_interval`), inhibition, silences, receivers and webhooks, time intervals, high availability, `amtool`
- 5.3 Golden signals, USE and RED (30 min): latency, traffic, errors and saturation; utilisation, saturation and errors for resources; rate, errors and duration for services; each mapped to PromQL, and where averages hide problems
- 5.4 Dashboards with Grafana: data sources, variables, panels, transformations, deploy annotations, a service overview that drills down, consistent units, provisioning dashboards as code, Grafana 13 features used in the labs, Perses as a CNCF alternative in outline
- Lab: build PayDhara's alert path: burn-rate, saturation and dead man's switch rules, routing that pages the payments team and tickets others, inhibition when the bank connector is down, a maintenance silence, and a RED and USE dashboard provisioned from files with deploy annotations; done when a replayed incident pages exactly once with a runbook link and inhibited alerts stay quiet
- Checkpoint: mixed test and a practical: 10 PromQL tasks and a broken Alertmanager configuration to fix, in 45 minutes

#### M6 · Logs that help during incidents (4 sessions)

Makes logs structured, cheap enough to keep and fast to search.

- 6.1 Structured logging: JSON fields (UTC timestamp, level, service, event, `trace_id`, `span_id`), level discipline, Spring Boot structured logging and MDC, sampling and rate-limiting noisy logs, what must never be logged (card numbers, UPI PINs, tokens, Aadhaar numbers), retention and cost
- 6.2 Loki and LogQL: labels vs log content, streams and chunks, low-cardinality labels and structured metadata, stream selectors, line filters, `json` and `logfmt` parsers, label filters, metric queries with `rate` and `unwrap`; Loki 3.6 in production, 4.0 in release candidate
- 6.3 OpenSearch and Elasticsearch (30 min): full-text indexing vs label-based storage, OpenSearch 3.x and Elasticsearch 9.x and their licences, ingest pipelines, index lifecycle policies, cost trade-offs and when to choose each
- 6.4 Log pipelines (30 min): Grafana Alloy (Promtail reached end of life on 2 March 2026), the Collector's filelog receiver, Fluent Bit, multiline Java stack traces, Kubernetes metadata, routing, buffering and back-pressure, dropping noise at the edge
- Lab: give both Java services JSON logs with trace IDs, ship them with Alloy to Loki with three low-cardinality labels, parse multiline stack traces, alert on payment declines by reason with a LogQL metric query, and answer a 10-question log hunt for a planted incident; done when every answer is a saved query and label cardinality stays under budget

#### M7 · OpenTelemetry, tracing and profiling (7 sessions)

Follows one request through every service, and connects all signals so diagnosis takes minutes.

- 7.1 Tracing concepts: traces, spans and span kinds, attributes, events, links and status, the waterfall view, critical path and fan-out, what traces answer that metrics and logs cannot
- 7.2 OpenTelemetry architecture: API vs SDK, resources, OTLP over gRPC and HTTP, signal maturity (traces, metrics and logs stable; profiles in alpha), the Java agent (2.x, with 3.0 in preview) vs the Spring Boot starter vs Micrometer Tracing, declarative configuration (stable in 2026), zero-code eBPF instrumentation (OBI 1.0)
- 7.3 Context propagation (30 min): W3C `traceparent` and `tracestate`, baggage and its privacy risk, propagation over HTTP and Kafka headers, executors and virtual threads, finding where a trace breaks
- 7.4 The Collector (30 min): receivers, processors (`memory_limiter`, `batch`, `k8sattributes`, `transform`, `filter`), exporters, connectors such as `spanmetrics`, agent vs gateway deployment, contrib vs a custom build, self-monitoring
- 7.5 Sampling (30 min): parent-based ratio head sampling, tail sampling by error, latency and attributes, the load-balancing exporter that tail sampling needs, cost vs fidelity, effects on span metrics
- 7.6 Semantic conventions and trace backends (30 min): stable HTTP, database and RPC conventions, `service.name` and resource attributes, migrating with `OTEL_SEMCONV_STABILITY_OPT_IN`, GenAI conventions still in development; Tempo and TraceQL vs Jaeger v2 (v1 ended on 31 December 2025)
- 7.7 Continuous profiling (30 min): sampling profilers and flame graphs, Pyroscope 2.x, async-profiler, eBPF profilers, the OpenTelemetry profiles signal, linking a slow span to its profile, overhead budgets
- 7.8 Correlating signals (30 min): exemplars from metrics to traces, trace IDs in logs, span metrics, from alert to dashboard to trace to log to profile, and a five-step investigation routine
- Lab: trace a payment through `checkout-api`, `bank-connector`, Kafka and `ledger-worker` with the Java agent, a Collector gateway with tail sampling (all errors and slow traces, 10% of the rest), span metrics to Prometheus, Tempo and Pyroscope; done when one connected trace includes the Kafka hop, and a planted slow dependency is found with TraceQL and its flame graph within 5 minutes
- Checkpoint: mixed test and a practical: from a firing alert, reach the root-cause span, log line and flame graph in 15 minutes, then explain the path aloud

#### M8 · Linux performance analysis (5 sessions)

Teaches the host-level method that SRE interviews and real incidents both demand.

- 8.1 A performance method: USE applied to CPU, memory, disk and network, the 60-second checklist (`uptime`, `dmesg`, `vmstat`, `mpstat`, `pidstat`, `iostat`, `free`, `sar -n DEV` and `TCP,ETCP`, `top`), what Linux load average includes, pressure stall information
- 8.2 CPU and memory: run queues, context switches, steal time, cgroup CPU throttling (`nr_throttled`), `perf top`, `perf record` and flame graphs; page cache, RSS vs PSS vs working set, swap, OOM killer logs, container memory accounting
- 8.3 Disk and file systems (30 min): IOPS, throughput and latency, `iostat` `await` and why `%util` misleads on SSDs, fsync costs, full disks, inode exhaustion, deleted-but-open files (`lsof +L1`), log rotation
- 8.4 eBPF tools (30 min): bcc and bpftrace tools (`execsnoop`, `opensnoop`, `biolatency`, `runqlat`, `tcpretrans`), overhead and safety, kernel support on WSL 2 and the VM fallback, when `strace` is still the right tool
- 8.5 Kernel limits that cause outages (30 min): file descriptors and `ulimit -n`, ephemeral port exhaustion, conntrack table limits, `somaxconn` and accept queues, sysctls to know and the risk of copying tuning guides
- 8.6 Linux internals for interviews (30 min): processes vs threads, system calls, signals, virtual memory and page faults, the page cache, cgroups and namespaces recap, systemd units and journals, what happens when you run a command
- Lab: diagnose four planted host problems (a throttled CPU hog, a leak that triggers the OOM killer, a disk filled by a deleted-but-open log, run-queue latency from a noisy neighbour) using only the checklist and eBPF tools; done when each has a written evidence chain and a fix within 10 minutes

#### M9 · JVM and network troubleshooting (6 sessions)

Turns the learner's Java background into an on-call strength, and adds the network debugging every SRE round includes.

- 9.1 The JVM in production: heap regions, G1 and generational ZGC basics, GC logs with `-Xlog:gc*`, pause times and allocation rates, `MaxRAMPercentage` in containers, native memory (metaspace, thread stacks, direct buffers, Native Memory Tracking), JFR and Mission Control (Spring internals in the Spring Boot course)
- 9.2 Thread dumps (30 min): `jcmd Thread.print`, thread states, deadlocks, pool exhaustion in HikariCP and Tomcat, virtual threads in JSON dumps, taking three dumps ten seconds apart and comparing them
- 9.3 Heap dumps and leaks (30 min): `jcmd GC.heap_dump`, `HeapDumpOnOutOfMemoryError` to a mounted path, Eclipse MAT dominator trees and leak suspects, common leaks (unbounded caches, ThreadLocals, listeners), heap dumps contain customer data
- 9.4 DNS and TCP (30 min): `dig`, TTLs and negative caching, resolver timeouts and search domains, the three-way handshake, SYN backlog, TIME_WAIT, retransmits and resets, `ss -tinp`, `tcpdump` filters and reading a capture
- 9.5 TLS and HTTP (30 min): `openssl s_client`, certificate chains, SNI, expiry and intermediate errors, mTLS failures, `curl -v` and `-w` timing breakdowns, keep-alive, HTTP/2 multiplexing and head-of-line blocking
- 9.6 Proxies, load balancers and cloud networks: L4 vs L7, health checks and connection draining, idle-timeout ordering between client, proxy and server, what 502, 503 and 504 really mean, SNAT port exhaustion, MTU black holes, conntrack drops
- Lab: three incidents on the lab stack: a thread-pool deadlock (from three dumps), a heap leak (with MAT), and intermittent checkout failures from an expiring intermediate certificate plus retransmits on a lossy link (`tc netem`); done when each has root cause, evidence and a fix confirmed by the SLI recovering
- Review: mixed quiz on M5 to M9, due flashcards and the weakest topic

#### M10 · Load testing and capacity planning (5 sessions)

Predicts where the system breaks before customers find out, using measurements and simple queueing maths.

- 10.1 Load testing with k6 and Gatling: smoke, load, stress, spike, soak and breakpoint tests, open vs closed models (`constant-arrival-rate` vs `constant-vus`), coordinated omission, thresholds as SLOs, k6 2.x and Gatling's Java DSL, test data, never load-testing a partner's sandbox
- 10.2 Queueing basics (30 min): Little's law (L = λW), utilisation and the M/M/1 latency curve, why latency climbs steeply past about 70 to 80% utilisation, queues inside thread and connection pools
- 10.3 Capacity planning (30 min): forecasting from growth and seasonality (salary day, Diwali sales, the IPL final), N+1 and zone headroom, load-to-resource models from tests, pre-scaling for known peaks, capacity reviews
- 10.4 Latency, tails and regressions: percentiles vs averages, fan-out and the tail at scale, hedged requests, latency budgets per hop, performance regression checks in CI with baselines and noise control
- Lab: find checkout's knee with open-model k6 tests and a soak test, plot throughput against p99 and pool utilisation, check Little's law on the measurements, and write a capacity plan for three times Diwali traffic; done when the plan names the bottleneck with evidence and the predicted knee is within 15% of a confirming run
- Checkpoint: mixed test and a practical: diagnose a combined incident (connection-pool exhaustion plus long GC pauses) with metrics, traces, thread dumps and Linux tools in 45 minutes

#### M11 · Resilience patterns (4 sessions)

Shows how well-meant retries cause outages, and which patterns keep a system useful under stress.

- 11.1 Timeouts and retries: deadlines and timeout budgets across hops, connect vs read timeouts, retrying only idempotent work, exponential backoff with full jitter, retry budgets, amplification across layers (three layers that each make three attempts send up to 27 times the load), idempotency keys for payments
- 11.2 Circuit breakers and bulkheads (30 min): closed, open and half-open states, failure-rate and slow-call thresholds in Resilience4j, thread-pool vs semaphore bulkheads, isolating each partner bank
- 11.3 Rate limiting and load shedding (30 min): token bucket, leaky bucket and sliding windows, per-merchant limits, adaptive concurrency limits, shedding by priority, `429` with `Retry-After`, protecting the shedder itself
- 11.4 Graceful degradation (30 min): fallbacks (stale cache, accept-and-confirm-later), kill switches with feature flags, brownouts, static stability, hard vs soft dependencies, dependency SLOs
- 11.5 Overload and metastable failures (30 min): retry storms, thundering herds, cold caches, work amplification, metastable states and how to exit them, cell-based architecture in outline
- Lab: slow down the bank simulator and measure goodput with naive retries, then add timeouts, jittered backoff with a retry budget, a circuit breaker, a bulkhead and server-side shedding; done when goodput under three times overload stays above 80% of capacity, healthy banks keep their p99, and idempotency keys prevent every duplicate charge

#### M12 · Safe releases, chaos engineering and disaster recovery (5 sessions)

Reduces the risk of change and proves recovery works before it is needed.

- 12.1 Safe releases: deploy vs release, canaries judged on SLIs, blue-green, feature flags with OpenFeature, progressive exposure by merchant cohort, roll back first and debug later, change freezes tied to error budgets, expand-and-contract database migrations (pipeline mechanics in the DevOps course)
- 12.2 Kubernetes reliability for SREs (30 min): probes that do not cause outages, PodDisruptionBudgets, zone spread, requests and QoS, graceful shutdown, priority classes, safe node drains (depth in the Docker and Kubernetes course)
- 12.3 Chaos engineering (30 min): steady-state hypotheses, blast radius and abort conditions, Chaos Mesh experiments (Pod, network, stress, time) vs LitmusChaos, chaos in staging vs production, planning and running a game day
- 12.4 Backups, disaster recovery and third parties: RPO and RTO, the 3-2-1 rule, restore tests, PostgreSQL point-in-time recovery, DR tiers from backup-and-restore to active-active, partner banks and the UPI network as dependencies, failover between banks
- Lab: a game day on kind with the hypothesis "checkout holds its SLO when one bank-connector Pod dies and Sahyadri Bank adds 200 ms", Chaos Mesh experiments with abort conditions, then a PostgreSQL point-in-time restore drill; done when the game-day report lists findings with owners and the restore meets an RPO of 5 minutes and an RTO of 30 minutes, or explains the gap
- Review: mixed quiz on M8 to M12, due flashcards and the weakest topic

#### M13 · Incidents, postmortems and the SRE interview (8 sessions)

Practises the human side of reliability and prepares the learner to show it in interviews.

- 13.1 Incident response: detection to resolution, severity levels with clear criteria, roles (incident commander, operations lead, communications lead, scribe), the first five minutes, mitigate before finding root cause, declare early, handovers, status pages
- 13.2 Incident communication (30 min): update templates (impact, actions, next update time), cadence by severity, customer and merchant messages, executive summaries, knowing who owns legal and regulatory reporting (for example India's CERT-In directions)
- 13.3 Runbooks and healthy on-call (30 min): runbook structure (symptom, checks, actions, escalation), automating runbook steps, rotations and follow-the-sun between India and Europe, page-load limits, compensation and rest, alert reviews, signs of burnout
- 13.4 Blameless postmortems: when to write one, the template (summary, impact, timeline, contributing factors, what went well, where we were lucky, actions with owners and dates), causal analysis beyond "5 whys", avoiding blame and counterfactual language, tracking actions to closure
- 13.5 AI-assisted operations (30 min): where LLM tools help (timeline summaries, draft updates and postmortems, natural-language telemetry queries, hypothesis lists) and where they mislead (invented root causes, missing context, confident wrong commands); rules: evidence-linked claims, human approval, no secrets or customer data in prompts, testing on past incidents
- 13.6 The SRE interview loop (30 min): troubleshooting rounds (hypothesis-driven, thinking aloud), Linux internals questions, coding for automation, non-abstract large system design (NALSD), behavioural incident stories; how Google, Indian GCC and European loops differ
- 13.7 NALSD practice: design a payment-status service for 10,000 requests per second across two zones with real numbers (servers, storage, bandwidth, failure domains), then iterate for a zone loss and a tenfold read spike
- Lab: a timed, role-played SEV2 in the incident simulator (an expiring certificate combined with a retry storm) with the learner as incident commander, followed by a blameless postmortem built from the logs and traces; done when the postmortem passes the review checklist and the time to mitigate is recorded
- Lab: capstone integration: assemble the PayDhara reliability pack (SLO document, alert catalogue, dashboards, runbooks for the top 8 alerts, the resilience test, game-day and DR reports, the postmortem and an on-call handbook) and record a 10-minute reliability review
- Checkpoint: final mixed test, a 60-minute mock SRE interview (troubleshooting, NALSD and behavioural) scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Tool | Guidance (current stable at build time; values as of 23 December 2026) |
|---|---|
| Metrics | Prometheus 3.17 (3.13 LTS is supported until 31 July 2027), Alertmanager 0.35, node_exporter 1.13, blackbox_exporter 0.30, postgres_exporter, Sloth or Pyrra |
| Dashboards, logs, traces, profiles | Grafana 13.x, Loki 3.6 (4.0 in release candidate), Grafana Alloy 1.23, Tempo 3.x, Pyroscope 2.5; Jaeger v2 and OpenSearch 3.x as alternatives |
| OpenTelemetry | Collector contrib 0.167, Java agent 2.34 (3.0 in preview), Java SDK 1.69, semantic conventions 1.46 |
| Load and chaos | k6 2.x, Gatling 3.17 (Java DSL), Toxiproxy or `tc netem`, Chaos Mesh 2.8 on kind (LitmusChaos 3.x as the alternative) |
| Host and JVM diagnostics | sysstat, `perf`, bcc and bpftrace, `tcpdump`, Wireshark on Windows, `jcmd`, JDK Mission Control, async-profiler 4.6, Eclipse MAT |
| Workloads | PayDhara services on Java 25 and Spring Boot 4.2, a Python fraud scorer, a bank simulator with fault controls, PostgreSQL, Kafka (KRaft), Valkey |

Set-up (Windows 11 first): WSL 2 with Ubuntu 26.04 LTS, systemd on, a `.wslconfig` memory cap of 8 GB, Docker Engine and the Compose plugin inside WSL, and code under `~/paydhara`. Compose profiles keep memory in check: `core` (services, PostgreSQL, Kafka, Prometheus, Grafana), `logs`, `traces`, `profiles` and `load`. M8's eBPF tools need kernel support; check it in WSL 2 and fall back to a Multipass Ubuntu VM. M12 uses a single-node kind cluster. macOS: Homebrew, Colima or Docker Desktop, arm64 images, and a Linux VM for M8. Linux: native packages. Show OS tabs only where commands differ.

Cost guardrails: nothing runs in the cloud, so the costs are RAM, disk and battery. Publish each profile's measured memory, cap Prometheus and Loki retention at 7 days, end each lab with `docker compose down -v` or `kind delete cluster`, and check `docker system df` weekly. Load tests target only local services; the bank simulator stands in for partners. Grafana Cloud and other free tiers are optional and never required.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `compose.yaml` (or kind manifests), `verify.sh`, `verify.ps1` (wrapping WSL), `expected-output.txt`, `break.sh` for planted faults and a sealed `answers.md`; shared assets in `labs/paydhara/` (service sources and prebuilt images) and `labs/infra/` (pinned versions and checksummed installers). Alert and recording rules ship with `promtool` test files; verify scripts end with PASS or FAIL.

In-browser execution: the PromQL and LogQL playgrounds evaluate documented subsets in JavaScript over embedded series and log lines recorded from the lab stack, and both are labelled as subsets. The SLO, histogram, queueing and retry simulators run their models in the page. Everything else is a recorded real output labelled "Recorded from a real run", with copyable commands for the real tool.

### A8. Interactive widgets for this course

1. SLO and burn-rate simulator: enter an SLO, window and traffic to see the error budget in minutes and requests, then generate multi-window, multi-burn-rate rules. Replay incident shapes (sudden outage, slow leak, flapping) and see when each alert fires, its detection and reset time, and missed or false pages. Real arithmetic; simulated traffic.
2. PromQL playground: a JavaScript evaluator for a documented subset (matchers, range vectors, `rate`, `irate`, `increase`, aggregations with `by` and `without`, `topk`, binary operators with `on` and `group_left`, `bool`, `histogram_quantile` on classic buckets, `*_over_time`, `predict_linear`, `absent`, `offset`) over embedded series. Every exercise answer was computed by real Prometheus at build time and is compared on submit.
3. Latency histogram and percentile visualiser: generate unimodal, bimodal and long-tail distributions; compare mean, median, p95, p99 and p99.9; move bucket boundaries to see `histogram_quantile` error; show why averaged percentiles are wrong and how fan-out raises the chance of a slow response. Real maths on simulated data.
4. Queueing simulator: a discrete-event model of a pool with arrival rate, service-time distribution, workers, queue limit and timeout. It plots utilisation against latency, checks Little's law live and shows the effect of load shedding. The model is documented; the learner predicts the knee first.
5. Retry-storm simulator: client, service and bank chain with adjustable latency and errors, and toggles for retries, backoff (none, exponential, full jitter), retry budgets, timeouts, a circuit breaker and shedding. Charts show offered load, goodput, amplification and breaker state, including a metastable failure that persists after the trigger. Cross-checked against the M11 lab measurements.
6. Incident-simulation game: six timed scenarios built from recorded telemetry, unfolding minute by minute. The learner acts as incident commander: declare, assign roles, choose mitigations and send updates. Scored on time to mitigate, update cadence and harmful actions, with a debrief that seeds the postmortem.
7. Trace waterfall explorer: recorded OTLP traces from the lab rendered as waterfalls; find the critical path, the slow span, the error and the broken propagation gap, and inspect attributes. A sampling panel applies head and tail policies to 1,000 recorded traces and shows which ones are kept.
8. Log-query exercises: a LogQL-subset evaluator (stream selectors, line filters, `json` parser, label filters, `count_over_time` and `rate` by label) over embedded log lines, with answers computed by real Loki at build time.
9. Thread-dump analyser: paste or load a recorded dump; real parsing in the page groups threads by state and stack, detects deadlock cycles and pool exhaustion, and links to the M9 lesson. Warns never to paste dumps containing customer data.
10. Linux checklist trainer: recorded `vmstat`, `mpstat`, `iostat`, `sar` and `free` outputs from planted problems; the learner names the bottleneck and selects the evidence line, then sees the model reasoning.

All animated widgets support play, pause, step, reset and speed, work by keyboard, honour reduced motion and explain every step in text.

### A9. Portfolio projects

All four belong to PayDhara, so together they read as one reliability programme. Each repository has a README with the problem, an architecture diagram, run steps, decisions, measured results, limitations and next steps.

#### P1 · SLOs and alerting for checkout (M1–M5)

- Problem and features: PayDhara's on-call team gets 40 pages a week, most not actionable, while merchants still find outages first. Deliver SLO documents, SLI recording rules, multi-window burn-rate alerts with `promtool` tests, Alertmanager routing with inhibition, and RED and USE dashboards provisioned as code. Stack: Prometheus 3, Alertmanager, Grafana, Sloth, Micrometer.
- Acceptance: alert tests cover at least 6 incident shapes; a replayed outage pages once within 5 minutes; a replayed normal week pages zero times; dashboards load from Git. Stretch: an SLO report generated each week; OpenSLO documents.
- Publish: README with the SLO document, an alert catalogue (alert, meaning, runbook), dashboard screenshots and the before-and-after page count.
- Resume bullets: "Defined SLOs and multi-window burn-rate alerts for a payment API, cutting simulated weekly pages from [X] to [Y] while detecting outages within [Z] minutes." "Built tested alerting rules and dashboards as code for [N] services."

#### P2 · Full-stack observability (M6–M7)

- Problem and features: one slow payment takes an hour to explain. Deliver OpenTelemetry traces across four services and Kafka, tail sampling, span metrics, JSON logs with trace IDs in Loki, profiles in Pyroscope and exemplars that link them all. Stack: OpenTelemetry Java agent and Collector, Tempo, Loki, Alloy, Pyroscope, Grafana.
- Acceptance: a timed investigation from alert to root-cause span, log line and flame graph in under 3 minutes; trace completeness above 99% on sampled traces; a telemetry cost estimate (series, GB per day) under the stated budget. Stretch: OBI zero-code instrumentation compared with the Java agent.
- Publish: README with the pipeline diagram, sampling policy, a recorded investigation and the cost table.
- Resume bullets: "Instrumented [N] Java services with OpenTelemetry and tail sampling, cutting time to locate a slow dependency from [X] to [Y] minutes." "Kept telemetry under [Z] GB a day with sampling and cardinality budgets."

#### P3 · Performance and capacity report (M8–M10)

- Problem and features: PayDhara expects three times its usual traffic for the Diwali sale. Deliver an open-model k6 test suite, a soak test, two diagnosed performance bugs (one JVM, one host or network) with fixes, and a capacity plan backed by measurements and Little's law.
- Acceptance: predicted knee within 15% of a confirming run; p99 before and after each fix recorded on stated hardware; a capacity plan with headroom, cost and risks; every claim linked to a chart. Stretch: performance regression checks in CI.
- Publish: README with the test design, charts, root-cause write-ups and the capacity plan.
- Resume bullets: "Load-tested a payment API to its saturation point at [X] requests per second and wrote a capacity plan for a [N]x peak." "Found and fixed [a GC or pool issue], cutting p99 latency from [A] ms to [B] ms."

#### P4 · Capstone: PayDhara reliability programme (M11–M13)

- Problem and features: prove the platform survives the failures that hurt payment companies: resilience fixes tested under overload, a chaos game day, a disaster-recovery drill, an incident run as commander, a blameless postmortem, runbooks and an on-call handbook, presented as a reliability review.
- Acceptance: goodput above 80% of capacity at three times overload with zero duplicate charges; RPO and RTO targets met or the gap explained; the postmortem passes the checklist; every runbook tested once; a 10-minute review that includes a NALSD-style capacity argument. Stretch: a second region simulated with two kind clusters.
- Publish: README linking every artefact, the resilience charts, game-day and DR reports, the postmortem and a 3-minute demo video.
- Resume bullets: "Added timeouts, jittered retries with budgets, circuit breakers and load shedding that kept goodput at [X]% under [N]x overload." "Ran game days and DR drills that met an RPO of [A] minutes and an RTO of [B] minutes."

### A10. Interview preparation

Question bank: at least 180 original questions, each with a model answer, why it works, two follow-ups, difficulty, type (concept, scenario, query, calculation, design, behavioural) and "how often asked" from recent reports.

| Category | Count |
|---|---|
| SRE principles, SLOs and error budgets | 20 |
| Prometheus and PromQL | 22 |
| Alerting and dashboards | 12 |
| Logging | 10 |
| Tracing and OpenTelemetry | 16 |
| Linux internals and performance | 22 |
| JVM troubleshooting | 12 |
| Networking | 16 |
| Load testing and capacity | 10 |
| Resilience patterns | 12 |
| Incidents, on-call and postmortems | 12 |
| Releases, chaos and disaster recovery | 8 |
| Behavioural and project stories | 8 |

#### Must-include questions

1. What is the difference between an SLI, an SLO and an SLA? Give one of each for a payments API.
2. How do you choose an SLO target, and why not 100%?
3. What is an error budget, and what should happen when it runs out?
4. Explain burn rate and multi-window, multi-burn-rate alerting.
5. Why alert on symptoms rather than causes?
6. What is toil, and how do you decide what to automate?
7. What is the difference between monitoring and observability?
8. The golden signals, USE and RED: when do you use each?
9. Counter, gauge, histogram and summary: how do they differ?
10. `rate` vs `irate` vs `increase`, and why rate before sum?
11. How do you compute p99 latency in Prometheus, and why can you not average percentiles?
12. What causes high cardinality, and how do you control it?
13. How do Alertmanager grouping, inhibition and silences work?
14. How do you design a dashboard that someone can use at 3 a.m.?
15. What belongs in a structured log line, and what must never be logged?
16. Loki vs Elasticsearch or OpenSearch: what are the trade-offs?
17. How does trace context propagate across HTTP and Kafka?
18. Head vs tail sampling: what are the trade-offs?
19. What does the OpenTelemetry Collector do, and when do you run an agent and a gateway?
20. Walk through the 60-second Linux performance checklist.
21. What does load average mean on Linux?
22. A host is slow but CPU use is 30%. What do you check?
23. How do you diagnose a Java memory leak in production?
24. How do you read a thread dump and spot a deadlock or pool exhaustion?
25. A container is OOMKilled but the Java heap looks fine. Why?
26. What happens in a TCP handshake, and what do retransmits tell you?
27. What do 502, 503 and 504 mean behind a load balancer?
28. How do you debug a TLS handshake failure?
29. What is Little's law, and why does latency rise sharply at high utilisation?
30. Open vs closed load models: what is coordinated omission?
31. How can retries cause an outage, and how do you make them safe?
32. Circuit breaker, bulkhead, rate limiter and load shedding: what does each protect?
33. Walk me through how you run an incident as incident commander.
34. What makes a postmortem blameless, and what does a good one contain?
35. RPO vs RTO: how do you test disaster recovery?
36. How would you plan and run a game day?
37. Where would you use AI tools during an incident, and where not?
38. Estimate servers, storage and bandwidth for a payment-status service at 10,000 requests per second across two zones.
39. Tell me about an incident you handled and what changed afterwards.

Scenario and troubleshooting drills (timed, 10 minutes, root cause revealed afterwards): users report 500 ms spikes but dashboards are green (averages hide the tail); a burn-rate page with no errors in the logs (a dependency timeout counted as success upstream); p99 doubles after a deploy (a new synchronous call); disk full at 03:00 (a deleted-but-open log); checkout errors only for one bank (a breaker stuck open); intermittent TLS failures (an expiring intermediate); a Kafka consumer lag climb (a poison message and retries); Prometheus memory doubling (a new label with user IDs); traces broken at the queue (headers not propagated); latency rising at 75% CPU (queueing, not code).

Design and calculation exercises: SLOs and alerts for a new merchant-payout service; an observability pipeline for 50 services within a fixed budget; a capacity estimate for the IPL-final evening; a NALSD round (13.7) with a written estimate; and a postmortem review of a supplied draft full of blame language.

| Mock format | Length | Structure |
|---|---|---|
| Screening | 30 min | SRE concepts, SLO maths, one PromQL question |
| Live troubleshooting | 45 min | Two drills in the simulator, thinking aloud |
| NALSD | 60 min | Requirements, estimates, failure domains, iteration |
| Behavioural | 30 min | Four STAR stories: incident, ownership, conflict, learning |

Rubric, 1 to 4 on each: correctness, method (hypotheses tested with evidence), quantitative reasoning, trade-offs and production awareness, and communication under pressure, with written examples of a 2 and a 4. A mean of 3 or more across the troubleshooting and NALSD mocks suggests readiness for SRE interviews.

Certifications (optional, paid, not required for these roles): both exams are online, proctored and multiple-choice, 90 minutes, US$250, with one retake, 12 months to sit and 2-year validity.

| Exam | Domains and weights (current exam guide) |
|---|---|
| Prometheus Certified Associate (PCA) | PromQL 28%; Prometheus Fundamentals 20%; Observability Concepts 18%; Alerting and Dashboarding 18%; Instrumentation and Exporters 16% |
| OpenTelemetry Certified Associate (OTCA) | The OpenTelemetry API and SDK 46%; The OpenTelemetry Collector 26%; Fundamentals of Observability 18%; Maintaining and Debugging Observability Pipelines 10% |

Provide 60 original practice questions per exam, clearly labelled "Practice, not real exam questions", mapped to domains, and advise booking after two practice scores of 80% or more. Buy only from the Linux Foundation.

### A11. Running scenario, look and extras

Scenario: PayDhara, a fictional payment gateway from Hyderabad (HITEC City) with an operations team in Pune (Kharadi) and a small office in Amsterdam, processing UPI and card payments for about 40,000 small merchants. Services: `checkout-api` and `bank-connector` (Spring Boot), `ledger-worker` (a Kafka consumer), `fraud-score` (Python), `merchant-dashboard` (web) and `bank-sim`, which plays two fictional partner banks, Deccan Bank and Sahyadri Bank. Consistent data: payment IDs like `PD-HYD-2027-0001234`, merchants like `MER-PNQ-00042` (a tiffin service in Kothrud), amounts in rupees, the checkout SLO of 99.9% availability and 99% of requests under 800 ms over 28 days. People: Lakshmi (SRE lead), Farhan (Java developer), Ritu (on call) and Joseph (head of engineering). Peaks: salary day, the Diwali sale and the IPL final. The story escalates: noisy pages (M2, M5), a cardinality bill (M3), green dashboards during a real outage (M4), a broken trace (M7), a GC-pause incident (M9), the Diwali forecast (M10), a retry storm against Deccan Bank (M11), a failed restore (M12) and an expired certificate on salary day (M13). All names, data and incidents are invented; never describe a real company's internals.

Look: accent `#b91c1c` (red) with a soft tint such as `#fef2f2`, and a lighter tuned red for the dark theme so text and buttons pass contrast checks. Because red also suggests failure, status must never rely on the accent: health states use icons, text labels and a separate, documented status palette. Motif: a heartbeat line for headers and progress, and a fuel gauge for error budgets. Diagrams use rounded service boxes, solid arrows for calls, dashed arrows for asynchronous events, tubes for queues, gauges for SLOs and bars for trace spans.

Cheat sheets: the nines and burn-rate tables; SLO document template; PromQL; recording-rule naming; Alertmanager configuration; LogQL; TraceQL basics; Collector pipelines and OpenTelemetry environment variables; the 60-second checklist and eBPF tools; `jcmd`, GC log flags and MAT; DNS, TCP, TLS and HTTP commands; k6 executors; queueing formulas; Resilience4j settings; incident roles and update template; postmortem template; DR tiers. Glossary: at least 140 terms, each with the module where it is taught, with US spellings as search aliases.

Extra pages: a version matrix with check dates; "What changed in 2025 and 2026" (Prometheus 3 and its LTS, stable native histograms, Promtail's end of life, Grafana Agent and Grafana OnCall OSS archived, Jaeger v1's end of life, stable declarative configuration, the profiles alpha, OBI 1.0, k6 2.0, the Loki 4.0 candidate, Tempo 3, the SRE book's second edition); a printable incident-commander card; three worked postmortems of fictional incidents; a reading list that marks free and paid books.

### A12. Verify at build time

1. Prometheus latest (3.17 at the time of writing) and LTS (3.13, supported to 31 July 2027), native-histogram settings, UTF-8 name defaults, and any announced Prometheus 4.0 changes.
2. Alertmanager version and configuration changes, and promtool rule-testing syntax.
3. Grafana 13.x features used (dashboards as code, alerting), the Loki release line (3.6 stable, 4.0 in release candidate) and its breaking changes, and Tempo, Pyroscope and Alloy versions.
4. End-of-life and archived tools: Promtail (2 March 2026), Grafana Agent, Grafana OnCall OSS (archived 24 March 2026) and Jaeger v1 (31 December 2025); confirm replacements.
5. OpenTelemetry: Collector version and component stability, the Java agent line (2.34 now, 3.0 in preview), declarative configuration status, the profiles signal status, OBI's version, and semantic-conventions stability with the `OTEL_SEMCONV_STABILITY_OPT_IN` values.
6. k6 2.x breaking changes (2.0 on 11 May 2026) and whether 1.x is still maintained; Gatling's version and which features are free.
7. Chaos Mesh and LitmusChaos versions, CNCF status and supported Kubernetes versions.
8. PCA and OTCA prices, format, domains and weights.
9. Google SRE books: the free online editions, the second edition (announced 13 October 2026, sold through Google Books and O'Reilly) and any free chapters.
10. eBPF and `perf` support in the current WSL 2 kernel, and the VM fallback steps.
11. OpenSearch 3.x and Elasticsearch 9.x versions and licence terms.
12. India's incident-reporting rules mentioned in 13.2 (CERT-In directions and RBI expectations for payment operators): current text, shown as awareness rather than legal advice.
13. Sloth, Pyrra and OpenSLO versions and the burn-rate defaults they generate.
14. async-profiler, JDK Mission Control and Eclipse MAT versions that support JDK 25.

### A13. Course-specific acceptance checks

- [ ] The PromQL and LogQL playground answers match real Prometheus 3 and Loki results for every exercise (recordings under `research/recordings/`), and each widget lists its supported grammar and is labelled as a subset.
- [ ] Every recording rule and alert in lessons and labs passes `promtool check rules` and `promtool test rules` with the supplied test files.
- [ ] The SLO calculator reproduces the standard burn-rate table for a 99.9% SLO over 30 days (14.4x, 6x and 1x), and the queueing simulator agrees with Little's law within 2% on steady-state runs.
- [ ] Every lab's `verify.sh` passes from a clean clone on Windows 11 with WSL 2 and on macOS or Linux, and the `core` profile's measured memory stays under 6 GB.
- [ ] Java examples use Java 25 and Spring Boot 4.2 with the OpenTelemetry agent version in the version matrix; Promtail, Grafana Agent and Jaeger v1 appear only in boxes labelled "Legacy".
- [ ] The incident simulator offers six scenarios, each ending in a debrief that exports a postmortem draft.
- [ ] The interview bank meets the A10 category counts and includes all 39 must-include questions, each with a model answer and two follow-ups.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `sre-observability-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `sre-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `sre-observability-course` with no shared history (`git switch --orphan sre-observability-course`), as the other guides in that repository do. Put `sre-observability-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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
