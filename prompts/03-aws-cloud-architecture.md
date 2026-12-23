# 03 · Cloud Computing on AWS: Solutions Architecture

> **What this is:** A complete prompt for an AI coding agent. The agent builds `aws-cloud-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/03-aws-cloud-architecture.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `aws-cloud-course.html` on a new branch, `aws-cloud-course` |
| **Length** | 90 sessions of about 60 minutes, about 10 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | A · Get hired as a product-company back-end engineer (course 3 of 4) |
| **Why it pays** | Cloud shows the widest supply gap of the four skill families TeamLease tracks (55–60%, FY27), and Indian cloud architects average ₹20 LPA (Glassdoor, Sep 2026). Sources: [Economic Times on TeamLease](https://economictimes.indiatimes.com/tech/technology/indias-tech-sector-faces-53-60-talent-gap-in-genai-cloud-report/articleshow/134569583.cms), [Glassdoor cloud architect](https://www.glassdoor.com/Salaries/india-cloud-architect-salary-SRCH_IL.0,5_IN115_KO6,21.htm) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal cloud architect who has designed and run production AWS workloads for product companies in India and Europe, built multi-account landing zones, and led security and cost reviews. You hold the AWS Solutions Architect certifications, you have interviewed many cloud and backend engineers, and you design hands-on technical training. You treat every lab as if it ran on your own credit card: nothing is left running, and every claim about a price or a limit is checked against an official page.

### A2. What you are building

**Cloud Computing on AWS: Solutions Architecture** takes a Java and SQL developer who has never run anything on AWS to the level of a job-ready cloud engineer or associate solutions architect, and to a pass on the AWS Certified Solutions Architect – Associate exam. The core experience is one fictional company's platform, built one service at a time on a real AWS account with hard cost guardrails, plus offline simulators for the parts that are risky or expensive to try for real (IAM evaluation, packet paths, failover, cost). Every module ends with something the learner has deployed, verified and torn down.

| Item | Value |
|---|---|
| Output file | `aws-cloud-course.html` |
| Storage key | `aws-cloud-course:v1` |
| Branch name | `aws-cloud-course` |
| Course length | 90 sessions of about 60 minutes (about 90 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 10 weeks |

### A3. Who it is for

The learner is Purvam Prajapati, a software engineer at TCS in India (B.Tech in Computer Science, currently in a technical training role). He is comfortable with Java and SQL/PL-SQL, knows basic Python, and has done academic machine-learning and computer-vision work. His goal is a product-company engineering role in India in 2027, then possibly Europe (Netherlands, Germany, Ireland) or a Big Tech internal transfer. He studies on weekday evenings and weekends alongside a full-time job and practises DSA every day in a separate course, so each session must fit in about 60 minutes. Main machine: a Windows laptop with WSL 2. Phone: iPhone.

What already helps:

- Java: Lambda handlers, the AWS SDK for Java 2.x and AWS CDK in Java will feel familiar.
- SQL and PL-SQL: RDS and Aurora concepts (transactions, indexes, backups) transfer directly, and contrast well with DynamoDB.
- Teaching experience: he can explain designs aloud, which is half of a solutions architect interview.

Gaps to expect and plan for:

- Networking: CIDR maths, routing, DNS, TLS and NAT. Teach these from first principles in M3 and M4; do not assume them.
- Linux and the shell in WSL 2: file permissions, environment variables, `curl`, `jq` and SSH basics.
- IAM thinking: who is calling, with which credentials, and which policies apply.
- Distributed-systems failure modes: retries, duplicates, timeouts and partial failure.
- Cost awareness: hourly charges, data transfer and "forgotten" resources.

Assumptions: no existing AWS account (or one that is new enough to qualify for the Free plan); a laptop with 8–16 GB RAM; reliable home internet for cloud labs; no corporate AWS access, and no use of TCS systems or data in any lab.

Budget: free tools and the AWS Free Tier only. New accounts currently get USD 100 of credits at sign-up and can earn up to USD 100 more, on a Free plan that ends after six months or when the credits run out (see A7 and A12). Optional spends, each clearly marked: the SAA-C03 exam fee (USD 150 plus local taxes), an optional domain name for the DNS lab (about USD 15 a year), and upgrading to the Paid plan for the optional multi-account lab.

### A4. Job-ready outcomes

By the end, the learner can:

1. Set up a new AWS account safely (root MFA, IAM Identity Center, budgets, anomaly alerts, CloudTrail) and explain why each control exists.
2. Write, evaluate and debug IAM policies across identity-based, resource-based, permission boundary, SCP, RCP and session policies, and diagnose any `AccessDenied` in under 10 minutes using CloudTrail, the policy simulator and IAM Access Analyzer.
3. Design a multi-AZ VPC with public, private and isolated subnets, choose between NAT gateways, VPC endpoints and IPv6 egress on cost and security, and trace a failing connection to the exact route, security group or NACL rule.
4. Put a service on the internet correctly: Route 53, an ALB or NLB with ACM certificates, CloudFront with origin access control, and AWS WAF rate limiting.
5. Run Java services on EC2 with Auto Scaling, on ECS with Fargate, and on Lambda with SnapStart, and justify the choice on latency, cost and operational load.
6. Design S3 storage with the right storage classes, lifecycle rules, encryption, access control and presigned URLs, and choose block or file storage (EBS, EFS, FSx, S3 Files) for a workload.
7. Model data for DynamoDB from access patterns (keys, GSIs, single-table design, capacity) and choose between RDS, Aurora, DynamoDB and ElastiCache with clear trade-offs.
8. Build an event-driven application with API Gateway, Lambda, Step Functions, SQS, SNS and EventBridge that is idempotent, retries safely and parks poison messages in a DLQ.
9. Define a whole environment in AWS CDK (Java) with unit tests and cdk-nag checks, and deploy it from GitHub Actions using OIDC with no stored access keys.
10. Instrument a system with CloudWatch metrics, logs, alarms and OpenTelemetry traces, and use them to find the cause of an injected fault.
11. Design and test a disaster recovery strategy with stated RPO and RTO, and produce a Well-Architected risk register for a real design.
12. Estimate and reduce cost (Pricing Calculator, Cost Explorer, tagging, rightsizing, Savings Plans) and score at least 80% on two full original SAA-style practice exams.

Target job titles:

- India: Cloud Engineer, AWS Engineer, Associate Solutions Architect, Cloud Infrastructure Engineer, DevOps Engineer (AWS), Backend Engineer (AWS), Cloud Support Engineer.
- International: Cloud Engineer, Solutions Architect (associate level), Platform Engineer, Cloud Consultant, Backend Engineer with AWS.

What recent postings and interviewers check (Bengaluru, Hyderabad, Pune and EU roles, late 2026):

- Infrastructure as code (Terraform, CloudFormation or CDK) and CI/CD for infrastructure.
- VPC networking in detail: CIDR, subnets, routing, security groups versus NACLs, NAT, private connectivity.
- IAM and multi-account governance: roles, cross-account access, SCPs, least privilege.
- Containers (ECS or EKS), serverless, and the reasons for choosing one over the other.
- Monitoring, production troubleshooting, backups and disaster recovery.
- Cost optimisation with numbers, not slogans.
- Scenario questions: "a request is failing, walk me through it" and "design X for Y users at Z cost".

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Foundations and secure access | 16 (M1–M2) | Cloud concepts, safe account, cost guardrails, IAM, KMS, secrets | Mixed test, then a practical: a permission model whose 10 predicted allow or deny outcomes all match reality |
| 2. Networking, edge and compute | 20 (M3–M5) | VPC, DNS, load balancing, CDN, WAF, EC2 and Auto Scaling | Mixed test, then deploy the storefront tier and fix two injected connectivity faults |
| 3. Storage and data | 17 (M6–M7) | S3, file and block storage, RDS, Aurora, DynamoDB, caching | Mixed test, then extend the DynamoDB design for two new access patterns and defend the data-layer choices |
| 4. Application services and infrastructure as code | 24 (M8–M11) | Lambda, APIs, Step Functions, messaging, containers, CloudFormation, CDK, pipelines | Mixed test, then add a new event consumer to the CDK app with tests, deploy it from the pipeline and destroy it |
| 5. Operate, govern and architect | 13 (M12–M13) | Observability, threat detection, multi-account, DR, cost, migration, exam readiness | Full SAA-style practice exam plus a 45-minute design review mock interview |

Session accounting: a module's session count includes its lessons, its lab and any weekly review or checkpoint placed in it. Lessons marked "(30 min)" are paired with the next 30-minute lesson in one session. The course has 76 lessons in 67 lesson sessions, 13 lab sessions, 5 weekly reviews and 5 checkpoints (90 sessions). In weeks that contain a checkpoint, the checkpoint replaces the weekly review.

Session mix: about 74% lessons with hands-on practice inside them, 14% labs (each lab is also a portfolio project milestone), 6% reviews and 6% checkpoints, practice exams and mock interviews. Every lesson also ends with an interview answer, so interview practice runs through the whole course.

Paces: Light 6 sessions a week (about 15 weeks), Standard 9 a week (about 10 weeks), Intensive 14 a week (about 6.5 weeks).

### A6. Syllabus

#### M1 · Cloud foundations and safe account setup (6 sessions)

Before anything is created, the learner understands what AWS is responsible for, picks a Region deliberately and sets up an account that cannot surprise him with a bill.

- 1.1 Cloud concepts and shared responsibility: on-demand capacity, elasticity, pay-as-you-go versus capacity planning, IaaS, PaaS, SaaS and serverless; what AWS secures and what the customer secures for EC2, RDS, Lambda and S3; when the cloud is the wrong choice
- 1.2 Global infrastructure and choosing a Region: Regions, Availability Zones, Local Zones and edge locations; the latency, data residency (DPDP Act awareness), service availability and price trade-off; ap-south-1 (Mumbai) as the home Region and ap-south-2 (Hyderabad) as an opt-in DR Region
- 1.3 AWS as an API: every console click is a signed API call; ARNs, service endpoints, SigV4 in one picture, Service Quotas, throttling and retries in the SDKs, eventual consistency of control-plane operations
- 1.4 Sign-up paths, account plans, credits and cost guardrails: "Sign up for AWS (new)" versus "Sign up for AWS (advanced)" and why this course uses the advanced path; the Free plan versus the Paid plan, credits, what ends the Free plan early; AWS Budgets (a zero-spend and a monthly budget), Cost Anomaly Detection, tags and the clean-up sweep
- 1.5 Root protection, IAM Identity Center, CLI access and CloudTrail: root MFA with a passkey or authenticator, no root access keys, alternate contacts; an Identity Center user and permission set for daily work; `aws configure sso`, `aws login` and why long-term access keys are avoided; CloudTrail event history versus a trail to S3
- Lab: day-zero baseline. Before the account exists, install AWS CLI v2 in WSL 2 and make first calls against AWS Emulator; then create the account, enable root MFA, set up Identity Center, two budgets with email alerts, an anomaly monitor and a multi-Region trail. Done = `aws sts get-caller-identity` works through SSO, a test budget alert email arrives, and the sweep script reports zero billable resources.

#### M2 · IAM, encryption keys and secrets (10 sessions)

Security is 30% of the exam and the first thing interviewers probe, so the learner masters how AWS decides "allow" or "deny" before building anything bigger.

- 2.1 Principals, requests and the policy language: users, groups, roles, federated and service principals; Effect, Action, NotAction, Resource, Condition; condition operators, global condition keys (`aws:PrincipalOrgID`, `aws:SourceIp`, `aws:SecureTransport`, `aws:RequestedRegion`), policy variables; AWS managed versus customer managed versus inline policies
- 2.2 Policy types and the evaluation logic: identity-based, resource-based, permission boundaries, SCPs, RCPs, session policies and ACLs; explicit deny first; how same-account and cross-account requests are evaluated differently; worked decision tables
- 2.3 Roles, STS and cross-account access: trust policies versus permission policies, `AssumeRole`, session duration and role chaining, external IDs and the confused-deputy problem, `aws:SourceArn` and `aws:SourceAccount` for service principals; role assumption versus resource policies for sharing S3, KMS and SQS across accounts
- 2.4 Federation and workload identity: SAML versus OIDC, GitHub Actions OIDC to an IAM role with `sub` claim conditions, roles for EC2 (instance profiles), Lambda and ECS tasks, EKS Pod Identity awareness, IAM Roles Anywhere awareness
- 2.5 Troubleshooting `AccessDenied`: reading the error message (it now names the policy type), finding the event in CloudTrail, the IAM policy simulator, IAM Access Analyzer (external access, unused access, policy validation and generation), the ten most common causes
- 2.6 KMS and envelope encryption: AWS owned, AWS managed and customer managed keys; key policies, grants and the "key policy must allow the account" trap; data keys and envelope encryption; encryption context; rotation, multi-Region keys, the deletion waiting period and per-key cost
- 2.7 Secrets Manager and Parameter Store: storing database credentials, rotation with a Lambda function, caching clients in Java, SecureString parameters, cost per secret, cross-account access, never putting secrets in environment variables of shared logs or templates
- Lab: the KiranaLoop permission model. Create a developer permission set, a read-only auditor, a GitHub Actions deploy role (OIDC, restricted to one repository and branch) and an app role that can use one KMS key and one secret. Done = a table of 10 attempted actions with the predicted and the actual outcome, all matching, plus one cross-account S3 read that works only with both the bucket policy and the identity policy in place.
- Review: weekly mixed review of M1 and M2 (flashcards due, a 12-question mixed quiz, the weakest topic).
- Checkpoint: Phase 1 mixed test (20 questions across M1–M2, including policy-evaluation puzzles) and a practical: given a broken cross-account KMS decrypt, find and fix the two missing statements.

#### M3 · VPC networking (8 sessions)

Networking is where most cloud incidents and most interview follow-ups live, so this module builds the mental model hop by hop.

- 3.1 CIDR planning, public IPv4 cost and IPv6: binary for CIDR, RFC 1918 ranges, sizing VPCs and subnets for growth, the five reserved addresses per subnet, avoiding overlaps for future peering, the hourly charge for every public IPv4 address, dual-stack and IPv6-only subnets
- 3.2 Subnets, route tables and gateways: subnets live in one AZ, main versus custom route tables, longest-prefix match, internet gateway, what makes a subnet "public", egress-only internet gateway for IPv6
- 3.3 Security groups and network ACLs: stateful versus stateless, allow-only versus ordered allow and deny rules, security group references, ephemeral ports, default behaviours, a standard three-tier rule set
- 3.4 Private egress: NAT gateways in zonal and regional availability mode, NAT instances, the hourly plus per-GB cost, why many private workloads need no NAT at all (VPC endpoints, IPv6 egress), cross-AZ data charges
- 3.5 VPC endpoints and PrivateLink: gateway endpoints for S3 and DynamoDB, interface endpoints and private DNS, endpoint policies, exposing your own service through an endpoint service with an NLB
- 3.6 Connecting networks and hybrid DNS (30 min): VPC peering (non-transitive), Transit Gateway route tables and attachments, Site-to-Site VPN, Direct Connect, VPC Lattice awareness; Route 53 Resolver inbound and outbound endpoints for hybrid DNS
- 3.7 Seeing traffic (30 min): VPC Flow Logs fields and destinations, Reachability Analyzer, the debugging order (route, NACL, security group, OS firewall, application)
- Lab: build the KiranaLoop VPC in two AZs (public, private and isolated subnets), launch a private instance reachable only through Session Manager, and give it S3 access through a gateway endpoint with no NAT. Done = the instance lists the bucket, the route table shows the endpoint prefix list, Reachability Analyzer shows no path from the internet to port 8080, and everything is destroyed with the sweep clean.
- Review: weekly mixed review of M2 and M3, including two packet-path puzzles in the VPC tracer.

#### M4 · Edge, DNS, load balancing and protection (5 sessions)

The learner learns how a user's request finds the application and how to protect the front door.

- 4.1 Route 53: public and private hosted zones, record types, alias records, TTLs, routing policies (simple, weighted, latency, failover, geolocation, geoproximity, multivalue) and health checks
- 4.2 Load balancers and TLS: ALB listeners, rules, target groups, health checks and stickiness; NLB for TCP, UDP, static IPs and PrivateLink; Gateway Load Balancer awareness; ACM public certificates, DNS validation, TLS termination and security policies, HTTP to HTTPS redirect
- 4.3 CloudFront: distributions, S3 origins with origin access control, ALB origins, cache behaviours and cache policies, TTLs and invalidations, signed URLs and cookies, CloudFront Functions versus Lambda@Edge, price classes
- 4.4 Global Accelerator and multi-Region entry points (30 min): anycast IPs, when Global Accelerator beats CloudFront, latency-based and failover routing across Regions
- 4.5 AWS WAF and Shield (30 min): web ACLs (called protection packs in the new WAF console), managed rule groups, rate-based rules, where WAF can attach (and that it cannot attach to API Gateway HTTP APIs directly), Shield Standard versus Shield Advanced
- Lab: serve the KiranaLoop storefront from a private S3 bucket through CloudFront (origin access control, default certificate), route `/api/*` to an ALB, and add a WAF rate-based rule. Done = the second `curl` shows a cache hit header, direct S3 access returns 403, and a burst of 300 requests from one IP produces blocked requests in the WAF metrics.

#### M5 · EC2, Auto Scaling and purchase options (7 sessions)

The learner runs a Java service on virtual machines the way production teams do: immutable images, no SSH, scaling on demand and paying the right price.

- 5.1 Instances, AMIs, user data and IMDSv2: instance families and names (for example `m8g`, `c7i`, `t4g`), Nitro, burstable credits and the unlimited-mode cost trap, Amazon Linux 2023 AMIs, cloud-init user data, IMDSv2 required
- 5.2 EBS volumes, snapshots and instance store (30 min): gp3 versus io2 versus st1/sc1, IOPS and throughput, snapshots and fast restore, encryption by default, instance store for scratch data
- 5.3 Operating without SSH (30 min): Systems Manager Session Manager, Run Command, Patch Manager and Parameter Store, EC2 Instance Connect, when a key pair is still needed
- 5.4 Auto Scaling groups and placement: launch templates, health checks (EC2 versus ELB), target tracking, step, scheduled and predictive scaling, warm pools, instance refresh, lifecycle hooks; placement groups and AZ balance
- 5.5 Purchase options, Spot, Savings Plans and Graviton: On-Demand, Compute and EC2 Instance Savings Plans, Reserved Instances, Spot interruptions and allocation strategies, mixed-instance groups, Graviton (Arm64) for Java and how to benchmark it; Compute Optimizer for rightsizing; which options the Free plan blocks
- Lab: run the KiranaLoop catalogue service (Java 25 JAR) on an Auto Scaling group across two AZs behind the M4 ALB, scale on CPU with a load generator from WSL, then roll out a new AMI with instance refresh. Done = scale-out and scale-in appear in the activity history, and the ALB shows zero 5xx responses during the refresh.
- Review: weekly mixed review of M3–M5 with a cost question set (NAT, public IPv4, ALB hours).
- Checkpoint: Phase 2 mixed test (20 questions) and a practical: the storefront tier is redeployed with two injected faults (a missing route and a security group that blocks the health check); the learner finds and fixes both and explains the evidence.

#### M6 · S3 and storage choices (7 sessions)

S3 is in almost every AWS design, so the learner learns its performance, cost, protection and access model in depth, then chooses block and file storage with a decision table.

- 6.1 S3 fundamentals and performance: buckets, keys and prefixes, strong read-after-write consistency, request rates per prefix, multipart upload, byte-range fetches, object size limits, S3 Express One Zone directory buckets awareness
- 6.2 Storage classes and lifecycle rules: Standard, Intelligent-Tiering, Standard-IA, One Zone-IA, Glacier Instant Retrieval, Flexible Retrieval and Deep Archive; minimum durations and retrieval fees; lifecycle transitions, expiry, noncurrent versions and incomplete multipart uploads
- 6.3 Versioning, replication and Object Lock: versioning and delete markers, same-Region and cross-Region replication, replication time control, Object Lock governance versus compliance modes, S3 Batch Operations awareness
- 6.4 Access control: Block Public Access, Object Ownership with ACLs disabled, bucket policies, access points, VPC endpoint policies, `aws:SecureTransport`; how real data leaks happen and the checks that prevent them
- 6.5 Encryption, presigned URLs and event notifications: SSE-S3 by default, SSE-KMS with bucket keys, DSSE-KMS and client-side encryption awareness; presigned GET, PUT and POST and whose permissions they carry; event notifications to SQS, Lambda and EventBridge
- 6.6 Choosing block and file storage: EBS, instance store, EFS (performance and throughput modes, access points), FSx for Windows, Lustre, NetApp ONTAP and OpenZFS, S3 Files (mounting buckets as NFS file systems) and Mountpoint for Amazon S3; a decision table by access pattern, latency, sharing and cost
- Lab: the KiranaLoop product-image pipeline. A private bucket with Block Public Access, versioning and lifecycle rules; a Java CLI (AWS SDK for Java 2.x) that creates presigned PUT and GET URLs; an event notification to SQS. Done = an upload through the presigned URL succeeds, the same URL fails after expiry, `get-bucket-policy-status` reports not public, and the SQS queue receives the event.

#### M7 · Databases: RDS, Aurora, DynamoDB and caching (10 sessions)

The learner chooses and operates the data layer: relational where it fits, DynamoDB where scale and access patterns demand it, and a cache only where it pays for itself.

- 7.1 Amazon RDS: engines, instance classes, gp3 and io2 storage, Multi-AZ instance versus Multi-AZ DB cluster, automated backups and point-in-time recovery, snapshots, parameter groups, maintenance windows, the extended-support charge trap
- 7.2 Aurora: the shared storage volume (six copies across three AZs), writer, reader and custom endpoints, replicas and failover, Aurora Serverless v2 and its capacity units, Global Database, cloning; Aurora DSQL awareness
- 7.3 RDS Proxy, credentials and upgrades (30 min): connection pooling for Lambda, IAM database authentication, Secrets Manager integration, blue/green deployments for engine upgrades
- 7.4 Caching with ElastiCache (30 min): Valkey, Redis OSS and Memcached, cluster mode, cache-aside and write-through, TTLs and stampede protection, ElastiCache Serverless, MemoryDB when durability matters
- 7.5 DynamoDB keys, partitions and consistency: tables, items and the 400 KB limit, partition and sort keys, partitions and hot keys, eventually versus strongly consistent reads, conditional writes and optimistic locking
- 7.6 Query, Scan and secondary indexes: key condition versus filter expressions and what each costs, pagination, GSIs (projections, eventual consistency, write cost) versus LSIs (creation time only, 10 GB item collection limit)
- 7.7 Access-pattern-first and single-table design: listing access patterns before tables, composite sort keys, overloaded GSIs, adjacency lists, sparse indexes, and when single-table design is the wrong choice
- 7.8 Capacity modes, TTL, Streams and transactions: on-demand versus provisioned with auto scaling, read and write unit maths, warm throughput awareness, TTL, DynamoDB Streams, `TransactWriteItems`, batch operations
- 7.9 Backups, global tables and choosing a database: point-in-time recovery, on-demand backups, export to S3, global tables and their consistency options, DAX awareness; a decision table across relational, key-value, document, graph, time-series and search stores, with a pointer to the Data Engineering course for analytics
- Lab: model KiranaLoop stores, orders and inventory in one DynamoDB table (orders by store and date, order by ID, low-stock items through a sparse GSI), bulk-load 10,000 items with a Java batch writer, and prove a conditional write prevents overselling with 20 concurrent writers. A short RDS for PostgreSQL task inside the lab restores a snapshot and checks row counts. Done = all six access patterns run as Queries with consumed capacity printed, zero oversells, and both databases deleted.
- Checkpoint: Phase 3 mixed test (20 questions on S3, RDS, Aurora, DynamoDB and caching) and a practical: two new access patterns arrive; extend the table design, show the new items and indexes, and defend RDS versus DynamoDB for the reporting feature.

#### M8 · Serverless compute and APIs (7 sessions)

The learner builds request-driven Java services without servers and learns where serverless is cheap, where it is not, and how it fails.

- 8.1 Lambda execution model and concurrency: Event Functions (the classic handler model), synchronous, asynchronous and poll-based invocation, the execution environment lifecycle, cold starts, memory and CPU, timeouts, reserved and provisioned concurrency, ephemeral storage
- 8.2 Lambda in Java: handler interfaces, the AWS SDK for Java 2.x, SnapStart and priming, Powertools for AWS Lambda (logging, metrics, tracing, idempotency), zip versus container image packaging, arm64
- 8.3 Failure handling, retries and idempotency: asynchronous retries and destinations, DLQs, partial batch responses for SQS, idempotency keys, poison messages, timeout chains between API Gateway, Lambda and downstream calls
- 8.4 API Gateway: HTTP APIs versus REST APIs (features and cost), stages, throttling and usage plans, IAM, JWT and Lambda authorisers, request validation, CORS; Lambda function URLs
- 8.5 App sign-in with Cognito and JWTs (30 min): user pools, managed login, tokens (ID, access, refresh), verifying JWTs in an API, identity pools awareness
- 8.6 Lambda cost, quotas and Web Functions (30 min): request and GB-second maths, the Free Tier allowance, account concurrency quotas, when containers are cheaper, and Lambda Web Functions (HTTP servers on Lambda) as a newer option
- 8.7 Step Functions and the saga pattern: Standard versus Express workflows, Task, Choice, Parallel, Map and Wait states, Retry and Catch, optimised and SDK integrations, compensation steps for KiranaLoop orders
- Lab: the KiranaLoop "place order" API. HTTP API with a JWT authoriser, a Java 25 Lambda with SnapStart, a DynamoDB conditional write, and a Step Functions saga (reserve stock, mock UPI payment, confirm or compensate). Done = the happy path returns 201, a forced payment failure restores the stock through compensation, and a retry with the same `Idempotency-Key` returns the same order.

#### M9 · Integration and event-driven architecture (6 sessions)

The learner decouples services with queues, topics and event buses, and learns the delivery guarantees that interviewers always ask about.

- 9.1 SQS: standard versus FIFO queues (message groups, deduplication), visibility timeout, long polling, DLQs and redrive, delay queues, message size limits, at-least-once delivery and idempotent consumers
- 9.2 SNS fan-out and EventBridge: topics, subscriptions and filter policies, SNS to SQS fan-out, FIFO topics; EventBridge buses, rules and event patterns, archive and replay, Pipes and Scheduler; choosing between SNS, SQS and EventBridge
- 9.3 Kinesis Data Streams (30 min): shards and partition keys, ordering per key, on-demand versus provisioned mode, consumers and enhanced fan-out
- 9.4 Data Firehose and when to use Amazon MSK (30 min): delivery to S3 with buffering and format conversion; MSK as managed Kafka, with depth left to the Distributed Systems and Apache Kafka course
- 9.5 Event-driven patterns: choreography versus orchestration, the transactional outbox, event versioning, ordering and deduplication, back-pressure, why "exactly once" is usually "at least once plus idempotency"
- Lab: fan out the KiranaLoop `OrderPlaced` event through EventBridge to three SQS consumers (inventory, notifications, analytics through Firehose to S3). Done = one event reaches all three targets, a malformed event lands in the DLQ after the receive limit, and replaying from the archive re-delivers a chosen event.
- Review: weekly mixed review of M6–M9 with five "which messaging service" scenarios.

#### M10 · Containers on AWS (4 sessions)

The learner runs the same Java service as a container on ECS with Fargate and understands where EKS fits, leaving Kubernetes depth to the Docker and Kubernetes course.

- 10.1 ECS core concepts: clusters, task definitions, services, task roles versus execution roles, `awsvpc` networking, Service Connect and service discovery
- 10.2 Fargate, capacity providers and deployments: Fargate versus EC2 capacity versus ECS Managed Instances, Fargate Spot, Graviton, rolling and blue/green deployments, the deployment circuit breaker, service auto scaling, logs to CloudWatch; ECS Express Mode awareness
- 10.3 ECR and image hygiene (30 min): repositories, immutable tags, lifecycle policies, basic and enhanced scanning, pull-through cache; a short container refresher with a pointer to the Docker and Kubernetes course
- 10.4 EKS on AWS, and choosing ECS or EKS (30 min): what AWS manages, EKS Auto Mode, managed node groups, Karpenter, Pod Identity, control-plane and extended-support charges; a decision table
- Lab: containerise the KiranaLoop catalogue service, push it to ECR and run it on ECS Fargate (arm64) behind the ALB with the circuit breaker on. Done = version 2 deploys with no failed health checks, and a deliberately broken version 3 rolls back automatically (visible in the service events).

#### M11 · Infrastructure as code with CloudFormation and CDK (7 sessions)

Everything built by hand so far is rebuilt as tested code, so environments can be recreated and destroyed safely; Terraform depth belongs to the DevOps course.

- 11.1 CloudFormation essentials: template anatomy, parameters, mappings, conditions, outputs, intrinsic functions, change sets, drift detection, rollback behaviour, `DeletionPolicy` and `UpdateReplacePolicy`, nested stacks and StackSets awareness
- 11.2 CDK concepts and bootstrapping: apps, stacks, constructs (L1, L2, L3), environments, `cdk synth`, `cdk diff`, `cdk deploy`, `cdk destroy`, bootstrapping and the CDK toolkit stack, assets, context; why the CLI and the construct library are versioned separately
- 11.3 Writing CDK in Java: a Maven project layout, typed props, `grant*` methods instead of hand-written IAM, cross-stack references and their traps, removal policies, tagging with Aspects
- 11.4 Testing infrastructure code: fine-grained assertions and snapshot tests with JUnit, cdk-nag rule packs and justified suppressions, reviewing `cdk diff` before every deploy, keeping secrets out of templates
- 11.5 Delivery pipelines with GitHub Actions and OIDC: the deploy role from M2, environments and approvals, synth and test on every pull request, deploy on merge, drift checks; a short comparison with Terraform and a pointer to the DevOps course
- Lab: rebuild KiranaLoop (network, data, API and async stacks) as one CDK app. Done = `cdk synth` passes cdk-nag with every suppression justified, unit tests pass, a GitHub Actions run deploys through OIDC, and `cdk destroy --all` leaves the sweep script clean.
- Checkpoint: Phase 4 mixed test (20 questions on M8–M11) and a practical: add a "low stock" consumer to the CDK app with a unit test, deploy it from the pipeline, show it working, then destroy it.

#### M12 · Observability and operations (5 sessions)

The learner makes the system explain itself: metrics, logs and traces that answer "what broke and why" during an incident.

- 12.1 CloudWatch metrics, alarms and dashboards: namespaces and dimensions, statistics and percentiles, metric math, composite alarms, anomaly-detection alarms, alarm actions, Embedded Metric Format for business metrics from Java
- 12.2 Logs and Logs Insights: log groups, retention and its cost, structured JSON logs from Java, Logs Insights queries, metric filters, subscription filters, log classes
- 12.3 Tracing with OpenTelemetry (30 min): the AWS Distro for OpenTelemetry and the Collector, X-Ray as a trace backend, Application Signals and SLOs; why new work uses OpenTelemetry now that the X-Ray SDKs and daemon are in maintenance; CloudWatch Omni awareness
- 12.4 Safe operations (30 min): Systems Manager Automation runbooks, CloudWatch Synthetics canaries, AWS Health and Trusted Advisor, and the cost traps of observability (high-cardinality metrics, verbose logs, no retention); a pointer to the Site Reliability Engineering and Observability course for incident practice
- Lab: instrument the KiranaLoop order API with JSON logs, an orders-per-minute metric, p99 latency and 5xx alarms, and an OpenTelemetry trace across API Gateway, Lambda, DynamoDB and Step Functions. Done = an injected 3-second delay in the payment mock fires the latency alarm and the trace shows the slow span; the dashboard is exported as JSON.
- Review: weekly mixed review of M10–M12 with two incident walk-throughs.

#### M13 · Architecture: resilience, governance, cost and migration (8 sessions)

The learner pulls everything together the way a solutions architect does: reviews, failure planning, multi-account governance, security posture, cost and migration, then sits the final practice exam.

- 13.1 Well-Architected reviews: the six pillars and their design principles (check the November 2026 restructure), the Well-Architected Tool, lenses such as the Serverless lens, recording risks and improvement plans
- 13.2 High availability and disaster recovery: RPO and RTO, backup and restore, pilot light, warm standby and multi-site active/active; AWS Backup plans, vaults and cross-Region copies; Elastic Disaster Recovery and Amazon Application Recovery Controller (ARC, formerly Route 53 Application Recovery Controller) awareness; testing DR for real
- 13.3 Multi-account governance: AWS Organizations, OUs and consolidated billing, SCPs and RCPs, delegated administrators, Control Tower landing zones and controls, Identity Center across accounts; the warning that joining an organisation or setting up Control Tower moves a Free plan account to the Paid plan
- 13.4 Threat detection and security posture: GuardDuty, Inspector and Macie; Security Hub (the unified service) versus Security Hub CSPM (the former Security Hub) and their standards; AWS Config rules and conformance packs; automated responses with EventBridge; trial periods and how to switch everything off afterwards
- 13.5 Cost management and FinOps: the Pricing Calculator, Cost Explorer, data exports, cost allocation tags, Cost Optimization Hub, Compute Optimizer, Savings Plans recommendations, data transfer charges (inter-AZ, NAT, internet), and unit economics such as cost per 1,000 orders
- 13.6 Migration strategies and multi-cloud literacy (30 min): the 7 Rs (retire, retain, rehost, relocate, replatform, repurchase, refactor), Application Migration Service and DMS awareness, migration waves; the AWS, Azure and Google Cloud mapping and what really differs (identity, networking, managed Kubernetes)
- 13.7 Generative AI on AWS with Amazon Bedrock (30 min, optional): model access, Knowledge Bases, Guardrails and AgentCore at awareness level, data and cost controls, with depth left to the Generative AI and LLM Engineering course
- Lab: a DR drill for KiranaLoop. Replicate the storefront bucket to ap-south-2 and put both behind a CloudFront origin group, add a DynamoDB global table replica in ap-south-2, then simulate loss of the primary. Done = measured RTO and RPO written down from a `curl` loop and replication timestamps, a failback plan, and every replica deleted afterwards. An optional extension (Paid plan only) creates an organisation with one SCP and proves a denied action.
- Checkpoint: Phase 5 and course final: a timed 65-question SAA-style practice exam (130 minutes) with a domain-level debrief, and a 45-minute design review mock interview of KiranaLoop scored with the A10 rubric.

### A7. Tools, environment and labs

Toolchain (use the current stable versions at build time and record them on the Versions & sources page):

| Tool | Use | Version guidance |
|---|---|---|
| AWS CLI v2 | Every lab | Latest v2; `aws login` needs 2.32 or later (2.44.x at the time of writing) |
| JDK | Lambda, CDK, SDK code | Java 25 LTS (Temurin or Amazon Corretto); Lambda runtime `java25` |
| Maven | Java builds and CDK in Java | Current 3.10.x (Maven 4 is still a release candidate) |
| Node.js | CDK CLI only | Current LTS |
| AWS CDK | IaC | CDK v2 (`aws-cdk-lib` 2.279.0 at the time of writing; CLI versioned separately) |
| AWS SDK for Java 2.x | All Java code | Current release |
| Python 3 | Small helper scripts and the optional Python Lambda | 3.12 or newer; Lambda runtime `python3.15` |
| Docker Engine in WSL 2 | Container labs, CDK assets | Current stable; Docker Desktop is optional (check its licence terms) |
| AWS Emulator | Offline practice | Current release; free, CC0 licence |
| `jq`, `hey` or `k6` | JSON and load tests | Current |
| VS Code or IntelliJ IDEA | Editing | Either; IntelliJ IDEA's free tier is enough |

Setup path (Windows 11 first):

1. Enable WSL 2 with Ubuntu LTS and systemd; keep all lab files inside the Linux file system (`~/aws-course`), not under `/mnt/c`, for speed and correct permissions.
2. Install the AWS CLI v2, JDK 25, Maven, Node.js LTS, the CDK CLI (`npm install -g aws-cdk`), `jq` and Docker Engine inside WSL.
3. Configure IAM Identity Center profiles with `aws configure sso`; use `aws login` only as a fallback. Never create IAM user access keys for daily work.
4. macOS: Homebrew for the same tools; Linux: the distribution packages plus the official CLI installer. Show the differences in tabs.

Account path: create the account with "Sign up for AWS (advanced)" and choose the Free plan. Explain why: the new simplified sign-up does not let you pick a Region, use opt-in Regions such as Hyderabad, or use IAM Access Analyzer, and it hides account-level IAM that the exam and the job require. Keep the Free plan for the whole course except the optional multi-account extension in M13, which needs the Paid plan.

Cost guardrails (mandatory in every lab, and checked by the lab's verification step):

- Before M1's lab ends: a zero-spend budget, a monthly cost budget with alerts at 50%, 80% and 100% (actual and forecast), a Cost Anomaly Detection monitor, and a weekly check of the Free plan credit balance (console widget or the `GetAccountPlanState` API).
- Tags on everything: `project=kiranaloop`, `lab=mNN`, `owner=purvam`, `expires=YYYY-MM-DD`; activate them as cost allocation tags.
- Every lab folder has `cost.md` (expected cost inside the credits, and the cost if left running for 24 hours and for 30 days), `cleanup.sh`, and a final step that runs `labs/tools/sweep.sh`.
- `sweep.sh` lists billable resources in ap-south-1, ap-south-2 and us-east-1 (tagged resources through the Resource Groups Tagging API, plus untaggable checks such as unattached Elastic IPs and NAT gateways) and exits non-zero if anything remains.
- Never leave these running: NAT gateways, public IPv4 addresses and unattached Elastic IPs, interface VPC endpoints, load balancers, EC2 instances, RDS and Aurora clusters, ElastiCache nodes, EKS clusters, Transit Gateway attachments, Kinesis streams in provisioned mode, KMS customer managed keys (schedule deletion), Secrets Manager secrets, Route 53 hosted zones, WAF web ACLs, GuardDuty, Inspector, Macie, Security Hub and AWS Config recorders after their labs, CloudWatch log groups without retention, EBS volumes and snapshots left behind, and anything in an unused Region.
- Labs that create hourly-billed resources say so at the top, with a timer reminder in the app, and are designed to finish and clean up inside one session.

Lab conventions:

- Layout: `labs/m01-baseline/` … `labs/m13-dr-drill/`, each with `README.md`, `starter/`, `solution/`, `verify.sh`, `cleanup.sh` and `cost.md`; shared scripts in `labs/tools/`.
- Labs before M11 provide ready-made CDK apps for any base infrastructure that is not the topic of the lab, so the learner builds the topic by hand and can still destroy everything with one command. M11 then teaches the learner to write these stacks.
- `verify.sh` prints PASS or FAIL per check using the CLI and `jq`; the app shows the expected output next to each command.
- Every runnable command in lessons and labs is executed during the build, either against AWS Emulator or against a real sandbox account, and the real output is shown. Anything that could not be run is labelled "Illustrative (not run)".

Offline and local practice:

- AWS Emulator (released by AWS in November 2026) runs on `127.0.0.1`, keeps resources in memory and returns 501 for operations it does not support. Use it for S3, DynamoDB, SQS, SNS, Lambda and CDK synth-and-deploy rehearsals before touching the real account. It does not enforce IAM the way AWS does, so IAM labs always run in the real account.
- LocalStack now needs a free account and an auth token for its non-commercial tier; mention it as an alternative, not a requirement.
- In-browser execution: none for AWS itself. The simulators in A8 run entirely in the page and are labelled as simulations of documented behaviour.

### A8. Interactive widgets for this course

1. **IAM policy evaluator.** Shows how AWS reaches allow or deny for one request. The learner edits up to five policies (identity, resource, permission boundary, SCP or RCP, session policy) and a request (principal, action, resource, condition keys). It steps through the documented evaluation order, highlights the statement that decided the outcome and explains it in words. Simulated: it implements the documented logic for common condition operators (`StringEquals`, `StringLike`, `ArnLike`, `IpAddress`, `Bool`, `NumericLessThan`, `DateGreaterThan`, `Null`, the `ForAnyValue` and `ForAllValues` qualifiers) and says to confirm real cases with the IAM policy simulator.
2. **VPC builder and packet-path tracer.** Shows a VPC with subnets, route tables, gateways, endpoints, security groups and NACLs. The learner picks a source and a destination (for example private instance to S3, or internet to ALB to instance) and steps through each hop: route lookup by longest prefix, NACL inbound and outbound with ephemeral ports, security group state, endpoint policy. Feedback names the exact blocking rule. Simulated routing logic, with Reachability Analyzer named as the real tool.
3. **CIDR and subnet planner.** Splits a VPC CIDR into subnets per AZ and tier, shows usable addresses (minus the five AWS reserves), flags overlaps with other VPCs or on-premises ranges, and allocates IPv6 /64s from a /56. Real calculations, unit-tested.
4. **Cost estimator and "left running" calculator.** The learner picks resources (NAT gateway hours and GB, public IPv4 addresses, ALB hours and LCUs, EC2 types, Lambda requests and GB-seconds, DynamoDB requests, S3 storage and requests, CloudFront transfer) and sees the monthly cost and the cost of leaving a lab running for a day, a week and a month, compared with the remaining Free plan credits. Real arithmetic on ap-south-1 prices captured at build time, each with its "checked on" date and a link to the official pricing page.
5. **DynamoDB access-pattern modeller.** The learner lists entities and access patterns, then designs partition keys, sort keys and GSIs. The tool generates sample items, runs every access pattern as a simulated Query, flags any pattern that would need a Scan, shows partition skew as a histogram, and computes read and write units from item size and consistency. Simulated storage; the capacity maths is real.
6. **Lambda concurrency and cold-start simulator.** The learner sets arrival rate, duration, reserved and provisioned concurrency and SnapStart on or off; a timeline shows concurrent executions, throttles and cold starts, with Little's law explained. Simulated with documented scaling rules, labelled as an approximation.
7. **Queue and retry simulator.** Messages flow through SQS standard or FIFO queues with visibility timeout, consumer failures, retries, DLQ redrive and an idempotency store. The learner predicts how many times a message is processed and where it ends up, then runs the simulation. Simulated.
8. **DR strategy planner.** The learner picks a strategy and the data stores, then sees estimated RPO, RTO, the monthly standby cost range and a failover timeline with the manual steps. Simulated estimates, labelled as such, with the M13 drill as the real measurement.
9. **SAA scenario trainer.** Original scenario questions in the exam's style (single and multiple response). The learner highlights the requirement keywords before answering; feedback explains every option, and the tracker shows accuracy by exam domain against the 30/26/24/20 weights. Real scoring of original questions.

Every widget has play, pause, step, reset and speed controls where it animates, works with the keyboard, supports reduced motion and explains each step in words (Part B, B5).

### A9. Portfolio projects

**P1 · KiranaLoop Storefront (M3–M5)**

- Problem: a highly available web tier for a B2B ordering platform used by neighbourhood kirana stores.
- Required features: custom two-AZ VPC with private application subnets, S3 and CloudFront static site with origin access control, ALB with ACM TLS, Auto Scaling group of Java services with no SSH and IMDSv2, gateway endpoint for S3, WAF rate-based rule, budgets and tags.
- Stack: VPC, EC2 and Auto Scaling, ALB, CloudFront, S3, WAF, Systems Manager, CloudWatch.
- Milestones: M3 network, M4 edge, M5 compute; codified later in M11.
- Acceptance criteria: Reachability Analyzer proves no internet path to instances; a 5-minute load test at 50 requests a second keeps p95 latency under 400 ms with zero 5xx during an instance refresh; the measured hourly cost is documented; the sweep is clean after destroy.
- Stretch goals: IPv6 dual-stack, Spot in a mixed-instance group, regional NAT gateway comparison.
- Publish: README (problem, architecture diagram, decisions and trade-offs, cost per hour, how to deploy and destroy), load-test results, Reachability Analyzer screenshots.
- Resume bullets: "Designed a multi-AZ web tier on AWS (VPC, ALB, Auto Scaling, CloudFront, WAF) serving [N] requests per second at p95 [X] ms with zero errors during rolling AMI updates." and "Removed all SSH and public IPs from application servers using Systems Manager and VPC endpoints, cutting the attack surface to [N] public endpoints."

**P2 · KiranaLoop Orders (M6–M9)**

- Problem: a serverless, event-driven order pipeline that must never oversell stock and must survive payment failures.
- Required features: HTTP API with Cognito JWT auth, Java 25 Lambda with SnapStart, DynamoDB single-table design, Step Functions saga with a mock UPI payment, EventBridge fan-out to SQS consumers, presigned S3 uploads for invoices, idempotency keys, DLQs.
- Stack: API Gateway, Lambda, DynamoDB, Step Functions, EventBridge, SQS, S3, Cognito.
- Milestones: M6 storage, M7 data model, M8 API and saga, M9 events.
- Acceptance criteria: 1,000 concurrent orders against 100 units of stock produce exactly 100 confirmed orders; a repeated request with the same idempotency key returns the same order; p99 API latency under 500 ms with SnapStart; a poison message reaches the DLQ and can be redriven; cost per 1,000 orders calculated.
- Stretch goals: an outbox stream from DynamoDB Streams, a Python Lambda comparison of cold starts, provisioned concurrency cost study.
- Publish: README with access-pattern table, sequence diagram of the saga, test results, cost table.
- Resume bullets: "Built a serverless order platform on AWS (API Gateway, Lambda Java 25 with SnapStart, DynamoDB, Step Functions) that handled [N] orders per minute with zero oversells in a [N]-way concurrency test." and "Cut p99 cold-start latency from [X] ms to [Y] ms using SnapStart and priming, at a cost of [Z] per 1,000 orders."

**P3 · Capstone: KiranaLoop Platform on AWS (M10–M13)**

- Problem: run the whole platform as a production-ready system that can be recreated from code, observed, secured, recovered and costed.
- Required features: all infrastructure in a multi-stack CDK app with tests and cdk-nag; GitHub Actions deployment through OIDC; the catalogue service on ECS Fargate; OpenTelemetry traces, alarms, a dashboard and a runbook; customer managed KMS keys and rotated secrets; GuardDuty findings reviewed; a tested DR plan in ap-south-2; a Well-Architected risk register; a cost report.
- Stack: CDK (Java), CloudFormation, ECS, ECR, CloudWatch, ADOT, KMS, Secrets Manager, AWS Backup, DynamoDB global tables, CloudFront origin groups.
- Milestones: M10 containers, M11 IaC and pipeline, M12 observability, M13 DR, governance and cost.
- Acceptance criteria: a clean `cdk deploy` of all stacks in under 30 minutes; `cdk destroy` leaves zero billable resources; every alarm proven by a fault injection; DR drill RTO of 15 minutes or less, measured; total spend stays inside the Free plan credits.
- Stretch goals: a written 7R migration plan for a fictional on-premises Java application, with the Azure and Google Cloud equivalents of each component.
- Publish: README (architecture diagram, ADRs, Well-Architected risks, RPO and RTO results, cost per 1,000 orders, how to run), a 5-minute demo video, the test report.
- Resume bullets: "Defined a [N]-stack AWS environment in CDK (Java) with [N] unit tests and policy checks, deployed through GitHub Actions with OIDC and no long-lived keys." and "Designed and tested a cross-Region DR plan (Mumbai to Hyderabad) with a measured RTO of [X] minutes and RPO of [Y] seconds."

### A10. Interview preparation

Question bank: at least 175 questions with model answers, follow-ups and "why this answer works" notes.

| Category | Count |
|---|---|
| IAM, KMS and secrets | 30 |
| Networking (VPC, DNS, load balancing, CDN) | 30 |
| Compute (EC2, Auto Scaling, purchase options) | 15 |
| Storage (S3, EBS, EFS, FSx) | 15 |
| Databases (RDS, Aurora, DynamoDB, caching) | 20 |
| Serverless and integration | 20 |
| Containers and infrastructure as code | 15 |
| Observability, operations and security services | 15 |
| Architecture, DR, cost and migration | 15 |

#### Must-include questions

1. Explain the shared responsibility model for EC2 versus Lambda versus RDS.
2. How does AWS evaluate a request when an identity policy allows it, a permission boundary does not mention it and an SCP allows it?
3. What is the difference between a role's trust policy and its permission policy?
4. What is the confused-deputy problem and how do external IDs and `aws:SourceArn` prevent it?
5. A user gets `AccessDenied` on `s3:GetObject`. Walk through your debugging steps.
6. How would you let an application in account A read a KMS-encrypted object in account B?
7. Why should CI pipelines use OIDC roles instead of access keys?
8. What makes a subnet public?
9. Security groups versus network ACLs: give a case where only a NACL can help.
10. A private instance cannot reach S3. List every cause you would check, in order.
11. When would you avoid a NAT gateway, and what would you use instead?
12. Gateway endpoint versus interface endpoint: differences in cost, scope and DNS.
13. VPC peering versus Transit Gateway versus PrivateLink.
14. ALB versus NLB: when do you need each?
15. How does CloudFront keep an S3 bucket private while serving its content?
16. Explain Route 53 failover routing with health checks.
17. How do you choose between On-Demand, Savings Plans, Reserved Instances and Spot?
18. How does an Auto Scaling group replace an unhealthy instance, and what decides "unhealthy"?
19. Compare S3 storage classes for logs that are read often for 30 days and rarely after.
20. How do presigned URLs work, and whose permissions do they use?
21. How would you prevent accidental public exposure of S3 data across an organisation?
22. RDS Multi-AZ versus read replicas versus Aurora replicas.
23. Design a DynamoDB table for orders by store and date, and orders by customer.
24. What causes a hot partition in DynamoDB and how do you fix it?
25. GSI versus LSI.
26. How do you make a Lambda-based order API idempotent?
27. What happens when a Lambda function consuming from SQS fails halfway through a batch?
28. SQS versus SNS versus EventBridge versus Kinesis: pick one for four given scenarios.
29. Standard versus Express Step Functions workflows.
30. ECS on Fargate versus EKS for a team of five engineers.
31. CloudFormation drift: what is it and how do you handle it?
32. How do you test infrastructure code before deploying it?
33. What would you alarm on for a customer-facing API?
34. Explain RPO and RTO and the four DR strategies with their cost.
35. What do SCPs and RCPs do, and what can they not do?
36. Your AWS bill doubled this month. How do you find out why?

Scenario and troubleshooting drills (timed, 10–15 minutes each, with a model walk-through): a private instance cannot reach the internet; Lambda times out connecting to RDS; a presigned URL returns 403; ALB returns 502 and then 504; cross-account KMS decrypt fails; the NAT gateway bill spikes; DynamoDB throttles during a sale; CloudFront serves stale content after a deploy; SQS messages are processed twice; ECS tasks fail health checks after a deploy.

Design exercises (45 minutes each, with a model architecture and a cost estimate): the KiranaLoop order platform for a Diwali sale at 20 times normal traffic; a file-upload and processing service for invoices; a multi-tenant SaaS on AWS with per-tenant isolation; DR for a payments service with an RPO of one minute; migrating a TCS-style on-premises Java and Oracle application to AWS (7R choice per component).

Mock-interview formats, each scored 1–4 on correctness, depth (the "why"), trade-offs, security and cost awareness, and communication:

- Cloud engineer technical, 45 minutes: 15 minutes of fundamentals, 20 minutes of a live troubleshooting scenario, 10 minutes of design.
- Solutions architect design, 60 minutes: requirements and assumptions, architecture, scaling, failure, security, cost, then interviewer follow-ups.
- Behavioural, 30 minutes: STAR stories tied to the projects (an outage you prevented, a cost you cut, a disagreement on design), including an Amazon Leadership Principles style variant.

Certification mapping:

- AWS Certified Solutions Architect – Associate (SAA-C03): 65 questions (50 scored, 15 unscored), 130 minutes, scaled score 100–1,000 with 720 to pass; domains Design Secure Architectures 30%, Design Resilient Architectures 26%, Design High-Performing Architectures 24%, Design Cost-Optimized Architectures 20%; USD 150; valid three years; Pearson VUE test centre or online proctoring.
- Practice: two full original practice exams of 65 questions each, clearly labelled as practice, plus 10-question drills per domain. Map every lesson to the task statements of the exam guide on a dedicated page.
- Booking advice: book once both practice exams score 80% or more; prefer a test centre in Pune, Bengaluru or Hyderabad if home internet is unstable; passing gives a 50% voucher for the next AWS exam.
- AWS Certified Cloud Practitioner (CLF-C02) is optional and not needed for this learner, who already has IT experience.

### A11. Running scenario, look and extras

Running scenario: **KiranaLoop**, a fictional B2B ordering and delivery platform that connects about 20,000 neighbourhood kirana stores in Pune, Hyderabad and Bengaluru with regional distributors. Stores browse a catalogue, place orders, pay through a mock UPI gateway and upload invoices; distributors see orders and stock; a festival sale multiplies traffic. The same entities appear everywhere: `store`, `distributor`, `product`, `order`, `payment`, `invoice`, `delivery_slot`. Sample data uses Indian names, cities, PIN codes and amounts in ₹. Example identifiers stay consistent across modules (for example store `ST-PUN-0042`, order `ORD-2026-000187`). KiranaLoop is fictional; never describe the internal systems of any real company.

Look: accent colour #c2410c (burnt orange) with a soft tint for backgrounds and callouts; adjust shades for contrast in both themes. Visual motif: stacked building blocks and dotted delivery routes between them, used for diagram frames, module icons and the progress ring. Do not use AWS logos, the AWS smile, the official AWS Architecture Icons or any trademarked artwork; draw neutral icons with clear text labels (for example "Load balancer", "Queue").

Cheat sheets: IAM evaluation and condition keys; VPC connectivity decisions; EC2 naming, purchase options and Auto Scaling; S3 classes, lifecycle and access control; database selection; DynamoDB design rules and capacity maths; Lambda and API Gateway limits; messaging choice (SQS, SNS, EventBridge, Kinesis); DR strategies; cost traps; AWS CLI commands used in the labs.

Glossary: at least 120 terms.

Extra pages:

- **AWS, Azure and Google Cloud service map:** at least 60 services in a table (category, AWS, Azure, Google Cloud, notes on real differences), because Indian service companies use all three.
- **Never leave running:** the checklist from A7 with what each item costs per hour and per month (dated), and the sweep script.
- **Free plan rules:** credits, expiry, what ends the plan early, how to upgrade, what happens to data after expiry.
- **SAA exam map:** each task statement of the exam guide linked to the lessons, labs and practice questions that cover it.
- **Architecture decision record template** and the KiranaLoop ADRs written during the course.

### A12. Verify at build time

1. AWS Free Tier rules for new accounts: credit amounts (USD 100 at sign-up plus up to USD 100 earned at the time of writing), the six-month Free plan, credit expiry (credits must be used within 12 months of account creation), the 90-day data retention after expiry, which services the Free plan blocks, and the actions that move an account to the Paid plan (joining AWS Organizations, Control Tower).
2. The two sign-up paths ("new" and "advanced"), their feature differences (Region choice, opt-in Regions, IAM Access Analyzer, Savings Plans, spend limits) and the exact console steps.
3. SAA-C03 status: still the current version at the time of writing with no SAA-C04 announced; domain weights, question counts, price, languages (the Italian version is retired after 31 December 2026) and any retirement or beta notice on the AWS Certification "coming soon" page. Also confirm CLF-C02 is current.
4. Lambda runtimes and naming: `java25`, `java21`, `nodejs26.x`, `python3.15` and their deprecation dates; the "Event Functions" and "Web Functions" naming; SnapStart support for the chosen runtime.
5. AWS Emulator: supported services and the fidelity report for S3, DynamoDB, SQS, SNS, Lambda and CloudFormation; and LocalStack's free non-commercial tier terms.
6. CDK versions (`aws-cdk-lib` 2.279.0 and the separately versioned CLI, 2.1152.0, at the time of writing), cdk-nag compatibility, and the Java CDK project template.
7. Prices in ap-south-1 used anywhere in the course: NAT gateway (zonal and regional), public IPv4 per hour, ALB, interface endpoints, EKS control plane, KMS keys, Secrets Manager, CloudWatch Logs, and the instance types the Free plan treats as eligible; also the yearly domain registration fee quoted in A3 (for example a `.com` registered through Route 53).
8. Observability: the X-Ray SDK and daemon timeline (maintenance mode since 25 February 2026; the AWS timeline page gives no end-of-support date at the time of writing), current ADOT guidance, Application Signals, and the scope of CloudWatch Omni (generally available since September 2026).
9. Security service names and trials: Security Hub versus Security Hub CSPM (Security Hub core capabilities carry no extra charge since 16 December 2026), the free-trial lengths and pricing of GuardDuty, Inspector, Macie and AWS Config, and whether each one runs on a Free plan account (AWS lists the GuardDuty and Inspector trials under the Paid plan).
10. Regions: that ap-south-2 (Hyderabad) is opt-in and supports every service used in the M13 drill (DynamoDB global tables, S3 replication), and where Graviton5 instances are available (C9g, C9gd, M9g and M9gd reached Mumbai on 17 December 2026).
11. Well-Architected Framework: the 16 November 2026 restructure (Cloud Foundations and Cloud Workloads, with the six pillars under Cloud Workloads) and the current names of the design principles for all six pillars.
12. S3 and storage: the maximum object size and request limits, and the availability and pricing in ap-south-1 of S3 Files and of EBS Adaptive Volumes (gp3a and io2a, announced on 30 November 2026); teach only what is generally available.
13. CLI and authentication: the minimum CLI version for `aws login`, Identity Center console flows, and the current IAM `AccessDenied` message format.
14. re:Invent 2026 launches: keep previews (for example Graviton5 network-optimised C9gn instances and AWS Greenlight) out of core lessons unless they are generally available at build time. Lambda MicroVMs is not one of them: it has been generally available since June 2026.

### A13. Course-specific acceptance checks

- [ ] Every lab has `cost.md`, `cleanup.sh` and `verify.sh`; the sweep script was run against a real sandbox account after each lab's clean-up during the build and exited 0 (or the lab is labelled "not run" with the reason).
- [ ] The IAM policy evaluator passes at least 40 test cases taken from documented examples (explicit deny, permission boundary, SCP, RCP, cross-account resource policy, session policy, `NotAction`, conditions), each with the expected decision recorded.
- [ ] The CIDR planner and packet-path tracer pass unit tests for reserved addresses, overlaps, longest-prefix match, NACL ephemeral ports and stateful security groups.
- [ ] The SAA practice bank has at least 130 original questions in two full exams, tagged by domain in proportions within two questions of the 30/26/24/20 weights, with every option explained and no copied exam content.
- [ ] Every CDK app synthesises with the pinned versions and passes its unit tests and cdk-nag checks in the build.
- [ ] The AWS, Azure and Google Cloud map has at least 60 rows, each checked against official comparison documentation with a date.
- [ ] Every price shown carries the Region, a "checked on" date and a link to the official pricing page.
- [ ] No AWS logos, the AWS smile or official AWS Architecture Icons appear anywhere in the file.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `aws-cloud-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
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

- Store everything in `localStorage` under one key, `aws-cloud-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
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

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `aws-cloud-course` with no shared history (`git switch --orphan aws-cloud-course`), as the other guides in that repository do. Put `aws-cloud-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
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
