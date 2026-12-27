/* KiranaLoop architecture decision records (brief A11 "the KiranaLoop ADRs written during the course"): the decisions
   the course makes and teaches, in the shape of the adr-template page, numbered in the order the modules make them.
   Names, numbers and settings are those of the lessons and labs; costs are ap-south-1 list prices through tokens.
   adr-003 (the catalogue on an Auto Scaling group, Module 5) is superseded by adr-007 (ECS on Fargate, Module 10).
   Task refpages; sources in research/modules/refpages.md. */
COURSE.addAdrs([
  {
    id: 'adr-001',
    title: 'One Free plan account: an IAM user with aws login and roles, not IAM Identity Center',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm01',
    context: `The course runs in one new AWS account on the {{term:Free plan}}, whose credits pay for every lab. People should sign in with MFA and short-lived credentials and never keep long-term access keys on a laptop ({{lesson:m01-l5}}). The usual answer, {{term:IAM Identity Center}} with permission sets, needs an AWS organization to grant access to the account: its account instance cannot do so. Creating or joining an organization moves the account to the {{term:Paid plan}} at once, which ends the Free plan's protection (no charges beyond the credits, closure instead of a bill), although the remaining credits still apply to the bills. The exam and the job also expect separation of duties: a developer role, a read-only auditor role, roles for workloads and for CI.`,
    decision: `The course uses one standalone account on the Free plan. Purvam works as the IAM user \`purvam\` with a console password and MFA and **no access keys**, and signs the CLI in with \`aws login --profile kl-dev\` (CLI {{fact:values.awsLoginMinCli}} or later). Daily work happens in the roles \`kl-developer\` and \`kl-readonly-auditor\`, assumed from \`kl-dev\` with MFA ({{lesson:m02-l3}}); they stand in for the permission sets \`KlDeveloper\` and \`KlReadOnlyAuditor\` of an organisation. Workloads use roles such as \`kl-app-role\`, and GitHub Actions uses the OIDC role \`kl-github-deploy\` ({{lesson:m02-l4}}).`,
    consequences: `- **Easier:** the account stays on the Free plan for the whole course; no access key exists anywhere, so none can leak; each task runs with the permissions of one role, and the role names map one to one onto permission sets later.
- **Harder:** without an organisation there are no SCPs or RCPs, so the guardrails are IAM policies, budgets and the sweep; the IAM user is a long-lived identity whose password and MFA device must be protected; one account holds every lab, so tags and \`kl-\` names are what keep them apart.
- **Cost:** none for IAM, STS or \`aws login\`.
- **Watch:** \`aws iam list-access-keys --user-name purvam\` stays empty; CloudTrail shows role sessions, not the user, for daily work.
- **Revisit when** the account leaves the Free plan or a second person joins: then AWS Organizations with IAM Identity Center, a log-archive account and SCPs ({{lesson:m13-l3}}), as the optional Module 13 extension rehearses.`,
    alternatives: [
      '**AWS Organizations with IAM Identity Center now:** the company standard, but it moves the account to the Paid plan in the first week of the course.',
      '**An IAM Identity Center account instance:** it can sign people in to applications, but it cannot grant access to the AWS account itself.',
      '**An IAM user with access keys for the CLI:** works with every tool, but the keys never expire and leak through Git commits, screenshots and old laptops.',
      '**The root user for daily work:** it cannot be limited by any policy; it is kept for the few root-only tasks, with MFA and no keys.'
    ]
  },
  {
    id: 'adr-002',
    title: 'Private subnets reach AWS services through VPC endpoints, not a NAT gateway',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm03',
    context: `\`kl-vpc\` (10.20.0.0/16) has public, private (app) and isolated (data) subnets in ap-south-1a and ap-south-1b ({{lesson:m03-l2}}). Almost everything the private app tier talks to is an AWS service in the same Region: S3 for product images and invoices (about 900 GB a month), DynamoDB, ECR image pulls, CloudWatch Logs, Secrets Manager and Systems Manager. Nothing in the course calls a third party on the internet: the UPI gateway is a mock function. The classic design, one zonal {{term:NAT gateway}} per AZ so that an AZ failure stays in its AZ, costs {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460}} a month for the two gateways and their public IPv4 addresses before a byte flows, plus {{price:vpc.nat.zonal.gb}} for every GB: the S3 traffic alone would add {{cost:vpc.nat.zonal.gb * 900}} a month ({{lesson:m03-l4}}).`,
    decision: `\`kl-vpc\` has **no NAT gateway**. S3 and DynamoDB are reached through {{term:gateway endpoint}}s on the private route tables, and other AWS APIs through {{term:interface endpoint}}s with private DNS ({{lesson:m03-l5}}): \`ssm\` and \`ssmmessages\` for Session Manager in Module 3, plus \`autoscaling\` in Module 5, and \`ecr.api\`, \`ecr.dkr\` and \`logs\` for Fargate in Module 10. Labs place interface endpoints in one AZ to halve their cost; production places each one in every AZ that runs workloads. Endpoint policies limit what may pass, for example the S3 endpoint allows only the buckets the tier needs. A workload that needs a third-party API later gets its own egress (a NAT gateway per AZ or a regional NAT gateway) and its own ADR.`,
    consequences: `- **Easier:** no hourly NAT charge and no per-GB processing for S3 and DynamoDB, which gateway endpoints carry for nothing; private subnets have no route to the internet at all, so a compromised task has no direct path out, and endpoint policies form a data perimeter.
- **Harder:** every further AWS service the tier calls needs its own interface endpoint at {{price:vpc.endpoint.interface.hour}} per AZ ({{cost:vpc.endpoint.interface.hour * 2 * 730}} a month in two AZs) plus {{price:vpc.endpoint.interface.gb}}; from about five endpoints in two AZs their hourly charge passes that of a NAT gateway per AZ, although they stay cheaper per GB. Anything that downloads from the internet (Maven Central, GitHub, Docker Hub) must run elsewhere: images and JARs are built outside and pulled from ECR and S3.
- **Watch:** a new dependency shows up as a connection timeout; Reachability Analyzer and VPC Flow Logs find the missing endpoint or security group rule ({{lesson:m03-l7}}).
- **Revisit when** a workload needs a real third-party API, such as a production payment gateway, or the endpoint count passes the NAT break-even.`,
    alternatives: [
      '**One zonal NAT gateway per AZ:** the textbook design, and resilient, but it costs every hour whether or not traffic flows and charges for every GB of S3 and ECR traffic that never needed the internet.',
      '**One NAT gateway shared by both AZs:** half the hourly cost, but an AZ failure cuts egress for both AZs, and traffic from the other AZ pays {{price:data.interaz.gb}} each way.',
      '**A regional NAT gateway:** simpler routing, billed for each AZ it is active in like zonal gateways, so the cost objection is the same.',
      '**A NAT instance:** cheaper per hour, but a single instance you patch, scale and replace yourself.',
      '**Public subnets with a public IPv4 address on every instance or task:** no NAT, but {{price:vpc.ipv4.hour}} per address and every workload reachable from the internet.'
    ]
  },
  {
    id: 'adr-003',
    title: 'Run the catalogue service on an Auto Scaling group of Graviton instances behind kl-alb',
    status: 'Superseded by adr-007',
    date: '2026-12-23',
    module: 'm05',
    context: `The catalogue service (\`labs/shared/catalogue-service\`, Java 25, port 8080, \`GET /health\`) must survive the loss of an instance or an AZ, scale for the festival sale and deploy new versions without downtime ({{lesson:m05-l4}}). At this point of the course the team knows EC2, launch templates and Systems Manager, but no container tooling. Two t4g.small instances cost {{cost:ec2.t4g.small.hour * 2 * 730}} a month plus {{cost:ebs.gp3.gbmonth * 16}} for their 8 GB root volumes; \`kl-alb\` adds {{cost:(elb.alb.hour + vpc.ipv4.hour * 2) * 730}} with its two public addresses.`,
    decision: `The catalogue runs on the Auto Scaling group \`kl-catalogue-asg\` (minimum 2, maximum 4, desired 2) across the two private app subnets, from the launch template \`kl-catalogue-lt\`: the newest Amazon Linux 2023 arm64 AMI, IMDSv2 required, the instance profile with \`kl-app-role\`, and user data that installs Amazon Corretto 25 and fetches the JAR from the artefact bucket. ELB health checks with a grace period, the lifecycle hook \`kl-launch-ready\` and target tracking at 50% CPU (\`kl-cpu-50\`) keep it healthy and sized; new versions roll out with an instance refresh that rolls back automatically when the alarm \`kl-catalogue-5xx\` fires.`,
    consequences: `- **Easier:** every part is a plain EC2 concept the team can inspect with Session Manager; scaling and replacement need no extra service; the instance refresh with automatic rollback makes deployments safe.
- **Harder:** an instance takes minutes to become healthy, because it installs the JDK and downloads the JAR at boot; the recipe is spread over an AMI, a launch template, user data and a systemd unit; capacity comes in whole instances (two vCPUs each) for a service that needs half a vCPU; AMIs must be kept current.
- **Superseded:** in Module 10 the same service moves into an image and onto ECS with Fargate ({{lesson:m10-l1}} maps each setting), recorded in adr-007.`,
    alternatives: [
      '**Containers on ECS:** fewer moving parts per deployment, but they need image and registry skills that the course teaches only in Module 10 (adopted then, in adr-007).',
      '**One larger instance:** simplest, but no AZ resilience and no rolling deployment.',
      '**Elastic Beanstalk:** hides the moving parts that Module 5 exists to teach, and the exam still expects you to know them.'
    ]
  },
  {
    id: 'adr-004',
    title: 'Keep stores, orders and stock in one DynamoDB table, kl-orders, with single-table design',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm07',
    context: `The order path serves about 20,000 stores, millions of orders a year and about 600 products per store, with a festival peak many times the normal rate. Its six access patterns are known ({{lesson:m07-l7}}): a store profile; a store's orders by date range, newest first; an order by its ID alone; a store's stock list; one stock item, read strongly before it is reserved; and the low-stock items of a store. The order page reads a store's profile, orders and stock together, and reserving the stock of every line of an order must succeed or fail as a whole. DynamoDB has no joins and answers efficiently only the questions its keys were built for. The team comes from Oracle and SQL and is new to NoSQL key design.`,
    decision: `Stores, orders and stock live in **one table, \`kl-orders\`**, keyed \`PK\` and \`SK\`: a store's items share \`PK = STORE#<storeId>\`, with \`SK = PROFILE\`, \`ORDER#<date>#<orderId>\` and \`STOCK#<productId>\`. \`GSI1\` (\`GSI1PK = ORDER#<orderId>\`, \`GSI1SK = ORDER\`, projecting all attributes) finds an order by its ID; the sparse \`GSI2\` (\`GSI2PK = LOWSTOCK#<storeId>\`, set only while \`qty\` is below \`reorderLevel\`) lists low stock. The table uses on-demand capacity with a ceiling of 4,000 read and 2,000 write request units a second. Every request on the order path is a \`GetItem\`, \`Query\` or transaction on a key; nothing on it scans ({{lesson:m07-l8}}).`,
    consequences: `- **Easier:** one Query returns a store's profile, orders and stock as one item collection; transactions keep multi-item changes atomic (the stock of every line in one reservation, the order with its \`Idempotency-Key\` record in another); capacity, backups and alarms are set once; on-demand writes cost {{price:ddb.ondemand.wru.million}} with no capacity to pay for while the table is idle, and the ceiling caps a runaway loop.
- **Harder:** a new question needs a new key or index, not new SQL; analytical questions (totals by city, ad-hoc filters) must be answered elsewhere, which is why the reporting database \`kl-reporting\` of the Module 7 lab is PostgreSQL; point-in-time recovery, the encryption key, the stream and global replication apply to every entity at once; the design lives in the access-pattern table and must be kept with the code.
- **Watch:** throttled requests and consumed capacity per pattern, a hot store partition at the sale, and item size as order lines grow.
- **Revisit when** the questions change faster than the keys can, or another team takes ownership of one entity.`,
    alternatives: [
      '**A table per entity (stores, orders, stock):** familiar from the relational model, but the order page needs several requests, and each table needs its own capacity, backups and alarms for data that is always read together.',
      '**RDS or Aurora PostgreSQL for orders:** joins and new questions in SQL, but instance hours (or Aurora capacity units) bill while the shops are closed, Lambda connections need RDS Proxy, and every write of the festival peak goes through one writer instance; kept for reporting.',
      '**Provisioned capacity with auto scaling:** cheaper at a steady high load, but idle capacity bills every hour and auto scaling lags behind the start of a sale.'
    ]
  },
  {
    id: 'adr-005',
    title: 'Place each order with a Step Functions saga, kl-order-saga, with compensation',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm08',
    context: `Placing an order touches three systems: stock in \`kl-orders\`, the UPI payment gateway (a mock function in the course) and the order record. No transaction spans them: a DynamoDB transaction covers only DynamoDB items. Payments can be declined, time out or stay pending for a few seconds while the payer approves on the phone. Store apps retry on a bad network, so the same order can arrive twice; the API sends an \`Idempotency-Key\` header. Support staff must be able to see what happened to \`ORD-2026-000187\` step by step ({{lesson:m08-l3}}, {{lesson:m08-l7}}).`,
    decision: `\`kl-place-order\` (Java 25 on arm64 with SnapStart, behind the HTTP API \`kl-orders-api\` with its JWT authorizer) validates and prices the order, writes the order and its \`Idempotency-Key\` record in one DynamoDB transaction, and starts an execution of the **Standard workflow \`kl-order-saga\`** named after the order ID. The saga reserves the stock of every line in one transaction, each line with the condition \`qty >= n\` (\`ReserveStock\`), requests the UPI payment with retries and checks it up to five times while it is pending, then confirms the order (\`ConfirmOrder\`). Any failure after the reservation runs the compensating \`ReleaseStock\`, retried six times, and ends in \`PaymentFailed\`; an empty shelf ends in \`OutOfStock\` with nothing to undo. The API answers 201 with the order ID, and the app reads the outcome with \`GET /orders/{id}\`.`,
    consequences: `- **Easier:** retries, waits and compensation are declared in the state machine instead of hand-written; every step is visible in the execution history for 90 days; a duplicate start with the same order ID cannot run the saga twice; each step is a small piece that can be tested on its own.
- **Harder:** the order is not confirmed when \`POST /orders\` returns, so the app shows a pending state and asks again; stock is reserved (marked \`RESERVED\`) while an order is in flight; every step and compensation must be idempotent, and a compensation that keeps failing needs an alarm and a person.
- **Cost:** about eight state transitions per order, {{cost:sfn.standard.1k * 8}} per 1,000 orders at {{price:sfn.standard.1k}}: more than the API, the functions and DynamoDB together, in exchange for exactly-once steps, the audit trail and compensation without custom code.
- **Watch:** failed executions, and the p99 of the saga's \`ExecutionTime\`, which the Module 12 lab alarms on above 2,000 ms.
- **Revisit when** confirmation must be synchronous at a much higher volume, or the real gateway reports results by webhook (a callback task token fits better than polling).`,
    alternatives: [
      '**All steps inside kl-place-order:** fewer parts, but retries, waits and compensation become hand-written code in a function with a 10-second timeout, and a crash between steps leaves stock reserved with no record of why.',
      '**Choreography with events** (each service reacting to `OrderPlaced` or `PaymentFailed`): looser coupling, and used after the order is placed (adr-006), but the state of one order would be spread across services and its compensation hard to follow.',
      '**An Express workflow started with StartSyncExecution:** an answer within the API call and cheaper per execution, but at most five minutes, at-most-once execution, no execution history outside CloudWatch Logs and no callback pattern.',
      '**One DynamoDB transaction for everything:** impossible, because the payment gateway cannot take part in it.'
    ]
  },
  {
    id: 'adr-006',
    title: 'Fan out OrderPlaced through the EventBridge bus kl-orders-bus to one SQS queue per consumer',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm09',
    context: `Three consumers need every new order: inventory updates the day's sales figures, notifications sends an SMS to the store owner, and analytics loads the order into the data lake; more will follow, such as a distributor dashboard. The order API must not wait for them or fail when one of them is down. Consumers must be able to fall behind, be paused or be fixed and then catch up, and a consumer that lost events must be able to get them again. Each consumer cares about different events and fields. Volume: about 1.2 million \`OrderPlaced\` events a month of about 1 KB ({{lesson:m09-l2}}).`,
    decision: `New orders are published from the table's stream to the custom bus **\`kl-orders-bus\`** as \`OrderPlaced\` events (source \`kl.orders\`, detail \`orderId\`, \`storeId\`, \`items\`, \`totalInr\`, \`placedAt\`), so an order and its event cannot disagree ({{lesson:m09-l5}}). One rule per consumer sends matching events to that consumer's own queue: \`kl-inventory-q\`, \`kl-notifications-q\` and \`kl-analytics-q\`, each with a dead-letter queue after three receives and a queue policy that admits only its rule (\`aws:SourceArn\`). The archive \`kl-orders-archive\` keeps every \`kl.orders\` event for 30 days for replay. Consumers are idempotent on \`orderId\`.`,
    consequences: `- **Easier:** the API publishes once and knows no consumer; a slow or broken consumer only fills its own queue; a poison message parks in that consumer's DLQ and is redriven after the fix; rules filter on any field; a lost day is replayed from the archive; a new consumer is a new rule and queue.
- **Harder:** more parts to secure and watch (bus, rules, queues, DLQs, policies, archive); delivery is at least once and unordered, so consumers deduplicate and sort by \`placedAt\` where order matters; a missing queue policy makes \`put-targets\` succeed while every delivery fails; changing the event shape needs versioning.
- **Cost:** publishing 1.2 million events costs {{cost:eventbridge.events.million * 1.2}} a month, with free delivery to queues in the same account; the archive adds {{cost:eventbridge.archive.gb * 1.2}} a month for the events it takes in.
- **Watch:** an alarm on the depth of each DLQ, the rules' \`FailedInvocations\` and the age of the oldest message in each queue.
- **Revisit when** a consumer needs the full ordered history or many readers of the same stream (Kinesis Data Streams), or consumers move to other accounts.`,
    alternatives: [
      '**An SNS topic with filter policies and SQS subscriptions:** simple and cheap for high-volume fan-out, with filters on attributes or the body, but AWS service events cannot join the same rules and there is no archive to replay from; SNS stays for messages to people (SMS, email).',
      '**Direct calls from kl-place-order to each consumer:** the simplest start, but the API slows with every consumer and fails whenever one is down.',
      '**Kinesis Data Streams:** ordered per key and replayable by many readers, but billed per shard or per stream every hour, with consumers that track their own position; kept for clickstream data ({{lesson:m09-l3}}).',
      '**One queue shared by all consumers:** each message reaches only one consumer, so it is not fan-out.'
    ]
  },
  {
    id: 'adr-007',
    title: 'Run the catalogue service on ECS with Fargate, not on EKS',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm10',
    context: `Supersedes adr-003. The catalogue service needs rolling deployments that roll back by themselves, scaling for the sale, private subnets without a NAT gateway (adr-002) and \`kl-alb\` in front. Its Module 5 form (adr-003) boots slowly and spreads its recipe over an AMI, user data and a systemd unit. KiranaLoop's platform team is five engineers who deploy only to AWS and have never run Kubernetes ({{lesson:m10-l4}}). An EKS cluster costs {{price:eks.cluster.hour}} ({{cost:eks.cluster.hour * 730}} a month) before any node, {{price:eks.cluster.extended.hour}} once its Kubernetes version reaches extended support, and needs an upgrade at least once a year.`,
    decision: `The catalogue runs as the ECS service \`kl-catalogue\` in the cluster \`kl-cluster\` on **AWS Fargate**: arm64 tasks of 0.5 vCPU and 1 GB, two of them across the two private app subnets, behind \`kl-alb\` with a target group of type \`ip\`. Images are built once, pushed to the ECR repository \`kl-catalogue\` with immutable tags and scanning on push, and pulled through the \`ecr.api\`, \`ecr.dkr\` and \`logs\` interface endpoints and the S3 gateway endpoint. Deployments use the circuit breaker with rollback ({{lesson:m10-l2}}).`,
    consequences: `- **Easier:** no cluster fee and nothing to upgrade but the images; nothing is installed at boot, so a new task is healthy in about a minute; task roles, ALB target groups and CloudWatch Logs are built in; capacity is sized per task.
- **Harder:** the setup is AWS-only, so the manifests and tools of the Kubernetes world (Helm charts, operators, GitOps tools such as Argo CD) do not apply; at a steady high load Fargate costs more per vCPU than well-packed EC2 capacity; the team must learn images, registries and task definitions.
- **Cost:** {{cost:(0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm) * 730}} a month for each always-on task, billed per second, plus the interface endpoints, which are the largest hourly line of the Module 10 lab.
- **Watch:** CPU and memory per task for right-sizing, and circuit-breaker rollbacks.
- **Revisit when** the team adopts Kubernetes elsewhere, needs portability across clouds, or runs a shared platform for many teams.`,
    alternatives: [
      '**Amazon EKS (with managed node groups, Fargate or Auto Mode):** the industry standard and portable, but a fixed cluster fee, add-ons to run and a yearly upgrade project for a team that has never operated Kubernetes.',
      '**ECS on EC2 capacity providers:** cheaper per vCPU at high steady utilisation, but instance patching, scaling and packing come back.',
      '**Stay on the Auto Scaling group (adr-003):** it works, but slow boots and a recipe spread over four places make every release heavier than a new task definition revision.'
    ]
  },
  {
    id: 'adr-008',
    title: 'Define the platform as one AWS CDK app in Java, not in Terraform',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm11',
    context: `By Module 11 the platform has a network, a table, an API with functions and a saga, and an event bus with queues, so far built by hand and by ready-made \`base-cdk\` apps. It must become repeatable, reviewable and reversible, deployed from GitHub Actions without stored keys. The team writes Java every day. KiranaLoop runs only on AWS. A small team has no wish to store, lock and protect infrastructure state itself ({{lesson:m11-l5}}).`,
    decision: `The platform is **one AWS CDK app in Java** (Maven, package \`com.kiranaloop.cdk\`, \`aws-cdk-lib\` {{fact:versions.cdkLib}} with CDK CLI {{fact:versions.cdkCli}}) with the stacks \`KlNetwork\`, \`KlData\`, \`KlApi\` and \`KlAsync\`, deployed through CloudFormation ({{lesson:m11-l3}}). Every pull request runs \`cdk synth\`, the unit and snapshot tests, cdk-nag and \`cdk diff --fail-on destructive\`; a merge to \`main\` deploys from GitHub Actions through the OIDC role \`kl-github-deploy\` ({{lesson:m11-l4}}). The prod stage (\`-c stage=prod\`) turns on termination protection and keeps the table and user pool with deletion protection; the lab stage can be destroyed completely.`,
    consequences: `- **Easier:** infrastructure in the language, IDE and build tool of the application; typed props and \`grant*\` methods instead of hand-written IAM; CloudFormation keeps the state and rolls back a failed deployment; tests and cdk-nag run before anything reaches the account; no charge for the \`AWS::*\` resource types.
- **Harder:** AWS only, with no providers for GitHub or other clouds; deployments are as fast as CloudFormation, and a stack can get stuck in a state such as \`UPDATE_ROLLBACK_FAILED\`; a Java CDK build needs a JDK, Maven and Node.js for the CLI in CI; the app and the CLI have separate versions to pin and update.
- **Cost:** none for the tools; the bootstrap bucket and repository keep every uploaded asset, so old assets are cleaned up now and then.
- **Watch:** \`cdk diff\` in every pull request and \`cdk drift\` on a schedule for changes made outside the code.
- **Revisit when** KiranaLoop runs on a second cloud or manages many non-AWS services from the same code.`,
    alternatives: [
      '**Terraform or OpenTofu in HCL:** providers for every cloud and a large community, but a state file to store, lock and protect, no automatic rollback, a second language for a Java team, and the Business Source License for Terraform 1.6 and later; CDK for Terraform was archived on 10 December 2025.',
      '**CloudFormation templates in YAML:** nothing extra to install, but long templates, hand-written IAM policies and no unit tests in the team\'s language.',
      '**Keep the CLI scripts of Modules 1 to 10:** fine for learning each service, but not reviewable, repeatable or reversible as a whole platform.'
    ]
  },
  {
    id: 'adr-009',
    title: 'Recover in Hyderabad (ap-south-2) with a pilot light for the Mumbai (ap-south-1) platform',
    status: 'Accepted',
    date: '2026-12-23',
    module: 'm13',
    context: `High availability across AZs does not cover the loss of a Region ({{lesson:m13-l2}}). The order API needs a recovery point objective of 15 minutes and a recovery time objective of 1 hour; the storefront should keep serving pages by itself. Order and store data must stay in India, and Hyderabad (ap-south-2) is the other Indian Region, an opt-in Region that must be enabled first ({{lesson:m01-l2}}). Standby cost matters for a young business, and a failover must not depend on the control plane of the Region that failed. Live replication copies deletes and corruption as faithfully as good writes.`,
    decision: `Mumbai stays primary and Hyderabad is the recovery Region, with a **pilot light**. \`kl-orders\` is a {{term:global table}} with a replica in ap-south-2; the CDK app deploys the order API, its functions and \`kl-order-saga\` in ap-south-2, where they sit idle; a Route 53 failover record moves API traffic once Mumbai's health check fails and the runbook has switched Hyderabad on. The storefront bucket replicates to \`kl-storefront-dr-<suffix>\` and a CloudFront origin group fails GET requests over to it by itself. Nightly AWS Backup jobs copy \`kl-orders\` to the locked vault \`kl-vault-dr\` for what replication cannot fix. The Module 13 drill measures the real RTO and RPO and rehearses the failback.`,
    consequences: `- **Easier:** orders are current in Hyderabad within seconds and the storefront fails over without anyone acting; the idle stack bills almost nothing because Lambda, API Gateway and Step Functions bill per request; the data stays in India.
- **Harder:** the RTO depends on a runbook and people (switching Hyderabad on, checking it, changing traffic), so it must be drilled; with the default multi-Region eventual consistency a global table resolves conflicting writes to the last writer, so writes go to one Region at a time and failback needs a plan; replication copies a bad deploy's damage, so backups stay essential; ap-south-2 must be enabled well before it is needed, and each service and feature must be checked there.
- **Cost:** standby is mostly per use: replicated writes at {{price:ddb.global.rwru.million}}, S3 replication transfer at {{price:data.interregion.gb}}, and the storage of replicas and backup copies; there is no hourly charge for the idle stack.
- **Watch:** the global table's \`ReplicationLatency\`, the age of the last copy in \`kl-vault-dr\`, and the RTO and RPO of each drill.
- **Revisit when** the business needs an RTO of minutes (warm standby) or wants both Regions serving users (active/active).`,
    alternatives: [
      '**Backup and restore only:** the cheapest standby, but deploying every stack and restoring the data takes hours and misses the 1-hour RTO.',
      '**Warm standby:** a scaled-down copy that runs all the time (for example a Fargate task and a database replica): minutes of RTO, but an always-on bill.',
      '**Multi-site active/active:** near-zero RTO, but two full production stacks and write conflicts to design for.',
      '**A recovery Region outside India, such as Singapore:** more services and capacity, but the data would leave India.'
    ]
  }
]);
