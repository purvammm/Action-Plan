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
      'vpc.nat.zonal.gb': p('NAT gateway data processing', 0.056, 'per GB processed', VPC, 'AmazonEC2', 'On top of any data transfer charges.'),
      'vpc.nat.regional.hour': p('Regional NAT gateway, per hour', 0.056, 'per hour', VPC, 'AmazonEC2', 'Price List usage type RegionalNatGateway-Hours; see the VPC pricing page for how hours are counted for each Availability Zone the gateway serves.'),
      'vpc.nat.regional.gb': p('Regional NAT gateway data processing', 0.056, 'per GB processed', VPC, 'AmazonEC2'),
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
