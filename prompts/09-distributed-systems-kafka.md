# 09 · Distributed Systems and Event Streaming with Apache Kafka

> **What this is:** A complete prompt for an AI coding agent. The agent builds `distributed-systems-kafka-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/09-distributed-systems-kafka.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `distributed-systems-kafka-course.html` on a new branch, `distributed-systems-kafka-course` |
| **Length** | 70 sessions of about 60 minutes, about 8 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | C · Senior back-end and data depth (course 1 of 3) |
| **Why it pays** | Distributed-systems engineers are among the five best-paid software titles in Ireland (€133,474) and the Netherlands (€130,086) on Levels.fyi; over 80% of Fortune 100 companies use Kafka. Sources: [Levels.fyi Ireland](https://www.levels.fyi/t/software-engineer/locations/ireland), [Apache Kafka](https://kafka.apache.org/) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a staff engineer who has built and operated event-streaming platforms in production: Kafka clusters carrying payments and logistics events, change-data-capture pipelines, stream processors with state, and the on-call rota that goes with them. You have also implemented consensus and replication code, read the Raft and Dynamo papers closely, and debugged clock-skew and split-brain incidents. You interview distributed-systems and back-end candidates for product companies in India and Europe. Teach theory as the reason behind every Kafka setting, and prove every claim with a test, a failure you inject or a log you read.

### A2. What you are building

"Distributed Systems and Event Streaming with Apache Kafka" takes a Java back-end developer who has used Kafka through a framework, or not at all, to the level of an SDE-2 or senior back-end engineer who can explain why distributed systems fail, design event-driven systems that stay correct under failure, and run Kafka 4.x in production. The first third teaches the theory interviewers probe (failure models, clocks, replication, consistency models, Raft, distributed transactions), each with a Java simulation. The rest goes deep into Kafka: KRaft, the log, replication, producers and consumers, transactions, compaction, share groups, schemas, Connect and Debezium, Kafka Streams and Flink, event-driven patterns and operations. Every Kafka lab runs on the learner's laptop with Docker Compose and Java, and most end with a verifier that counts lost and duplicated records.

| Item | Value |
|---|---|
| Output file | `distributed-systems-kafka-course.html` |
| Storage key | `kafka-course:v1` |
| Branch name | `distributed-systems-kafka-course` |
| Course length | 70 sessions of about 60 minutes (about 70 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 8 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science), currently in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company engineering role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA every day in the separate DSA course, so every session must fit in about 60 minutes.

- What helps: strong Java for clients, simulations and Kafka Streams; SQL transactions and isolation give a head start on consistency models and on why the outbox exists; if he has done the Java Backend: Spring Boot and Microservices course, he has already used `KafkaTemplate`, `@KafkaListener` and dead-letter topics.
- Expected gaps: the theory behind the settings (why `acks=all` needs `min.insync.replicas`, why wall clocks break last-writer-wins, why two-phase commit blocks); reading Kafka's internals (segments, high watermark, leader epochs, the metadata log); consumer-group behaviour under rebalances; what "exactly once" covers and what it does not; schema evolution rules; stateful stream processing; operating a secure, observed cluster.
- Assumptions: Windows 11 with WSL 2 and Docker; 16 GB RAM recommended for the three-node cluster plus Connect, PostgreSQL and a registry; 8 GB works with the single-node profile built on the `apache/kafka-native` image; the iPhone is for reading, simulators, quizzes and flashcards. The System Design course is helpful but not required; this course owns distributed-systems depth and points there for general building blocks.
- Budget: free tools only, and every lab runs locally with no cloud account. Optional and clearly marked: the Confluent Certified Developer for Apache Kafka (CCDAK) exam fee; managed trials (Confluent Cloud, Amazon MSK Serverless) are never required.

### A4. Job-ready outcomes

By the end, the learner can:

1. Explain failure models, partial failure and unreliable networks, and design timeouts, retries with jitter and idempotency so that retries never double an effect.
2. Order events with Lamport, vector and hybrid logical clocks, explain why wall-clock last-writer-wins loses data, and choose per-key ordering deliberately.
3. Compare single-leader, multi-leader and leaderless replication, reason about quorums, and tell linearizability, serializability and eventual consistency apart in a recorded history.
4. Explain Raft's leader election, log replication, safety rules and membership changes, implement its core in Java against a test harness, and say how KRaft uses it.
5. Explain two-phase commit and why it blocks, and design sagas with compensations, outboxes and idempotent consumers instead.
6. Run a three-node KRaft cluster locally, read its segment, index and metadata files, and predict exactly what each combination of `acks`, `min.insync.replicas` and unclean election loses under a broker failure.
7. Tune producers (batching, linger, compression, idempotence) and consumers (poll loop, threading, commits, lag) with measured results, and explain rebalances under the classic and KIP-848 consumer protocols.
8. Build exactly-once read-process-write pipelines with transactions, state precisely what they do not cover, and choose between consumer groups and share groups (Queues for Kafka).
9. Evolve Avro or Protobuf schemas safely under registry compatibility rules, and stream database changes with Debezium, including an outbox router.
10. Build and test stateful Kafka Streams applications (joins, windows, state stores, interactive queries) and explain when Flink is the better tool.
11. Size, secure (TLS, SASL, ACLs), monitor and replicate (MirrorMaker 2) a Kafka deployment, run a failure drill, and choose between Kafka, RabbitMQ, Pulsar, Redpanda, NATS and managed services with clear trade-offs.
12. Answer distributed-systems and Kafka interview questions at SDE-2 and senior depth, and walk through an event-driven capstone in 10 minutes.

Target job titles: in India, Backend Engineer or SDE-2 (Java, event-driven), Senior Software Engineer (distributed systems), Data Platform or Streaming Engineer, and Kafka Platform Engineer at product companies, fintechs and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Backend Engineer (event-driven) and Distributed Systems Engineer in Ireland and the Netherlands, Softwareentwickler Backend (Kafka) in Germany, and SDE II or L5 equivalents for a Big Tech internal transfer.

What postings and interviewers check (December 2026):

- Indian back-end postings pair Java microservices with Kafka; data-platform postings ask for Kafka with Flink and CDC (Debezium or Kafka Connect); senior postings add distributed-systems fundamentals, high availability and concurrency.
- Interview reports repeat a predictable cluster: partitions versus topics, consumer groups and how partitions map to consumers, ordering, offsets and retries, duplicates, at-least-once versus exactly-once, log compaction and idempotency (reports from SDE-1 to IC-2 level, compiled in October 2026). Senior rounds move to replication maths, exactly-once design and failure scenarios such as rebalance storms and lag at peak.
- Candidates are expected to know that Kafka 4.0 removed ZooKeeper and that current clusters run KRaft; questions on 4.x features (the new consumer protocol, share groups, tiered storage) mark current knowledge.
- Distributed-systems engineer is among the best-paid software titles in Ireland and the Netherlands on Levels.fyi (December 2026), where design rounds probe consistency and consensus directly.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Distributed-systems foundations | 1–21 (21) | Failure, time and order; replication, consistency and partitioning; consensus, locks and distributed transactions | Mixed test; diagnose three failure transcripts (clock-skew lost update, quorum misconfiguration, Raft log divergence) and fix each |
| 2. Kafka core | 22–42 (21) | KRaft and the log, replication and durability, producers and consumers, delivery semantics, transactions, compaction, share groups | Mixed test; fix a provided pipeline that loses and reorders events, proven by the verifier |
| 3. Integration and stream processing | 43–56 (14) | Schemas and registries, Kafka Connect, Debezium CDC and the outbox, Kafka Streams, Flink | Mixed test; evolve a CDC-fed schema and add a windowed metric to a running Streams app without losing state, in 45 minutes |
| 4. Event-driven architecture and operations | 57–70 (14) | Event types, event sourcing and CQRS, sagas, retries and DLQs, sizing, monitoring, security, DR, platform choice, interview drills | Final test, a 45-minute mock interview and the capstone acceptance checklist |

Session mix (70): 70 lessons in 50 sessions (30 full lessons and 40 lessons of 30 minutes, paired), 10 labs, 6 reviews and 4 checkpoints. Each module has three 60-minute lessons for the deepest ideas and four 30-minute lessons for focused mechanisms and settings. Every lab is hands-on Java with Docker Compose (Phase 1 labs are pure Java simulations), and every review and checkpoint includes a 10-minute spoken question. Project work happens inside the labs, which build P1 to P4 (A9); interview practice runs through every review and checkpoint, lessons 6.7, 9.7 and 10.7, and the final mock interview.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 12 weeks; Standard, 9 a week, about 8 weeks; Intensive, 14 a week (2 every day), 5 weeks.

### A6. Syllabus

Each module heading counts its lessons, its lab and one closing session: a review (mixed quiz across this and earlier modules, due flashcards, the weakest topic and a 10-minute spoken question) or, for a phase's last module, the phase checkpoint. A lesson marked "(30 min)" shares a session with another 30-minute lesson in the same module. Every Kafka example targets Apache Kafka 4.4 in KRaft mode and Java 25.

#### M1 · Failure, time and order (7 sessions)

Builds the mental model of partial failure, unreliable time and ordering that every later topic depends on.

- 1.1 Partial failure and failure models (30 min): crash-stop, crash-recovery, omission and Byzantine faults, grey failure, the fallacies of distributed computing, why a timeout cannot tell slow from dead, safety versus liveness properties
- 1.2 Unreliable networks and failure detection (30 min): delay, loss, reordering and duplication; full, partial and asymmetric partitions; heartbeats, timeouts and phi accrual detectors; split brain; why "just retry" can repeat work
- 1.3 Physical clocks (30 min): quartz drift, NTP and chrony, PTP, time-of-day versus monotonic clocks, leap seconds and smearing, clock jumps in VMs and containers, why last-writer-wins on wall clocks loses writes, TrueTime-style uncertainty intervals in brief
- 1.4 Logical and vector clocks: happens-before, Lamport timestamps and total order with tie-breaks, vector clocks and comparing them (before, after, concurrent), version vectors on replicas, siblings and merges, the growth problem and dotted version vectors in brief
- 1.5 Hybrid logical clocks and ordering guarantees (30 min): hybrid logical clocks (physical plus logical parts) and where databases use them, FIFO, causal and total order, total-order broadcast, why per-key order is the practical compromise, how Kafka orders within a partition
- 1.6 Retries, idempotency and delivery guarantees: at-most-once, at-least-once and effectively-once, idempotency keys and deduplication windows, naturally idempotent versus commutative operations, exponential back-off with full jitter, retry budgets and retry storms, propagating deadlines
- 1.7 Testing distributed behaviour: deterministic simulation with seeded schedulers, fault injection with Toxiproxy and `tc netem`, recording histories, Jepsen-style checkers (Knossos, Porcupine and Elle in brief), property-based tests, what a test must assert to catch a real bug
- Lab: clocks lie: three simulated nodes with skewed clocks in Java; show last-writer-wins dropping a concurrent update, switch to vector clocks that keep both siblings, then make a retried money transfer idempotent; done when the tests prove one lost update with last-writer-wins, none with vector clocks and no double transfer across three retries
- Review: mixed quiz, due flashcards and a spoken question ("why can't we just use timestamps to order events?")

#### M2 · Replication, consistency and partitioning (7 sessions)

Explains how copies of data stay in step, what guarantees each design gives, and how data is split, the ideas Kafka's own design rests on.

- 2.1 Single-leader replication: synchronous, semi-synchronous and asynchronous followers, statement, write-ahead-log and logical replication logs, adding a follower, failover, split brain, epochs and fencing, what asynchronous failover loses
- 2.2 Replication lag and session guarantees (30 min): read-your-writes, monotonic reads and consistent prefix, causal reads with tokens, PostgreSQL 19's `WAIT FOR LSN` as a real example, sticky routing and its limits
- 2.3 Multi-leader and leaderless replication: multi-leader topologies and write conflicts, last-writer-wins and merge functions, Dynamo-style N, R and W, sloppy quorums and hinted handoff, read repair, Merkle-tree anti-entropy, edge cases where quorums still return stale data
- 2.4 Consistency models: linearizability, sequential, causal and eventual consistency; serializability, snapshot isolation and strict serializability; why linearizability and serializability are different promises; reading a client history; which systems give which guarantee
- 2.5 CAP and PACELC (30 min): the precise CAP statement and what "available" means in it, partitions as a given, why "CA" is not a real option, PACELC's latency versus consistency choice, classifying systems honestly with caveats
- 2.6 CRDTs (30 min): convergence without coordination, G-counter, PN-counter, OR-set and LWW-register, state-based versus operation-based and delta CRDTs, collaborative-editing libraries (Yjs, Automerge) in brief, where CRDTs fit and where they do not
- 2.7 Partitioning (30 min): key-range versus hash partitioning, consistent hashing in brief (depth in the System Design course), hot keys and write sharding, rebalancing, partition-aware routing, secondary indexes, how Kafka partitions apply these ideas
- Lab: quorum lab: a five-replica in-process Java store on a simulated network; record client histories under several N, R and W settings with partitions, check them with the provided linearizability checker, then add read repair; done when the learner shows a non-linearizable history with R + W ≤ N and explains the one that still appears under sloppy quorums
- Review: mixed quiz, due flashcards and a spoken question ("linearizable or serializable: which does a bank balance need, and why?")

#### M3 · Consensus, locks and distributed transactions (7 sessions)

Teaches how nodes agree despite failures, using Raft in depth, and why distributed transactions push designs towards sagas.

- 3.1 The consensus problem (30 min): agreement, validity and termination, the FLP result and how timeouts sidestep it, majority quorums and why they intersect, equivalence with total-order broadcast and linearizable registers, where consensus is used (leader election, metadata, locks)
- 3.2 Raft I: leader election: follower, candidate and leader states, terms, randomised election timeouts, `RequestVote` and the voting rules, split votes, the election restriction, pre-vote and check-quorum to stop disruptive servers
- 3.3 Raft II: log replication and safety: `AppendEntries` and the consistency check, the log-matching property, the commit index and why a leader commits by counting replicas only for entries from its own term, repairing followers, what must be persisted before replying
- 3.4 Raft in production (30 min): single-server versus joint-consensus membership changes, snapshots and log compaction, linearizable reads with ReadIndex or leader leases (and the clock assumption leases make), client sessions for exactly-once commands, etcd, KRaft and RabbitMQ's Raft-based Khepri metadata store as real implementations
- 3.5 Paxos and relatives (30 min): basic Paxos (prepare, promise, accept, accepted), Multi-Paxos, ZAB in ZooKeeper, Viewstamped Replication, how Raft maps onto them, the two-minute interview answer
- 3.6 Leases, locks and fencing (30 min): leases versus locks, lock services on etcd or ZooKeeper, fencing tokens checked by the resource, why Redis-based locks fail under process pauses, idempotent workers as the alternative
- 3.7 Distributed transactions: two-phase commit (prepare, commit and the in-doubt window), coordinator failure and blocking, XA, three-phase commit in brief, Spanner- and Percolator-style transactions in one picture, why microservices choose sagas (built in M9)
- Lab: build Raft's core: implement `RequestVote` and `AppendEntries` in Java on the provided simulated network and harness (partitions, crashes, message loss); done when the 12 provided tests pass across 1,000 random seeds, including "at most one leader per term" and "committed entries survive a leader crash"
- Checkpoint: Phase 1 mixed test and a practical: diagnose three failure transcripts (a clock-skew lost update, a quorum misconfiguration and a Raft log divergence), name the violated property in each and fix it

#### M4 · Kafka architecture: KRaft, the log and replication (7 sessions)

Opens Kafka up: how the cluster agrees on metadata, how a partition is stored, and exactly when a record is safe.

- 4.1 Kafka in one picture (30 min): log versus queue, topics, partitions, brokers, producers and consumer groups, what Kafka is good and bad at, the 4.x line (KRaft only since 4.0, 4.4 current), the `apache/kafka` and `apache/kafka-native` images
- 4.2 KRaft: controllers and the metadata log: controllers and brokers, `__cluster_metadata` as a Raft log, the active controller, voters and observers, combined versus isolated mode, dynamic quorums, `node.id` (with `broker.id` deprecated in 4.4), `kafka-metadata-quorum.sh`, `metadata.version` and feature levels
- 4.3 Partitions, keys and order (30 min): the partition as the unit of order and parallelism, the default partitioner (murmur2 on keys, sticky batches for records without keys), choosing keys, hot partitions, what breaks when partitions are added
- 4.4 Inside a partition (30 min): segment files, offset and time indexes, leader-epoch checkpoints, append-only writes, the page cache and zero-copy `sendfile`, retention by time and size, segment rolling, reading files with `kafka-dump-log.sh`
- 4.5 Replication: leaders, followers, the ISR and the high watermark: fetch-based replication, log end offset and high watermark, `replica.lag.time.max.ms`, ISR shrink and expand, leader epochs and truncation after failover, why consumers only read below the high watermark
- 4.6 Durability settings: `acks=0`, `1` and `all`, `min.insync.replicas` and `NotEnoughReplicas`, replication factor 3 with a minimum ISR of 2, unclean leader election and what it discards, eligible leader replicas (KIP-966) status, why Kafka relies on replication rather than `fsync`, rack-aware placement and fetching from the closest replica (KIP-392)
- 4.7 Tiered storage and diskless topics (30 min): KIP-405 tiered storage, `remote.storage.enable`, local versus total retention, remote-storage plugins, delayed upload (KIP-1241), the 4.3.2 retention data-loss fix as an upgrade lesson, diskless topics (KIP-1150 accepted, not yet generally available)
- Lab: break it on purpose: start a three-node KRaft cluster in Compose, inspect segment and index files, then run a sequence-numbered producer and a verifier while killing, pausing and isolating brokers under four durability settings; done when a table shows lost and duplicated records per setting and each loss is explained with the high watermark and the ISR
- Review: mixed quiz, due flashcards and a spoken question ("you set `acks=all`; how did you still lose a record?")

#### M5 · Producers and consumers in depth (7 sessions)

Shows how clients really behave, so the learner can tune throughput and latency and keep groups stable.

- 5.1 The producer send path: serialisers, the partitioner, the record accumulator and sender thread, `batch.size`, `linger.ms` (5 ms by default since 4.0), compression (gzip, snappy, lz4, zstd), `buffer.memory`, `max.block.ms`, `delivery.timeout.ms`, callbacks, measuring with `kafka-producer-perf-test.sh`
- 5.2 Idempotent producer and ordering (30 min): producer IDs and sequence numbers, `enable.idempotence` on by default, `max.in.flight.requests.per.connection` up to 5, retries, order within a partition, fatal errors and when to recreate the producer
- 5.3 The consumer poll loop: `poll`, fetch settings, `max.poll.records`, `max.poll.interval.ms`, heartbeats and session time-outs, threading models (one consumer per thread, or a worker pool with `pause` and `resume`), `wakeup` and clean shutdown, asynchronous bootstrap resolution (KIP-909)
- 5.4 Consumer groups and rebalancing: the classic protocol (eager and cooperative-sticky assignors), static membership, rebalance storms; the consumer group protocol from KIP-848 (`group.protocol=consumer`, server-side assignors, incremental reconciliation, assignment epochs); the KIP-1274 path to removing the classic protocol from the Java consumer
- 5.5 Offsets, commits and replay (30 min): `__consumer_offsets`, auto-commit pitfalls, `commitSync` versus `commitAsync`, committing after processing, storing offsets with results in a database, `auto.offset.reset`, seeking by offset and timestamp, replaying safely
- 5.6 Consumer lag and scaling (30 min): lag in records and in time, `kafka-consumer-groups.sh`, exporters and client metrics (KIP-714), partition count as the ceiling on parallelism, slow consumers versus hot partitions
- 5.7 Spring for Apache Kafka (30 min): `KafkaTemplate`, `@KafkaListener`, containers and ack modes, `DefaultErrorHandler` with back-off and `maxRecoveryFailures` (4.2), `@RetryableTopic` and dead-letter topics, observation, the 2026 header-mapping CVEs and trusted packages
- Lab: tune and rebalance: measure producer throughput and p99 across batch, linger and compression settings, then run a six-member consumer group (plain Java and Spring Kafka) while adding and killing members under the classic and consumer protocols; done when the throughput table and the measured pause per rebalance for both protocols are recorded and explained
- Review: mixed quiz, due flashcards and a spoken question ("your consumer group rebalances every few minutes at peak; what do you check?")

#### M6 · Delivery semantics, transactions, compaction and share groups (7 sessions)

Separates the guarantees Kafka gives from the ones it does not, and adds compacted topics and queue-style consumption.

- 6.1 Delivery semantics end to end (30 min): where duplicates and losses come from (producer retries, consumer crashes, rebalances, commit order), at-most-once, at-least-once and effectively-once pipelines, idempotent consumers as the default answer
- 6.2 Kafka transactions: `transactional.id`, the transaction coordinator and `__transaction_state`, `initTransactions`, epochs and zombie fencing, commit and abort markers, `isolation.level=read_committed` and the last stable offset, transaction protocol version 2 (KIP-890), hanging transactions and time-outs
- 6.3 Exactly-once read-process-write: consume-transform-produce with `sendOffsetsToTransaction` and group metadata, `exactly_once_v2` in Kafka Streams, what exactly-once does not cover (database writes, HTTP calls, SMS), the outbox and idempotent sinks instead, throughput cost
- 6.4 Retention and log compaction: `cleanup.policy` delete, compact or both; the log cleaner and dirty ratio; `min.compaction.lag.ms`; tombstones and `delete.retention.ms`; compacted topics as tables and changelogs; key design for compaction; what compaction never promises
- 6.5 Queues for Kafka: share groups (30 min): KIP-932 share groups (production-ready since 4.2), acquisition locks and delivery counts, `ACCEPT`, `RELEASE`, `REJECT` and `RENEW`, `KafkaShareConsumer`, share-group dead-letter queues (KIP-1191, 4.4), lag metrics, share groups versus consumer groups versus a queue broker
- 6.6 Topic and event design (30 min): one event type per topic or several, keys for order, sizing partition counts from throughput and consumer parallelism, headers, naming conventions, retention per use case, a first look at schema evolution
- 6.7 Choosing guarantees by use case (30 min): a drill picking settings, consumer pattern and verification for five DakLine flows (cash-on-delivery payments, SMS alerts, scan events, ETA updates, analytics), defended aloud against "what if this crashes here?"
- Lab: exactly once, really?: a Java read-process-write app turning COD collections into ledger records with transactions, killed repeatedly mid-batch, checked by a verifier reading `read_committed` and `read_uncommitted`; then a share-group worker pool with one poison record and `share.version=2`; done when `read_committed` shows zero duplicates, `read_uncommitted` shows some, and the poison record lands alone in the DLQ
- Checkpoint: Phase 2 mixed test and a practical: diagnose and fix a provided pipeline (`acks=1`, auto-commit, records without keys, idempotence off) that loses and reorders events, and prove the fix with the verifier

#### M7 · Schemas, Kafka Connect and change data capture (7 sessions)

Moves data into and out of Kafka safely: contracts that evolve without breaking consumers, connectors instead of hand-written glue, and change data capture that makes the outbox practical.

- 7.1 Serialisation formats and data contracts (30 min): JSON, Avro, Protobuf and JSON Schema compared on size, speed, typing and code generation; the registry wire format (magic byte, schema ID, payload); specific versus generic records; headers versus payload; a schema as a contract between teams
- 7.2 Schema registries and compatibility: subjects and naming strategies; BACKWARD (the default), FORWARD, FULL and transitive modes; safe and unsafe changes in Avro and Protobuf (defaults, aliases, enums, field numbers, `reserved`); which side deploys first; Confluent Schema Registry (Confluent's community licence) versus Apicurio Registry 3 and Karapace (Apache 2.0); compatibility checks in CI; patching after the 2026 registry advisories
- 7.3 Kafka Connect architecture: workers, connectors, tasks, converters and single message transforms (SMTs); distributed mode; internal topics and the 4.4 switch `internal.topics.automatic.creation.enable` (KIP-1209); the REST API; task rebalancing; error tolerance and sink dead-letter queues; exactly-once source connectors (KIP-618); plugin isolation
- 7.4 Change data capture with Debezium: log-based CDC versus polling (missed deletes and intermediate states), PostgreSQL logical decoding with `pgoutput`, publications and replication slots, snapshots, the change-event envelope (`before`, `after`, `op`, `source`), tombstones, per-key order, WAL growth behind an idle slot, heartbeats, Debezium 3.8 on Connect versus Debezium Server
- 7.5 The outbox with Debezium (30 min): the dual-write problem (pattern depth in the System Design course), an outbox table written in the business transaction, the outbox event router SMT, topic routing and keys for order, outbox clean-up, event IDs for consumer deduplication, polling versus CDC relays
- 7.6 Connectors in practice (30 min): the JDBC sink with upserts, choosing connectors by licence and maintenance, converters per connector, everyday SMTs and predicates, external schemas in `JsonConverter` (KIP-1054), when a small Streams job beats a chain of SMTs
- 7.7 Operating Connect (30 min): task states and restarts through the REST API, reading and resetting connector offsets (KIP-875), the allowlist client-override policy (KIP-1188), secrets through config providers, securing the REST API, scaling tasks, upgrading plugins safely
- Lab: shipments to a contract: PostgreSQL 19 `shipments` and `outbox` tables, Debezium publishing Avro through the outbox router to Apicurio Registry 3 (Confluent Schema Registry in a tab) and a JDBC sink, then a compatible and a breaking schema change; done when 1,000 inserts, updates and deletes arrive in order per key, the compatible change causes no consumer errors, the registry rejects the breaking one, and a connector stopped for 10 minutes resumes with no gaps
- Review: mixed quiz, due flashcards and a spoken question ("a consumer team says your new schema broke them; how do you stop it happening again?")

#### M8 · Stream processing: Kafka Streams and Flink (7 sessions)

Teaches stateful processing on Kafka (tables, joins, windows and recoverable state) and introduces Flink for the jobs Kafka Streams fits poorly.

- 8.1 Stream-processing concepts (30 min): the stream-table duality; event, ingestion and processing time; late and out-of-order events; tumbling, hopping, sliding and session windows; watermarks versus grace periods; stateless versus stateful operators; where Kafka Streams, Flink and ksqlDB sit
- 8.2 Kafka Streams fundamentals: topologies, `StreamsBuilder`, KStream, KTable and GlobalKTable, stateless operations, repartition topics after key changes, tasks, threads and partitions, `application.id`, the classic rebalance versus the streams protocol (KIP-1071, GA in 4.2 with a limited feature set), the Processor API
- 8.3 Joins (30 min): stream-stream joins with windows; stream-table, table-table and foreign-key joins; GlobalKTable joins and the 4.4 joiner that sees both keys (KIP-1340); co-partitioning rules; versioned stores for temporal joins
- 8.4 Aggregations, windows and state stores: `count`, `reduce` and `aggregate`, windowed aggregations with grace, `suppress` versus emit-final, RocksDB and in-memory stores, changelog topics and restoration, standby and warm-up replicas, transactional state stores (KIP-892, `enable.transactional.statestores`, off by default in 4.4), interactive queries with IQv2
- 8.5 Exactly-once and errors in Kafka Streams (30 min): `exactly_once_v2` and its cost; deserialisation, processing and production exception handlers; DLQ records from handlers (KIP-1034); replacing failed threads; naming operators so that topology changes keep their state; changes that force an application reset
- 8.6 Apache Flink for Kafka engineers: when Flink fits better (large state, rich event-time logic, SQL users, non-Kafka sources), JobManager, TaskManagers, slots and parallelism, the DataStream API and Flink SQL, the Kafka source and sink, checkpoints, savepoints and two-phase-commit sinks, Flink CDC in brief, a Kafka Streams versus Flink decision table
- 8.7 Testing and observing stream applications (30 min): `TopologyTestDriver` with test topics and `advanceWallClockTime`, Testcontainers integration tests, seeded randomised tests for aggregations, end-to-end latency, lag per task, restoration time, bounding RocksDB memory, a pre-release checklist
- Lab: late scans per hub: a Streams app joins scan events with a compacted hubs table and the M7 shipments topic, counts late scans per hub in 15-minute windows with grace and suppression, and serves them through interactive queries under `exactly_once_v2`, then the count is rebuilt in Flink SQL; done when the `TopologyTestDriver` tests pass, killing an instance mid-window gives the same final counts as an uninterrupted run, and Flink and Kafka Streams agree on a replayed day
- Checkpoint: Phase 3 mixed test and a practical: evolve a CDC-fed schema and add a windowed metric to the running Streams app without losing state, in 45 minutes

#### M9 · Event-driven architecture patterns (7 sessions)

Turns the mechanisms into designs: which events to publish, how to derive state and read models, and how to keep a multi-step business process correct when parts of it fail.

- 9.1 Events, commands and contracts (30 min): events, commands and queries; domain versus integration events; event notification versus event-carried state transfer and what each does to coupling; CloudEvents attributes; past-tense names; topic ownership; AsyncAPI 3 for event APIs
- 9.2 Event sourcing: the event log as the source of truth, aggregates and command handlers, optimistic concurrency with expected versions, replay and snapshots, upcasting, erasure under GDPR and India's DPDP Act (crypto-shredding), why Kafka alone is a poor per-aggregate event store (no conditional append), when it is overkill
- 9.3 CQRS and read models (30 min): separate write and read models, projections into PostgreSQL or a search index, hiding visible lag (version tokens and the M2 session guarantees), idempotent projections keyed by event ID and version, rebuilding a projection from offset zero, compacted topics as read models
- 9.4 Sagas: choreography versus orchestration: long-running business transactions, compensations (reverse a COD credit, release a delivery slot), semantic locks, the hidden coupling of choreography, an orchestrator as a persisted state machine over Kafka, timeouts and stuck sagas, idempotent steps with an inbox table, when Temporal or Camunda pays off
- 9.5 Retries, dead-letter topics (DLTs) and poison messages: retriable versus non-retriable errors, blocking retries versus delayed retry topics and what they do to per-key order, dead-letter records with diagnostic headers, redrive runbooks, share-group DLQs versus retry topics, alerts on DLQ growth, back-pressure with `pause` and `resume`
- 9.6 Evolving events over years (30 min): versioning strategies (optional fields, new event types, versioned topics), upcasters, contract tests for messages, deprecating an event safely, data contracts with owners, event catalogues
- 9.7 Designing an event-driven flow (30 min): a timed drill designing DakLine's parcel lifecycle from booking to COD settlement (events, topics, keys, partitions, schemas, consistency per step, failures), defended aloud against "what if this consumer is down for an hour?"
- Lab: COD settlement saga: delivery, COD-wallet and seller-payout services in Java with an orchestrator over Kafka, the M7 outbox, inbox tables, retry topics, a DLT and a CQRS settlement view, under a chaos script that kills services, duplicates messages and stalls payouts; done when 2,000 deliveries settle with zero double payouts, every failed payout is compensated or parked in the DLT and redriven, and the read model equals the ledger after a full replay
- Review: mixed quiz, due flashcards and a spoken question ("choreography or orchestration for COD settlement, and what happens when payouts are down for an hour?")

#### M10 · Operating Kafka and choosing a platform (7 sessions)

Prepares the learner to size, secure, watch, replicate and upgrade a cluster, to choose a platform, and to explain those choices under interview pressure.

- 10.1 Capacity planning and partition counts: partitions from target throughput over per-partition producer and consumer throughput, headroom (adding partitions moves keys), disk as ingress × retention × replication factor, network per consumer group, page cache, partitions per broker, rack awareness, quotas, a worked estimate for DakLine's Diwali peak
- 10.2 Monitoring and alerting (30 min): `UnderReplicatedPartitions`, `UnderMinIsrPartitionCount`, `OfflinePartitionsCount`, `ActiveControllerCount`, request latency and idle ratios; client signals (`record-error-rate`, `records-lag-max`, rebalance rate); share-group lag; lag in time; the JMX exporter with Prometheus and Grafana; paging versus tickets (SLOs in the SRE course)
- 10.3 Security: TLS, SASL and ACLs: listeners and the security protocol map, TLS and mutual TLS, SASL/SCRAM, OAUTHBEARER with OIDC (client assertion from 4.3, KIP-1258), the KRaft `StandardAuthorizer`, ACLs on topics, groups, transactional IDs and the cluster, prefixed ACLs, `super.users`, controller listeners, quotas, JDK patching (the November 2026 "Java4Shell" advisory), encryption at rest
- 10.4 Replication across clusters and disaster recovery (30 min): why stretch clusters are rare, MirrorMaker 2 (connectors, replication policies, offset translation and its gaps), active-passive versus active-active, failover and failback runbooks, measured RPO and RTO, broker-native cluster mirroring (KIP-1279, in development for 4.5), Confluent Cluster Linking and Redpanda Shadowing
- 10.5 Day-to-day operations (30 min): rolling upgrades, `metadata.version` and `kafka-features.sh`, the 4.4 storage-format rule (KIP-1170), partition reassignment with throttles, Cruise Control in brief, cordoning log directories (KIP-1066), adding and removing controllers (KIP-853, KIP-1312), tiered-storage operations, Strimzi in brief (depth in the Docker and Kubernetes course), a runbook template
- 10.6 Choosing a platform: Kafka compared with RabbitMQ (quorum queues on Raft, streams), Pulsar (brokers over BookKeeper, multi-tenancy, the 5.0 LTS line), Redpanda (the Kafka API in C++, Raft per partition, a Community Edition free up to 50 cores per organisation) and NATS JetStream; Amazon MSK (Standard, Express, Serverless), Confluent Cloud (IBM-owned since March 2026) and Azure Event Hubs (a Kafka endpoint with gaps by tier); object-storage designs (WarpStream, AutoMQ, KIP-1150); a decision matrix with licence and monthly cost in rupees
- 10.7 Interview drills (30 min): 20 high-frequency questions answered aloud with diagrams, two timed troubleshooting walkthroughs and the 10-minute capstone pitch, recorded and self-scored with the A10 rubric
- Lab: game day: secure the three-node cluster (TLS, SCRAM users, per-service ACLs), add the JMX exporter, Prometheus and Grafana with lag-in-time alerts, mirror to a single-node DR cluster with MirrorMaker 2, then run scripted faults (broker loss, a full disk, a lag spike, primary-site loss); done when an unauthorised client is refused, each alert fires in time, consumers move to the DR cluster with RPO and RTO measured, and duplicates after failback are counted and explained
- Checkpoint: final mixed test, a 45-minute mock interview scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| JDK | Java 25 LTS (Eclipse Temurin) at a build that fixes CVE-2026-114938; Kafka clients and Streams need Java 11 or later, brokers, Connect and tools Java 17 or later |
| Kafka | Apache Kafka 4.4.x in KRaft mode: `apache/kafka` for the cluster, Connect and CLI tools; `apache/kafka-native` for the low-memory single node |
| Libraries | `kafka-clients`, `kafka-streams` and `kafka-streams-test-utils` 4.4.x; Spring for Apache Kafka 4.2 in lesson 5.7 and the Spring tabs of the M9 lab |
| Integration | Kafka Connect 4.4, Debezium 3.8 for PostgreSQL, Apicurio Registry 3 (Confluent Schema Registry in a tab), Avro and Protobuf Maven plugins, PostgreSQL 19 |
| Stream processing | Kafka Streams 4.4; Flink on the newest line that the Flink Kafka connector supports (connector 5.1.0 with Flink 2.3 at the time of writing; Flink 2.4.0 is the latest release) |
| Build and tests | Maven through `./mvnw` (Gradle tabs where commands differ), JUnit 6, AssertJ, Testcontainers 2, Awaitility |
| Faults and observation | Toxiproxy, `tc netem`, `docker pause`, kcat, the Prometheus JMX exporter, Prometheus, Grafana |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a `.wslconfig` memory cap (6 GB on an 8 GB laptop, 10 GB on 16 GB); code under `~/dakline`, never under `/mnt/c`; the JDK through SDKMAN!; Docker Desktop with the WSL 2 back end, or Docker Engine inside WSL; then `docker run hello-world` and a single-node Kafka smoke test. macOS: Homebrew, SDKMAN!, a Docker-compatible runtime and arm64 images. Linux: native Docker Engine. OS tabs appear only where commands differ; `tc netem` needs the `NET_ADMIN` capability everywhere.

Compose profiles in `labs/infra/compose.yaml`: `single` (one `apache/kafka-native` node for 8 GB laptops), `cluster` (three combined controller-and-broker nodes, plus an isolated-mode variant in M4), `connect` (Connect, PostgreSQL, registry), `flink`, `obs` (exporter, Prometheus, Grafana) and `dr` (a second cluster with MirrorMaker 2). Each lab states its profiles and their measured memory.

Guardrails: everything runs locally, so the costs are RAM, disk and battery. Labs use small retention and segment sizes, end with `docker compose down -v`, and drop Debezium replication slots in clean-up (an abandoned slot makes PostgreSQL keep WAL until the disk fills); check `docker system df` weekly. No cloud account is needed. Before any optional managed trial, a "Watch out" callout asks for a budget alert, warns that clusters bill hourly even when idle, and says to delete them the same day (teardown in the AWS Cloud Architecture course).

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `compose.yaml` or its profiles, `verify.sh`, `verify.ps1` and `expected-output.txt`. Shared code:

- `labs/simnet/`: a seeded, deterministic simulator of delay, loss, duplication, partitions, crashes, pauses and clock skew for Phase 1.
- `labs/verifier/`: reads output topics as `read_committed` or `read_uncommitted`, reports lost, duplicated and out-of-order records per key, and ends with PASS or FAIL.
- `labs/chaos/`: kills, pauses and isolates containers or adds Toxiproxy latency, logging each fault with a timestamp.
- `labs/infra/`: the Compose profiles, a local certificate-authority script for TLS, and exporter configuration.

In-browser execution: none for Java or Kafka, because the labs need a JVM, sockets and Docker. Widgets are JavaScript implementations of documented models: the Raft, vector-clock and windowing widgets share rules with the lab code and are checked against it (A13), and the batching, rebalance and ISR widgets are labelled "Simulated (calibrated from a recorded run)". A pasted verifier summary counts as "Self-checked (local run)".

### A8. Interactive widgets for this course

1. Partition log and offset visualiser: partition strips of numbered cells with segments, the log end offset, the high watermark, the last stable offset, committed offsets, retention and compaction. The learner produces keyed records, commits, writes tombstones and runs the cleaner, predicting offsets and what a `read_committed` consumer sees; feedback names the first wrong prediction and its rule. Real offset and compaction rules; segments are simplified and labelled so.
2. Producer batching simulator: records of adjustable rate, size and key skew pass through the partitioner, batches and sender, with controls for `batch.size`, `linger.ms`, compression, in-flight requests and broker latency, and charts of batch fill, throughput and p50 and p99 latency. The learner first picks settings for a stated target. Simulated with a documented queueing model calibrated to the M5 recording.
3. Consumer-group rebalance animation: six consumers on 12 partitions under the classic eager, classic cooperative-sticky and KIP-848 protocols. The learner adds, kills, pauses (a long GC) or restarts members, with or without static membership, and predicts which partitions pause; a timeline shows pauses, generations or epochs and `max.poll.interval.ms` breaches. Simulated, calibrated from the M5 recording.
4. ISR and acks failure simulator: a three-replica partition with log end offsets, the high watermark and the ISR, plus settings for `acks`, `min.insync.replicas`, unclean election and replica lag. The learner schedules failures (kill the leader, slow a follower, isolate a broker) and predicts acknowledged, lost and duplicated records; feedback replays the step that lost data. Simulated; it must reproduce every recorded M4 durability scenario.
5. Raft simulator: five servers with terms, roles, logs, commit indexes and randomised timers. The learner crashes servers, partitions the network, drops messages, submits commands and steps through `RequestVote` and `AppendEntries` one message at a time; a panel states each safety property in text, and a "planted bug" switch (committing an old-term entry by count) shows the violation it causes. Real Raft rules, compared with the M3 harness on shared seeds.
6. Vector-clock playground: three to five processes on a space-time diagram. The learner adds events and messages and labels pairs as before, after or concurrent before the reveal, with Lamport and vector timestamps side by side; a replica mode shows concurrent writes as siblings and last-writer-wins on skewed clocks dropping one. Real algorithms, checked against the M1 lab code.
7. Exactly-once walkthrough: one consume-transform-produce cycle stepped from `initTransactions` through `sendOffsetsToTransaction` to commit markers and `read_committed` reads, showing the coordinator, producer epochs and the last stable offset. The learner injects a crash, a zombie instance or an HTTP call, and predicts what consumers and the external system see; feedback states what exactly-once covered and what it did not. Simulated from the documented protocol, including KIP-890.
8. Outbox and saga flow simulator: DakLine's COD settlement through the outbox, Debezium, Kafka, the orchestrator, the wallet and payout services, retry topics and the DLT, with toggles for idempotent consumers, the inbox, and choreography versus orchestration. The learner injects a crash after commit, a duplicate, a timeout or a payout outage, then checks the ledger, read model and saga log. Simulated, cross-checked against the M9 chaos test.
9. Window and watermark visualiser: out-of-order events on an event-time axis. The learner picks a window type and a grace period or watermark delay, then predicts where each late event lands (or that it is dropped) and when `suppress` or emit-final releases a result. Real windowing arithmetic, matched to `TopologyTestDriver` output from the M8 lab.
10. Sizing calculator: throughput, record size, peak factor, retention, replication factor and consumer groups give partitions, brokers, disk, network and a rough monthly cost in rupees, each with its formula, after the learner commits an estimate. Real arithmetic; prices are dated and sourced.

### A9. Portfolio projects

All four projects use DakLine, are built mainly in the labs, and publish measurements, because interviewers for these roles ask how each claim was verified.

#### P1 · KVRaft: a Raft-replicated key-value store (M1, M2, M3)

- Problem and features: DakLine's hub configuration must survive crashes and network splits. A small linearizable key-value store: Raft from the M3 lab, client sessions, snapshots, ReadIndex reads, the `simnet` network and a history checker. Stack: Java 25 and JUnit 6, no consensus library.
- Milestones: M1 (network, clocks and idempotent retries), M2 (histories and the linearizability checker), M3 (Raft, sessions and snapshots).
- Acceptance: harness tests pass on 10,000 random seeds; no violation in 500 recorded histories with partitions and crashes; a planted old-term commit bug is caught within 1,000 seeds; throughput is recorded. Stretch: membership changes; a TCP transport across three processes.
- Publish: README with the design, safety arguments, a state diagram, seed counts and known gaps.
- Resume bullets: "Implemented Raft in Java 25 with client sessions and snapshots, validated across [N] randomised fault schedules with zero linearizability violations." "Built a deterministic network simulator that replays distributed bugs from a seed, cutting diagnosis time from [X] to [Y] minutes."

#### P2 · Kafka under failure: a durability and performance study (M4, M5, M6)

- Problem and features: arguments about settings end with numbers. A reproducible repository runs the cluster, a sequence-numbered producer and the verifier under scripted faults and load, across durability settings, producer tuning, both rebalance protocols, transactions and share groups. Stack: Java 25, Kafka 4.4, Compose, Toxiproxy, Prometheus.
- Milestones: M4 (durability table), M5 (throughput and rebalance tables), M6 (exactly-once and share-group results).
- Acceptance: one command reproduces every table from a fresh clone; each loss or duplicate is explained with the high watermark, the ISR or the commit order; the recommended settings lose no acknowledged record in 20 fault runs; rebalance pauses are reported as medians with their spread. Stretch: rerun the suite on Redpanda and report the differences.
- Publish: README with method, hardware, tables, charts and a one-page "settings we recommend and why".
- Resume bullets: "Measured Kafka durability under [N] injected failure scenarios: zero lost acknowledged records with the recommended settings against [X] with `acks=1`." "Raised producer throughput from [A] to [B] records per second at a p99 under [C] ms by tuning batching and compression, with reproducible benchmarks."

#### P3 · Shipment change stream: CDC and stateful processing (M7, M8)

- Problem and features: every shipment change must leave the database safely and feed live hub metrics: Debezium CDC with the outbox router, registry-governed Avro checked in CI, a Kafka Streams app with joins, windows and interactive queries, and a Flink SQL comparison. Stack: PostgreSQL 19, Connect, Debezium 3.8, Apicurio Registry 3, Kafka Streams 4.4, Flink.
- Milestones: M7 (CDC, outbox and schemas), M8 (Streams app and Flink job).
- Acceptance: no lost or reordered changes per key across 10,000 changes, through a connector restart and a Streams crash; a breaking schema change fails CI; restored state matches an uninterrupted run; commit-to-metric p99 is recorded at a stated rate. Stretch: restoration with transactional state stores on and off; a Flink savepoint upgrade.
- Publish: README with a data-flow diagram, the schema evolution log, restoration times and the Streams versus Flink table.
- Resume bullets: "Built a Debezium and Kafka Streams pipeline that delivered [N] database changes with zero loss through connector restarts and instance crashes." "Cut state restoration after a crash from [X] to [Y] seconds with standby replicas and [persistent volumes or transactional state stores]."

#### P4 · Capstone: DakLine parcel and COD platform (M7, M8, M9, M10)

- Problem and features: track every parcel and settle every COD rupee exactly once, even when a broker, a service or a site fails: idempotent scan ingestion, the CDC outbox, ETA and late-scan streams, the COD saga, CQRS views, a secured and monitored cluster, MirrorMaker 2 to a DR cluster and a game-day script. Stack: Java 25, Kafka 4.4, Connect, Debezium, Kafka Streams, PostgreSQL 19, Prometheus, Grafana, Compose.
- Milestones: the M7, M8, M9 and M10 labs; the final checkpoint runs the acceptance checklist.
- Acceptance: one command starts the stack; across 10,000 parcels with injected faults there are no lost scans and no double COD payouts; settlement views equal the ledger after a full replay; scan-to-ETA p99 stays under 2 seconds at the measured sustainable rate (rate and hardware recorded); failover RPO and RTO are measured against the runbook's targets; a 10-minute pitch is recorded. Stretch: share groups for the SMS-alert workers; Strimzi on a local kind cluster.
- Publish: README (container diagram, event catalogue, topic plan, ADRs, test strategy, chaos and game-day results, RPO and RTO, limitations), dashboards as JSON and a 3-minute demo script.
- Resume bullets: "Built an event-driven parcel and COD platform on Kafka 4.4 that handled [N] events per second with zero lost scans and zero double payouts under injected failures." "Ran a scripted disaster-recovery drill with MirrorMaker 2, measured an RPO of [X] seconds and an RTO of [Y] minutes, and wrote the runbook."

### A10. Interview preparation

Question bank: at least 180 original questions, each with a model answer, why it works, two follow-ups with short answers, difficulty, type (concept, numeric, design, troubleshooting, behavioural), level (SDE-1, SDE-2, senior) and "how often asked" from dated reports.

| Category | Count |
|---|---|
| Failure, time, clocks and retries | 18 |
| Replication, consistency models and partitioning | 20 |
| Consensus, Raft, locks and distributed transactions | 17 |
| Kafka architecture, KRaft, storage and replication | 22 |
| Producers, consumers and consumer groups | 22 |
| Delivery semantics, transactions, compaction and share groups | 18 |
| Schemas, Connect and CDC | 12 |
| Stream processing | 15 |
| Event-driven patterns | 15 |
| Operations, security, DR and platform choice | 15 |
| Behavioural and project stories | 6 |

#### Must-include questions

1. Why can a node not tell a slow peer from a dead one, and what follows for timeouts and retries?
2. Why does last-writer-wins on wall clocks lose data, and what do Lamport and vector clocks add?
3. How do you make a retried money transfer idempotent end to end?
4. Explain N, R and W. Does R + W > N guarantee linearizability?
5. Linearizability or serializability: which does a COD wallet balance need, and why?
6. State CAP precisely. Why is "CA" not a real option, and what does PACELC add?
7. Walk through a Raft election. What prevents two leaders in one term?
8. Why may a Raft leader not commit an earlier-term entry by counting replicas?
9. Why do distributed locks need fencing tokens?
10. Why does two-phase commit block, and what do microservices use instead?
11. What is KRaft, and what changed when Kafka 4.0 removed ZooKeeper?
12. Why is Kafka fast? Cover segments, sequential writes, the page cache and zero-copy.
13. What are the ISR and the high watermark, and why can consumers not read past the high watermark?
14. With replication factor 3, `min.insync.replicas=2` and `acks=all`, how many broker failures can writes survive?
15. How can you lose an acknowledged record with `acks=all`, and what does unclean leader election trade away?
16. Which producer settings trade latency for throughput, and why?
17. How does the idempotent producer prevent duplicates and keep order?
18. What happens in a consumer group with more consumers than partitions?
19. What triggers a rebalance, and how do cooperative rebalancing, static membership and KIP-848 help?
20. When should a consumer commit offsets, and how does auto-commit lose or duplicate work?
21. How do you keep per-customer order while scaling consumers?
22. What does Kafka's exactly-once cover and not cover, and how are zombie producers fenced?
23. What is log compaction for, and what does it never guarantee?
24. Share groups or consumer groups: when would you use Queues for Kafka?
25. How do you choose a partition count, and what breaks when you add partitions later?
26. Consumer lag grows every evening at peak. How do you find and fix the cause?
27. What does BACKWARD compatibility mean, and which side deploys first?
28. How does Debezium capture changes, and what happens to PostgreSQL if the connector is down for a day?
29. What does the transactional outbox solve, and why is a CDC relay safer than publishing from application code?
30. KStream, KTable or GlobalKTable: how do you choose, and why must joined topics be co-partitioned?
31. How does Kafka Streams recover state after a crash, and how do you make it faster?
32. When would you choose Flink over Kafka Streams?
33. Choreography or orchestration for a saga, and how do compensations handle a timed-out step?
34. How do you handle a poison message without blocking its partition?
35. How do you secure a Kafka cluster end to end?
36. Kafka, RabbitMQ, Pulsar or a managed service for a new team: how do you decide?
37. Tell me about lost or duplicated messages in a system you worked on. What did you change?

Scenario and troubleshooting drills (10 to 15 minutes, root cause revealed afterwards): a rebalance storm at peak; lag on one partition (a hot seller key); `NotEnoughReplicasException` after draining a broker; duplicates after every deploy; `read_committed` consumers stuck behind a hanging transaction; PostgreSQL disk full at 03:00 (an inactive Debezium slot); a compacted topic that never shrinks; 40-minute state restores; re-reading an hour of data after failover.

Design exercises, with SDE-2 and senior model answers: a parcel-tracking backbone for 50,000 scans a second; an exactly-once COD ledger; SMS fan-out under provider rate limits; a UPI fraud check within 200 ms; cross-region replication with an RPO under one minute.

| Mock format | Length | Structure |
|---|---|---|
| Kafka technical screen | 45 min | Fundamentals, client settings, one numeric question, one troubleshooting drill |
| Distributed-systems deep dive | 60 min | Clocks, replication, consistency and Raft at the whiteboard, then a failure transcript to diagnose |
| Event-driven design round | 45 min | Requirements, events and topics, keys and partitions, consistency per step, failures, operations |
| Troubleshooting | 30 min | Two drills, thinking aloud and naming the evidence to collect |
| Behavioural | 30 min | Four STAR stories tied to P1 to P4: ownership, a production failure, a design disagreement, learning |

Rubric, 1 to 4 on each dimension: correctness; mechanism (explains why, not only what); trade-offs; failure thinking (what breaks, how to detect it, how to recover); communication. Each must-include question has written examples of a 2 and a 4. A mean of 3 or more with no 1 suggests SDE-2 readiness; senior readiness needs 3.5 or more and a 4 on failure thinking.

Certifications (optional; the learner pays any fee): the Confluent Certified Developer for Apache Kafka (CCDAK) fits this course, and the CCAAK suits platform roles; both are 90-minute, remotely proctored and valid for two years. Secondary 2026 reports list six CCDAK domains: fundamentals 23% (M4, M6), application development 28% (M5 to M7), Kafka Streams 12% (M8), Kafka Connect 15% (M7), application testing 8% (8.7 and the labs) and application observability 13% (5.6, 10.2); confirm them in the official guide (A12). Offer 60 original questions labelled "Practice", mapped to domains and timed at 90 minutes, and advise booking after two practice scores of 80% or more. Confluent-only topics get short "For the exam" notes. Neither certification is required for the target roles.

### A11. Running scenario, look and extras

Scenario: DakLine, a fictional parcel-delivery company from Ahmedabad serving about 8,000 online sellers, with sort hubs at Changodar (Ahmedabad), Bhiwandi (near Mumbai), Hoskote (Bengaluru), Shamshabad (Hyderabad) and Gurugram, and a small platform team in Pune. Each parcel produces 8 to 12 events (booking, pickup, hub scans, line-haul, out for delivery, delivery attempts, proof of delivery, cash-on-delivery (COD) collection in cash or UPI), which feed COD settlement to sellers, SMS alerts, ETA updates and analytics. Consistent data: waybills such as `DL-AMD-2027-00042817`; hubs `AMD-CHG`, `BOM-BHW`, `BLR-HSK`, `HYD-SHM` and `DEL-GGN`; seller `SELLER-0420` (Kalpana Handlooms, Surat); customers Riya (Ahmedabad, 380015), Imran (Hyderabad, 500032) and Sneha (Bengaluru, 560102); money in integer paise; topics such as `dakline.scans.parcel-scanned.v1`; hosts and e-mail addresses on the reserved `dakline.example` domain; the primary site in Mumbai and the DR site in Hyderabad. The story escalates from disagreeing hub clocks (M1) through launch week (M4), a Diwali rebalance storm (M5), a COD double-payout scare (M6), a schema break (M7) and wrong ETAs (M8) to the settlement saga (M9) and a primary-site game day (M10). No real courier's internal systems appear.

Look: accent `#7e22ce` (purple, about 7:1 on white) with a soft tint such as `#faf5ff`, and a lighter tuned purple such as `#c084fc` for text and focus rings on the dark theme (about 6.7:1 on `#18181b`); every text and button pair must pass WCAG 2.2 AA. Motif: the append-only log, a strip of numbered cells, used for icons, section headers and progress (a "committed offset" marker moves along as sessions finish). Diagrams show partitions as segmented strips, brokers as rounded boxes, controllers as hexagons (the active one labelled) and databases as cylinders, with solid arrows for requests and dashed arrows for replication and events; failures use a broken-link icon and a text label, never colour alone.

