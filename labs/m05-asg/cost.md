# Cost: lab 5, Run the catalogue service on an Auto Scaling group behind kl-alb

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| Application Load Balancer kl-alb | 1 × USD 0.024 per hour ([price](https://aws.amazon.com/elasticloadbalancing/pricing/), checked 2026-12-23) | USD 0.024 | USD 0 |
| Load balancer capacity units (the load test peaks at 35 requests a second: a few hundredths of one LCU) | 0.05 × USD 0.0080 per LCU-hour ([price](https://aws.amazon.com/elasticloadbalancing/pricing/), checked 2026-12-23) | USD 0.00040 | USD 0 |
| Public IPv4 addresses of kl-alb, one per AZ | 2 × USD 0.0050 per hour ([price](https://aws.amazon.com/vpc/pricing/), checked 2026-12-23) | USD 0.01 | USD 0 |
| t4g.small instances: two all the time, four during the load test and the scale-in wait, three during the refresh (about 2.5 on average) | 2.5 × USD 0.011 per hour ([price](https://aws.amazon.com/ec2/pricing/on-demand/), checked 2026-12-23) | USD 0.028 | USD 0 |
| EBS gp3 root volumes, 8 GB per instance, prorated by the hour | 20 × USD 0.091 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/ebs/pricing/), checked 2026-12-23) | USD 0.0025 | USD 0 |
| Interface endpoints ssm, ssmmessages and autoscaling, one AZ each | 3 × USD 0.013 per hour ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0.039 | USD 0 |
| Data through the interface endpoints (API calls, a few MB) | 0.01 × USD 0.01 per GB processed ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0 | USD 0.00010 |
| Data between AZs (instances in ap-south-1b reaching the endpoints in ap-south-1a) | 0.01 × USD 0.01 per GB in each direction ([price](https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer), checked 2026-12-23) | USD 0 | USD 0.00010 |
| Detailed monitoring: seven one-minute metrics per instance, prorated by the hour | 18 × USD 0.3 per metric-month, prorated over 730 hours ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0.0074 | USD 0 |
| CloudWatch alarms: the two that target tracking creates and kl-catalogue-5xx, prorated by the hour | 3 × USD 0.1 per alarm metric-month, prorated over 730 hours ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0.00041 | USD 0 |
| Data transfer out to the internet (answers to the load test and the probe, a few MB) | 0.01 × USD 0.109 per GB ([price](https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer), checked 2026-12-23) | USD 0 | USD 0.0011 |
| S3 GET requests for the JARs (the AL2023 repositories are not billed to you) | 0.02 × USD 0.00040 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.0000080 |
| VPC, subnets, route tables, internet gateway, S3 gateway endpoint, Auto Scaling, launch template, standard parameter, Session Manager | USD 0 once · No charge while they exist; EC2 Auto Scaling itself is free, you pay for what it launches. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.113  
**If left running for 24 hours:** USD 2.68  
**If left running for 30 days (730 h):** USD 81.47

Most of the cost is kl-alb with its two public IPv4 addresses, the three interface endpoints and the instance hours, all billed by the hour whether or not traffic arrives. A NAT gateway in place of the endpoints would cost more (USD 0.056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) per hour plus USD 0.056 per GB processed (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) per GB, and dnf alone downloads tens of MB per instance) and would open a path to the internet that this tier does not need. Not in the table: t4g instances run in unlimited mode by default, so the load test spends surplus CPU credits, and AWS bills any surplus left when an instance is terminated at the [unlimited mode price](https://aws.amazon.com/ec2/pricing/on-demand/) per vCPU-hour; for these few instance-hours that is a small amount. Leaving everything running for a month costs the hourly items times 730 hours, about USD 69.57 (ap-south-1 prices checked 2026-12-23) before LCUs and storage, with two instances.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
