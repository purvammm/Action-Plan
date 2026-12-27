# Cost: lab 13, Run a DR drill: fail KiranaLoop over to Hyderabad and back

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| S3 Replication: data transfer from Mumbai to Hyderabad (the site files and about 250 heartbeats, well under 1 MB) | 0.001 × USD 0.086 per GB ([price](https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer), checked 2026-12-23) | USD 0 | USD 0.000086 |
| S3 PUT requests: site uploads and heartbeats in Mumbai, and the replicas written in Hyderabad (about 600) | 0.6 × USD 0.005 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.003 |
| S3 GET and HEAD requests: CloudFront reading the heartbeat once a second, and the scripts' checks (about 1,500) | 1.5 × USD 0.0004 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.0006 |
| S3 Standard storage in both buckets, every version kept (a few hundred KB), prorated by the hour | 0.001 × USD 0.025 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | under USD 0.000001 | USD 0 |
| CloudFront HTTPS requests from India: the probe and your browser (about 1,500) | 0.15 × USD 0.012 per 10,000 requests ([price](https://aws.amazon.com/cloudfront/pricing/), checked 2026-12-23) | USD 0 | USD 0.0018 |
| CloudFront data transfer to you (about 2 MB) | 0.002 × USD 0.109 per GB ([price](https://aws.amazon.com/cloudfront/pricing/), checked 2026-12-23) | USD 0 | USD 0.00022 |
| DynamoDB replicated writes: each probe order is one rWRU in each of the two Regions (up to 1,200 orders in a 20-minute drill) | 0.0024 × USD 0.71 per million rWRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.0017 |
| DynamoDB write request units: GSI1 updates for those orders in both Regions, and the writes before the replica existed | 0.0025 × USD 0.71 per million WRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.0018 |
| DynamoDB read request units: the scripts' queries and checks (a few thousand) | 0.005 × USD 0.142 per million RRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.00071 |
| Adding the Hyderabad replica, billed as a table restore of kl-orders (a few KB) | 0.00001 × USD 0.171 per GB restored ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-26) | USD 0 | USD 0.0000017 |
| kl-orders storage in both Regions (a few KB) | USD 0 once · The first 25 GB-month of DynamoDB storage in each Region is free. | USD 0 | USD 0 |
| The opt-in Region, the IAM role, the origin access control, the distribution itself, the ReplicationLatency metric, and in the extension AWS Organizations, the SCP and an empty member account | USD 0 once · No charge while they exist. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.0099  
**If left running for 24 hours:** USD 0.0099  
**If left running for 30 days (730 h):** USD 0.0099

Nothing in this lab bills by the hour, so leaving it for a day or a month adds only the storage of a few hundred KB. The real costs are per request and per GB, and the probe makes most of them. It stops by itself after 20 minutes (`PROBE_MINUTES`), because a probe left running would cost about USD 0.556 (ap-south-1 prices checked 2026-12-23) a day: an order every second (two replicated and two index write units), a request through CloudFront every second, and a heartbeat with its replica every five seconds. DynamoDB charges no inter-Region data transfer for replicating a global table, so only S3 Replication pays USD 0.086 per GB (ap-south-1, checked 2026-12-23, https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer) for what it copies. S3 Replication Time Control is not used: it would add USD 0.015 per GB replicated (ap-south-1, checked 2026-12-26, https://aws.amazon.com/s3/pricing/) on top and turn on replication metrics, which CloudWatch bills as custom metrics, prorated by the hour. On most accounts the CloudFront requests fall inside CloudFront's always-free allowance; DynamoDB on-demand requests have no free allowance, but a drill makes only a few thousand. The optional extension costs nothing in itself, but creating the organisation moves the account to the Paid plan for good and ends its Free Tier credits.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
