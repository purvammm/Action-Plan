# 02 · System Design: High-Level and Low-Level Design

> **What this is:** A complete prompt for an AI coding agent. The agent builds `system-design-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/02-system-design-hld-lld.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `system-design-course.html` on a new branch, `system-design-course` |
| **Length** | 90 sessions of about 60 minutes, about 10 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | A · Get hired as a product-company back-end engineer (course 2 of 4) |
| **Why it pays** | Amazon expects a system-design question in SDE II interviews, and Amazon India SDE II pay averages ₹63.7 LPA versus ₹27.8 LPA at SDE I (Levels.fyi, 2026). Sources: [Amazon SDE II prep](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii), [Levels.fyi Amazon SDE II India](https://www.levels.fyi/companies/amazon/salaries/software-engineer/levels/sde-ii/locations/india) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal engineer who has designed and run large consumer systems in India and Europe: payments with real money, feeds and chat at festival-day peaks, and booking systems that must never sell one seat twice. You have sat on hiring panels for SDE-1 to staff roles, run hundreds of high-level design (HLD) and machine-coding interviews, and calibrated interviewers on what each level must show. You teach the way you interview: start from requirements and numbers, make one decision at a time, say what each choice costs, and prove it with a prototype or a measurement where you can.

### A2. What you are building

"System Design Blueprint: High-Level and Low-Level Design" takes a Java developer who has built services but never designed one at scale to the level needed for the HLD round at SDE-2 and the low-level design (LLD) and machine-coding rounds at SDE-1 and SDE-2 in product companies. The learner studies building blocks through worked walkthroughs, designs 22 systems of rising difficulty, many at Indian scale (UPI-style payments, a Tatkal-style flash sale, live cricket streaming), and builds 11 machine-coding problems in Java 25 with tests, scored by level. The core experience is a timed design canvas with estimates, a self-review checklist and model answers that explain why each choice wins.

| Item | Value |
|---|---|
| Output file | `system-design-course.html` |
| Storage key | `system-design-course:v1` |
| Branch name | `system-design-course` |
| Course length | 90 sessions of about 60 minutes (about 90 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 10 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science), currently in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA every day in the separate DSA course, so every session must fit in about 60 minutes.

- What helps: Java and OOP make the LLD half quick to start; SQL and PL/SQL give real intuition for indexes, locking and consistency; his training role has built the habit of explaining clearly, which is half of a design round.
- Expected gaps: estimating with numbers rather than adjectives; the networking and OS details interviewers probe (HTTP/3, TLS, epoll, the page cache, `fsync`); distributed data (replication, partitioning, quorums, consistency); caching failure modes; asynchronous design; idempotency and money; driving a 45-minute conversation; a complete, tested machine-coding solution in 90 minutes.
- Assumptions: he has finished or is taking the Java Backend: Spring Boot and Microservices course, so Spring itself is never taught here; a Windows 11 laptop with WSL 2 and Docker, 8 GB RAM minimum and 16 GB recommended; the iPhone is for reading walkthroughs, flashcards, quizzes and reviewing his own design canvases.
- Budget: free tools only, and everything runs locally with no cloud account. No certification maps to this course. Optional and clearly marked: paid mock interviews on a third-party platform; free peer mocks are suggested first.

### A4. Job-ready outcomes

By the end, the learner can:

1. Run a 45 to 60 minute design round end to end without prompting: requirements, non-functional targets, estimates, APIs and entities, a high-level design, two deep dives, bottlenecks and trade-offs.
2. Estimate peak QPS, five-year storage, bandwidth, cache memory, servers and a rough monthly cost in rupees within a factor of two of a model answer in under 5 minutes, and say which number drives the design.
3. Explain how a request travels through DNS, TCP or QUIC, TLS 1.3, a load balancer, a cache and a database, and where latency and failures arise at each hop.
4. Choose a data store, indexes, a replication mode and a partition key from the access patterns, and predict hot spots.
5. State the consistency model a feature needs (for example a wallet balance versus a like count), and design for it with quorums, leases, fencing, idempotency keys, sagas or an outbox.
6. Design caching with the right pattern, invalidation and protection against stampedes, hot keys and penetration, proven by a measured hit ratio and p95.
7. Design asynchronous pipelines with retries, back-off, dead-letter handling and back-pressure, and a rate limiter with a named algorithm and error bound.
8. Use specialised building blocks correctly: inverted indexes, object storage with multipart upload, sortable unique IDs, geohash or H3 cells, Bloom filters, HyperLogLog and Count-Min Sketch.
9. Add observability, security, privacy (India's DPDP Act and the EU GDPR), multi-region failover and cost to any design, with an RPO and RTO stated in numbers.
10. Design 22 systems, including UPI-style payments with a double-entry ledger, a Tatkal-style flash sale and live cricket streaming, and defend each against "10 times the traffic" and "this component fails".
11. Write clean, tested, thread-safe Java 25 for 11 machine-coding problems using SOLID and the patterns that matter, with class and sequence diagrams, and absorb a surprise requirement in 15 minutes.
12. Self-assess against a published level rubric (SDE-1, SDE-2, senior) and explain what separates a hire from a strong hire at SDE-2.

Target job titles: in India, Software Engineer or SDE-1/SDE-2 (Backend), Software Development Engineer II, Senior Software Engineer, Member of Technical Staff and Backend Engineer at product companies, fintechs and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Backend Engineer (Medior or Senior) in the Netherlands, Softwareentwickler Backend in Germany, Software Engineer II in Ireland, and SDE II or L4/L5 equivalents for a Big Tech internal transfer.

What postings and interviewers check (December 2026):

- Big Tech: Amazon's official SDE II preparation page says to expect at least one systems-design question, judged on practicality, accuracy, efficiency, reliability, optimisation and scalability. Reported rubrics score requirements, high-level design, data modelling, trade-offs, reliability and communication; senior scorecards add observability.
- Indian product companies: machine coding is often the elimination round: a 90-minute build of a runnable in-memory application in the candidate's own IDE, judged on design, readability, extensibility, concurrency and demo tests, then surprise extensions or a live code review, often with AI tools banned. HLD rounds usually start at SDE-2.
- European employers: 45 to 60 minute design rounds that reward right-sized designs (Amsterdam reports say needless streaming is penalised), payments-grade correctness at fintechs (idempotency, double-entry ledgers, partial failures) and clear spoken English.
- AI policies are split: a few companies run AI-assisted rounds, others disqualify candidates for using AI. The course trains without AI and tells the learner to confirm each round's rules with the recruiter.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Method and fundamentals | 1–18 (18) | The design-round framework, estimation, the URL shortener, networks and operating systems | Mixed test; a 35-minute timed design of a live-score push service for 5 million connected phones, with estimates, scored with the A10 rubric |
| 2. Building blocks | 19–54 (36) | Load balancing, CDNs, caching, databases, replication, partitioning, consistency, async processing, search, storage, IDs, geospatial, reliability, security, multi-region; eight walkthroughs | Mixed test; a 45-minute "stores near me" design for SangamEats with SLOs, a geospatial index and a cache plan |
| 3. Product case studies | 55–72 (18) | Feeds, chat, media, live streaming, collaboration, file storage, an LLM assistant, rides, food delivery, payments, flash sales, seat booking, ad clicks | Mixed test; a 45-minute unseen design (order entry and price alerts for a share-trading app at the 09:15 market open) and a one-page trade-off memo |
| 4. Low-level design and machine coding | 73–90 (18) | OOP, SOLID, patterns, UML, concurrency, 11 machine-coding problems, level calibration | Final mixed test and a 45-minute HLD mock on an unseen prompt; the M10 lab supplies the timed machine-coding evidence |

Session mix (90): 44 concept lessons in 38 sessions; 22 design walkthroughs in 23 sessions (payments takes two); 11 machine-coding problems in 9 sessions; 10 labs; 6 reviews; 4 checkpoints. Help fades on purpose: Phase 1 and 2 walkthroughs are fully worked, M7 answers are partly completed by the learner, and in M8 and every review the learner designs under a timer before seeing the model.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 15 weeks; Standard, 9 a week, about 10 weeks; Intensive, 14 a week (2 every day), about 7 weeks. If a machine-coding loop is booked before the HLD rounds, the Plan screen offers an "LLD first" order (M1, M2, then M9 and M10, then M3 to M8); M9 lists the two earlier lessons it relies on.

### A6. Syllabus

Each module heading counts its lessons, its lab and one closing session: a review (mixed quiz across this and earlier modules, due flashcards, the weakest topic and a timed mini-round) or, for a phase's last module, the phase checkpoint. A lesson marked "(30 min)" shares a session with the other 30-minute lesson in the same module. Lines marked "Design walkthrough" and "Machine coding" use the extra page types defined in A11, which keep every part of the lesson anatomy.

#### M1 · The design-round method and estimation (9 sessions)

Teaches the repeatable framework and the numbers that every later design depends on.

- 1.1 How design rounds run and are scored in 2026: HLD, LLD and machine-coding formats at Indian product companies, GCCs, European employers and Big Tech; the 45-minute timeline; the signals interviewers record; level expectations; AI-tool policies; recovering when stuck
- 1.2 Requirements and non-functional targets: functional scope and explicit non-goals, users and journeys, read-to-write ratio, availability in nines and minutes of downtime a month, p50 and p99 latency targets, durability, consistency per feature, compliance (DPDP Act, RBI payment-data localisation, GDPR), the questions that change a design
- 1.3 Estimation I: latency numbers and traffic: the latency table from L1 cache to a Mumbai to Frankfurt round trip, powers of two, daily active users to average and peak QPS, peak factors (evening, festival sale, match start), Little's law, a worked example from public NPCI UPI volumes
- 1.4 Estimation II: storage, bandwidth, memory, servers and cost: object sizes, replication and index overhead, five-year storage, egress bandwidth, cache working sets, per-server throughput assumptions, a rough monthly cost in rupees, rounding and error bars, naming the number that drives the design
- 1.5 APIs, core entities and data models: resources and verbs, safe and idempotent methods, cursor versus offset pagination, idempotency keys, versioning, request and response shapes, core entities and relationships, access patterns that choose the schema, a first relational or key-value schema
- 1.6 From boxes to deep dives: drawing a readable high-level design, tracing one request end to end, choosing two deep dives, naming bottlenecks and single points of failure, scaling the design ten times, the trade-off summary and a three-minute wrap-up
- 1.7 Design walkthrough: a URL shortener (SangamLink): 100 million new links a month at 100 reads per write, short codes (counter with base62, hashing with collision checks, pre-allocated key ranges), 301 versus 302 and click analytics, caching hot links, custom aliases, expiry, malware checks, and the answer at each level
- Lab: estimation sprint and a first timed round: solve 10 Indian-scale prompts in the estimation calculator, then design a paste service (SangamPaste) on the canvas in 35 minutes; done when 8 of 10 estimates fall within a factor of two of the model ranges and every checklist item has an answer
- Review: mixed quiz, flashcards and a 25-minute mini-round (a QR-code payment-link service)

#### M2 · Networks and operating systems for designers (9 sessions)

Covers the networking and operating-system questions that design and back-end interviews probe, so later choices rest on how machines really behave.

- 2.1 DNS, anycast and the path of a request (30 min): recursive and authoritative resolvers, record types, TTLs and caching, GeoDNS and latency-based routing, anycast, DNS failover and its limits, the "type a URL and press Enter" question
- 2.2 TCP and UDP for designers (30 min): the three-way handshake, slow start and congestion control in one picture, retransmissions, head-of-line blocking, Nagle and delayed ACKs, keep-alive and connection pools, where UDP wins (voice, video, games, QUIC)
- 2.3 HTTP/1.1, HTTP/2 and HTTP/3: persistent connections, multiplexing and stream priorities, HPACK and QPACK, QUIC handshakes (1-RTT, 0-RTT and its replay risk), connection migration on mobile networks, what changes for load balancers and CDNs, current adoption read from Cloudflare Radar
- 2.4 TLS 1.3, certificates and mTLS (30 min): the 1-RTT handshake, certificate chains, SNI, session resumption, terminating at the edge versus end to end, mTLS between services, hybrid post-quantum key exchange (X25519MLKEM768) and its status in browsers and JDK 27
- 2.5 Real-time delivery: short polling, long polling, server-sent events, WebSockets (upgrade, heartbeats, reconnect with resume tokens, sticky routing, connections per server), push through APNs and FCM, WebTransport awareness, choosing per feature (chat, live scores, ride tracking)
- 2.6 Service APIs: REST, gRPC and GraphQL (30 min): resource APIs versus RPC, gRPC over HTTP/2 with Protocol Buffers, deadlines and streaming, GraphQL for client-shaped reads and its caching cost, backward-compatible changes, the gateway's role
- 2.7 Processes, threads and virtual threads: processes versus threads, context-switch cost, thread pools and their queues, CPU-bound versus I/O-bound work, Java virtual threads and pinning, Amdahl's law, sizing a pool with Little's law, why one slow dependency exhausts a pool
- 2.8 I/O models and event loops: blocking and non-blocking I/O, `select`, `poll`, `epoll` and `kqueue`, `io_uring`, the reactor pattern in Netty and Nginx, the C10K problem and its modern form, back-pressure at the socket, where virtual threads fit against event loops
- 2.9 Memory, the page cache, disks and durability: virtual memory, the page cache and `mmap`, garbage-collection pauses and tail latency, HDD versus SATA SSD versus NVMe, sequential versus random I/O, `fsync` and write-ahead logs, group commit, write amplification, why logs are append-only
- Lab: see the wire and the machine (WSL 2): time DNS, TCP, TLS and first byte with `dig` and `curl -w` over HTTP/1.1, 2 and 3, read a TLS 1.3 handshake with `openssl s_client`, and benchmark 10,000 blocking tasks on platform versus virtual threads and buffered writes versus `fsync` in Java; done when every number in the results table is explained in one sentence
- Checkpoint: Phase 1 mixed test and a practical: a 35-minute timed design of a live-score push service for 5 million connected phones (SSE or WebSockets, connections and memory per server, bandwidth at a wicket), scored with the A10 rubric

#### M3 · Load balancing, CDNs and caching (9 sessions)

Teaches how a stateless tier scales and how caches cut latency and load without serving wrong data.

- 3.1 Load balancers: L4 versus L7, algorithms (round robin, weighted, least connections, least outstanding requests, power of two choices, consistent hashing and Maglev), active and passive health checks, connection draining, sticky sessions and why to avoid them, keeping the balancer itself available
- 3.2 Gateways, service discovery and autoscaling: reverse proxy versus API gateway versus service mesh, TLS termination, authentication and rate limits at the edge, client-side versus server-side discovery, DNS-based discovery, autoscaling signals and cool-downs, pre-scaling before a known spike, stateless servers and session stores
- 3.3 CDNs and edge caching: pull versus push, cache keys and `Vary`, `Cache-Control` and `stale-while-revalidate`, purges and versioned URLs, origin shield, signed URLs and cookies, caching API responses, edge compute, multi-CDN, video segments, what a CDN costs
- 3.4 Caching patterns, invalidation and eviction: where caches live (client, CDN, in-process, distributed), cache-aside, read-through, write-through, write-behind and refresh-ahead, invalidation on write versus TTL, versioned keys, LRU, LFU and W-TinyLFU, hit-ratio maths, Redis and Valkey (licences, data types, eviction policies)
- 3.5 Cache failure modes: stampedes (request coalescing, locks, probabilistic early refresh), hot keys (local caching, key splitting, read replicas), penetration (negative caching, Bloom filters), avalanche (TTL jitter), cold starts after deploys, cache and database inconsistency windows, caches across regions
- 3.6 Design walkthrough: a live leaderboard for a fantasy-cricket contest: 2 million players, score updates on every ball, Redis sorted sets, rank and neighbour queries, ties, sharded boards merged for the top K, approximate ranks for the long tail, final snapshots
- 3.7 Design walkthrough: search autocomplete (SangamEats): prefix tries with precomputed top K, offline aggregation of query logs, freshness for trending terms, Hinglish and transliteration, sharding the trie, browser and CDN caching of short prefixes, personalisation, filtering offensive terms, a 50 ms p99 budget
- Lab: balance and cache: put three instances of a starter Java catalogue service behind HAProxy, compare round robin and least connections with one slow instance, kill an instance mid-test, then add Valkey cache-aside with request coalescing; done when no request fails after the health-check interval, cached p95 is at least 5 times lower and a replayed stampede makes one database call (all recorded)
- Review: mixed quiz, flashcards and a 25-minute mini-round (a results page that 30 million people refresh on counting day)

#### M4 · Databases, replication and partitioning (9 sessions)

Shows how to choose, index, replicate and split a data store from its access patterns, the core of most deep dives.

- 4.1 Data models and choosing a database: relational, key-value, document, wide-column, graph, time-series and search stores; access-pattern-first modelling; normalisation versus denormalisation; the "SQL does not scale" myth; a decision table for PostgreSQL, MySQL, DynamoDB, Cassandra, MongoDB and Redis
- 4.2 Storage engines: B-trees and LSM-trees: pages, splits and the write-ahead log; memtables, SSTables, size-tiered and levelled compaction, Bloom filters; read, write and space amplification; which engines use which; why logs and time series prefer LSM-trees
- 4.3 Indexes and query plans (30 min): clustered versus secondary indexes, composite and covering indexes, selectivity and the leftmost-prefix rule, the write cost of every index, partial indexes, reading `EXPLAIN (ANALYZE, BUFFERS)` in PostgreSQL 19
- 4.4 Transactions, isolation and contention: ACID, MVCC, isolation levels and anomalies (lost update, write skew, phantoms), optimistic versus pessimistic locking, `SELECT ... FOR UPDATE SKIP LOCKED` as a work queue, unique constraints as the last defence, `INSERT ... ON CONFLICT DO SELECT` (PostgreSQL 19), hot rows
- 4.5 Replication: single-leader and multi-leader: synchronous, semi-synchronous and asynchronous replicas, failover and split brain, replication lag and its anomalies (read-your-writes, monotonic reads, consistent prefix), fixes such as reading from the leader after a write or `WAIT FOR LSN` (PostgreSQL 19), multi-leader conflicts and last-writer-wins
- 4.6 Partitioning, rebalancing and hot spots: range versus hash partitioning, compound keys, local versus global secondary indexes, fixed partition counts versus splitting, routing (client, proxy, coordinator), celebrity keys and write sharding, cross-shard queries, distributed SQL (Spanner-style, CockroachDB, YugabyteDB) in one picture
- 4.7 Consistent hashing and its alternatives (30 min): the ring, virtual nodes, replicas on the ring, how much data moves when a node joins or leaves, rendezvous hashing, jump consistent hash, Maglev, which one to use where
- 4.8 Design walkthrough: a distributed key-value store: `get` and `put` APIs, partitioning on a ring, N, R and W quorums, sloppy quorums and hinted handoff, read repair and Merkle-tree anti-entropy, gossip membership, vector clocks versus last-writer-wins, the storage engine on each node, tunable consistency per request
- Lab: shard it yourself: build a consistent-hashing ring with virtual nodes in Java and measure key movement against modulo hashing, then run a three-replica in-process store with simulated delays and failures for several N, R and W settings; done when moved keys match theory within 10% and a table shows which settings allowed stale reads
- Review: mixed quiz, flashcards and a 25-minute mini-round (schema and shard key for 10 billion payment rows)

#### M5 · Consistency, coordination and asynchronous systems (9 sessions)

Teaches how distributed parts agree, how work moves asynchronously and how to stay correct when messages repeat or fail.

- 5.1 Consistency models, CAP and PACELC: linearizability, sequential, causal, read-your-writes and eventual consistency in product terms (a wallet balance versus a like count); what CAP really says during a partition; the latency trade-off in PACELC; classifying common stores, with caveats; tunable consistency
- 5.2 Coordination: consensus, leader election, leases and fencing: why majority quorums, Raft in one picture (depth in the Distributed Systems and Kafka course), etcd and ZooKeeper, leader election with leases, distributed locks and fencing tokens, why clock-based locks are risky
- 5.3 Queues, logs and delivery semantics: point-to-point queues versus pub/sub versus logs, ordering by key, consumer groups, acknowledgements and visibility timeouts, at-most-once, at-least-once and effectively-once delivery, retries with back-off and full jitter, dead-letter queues, back-pressure, SQS, RabbitMQ and Kafka compared (depth in the Kafka course)
- 5.4 Transactions across services and idempotency: the dual-write problem, two-phase commit and why it blocks, sagas (choreography versus orchestration) with compensations, the transactional outbox and change data capture, inbox deduplication, end-to-end idempotency keys, why "exactly once" means effectively once
- 5.5 Design walkthrough: a distributed rate limiter: token bucket, leaky bucket, fixed window, sliding log and sliding window counter compared on accuracy, memory and bursts; keys per user, IP and API; Redis with atomic scripts; local plus global limits; failing open or closed; `429` and `Retry-After`; where to enforce
- 5.6 Design walkthrough: a notification system (SangamOne): OTP, transactional and marketing messages over push, SMS, e-mail and chat channels; priorities and separate queues; templates and languages; preferences and quiet hours; provider failover; deduplication; delivery receipts; per-channel rate limits; TRAI DLT template registration for SMS in India
- 5.7 Design walkthrough: a distributed job scheduler: one-off and cron jobs, storing schedules, partitioned polling versus timing wheels, leases and at-least-once execution, idempotent jobs, retries and dead letters, priorities and fairness between tenants, missed-run policies, spotting a stuck job
- Lab: pay once: an idempotent `POST /payments` in Java 25 with PostgreSQL and a transactional outbox relayed to single-node Kafka; fire 100 concurrent duplicates and crash the relay between commit and publish; done when the ledger has one entry, the consumer sees one event after restart, and the test passes ten runs in a row
- Review: mixed quiz, flashcards and a 25-minute mini-round (a daily e-mail digest for 50 million users)

#### M6 · Specialised building blocks and production concerns (9 sessions)

Adds the specialised components and the production qualities (resilience, security, multi-region, cost) that separate an SDE-2 answer from a sketch.

- 6.1 Search: inverted indexes, analysers and ranking: tokenising, stemming and n-grams, Indian-language and Hinglish text, posting lists, BM25, filters and facets, index shards and replicas, near-real-time refresh, syncing from the database through events, OpenSearch and Elasticsearch, vector search in brief
- 6.2 Blob and object storage (30 min): object versus block versus file storage, a metadata service plus data nodes, multipart and resumable uploads, presigned URLs, replication versus erasure coding, storage classes and lifecycle rules, content hashes for deduplication, serving through a CDN
- 6.3 Unique IDs and short codes (30 min): auto-increment and its limits, UUIDv4 versus UUIDv7 (RFC 9562), Snowflake-style 64-bit IDs (bit layout, clock skew, worker IDs), ticket servers and pre-allocated ranges, ULID, base62 short codes, index locality and why random keys fragment B-trees
- 6.4 Geospatial indexing: geohash (precision, edges and neighbour cells), quadtrees, S2 cells, H3 hexagons (resolutions and k-rings), PostGIS for exact queries, updating moving objects, radius and nearest-K queries, picking a cell size from density (Pune at rush hour versus a highway)
- 6.5 Design walkthrough: a web crawler: seed URLs, a URL frontier with politeness and priority queues, DNS caching, `robots.txt`, fetchers and parsers, Bloom filters for seen URLs and SimHash fingerprints for near-duplicates, crawler traps, recrawl schedules, page storage, scaling to a billion pages a month
- 6.6 Design walkthrough: a metrics and monitoring system: push versus pull collection, time-series storage (compression, downsampling, retention), label cardinality, the query path, alert evaluation and deduplication, monitoring the monitor, RED and USE signals and SLOs (depth in the SRE course), observability in any design in 60 seconds
- 6.7 Resilience patterns (30 min): timeouts and deadlines, retry budgets, circuit breakers, bulkheads, load shedding and admission control, graceful degradation (serve stale data, hide a widget), cell-based architecture, testing with fault injection
- 6.8 Security and privacy by design (30 min): authentication and per-object authorisation, OAuth 2.1 and OIDC tokens, mTLS, encryption in transit and at rest, envelope encryption with a KMS, secrets, tenant isolation, bot defence, PII minimisation, DPDP Act and GDPR duties (depth in the Cybersecurity course)
- 6.9 Multi-region, disaster recovery and cost: RPO and RTO, backups and restore drills, active-passive versus active-active, cross-region replication and conflicts, data residency (Indian payment data, EU personal data), failover through DNS or anycast, India to Europe latency, unit cost per request, egress, capacity headroom
- Lab: find the nearest rider: answer radius and nearest-10 queries over 100,000 simulated riders in Pune by brute force, geohash cells and H3 k-rings (`h3-java`); done when both indexes are at least 50 times faster than brute force with identical results and the cell-size trade-off is written up
- Checkpoint: Phase 2 mixed test and a practical: a 45-minute design of a "stores near me" service for SangamEats with stated SLOs, a geospatial index, a cache plan and a failure analysis, scored with the A10 rubric

#### M7 · Product case studies I: social, media, collaboration and AI (9 sessions)

Applies the building blocks to large consumer products, with the learner completing partly designed answers before each model reveal.

- 7.1 Design walkthrough: a news feed (SangamOne Social): posting, following and ranked feeds for 200 million users; fan-out on write versus on read, and the hybrid for celebrity accounts; feed caches; candidate generation then ranking; cursor pagination; deletes and privacy; counting likes at scale
- 7.2 Design walkthrough: a messaging app (SangamChat): one-to-one and group chat, WebSocket gateways and a connection registry, per-conversation ordering, delivery and read receipts, offline delivery and push, presence, multi-device sync, media in object storage, end-to-end encryption in outline, group fan-out limits
- 7.3 Design walkthrough: photo sharing (SangamSnap): uploads with presigned URLs, a processing pipeline (thumbnails, formats, moderation), the metadata store, CDN delivery and resizing at the edge, photo feeds, five-year storage growth, deletion and legal holds, hot photos after a celebrity post
- 7.4 Design walkthrough: video streaming with live-cricket spikes (SangamPlay): transcoding ladders, HLS and DASH segments, CDN and origin shield, adaptive bitrate, live ingest and low-latency HLS, tens of millions of viewers at a final over (calibrated from public figures), pre-warming, lowering bitrate under load, the bandwidth bill
- 7.5 Design walkthrough: collaborative document editing (SangamDocs): the editing model, operational transformation versus CRDTs (Yjs and Automerge as examples), a document session server, WebSocket fan-out, cursors and presence, offline edits and merges, version history and snapshots, permissions, very large documents
- 7.6 Design walkthrough: cloud file storage and sync (SangamDrive): content-defined chunking, deduplication by hash, the metadata and namespace service, resumable uploads, the sync protocol and change notifications, conflict copies, sharing and permissions, quotas, cold-storage tiers, encryption
- 7.7 Design walkthrough: an LLM chat assistant with retrieval (SangamAsk): the conversation store; retrieval-augmented generation (chunking, embeddings, a filtered vector index, reranking); a model gateway with quotas and fallbacks; streaming over SSE; cost per conversation; prompt-injection and data-leak guards; evaluation (depth in the Generative AI course)
- Lab: fan-out lab: with Valkey and a Java load generator, compare fan-out on write, on read and the hybrid for 10,000 users including one with a million simulated followers; done when a table of write amplification, feed p95 and memory explains the crossover and the hybrid wins on the combined score
- Review: mixed quiz, flashcards and a 30-minute independent mini-round (stories that expire after 24 hours)

#### M8 · Product case studies II: Indian-scale commerce and money (9 sessions)

Designs the systems where correctness under contention and money matter most; the learner designs first under a timer every time.

- 8.1 Design walkthrough: ride-hailing (SangamRide): driver locations every 4 seconds, an H3 cell index, dispatch with offers and time-outs, ETAs and surge per cell, the trip state machine, payment at trip end, live tracking over WebSockets, city sharding, a festival-night peak in Bengaluru
- 8.2 Design walkthrough: food delivery (SangamEats): restaurant search and menus, cart and order placement, the order state machine across restaurant, rider and customer, rider assignment with batching, ETA promises, sold-out items, payments and refunds, notifications, lunch and dinner surges, cancellations
- 8.3 Design walkthrough: UPI-style payments I: the payment flow (SangamPay): collect and pay requests through a fictional switch and banks, idempotency keys, a state machine with time-outs and pending states, status checks and callbacks, resolving unknown outcomes, fraud checks within a latency budget, scale from public NPCI volumes
- 8.4 Design walkthrough: UPI-style payments II: ledgers and reconciliation: a double-entry ledger (accounts, immutable journal entries), balances as derived state, preventing double spend with constraints and locks, settlement and reconciliation files, refunds and chargebacks, audit trails, RBI payment-data localisation, money as integer paise
- 8.5 Design walkthrough: a Tatkal-style flash sale for train tickets (SangamRail): a 10:00 window, about 1.5 lakh bookings a minute and far more enquiries (calibrated from public figures), a virtual waiting room, admission tokens, inventory by train and class, fairness, bot defence, payment holds with expiry, behaviour under overload
- 8.6 Design walkthrough: cinema seat booking (SangamShows): seat maps, holding seats with TTLs (Redis `SET NX PX` versus database rows), confirming with payment, preventing double booking with constraints and transactions, releasing abandoned holds, blockbuster first-day releases, show-level sharding, the availability read path
- 8.7 Design walkthrough: ad-click aggregation (SangamAds): a million clicks a second, deduplication and click-fraud filters, windowed aggregation with late events and watermarks, streaming counts reconciled with batch totals, Count-Min Sketch and HyperLogLog, a query store for dashboards (depth in the Kafka and Data Engineering courses)
- Lab: no double booking: 1,000 concurrent buyers (Java virtual threads) for 100 seats on PostgreSQL 19 and Valkey; compare check-then-insert, `SELECT ... FOR UPDATE`, a unique constraint, a `SKIP LOCKED` queue and Valkey holds with expiry; done when the safe versions show zero double bookings in ten runs and a throughput and p95 table justifies the choice
- Checkpoint: Phase 3 mixed test and a practical: a 45-minute unseen design (order entry and price alerts for a share-trading app at the 09:15 market open) plus a one-page trade-off memo, scored with the A10 rubric

#### M9 · Object-oriented design and machine coding I (9 sessions)

Builds the LLD toolkit (OOP, SOLID, patterns, UML, concurrency) and the machine-coding method on the first three problems.

- 9.1 OOP and SOLID in modern Java: encapsulation, abstraction, composition over inheritance, interfaces and sealed hierarchies, records as value objects, each SOLID principle with a violation and a fix, cohesion and coupling, package by feature, immutability, when SOLID is over-applied
- 9.2 Design patterns that matter I: creational and structural: factory method, abstract factory, builder, singleton (and why dependency injection is usually better), prototype in brief; adapter, decorator, facade, composite and proxy; each with a Java 25 example from machine coding
- 9.3 Design patterns that matter II: behavioural: strategy, state, observer, command, chain of responsibility, template method, mediator, iterator and visitor in brief; choosing a pattern from the wording of a requirement ("pricing rules may change", "states and transitions", "notify subscribers")
- 9.4 UML and API design for LLD (30 min): class diagrams (association, aggregation, composition, multiplicity), sequence diagrams for one use case, an in-memory repository layer, service interfaces and method signatures, enums versus classes, mapping entities to tables when asked
- 9.5 Concurrency in LLD: thread-safety requirements hidden in prompts, `synchronized`, `ReentrantLock` and `ReadWriteLock`, `ConcurrentHashMap` and atomics, immutable snapshots, producer and consumer with `BlockingQueue`, lock ordering and deadlock, virtual threads for simulations, testing with many threads and latches
- 9.6 The machine-coding method and the level rubric (30 min): reading the prompt, listing requirements and likely extensions, a 10-minute model, thin vertical slices, a runnable `main`, demo tests, validation and exceptions, narrating while coding, the rubric by level, a 90-minute timeline
- 9.7 Machine coding: LRU cache (30 min): `get` and `put` in O(1) with a hash map and a doubly linked list, capacity eviction, generics, thread-safe variants (one lock, segments, `LinkedHashMap` in access order), tests for eviction order, LFU as the follow-up
- 9.8 Machine coding: rate limiter (30 min): a `RateLimiter` interface with token-bucket and sliding-window strategies, an injected clock for tests, per-key buckets in a `ConcurrentHashMap`, evicting idle keys, thread safety, tests for bursts and refill
- 9.9 Machine coding: parking lot (SangamPark): levels, spot types and vehicles, entry and exit gates, tickets, pricing strategies (hourly, flat, EV charging), nearest-spot allocation, payments, concurrency at the gates, display boards as observers, extensions (reservations, several lots)
- Lab: first full machine-coding round: build a meeting-room booking system from a written prompt in 60 minutes (bookings, overlap checks, cancellations, "find a free room"), then self-review with the rubric; done when it runs from `main`, at least 8 tests pass and every rubric line has a score and a reason
- Review: mixed quiz, flashcards and a 30-minute LLD mini-round (a library-management system)

#### M10 · Machine coding II and interview readiness (9 sessions)

Raises the difficulty to the problems Indian product companies ask most, adds surprise extensions and code review, and closes with the final mock.

- 10.1 Machine coding: logging framework: levels, a logger hierarchy, appenders (console, file, rolling), formatters, asynchronous logging with a bounded queue and a drop policy, configuration, thread safety, chain of responsibility and singleton choices, tests with an in-memory appender
- 10.2 Machine coding: vending machine (30 min): the state pattern (idle, has money, dispensing, out of stock), inventory, coins and notes with change-making, cancellation and refunds, admin restocking, invalid transitions as exceptions, one test per transition
- 10.3 Machine coding: snake and ladder (30 min): the board, snakes and ladders as jumps, players and turns, dice strategies (fair, fixed for tests, two dice), win and multiple-winner rules, validating overlapping jumps, a game loop that a test can drive
- 10.4 Machine coding: elevator system: cars, floors, hall and cabin requests, scheduling strategies (nearest car, SCAN and LOOK), direction and door states, capacity, an event loop on a simulated clock, concurrency between request threads and the controller, extensions (a VIP floor, maintenance mode)
- 10.5 Machine coding: Splitwise-style expense sharing: users and groups, equal, exact and percentage splits, balances, simplifying debts with a greedy or heap-based settlement, rounding paise, transaction history, validation, concurrent updates to a group, extensions (currencies, recurring expenses)
- 10.6 Machine coding: movie ticket booking (SangamShows LLD): cities, cinemas, screens, shows and seat maps, seat holds with expiry and confirmation, concurrency so two users never book one seat (per-show locks versus optimistic versions), pricing by seat type, cancellations, a booking service interface
- 10.7 Machine coding: in-memory key-value store with TTL: `put`, `get` and `delete` with expiry, lazy versus active expiry with a delay queue, eviction when full, `begin`, `commit` and `rollback` as an extension, snapshots, striped locks for thread safety, tests with an injected clock
- 10.8 Machine coding: cab booking (SangamRide LLD): riders, drivers and vehicles, location updates, finding the nearest free driver with a grid index, ride states, fare strategies with surge, cancellations and penalties, ratings, concurrency when two riders want one driver
- Lab: extension round and code review: on the learner's own Splitwise or movie-booking solution, add two surprise extensions (for example multi-currency splits) in 45 minutes, then answer 10 code-review questions in 15; done when old and new tests pass and each answer names the principle or pattern behind it
- Checkpoint: final mixed test (15 minutes) and a 45-minute HLD mock on an unseen prompt, scored with the A10 rubric; with the two lab scores, this produces the readiness report by level

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| JDK | Java 25 LTS (Eclipse Temurin) at a patch that fixes CVE-2026-114938; JDK 27 only for preview demos |
| Build and tests | Maven through `./mvnw` (Gradle tab where commands differ), JUnit 6, AssertJ, JMH for the M2, M4 and M6 benchmarks |
| Containers | Docker Desktop with the WSL 2 back end, or Docker Engine inside WSL; Compose v2 |
| Data and messaging | PostgreSQL 19, Valkey 9.x (Redis 8.x in a tab, with its licence noted), a single-node Kafka 4.4 in KRaft mode for the M5 lab only |
| Traffic and faults | HAProxy (current LTS) for M3, k6 or the Java load generator shipped in the starters, Toxiproxy for optional fault injection |
| Network tools | `dig`, `curl` with HTTP/3 (a container image if the distribution's build lacks it), `openssl s_client`, optional Wireshark |
| Geospatial | `h3-java` (the Java binding of Uber's H3), a geohash class in the starter, optional PostGIS image |
| Diagrams | The built-in design canvas (A8); optional draw.io or Excalidraw exports for portfolio READMEs |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a memory cap in `.wslconfig` (6 GB on an 8 GB laptop, 10 GB on 16 GB); code in the Linux file system (`~/sangam`), never under `/mnt/c`; the JDK through SDKMAN!; `docker run hello-world` inside WSL. macOS: Homebrew, SDKMAN!, a Docker-compatible runtime and arm64 images; HTTP/3 needs the container image. Linux: native Docker Engine. Show OS tabs only where commands differ.

Guardrails: everything runs locally, so the costs are RAM, disk and time. Each lab states its memory use (the M5 Kafka lab, the largest, stays under 2.5 GB), starts only the containers it needs and ends with `docker compose down -v`. The M2 lab sends a few requests to a short list of public test endpoints and never scans or load-tests anything the learner does not own. No cloud account is needed; the AWS Cloud Architecture course covers real deployment and its costs.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `compose.yaml` where needed, `verify.sh`, `verify.ps1` and `expected-output.txt`. Machine-coding problems live in `labs/mc/NN-problem/` with `PROMPT.md`, a starter (interfaces and a failing test for the first five problems, only a prompt from the sixth onwards), a model solution with tests, `DESIGN.md` (class and sequence diagrams as images plus text) and `RUBRIC.md`. Verify scripts build, run the tests or benchmark, check the stated "done when" condition and end with PASS or FAIL.

In-browser execution: none for Java, because labs need a JVM, sockets and Docker. Learners run tests locally; the page can read a pasted Surefire summary line, but results stay labelled "Self-checked (local run)". All simulators are JavaScript implementations of documented models, labelled "Simulated", and the estimation calculator is real arithmetic. Optional: PGlite (PostgreSQL in WebAssembly), loaded only on a button press for the M4 index and `EXPLAIN` exercises, with copyable `psql` commands as the offline alternative.

### A8. Interactive widgets for this course

1. Estimation calculator: inputs for users, actions per user, peak factor, object sizes, replication, retention and per-server throughput; outputs average and peak QPS, storage by year, bandwidth, cache memory, servers and a rough monthly cost in rupees, each with its formula. The learner commits an estimate first; feedback shows the factor-of-two band and the input that moved the result most. Real arithmetic; Indian-scale presets cite dated public sources.
2. Request-path latency waterfall: DNS, TCP, TLS, load balancer, service, cache and database, with toggles for HTTP version, connection reuse, 0-RTT, cache hit and region. The learner predicts p50 and p99 first; feedback names the dominant hop. Simulated from the latency table, assumptions visible.
3. Load-balancer simulator: requests at a chosen arrival rate over 3 to 8 servers of different speeds, with round robin, weighted, least connections, power of two choices or consistent hashing, and health checks. The learner kills or slows a server and predicts errors and p99; charts show queue depth per server. Simulated with a documented queueing model.
4. Cache simulator: key streams (uniform, Zipf with adjustable skew, one hot key, a scan) against LRU, LFU and W-TinyLFU, with TTLs, jitter and a "flush" button that provokes a stampede with or without coalescing; shows hit ratio, database QPS and evictions. Real algorithms on seeded streams.
5. Consistent-hashing ring: add and remove nodes, change virtual nodes and replication; shows ownership arcs, moved keys, load imbalance and a comparison with modulo and rendezvous hashing. The learner predicts the moved share first. Real algorithms, checked against the M4 lab code on seeded inputs.
6. Quorum simulator: N replicas with adjustable R and W, latency, failures, partitions and clock skew; replays writes and reads and highlights stale reads, lost updates under last-writer-wins, hinted handoff and read repair. The learner predicts whether each read can be stale. Simulated with a documented model.
7. Shard hot-spot visualiser: a partitioning scheme (range, hash, compound key, write sharding with N suffixes) under a traffic pattern (a celebrity user, a flash-sale train, time-ordered keys); shows load per shard, the hottest shard's share and what rebalancing moves. The learner picks a fix and sees the new distribution. Simulated.
8. Rate-limiter visualiser: the same request trace against token bucket, leaky bucket, fixed window, sliding log and sliding window counter; shows allowed and rejected requests on a timeline, burst behaviour at window edges, memory per key and the error of the approximation. The learner sets limits to meet a stated policy; feedback checks it against the trace. Real algorithms, checked against the lesson 9.8 solution.
9. Design canvas: a component palette (client, DNS, CDN, load balancer, gateway, service, cache, database, queue or log, object store, search, scheduler, worker, external provider), connectors for synchronous calls and asynchronous events, notes for estimates and APIs, and a "trace a request" mode. It saves under the storage key, exports PNG and SVG, and runs a self-review checklist (requirements, numbers, single points of failure, data model against access patterns, consistency per feature, failures, observability, security, cost) labelled "Self-checked"; model answers open only after the learner commits.
10. Timed mock design round: an unseen prompt, a phased clock (requirements 5 minutes, estimates 5, API and data 8, design 12, deep dives 12, wrap-up 3), one random interruption ("traffic is 10 times higher", "the cache cluster failed"), then rubric self-scoring with the level each score suggests. Works offline and resumes after a reload.

### A9. Portfolio projects

Each project pairs a running prototype with a design document (requirements, estimates, diagrams, decisions, failure analysis), because interviewers ask about both.

#### P1 · SangamLink: a measured URL shortener (M1, M3, M5)

- Problem and features: short links that redirect fast under skewed traffic: base62 codes from pre-allocated ranges, 302 redirects, Valkey caching, per-API-key rate limits, click events written asynchronously, expiry. Stack: Java 25, PostgreSQL 19, Valkey, HAProxy, Docker Compose.
- Acceptance: zero collisions across 10 million codes; hit ratio of 90% or more under Zipf load; redirect p99 under 20 ms at the measured sustainable rate (rate and hardware recorded); the limiter within 1% of its configured rate. Stretch: a second region with read replicas.
- Publish: README with the design document, estimates table, a diagram, k6 results and a "what I would change at 100 times the load" section.
- Resume bullets: "Designed and built a URL shortener serving [N] redirects per second at p99 [X] ms on [hardware], with a [Y]% cache hit ratio." "Implemented collision-free ID allocation and per-key rate limiting, verified across [N] million generated codes."

#### P2 · SangamShows: seat booking and a flash-sale waiting room (M4, M5, M8)

- Problem and features: a blockbuster release where thousands want the same seats: seat holds with expiry, payment confirmation through an idempotent endpoint and an outbox, a virtual waiting room issuing admission tokens, bot throttling by device key. Stack: Java 25, PostgreSQL 19, Valkey, single-node Kafka, Docker Compose.
- Acceptance: zero double bookings across ten runs of 1,000 buyers for 100 seats; abandoned holds released within 5 seconds of expiry; the waiting room keeps the booking service under its stated limit and admits users in arrival order (measured). Stretch: show-level sharding.
- Publish: README with sequence diagrams for the hold, confirm and expire paths, the comparison table from the M8 lab and the failure analysis.
- Resume bullets: "Built a seat-booking service that handled [N] concurrent buyers with zero double bookings, proven by automated concurrency tests." "Designed a virtual waiting room that capped back-end load at [X] requests per second during a simulated [Y]-times traffic spike."

#### P3 · Machine-coding portfolio (M9, M10)

- Problem and features: one repository with the 11 problems and the two lab problems, each runnable from `main`, with tests, a class diagram, a sequence diagram for the main use case and notes on patterns and extensions. Stack: Java 25, Maven, JUnit 6, AssertJ, GitHub Actions.
- Acceptance: `./mvnw verify` passes from a clean clone in GitHub Actions (free for public repositories); every solution has at least 8 meaningful tests, including one concurrency test where the problem has shared state; a patterns index links each pattern to where it is used. Stretch: mutation testing on two problems; a short video explaining one design.
- Publish: README with a table of problems, time taken, patterns and extensions, and links to each `DESIGN.md`.
- Resume bullets: "Implemented [N] low-level designs in Java 25 with [M] automated tests, including thread-safe booking and scheduling components." "Applied strategy, state and observer patterns to keep [N] surprise extensions under [X] changed lines each."

#### P4 · Capstone: SangamPay, idempotent payments with a double-entry ledger (M5, M6, M8)

- Problem and features: a UPI-style payment service where no rupee is lost or counted twice: idempotency keys, a payment state machine with time-outs and status checks, a double-entry ledger in integer paise, an outbox to a ledger-events topic, daily reconciliation against a simulated bank file, a chaos script (crashes, duplicate callbacks, a slow bank) and a UPI-scale design document with estimates, multi-region and DR plans. Stack: Java 25, PostgreSQL 19, Kafka 4.4 (KRaft), Docker Compose.
- Acceptance: across 10,000 payments with injected faults, ledger debits equal credits, no payment is charged twice and every unknown outcome resolves through status checks; reconciliation finds 100% of 20 planted mismatches; the design document states RPO and RTO and survives a 45-minute mock defence recorded by the learner. Stretch: a second region in active-passive mode with a failover drill; a fraud-rule hook inside a 50 ms budget.
- Publish: README (container diagram, state machine, ledger schema, estimates, chaos and reconciliation results, ADRs, limitations) and a 10-minute walkthrough script.
- Resume bullets: "Designed and built an idempotent payment service with a double-entry ledger that kept [N] payments consistent under injected failures, with zero double charges." "Built automated reconciliation that detected [X] of [Y] planted mismatches and cut manual checks from [A] to [B] minutes."

### A10. Interview preparation

Question bank: at least 180 original questions, each with a model answer, why it works, two follow-ups with short answers, difficulty, type (concept, estimation, design, LLD, behavioural), level (SDE-1, SDE-2, senior) and "how often asked" from recent reports.

| Category | Count |
|---|---|
| Method, requirements and estimation | 15 |
| Networks and operating systems | 20 |
| Load balancing, CDNs and caching | 18 |
| Databases, indexes, replication and partitioning | 25 |
| Consistency, coordination and asynchronous systems | 20 |
| Search, storage, IDs, geospatial and probabilistic structures | 12 |
| Reliability, security, multi-region and cost | 12 |
| Case-study follow-ups ("10 times the traffic", "this component fails") | 22 |
| OOP, SOLID, patterns and UML | 18 |
| Concurrency in LLD | 10 |
| Behavioural and design-ownership stories | 8 |

#### Must-include questions

1. Walk me through what happens when someone opens a short link, from DNS to the database and back.
2. Estimate peak QPS and five-year storage for a service with 100 million daily users. Which number drives the design?
3. HTTP/1.1, HTTP/2 and HTTP/3: what problem does each solve, and when does QUIC matter?
4. WebSockets, SSE or long polling: which for live scores, which for chat, and why?
5. How does a TLS 1.3 handshake work, and where would you terminate TLS?
6. Platform threads, virtual threads or an event loop for 10,000 concurrent slow calls?
7. What does `fsync` cost, and how do databases stay durable without paying it on every write?
8. L4 versus L7 load balancing: how do health checks and draining avoid errors during a deploy?
9. Cache-aside, write-through or write-behind: how do you keep the cache consistent with the database?
10. What is a cache stampede, and how do you prevent it? How do you handle a single hot key?
11. When does a CDN help an API, and how do you invalidate safely?
12. SQL or NoSQL for a payments ledger, and for a chat message store?
13. B-tree or LSM-tree for a write-heavy time series, and why?
14. How do you choose a shard key, and what happens when a celebrity account appears?
15. Explain consistent hashing with virtual nodes. What share of keys moves when a node joins?
16. Reads go to replicas. How do you still give users read-your-writes?
17. Explain N, R and W. Does R + W > N guarantee linearizability?
18. Explain CAP and PACELC through a trade-off you would actually make.
19. How do you build a safe distributed lock, and what is a fencing token?
20. Two-phase commit or a saga for an order that reserves stock and charges a payment?
21. What problem does the transactional outbox solve, and how does it work?
22. How do you make a payment API idempotent end to end, including retries from the client?
23. Queue or log: when would you pick Kafka over a work queue, and what does "exactly once" really mean?
24. Compare token bucket, leaky bucket and sliding-window limiters. How do you limit across 50 servers?
25. Design an ID generator for sortable 64-bit IDs across data centres. What breaks when clocks drift?
26. How do geohash and H3 find nearby drivers, and how do you handle cell edges?
27. How would you meet an RPO of 1 minute and an RTO of 15 minutes across two regions?
28. How do you add observability to a design in one minute?
29. News feed: fan-out on write or on read, and what about celebrities?
30. Design a Tatkal-style sale where ten times more people arrive than there are seats.
31. Explain each SOLID principle with a violation you have seen and its fix.
32. Strategy or state pattern: how do you decide?
33. How do you make a booking or parking system thread-safe without one global lock?
34. Tell me about a design decision you made, the alternatives you rejected and what you would change now.

Scenario and troubleshooting drills (10 to 15 minutes each, model walk-through afterwards): p99 doubles after adding a cache; users cannot see their own new posts; one shard at 90% CPU while others idle; the database melts after a cache flush; duplicate payments after client time-outs; WebSocket servers fall over at match start; the CDN serves yesterday's prices; an evening queue backlog; DNS failover takes 20 minutes; a lock holder pauses for a long GC and two workers write.

Design exercises: the 22 walkthroughs plus a bank of at least 30 unseen prompts for mocks (for example hotel availability, coupons, a stock ticker, OTP delivery, document signing, parcel tracking, a fantasy-cricket platform), each with SDE-2 and senior model answers.

| Mock format | Length | Structure |
|---|---|---|
| HLD round (SDE-2) | 45 min | Requirements 5, estimates 5, API and data 8, high-level design 12, deep dives 12, wrap-up 3 |
| HLD round (senior) | 60 min | As above, plus failure modes, multi-region, cost and an interviewer-chosen second deep dive |
| LLD discussion | 45 min | Requirements, class diagram, key methods, one sequence diagram, one concurrency question |
| Machine coding | 60 min in the plan; 90 min optional | Build and demo tests, then a surprise extension or a code review |
| Estimation lightning | 10 min | Three prompts, three minutes each |
| Behavioural | 30 min | Four STAR stories tied to P1 to P4 (ownership, conflict, failure, learning) |

HLD rubric: each dimension scores 1 to 4, with written examples of a 2 and a 4 for every walkthrough.

| Dimension | SDE-1 hire | SDE-2 hire | Senior hire |
|---|---|---|---|
| Requirements and scope | Core features, with prompting | Drives scope; numeric non-functional targets | Scope from business impact; hidden constraints |
| Estimation | Rough numbers, with help | Quick numbers that change decisions | Numbers, including cost, rule options in or out |
| API and data model | A workable API and schema | Keys and indexes from access patterns | Evolution, tenancy and data lifecycle |
| High-level design | A working main flow | Clear components; sync and async on purpose | Right-sized; no needless complexity |
| Deep dives | One area, with guidance | Two areas unprompted, with mechanisms | The hardest area, alternatives quantified |
| Trade-offs | Names one alternative | Compares options on stated criteria | Ties trade-offs to SLOs, cost and risk |
| Reliability and operations | Mentions replication | Failures, retries, idempotency, monitoring | Degradation, DR with RPO and RTO, safe rollout |
| Communication | Follows the interviewer | Drives and checks in | Leads, absorbs interruptions, summarises |

A mean of 3 or more with no 1 suggests a hire at that level. Machine-coding rubric (1 to 4 each): runs and demos; modelling; extensibility; code quality; concurrency and edge cases; tests; time management and narration. At SDE-2, shared state must be safe and an extension must land within 15 minutes.

Certifications: none maps to this course or is expected for these roles.

### A11. Running scenario, look and extras

Scenario: SangamOne, a fictional super-app company from Bengaluru that grows across the course, from a link shortener (SangamLink) to payments (SangamPay), rides (SangamRide), food (SangamEats), streaming (SangamPlay), chat (SangamChat), rail tickets for the fictional Bharat Rail (SangamRail), cinema tickets (SangamShows), documents (SangamDocs), storage (SangamDrive), an assistant (SangamAsk) and ads (SangamAds). Consistent data: users Kavya (Pune, 411004), Arjun (Bengaluru, 560034), Farhan (Hyderabad, 500081) and Lena (Amsterdam, for EU data-residency questions); IDs such as `SGM-PAY-2027-000042`; amounts in rupees stored as integer paise; every URL and e-mail uses the reserved `sangam.example` domain. The story escalates: launch week (M1), a fictional T20 final (M2, M3, M7), a Diwali sale (M4, M5), EU expansion (M6), the payments launch (M8) and a hiring drive where the learner interviews (M10). Public figures (NPCI volumes, rail booking capacity, streaming peaks) appear only as dated calibration numbers with sources; the course never describes any real organisation's internal design.

Look: accent `#334155` (slate) for navigation, buttons and accents, with `#1d4ed8` (blueprint blue) as the secondary colour for diagrams and the canvas, soft tints such as `#f1f5f9` and `#eff6ff`, and lighter tuned shades for the dark theme so text, lines and buttons pass contrast checks. Motif: a blueprint grid with dimension lines; progress shows as a plan being drawn. Diagrams use rounded rectangles for services, cylinders for stores, a funnel for load balancers, a cloud for CDNs, stacked bars for queues and logs, solid arrows for calls, dashed arrows for events, and numeric labels (QPS, sizes, latencies).

