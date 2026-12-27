/* Lesson 13.2: high availability and disaster recovery (RPO and RTO, the four DR strategies and their standby cost,
   KiranaLoop's tiered choice, AWS Backup plans, vaults, copies, locks and restore tests, Elastic Disaster Recovery,
   Amazon Application Recovery Controller, and how to measure a drill). Examples: AWS Backup against AWS Emulator,
   and two local Python programs (drill measurement, standby cost model). Embeds the dr-planner widget. */
COURSE.addLessons('m13', [{
  id: 'm13-l2',
  num: '13.2',
  title: 'High availability and disaster recovery',
  minutes: 60,
  label: 'Core',
  prereqs: ['m13-l1', 'm04-l1', 'm06-l3', 'm07-l9'],
  exam: ['2.2', '1.3', '4.1'],
  simple: `High availability keeps a system running through small failures, such as a lost server or Availability Zone, without anyone acting. Disaster recovery is the plan for a big failure, such as a lost Region, a corrupted table or a deleted account. It is measured by two numbers the business agrees: how much recent data you may lose (RPO) and how long customers may wait (RTO). Lower numbers need more of the system running in a second Region, which costs more every month, and only a real drill tells you the numbers you actually achieve.`,
  analogy: {
    text: `Think of a kirana shop owner planning for a fire. The cheapest plan is a photocopy of the khata (the credit ledger) taken home every night: after a fire you rent a new shop and rebuild, which takes days (backup and restore). Better is a second small godown, stocked every day but with the shutter down and no staff (pilot light). Better still, a small counter that opens every day with one helper, ready to serve at once and to hire more hands (warm standby). The most expensive plan is two full shops serving customers every day (active/active).`,
    limit: `The photocopy of a ledger cannot be damaged by a mistake made in the shop after it was taken, but a cloud replica copies a wrong delete or a corrupted record within seconds, so a replica is never a backup on its own.`
  },
  how: [
    `### High availability is not disaster recovery
**High availability (HA)** is designed into one Region: KiranaLoop already spreads its load balancer, Fargate tasks and subnets across two Availability Zones, and DynamoDB, S3 and Aurora keep copies in several AZs. HA reacts automatically and is measured as availability over time, such as 99.9% a month.

**Disaster recovery (DR)** covers rarer events that HA does not: an impaired Region or regional service, a bug that corrupts orders, ransomware, or an engineer deleting a table. DR is measured per event by two objectives that the business sets, not the architects:

- **{{term:RTO}}** (recovery time objective): the maximum acceptable delay between the interruption of service and its restoration.
- **{{term:RPO}}** (recovery point objective): the maximum acceptable time since the last data recovery point, which is how much recent data you may lose.

Ask the business what an hour without orders and fifteen minutes of lost orders cost. For KiranaLoop the answers differ by component, so the components get different strategies (tiered DR):

| Component | RPO | RTO | Why |
| --- | --- | --- | --- |
| Order API and \`kl-orders\` | 15 minutes | 1 hour | Lost orders must be re-entered by phoning stores; after an hour distributors miss the day's delivery slots |
| Storefront (static site) | 1 day | 15 minutes | The catalogue pages are rebuilt from the repository; stores browse before they order |
| Invoices bucket | 15 minutes | 4 hours | Legal records must not be lost, but stores rarely need an old invoice urgently |
| Analytics (Firehose to S3) | 1 day | 1 day | Reports can wait |`,
    { type: 'diagram', kind: 'sequence', id: 'm13-l2-d1', title: 'How RPO and RTO are measured in a failure', desc: 'Three lanes: the store app, Mumbai (the primary Region) and Hyderabad (the recovery Region). The store app writes order 001878 to Mumbai, which replicates it to Hyderabad within a second. It then writes order 001879, which Mumbai acknowledges but has not yet replicated when Mumbai fails at 10:14:05. The RPO is the time from the failure back to the newest point up to which every acknowledged write reached Hyderabad. The store app\'s requests now fail, which starts the RTO clock. The on-call engineer runs the failover runbook against Hyderabad. The first sustained successful order in Hyderabad stops the RTO clock. Order 001879 was lost and must be re-entered from the store\'s receipt.', actors: ['Store app', 'Mumbai (primary)', 'Hyderabad (recovery)'],
      steps: [
        { from: 0, to: 1, label: 'write ORD-2026-001878, acknowledged' },
        { from: 1, to: 2, label: 'replicated within a second', style: 'dashed' },
        { from: 0, to: 1, label: 'write ORD-2026-001879, acknowledged' },
        { note: '10:14:05 Mumbai fails; 001879 never reached Hyderabad', at: 1 },
        { from: 0, to: 1, label: 'requests fail: RTO clock starts' },
        { note: 'On-call engineer runs the failover runbook', at: 2 },
        { from: 0, to: 2, label: 'orders succeed: RTO clock stops' },
        { note: 'RPO: re-enter 001879 from the receipt', at: 0 }
      ] },
    `### Four strategies, one trade-off
The AWS disaster recovery whitepaper places four strategies on one scale. The first three are active/passive: the recovery Region serves no users until a failover.

| Strategy | What runs in ap-south-2 before the disaster | RPO and RTO (whitepaper scale) | Standby cost shape | At failover |
| --- | --- | --- | --- | --- |
| {{term:backup and restore}} | Only copies of backups, plus infrastructure as code ready to deploy | Hours | Backup storage and copy traffic | Deploy every stack, restore the data, scale, switch traffic |
| {{term:pilot light}} | Data replicated live; core services deployed but switched off (desired count 0, functions deployed) | Tens of minutes | Replicas and replication traffic | Switch compute on, scale it, switch traffic |
| {{term:warm standby}} | A scaled-down but fully working copy | Minutes | Replicas plus small always-on compute and load balancers | Scale up, switch traffic |
| {{term:multi-site active/active}} | Full capacity, serving users all the time | Near zero (real time) | Two production stacks | No failover: route users away from the failed Region |

Two warnings sit under every row. First, live replication copies deletes and corruption, so every strategy still keeps point-in-time backups, ideally in a locked vault. Second, a failover should use only *data plane* operations (health checks, traffic dials, routing control states, scaling in the recovery Region) and never depend on the *control plane* of the failed Region, which may be impaired too.`,
    { type: 'widget', widget: 'dr-planner', preset: 'warm-standby', caption: 'The warm standby preset: S3 with RTC, a DynamoDB global table, an Aurora Global Database secondary and one Fargate task in ap-south-2. Switch the strategy and watch RTO, the standby cost and the failover timeline change.' },
    `### KiranaLoop's choice: a pilot light with a self-healing storefront
For the order API an RPO of 15 minutes and an RTO of 1 hour point to a **pilot light**: the \`kl-orders\` table gets a global table replica in ap-south-2 ({{lesson:m07-l9}}), so data is current within seconds, and the CDK app from Module 11 deploys the order API, its functions and the Step Functions saga in ap-south-2, where they cost nothing while idle. A Route 53 failover record for the API ({{lesson:m04-l1}}) sends orders to Hyderabad once Mumbai's health check fails and the runbook has switched the Hyderabad stack on. The storefront fails over by itself: the bucket replicates to \`kl-storefront-dr-<suffix>\` with S3 Replication ({{lesson:m06-l3}}), and a CloudFront origin group ({{lesson:m04-l3}}) retries GET requests on the Hyderabad bucket when Mumbai answers with an error or times out. Nightly AWS Backup copies of \`kl-orders\` in ap-south-2 cover what replication cannot: a bad deploy that corrupts orders.`,
    { type: 'diagram', id: 'm13-l2-d2', title: 'KiranaLoop pilot light between Mumbai and Hyderabad', desc: 'Store owners reach the storefront through CloudFront and the order API through a Route 53 failover record; both are global services. In Mumbai, ap-south-1, the primary Region: the storefront bucket, the order API (HTTP API and Lambda), the kl-orders table and the backup vault kl-vault. In Hyderabad, ap-south-2, the opt-in recovery Region: the replica bucket kl-storefront-dr, a replica of kl-orders, a deployed but idle copy of the order API and the vault kl-vault-dr. S3 Replication copies the storefront bucket to its replica; CloudFront fails over GET requests to the replica on errors. The kl-orders global table replicates both ways within seconds. AWS Backup takes a nightly backup into kl-vault and copies it to kl-vault-dr. Route 53 sends API traffic to Mumbai while its health check passes and to Hyderabad after failover.', w: 4, h: 4,
      groups: [
        { label: 'Mumbai · ap-south-1 (primary)', from: [0, 1], to: [1, 3], kind: 'region' },
        { label: 'Hyderabad · ap-south-2 (recovery, opt-in)', from: [2, 1], to: [3, 3], kind: 'region' }
      ],
      nodes: [
        { id: 'users', label: 'Store owners', icon: 'users', at: [0, 0] },
        { id: 'cf', label: 'CloudFront', sub: 'global, origin group', icon: 'cdn', at: [1, 0] },
        { id: 'dns', label: 'Route 53', sub: 'global, API failover record', icon: 'dns', at: [2, 0] },
        { id: 'site', label: 'kl-storefront-<suffix>', sub: 'primary origin', icon: 'bucket', at: [1, 1] },
        { id: 'site2', label: 'kl-storefront-dr-<suffix>', sub: 'secondary origin', icon: 'bucket', at: [2, 1] },
        { id: 'api', label: 'Order API', sub: 'HTTP API + Lambda', icon: 'function', at: [0, 2], tone: 'accent' },
        { id: 'ddb', label: 'kl-orders', sub: 'global table', icon: 'table', at: [1, 2] },
        { id: 'ddb2', label: 'kl-orders replica', sub: 'accepts writes', icon: 'table', at: [2, 2] },
        { id: 'api2', label: 'Order API (idle)', sub: 'deployed by the CDK app', icon: 'function', at: [3, 2], tone: 'muted' },
        { id: 'vault', label: 'kl-vault', sub: 'nightly backups', icon: 'backup', at: [1, 3] },
        { id: 'vault2', label: 'kl-vault-dr', sub: 'copies, locked', icon: 'backup', at: [2, 3] }
      ],
      edges: [
        { from: 'users', to: 'cf', label: 'GET pages' },
        { from: 'users', to: 'dns', label: 'POST /orders' },
        { from: 'cf', to: 'site' },
        { from: 'cf', to: 'site2', style: 'dashed', label: 'on 5xx or timeout' },
        { from: 'site', to: 'site2', label: 'S3 Replication' },
        { from: 'dns', to: 'api', label: 'API: primary' },
        { from: 'dns', to: 'api2', style: 'dashed', label: 'API: after failover' },
        { from: 'api', to: 'ddb' },
        { from: 'api2', to: 'ddb2', style: 'dashed' },
        { from: 'ddb', to: 'ddb2', dir: '<->', label: 'seconds' },
        { from: 'ddb', to: 'vault', label: 'nightly' },
        { from: 'vault', to: 'vault2', label: 'copy' }
      ] },
    { type: 'widget', widget: 'dr-planner', preset: 'kl-default', caption: 'KiranaLoop\'s design in the DR planner. Which data store sets the RPO, and what is the largest step in the RTO?' },
    `### AWS Backup: plans, vaults, copies and locks
{{term:AWS Backup}} manages backups of many services in one place. A **backup vault** is an encrypted container for recovery points, with its own KMS key and access policy. A **backup plan** has rules: a schedule (cron with a time zone), a backup window, a lifecycle (delete after N days; cold storage for supported resources, kept there at least {{fact:values.awsBackup.coldMinDays}}) and **copy actions** that send each recovery point to a vault in another Region. A **backup selection** picks resources by tag or ARN, with an IAM role that AWS Backup assumes.

- **DynamoDB** needs AWS Backup's advanced features for cross-Region copies; they are on by default for accounts that started using AWS Backup after November 2021. The first copy to a Region is full, later ones incremental. Warm storage costs {{price:ddb.backup.gbmonth}}; each copy to Hyderabad {{price:backup.copy.ddb.gb}}.
- **Cross-account copies**, the strongest protection against a compromised account, need both accounts in one AWS organisation: on this course, the Paid plan (lesson {{lesson:m13-l3}}).
- **Vault Lock** in *governance mode* can be removed with IAM permission; in *compliance mode* it becomes immutable after a grace time of at least {{fact:values.awsBackup.lockGraceMinDays}}, so not even the root user can delete recovery points early. A *logically air-gapped vault* has a compliance-mode lock built in and can be shared to another account for recovery.
- **Restore testing** restores recovery points on a schedule, times and optionally validates them, then deletes the restored resources, at {{price:backup.restoretest.each}} plus the restore.

### Elastic Disaster Recovery and ARC, for awareness
**{{term:AWS Elastic Disaster Recovery}}** (AWS DRS) replicates whole servers (from a data centre, another cloud or EC2) block by block into a cheap staging area and launches recovery instances in minutes: a pilot light for servers, with RPO in seconds and RTO in minutes according to AWS, for {{price:drs.server.hour}} per replicating server plus staging disks. KiranaLoop runs no servers that need it; the Java and Oracle system in the migration lesson would.

**{{term:Amazon Application Recovery Controller}} (ARC)**, formerly Route 53 Application Recovery Controller, groups recovery tools. *Zonal shift* moves load balancer traffic away from one impaired AZ for up to {{fact:values.arc.zonalShiftMaxDays}}, and *zonal autoshift* lets AWS do it for you; both have no charge. *Routing control* gives you highly available on/off switches for DNS failover with safety rules, but its cluster costs {{price:arc.cluster.hour}}. *Region switch* runs a multi-Region recovery plan across accounts for {{price:arc.regionswitch.plan.month}}. Readiness check is no longer open to new customers.

### Testing DR for real
A plan that has never run is a hypothesis. A **drill** (a game day) fails the primary on purpose and measures what happens: a probe writes an order and reads the health endpoint every second; **RTO** runs from the first failed probe to the start of sustained success, and **RPO** is the failure time minus the newest point up to which every acknowledged write reached the recovery Region. Then you **fail back**: bring the data written in Hyderabad home, move traffic and turn replication around. AWS Fault Injection Service offers scenarios such as *AZ Availability: Power Interruption* and *Cross-Region: Connectivity*. This module's lab runs KiranaLoop's drill.`
  ],
  examples: [
    {
      title: 'Back up kl-orders with a copy in Hyderabad, then prove the restore',
      intro: `Real output from AWS Emulator. A hidden setup step enabled the opt-in Region ap-south-2, created \`kl-orders\` with the tag \`backup=daily\` and three orders, and created the role \`kl-backup-role\`, which trusts \`backup.amazonaws.com\` and has the two AWS managed policies AWS Backup needs (\`AWSBackupServiceRolePolicyForBackup\` and \`AWSBackupServiceRolePolicyForRestores\`). You build the vaults and the plan, run a backup and a copy without waiting for the schedule, restore a test table and lock the Hyderabad vault.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. One vault per Region: Mumbai for the backups, Hyderabad for the copies
aws backup create-backup-vault --backup-vault-name kl-vault \\
  --backup-vault-tags project=kiranaloop,lab=m13,owner=purvam --query BackupVaultArn --output text
DR_VAULT=$(aws backup create-backup-vault --region ap-south-2 --backup-vault-name kl-vault-dr \\
  --backup-vault-tags project=kiranaloop,lab=m13,owner=purvam --query BackupVaultArn --output text)
echo "$DR_VAULT"
# 2. The plan: every night at 02:30 India time, keep 35 days, copy each recovery point to Hyderabad
cat > kl-daily.json <<JSON
{
  "BackupPlanName": "kl-daily",
  "Rules": [{
    "RuleName": "nightly-with-dr-copy",
    "TargetBackupVaultName": "kl-vault",
    "ScheduleExpression": "cron(30 2 * * ? *)",
    "ScheduleExpressionTimezone": "Asia/Kolkata",
    "StartWindowMinutes": 60,
    "CompletionWindowMinutes": 240,
    "Lifecycle": { "DeleteAfterDays": 35 },
    "RecoveryPointTags": { "project": "kiranaloop" },
    "CopyActions": [{ "DestinationBackupVaultArn": "$DR_VAULT", "Lifecycle": { "DeleteAfterDays": 35 } }]
  }]
}
JSON
PLAN_ID=$(aws backup create-backup-plan --backup-plan file://kl-daily.json --backup-plan-tags project=kiranaloop --query BackupPlanId --output text)
aws backup get-backup-plan --backup-plan-id "$PLAN_ID" \\
  --query 'BackupPlan.Rules[0].{Schedule:ScheduleExpression,Zone:ScheduleExpressionTimezone,KeepDays:Lifecycle.DeleteAfterDays,CopyTo:CopyActions[0].DestinationBackupVaultArn}'
# 3. What to back up: every resource tagged backup=daily, with a role AWS Backup can assume
ROLE=$(aws iam get-role --role-name kl-backup-role --query Role.Arn --output text)
aws backup create-backup-selection --backup-plan-id "$PLAN_ID" --backup-selection "{\\"SelectionName\\":\\"tagged-daily\\",\\"IamRoleArn\\":\\"$ROLE\\",\\"ListOfTags\\":[{\\"ConditionType\\":\\"STRINGEQUALS\\",\\"ConditionKey\\":\\"backup\\",\\"ConditionValue\\":\\"daily\\"}]}" > /dev/null
aws backup list-backup-selections --backup-plan-id "$PLAN_ID" --query 'BackupSelectionsList[].[SelectionName,IamRoleArn]' --output text
# 4. Do not wait for 02:30: back up kl-orders now, then copy the recovery point to Hyderabad
TABLE=$(aws dynamodb describe-table --table-name kl-orders --query Table.TableArn --output text)
JOB=$(aws backup start-backup-job --backup-vault-name kl-vault --resource-arn "$TABLE" --iam-role-arn "$ROLE" --lifecycle DeleteAfterDays=35 --query BackupJobId --output text)
until [ "$(aws backup describe-backup-job --backup-job-id "$JOB" --query State --output text)" = COMPLETED ]; do sleep 1; done
RP=$(aws backup describe-backup-job --backup-job-id "$JOB" --query RecoveryPointArn --output text)
COPY=$(aws backup start-copy-job --recovery-point-arn "$RP" --source-backup-vault-name kl-vault --destination-backup-vault-arn "$DR_VAULT" --iam-role-arn "$ROLE" --lifecycle DeleteAfterDays=35 --query CopyJobId --output text)
until [ "$(aws backup describe-copy-job --copy-job-id "$COPY" --query CopyJob.State --output text)" = COMPLETED ]; do sleep 1; done
aws backup list-recovery-points-by-backup-vault --region ap-south-2 --backup-vault-name kl-vault-dr \\
  --query 'RecoveryPoints[].{Resource:ResourceName,Type:ResourceType,Status:Status,DeleteAfterDays:Lifecycle.DeleteAfterDays}' --output table
# 5. A backup you have never restored is a hope: restore a test table, count the items, delete it
RJ=$(aws backup start-restore-job --recovery-point-arn "$RP" --iam-role-arn "$ROLE" --resource-type DynamoDB --metadata targetTableName=kl-orders-restore-test --query RestoreJobId --output text)
until aws backup describe-restore-job --restore-job-id "$RJ" --query Status --output text | grep -qE 'COMPLETED|FAILED|ABORTED'; do sleep 1; done
aws backup describe-restore-job --restore-job-id "$RJ" --query '{Status:Status,CreatedResource:CreatedResourceArn}'
aws dynamodb scan --table-name kl-orders-restore-test --select COUNT --query Count
aws dynamodb delete-table --table-name kl-orders-restore-test --query TableDescription.TableStatus --output text
# 6. Lock the Hyderabad vault in compliance mode: immutable once the 3-day grace time ends
aws backup put-backup-vault-lock-configuration --region ap-south-2 --backup-vault-name kl-vault-dr \\
  --min-retention-days 7 --max-retention-days 400 --changeable-for-days 3
aws backup describe-backup-vault --region ap-south-2 --backup-vault-name kl-vault-dr \\
  --query '{Locked:Locked,MinDays:MinRetentionDays,MaxDays:MaxRetentionDays,ImmutableFrom:LockDate}'`, run: { id: 'm13-l2-backup', env: 'emulator', transcript: true, normalize: [['"ImmutableFrom": "[^"]+"', '"ImmutableFrom": "<grace time end>"']], setup: `aws account enable-region --region-name ap-south-2
for i in $(seq 1 30); do [ "$(aws account get-region-opt-status --region-name ap-south-2 --query RegionOptStatus --output text)" = ENABLED ] && break; sleep 1; done
aws dynamodb create-table --table-name kl-orders --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE --billing-mode PAY_PER_REQUEST --tags Key=project,Value=kiranaloop Key=backup,Value=daily > /dev/null
aws dynamodb wait table-exists --table-name kl-orders
for i in 5 6 7; do aws dynamodb put-item --table-name kl-orders --item "{\\"PK\\":{\\"S\\":\\"STORE#ST-PUN-0042\\"},\\"SK\\":{\\"S\\":\\"ORDER#2026-12-23#ORD-2026-00018$i\\"},\\"totalInr\\":{\\"N\\":\\"$((i*1250))\\"}}"; done
printf '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"backup.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > backup-trust.json
aws iam create-role --role-name kl-backup-role --assume-role-policy-document file://backup-trust.json > /dev/null
aws iam attach-role-policy --role-name kl-backup-role --policy-arn arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForBackup
aws iam attach-role-policy --role-name kl-backup-role --policy-arn arn:aws:iam::aws:policy/service-role/AWSBackupServiceRolePolicyForRestores` } },
        { label: 'Check the DynamoDB setting', lang: 'bash', code: `# In your account: both values must be true for cross-Region copies of DynamoDB backups
aws backup describe-region-settings \\
  --query '{Managed:ResourceTypeManagementPreference.DynamoDB,OptIn:ResourceTypeOptInPreference.DynamoDB}'
# If either is false:
aws backup update-region-settings --resource-type-opt-in-preference DynamoDB=true \\
  --resource-type-management-preference DynamoDB=true`, illustrative: 'AWS Emulator returns NotImplemented for DescribeRegionSettings; run it in your account, where accounts that started with AWS Backup after November 2021 already have both settings on' }
      ],
      after: `What to notice:

- **The plan holds no data; the vaults do.** The rule's \`CopyActions\` point at the Hyderabad vault's ARN, so every nightly recovery point is copied automatically. The on-demand copy job did the same thing at once, and the Hyderabad vault now lists a COMPLETED recovery point for \`kl-orders\` with its own 35-day lifecycle.
- **The restore created a new table** (\`kl-orders-restore-test\`) with all three orders. AWS Backup never overwrites the source; your runbook decides whether to point the application at the restored table or copy items back. Restore testing does this on a schedule and deletes the table afterwards.
- **The lock has a date.** Until \`ImmutableFrom\`, three days ahead, you can still change or remove the compliance-mode lock; after it, recovery points stay until their lifecycle ends, even if an attacker gets administrator access. Set retention carefully first: a locked vault cannot be emptied early, and you pay for what it holds.
- **Fidelity.** The emulator finishes backup, copy and restore jobs in seconds and does not check KMS keys. In AWS, a first copy of a large table takes longer, and you can restore the copied recovery point directly in ap-south-2; the emulator cannot (it looks for the source table in that Region), which is why the test restore ran in ap-south-1.`
    },
    {
      title: 'Measure a drill, then price each strategy',
      intro: `Two local Python programs, no AWS calls. The first measures RTO and RPO with the same rules as the lab's calculator: from a per-second probe log and from the orders found in Hyderabad after the failover. Its data is made up for this example and reduced to one HTTP status a second; the lab's probe logs a web check and an order write every second. The second turns KiranaLoop's planning figures into the monthly quantities each strategy bills in ap-south-2; the table after the run converts them into money.`,
      tabs: [
        { label: 'measure_drill.py', lang: 'python', code: `"""Measure RTO and RPO from a DR drill: a probe log and the order IDs found in the recovery Region.

The sample data is made up for this example and keeps only what the two measurements need:
one check a second as (time, HTTP status), and the orders the probe wrote to kl-orders in Mumbai,
each with the time Mumbai acknowledged it. The M13 lab's probe.sh logs more on each line (epoch
seconds, IST time, kind and details, such as "web 200 mumbai beat=41 0.027012s" or
"order ap-south-1 ok ORD-2026-900037 seq=37"), and the lab's rto-rpo.py applies the same two
rules to those lines.
"""
from datetime import datetime, timedelta

T = lambda s: datetime.fromisoformat("2026-12-28T" + s + "+05:30")

# Probe log, run-length encoded to keep the example short: (first second, how many seconds, status)
SEGMENTS = [("10:12:00", 125, 200),   # Mumbai healthy
            ("10:14:05", 95, 0),      # connections time out: the drill blocked Mumbai at 10:14:05
            ("10:15:40", 960, 503),   # CloudFront and the API answer 503 while the team decides and fails over
            ("10:31:40", 2, 200),     # Hyderabad answers...
            ("10:31:42", 1, 502),     # ...one warm-up error...
            ("10:31:43", 180, 200)]   # ...then steady success
probe = []
for start, seconds, status in SEGMENTS:
    for i in range(seconds):
        probe.append((T(start) + timedelta(seconds=i), status))

# Orders written in Mumbai in the last minute before the failure, and those found in Hyderabad afterwards
written = {f"ORD-2026-00{n}": T("10:13:45") + timedelta(seconds=2 * (n - 1871)) for n in range(1871, 1881)}
found_in_hyderabad = set(written) - {"ORD-2026-001879"}   # replicated out of order: 001880 arrived, 001879 did not
FAILURE = T("10:14:05")

def rto(log, sustained=30):
    """From the first failed probe to the start of the first run of \`sustained\` successes after it."""
    first_fail = next(t for t, s in log if s != 200)
    run, start = 0, None
    for t, s in log:
        if t <= first_fail:
            continue
        if s == 200:
            run, start = run + 1, start or t
            if run == sustained:
                return first_fail, start, start - first_fail
        else:
            run, start = 0, None
    raise ValueError("the service never recovered in this log")

def rpo(acknowledged, replicated, failure):
    """The recovery point is the newest write such that it and every earlier write reached the replica."""
    lost = sorted((t, o) for o, t in acknowledged.items() if o not in replicated)
    newest_safe = max(t for o, t in acknowledged.items() if not lost or t < lost[0][0])
    return newest_safe, failure - newest_safe, [o for _, o in lost]

first_fail, back, rto_value = rto(probe)
point, rpo_value, lost = rpo(written, found_in_hyderabad, FAILURE)
print(f"first failed probe   {first_fail:%H:%M:%S}")
print(f"steady success from  {back:%H:%M:%S} (30 healthy seconds in a row)")
print(f"measured RTO         {rto_value}  -> target 1:00:00 {'met' if rto_value <= timedelta(hours=1) else 'MISSED'}")
print(f"recovery point       {point:%H:%M:%S} (every order up to here is in Hyderabad)")
print(f"measured RPO         {rpo_value}  -> target 0:15:00 {'met' if rpo_value <= timedelta(minutes=15) else 'MISSED'}")
print(f"orders to re-enter   {', '.join(lost)} (acknowledged in Mumbai, never replicated)")
outage = [s for t, s in probe if first_fail <= t < back]
print(f"probes during outage {len(outage)}: {outage.count(0)} timeouts, {outage.count(503)} x 503, {outage.count(200)} x 200, {outage.count(502)} x 502")`, run: { id: 'm13-l2-measure', env: 'python', filename: 'measure_drill.py' } },
        { label: 'standby_cost.py', lang: 'python', code: `"""What KiranaLoop's recovery Region (ap-south-2) bills each month while Mumbai is healthy, per DR strategy.

Prints billable quantities per AWS price; the table under the example turns them into USD with the
course's checked prices. Sizes are KiranaLoop's planning figures for its first year (assumptions, not
measurements): adjust them and re-run.
"""
HOURS = 730                 # hours in an average month
TABLE_GB = 20               # kl-orders
WRITES_M = 3.0              # million write request units a month (orders, stock updates, index writes)
BACKUP_GB = 27              # nightly incremental backups kept 35 days: about one full copy plus changes
BACKUP_COPY_GB = 6          # copied to Hyderabad each month after the first full copy
S3_GB = 102                 # storefront 2 GB, product images 40 GB, invoices 60 GB
S3_NEW_GB = 8               # new or changed objects a month
S3_NEW_OBJECTS_K = 150      # thousands of new objects a month
TASK_VCPU, TASK_GB, TASKS_PROD = 0.5, 1, 2   # the catalogue service on Fargate (Arm) in Mumbai

backups = {"ddb.backup.gbmonth": BACKUP_GB, "backup.copy.ddb.gb": BACKUP_COPY_GB}
live_data = {"s3.standard.gbmonth": S3_GB, "s3.put.1k": S3_NEW_OBJECTS_K,
             "data.interregion.gb": S3_NEW_GB,   # S3 Replication only: global tables pay no transfer
             "ddb.storage.gbmonth": TABLE_GB, "ddb.global.rwru.million": WRITES_M}

def front_door():   # an ALB in two AZs, with its two public IPv4 addresses
    return {"elb.alb.hour": HOURS, "vpc.ipv4.hour": 2 * HOURS}

def tasks(n):
    return {"fargate.vcpu.hour.arm": n * TASK_VCPU * HOURS, "fargate.gb.hour.arm": n * TASK_GB * HOURS}

def merge(*parts):
    out = {}
    for p in parts:
        for k, v in p.items():
            out[k] = out.get(k, 0) + v
    return out

STRATEGIES = {
    "Backup and restore": merge(backups, {"backup.warm.gbmonth": S3_GB, "backup.copy.s3.gb": S3_NEW_GB}),
    "Pilot light": merge(backups, live_data),
    "Warm standby": merge(backups, live_data, front_door(), tasks(1)),
    "Multi-site active/active": merge(backups, live_data, front_door(), tasks(TASKS_PROD)),
}
for name, q in STRATEGIES.items():
    print(name)
    for price_id, qty in q.items():
        print(f"   {price_id:<26}{qty:>9g}")`, run: { id: 'm13-l2-standby', env: 'python', filename: 'standby_cost.py' } }
      ],
      after: `**The drill.** RTO is measured from the first failed probe (10:14:05) to the start of steady success (10:31:43): 17 minutes 38 seconds, well inside the 1-hour target. Most of it was the 503 phase, which is the team confirming the failure and running the runbook; the switch itself took seconds. RPO is 6 seconds, not 4: order 001880 reached Hyderabad but 001879 did not, because replication does not keep the order of different items, so the recovery point is the last moment *before the first missing write*. Order 001879 must be re-entered, which is why the probe writes known order IDs instead of only reading.

**The standby bill.** Prices in Hyderabad for every item below were the same as in Mumbai when checked, so the table uses the course's ap-south-1 prices; the 25 GB of free DynamoDB storage per Region is not subtracted, because other tables may use it. Only S3 Replication pays inter-Region transfer: DynamoDB charges no cross-Region data transfer for replicating a global table, only the replicated writes and the replica's storage.

| Strategy | ap-south-2 per month while Mumbai is healthy | What you get |
| --- | --- | --- |
| Backup and restore | {{cost:ddb.backup.gbmonth * 27 + backup.copy.ddb.gb * 6 + backup.warm.gbmonth * 102 + backup.copy.s3.gb * 8}} | RPO up to a day (nightly copies), RTO hours |
| Pilot light | {{cost:ddb.backup.gbmonth * 27 + backup.copy.ddb.gb * 6 + s3.standard.gbmonth * 102 + s3.put.1k * 150 + data.interregion.gb * 8 + ddb.storage.gbmonth * 20 + ddb.global.rwru.million * 3}} | RPO seconds, RTO tens of minutes (KiranaLoop's choice) |
| Warm standby | {{cost:ddb.backup.gbmonth * 27 + backup.copy.ddb.gb * 6 + s3.standard.gbmonth * 102 + s3.put.1k * 150 + data.interregion.gb * 8 + ddb.storage.gbmonth * 20 + ddb.global.rwru.million * 3 + elb.alb.hour * 730 + vpc.ipv4.hour * 1460 + fargate.vcpu.hour.arm * 365 + fargate.gb.hour.arm * 730}} | RPO seconds, RTO minutes |
| Multi-site active/active | {{cost:ddb.backup.gbmonth * 27 + backup.copy.ddb.gb * 6 + s3.standard.gbmonth * 102 + s3.put.1k * 150 + data.interregion.gb * 8 + ddb.storage.gbmonth * 20 + ddb.global.rwru.million * 3 + elb.alb.hour * 730 + vpc.ipv4.hour * 1460 + fargate.vcpu.hour.arm * 730 + fargate.gb.hour.arm * 1460}} | Near-zero RTO, plus conflict handling for writes |

Two surprises. Backup and restore is not free: AWS Backup storage for S3 ({{price:backup.warm.gbmonth}}) costs more per GB than a replica in S3 Standard ({{price:s3.standard.gbmonth}}), although backups keep point-in-time versions and can be locked. And because KiranaLoop's API is serverless, a pilot light costs little more than backups, while warm standby jumps because a load balancer and its addresses bill every hour. For a fleet of large instances the gaps would be far wider, which is why the strategy is chosen per component.`
    }
  ],
  tryIt: [
    { type: 'widget', widget: 'dr-planner', preset: 'pilot-light', prompt: `The preset is a pilot light with an RDS read replica and an Auto Scaling group at zero. Note the RTO range and the monthly standby cost, then switch the strategy to warm standby and to backup and restore. Why does warm standby barely change the RTO here, and why is the RPO the same for all three?`, model: `Warm standby raises the standby cost but leaves the RTO almost unchanged (about 17 to 82 minutes in the planner), because the slowest steps are not the compute: the manual decision (up to 30 minutes) and promoting the RDS read replica (up to 30 minutes, an estimate) dominate. Backup and restore stretches the RTO to hours because the stacks must be deployed and the data restored. The RPO does not depend on the strategy at all: it is set by the data stores, here S3 replication without RTC (up to about 3 hours in the planner's estimate). Fix the RPO with RTC and the RTO with an agreed failover trigger before paying for warm capacity.` },
    { type: 'widget', widget: 'dr-planner', preset: 'payments-rpo-1min', prompt: `A payments ledger may lose at most one minute of data and must be back within 15 minutes. Does the preset's warm standby meet both targets? Which step breaks the RTO, and which change finally meets it?`, model: `The RPO meets the target (1 to 60 seconds: Aurora Global Database and a DynamoDB global table), but the RTO (about 12 to 53 minutes) may miss 15 minutes. The largest step is the manual decision to fail over. Switching to an automatic decision halves the RTO (about 6.5 to 24 minutes), but verification still pushes it past 15 minutes. Only multi-site active/active, where both Regions already serve traffic, brings it to about 1.5 to 7.5 minutes, and the planner shows the higher standby cost that buys it. For a 15-minute RTO the real fix is that no human decision and no cold component sits on the critical path.` },
    { type: 'predict', prompt: `A support engineer runs a clean-up script against the wrong prefix and deletes 2,000 order items from \`kl-orders\` in Mumbai at 15:20. The global table replica in Hyderabad is healthy and current. What is the fastest correct recovery?`, options: [
      { text: 'Restore kl-orders with point-in-time recovery to 15:19 into a new table, then copy the deleted items back (or switch the application to the restored table).', correct: true, why: 'PITR keeps every second for up to 35 days, so the table as it was at 15:19 still exists. A restore always creates a new table; the runbook copies the missing items back.' },
      { text: 'Fail over to the Hyderabad replica, which still has the items.', correct: false, why: 'Global tables replicate deletes within about a second. The items vanished from Hyderabad too; replication is not a backup.' },
      { text: 'Restore last night\'s AWS Backup copy over the table.', correct: false, why: 'It works, but loses every order written since 02:30 and AWS Backup restores into a new table, not over the old one. PITR gives a far better recovery point.' },
      { text: 'Nothing is needed: DynamoDB keeps deleted items for 35 days.', correct: false, why: 'DynamoDB keeps a backup of a deleted *table* when PITR is on, not deleted items. The items are recovered only by a restore.' }
    ] }
  ],
  mistakes: [
    { mistake: `Treating a replica (a global table, S3 Replication) as the backup.`, fix: `Replicas copy deletes, overwrites and corruption within seconds. Keep point-in-time backups as well: DynamoDB PITR, S3 versioning with Object Lock, and AWS Backup copies in a locked vault, ideally in a separate account once you have an organisation.` },
    { mistake: `A failover runbook that needs the failed Region: editing resources in Mumbai, or creating the load balancer and roles in Hyderabad during the event.`, fix: `Pre-provision what the failover needs and switch with data plane actions: health checks, routing controls, traffic dials and scaling in the recovery Region. Deploy the CDK app to ap-south-2 continuously so drift is caught early.` },
    { mistake: `Replicating the data but forgetting everything else the application needs in the recovery Region.`, fix: `Keep a checklist: infrastructure code, container images (ECR replication), secrets (replica secrets), KMS keys (multi-Region keys), parameters, service quotas, alarms, DNS records, people's access and the CI/CD pipeline. A drill finds the missing piece; a real disaster finds it too late.` },
    { mistake: `Never testing the plan, or testing only the failover and not the failback.`, fix: `Run a drill at least twice a year and after major changes: measure RTO and RPO, then fail back and reverse replication. Record the results in the Well-Architected review as a new milestone.` },
    { mistake: `Giving every component the same strategy, usually the most expensive one.`, fix: `Tier by business impact. KiranaLoop runs a pilot light for orders, an origin group for the storefront and nightly backups for analytics. Active/active is for components whose RTO truly cannot wait and whose writes can handle conflicts.` }
  ],
  production: `### Owning recovery
A DR plan is a runbook with one owner and one trigger: who declares a disaster, on what evidence, and which single command or automation starts the failover. Practise the human part; in most drills the decision takes longer than the technology. Tell stores and distributors what happened in plain language, and expect duplicate orders after a failover: idempotency keys from Module 8 are part of the DR design.

### Watching the RPO every day
Do not wait for a drill to learn that replication is behind. Alarm on DynamoDB \`ReplicationLatency\`, on S3 replication metrics (bytes and operations pending), on failed AWS Backup and copy jobs (EventBridge events to SNS) and on the age of the newest recovery point in \`kl-vault-dr\`. These alarms are your evidence for the Well-Architected question on backups.

### Accounts and cost
Large organisations keep backup copies in a separate account in a Business Continuity OU, so a compromised production account cannot delete them; on the Free plan that is not possible, so KiranaLoop relies on Vault Lock. Check service quotas in the recovery Region before you need them: new Regions start with default quotas, not the raised ones from Mumbai. Price the standby per component, as in the second example, and revisit it when the architecture changes; a pilot light that quietly grew a load balancer and two tasks is a warm standby on the bill without the tested failover.`,
  deeper: `### Static stability and the control plane
A *statically stable* design keeps working through a failure without having to make changes, because the capacity it needs already exists. In one Region that means enough capacity in the remaining AZs if one is lost. Across Regions it means the recovery Region does not depend on Mumbai's control plane: Route 53's record changes and health check *configuration* run in us-east-1 (lesson 4.1), but health check evaluation and DNS answers are data plane, so a pre-configured failover record works even when you cannot edit anything. ARC routing controls are built on the same idea: their clusters have redundant Regional endpoints, so you can still flip a switch when one Region is impaired.

### Writes in active/active
DynamoDB global tables in multi-Region eventual consistency resolve concurrent writes to the same item with last writer wins, so two Regions updating the same stock item can lose an update. Active/active designs either give each record one home Region (stores in Pune write to Mumbai, stores in Hyderabad to Hyderabad), use conditional writes with idempotency keys, or choose multi-Region strong consistency, which ap-south-2 does not offer today ({{lesson:m07-l9}}). Aurora Global Database has one writer Region; secondaries forward writes or wait for a failover.

### RTO is not MTTR
Mean time to recovery averages many incidents; RTO is a promise for one disaster. Measure both, but plan DR against the worst credible case: the drill's numbers, plus time for the decision at 3 a.m.

### Other tools
AWS Resilience Hub assesses an application against RTO and RPO targets and suggests improvements. Aurora PostgreSQL global databases can enforce an RPO bound (\`rds.global_db_rpo\`), pausing writes if the secondary falls behind. Fault Injection Service's *Cross-Region: Connectivity* scenario blocks traffic and pauses replication to a destination Region, which is the closest thing to a real Regional failure you can run safely.`,
  interview: {
    answer: `RPO is how much recent data the business can afford to lose, measured as time back to the last good recovery point; RTO is how long the service may be down. Both are business decisions, and I set them per component. Then I pick a strategy. Backup and restore copies backups to another Region and rebuilds from code: hours, and cheapest. Pilot light replicates data live and keeps the application deployed but switched off: tens of minutes, paying mainly for replicas. Warm standby runs a small working copy: minutes, plus always-on compute. Active/active serves from both Regions: near zero, at the cost of a second production stack and with write conflicts to handle. I always keep point-in-time backups, because replication copies mistakes, and I prove the numbers in a drill.`,
    followups: [
      { q: 'A payments service needs an RPO of one minute. What would you use?', a: 'Asynchronous replication measured in seconds: Aurora Global Database or a DynamoDB global table, with an alarm on replication lag, plus PITR for corruption. If the RPO had to be zero, I would need synchronous replication, such as DynamoDB multi-Region strong consistency in three supported Regions, at the cost of write latency.' },
      { q: 'How do you know your DR plan works?', a: 'By running it. A drill blocks the primary, a probe measures RTO and the data in the recovery Region gives the RPO, then we fail back. AWS Backup restore testing proves the backups on a schedule. The measured numbers, not the design, go into the review.' }
    ]
  },
  recall: {
    line: 'RPO = data you may lose (time back to the last good copy); RTO = time until service returns. Backup and restore (hours, $), pilot light (tens of minutes, $$), warm standby (minutes, $$$), active/active (near zero, $$$$). Replicas are not backups. Prove it in a drill.',
    cards: [
      { front: 'Define RPO and RTO.', back: 'RPO: the maximum acceptable time since the last data recovery point (how much data you may lose). RTO: the maximum acceptable delay between interruption and restoration of service.' },
      { front: 'What runs in the recovery Region for each DR strategy?', back: 'Backup and restore: backup copies only. Pilot light: live data replicas, application deployed but off. Warm standby: a scaled-down working copy. Active/active: full capacity serving users.' },
      { front: 'Why is a global table or S3 replica not a backup?', back: 'It replicates deletes, overwrites and corruption within seconds. Keep PITR, versioning with Object Lock, or AWS Backup copies in a locked vault as well.' },
      { front: 'What do ARC zonal shift and routing control do, and what do they cost?', back: 'Zonal shift moves load balancer traffic away from an impaired AZ (up to three days, no charge). Routing control gives on/off switches for multi-Region DNS failover; its cluster is billed per hour.' }
    ]
  },
  quick: [
    { id: 'm13-l2-q1', type: 'single', stem: 'The analytics team accepts losing up to a day of data and being down for a day, and wants the lowest standby cost. Which strategy fits?', options: [
      { text: 'Backup and restore', correct: true, why: 'Copies of backups in the recovery Region and infrastructure as code meet hours-to-a-day objectives for the least money.' },
      { text: 'Pilot light', correct: false, why: 'Live replication pays for an RPO of seconds that analytics does not need.' },
      { text: 'Warm standby', correct: false, why: 'Always-on compute for an RTO of minutes is wasted on reports that can wait a day.' },
      { text: 'Multi-site active/active', correct: false, why: 'The most expensive option, for near-zero objectives nobody asked for.' }
    ] },
    { id: 'm13-l2-q2', type: 'multi', stem: 'Which of these protect kl-orders against an accidental mass delete? (Choose two.)', options: [
      { text: 'DynamoDB point-in-time recovery', correct: true, why: 'Restore the table to the second before the delete into a new table.' },
      { text: 'AWS Backup copies in a vault with Vault Lock', correct: true, why: 'Recovery points that nobody can delete early, at the cost of a recovery point up to a day old.' },
      { text: 'A global table replica in ap-south-2', correct: false, why: 'The delete replicates to the replica within about a second.' },
      { text: 'A Route 53 failover record for the order API', correct: false, why: 'It moves traffic; it protects no data.' }
    ] },
    { id: 'm13-l2-q3', type: 'short', stem: 'Which ARC capability temporarily moves load balancer traffic away from one impaired Availability Zone, at no extra charge?', accept: ['zonal shift', 'ARC zonal shift', 'a zonal shift', 're:^(arc )?zonal (shift|autoshift)$'], explain: 'Zonal shift (or zonal autoshift, where AWS starts it) moves traffic to the healthy AZs for up to three days; both have no charge.' }
  ],
  refs: [
    { title: 'Disaster Recovery of Workloads on AWS: disaster recovery options in the cloud', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html' },
    { title: 'AWS Backup: creating backup copies across AWS Regions', url: 'https://docs.aws.amazon.com/aws-backup/latest/devguide/cross-region-backup.html' },
    { title: 'What is ARC? (Amazon Application Recovery Controller)', url: 'https://docs.aws.amazon.com/r53recovery/latest/dg/what-is-route53-recovery.html' }
  ]
}]);
