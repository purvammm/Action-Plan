/* Interview bank, part 3 (task xiv3): 20 questions on databases (RDS, Aurora, DynamoDB, caching;
   iv-database-01 to iv-database-20) and 20 on serverless and integration (Lambda, API Gateway, Cognito,
   Step Functions, SQS, SNS, EventBridge, Kinesis; iv-serverless-01 to iv-serverless-20), with model
   answers, follow-ups and "why this answer works" notes. Grounded in Modules 7, 8 and 9 and their labs;
   prices only through tokens. Facts, sources and the reasoning behind each freq value:
   research/modules/xiv3.md. Must-include questions from brief A10: 22, 23, 24, 25 (database) and
   26, 27, 28, 29 (serverless). */
COURSE.addInterview([
  {
    id: 'iv-database-01', cat: 'database', module: 'm07', type: 'design', difficulty: 2, freq: 'very common',
    q: `How do you choose between RDS, Aurora and DynamoDB for a new service, and when does a cache belong in front of it?`,
    answer: `I start from the data and the questions, not from the list of services. If the questions are relational and keep changing (joins, \`GROUP BY\`, reports nobody can list in advance), I want a relational engine. If I can list every access pattern, the requests are small key lookups and the traffic is spiky or very large, DynamoDB fits: each request costs the same at any scale, and there are no servers or connection limits to manage.

Between RDS and Aurora the question is operations and scale. RDS for PostgreSQL is the simpler and usually cheaper choice for a modest, steady database. Aurora separates compute from a storage volume kept six times across three AZs, so failover is faster, replicas share storage, and Aurora Serverless v2 follows spiky or idle load.

KiranaLoop uses both kinds. The order path is \`kl-orders\` in DynamoDB: six known access patterns, one item collection per store, conditional writes that stop overselling, and on-demand capacity for a festival sale at 20 times normal traffic. The finance reports live in RDS for PostgreSQL, \`kl-reporting\`, fed by a stream consumer, because monthly sales by city and distributor are SQL questions.

A cache comes last. I add ElastiCache only when reads far outnumber writes, slightly stale data is acceptable and the database is measurably the bottleneck, as with catalogue reads during a sale. Before I commit I write down the access patterns, the read-to-write ratio, the consistency each read needs and the cost at peak.`,
    followups: [
      { q: `When would you avoid DynamoDB even though the scale is large?`,
        a: `When the questions are unknown or analytical: ad-hoc reports, many-way joins, aggregations over months. DynamoDB answers only the questions its keys were designed for, so analytics goes to an export in S3 queried with Athena or Redshift.` },
      { q: `Why not Aurora for every relational workload?`,
        a: `For a small, steady database it costs more than it returns. \`kl-reporting\` holds a few GB a year, so RDS on a small Graviton instance is enough. Aurora pays when I need fast failover, many readers, Global Database or clones.` }
    ],
    why: `It decides from access patterns and query shape first, then from operations and cost, which is the order interviewers want. Giving each KiranaLoop workload its own store, with the reason, shows the candidate treats no database as the default answer.`
  },
  {
    id: 'iv-database-02', cat: 'database', module: 'm07', type: 'concept', difficulty: 2, freq: 'very common', must: 22,
    q: `RDS Multi-AZ versus read replicas versus Aurora replicas: what does each give you?`,
    answer: `They solve different problems. Multi-AZ is for availability, read replicas are for read scaling and copies in other Regions, and Aurora replicas give both because they share Aurora's storage.

A **Multi-AZ DB instance** keeps a synchronous standby in a second AZ. A commit waits for it, so failover loses no committed data, but the standby serves no reads, and failover typically takes 60 to 120 seconds while RDS moves the same DNS name to the standby. A **Multi-AZ DB cluster**, for MySQL and PostgreSQL, has a writer and two readable standbys, commits once one of them acknowledges, and typically fails over in under 35 seconds.

A **read replica** is a separate instance fed by asynchronous replication, with its own endpoint. It takes reports off the primary and can sit in ap-south-2 for disaster recovery, but it can lag, never fails over on its own, and promoting it is a manual step that loses whatever had not arrived.

**Aurora replicas**, up to 15, read the same cluster volume as the writer, so lag is usually far below 100 milliseconds and adding one copies no data. They are also the failover targets, chosen by promotion tier, and service typically returns in under 60 seconds.

For a KiranaLoop reporting database on db.m6gd.large, analysts plus fast failover point to the cluster, at {{cost:rds.pg.m6gd.large.cluster.hour * 730}} a month against {{cost:rds.pg.m6gd.large.multiaz.hour * 730}} for a Multi-AZ instance. None of these copies undoes a bad \`DELETE\`: that needs point-in-time recovery.`,
    followups: [
      { q: `After an RDS failover the database is back, but your Java service keeps failing for minutes. Why?`,
        a: `Failover moves the DNS name to the standby, and the JVM may still cache the old address. Set \`networkaddress.cache.ttl\` to 60 seconds or less and let the pool reconnect, or use RDS Proxy or the AWS Advanced JDBC Wrapper, which follow the new primary without waiting for DNS.` },
      { q: `Can you send reads to the Multi-AZ standby to save the cost of a replica?`,
        a: `Not in a Multi-AZ DB instance deployment: its standby accepts no connections. Use a read replica, or a Multi-AZ DB cluster, whose two standbys serve reads through the reader endpoint.` }
    ],
    why: `It separates the three by purpose, replication mode and failover behaviour, with numbers, instead of listing them as three ways to copy data. Ending on backups shows the candidate knows replication copies mistakes too.`
  },
  {
    id: 'iv-database-03', cat: 'database', module: 'm07', type: 'scenario', difficulty: 2, freq: 'common',
    q: `At 14:05 a deployment ran a \`DELETE\` without a \`WHERE\` clause on the RDS for PostgreSQL reporting database. How do you recover, and what do you check afterwards?`,
    answer: `First I stop the damage: pause the job that ran it, so nothing writes changes I would have to merge later. Multi-AZ cannot help, because the standby received the \`DELETE\` synchronously, within milliseconds.

The tool is point-in-time recovery. RDS keeps daily snapshots plus transaction logs uploaded every five minutes, so within the retention period I can restore to any second. I restore \`kl-reporting\` to 14:04:59 with \`restore-db-instance-to-point-in-time\`. A restore always creates a **new** instance with its own endpoint; the damaged one is left as it is.

Then there are two options. If nothing important was written after 14:05, I swap: rename the damaged instance and give the restored one the production name, so the endpoint follows. If valid rows arrived after 14:05, I keep production running and copy only the deleted rows back from the restored instance, which is often the safer path.

A restore copies the data, not every setting. Before any cutover I check the security group, which falls back to the VPC default unless I name one, the parameter group, Multi-AZ, backup retention, deletion protection, tags and the Extended Support setting. Then I compare row counts with a known figure, as the Module 7 lab does.

Afterwards I fix the cause: SQL changes reviewed, run inside a transaction and rehearsed on a restored copy first. And I check retention: the CLI and API default is one day, so I set seven or more.`,
    followups: [
      { q: `How recent can a point-in-time restore be?`,
        a: `Usually within the last five minutes, because transaction logs reach S3 every five minutes. \`describe-db-instances\` shows the exact \`LatestRestorableTime\`.` },
      { q: `When would you take a manual snapshot instead?`,
        a: `Before a risky change, and for copies kept beyond 35 days or shared with another account or Region. Manual snapshots stay until you delete them; automated backups follow the retention period.` }
    ],
    why: `The answer recovers without making things worse: it stops the writer, restores to a new instance, chooses between swapping and copying rows back, and checks what a restore does not copy. Explaining why Multi-AZ cannot help shows the candidate knows what replication protects against.`
  },
  {
    id: 'iv-database-04', cat: 'database', module: 'm07', type: 'concept', difficulty: 2, freq: 'common',
    q: `How does Aurora store data, and why does it fail over faster than RDS?`,
    answer: `Aurora separates compute from storage. The DB instances, one writer and up to 15 readers, all use one cluster volume. Aurora splits that volume into 10 GB segments and stores each segment six times, two copies in each of three AZs, however many instances run. It is designed to keep writing with two copies lost and keep reading with three lost, so an AZ outage costs no data. The writer persists only log records to the storage layer, not whole pages, and backups stream continuously to S3, so there is no backup window.

Failover is faster because nothing has to be copied or replayed onto a standby's own disk. The readers already see the same volume, usually far less than 100 milliseconds behind. When the writer fails, Aurora promotes the reader with the best promotion tier, 0 being first, and the cluster endpoint follows it. Service typically returns in under 60 seconds, often under 30. With no reader at all, Aurora has to recover the writer itself, which typically takes under 10 minutes, so production clusters keep at least one reader in another AZ.

At KiranaLoop the cluster \`kl-aurora\` has its writer and a tier-1 reader in different AZs, and a reporting reader in tier 15 behind a custom endpoint for analysts, so a heavy report never becomes the failover target.

What I check: that writes and read-after-write use the cluster endpoint and other reads the reader endpoint, that connection pools reconnect after a failover, and the \`AuroraReplicaLag\` metric.`,
    followups: [
      { q: `Why does the reader endpoint sometimes leave one reader much busier than the others?`,
        a: `It balances connections through DNS, not queries. A pool that opens all its connections at start-up can land on one reader, so pools should recycle connections, or groups of readers get custom endpoints.` },
      { q: `What is an Aurora clone, and when do you use one?`,
        a: `A new cluster that shares the source's pages copy-on-write: ready in minutes, storing only the pages that change. I use one to test a risky migration on production-sized data without waiting for a snapshot restore.` }
    ],
    why: `It explains the mechanism (a shared six-copy volume, quorum writes, promotion tiers) and derives the faster failover from it instead of stating it. The numbers and the "no reader" case show production awareness.`
  },
  {
    id: 'iv-database-05', cat: 'database', module: 'm07', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Aurora Serverless v2 or a provisioned Aurora instance: when is serverless cheaper, and when is it not?`,
    answer: `Serverless v2 replaces a fixed instance class with Aurora capacity units. One ACU is about 2 GiB of memory with matching CPU and networking. Each \`db.serverless\` instance scales between a minimum and a maximum I set, from 0 to 384 ACUs on current versions, in steps as small as 0.5 ACU, billed per second at {{price:aurora.serverless.acu.hour}} per ACU-hour.

It pays when load is spiky, idle much of the day or unknown: development databases, a reporting cluster used in office hours, a new product. With a minimum of 0 the instance auto-pauses after an idle period I choose, between 300 seconds and one day, and stops paying for compute; storage is still billed. The first connection after a pause waits about 15 seconds, longer after a day asleep, so client timeouts must allow for it. An attached RDS Proxy, or being the primary of a Global Database, prevents the pause.

It loses for databases that are busy all day. A provisioned \`db.r8g.large\` with 16 GiB costs {{cost:aurora.pg.r8g.large.hour * 730}} a month; the same memory as 8 ACUs around the clock costs {{cost:aurora.serverless.acu.hour * 8 * 730}}. KiranaLoop's order path is in DynamoDB, so for it the question concerns the reporting and test clusters: serverless with a low minimum for them, provisioned instances, later with Reserved Instances, for a steady production writer.

Before deciding I read \`ServerlessDatabaseCapacity\` and \`ACUUtilization\` over a normal week and a sale week, and I set a maximum so that a runaway query cannot buy unlimited capacity.`,
    followups: [
      { q: `Can one cluster mix serverless and provisioned instances?`,
        a: `Yes. A common pattern is a provisioned writer for the steady load and serverless readers for spiky reads. Readers in promotion tiers 0 and 1 follow the writer's capacity so they can take over; tiers 2 to 15 scale on their own.` },
      { q: `Aurora Standard or Aurora I/O-Optimized?`,
        a: `Read the bill. When I/O charges reach about a quarter of the cluster's cost, I/O-Optimized, with no I/O charge but higher compute and storage prices, is usually cheaper. You can move to it once every 30 days.` }
    ],
    why: `It explains the unit, the auto-pause trade-off and what silently blocks it, then proves the cost claim with numbers in both directions. Ending with the metrics to read shows a decision based on measurement, not on the word "serverless".`
  },
  {
    id: 'iv-database-06', cat: 'database', module: 'm07', type: 'troubleshooting', difficulty: 2, freq: 'very common',
    q: `A Lambda function times out when it connects to an RDS database. What do you check?`,
    answer: `A timeout means packets are dropped or nothing answers; "connection refused" or an authentication error would point elsewhere. So I follow the network path first, then the hidden calls, then the limits.

1. **Is the function in the VPC at all?** By default a Lambda function runs outside your VPC and cannot reach a private database. It must be attached to private subnets with a security group, and its execution role needs the network-interface permissions of \`AWSLambdaVPCAccessExecutionRole\`.
2. **Security groups, NACLs, DNS.** \`kl-db-sg\` must allow 5432 from the function's security group, and that group must allow 5432 outbound. Then the network ACLs of both subnets in both directions, and the endpoint name, which should resolve to an address in the data subnets.
3. **What really hangs.** Once attached, the function reaches only what the VPC can reach. If it first calls Secrets Manager for the password, with no NAT gateway or interface endpoint, that call is the one that times out, and the log looks like a database problem. A log line before and after each step finds it.
4. **The time budget.** Cold start, TLS handshake and connection set-up must fit in the function timeout, so the JDBC connect timeout stays well below it.
5. **Connections.** At burst, hundreds of environments can exhaust \`max_connections\`, which usually shows as \`too many clients\`; RDS Proxy is the cure.

Reachability Analyzer, from the function's network interface to the database, names any blocking rule, and VPC Flow Logs show the REJECTs.`,
    followups: [
      { q: `Someone attached the function to public subnets so it could reach the internet. Does that work?`,
        a: `No. A function attached to a public subnet gets no public IP address and no internet access. Use private subnets with a route to a NAT gateway, or interface endpoints for the AWS services it calls.` },
      { q: `How do you avoid calling Secrets Manager on every invocation?`,
        a: `Read the secret once outside the handler and cache it with a refresh interval, or connect through RDS Proxy with IAM database authentication, so the function signs a 15-minute token locally and needs no password at all.` }
    ],
    why: `It reads the symptom first, walks the path in order and names the trap that catches most teams: a VPC-attached function whose first AWS API call has no route. That ordered method is what interviewers want from a troubleshooting answer.`
  },
  {
    id: 'iv-database-07', cat: 'database', module: 'm07', type: 'concept', difficulty: 2, freq: 'common',
    q: `Why do Lambda functions and relational databases clash, how does RDS Proxy help, and when does it not help?`,
    answer: `Each PostgreSQL connection is a server process with its own memory, so RDS derives \`max_connections\` from instance memory: about 110 on a db.t4g.micro. Lambda runs one execution environment per concurrent request, each with its own connection, and keeps environments connected for minutes after a burst. A sale spike to 500 concurrent invocations means 500 logins, and the database answers \`FATAL: sorry, too many clients already\`.

RDS Proxy sits in the VPC between the functions and the database. Clients connect to it as if it were the database, and it multiplexes: a client borrows a real connection for one transaction and returns it at \`COMMIT\`, so hundreds of environments share a pool capped by \`MaxConnectionsPercent\`. When the pool is busy, clients wait up to \`ConnectionBorrowTimeout\`. It can also require IAM authentication: the function signs a 15-minute token with its role, and the proxy logs in with the password it reads from Secrets Manager, such as \`kl/orders/db\`.

It does not help when sessions are pinned. A \`SET\` of a session variable, a temporary table, some prepared statements or a statement over 16 KB ties the client to one connection, so I watch \`DatabaseConnectionsCurrentlySessionPinned\`. It does not fix slow queries either, and it costs {{price:rdsproxy.vcpu.hour}} per vCPU of the target.

Raising \`max_connections\` is the wrong fix, because memory runs out instead. I also cap the function with reserved concurrency, so it cannot outgrow the pool.`,
    followups: [
      { q: `Would you put RDS Proxy in front of a Java service on ECS?`,
        a: `Usually not: a service with a fixed number of tasks and a sized connection pool already controls its connections. I would consider it for faster failover, or use the AWS Advanced JDBC Wrapper's failover plugin.` },
      { q: `What does reserved concurrency add?`,
        a: `A ceiling. If the reporting function may run at most 50 copies, it can never hold more than 50 sessions, and the rest of the account's concurrency stays free for other functions.` }
    ],
    why: `It explains the conflict from first principles (a process per connection against an environment per request), then the multiplexing mechanism, then the limits of the fix. Naming pinning and the metric that reveals it separates experience from a feature list.`
  },
  {
    id: 'iv-database-08', cat: 'database', module: 'm07', type: 'scenario', difficulty: 3, freq: 'occasional',
    q: `How would you upgrade a production RDS for PostgreSQL database to a new major version with about a minute of downtime?`,
    answer: `An in-place major upgrade takes the primary and the Multi-AZ standby down together for the whole upgrade, so for production I use an RDS blue/green deployment.

RDS copies the production topology, the blue environment, into a green one and keeps it in sync by replication. For a PostgreSQL major upgrade that is logical replication, which needs \`rds.logical_replication\` turned on and a primary key on every table, because updates and deletes on tables without one are refused. I upgrade green, attach the new parameter group and test it. Green is read-only by default, so I run the read paths and the reports against it and compare query plans.

The switchover runs guardrail checks on replication lag and health, makes blue read-only, applies the last changes and swaps the names and endpoints. It typically takes under a minute, with no data loss and no application change, although statements in flight fail and must be retried. Afterwards the old instance remains as \`kl-reporting-old1\`, still billed; I delete it only when I am confident. Point-in-time history on the new production instance starts when green was created.

Two traps. Blue/green does not support master passwords that RDS manages in Secrets Manager, which is why \`kl-reporting\` keeps its own secret. And upgrading on time is about money: after a version's end of standard support, an enrolled database pays Extended Support at {{price:rds.extended.vcpu.hour}} per vCPU, standby included.`,
    followups: [
      { q: `What happens if the switchover goes wrong halfway?`,
        a: `It has a timeout, 300 seconds by default and settable from 30 seconds to an hour. If the switchover runs longer, RDS rolls the changes back and neither environment changes. The guardrails also refuse to start when the environments are not ready.` },
      { q: `Can RDS Proxy stay in front of the database through the upgrade?`,
        a: `Yes. Register the blue instance with the proxy before creating the deployment, and clients keep using the proxy endpoint through the switchover.` }
    ],
    why: `It picks the right tool, explains its mechanism, and names the prerequisites and after-effects (primary keys, the \`-old1\` instance, PITR history, managed passwords) that only someone who has run it would know. Tying the urgency to the Extended Support charge shows cost awareness.`
  },
  {
    id: 'iv-database-09', cat: 'database', module: 'm07', type: 'concept', difficulty: 1, freq: 'very common',
    q: `Explain cache-aside and write-through caching. What do you cache, and how do you stop the cache serving wrong data?`,
    answer: `With **cache-aside**, also called lazy loading, the application reads the cache first; on a miss it reads the database, writes the value into the cache with a TTL and returns it. Only data someone asked for is cached, and a cache failure only slows things down, but every miss costs three trips and the cached copy can go stale. With **write-through**, the application updates the cache whenever it writes the database, so the cache stays current, but every write pays twice and the cache fills with items nobody reads. Both need a TTL.

I cache data that is read far more often than it changes and may be slightly stale. KiranaLoop's catalogue fits: thousands of reads a minute for the same products, prices that change a few times a day, and five minutes of staleness allowed. It runs on ElastiCache Serverless for Valkey with cache-aside, a TTL with random jitter so keys do not expire together, and a delete of the key when a price changes.

I never keep the only copy of stock levels, carts or payment state in a cache, because an eviction or a node failure loses them. If an in-memory store has to be the system of record, MemoryDB writes every change to a Multi-AZ transaction log first.

To prove the cache pays for itself, I watch its hit ratio, evictions and latency, and the database load before and after it went in.`,
    followups: [
      { q: `Why delete the key on a write instead of updating it?`,
        a: `Two writers can update the database in one order and the cache in the other, leaving the older value cached until the TTL. After a delete, the next reader loads the current value.` },
      { q: `When would DAX fit better than ElastiCache?`,
        a: `When the data already lives in DynamoDB and the application wants microsecond reads through a DynamoDB-compatible client, without cache code. DAX serves eventually consistent reads; strongly consistent reads pass through to the table.` }
    ],
    why: `It contrasts the two patterns by how they fail, then gives a concrete rule for what to cache and how to invalidate it. Refusing to keep system-of-record data in a cache, and measuring the hit ratio, shows judgement rather than enthusiasm for caching.`
  },
  {
    id: 'iv-database-10', cat: 'database', module: 'm07', type: 'scenario', difficulty: 3, freq: 'occasional',
    q: `During a festival sale the cached entry for a best-selling product expires, and the database CPU jumps to 100%. What happened, and how do you prevent it?`,
    answer: `That is a cache stampede. A hot key expired, and every concurrent request missed at the same moment and went to the database to rebuild the same value. With a thousand requests a second for \`PR-ATTA-5KG\`, one expiry means up to a thousand identical queries, and a slower database makes every request take longer, so even more pile up.

Three defences, usually together:

1. **One rebuild at a time.** The first request that misses takes a short lock in the cache, \`SET lock:PR-ATTA-5KG <token> NX PX 3000\`, reads the database and refills the key. The others wait a few milliseconds and read the cache again, or serve the previous value if one is kept.
2. **Spread the expiries.** A TTL with random jitter, such as 300 seconds plus or minus 30, stops a batch of keys loaded together from expiring together.
3. **Refresh before expiry.** For the few keys known to be hot during a sale, a background job, or the request that sees the remaining TTL fall below a threshold, refreshes them early.

On the database side I keep a limit: a connection pool or RDS Proxy caps how many queries arrive at once, so a stampede queues instead of exhausting connections.

To confirm the diagnosis, I line up the cache miss rate with database connections and CPU at the moment of the spike and look for one key dominating the misses. A load test with a forced expiry proves the fix before the next sale.`,
    followups: [
      { q: `What if the process holding the lock crashes?`,
        a: `The lock expires on its own after its \`PX\` time, and another request rebuilds the value. That is why the lock is short and carries a random token that only its owner may delete.` },
      { q: `Would a longer TTL fix it?`,
        a: `It makes stampedes rarer, not impossible, and serves stale prices for longer. Jitter and a single rebuild per key remove the cause.` }
    ],
    why: `It names the failure precisely and explains why it feeds on itself, then gives layered fixes with the exact mechanism. Confirming with metrics and a forced-expiry load test is the evidence interviewers look for.`
  },
  {
    id: 'iv-database-11', cat: 'database', module: 'm07', type: 'concept', difficulty: 1, freq: 'very common',
    q: `Explain partition keys, sort keys and read consistency in DynamoDB.`,
    answer: `Every item has a primary key. The **partition key** is hashed to choose the partition that stores the item, and items that share a partition key form an item collection, kept in order by the **sort key**. \`GetItem\` with the full key finds one item; a \`Query\` with one partition key value and a sort key condition reads a range of the collection in order. In \`kl-orders\`, \`PK = STORE#ST-PUN-0042\` holds the store's profile, stock and orders, and \`SK = ORDER#2026-12-23#ORD-2026-000187\` lets one Query read a store's December orders, newest first. There are no joins, so the keys come from the questions the application asks.

One partition serves at most 3,000 read units and 1,000 write units a second in either capacity mode, so the partition key needs many values with traffic spread across them. Items are limited to 400 KB, attribute names included, so documents such as invoice PDFs go to S3 with a pointer in the item.

Reads are **eventually consistent** by default: usually current, but a read straight after a write can miss it. They cost half a read unit per 4 KB. A **strongly consistent** read reflects every acknowledged write, costs a full unit per 4 KB, and works on the table and local secondary indexes only, never on a global secondary index or a stream. KiranaLoop reads a stock item strongly consistently before payment and reads everything else eventually consistently.`,
    followups: [
      { q: `Does a strongly consistent read stop two buyers taking the last bag?`,
        a: `No. Another write can land between the read and your write. Only a conditional write, such as \`qty >= :n\`, decides atomically.` },
      { q: `How are read units counted for a Query?`,
        a: `DynamoDB adds up the sizes of all the items it reads, rounds the total up to the next 4 KB once, and halves the result for an eventually consistent Query.` }
    ],
    why: `It ties the key design to how DynamoDB stores and finds items, the foundation every follow-up builds on, and states the consistency options with their cost and limits. The KiranaLoop keys make the abstract model concrete.`
  },
  {
    id: 'iv-database-12', cat: 'database', module: 'm07', type: 'concept', difficulty: 2, freq: 'very common', must: 24,
    q: `What causes a hot partition in DynamoDB, and how do you fix it?`,
    answer: `A hot partition is one partition receiving more traffic than it can serve while the rest of the table sits idle. Each partition handles at most 3,000 read units and 1,000 write units a second, in on-demand and provisioned mode alike, so a large table total does not help the busy one.

The cause is almost always the key. A partition key with few values, such as order status or the city, or one that concentrates traffic in time, such as today's date, sends a sale's writes to one place. So do a single counter item updated by every order and a GSI keyed on \`STATUS#PLACED\`: index partitions have the same limits, and a throttled GSI throttles writes to the table.

Adaptive capacity softens uneven traffic automatically. It gives a busy partition more of the table's capacity and can move a hot item onto a partition of its own, but it cannot lift one key above the per-partition limit, and it does not split item collections in a table with an LSI.

The fixes are in the design:
- a key with many values and even traffic, as \`STORE#<storeId>\` gives across 20,000 stores;
- sharding a key that must stay hot: \`DATE#2026-12-23#7\`, with a suffix from 0 to 9, random or computed from the order ID, read with ten Queries;
- counters aggregated by a stream consumer instead of one item.

To find the key I turn on CloudWatch Contributor Insights and read the throttle reason, such as \`TableWriteKeyRangeThroughputExceeded\`.`,
    followups: [
      { q: `Does switching the table to on-demand fix a hot partition?`,
        a: `No. On-demand removes capacity planning, not the per-partition limit; the same key throttles in both modes.` },
      { q: `How does write sharding change the reads?`,
        a: `A reader of the whole set must query every suffix and merge the results. With a calculated suffix, such as a hash of the order ID, a single item can still be read directly, because the reader can compute its suffix.` }
    ],
    why: `It defines the limit, names realistic causes including the GSI case, explains what adaptive capacity can and cannot do, and gives fixes with their cost on the read side. Ending with how to find the hot key shows the candidate can diagnose, not only design.`
  },
  {
    id: 'iv-database-13', cat: 'database', module: 'm07', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Twenty store apps try to buy the last bags of atta at the same moment. How do you make sure DynamoDB never sells more than you have?`,
    answer: `With a conditional write, so DynamoDB checks and changes the stock in one atomic step. The usual first version reads \`qty\`, checks it in Java and writes \`qty - 1\` back. Between the read and the write another request does the same, so updates are lost and orders are confirmed for stock that does not exist.

The safe version is an \`UpdateItem\` on \`PK = STORE#ST-PUN-0042, SK = STOCK#PR-ATTA-5KG\` with \`SET qty = qty - :n\` and the condition \`qty >= :n\`. DynamoDB applies it only if the condition holds at the moment of the write; otherwise it returns \`ConditionalCheckFailedException\`, which is an answer, "sold out", not an error to retry. With \`ReturnValuesOnConditionCheckFailure=ALL_OLD\` the exception carries the current item, so the API can say how many bags are left without another read.

An order touches several items, so KiranaLoop uses \`TransactWriteItems\`: put the order only if it does not exist, decrement each product only if enough is left, all or nothing. A cancelled transaction lists one reason per action; I retry \`TransactionConflict\` with backoff and jitter, never \`ConditionalCheckFailed\`.

The Module 7 lab proves it with 20 writers making 200 attempts on 100 bags. In AWS Emulator the unsafe version confirmed all 200 orders; the conditional transaction confirmed exactly 100 and left the stock at zero.

For edits that are not counters, such as a product's details, I use optimistic locking: a \`version\` attribute and the condition \`version = :expected\`.`,
    followups: [
      { q: `Why not lock the item while the order is placed?`,
        a: `DynamoDB has no row locks. Conditions and transactions give the same safety without holding anything, so a slow client can never block other buyers.` },
      { q: `What does a failed condition cost?`,
        a: `Write units for the size of the existing item, at least one, although nothing changes. A transaction costs two units per item, also when it is cancelled.` }
    ],
    why: `It shows the race in the naive version, the atomic fix and how to treat each kind of failure, and backs the claim with a measured test. Telling a failed condition apart from a conflict is the detail that shows real implementation experience.`
  },
  {
    id: 'iv-database-14', cat: 'database', module: 'm07', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What is the difference between GetItem, Query and Scan in DynamoDB, and why does a filter expression not make a Query cheaper?`,
    answer: `\`GetItem\` reads one item by its full primary key: the cheapest read. \`Query\` needs one exact partition key value and optionally one condition on the sort key, such as \`begins_with\` or \`BETWEEN\`, and reads that slice of one item collection in sort order. \`Scan\` reads every item in the table or index, page by page.

Read units follow what DynamoDB reads, not what it returns. A **key condition** decides what is read. A **filter expression** runs after the read and before the response, so a Query that reads 40 orders and keeps 3 costs the same as one that keeps all 40; only \`Count\` drops below \`ScannedCount\`. A projection expression trims the response, not the cost.

Each call reads at most 1 MB, measured before any filter, so results come in pages. The client sends \`LastEvaluatedKey\` back as \`ExclusiveStartKey\` until a response has none, and a page can be empty yet still have a next page.

For KiranaLoop that gives a rule: every access pattern is a \`GetItem\` or a \`Query\`. "A store's December orders" is \`PK = STORE#ST-PUN-0042 AND begins_with(SK, ORDER#2026-12-)\`. "Find order ORD-2026-000187" is a Query on GSI1, not a Scan with a filter, which works on a 50-item test table and reads millions of items in production.

Scans still have a place: an occasional migration run with a rate limit. For analytics, an export to S3 is better.`,
    followups: [
      { q: `How would you page DynamoDB results in a REST API?`,
        a: `Return \`LastEvaluatedKey\` as an opaque, encoded cursor and accept it back as \`ExclusiveStartKey\`. There is no offset; the page size comes from \`Limit\`.` },
      { q: `When is a filter expression still worth using?`,
        a: `When it removes a small share of the items from a well-keyed Query, such as hiding cancelled orders from a store's history. If it would discard most of what is read, the condition belongs in the key or in a sparse index.` }
    ],
    why: `The answer explains cost from first principles: you pay for what is read. The 1 MB page rule, the empty-page trap and the Scan-as-lookup mistake are exactly the details that catch people in production.`
  },
  {
    id: 'iv-database-15', cat: 'database', module: 'm07', type: 'concept', difficulty: 2, freq: 'very common', must: 25,
    q: `GSI versus LSI: what is the difference, and which do you use?`,
    answer: `Both let you query by something other than the table's primary key; they differ in key, timing, consistency, capacity and size.

A **local secondary index** keeps the table's partition key and adds a different sort key, such as a store's orders by \`totalInr\` instead of by date. It can be defined only when the table is created, never added or removed later, and a table can have five. It shares the table's capacity, supports strongly consistent reads, and can fetch attributes it does not project by reading the item from the table, at extra cost. The catch: in a table with any LSI, each partition key value is limited to 10 GB across the table and its indexes, and adaptive capacity can no longer split a busy item collection.

A **global secondary index** can use any attributes as its keys, can be added or deleted at any time while DynamoDB backfills it, and has its own partitions. Its reads are only eventually consistent, normally a fraction of a second behind, and return only projected attributes. Every table write that touches it is also an index write, and an index short of capacity throttles writes to the table. A table can have 20 by default.

So I default to GSIs, project only what the queries need with \`KEYS_ONLY\` or \`INCLUDE\`, and use sparse ones, like the low-stock index GSI2 in \`kl-orders\`. An LSI is for the rare case of strongly consistent reads on an alternate sort key with small item collections.`,
    followups: [
      { q: `You wrote an item, and a GSI query does not return it. Why?`,
        a: `GSIs are updated asynchronously. Read your own write from the table with a strongly consistent \`GetItem\`, or design the flow so the caller already has the data.` },
      { q: `What does a GSI add to the cost of a write?`,
        a: `One write unit for a new or removed entry or a projected attribute change, two when an index key changes (a delete plus a put), nothing when the index is untouched, plus storage for what it projects.` }
    ],
    why: `It compares the two on every axis that matters in practice, including the 10 GB trap and GSI back-pressure, and ends with a clear default and its exception. That decision rule is what the interviewer listens for.`
  },
  {
    id: 'iv-database-16', cat: 'database', module: 'm07', type: 'design', difficulty: 2, freq: 'very common', must: 23,
    q: `Design a DynamoDB table for orders by store and date, and orders by customer.`,
    answer: `I start with the access patterns, their rates and their consistency, because the keys come from the questions. Here: a store's orders for a date range, newest first; a customer's orders, newest first; one order by its ID. I also ask how many orders the busiest store or customer places a day, and whether a customer can order from several stores.

The table: \`PK = STORE#<storeId>\`, \`SK = ORDER#<yyyy-mm-dd>#<orderId>\`. ISO dates sort as text, so a store's December orders are one Query, \`PK = STORE#ST-PUN-0042 AND begins_with(SK, ORDER#2026-12-)\`, with \`ScanIndexForward=false\` for newest first. The store's profile and stock can share the item collection, as in \`kl-orders\`.

Orders by customer need a global secondary index: \`GSI3PK = CUSTOMER#<customerId>\`, \`GSI3SK = ORDER#<date>#<orderId>\`, projecting only what the order history shows, such as status, total and store. The same order item carries both sets of keys, so nothing has to be kept in sync by hand. In KiranaLoop the buyer is the store and the other party is the distributor, and the Module 7 checkpoint builds exactly this shape keyed on \`DIST#<distributorId>\`. One order by ID is the existing GSI1, keyed \`ORDER#<orderId>\`.

Then I check limits and costs: every order write adds an index write, index reads are eventually consistent, and no store or customer comes near 1,000 writes a second, or I shard its key. Reporting questions such as sales by city stay out of this table.`,
    followups: [
      { q: `Why not keep each customer's orders in a list inside the customer item?`,
        a: `The item grows towards the 400 KB limit, and every new order rewrites the whole item. Separate order items cost one small write each and can be queried by date.` },
      { q: `Could you avoid synthetic keys such as \`GSI3PK\`?`,
        a: `Partly. GSIs now accept multi-attribute keys, up to four attributes each for the partition and the sort key, so \`customerId\` plus \`orderDate\` could be the index key directly. I keep synthetic keys where one index is overloaded for several item types, as in \`kl-orders\`.` }
    ],
    why: `It begins with access patterns and clarifying questions, gives exact keys and key conditions for each pattern, and checks write cost, consistency and hot keys. Mapping the generic question onto the KiranaLoop table shows the candidate can transfer the pattern, not only recite it.`
  },
  {
    id: 'iv-database-17', cat: 'database', module: 'm07', type: 'concept', difficulty: 3, freq: 'occasional',
    q: `When is single-table design the wrong choice?`,
    answer: `Single-table design keeps several entity types in one table, with keys chosen so that related items share a partition key and come back in one Query. It shines when access patterns are known and stable and the application needs predictable latency at any scale: \`kl-orders\` returns a store's profile, stock and recent orders in one request.

It is the wrong choice in five situations.
1. **Unknown or fast-changing access patterns.** Every new question can mean a new index or a data migration. A young product still discovering its questions is often better served by a relational database.
2. **Analytical or ad-hoc queries.** Sales by city, top products and finance summaries are joins and \`GROUP BY\`; they belong in SQL or a warehouse, fed from the table by a stream or exports. KiranaLoop's reports run on RDS for PostgreSQL for this reason.
3. **Different operational needs.** Entities that need different backups, encryption keys, table classes, streams or TTL settings argue for separate tables.
4. **Different owners.** One table shared by services of different teams couples their releases and their IAM policies.
5. **Very different traffic.** An item type with heavy bursts can heat partitions and indexes that the other types depend on.

Separate tables are not a failure. On-demand tables are billed by request and storage, not per table, so splitting rarely costs more. My test: does putting these items together let one request answer a real, frequent question? If not, they do not need to share a table.`,
    followups: [
      { q: `How do you add a new access pattern to an existing single table?`,
        a: `Usually with a new GSI, which DynamoDB backfills from the existing items while the table stays online, or a sparse index on only the items that need it. If the pattern needs new key values, a one-off job writes them first.` },
      { q: `What is the N+1 problem in DynamoDB?`,
        a: `Modelling like a relational schema, one table per entity, and then fetching each related item with its own GetItem in a loop. One Query on a shared partition key replaces those N+1 calls.` }
    ],
    why: `Knowing when not to use a popular pattern shows judgement. The answer gives concrete conditions, a single test to decide, and where the excluded workloads go instead.`
  },
  {
    id: 'iv-database-18', cat: 'database', module: 'm07', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Should KiranaLoop's orders table use on-demand or provisioned capacity? Show your reasoning with numbers.`,
    answer: `On-demand, for now, and the numbers show why.

On demand, DynamoDB charges per request, {{price:ddb.ondemand.wru.million}} per million write request units, and adapts by itself: a new table serves 4,000 writes and 12,000 reads a second at once, and any table absorbs up to double its previous peak. Provisioned, I rent capacity by the hour, {{price:ddb.wcu.hour}} per write unit, used or not, and Application Auto Scaling adjusts it a few minutes after usage passes its target.

At 100% use a provisioned write costs {{cost:ddb.wcu.hour / 3600 * 1000000}} per million, so provisioned wins only for a table that stays busy: with the course's checked prices, above about 29% average use. KiranaLoop's traffic is the opposite: quiet nights, an evening rush and a four-day festival sale at 20 times normal. Auto scaling follows such jumps in steps, and a model of our month shows about 25 minutes of throttled writes when the sale opens on a provisioned table without a scheduled floor. On-demand absorbs it: the busiest sale hour needs about 680 write units a second, far below what a new table serves.

I set a maximum throughput on the table as a cost guard rail, so a bug cannot run up the bill, and I pre-warm only if a launch would exceed the table's warm throughput.

I would revisit provisioned capacity, with a scheduled minimum for sales and reserved capacity for the base, once traffic is steady and someone owns the settings.`,
    followups: [
      { q: `Does on-demand mean the table can never throttle?`,
        a: `No. It throttles a hot key above the per-partition limit, traffic above double the previous peak within 30 minutes, the account's per-table quota, and any maximum throughput you set.` },
      { q: `How many write units does one KiranaLoop order cost?`,
        a: `About 17 over its life: a transaction of five items at two units each, one GSI1 entry, and three status updates.` }
    ],
    why: `It compares the modes on how they scale and what they cost, computes the break-even instead of asserting it, and matches the choice to the shape of the traffic. The guard rail and the conditions for revisiting the decision show operational maturity.`
  },
  {
    id: 'iv-database-19', cat: 'database', module: 'm07', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `DynamoDB starts throttling writes when a festival sale opens. How do you find the cause and fix it?`,
    answer: `Throttling has four distinct causes, and the exception's throttle reason says which, so I read it before changing anything.

1. **A hot key**: reasons ending in \`KeyRangeThroughputExceeded\`, in either capacity mode. One partition passed 1,000 writes a second, and Contributor Insights shows the key, often a date, a status or a counter. The fix is in the key design; more capacity will not help.
2. **Provisioned capacity exceeded**: \`TableWriteProvisionedThroughputExceeded\`. Auto scaling reacts in minutes, slower than a sale opens. Now, I raise the capacity or switch the table to on-demand; next time, I schedule a higher minimum before the sale.
3. **On-demand limits**: more than double the previous peak within 30 minutes, the per-table quota of 40,000 units a second, or a maximum throughput we set ourselves (\`TableWriteMaxOnDemandThroughputExceeded\`). I pre-warm warm throughput before a known launch, request a quota increase, or raise our cap.
4. **A global secondary index**: reasons starting with \`Index\`. A GSI short of capacity, or with a hot key of its own such as \`STATUS#PLACED\`, throttles writes to the table.

Meanwhile the clients must cope. The AWS SDK retries throttled calls with exponential backoff and jitter, and the order API answers 503 with a retry hint instead of failing silently. Writes that need not happen at once can go through a queue that smooths the burst.

Afterwards I alarm on \`WriteThrottleEvents\` and the per-reason metrics for the table and each index, and rehearse the next sale with a load test.`,
    followups: [
      { q: `Why does auto scaling climb so slowly during a spike?`,
        a: `It scales on consumed capacity, and throttled requests are not consumed, so it never sees the real demand. At a 70% target each step raises capacity by only about 1.4 times.` },
      { q: `Would DAX fix write throttling?`,
        a: `No. DAX is a write-through cache: writes still go to the table. It helps only when the throttling is on hot reads.` }
    ],
    why: `It starts from evidence, the throttle reason, and maps each reason to a cause and a fix, instead of reaching straight for more capacity. Covering the clients and the follow-up actions shows the candidate thinks about the whole incident.`
  },
  {
    id: 'iv-database-20', cat: 'database', module: 'm07', type: 'design', difficulty: 3, freq: 'occasional',
    q: `KiranaLoop wants its orders table to survive both a Region outage and a bad deployment. Is a global table enough?`,
    answer: `No. A global table protects against losing a Region, and it replicates a bad deployment's writes as faithfully as good ones. I design for three failures separately.

**Bad data**, from a buggy script or release, is covered by point-in-time recovery: per-second restores for up to 35 days, always into a new table. I copy the damaged items back or cut over, and recreate what a restore does not bring: auto scaling, alarms, tags, the stream, TTL, deletion protection and PITR itself. PITR storage costs {{price:ddb.pitr.gbmonth}}.

**Losing the backups**, or needing long retention, is covered by AWS Backup copies in another account or Region.

**A Region outage** is covered by a global table. With multi-Region eventual consistency (MREC), a replica in ap-south-2 receives changes asynchronously, typically within a second. Both Regions can write, and concurrent changes to one item resolve as last writer wins, so the RPO is above zero, and two Regions updating the same stock item can lose a decrement. KiranaLoop therefore writes stock in one Region at a time and fails over deliberately. Replicated writes cost {{price:ddb.global.rwru.million}} per million in each replica, and a transaction is atomic only in the Region that ran it.

Multi-Region strong consistency (MRSC) gives an RPO of zero, but it needs three Regions, ap-south-2 is not on its Region list, and it supports neither TTL nor transactions, both of which \`kl-orders\` uses.

I test both paths: a PITR restore into a new table every quarter, and a failover game day to ap-south-2.`,
    followups: [
      { q: `What RPO does point-in-time recovery give?`,
        a: `Restore points every second within the recovery window, so you lose only what happened after the time you choose. How long the restore takes depends on the table, so measure it in a drill.` },
      { q: `Why not let both Regions take stock updates all the time?`,
        a: `MREC settles concurrent changes to one item by last writer wins, so two Regions decrementing the same stock at once can silently lose one change. Keep one writing Region per item, for example by giving each store a home Region.` }
    ],
    why: `It separates logical corruption, backup loss and Region loss and matches a mechanism to each, which is the model interviewers test with this question. Knowing how MREC conflicts lose updates and why MRSC does not fit this table shows depth.`
  },
  {
    id: 'iv-serverless-01', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What happens when a Lambda function is invoked, and what is a cold start?`,
    answer: `Lambda looks for a free, warm execution environment for that function version. If there is none, it creates one: a small isolated microVM in which it starts the runtime, the JVM for Java, and runs my initialisation code, such as the static fields and the constructor that build SDK clients. That is the **Init** phase, limited to 10 seconds, and together with creating the environment it is the **cold start**. Then Lambda calls the handler with the event. After the response the environment is frozen, and the next request may reuse it and skip Init: a warm start.

Each environment handles **one request at a time**. Twenty simultaneous requests need twenty environments, so a burst creates many cold starts at once. Whatever Init created survives between warm invocations of the same environment, such as static objects, open connections and files in \`/tmp\`, but nothing is shared between environments, and Lambda can remove an idle one at any time.

That gives three coding rules: create SDK clients and read configuration once, outside the handler; never keep per-request or per-user data in static fields; and size memory deliberately, because memory also sets CPU, with 1,769 MB giving the equivalent of one vCPU.

For \`kl-place-order\`, written in Java, the cold start matters most, so it uses SnapStart and priming. To see the cost I read \`Init Duration\`, or \`Restore Duration\` with SnapStart, in the REPORT log lines and compare p99 latency with p50.`,
    followups: [
      { q: `Is the Init phase billed?`,
        a: `Yes. Duration charges cover the initialisation code outside the handler as well as the handler itself, so a heavy Init costs money as well as latency.` },
      { q: `Can one execution environment serve two requests at once?`,
        a: `Not for an Event Function: one request per environment. Lambda Web Functions and Lambda Managed Instances serve several requests per environment, which changes how you must treat shared state.` }
    ],
    why: `It walks through the lifecycle in order, uses it to explain what survives between invocations and why bursts cause cold starts, and turns that into coding rules. Knowing where the cold start shows in the logs makes it practical.`
  },
  {
    id: 'iv-serverless-02', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 2, freq: 'very common',
    q: `Explain Lambda concurrency. How do reserved and provisioned concurrency differ, and how many concurrent executions does a function need?`,
    answer: `Concurrency is the number of requests a function is handling at the same moment, one per execution environment. It follows Little's law: average requests a second times average duration in seconds. KiranaLoop's order API at 400 orders a second and 200 milliseconds needs 80 concurrent executions, not 400. A slow dependency raises it: the same traffic at two seconds needs 800.

The account has a Regional pool, 1,000 by default and raised on request, shared by every function, and each function can grow by only 1,000 environments every 10 seconds. Past the limit, synchronous callers get \`429 TooManyRequestsException\`.

**Reserved concurrency** carves a slice of that pool out for one function. It is both a guarantee and a ceiling, and it costs nothing. I use it to protect the order API from a runaway batch job, and to cap a consumer so it cannot overwhelm a database or a partner API. At least 100 units must stay unreserved, and a reservation of 0 switches a function off.

**Provisioned concurrency** keeps environments initialised in advance on a published version or alias, so those requests have no cold start. It is billed for every hour it is configured, used or not, so I schedule it for a sale and remove it afterwards. It cannot be combined with SnapStart, which is the cheaper cure for Java cold starts.

Before a sale I run \`aws lambda get-account-settings\`, because new accounts can start below 1,000, and I request increases days ahead.`,
    followups: [
      { q: `Does reserved concurrency keep the function warm?`,
        a: `No. It only reserves capacity; environments still start on demand. Only provisioned concurrency initialises them in advance.` },
      { q: `What happens to an asynchronous event when the function is throttled?`,
        a: `Lambda keeps it in its internal queue and retries for up to six hours by default, then sends it to the on-failure destination or dead-letter queue if one is configured.` }
    ],
    why: `It defines concurrency with Little's law and a worked number, then contrasts the two settings by purpose, cost and limits. The quota check before a sale shows the candidate has run Lambda under real load.`
  },
  {
    id: 'iv-serverless-03', cat: 'serverless', module: 'm08', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Your Java Lambda function has two-second cold starts behind an API. How do you fix them?`,
    answer: `First I measure where the time goes: \`Init Duration\` in the REPORT lines and a trace of a cold request. A Java cold start is JVM start-up, class loading and the first SDK call, which loads and compiles a lot of code.

Then, in order of value:
1. **SnapStart.** Lambda runs Init once, when I publish a version, snapshots the memory and disk of the initialised environment, and restores new environments from that snapshot. It supports Java 11 and later, costs nothing extra for Java and is available in ap-south-1. It works only on published versions and aliases, so the API integration must point at the alias, \`live\` in KiranaLoop, not at \`$LATEST\`: the most common reason SnapStart "does not work".
2. **Priming.** In the \`beforeCheckpoint\` hook I exercise the request path, warming the SDK and parsing a sample order, so the snapshot holds loaded, compiled code. Never a write: the hook runs at publish time, against production.
3. **Uniqueness after restore.** Every restored environment starts from the same memory, so IDs, random seeds and timestamps are created in the handler or in \`afterRestore\`, never during Init.
4. **A leaner package.** Only the SDK modules I use, one HTTP client, no reflection-heavy framework, and arm64.

If the restore is still too slow for a strict latency target, provisioned concurrency is the fallback, but it cannot be combined with SnapStart and it bills every hour.

I confirm with p99 latency of cold requests before and after, not with one lucky test.`,
    followups: [
      { q: `What does SnapStart not support?`,
        a: `Provisioned concurrency, Amazon EFS, Amazon S3 Files, \`/tmp\` above 512 MB, and \`$LATEST\`: only published versions and aliases.` },
      { q: `Why does \`EnvironmentVariableCredentialsProvider\` break with SnapStart?`,
        a: `It would freeze temporary credentials into the snapshot, and they expire. With SnapStart the runtime gives the SDK container credentials that refresh themselves, so keep the default provider chain.` }
    ],
    why: `The answer measures first, then applies fixes in order of value and names the traps (\`$LATEST\`, priming with a write, uniqueness) that make SnapStart fail in practice. Treating provisioned concurrency as a costed fallback shows balance.`
  },
  {
    id: 'iv-serverless-04', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 2, freq: 'common',
    q: `When a Lambda function fails, who retries? Compare synchronous, asynchronous and poll-based invocation.`,
    answer: `It depends on how the function was invoked, so I design the failure path per trigger.

**Synchronous** (API Gateway, a function URL, an SDK call): Lambda never retries. The error goes back to the caller, who decides. The AWS SDKs retry throttles and timeouts; API Gateway does not. So the client retries with backoff and an \`Idempotency-Key\`, and the function timeout stays shorter than the caller's.

**Asynchronous** (S3 notifications, SNS, EventBridge): Lambda queues the event and the caller gets a 202 at once. A function error is retried twice by default, about one and then two minutes later; throttles and system errors are retried for up to six hours. After that the event is dropped unless I configure an on-failure **destination**, which receives the event with the error and the number of attempts, or the older dead-letter queue, which gets the event only. I can lower the retries and the maximum event age.

**Poll-based**, through an event source mapping that reads SQS, Kinesis or DynamoDB Streams and invokes synchronously. For SQS the queue does the retrying: a failed message becomes visible again after the visibility timeout and moves to the queue's DLQ after \`maxReceiveCount\`. For streams, Lambda retries the batch until it succeeds or the records expire, holding up that shard.

Duplicates are normal in all three, so every handler that changes data is idempotent. In KiranaLoop, asynchronous functions get an on-failure destination, and \`kl-inventory-q\` has its own DLQ.`,
    followups: [
      { q: `Where do you put the DLQ for an SQS-triggered function?`,
        a: `On the source queue, as its redrive policy. A DLQ configured on the function applies only to asynchronous invocations, and an SQS event source mapping invokes synchronously.` },
      { q: `Destination or dead-letter queue for asynchronous events?`,
        a: `A destination for new designs. It can be SQS, SNS, EventBridge, another function or, for failures, S3, and its record says why the event failed. A function DLQ receives only the event.` }
    ],
    why: `It organises the answer by invocation type, which is how Lambda behaves, and gives the defaults and where failures land in each case. The DLQ-placement follow-up targets the most common configuration mistake.`
  },
  {
    id: 'iv-serverless-05', cat: 'serverless', module: 'm08', type: 'design', difficulty: 2, freq: 'very common', must: 26,
    q: `How do you make a Lambda-based order API idempotent?`,
    answer: `I assume every request can arrive twice: the store app retries after a timeout, or a user taps twice on a weak signal. Creating an order is not naturally idempotent, so the client makes each attempt identifiable. The app generates an **idempotency key**, a UUID, once per tap of "Place order", sends it in the \`Idempotency-Key\` header and reuses it on every retry of that tap. A key made on the server, a timestamp or a message ID would change between retries.

The function records the key with a conditional write. In KiranaLoop, \`kl-place-order\` writes the order and an \`IDEMPOTENCY#<key>\` item, holding a hash of the request body, the order ID and a 24-hour TTL, in one \`TransactWriteItems\` call, the key item only if it does not exist yet. Three outcomes follow:
- the transaction succeeds: a new order, 201;
- the key exists with the same hash: a retry, so the function returns the stored order ID, still 201, and creates nothing;
- the key exists with a different hash: a client bug, 422.

Because order and key commit together, a crash cannot leave one without the other. The saga starts with the order ID as its Step Functions execution name, so a repeated start is harmless too.

Powertools for AWS Lambda offers the same pattern as a utility, with in-progress, completed and expired records.

I test it by firing 20 copies of one request at once and asserting one order.`,
    followups: [
      { q: `Why not rely on the DynamoDB client request token?`,
        a: `It deduplicates identical \`TransactWriteItems\` calls for only 10 minutes, and only when every parameter matches. A retry that rebuilds the request with a new timestamp or order ID is not identical, so the application needs its own key with a longer window.` },
      { q: `How long should the key live?`,
        a: `Longer than any client's retry window: 24 hours in KiranaLoop, enforced with a TTL attribute. TTL deletes expired items lazily, within days, so the code treats a key past its expiry as absent.` }
    ],
    why: `It puts the key on the client, where retries happen, commits key and order atomically, and defines every outcome with its status code. Testing with concurrent duplicates turns the design into evidence.`
  },
  {
    id: 'iv-serverless-06', cat: 'serverless', module: 'm08', type: 'scenario', difficulty: 2, freq: 'common', must: 27,
    q: `What happens when a Lambda function consuming from SQS fails halfway through a batch?`,
    answer: `By default, the whole batch fails. Lambda's pollers receive up to the batch size, 10 messages by default, and invoke the function synchronously. If the handler returns normally, Lambda deletes every message in the batch; if it throws or times out, Lambda deletes none. So when message 6 of 10 throws, messages 1 to 5, already processed, become visible again after the visibility timeout and are processed a second time with the rest. A poison message, one that can never succeed, drags its neighbours along on every attempt, and after \`maxReceiveCount\` receives SQS moves all of them to the dead-letter queue.

The fix has three parts.
1. **Partial batch responses.** Turn on \`ReportBatchItemFailures\` on the event source mapping, catch errors per message, and return \`{"batchItemFailures": [{"itemIdentifier": "<messageId>"}]}\`. Lambda then deletes the successful messages and only the failed ones return. An exception, invalid JSON or an unknown ID still fails the whole batch. On a FIFO queue, stop at the first failure and report it and every later message, to keep the order.
2. **Idempotent processing.** Retries and duplicates still happen, so \`kl-inventory-reserve\` records \`OrderPlaced#<orderId>\` with a conditional write in the same transaction as its effect.
3. **Timeouts and the DLQ.** A visibility timeout of at least six times the function timeout plus the batching window, a \`maxReceiveCount\` of at least 5, a DLQ that keeps messages for 14 days, and an alarm on its depth.`,
    followups: [
      { q: `Why a visibility timeout of six times the function timeout?`,
        a: `Lambda may retry a batch when the function is throttled, and the messages must stay hidden meanwhile. A shorter timeout lets a second invocation pick up messages that are still being processed.` },
      { q: `Does a response that lists failures slow the consumer down?`,
        a: `No. When the function returns normally with \`batchItemFailures\`, Lambda applies no backoff; it backs off only when the function throws or times out. Expected failures therefore do not cut the processing rate.` }
    ],
    why: `It states the default behaviour exactly, including how a poison message pulls good messages into the DLQ, then fixes it with the specific setting and response format. Adding idempotency and the timeout rule shows the candidate knows partial batches reduce duplicates but do not remove them.`
  },
  {
    id: 'iv-serverless-07', cat: 'serverless', module: 'm08', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `Store owners see an error when they place an order, but the order appears in their history a minute later. What is going on?`,
    answer: `An error at the client while the work completes is the sign of a timeout chain: an outer layer gave up while an inner one kept working.

I check the layers from the outside in. The store app waits a certain time per try. The HTTP API waits at most 30 seconds for its Lambda integration, a fixed limit. If \`kl-place-order\` has a longer timeout, say 60 seconds, and a slow payment call or a throttled DynamoDB write keeps it running, the API gives up at 30 seconds and returns an error while the function finishes and saves the order. The app shows the error, the user retries, and without idempotency a second order is created.

The evidence: access log entries with \`integrationLatency\` near 30,000 milliseconds and a 5xx status, and Lambda REPORT lines with durations above 30 seconds for the same requests.

The fix is a timeout budget in which every inner limit is shorter than its caller's. The app waits 12 seconds per try and retries once with the same \`Idempotency-Key\`. The function timeout is 10 seconds. The SDK calls to DynamoDB and the mock UPI gateway get an 800-millisecond attempt timeout and a 1.5-second total. The function checks \`context.getRemainingTimeInMillis()\` before another call and answers 503 "retry with the same key" itself. Now the client never meets a gateway timeout, and its retry returns the stored order instead of creating one.

Finally I find out why the dependency was slow, because the budget only makes the failure safe.`,
    followups: [
      { q: `Can you raise the HTTP API's 30-second limit?`,
        a: `No, it is fixed. A REST API's 29-second default can be raised for Regional and private APIs. For long work, return 202 with an order ID and finish asynchronously, as the saga does.` },
      { q: `Why does the SDK need its own timeouts?`,
        a: `Without them a call can hang until the function times out, leaving no time to answer. \`apiCallAttemptTimeout\` bounds each try and \`apiCallTimeout\` the whole call, retries included.` }
    ],
    why: `It recognises the symptom as a timeout chain, names the logs that prove it, and fixes it with a concrete budget in which each layer gives up before its caller. Linking timeouts to idempotency shows how the two failures combine.`
  },
  {
    id: 'iv-serverless-08', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 1, freq: 'very common',
    q: `API Gateway HTTP API, REST API or a Lambda function URL: how do you choose?`,
    answer: `I start with an HTTP API and move to a REST API only when the requirements name one of its features.

An **HTTP API** is the lean option: {{price:apigw.http.million}} per million requests, automatic deployments, IAM, JWT and Lambda authorizers, CORS and throttling. KiranaLoop's \`kl-orders-api\`, with \`POST /orders\` and \`GET /orders/{id}\` behind a JWT authorizer that trusts the Cognito user pool \`kl-store-users\`, needs nothing more.

A **REST API** costs {{price:apigw.rest.million}} per million and adds what an API product needs: API keys with usage plans for per-client quotas, request validation against JSON Schema models before the backend runs, AWS WAF attached directly, response caching, private endpoints reachable only through an interface VPC endpoint, edge-optimised endpoints, canary deployments and mapping templates. If a partner programme needs per-distributor quotas, or the security team requires WAF on the API itself, that decides it.

A **Lambda function URL** is an HTTPS endpoint on one function with no gateway: IAM or no authentication, no routes, no throttling of its own beyond the function's concurrency. It fits a webhook from a payment provider that signs its requests, verified in code.

Two limits apply whichever I choose. An HTTP API waits at most 30 seconds for an integration and a REST API 29 seconds by default, so long work goes asynchronous. And an API key is not authentication: it identifies a client for quotas, so a real authorizer still checks who is calling.`,
    followups: [
      { q: `The security team requires AWS WAF on an HTTP API. What do you do?`,
        a: `Put CloudFront with a web ACL in front of it, or move the API to a REST API stage with a Regional web ACL. An HTTP API cannot have WAF attached directly.` },
      { q: `You created a route and an integration, but every call returns 500. Why?`,
        a: `Usually the function's resource policy is missing, so API Gateway may not invoke it. Add \`lambda:InvokeFunction\` for \`apigateway.amazonaws.com\`, scoped to the API with its source ARN.` }
    ],
    why: `It has a default and a rule for leaving it, backed by the features that really differ and their prices. Correcting the API-key myth and naming the timeout limits shows the candidate has built APIs, not only read the feature list.`
  },
  {
    id: 'iv-serverless-09', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 2, freq: 'common',
    q: `How do you control who can call an API on API Gateway? Compare IAM, JWT and Lambda authorizers.`,
    answer: `I choose by who the caller is.

**IAM authorisation** fits callers that are AWS principals: another service, a staff tool, a job in another account. The caller signs each request with SigV4, and its policy needs \`execute-api:Invoke\` on the route. KiranaLoop's operations dashboard role uses it.

A **JWT authorizer** fits users who sign in through an OpenID Connect or OAuth 2.0 provider, such as the Cognito user pool \`kl-store-users\`. API Gateway itself checks the token: the signature against the issuer's public keys, the issuer, the audience or client ID, the expiry and the route's scopes. No code runs and no extra invocation is billed, so it is my default for the store app on \`kl-orders-api\`.

A **Lambda authorizer** fits everything else: credentials that are not JWTs, such as a distributor's older shared key, or rules that need a lookup, such as "this store is suspended". My function receives the request's headers and context and returns allow or deny: a simple boolean for an HTTP API, an IAM policy for a REST API. I cache the decision with a TTL, or every request pays for a second invocation.

The status codes show where a failure lies: 401 means the credentials are missing, malformed, expired or untrusted; 403 means they are valid but not allowed, such as a missing scope. Whatever the authorizer, the backend still checks ownership: \`GET /orders/{id}\` returns 404 when the order belongs to another store, using the \`storeId\` claim from the token.`,
    followups: [
      { q: `Browsers fail every CORS preflight after you put an authorizer on the \`$default\` route. Why?`,
        a: `Preflight \`OPTIONS\` requests carry no token, so the authorizer rejects them. Configure CORS on the API and add an \`OPTIONS /{proxy+}\` route without authorisation, which takes priority over \`$default\`.` },
      { q: `Should the API accept ID tokens or access tokens?`,
        a: `Access tokens with scopes, for authorisation decisions; the ID token describes the user to the client app. Accepting any token from the pool on every route, with no scopes, is too broad.` }
    ],
    why: `It maps each mechanism to a kind of caller, explains what is checked and where, and uses the status codes as a diagnostic. Keeping the ownership check in the backend shows the candidate knows that authentication at the gateway is not the whole of authorisation.`
  },
  {
    id: 'iv-serverless-10', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 2, freq: 'common',
    q: `A store app signs in with an Amazon Cognito user pool. Which tokens does it get, and how does an API verify them?`,
    answer: `After sign-in through managed login, with the authorisation code grant and PKCE, the user pool returns three tokens. The **ID token** is a JWT about the user, with claims such as the email and KiranaLoop's \`custom:storeId\`, and \`aud\` set to the app client ID. The **access token** is a JWT that says what the app may do for the user: \`client_id\`, \`scope\` and groups. The **refresh token** is opaque and gets new ID and access tokens without the password. By default the ID and access tokens last an hour and the refresh token 30 days.

An API must verify a token before trusting any claim, because the payload is only base64url-encoded: anyone can decode it and change it. The order is:
1. The header's algorithm is RS256, and its \`kid\` matches a key in the user pool's JWKS, fetched from the issuer and cached.
2. The signature verifies with that key.
3. The claims: \`iss\` is the user pool's URL, \`token_use\` is \`access\` (or \`id\` where ID tokens are accepted), \`client_id\` or \`aud\` matches the app client, \`exp\` is in the future with a little leeway, and the scopes cover the route.

In KiranaLoop the HTTP API's JWT authorizer does all of this, and the function reads the verified claims from the request context. One gap remains: a token revoked at sign-out still has a valid signature, and signature and expiry checks alone cannot detect that, so short access-token lifetimes limit how long a revoked token keeps working.`,
    followups: [
      { q: `When would you use a Cognito identity pool?`,
        a: `When the app needs AWS credentials of its own, for example to upload photos straight to S3 under an IAM role scoped to the user, with no backend in between.` },
      { q: `Why must the store app not have a client secret?`,
        a: `A mobile app cannot keep a secret: anyone can extract it from the package. Public clients use the authorisation code grant with PKCE and no secret.` }
    ],
    why: `It distinguishes the three tokens by purpose and gives a verification order a reviewer could check line by line. Explaining why decoding is not verifying, and what revocation does and does not cover, shows security depth.`
  },
  {
    id: 'iv-serverless-11', cat: 'serverless', module: 'm08', type: 'scenario', difficulty: 2, freq: 'common',
    q: `When is Lambda cheaper than containers, and when is it not? Show it with numbers.`,
    answer: `An Event Function bills two meters: requests, at {{price:lambda.requests.million}}, and compute in GB-seconds, memory times billed duration, at {{price:lambda.gbsecond.arm}} on Arm. One million requests and 400,000 GB-seconds a month are always free. Each environment serves one request at a time, and I pay for its memory while it waits on DynamoDB. A Fargate task costs the same every second it runs, busy or idle, but one task serves many requests at once.

So the shape of the traffic decides. \`kl-place-order\` at 1,024 MB and 120 ms uses 0.12 GB-seconds a request. At KiranaLoop's normal volume, about 6 million requests a month, the compute stays inside the free allowance and the bill is the requests. For steady traffic the comparison turns: at 10 requests a second all month, Lambda costs {{cost:lambda.requests.million * 25.92 + lambda.gbsecond.arm * 3110400}} before the free allowance, while two Fargate tasks with 1 vCPU and 2 GB on Arm cost {{cost:1440 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}} and still have room. Under these assumptions the crossover lies between 5 and 10 steady requests a second.

Two cautions. Compare whole request paths: Lambda needs API Gateway in front and Fargate an ALB, and CloudWatch Logs can cost more than either. And memory is a latency setting as much as a cost setting: more memory buys more CPU, so the cost per request often stays flat while latency falls.

So KiranaLoop keeps the spiky order path on Lambda and runs the steady catalogue service on Fargate.`,
    followups: [
      { q: `What else raises a Lambda bill for the same traffic?`,
        a: `Longer durations from slow dependencies, billed Init time on cold starts, provisioned concurrency left on after a sale, \`/tmp\` above 512 MB, chatty logs, and NAT gateway traffic from functions in a VPC.` },
      { q: `Is there a middle ground between the two?`,
        a: `Lambda Managed Instances run Event Functions on EC2 instances that Lambda manages, several requests per environment, at EC2 prices plus a management fee. They suit high, steady volumes that want the Lambda programming model.` }
    ],
    why: `It explains the billing model, computes both sides with real prices and states the crossover with its assumptions, instead of "serverless is cheaper". Insisting on whole request paths is the cost awareness interviewers listen for.`
  },
  {
    id: 'iv-serverless-12', cat: 'serverless', module: 'm08', type: 'concept', difficulty: 2, freq: 'common', must: 29,
    q: `Standard versus Express Step Functions workflows: what is the difference, and which would you use for an order?`,
    answer: `The type is fixed when the state machine is created, and the differences follow from how each one keeps state.

A **Standard workflow** persists its state at every transition. It can run for up to a year, executes each state exactly once unless a Retry rule repeats it, keeps the full execution history for 90 days, supports the Run a Job (\`.sync\`) and Wait for Callback patterns, and can be redriven from a failed step. Starting it is idempotent: the same execution name and input return the original execution. It is billed per state transition, {{price:sfn.standard.1k}} per thousand, and every retry is a transition.

An **Express workflow** keeps no state between transitions. It runs for at most five minutes, is billed per execution and per GB-second, {{price:sfn.express.million}} per million plus duration, and logs only to CloudWatch Logs if I turn logging on. Started asynchronously it runs at least once, so a run may repeat; started synchronously with \`StartSyncExecution\`, at most once. It has no \`.sync\` or callback patterns.

So the rule is about side effects and duration. KiranaLoop's \`kl-order-saga\` is Standard: reserving stock and taking a UPI payment must not happen twice, an order may wait for a callback, and support needs to answer "where is ORD-2026-000187?" from the history. Pricing a cart, a short idempotent calculation called synchronously from the API thousands of times an hour, is an Express workflow.

The mistake to avoid is choosing Express for the saga because each run is cheaper.`,
    followups: [
      { q: `How do you stop a retried API call from starting the saga twice?`,
        a: `Name the execution after the order ID. A second start with the same name and input returns the existing execution; with a different input it fails with \`ExecutionAlreadyExists\`. Names stay reserved for 90 days after the execution closes.` },
      { q: `Which limit applies to both types?`,
        a: `256 KiB of input or output per state and per execution, so states pass keys such as the order ID, not documents. Standard executions also stop at 25,000 history events, which matters for long loops.` }
    ],
    why: `It derives the differences from one mechanism, persisted state, gives the numbers, and turns them into a rule based on side effects and duration. Naming the cost trap shows the candidate weighs correctness over price.`
  },
  {
    id: 'iv-serverless-13', cat: 'serverless', module: 'm08', type: 'design', difficulty: 3, freq: 'common',
    q: `Placing an order reserves stock, takes a payment and confirms the order. How do you keep the data consistent when the payment fails?`,
    answer: `These steps span DynamoDB and an external payment gateway, so no single transaction covers them, and two-phase commit is not available across these services. I use a saga: a sequence of local steps, each with a compensating action that undoes it, run in reverse when a later step fails.

KiranaLoop's \`kl-order-saga\` is a Standard Step Functions workflow:
1. **ReserveStock**: one DynamoDB transaction decrements the stock of every line, each only if enough is left, and writes a reservation marker for the order. Compensation: **ReleaseStock**.
2. **MockUpiPayment**: charges the store's UPI ID with an idempotency key. Compensation for a captured payment: a refund.
3. **ConfirmOrder**: marks the order \`CONFIRMED\`.

Errors come in two kinds. Transient ones, such as timeouts and throttling, get a \`Retry\` with backoff and jitter. Business failures, such as a declined payment or missing stock, are never retried: a \`Catch\` routes them to the compensations, and the order ends \`FAILED\`.

Compensations must be safe to repeat, because retries and redrives repeat them. \`ReleaseStock\` adds the quantities back and deletes the order's reservation marker in one transaction, on condition that the marker exists, so a second run changes nothing. Compensations are retried until they succeed and alarmed when they cannot.

The trade-off is eventual consistency: for a moment, stock is held for an order that will fail. That is acceptable because holds are short and visible. The Module 8 lab proves it: a declined payment, \`st-pun-0042@okdecline\`, leaves the stock at its starting value.`,
    followups: [
      { q: `Why not run the whole sequence inside one Lambda function?`,
        a: `A function can time out or crash between steps and forget where it was. The workflow persists each step, retries it, and its history shows exactly which compensation ran.` },
      { q: `What if a compensation keeps failing?`,
        a: `Retry it with backoff, then end the execution in a failed state with an alarm, fix the cause and redrive it, which Standard workflows allow within 14 days. A compensation that never runs leaves stock held for ever, so it must be visible.` }
    ],
    why: `It explains why a saga is needed, gives every step its compensation, and separates transient from business errors, where most designs go wrong. Insisting that the undo path is idempotent too shows the candidate has thought about retries all the way through.`
  },
  {
    id: 'iv-serverless-14', cat: 'serverless', module: 'm09', type: 'concept', difficulty: 1, freq: 'very common',
    q: `Walk me through the life of a message in an SQS queue, from send to delete. Where do the visibility timeout and the dead-letter queue fit?`,
    answer: `A producer sends a message, and SQS stores it redundantly. A consumer polls with \`ReceiveMessage\`, ideally with long polling, \`WaitTimeSeconds\` up to 20, so that empty polls do not burn requests. Receiving does not remove the message: SQS hides it for the **visibility timeout**, 30 seconds by default and at most 12 hours, and gives the consumer a receipt handle. When the work has committed, the consumer deletes the message with that handle.

If the consumer crashes or is too slow, the timeout ends and the message becomes visible again, with a higher \`ApproximateReceiveCount\`, for another consumer to try. That is why SQS delivers at least once, and why the visibility timeout must exceed the slowest processing time; a long job extends it with \`ChangeMessageVisibility\` as a heartbeat. Deleting first "to avoid duplicates" would lose the work in a crash.

A message that can never succeed, a poison message, would cycle for ever, so the queue gets a redrive policy: after \`maxReceiveCount\` receives, usually 3 to 5, SQS moves it to a **dead-letter queue**. There I alarm on the depth, inspect, fix the cause and redrive the messages back. The DLQ keeps messages for 14 days, because in a standard queue a moved message keeps its original enqueue time.

Standard queues give nearly unlimited throughput and best-effort ordering. FIFO queues keep order within a message group and drop resends within five minutes, at lower throughput. In KiranaLoop, \`kl-inventory-q\` is a standard queue with \`kl-inventory-dlq\`.`,
    followups: [
      { q: `How do you choose \`maxReceiveCount\`?`,
        a: `High enough to survive transient failures and throttling, low enough that a poison message is parked quickly: 3 to 5 is usual, and at least 5 behind a Lambda event source mapping.` },
      { q: `What does long polling change?`,
        a: `A receive waits up to 20 seconds for a message instead of returning empty at once. That cuts empty responses and request charges, and avoids false empty responses when messages exist on servers a short poll did not sample.` }
    ],
    why: `It follows the message through its life, so the visibility timeout, at-least-once delivery and the DLQ appear as consequences rather than isolated facts. The DLQ retention detail is the kind of production lesson interviewers reward.`
  },
  {
    id: 'iv-serverless-15', cat: 'serverless', module: 'm09', type: 'troubleshooting', difficulty: 2, freq: 'very common',
    q: `A consumer that reads from SQS counts some orders twice. Why, and how do you fix it?`,
    answer: `With a standard queue that is expected behaviour, not a bug: SQS delivers at least once. So I find which cause is frequent here, then make the consumer idempotent, which handles all of them.

The usual causes, most likely first:
1. **A visibility timeout shorter than the work.** A slow call pushes processing past 30 seconds, the message reappears, and a second consumer counts it too. An \`ApproximateReceiveCount\` above 1 and processing times in the logs confirm it.
2. **A crash or timeout after the effect but before the delete**, or a whole Lambda batch retried because one message failed.
3. **A producer that sent twice**, retrying a call that had in fact worked. Two message IDs carrying the same order ID show it.
4. **A DLQ redrive or an archive replay** that sent old events again.
5. Rarely, SQS itself delivering a copy again.

The fixes:
- a visibility timeout above the slowest processing time, six times the function timeout for Lambda, plus partial batch responses;
- an idempotent consumer keyed on the business fact, such as \`OrderPlaced#ORD-2026-000187\`, never the message ID or receipt handle, which change on a resend. The inventory service writes that marker with \`attribute_not_exists\` in the same DynamoDB transaction as the count, so a second copy fails the condition and changes nothing;
- deleting the message only after the commit.

A FIFO queue is not the cure: its five-minute deduplication stops producer resends, not a consumer that processes one message twice.`,
    followups: [
      { q: `Why not deduplicate on the SQS \`MessageId\`?`,
        a: `A producer retry, a redrive or a replay creates a new message with a new ID, so the duplicates look unique. The key must come from the business data.` },
      { q: `How long must the deduplication marker live?`,
        a: `Longer than the queue and DLQ retention plus any replay window you want to absorb, enforced with a TTL. Fourteen days covers SQS's maximum retention.` }
    ],
    why: `It treats duplicates as normal, lists concrete causes with the evidence for each, and fixes them all with one idempotency design that commits the marker with the effect. Rejecting FIFO as a cure shows the candidate knows what each guarantee covers.`
  },
  {
    id: 'iv-serverless-16', cat: 'serverless', module: 'm09', type: 'scenario', difficulty: 2, freq: 'very common', must: 28,
    q: `SQS versus SNS versus EventBridge versus Kinesis: pick one for each of these four scenarios. (1) Inventory workers must process store orders at their own pace. (2) One \`OrderPlaced\` event must reach inventory, notifications and analytics, routed on its content. (3) 3,000 delivery vans send their position every five seconds, and several consumers read the same ordered stream, sometimes more than once. (4) A price-change alert must reach 20,000 store owners by SMS and mobile push.`,
    answer: `I pick from the shape of each problem: one group of workers, many consumers of one event, an ordered log read several times, or messages to people.

1. **Workers at their own pace: SQS.** A queue buffers bursts, workers pull when they have capacity, a failed message returns after the visibility timeout and a poison one parks in a DLQ. A standard queue, because order between stores does not matter; FIFO, with a message group per store, only if per-store order did. Requests cost {{price:sqs.standard.million}} per million.
2. **One event, three consumers, content routing: EventBridge.** Rules match fields of the event, such as \`detail-type\` and the store's city, an archive allows replay, and AWS service events can use the same rules. Each rule targets that consumer's own SQS queue, so slow analytics never holds up inventory. This is \`kl-orders-bus\`, at {{price:eventbridge.events.million}} per million events.
3. **Van positions, several ordered readers, replay: Kinesis Data Streams.** Records stay for 24 hours or up to a year, reading does not delete them, and with the van ID as the partition key each van's pings stay in order on one shard. A queue would give each record to one consumer and forget it.
4. **Alerts to people: SNS.** One publish to a topic fans out to every subscription, including SMS, mobile push and email, with a filter policy per subscription.

Whichever I choose, delivery is at least once, so every consumer is idempotent.`,
    followups: [
      { q: `When would you choose SNS rather than EventBridge for fan-out?`,
        a: `For simple, very high-volume fan-out to queues, functions and people, where per-subscription filter policies are enough and no archive, replay or AWS service events are needed. SNS FIFO topics also keep order per message group.` },
      { q: `Which kind of EventBridge bus would you start a new application on?`,
        a: `AWS now recommends the newer Custom Event Bus for new applications: subscribers, retention for replay and ordering per event group. KiranaLoop keeps the classic bus because the new one is not yet available in ap-south-2, its DR Region.` }
    ],
    why: `Each choice rests on one property of the scenario (pace, routed fan-out, a replayable ordered log, delivery to people), not on a service's popularity. The closing line on idempotency shows the candidate knows the delivery guarantee underneath is the same.`
  },
  {
    id: 'iv-serverless-17', cat: 'serverless', module: 'm09', type: 'design', difficulty: 2, freq: 'common',
    q: `Design the fan-out of KiranaLoop's \`OrderPlaced\` event to inventory, notifications and analytics. How do you replay one past event to only one of them?`,
    answer: `The order service publishes once to the EventBridge bus \`kl-orders-bus\`, with source \`kl.orders\` and detail-type \`OrderPlaced\`. Each consumer gets its own rule and its own SQS queue, \`kl-inventory-q\`, \`kl-notifications-q\` and \`kl-analytics-q\`, each with a \`-dlq\`. The queues let each consumer go at its own pace, survive its own outage and fail without affecting the others.

The details that make it work:
- **Queue policies.** Each queue allows \`sqs:SendMessage\` from \`events.amazonaws.com\` only for its own rule, through \`aws:SourceArn\`. The console adds this for you; from the CLI or infrastructure code, forgetting it means nothing arrives.
- **A DLQ per target**, for events the bus cannot deliver: EventBridge retries for up to 24 hours and 185 attempts by default, then drops the event unless the target has a DLQ.
- **Consumer DLQs** through each queue's redrive policy, so a malformed event, such as an old app's order without \`items\`, is parked after three receives instead of looping.
- **Idempotent consumers**, keyed on \`OrderPlaced#<orderId>\`.
- **An archive**, \`kl-orders-archive\`, on the bus.

To replay to one consumer, I start a replay from the archive for the time window that holds the event and name only the analytics rule in \`FilterArns\`. EventBridge sends the events to the same bus with a \`replay-name\` field added, and only that rule receives them. The notifications consumer ignores events that carry \`replay-name\`, so no store owner gets a second SMS.

Replays are not ordered, and recent events need about 10 minutes to reach the archive.`,
    followups: [
      { q: `Why one rule per consumer, not one rule with three targets?`,
        a: `A replay chooses rules, not targets. With one shared rule, replaying for analytics would also send the events to inventory and notifications again and repeat their side effects.` },
      { q: `Does the bus deliver \`OrderCancelled\` after \`OrderPlaced\`?`,
        a: `Not necessarily: a classic bus does not guarantee order. Consumers compare a version or timestamp in the event, or the flow uses a FIFO queue per store where order matters.` }
    ],
    why: `It turns the standard fan-out picture into a working design, naming the queue policy, both kinds of DLQ and the archive that make it reliable. The targeted replay with \`FilterArns\` and \`replay-name\` is the operational detail that shows hands-on experience.`
  },
  {
    id: 'iv-serverless-18', cat: 'serverless', module: 'm09', type: 'troubleshooting', difficulty: 3, freq: 'occasional',
    q: `The Lambda consumer of a Kinesis data stream falls hours behind, and its iterator age keeps rising. What do you check?`,
    answer: `A rising \`IteratorAge\` means records arrive faster than this consumer finishes them, or it has stopped on one shard. Near the retention period, 24 hours by default, records expire unread, so it is urgent.

I check in this order:
1. **A poison record.** An event source mapping processes one batch per shard at a time, in order, and retries a failing batch until it succeeds or the records expire, so one bad record can stop a shard for a day. Errors on one shard while the others are healthy point here. The fix: \`BisectBatchOnFunctionError\` to split the batch and isolate the record, sensible \`MaximumRetryAttempts\` and \`MaximumRecordAgeInSeconds\`, and an on-failure destination, which receives the record's position so I can fetch it before it expires.
2. **Slow processing.** Duration and errors per batch: a slow dependency or too little memory. \`ParallelizationFactor\`, up to 10 batches per shard, raises throughput and keeps order per partition key.
3. **Shared read limits.** Each shard serves 2 MB a second to all ordinary consumers together, so a fourth or fifth \`GetRecords\` reader slows every one of them. Enhanced fan-out gives a consumer its own 2 MB a second per shard.
4. **A hot shard.** A low-cardinality partition key, such as the city, sends most records to one shard while the others idle. Van IDs as keys spread the load; more shards or on-demand mode add capacity.

Afterwards I alarm on iterator age well below the retention, and lengthen retention for streams I cannot afford to lose.`,
    followups: [
      { q: `Why not put the van positions on an SQS queue instead?`,
        a: `A queue gives each message to one consumer and deletes it. The ETA service and the geofence alerts both need every ping, in order per van, and the ability to read again. That is a stream.` },
      { q: `How can \`ParallelizationFactor\` keep the order?`,
        a: `Lambda spreads a shard's records over up to ten concurrent batches by partition key, so records with the same key are still processed in order while different keys run in parallel.` }
    ],
    why: `It reads the metric correctly, then checks causes in order of likelihood, each with its evidence and its fix. Knowing that a stream consumer never skips a failed record unless told to is the key insight this question probes.`
  },
  {
    id: 'iv-serverless-19', cat: 'serverless', module: 'm09', type: 'design', difficulty: 3, freq: 'occasional',
    q: `The order function writes the order to DynamoDB and then publishes \`OrderPlaced\` to EventBridge. Sometimes the event never arrives. What is wrong, and how do you fix it?`,
    answer: `That is the dual-write problem. The function writes to two systems with no shared transaction. If it times out or crashes after the DynamoDB write and before \`PutEvents\`, the order exists but no event is sent: no pick list, no SMS. Publishing first is no better, because a failed write then leaves an event about an order that does not exist. A retry cannot repair either case, since nobody knows which half happened.

The fix is the transactional outbox. The order, the stock decrements and an outbox item, \`PK = OUTBOX#evt-ORD-2026-000187-placed\`, holding the event's exact shape and version, go into **one** \`TransactWriteItems\` call, so the event exists if and only if the order does. A relay reads the table's DynamoDB Streams stream, which contains only committed changes, and publishes each new outbox item to \`kl-orders-bus\`. The relay can be a small Lambda function or an EventBridge Pipes pipe filtered on the \`OUTBOX#\` prefix, and a TTL removes outbox items after a week.

The relay delivers at least once: if it crashes after publishing but before saving its position, it publishes again. So every consumer deduplicates on a stable event ID, \`evt-ORD-2026-000187-placed\`, not on the EventBridge event ID, which is new on every publish.

One limit to watch: a stream keeps records for 24 hours, so a relay broken for longer loses events, and I alarm on its iterator age. With PostgreSQL the pattern is the same, with an outbox table in the same SQL transaction.`,
    followups: [
      { q: `Could the relay publish from the order item's own stream record, without an outbox item?`,
        a: `Yes, a pipe can publish from the order's INSERT record. An explicit outbox item separates the event's schema from the table's item shape and lets the transaction fix the event's version.` },
      { q: `Is this exactly-once delivery?`,
        a: `No. It is at-least-once delivery plus idempotent consumers, which gives effectively-once processing. The outbox guarantees the event is never lost or invented; the consumers' deduplication absorbs the copies.` }
    ],
    why: `It names the dual-write problem precisely, shows why retries cannot fix it, and applies the outbox with the AWS pieces that implement it. Following the guarantee through to the consumers' deduplication shows end-to-end thinking.`
  },
  {
    id: 'iv-serverless-20', cat: 'serverless', module: 'm09', type: 'scenario', difficulty: 3, freq: 'occasional',
    q: `During the Diwali sale orders arrive at 2,000 a minute, but a distributor's stock API accepts only 20 calls a second. How do you protect it?`,
    answer: `With back-pressure: something between the spike and the weak dependency must buffer, slow down or refuse. Here a queue buffers and a capped consumer drains it.

The orders go to \`kl-inventory-q\` as before, and the queue absorbs the burst; it can keep messages for up to 14 days. The Lambda consumer's event source mapping gets \`ScalingConfig.MaximumConcurrency\`, which accepts 2 to 1,000, set so that concurrency times batches per second stays under the API's limit: 4 concurrent batches of 10 messages, each taking 2 seconds, make 20 calls a second. The function's reserved concurrency must be at least that maximum. Otherwise Lambda throttles invocations, the messages go back to the queue, count as receives, and healthy orders end up in the DLQ.

A model of that sale shows the result: a 10-minute spike at 20 times normal builds a backlog of about 8,000 messages, the oldest waits under 7 minutes, and the distributor never sees more than 20 calls a second.

Then I make the delay safe for the business. Pick lists can wait minutes; a payment cannot, so payment stays a synchronous step of the saga. I alarm on \`ApproximateAgeOfOldestMessage\` well before the business deadline, and the consumer handles 429 replies from the distributor with backoff and jitter instead of retrying at once. At the edge, API Gateway throttling returns 429 so that clients slow down too.

Letting the consumer scale freely would turn our sale into the distributor's outage.`,
    followups: [
      { q: `Why not use reserved concurrency alone as the cap?`,
        a: `Reserved concurrency throttles invocations after the event source mapping has already taken the messages, so they return with a higher receive count and can reach the DLQ. \`MaximumConcurrency\` stops the pollers taking them in the first place.` },
      { q: `What if the backlog would miss the business deadline?`,
        a: `Then the dependency needs more capacity, or the business needs a different promise: accept the order, show "pick list in progress", and give urgent orders their own queue.` }
    ],
    why: `It names back-pressure and implements it with the exact settings, including the reserved-concurrency interaction that pushes healthy messages into the DLQ. Quantifying the backlog and deciding which steps may wait shows the candidate designs for the business, not only for the service.`
  }
]);
