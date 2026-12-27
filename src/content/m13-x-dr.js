/* The dr cheat sheet (A11: "DR strategies"): the four strategies with RPO and RTO ranges, what runs in the recovery
   Region and the standby cost shape, KiranaLoop's choice, replication and backup options per service, what else the
   recovery Region needs, the failover and failback checklists, the drill measurement method, ARC and Elastic Disaster
   Recovery, and the numbers worth remembering. Values checked on official AWS pages on 26 December 2026
   (research/modules/m13-a.md). Task m13a. */
COURSE.addCheatsheet({
  id: 'dr',
  module: 'm13',
  title: 'Disaster recovery: strategies, replication options, failover and drills',
  blocks: [
    { type: 'table', caption: 'The four strategies (AWS DR whitepaper scale); KiranaLoop: primary ap-south-1, recovery ap-south-2', head: ['Strategy', 'RPO and RTO', 'Runs in the recovery Region before the disaster', 'Standby cost shape', 'Failover action', 'KiranaLoop uses it for'], rows: [
      ['Backup and restore', 'Hours', 'Backup copies only; infrastructure as code ready', 'Backup storage and copy traffic', 'Deploy every stack, restore data, scale, switch traffic', 'Analytics (RPO and RTO 1 day)'],
      ['Pilot light', 'Tens of minutes', 'Live data replicas; core services deployed but off (desired count 0, functions deployed)', 'Replicas, replicated writes, replication traffic', 'Switch compute on, scale, switch traffic', 'Order API and `kl-orders` (RPO 15 min, RTO 1 h)'],
      ['Warm standby', 'Minutes', 'A scaled-down, fully working copy', 'Replicas plus always-on small compute, load balancer and its public IPv4 addresses', 'Scale up, switch traffic', 'Not used today: the decision step, not compute, limits the RTO'],
      ['Multi-site active/active', 'Near zero (real time)', 'Full capacity serving users', 'A second production stack', 'None: route users away from the failed Region; handle write conflicts', 'Not used: last-writer-wins conflicts on stock items'],
      ['(Hot standby)', 'Near zero RTO', 'Full capacity, no traffic', 'A second production stack', 'Switch traffic', 'A variant of active/passive'],
      ['Storefront: CloudFront origin group', 'RTO seconds per request; RPO = S3 replication delay', 'Replica bucket `kl-storefront-dr-<suffix>`', 'Replica storage, PUTs, replication traffic', 'Automatic for GET, HEAD and OPTIONS on 5xx or timeout', 'Storefront (RTO 15 min)']
    ] },
    { type: 'callout', kind: 'tip', title: 'Decision rules', md: `1. **Objectives come from the business, per component.** Ask what an hour without orders and fifteen minutes of lost orders cost; tier the components (orders, storefront, invoices, analytics).
2. **The data stores set the RPO; the runbook sets the RTO.** RTO = detect + decide + the slower of data recovery and compute scale-out + traffic switch + verification. In most drills the human decision is the largest step.
3. **An RTO under about 15 minutes means no human decision and no cold component on the critical path**: active/active, or automation agreed in advance and rehearsed.
4. **Replication is not backup.** Every strategy keeps point-in-time backups (PITR, versioning with Object Lock, AWS Backup copies in a locked vault), because replicas copy deletes and corruption within seconds.
5. **Fail over with data plane actions only**: health checks, routing control states, traffic dials, scaling in the recovery Region. Never depend on the failed Region's control plane or on creating resources during the event.
6. **Prove it.** Measured RTO and RPO from a drill go into the Well-Architected review, not the design's hopes.` },
    { type: 'table', caption: 'Replication and backup options per service', head: ['Service', 'Option', 'Achievable RPO', 'Recovery action', 'Cost drivers (ap-south-1)', 'Watch out'], rows: [
      ['S3', 'Cross-Region Replication (live)', 'Most objects within 15 minutes, no commitment; large objects can take hours', 'Read the replica; point writes at it', '{{price:data.interregion.gb}} transfer, a PUT per object ({{price:s3.put.1k}}), replica storage', 'New objects only (Batch Replication for older ones); versioning on both buckets; delete markers not replicated unless enabled; deletes of versions never'],
      ['S3', 'Replication Time Control (RTC)', 'Most objects in seconds, 99.9% within 15 minutes (SLA)', 'As CRR', '{{price:s3.rtc.transfer.gb}} on top of CRR, plus replication metrics', 'SLA void above the 1 Gbps default replication rate or S3 request guidelines'],
      ['S3', 'Versioning + Object Lock', 'Point in time (every version)', 'Restore an older version', 'Storage of noncurrent versions', 'In-Region only; combine with CRR for Region loss'],
      ['DynamoDB', 'Point-in-time recovery (PITR)', 'About 5 minutes (latest restorable time); any second in 1–35 days', 'Restore into a new table', '{{price:ddb.pitr.gbmonth}}', 'A restore omits auto scaling, IAM policies, alarms, tags, TTL and streams'],
      ['DynamoDB', 'Global table, multi-Region eventual consistency (MREC)', 'Typically a second or less', 'Write to the replica: it already accepts writes', 'Replicated writes {{price:ddb.global.rwru.million}} per replica and replica storage; no charge for the replication traffic', 'Last writer wins; replicates deletes; alarm on ReplicationLatency'],
      ['DynamoDB', 'Global table, multi-Region strong consistency (MRSC)', 'Zero for acknowledged writes', 'Write to any replica', 'As MREC; higher write latency', 'Exactly three Regions from a list that has ap-south-1 but not ap-south-2; no transactions or TTL'],
      ['DynamoDB', 'AWS Backup (advanced features)', 'Time since the last backup (nightly: up to a day)', 'Restore the copy in ap-south-2', 'Storage {{price:ddb.backup.gbmonth}}, copy {{price:backup.copy.ddb.gb}}, restore {{price:backup.restore.ddb.gb}}', 'Advanced features needed for cross-Region and cross-account copies; first copy full, then incremental'],
      ['Aurora', 'Global Database', 'Seconds (lag typically under a second)', 'Managed failover (outage) or switchover (planned, no data loss)', 'Secondary cluster capacity and storage, replicated write I/O {{price:aurora.global.rwio.million}}, transfer', 'One writer Region; up to 10 secondaries; no Secrets Manager integration on global databases'],
      ['RDS', 'Cross-Region read replica', 'Replica lag, seconds to minutes', 'Promote: the replica reboots and becomes standalone (minutes)', 'A full instance and storage in ap-south-2', 'The old primary cannot rejoin; rebuild the replica the other way'],
      ['RDS', 'Cross-Region automated backup replication', 'Minutes (snapshots plus transaction logs)', 'Point-in-time restore in ap-south-2', 'Copies stored at {{price:rds.snapshot.gbmonth}}, plus transfer', 'Mumbai to Hyderabad supported; not for Multi-AZ DB clusters; 20 per account by default'],
      ['EBS, EC2, EFS, FSx and more', 'AWS Backup plans with copy actions', 'Time since the last backup', 'Restore from the vault in ap-south-2', 'Per-resource backup storage and copy transfer', 'No cross-Region copy from cold storage; cold storage kept {{fact:values.awsBackup.coldMinDays}} at least'],
      ['Servers (EC2, on premises, other clouds)', 'AWS Elastic Disaster Recovery', 'Seconds (block-level replication)', 'Launch recovery instances (minutes); fail back later', '{{price:drs.server.hour}} per source server, plus staging disks and snapshots', 'For server-based applications, not managed databases']
    ] },
    { type: 'table', caption: 'Everything else the recovery Region needs', head: ['Item', 'How KiranaLoop keeps it ready in ap-south-2'], rows: [
      ['Opt-in Region', 'ap-south-2 enabled in the account (and in every account of a future organisation)'],
      ['Infrastructure', 'The Module 11 CDK app deployed to ap-south-2 by the pipeline on every release, so drift shows up in a diff, not during a disaster'],
      ['Container images', 'ECR cross-Region replication of `kl-catalogue` (images pushed after the rule; most within 30 minutes)'],
      ['Secrets and keys', 'Replica secrets in Secrets Manager (rotation propagates); multi-Region KMS keys for data encrypted in Mumbai'],
      ['Certificates', 'ACM certificates are Regional: request one in ap-south-2 for the recovery API and load balancer; CloudFront keeps its us-east-1 certificate'],
      ['DNS and edge', 'Route 53 failover records with health checks (TTL 60 s); CloudFront origin group for the storefront'],
      ['Quotas', 'Service quotas are per Region: raise Lambda concurrency, Fargate and others in ap-south-2 before you need them'],
      ['Identity', 'IAM is global; an Identity Center organisation instance can be replicated to another Region; keep a break-glass role'],
      ['Observability', 'Alarms, dashboards and log groups exist in ap-south-2 too; RPO alarms (ReplicationLatency, S3 pending replication, failed backup and copy jobs) run every day'],
      ['People', 'One runbook owner, an agreed trigger, contact list for stores and distributors, idempotency keys to absorb duplicate orders after failover']
    ] },
    { type: 'steps', items: [
      '**Failover (pilot light).** Detect: alarms on the order API and storefront, and the AWS Health Dashboard. Note the time.',
      'Decide: the runbook owner declares a disaster on the agreed trigger. Freeze deployments.',
      'Check the data in ap-south-2: the `kl-orders` replica is ACTIVE, `ReplicationLatency` before the failure was low, the newest order timestamps match the last ones seen in Mumbai.',
      'Switch compute on in ap-south-2: enable the functions and event sources, scale the ECS service from 0, check quotas and health checks.',
      'Switch traffic: the API\'s Route 53 failover record moves once Mumbai\'s health check fails and Hyderabad\'s passes; the storefront origin group already serves from the replica bucket.',
      'Verify: load the storefront, place a test order for `ST-PUN-0042` and read it back, watch 5xx rates and latency.',
      'Communicate to stores and distributors; list the orders acknowledged in Mumbai but missing in Hyderabad for re-entry.',
      'Record the times: first failed probe, decision, traffic switched, steady success.'
    ] },
    { type: 'steps', items: [
      '**Failback.** Confirm Mumbai is healthy again (AWS Health Dashboard, canaries) and that you know what failed.',
      'Announce a failback window; freeze risky changes.',
      'Bring the data home: the global table replicates both ways once Mumbai returns (check item counts for sample keys); S3 objects written to the replica need a reverse replication rule plus Batch Replication.',
      'Move traffic back gradually (weighted records or the failover record once Mumbai\'s health check passes) while watching errors.',
      'Scale ap-south-2 back to pilot light (compute off) and keep the replicas.',
      'Re-check backups and copies in the original direction, and the RPO alarms.',
      'Write the measured RTO and RPO into the runbook and the Well-Architected milestone.'
    ] },
    { type: 'callout', kind: 'note', title: 'How to measure a drill', md: `- **Probe** every second: an HTTP check of the API and storefront (status and time), and a small order write with a known ID and its acknowledgement time.
- **RTO** = from the first failed probe to the start of sustained success (for example 30 healthy seconds in a row).
- **RPO** = failure time minus the newest point up to which *every* acknowledged write is present in the recovery Region. Writes can replicate out of order, so look for the first missing write, not the newest present one.
- **S3**: objects whose \`ReplicationStatus\` was still PENDING at the failure, and the S3 replication metrics. **DynamoDB**: \`ReplicationLatency\` (milliseconds, dimensions TableName and ReceivingRegion) and the probe's order IDs.
- **Safely failing a Region**: block the primary in your own design (a deny on the primary bucket, a health check forced unhealthy) or use AWS Fault Injection Service's *Cross-Region: Connectivity* scenario. Then fail back and delete every replica you created for the drill.` },
    { type: 'code', lang: 'bash', caption: 'Drill commands (lesson 13.2 and the Module 13 lab)', illustrative: 'Reference commands for a drill in your own account; api.kiranaloop.example stands for your API\'s domain and the time window for your drill', code: `# One probe per second: local time, HTTP status, total time. Stop with Ctrl+C
while true; do
  printf '%s %s\\n' "$(date +%H:%M:%S)" "$(curl -s -o /dev/null -m 2 -w '%{http_code} %{time_total}' https://api.kiranaloop.example/health)"
  sleep 1
done | tee probe.log

# Replication lag of kl-orders towards Hyderabad during the drill window
aws cloudwatch get-metric-statistics --namespace AWS/DynamoDB --metric-name ReplicationLatency \\
  --dimensions Name=TableName,Value=kl-orders Name=ReceivingRegion,Value=ap-south-2 \\
  --start-time 2026-12-28T04:30:00Z --end-time 2026-12-28T05:30:00Z --period 60 --statistics Maximum

# Did the probe's last orders reach Hyderabad?
aws dynamodb get-item --region ap-south-2 --table-name kl-orders \\
  --key '{"PK":{"S":"STORE#ST-PUN-0042"},"SK":{"S":"ORDER#2026-12-28#ORD-2026-001879"}}' --query 'Item.SK.S'

# Replication state of one storefront object, and the newest recovery point copied to Hyderabad
aws s3api head-object --bucket "kl-storefront-$KL_SUFFIX" --key index.html --query ReplicationStatus
aws backup list-recovery-points-by-backup-vault --region ap-south-2 --backup-vault-name kl-vault-dr \\
  --query 'max_by(RecoveryPoints, &CreationDate).{Resource:ResourceName,Created:CreationDate}'` },
    { type: 'table', caption: 'AWS Backup in one table', head: ['Piece', 'What it is', 'Key settings and limits'], rows: [
      ['Backup vault', 'Encrypted container of recovery points, one per Region (and account)', 'Own KMS key and access policy; `kl-vault` in ap-south-1, `kl-vault-dr` in ap-south-2'],
      ['Backup plan and rules', 'When to back up, where, how long to keep, where to copy', 'cron with time zone; start and completion windows; lifecycle (delete after N days; cold after N days for supported resources); copy actions to another Region or account'],
      ['Backup selection', 'Which resources a plan covers', 'By tag (for example `backup=daily`) or ARN; an IAM role trusted by `backup.amazonaws.com`'],
      ['Cross-account copy', 'A copy in another account of the same organisation', 'Needs AWS Organizations (Paid plan), cross-account backup enabled by the management account, `backup:CopyIntoBackupVault` on the destination vault'],
      ['Vault Lock', 'WORM protection for recovery points', 'Governance mode (removable with IAM permission) or compliance mode (immutable after a grace time of at least {{fact:values.awsBackup.lockGraceMinDays}}); no extra charge'],
      ['Logically air-gapped vault', 'A vault with a built-in compliance lock, shareable for recovery from another account', 'AWS owned key by default; share through AWS RAM or multi-party approval'],
      ['Restore testing', 'Scheduled test restores that are timed, optionally validated, then deleted', '{{price:backup.restoretest.each}} per tested recovery point, plus the restore']
    ] },
    { type: 'table', caption: 'ARC and Elastic Disaster Recovery', head: ['Capability', 'What it does', 'Cost'], rows: [
      ['ARC zonal shift', 'Moves load balancer (and other supported) traffic away from one impaired AZ, manually, for up to {{fact:values.arc.zonalShiftMaxDays}} (extendable)', 'No charge'],
      ['ARC zonal autoshift', 'AWS starts and ends the shift from its own telemetry; practice runs test it', 'No charge'],
      ['ARC routing control', 'Highly available on/off switches for multi-Region DNS failover, with safety rules (for example only one Region active)', 'Cluster {{price:arc.cluster.hour}}, billed while it exists'],
      ['ARC Region switch', 'Plans that orchestrate a multi-Region recovery across accounts and services', '{{price:arc.regionswitch.plan.month}}'],
      ['ARC readiness check', 'Audits replicas for drift', 'No longer open to new customers'],
      ['AWS Elastic Disaster Recovery', 'Block-level server replication into a staging area; drills; point-in-time recovery; failback', '{{price:drs.server.hour}} per replicating server, plus EC2 and EBS']
    ] },
    { type: 'table', caption: 'Numbers worth remembering', head: ['Fact', 'Value'], rows: [
      ['S3 RTC', 'Most objects in seconds; 99.9% within 15 minutes, SLA-backed'],
      ['DynamoDB PITR', 'Any second in a 1–35 day window; latest restorable time about 5 minutes ago'],
      ['DynamoDB global tables (MREC)', 'Replication typically within a second; last writer wins'],
      ['Aurora Global Database', 'Up to 10 secondary Regions; lag typically under a second'],
      ['RDS cross-Region automated backups', '20 per account by default'],
      ['AWS Backup cold storage', 'At least {{fact:values.awsBackup.coldMinDays}}; never copied across Regions from cold'],
      ['Compliance-mode Vault Lock', 'Grace time at least {{fact:values.awsBackup.lockGraceMinDays}}, then immutable'],
      ['Route 53 health checks', 'Every 10 or 30 seconds; unhealthy after 3 failures by default; healthy if more than 18% of checkers agree'],
      ['CloudFront origin failover', 'GET, HEAD and OPTIONS only; by default up to 3 connection attempts of 10 seconds each before the secondary'],
      ['Hyderabad (ap-south-2)', 'Opt-in Region; supports S3 replication, DynamoDB global tables (not MRSC) and AWS Backup cross-Region copies']
    ] }
  ]
});