Extra page types:

- Design walkthrough: the lesson anatomy, where "How it works" holds requirements, estimates (linked to the calculator), API, data model, the diagram, two or three deep dives, failures and trade-offs; "Worked example" holds the SDE-2 model answer with a senior tab; "Try it" is a timed "design it first" step on the canvas; "Say this in the interview" is a 3-minute spoken summary.
- Machine-coding problem: "How it works" holds requirements, entities, class and sequence diagrams and the patterns used; "Worked example" holds the full Java 25 solution with tests and real test output; "Try it" is a timed build from the starter; "Go deeper" lists the extensions interviewers add.
- Also: a prompt bank, a level-calibration page (SDE-1, SDE-2 and senior answers to one prompt) and a "numbers to know" page listing every public figure with its source and check date.

Cheat sheets: latency numbers and estimation formulas; protocols and real-time options; load balancing; caching; database choice and isolation; replication, quorums and consistency; partitioning; delivery semantics, sagas and the outbox; rate limiters; IDs; geospatial indexes; resilience and DR tiers; SOLID, patterns and UML; Java concurrency; the HLD and machine-coding checklists. Glossary: at least 120 terms, with US spellings as search aliases.

### A12. Verify at build time

1. Interview formats and AI-tool policies at Amazon, Google, Meta, Flipkart, PhonePe, Razorpay, Booking.com and Adyen; most descriptions here come from secondary reports, so date every claim and prefer official pages.
2. Public calibration figures: NPCI's latest monthly UPI volume (24.72 billion in November 2026), rail booking capacity (1.5 lakh bookings a minute from July 2026) and streaming peak concurrency (72.5 million reported for FY26), each with its source and date.
3. Latency-table values for 2026 hardware and networks (DRAM, NVMe reads, same-zone and Mumbai to Frankfurt round trips).
4. HTTP/3 and post-quantum TLS adoption shares on Cloudflare Radar, and whether the Ubuntu LTS `curl` supports `--http3` (otherwise name the container image used).
5. JDK: the Java 25 patch that fixes CVE-2026-114938 ("Java4Shell"), JDK 27 preview features used in demos, and the JDK 28 date.
6. PostgreSQL 19 syntax used in lessons (`WAIT FOR LSN`, `INSERT ... ON CONFLICT DO SELECT`, `REPACK`) and the features reverted before release.
7. Valkey and Redis current versions, licences and eviction-policy names, and the exact `SET` options used for holds.
8. HAProxy LTS version and health-check syntax, k6 and Toxiproxy.
9. `h3-java` version and H3 v4 function names (`latLngToCell`, `gridDisk`).
10. Standards status: RFC 9562 (UUIDv7) and the IETF rate-limit header fields draft.
11. Indian and EU rules mentioned in designs: DPDP Rules commencement dates, RBI payment-data storage directions, TRAI DLT rules for SMS, GDPR transfer mechanisms.
12. The `apache/kafka` 4.4.x image tag for the M5 lab and whether its bundled JRE still needs the `-XX:-UseBASE64Intrinsics` workaround.
13. Versions of Yjs, Automerge, pgvector and OpenSearch named in walkthroughs.

### A13. Course-specific acceptance checks

- [ ] The validator fails the build if any design walkthrough lacks requirements, estimates, API, data model, a diagram, at least two deep dives, failure handling, trade-offs or the SDE-1, SDE-2 and senior expectations.
- [ ] A test recomputes every estimate shown in the course with the estimation calculator's code and fails on any mismatch.
- [ ] All lab and machine-coding solutions compile on Java 25 and pass `./mvnw verify` from a clean clone on WSL 2 and on macOS or Linux; the run log is committed under `research/runs/`.
- [ ] The ring, quorum, LRU and rate-limiter models in the widgets match the Java code from the M4 lab and lessons 9.7 and 9.8 on the same seeded inputs (a build script compares them).
- [ ] The timed mock round runs offline on a 390 px phone and a laptop, survives a reload mid-round and stores the canvas, notes and rubric scores under `system-design-course:v1`.
- [ ] Every public figure shows its source and check date and is labelled as calibration data, and no page describes a real organisation's internal architecture.
- [ ] The question bank meets the A10 counts and contains all 34 must-include questions, each with a model answer, why it works and two follow-ups.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `system-design-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `system-design-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `system-design-course` with no shared history (`git switch --orphan system-design-course`), as the other guides in that repository do. Put `system-design-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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
