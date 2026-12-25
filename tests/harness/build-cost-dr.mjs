// Visual and behaviour harness for the 'cost-estimator' and 'dr-planner' widgets.
//   node tests/harness/build-cost-dr.mjs           writes tests/harness/cost-dr.html (open it in a browser; add ?theme=dark or ?motion=reduce)
//   node tests/harness/build-cost-dr.mjs --shots   also runs checks in Playwright Chromium at 390 and 1280 px, light and dark (no
//                                                  page-level sideways scroll, axe serious/critical, the lesson 3.4 totals, credits,
//                                                  adding a resource, CSV and Markdown export, timeline play/step/reset and keyboard,
//                                                  reduced motion, 320 px) and writes screenshots to tests/harness/out-cost-dr/
//                                                  (review, then delete).
// The page uses the fixture price table below (a copy of the ids these widgets use, taken from src/content/02-facts.js on
// 23 Dec 2026), not the live content files, so it does not change while other agents edit content. The build prints any id
// whose fixture price no longer matches the course facts. One extra section removes a price to show the missing-price path.
// In the build sandbox run `. tools/sandbox-env.sh` first (PLAYWRIGHT_BROWSERS_PATH).
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT_HTML = path.join(HERE, 'cost-dr.html');
const OUT_DIR = path.join(HERE, 'out-cost-dr');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);
const { CATALOG } = require(path.join(ROOT, 'src/lib/widget-catalog.js'));
const args = process.argv.slice(2);

