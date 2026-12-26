/* Lesson 7.9: protecting DynamoDB data (point-in-time recovery, on-demand backups, AWS Backup, export to and import
   from S3, deletion protection), global tables with MREC and MRSC, DAX awareness, and a decision table for choosing a
   database, with the pointer to the Data Engineering course for analytics. Task m07c. */
COURSE.addLessons('m07', [{
  id: 'm07-l9',
  num: '7.9',
  title: 'Backups, global tables and choosing a database',
  minutes: 60,
  label: 'Core',
  prereqs: ['m07-l1', 'm07-l2', 'm07-l4', 'm07-l8'],
  exam: ['1.3', '2.2', '3.3', '4.3'],
  simple: `DynamoDB can keep a continuous backup of a table for up to 35 days, so you can rebuild it as it was at any second; it can also take full backups that you keep as long as you like, and copy a table to S3 for analysis. A global table keeps a full copy in another Region that the application can read and write. Choosing a database starts from the data and the questions you will ask it, which is why KiranaLoop ends up with more than one.`,
  analogy: {
    text: `A wholesaler's accounts clerk photocopies every page of the ledger the moment it is written and keeps the copies for five weeks (point-in-time recovery); at year end the whole ledger is bound and locked in a cupboard (an on-demand backup). A branch office in Hyderabad keeps its own copy of the ledger and posts entries too, and the two offices send each other every entry by courier (a global table). Choosing a database is choosing the right register: a ledger for money, an address book for lookups, a route map for connections.`,
    limit: `Two branch clerks who post to the same account at the same moment would compare notes; DynamoDB's default replication keeps only the later entry, and the earlier one is silently lost.`
  },
  how: [
    `### Four ways to protect a table
DynamoDB never needs a maintenance window for backups: none of the options below uses the table's read or write capacity or slows it down.`,
    { type: 'table', caption: 'Protecting kl-orders (ap-south-1 prices)', head: ['Option', 'What you get', 'Restore', 'Price'], rows: [
      ['{{term:point-in-time recovery}} (PITR)', 'Continuous backup with per-second recovery points for a recovery period of 1 to 35 days (default 35); the latest restorable time is typically five minutes ago', 'To a new table, as of any second in the window, in this Region or another', '{{price:ddb.pitr.gbmonth}} of table and local secondary index data, whatever the period'],
      ['On-demand backup', 'A full copy at one moment, available within minutes, kept until you delete it', 'To a new table, in this Region or another', 'Storage {{price:ddb.backup.gbmonth}}; any restore {{price:ddb.restore.gb}}'],
      ['{{term:AWS Backup}}', 'Scheduled backups with retention rules, copies to other Regions and accounts, incremental backups and Vault Lock against deletion', 'From the vault, to a new table', 'AWS Backup storage and copy prices'],
      ['Export to S3', 'A full or incremental copy (windows of 15 minutes to 24 hours) from the PITR window into a bucket, in DynamoDB JSON or Amazon Ion; since October 2026 it can be filtered', 'Import from S3 creates a new table without using write capacity ({{price:ddb.import.gb}})', '{{price:ddb.export.gb}}, plus S3 storage and requests']
    ] },
    `PITR is the everyday safety net: a bug or a bad script is caught hours later, not weeks. If you turn PITR off and on again, the window starts again from that moment, and shortening the period does not lower the price. Deleting a table that has PITR leaves a system backup (named \`kl-orders$DeletedTableBackup\`) for 35 days at no charge. On-demand backups and AWS Backup cover what PITR cannot: retention beyond 35 days, copies in ap-south-2 for disaster recovery and, with AWS Backup Vault Lock or a copy in another account, backups that a compromised account cannot delete. **Deletion protection** (\`--deletion-protection-enabled\`) makes \`DeleteTable\` fail until someone turns it off, which stops the most expensive typo.

### What a restore gives you
Every restore creates a **new table**; you can never restore over the old one. By default it brings back the items, the global and local secondary indexes, the billing mode and the capacity; you can drop indexes to restore faster. It does **not** bring back auto scaling policies, IAM policies, CloudWatch alarms, tags, the stream, TTL, deletion protection or PITR, so those belong in infrastructure code that you re-apply. Then choose between two recoveries:

- **Cut over:** point the application at the restored table. Simple, but every write made after the restore time is missing from it.
- **Copy back:** keep the live table and copy only the damaged or deleted items from the restored table, with \`attribute_not_exists\` so newer writes win. More work, no data lost; the first worked example does this.

Restore time grows with the table's size and number of partitions, and it is the largest part of the RTO for a DynamoDB recovery, so measure it in a drill instead of guessing.

### Global tables
A {{term:global table}} has replicas in two or more Regions: same table name, same keys, a full copy of the items in each, and every replica accepts reads and writes. Version 2019.11.21 is current (version 2017.11.29 is legacy), and the availability SLA rises from 99.99% to 99.999%. You choose the consistency mode when you create it and cannot change it in place.

| | Multi-Region eventual consistency (MREC), the default | {{term:multi-Region strong consistency}} (MRSC) |
| --- | --- | --- |
| Replication | Asynchronous, typically within a second | Each write reaches at least one other Region before it succeeds |
| Conflicts | Last writer wins for the whole item | A competing write fails with \`ReplicatedWriteConflictException\`; retry it |
| Strongly consistent reads | See only the local Region | See the latest write from any Region (reads are eventually consistent unless you ask) |
| RPO after losing a Region | The replication delay, usually about a second | Zero for acknowledged writes |
| Regions | Any Region with DynamoDB | Exactly three of 15 Regions (three replicas, or two and a witness): ap-south-1 is one, ap-south-2 is not |
| Not supported | Nothing: every feature works | TTL, local secondary indexes, transactions |

In MREC a transaction is atomic only in the Region that ran it: another Region can briefly see some of its changes. Each replica bills every write again as **replicated write units** ({{price:ddb.global.rwru.million}} per million on demand) and stores its own copy; adding a replica to a table that already holds data is billed as a restore in the new Region. Capacity mode, write capacity, GSIs and warm throughput stay the same on every replica, while PITR, deletion protection and tags must be set in each Region.

KiranaLoop uses **MREC with a replica in ap-south-2** for disaster recovery (Module 13). MRSC is ruled out twice: Hyderabad is not an MRSC Region, and kl-orders depends on transactions and TTL. To avoid last-writer-wins surprises, all writes go to Mumbai while it is healthy; Hyderabad takes writes only after a failover decision.`,
    { type: 'diagram', id: 'm07-l9-d1', title: 'kl-orders across two Regions, and its backups', desc: 'Store apps send every request to the order API in ap-south-1 (Mumbai), which reads and writes the kl-orders replica there. That replica has point-in-time recovery for 35 days and deletion protection, and AWS Backup takes a daily backup into a vault in Mumbai and copies it to a vault in ap-south-2 (Hyderabad). The Mumbai replica and the Hyderabad replica of the global table replicate in both directions with multi-Region eventual consistency, typically within a second, and the last writer wins if both change an item. The order API is deployed in Hyderabad but switched off; after a failover decision it reads and writes the Hyderabad replica.', w: 4, h: 3,
      groups: [
        { label: 'ap-south-1 (Mumbai)', from: [0, 0], to: [1, 1], kind: 'region' },
        { label: 'ap-south-2 (Hyderabad)', from: [2, 0], to: [3, 1], kind: 'region' }
      ],
      nodes: [
        { id: 'api1', label: 'Order API', sub: 'active', icon: 'function', at: [0, 0] },
        { id: 't1', label: 'kl-orders replica', sub: 'PITR, deletion protection', icon: 'table', at: [1, 0], tone: 'accent' },
        { id: 'v1', label: 'AWS Backup vault', sub: 'daily backup', icon: 'backup', at: [1, 1] },
        { id: 't2', label: 'kl-orders replica', sub: 'its own PITR', icon: 'table', at: [2, 0] },
        { id: 'v2', label: 'Vault copy', sub: 'for disaster recovery', icon: 'backup', at: [2, 1] },
        { id: 'api2', label: 'Order API', sub: 'switched off', icon: 'function', at: [3, 0], tone: 'muted' },
        { id: 'apps', label: 'Store apps', sub: 'every request goes to Mumbai', icon: 'users', at: [0, 2] }
      ],
      edges: [
        { from: 'apps', to: 'api1', label: 'HTTPS' },
        { from: 'api1', to: 't1', label: 'reads, writes' },
        { from: 't1', to: 't2', label: 'MREC, about 1 s', dir: '<->' },
        { from: 't1', to: 'v1', label: 'backup', style: 'dashed' },
        { from: 'v1', to: 'v2', label: 'copy', style: 'dashed' },
        { from: 'api2', to: 't2', label: 'after failover', style: 'dotted' }
      ] },
    `### DynamoDB Accelerator (DAX), for awareness
{{term:DAX}} is a write-through cache that speaks the DynamoDB API from inside your VPC: you swap the SDK client for the DAX client and eventually consistent reads come back in microseconds instead of milliseconds. It keeps an item cache for \`GetItem\` and \`BatchGetItem\` (with a TTL of 5 minutes by default) and a query cache for \`Query\` and \`Scan\`. Strongly consistent and transactional reads pass straight through to DynamoDB, uncached, and writes made without DAX (another client, or replication from another Region) leave stale entries until they expire. You pay per node-hour. Choose DAX for read-heavy, eventually consistent workloads that need microseconds; KiranaLoop does not, and it already has ElastiCache for the catalogue ({{lesson:m07-l4}}).

### Choosing a database
AWS offers a database for each shape of data, and most real systems use two or three. Decide in this order: the **shape** of the data and the **questions** you will ask it, then the consistency and scale it needs, then what the team can operate, and only then the price. Analytics (scanning months of orders to find trends) is not a job for any of these operational databases: export to S3 and query with Athena, or load Redshift, as the Data Engineering course teaches.`,
    { type: 'table', caption: 'The short decision table (the db-select cheat sheet has the full one with exam keywords)', head: ['Data and questions', 'Service', 'KiranaLoop'], rows: [
      ['Relational: joins, constraints, questions you cannot list in advance', '{{term:Amazon RDS}} for PostgreSQL; {{term:Amazon Aurora}} for faster failover, 15 replicas or Global Database; Aurora DSQL for active-active SQL across Regions', 'Monthly reports and distributor invoices in RDS for PostgreSQL `kl-reporting` ({{lesson:m07-l1}})'],
      ['Key-value and item collections with known access patterns, at any scale', '{{term:Amazon DynamoDB}}', '`kl-orders`: stores, orders, stock, idempotency keys, slot holds'],
      ['In-memory: microsecond reads, counters, sessions', '{{term:Amazon ElastiCache}} (Valkey); Amazon MemoryDB when the data must survive a restart', 'The product cache `kl-catalogue-cache` ({{lesson:m07-l4}})'],
      ['Documents: JSON queried on many fields, MongoDB applications', 'Amazon DocumentDB (with MongoDB compatibility)', 'Not needed today'],
      ['Graphs: relationships many hops deep', 'Amazon Neptune', 'Later: "stores like this one also buy" recommendations'],
      ['Time series: measurements by time', 'Amazon Timestream for InfluxDB', 'Later: temperature readings from dairy delivery vans'],
      ['Search: full text, fuzzy and faceted', 'Amazon OpenSearch Service', 'Product search that finds "aata" for "atta"'],
      ['Analytics over months of data', 'Not an operational database: Athena on S3 exports, Amazon Redshift', 'The Data Engineering course']
    ] }
  ],
  examples: [
    {
      title: 'Recover from a bad clean-up script with point-in-time recovery',
      intro: `Real output from AWS Emulator. The table gets PITR with a 7-day window, deletion protection, a stream and TTL. Then a clean-up script with a wrong filter deletes every order of Sharma Kirana Stores, and a new order arrives a moment later. Predict before you run it: does the restore bring back the new order \`ORD-2026-000190\`, and which settings does the restored table lack?`,
      tabs: [
        { label: 'orders.json', lang: 'json', file: 'orders.json', code: `{
  "kl-orders": [
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "ORDER#2026-12-21#ORD-2026-000151" },
        "GSI1PK": { "S": "ORDER#ORD-2026-000151" }, "GSI1SK": { "S": "ORDER" }, "status": { "S": "DELIVERED" }, "totalInr": { "N": "3120" } } } },
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "ORDER#2026-12-22#ORD-2026-000163" },
        "GSI1PK": { "S": "ORDER#ORD-2026-000163" }, "GSI1SK": { "S": "ORDER" }, "status": { "S": "DELIVERED" }, "totalInr": { "N": "1475" } } } },
    { "PutRequest": { "Item": { "PK": { "S": "STORE#ST-PUN-0042" }, "SK": { "S": "ORDER#2026-12-23#ORD-2026-000187" },
        "GSI1PK": { "S": "ORDER#ORD-2026-000187" }, "GSI1SK": { "S": "ORDER" }, "status": { "S": "PLACED" }, "totalInr": { "N": "2195" } } } }
  ]
}` },
        { label: 'Restore (AWS CLI)', lang: 'bash', code: `# kl-orders with deletion protection, a stream and GSI1; then PITR with a 7-day window (the default is 35)
aws dynamodb create-table --table-name kl-orders \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
    AttributeName=GSI1PK,AttributeType=S AttributeName=GSI1SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE \\
  --global-secondary-indexes '[{"IndexName":"GSI1","KeySchema":[{"AttributeName":"GSI1PK","KeyType":"HASH"},{"AttributeName":"GSI1SK","KeyType":"RANGE"}],"Projection":{"ProjectionType":"ALL"}}]' \\
  --billing-mode PAY_PER_REQUEST --deletion-protection-enabled \\
  --stream-specification StreamEnabled=true,StreamViewType=NEW_AND_OLD_IMAGES \\
  --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-orders
aws dynamodb update-continuous-backups --table-name kl-orders \\
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true,RecoveryPeriodInDays=7 \\
  --query 'ContinuousBackupsDescription.PointInTimeRecoveryDescription.[PointInTimeRecoveryStatus,RecoveryPeriodInDays]' --output text
aws dynamodb update-time-to-live --table-name kl-orders \\
  --time-to-live-specification Enabled=true,AttributeName=expiresAt --query TimeToLiveSpecification.Enabled
aws dynamodb batch-write-item --request-items file://orders.json --query UnprocessedItems

# Note a moment when the data was still right
sleep 2; GOOD=$(date -u +%Y-%m-%dT%H:%M:%SZ); sleep 2

# A clean-up script with a wrong filter deletes every order of ST-PUN-0042, then a new order arrives
for sk in $(aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
    --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --query 'Items[].SK.S' --output text); do
  aws dynamodb delete-item --table-name kl-orders --key "{\\"PK\\":{\\"S\\":\\"STORE#ST-PUN-0042\\"},\\"SK\\":{\\"S\\":\\"$sk\\"}}"
done
aws dynamodb put-item --table-name kl-orders --item '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-23#ORD-2026-000190"},"GSI1PK":{"S":"ORDER#ORD-2026-000190"},"GSI1SK":{"S":"ORDER"},"status":{"S":"PLACED"},"totalInr":{"N":"860"}}'
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --query 'Items[].SK.S' --output text

# A restore always creates a new table
aws dynamodb restore-table-to-point-in-time --source-table-name kl-orders \\
  --target-table-name kl-orders-restored --restore-date-time "$GOOD" \\
  --query 'TableDescription.[TableStatus,RestoreSummary.RestoreInProgress]' --output text
aws dynamodb wait table-exists --table-name kl-orders-restored
aws dynamodb query --table-name kl-orders-restored --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --query 'Items[].SK.S' --output text

# Settings a restore does not bring back
aws dynamodb describe-table --table-name kl-orders-restored \\
  --query 'Table.{GSIs:GlobalSecondaryIndexes[].IndexName,Stream:StreamSpecification,DeletionProtection:DeletionProtectionEnabled}'
aws dynamodb describe-time-to-live --table-name kl-orders-restored --query TimeToLiveDescription.TimeToLiveStatus --output text
aws dynamodb describe-continuous-backups --table-name kl-orders-restored \\
  --query ContinuousBackupsDescription.PointInTimeRecoveryDescription.PointInTimeRecoveryStatus --output text`, run: { id: 'm07-l9-pitr', env: 'emulator', transcript: true, timeout: 300 } },
        { label: 'Copy back (Python)', lang: 'python', code: `"""Copy back the orders a bad script deleted, from the restored table into the live kl-orders table."""
import boto3
from boto3.dynamodb.conditions import Key

ddb = boto3.resource("dynamodb")          # uses AWS_ENDPOINT_URL when it is set (AWS Emulator)
live, restored = ddb.Table("kl-orders"), ddb.Table("kl-orders-restored")
PK = "STORE#ST-PUN-0042"


def orders(table):
    """Every order item of the store, page by page."""
    found, args = [], {"KeyConditionExpression": Key("PK").eq(PK) & Key("SK").begins_with("ORDER#")}
    while True:
        page = table.query(**args)
        found += page["Items"]
        if "LastEvaluatedKey" not in page:
            return found
        args["ExclusiveStartKey"] = page["LastEvaluatedKey"]


still_there = {item["SK"] for item in orders(live)}
copied = kept = 0
for item in orders(restored):
    if item["SK"] in still_there:
        kept += 1                          # the live item is newer than the backup: keep it
        continue
    try:
        live.put_item(Item=item, ConditionExpression="attribute_not_exists(PK)")
        copied += 1
        print(f"copied back {item['SK']} ({item['status']}, ₹{item['totalInr']})")
    except ddb.meta.client.exceptions.ConditionalCheckFailedException:
        kept += 1                          # written again since the check: never overwrite newer data
print(f"{copied} copied back, {kept} kept as they are; {PK} now has {len(orders(live))} orders")
restored.delete()
print("kl-orders-restored deleted: a restored table is billed like any other")`, run: { id: 'm07-l9-copyback', env: 'python', emulator: true } }
      ],
      after: `What to notice:

- After the script ran, the store had one order left, \`ORD-2026-000190\`, which arrived after the damage. The restore, as of a second before the script, brought back the three deleted orders but **not** \`ORD-2026-000190\`: a cut-over to \`kl-orders-restored\` would have lost it.
- The restored table kept GSI1 and the billing mode, but its stream is gone (\`null\`), deletion protection is off, and TTL and PITR are \`DISABLED\`. On AWS the same list also includes auto scaling, IAM policies, alarms and tags.
- The Python copy-back wrote only the missing items, each with \`attribute_not_exists(PK)\` so it can never overwrite a newer write, and then deleted the restored table, which would otherwise be billed for storage like any other table.
- On AWS the restore takes minutes to hours, depending on the table's size, the latest restorable time is about five minutes in the past, and the restore is billed at {{price:ddb.restore.gb}}. AWS Emulator restores in seconds.`
    },
    {
      title: 'An on-demand backup, an export for analytics and a replica in Hyderabad',
      intro: `Real output from AWS Emulator, continuing on the repaired table. Predict two things: does the export use read capacity, and what does DynamoDB answer when you ask for strong consistency with only one other Region?`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# A full on-demand backup before the sale: no capacity used, kept until you delete it
aws dynamodb create-backup --table-name kl-orders --backup-name kl-orders-before-diwali \\
  --query 'BackupDetails.[BackupName,BackupStatus,BackupType]' --output text

# Export to S3 for analytics: it needs PITR and reads no capacity
BUCKET=kl-ddb-exports-\${KL_SUFFIX:-demo}
aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint=ap-south-1 \\
  --query Location --output text
TABLE_ARN=$(aws dynamodb describe-table --table-name kl-orders --query Table.TableArn --output text)
EXPORT_ARN=$(aws dynamodb export-table-to-point-in-time --table-arn "$TABLE_ARN" --s3-bucket "$BUCKET" \\
  --s3-prefix kl-orders/ --export-format DYNAMODB_JSON --query ExportDescription.ExportArn --output text)
until [ "$(aws dynamodb describe-export --export-arn "$EXPORT_ARN" --query ExportDescription.ExportStatus --output text)" = COMPLETED ]; do sleep 10; done
aws dynamodb describe-export --export-arn "$EXPORT_ARN" \\
  --query 'ExportDescription.[ExportStatus,ExportType,ExportFormat,ItemCount]' --output text
aws s3api list-objects-v2 --bucket "$BUCKET" --query 'Contents[].[Size,Key]' --output text
KEY=$(aws s3api list-objects-v2 --bucket "$BUCKET" --query "Contents[?ends_with(Key, 'json.gz')].Key | [0]" --output text)
aws s3 cp "s3://$BUCKET/$KEY" - | gunzip | head -n 2

# Deletion protection stops the most expensive typo
aws dynamodb delete-table --table-name kl-orders

# A replica in Hyderabad makes kl-orders a global table (MREC, the default mode)
aws dynamodb update-table --table-name kl-orders --replica-updates '[{"Create":{"RegionName":"ap-south-2"}}]' \\
  --query 'TableDescription.Replicas[].[RegionName,ReplicaStatus]' --output text
aws dynamodb wait table-exists --table-name kl-orders

# MRSC needs exactly three Regions, so one replica is refused
aws dynamodb create-table --table-name kl-mrsc-demo --attribute-definitions AttributeName=PK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH --billing-mode PAY_PER_REQUEST --query TableDescription.TableStatus --output text
aws dynamodb wait table-exists --table-name kl-mrsc-demo
aws dynamodb update-table --table-name kl-mrsc-demo --multi-region-consistency STRONG \\
  --replica-updates '[{"Create":{"RegionName":"ap-southeast-1"}}]'
aws dynamodb delete-table --table-name kl-mrsc-demo --query TableDescription.TableStatus --output text

aws dynamodb describe-table --table-name kl-orders \\
  --query 'Table.{Version:GlobalTableVersion,Replicas:Replicas[].[RegionName,ReplicaStatus],Consistency:MultiRegionConsistency,DeletionProtection:DeletionProtectionEnabled}'`, run: { id: 'm07-l9-backup-global', env: 'emulator', transcript: true, timeout: 300, normalize: [['\\d{14}-[0-9a-f]{8}', '<export-id>']] } }
      ],
      after: `What to notice:

- The backup was accepted at once (\`CREATING\`, type \`USER\`); on AWS it becomes \`AVAILABLE\` within minutes and is billed at {{price:ddb.backup.gbmonth}} until you delete it. AWS Backup creates the same kind of backup on a schedule, with type \`AWS_BACKUP\`.
- The export wrote a manifest and gzipped data files under \`AWSDynamoDB/<export id>/\`, one item per line in DynamoDB JSON: the format Athena and AWS Glue read. It used none of the table's capacity; you pay {{price:ddb.export.gb}} for the data exported. Exports have no completion-time guarantee, so poll their status as the \`until\` loop does.
- \`delete-table\` failed because of deletion protection. Turning it off is a separate, deliberate \`update-table --no-deletion-protection-enabled\`.
- The replica in ap-south-2 became \`ACTIVE\` and the table now reports global table version 2019.11.21 with no \`MultiRegionConsistency\` setting, which means MREC. AWS Emulator serves only ap-south-1, so this output cannot show items arriving in Hyderabad; on AWS you would watch the \`ReplicationLatency\` metric.
- The MRSC request with one replica was refused: it needs exactly three Regions. On AWS it would also be refused for ap-south-2, which is not an MRSC Region, or for a table with TTL; AWS Emulator checks only the replica count, so do not treat its acceptance of other settings as proof.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `A store owner reports at 19:10 IST on 23 December 2026 that his order history is empty; the logs show a script ran at 18:30 IST. Write the AWS CLI command that restores \`kl-orders\` into a new table \`kl-orders-restored\` as it was at **18:29 IST** that day.`, accept: [
      're:^aws dynamodb restore-table-to-point-in-time (?=.*--source-table-name kl-orders(\\s|$))(?=.*--target-table-name kl-orders-restored(\\s|$))(?=.*--restore-date-time (2026-12-23T18:29(:00)?(\\+05:?30)|2026-12-23T12:59(:00)?(Z|\\+00:?00))(\\s|$)).*$'
    ], model: 'aws dynamodb restore-table-to-point-in-time --source-table-name kl-orders --target-table-name kl-orders-restored --restore-date-time 2026-12-23T18:29:00+05:30', explain: `The restore always goes to a new table name. \`--restore-date-time\` takes an ISO 8601 time: 18:29 IST is \`2026-12-23T18:29:00+05:30\`, the same moment as \`2026-12-23T12:59:00Z\`. With \`--use-latest-restorable-time\` instead you would restore the damage too. Next, re-apply the settings a restore drops (stream, TTL, PITR, deletion protection, alarms, tags) and copy the missing items back.` },
    { type: 'widget', widget: 'dr-planner', preset: 'kl-default', prompt: `Open the KiranaLoop preset: Mumbai primary, Hyderabad recovery, with S3 replication and a DynamoDB global table. Which data store sets the RPO, and what does the planner estimate for DynamoDB? Then replace the global table with an AWS Backup cross-Region copy every 24 hours and compare RPO, RTO and standby cost.`, model: `With the global table, **S3 Cross-Region Replication without RTC sets the RPO** (up to about three hours for large objects); the DynamoDB global table (MREC) is estimated at about a second, at most a minute, because each change reaches ap-south-2 typically within a second and nothing needs promoting. With a daily AWS Backup copy instead, DynamoDB's RPO becomes up to a day plus the copy time (about 26 hours), and the RTO gains a restore step of roughly half an hour to several hours (an estimate; measure it in a drill). The standby cost falls from replicated writes and a second copy of the table to backup storage and copy traffic. For kl-orders, orders written in the last day are business-critical, so KiranaLoop keeps the global table and uses backups for long retention and protection against bad writes, which replication would copy to Hyderabad within a second.` },
    { type: 'open', prompt: `KiranaLoop plans four features. Choose a data store for each and give one reason and one risk: (1) product search across 12,000 products that tolerates spelling variants such as "aata" and "atta"; (2) a monthly GST report per distributor that finance changes every quarter; (3) a counter that limits each store to 20 checkout attempts a minute; (4) a list of stores that bought the same products as a given store in the last month, for recommendations.`, checklist: [
      'Search: OpenSearch Service, fed from the DynamoDB stream or a zero-ETL integration; risk: a second copy to keep in step, and the cost of a running domain',
      'GST report: relational (RDS for PostgreSQL or Aurora) or analytics on S3 exports; reason: ad hoc SQL and joins that change; risk: keeping it in step with kl-orders',
      'Rate limit: ElastiCache (Valkey) with an expiring counter, or a DynamoDB item with TTL and a conditional increment; reason: fast atomic increments; risk: losing counters on a cache failure is acceptable here',
      'Recommendations: Neptune (graph) if traversals grow several hops, or a nightly batch job over S3 exports; risk: a new service to operate for one feature',
      'Says that kl-orders stays the system of record and the others are fed from it'
    ], model: `1. **OpenSearch Service** for search: full-text analysis, fuzzy matching and synonyms handle "aata" and "atta", and the stream (or the DynamoDB zero-ETL integration with OpenSearch Service) keeps the index current. Risk: a domain runs and bills every hour, and the index is a copy that can lag.
2. **RDS for PostgreSQL** (already running for reports, lesson 7.1) or **Athena on the S3 export**: finance's questions change every quarter, which needs SQL and joins, not pre-planned DynamoDB keys. Risk: the copy is only as fresh as its last load.
3. **ElastiCache (Valkey)**: an \`INCR\` with a one-minute expiry per store is atomic and takes microseconds. Losing the counters in a failure only relaxes the limit briefly, so a cache is enough; a DynamoDB item with a conditional increment would also work at higher cost per check.
4. Start with a **nightly batch job over the S3 export** (stores that share products); move to **Neptune** only if the questions become graph traversals several hops deep. Risk: a new database for one feature is operational load a small team should avoid.

\`kl-orders\` stays the system of record; every other store is fed from it and can be rebuilt.` }
  ],
  mistakes: [
    { mistake: `Expecting a PITR restore to roll the live table back in place.`, fix: `Every restore creates a new table. Decide in the runbook whether you cut over to it (losing later writes) or copy back only the damaged items, and practise it before you need it.` },
    { mistake: `Cutting over to a restored table and finding no stream, TTL, auto scaling, alarms or deletion protection.`, fix: `Restores bring back data, indexes and capacity, not those settings. Keep them in infrastructure code (Module 11) and re-apply it to the restored table before traffic arrives.` },
    { mistake: `Treating the global table replica as the backup.`, fix: `Replication copies a bad write or a mass delete to every Region within about a second. Keep PITR in each Region and AWS Backup copies for anything replication would spread.` },
    { mistake: `Letting both Regions of an MREC global table update the same stock item.`, fix: `Last writer wins for the whole item, so one Region's change disappears without an error. Route writes for an item to one Region, or use MRSC where its Regions and features fit.` },
    { mistake: `Exporting a table for analysis with a parallel Scan from a script.`, fix: `A Scan consumes read capacity and competes with the application. Export to S3 reads no capacity and produces files Athena and AWS Glue can query; incremental exports keep them current.` }
  ],
  production: `### KiranaLoop's protection plan
- **PITR** on \`kl-orders\` in both Regions with the full 35 days: the price does not depend on the period. For a 20 GB table that is {{cost:ddb.pitr.gbmonth * 20}} a month in each Region.
- **AWS Backup**: a daily backup kept 90 days and a monthly one kept a year, copied to a vault in ap-south-2 with Vault Lock, so neither a script nor a stolen credential can delete every copy. AWS Backup stores the daily backups incrementally, so they add only the changed data. Twelve monthly full copies of a 20 GB table hold 240 GB, about {{cost:ddb.backup.gbmonth * 240}} a month at the DynamoDB backup price (AWS Backup publishes its own prices).
- **Deletion protection** on every production table, and IAM that denies \`dynamodb:DeleteTable\` and \`dynamodb:DeleteBackup\` to everyone but a break-glass role.
- A **restore drill** each quarter: restore to a new table, time it, apply the infrastructure code, copy back a sample, delete the restored table. The measured time is the RTO for "bad data", which a replica does not cover.

### Global tables in operation
Watch \`ReplicationLatency\` and alarm when it grows: during a Regional problem it is the data you would lose. Budget the replicated writes: in the festival month's 97.96 million write units, the Hyderabad replica bills each write again, about {{cost:ddb.global.rwru.million * 97.96}} at the Mumbai rate (ap-south-2 has its own price list), plus its storage. Capacity mode and write settings are synchronised across replicas, but quotas are per Region: raise ap-south-2's table and account limits to match Mumbai's before adding the replica, or the replica can fail to create or fall behind.

### Security
Backups and exports contain every order: encrypt the export bucket with SSE-KMS, block public access, and limit \`s3:GetObject\` on it to the analytics role. AWS Backup vaults can use a customer managed key in each Region.`,
  deeper: `### Undoing bad writes without a full restore
When a bug overwrote some items an hour ago, an incremental export of the PITR window from just before the bug until now gives the old and new image of every changed item in S3. A script can then put back the old images of only the items the bug touched, which is faster than restoring a large table and leaves every other write alone. Filtered exports (October 2026) can limit the export to one partition key, such as a single store.

### MRSC under the hood
MRSC keeps a transaction log replicated synchronously across the three participating Regions. A witness Region stores the log, encrypted with keys it never receives, but holds no table, so it costs nothing in replicated writes or storage and cannot serve reads. A replica that loses contact with every other Region serves only eventually consistent reads; when it comes back, writes and strongly consistent reads fail with a retryable error until it has caught up.

### Global table details worth knowing
You cannot delete a table that was the source for a new replica until 24 hours later. Disabling an AWS Region that holds a replica turns that replica into a single-Region table 20 hours later. Since 2026, global tables can also span AWS accounts, and an MREC replica can be disassociated, keeping its data as an ordinary table.

### DAX and global tables
Each DAX cluster caches one Region's replica. Writes replicated from another Region bypass DAX, so a cached item can stay stale for up to its TTL. Keep the item TTL short, or do not use DAX for data that changes in more than one Region.

### Zero-ETL for analytics
DynamoDB zero-ETL integrations keep a copy of a table in Amazon Redshift or Amazon OpenSearch Service without a pipeline you build or run; they start from a PITR export and then follow the changes. The Data Engineering course covers them; for this course, remember that analytics belongs on a copy, never on the production table.`,
  interview: {
    answer: `For KiranaLoop's orders table I protect against three different failures. Bad data, like a buggy script, is covered by point-in-time recovery: per-second restores for up to 35 days, always into a new table, so I either cut over or copy back the damaged items. Losing backups or needing long retention is covered by AWS Backup with copies in Hyderabad and Vault Lock. Losing Mumbai is covered by a global table replica in ap-south-2 with eventual consistency: about a second of RPO, no promotion step. MRSC would give zero RPO, but it needs three of 15 supported Regions, Hyderabad is not one, and it drops TTL and transactions. Choosing the database itself starts from access patterns: DynamoDB for orders, PostgreSQL for reports.`,
    followups: [
      { q: 'Why is a global table not a backup?', a: 'It copies every change, including deletes and bad writes, to the other Region within about a second. A backup must let you go back to a moment before the mistake, which is what PITR and AWS Backup provide.' },
      { q: 'When would you use DAX instead of ElastiCache?', a: 'When the data already lives in DynamoDB, reads are eventually consistent and repeated, and I want microsecond latency without writing cache-aside code: DAX speaks the DynamoDB API. ElastiCache fits when the cached data comes from several sources or I need data structures such as counters and sorted sets.' }
    ]
  },
  recall: {
    line: 'PITR: per second, 1–35 days (default 35), same price for any period, restores to a new table, re-apply stream, TTL, PITR, alarms, tags, scaling, deletion protection · on-demand backups: full, kept until deleted; AWS Backup: schedules, retention, cross-Region copies, Vault Lock · export to S3: needs PITR, no capacity, full or incremental · global tables 2019.11.21: MREC (about 1 s, last writer wins) or MRSC (3 Regions, RPO 0, no TTL, LSIs or transactions; not ap-south-2) · DAX: eventually consistent reads in microseconds · analytics goes on a copy.',
    cards: [
      { front: 'What does a DynamoDB restore not bring back?', back: 'Auto scaling policies, IAM policies, CloudWatch alarms, tags, the stream, TTL, deletion protection and PITR. It does restore the items, secondary indexes, billing mode and capacity, always into a new table.' },
      { front: 'MREC or MRSC: what are the differences?', back: 'MREC: asynchronous (about a second), last writer wins, any Regions, all features. MRSC: a write reaches another Region before it succeeds, RPO zero, strongly consistent reads anywhere, exactly three of 15 Regions, no TTL, LSIs or transactions, higher latency.' },
      { front: 'Why can KiranaLoop not use MRSC between Mumbai and Hyderabad?', back: 'ap-south-2 is not one of the 15 MRSC Regions, MRSC needs three Regions, and kl-orders uses transactions and TTL, which MRSC does not support.' }
    ]
  },
  quick: [
    { id: 'm07-l9-q1', type: 'single', stem: 'A deployment at 14:05 corrupted thousands of items in a DynamoDB table that has PITR enabled. The team must recover the data as it was at 14:00 with the least effort. What should they do?', options: [
      { text: 'Restore the table to a point in time of 14:00 into a new table, then cut over or copy the damaged items back', correct: true, why: 'PITR restores to any second in the recovery window, always into a new table.' },
      { text: 'Restore the table to 14:00 in place, overwriting the corrupted items', correct: false, why: 'DynamoDB never restores over an existing table.' },
      { text: 'Fail over to the global table replica in the other Region', correct: false, why: 'The replica received the corrupted writes within about a second.' },
      { text: 'Create an on-demand backup now and restore it', correct: false, why: 'A backup taken now contains the corruption.' }
    ] },
    { id: 'm07-l9-q2', type: 'multi', stem: 'Which statements about DynamoDB global tables with multi-Region eventual consistency (MREC) are true? (Choose two.)', options: [
      { text: 'If two Regions update the same item at about the same time, the write with the latest timestamp wins for the whole item', correct: true, why: 'MREC resolves conflicts with last writer wins; the other write is lost.' },
      { text: 'Every replica accepts reads and writes', correct: true, why: 'Global tables are multi-active; nothing needs promoting after a failure.' },
      { text: 'A transaction is applied atomically in all Regions at once', correct: false, why: 'It is atomic only in the Region that ran it; other Regions can briefly see part of it.' },
      { text: 'A strongly consistent read in one Region always returns writes made in another Region', correct: false, why: 'In MREC it sees only the local replica; MRSC gives that guarantee.' }
    ] },
    { id: 'm07-l9-q3', type: 'match', stem: 'Match each KiranaLoop need to the AWS database service that fits it best.', pairs: [
      { left: 'Product search that tolerates spelling variants', right: 'Amazon OpenSearch Service' },
      { left: 'Orders by store and date at festival-sale scale', right: 'Amazon DynamoDB' },
      { left: 'Finance reports with changing joins', right: 'Amazon RDS for PostgreSQL' },
      { left: 'A durable in-memory store for checkout sessions', right: 'Amazon MemoryDB' }
    ], explain: 'Full-text and fuzzy search is what OpenSearch Service is built for; DynamoDB serves known access patterns at any scale; ad hoc SQL with joins needs a relational engine; MemoryDB keeps Valkey-compatible data in memory with a Multi-AZ transaction log, so it survives restarts.' }
  ],
  refs: [
    { title: 'Backup and restore for DynamoDB (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Backup-and-Restore.html' },
    { title: 'How DynamoDB global tables work (Amazon DynamoDB Developer Guide)', url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/V2globaltables_HowItWorks.html' },
    { title: 'Databases on AWS: choosing a database service', url: 'https://aws.amazon.com/products/databases/' }
  ]
}]);
