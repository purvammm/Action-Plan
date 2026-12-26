/* Lesson 7.2: Aurora (the shared cluster volume with six copies across three AZs, writer, reader and custom
   endpoints, replicas and failover, Aurora Serverless v2 and ACUs, Standard versus I/O-Optimized, Global Database,
   cloning, and Aurora DSQL for awareness). */
COURSE.addLessons('m07', [{
  id: 'm07-l2',
  num: '7.2',
  title: 'Aurora',
  minutes: 60,
  label: 'Core',
  prereqs: ['m07-l1'],
  exam: ['3.3', '2.2', '4.3', '2.1'],
  simple: `Aurora is AWS's own relational database that speaks PostgreSQL or MySQL. Instead of every server owning its disk, all the servers in an Aurora cluster share one storage volume that keeps six copies of your data in three data centres. Because the data is already everywhere, adding a read-only server takes minutes, failover takes seconds, and a full copy of the database for testing can be made without copying the data.`,
  analogy: {
    text: `An Aurora cluster is a library with one central store of books and several reading rooms. Every room's librarian fetches from the same store, so opening a new room means hiring a librarian, not buying books. Only one room may add or change books; the others lend them out. If that room closes, the librarian of another room is promoted and carries on with exactly the same books.`,
    limit: `In a real library everyone sees a returned book at the same moment, but Aurora's reading rooms can be a few milliseconds behind the writer, so a read sent to a replica straight after a write may still see the old row.`
  },
  how: [
    `### Storage and compute are separate
An {{term:Amazon Aurora}} *cluster* has two parts: a *cluster volume* that holds the data, and DB instances that run the engine: one writer and up to 15 readers, called Aurora Replicas. The volume is split into 10 GB segments and each segment is stored six times, two copies in each of three AZs, however many instances you run. The writer sends only its log records (the redo stream, in Oracle terms) to the storage nodes, which build the data pages themselves. A write counts once four of the six copies have it, and a read needs three. So the volume keeps accepting writes with a whole AZ down and loses no data even if one more copy fails.

The volume repairs itself, grows automatically (to 128 or 256 TiB depending on the engine version), is billed on the space actually used and shrinks when you drop tables. Backups stream to S3 continuously, so there is no backup window, and point-in-time restore works as in RDS ({{lesson:m07-l1}}). Because readers share the volume, adding one copies no data; replica lag is usually well under 100 milliseconds.`,
    { type: 'table', caption: 'RDS for PostgreSQL and Aurora PostgreSQL side by side', head: ['', 'RDS for PostgreSQL (Multi-AZ DB instance)', 'Aurora PostgreSQL'], rows: [
      ['Storage', 'An EBS volume per instance; you choose size, type and IOPS', 'One shared cluster volume that grows by itself, billed on use'],
      ['Copies of the data', 'Two (primary and standby)', 'Six across three AZs, whatever the number of instances'],
      ['Readable copies', 'Read replicas, each with its own storage and replication lag', 'Up to 15 replicas on the same volume, lag usually under 100 ms'],
      ['Typical failover', '60–120 seconds', 'Under 60 seconds, often under 30'],
      ['Main price items', 'Instance hours + provisioned GB (+ IOPS)', 'Instance hours or ACUs + used GB + I/O requests (Aurora Standard)']
    ] },
    { type: 'diagram', id: 'm07-l2-d1', title: 'kl-aurora: three instances on one cluster volume', desc: 'The cluster kl-aurora runs three DB instances in ap-south-1. In ap-south-1a are the writer kl-aurora-1 (promotion tier 0), which the cluster endpoint always points at, and the reporting reader kl-aurora-reports (tier 15), which only the custom endpoint kl-reports uses. In ap-south-1b is the reader kl-aurora-2 (tier 1), the failover target behind the reader endpoint. All three instances use the same cluster volume, whose 10 GB segments are stored six times, two copies in each of ap-south-1a, ap-south-1b and ap-south-1c, even though no instance runs in ap-south-1c. The writer sends log records to storage, and a write is durable once four of the six copies acknowledge it. The volume is backed up continuously to S3.', w: 4, h: 3,
      groups: [
        { label: 'ap-south-1a', from: [0, 1], to: [1, 2], kind: 'az' },
        { label: 'ap-south-1b', from: [2, 1], to: [2, 2], kind: 'az' },
        { label: 'ap-south-1c', from: [3, 1], to: [3, 2], kind: 'az' }
      ],
      nodes: [
        { id: 'cep', label: 'Cluster endpoint', sub: 'always the writer', icon: 'dns', at: [0, 0] },
        { id: 'cus', label: 'Custom endpoint', sub: 'kl-reports, analysts only', icon: 'dns', at: [1, 0] },
        { id: 'rep', label: 'Reader endpoint', sub: 'balances connections', icon: 'dns', at: [2, 0] },
        { id: 's3', label: 'Continuous backup', sub: 'in S3, point-in-time restore', icon: 'backup', at: [3, 0] },
        { id: 'w', label: 'kl-aurora-1 (writer)', sub: 'tier 0, db.serverless', icon: 'db', at: [0, 1], tone: 'accent' },
        { id: 'r2', label: 'kl-aurora-reports', sub: 'reader, tier 15', icon: 'db', at: [1, 1], tone: 'muted' },
        { id: 'r1', label: 'kl-aurora-2', sub: 'reader, tier 1, failover target', icon: 'db', at: [2, 1] },
        { id: 'sa', label: 'Storage: 2 copies', sub: 'of every 10 GB segment', icon: 'disk', at: [0, 2] },
        { id: 'sb', label: 'Storage: 2 copies', sub: 'of every 10 GB segment', icon: 'disk', at: [2, 2] },
        { id: 'sc', label: 'Storage: 2 copies', sub: 'no instance needed here', icon: 'disk', at: [3, 2] }
      ],
      edges: [
        { from: 'cep', to: 'w' },
        { from: 'cus', to: 'r2' },
        { from: 'rep', to: 'r1' },
        { from: 'w', to: 'sa', label: 'log records' },
        { from: 'sa', to: 'sb', label: 'one volume, 4 of 6 per write', style: 'dashed', dir: '--' },
        { from: 'sb', to: 'sc', style: 'dashed', dir: '--' },
        { from: 'sc', to: 's3', style: 'dotted' }
      ] },
    `### Endpoints
- The **cluster endpoint** always points at the writer: use it for writes and for reads that must see the latest data.
- The **reader endpoint** spreads *connections*, not queries, across the readers by DNS. A connection pool opened at start-up can pile onto one reader, so pools should recycle connections.
- **Custom endpoints** (up to five per cluster) point at a set of instances you choose, for example \`kl-reports\` for a large reader that analysts may slow down.
- **Instance endpoints** reach one instance, for diagnosis only.

### Replicas and failover
Each reader has a promotion tier from 0 (first choice) to 15. On failure Aurora promotes the reader in the lowest tier (the largest one if several share it); failover typically completes in under 60 seconds, often under 30, and the cluster endpoint follows. With no reader, Aurora has to recreate the writer, which typically takes under 10 minutes, so production clusters keep at least one reader in another AZ.

### Aurora Serverless v2
{{term:Aurora Serverless v2}} (which the Aurora User Guide now calls Aurora serverless) replaces a fixed instance class with capacity measured in {{term:Aurora capacity unit}}s (ACUs): one ACU is about 2 GiB of memory with matching CPU and networking. You set a minimum and maximum per cluster, from 0 to 384 ACUs on current engine versions, and each \`db.serverless\` instance scales in steps as small as 0.5 ACU, billed per second at {{price:aurora.serverless.acu.hour}} per ACU-hour.

A minimum of 0 means *auto-pause*: after an idle period you choose (300 to 86,400 seconds) the instance stops charging for compute. The next connection resumes it in about 15 seconds (30 seconds or more after a day asleep), storage is still billed, and a cluster with an RDS Proxy attached, or in a Global Database, never pauses. Readers in tiers 0 and 1 follow the writer's capacity so they can take over; tiers 2 to 15 scale and pause on their own. You can mix provisioned and serverless instances in one cluster.

Serverless is not automatically cheaper. A provisioned \`db.r8g.large\` (16 GiB) costs {{cost:aurora.pg.r8g.large.hour * 730}} a month; the same memory as 8 ACUs all month costs {{cost:aurora.serverless.acu.hour * 8 * 730}}. Serverless wins for spiky, idle or unpredictable databases and loses for steady ones.

### Aurora Standard or Aurora I/O-Optimized
Aurora Standard charges {{price:aurora.storage.gbmonth}} for storage plus {{price:aurora.io.million}} for I/O. Aurora I/O-Optimized charges {{price:aurora.storage.iopt.gbmonth}} for storage, nothing for I/O, and about a third more for compute ({{price:aurora.serverless.acu.iopt.hour}} per ACU-hour). AWS's rule of thumb: choose I/O-Optimized when I/O is 25% or more of the cluster's bill. You can move to I/O-Optimized once every 30 days and back at any time.

### Global Database
{{term:Aurora Global Database}} adds up to 10 read-only secondary clusters in other Regions, replicated at the storage layer with lag typically under a second. A *switchover* moves the primary to a healthy secondary with no data loss (planned work); a *failover* promotes a secondary after a Regional outage and loses whatever had not replicated. A global writer endpoint follows the primary. You pay for instances in every Region, {{price:aurora.global.rwio.million}} per million replicated write I/Os and inter-Region transfer ({{price:data.interregion.gb}} from Mumbai to Hyderabad). RDS-managed master passwords are not supported in a global database.

### Cloning
A clone is a new cluster that shares the source's data pages by *copy-on-write*: nothing is copied at creation, and a page is duplicated only when either side changes it. A clone of a large production database is ready in minutes and costs only for the pages that diverge. Limits: up to 15 copy-on-write clones per source (later clones are full copies), same Region only, and the source must have at least one instance. The clone starts with no instances, so you add one.

### Aurora DSQL, for awareness
Amazon Aurora DSQL is a different service with a similar name: a serverless, distributed SQL database, compatible with PostgreSQL 16, that runs active-active across Regions with strong consistency, designed for 99.99% availability in one Region and 99.999% across Regions. There are no instances to size and no failovers. In exchange it uses optimistic concurrency, so conflicting transactions fail at commit and the application retries, and it has limits ordinary PostgreSQL does not: one database per cluster, no temporary tables, at most 3,000 rows changed per transaction and connections that end after an hour. It has been generally available since May 2025 and runs in ap-south-1 but not, on 26 December 2026, in ap-south-2. For KiranaLoop's reporting, RDS or Aurora is simpler; DSQL is for multi-Region, always-writable transaction systems.`
  ],
  examples: [
    {
      title: 'A serverless Aurora cluster with a reader, a custom endpoint and a failover',
      intro: `This runs against AWS Emulator, which models the Aurora control plane. A hidden setup step has recreated the two isolated subnets, \`kl-db-sg\` and the DB subnet group \`kl-db-subnets\` from {{lesson:m07-l1}}. The cluster is created first (it holds the storage and settings), then three \`db.serverless\` instances. Predict which instance becomes the writer, and which one Aurora would promote if the writer failed.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `DB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-db-sg --query 'SecurityGroups[0].GroupId' --output text)

# 1. The master password in a secret KiranaLoop owns (see lesson 7.1 for why)
aws secretsmanager create-secret --name kl/aurora/admin --description "kl-aurora master user" \\
  --secret-string "$(aws secretsmanager get-random-password --password-length 32 --exclude-punctuation \\
    --query RandomPassword --output text | jq -Rc '{username: "kl_admin", password: .}')" \\
  --query Name --output text
ADMIN_PW=$(aws secretsmanager get-secret-value --secret-id kl/aurora/admin --query SecretString --output text | jq -r .password)

# 2. The cluster: storage, engine, network, backups, and a serverless capacity range of 0 to 8 ACUs
aws rds create-db-cluster --db-cluster-identifier kl-aurora \\
  --engine aurora-postgresql --engine-version 17.9 \\
  --master-username kl_admin --master-user-password "$ADMIN_PW" \\
  --db-subnet-group-name kl-db-subnets --vpc-security-group-ids "$DB_SG" \\
  --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=8,SecondsUntilAutoPause=900 \\
  --storage-encrypted --backup-retention-period 7 --enable-http-endpoint --deletion-protection \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'DBCluster.{Cluster:DBClusterIdentifier,Status:Status,Engine:EngineVersion,Scaling:ServerlessV2ScalingConfiguration,DataApi:HttpEndpointEnabled}' --output yaml
unset ADMIN_PW

# 3. Instances join the cluster: a writer, a failover reader in the other AZ, and a low-priority reporting reader
for spec in "kl-aurora-1 ap-south-1a 0" "kl-aurora-2 ap-south-1b 1" "kl-aurora-reports ap-south-1a 15"; do
  set -- $spec
  aws rds create-db-instance --db-instance-identifier "$1" --db-cluster-identifier kl-aurora \\
    --engine aurora-postgresql --db-instance-class db.serverless --availability-zone "$2" --promotion-tier "$3" \\
    --query 'DBInstance.[DBInstanceIdentifier,DBInstanceClass,DBInstanceStatus]' --output text
done
aws rds wait db-instance-available --db-instance-identifier kl-aurora-reports
aws rds describe-db-clusters --db-cluster-identifier kl-aurora \\
  --query 'DBClusters[0].DBClusterMembers[].[DBInstanceIdentifier,IsClusterWriter,PromotionTier]' --output text

# 4. A custom endpoint so analysts only ever reach the reporting reader
aws rds create-db-cluster-endpoint --db-cluster-identifier kl-aurora --db-cluster-endpoint-identifier kl-reports \\
  --endpoint-type READER --static-members kl-aurora-reports \\
  --query '[DBClusterEndpointIdentifier,CustomEndpointType,StaticMembers[0]]' --output text
aws rds describe-db-cluster-endpoints --db-cluster-identifier kl-aurora --query 'DBClusterEndpoints[].[EndpointType,Status]' --output text

# 5. Rehearse a failover to the tier-1 reader; the cluster endpoint follows the new writer
aws rds failover-db-cluster --db-cluster-identifier kl-aurora --target-db-instance-identifier kl-aurora-2 --query 'DBCluster.Status' --output text
aws rds wait db-cluster-available --db-cluster-identifier kl-aurora
aws rds describe-db-clusters --db-cluster-identifier kl-aurora \\
  --query 'DBClusters[0].DBClusterMembers[].[DBInstanceIdentifier,IsClusterWriter]' --output text`, run: { id: 'm07-l2-cluster', env: 'emulator', transcript: true,
          setup: `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc}]' --query Vpc.VpcId --output text)
S1=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.20.0/24 --availability-zone ap-south-1a --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1a}]' --query Subnet.SubnetId --output text)
S2=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.21.0/24 --availability-zone ap-south-1b --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1b}]' --query Subnet.SubnetId --output text)
aws ec2 create-security-group --group-name kl-db-sg --description "KiranaLoop data tier" --vpc-id "$VPC" > /dev/null
aws rds create-db-subnet-group --db-subnet-group-name kl-db-subnets --db-subnet-group-description "KiranaLoop isolated data subnets" --subnet-ids "$S1" "$S2" > /dev/null` } }
      ],
      after: `What to notice:

