# Cost: lab 3, Build the KiranaLoop VPC

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| Interface endpoints ssm and ssmmessages, one AZ | 2 × USD 0.013 per hour ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0.026 | USD 0 |
| EC2 t4g.micro instance | 1 × USD 0.0056 per hour ([price](https://aws.amazon.com/ec2/pricing/on-demand/), checked 2026-12-23) | USD 0.0056 | USD 0 |
| EBS gp3 root volume, 8 GB | 8 × USD 0.091 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/ebs/pricing/), checked 2026-12-23) | USD 0.0010 | USD 0 |
| Reachability Analyzer, one analysis | 1 × USD 0.1 per analysis ([price](https://aws.amazon.com/vpc/pricing/), checked 2026-12-23) | USD 0 | USD 0.1 |
| Data processed by the interface endpoints (about 10 MB) | 0.01 × USD 0.01 per GB processed ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0 | USD 0.00010 |
| S3 gateway endpoint | USD 0 once · Gateway endpoints have no charge. | USD 0 | USD 0 |
| VPC, subnets, route tables, internet gateway, security groups | USD 0 once · No charge; there is no public IPv4 address in this lab. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.133  
**If left running for 24 hours:** USD 0.882  
**If left running for 30 days (730 h):** USD 23.90

Most of the hourly cost is the two interface endpoints. Creating them in both AZs would double it, which is why this lab uses one AZ; a production VPC would place them in every AZ that runs workloads. Leaving everything running for a month costs the hourly items times 730 hours.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
