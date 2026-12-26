/* Module 7 wrap: summary, references, the module quiz over lessons 7.1 to 7.9, and the Phase 3 checkpoint (a
   20-question test across Modules 6 and 7, and a practical that extends kl-orders for two new access patterns and
   defends RDS versus DynamoDB for reporting). The cheat sheet is db-select (m07-x-dbselect.js). Task m07w. */
COURSE.extendModule('m07', {
  summary: `**Relational, managed.** {{term:Amazon RDS}} runs the engine without giving you the operating system. Choose the class and storage (gp3, or io2 Block Express for latency), a Multi-AZ DB instance (one standby that serves no reads, 60–120 s failover) or a Multi-AZ DB cluster (two readable standbys, under 35 s), and 1 to 35 days of backups (CLI default: one) for point-in-time restore into a new instance. Upgrade before end of standard support: the API, CLI and CloudFormation enrol you in paid Extended Support.

**Aurora.** One cluster volume keeps six copies of each 10 GB segment in three AZs; up to 15 readers share it and fail over in under a minute. Serverless v2 bills ACUs and can pause at 0, I/O-Optimized pays when I/O is a quarter of the bill, and Global Database and clones cover a second Region and test copies.

**Connections and caching.** {{term:Amazon RDS Proxy}} pools connections for Lambda unless sessions are pinned; {{term:IAM database authentication}} tokens last 15 minutes; a {{term:blue/green deployment}} upgrades in about a minute. Cache only what can be rebuilt: {{term:cache-aside}} with TTL and jitter, delete on write, a lock against stampedes, and MemoryDB when writes must survive.

**DynamoDB from the questions.** List the access patterns first, then choose keys: the partition key spreads load (1,000 write and 3,000 read units a second per partition, in both modes), the sort key orders an {{term:item collection}}. A {{term:Query}} pays for what it reads, filters save nothing, a {{term:Scan}} is for audits; GSIs add keys and writes, LSIs exist only from creation. \`kl-orders\` keeps stores, orders and stock together, GSI1 finds an order by ID and the {{term:sparse index}} GSI2 lists low stock; {{term:conditional write}}s and transactions stop lost updates.

**Units and change.** A read unit covers 4 KB (strong 1, eventual 0.5, transactional 2), a write unit 1 KB (transactional 2), plus index writes. On-demand with a ceiling for spiky traffic, provisioned with auto scaling when steady. TTL deletes lazily, Streams keep 24 hours, transactions take 100 actions, and \`BatchWriteItem\` returns \`UnprocessedItems\` for you to resend.

**Protect and choose.** {{term:point-in-time recovery}} (up to 35 days), backups and exports restore into a new table without its stream, TTL or alarms; MREC global tables let the last writer win. Pick the store from the data and its questions: relational for joins and questions you cannot list, DynamoDB for known patterns at scale, a cache for hot reads, analytics away from the operational database.

**The lab** loaded 10,000 items with a batch writer that resends unprocessed requests, ran the six access patterns with their read units, saw read-then-write code confirm 200 orders for 100 bags while the conditional transaction sold exactly 100, and restored \`kl-reporting\` from a manual snapshot, with row counts as proof, before deleting both databases.`,
  references: [
    { title: 'Restoring to a DB instance from a DB snapshot (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_RestoreFromSnapshot.html' },
    { title: 'What is Amazon Aurora? (Amazon Aurora User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/CHAP_AuroraOverview.html' },
    { title: 'Best practices for designing and architecting with DynamoDB (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html' },
    { title: 'Caching strategies (Amazon ElastiCache User Guide)', url: 'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html' },
    { title: 'Choosing an AWS database service (AWS Decision Guides)', url: 'https://docs.aws.amazon.com/decision-guides/latest/databases-on-aws-how-to-choose/databases-on-aws-how-to-choose.html' }
  ],
  cheatsheet: { ref: 'db-select' },
  quiz: [
    { id: 'm07-q01', type: 'single', difficulty: 2, lesson: 'm07-l1', stem: 'KiranaLoop\'s distributor-statements database runs RDS for PostgreSQL 14 as a Multi-AZ db.m6gd.large. It was created with CloudFormation, and nobody has touched its lifecycle setting. Standard support for PostgreSQL 14 ends on 28 February 2027. What should the team do in January 2027?', options: [
      { text: 'Upgrade to a supported major version on their own schedule, tested first and switched with a blue/green deployment, before 28 February 2027', correct: true, why: 'That avoids the Extended Support charge and the surprise of an untested automatic upgrade, and blue/green keeps the downtime to about a minute ({{lesson:m07-l3}}).' },
      { text: 'Nothing: RDS upgrades the database automatically when standard support ends', correct: false, why: 'Only databases with Extended Support turned off are upgraded automatically. One created with CloudFormation is enrolled by default, keeps running and is charged per vCPU-hour, standby included.' },
      { text: 'Set `open-source-rds-extended-support-disabled` and wait', correct: false, why: 'That avoids the charge, but RDS then upgrades the major version itself on or shortly after the date, untested against the application: it swaps a bill for a surprise.' },
      { text: 'Convert it to a Multi-AZ DB cluster, which has no end-of-support date', correct: false, why: 'The end of standard support belongs to the engine version, whatever the deployment option.' }
    ] },
    { id: 'm07-q02', type: 'match', difficulty: 2, lesson: 'm07-l2', stem: 'Match each KiranaLoop need to the Aurora feature that meets it.', pairs: [
      { left: 'A copy of the orders database in ap-south-2, usually under a second behind, ready after a Regional outage', right: 'Aurora Global Database' },
      { left: 'A development cluster whose compute should cost nothing at night', right: 'Aurora Serverless v2 with a minimum of 0 ACUs' },
      { left: 'Analysts\' long queries kept off the readers that serve the app', right: 'A custom endpoint over a dedicated reader' },
      { left: 'I/O requests are 40% of the cluster\'s monthly bill', right: 'Aurora I/O-Optimized' }
    ], explain: 'Global Database replicates at the storage layer to up to 10 secondary Regions; a minimum of 0 ACUs pauses compute after an idle timeout; a custom endpoint routes connections to the instances you choose; I/O-Optimized drops the I/O charge in exchange for higher storage and compute prices, worth it from about a quarter of the bill ({{lesson:m07-l2}}).' },
    { id: 'm07-q03', type: 'single', difficulty: 3, lesson: 'm07-l3', stem: 'The Lambda order-history API now connects through RDS Proxy, yet the database still runs out of connections during bursts, and `DatabaseConnectionsCurrentlySessionPinned` is close to the number of client connections. Every invocation runs `SET search_path TO reporting` right after it connects. What fixes it?', options: [
      { text: 'Move the setting into the proxy\'s initialisation query, or qualify the table names in the SQL, so that sessions carry no state and connections can be shared again', correct: true, why: 'A `SET` outside the initialisation query pins each client to one database connection for the whole session, which defeats multiplexing.' },
      { text: 'Raise `MaxConnectionsPercent` to 100', correct: false, why: 'The clients stay pinned one to one; the proxy would only take every connection the database has, including those that administrators need.' },
      { text: 'Raise `max_connections` in the parameter group', correct: false, why: 'Each connection costs memory, so a small instance has less left for queries, and pinned clients fill the new connections too.' },
      { text: 'Require IAM authentication on the proxy', correct: false, why: 'IAM authentication changes how clients log in, not whether their sessions are pinned.' }
    ] },
    { id: 'm07-q04', type: 'short', difficulty: 1, lesson: 'm07-l3', stem: 'After a blue/green switchover of `kl-reporting`, RDS keeps the old blue instance under a new name. What suffix does it add?', accept: ['-old1', 'old1', 'kl-reporting-old1', 're:^(kl-reporting)?-?old1$'], explain: 'The old instance stays as `kl-reporting-old1`, still billed. Keep it for a short safety period in case you must switch back by hand, take a final snapshot, then delete it ({{lesson:m07-l3}}).' },
    { id: 'm07-q05', type: 'order', difficulty: 2, lesson: 'm07-l4', stem: 'A popular product\'s cache entry has just expired. Put the steps of a cache-aside read with stampede protection in order.', items: [
      'Read the key from the cache and get a miss',
      'Try to take a short lock with `SET lock:<key> <token> NX PX 3000`',
      'The caller that holds the lock reads the product from the database',
      'It writes the value to the cache with a TTL plus jitter and releases the lock',
      'Callers that did not get the lock wait briefly and read the cache again'
    ], explain: 'Only one caller rebuilds the entry; the others wait a moment instead of all querying the database at once. Jitter keeps keys that were loaded together from expiring together ({{lesson:m07-l4}}).' },
    { id: 'm07-q06', type: 'single', difficulty: 2, lesson: 'm07-l5', stem: 'For a live sales screen, a developer adds one item, `PK = COUNTER, SK = SALES#2026-12-24`, and increments it on every order. During the festival sale its updates are throttled, although the on-demand table is far below its table limits. Why, and what is the fix?', options: [
      { text: 'Every increment lands on one partition key, and one partition serves at most 1,000 write units a second; spread the counter over, for example, 20 items with a suffix (`COUNTER#07`) and add them up when reading', correct: true, why: 'Write sharding spreads the load across partitions. The per-partition limit applies in on-demand and provisioned mode alike.' },
      { text: 'On-demand tables are limited to 1,000 writes a second; switch to provisioned capacity', correct: false, why: 'An on-demand table serves far more than that; the limit that bites here is per partition, in both modes.' },
      { text: 'Read the counter with strongly consistent reads', correct: false, why: 'Reads do not change how many writes a partition accepts.' },
      { text: 'Add a GSI on the counter attribute', correct: false, why: 'The index would copy every increment as another write, and its own key would be just as hot.' }
    ] },
    { id: 'm07-q07', type: 'short', difficulty: 2, lesson: 'm07-l5', stem: 'An `UpdateItem` with a condition expression targets a 3.2 KB stock item, and the condition fails with `ConditionalCheckFailedException`. How many write units does the failed request consume?', accept: ['4', 'four', '4 wcu', '4 write units', 're:^4(\\.0)?\\s*(write (capacity |request )?units?|wcus?|wrus?)?$'], explain: 'A failed conditional write changes nothing, but it is still charged for the item size: 3.2 KB rounds up to 4 KB, so 4 write units. One more reason to treat a failed condition as an answer instead of retrying it in a loop ({{lesson:m07-l5}}).' },
    { id: 'm07-q08', type: 'single', difficulty: 2, lesson: 'm07-l6', stem: 'The order-history screen sends a Query with `Limit 20` and the filter `#s = :delivered` for one store\'s December orders. The first response has `Count: 0` and a `LastEvaluatedKey`, and the screen shows "No delivered orders". What is wrong?', options: [
      { text: '`Limit` caps the items read before the filter, so a page can return nothing and still have more to read; send `LastEvaluatedKey` back as `ExclusiveStartKey` until a response has none', correct: true, why: 'Only a response without `LastEvaluatedKey` means the Query is finished.' },
      { text: 'The filter has a syntax error, which DynamoDB reports as `Count: 0`', correct: false, why: 'An invalid expression fails the whole request with `ValidationException`.' },
      { text: 'The store has no delivered orders: `LastEvaluatedKey` is always present when `Limit` is set', correct: false, why: 'It is present only when there are more items to read.' },
      { text: 'Eventually consistent reads can return empty pages; set `ConsistentRead`', correct: false, why: 'Consistency does not explain an empty page with a continuation key.' }
    ] },
    { id: 'm07-q09', type: 'multi', difficulty: 2, lesson: 'm07-l6', stem: 'Which statements about global secondary indexes are true? Select all that apply.', options: [
      { text: 'You can add one to a table in use; DynamoDB backfills it from the existing items', correct: true, why: 'GSIs can be added and deleted at any time, unlike local secondary indexes.' },
      { text: 'In provisioned mode, a GSI that runs out of write capacity throttles writes to the table', correct: true, why: 'Every table write that touches the index must also be written to it.' },
      { text: 'An item without the index\'s key attributes is not in the index', correct: true, why: 'That is what makes a sparse index such as GSI2 possible.' },
      { text: 'A Query on a GSI can ask for a strongly consistent read', correct: false, why: 'GSIs are eventually consistent only; `ConsistentRead=true` is rejected.' },
      { text: 'Its projection can be changed later with `UpdateTable`', correct: false, why: 'The projection is fixed when the index is created; you add a new index instead.' }
    ] },
    { id: 'm07-q10', type: 'match', difficulty: 1, lesson: 'm07-l7', stem: 'Match each single-table technique to the kl-orders question it answers.', pairs: [
      { left: 'The composite sort key `ORDER#<date>#<orderId>`', right: 'A store\'s orders for a date range, newest first' },
      { left: 'GSI2 keys written only while `qty < reorderLevel`', right: 'The low-stock list of one store' },
      { left: 'GSI1 holding `ORDER#<id>` keys', right: 'An order by its ID when the store is not known' },
      { left: 'Edge items `DIST#…` / `PRODUCT#…` with an inverted GSI', right: 'Which products a distributor supplies, and who supplies a product' }
    ], explain: 'The date inside the sort key makes a range contiguous; a sparse index holds only the items worth finding; a GSI with a different key answers a question the table key cannot; an adjacency list stores a many-to-many relationship as edges that both directions can query ({{lesson:m07-l7}}).' },
    { id: 'm07-q11', type: 'single', difficulty: 2, lesson: 'm07-l8', stem: 'A telemetry table receives a steady 400 writes a second of 0.5 KB items, around the clock, every day. Which capacity setting costs least while keeping writes safe?', options: [
      { text: 'Provisioned capacity with target tracking at 70% (about 570 WCU), and reserved capacity for the base once the load has stayed steady', correct: true, why: 'Provisioned capacity kept 70% busy costs well under half of on-demand per write, and a steady load gives auto scaling nothing to catch up with.' },
      { text: 'On-demand with a maximum of 400 write request units a second', correct: false, why: 'On-demand costs more per unit for a steady load, and a ceiling at exactly the normal rate throttles every small spike.' },
      { text: 'Provisioned with exactly 400 WCU and no auto scaling', correct: false, why: 'At 100% use there is no headroom; burst capacity covers only a few minutes of spikes, then writes throttle.' },
      { text: 'On-demand, pre-warmed to 4,000 writes a second', correct: false, why: 'Pre-warming is for sudden peaks above the warm throughput; it adds a one-time fee and does not change the price per request.' }
    ] },
    { id: 'm07-q12', type: 'multi', difficulty: 3, lesson: 'm07-l8', stem: 'Which statements about `TransactWriteItems` are true? Select all that apply.', options: [
      { text: 'A transaction cancelled by a failed condition still consumes write units for every item it named', correct: true, why: 'DynamoDB prepared every item before it found the failed condition, and both phases are charged.' },
      { text: 'The cancellation reasons come back in the same order as the actions in the request', correct: true, why: 'So reason [1] belongs to action [1]; the lab reads [1] as "sold out".' },
      { text: 'Two actions in one transaction cannot target the same item', correct: true, why: 'Each action must name a distinct item.' },
      { text: 'The AWS SDK retries a `TransactionCanceledException` automatically', correct: false, why: 'SDKs do not retry cancelled transactions; your code decides, retrying conflicts and never failed conditions.' },
      { text: 'A client request token keeps the call idempotent for 24 hours', correct: false, why: 'For 10 minutes. For longer windows keep your own idempotency record, as the order API does.' }
    ] },
    { id: 'm07-q13', type: 'single', difficulty: 2, lesson: 'm07-l9', stem: 'A bad script damaged `kl-orders` at 14:05. The team restored the table to 14:04 into `kl-orders-restored` and pointed the order API at it. The next morning the low-stock consumer has received nothing, expired idempotency records are piling up, and nobody was paged when writes throttled. Why?', options: [
      { text: 'A restore brings back the items, indexes, billing mode and capacity, but not the stream, TTL, CloudWatch alarms, auto scaling, tags, deletion protection or PITR; re-apply them, ideally from infrastructure code, before cutting over', correct: true, why: 'The restored table is a new table that has only what the restore copies.' },
      { text: 'A restored table receives its stream only after 24 hours', correct: false, why: 'It never gets the old stream; a stream must be enabled again, and it starts empty.' },
      { text: 'PITR restores only the base table; indexes and streams need a second restore call', correct: false, why: 'Secondary indexes are restored by default; streams are not restored at all.' },
      { text: 'The API kept writing to the damaged table because DNS still pointed there', correct: false, why: 'Applications address DynamoDB tables by name, not by DNS; the API writes to the table it is configured with.' }
    ] }
  ],
  checkpoint: {
    id: 'm07-checkpoint',
    title: 'Phase 3 checkpoint: storage and data',
    minutes: 60,
    test: [
      { id: 'm07-cp-q01', type: 'single', difficulty: 2, lesson: 'm06-l1', stem: 'Two price-sync jobs each read `catalogue/prices.json` from S3, change one entry and write the whole object back. Now and then one job\'s change disappears, although S3 is strongly consistent. What stops the lost update?', options: [
        { text: 'A conditional write: PUT with `If-Match` set to the ETag that was read, and on 412 Precondition Failed read again and retry', correct: true, why: 'The second writer\'s PUT fails instead of silently replacing a version it never saw.' },
        { text: 'Turn on versioning, so that both writes are kept', correct: false, why: 'Both versions are kept, but the current one still lacks the other job\'s change, and nothing merges them.' },
        { text: 'Nothing is needed: strong consistency already prevents it, so the jobs must be reading a cache', correct: false, why: 'Strong consistency means a read sees the latest write; it does not stop two read-modify-write cycles from overlapping.' },
        { text: 'Upload with multipart upload, which is atomic', correct: false, why: 'Multipart upload is about large objects, not about concurrent writers.' }
      ] },
      { id: 'm07-cp-q02', type: 'short', difficulty: 2, lesson: 'm06-l2', stem: 'A 60 KB delivery note is uploaded straight to S3 Standard-IA and deleted after 10 days. For how many days of storage is it billed?', accept: ['30', '30 days', 'thirty', 're:^30\\s*d(ays?)?$'], explain: 'Standard-IA bills at least 30 days and at least 128 KB per object, so the note is billed as 128 KB for 30 days, more than Standard would have cost for 10 days. Small and short-lived objects belong in Standard ({{lesson:m06-l2}}).' },
      { id: 'm07-cp-q03', type: 'single', difficulty: 2, lesson: 'm06-l2', stem: 'A GST auditor asks for one 2023 invoice within 10 minutes. It is stored in S3 Glacier Flexible Retrieval. Which retrieval meets the deadline?', options: [
        { text: 'An Expedited restore, which typically takes 1 to 5 minutes', correct: true, why: 'Expedited is the fast, more expensive tier for occasional urgent requests.' },
        { text: 'A Standard restore', correct: false, why: 'Standard takes 3 to 5 hours.' },
        { text: 'A Bulk restore, which is free', correct: false, why: 'Bulk takes 5 to 12 hours.' },
        { text: 'No restore: GET reads Glacier Flexible Retrieval objects directly', correct: false, why: 'GET returns InvalidObjectState until the object is restored; only Glacier Instant Retrieval serves reads at once.' }
      ] },
      { id: 'm07-cp-q04', type: 'single', difficulty: 2, lesson: 'm06-l3', stem: 'Invoices in `kl-invoices` must be kept for eight years, and nobody may delete them or shorten that period, not even an administrator whose credentials leak. Which setting meets this?', options: [
        { text: 'S3 Object Lock in compliance mode with an eight-year retention on the invoice versions', correct: true, why: 'In compliance mode no principal, root included, can delete a locked version or shorten its retention.' },
        { text: 'S3 Object Lock in governance mode', correct: false, why: 'A principal with `s3:BypassGovernanceRetention` can delete or shorten it, and a leaked administrator may have that permission.' },
        { text: 'Versioning with no lifecycle rule that expires noncurrent versions', correct: false, why: 'Anyone with `s3:DeleteObjectVersion` can still delete every version.' },
        { text: 'Cross-Region replication to a bucket in ap-south-2', correct: false, why: 'Replication is a copy, not retention: the source can still be deleted, and a delete in the copy is just as possible.' }
      ] },
      { id: 'm07-cp-q05', type: 'single', difficulty: 3, lesson: 'm06-l4', stem: '`kl-invoices` must accept requests only from KiranaLoop\'s VPC, which reaches S3 through a gateway endpoint. Which condition belongs in the bucket policy\'s Deny statement?', options: [
        { text: '`aws:SourceVpce` not equal to the gateway endpoint\'s ID (`StringNotEquals`), with an exception for the administrators\' role', correct: true, why: 'Requests that arrive through a VPC endpoint carry its ID, which the bucket policy can test.' },
        { text: '`aws:SourceIp` not in 10.20.0.0/16', correct: false, why: 'Requests through a VPC endpoint do not present the private address as `aws:SourceIp`, so this Deny would refuse every caller, the VPC included.' },
        { text: '`aws:SecureTransport` equal to false', correct: false, why: 'That enforces TLS, not where the request comes from.' },
        { text: '`aws:PrincipalOrgID` not equal to the organisation\'s ID', correct: false, why: 'That limits who may call, not from where: a valid principal could still call from the internet.' }
      ] },
      { id: 'm07-cp-q06', type: 'multi', difficulty: 2, lesson: 'm06-l5', stem: 'A store owner\'s app receives a presigned PUT URL that kl-images signed with an `aws login` session. Which statements are true? Select all that apply.', options: [
        { text: 'The upload runs with the permissions of the identity that signed the URL', correct: true, why: 'A presigned URL lends the signer\'s permission for one request.' },
        { text: 'The URL stops working when its expiry passes or when the signing credentials expire, whichever comes first', correct: true, why: 'A URL never outlives the session that signed it.' },
        { text: 'If the Content-Type was signed, an upload with another Content-Type fails with `SignatureDoesNotMatch`', correct: true, why: 'Signed headers are part of the signature, as the Module 6 lab showed.' },
        { text: 'S3 records the URL when kl-images creates it, so that one URL can be revoked later', correct: false, why: 'Signing is local arithmetic; S3 knows nothing until the URL is used. You revoke by removing the signer\'s permission or session.' },
        { text: 'A SigV4 presigned URL can be valid for up to 30 days', correct: false, why: 'The maximum is 7 days.' }
      ] },
      { id: 'm07-cp-q07', type: 'single', difficulty: 2, lesson: 'm06-l6', stem: 'Analysts want to run existing Python tools that read 2 TB of invoice exports already in S3 as ordinary files, read-only, from one Linux EC2 instance, without copying the data. Which option fits best?', options: [
        { text: 'Mountpoint for Amazon S3 on the instance', correct: true, why: 'It presents existing bucket data as files for read-heavy work and copies nothing.' },
        { text: 'Amazon EFS, after copying the exports into it', correct: false, why: 'It copies 2 TB and pays file-system prices for data that already sits in S3.' },
        { text: 'An EBS gp3 volume filled with the exports', correct: false, why: 'The data would have to be copied onto the volume first, and the volume serves one instance.' },
        { text: 'Amazon FSx for Windows File Server', correct: false, why: 'It serves SMB shares for Windows and Active Directory, and it would also need the data copied in.' }
      ] },
      { id: 'm07-cp-q08', type: 'single', difficulty: 2, lesson: 'm07-l1', stem: 'A migration damaged `kl-reporting`. You restored it to a point in time as `kl-reporting-pitr` and checked the data. The reporting jobs connect to the endpoint of `kl-reporting`. How do you put the copy into service without changing the jobs?', options: [
        { text: 'Rename the damaged instance first (for example to `kl-reporting-broken`), then rename `kl-reporting-pitr` to `kl-reporting` with `modify-db-instance --new-db-instance-identifier`; the endpoint follows the name', correct: true, why: 'Endpoints are derived from instance identifiers, so the jobs reach the copy under the old name.' },
        { text: 'Fail over to `kl-reporting-pitr` with `reboot-db-instance --force-failover`', correct: false, why: 'A failover moves between the primary and standby of one instance; the restored copy is a separate instance.' },
        { text: 'Restore again with `--db-instance-identifier kl-reporting`', correct: false, why: 'The name is taken while the damaged instance exists, and a restore never overwrites an instance.' },
        { text: 'Edit the DNS record of the RDS endpoint in Route 53', correct: false, why: 'The endpoint\'s DNS name belongs to RDS; you cannot edit its records.' }
      ] },
      { id: 'm07-cp-q09', type: 'short', difficulty: 1, lesson: 'm07-l1', stem: 'Every how many minutes does RDS copy transaction logs to S3, which decides how recent a point-in-time restore can be?', accept: ['5', 'five', '5 minutes', 're:^5\\s*(min(utes?)?)?$'], explain: 'Logs reach S3 every five minutes, so the latest restorable time is usually within the last five minutes ({{lesson:m07-l1}}).' },
      { id: 'm07-cp-q10', type: 'single', difficulty: 2, lesson: 'm07-l2', stem: 'A small Aurora PostgreSQL cluster runs only a writer, "because the storage already keeps six copies". The writer\'s host fails. What happens?', options: [
        { text: 'No data is lost, but Aurora must create a new writer, which typically takes under 10 minutes; a reader in another AZ would have taken over in under a minute', correct: true, why: 'The volume survives, but there is no instance to promote.' },
        { text: 'A hidden standby takes over in about 30 seconds', correct: false, why: 'Aurora has no hidden standby: readers are the failover targets.' },
        { text: 'Everything written since the last snapshot is lost', correct: false, why: 'The data is in the cluster volume, six copies in three AZs, independent of the instance.' },
        { text: 'The cluster stays down until someone restores a snapshot', correct: false, why: 'Aurora recreates the writer by itself.' }
      ] },
      { id: 'm07-cp-q11', type: 'multi', difficulty: 2, lesson: 'm07-l2', stem: '`kl-dev-aurora` runs Aurora Serverless v2 with a minimum of 0 ACUs, but it never pauses at night. Which of these can keep it awake? Select all that apply.', options: [
        { text: 'An RDS Proxy attached to the cluster', correct: true, why: 'A proxy keeps every instance behind it busy, so it never auto-pauses.' },
        { text: 'A test service whose connection pool keeps idle connections open all night', correct: true, why: 'Open connections count as activity.' },
        { text: 'The cluster is a secondary cluster of an Aurora Global Database', correct: true, why: 'Clusters in a Global Database do not pause.' },
        { text: 'The cluster volume holds more than 10 GB', correct: false, why: 'Storage size does not matter; storage is billed while the instance is paused.' },
        { text: 'The writer is in promotion tier 0', correct: false, why: 'Tiers decide failover order and whether readers follow the writer\'s capacity; they do not stop a pause.' }
      ] },
      { id: 'm07-cp-q12', type: 'single', difficulty: 2, lesson: 'm07-l4', stem: 'The catalogue cache (ElastiCache for Valkey with default parameters) starts refusing writes with out-of-memory errors. The developers set no TTL on product keys "because prices rarely change". Why does the cache refuse writes instead of evicting old keys?', options: [
        { text: 'The default eviction policy, `volatile-lru`, evicts only keys that have a TTL, so nothing is evictable; give every key a TTL with jitter (or choose an allkeys policy) and delete keys when prices change', correct: true, why: 'With no TTLs the cache has nothing it is allowed to evict.' },
        { text: 'Valkey never evicts keys; only a bigger node helps', correct: false, why: 'It evicts according to its eviction policy.' },
        { text: 'TTLs are ignored in cluster mode, so the developers were right to skip them', correct: false, why: 'TTLs work in every mode.' },
        { text: 'Stampede locks have filled the memory', correct: false, why: 'Locks are tiny and expire after a few seconds (`PX`).' }
      ] },
      { id: 'm07-cp-q13', type: 'single', difficulty: 2, lesson: 'm07-l5', stem: 'Before reserving stock, the order API must read the quantity of `STOCK#PR-ATTA-5KG` with no chance of a stale value. Which read does that?', options: [
        { text: 'GetItem on the table\'s full key with `ConsistentRead=true`, at 1 read unit per 4 KB', correct: true, why: 'A strongly consistent read reflects every write that succeeded before it.' },
        { text: 'A Query on GSI2 with `ConsistentRead=true`', correct: false, why: 'GSIs support only eventually consistent reads, and GSI2 holds only low items.' },
        { text: 'An eventually consistent GetItem, retried twice', correct: false, why: 'Each retry may again reach a replica that has not seen the latest write.' },
        { text: 'A Scan with a filter on the product ID', correct: false, why: 'It reads, and pays for, the whole table, and it is eventually consistent unless asked otherwise.' }
      ] },
      { id: 'm07-cp-q14', type: 'short', difficulty: 3, lesson: 'm07-l6', stem: 'An eventually consistent Query reads 120 orders of 900 bytes each (108,000 bytes in all) from one item collection. How many read units does it consume?', accept: ['13.5', '13,5', 're:^13[.,]5\\s*(read (capacity |request )?units?|rcus?|rrus?)?$'], explain: 'A Query adds up the sizes of all the items it reads (108,000 bytes), rounds up once to 4 KB blocks (27 blocks of 4,096 bytes) and charges 0.5 per block when eventually consistent: 13.5. Reading the same orders with GetItem would round each one up to 4 KB: 120 × 0.5 = 60 ({{lesson:m07-l6}}).' },
      { id: 'm07-cp-q15', type: 'single', difficulty: 2, lesson: 'm07-l7', stem: 'The packing team wants "every order waiting to be packed", across all stores, and a developer proposes a GSI keyed on `STATUS#PLACED`. During the sale, writes to the table start throttling. What is the better design?', options: [
        { text: 'A sparse index keyed per warehouse or area (`PACK#<area>`), written only while an order waits, with a shard suffix if one area still takes too many writes', correct: true, why: 'It spreads the index\'s writes over many keys, and orders leave the index once packed.' },
        { text: 'Keep the `STATUS#PLACED` index and switch the table to provisioned capacity', correct: false, why: 'A hot key throttles in both modes; index partitions have the same limits as the table\'s.' },
        { text: 'Scan the table with the filter `status = PLACED` every minute', correct: false, why: 'Each Scan reads, and pays for, the whole table.' },
        { text: 'Keep a list of waiting order IDs in one item', correct: false, why: 'One hot item that grows towards 400 KB, rewritten on every order.' }
      ] },
      { id: 'm07-cp-q16', type: 'short', difficulty: 2, lesson: 'm07-l8', stem: 'A `TransactWriteItems` call writes three items of 2.2 KB each to a table with no secondary indexes. How many write units does it consume?', accept: ['18', 'eighteen', 're:^18(\\.0)?\\s*(write (capacity |request )?units?|wcus?|wrus?)?$'], explain: 'Each item rounds up to 3 KB, which a normal write charges as 3 units; a transactional write costs twice that (prepare and commit), 6 per item and 18 in all, also if the transaction is cancelled ({{lesson:m07-l8}}).' },
      { id: 'm07-cp-q17', type: 'order', difficulty: 2, lesson: 'm07-l8', stem: 'Put the life of one stock change in order, from checkout to the low-stock list.', items: [
        'The checkout transaction commits: the order is written and qty falls from 12 to 11',
        'DynamoDB writes one stream record with the old and new images of the stock item',
        'The Lambda event source mapping polls the shard, and its filter passes the STOCK# MODIFY record',
        'The low-stock consumer sees the old qty at the reorder level of 12 and the new qty below it',
        'A conditional UpdateItem adds GSI2PK and GSI2SK, so the item appears in the sparse GSI2'
      ], explain: 'The stream holds only committed changes, in order for each item, for 24 hours. Filtering at the mapping keeps other item types away from the function, and the conditional update makes a repeated record harmless ({{lesson:m07-l8}}).' },
      { id: 'm07-cp-q18', type: 'single', difficulty: 3, lesson: 'm07-l9', stem: '`kl-orders` becomes a global table (MREC) in ap-south-1 and ap-south-2, and to cut latency the Hyderabad stores\' app writes to ap-south-2. Both Regions decrement the same stock items with conditional updates. What risk does this create?', options: [
        { text: 'Each Region checks the condition against its own copy, and last writer wins replaces one change for the whole item, so stock can be oversold or lose updates; keep stock writes in one Region and fail over deliberately', correct: true, why: 'MREC conditions see only the local replica, and conflicting writes are resolved by timestamp.' },
        { text: 'None: conditions are checked in every Region before a write succeeds', correct: false, why: 'That is MRSC, which is not available in ap-south-2 and does not support transactions or TTL.' },
        { text: 'Writes in ap-south-2 are rejected, because a global table has one writable Region', correct: false, why: 'Every replica accepts reads and writes.' },
        { text: 'Transactions stop working in ap-south-2', correct: false, why: 'They work, but each is atomic only in the Region that ran it.' }
      ] },
      { id: 'm07-cp-q19', type: 'multi', difficulty: 2, lesson: 'm07-l1', stem: 'Which statements about manual RDS DB snapshots are true? Select all that apply.', options: [
        { text: 'They stay until you delete them, also after the DB instance is deleted', correct: true, why: 'Manual snapshots are not subject to the backup retention period and do not expire.' },
        { text: 'Once no running instance\'s storage covers them, they are billed as backup storage per GB-month', correct: true, why: 'Backup storage is free only up to the provisioned storage of your instances in the Region; after the instance is gone, the snapshot is billed.' },
        { text: 'Restoring one creates a new instance that gets the default VPC security group and parameter group unless you name others', correct: true, why: 'A restore copies the data, not those settings, which is why the lab\'s restore names every setting.' },
        { text: 'Restoring a snapshot rolls the source instance back to that moment', correct: false, why: 'A restore always creates a new instance; the source is untouched.' },
        { text: 'You can take one only while automated backups are turned on', correct: false, why: 'Manual snapshots do not depend on automated backups; the instance only has to be available.' }
      ] },
      { id: 'm07-cp-q20', type: 'match', difficulty: 2, lesson: 'm07-l9', stem: 'Match each failure to the protection that recovers from it.', pairs: [
        { left: 'A clean-up script deleted 3,000 orders from kl-orders an hour ago', right: 'DynamoDB point-in-time recovery into a new table, then copy the items back' },
        { left: 'A store owner replaced a product photo with the wrong picture', right: 'S3 versioning: copy the previous version over the current one' },
        { left: 'A leaked administrator key is used to delete old invoices', right: 'S3 Object Lock in compliance mode' },
        { left: 'ap-south-1 is unavailable for hours', right: 'A global table replica in ap-south-2' },
        { left: 'An engine upgrade of kl-reporting goes wrong', right: 'A manual DB snapshot taken before the upgrade' }
      ], explain: 'Each protection covers a different failure: PITR rewinds logical mistakes in DynamoDB, versioning undoes overwrites in S3, compliance-mode Object Lock resists even administrators, a replica in another Region survives a Regional outage, and a snapshot before risky work gives a known point to return to. A replica is not a backup, because it receives the mistakes too ({{lesson:m07-l9}}).' }
    ],
    practical: {
      title: 'Two new access patterns, and a home for the reports',
      brief: `KiranaLoop is adding delivery slots and distributor delivery runs, and the order path must answer two new questions:

1. **Orders for a distributor by delivery date**: distributor \`DS-PUN-0003\` opens its delivery list for 23 December, with the order ID, store, status, total and delivery date of each order. Called by every distributor's app, about 10 times a second at the peak.
2. **Delivery slots for a store by day**: Sharma Kirana Stores (\`ST-PUN-0042\`) sees its slots for 24 December, about 30 times a second at the peak, and booking a slot must never overbook it.

At the same time, the finance team asks for a **reporting feature**: monthly sales by city and by distributor, the top products of each month, GST summaries per store, and "a few new questions every month".

Extend the \`kl-orders\` design so that both new patterns are one Query each, without breaking the six patterns of the lab and without a hot partition. Show the new items and indexes with their keys, write both key conditions, and say what each index projects and what it costs on writes. Then decide where the reporting feature lives, RDS for PostgreSQL or DynamoDB, and defend the choice in about 200 words: the questions, the data volume, freshness, cost, operations, and how the data gets there. Write your answer before you open the model answer. Part A takes about 25 minutes, Part B about 15 and Part C about 15.`,
      steps: [
        `### Part A: the design in the modeller (about 25 minutes)`,
        { type: 'widget', widget: 'ddb-modeller', preset: 'checkpoint-new-patterns', caption: 'The kl-orders design with delivery slots added. The two patterns marked New need a Scan today. Change the slot keys and add an index until both run as a Query, the six lab patterns still need no Scan, and no partition goes over its limit at the festival peak. Note the read units of each new pattern and the write units that your index adds to each order write. The model solution in the widget is the reference; open it only after you have a design of your own.' },
        `### Part B: write the design down (about 15 minutes)

Write it as you would in the P2 README: a table of the new or changed item types (PK, SK, any GSI keys, the other attributes), each new index with its key and projection, and the two key conditions with example values. Then add three sentences: why the new sort keys do not break patterns 2 and 4 of the lab, how a slot booking is kept from overbooking (lesson 7.5 and the lab's oversell test), and what the new index adds to the cost of every order write.

### Part C: RDS or DynamoDB for the reports (about 15 minutes)

Write about 200 words that defend your choice for the finance reports. Cover the questions themselves (are they known? do they join and group?), the volume (about 200,000 orders a day in the festival month), how fresh the numbers must be, what each option costs at that volume, who operates it, and how the data gets from \`kl-orders\` to wherever the reports run. Name the case in which you would choose the other option.`
      ],
      checklist: [
        'Delivery slots live in the store\'s item collection (PK `STORE#<storeId>`, SK `SLOT#<date>#<time>`), so "slots for a store by day" is `begins_with(SK, SLOT#2026-12-24#)`',
        'Checked that the `SLOT#` prefix sorts after `PROFILE` and before `STOCK#`, so the lab\'s order range (pattern 2) and stock list (pattern 4) still read exactly what they did',
        'A slot booking is a conditional write (for example `booked < capacity`), so two stores cannot take the last place in a slot, and a retried booking does not count twice',
        'Distributor deliveries use a new index (for example GSI3 with `GSI3PK = DIST#<distributorId>` and `GSI3SK = DELIVERY#<date>#<orderId>`), queried with `GSI3PK = :d AND begins_with(GSI3SK, :day)`',
        'The new index projects only what the delivery list shows (INCLUDE orderId, storeId, status, totalInr, deliveryDate), and the answer says what it adds to each order write',
        'Considered a sparse GSI3 (keys only until the order is delivered) and the busiest distributor\'s partition at the festival peak',
        'Both new patterns run as a Query in the modeller, and the six lab patterns still need no Scan',
        'The reporting choice names the questions (joins, GROUP BY, new questions every month), the volume, the freshness and the cost of each option',
        'It says how data reaches the reporting store (a DynamoDB Streams consumer or exports to S3) and that reports never run on the order path',
        'It names when the other option would win (a fixed, high-volume question as pre-aggregated items in DynamoDB; Athena or Redshift on S3 exports for years of history)'
      ],
      model: `**Part A and B: the design.**

| Item | PK | SK | GSI keys | Other attributes |
| --- | --- | --- | --- | --- |
| Delivery slot (new) | \`STORE#ST-PUN-0042\` | \`SLOT#2026-12-24#16:00-18:00\` | none | capacity, booked, slotDate, slotTime |
| Order (changed) | \`STORE#ST-PUN-0042\` | \`ORDER#2026-12-23#ORD-2026-000187\` | GSI1 as before; **GSI3PK** \`DIST#DS-PUN-0003\`, **GSI3SK** \`DELIVERY#2026-12-23#ORD-2026-000187\` | distributorId, deliveryDate, as well as the existing attributes |

- **Slots for a store by day:** a Query on the table, \`PK = STORE#ST-PUN-0042 AND begins_with(SK, SLOT#2026-12-24#)\`. The slots join the store's item collection, which the store page already reads. \`SLOT#\` sorts after \`PROFILE\` and before \`STOCK#\` (L comes before T), so pattern 2 (\`ORDER#…\` ranges, and reading backwards from \`PROFILE\`) and pattern 4 (\`begins_with(SK, STOCK#)\`) read exactly what they did. A store has a handful of slots a day, so the collection stays small.
- **Booking a slot** is an \`UpdateItem\` with \`SET booked = booked + :one\` and the condition \`booked < capacity\`: the oversell test of the lab in another form. To make a retry harmless, book inside the order's transaction together with a hold item per order (\`SLOTHOLD#…\` from {{lesson:m07-l8}}), put with \`attribute_not_exists\`.
- **Orders for a distributor by delivery date:** a new index **GSI3** with the keys above, queried with \`GSI3PK = DIST#DS-PUN-0003 AND begins_with(GSI3SK, DELIVERY#2026-12-23#)\`. It projects INCLUDE \`orderId\`, \`storeId\`, \`status\`, \`totalInr\` and \`deliveryDate\`, the delivery list and nothing more. GSI1 cannot serve it: its partition key is the order ID. Overloading GSI1 with distributor keys would mix two collections of very different sizes in one index, so a separate index is clearer.
- **Cost and hot keys:** every order write now also writes GSI3: 1 unit when the order is placed, 1 more for each status change because \`status\` is projected, so about 4 extra write units per order. At 200,000 orders a day for a month that is about 24 million units, {{cost:ddb.ondemand.wru.million * 24}} on demand. With about 400 distributors, even one that receives 2% of all orders gets about 24 new index entries a second at 1,200 new orders a second, far below the 1,000 write units a partition accepts. Making GSI3 sparse (remove its keys when an order is delivered) keeps the index small; the delivery list only needs open orders.

**Part C: the reports belong in RDS for PostgreSQL.** The finance questions are relational and keep changing: sales by city and distributor are joins and \`GROUP BY\`, top products need sorting over aggregates, and "a few new questions every month" means questions nobody can list in advance, which is exactly when lesson 7.7 says single-table design is the wrong choice. In DynamoDB each new report would be a new index, a pre-aggregation job or a Scan that pays to read every order; in PostgreSQL it is a new \`SELECT\`. The volume is modest for a relational database: about 6 million order rows a month, a few GB a year, on a small Graviton instance with an index on \`(order_date, store_id)\`. Freshness of minutes is enough, so a DynamoDB Streams consumer (or a nightly export to S3) feeds \`kl-reporting\`, as \`rds-copy-day\` did in the lab, and reports never touch the order path. A db.t4g.micro costs {{cost:rds.pg.t4g.micro.hour * 730}} a month plus storage; production would size up and keep 7 days of automated backups, with a restore tested the way the lab tested it. Single-AZ is acceptable, because the data can be rebuilt from \`kl-orders\` and an hour of report downtime harms nobody. **The other option wins** when a report is a fixed, high-volume question, such as "today's total for this store" on the store app: keep that as a counter item in DynamoDB, updated in the order transaction. Years of history and data-science questions go to S3 exports with Athena or Redshift (the Data Engineering course), not to either operational database.`
    }
  }
});