- **The cluster came first, without compute.** Storage, engine version, network, encryption, backups and the capacity range belong to the cluster; instances are added to it. The first instance became the writer, and the shared volume already lived in three AZs even though \`kl-vpc\` has subnets in only two.
- **\`MinCapacity=0\` turned on auto-pause** after 900 idle seconds. Each \`db.serverless\` instance would scale between 0 and 8 ACUs on its own; the tier 0 and 1 instances keep pace with each other, while \`kl-aurora-reports\` (tier 15) can sit at zero all day and wake only when analysts connect.
- **Three endpoints, one cluster.** The writer and reader endpoints exist automatically; \`kl-reports\` is the custom one. In AWS each has a DNS name such as \`kl-reports.cluster-custom-<id>.ap-south-1.rds.amazonaws.com\`; the emulator answers on 127.0.0.1, so the addresses are left out.
- **The failover promoted \`kl-aurora-2\`** and demoted \`kl-aurora-1\` to a reader. Nothing was copied, because both already read the same volume. Applications that use the cluster endpoint reconnect to the new writer; any that hard-coded an instance endpoint would now be writing to a reader and failing.`
    },
    {
      title: 'Clone the reporting data and test a risky migration on the copy',
      intro: `The same emulator session continues. The RDS Data API runs SQL over HTTPS with IAM and a Secrets Manager secret, so the AWS CLI is the only client needed; AWS Emulator executes simple SQL through it. The script loads three rows of daily sales, clones the cluster, runs a destructive migration on the clone and compares row counts. Predict the source's row count after the migration.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `DB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-db-sg --query 'SecurityGroups[0].GroupId' --output text)
