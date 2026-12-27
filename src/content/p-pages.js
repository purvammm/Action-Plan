/* Two reference pages (brief A11 "Never leave running" and "Architecture decision record template").
   never-leave-running: the checklist of brief A7, item by item: what it costs in ap-south-1 per hour and per month
   (price tokens only), the line of labs/tools/sweep.sh that finds it (or the CLI query when the sweep has none), how
   to delete it and the lesson that teaches it; then how to run the sweep and read it, with two runs against AWS
   Emulator (leftovers caught, then a clean sweep). Consistent with the cost-traps cheat sheet (m13-x-cost-traps.js),
   which covers the quieter traps. adr-template: an ADR template with guidance per section and a short example; the
   KiranaLoop ADRs themselves are in p-adrs.js. Task refpages; sources in research/modules/refpages.md. */
(function () {
  const T = '{Key=project,Value=kiranaloop},{Key=owner,Value=purvam},{Key=expires,Value=2027-01-31}';
  // Hidden setup of the first sweep run: what a session that skipped cleanup.sh leaves behind.
  const LEFTOVERS = `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "ResourceType=vpc,Tags=[{Key=Name,Value=kl-vpc},{Key=lab,Value=m03},${T}]" --query Vpc.VpcId --output text)
IGW=$(aws ec2 create-internet-gateway --tag-specifications "ResourceType=internet-gateway,Tags=[{Key=Name,Value=kl-igw},{Key=lab,Value=m03},${T}]" --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --internet-gateway-id "$IGW" --vpc-id "$VPC"
aws ec2 modify-vpc-attribute --vpc-id "$VPC" --enable-dns-hostnames '{"Value":true}'
SUB=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.0.0/24 --availability-zone ap-south-1a --tag-specifications "ResourceType=subnet,Tags=[{Key=Name,Value=kl-public-a},{Key=lab,Value=m03},${T}]" --query Subnet.SubnetId --output text)
EIP=$(aws ec2 allocate-address --domain vpc --tag-specifications "ResourceType=elastic-ip,Tags=[{Key=Name,Value=kl-nat-eip},{Key=lab,Value=m03},${T}]" --query AllocationId --output text)
aws ec2 create-nat-gateway --subnet-id "$SUB" --allocation-id "$EIP" --tag-specifications "ResourceType=natgateway,Tags=[{Key=Name,Value=kl-nat-a},{Key=lab,Value=m03},${T}]" --query NatGateway.NatGatewayId --output text
aws ec2 create-vpc-endpoint --vpc-id "$VPC" --vpc-endpoint-type Interface --service-name com.amazonaws.ap-south-1.ssm --subnet-ids "$SUB" --tag-specifications "ResourceType=vpc-endpoint,Tags=[{Key=Name,Value=kl-vpce-ssm},{Key=lab,Value=m03},${T}]" --query VpcEndpoint.VpcEndpointId --output text
aws kinesis create-stream --stream-name kl-clickstream --shard-count 1 --stream-mode-details StreamMode=PROVISIONED --tags project=kiranaloop,lab=m09,owner=purvam,expires=2027-01-31
aws kinesis wait stream-exists --stream-name kl-clickstream
aws dynamodb create-table --table-name kl-orders-provisioned --attribute-definitions AttributeName=PK,AttributeType=S --key-schema AttributeName=PK,KeyType=HASH --billing-mode PROVISIONED --provisioned-throughput ReadCapacityUnits=5,WriteCapacityUnits=50 --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 --query TableDescription.TableStatus --output text
aws logs create-log-group --log-group-name /aws/lambda/kl-low-stock --tags project=kiranaloop,lab=m11,owner=purvam,expires=2027-01-31`;
  const HEAD = ['Leave behind', 'Per hour', 'Per month (730 hours)', 'Sweep line that finds it', 'Delete it'];

  COURSE.addPage({
    id: 'never-leave-running',
    title: 'Never leave running: the clean-up checklist',
    intro: 'The resources that bill for as long as they exist, used or not: what each costs in ap-south-1 per hour and per month, which line of labs/tools/sweep.sh finds it, how to delete it and where the course teaches it. Then how to run the sweep and read what it prints.',
    blocks: [
      `A surprise bill in a learning account rarely comes from heavy use. It comes from things that **exist**: a NAT gateway, a load balancer or an interface endpoint bills every hour whether or not a single request passes. The course rule is short: **anything on this page is deleted in the same session that created it**, by the lab's \`cleanup.sh\`, and every session ends with the sweep.

Prices are ap-south-1 on-demand list prices before credits and free allowances, a month is 730 hours, and each price shows the date it was checked. On the {{term:Free plan}} these charges come out of your credits ([Free plan rules](#/reference/page/free-plan)). The quieter traps, such as data transfer, high-cardinality metrics and CDK assets, are on the [cost-traps cheat sheet](#/reference/cheatsheet/cost-traps).`,
      { type: 'callout', kind: 'cost', title: 'One forgotten weekend', md: `The Module 5 lab left from Friday evening to Monday morning (60 hours): \`kl-alb\` with its two public IPv4 addresses, two t4g.small instances with 8 GB root volumes and three interface endpoints cost {{cost:(elb.alb.hour + vpc.ipv4.hour * 2 + ec2.t4g.small.hour * 2 + vpc.endpoint.interface.hour * 3) * 60 + ebs.gp3.gbmonth * 16 * 60 / 730}}. Left for a month: {{cost:(elb.alb.hour + vpc.ipv4.hour * 2 + ec2.t4g.small.hour * 2 + vpc.endpoint.interface.hour * 3) * 730 + ebs.gp3.gbmonth * 16}}, against {{fact:values.freePlan.creditsAtSignup}} USD of credits at sign-up. A budget alert tells you after the money is spent; only deleting stops the meter.` },
      `### Network: billed by the hour, traffic or not`,
      { type: 'table', caption: 'Network resources', head: HEAD, rows: [
        ['{{term:NAT gateway}} (zonal) with the {{term:Elastic IP address}} it holds ({{lesson:m03-l4}})', '{{cost:vpc.nat.zonal.hour + vpc.ipv4.hour}}; a regional NAT gateway {{price:vpc.nat.regional.hour}} it is active in', '{{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 730}}, plus {{price:vpc.nat.zonal.gb}}', '`NAT gateways`, then `Elastic IP addresses` for its address', '`aws ec2 delete-nat-gateway --nat-gateway-id "$NAT_ID"`, `aws ec2 wait nat-gateway-deleted --nat-gateway-ids "$NAT_ID"`, then `aws ec2 release-address --allocation-id "$ALLOC_ID"`'],
        ['{{term:Public IPv4 address}}: an unattached Elastic IP, or the address of an instance, load balancer node or NAT gateway ({{lesson:m03-l1}})', '{{price:vpc.ipv4.hour}} each', '{{cost:vpc.ipv4.hour * 730}} each', '`Elastic IP addresses`; `Other public IPv4 addresses` (interfaces with a public address that is not an Elastic IP)', '`aws ec2 release-address --allocation-id "$ALLOC_ID"`, after `aws ec2 disassociate-address --association-id "$ASSOC_ID"` if it is attached; other addresses go with their instance or load balancer'],
        ['{{term:Interface endpoint}} ({{lesson:m03-l5}})', '{{price:vpc.endpoint.interface.hour}} per endpoint per AZ', 'the Module 3 pair (ssm, ssmmessages) in one AZ {{cost:vpc.endpoint.interface.hour * 2 * 730}}, in two AZs {{cost:vpc.endpoint.interface.hour * 4 * 730}}; plus {{price:vpc.endpoint.interface.gb}}', '`Interface and GWLB endpoints`', '`aws ec2 delete-vpc-endpoints --vpc-endpoint-ids "$VPCE_ID"`, then wait until its network interfaces are gone before you delete the subnet; gateway endpoints are free and go with the VPC'],
        ['{{term:Application Load Balancer}} or Network Load Balancer, internet-facing in two AZs ({{lesson:m04-l2}})', '{{cost:elb.alb.hour + vpc.ipv4.hour * 2}} for an ALB and its two addresses', '{{cost:(elb.alb.hour + vpc.ipv4.hour * 2) * 730}}, plus {{price:elb.alb.lcu.hour}}; an NLB {{price:elb.nlb.hour}} plus its addresses', '`Load balancers`', '`aws elbv2 delete-load-balancer --load-balancer-arn "$LB_ARN"`, `aws elbv2 wait load-balancers-deleted --load-balancer-arns "$LB_ARN"`, then `aws elbv2 delete-target-group --target-group-arn "$TG_ARN"`'],
        ['{{term:Transit Gateway}} attachment; {{term:Site-to-Site VPN}} connection ({{lesson:m03-l6}})', '{{price:vpc.tgw.attachment.hour}} per attachment; {{price:vpc.vpn.connection.hour}} per VPN connection', 'two VPCs attached {{cost:vpc.tgw.attachment.hour * 2 * 730}}; one VPN connection {{cost:vpc.vpn.connection.hour * 730}}', '`Transit gateway attachments`; `Site-to-Site VPN connections`', '`aws ec2 delete-transit-gateway-vpc-attachment --transit-gateway-attachment-id "$ATT_ID"` for each attachment, then `aws ec2 delete-transit-gateway --transit-gateway-id "$TGW_ID"`; `aws ec2 delete-vpn-connection --vpn-connection-id "$VPN_ID"`']
      ] },
      `### Compute, containers and databases`,
      { type: 'table', caption: 'Compute, containers and databases', head: HEAD, rows: [
        ['EC2 instance: the Module 3 t4g.micro with its 8 GB gp3 root volume ({{lesson:m05-l1}})', '{{cost:ec2.t4g.micro.hour + ebs.gp3.gbmonth * 8 / 730}}', '{{cost:ec2.t4g.micro.hour * 730 + ebs.gp3.gbmonth * 8}}; stopped, it still pays {{cost:ebs.gp3.gbmonth * 8}} for the volume plus any Elastic IP', '`EC2 instances` (pending, running, stopping or stopped)', '`aws ec2 terminate-instances --instance-ids "$ID"`, then `aws ec2 wait instance-terminated --instance-ids "$ID"`. An {{term:Auto Scaling group}} starts replacements, so delete the group: `aws autoscaling delete-auto-scaling-group --auto-scaling-group-name kl-catalogue-asg --force-delete` ({{lesson:m05-l4}})'],
        ['ECS service on {{term:AWS Fargate}}: one 0.5 vCPU, 1 GB arm64 task ({{lesson:m10-l2}})', '{{cost:0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm}} per task', '{{cost:(0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm) * 730}} per task', '`ECS running tasks`', '`aws ecs update-service --cluster kl-cluster --service kl-catalogue --desired-count 0`, `aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue`, then `aws ecs delete-service --cluster kl-cluster --service kl-catalogue --force`; stopping a task alone starts a replacement'],
        ['{{term:Amazon EKS}} cluster ({{lesson:m10-l4}})', '{{price:eks.cluster.hour}}; {{price:eks.cluster.extended.hour}} on extended support', '{{cost:eks.cluster.hour * 730}}; {{cost:eks.cluster.extended.hour * 730}} on extended support; nodes extra', '`EKS clusters`', '`aws eks delete-nodegroup --cluster-name kl-eks --nodegroup-name "$NODEGROUP"` for each node group, then `aws eks delete-cluster --name kl-eks`'],
        ['RDS for PostgreSQL db.t4g.micro, Single-AZ, 20 GB gp3: the Module 7 `kl-reporting` ({{lesson:m07-l1}})', '{{cost:rds.pg.t4g.micro.hour + rds.gp3.gbmonth * 20 / 730}}', '{{cost:rds.pg.t4g.micro.hour * 730 + rds.gp3.gbmonth * 20}}', '`RDS DB instances`', '`aws rds delete-db-instance --db-instance-identifier kl-reporting --skip-final-snapshot --delete-automated-backups`. Stopping is no way to park it: RDS starts a stopped instance again after seven days, and storage bills meanwhile'],
        ['{{term:Aurora Serverless v2}} cluster ({{lesson:m07-l2}})', '{{price:aurora.serverless.acu.hour}} while it runs; with a minimum of 0 ACUs an idle instance pauses and stops billing capacity', 'at 1 ACU around the clock {{cost:aurora.serverless.acu.hour * 730}}, plus {{price:aurora.storage.gbmonth}} stored', '`RDS and Aurora clusters`', '`aws rds delete-db-instance --db-instance-identifier "$INSTANCE"` for each instance, then `aws rds delete-db-cluster --db-cluster-identifier "$CLUSTER" --skip-final-snapshot`'],
        ['{{term:Amazon ElastiCache}} node cache.t4g.micro (Valkey), or a serverless cache ({{lesson:m07-l4}})', '{{price:elasticache.t4g.micro.valkey.hour}}; serverless {{price:elasticache.serverless.valkey.gbhour}} of data stored plus {{price:elasticache.serverless.valkey.ecpu.million}}', '{{cost:elasticache.t4g.micro.valkey.hour * 730}} per node', '`ElastiCache clusters`; `ElastiCache serverless caches`', '`aws elasticache delete-replication-group --replication-group-id "$GROUP" --no-retain-primary-cluster` (a single node: `aws elasticache delete-cache-cluster --cache-cluster-id "$NODE"`); `aws elasticache delete-serverless-cache --serverless-cache-name "$CACHE"`'],
        ['DynamoDB table in {{term:provisioned capacity mode}}: the lesson 7.8 twin `kl-orders-provisioned`, 5 read and 50 write capacity units ({{lesson:m07-l8}})', '{{cost:ddb.rcu.hour * 5 + ddb.wcu.hour * 50}}', '{{cost:(ddb.rcu.hour * 5 + ddb.wcu.hour * 50) * 730}}, idle or not', '`DynamoDB provisioned tables`', '`aws dynamodb delete-table --table-name kl-orders-provisioned`, or keep it and pay per request: `aws dynamodb update-table --table-name kl-orders-provisioned --billing-mode PAY_PER_REQUEST`']
      ] },
      `### Streams, keys and secrets`,
      { type: 'table', caption: 'Streams, keys and secrets', head: HEAD, rows: [
        ['{{term:Amazon Kinesis Data Streams}} stream ({{lesson:m09-l3}})', 'provisioned {{price:kinesis.shard.hour}}; on-demand {{price:kinesis.ondemand.stream.hour}}', 'one provisioned shard {{cost:kinesis.shard.hour * 730}}; on-demand {{cost:kinesis.ondemand.stream.hour * 730}} before data', '`Kinesis data streams` (both modes)', '`aws kinesis delete-stream --stream-name kl-clickstream --enforce-consumer-deletion`'],
        ['{{term:Customer managed key}} in KMS, such as `alias/kl-app` ({{lesson:m02-l6}})', '{{cost:kms.key.month / 730}}', '{{price:kms.key.month}}; each of the first two rotations adds the same again', '`KMS customer managed keys` (state Enabled) and `Tagged project=kiranaloop`', '`aws kms schedule-key-deletion --key-id "$KEY_ID" --pending-window-in-days 7`: no charge while it waits; `aws kms cancel-key-deletion` bills it again as if it had never been scheduled'],
        ['Secrets Manager secret, such as `kl/orders/db` ({{lesson:m02-l7}})', '{{cost:secrets.secret.month / 730}}', '{{price:secrets.secret.month}}, plus {{price:secrets.api.10k}}', '`Secrets Manager secrets`', '`aws secretsmanager delete-secret --secret-id kl/orders/db --recovery-window-in-days 7`: no charge while it is scheduled for deletion; `restore-secret` brings it back until then']
      ] },
      `### DNS and edge`,
      { type: 'table', caption: 'DNS and edge', head: HEAD, rows: [
        ['Route 53 {{term:hosted zone}}, such as `kiranaloop.example` ({{lesson:m04-l1}})', 'not prorated', '{{price:route53.zone.month}}, charged when the zone is created and on the first day of every month; a zone deleted within 12 hours of creation is free', '`Route 53 hosted zones` (global)', 'delete every record except NS and SOA with `aws route53 change-resource-record-sets`, then `aws route53 delete-hosted-zone --id "$ZONE_ID"`'],
        ['AWS WAF {{term:web ACL}}, such as `kl-edge-acl` of the Module 4 lab, in the CLOUDFRONT scope ({{lesson:m04-l5}})', 'until 31 January 2027, one web ACL with one rule {{cost:(waf.webacl.month + waf.rule.month) / 730}}; from 1 February 2027 {{price:waf.protected.resource.hour}}', 'until 31 January 2027 {{price:waf.webacl.month}} plus {{price:waf.rule.month}} per rule, prorated by the hour; from 1 February 2027 {{cost:waf.protected.resource.hour * 730}} per associated resource and nothing for a web ACL that protects nothing', '`WAF web ACLs (regional)`; `WAF web ACLs (CloudFront)` in us-east-1', 'detach it first: for `kl-edge-acl` clear `WebACLId` in the distribution with `aws cloudfront update-distribution`; for a regional web ACL `aws wafv2 disassociate-web-acl --resource-arn "$ALB_ARN"`. Then `aws wafv2 delete-web-acl --name kl-edge-acl --scope CLOUDFRONT --region us-east-1 --id "$ACL_ID" --lock-token "$LOCK_TOKEN"` (`--scope REGIONAL` for a regional one; the lock token comes from `aws wafv2 get-web-acl`)'],
        ['CloudFront distribution ({{lesson:m04-l3}})', 'no fixed charge on pay-as-you-go pricing', 'per request and per GB only, but it keeps serving and can carry a web ACL', '`CloudFront distributions` (global)', 'set `Enabled` to false with `aws cloudfront update-distribution`, `aws cloudfront wait distribution-deployed --id "$DIST_ID"`, then `aws cloudfront delete-distribution --id "$DIST_ID" --if-match "$ETAG"`']
      ] },
      `### Security services after their labs`,
      `GuardDuty, Inspector, Macie, Security Hub and AWS Config bill by what they analyse, not by the hour, so their cost grows with the account; a trial ending is when billing starts. Switch each one off in every Region where you turned it on, one service at a time, as {{lesson:m13-l4}} shows: disabling Security Hub leaves the others running.`,
      { type: 'table', caption: 'Security services', head: ['Leave behind', 'What it bills', 'Free trial', 'Sweep line that finds it', 'Delete it'], rows: [
        ['{{term:Amazon GuardDuty}} detector', '{{price:guardduty.cloudtrail.million}} for CloudTrail management events; {{price:guardduty.logs.gb}} for flow and DNS logs', '{{fact:values.security.guarddutyTrial}}', '`GuardDuty detectors`', '`aws guardduty delete-detector --detector-id "$DETECTOR_ID"` (`aws guardduty list-detectors` gives the ID)'],
        ['{{term:Amazon Inspector}}', '{{price:inspector.ec2.hour}} of EC2 scanning ({{cost:inspector.ec2.hour * 730}} a month per instance); {{price:inspector.ecr.scan}}', '{{fact:values.security.inspectorTrial}}', '`Inspector`', '`aws inspector2 disable --resource-types EC2 ECR LAMBDA LAMBDA_CODE CODE_REPOSITORY`'],
        ['{{term:Amazon Macie}}', '{{price:macie.bucket.day}} ({{cost:macie.bucket.day * 730 / 24}} a month per bucket); {{price:macie.discovery.gb}}', '{{fact:values.security.macieTrial}}', '`Macie`', '`aws macie2 disable-macie`'],
        ['{{term:AWS Security Hub CSPM}}', '{{price:securityhub.cspm.check}}', '{{fact:values.security.cspmTrial}}', '`Security Hub`', '`aws securityhub disable-security-hub`; a Config recorder created for it stays and keeps billing'],
        ['{{term:AWS Security Hub}}', 'core: no extra charge; the Essentials plan {{price:securityhub.essentials.ec2.hour}} ({{cost:securityhub.essentials.ec2.hour * 730}} a month per instance)', '{{fact:values.security.securityHubTrial}}', 'none: run `aws securityhub describe-security-hub-v2`', '`aws securityhub disable-security-hub-v2`; it does not turn off GuardDuty, Inspector or CSPM'],
        ['{{term:AWS Config}} recorder, rules and conformance packs', '{{price:config.item}}; {{price:config.rule.evaluation}}', '{{fact:values.security.configTrial}}', '`AWS Config recorders` (recording); rules and packs: `aws configservice describe-config-rules`, `aws configservice describe-conformance-packs`', '`aws configservice stop-configuration-recorder --configuration-recorder-name default`, delete conformance packs and rules, then `aws configservice delete-delivery-channel --delivery-channel-name default` and `aws configservice delete-configuration-recorder --configuration-recorder-name default`']
      ] },
      `### Storage that outlives its lab`,
      { type: 'table', caption: 'Storage that outlives its lab', head: HEAD, rows: [
        ['CloudWatch {{term:log group}} without {{term:log retention}} ({{lesson:m12-l2}})', '{{cost:cloudwatch.logs.storage.gbmonth / 730}} per GB stored', '{{price:cloudwatch.logs.storage.gbmonth}}, kept for ever by default; ingestion ({{price:cloudwatch.logs.ingest.gb}}) is paid once', '`Log groups without retention` (a WARN line: an empty group costs nothing)', '`aws logs put-retention-policy --log-group-name "$GROUP" --retention-in-days 7`, or `aws logs delete-log-group --log-group-name "$GROUP"`'],
        ['EBS volume left unattached; {{term:EBS snapshot}} ({{lesson:m05-l2}})', 'an 8 GB gp3 volume {{cost:ebs.gp3.gbmonth * 8 / 730}}', '{{cost:ebs.gp3.gbmonth * 8}} per 8 GB volume; snapshots {{price:ebs.snapshot.gbmonth}} of data stored', '`Unattached EBS volumes`; `EBS snapshots (yours)`', '`aws ec2 delete-volume --volume-id "$VOL"`; `aws ec2 delete-snapshot --snapshot-id "$SNAP"`, after `aws ec2 deregister-image --image-id "$AMI"` for an AMI that uses it'],
        ['RDS manual snapshot or Aurora cluster snapshot ({{lesson:m07-l1}})', 'per GB stored', '{{price:rds.backup.gbmonth}} as backup storage; only deleting every instance and snapshot stops RDS charges', '`RDS manual snapshots`; `Aurora manual cluster snapshots`', '`aws rds delete-db-snapshot --db-snapshot-identifier kl-reporting-before-offer`; `aws rds delete-db-cluster-snapshot --db-cluster-snapshot-identifier "$SNAPSHOT"`'],
        ['S3 bucket named `kl-*` ({{lesson:m06-l1}})', 'per GB stored', '{{price:s3.standard.gbmonth}} in S3 Standard, every object version included', '`S3 buckets named kl-*` (global; buckets tagged `keep=true` are left out)', 'delete every version and delete marker (the lab clean-ups loop `aws s3api list-object-versions` into `aws s3api delete-objects`), then `aws s3api delete-bucket --bucket "$BUCKET"`; an unversioned bucket: `aws s3 rb "s3://$BUCKET" --force`'],
        ['EventBridge archive, such as `kl-orders-archive` ({{lesson:m09-l2}})', 'per GB stored', '{{price:eventbridge.archive.gbmonth}}, plus {{price:eventbridge.archive.gb}}', '`EventBridge archives` (archives cannot be tagged)', '`aws events delete-archive --archive-name kl-orders-archive`']
      ] },
      `### Anything in a Region you do not use`,
      `The prices above apply in every Region, and a resource in a Region you never look at bills in full ({{lesson:m01-l2}}). The sweep checks ap-south-1, ap-south-2 and us-east-1 by default; for any other Region run \`REGIONS="eu-west-1" ./sweep.sh\`, and look at Cost Explorer grouped by Region once a week. Two warnings for Hyderabad after the Module 13 drill: **delete everything there before you disable the Region**, because disabling removes your access but not the resources, which keep billing; and after \`aws account disable-region --region-name ap-south-2\` the sweep prints \`SKIP\` for it and can no longer see what is left. In an organisation, an SCP that denies unused Regions prevents the problem ({{lesson:m13-l3}}).`,
      `### Billed while they exist, and found by name or state rather than by tag`,
      { type: 'table', caption: 'The sweep has a direct check for each of these; the CLI query finds them too', head: ['Leave behind', 'Per hour', 'Per month (730 hours)', 'Find it (sweep line, or the CLI)', 'Delete it'], rows: [
        ['{{term:Provisioned concurrency}} on a Lambda alias ({{lesson:m08-l1}})', '{{cost:lambda.provisioned.gbsecond.x86 * 3600}} for each 1 GB environment (x86_64)', '{{cost:lambda.provisioned.gbsecond.x86 * 3600 * 730}} per environment, before any request', 'Sweep: *Lambda provisioned concurrency*. CLI: `aws lambda list-provisioned-concurrency-configs --function-name kl-place-order`', '`aws lambda delete-provisioned-concurrency-config --function-name kl-place-order --qualifier live`'],
        ['{{term:Route 53 Resolver}} endpoint, inbound or outbound ({{lesson:m03-l6}})', '{{cost:route53.resolver.eni.hour * 2}} (two IP addresses at least)', '{{cost:route53.resolver.eni.hour * 2 * 730}}', 'Sweep: *Route 53 VPC Resolver endpoints*. CLI: `aws route53resolver list-resolver-endpoints`', '`aws route53resolver delete-resolver-endpoint --resolver-endpoint-id "$ENDPOINT_ID"`'],
        ['{{term:AWS Global Accelerator}} accelerator ({{lesson:m04-l4}})', '{{price:ga.accelerator.hour}}', '{{cost:ga.accelerator.hour * 730}}, plus a premium per GB', 'Sweep: *Global Accelerator accelerators* (a global line). CLI: `aws globalaccelerator list-accelerators --region us-west-2` (the API lives only in us-west-2)', '`aws globalaccelerator update-accelerator --region us-west-2 --accelerator-arn "$ARN" --no-enabled`, wait until `aws globalaccelerator describe-accelerator --region us-west-2 --accelerator-arn "$ARN"` shows the status `DEPLOYED`, then `aws globalaccelerator delete-accelerator --region us-west-2 --accelerator-arn "$ARN"`'],
        ['{{term:CloudWatch alarm}} or dashboard ({{lesson:m12-l1}})', 'an alarm {{cost:cloudwatch.alarm.month / 730}}', 'an alarm {{price:cloudwatch.alarm.month}}; a dashboard beyond the free three {{price:cloudwatch.dashboard.month}}', 'Sweep: *CloudWatch alarms named kl-\\** and *CloudWatch dashboards named kl-\\**. CLI: `aws cloudwatch describe-alarms --alarm-name-prefix kl-`; `aws cloudwatch list-dashboards`', '`aws cloudwatch delete-alarms --alarm-names "$ALARM"`; `aws cloudwatch delete-dashboards --dashboard-names kl-orders`'],
        ['ECR repository without the project tag ({{lesson:m10-l3}})', 'per GB of images', '{{price:ecr.storage.gbmonth}}', 'Sweep: *ECR repositories named kl-\\** (untagged ones too). CLI: `aws ecr describe-repositories`', '`aws ecr delete-repository --repository-name kl-catalogue --force`']
      ] },
      `Services that bill only for the requests, messages or state transitions they process (Lambda functions without provisioned concurrency, API Gateway, SQS, SNS, EventBridge rules, Step Functions) cost nothing while idle. Delete them anyway in \`cleanup.sh\`, so the next lab starts from a clean account and the tag search stays readable.`,
      `### Run the sweep and read what it prints`,
      { type: 'steps', items: [
        'At the end of every lab run the lab\'s `cleanup.sh` from the lab folder. It deletes what the lab created, newest first, and ends with `../tools/sweep.sh`. The [Module 1 lab](#/learn/m01/lab) sets this up and shows the sweep catching a forgotten bucket and queue ({{lesson:m01-l4}}).',
        'To sweep on its own: `cd labs/tools && ./sweep.sh` for ap-south-1, ap-south-2, us-east-1 and the global services, or `REGIONS="ap-south-1" ./sweep.sh` for one Region. `VERBOSE=1` adds an `ok` line for every check that found nothing.',
        'Read the last line first: `PASS: nothing billable found in N checks.` with exit status 0 (or `PASS with N WARN line(s)` when some checks could not run), or `FAIL: N billable or forgotten resource(s) remain.` with exit status 1.',
        'For each `FAIL` line, look up its CHECK in the tables above and delete the RESOURCE, or run the lab\'s `cleanup.sh` again: every clean-up script is safe to repeat.',
        'Treat each `WARN` line as a decision: a check that could not run (access denied, not available in that Region, or HTTP 501 from AWS Emulator) never counts as a pass, and a log group without retention needs one.',
        'Then sweep again until the last line says `PASS`.'
      ] },
      { type: 'table', caption: 'The four columns of the sweep', head: ['Column', 'Values', 'Meaning'], rows: [
        ['STATE', '`FAIL`, `WARN`, `SKIP`, `ok`', '`FAIL`: billable or forgotten; `WARN`: not checked, or needs a decision; `SKIP`: the Region is not enabled for the account; `ok`: nothing found (only with `VERBOSE=1`)'],
        ['REGION', 'ap-south-1, ap-south-2, us-east-1 or `global`', '`global` covers Route 53, CloudFront, CloudFront web ACLs and buckets named `kl-*`'],
        ['CHECK', 'the names used in the tables above', '`Tagged project=kiranaloop` lists every tagged resource, billable or not; the other checks find billable resources whether or not they carry the tag, so one leftover can appear twice'],
        ['RESOURCE', 'an ARN, an ID or a name, sometimes with its state or size', 'What to delete. Resources tagged `keep=true`, such as the Module 1 trail bucket and the `kl-budget-alerts` topic, are left out of the tag check on purpose']
      ] },
      `The run below is real output from AWS Emulator. A hidden setup step leaves behind what a session that skipped \`cleanup.sh\` would: \`kl-vpc\` with a NAT gateway and its Elastic IP, an interface endpoint, a provisioned Kinesis stream with one shard, the provisioned table of lesson 7.8 and a log group without retention, all tagged the course way.`,
      { type: 'code', lang: 'bash', caption: 'Sweep a forgotten session (run from labs/tools)', code: `REGIONS="ap-south-1" ./sweep.sh; echo "exit status $?"`,
        run: { id: 'nlr-sweep-leftovers', env: 'emulator', transcript: true, cwd: 'labs/tools', timeout: 300, setup: LEFTOVERS, normalize: [['\\b\\d{2}:\\d{2} UTC\\b', '<hh:mm> UTC'], ['\\b\\d+\\.\\d+\\.\\d+\\.\\d+ eipalloc', '<ip> eipalloc']] } },
      `**Reading it.** Twelve FAIL lines and one WARN. Each billable leftover has its own service check (NAT gateways, Elastic IP addresses, interface endpoints, Kinesis data streams, DynamoDB provisioned tables). The tag check lists the tagged ones again (AWS Emulator's tag search leaves out the stream and the table), together with the VPC, subnet and internet gateway, which cost nothing but are still forgotten, and the log group, which also gets the WARN for having no retention. The exit status is 1. Then the clean-up the way each service expects it: newest first, each resource found again by name or tag, the endpoint before the subnet, the subnet before the VPC, and the NAT gateway deleted before its Elastic IP is released, because deleting a NAT gateway does not release its address. A deleted NAT gateway also stays visible for a while in the state \`deleted\`, and AWS Emulator's tag search keeps listing it, so the clean-up removes its tags first, as the Module 10 clean-up does for ECS resources that linger as \`INACTIVE\`.`,
      { type: 'code', lang: 'bash', caption: 'Clean up newest first, then sweep with VERBOSE=1 (run from labs/tools)', code: `aws logs delete-log-group --log-group-name /aws/lambda/kl-low-stock
aws dynamodb delete-table --table-name kl-orders-provisioned --query TableDescription.TableStatus --output text
aws kinesis delete-stream --stream-name kl-clickstream --enforce-consumer-deletion
VPC_ID=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
VPCE_IDS=$(aws ec2 describe-vpc-endpoints --filters Name=vpc-id,Values="$VPC_ID" --query 'VpcEndpoints[].VpcEndpointId' --output text)
aws ec2 delete-vpc-endpoints --vpc-endpoint-ids $VPCE_IDS --query 'length(Unsuccessful)'
NAT_ID=$(aws ec2 describe-nat-gateways --filter Name=vpc-id,Values="$VPC_ID" Name=state,Values=pending,available --query 'NatGateways[0].NatGatewayId' --output text)
ALLOC_ID=$(aws ec2 describe-nat-gateways --nat-gateway-ids "$NAT_ID" --query 'NatGateways[0].NatGatewayAddresses[0].AllocationId' --output text)
aws ec2 delete-tags --resources "$NAT_ID" --tags Key=project Key=lab Key=owner Key=expires
aws ec2 delete-nat-gateway --nat-gateway-id "$NAT_ID" --query NatGatewayId --output text
aws ec2 wait nat-gateway-deleted --nat-gateway-ids "$NAT_ID"
aws ec2 release-address --allocation-id "$ALLOC_ID"
for s in $(aws ec2 describe-subnets --filters Name=vpc-id,Values="$VPC_ID" --query 'Subnets[].SubnetId' --output text); do aws ec2 delete-subnet --subnet-id "$s"; done
IGW_ID=$(aws ec2 describe-internet-gateways --filters Name=attachment.vpc-id,Values="$VPC_ID" --query 'InternetGateways[0].InternetGatewayId' --output text)
aws ec2 detach-internet-gateway --internet-gateway-id "$IGW_ID" --vpc-id "$VPC_ID"
aws ec2 delete-internet-gateway --internet-gateway-id "$IGW_ID"
aws ec2 delete-vpc --vpc-id "$VPC_ID"
VERBOSE=1 REGIONS="ap-south-1" ./sweep.sh; echo "exit status $?"`,
        run: { id: 'nlr-sweep-clean', env: 'emulator', transcript: true, cwd: 'labs/tools', timeout: 300, normalize: [['\\b\\d{2}:\\d{2} UTC\\b', '<hh:mm> UTC']] } },
      `With \`VERBOSE=1\` the sweep shows every check it ran, which is the quickest way to see what it covers. Every line is \`ok\` and the exit status is 0: deleting the log group, not only giving it a retention period, is what clears it from the tag check. In your account the same run also covers ap-south-2 (\`SKIP\` until you enable it in Module 13) and us-east-1, and takes about a minute.`,
      { type: 'callout', kind: 'tip', title: 'Keep these between labs', md: `The Module 1 guardrails stay for the whole course: the budgets \`kl-zero-spend\` and \`kl-monthly\`, the anomaly monitor, the trail \`kl-trail\` with its bucket and the topic \`kl-budget-alerts\`. Where they take tags they carry \`keep=true\`, so the sweep leaves them out of its tag check; none of them is billed by the hour.` },
      { type: 'widget', widget: 'cost-estimator', preset: 'left-running', caption: 'Price your own leftovers: untick what you deleted and compare a day, a week and a month with your remaining credits.' }
    ]
  });

  COURSE.addPage({
    id: 'adr-template',
    title: 'Architecture decision record template',
    intro: 'A one-page template for recording an architecture decision (title, status, date, context, decision, consequences and the alternatives considered), with guidance for each section and a short KiranaLoop example.',
    blocks: [
      `An **architecture decision record** (ADR) is a short document about one decision that is hard or expensive to change: why there is no NAT gateway, why orders live in one DynamoDB table, why the platform runs on ECS and not EKS. Months later it answers the question every new teammate and every interviewer asks, "why is it like this?", without anyone having to remember. The records together form the **decision log** of the system.

Write one when a decision is hard to reverse, costs money every month, changes how teams work, or is likely to be questioned. Keep ADRs in the repository next to the code (for example \`docs/adr/0002-no-nat-gateway.md\`) and review them in pull requests like code. Once an ADR is accepted, do not rewrite its decision: if the decision changes, write a new ADR that supersedes it, so the history stays readable.`,
      { type: 'table', caption: 'The sections and what goes in each', head: ['Section', 'What to write', 'Check before you submit'], rows: [
        ['Title', '`ADR-NNN: <the decision as a short phrase>`, numbered in order and never reused, for example "ADR-002: Private subnets reach AWS services through VPC endpoints, not a NAT gateway"', 'Could someone skimming the list of titles guess what was decided?'],
        ['Status', 'One of **Proposed** (under review), **Accepted**, **Rejected** (kept, so the question is not reopened), **Superseded by ADR-NNN**, or **Deprecated**', 'Only one status at a time, and the record is updated when it changes'],
        ['Date', 'The day the status last changed, in ISO 8601 (`2026-12-23`)', 'Prices and limits in the context are as of this date'],
        ['Context', 'The forces: the requirement, constraints (budget, team skills, the Free plan, Regions), numbers with sources (traffic, RPO and RTO, prices with Region and date) and what is still uncertain', 'Would someone who disagrees with the decision accept that this context is fair? No solution belongs here yet'],
        ['Decision', 'One decision in the active voice: "We will …", specific enough to verify (names, settings, limits)', 'Could a reviewer check a pull request against it?'],
        ['Consequences', 'What becomes easier and what becomes harder; the cost (per month, through a dated price); risks and how you will notice them; follow-up work; the trigger that should make you revisit the decision', 'At least one consequence is negative. A decision with only upsides has not been examined'],
        ['Alternatives considered', 'Each realistic option and why it lost, in one or two sentences; include "do nothing" when it is a real option', 'Would the person who prefers that option recognise it as fairly described?']
      ] },
      { type: 'code', lang: 'text', caption: 'docs/adr/NNNN-short-title.md: copy this into your repository', illustrative: 'A template to copy into your own repository; there is nothing to run', code: `# ADR-NNN: <decision as a short phrase>

Status: Proposed | Accepted | Rejected | Superseded by ADR-NNN | Deprecated
Date: YYYY-MM-DD
Deciders: <names or roles>
Module or component: <where it applies>

## Context
<The problem and the forces: requirements, constraints, numbers with their sources
and dates, what is uncertain. No solution yet.>

## Decision
We will <one decision, specific enough to check>.

## Consequences
- Easier: <what improves>
- Harder: <what gets worse, and who pays for it>
- Cost: <per month, with the price, Region and date it was checked>
- Watch: <the metric, alarm or review that tells us the decision is going wrong>
- Revisit when: <the event that should reopen the decision>

## Alternatives considered
- <Option>: <why it lost>
- <Option>: <why it lost>` },
      { type: 'callout', kind: 'tip', title: 'Five habits that make ADRs useful', md: `1. **One decision per record.** "Use DynamoDB and EventBridge and Fargate" is three ADRs.
2. **Write it before you build**, as Proposed, and let the review change it; recording after the fact turns into justification.
3. **Numbers with dates.** "NAT is expensive" persuades nobody; a monthly figure for a named Region, with the date the price was checked, does.
4. **Name the trigger to revisit**, such as "when a workload needs a third-party API", so the decision does not outlive its reasons.
5. **Link it** from the code it governs: the README of the stack, a comment above the construct, the pull request that implements it.` },
      `### A short filled-in example`,
      `#### Example ADR: Keep lab log groups for seven days

**Status:** Accepted · **Date:** 2026-12-23 · **Applies to:** every lab from Module 8 on and the Module 11 CDK app

**Context.** Lambda, API Gateway and Step Functions write to CloudWatch Logs, and a log group that a service creates by itself never expires and carries no tags, so it survives \`cleanup.sh\` and \`cdk destroy\`. Storage costs {{price:cloudwatch.logs.storage.gbmonth}} for as long as the events are kept, on top of {{price:cloudwatch.logs.ingest.gb}} once. A lab is debugged within the same week; audit history lives in CloudTrail, not in application logs.

**Decision.** Every lab creates its log groups itself, before the first invocation, with a retention period of 7 days (\`aws logs put-retention-policy --retention-in-days 7\` in the scripts, \`RetentionDays.ONE_WEEK\` in the CDK app), tags them like every other resource and deletes them in \`cleanup.sh\`.

**Consequences.** Storage stops growing after a week, and the sweep's \`Log groups without retention\` line stays empty, so a WARN there points at something new. Logs older than seven days are gone: a problem noticed later must be reproduced. Each script needs one more step before the first invocation. Revisit for production, where retention follows the audit and incident policy and older logs are exported to S3 with a lifecycle rule.

**Alternatives considered.** *Never expire, the default*: storage grows for ever and the groups outlive their labs. *One day*: too short to investigate on Monday what failed on Saturday. *Export every group to S3*: more moving parts than a learning account needs.`,
      `The KiranaLoop decisions the course makes, from the missing NAT gateway to the pilot light in Hyderabad, are recorded in the same shape on the **Architecture decision records** page of the Reference section. Write your own ADRs as you build the portfolio projects: they are good material for "tell me about a design decision you made" in interviews.

Source: [Architectural decision record process (AWS Prescriptive Guidance)](https://docs.aws.amazon.com/prescriptive-guidance/latest/architectural-decision-records/adr-process.html), which describes the lifecycle used here; the [ADR GitHub organization](https://adr.github.io/) collects other templates.`
    ]
  });
})();
