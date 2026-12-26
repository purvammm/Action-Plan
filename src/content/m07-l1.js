/* Lesson 7.1: Amazon RDS (engines, instance classes, gp3 and io2 storage, Multi-AZ DB instance versus Multi-AZ DB
   cluster, automated backups, point-in-time restore and snapshots, parameter groups, maintenance windows, and the
   Extended Support charge). */
COURSE.addLessons('m07', [{
  id: 'm07-l1',
  num: '7.1',
  title: 'Amazon RDS',
  minutes: 60,
  label: 'Core',
  prereqs: ['m03-l3', 'm02-l7', 'm05-l2'],
  exam: ['3.3', '2.2', '4.3', '1.3'],
  simple: `Amazon RDS runs a relational database engine, such as PostgreSQL, on a server that AWS looks after and you never log in to. You choose the engine, the server size and the disk; AWS patches it, backs it up every day and can keep a standby copy in a second data centre that takes over when the first one fails. You still design the tables, tune the queries and decide when upgrades happen.`,
  analogy: {
    text: `RDS is a fully serviced rented flat rather than a house you built yourself. The building society (AWS) looks after the wiring, the water tank, the lift and the night guard; you choose the size of the flat, the furniture and who gets a key. You cannot knock down a wall or open the electrical room: changes go through the society office, which is what a parameter group is for the database's configuration.`,
    limit: `A lease does not quietly change price, but an RDS engine version has an end-of-standard-support date after which AWS either upgrades it for you or starts charging extra every hour.`
  },
  how: [
    `### What RDS runs for you, and what you still own
{{term:Amazon RDS}} (Relational Database Service) runs one of six engines: PostgreSQL, MySQL, MariaDB, Oracle, SQL Server or Db2. A *DB instance* is a managed server running that engine with EBS storage attached ({{lesson:m05-l2}}). AWS installs and patches the operating system and the engine, takes backups and replaces failed hardware. You own the schema, queries, indexes, users, network placement and the settings in this lesson. You never get the operating system: no SSH, no editing \`postgresql.conf\`, and no true superuser; the master user gets the \`rds_superuser\` role instead.`,
    { type: 'table', caption: 'Your Oracle habits, translated to RDS for PostgreSQL', head: ['On premises (Oracle)', 'On RDS for PostgreSQL'], rows: [
      ['`init.ora` or `spfile`', 'A {{term:DB parameter group}}, changed through the API; static parameters need a reboot'],
      ['RMAN backups plus archived redo logs', 'Automated backups: a daily storage snapshot plus transaction logs (WAL) copied to S3 every five minutes'],
      ['`RECOVER DATABASE UNTIL TIME`', '{{term:point-in-time recovery}}, which always restores into a **new** DB instance'],
      ['Data Guard standby', 'A {{term:Multi-AZ deployment}}'],
      ['OS login and `sqlplus / as sysdba`', 'None; the master user with `rds_superuser`'],
      ['A quarterly patch weekend', 'A weekly 30-minute maintenance window and automatic minor version upgrades']
    ] },
    `### Instance classes and storage
The instance class sets CPU and memory: \`db.t4g.micro\` is burstable (fine for labs; it runs in unlimited mode, so sustained CPU above its baseline is billed), \`db.m8g\` is general purpose and \`db.r8g\` memory-optimised for large working sets. The \`g\` means Graviton, usually the cheapest per unit of work. Storage is chosen separately:

- **{{term:gp3}}**, the default. For PostgreSQL, MySQL and MariaDB below 400 GiB you get 3,000 IOPS and 125 MiB/s whatever the size, and cannot buy more. From 400 GiB RDS stripes the data across four volumes, the baseline becomes 12,000 IOPS and 500 MiB/s, and you can provision up to 64,000 IOPS.
- **{{term:io2}} Block Express**: 100 GiB to 64 TiB, up to 256,000 IOPS and sub-millisecond latency 99.9% of the time, for busy transaction processing where latency is the requirement.

Storage autoscaling (\`--max-allocated-storage\`) grows the volume as it fills. Storage never shrinks.

### Multi-AZ: one standby, or two readable standbys
A Single-AZ instance lives in one Availability Zone. If its host fails, RDS replaces it, which takes minutes, and an AZ outage takes the database down. Two Multi-AZ options exist, the Multi-AZ DB instance and the {{term:Multi-AZ DB cluster}}:`,
    { type: 'table', caption: 'Single-AZ, Multi-AZ DB instance and Multi-AZ DB cluster (RDS for PostgreSQL, ap-south-1)', head: ['', 'Single-AZ', 'Multi-AZ DB instance', 'Multi-AZ DB cluster'], rows: [
      ['Copies', 'One', 'Primary plus one standby in another AZ, replicated **synchronously**', 'Writer plus two standbys in three AZs; a commit waits for one of them (**semisynchronous**)'],
      ['Reads from the copies', 'Not applicable', 'No: the standby serves nothing until it takes over', 'Yes, through a reader endpoint'],
      ['Typical failover', 'Minutes (host replaced)', '60–120 seconds', 'Under 35 seconds'],
      ['Engines and classes', 'All', 'All', 'MySQL and PostgreSQL only, on NVMe-backed classes such as `db.m6gd` and `db.r6gd`'],
      ['db.m6gd.large price', '{{price:rds.pg.m6gd.large.hour}}', '{{price:rds.pg.m6gd.large.multiaz.hour}}', '{{price:rds.pg.m6gd.large.cluster.hour}}']
    ] },
    { type: 'diagram', id: 'm07-l1-d1', title: 'kl-reporting as a Multi-AZ DB instance in the isolated subnets of kl-vpc', desc: 'Inside kl-vpc in ap-south-1, the reporting job runs in a private subnet with the security group kl-app-sg. It resolves one DNS endpoint, kl-reporting, which points at the primary DB instance in the isolated subnet 10.20.20.0/24 in ap-south-1a. The security group kl-db-sg admits port 5432 only from kl-app-sg. The primary replicates every write synchronously to a standby in the isolated subnet 10.20.21.0/24 in ap-south-1b; the standby serves no reads. Each instance has its own gp3 volume. Automated backups, a daily snapshot plus transaction logs every five minutes, go to S3 at Region level. On failover RDS repoints the same endpoint to the standby.', w: 4, h: 3,
      groups: [
        { label: 'ap-south-1 (Mumbai)', from: [0, 0], to: [3, 2], kind: 'region' },
        { label: 'kl-vpc 10.20.0.0/16', from: [0, 0], to: [2, 2], kind: 'vpc' },
        { label: 'Isolated · ap-south-1a', from: [1, 0], to: [1, 2], kind: 'isolated' },
        { label: 'Isolated · ap-south-1b', from: [2, 0], to: [2, 2], kind: 'isolated' }
      ],
      nodes: [
        { id: 'dns', label: 'Endpoint kl-reporting', sub: 'one DNS name, port 5432', icon: 'dns', at: [0, 0] },
        { id: 'app', label: 'Reporting job', sub: 'private subnet, kl-app-sg', icon: 'server', at: [0, 1] },
        { id: 'sg', label: 'kl-db-sg', sub: '5432 from kl-app-sg only', icon: 'shield', at: [1, 0] },
        { id: 'pri', label: 'Primary', sub: '10.20.20.0/24, reads and writes', icon: 'db', at: [1, 1], tone: 'accent' },
        { id: 'sby', label: 'Standby', sub: '10.20.21.0/24, no reads until failover', icon: 'db', at: [2, 1], tone: 'muted' },
        { id: 'va', label: 'gp3 volume', sub: 'ap-south-1a', icon: 'disk', at: [1, 2] },
        { id: 'vb', label: 'gp3 volume', sub: 'ap-south-1b', icon: 'disk', at: [2, 2] },
        { id: 'bak', label: 'Automated backups in S3', sub: 'daily snapshot + logs every 5 min', icon: 'backup', at: [3, 1] }
      ],
      edges: [
        { from: 'app', to: 'dns', label: 'resolve', style: 'dashed' },
        { from: 'app', to: 'pri', label: 'TLS 5432' },
        { from: 'pri', to: 'sby', label: 'synchronous' },
        { from: 'pri', to: 'va', dir: '<->' },
        { from: 'sby', to: 'vb', dir: '<->' },
        { from: 'sby', to: 'bak', label: 'backups', style: 'dashed' }
      ] },
    `Both Multi-AZ options give the application one DNS endpoint and repoint it on failover, so connection pools must reconnect and Java must not cache DNS for long (\`networkaddress.cache.ttl\` of 60 seconds or less). A standby also copies your mistakes: a \`DELETE\` without a \`WHERE\` reaches it in milliseconds, which is why backups are a separate protection. A {{term:read replica}} is a third, separate thing: an asynchronous copy with its own endpoint, used to scale reads or to keep a copy in another Region, and never an automatic failover target.

### Automated backups, point-in-time restore and snapshots
- **Automated backups** are a daily storage snapshot taken in the backup window plus the transaction logs, uploaded to S3 every five minutes. On a Single-AZ instance the snapshot can pause I/O for a few seconds as it starts; a Multi-AZ instance takes it from the standby. Retention is 1 to 35 days (0 turns them off). The **CLI and API default is one day**; the console's is seven.
- **Point-in-time restore** goes to any second between the earliest and latest restorable time, which is usually within the last five minutes. It always creates a **new** DB instance with its own endpoint and leaves the source alone. The new instance gets the default parameter group, Single-AZ and no deletion protection unless you say otherwise, and it loads blocks from S3 lazily, so its first queries are slow.
- **Manual snapshots** stay until you delete them (100 per Region), can be copied to ap-south-2 and shared, and are what you take before a risky change. Deleting an instance asks for a final snapshot; its automated backups go with it unless you retain them.
- Backup storage is free up to the size of the storage you provision in the Region; beyond that it costs {{price:rds.backup.gbmonth}}.

### Parameter groups and the maintenance window
Default parameter groups are read-only, so create one per engine family (\`postgres17\`). Each parameter is *dynamic* (applies immediately) or *static* (applies at the next reboot; meanwhile the instance shows \`pending-reboot\`).

Every instance has a weekly 30-minute maintenance window for operating system patches, required updates, minor version upgrades and changes you deferred. If you do not set one, RDS in ap-south-1 picks 30 minutes at random from 06:00–14:00 UTC, which is 11:30–19:30 IST, the hours when stores are ordering. Set it yourself, in UTC, at night in India and apart from the backup window. In a Multi-AZ DB instance the standby is patched first and a failover of under a minute follows, but an **engine version upgrade takes primary and standby down together** ({{lesson:m07-l3}} shows the way round it).

### The Extended Support trap
Every major version has an *RDS end of standard support* date. After it, an enrolled database keeps running under {{term:RDS Extended Support}} for up to three years, and you pay for every vCPU of every instance, standby included: {{price:rds.extended.vcpu.hour}} in years 1 and 2, {{price:rds.extended.vcpu.y3.hour}} in year 3. A 2-vCPU Multi-AZ instance adds {{cost:rds.extended.vcpu.hour * 4 * 730}} a month, more than a whole db.t4g.micro Multi-AZ instance costs ({{cost:rds.pg.t4g.micro.multiaz.hour * 730}}).

The trap is the default: \`create-db-instance\`, the restore calls, the API and CloudFormation all enrol a database unless told otherwise; only the console leaves the box unticked. \`--engine-lifecycle-support open-source-rds-extended-support-disabled\` opts out, and then RDS upgrades the major version itself on or shortly after the date. That protects the bill but can surprise an untested application, so the real fix is to upgrade on your own schedule.`,
    { type: 'table', caption: 'RDS end of standard support (AWS release calendars, checked 26 December 2026)', head: ['Major version', 'End of standard support', 'Position on 26 December 2026'], rows: [
      ['PostgreSQL 13', '28 February 2026', 'In Extended Support, charged since 1 March 2026'],
      ['PostgreSQL 14', '28 February 2027', 'Two months left'],
      ['PostgreSQL 15 / 16', '29 February 2028 / 28 February 2029', 'Standard support'],
      ['PostgreSQL 17 / 18', '28 February 2030 / 28 February 2031', 'Standard support'],
      ['MySQL 8.0', '31 July 2026', 'In Extended Support, charged since 1 August 2026'],
      ['MySQL 8.4', '31 July 2029', 'Standard support']
    ] },
    { type: 'code', lang: 'bash', caption: 'List the support dates for every PostgreSQL major version in your account\'s Region', code: `aws rds describe-db-major-engine-versions --engine postgres \\
  --query "DBMajorEngineVersions[].[MajorEngineVersion, SupportedEngineLifecycles[?LifecycleSupportName=='open-source-rds-standard-support'].LifecycleSupportEndDate | [0]]" \\
  --output text`, illustrative: 'AWS Emulator answers this call, but its built-in end dates for PostgreSQL 14 to 18 are three months earlier than the AWS release calendar, so run it against your real account and compare with the table above' }
  ],
  examples: [
    {
      title: 'Create kl-reporting the way production needs it',
      intro: `This runs against AWS Emulator. A hidden setup step has recreated \`kl-vpc\`, the isolated subnets \`kl-isolated-1a\` and \`kl-isolated-1b\` and the security groups from Module 3. The script builds the reporting database step by step: a DB subnet group, a parameter group, a master password kept in Secrets Manager, the instance itself, then Multi-AZ and a rehearsed failover. Predict two things first: in which AZ the primary runs after the forced failover, and what the CLI would have chosen for backup retention if the command had not set it.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# The isolated subnets and kl-db-sg from Module 3
SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-isolated-1a,kl-isolated-1b --query 'Subnets[].SubnetId' --output text)
DB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-db-sg --query 'SecurityGroups[0].GroupId' --output text)

# 1. Where the database may run: a DB subnet group of the two isolated subnets
aws rds create-db-subnet-group --db-subnet-group-name kl-db-subnets \\
  --db-subnet-group-description "KiranaLoop isolated data subnets" --subnet-ids $SUBNETS \\
  --query 'DBSubnetGroup.Subnets[].[SubnetAvailabilityZone.Name,SubnetIdentifier]' --output text

# 2. Engine settings live in a parameter group, not in postgresql.conf
aws rds create-db-parameter-group --db-parameter-group-name kl-reporting-pg17 \\
  --db-parameter-group-family postgres17 --description "kl-reporting, PostgreSQL 17" \\
  --query 'DBParameterGroup.DBParameterGroupName' --output text
aws rds modify-db-parameter-group --db-parameter-group-name kl-reporting-pg17 --parameters \\
  "ParameterName=log_min_duration_statement,ParameterValue=500,ApplyMethod=immediate" \\
  "ParameterName=idle_in_transaction_session_timeout,ParameterValue=300000,ApplyMethod=immediate" \\
  "ParameterName=rds.logical_replication,ParameterValue=1,ApplyMethod=pending-reboot" --output text
aws rds describe-db-parameters --db-parameter-group-name kl-reporting-pg17 --source user \\
  --query 'Parameters[].[ParameterName,ParameterValue,ApplyType]' --output text

# 3. The master password: generated, stored in a secret, never printed
aws secretsmanager create-secret --name kl/reporting/admin --description "kl-reporting master user" \\
  --secret-string "$(aws secretsmanager get-random-password --password-length 32 --exclude-punctuation \\
    --query RandomPassword --output text | jq -Rc '{username: "kl_admin", password: .}')" \\
  --query Name --output text
ADMIN_PW=$(aws secretsmanager get-secret-value --secret-id kl/reporting/admin --query SecretString --output text | jq -r .password)

# 4. The instance: PostgreSQL 17 on Graviton, gp3, encrypted, private, backed up, windows in the Indian night (UTC)
aws rds create-db-instance --db-instance-identifier kl-reporting \\
  --engine postgres --engine-version 17 --db-instance-class db.t4g.micro \\
  --storage-type gp3 --allocated-storage 20 --max-allocated-storage 100 --storage-encrypted \\
  --db-subnet-group-name kl-db-subnets --vpc-security-group-ids "$DB_SG" --no-publicly-accessible \\
  --db-parameter-group-name kl-reporting-pg17 \\
  --master-username kl_admin --master-user-password "$ADMIN_PW" \\
  --backup-retention-period 7 --preferred-backup-window 20:30-21:00 \\
  --preferred-maintenance-window sun:21:30-sun:22:00 \\
  --engine-lifecycle-support open-source-rds-extended-support-disabled \\
  --deletion-protection --copy-tags-to-snapshot \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'DBInstance.[DBInstanceIdentifier,DBInstanceStatus]' --output text
unset ADMIN_PW
aws rds wait db-instance-available --db-instance-identifier kl-reporting
aws rds describe-db-instances --db-instance-identifier kl-reporting --query 'DBInstances[0].{Engine:EngineVersion,Class:DBInstanceClass,Storage:StorageType,GiB:AllocatedStorage,MaxGiB:MaxAllocatedStorage,IOPS:Iops,Encrypted:StorageEncrypted,Public:PubliclyAccessible,MultiAZ:MultiAZ,AZ:AvailabilityZone,Backups:BackupRetentionPeriod,BackupWindow:PreferredBackupWindow,Maintenance:PreferredMaintenanceWindow,ExtendedSupport:EngineLifecycleSupport,DeletionProtection:DeletionProtection}' --output yaml

# 5. Multi-AZ is a modification: RDS builds a synchronous standby in the other subnet's AZ
aws rds modify-db-instance --db-instance-identifier kl-reporting --multi-az --apply-immediately --query 'DBInstance.DBInstanceStatus' --output text
aws rds wait db-instance-available --db-instance-identifier kl-reporting
aws rds describe-db-instances --db-instance-identifier kl-reporting --query 'DBInstances[0].[MultiAZ,AvailabilityZone,SecondaryAvailabilityZone]' --output text

# 6. Rehearse a failover: same endpoint, the primary moves to the other AZ (the reboot also applies the static parameter)
aws rds reboot-db-instance --db-instance-identifier kl-reporting --force-failover --query 'DBInstance.DBInstanceStatus' --output text
aws rds wait db-instance-available --db-instance-identifier kl-reporting
aws rds describe-db-instances --db-instance-identifier kl-reporting --query 'DBInstances[0].[AvailabilityZone,SecondaryAvailabilityZone]' --output text`, run: { id: 'm07-l1-create', env: 'emulator', transcript: true,
          setup: `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications 'ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc}]' --query Vpc.VpcId --output text)
aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.20.0/24 --availability-zone ap-south-1a --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1a}]' > /dev/null
aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.21.0/24 --availability-zone ap-south-1b --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1b}]' > /dev/null
aws ec2 create-security-group --group-name kl-app-sg --description "KiranaLoop app tier" --vpc-id "$VPC" > /dev/null
aws ec2 create-security-group --group-name kl-db-sg --description "KiranaLoop data tier" --vpc-id "$VPC" > /dev/null` } }
      ],
      after: `What to notice:

- **The subnet group decides the AZs.** RDS can only place the primary and the standby in AZs that the subnet group covers, here ap-south-1a and ap-south-1b, both isolated subnets with no route to the internet.
- **Dynamic and static parameters.** \`log_min_duration_statement\` (log every statement slower than 500 ms) and \`idle_in_transaction_session_timeout\` (end sessions that sit in an open transaction for five minutes) apply at once. \`rds.logical_replication\` is static, so it waits for a reboot; KiranaLoop turns it on now because a blue/green major upgrade needs it ({{lesson:m07-l3}}). In AWS the instance would show \`pending-reboot\` until step 6; the emulator does not model that status.
- **The password never appeared.** It went from \`get-random-password\` into the secret, and from the secret into one command; the transcript shows only the secret's name. It does pass through the command line for a moment, which is why infrastructure code (Module 11) generates it inside CloudFormation instead.
- **\`--engine-version 17\` chose a minor version** (17.9 in the emulator; in AWS the current default minor). Automatic minor version upgrades then keep it current inside the maintenance window, \`sun:21:30-sun:22:00\` UTC, which is Monday 03:00–03:30 IST.
- **The failover moved the primary** from ap-south-1a to ap-south-1b while the endpoint name stayed \`kl-reporting\`. In AWS this takes 60–120 seconds and RDS records the events "Multi-AZ instance failover started" and "completed"; the emulator does it at once.`
    },
    {
      title: 'Back up, restore to a point in time, and meet the safety nets',
      intro: `The same emulator session continues with \`kl-reporting\` from the first example. This script inspects the automated backups, takes a manual snapshot before an upgrade, restores the database to its latest restorable time, and then tries to delete things the careless way.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `DB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-db-sg --query 'SecurityGroups[0].GroupId' --output text)

# 1. What the automated backups cover right now
aws rds describe-db-instance-automated-backups --db-instance-identifier kl-reporting \\
  --query 'DBInstanceAutomatedBackups[0].{Retention:BackupRetentionPeriod,Earliest:RestoreWindow.EarliestTime,Latest:RestoreWindow.LatestTime,Encrypted:Encrypted}' --output yaml

# 2. A manual snapshot before risky work; it stays until you delete it
aws rds create-db-snapshot --db-instance-identifier kl-reporting --db-snapshot-identifier kl-reporting-before-pg18 \\
  --query 'DBSnapshot.[DBSnapshotIdentifier,Status]' --output text
aws rds wait db-snapshot-available --db-snapshot-identifier kl-reporting-before-pg18
aws rds describe-db-snapshots --db-instance-identifier kl-reporting --query 'DBSnapshots[].[SnapshotType,DBSnapshotIdentifier,Status,Encrypted]' --output text

# 3. Point-in-time restore always creates a NEW instance; pass every setting you care about
aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier kl-reporting \\
  --target-db-instance-identifier kl-reporting-pitr --use-latest-restorable-time \\
  --db-subnet-group-name kl-db-subnets --vpc-security-group-ids "$DB_SG" --no-publicly-accessible \\
  --db-parameter-group-name kl-reporting-pg17 \\
  --engine-lifecycle-support open-source-rds-extended-support-disabled \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'DBInstance.[DBInstanceIdentifier,DBInstanceStatus]' --output text
aws rds wait db-instance-available --db-instance-identifier kl-reporting-pitr
aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,MultiAZ,DeletionProtection,DBParameterGroups[0].DBParameterGroupName,EngineLifecycleSupport]' --output text

# 4. The safety nets: deletion protection, and a final snapshot unless you skip it on purpose
aws rds delete-db-instance --db-instance-identifier kl-reporting --skip-final-snapshot
aws rds delete-db-instance --db-instance-identifier kl-reporting-pitr
aws rds delete-db-instance --db-instance-identifier kl-reporting-pitr \\
  --final-db-snapshot-identifier kl-reporting-pitr-final --query 'DBInstance.DBInstanceStatus' --output text
aws rds describe-db-snapshots --query 'DBSnapshots[].[SnapshotType,DBSnapshotIdentifier]' --output text`, run: { id: 'm07-l1-restore', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **The restore window** runs from the instance's first backup to a latest restorable time that, in AWS, trails the present by up to five minutes, because transaction logs reach S3 every five minutes. Anything inside the window can be restored to the second.
- **Two kinds of snapshot.** The automated one (\`rds:kl-reporting-…\`) belongs to the backup retention and disappears with the instance; the manual one stays until you delete it and is billed as backup storage once your backups exceed the provisioned storage.
- **The restored copy is a different database.** \`kl-reporting-pitr\` is Single-AZ and unprotected, because a restore copies data, not every setting. It kept the parameter group only because the command named it; without \`--db-parameter-group-name\` AWS attaches \`default.postgres17\`. Pass \`--engine-lifecycle-support\` on every restore too: AWS defaults a CLI restore to Extended Support enabled. (The emulator copies the source's setting instead, so do not rely on what it shows.)
- **Deletion protection** refused the first delete, and RDS refused to delete without either a final snapshot or an explicit \`--skip-final-snapshot\`. Both errors are cheap insurance against a mistyped identifier at 2 a.m.
- To put a restored copy into service under the old name, rename the broken instance first, then rename the copy (\`modify-db-instance --new-db-instance-identifier\`); the endpoint follows the name.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-reporting\` keeps 7 days of automated backups. At 14:07 IST on a Tuesday someone runs \`DELETE FROM daily_store_sales;\` without a \`WHERE\` clause. At 14:20 you run \`restore-db-instance-to-point-in-time\` with \`--restore-time\` set to 14:06 IST. What do you have at 14:40?`, options: [
      { text: '`kl-reporting` still has the empty table; a new instance, for example `kl-reporting-pitr`, has the rows as they were at 14:06, and you copy them back or move the application to it.', correct: true, why: 'A point-in-time restore never changes the source. It creates a new instance from the latest snapshot before 14:06 and replays the transaction logs up to that second.' },
      { text: '`kl-reporting` itself has been rolled back to 14:06, like `RECOVER DATABASE UNTIL TIME`.', correct: false, why: 'RDS restores into a new DB instance with its own endpoint; it never rewinds the running one.' },
      { text: 'Nothing: transaction logs are uploaded once a night, so the latest possible point is last night\'s backup.', correct: false, why: 'Logs reach S3 every five minutes, so 14:06 is restorable well before 14:20.' },
      { text: 'The Multi-AZ standby still has the rows, so you fail over to it.', correct: false, why: 'The standby is replicated synchronously; the DELETE reached it in milliseconds.' }
    ] },
    { type: 'fill', prompt: `If you create an instance without a maintenance window, RDS in ap-south-1 picks 30 minutes from a block that starts at 06:00 UTC, which is ___ IST in Mumbai. When you create an instance with the AWS CLI and leave out \`--backup-retention-period\`, it keeps ___ day(s) of automated backups; the console's default is ___ days.`, answers: [['11:30', '11.30', '1130', '11:30 am', '11:30 IST'], ['1', 'one'], ['7', 'seven']], explain: `India is UTC+5:30, so the 06:00–14:00 UTC block is 11:30–19:30 IST, the middle of KiranaLoop's ordering day; set the window yourself. The API and CLI default retention is one day and the console's is seven, which is why scripts and infrastructure code should always set it.` },
    { type: 'predict', prompt: `A distributor-analytics database was created with CloudFormation in 2024: RDS for PostgreSQL 13 on db.m6gd.large (2 vCPUs), Multi-AZ DB instance, nobody has touched the Extended Support setting. Which statement is true on 26 December 2026?`, options: [
      { text: 'Since 1 March 2026 it has been charged Extended Support for 4 vCPUs, the primary and the standby, at the year 1 rate.', correct: true, why: 'PostgreSQL 13 left standard support on 28 February 2026, CloudFormation enrols by default, and the charge applies to every vCPU of every instance, standbys included.' },
      { text: 'Nothing has changed: Extended Support is opt-in, so RDS will upgrade it at the next maintenance window.', correct: false, why: 'Enrolment is the default for the API, CLI and CloudFormation; only the console leaves it off.' },
      { text: 'It is charged for 2 vCPUs, because the standby serves no traffic.', correct: false, why: 'The documentation is explicit that Extended Support charges apply to standby instances in Multi-AZ deployments.' },
      { text: 'It was stopped automatically on 1 March 2026 until someone upgrades it.', correct: false, why: 'Extended Support keeps the database running; that is the point of it, and the reason the bill grows quietly.' }
    ] }
  ],
  mistakes: [
    { mistake: `Creating databases with the CLI or infrastructure code and assuming a week of backups, because the console showed seven days.`, fix: `The API and CLI default is one day. Set \`--backup-retention-period\` explicitly (7 days or more for KiranaLoop), and use AWS Backup when you need retention beyond 35 days or copies in another account.` },
    { mistake: `Treating the Multi-AZ standby as a read replica or as protection against bad SQL.`, fix: `In a Multi-AZ DB instance the standby serves no reads and receives every change synchronously, mistakes included. Scale reads with read replicas or a Multi-AZ DB cluster, and recover from logical errors with point-in-time restore or a snapshot.` },
    { mistake: `Leaving the maintenance window at the default and getting a patch reboot at 13:00 IST.`, fix: `In ap-south-1 the default is chosen from 06:00–14:00 UTC (11:30–19:30 IST). Set \`--preferred-maintenance-window\` and \`--preferred-backup-window\` in UTC, at night in India, without overlapping.` },
    { mistake: `Letting a major version drift past its end of standard support because the database keeps working.`, fix: `Put every engine's end-of-standard-support date in the team calendar, upgrade months ahead with a blue/green deployment ({{lesson:m07-l3}}), and set \`--engine-lifecycle-support open-source-rds-extended-support-disabled\` where an automatic upgrade is acceptable.` },
    { mistake: `Restoring a snapshot or a point in time and pointing the application at the copy without checking its settings.`, fix: `A restore uses the default parameter group, Single-AZ, no deletion protection and, from the CLI, Extended Support enabled unless you pass your own values. Name the subnet group, security group, parameter group, lifecycle setting and tags in the restore command, then check them with \`describe-db-instances\` before switching traffic.` }
  ],
  production: `### Sizing and cost
Start small on Graviton and let CloudWatch decide: CPU, \`FreeableMemory\`, \`ReadIOPS\` and \`WriteIOPS\`, \`DiskQueueDepth\` and read latency tell you whether you need a bigger class, more IOPS or better queries. For the lab, a db.t4g.micro costs {{cost:rds.pg.t4g.micro.hour * 730}} a month Single-AZ and {{cost:rds.pg.t4g.micro.multiaz.hour * 730}} Multi-AZ, plus 20 GB of gp3 at {{cost:rds.gp3.gbmonth * 20}} (twice that for Multi-AZ, which stores two copies). A stopped instance pays only for storage and backups, but RDS starts it again after seven days. For a database that runs all day every day, Reserved Instances or Database Savings Plans cut the instance price.

### Security
Keep databases in isolated subnets with a security group that admits only the application's group (\`kl-db-sg\` from \`kl-app-sg\`), never \`--publicly-accessible\`. Encryption at rest is chosen at creation, ideally with a customer managed key such as \`alias/kl-app\` ({{lesson:m02-l6}}); an existing unencrypted instance is fixed by restoring into an encrypted copy. \`rds.force_ssl\` is on by default for recent PostgreSQL versions, so clients must use TLS. Master credentials live in Secrets Manager, applications use their own least-privilege users (\`kl_app\`, whose secret \`kl/orders/db\` you made in {{lesson:m02-l7}}) or IAM authentication ({{lesson:m07-l3}}).

### Operations
Send RDS events (failover, maintenance, low storage) to EventBridge and alert on them. Test restores as well as backups: a restore you have never timed is not a recovery plan. Keep at least one manual snapshot before every upgrade and delete old ones on a schedule, because snapshots outlive the instances that made them.`,
  deeper: `### How the two Multi-AZ options replicate
In a Multi-AZ DB instance, RDS replicates the primary's storage writes synchronously to the standby's volumes in the other AZ, so a commit returns only when both copies have it. That costs a little write latency and buys zero data loss on failover. The standby's engine is not open for queries.

A Multi-AZ DB cluster uses the engine's own replication instead. The writer streams changes to two reader instances in two other AZs and a commit waits for one of them to acknowledge, so the third may lag slightly. Both readers answer read-only queries through a reader endpoint, and on failover RDS promotes the reader with the most recent changes, typically in under 35 seconds. If a reader falls more than two minutes behind, a flow-control extension slows commits on the writer. Watch the \`ReplicaLag\` metric.

### Read replicas
A read replica is a separate DB instance fed by asynchronous replication, with its own endpoint and its own storage type. It serves reports and dashboards without loading the primary, can live in ap-south-2 as a disaster recovery copy, and can be promoted to a standalone database by hand, losing whatever had not replicated yet. It is not part of automatic failover.

### Why KiranaLoop keeps its own master secret
RDS can generate and rotate the master password for you (\`--manage-master-user-password\`). In December 2026 that option is not supported together with blue/green deployments, and for PostgreSQL you cannot create a read replica from an instance that uses it. The reporting database needs both, so its master password lives in \`kl/reporting/admin\`, a secret KiranaLoop owns and rotates with a Secrets Manager rotation function. For a database that will never need either feature, the managed option is simpler.`,
  interview: {
    answer: `RDS runs the engine I choose, here PostgreSQL, on managed instances: AWS handles the hardware, the OS, patching in a maintenance window I set and the backups, and I own the schema, the queries, the parameters and access. For availability I choose between a Multi-AZ DB instance, one synchronous standby with failovers of one to two minutes, and a Multi-AZ DB cluster, two readable standbys with failovers under 35 seconds, for MySQL and PostgreSQL. For recovery I keep 7 to 35 days of automated backups for point-in-time restore into a new instance, plus manual snapshots before risky changes. The database sits in isolated subnets behind a security group that admits only the application, encrypted with KMS, and I track the end-of-standard-support date so we upgrade before Extended Support charges start.`,
    followups: [
      { q: 'Multi-AZ or read replicas?', a: 'Multi-AZ is for availability: a synchronous standby that takes over the same endpoint, and in a DB instance deployment it serves no reads. Read replicas are asynchronous copies with their own endpoints for scaling reads or keeping a copy in another Region; they can lag and are promoted by hand. A Multi-AZ DB cluster gives both for MySQL and PostgreSQL.' },
      { q: 'Someone dropped a table an hour ago. What do you do?', a: 'The standby already dropped it too, so I restore to a point in time a moment before the DROP into a new instance, check it, and copy the table back with pg_dump and pg_restore, or switch the application over if the damage is wider. I do not touch production until the copy is verified, and afterwards I review who had DROP rights.' }
    ]
  },
  recall: {
    line: 'RDS: six engines, no OS access, parameter groups instead of config files. gp3 3,000 IOPS below 400 GiB, 12,000 from 400 GiB; io2 up to 256,000. Multi-AZ instance: one non-readable synchronous standby, 60–120 s; Multi-AZ cluster: two readable standbys, under 35 s, MySQL and PostgreSQL. Backups 1–35 days (CLI default 1), PITR into a new instance, logs every 5 min. Extended Support charges per vCPU after end of standard support, enrolled by default outside the console.',
    cards: [
      { front: 'Multi-AZ DB instance versus Multi-AZ DB cluster?', back: 'Instance: primary plus one synchronous standby that serves no reads; failover typically 60–120 s; all engines. Cluster: writer plus two readable standbys in three AZs, semisynchronous; failover typically under 35 s; MySQL and PostgreSQL on NVMe classes.' },
      { front: 'What does a point-in-time restore create, and how recent can it be?', back: 'A new DB instance with its own endpoint (the source is untouched), restored to any second in the retention window; the latest restorable time is usually within five minutes, because logs reach S3 every five minutes.' },
      { front: 'When does RDS Extended Support start charging, and who is enrolled?', back: 'From the day after a major version\'s RDS end of standard support, per vCPU-hour of every instance including standbys. Databases created or restored with the CLI, API or CloudFormation are enrolled unless you pass open-source-rds-extended-support-disabled; the console leaves it off.' }
    ]
  },
  quick: [
    { id: 'm07-l1-q1', type: 'single', stem: 'An order-reporting database on RDS for PostgreSQL must fail over in well under a minute after an AZ failure, and two analysts want to run read-only queries without touching the primary. Which deployment fits with the least extra work?', options: [
      { text: 'A Multi-AZ DB cluster', correct: true, why: 'Two readable standbys in other AZs serve the analysts through the reader endpoint, and failover is typically under 35 seconds.' },
      { text: 'A Multi-AZ DB instance deployment', correct: false, why: 'Its standby serves no reads and failover typically takes 60–120 seconds.' },
      { text: 'A Single-AZ instance with two read replicas', correct: false, why: 'Read replicas help the analysts, but nothing fails over automatically when the primary\'s AZ goes down.' },
      { text: 'A Single-AZ instance with automated backups every five minutes', correct: false, why: 'Backups protect data, not availability: a restore takes far longer than a minute and creates a new instance.' }
    ] },
    { id: 'm07-l1-q2', type: 'multi', stem: 'Which two statements about RDS automated backups are true? (Choose two.)', options: [
      { text: 'They combine a daily storage snapshot with transaction logs uploaded to S3 every five minutes.', correct: true, why: 'That is what allows a restore to any second within the retention period.' },
      { text: 'A point-in-time restore creates a new DB instance and leaves the source unchanged.', correct: true, why: 'You then copy data back or move the application to the new endpoint.' },
      { text: 'Retention can be set up to 90 days.', correct: false, why: 'The maximum is 35 days; use AWS Backup or manual snapshots for longer retention.' },
      { text: 'Automated backups are kept after you delete the instance, like manual snapshots.', correct: false, why: 'They are deleted with the instance unless you choose to retain them; take a final snapshot.' }
    ] },
    { id: 'm07-l1-q3', type: 'short', stem: 'What is the maximum backup retention period, in days, for RDS automated backups?', accept: ['35', '35 days', 're:^35\\s*d(ays?)?$'], explain: 'Retention is 1–35 days for DB instances (0 turns automated backups off). For longer retention use AWS Backup or manual snapshots.' }
  ],
  refs: [
    { title: 'Multi-AZ deployments for Amazon RDS (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.html' },
    { title: 'Restoring a DB instance to a specified time (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html' },
    { title: 'Amazon RDS Extended Support (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/extended-support.html' }
  ]
}]);