// ---------------------------------------------------------------- fixture price table (copied from the course facts, 23 Dec 2026)
const FIXTURE_PRICES = {
/*FIXTURE-START*/
  "apigw.http.million": {"label":"API Gateway HTTP API requests (first 300 million)","usd":1.05,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/api-gateway/pricing/","notes":""},
  "apigw.rest.million": {"label":"API Gateway REST API requests (first 333 million)","usd":3.5,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/api-gateway/pricing/","notes":""},
  "aurora.io.million": {"label":"Aurora I/O requests (Aurora Standard)","usd":0.22,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/rds/aurora/pricing/","notes":"Only the Aurora Standard configuration charges for I/O; Aurora I/O-Optimized does not. Price List usage type Aurora:StorageIOUsage."},
  "aurora.serverless.acu.hour": {"label":"Aurora Serverless v2 capacity (Aurora Standard)","usd":0.18,"unit":"per ACU-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/rds/aurora/pricing/","notes":"Same price for Aurora PostgreSQL and Aurora MySQL; 0.24 per ACU-hour with Aurora I/O-Optimized. Billed per second. One ACU is about 2 GiB of memory with matching CPU and networking; capacity scales in 0.5 ACU steps and can start at 0 ACU."},
  "aurora.storage.gbmonth": {"label":"Aurora storage (Aurora Standard)","usd":0.11,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/rds/aurora/pricing/","notes":"Charged on the storage the cluster actually uses, not a provisioned size. Aurora I/O-Optimized storage costs 0.248 per GB-month and has no I/O charge."},
  "backup.warm.gbmonth": {"label":"AWS Backup warm storage for S3 backups","usd":0.055,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/backup/pricing/","notes":"Other resource types have their own backup storage prices."},
  "cloudfront.india.gb": {"label":"CloudFront data transfer out to the internet, India edge (first 10 TB)","usd":0.109,"unit":"per GB","region":"India edge","checked":"2026-12-23","url":"https://aws.amazon.com/cloudfront/pricing/","notes":"Pay-as-you-go price for viewers served from India edge locations; the always-free tier and flat-rate plans are separate."},
  "cloudfront.india.https.10k": {"label":"CloudFront HTTPS requests, India edge locations","usd":0.012,"unit":"per 10,000 requests","region":"India edge","checked":"2026-12-23","url":"https://aws.amazon.com/cloudfront/pricing/","notes":"Pay-as-you-go price for requests served from India edge locations (Price List IN-Requests-Tier2-HTTPS, 0.0000012 per request). HTTP requests cost 0.009 per 10,000. The always-free allowance and the flat-rate plans are separate."},
  "cloudwatch.alarm.month": {"label":"CloudWatch alarm, standard resolution","usd":0.1,"unit":"per alarm metric-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/cloudwatch/pricing/","notes":""},
  "cloudwatch.dashboard.month": {"label":"CloudWatch custom dashboard (beyond the free 3)","usd":3,"unit":"per dashboard per month","region":"global","checked":"2026-12-23","url":"https://aws.amazon.com/cloudwatch/pricing/","notes":"A global price, not per Region. The free tier includes 3 custom dashboards with up to 50 metrics each per month, and automatic dashboards are free. Price List usage type DashboardsUsageHour."},
  "cloudwatch.logs.ingest.gb": {"label":"CloudWatch Logs ingestion, Standard log class","usd":0.67,"unit":"per GB ingested","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/cloudwatch/pricing/","notes":""},
  "cloudwatch.logs.storage.gbmonth": {"label":"CloudWatch Logs storage (archived)","usd":0.03,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/cloudwatch/pricing/","notes":"Compressed size; kept until the log group retention expires (default never)."},
  "cloudwatch.metric.month": {"label":"CloudWatch custom metric (first 10,000)","usd":0.3,"unit":"per metric-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/cloudwatch/pricing/","notes":"Each unique combination of name and dimensions is one metric; prorated hourly."},
  "data.interaz.gb": {"label":"Data transfer between Availability Zones","usd":0.01,"unit":"per GB in each direction","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer","notes":"Charged both out of the sending AZ and into the receiving AZ."},
  "data.internet.out.gb": {"label":"Data transfer out to the internet (first 10 TB per month)","usd":0.1093,"unit":"per GB","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer","notes":"After the first 100 GB per month, which is free across all Regions."},
  "data.interregion.gb": {"label":"Data transfer from Mumbai to Hyderabad (ap-south-2)","usd":0.086,"unit":"per GB","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer","notes":"Inter-Region transfer out of ap-south-1; the receiving Region does not charge for data in."},
  "ddb.global.rwru.million": {"label":"DynamoDB replicated write request units (global tables, on-demand)","usd":0.71,"unit":"per million rWRUs","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/dynamodb/pricing/","notes":"Charged in each replica Region."},
  "ddb.ondemand.rru.million": {"label":"DynamoDB on-demand read request units","usd":0.1425,"unit":"per million RRUs","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/dynamodb/pricing/","notes":""},
  "ddb.ondemand.wru.million": {"label":"DynamoDB on-demand write request units","usd":0.71,"unit":"per million WRUs","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/dynamodb/pricing/","notes":""},
  "ddb.storage.gbmonth": {"label":"DynamoDB Standard table storage (beyond 25 GB free)","usd":0.285,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/dynamodb/pricing/","notes":"The first 25 GB-month per Region is free."},
  "ebs.gp3.gbmonth": {"label":"EBS gp3 storage","usd":0.0912,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ebs/pricing/","notes":"Includes 3,000 IOPS and 125 MiB/s baseline."},
  "ebs.snapshot.gbmonth": {"label":"EBS snapshot storage (standard tier)","usd":0.05,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ebs/pricing/","notes":""},
  "ec2.c7i-flex.large.hour": {"label":"EC2 c7i-flex.large (Linux, On-Demand)","usd":0.08479,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.c7i.large.hour": {"label":"EC2 c7i.large (Linux, On-Demand)","usd":0.08925,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.c8g.large.hour": {"label":"EC2 c8g.large (Graviton4, Linux, On-Demand)","usd":0.05398,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.c9g.large.hour": {"label":"EC2 c9g.large (Graviton5, Linux, On-Demand)","usd":0.08636,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.m7g.large.hour": {"label":"EC2 m7g.large (Graviton3, Linux, On-Demand)","usd":0.0583,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.m7i-flex.large.hour": {"label":"EC2 m7i-flex.large (Linux, On-Demand)","usd":0.10075,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.m7i.large.hour": {"label":"EC2 m7i.large (Linux, On-Demand)","usd":0.10605,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.m8g.large.hour": {"label":"EC2 m8g.large (Graviton4, Linux, On-Demand)","usd":0.06416,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.m9g.large.hour": {"label":"EC2 m9g.large (Graviton5, Linux, On-Demand)","usd":0.10266,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.t3.micro.hour": {"label":"EC2 t3.micro (Linux, On-Demand)","usd":0.0112,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.t3.small.hour": {"label":"EC2 t3.small (Linux, On-Demand)","usd":0.0224,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.t4g.micro.hour": {"label":"EC2 t4g.micro (Linux, On-Demand)","usd":0.0056,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ec2.t4g.small.hour": {"label":"EC2 t4g.small (Linux, On-Demand)","usd":0.0112,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ec2/pricing/on-demand/","notes":""},
  "ecr.storage.gbmonth": {"label":"ECR image storage","usd":0.1,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/ecr/pricing/","notes":""},
  "efs.standard.gbmonth": {"label":"EFS Standard storage","usd":0.33,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/efs/pricing/","notes":""},
  "elasticache.t4g.micro.hour": {"label":"ElastiCache cache.t4g.micro node (Redis OSS or Memcached)","usd":0.02,"unit":"per node-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/elasticache/pricing/","notes":"Valkey nodes are priced lower than Redis OSS nodes; check the pricing page."},
  "elasticache.t4g.micro.valkey.hour": {"label":"ElastiCache cache.t4g.micro node, Valkey","usd":0.016,"unit":"per node-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/elasticache/pricing/","notes":"Valkey nodes cost 20% less than Redis OSS or Memcached nodes of the same size (elasticache.t4g.micro.hour)."},
  "elb.alb.hour": {"label":"Application Load Balancer, per hour","usd":0.0239,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/elasticloadbalancing/pricing/","notes":"Plus LCUs, plus a public IPv4 address per AZ for an internet-facing load balancer."},
  "elb.alb.lcu.hour": {"label":"Application Load Balancer capacity unit (LCU)","usd":0.008,"unit":"per LCU-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/elasticloadbalancing/pricing/","notes":""},
  "elb.nlb.hour": {"label":"Network Load Balancer, per hour","usd":0.0239,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/elasticloadbalancing/pricing/","notes":""},
  "elb.nlb.lcu.hour": {"label":"Network Load Balancer capacity unit (NLCU)","usd":0.006,"unit":"per NLCU-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/elasticloadbalancing/pricing/","notes":""},
  "eventbridge.events.million": {"label":"EventBridge custom events published","usd":1,"unit":"per million events","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/eventbridge/pricing/","notes":"Each 64 KB chunk counts as one event; AWS service events to the default bus are free."},
  "fargate.gb.hour.arm": {"label":"Fargate memory, Linux/Arm","usd":0.00261,"unit":"per GB-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/fargate/pricing/","notes":""},
  "fargate.gb.hour.x86": {"label":"Fargate memory, Linux/x86","usd":0.004655,"unit":"per GB-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/fargate/pricing/","notes":""},
  "fargate.vcpu.hour.arm": {"label":"Fargate vCPU, Linux/Arm","usd":0.02383,"unit":"per vCPU-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/fargate/pricing/","notes":""},
  "fargate.vcpu.hour.x86": {"label":"Fargate vCPU, Linux/x86","usd":0.04256,"unit":"per vCPU-hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/fargate/pricing/","notes":""},
  "ga.accelerator.hour": {"label":"Global Accelerator fixed fee","usd":0.025,"unit":"per hour","region":"global","checked":"2026-12-23","url":"https://aws.amazon.com/global-accelerator/pricing/","notes":"Plus a data transfer-premium per GB that depends on source and destination."},
  "kms.key.month": {"label":"KMS customer managed key","usd":1,"unit":"per key per month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/kms/pricing/","notes":"Prorated hourly; each rotated key version adds a charge for the first two rotations."},
  "kms.requests.10k": {"label":"KMS symmetric API requests","usd":0.03,"unit":"per 10,000 requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/kms/pricing/","notes":"The first 20,000 requests per month are free."},
  "lambda.gbsecond.arm": {"label":"Lambda compute, Arm/Graviton (first 7.5 billion GB-s per month)","usd":0.0000133334,"unit":"per GB-second","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/lambda/pricing/","notes":""},
  "lambda.gbsecond.x86": {"label":"Lambda compute, x86 (first 6 billion GB-s per month)","usd":0.0000166667,"unit":"per GB-second","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/lambda/pricing/","notes":""},
  "lambda.requests.million": {"label":"Lambda requests","usd":0.2,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/lambda/pricing/","notes":""},
  "rds.gp3.gbmonth": {"label":"RDS General Purpose (gp3) storage, Single-AZ","usd":0.131,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/rds/postgresql/pricing/","notes":"RDS for PostgreSQL, Single-AZ. Multi-AZ: 0.262 per GB-month. Provisioned IOPS above the included baseline cost 0.023 per IOPS-month and extra throughput 0.091 per MiBps-month."},
  "rds.pg.t4g.micro.hour": {"label":"RDS for PostgreSQL db.t4g.micro, Single-AZ","usd":0.021,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/rds/postgresql/pricing/","notes":"Instance hours only; storage (rds.gp3.gbmonth) and data transfer are extra."},
  "rds.pg.t4g.micro.multiaz.hour": {"label":"RDS for PostgreSQL db.t4g.micro, Multi-AZ instance (one standby)","usd":0.042,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/rds/postgresql/pricing/","notes":"Twice the Single-AZ price because a synchronous standby runs in a second Availability Zone; Multi-AZ storage is also charged at twice the Single-AZ rate (0.262 per GB-month for gp3). Multi-AZ DB clusters with two readable standbys are priced separately."},
  "route53.healthcheck.month": {"label":"Route 53 health check of an AWS endpoint (beyond the first 50)","usd":0.5,"unit":"per month","region":"global","checked":"2026-12-23","url":"https://aws.amazon.com/route53/pricing/","notes":"The first 50 health checks of AWS endpoints are free."},
  "route53.queries.million": {"label":"Route 53 standard queries (first 1 billion)","usd":0.4,"unit":"per million queries","region":"global","checked":"2026-12-23","url":"https://aws.amazon.com/route53/pricing/","notes":"Queries to alias records that point at AWS resources are free."},
  "route53.zone.month": {"label":"Route 53 hosted zone (first 25)","usd":0.5,"unit":"per month","region":"global","checked":"2026-12-23","url":"https://aws.amazon.com/route53/pricing/","notes":"Not prorated: a zone kept for more than 12 hours is charged for the month."},
  "s3.deep-archive.gbmonth": {"label":"S3 Glacier Deep Archive storage","usd":0.002,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":"Deep Archive has its own Price List offer (AmazonS3GlacierDeepArchive, usage type TimedStorage-GDA-ByteHrs), which is why it is not in the AmazonS3 file; the S3 pricing page shows the same price for Mumbai. Minimum storage duration 180 days. Each object also carries 40 KB of metadata (8 KB at S3 Standard rates, 32 KB at Deep Archive rates). Retrieval: standard (within 12 hours) 0.024 per GB, bulk 0.005 per GB."},
  "s3.get.1k": {"label":"S3 GET and other requests (Standard)","usd":0.0004,"unit":"per 1,000 requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":""},
  "s3.glacier-fr.gbmonth": {"label":"S3 Glacier Flexible Retrieval storage","usd":0.0045,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":"Minimum 90 days."},
  "s3.glacier-ir.gbmonth": {"label":"S3 Glacier Instant Retrieval storage","usd":0.005,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":"Minimum 90 days."},
  "s3.int.frequent.gbmonth": {"label":"S3 Intelligent-Tiering, Frequent Access tier (first 50 TB)","usd":0.025,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":""},
  "s3.onezone-ia.gbmonth": {"label":"S3 One Zone-IA storage","usd":0.011,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":""},
  "s3.put.1k": {"label":"S3 PUT, COPY, POST or LIST requests (Standard)","usd":0.005,"unit":"per 1,000 requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":""},
  "s3.standard-ia.gbmonth": {"label":"S3 Standard-IA storage","usd":0.0138,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":"Minimum 30 days and 128 KB billable object size."},
  "s3.standard.gbmonth": {"label":"S3 Standard storage (first 50 TB)","usd":0.025,"unit":"per GB-month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/s3/pricing/","notes":""},
  "secrets.api.10k": {"label":"Secrets Manager API calls","usd":0.05,"unit":"per 10,000 calls","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/secrets-manager/pricing/","notes":""},
  "secrets.secret.month": {"label":"Secrets Manager secret","usd":0.4,"unit":"per secret per month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/secrets-manager/pricing/","notes":"Prorated by the hour."},
  "sfn.standard.1k": {"label":"Step Functions Standard state transitions","usd":0.0285,"unit":"per 1,000 transitions","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/step-functions/pricing/","notes":"The first 4,000 transitions per month are free."},
  "sns.publish.million": {"label":"SNS API requests (beyond the first million)","usd":0.5,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/sns/pricing/","notes":"Deliveries to SQS and Lambda are free; other endpoints are priced separately."},
  "sqs.fifo.million": {"label":"SQS FIFO queue requests (first 100 billion)","usd":0.5,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/sqs/pricing/","notes":""},
  "sqs.standard.million": {"label":"SQS standard queue requests (first 100 billion)","usd":0.4,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/sqs/pricing/","notes":"The first 1 million requests per month are free; each 64 KB chunk counts as one request."},
  "vpc.endpoint.gateway": {"label":"Gateway VPC endpoint (S3 or DynamoDB)","usd":0,"unit":"no charge","region":"ap-south-1","checked":"2026-12-23","url":"https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html","notes":"Gateway endpoints have no hourly or data processing charge."},
  "vpc.endpoint.interface.gb": {"label":"Interface VPC endpoint data processing","usd":0.01,"unit":"per GB processed","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/privatelink/pricing/","notes":"First 1 PB per month."},
  "vpc.endpoint.interface.hour": {"label":"Interface VPC endpoint, per Availability Zone","usd":0.013,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/privatelink/pricing/","notes":"Charged per endpoint per AZ in which it has a network interface."},
  "vpc.ipv4.hour": {"label":"Public IPv4 address (in use or idle)","usd":0.005,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpc/pricing/","notes":"Every public IPv4 address, attached or not, including those on load balancers and NAT gateways."},
  "vpc.nat.regional.gb": {"label":"Regional NAT gateway data processing","usd":0.056,"unit":"per GB processed","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpc/pricing/","notes":"Charged for every GB processed, whatever its source or destination, plus standard data transfer charges."},
  "vpc.nat.regional.hour": {"label":"Regional NAT gateway, per Availability Zone per hour","usd":0.056,"unit":"per hour per Availability Zone","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpc/pricing/","notes":"Billed for every hour the gateway is configured in each Availability Zone: a regional NAT gateway active in three AZs for one hour is three NAT gateway-hours (3 × the hourly price). It expands into and contracts from AZs as your workloads appear or leave, and billing adjusts automatically. Partial hours are billed as full hours. Price List usage type RegionalNatGateway-Hours (same hourly rate as a zonal gateway)."},
  "vpc.nat.zonal.gb": {"label":"NAT gateway (zonal) data processing","usd":0.056,"unit":"per GB processed","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpc/pricing/","notes":"On top of any data transfer charges."},
  "vpc.nat.zonal.hour": {"label":"NAT gateway (zonal), per hour","usd":0.056,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpc/pricing/","notes":"Charged for every hour the NAT gateway exists, even with no traffic."},
  "vpc.reachability.analysis": {"label":"VPC Reachability Analyzer, per analysis","usd":0.1,"unit":"per analysis","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpc/pricing/","notes":"Each path analysis you run is charged once, so ten runs between the same two instances cost ten analyses. Price List usage type Analysis-Runs."},
  "vpc.tgw.attachment.hour": {"label":"Transit Gateway attachment","usd":0.07,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/transit-gateway/pricing/","notes":""},
  "vpc.tgw.gb": {"label":"Transit Gateway data processing","usd":0.02,"unit":"per GB processed","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/transit-gateway/pricing/","notes":""},
  "vpc.vpn.connection.hour": {"label":"Site-to-Site VPN connection","usd":0.05,"unit":"per hour","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/vpn/pricing/","notes":""},
  "waf.requests.million": {"label":"AWS WAF requests","usd":0.6,"unit":"per million requests","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/waf/pricing/","notes":""},
  "waf.rule.month": {"label":"AWS WAF rule","usd":1,"unit":"per month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/waf/pricing/","notes":"Per rule or rule group in a web ACL; prorated by the hour."},
  "waf.webacl.month": {"label":"AWS WAF web ACL (protection pack)","usd":5,"unit":"per month","region":"ap-south-1","checked":"2026-12-23","url":"https://aws.amazon.com/waf/pricing/","notes":"Prorated by the hour."},
  /*FIXTURE-END*/
};
const FIXTURE_FACTS = {
  checkedOn: '2026-12-23', region: 'ap-south-1', currency: 'USD', prices: FIXTURE_PRICES,
  values: { freePlan: { creditsAtSignup: { value: 100, checked: '2026-12-23' }, creditsEarnMax: { value: 100, checked: '2026-12-23' }, creditsTotalMax: { value: 200, checked: '2026-12-23' } } }
};
const MISSING_DEMO = { widget: 'cost-estimator', preset: 'm03-vpc-lab', drop: 'vpc.reachability.analysis' };

// Report drift between the fixture and the course facts (information only).
try {
  const ctx = vm.createContext({});
  vm.runInContext(read('src/content/00-registry.js'), ctx);
  for (const f of fs.readdirSync(path.join(ROOT, 'src/content')).filter((x) => /^0[23]-facts.*\.js$/.test(x)).sort()) vm.runInContext(read('src/content/' + f), ctx);
  const live = vm.runInContext('COURSE.facts.prices', ctx);
  const drift = Object.keys(FIXTURE_PRICES).filter((id) => !live[id] || live[id].usd !== FIXTURE_PRICES[id].usd);
  console.log(drift.length ? `fixture differs from the course facts for: ${drift.join(', ')}` : `fixture matches the course facts for all ${Object.keys(FIXTURE_PRICES).length} ids`);
} catch (e) {
  console.log('could not compare the fixture with the course facts: ' + (e && e.message));
}

const CSS = ['src/styles/00-tokens.css', 'src/styles/10-base.css', 'src/styles/25-components.css', 'src/styles/66-w-cost-estimator.css', 'src/styles/67-w-dr-planner.css'];
const JS = ['src/lib/widget-catalog.js', 'src/lib/tokens.js', 'src/app/00-util.js', 'src/app/05-widgets.js', 'src/widgets/cost.js', 'src/widgets/dr-plan.js', 'src/app/66-w-cost-estimator.js', 'src/app/67-w-dr-planner.js'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const sections = [];
for (const id of ['cost-estimator', 'dr-planner']) {
  for (const [preset, desc] of Object.entries(CATALOG[id].presets)) sections.push({ id, preset, desc, title: CATALOG[id].title, key: `${id}-${preset}` });
}
sections.push({ id: MISSING_DEMO.widget, preset: MISSING_DEMO.preset, key: 'missing-price', title: 'Missing price', desc: `The ${MISSING_DEMO.preset} preset with ${MISSING_DEMO.drop} removed from the price table.`, drop: MISSING_DEMO.drop });

const PAGE_CSS = `
.hn-main { max-width: 900px; margin: 0 auto; padding: 16px; }
.hn-main > h1 { font-size: 1.5rem; margin: 0 0 8px; }
.hn-sec { margin: 0 0 36px; }
.hn-sec > h2 { font-size: 1.15rem; margin: 0 0 4px; }
.hn-sec > p { margin: 0 0 10px; }
.blk-widget-fig { margin: 0; padding: 12px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); box-shadow: var(--shadow-sm); }
`;
const BOOT = `
(function () {
  var q = new URLSearchParams(location.search);
  var root = document.documentElement;
  if (q.get('theme') === 'dark') root.setAttribute('data-theme', 'dark');
  if (q.get('motion')) root.setAttribute('data-motion', q.get('motion'));
  Array.prototype.forEach.call(document.querySelectorAll('[data-widget]'), function (el) {
    var o = { preset: el.getAttribute('data-preset'), onEvent: function (ev) { (window.__events = window.__events || []).push(ev); } };
    var drop = el.getAttribute('data-drop-price');
    if (drop) { o.prices = Object.assign({}, COURSE.facts.prices); delete o.prices[drop]; }
    Widgets.mount(el.getAttribute('data-widget'), el, o);
  });
})();`;

const html = `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cost and DR widgets harness: cost-estimator and dr-planner</title>
<style>
${CSS.map(read).join('\n')}
${PAGE_CSS}
</style>
</head>
<body>
<main id="main" class="hn-main">
<h1>Cost and DR widgets harness</h1>
<p class="muted small">Every preset of the cost estimator and the DR strategy planner, mounted with Widgets.mount on a fixture price table (copied from the course facts on 23 Dec 2026). Add ?theme=dark or ?motion=reduce to the address.</p>
${sections.map((s) => `<section class="hn-sec" id="sec-${s.key}">
<h2>${esc(s.title)} · ${esc(s.preset)}</h2>
<p class="muted small">${esc(s.desc)}</p>
<div class="blk-widget-fig"><div class="blk-widget" data-widget="${s.id}" data-preset="${s.preset}"${s.drop ? ` data-drop-price="${esc(s.drop)}"` : ''}></div></div>
</section>`).join('\n')}
</main>
<script>
var COURSE = { facts: ${JSON.stringify(FIXTURE_FACTS)} };
${JS.map((f) => `/* ${f} */\n${read(f)}`).join('\n')}
${BOOT}
</script>
</body>
</html>
`;
fs.writeFileSync(OUT_HTML, html);
console.log(`wrote ${path.relative(ROOT, OUT_HTML)} (${Math.round(html.length / 1024)} KB, ${sections.length} widgets)`);
if (args.includes('--shots')) await shots();

async function shots() {
  const { chromium } = await import(pathToFileURL(path.join(ROOT, 'node_modules', 'playwright', 'index.mjs')).href);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const problems = [];
  const notes = [];
  const url = (q) => pathToFileURL(OUT_HTML).href + (q ? '?' + q : '');
  const browser = await chromium.launch();
  const expect = (cond, msg) => { if (!cond) problems.push(msg); };
  const first = (page, sel) => page.$eval(sel, (el) => el.textContent.trim());
  try {
    for (const width of [390, 1280]) {
      for (const theme of ['light', 'dark']) {
        const label = `${width}-${theme}`;
        const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, acceptDownloads: true });
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', (e) => errors.push(String(e)));
        await page.goto(url('theme=' + theme));
        await page.waitForSelector('#sec-dr-planner-warm-standby .wdr-step');
        const hs = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(hs <= 1, `${label}: the page scrolls sideways by ${hs}px`);

        // nat-vs-endpoints: the four designs of lesson 3.4
        const ns = '#sec-cost-estimator-nat-vs-endpoints';
        const total = () => first(page, `${ns} .wce-stat-value`);
        const sw = (i) => page.click(`${ns} .wce-switches .switch >> nth=${i}`);
        expect(await total() === 'USD 151', `${label}: nat-vs-endpoints starts at ${await total()} (USD 151 expected)`);
        await sw(0);
        expect(await total() === 'USD 91.47', `${label}: gateway endpoints give ${await total()} (USD 91.47 expected)`);
        await sw(4);
        expect(await total() === 'USD 47.37', `${label}: gateway endpoints and one NAT give ${await total()} (USD 47.37 expected)`);
        await sw(4);
        for (const i of [1, 2, 3]) await sw(i);
        expect(await total() === 'USD 185', `${label}: all endpoints give ${await total()} (USD 185 expected)`);
        const routes = await page.$$eval(`${ns} .wce-route`, (tds) => tds.map((t) => t.textContent));
        expect(routes.filter((r) => /interface endpoint/.test(r)).length === 3 && routes[6] === 'via the NAT gateway', `${label}: routes after the toggles: ${routes.join(' / ')}`);

        // m03-vpc-lab matches the lab's cost.md; the missing-price section explains itself
        const ms = '#sec-cost-estimator-m03-vpc-lab';
        const statVals = await page.$$eval(`${ms} .wce-stat-value`, (els) => els.map((e) => e.textContent));
        expect(statVals[0] === 'USD 23.90' && statVals[2] === 'USD 0.133', `${label}: m03-vpc-lab stats are ${statVals.join(' / ')}`);
        const dayCell = await page.$eval(`${ms} .wce-lefttbl tbody tr:nth-child(2) .wce-amt`, (e) => e.textContent);
        expect(dayCell === 'USD 0.882', `${label}: m03-vpc-lab 24 h is ${dayCell}`);
        const miss = await first(page, '#sec-missing-price .wce-missing');
        expect(/price not available in this build/.test(miss) && /vpc\.reachability\.analysis/.test(miss), `${label}: missing-price note: ${miss}`);
        expect(await page.$$eval('#sec-missing-price .wce-item.is-missing', (x) => x.length) === 1, `${label}: one missing line in the breakdown`);

        // left-running: credits run out; untick a line
        const ls = '#sec-cost-estimator-left-running';
        await page.fill(`${ls} .wce-credits`, '20');
        const over = await page.$$eval(`${ls} .wce-lefttbl tr.is-over`, (x) => x.length);
        expect(over >= 2, `${label}: with USD 20 of credits a week and a month should be over (rows over: ${over})`);
        const before = await first(page, `${ls} .wce-stat-value`);
        await page.click(`${ls} .wce-line >> nth=0 >> .wce-inc`);
        const after = await first(page, `${ls} .wce-stat-value`);
        expect(before !== after, `${label}: unticking the NAT gateway should change the total (${before} -> ${after})`);

        // orders-per-1000
        const os = '#sec-cost-estimator-orders-per-1000';
        expect(await first(page, `${os} .wce-stat-value`) === 'USD 0.161', `${label}: orders-per-1000 is ${await first(page, `${os} .wce-stat-value`)}`);
        expect(/Step Functions/.test(await first(page, `${os} .wce-sumnote`)), `${label}: the largest item should be Step Functions`);

        // add a resource with the keyboard, then export
        const as = '#sec-cost-estimator-m05-asg-lab';
        const n0 = await page.$$eval(`${as} .wce-line`, (x) => x.length);
        await page.selectOption(`${as} .wce-add select`, 'kms');
        await page.focus(`${as} .wce-add .btn`);
        await page.keyboard.press('Enter');
        const n1 = await page.$$eval(`${as} .wce-line`, (x) => x.length);
        const focusIn = await page.evaluate((sel) => !!document.activeElement && !!document.activeElement.closest(sel + ' .wce-line:last-of-type, ' + sel + ' .wce-linelist > li:last-child'), as);
        expect(n1 === n0 + 1 && focusIn, `${label}: Add should add a line (${n0} -> ${n1}) and move focus into it (${focusIn})`);
        if (width === 1280 && theme === 'light') {
          const [dl] = await Promise.all([page.waitForEvent('download'), page.click(`${ms} .wce-export .btn >> nth=0`)]);
          const csv = fs.readFileSync(await dl.path(), 'utf8');
          expect(dl.suggestedFilename() === 'kiranaloop-cost-m03-vpc-lab.csv' && csv.startsWith('Section,Resource,Item,Price id'), `${label}: CSV download ${dl.suggestedFilename()}`);
          await page.click(`${ms} .wce-export .btn >> nth=1`);
          await page.waitForTimeout(200);
          const status = await first(page, `${ms} .wce-exstatus`);
          const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
          expect(/Copied/.test(status) ? clip.includes('| **Monthly total** |') : await page.isVisible(`${ms} .wce-mdout`), `${label}: Markdown copy (${status})`);
        }

        // DR planner: outputs, strategy switch, timeline controls and keyboard
        const ds = '#sec-dr-planner-kl-default';
        const drStats = await page.$$eval(`${ds} .wdr-stat-value`, (els) => els.map((e) => e.textContent));
        expect(drStats.length === 3 && /to/.test(drStats[0]), `${label}: kl-default stats ${drStats.join(' / ')}`);
        expect(/GET, HEAD and OPTIONS/.test(await first(page, `${ds} .wdr-warn`)), `${label}: kl-default should warn about POST through CloudFront`);
        const rows = await page.$$eval(`${ds} .wdr-cmp .wdr-cmprow`, (lis) => lis.map((t) => t.querySelector('.wdr-cmpname').textContent));
        expect(rows.length === 4 && /chosen/.test(rows[2]), `${label}: comparison rows ${rows.join(' / ')}`);
        await page.click(`${ds} .sim-step`);
        await page.click(`${ds} .sim-step`);
        let cur = await page.$eval(`${ds} .wdr-step.is-current`, (e) => e.getAttribute('data-n'));
        expect(cur === '2', `${label}: two steps should make step 2 current (got ${cur})`);
        await page.focus(`${ds} .sim-step`);
        await page.keyboard.press('ArrowRight');
        cur = await page.$eval(`${ds} .wdr-step.is-current`, (e) => e.getAttribute('data-n'));
        expect(cur === '3', `${label}: ArrowRight should step (got ${cur})`);
        expect(/^Step 3 of/.test(await first(page, `${ds} .wdr-now`)), `${label}: the live region explains the step`);
        await page.click(`${ds} .sim-play`);
        await page.waitForTimeout(1700);
        const done = await page.$$eval(`${ds} .wdr-step.is-done`, (x) => x.length);
        expect(done >= 3, `${label}: Play should advance the timeline (${done} done)`);
        await page.click(`${ds} .sim-reset`);
        expect(await page.$$eval(`${ds} .wdr-step.is-current`, (x) => x.length) === 0, `${label}: Reset clears the timeline`);
        await page.click(`${ds} .wdr-strats .choice >> nth=3`);
        const aaRto = await page.$$eval(`${ds} .wdr-stat-value`, (els) => els[1].textContent);
        expect(aaRto !== drStats[1], `${label}: switching to active/active should change the RTO (${drStats[1]} -> ${aaRto})`);
        const ps = '#sec-dr-planner-payments-rpo-1min';
        expect(/meets the 1-minute target/.test(await first(page, `${ps} .wdr-stat .badge`)), `${label}: payments should meet the 1-minute RPO`);
        const ws = '#sec-dr-planner-warm-standby';
        expect(await page.$$eval(`${ws} .wdr-cost.is-missing`, (x) => x.length) >= 1, `${label}: warm-standby lists the prices that are missing`);

        await page.addScriptTag({ path: path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js') });
        const v = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
          .map((x) => ({ id: x.id, impact: x.impact, n: x.nodes.length, sample: x.nodes.slice(0, 2).map((nd) => nd.target.join(' ')) })));
        for (const x of v) (x.impact === 'serious' || x.impact === 'critical' ? problems : notes).push(`${label}: axe ${x.impact} ${x.id} (${x.n}): ${x.sample.join(' | ')}`);

        await page.reload();
        await page.waitForSelector('#sec-dr-planner-warm-standby .wdr-step');
        for (const id of ['cost-estimator-nat-vs-endpoints', 'cost-estimator-left-running', 'cost-estimator-orders-per-1000', 'dr-planner-kl-default', 'dr-planner-payments-rpo-1min']) {
          await (await page.$(`#sec-${id}`)).screenshot({ path: path.join(OUT_DIR, `${id}-${label}.png`) });
        }
        expect(!errors.length, `${label}: console or page errors: ${errors.join(' | ')}`);
        await ctx.close();
      }
    }
    // 320 px: still no page-level sideways scroll
    const c320 = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const p320 = await c320.newPage();
    await p320.goto(url(''));
    await p320.waitForSelector('#sec-dr-planner-warm-standby .wdr-step');
    const hs320 = await p320.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(hs320 <= 1, `320: the page scrolls sideways by ${hs320}px`);
    const wide = await p320.evaluate(() => Array.from(document.querySelectorAll('.w-cost-estimator, .w-dr-planner')).filter((el) => el.scrollWidth > el.clientWidth + 1).length);
    expect(wide === 0, `320: ${wide} widget(s) are wider than their box`);
    await c320.close();
    // reduced motion: no transitions, the timeline still steps and plays
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url('motion=reduce'));
    await page.waitForSelector('#sec-dr-planner-kl-default .wdr-step');
    const ds = '#sec-dr-planner-kl-default';
    const rm = await page.evaluate(() => Widgets.reducedMotion());
    const dur = await page.$eval(`${ds} .wdr-bar-fill`, (e) => getComputedStyle(e).transitionDuration);
    expect(rm && /^0s/.test(dur), `reduced motion: reducedMotion() ${rm}, bar transition ${dur}`);
    await page.click(`${ds} .sim-step`);
    expect(await page.$eval(`${ds} .wdr-step.is-current`, (e) => e.getAttribute('data-n')) === '1', 'reduced motion: Step moves one step');
    await page.click(`${ds} .sim-play`);
    await page.waitForTimeout(1900);
    expect(await page.$$eval(`${ds} .wdr-step.is-done`, (x) => x.length) >= 1, 'reduced motion: Play keeps stepping');
    await ctx.close();
  } finally {
    await browser.close();
  }
  for (const n of notes) console.log('note: ' + n);
  for (const p of problems) console.log('PROBLEM: ' + p);
  console.log(problems.length ? `${problems.length} problem(s)` : 'all harness checks passed');
  console.log(`screenshots in ${path.relative(ROOT, OUT_DIR)}/`);
  if (problems.length) process.exitCode = 1;
}