Cheat sheets: failure and consistency models; clocks; Raft rules; the durability matrix; client and group settings; delivery semantics and transactions; retention, compaction and share groups; schema compatibility; Connect and Debezium; Kafka Streams; event-driven patterns; metrics and alerts; security; sizing formulas; the Kafka CLI. Glossary: at least 120 terms, with US spellings as search aliases.

Extra pages: a version matrix with check dates; a KIP index (each KIP named in the course, with its title, status and release); a "Kafka 3.x to 4.x" migration page (ZooKeeper and MirrorMaker 1 removed, Java requirements, removed configurations, `group.protocol`, `node.id`, the storage-format rule); a failure catalogue linking every fault injected in the labs to its symptom, evidence, cause and fix; and a papers page (Lamport 1978, Raft, CRDTs, Jepsen analyses and the matching chapters of Designing Data-Intensive Applications, 2nd edition) with short original summaries.

### A12. Verify at build time

1. Apache Kafka's supported releases (4.4.0 of 22 October 2026, plus 4.3.2 and 4.2.2), the newest patches and image tags, and whether 4.5.0 (planned for no earlier than 17 March 2027) has shipped.
2. The JDK build that fixes CVE-2026-114938 ("Java4Shell"), the JRE in the current `apache/kafka` image, and whether `-XX:-UseBASE64Intrinsics` is still needed.
3. KIP-848 behaviour in 4.4 and the KIP-1274 phases (a classic-protocol warning from 4.3; per secondary reports, the new protocol becomes the Java default in 5.0 and the only option in 6.0).
4. Share groups by release (production-ready in 4.2, DLQs with `share.version=2` in 4.4, redelivery back-off in KIP-1395, planned for 4.5), the DLQ configuration names and Spring Kafka support.
5. Kafka Streams: the KIP-1071 protocol's feature limits, KIP-892 transactional state stores (off by default in 4.4) and the KIP-1034 handler API.
6. Storage and replication KIPs: tiered storage (KIP-405, KIP-1241), eligible leader replicas (KIP-966), diskless topics (KIP-1150 and its follow-ups) and cluster mirroring (KIP-1279).
7. Debezium (3.8.0.Final at the time of writing): supported PostgreSQL and Connect versions, outbox router options and Debezium Server's Java requirement.
8. Registries: Confluent Schema Registry's version and licence, the default compatibility mode, Apicurio Registry 3 converter artefacts and the 2026 advisories CONFSA-2026-06, -11 and -15.
9. Flink: the latest release (2.4.0), the newest line that the Flink Kafka connector supports (5.1.0 supports 2.2 and 2.3 at the time of writing) and Flink CDC (3.7).
10. Spring for Apache Kafka (4.2.0 on kafka-clients 4.4.0) and its fixed header-mapping CVEs.
11. Platforms in lesson 10.6: Redpanda (26.3.2, Community Edition terms), Pulsar's LTS line, RabbitMQ 4.3, NATS, Amazon MSK versions (Express brokers on 4.2 at the time of writing) and Mumbai-region prices, Confluent Cloud prices under IBM, and Azure Event Hubs features by tier.
12. CCDAK and CCAAK: price, question count, pass mark, duration, and the domains and weights in Confluent's official guide, compared with the secondary figures in A10.
13. The Testcontainers Kafka module's default image and its support for `apache/kafka-native`.
14. PostgreSQL 19 features named in lessons (`WAIT FOR LSN`) and the logical-replication defaults that Debezium relies on.