CLUSTER_ARN=$(aws rds describe-db-clusters --db-cluster-identifier kl-aurora --query 'DBClusters[0].DBClusterArn' --output text)
SECRET_ARN=$(aws secretsmanager describe-secret --secret-id kl/aurora/admin --query ARN --output text)
sql() { aws rds-data execute-statement --resource-arn "$1" --secret-arn "$SECRET_ARN" --database postgres --sql "$2" --format-records-as JSON --query 'formattedRecords || numberOfRecordsUpdated' --output text; }

# 1. Some reporting data on the source cluster
sql "$CLUSTER_ARN" "CREATE TABLE daily_store_sales (store_id text NOT NULL, sale_date date NOT NULL, total_inr numeric(12,2) NOT NULL, PRIMARY KEY (store_id, sale_date))"
sql "$CLUSTER_ARN" "INSERT INTO daily_store_sales VALUES ('ST-PUN-0042', '2026-12-22', 18450.00), ('ST-PUN-0042', '2026-12-23', 21310.50), ('ST-HYD-0019', '2026-12-23', 9875.25)"
sql "$CLUSTER_ARN" "SELECT count(*) AS row_count, sum(total_inr) AS total_inr FROM daily_store_sales"

# 2. A copy-on-write clone: a new cluster sharing the source's pages; it needs its own instance
aws rds restore-db-cluster-to-point-in-time --source-db-cluster-identifier kl-aurora \\
  --db-cluster-identifier kl-aurora-test --restore-type copy-on-write --use-latest-restorable-time \\
  --db-subnet-group-name kl-db-subnets --vpc-security-group-ids "$DB_SG" \\
  --serverless-v2-scaling-configuration MinCapacity=0,MaxCapacity=2 \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-03 \\
  --query 'DBCluster.[DBClusterIdentifier,Status]' --output text
