/* The cost-traps cheat sheet (A11 "cost traps"): every "never leave running" item from brief A7 with what it costs per
   hour and per month while it exists, the quiet traps (public IPv4, NAT data processing, cross-AZ traffic, logs without
   retention, high-cardinality metrics, leftover EBS, RDS Extended Support, provisioned Kinesis, idle load balancers,
   interface endpoints, KMS keys, secrets, security services after a trial, CDK assets), and the checks that find them
   (sweep.sh, Cost Explorer, Budgets, Cost Anomaly Detection). One run against AWS Emulator shows the sweep catching
   leftovers and passing after a correct clean-up. ap-south-1 list prices through tokens; a month is 730 hours.
   Task m13b; sources in research/modules/m13-b.md and src/content/03-facts-m13b.js. */
COURSE.addCheatsheet({
  id: 'cost-traps',
  module: 'm13',
  title: 'Cost traps: what keeps billing, what it costs, and how to find it',
  blocks: [
    `Most surprise bills in a learning account come from resources that **exist**, not from traffic: they bill every hour until you delete them, whether or not anyone uses them. Prices are ap-south-1 on-demand list prices before free allowances and credits; "per month" means 730 hours. Run \`labs/tools/sweep.sh\` after every lab and every experiment.`,
    { type: 'table', caption: 'Never leave running: cost while it exists, how to find it, how to delete it', head: ['Resource', 'Per hour', 'Per month', 'Find it', 'Delete it'], rows: [
      ['NAT gateway (zonal) with its public IPv4 address', '{{cost:vpc.nat.zonal.hour + vpc.ipv4.hour}}', '{{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 730}}, plus {{price:vpc.nat.zonal.gb}}', '`ec2 describe-nat-gateways`', '`ec2 delete-nat-gateway`, then `release-address`'],
      ['Public IPv4 address, in use or idle (including an unattached Elastic IP)', '{{price:vpc.ipv4.hour}}', '{{cost:vpc.ipv4.hour * 730}} each', '`ec2 describe-addresses`; interfaces with a public IP', '`ec2 release-address`'],
      ['Interface VPC endpoint', '{{price:vpc.endpoint.interface.hour}} per AZ', 'three endpoints in two AZs: {{cost:vpc.endpoint.interface.hour * 6 * 730}}', '`ec2 describe-vpc-endpoints`', '`ec2 delete-vpc-endpoints`'],
      ['Application Load Balancer in two AZs', '{{cost:elb.alb.hour + vpc.ipv4.hour * 2}}', '{{cost:(elb.alb.hour + vpc.ipv4.hour * 2) * 730}}, plus LCUs', '`elbv2 describe-load-balancers`', '`elbv2 delete-load-balancer`'],
      ['EC2 t4g.small with an 8 GB gp3 volume', '{{cost:ec2.t4g.small.hour + ebs.gp3.gbmonth * 8 / 730}}', '{{cost:ec2.t4g.small.hour * 730 + ebs.gp3.gbmonth * 8}}', '`ec2 describe-instances`', '`ec2 terminate-instances`'],
      ['RDS for PostgreSQL db.t4g.micro, 20 GB', '{{cost:rds.pg.t4g.micro.hour + rds.gp3.gbmonth * 20 / 730}}', '{{cost:rds.pg.t4g.micro.hour * 730 + rds.gp3.gbmonth * 20}}', '`rds describe-db-instances`', '`rds delete-db-instance` (choose the final snapshot)'],
      ['Aurora Serverless v2 at 1 ACU', '{{price:aurora.serverless.acu.hour}}', '{{cost:aurora.serverless.acu.hour * 730}}, plus storage', '`rds describe-db-clusters`', 'delete the instances, then the cluster'],
      ['ElastiCache cache.t4g.micro (Valkey)', '{{price:elasticache.t4g.micro.valkey.hour}}', '{{cost:elasticache.t4g.micro.valkey.hour * 730}}', '`elasticache describe-cache-clusters`', '`delete-cache-cluster` or `delete-replication-group`'],
      ['EKS cluster', '{{price:eks.cluster.hour}}', '{{cost:eks.cluster.hour * 730}}; on extended support {{cost:eks.cluster.extended.hour * 730}}', '`eks list-clusters`', 'delete node groups, then `eks delete-cluster`'],
      ['Transit Gateway attachment', '{{price:vpc.tgw.attachment.hour}}', '{{cost:vpc.tgw.attachment.hour * 730}}', '`ec2 describe-transit-gateway-attachments`', 'delete the attachments, then the gateway'],
      ['Site-to-Site VPN connection', '{{price:vpc.vpn.connection.hour}}', '{{cost:vpc.vpn.connection.hour * 730}}', '`ec2 describe-vpn-connections`', '`ec2 delete-vpn-connection`'],
      ['Kinesis Data Streams, two provisioned shards', '{{cost:kinesis.shard.hour * 2}}', '{{cost:kinesis.shard.hour * 2 * 730}}; one on-demand stream {{cost:kinesis.ondemand.stream.hour * 730}}', '`kinesis list-streams`', '`kinesis delete-stream`'],
      ['KMS customer managed key', '{{cost:kms.key.month / 730}}', '{{price:kms.key.month}}', '`kms list-keys`, then `describe-key`', '`kms schedule-key-deletion --pending-window-in-days 7` (no charge while pending)'],
      ['Secrets Manager secret', '{{cost:secrets.secret.month / 730}}', '{{price:secrets.secret.month}}', '`secretsmanager list-secrets`', '`delete-secret --recovery-window-in-days 7` (no charge while scheduled)'],
      ['Route 53 hosted zone', 'not prorated', '{{price:route53.zone.month}} once kept more than 12 hours', '`route53 list-hosted-zones`', 'delete the records, then `delete-hosted-zone`'],
      ['WAF web ACL with one rule (from 1 February 2027: each resource associated with a web ACL)', '{{cost:(waf.webacl.month + waf.rule.month) / 730}}; from 1 February 2027 {{price:waf.protected.resource.hour}}', '{{cost:waf.webacl.month + waf.rule.month}}; from 1 February 2027 {{cost:waf.protected.resource.hour * 730}} per resource', '`wafv2 list-web-acls --scope REGIONAL` (and `CLOUDFRONT` in us-east-1)', 'disassociate, then `wafv2 delete-web-acl`'],
      ['GuardDuty, Inspector, Macie, Security Hub, Config recorders', 'by usage', 'see quiet traps below', '`guardduty list-detectors`, `inspector2 batch-get-account-status`, `macie2 get-macie-session`, `securityhub describe-hub` and `describe-security-hub-v2`, `configservice describe-configuration-recorders`', 'one service at a time ({{lesson:m13-l4}})'],
      ['CloudWatch log group without retention', 'storage never stops', '{{price:cloudwatch.logs.storage.gbmonth}}, kept until deleted', '`logs describe-log-groups` (no `retentionInDays`)', '`logs put-retention-policy --retention-in-days 14`'],
      ['EBS volume or snapshot left behind', 'an 8 GB volume: {{cost:ebs.gp3.gbmonth * 8 / 730}}', '{{cost:ebs.gp3.gbmonth * 8}} per 8 GB volume; snapshots {{price:ebs.snapshot.gbmonth}}', '`ec2 describe-volumes --filters Name=status,Values=available`; `describe-snapshots --owner-ids self`', '`ec2 delete-volume`, `delete-snapshot`'],
      ['Anything in a Region you do not use', 'the same prices', 'the same prices', 'the sweep checks ap-south-1, ap-south-2 and us-east-1; set `REGIONS` for others', 'delete it there; with an organisation, deny unused Regions with an SCP ({{lesson:m13-l3}})']
    ] },
    { type: 'table', caption: 'Quiet traps: charges that hide inside other lines', head: ['Trap', 'Why it surprises', 'What it costs', 'Find it', 'Fix'], rows: [
      ['Public IPv4 everywhere', 'Every address bills, attached or idle, including the ones on load balancers and NAT gateways', '{{cost:vpc.ipv4.hour * 730}} per address per month', 'Cost Explorer usage types `APS3-PublicIPv4:InUseAddress` and `APS3-PublicIPv4:IdleAddress`', 'Private subnets, endpoints or IPv6; release idle addresses ({{lesson:m03-l1}})'],
      ['NAT data processing', 'Per GB on top of the hourly charge and any transfer', '{{price:vpc.nat.zonal.gb}}; 900 GB of S3 traffic {{cost:vpc.nat.zonal.gb * 900}}', 'EC2-Other grouped by usage type (`NatGateway` usage types)', 'Gateway endpoints for S3 and DynamoDB are free ({{lesson:m03-l4}})'],
      ['Cross-AZ traffic', 'Charged out of one AZ and again into the other', '{{price:data.interaz.gb}}; 300 GB each way {{cost:data.interaz.gb * 600}}', 'Usage type `APS3-DataTransfer-Regional-Bytes`', 'Read from the same AZ where you can; keep chatty pairs together'],
      ['Logs without retention', 'The default is never expire, and ingestion is the larger line', 'ingest {{price:cloudwatch.logs.ingest.gb}}, keep {{price:cloudwatch.logs.storage.gbmonth}}', 'The sweep\'s WARN lines; `storedBytes` per log group', 'Retention on every group, log less at INFO ({{lesson:m12-l2}})'],
      ['High-cardinality metrics', 'Each dimension value is a separate custom metric', '40,000 metrics (storeId as a dimension): {{cost:cloudwatch.metric.month * 10000 + cloudwatch.metric.month.next240k * 30000}} a month', '`cloudwatch list-metrics --namespace KiranaLoop/Orders`', 'City as the dimension, storeId as a property ({{lesson:m12-l4}})'],
      ['Leftover EBS volumes and old snapshots', 'Volumes bill unattached; snapshots never expire by themselves', '{{price:ebs.gp3.gbmonth}} and {{price:ebs.snapshot.gbmonth}}', 'Sweep; Cost Optimization Hub idle findings', '`DeleteOnTermination`, Data Lifecycle Manager or AWS Backup retention'],
      ['RDS Extended Support', 'Charged automatically after a major version\'s end of standard support', '{{price:rds.extended.vcpu.hour}}; a 2-vCPU db.t4g.micro adds {{cost:rds.extended.vcpu.hour * 2 * 730}} a month, more than the instance', '`rds describe-db-instances` against the RDS release calendar', 'Upgrade before the date ({{lesson:m07-l3}})'],
      ['Provisioned Kinesis shards', 'Shard-hours bill with no records flowing', '{{price:kinesis.shard.hour}}', '`kinesis list-streams`', 'Delete after the lab ({{lesson:m09-l3}})'],
      ['Idle load balancers and interface endpoints', 'Hourly per load balancer or per endpoint per AZ, traffic or not', 'see the table above', 'Sweep; Cost Optimization Hub', 'Delete with the lab; share endpoints centrally at company scale'],
      ['KMS keys and Secrets Manager secrets', 'Monthly per key or secret; key rotations add to the key price', '{{price:kms.key.month}}, {{price:secrets.secret.month}}', 'Sweep', 'Schedule deletion; Parameter Store for configuration that needs no rotation ({{lesson:m02-l7}})'],
      ['Security services after a trial', 'Billing starts when the trial ends; disabling Security Hub leaves the others on', 'GuardDuty from {{price:guardduty.cloudtrail.million}}; Config {{price:config.item}}; CSPM {{price:securityhub.cspm.check}}', 'Sweep (*Security Hub* and *Security Hub CSPM* lines)', 'Switch each one off in every Region ({{lesson:m13-l4}})'],
      ['CDK assets in the bootstrap bucket', 'Every deploy uploads assets; the bootstrap bucket and ECR repository keep them', '{{price:s3.standard.gbmonth}} in S3, {{price:ecr.storage.gbmonth}} in ECR', '`cdk gc --unstable=gc --action=print`', '`cdk gc --unstable=gc`; the sweep checks only `kl-*` buckets ({{lesson:m11-l2}})']
    ] },
    { type: 'table', caption: 'The checks that find them', head: ['Check', 'What it catches', 'When'], rows: [
      ['`labs/tools/sweep.sh`', 'Resources tagged `project=kiranaloop` and untaggable hourly ones (NAT gateways, addresses, endpoints, keys, secrets, security services, recorders, log groups without retention) in ap-south-1, ap-south-2 and us-east-1; exits 1 if anything is left', 'After every lab and experiment'],
      ['Cost Explorer', 'Daily cost grouped by service, then usage type (EC2-Other hides NAT, EBS, IPv4 and transfer), then the `component` and `lab` tags', 'Weekly, and the day after a lab'],
      ['AWS Budgets', '`kl-zero-spend` and `kl-monthly` from Module 1, plus a forecast budget per component', 'Always on'],
      ['Cost Anomaly Detection', 'Unusual daily spend per service (and per tag) with an email alert', 'Always on'],
      ['Cost Optimization Hub and Compute Optimizer', 'Idle and oversized resources, with the saving after discounts', 'Weekly once opted in']
    ] },
    { type: 'code', lang: 'bash', caption: 'Leave five traps behind, sweep, clean up correctly, sweep again (run from labs/tools after `source ./emulator-env.sh`)', code: `aws guardduty create-detector --enable --query DetectorId --output text > /dev/null
KEY=$(aws kms create-key --description "kl lab leftover" --tags TagKey=project,TagValue=kiranaloop --query KeyMetadata.KeyId --output text)
aws secretsmanager create-secret --name kl/lab/leftover --secret-string '{"note":"demo"}' --query Name --output text
aws logs create-log-group --log-group-name /aws/lambda/kl-leftover
VOL=$(aws ec2 create-volume --availability-zone ap-south-1a --size 8 --volume-type gp3 --query VolumeId --output text)
SNAP=$(aws ec2 create-snapshot --volume-id "$VOL" --query SnapshotId --output text)
EIP=$(aws ec2 allocate-address --query AllocationId --output text)
REGIONS=ap-south-1 ./sweep.sh
# Clean up the way each service expects, then prove it
aws guardduty delete-detector --detector-id "$(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)"
aws kms schedule-key-deletion --key-id "$KEY" --pending-window-in-days 7 --query KeyState --output text
aws secretsmanager delete-secret --secret-id kl/lab/leftover --recovery-window-in-days 7 --query Name --output text
aws logs put-retention-policy --log-group-name /aws/lambda/kl-leftover --retention-in-days 14
aws ec2 delete-snapshot --snapshot-id "$SNAP"
aws ec2 delete-volume --volume-id "$VOL"
aws ec2 release-address --allocation-id "$EIP"
REGIONS=ap-south-1 ./sweep.sh`, run: { id: 'cs-cost-traps-sweep', env: 'emulator', transcript: true, cwd: 'labs/tools', timeout: 300, expectExit: 0, normalize: [['\\b\\d{2}:\\d{2} UTC\\b', '<hh:mm> UTC']] } },
    `**Reading the run** (real output from AWS Emulator): the first sweep fails on seven lines. The tagged KMS key appears twice (once as a tagged resource, once as an enabled key); the log group without retention is a WARN, because it costs only while it holds data. After the clean-up the key is \`PendingDeletion\` and the secret is scheduled for deletion, which the sweep accepts because neither is billed while waiting; the second sweep passes. Untagged leftovers such as the volume, snapshot and Elastic IP are caught by the untaggable-resource checks, which is why the sweep does both.`,
    { type: 'widget', widget: 'cost-estimator', preset: 'left-running', caption: 'The classic surprise bill: untick what you deleted and compare a day, a week and a month with your remaining credits.' },
    { type: 'callout', kind: 'cost', title: 'Rules of thumb', md: `1. **Anything billed per hour is deleted in the same session** in which you created it, with a timer running.
2. **Look for a public IPv4 address** behind every hourly item: NAT gateways, load balancers and instances each add one per AZ.
3. **Bytes through a NAT gateway or across AZs are billed twice over** (processing or both directions); gateway endpoints and AZ-local reads are free.
4. **Retention is a setting, not a default**: logs, snapshots and backups grow until a rule removes them.
5. **A trial ending is when billing starts**, not when the service stops.
6. **Commitments (Savings Plans) never fix waste**: delete and right-size first ({{lesson:m13-l5}}).` }
  ]
});