### A13. Course-specific acceptance checks

- [ ] Every Kafka example runs on Apache Kafka 4.4.x in KRaft mode with Java 25 on a patched JDK build (or with the documented workaround); ZooKeeper-era options (`--zookeeper`, `broker.id` on its own, MirrorMaker 1) appear only in boxes labelled "Legacy, for migration".
- [ ] Every lab's verify script passes from a clean clone on WSL 2 and on macOS or Linux, and each Compose profile's measured memory is published.
- [ ] The durability, throughput, rebalance and duplicate figures shown in lessons are regenerated by a script from recordings under `research/recordings/`, and the ISR and acks simulator reproduces every row of the recorded M4 durability table.
- [ ] The Raft simulator and the M3 harness produce identical traces on 50 shared seeded scenarios, and the vector-clock playground agrees with the M1 lab code on the same inputs; a build script compares both.
- [ ] The capstone game-day script (broker kill, crash mid-transaction, Connect restart, duplicate delivery, payout outage, primary-site loss) passes with zero lost scans and zero double payouts, and reports RPO and RTO.
- [ ] The question bank meets the A10 counts and includes all 37 must-include questions, each with a model answer, why it works and two follow-ups; the 60 CCDAK practice questions are labelled "Practice" and mapped to exam domains.
- [ ] The version matrix, KIP index and Kafka 3.x to 4.x page exist, and every entry has a source link and a check date.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `distributed-systems-kafka-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `kafka-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `distributed-systems-kafka-course` with no shared history (`git switch --orphan distributed-systems-kafka-course`), as the other guides in that repository do. Put `distributed-systems-kafka-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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