aws rds create-db-instance --db-instance-identifier kl-aurora-test-1 --db-cluster-identifier kl-aurora-test \\
  --engine aurora-postgresql --db-instance-class db.serverless --query 'DBInstance.[DBInstanceIdentifier,DBInstanceStatus]' --output text
aws rds wait db-instance-available --db-instance-identifier kl-aurora-test-1
TEST_ARN=$(aws rds describe-db-clusters --db-cluster-identifier kl-aurora-test --query 'DBClusters[0].DBClusterArn' --output text)
aws rds enable-http-endpoint --resource-arn "$TEST_ARN" --query HttpEndpointEnabled --output text

# 3. The risky migration runs on the clone only
sql "$TEST_ARN" "ALTER TABLE daily_store_sales ADD COLUMN orders_count integer NOT NULL DEFAULT 0"
sql "$TEST_ARN" "DELETE FROM daily_store_sales WHERE sale_date < '2026-12-23'"
sql "$TEST_ARN" "SELECT store_id, sale_date, orders_count FROM daily_store_sales ORDER BY store_id"
sql "$CLUSTER_ARN" "SELECT count(*) AS row_count FROM daily_store_sales"

# 4. Throw the clone away when the test is done
aws rds delete-db-instance --db-instance-identifier kl-aurora-test-1 --query 'DBInstance.DBInstanceStatus' --output text
aws rds delete-db-cluster --db-cluster-identifier kl-aurora-test --skip-final-snapshot --query 'DBCluster.DBClusterIdentifier' --output text`, run: { id: 'm07-l2-clone', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **The Data API needed no driver and no network path into the VPC**: each statement is an HTTPS call signed with your credentials, and the database password comes from the secret at call time. It suits scripts, Lambda functions and administration. Applications with steady traffic use a normal PostgreSQL driver, because each Data API call is an API request with its own limits.
- **The clone had the source's three rows at once.** In AWS no data is copied at creation; the clone and the source share pages until one of them changes a page, so a clone of a 2 TB database is ready in minutes and initially costs almost nothing in storage.
- **The migration changed only the clone.** The new column and the deleted row exist only in \`kl-aurora-test\`, while the source still has three rows. That is the point: test the real migration script against real data, measure how long the \`ALTER TABLE\` takes, then delete the clone.
- **\`--restore-type copy-on-write\` is what makes it a clone.** The same command with the default \`full-copy\` is an ordinary point-in-time restore that copies every page.
- The clone carries an \`expires\` tag a week out, and the script deletes it at the end. A forgotten clone with an instance keeps billing like any other cluster.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-aurora\` has a writer in ap-south-1a (tier 0), a reader in ap-south-1b (tier 1) and a reader in ap-south-1a (tier 15). The whole of ap-south-1a fails. What happens?`, options: [
      { text: 'Aurora promotes the tier-1 reader in ap-south-1b; the cluster endpoint follows it, and no committed data is lost because the volume still has four of six copies.', correct: true, why: 'The lowest promotion tier wins, the shared volume tolerates the loss of an AZ, and the cluster endpoint always points at the writer.' },
      { text: 'Aurora promotes the tier-15 reader, because it is the largest.', correct: false, why: 'Size only breaks ties within a tier, and the tier-15 reader is in the failed AZ anyway.' },
      { text: 'The cluster is unavailable until ap-south-1a recovers, because the writer\'s storage was there.', correct: false, why: 'The data is not stored with the writer; the volume keeps copies in all three AZs.' },
      { text: 'Aurora restores the last snapshot into ap-south-1b, losing up to five minutes of data.', correct: false, why: 'That is how you recover from logical errors, not from an AZ failure; failover promotes a replica that already sees the latest data.' }
    ] },
    { type: 'fill', prompt: `One Aurora capacity unit gives about ___ GiB of memory. With a minimum capacity of ___ ACUs, a serverless instance pauses after its idle timeout, and resuming typically takes about ___ seconds.`, answers: [['2', 'two'], ['0', 'zero'], ['15', 'fifteen']], explain: `Each ACU is roughly 2 GiB of memory with matching CPU and networking. A minimum of 0 ACUs enables auto-pause after 300 to 86,400 idle seconds; the next connection resumes the instance in about 15 seconds, longer after a day asleep, so client connection timeouts must allow for it.` },
    { type: 'predict', prompt: `Nightly reconciliation runs for two hours on \`kl-aurora\` (Aurora Standard), and the billing page shows that I/O requests are about 40% of the cluster's monthly Aurora bill. What should you look at first?`, options: [
      { text: 'Switching the cluster to the storage configuration that includes I/O in its price, accepting higher storage and compute rates.', correct: true, why: 'AWS\'s guidance is that the I/O-inclusive configuration usually costs less once I/O is 25% or more of the Aurora bill; compare both with the real numbers before switching.' },
      { text: 'Adding more Aurora Replicas so the I/O is spread out.', correct: false, why: 'Replicas share the same volume; reads they serve are still I/O on Aurora Standard, and each replica adds compute cost.' },
      { text: 'Moving the cluster to RDS for PostgreSQL with gp3, which never charges for I/O.', correct: false, why: 'That is a migration, not a first step, and it gives up the shared storage and fast failover.' },
      { text: 'Turning on auto-pause so the nightly job uses fewer ACUs.', correct: false, why: 'Auto-pause only saves compute while nothing is connected; it does not reduce I/O charges during the job.' }
    ] }
  ],
  mistakes: [
    { mistake: `Pointing write traffic, or reads that must see the latest data, at the reader endpoint or an instance endpoint.`, fix: `Use the cluster endpoint for writes and read-your-own-write queries, the reader endpoint for reads that tolerate milliseconds of lag, and custom endpoints for groups of readers such as reporting. Never hard-code instance endpoints in applications: after a failover they point at the wrong role.` },
    { mistake: `Running a production cluster with only a writer, because the storage is already copied six times.`, fix: `The storage survives an AZ failure, but without a reader Aurora has to create a new writer, which typically takes under 10 minutes. Keep at least one reader in another AZ, in promotion tier 0 or 1, the same size as the writer.` },
    { mistake: `Choosing Aurora Serverless v2 for a database that is busy all day, expecting it to be cheaper.`, fix: `ACU-hours cost several times a provisioned instance of the same memory. Serverless pays off for spiky, idle or unpredictable load; for steady load use a provisioned instance (with Reserved Instances or Database Savings Plans) and perhaps serverless readers.` },
    { mistake: `Setting a minimum of 0 ACUs and then wondering why the cluster never pauses, or why the first request of the morning times out.`, fix: `An RDS Proxy, open connections from a tool or pool, logical replication or a Global Database keep instances awake. When it does pause, resuming takes about 15 seconds, so raise client connection timeouts and retry the first connection.` },
    { mistake: `Restoring a snapshot to make a test copy of a large database, and waiting hours while it copies.`, fix: `Use a copy-on-write clone (\`--restore-type copy-on-write\`): it is ready in minutes and stores only the pages that change. Remember to add an instance to the clone and to delete both when the test is done.` }
  ],
  production: [`### When Aurora is worth it
Aurora earns its price when you need fast failover, many read replicas, very large storage that grows without planning, Global Database, or cheap production-sized clones for testing. For a small, steady database such as KiranaLoop's first reporting workload, RDS for PostgreSQL on gp3 is simpler to reason about and usually cheaper; moving to Aurora later is a supported migration (an Aurora read replica of an RDS instance, then promotion).

### Cost levers
- Provisioned writer plus serverless readers is a common middle ground: steady writes on a fixed instance, bursty reads that scale and pause.
- Compare Aurora Standard and I/O-Optimized with real billing data; the 25% I/O share is the rule of thumb, not a law.
- Storage is billed on use and shrinks after you drop tables, but backups beyond the retention's free allowance, snapshots you keep and clones that diverge all add storage charges.
- Database Savings Plans and Reserved Instances apply to steady provisioned instances.

### Operations and security
Put clusters in isolated subnets behind \`kl-db-sg\`, encrypt with a KMS key chosen at creation, and require TLS. Watch \`ServerlessDatabaseCapacity\` and \`ACUUtilization\` for serverless instances, \`AuroraReplicaLag\` for readers and \`VolumeBytesUsed\` for storage. Test failover regularly with \`failover-db-cluster\` and measure how long your application takes to recover, which is usually longer than Aurora's part of it.`],
  deeper: `### Why the quorum is four out of six
With two copies in each of three AZs, losing a whole AZ removes two copies and leaves four, still a write quorum, so writes continue. Losing an AZ plus one more node leaves three, which is still a read quorum, so Aurora can rebuild the missing copies without losing data. Each 10 GB segment is repaired independently and quickly, which keeps the window in which a second failure could hurt very short.

### Survivable cache and fast restart
Each Aurora instance keeps its page cache (the buffer cache in PostgreSQL) in a process separate from the database engine, so after an unplanned engine restart the cache is still warm. Recovery runs asynchronously on parallel threads, so the database opens almost at once instead of first replaying its log, as an engine on its own disk must. For failovers, Aurora PostgreSQL's cluster cache management keeps a chosen reader's cache warm, so the new writer is fast from its first query.

### Global Database details
A secondary cluster can have its own readers (up to 16, because it has no writer) and can run serverless instances to stay cheap until needed. Write forwarding lets an application in the secondary Region send occasional writes, which travel to the primary. For Aurora PostgreSQL the \`rds.global_db_rpo\` parameter sets a recovery point objective: if every secondary falls further behind than that, commits on the primary pause until one catches up, trading write availability for a guaranteed bound on data loss.

### Database branches (preview)
In December 2026 AWS previews *database branches* for Aurora PostgreSQL 17 and later in three Regions, including Mumbai: short-lived, copy-on-write branches with their own serverless compute, meant for testing schema changes in CI pipelines. It is a preview, so behaviour and limits may change; use clones for anything that matters today.`,
  interview: {
    answer: `Aurora separates compute from storage. One cluster volume keeps six copies of every 10 GB segment across three AZs, and a write is durable when four acknowledge it, so the data survives an AZ failure. The writer and up to 15 readers share that volume, which is why replicas add read capacity without copying data, lag is usually under 100 milliseconds and failover takes under a minute. I connect writes to the cluster endpoint and reads to the reader or custom endpoints. For variable load I use Aurora Serverless v2, scaling in ACUs and pausing at zero, and for cross-Region recovery Global Database with sub-second lag. I pick the storage configuration from real I/O costs, and I test on production data with copy-on-write clones.`,
    followups: [
      { q: 'Aurora replicas or RDS read replicas?', a: 'Aurora replicas share the cluster volume, so they need no data copy, lag by milliseconds and are automatic failover targets; up to 15. RDS read replicas are separate instances with their own storage fed by asynchronous replication, can lag by seconds or more and must be promoted by hand. RDS replicas suit a cross-Region copy of an RDS instance; Aurora replicas are the default read scaling and HA in Aurora.' },
      { q: 'When would you choose Aurora DSQL instead?', a: 'When an application must keep accepting writes in more than one Region with strong consistency and I can live with its limits: optimistic concurrency with retries, at most 3,000 rows per transaction and some missing PostgreSQL features. For a single-Region application, or one that can fail over to a second Region, regular Aurora is simpler and more compatible.' }
    ]
  },
  recall: {
    line: 'Aurora: one cluster volume, 10 GB segments × 6 copies in 3 AZs, write quorum 4, read quorum 3; writer + up to 15 replicas (lag < 100 ms, failover < 30–60 s, tiers 0–15); cluster, reader, custom (≤ 5) and instance endpoints; Serverless v2: 1 ACU ≈ 2 GiB, 0–384 ACUs, pause at 0, resume ≈ 15 s; I/O-inclusive storage when I/O ≥ 25% of the bill; Global Database: ≤ 10 secondary Regions, < 1 s lag; clones: copy-on-write, ≤ 15 per source.',
    cards: [
      { front: 'How does Aurora store data, and what can it lose without losing data?', back: 'Six copies of every 10 GB segment, two in each of three AZs. Writes need 4 of 6, reads 3 of 6, so it keeps writing with an AZ down and loses no data even with an AZ plus one more copy gone.' },
      { front: 'Which Aurora endpoint for what?', back: 'Cluster endpoint: the writer (writes and read-after-write). Reader endpoint: spreads connections across readers. Custom endpoint: a chosen set of instances, for example reporting. Instance endpoint: diagnosis only.' },
      { front: 'What does a minimum of 0 ACUs do, and what stops it working?', back: 'Auto-pause: no compute charge after the idle timeout (300–86,400 s), about 15 s to resume. An attached RDS Proxy, open connections, logical replication or Global Database membership keep instances awake.' },
      { front: 'What is an Aurora clone?', back: 'A new cluster that shares the source\'s pages copy-on-write: ready in minutes, stores only changed pages, up to 15 per source, same Region, and needs its own instance.' }
    ]
  },
  quick: [
    { id: 'm07-l2-q1', type: 'single', stem: 'A test team needs a full copy of a 3 TB Aurora PostgreSQL production database every Monday to try schema changes, deleted by Friday. Which approach is fastest and cheapest?', options: [
      { text: 'Create a copy-on-write clone each Monday and delete it on Friday.', correct: true, why: 'A clone is ready in minutes and stores only the pages that change during the week.' },
      { text: 'Restore last night\'s snapshot into a new cluster each Monday.', correct: false, why: 'It works, but it builds a full copy of 3 TB and takes much longer.' },
      { text: 'Add an Aurora Replica for the team and let them change the schema there.', correct: false, why: 'Replicas are read-only and share the production volume; schema changes must happen on the writer.' },
      { text: 'Use Aurora Global Database to copy the data to another Region for testing.', correct: false, why: 'Secondaries are read-only and Global Database is built for disaster recovery and global reads, not test copies.' }
    ] },
    { id: 'm07-l2-q2', type: 'multi', stem: 'Which two statements about Aurora Serverless v2 are true? (Choose two.)', options: [
      { text: 'Capacity is measured in ACUs of about 2 GiB of memory each, scaling in steps as small as 0.5 ACU.', correct: true, why: 'That is the unit you set the minimum and maximum in, billed per second.' },
      { text: 'With a minimum of 0 ACUs an idle instance pauses and its compute is not charged until the next connection.', correct: true, why: 'Auto-pause is enabled by a minimum of 0; storage is still billed.' },
      { text: 'It is always cheaper than a provisioned instance of the same memory.', correct: false, why: 'Running 8 ACUs all month costs several times a 16 GiB provisioned instance; serverless wins only for variable or idle load.' },
      { text: 'A cluster that uses it cannot contain provisioned instances.', correct: false, why: 'Mixed clusters are supported, for example a provisioned writer with serverless readers.' }
    ] },
    { id: 'm07-l2-q3', type: 'short', stem: 'How many copies of each 10 GB segment does an Aurora cluster volume keep?', accept: ['6', 'six', '6 copies', 'six copies'], explain: 'Six copies, two in each of three AZs; a write needs four of them and a read three.' }
  ],
  refs: [
    { title: 'Amazon Aurora storage (Amazon Aurora User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Overview.StorageReliability.html' },
    { title: 'How Aurora serverless works (Amazon Aurora User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-serverless-v2.how-it-works.html' },
    { title: 'Cloning a volume for an Amazon Aurora DB cluster (Amazon Aurora User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Managing.Clone.html' }
  ]
}]);
