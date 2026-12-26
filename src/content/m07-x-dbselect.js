/* The db-select reference cheat sheet (Module 7's cheat sheet; the module points at it with cheatsheet: { ref:
   'db-select' }): decision rules, the decision table across relational, key-value, in-memory, document, graph, time
   series, search, vector, wide column, ledger and analytics needs with exam keywords and the KiranaLoop choice, the
   RDS versus Aurora versus DynamoDB comparison, KiranaLoop's data sets, and reference commands. Task m07c. */
COURSE.addCheatsheet({
  id: 'db-select',
  module: 'm07',
  title: 'Choosing a database on AWS',
  blocks: [
    { type: 'callout', kind: 'tip', title: 'Decide in this order', md: `1. **Shape and questions:** what the data looks like and every question you will ask it. If you cannot list the access patterns, start relational.
2. **Consistency and transactions:** what must be atomic, what may be a second stale.
3. **Scale and latency:** requests a second at the peak, milliseconds or microseconds, one Region or several.
4. **Operations:** what a small team can run and upgrade.
5. **Cost:** idle cost, cost at the peak, and the cost of being wrong.

One **system of record** per data set; search indexes, caches and analytics copies are fed from it (streams, zero-ETL, exports) and can be rebuilt. Analytics never runs on the production database.` },
    { type: 'table', caption: 'The decision table', head: ['Need', 'Service', 'Choose it when', 'Avoid it when', 'Exam keywords', 'KiranaLoop'], rows: [
      ['Relational, one writer', 'Amazon RDS (PostgreSQL, MySQL, MariaDB, Oracle, SQL Server, Db2)', 'Joins, constraints and ad hoc SQL; an existing engine or licence; steady load that one instance can write', 'Writes beyond one instance; extreme spikes; writes in several Regions', '"relational", "SQL", "joins", "existing Oracle or SQL Server licence", "minimal application changes", "read replicas"', 'Reports and invoices: RDS for PostgreSQL `kl-reporting`'],
      ['Relational, highly available', 'Amazon Aurora (MySQL- and PostgreSQL-compatible)', 'Six copies across three AZs, failover to a replica typically in under 60 seconds (often under 30), up to 15 replicas, Global Database for cross-Region DR, Aurora Serverless v2 for variable load', 'Small or dev databases where Single-AZ RDS is cheaper; engines other than MySQL and PostgreSQL', '"up to 15 read replicas", "failover in seconds", "storage grows automatically", "Global Database", "ACUs"', 'The upgrade path if `kl-reporting` outgrows one instance'],
      ['Relational, active-active in several Regions', 'Amazon Aurora DSQL (awareness)', 'Serverless distributed SQL, PostgreSQL-compatible, strong consistency with writes in more than one Region (99.999% multi-Region availability)', 'You need PostgreSQL features it does not support yet (check its compatibility list); your Regions are not offered (ap-south-1 is, ap-south-2 is not)', '"active-active", "multi-Region writes with strong consistency", "serverless distributed SQL"', 'Not used: Hyderabad is not a DSQL Region'],
      ['Key-value and item collections', 'Amazon DynamoDB', 'Known access patterns; single-digit milliseconds at any scale; spiky or unknown load (on-demand); TTL, Streams, transactions, global tables', 'Ad hoc queries, joins and aggregations; access patterns still unknown; items over 400 KB', '"key-value", "single-digit millisecond latency at any scale", "serverless", "millions of requests per second", "session state", "global tables"', '`kl-orders`: stores, orders, stock, idempotency keys, slot holds'],
      ['Cache in front of a database', 'Amazon ElastiCache (Valkey, Redis OSS, Memcached)', 'Microsecond reads of repeated data; sessions; counters and rate limits; leaderboards with sorted sets', 'It would be the only copy of data you cannot rebuild; writes dominate', '"in-memory", "cache", "reduce load on the database", "microsecond", "session store", "leaderboard"', 'Product cache `kl-catalogue-cache`; checkout rate-limit counters'],
      ['Durable in-memory database', 'Amazon MemoryDB (Valkey and Redis OSS compatible)', 'Valkey data structures as the primary store: microsecond reads, single-digit millisecond writes, a Multi-AZ transaction log', 'A cache is enough (ElastiCache costs less); you need ad hoc queries', '"durable in-memory database", "Redis-compatible primary database", "Multi-AZ durability with microsecond reads"', 'Not needed today'],
      ['DynamoDB, faster reads', 'DynamoDB Accelerator (DAX)', 'Read-heavy, repeated, eventually consistent DynamoDB reads that need microseconds, with no cache code to write', 'Strongly consistent or transactional reads; write-heavy tables; data written from several Regions', '"microsecond latency for DynamoDB", "DynamoDB-compatible cache", "no application rewrite"', 'Not needed: reads are cheap and cached elsewhere'],
      ['Documents', 'Amazon DocumentDB (with MongoDB compatibility)', 'JSON documents with a flexible schema, queried and indexed on many fields; MongoDB drivers and tools; instance-based or elastic clusters', 'Simple key lookups at huge scale (DynamoDB); relational integrity', '"MongoDB compatibility", "JSON documents", "content management", "catalogue with varying attributes"', 'None today'],
      ['Graphs', 'Amazon Neptune (Gremlin, openCypher, SPARQL)', 'Relationships several hops deep: fraud rings, recommendations, knowledge graphs; Neptune Analytics for graph algorithms', 'Lookups by key; relationships one hop deep', '"graph", "highly connected data", "social network", "fraud detection", "recommendation engine", "Gremlin", "SPARQL"', 'Later: "stores like yours also buy"'],
      ['Time series', 'Amazon Timestream for InfluxDB', 'Measurements by time from devices and systems, with InfluxDB APIs and tools. Timestream for LiveAnalytics is closed to new customers since 20 June 2025', 'General business records', '"time series", "IoT sensor data", "telemetry", "InfluxDB"', 'Later: temperatures from dairy delivery vans'],
      ['Search', 'Amazon OpenSearch Service', 'Full-text, fuzzy and faceted search; log analytics; dashboards', 'As the system of record, or for transactional updates', '"full-text search", "fuzzy search", "log analytics", "Elasticsearch", "dashboards"', 'Product search that finds "aata" for "atta", fed from `kl-orders` and the catalogue'],
      ['Similarity search over embeddings', 'DynamoDB vector search (since 5 August 2026), OpenSearch Service vector search, Aurora PostgreSQL with pgvector', 'Pick the store that already holds the data the vectors describe', 'A separate vector database for vectors that belong to items you already store', '"semantic search", "embeddings", "retrieval augmented generation", "similar products"', 'Not needed today'],
      ['Wide column', 'Amazon Keyspaces (for Apache Cassandra)', 'Moving an existing Cassandra application without rewriting its CQL; serverless', 'New designs, where DynamoDB is usually simpler', '"Apache Cassandra", "CQL", "wide column"', 'None'],
      ['Ledger (immutable, verifiable history)', 'Amazon QLDB reached end of support on 31 July 2025; use Aurora PostgreSQL with an append-only audit table, or a stream to S3 with Object Lock', 'You need a tamper-evident history of changes', 'Older practice questions answer "QLDB": the service no longer exists', '"immutable", "cryptographically verifiable", "ledger", "audit trail"', 'Payment audit trail: append-only table in `kl-reporting`, daily export to an S3 bucket with Object Lock'],
      ['Analytics (OLAP)', 'Amazon Athena on S3 exports, Amazon Redshift, zero-ETL integrations', 'Scans and aggregations over months of data, joins across sources', 'Serving the application', '"data warehouse", "OLAP", "columnar", "petabyte-scale analytics"', 'Festival trends and distributor reports: the Data Engineering course']
    ] },
    { type: 'table', caption: 'RDS versus Aurora versus DynamoDB', head: ['', 'Amazon RDS', 'Amazon Aurora', 'Amazon DynamoDB'], rows: [
      ['Data model', 'Relational; one writer instance', 'Relational (MySQL or PostgreSQL); one writer per cluster', 'Key-value and documents; items up to 400 KB'],
      ['Availability', 'Multi-AZ DB instance: one standby that serves no reads, failover typically 60–120 s. Multi-AZ DB cluster: two readable standbys, failover typically under 35 s', 'Shared volume with six copies across three AZs; failover to a replica typically under 60 s, often under 30; without a replica, recovery can take up to 10 minutes', 'Three AZs automatically; 99.99% SLA, 99.999% with global tables; no failover to run'],
      ['Scaling reads', 'Up to 15 read replicas, asynchronous', 'Up to 15 Aurora Replicas behind a reader endpoint; Aurora Serverless v2 scales capacity in ACUs', 'Automatic; eventually consistent reads cost half'],
      ['Scaling writes', 'A larger instance class (a short outage on Single-AZ)', 'A larger writer, or Aurora Serverless v2; one writer per cluster', 'Partitions scale out automatically; 1,000 write units a second per partition; on-demand instantly doubles its previous peak'],
      ['Storage', 'Provisioned gp3 or io2 that you size; storage autoscaling', 'Grows automatically, up to 256 TiB on recent engine versions; billed for what you use', 'No practical limit; billed per GB-month'],
      ['Consistency', 'ACID on the primary; replicas lag', 'ACID on the writer; replicas read the shared volume with a small lag', 'Eventually consistent reads by default, strongly consistent on request; transactions of up to 100 items; GSIs always eventual'],
      ['Cost model', 'Instance-hours (db.t4g.micro {{price:rds.pg.t4g.micro.hour}}, Multi-AZ {{price:rds.pg.t4g.micro.multiaz.hour}}) plus storage ({{price:rds.gp3.gbmonth}}) and backups beyond the free allocation', 'Instance-hours or ACU-hours ({{price:aurora.serverless.acu.hour}}), storage ({{price:aurora.storage.gbmonth}}) and, on Aurora Standard, I/O ({{price:aurora.io.million}}); or Aurora I/O-Optimized with no I/O charge', 'On-demand: {{price:ddb.ondemand.wru.million}} per million writes and {{price:ddb.ondemand.rru.million}} per million reads, nothing when idle; or provisioned per unit-hour ({{price:ddb.wcu.hour}} per WCU); storage {{price:ddb.storage.gbmonth}}'],
      ['Operational load', 'You choose the class, storage, Multi-AZ, parameter groups and maintenance windows, run major-version upgrades (or pay Extended Support) and manage connections (RDS Proxy)', 'The same engine work; storage, replication and storage growth are managed', 'No servers, versions or maintenance windows; you own the key design, the capacity mode and the access patterns'],
      ['Choose it when', 'Relational data, steady load, one Region, an engine you already use', 'Relational data that needs fast failover, many replicas or cross-Region DR', 'Known access patterns, spiky or very large scale, serverless applications']
    ] },
    { type: 'table', caption: 'Exam phrases that decide the answer', head: ['The question says', 'Usually points to'], rows: [
      ['"minimal changes", "existing SQL Server or Oracle application"', 'Amazon RDS for that engine'],
      ['"MySQL or PostgreSQL compatible, highest availability, up to 15 replicas"', 'Amazon Aurora'],
      ['"cross-Region disaster recovery for a relational database, RPO of seconds"', 'Aurora Global Database'],
      ['"unpredictable workload", "pay only for what you use", relational', 'Aurora Serverless v2'],
      ['"single-digit millisecond at any scale", "serverless", "key-value"', 'Amazon DynamoDB (on-demand for unknown traffic)'],
      ['"multi-Region, active-active, low-latency writes in every Region"', 'DynamoDB global tables'],
      ['"microsecond read latency for DynamoDB without code changes"', 'DAX'],
      ['"reduce read load on RDS", "cache query results", "session store"', 'Amazon ElastiCache'],
      ['"Redis-compatible database that must not lose data"', 'Amazon MemoryDB'],
      ['"MongoDB", "JSON documents"', 'Amazon DocumentDB'],
      ['"relationships", "graph", "fraud ring"', 'Amazon Neptune'],
      ['"Cassandra"', 'Amazon Keyspaces'],
      ['"full-text search", "log analytics"', 'Amazon OpenSearch Service'],
      ['"data warehouse", "complex analytical queries"', 'Amazon Redshift (or Athena on S3)'],
      ['"delete items automatically after a period"', 'DynamoDB TTL'],
      ['"react to every change in a table"', 'DynamoDB Streams with Lambda']
    ] },
    { type: 'table', caption: 'KiranaLoop\'s data sets and where they live', head: ['Data set', 'Store', 'Why', 'Copies fed from it'], rows: [
      ['Stores, orders, stock, idempotency keys, delivery-slot holds', 'DynamoDB `kl-orders`, on-demand, PITR, replica in ap-south-2', 'Known access patterns, festival spikes at 20 times normal, conditional writes and transactions that stop overselling', 'Events on `kl-orders-bus` (Streams), S3 exports for analytics'],
      ['Reports, distributor invoices, finance queries', 'RDS for PostgreSQL `kl-reporting`, Multi-AZ', 'Joins and questions that change every quarter', 'Loaded from the S3 exports and the event stream'],
      ['Product catalogue reads', 'Valkey cache `kl-catalogue-cache` in front of the catalogue database', 'The same products are read thousands of times between changes', 'Cache entries expire and are refilled (cache-aside)'],
      ['Product images and invoice PDFs', 'S3 buckets `kl-product-images-<suffix>`, `kl-invoices-<suffix>` (Module 6)', 'Objects, not records', 'Metadata in `kl-orders`'],
      ['Application logs and metrics', 'CloudWatch (Module 12)', 'Time-ordered operational data with alarms', 'Logs Insights queries']
    ] },
    { type: 'table', caption: 'DynamoDB protection and multi-Region options', head: ['Need', 'Use', 'Remember'], rows: [
      ['Undo a bad script or bug', 'Point-in-time recovery', 'Per second, 1–35 days, same price for any period ({{price:ddb.pitr.gbmonth}}); restores to a new table'],
      ['Keep data for months or years', 'On-demand backups, AWS Backup', 'Kept until deleted ({{price:ddb.backup.gbmonth}}); AWS Backup adds schedules, copies to ap-south-2 and Vault Lock'],
      ['Analyse the data', 'Export to S3 ({{price:ddb.export.gb}})', 'Needs PITR, reads no capacity; full, incremental or filtered'],
      ['Survive a Regional outage', 'Global table, MREC', 'About a second of RPO, last writer wins; replicated writes billed in each Region ({{price:ddb.global.rwru.million}} per million)'],
      ['Zero RPO across Regions', 'Global table, MRSC', 'Exactly three of 15 Regions (not ap-south-2); no TTL, LSIs or transactions'],
      ['Stop accidental deletion', 'Deletion protection, IAM denies on DeleteTable', 'Set it again on every restored table']
    ] },
    { type: 'code', lang: 'bash', illustrative: 'Reference commands for your own account; lessons 7.1 to 7.9 run them step by step against AWS Emulator.', code: `# What is running, and how it is protected
aws rds describe-db-instances \\
  --query 'DBInstances[].[DBInstanceIdentifier,Engine,EngineVersion,DBInstanceClass,MultiAZ,BackupRetentionPeriod]' --output table
aws rds describe-db-clusters \\
  --query 'DBClusters[].[DBClusterIdentifier,Engine,ServerlessV2ScalingConfiguration.MinCapacity,ServerlessV2ScalingConfiguration.MaxCapacity]' --output table
aws dynamodb describe-table --table-name kl-orders \\
  --query 'Table.{Mode:BillingModeSummary.BillingMode,Max:OnDemandThroughput,Replicas:Replicas[].RegionName,Protected:DeletionProtectionEnabled}'
aws dynamodb describe-continuous-backups --table-name kl-orders \\
  --query 'ContinuousBackupsDescription.PointInTimeRecoveryDescription.[PointInTimeRecoveryStatus,RecoveryPeriodInDays]'
aws elasticache describe-serverless-caches --query 'ServerlessCaches[].[ServerlessCacheName,Engine,Status]' --output table

# Restore kl-orders as it was at 18:29 IST into a new table
aws dynamodb restore-table-to-point-in-time --source-table-name kl-orders \\
  --target-table-name kl-orders-restored --restore-date-time 2026-12-23T18:29:00+05:30` }
  ]
});
