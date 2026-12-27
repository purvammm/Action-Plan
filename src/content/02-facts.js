/* Verified facts: prices, versions and values. Prices are on-demand USD for Asia Pacific
   (Mumbai), ap-south-1, unless the region field says otherwise, extracted on 23 Dec 2026 from the
   AWS Price List Bulk API (the "src" offer file) and shown with the human pricing page ("url").
   Part 1 (this block): prices extracted by the orchestrator. The research agent extends this file
   with the remaining prices, versions, values and sources. */
(function () {
  var D = '2026-12-23';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function src(offer, region) { return API + offer + '/current/' + (region || 'ap-south-1') + '/index.json'; }
  function p(label, usd, unit, url, offer, notes, region) {
    return { label: label, usd: usd, unit: unit, region: region || 'ap-south-1', checked: D, url: url,
      src: src(offer, region === 'global' || region === 'India edge' ? 'aws-other' : region), notes: notes || '' };
  }
  var VPC = 'https://aws.amazon.com/vpc/pricing/';
  var EC2 = 'https://aws.amazon.com/ec2/pricing/on-demand/';
  var EBS = 'https://aws.amazon.com/ebs/pricing/';
  var S3 = 'https://aws.amazon.com/s3/pricing/';
  var DDB = 'https://aws.amazon.com/dynamodb/pricing/';
  var CW = 'https://aws.amazon.com/cloudwatch/pricing/';

  COURSE.setFacts({
    checkedOn: D,
    region: 'ap-south-1',
    currency: 'USD',
    prices: {
      // Networking
      'vpc.nat.zonal.hour': p('NAT gateway (zonal), per hour', 0.056, 'per hour', VPC, 'AmazonEC2', 'Charged for every hour the NAT gateway exists, even with no traffic.'),
      'vpc.nat.zonal.gb': p('NAT gateway (zonal) data processing', 0.056, 'per GB processed', VPC, 'AmazonEC2', 'On top of any data transfer charges.'),
      'vpc.nat.regional.hour': p('Regional NAT gateway, per Availability Zone per hour', 0.056, 'per hour per Availability Zone', VPC, 'AmazonEC2', 'Billed for every hour the gateway is configured in each Availability Zone: a regional NAT gateway active in three AZs for one hour is three NAT gateway-hours (3 × the hourly price). It expands into and contracts from AZs as your workloads appear or leave, and billing adjusts automatically. Partial hours are billed as full hours. Price List usage type RegionalNatGateway-Hours (same hourly rate as a zonal gateway).'),
      'vpc.nat.regional.gb': p('Regional NAT gateway data processing', 0.056, 'per GB processed', VPC, 'AmazonEC2', 'Charged for every GB processed, whatever its source or destination, plus standard data transfer charges.'),
      'vpc.ipv4.hour': p('Public IPv4 address (in use or idle)', 0.005, 'per hour', VPC, 'AmazonVPC', 'Every public IPv4 address, attached or not, including those on load balancers and NAT gateways.'),
      'vpc.endpoint.interface.hour': p('Interface VPC endpoint, per Availability Zone', 0.013, 'per hour', 'https://aws.amazon.com/privatelink/pricing/', 'AmazonVPC', 'Charged per endpoint per AZ in which it has a network interface.'),
      'vpc.endpoint.interface.gb': p('Interface VPC endpoint data processing', 0.01, 'per GB processed', 'https://aws.amazon.com/privatelink/pricing/', 'AmazonVPC', 'First 1 PB per month.'),
      'vpc.endpoint.gateway': p('Gateway VPC endpoint (S3 or DynamoDB)', 0, 'no charge', 'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html', 'AmazonVPC', 'Gateway endpoints have no hourly or data processing charge.'),
      'vpc.tgw.attachment.hour': p('Transit Gateway attachment', 0.07, 'per hour', 'https://aws.amazon.com/transit-gateway/pricing/', 'AmazonVPC'),
      'vpc.tgw.gb': p('Transit Gateway data processing', 0.02, 'per GB processed', 'https://aws.amazon.com/transit-gateway/pricing/', 'AmazonVPC'),
      'vpc.vpn.connection.hour': p('Site-to-Site VPN connection', 0.05, 'per hour', 'https://aws.amazon.com/vpn/pricing/', 'AmazonVPC'),
      'data.interaz.gb': p('Data transfer between Availability Zones', 0.01, 'per GB in each direction', 'https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer', 'AWSDataTransfer', 'Charged both out of the sending AZ and into the receiving AZ.'),
      'data.internet.out.gb': p('Data transfer out to the internet (first 10 TB per month)', 0.1093, 'per GB', 'https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer', 'AWSDataTransfer', 'After the first 100 GB per month, which is free across all Regions.'),
      'data.interregion.gb': p('Data transfer from Mumbai to Hyderabad (ap-south-2)', 0.086, 'per GB', 'https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer', 'AWSDataTransfer', 'Inter-Region transfer out of ap-south-1; the receiving Region does not charge for data in.'),
      // Edge
      'elb.alb.hour': p('Application Load Balancer, per hour', 0.0239, 'per hour', 'https://aws.amazon.com/elasticloadbalancing/pricing/', 'AWSELB', 'Plus LCUs, plus a public IPv4 address per AZ for an internet-facing load balancer.'),
      'elb.alb.lcu.hour': p('Application Load Balancer capacity unit (LCU)', 0.008, 'per LCU-hour', 'https://aws.amazon.com/elasticloadbalancing/pricing/', 'AWSELB'),
      'elb.nlb.hour': p('Network Load Balancer, per hour', 0.0239, 'per hour', 'https://aws.amazon.com/elasticloadbalancing/pricing/', 'AWSELB'),
      'elb.nlb.lcu.hour': p('Network Load Balancer capacity unit (NLCU)', 0.006, 'per NLCU-hour', 'https://aws.amazon.com/elasticloadbalancing/pricing/', 'AWSELB'),
      'cloudfront.india.gb': p('CloudFront data transfer out to the internet, India edge (first 10 TB)', 0.109, 'per GB', 'https://aws.amazon.com/cloudfront/pricing/', 'AmazonCloudFront', 'Pay-as-you-go price for viewers served from India edge locations; the always-free tier and flat-rate plans are separate.', 'India edge'),
      'waf.webacl.month': p('AWS WAF web ACL (protection pack)', 5, 'per month', 'https://aws.amazon.com/waf/pricing/', 'awswaf', 'Prorated by the hour.'),
      'waf.rule.month': p('AWS WAF rule', 1, 'per month', 'https://aws.amazon.com/waf/pricing/', 'awswaf', 'Per rule or rule group in a web ACL; prorated by the hour.'),
      'waf.requests.million': p('AWS WAF requests', 0.6, 'per million requests', 'https://aws.amazon.com/waf/pricing/', 'awswaf'),
      'route53.zone.month': p('Route 53 hosted zone (first 25)', 0.5, 'per month', 'https://aws.amazon.com/route53/pricing/', 'AmazonRoute53', 'Not prorated: a zone kept for more than 12 hours is charged for the month.', 'global'),
      'route53.queries.million': p('Route 53 standard queries (first 1 billion)', 0.4, 'per million queries', 'https://aws.amazon.com/route53/pricing/', 'AmazonRoute53', 'Queries to alias records that point at AWS resources are free.', 'global'),
      'route53.healthcheck.month': p('Route 53 health check of an AWS endpoint (beyond the first 50)', 0.5, 'per month', 'https://aws.amazon.com/route53/pricing/', 'AmazonRoute53', 'The first 50 health checks of AWS endpoints are free.', 'global'),
      'ga.accelerator.hour': p('Global Accelerator fixed fee', 0.025, 'per hour', 'https://aws.amazon.com/global-accelerator/pricing/', 'AWSGlobalAccelerator', 'Plus a data transfer-premium per GB that depends on source and destination.', 'global'),
      // Compute
      'ec2.t4g.micro.hour': p('EC2 t4g.micro (Linux, On-Demand)', 0.0056, 'per hour', EC2, 'AmazonEC2'),
      'ec2.t4g.small.hour': p('EC2 t4g.small (Linux, On-Demand)', 0.0112, 'per hour', EC2, 'AmazonEC2'),
      'ec2.t3.micro.hour': p('EC2 t3.micro (Linux, On-Demand)', 0.0112, 'per hour', EC2, 'AmazonEC2'),
      'ec2.t3.small.hour': p('EC2 t3.small (Linux, On-Demand)', 0.0224, 'per hour', EC2, 'AmazonEC2'),
      'ec2.c7i-flex.large.hour': p('EC2 c7i-flex.large (Linux, On-Demand)', 0.08479, 'per hour', EC2, 'AmazonEC2'),
      'ec2.m7i-flex.large.hour': p('EC2 m7i-flex.large (Linux, On-Demand)', 0.10075, 'per hour', EC2, 'AmazonEC2'),
      'ec2.m7i.large.hour': p('EC2 m7i.large (Linux, On-Demand)', 0.10605, 'per hour', EC2, 'AmazonEC2'),
      'ec2.c7i.large.hour': p('EC2 c7i.large (Linux, On-Demand)', 0.08925, 'per hour', EC2, 'AmazonEC2'),
      'ec2.m7g.large.hour': p('EC2 m7g.large (Graviton3, Linux, On-Demand)', 0.0583, 'per hour', EC2, 'AmazonEC2'),
      'ec2.m8g.large.hour': p('EC2 m8g.large (Graviton4, Linux, On-Demand)', 0.06416, 'per hour', EC2, 'AmazonEC2'),
      'ec2.c8g.large.hour': p('EC2 c8g.large (Graviton4, Linux, On-Demand)', 0.05398, 'per hour', EC2, 'AmazonEC2'),
      'ec2.m9g.large.hour': p('EC2 m9g.large (Graviton5, Linux, On-Demand)', 0.10266, 'per hour', EC2, 'AmazonEC2'),
      'ec2.c9g.large.hour': p('EC2 c9g.large (Graviton5, Linux, On-Demand)', 0.08636, 'per hour', EC2, 'AmazonEC2'),
      'ebs.gp3.gbmonth': p('EBS gp3 storage', 0.0912, 'per GB-month', EBS, 'AmazonEC2', 'Includes 3,000 IOPS and 125 MiB/s baseline.'),
      'ebs.gp3.iops.month': p('EBS gp3 provisioned IOPS above 3,000', 0.0057, 'per IOPS-month', EBS, 'AmazonEC2'),
      'ebs.gp3.throughput.month': p('EBS gp3 provisioned throughput above 125 MiB/s', 0.0456, 'per MiB/s-month', EBS, 'AmazonEC2'),
      'ebs.io2.gbmonth': p('EBS io2 storage', 0.131, 'per GB-month', EBS, 'AmazonEC2'),
      'ebs.io2.iops.month': p('EBS io2 provisioned IOPS (up to 32,000)', 0.068, 'per IOPS-month', EBS, 'AmazonEC2', 'Lower tiers apply from 32,001 and above 64,000 IOPS.'),
      'ebs.st1.gbmonth': p('EBS st1 (throughput optimised HDD)', 0.051, 'per GB-month', EBS, 'AmazonEC2'),
      'ebs.sc1.gbmonth': p('EBS sc1 (cold HDD)', 0.0174, 'per GB-month', EBS, 'AmazonEC2'),
      'ebs.snapshot.gbmonth': p('EBS snapshot storage (standard tier)', 0.05, 'per GB-month', EBS, 'AmazonEC2'),
      'ebs.gp3a.gbmonth': p('EBS gp3a (Adaptive) consumed storage, first tier', 0.0912, 'per GB-month consumed', EBS, 'AmazonEC2', 'Adaptive volumes charge for consumed storage; a lower second tier exists.'),
      'lambda.requests.million': p('Lambda requests', 0.2, 'per million requests', 'https://aws.amazon.com/lambda/pricing/', 'AWSLambda'),
      'lambda.gbsecond.x86': p('Lambda compute, x86 (first 6 billion GB-s per month)', 0.0000166667, 'per GB-second', 'https://aws.amazon.com/lambda/pricing/', 'AWSLambda'),
      'lambda.gbsecond.arm': p('Lambda compute, Arm/Graviton (first 7.5 billion GB-s per month)', 0.0000133334, 'per GB-second', 'https://aws.amazon.com/lambda/pricing/', 'AWSLambda'),
      'fargate.vcpu.hour.arm': p('Fargate vCPU, Linux/Arm', 0.02383, 'per vCPU-hour', 'https://aws.amazon.com/fargate/pricing/', 'AmazonECS'),
      'fargate.gb.hour.arm': p('Fargate memory, Linux/Arm', 0.00261, 'per GB-hour', 'https://aws.amazon.com/fargate/pricing/', 'AmazonECS'),
      'fargate.vcpu.hour.x86': p('Fargate vCPU, Linux/x86', 0.04256, 'per vCPU-hour', 'https://aws.amazon.com/fargate/pricing/', 'AmazonECS'),
      'fargate.gb.hour.x86': p('Fargate memory, Linux/x86', 0.004655, 'per GB-hour', 'https://aws.amazon.com/fargate/pricing/', 'AmazonECS'),
      'eks.cluster.hour': p('EKS cluster, standard support', 0.1, 'per cluster-hour', 'https://aws.amazon.com/eks/pricing/', 'AmazonEKS'),
      'eks.cluster.extended.hour': p('EKS cluster on extended support (total)', 0.6, 'per cluster-hour', 'https://aws.amazon.com/eks/pricing/', 'AmazonEKS', 'The Price List shows the standard 0.10 plus an extended-support charge of 0.50 per cluster-hour.'),
      'ecr.storage.gbmonth': p('ECR image storage', 0.1, 'per GB-month', 'https://aws.amazon.com/ecr/pricing/', 'AmazonECR'),
      // Storage
      's3.standard.gbmonth': p('S3 Standard storage (first 50 TB)', 0.025, 'per GB-month', S3, 'AmazonS3'),
      's3.int.frequent.gbmonth': p('S3 Intelligent-Tiering, Frequent Access tier (first 50 TB)', 0.025, 'per GB-month', S3, 'AmazonS3'),
      's3.int.monitoring.1k': p('S3 Intelligent-Tiering monitoring and automation', 0.0025, 'per 1,000 objects per month', S3, 'AmazonS3', 'Objects smaller than 128 KB are not monitored or charged.'),
      's3.standard-ia.gbmonth': p('S3 Standard-IA storage', 0.0138, 'per GB-month', S3, 'AmazonS3', 'Minimum 30 days and 128 KB billable object size.'),
      's3.onezone-ia.gbmonth': p('S3 One Zone-IA storage', 0.011, 'per GB-month', S3, 'AmazonS3'),
      's3.glacier-ir.gbmonth': p('S3 Glacier Instant Retrieval storage', 0.005, 'per GB-month', S3, 'AmazonS3', 'Minimum 90 days.'),
      's3.glacier-fr.gbmonth': p('S3 Glacier Flexible Retrieval storage', 0.0045, 'per GB-month', S3, 'AmazonS3', 'Minimum 90 days.'),
      's3.put.1k': p('S3 PUT, COPY, POST or LIST requests (Standard)', 0.005, 'per 1,000 requests', S3, 'AmazonS3'),
      's3.get.1k': p('S3 GET and other requests (Standard)', 0.0004, 'per 1,000 requests', S3, 'AmazonS3'),
      's3.standard-ia.retrieval.gb': p('S3 Standard-IA retrieval', 0.01, 'per GB retrieved', S3, 'AmazonS3'),
      's3.files.gbmonth': p('Amazon S3 Files storage', 0.33, 'per GB-month', S3, 'AmazonS3', 'Price List usage type Files-TimedStorage-ByteHrs; reads and writes through the file system are charged separately.'),
      's3.files.read.gb': p('Amazon S3 Files reads', 0.03, 'per GB', S3, 'AmazonS3'),
      's3.files.write.gb': p('Amazon S3 Files writes', 0.07, 'per GB', S3, 'AmazonS3'),
      'efs.standard.gbmonth': p('EFS Standard storage', 0.33, 'per GB-month', 'https://aws.amazon.com/efs/pricing/', 'AmazonEFS'),
      'efs.ia.gbmonth': p('EFS Infrequent Access storage', 0.0272, 'per GB-month', 'https://aws.amazon.com/efs/pricing/', 'AmazonEFS'),
      // Databases
      'ddb.ondemand.wru.million': p('DynamoDB on-demand write request units', 0.71, 'per million WRUs', DDB, 'AmazonDynamoDB'),
      'ddb.ondemand.rru.million': p('DynamoDB on-demand read request units', 0.1425, 'per million RRUs', DDB, 'AmazonDynamoDB'),
      'ddb.storage.gbmonth': p('DynamoDB Standard table storage (beyond 25 GB free)', 0.285, 'per GB-month', DDB, 'AmazonDynamoDB', 'The first 25 GB-month per Region is free.'),
      'ddb.wcu.hour': p('DynamoDB provisioned write capacity unit', 0.00074, 'per WCU-hour', DDB, 'AmazonDynamoDB', 'Beyond the 25 WCU always-free allowance.'),
      'ddb.rcu.hour': p('DynamoDB provisioned read capacity unit', 0.000148, 'per RCU-hour', DDB, 'AmazonDynamoDB', 'Beyond the 25 RCU always-free allowance.'),
      'ddb.pitr.gbmonth': p('DynamoDB point-in-time recovery storage', 0.228, 'per GB-month', DDB, 'AmazonDynamoDB'),
      'ddb.global.rwru.million': p('DynamoDB replicated write request units (global tables, on-demand)', 0.71, 'per million rWRUs', DDB, 'AmazonDynamoDB', 'Charged in each replica Region.'),
      'elasticache.serverless.valkey.ecpu.million': p('ElastiCache Serverless for Valkey processing units', 0.0015, 'per million ECPUs', 'https://aws.amazon.com/elasticache/pricing/', 'AmazonElastiCache'),
      'elasticache.t4g.micro.hour': p('ElastiCache cache.t4g.micro node (Redis OSS or Memcached)', 0.02, 'per node-hour', 'https://aws.amazon.com/elasticache/pricing/', 'AmazonElastiCache', 'Valkey nodes are priced lower than Redis OSS nodes; check the pricing page.'),
      // Integration
      'sqs.standard.million': p('SQS standard queue requests (first 100 billion)', 0.4, 'per million requests', 'https://aws.amazon.com/sqs/pricing/', 'AWSQueueService', 'The first 1 million requests per month are free; each 64 KB chunk counts as one request.'),
      'sqs.fifo.million': p('SQS FIFO queue requests (first 100 billion)', 0.5, 'per million requests', 'https://aws.amazon.com/sqs/pricing/', 'AWSQueueService'),
      'sns.publish.million': p('SNS API requests (beyond the first million)', 0.5, 'per million requests', 'https://aws.amazon.com/sns/pricing/', 'AmazonSNS', 'Deliveries to SQS and Lambda are free; other endpoints are priced separately.'),
      'eventbridge.events.million': p('EventBridge custom events published', 1, 'per million events', 'https://aws.amazon.com/eventbridge/pricing/', 'AWSEvents', 'Each 64 KB chunk counts as one event; AWS service events to the default bus are free.'),
      'sfn.standard.1k': p('Step Functions Standard state transitions', 0.0285, 'per 1,000 transitions', 'https://aws.amazon.com/step-functions/pricing/', 'AmazonStates', 'The first 4,000 transitions per month are free.'),
      'sfn.express.million': p('Step Functions Express requests', 1, 'per million requests', 'https://aws.amazon.com/step-functions/pricing/', 'AmazonStates', 'Plus duration per GB-second (first tier 0.00001667).'),
      'apigw.http.million': p('API Gateway HTTP API requests (first 300 million)', 1.05, 'per million requests', 'https://aws.amazon.com/api-gateway/pricing/', 'AmazonApiGateway'),
      'apigw.rest.million': p('API Gateway REST API requests (first 333 million)', 3.5, 'per million requests', 'https://aws.amazon.com/api-gateway/pricing/', 'AmazonApiGateway'),
      'kinesis.shard.hour': p('Kinesis Data Streams provisioned shard', 0.0175, 'per shard-hour', 'https://aws.amazon.com/kinesis/data-streams/pricing/', 'AmazonKinesis', 'Plus PUT payload units.'),
      'kinesis.ondemand.stream.hour': p('Kinesis Data Streams on-demand stream', 0.0517, 'per stream-hour', 'https://aws.amazon.com/kinesis/data-streams/pricing/', 'AmazonKinesis', 'Plus data written and read per GB.'),
      'kinesis.ondemand.gb.in': p('Kinesis Data Streams on-demand data written', 0.1023, 'per GB', 'https://aws.amazon.com/kinesis/data-streams/pricing/', 'AmazonKinesis'),
      'firehose.gb': p('Amazon Data Firehose ingestion, Direct PUT (first 500 TB)', 0.034, 'per GB ingested', 'https://aws.amazon.com/firehose/pricing/', 'AmazonKinesisFirehose', 'Billed in 5 KB increments per record.'),
      'cognito.essentials.mau': p('Cognito user pools, Essentials tier', 0.015, 'per monthly active user', 'https://aws.amazon.com/cognito/pricing/', 'AmazonCognito', 'Beyond the free monthly active users of the tier; see the pricing page for the free-tier size.'),
      // Security and operations
      'kms.key.month': p('KMS customer managed key', 1, 'per key per month', 'https://aws.amazon.com/kms/pricing/', 'awskms', 'Prorated hourly; each rotated key version adds a charge for the first two rotations.'),
      'kms.requests.10k': p('KMS symmetric API requests', 0.03, 'per 10,000 requests', 'https://aws.amazon.com/kms/pricing/', 'awskms', 'The first 20,000 requests per month are free.'),
      'secrets.secret.month': p('Secrets Manager secret', 0.4, 'per secret per month', 'https://aws.amazon.com/secrets-manager/pricing/', 'AWSSecretsManager', 'Prorated by the hour.'),
      'secrets.api.10k': p('Secrets Manager API calls', 0.05, 'per 10,000 calls', 'https://aws.amazon.com/secrets-manager/pricing/', 'AWSSecretsManager'),
      'cloudwatch.logs.ingest.gb': p('CloudWatch Logs ingestion, Standard log class', 0.67, 'per GB ingested', CW, 'AmazonCloudWatch'),
      'cloudwatch.logs.storage.gbmonth': p('CloudWatch Logs storage (archived)', 0.03, 'per GB-month', CW, 'AmazonCloudWatch', 'Compressed size; kept until the log group retention expires (default never).'),
      'cloudwatch.logs.insights.gb': p('CloudWatch Logs Insights data scanned', 0.0067, 'per GB scanned', CW, 'AmazonCloudWatch'),
      'cloudwatch.metric.month': p('CloudWatch custom metric (first 10,000)', 0.3, 'per metric-month', CW, 'AmazonCloudWatch', 'Each unique combination of name and dimensions is one metric; prorated hourly.'),
      'cloudwatch.alarm.month': p('CloudWatch alarm, standard resolution', 0.1, 'per alarm metric-month', CW, 'AmazonCloudWatch'),
      'xray.traces.million': p('X-Ray traces recorded (beyond the free tier)', 5, 'per million traces', 'https://aws.amazon.com/xray/pricing/', 'AWSXRay', 'The first 100,000 traces per month are free.'),
      'config.item': p('AWS Config configuration item recorded (continuous recording)', 0.003, 'per configuration item', 'https://aws.amazon.com/config/pricing/', 'AWSConfig'),
      'backup.warm.gbmonth': p('AWS Backup warm storage for S3 backups', 0.055, 'per GB-month', 'https://aws.amazon.com/backup/pricing/', 'AWSBackup', 'Other resource types have their own backup storage prices.')
    }
  });
})();

/* Part 2 (research agent, 23 Dec 2026): the remaining contract price ids. Each was read from the
   Price List Bulk API offer file named in "src" (or, where stated, the file the pricing page links
   to) and cross-checked against the data the human pricing page ("url") loads for Asia Pacific (Mumbai). */
(function () {
  var D = '2026-12-23';
  var API = 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/';
  function offer(code, region) { return API + code + '/current/' + (region || 'ap-south-1') + '/index.json'; }
  function p(label, usd, unit, url, src, notes, region) {
    return { label: label, usd: usd, unit: unit, region: region || 'ap-south-1', checked: D, url: url, src: src, notes: notes || '' };
  }
  var VPC = 'https://aws.amazon.com/vpc/pricing/';
  var CW = 'https://aws.amazon.com/cloudwatch/pricing/';
  var LAMBDA = 'https://aws.amazon.com/lambda/pricing/';
  var RDSPG = 'https://aws.amazon.com/rds/postgresql/pricing/';
  var AURORA = 'https://aws.amazon.com/rds/aurora/pricing/';
  var EC = 'https://aws.amazon.com/elasticache/pricing/';

  COURSE.setFacts({
    prices: {
      // Networking
      'vpc.reachability.analysis': p('VPC Reachability Analyzer, per analysis', 0.1, 'per analysis', VPC, offer('AmazonVPC'),
        'Each path analysis you run is charged once, so ten runs between the same two instances cost ten analyses. Price List usage type Analysis-Runs.'),
      'vpc.flowlogs.cwl.gb': p('VPC Flow Logs to CloudWatch Logs (vended logs, Standard log class, first 10 TB per month)', 0.67, 'per GB ingested', CW, offer('AmazonCloudWatch'),
        'Flow logs are billed as CloudWatch vended logs. Monthly volume tiers: next 20 TB 0.335, next 20 TB 0.134, over 50 TB 0.067 per GB. The Infrequent Access log class halves ingestion (0.335 per GB for the first 10 TB). Storage is charged on top at the CloudWatch Logs storage price (cloudwatch.logs.storage.gbmonth, compressed size). Price List usage type VendedLog-Bytes.'),
      // Edge
      'cloudfront.india.https.10k': p('CloudFront HTTPS requests, India edge locations', 0.012, 'per 10,000 requests', 'https://aws.amazon.com/cloudfront/pricing/', offer('AmazonCloudFront', 'aws-other'),
        'Pay-as-you-go price for requests served from India edge locations (Price List IN-Requests-Tier2-HTTPS, 0.0000012 per request). HTTP requests cost 0.009 per 10,000. The always-free allowance and the flat-rate plans are separate.', 'India edge'),
      'route53.domain.com.year': p('Route 53 Domains: .com registration or renewal (global)', 16, 'per year', 'https://aws.amazon.com/route53/pricing/',
        'https://d32ze2gidvkk54.cloudfront.net/Amazon_Route_53_Domain_Registration_Pricing_20140731.pdf?v=7KR9MP',
        'From the per-TLD price list linked from the Route 53 pricing page: .com registration and yearly renewal 16.00, transfer in 16.00, change of ownership free, fees and taxes extra. Promotional credits (which is what Free plan credits are) cannot pay for domain registration, so this is a real charge to your card. A hosted zone (route53.zone.month) is charged separately.', 'global'),
      'shield.advanced.month': p('AWS Shield Advanced subscription (global)', 3000, 'per month', 'https://aws.amazon.com/shield/pricing/', offer('AWSShield', 'aws-other'),
        'Needs a 1-year subscription commitment, and data transfer out from protected resources is charged on top (for example 0.05 per GB for the first 100 TB from load balancers or Elastic IPs in Mumbai). Shield Standard protects every account at no extra cost. Never subscribe in a learning account. Price List usage type Shield-Monthly-Fee.', 'global'),
      // Compute
      'lambda.provisioned.gbsecond.x86': p('Lambda provisioned concurrency, x86 (concurrency charge)', 0.0000044985, 'per GB-second', LAMBDA, offer('AWSLambda'),
        'Provisioned concurrency has two charges. (1) This concurrency charge: memory (GB) × configured concurrency × seconds it is enabled, whether or not any request arrives. (2) While requests run on those environments, a lower duration price (lambda.provisioned.duration.gbsecond.x86) replaces the standard one, and the normal request charge applies. Invocations beyond the configured concurrency are billed at the standard duration price. Arm prices are 20% lower. Price List usage type Lambda-Provisioned-Concurrency.'),
      'lambda.provisioned.duration.gbsecond.x86': p('Lambda duration on provisioned concurrency, x86', 0.0000104966, 'per GB-second', LAMBDA, offer('AWSLambda'),
        'The second provisioned concurrency charge: compute time of invocations served by provisioned environments. Price List usage type Lambda-Provisioned-GB-Second.'),
      // Storage
      's3.deep-archive.gbmonth': p('S3 Glacier Deep Archive storage', 0.002, 'per GB-month', 'https://aws.amazon.com/s3/pricing/', offer('AmazonS3GlacierDeepArchive'),
        'Deep Archive has its own Price List offer (AmazonS3GlacierDeepArchive, usage type TimedStorage-GDA-ByteHrs), which is why it is not in the AmazonS3 file; the S3 pricing page shows the same price for Mumbai. Minimum storage duration 180 days. Each object also carries 40 KB of metadata (8 KB at S3 Standard rates, 32 KB at Deep Archive rates). Retrieval: standard (within 12 hours) 0.024 per GB, bulk 0.005 per GB.'),
      // Databases
      'rds.pg.t4g.micro.hour': p('RDS for PostgreSQL db.t4g.micro, Single-AZ', 0.021, 'per hour', RDSPG, offer('AmazonRDS'),
        'Instance hours only; storage (rds.gp3.gbmonth) and data transfer are extra.'),
      'rds.pg.t4g.micro.multiaz.hour': p('RDS for PostgreSQL db.t4g.micro, Multi-AZ instance (one standby)', 0.042, 'per hour', RDSPG, offer('AmazonRDS'),
        'Twice the Single-AZ price because a synchronous standby runs in a second Availability Zone; Multi-AZ storage is also charged at twice the Single-AZ rate (0.262 per GB-month for gp3). Multi-AZ DB clusters with two readable standbys are priced separately.'),
      'rds.gp3.gbmonth': p('RDS General Purpose (gp3) storage, Single-AZ', 0.131, 'per GB-month', RDSPG, offer('AmazonRDS'),
        'RDS for PostgreSQL, Single-AZ. Multi-AZ: 0.262 per GB-month. Provisioned IOPS above the included baseline cost 0.023 per IOPS-month and extra throughput 0.091 per MiBps-month.'),
      'rds.extended.vcpu.hour': p('RDS Extended Support for PostgreSQL, years 1 and 2', 0.114, 'per vCPU-hour', RDSPG, offer('AmazonRDS'),
        'Charged per vCPU of the instance class for every hour an instance runs a major version after its RDS end of standard support (for up to three more years); year 3 costs 0.228 per vCPU-hour. A db.t4g.micro has 2 vCPUs, so Extended Support costs more than the instance itself. Upgrade before the end-of-standard-support date.'),
      'aurora.serverless.acu.hour': p('Aurora Serverless v2 capacity (Aurora Standard)', 0.18, 'per ACU-hour', AURORA, offer('AmazonRDS'),
        'Same price for Aurora PostgreSQL and Aurora MySQL; 0.24 per ACU-hour with Aurora I/O-Optimized. Billed per second. One ACU is about 2 GiB of memory with matching CPU and networking; capacity scales in 0.5 ACU steps and can start at 0 ACU.'),
      'aurora.storage.gbmonth': p('Aurora storage (Aurora Standard)', 0.11, 'per GB-month', AURORA, offer('AmazonRDS'),
        'Charged on the storage the cluster actually uses, not a provisioned size. Aurora I/O-Optimized storage costs 0.248 per GB-month and has no I/O charge.'),
      'aurora.io.million': p('Aurora I/O requests (Aurora Standard)', 0.22, 'per million requests', AURORA, offer('AmazonRDS'),
        'Only the Aurora Standard configuration charges for I/O; Aurora I/O-Optimized does not. Price List usage type Aurora:StorageIOUsage.'),
      'elasticache.serverless.valkey.gbhour': p('ElastiCache Serverless for Valkey data storage', 0.054, 'per GB-hour', EC, offer('AmazonElastiCache'),
        'Billed on the average data stored each hour, with a minimum of 100 MB per cache for Valkey (1 GB for Redis OSS and Memcached, whose serverless storage costs 0.081 per GB-hour); ECPUs are charged on top (elasticache.serverless.valkey.ecpu.million).'),
      'elasticache.t4g.micro.valkey.hour': p('ElastiCache cache.t4g.micro node, Valkey', 0.016, 'per node-hour', EC, offer('AmazonElastiCache'),
        'Valkey nodes cost 20% less than Redis OSS or Memcached nodes of the same size (elasticache.t4g.micro.hour).'),
      // Security and operations
      'cloudwatch.dashboard.month': p('CloudWatch custom dashboard (beyond the free 3)', 3, 'per dashboard per month', CW, offer('AmazonCloudWatch', 'aws-other'),
        'A global price, not per Region. The free tier includes 3 custom dashboards with up to 50 metrics each per month, and automatic dashboards are free. Price List usage type DashboardsUsageHour.', 'global')
    }
  });
})();

/* Part 3 (research agent, 23 Dec 2026): versions, values and sources. Every leaf is
   { value, checked, src } (plus optional display, list or notes); values.saaTasks and
   values.lambdaRuntimes are plain arrays. Each values group is set in this one call because
   COURSE.setFacts merges values one level deep. */
(function () {
  var D = '2026-12-23';
  function f(value, src, extra) {
    var o = { value: value, checked: D, src: src };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  var PLANS = 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html';
  var FAQ = 'https://aws.amazon.com/free/free-tier-faqs/';
  var TERMS = 'https://aws.amazon.com/free/terms/';
  var COMPARE = 'https://docs.aws.amazon.com/accounts/latest/reference/sign-up-for-aws.html';
  var NEWSIGNUP = 'https://docs.aws.amazon.com/accounts/latest/reference/sign-in-new.html';
  var ADVSIGNUP = 'https://docs.aws.amazon.com/accounts/latest/reference/getting-started.html';
  var INDIA = 'https://docs.aws.amazon.com/accounts/latest/reference/managing-accounts-india.html';
  var SAAGUIDE = 'https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html';
  var SAAPAGE = 'https://aws.amazon.com/certification/certified-solutions-architect-associate/';
  var RUNTIMES = 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html';
  var EMU = 'https://github.com/aws/aws-emulator/releases/tag/v1.0.1371';

  var saaTasks = [
    { id: '1.1', domain: 1, title: 'Design secure access to AWS resources' },
    { id: '1.2', domain: 1, title: 'Design secure workloads and applications' },
    { id: '1.3', domain: 1, title: 'Determine appropriate data security controls' },
    { id: '2.1', domain: 2, title: 'Design scalable and loosely coupled architectures' },
    { id: '2.2', domain: 2, title: 'Design highly available and/or fault-tolerant architectures' },
    { id: '3.1', domain: 3, title: 'Determine high-performing and/or scalable storage solutions' },
    { id: '3.2', domain: 3, title: 'Design high-performing and elastic compute solutions' },
    { id: '3.3', domain: 3, title: 'Determine high-performing database solutions' },
    { id: '3.4', domain: 3, title: 'Determine high-performing and/or scalable network architectures' },
    { id: '3.5', domain: 3, title: 'Determine high-performing data ingestion and transformation solutions' },
    { id: '4.1', domain: 4, title: 'Design cost-optimized storage solutions' },
    { id: '4.2', domain: 4, title: 'Design cost-optimized compute solutions' },
    { id: '4.3', domain: 4, title: 'Design cost-optimized database solutions' },
    { id: '4.4', domain: 4, title: 'Design cost-optimized network architectures' }
  ];
  // Lambda Event Function runtimes page, read 23 Dec 2026 (dates: deprecation, block create, block update).
  function rt(id, name, os, dep, bc, bu, snap) { return { id: id, name: name, os: os, deprecation: dep, blockCreate: bc, blockUpdate: bu, snapStart: snap, checked: D, src: RUNTIMES }; }
  var lambdaRuntimes = [
    rt('java25', 'Java 25', 'Amazon Linux 2023', '2029-06-30', '2029-07-31', '2029-08-31', true),
    rt('java21', 'Java 21', 'Amazon Linux 2023', '2029-06-30', '2029-07-31', '2029-08-31', true),
    rt('java17.al2023', 'Java 17', 'Amazon Linux 2023', '2029-06-30', '2029-07-31', '2029-08-31', true),
    rt('java17', 'Java 17', 'Amazon Linux 2', '2027-06-30', '2027-07-29', '2027-08-31', true),
    rt('python3.15', 'Python 3.15', 'Amazon Linux 2023', '2029-06-30', '2029-07-31', '2029-08-31', true),
    rt('python3.14', 'Python 3.14', 'Amazon Linux 2023', '2029-06-30', '2029-07-31', '2029-08-31', true),
    rt('python3.13', 'Python 3.13', 'Amazon Linux 2023', '2029-06-30', '2029-07-31', '2029-08-31', true),
    rt('python3.12', 'Python 3.12', 'Amazon Linux 2023', '2028-10-31', '2028-11-30', '2029-01-10', true),
    rt('nodejs26.x', 'Node.js 26', 'Amazon Linux 2023', '2029-04-30', '2029-06-01', '2029-07-01', false),
    rt('nodejs24.x', 'Node.js 24', 'Amazon Linux 2023', '2028-04-30', '2028-06-01', '2028-07-01', false),
    rt('nodejs22.x', 'Node.js 22', 'Amazon Linux 2023', '2027-05-30', '2027-07-29', '2027-08-31', false)
  ];

  COURSE.setFacts({
    versions: {
      awsCli: f('2.44.7', 'https://github.com/aws/aws-cli/tags', { date: '2026-12-22', notes: 'Latest stable AWS CLI v2 tag. A 2.45.0-credsd-preview tag also exists; it is a preview, not a release.' }),
      cdkLib: f('2.279.0', 'https://github.com/aws/aws-cdk/releases', { date: '2026-12-11', notes: 'aws-cdk-lib on GitHub and npm (same version on Maven Central as software.amazon.awscdk:aws-cdk-lib).' }),
      cdkCli: f('2.1152.0', 'https://github.com/aws/aws-cdk-cli/releases', { date: '2026-12-22', notes: 'The CDK CLI (npm package aws-cdk) is versioned separately from aws-cdk-lib.' }),
      cdkNag: f('3.1.0', 'https://repo1.maven.org/maven2/io/github/cdklabs/cdknag/maven-metadata.xml', { date: '2026-11-20',
        notes: 'Java artifact io.github.cdklabs:cdknag 3.1.0 (needs aws-cdk-lib 2.277.0 or later). Version 3 (12 Jun 2026) runs rule packs as CDK policy validation plugins: Validations.of(app).addPlugins(new AwsSolutionsChecks(app)) replaces Aspects.of(app).add(...), and Validations.of(construct).acknowledge(...) replaces NagSuppressions.' }),
      sdkJava: f('2.61.6', 'https://repo1.maven.org/maven2/software/amazon/awssdk/bom/maven-metadata.xml', { date: '2026-12-22', notes: 'software.amazon.awssdk:bom, the AWS SDK for Java 2.x bill of materials.' }),
      jdk: f('Java 25 LTS (Amazon Corretto 25.0.5.1.2)', 'https://github.com/corretto/corretto-25/releases', { date: '2026-11-17' }),
      maven: f('3.10.3', 'https://github.com/apache/maven/releases', { date: '2026-12-10', notes: 'Maven 4 is still a release candidate (4.0.0-rc-7, 24 Sep 2026).' }),
      node: f('Node.js 26 LTS (26.15.1)', 'https://github.com/nodejs/Release', { date: '2026-12-17', notes: 'Node.js 26 (Lithium) has been Active LTS since 28 Oct 2026; Node.js 24 is in maintenance until 30 Apr 2028; Node.js 22 ends on 30 Apr 2027.' }),
      python: f('Python 3.15.3 (any 3.12 or newer works)', 'https://www.python.org/downloads/', { date: '2026-12-08', notes: 'Python 3.14.11 was released the same day.' }),
      docker: f('Docker Engine 29.10.2', 'https://github.com/moby/moby/releases', { date: '2026-12-10' }),
      emulator: f('1.0.1367 (latest release 1.0.1371)', 'https://github.com/aws/aws-emulator/releases', { date: '2026-12-23',
        notes: 'Every stored output was captured with 1.0.1367 (released 23 Dec 2026, 12:55 IST), the version the build sandbox runs. 1.0.1371 (released 20:30 IST the same day) was the latest release on the fact date; releases come out several times a day.' }),
      playwright: f('1.66.1', 'https://github.com/microsoft/playwright/releases', { date: '2026-12-18' }),
      lambdaJava: f('java25', RUNTIMES, { deprecation: '2029-06-30', notes: 'Amazon Linux 2023; SnapStart supports Java 11 and later.' }),
      lambdaPython: f('python3.15', RUNTIMES, { deprecation: '2029-06-30', notes: 'Generally available for Event Functions; a preview runtime for Web Functions.' }),
      lambdaNode: f('nodejs26.x', RUNTIMES, { deprecation: '2029-04-30' })
    },
    values: {
      freePlan: {
        creditsAtSignup: f(100, PLANS, { unit: 'USD', notes: 'Given to new accounts on either plan.' }),
        creditsEarnMax: f(100, FAQ, { unit: 'USD', notes: 'Earned by completing the activities in the Explore AWS widget on Console Home (filter: Earn AWS credits) by each activity date, within 6 months of opening the account. Joining an AWS Organization or setting up a Control Tower landing zone ends the activities.' }),
        creditsTotalMax: f(200, FAQ, { unit: 'USD' }),
        months: f(6, PLANS, { notes: 'The Free plan ends after 6 months or when the credits are used up, whichever comes first; it cannot be extended.' }),
        creditExpiryMonths: f(12, TERMS, { notes: 'Counted from the day the account was opened. The AWS Free Tier Terms and one Free Tier FAQ answer give 12 months; two other FAQ answers, written for the new AWS experience, give 6 months. On the Free plan this rarely matters, because the plan itself ends at 6 months; after an upgrade to the Paid plan, check the expiry date on the Credits page.' }),
        retentionDays: f(90, PLANS, { notes: 'When the Free plan ends the account is closed and you lose access; AWS keeps the content for 90 days, during which an upgrade to the Paid plan restores access. After that AWS deletes the account and its content.' }),
        eligibleInstanceTypes: f(['t3.micro', 't3.small', 't4g.micro', 't4g.small', 't8i.micro', 't8i.small', 't9g.micro', 't9g.small', 'c7i-flex.large', 'm7i-flex.large'],
          'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html',
          { display: 't3.micro, t3.small, t4g.micro, t4g.small, t8i.micro, t8i.small, t9g.micro, t9g.small, c7i-flex.large and m7i-flex.large',
            notes: 'Free Tier eligible means the Free plan lets you launch them. They have no separate free hours: their On-Demand usage is paid from the credits. EBS standard, st1, sc1, gp2 and gp3 volumes are eligible. List them with aws ec2 describe-instance-types --filters Name=free-tier-eligible,Values=true.' }),
        blocked: f('Savings Plans, Reserved Instances, certain AWS Marketplace offers, hardware purchases and other services that could use up the credits at once; other promotional credits and discounts (for example AWS Activate) do not apply', PLANS),
        upgradeTriggers: f('Joining AWS Organizations, setting up an AWS Control Tower landing zone, joining the AWS Partner Network, a Professional Services contract, an Enterprise Agreement, buying an AWS Skill Builder Team subscription, or designating the account as HIPAA or SEC compliant', PLANS, { notes: 'Each of these moves a Free plan account to the Paid plan automatically. A Paid plan cannot be changed back to the Free plan.' }),
        upgradeSteps: f('Sign in to the console, choose Upgrade plan, review the features, then choose Upgrade account', PLANS, { notes: 'Accounts created with Sign up for AWS (new) upgrade from the Settings Portal: Billing, then Upgrade.' }),
        planStateApi: f('GetAccountPlanState returns accountPlanType (FREE or PAID), accountPlanStatus (NOT_STARTED, ACTIVE or EXPIRED), accountPlanExpirationDate and accountPlanRemainingCredits', 'https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_freetier_GetAccountPlanState.html', { notes: 'The CLI form is aws freetier get-account-plan-state. The Cost and Usage widget on Console Home shows the same balance and days left.' }),
        paymentMethod: f('Sign up for AWS (new): not needed for most new customers; Sign up for AWS (advanced): a valid payment method is required', ADVSIGNUP, { notes: 'The Free Tier FAQ says a payment method is not required for most new customers. The new sign-up may hold USD 1 (or equivalent) for 3 to 5 days to verify the account.' })
      },
      signup: {
        recommended: f('Sign up for AWS (advanced), then choose the Free plan when asked for the account plan', COMPARE),
        newRegionChoice: f(false, 'https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html', { notes: 'The Region comes from the country of your contact address and cannot be changed later; India is assigned Asia Pacific (Mumbai), ap-south-1. The seven assignable Regions are us-east-2, eu-west-1, eu-west-2, eu-north-1, ap-south-1, ap-northeast-1 and ap-southeast-2.' }),
        newOptInRegions: f(false, COMPARE, { notes: 'So no Asia Pacific (Hyderabad), ap-south-2, which the M13 drill needs.' }),
        newAccessAnalyzer: f(false, COMPARE),
        newSavingsPlans: f(false, COMPARE),
        newMarketplace: f(false, COMPARE),
        newSpendLimits: f(true, 'https://aws.amazon.com/free/free-tier-faqs/', { notes: 'Paid plan only: a monthly pre-tax limit per project from USD 20, alerts at 50%, 75% and 90%, and the project is paused at the limit until the next month. The advanced sign-up has no spend limits; use AWS Budgets instead.' }),
        newRootUser: f(false, COMPARE, { notes: 'Your AWS Builder ID owns the project accounts. IAM users and roles can be created but only for programmatic access, not console sign-in.' }),
        newManagedPolicies: f(true, COMPARE, { notes: 'The new experience creates an AWS organization for your projects, and AWS manages its SCPs and RCPs; a project cannot join another organization.' }),
        newLogins: f('Google, GitHub, Apple or Amazon login, or email; creates an AWS Builder ID', NEWSIGNUP),
        newCliSignup: f('aws signup (AWS CLI 2.41.0 or later)', NEWSIGNUP),
        advancedFeatures: f('Accounts from the new sign-up can activate advanced features later, but only after upgrading to the Paid plan, and they cannot return to the Free plan', 'https://docs.aws.amazon.com/accounts/latest/reference/activate-advanced-features.html'),
        advancedSteps: f('Open the Sign up for AWS page; enter the root user email and account name and choose Verify email address; enter the code and choose Verify; set the root user password; choose your account plan (Free); enter contact details and accept the AWS Customer Agreement; enter billing information; confirm your identity by SMS or voice code; choose a Support plan (Basic); choose Complete sign up and wait for the activation email', ADVSIGNUP,
          { notes: 'With an Indian address the account is with AWS India: you also pick Business or Personal, give your CVV (AWS India charges and refunds 2 INR), optionally add a PAN, and complete CERT-In customer verification with an accepted identity document before services work.' }),
        newSteps: f('Open the Sign up for AWS page; choose a login (Google, Apple, GitHub or Amazon) or email; enter your name; verify the email code; set a password; enter contact details; AWS provisions your first project in the Region assigned to your country', NEWSIGNUP)
      },
      aispl: {
        seller: f('Amazon Web Services India Private Limited (AWS India), formerly Amazon Internet Services Private Limited (AISPL)', 'https://aws.amazon.com/legal/awsin/'),
        appliesWhen: f('Your contact and billing address is in India', INDIA),
        currency: f('Invoices in Indian rupees (INR); list prices are published in USD', INDIA),
        gst: f('18% GST: IGST 18% for buyers outside Delhi, CGST 9% plus SGST 9% in Delhi, none in a Special Economic Zone', 'https://aws.amazon.com/tax-help/india/'),
        verification: f('CERT-In customer verification with an accepted identity document is required before you can use AWS services; card CVV and a 2 INR charge that is refunded; PAN optional for tax invoices', INDIA),
        paymentMethods: f('Visa, Mastercard, American Express and RuPay credit or debit cards, net banking and UPI; automatic payments (e-mandates) on eligible cards or UPI for charges up to INR 15,000', 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/edit-aispl-payment-method.html'),
        freePlan: f('No exception found: the Free Tier terms and FAQ apply to all new customers, and AWS India accounts use the same new and advanced sign-up flows', TERMS, { notes: 'No page read on 23 Dec 2026 says how USD credits are shown on an INR invoice.' })
      },
      saa: {
        code: f('SAA-C03', SAAGUIDE, { notes: 'Still current: the AWS Certification page of upcoming exam updates (read 23 Dec 2026) lists no SAA-C04 and no SAA-C03 retirement. Exam guide version 1.1 (29 Oct 2026) removed Amazon Elastic Transcoder from the in-scope services.' }),
        questions: f(65, SAAPAGE),
        scored: f(50, SAAGUIDE),
        unscored: f(15, SAAGUIDE),
        minutes: f(130, SAAPAGE),
        passScore: f(720, SAAGUIDE),
        scaleMin: f(100, SAAGUIDE),
        scaleMax: f(1000, SAAGUIDE),
        priceUsd: f(150, SAAPAGE, { notes: 'Plus local taxes; the exam pricing page lists foreign exchange rates.' }),
        validityYears: f(3, SAAPAGE),
        discountNextExam: f('50%', SAAPAGE, { notes: 'Holding an active AWS Certification gives 50% off your next AWS Certification exam.' }),
        domains: f(['Design Secure Architectures (30%)', 'Design Resilient Architectures (26%)', 'Design High-Performing Architectures (24%)', 'Design Cost-Optimized Architectures (20%)'], SAAGUIDE,
          { list: [{ id: 1, title: 'Design Secure Architectures', weight: 30 }, { id: 2, title: 'Design Resilient Architectures', weight: 26 }, { id: 3, title: 'Design High-Performing Architectures', weight: 24 }, { id: 4, title: 'Design Cost-Optimized Architectures', weight: 20 }] }),
        languages: f('English, French (France), Italian, Japanese, Korean, Portuguese (Brazil), Spanish (Latin America), Spanish (Spain), Simplified Chinese and Traditional Chinese', SAAPAGE, { notes: 'The Italian version is retired after 31 December 2026.' }),
        delivery: f('Pearson VUE test centre or online proctored exam (Pearson OnVUE)', 'https://aws.amazon.com/certification/policies/before-testing/'),
        clf: f('CLF-C02 is the current AWS Certified Cloud Practitioner exam; its Italian and German versions are retired after 31 December 2026', 'https://aws.amazon.com/certification/certified-cloud-practitioner/')
      },
      saaTasks: saaTasks,
      awsLoginMinCli: f('2.32.0', 'https://docs.aws.amazon.com/signin/latest/userguide/command-line-sign-in.html'),
      awsSignupMinCli: f('2.41.0', NEWSIGNUP),
      lambdaRuntimes: lambdaRuntimes,
      lambda: {
        naming: f('Lambda functions are now called Event Functions; Lambda Web Functions (12 Oct 2026) run your code as an HTTP server listening on a port', RUNTIMES, { notes: 'The rename is naming only: Event Functions keep the event-handler model and one request per execution environment.' }),
        webFunctionRuntimes: f('nodejs24.x and nodejs26.x (supported), python3.15 (preview); no Java runtime', 'https://docs.aws.amazon.com/lambda/latest/dg/web-functions-runtimes.html'),
        snapStartRuntimes: f('Java 11 and later (including java25), Python 3.12 and later, .NET 8 and later', 'https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html')
      },
      emulator: {
        release: f('1.0.1371', EMU, { notes: 'Fidelity file scores.json.gz scored on 23 Dec 2026: 69,723 test units over 380 service models, 82.8% passing overall. Figures below are passing units as a share of passed plus failed units (skipped units excluded) for every unit that touches the service.' }),
        s3: f('86.3% of 4,583 test units pass', EMU, { notes: 'Wire-protocol units 74.8% (809 units, 52 operations); behavioural checks 88.8%.' }),
        dynamodb: f('94.5% of 3,886 test units pass', EMU, { notes: 'Wire 89.5% (40 operations); behavioural 96.4%.' }),
        sqs: f('90.3% of 2,343 test units pass', EMU, { notes: 'Wire 66.3% (98 units, 12 operations); behavioural 91.3%.' }),
        sns: f('94.2% of 949 test units pass', EMU, { notes: 'Wire 94.9%; behavioural 94.1%.' }),
        lambda: f('84.7% of 4,647 test units pass', EMU, { notes: 'Wire 91.8% (62 operations); behavioural 84.1%.' }),
        cloudformation: f('37.7% of 5,972 test units pass', EMU, { notes: 'Wire 5.3% (2,339 units, 61 operations); behavioural 58.7%. Treat CDK deploy rehearsals against the emulator as partial.' }),
        iam: f('Does not evaluate IAM or resource-based policies the way AWS does, so a request that AWS would deny can succeed; one account (000000000000)', 'https://aws.amazon.com/blogs/aws/test-your-applications-against-aws-locally-with-aws-emulator/')
      },
      localstack: f('Free Hobby plan for non-commercial use; needs a LocalStack account, and an auth token is mandatory to start the container', 'https://docs.localstack.cloud/getting-started/auth-token/')
    },
    sources: [
      { id: 'price-list-api', title: 'AWS Price List Bulk API, offer index and ap-south-1 offer files', url: 'https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json', date: 'offer files published 10–22 Dec 2026', checked: D, used: 'Every ap-south-1 price; part 2 adds Reachability Analyzer, vended logs, CloudFront India HTTPS, Shield Advanced, Lambda provisioned concurrency, Deep Archive (AmazonS3GlacierDeepArchive offer), RDS, Aurora, ElastiCache Serverless Valkey and dashboards.' },
      { id: 'pricing-page-data', title: 'Data files loaded by the AWS pricing pages (b0.p.awsstatic.com meteredUnitMaps)', url: 'https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ec2/USD/current/natgateway.json', date: 'published 10–22 Dec 2026', checked: D, used: 'Cross-checked a sample of part 1 (13 EC2 types, NAT, ELB, Lambda, DynamoDB, S3, RDS, Aurora, ElastiCache, vended logs) against what the pricing pages show for Mumbai: all matched.' },
      { id: 'vpc-pricing', title: 'Amazon VPC pricing', url: 'https://aws.amazon.com/vpc/pricing/', date: 'n.d.', checked: D, used: 'Corrected the regional NAT gateway note: billed per hour for each Availability Zone it is configured in. Confirmed Reachability Analyzer is charged per analysis.' },
      { id: 'nat-regional', title: 'AWS NAT Gateway now supports regional availability (What’s New)', url: 'https://aws.amazon.com/about-aws/whats-new/2025/11/aws-nat-gateway-regional-availability/', date: '19 Nov 2025', checked: D, used: 'Regional mode expands and contracts across AZs with your workloads and needs no public subnet.' },
      { id: 's3-pricing', title: 'Amazon S3 pricing', url: 'https://aws.amazon.com/s3/pricing/', date: 'page data 14 Dec 2026', checked: D, used: 'Deep Archive price for Mumbai, 180-day minimum, 40 KB per-object metadata.' },
      { id: 'cloudwatch-pricing', title: 'Amazon CloudWatch pricing', url: 'https://aws.amazon.com/cloudwatch/pricing/', date: 'n.d.', checked: D, used: 'Vended log tiers for VPC Flow Logs; 3 free custom dashboards; dashboard price is global.' },
      { id: 'route53-pricing', title: 'Amazon Route 53 pricing', url: 'https://aws.amazon.com/route53/pricing/', date: 'n.d.', checked: D, used: 'Domains are priced per TLD and cannot be paid with promotional credits.' },
      { id: 'route53-tld-prices', title: 'Amazon Route 53 Pricing for Domain Registration (PDF linked from the pricing page)', url: 'https://d32ze2gidvkk54.cloudfront.net/Amazon_Route_53_Domain_Registration_Pricing_20140731.pdf?v=7KR9MP', date: 'n.d.', checked: D, used: 'Corrected A3: a .com costs USD 16.00 a year, not about USD 15.' },
      { id: 'shield-pricing', title: 'AWS Shield pricing', url: 'https://aws.amazon.com/shield/pricing/', date: 'n.d.', checked: D, used: 'Shield Advanced needs a 1-year commitment; Shield Standard costs nothing.' },
      { id: 'lambda-pricing', title: 'AWS Lambda pricing', url: 'https://aws.amazon.com/lambda/pricing/', date: 'page data 10 Dec 2026', checked: D, used: 'The two provisioned concurrency charges and their Mumbai prices.' },
      { id: 'rds-pg-pricing', title: 'Amazon RDS for PostgreSQL pricing', url: 'https://aws.amazon.com/rds/postgresql/pricing/', date: 'page data 18 Dec 2026', checked: D, used: 'db.t4g.micro Single-AZ and Multi-AZ, gp3 storage, Extended Support.' },
      { id: 'aurora-pricing', title: 'Amazon Aurora pricing', url: 'https://aws.amazon.com/rds/aurora/pricing/', date: 'page data 18 Dec 2026', checked: D, used: 'Serverless v2 ACU price, per-second billing, 0 ACU start; storage and I/O prices.' },
      { id: 'elasticache-pricing', title: 'Amazon ElastiCache pricing', url: 'https://aws.amazon.com/elasticache/pricing/', date: 'page data 10 Dec 2026', checked: D, used: 'Serverless Valkey storage and its 100 MB minimum; Valkey node prices.' },
      { id: 'ec2-free-tier', title: 'Free Tier usage for Amazon EC2 (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html', date: 'n.d.', checked: D, used: 'Free Tier eligible instance types now include t8i and t9g micro and small, besides t3, t4g, c7i-flex.large and m7i-flex.large.' },
      { id: 'free-plans', title: 'Choosing a plan (AWS Billing User Guide)', url: PLANS, date: 'n.d.', checked: D, used: 'USD 100 plus up to USD 100, six months, 90-day retention, what the Free plan blocks, every automatic upgrade trigger and the upgrade steps.' },
      { id: 'free-faq', title: 'AWS Free Tier FAQs', url: FAQ, date: 'n.d.', checked: D, used: 'Earning activities and their 6-month window; no payment method for most new customers; spend limits from USD 20 on the Paid plan; conflicting 6- and 12-month credit expiry answers.' },
      { id: 'free-terms', title: 'AWS Free Tier Terms', url: TERMS, date: 'n.d.', checked: D, used: 'Credits expire twelve months after the account is opened; the Free plan period and 90-day closure.' },
      { id: 'plan-state-api', title: 'GetAccountPlanState (AWS Billing and Cost Management API Reference)', url: 'https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_freetier_GetAccountPlanState.html', date: 'n.d.', checked: D, used: 'Response fields and values for the weekly credit check.' },
      { id: 'signup-compare', title: 'Compare sign-up options (AWS Account Management Reference Guide)', url: COMPARE, date: 'n.d.', checked: D, used: 'Feature table for Sign up for AWS (new) and (advanced), managed SCPs and RCPs, no root user.' },
      { id: 'signup-new', title: 'Sign up for AWS (new)', url: NEWSIGNUP, date: 'n.d.', checked: D, used: 'Console steps, social logins, the USD 1 verification hold and aws signup (CLI 2.41.0).' },
      { id: 'signup-advanced', title: 'Sign up for AWS (advanced)', url: ADVSIGNUP, date: 'n.d.', checked: D, used: 'Console steps including the account plan choice and the required payment method.' },
      { id: 'project-regions', title: 'AWS Regions for your projects', url: 'https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html', date: 'n.d.', checked: D, used: 'India is assigned ap-south-1; the Region cannot be changed later.' },
      { id: 'advanced-features', title: 'Activate advanced AWS features', url: 'https://docs.aws.amazon.com/accounts/latest/reference/activate-advanced-features.html', date: 'n.d.', checked: D, used: 'Activation needs the Paid plan first.' },
      { id: 'accounts-india', title: 'Manage accounts in India (AWS Account Management Reference Guide)', url: INDIA, date: 'n.d.', checked: D, used: 'AWS India sign-up steps, INR invoices, CERT-In verification, PAN, 2 INR card check.' },
      { id: 'accounts-india-new', title: 'Manage accounts in India in AWS Settings', url: 'https://docs.aws.amazon.com/accounts/latest/reference/manage-accounts-india-in-aws-settings.html', date: 'n.d.', checked: D, used: 'AWS India also works with Sign up for AWS (new).' },
      { id: 'aws-india-faq', title: 'AWS India FAQs', url: 'https://aws.amazon.com/legal/awsin/', date: 'n.d.', checked: D, used: 'Corrected the brief: the seller is now Amazon Web Services India Private Limited (AWS India), formerly AISPL.' },
      { id: 'india-tax', title: 'AWS tax help: India', url: 'https://aws.amazon.com/tax-help/india/', date: 'n.d.', checked: D, used: 'GST rates on AWS India invoices.' },
      { id: 'india-payments', title: 'Managing your payments in India (AWS Billing User Guide)', url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/edit-aispl-payment-method.html', date: 'n.d.', checked: D, used: 'Cards (including RuPay), net banking, UPI and e-mandates up to INR 15,000.' },
      { id: 'saa-guide', title: 'AWS Certified Solutions Architect – Associate (SAA-C03) exam guide', url: SAAGUIDE, date: 'version 1.1, 29 Oct 2026', checked: D, used: '50 scored and 15 unscored questions, 100–1,000 scale, 720 to pass, domain weights 30/26/24/20 and the 14 task statements.' },
      { id: 'saa-guide-revisions', title: 'SAA-C03 exam guide revisions', url: 'https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/saa-03-revisions.html', date: '29 Oct 2026', checked: D, used: 'Elastic Transcoder removed from the in-scope services.' },
      { id: 'saa-page', title: 'AWS Certified Solutions Architect – Associate (certification page)', url: SAAPAGE, date: 'n.d.', checked: D, used: '130 minutes, 65 questions, USD 150, languages, Italian retired after 31 Dec 2026, 3-year validity, 50% next-exam discount.' },
      { id: 'cert-upcoming', title: 'Exam updates, beta exams and new certifications (AWS Certification)', url: 'https://aws.amazon.com/certification/coming-soon/', date: 'n.d.', checked: D, used: 'Only the CloudOps Engineer (formerly SysOps Administrator) update is listed; no SAA notice.' },
      { id: 'clf-guide', title: 'AWS Certified Cloud Practitioner (CLF-C02) exam guide', url: 'https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html', date: 'n.d.', checked: D, used: 'CLF-C02 is current.' },
      { id: 'clf-page', title: 'AWS Certified Cloud Practitioner (certification page)', url: 'https://aws.amazon.com/certification/certified-cloud-practitioner/', date: 'n.d.', checked: D, used: 'Italian and German versions retire after 31 Dec 2026.' },
      { id: 'cert-testing', title: 'AWS Certification policies: before testing', url: 'https://aws.amazon.com/certification/policies/before-testing/', date: 'n.d.', checked: D, used: 'Online proctoring through Pearson for every AWS exam.' },
      { id: 'pearson-onvue', title: 'Amazon Web Services OnVUE online testing information (Pearson VUE, search snippet)', url: 'https://www.pearsonvue.com/us/en/aws/onvue.html', date: 'n.d.', checked: D, used: 'OnVUE is the name of Pearson’s online proctored delivery.' },
      { id: 'aws-cli-tags', title: 'aws/aws-cli tags (GitHub)', url: 'https://github.com/aws/aws-cli/tags', date: '2.44.7, 22 Dec 2026', checked: D, used: 'Latest CLI v2 release.' },
      { id: 'aws-login', title: 'Sign in through the AWS Command Line Interface (AWS Sign-In User Guide)', url: 'https://docs.aws.amazon.com/signin/latest/userguide/command-line-sign-in.html', date: 'n.d.', checked: D, used: 'aws login needs CLI 2.32.0 or later.' },
      { id: 'cdk-releases', title: 'aws/aws-cdk releases (GitHub)', url: 'https://github.com/aws/aws-cdk/releases', date: 'v2.279.0, 11 Dec 2026', checked: D, used: 'aws-cdk-lib version (also latest on npm).' },
      { id: 'cdk-cli-releases', title: 'aws/aws-cdk-cli releases (GitHub)', url: 'https://github.com/aws/aws-cdk-cli/releases', date: 'aws-cdk@v2.1152.0, 22 Dec 2026', checked: D, used: 'CDK CLI version (also latest on npm).' },
      { id: 'cdk-nag-maven', title: 'io.github.cdklabs:cdknag on Maven Central', url: 'https://repo1.maven.org/maven2/io/github/cdklabs/cdknag/maven-metadata.xml', date: '3.1.0, 20 Nov 2026', checked: D, used: 'Java cdk-nag version; its POM needs aws-cdk-lib 2.277.0 or later. The Java classes (AwsSolutionsChecks(IConstruct), Validations.addPlugins) were checked with javap.' },
      { id: 'cdk-nag-v3', title: 'cdk-nag v3.0.0 release notes and README (GitHub)', url: 'https://github.com/cdklabs/cdk-nag/releases/tag/v3.0.0', date: '12 Jun 2026', checked: D, used: 'v3 moved from an aspect to IPolicyValidationPlugin and from NagSuppressions to Validations.of().acknowledge().' },
      { id: 'sdk-bom', title: 'software.amazon.awssdk:bom on Maven Central', url: 'https://repo1.maven.org/maven2/software/amazon/awssdk/bom/maven-metadata.xml', date: '2.61.6, 22 Dec 2026', checked: D, used: 'AWS SDK for Java 2.x version.' },
      { id: 'corretto-25', title: 'corretto/corretto-25 releases (GitHub)', url: 'https://github.com/corretto/corretto-25/releases', date: '25.0.5.1.2, 17 Nov 2026', checked: D, used: 'Latest Amazon Corretto 25.' },
      { id: 'maven-releases', title: 'apache/maven releases (GitHub)', url: 'https://github.com/apache/maven/releases', date: '3.10.3, 10 Dec 2026; 4.0.0-rc-7, 24 Sep 2026', checked: D, used: 'Maven 3.10.3 is current; Maven 4 is still a release candidate.' },
      { id: 'node-release', title: 'Node.js release schedule (nodejs/Release) and nodejs.org/dist index', url: 'https://github.com/nodejs/Release', date: 'v26.15.1, 17 Dec 2026', checked: D, used: 'Node.js 26 is the Active LTS line.' },
      { id: 'python-downloads', title: 'Python downloads (python.org)', url: 'https://www.python.org/downloads/', date: '3.15.3, 8 Dec 2026', checked: D, used: 'Latest Python 3 release.' },
      { id: 'docker-engine', title: 'moby/moby releases (Docker Engine, GitHub)', url: 'https://github.com/moby/moby/releases', date: 'docker-v29.10.2, 10 Dec 2026', checked: D, used: 'Latest Docker Engine.' },
      { id: 'emulator-release', title: 'aws/aws-emulator release v1.0.1371 and scores.json.gz (GitHub)', url: EMU, date: '23 Dec 2026', checked: D, used: 'Latest release and the fidelity figures for S3, DynamoDB, SQS, SNS, Lambda and CloudFormation.' },
      { id: 'emulator-readme', title: 'aws/aws-emulator README (GitHub)', url: 'https://github.com/aws/aws-emulator', date: 'n.d.', checked: D, used: 'Fidelity scores ship with each release; CC0-1.0 licence; issues tracked in the repository.' },
      { id: 'emulator-blog', title: 'Test your applications against AWS locally with AWS Emulator (AWS News Blog)', url: 'https://aws.amazon.com/blogs/aws/test-your-applications-against-aws-locally-with-aws-emulator/', date: '11 Nov 2026', checked: D, used: 'Does not evaluate IAM or resource-based policies the way AWS does, so a request AWS denies may succeed; single account 000000000000; HTTP 501 for operations it does not implement.' },
      { id: 'localstack-pricing', title: 'LocalStack pricing', url: 'https://www.localstack.cloud/pricing', date: 'n.d.', checked: D, used: 'The Hobby plan is free for non-commercial use and needs an account.' },
      { id: 'localstack-auth', title: 'Auth Token (LocalStack docs)', url: 'https://docs.localstack.cloud/getting-started/auth-token/', date: 'n.d.', checked: D, used: 'An auth token is mandatory to start the LocalStack container.' },
      { id: 'playwright-releases', title: 'microsoft/playwright releases (GitHub)', url: 'https://github.com/microsoft/playwright/releases', date: 'v1.66.1, 18 Dec 2026', checked: D, used: 'Latest Playwright.' },
      { id: 'lambda-runtimes', title: 'Lambda Event Function runtimes (AWS Lambda Developer Guide)', url: RUNTIMES, date: 'n.d.', checked: D, used: 'Identifiers and deprecation dates; the Event Functions name.' },
      { id: 'lambda-web-runtimes', title: 'Lambda Web Function runtimes', url: 'https://docs.aws.amazon.com/lambda/latest/dg/web-functions-runtimes.html', date: 'n.d.', checked: D, used: 'Web Functions offer Node.js 24 and 26 and a Python 3.15 preview, and no Java.' },
      { id: 'snapstart', title: 'Improving startup performance with Lambda SnapStart', url: 'https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html', date: 'n.d.', checked: D, used: 'SnapStart supports Java 11 and later, so java25.' },
      { id: 'amazon-lp', title: 'Leadership Principles (About Amazon)', url: 'https://www.aboutamazon.com/about-us/leadership-principles', date: 'n.d.', checked: D, used: 'The 16 Leadership Principles for the behavioural mock interview.' },
      { id: 'job-postings', title: 'Job postings Oct–Dec 2026 (21 AWS roles from amazon.jobs, Greenhouse and Lever boards; list in research/JOB-MARKET.md)', url: 'https://www.amazon.jobs/en/jobs/10602203/associate-solutions-architect-apj-ect-sa-pace', date: '7 Oct–23 Dec 2026', checked: D, used: 'Skills employers ask for in Bengaluru, Hyderabad, Pune, the Netherlands, Germany and Ireland; see JOB-MARKET.md for every posting URL.' }
    ]
  });
})();
