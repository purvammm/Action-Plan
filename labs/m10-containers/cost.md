# Cost: lab 10, Run the catalogue service on ECS Fargate behind kl-alb

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| Application Load Balancer kl-alb | 1 × USD 0.024 per hour ([price](https://aws.amazon.com/elasticloadbalancing/pricing/), checked 2026-12-23) | USD 0.024 | USD 0 |
| Load balancer capacity units (the probe sends 5 requests a second: a small fraction of one LCU) | 0.05 × USD 0.008 per LCU-hour ([price](https://aws.amazon.com/elasticloadbalancing/pricing/), checked 2026-12-23) | USD 0.0004 | USD 0 |
| Public IPv4 addresses of kl-alb, one per AZ | 2 × USD 0.005 per hour ([price](https://aws.amazon.com/vpc/pricing/), checked 2026-12-23) | USD 0.01 | USD 0 |
| Interface endpoints ecr.api, ecr.dkr and logs, one AZ each | 3 × USD 0.013 per hour ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0.039 | USD 0 |
| Fargate vCPU on arm64: two tasks of 0.5 vCPU, up to four during each deployment (about 2.5 tasks on average) | 1.25 × USD 0.024 per vCPU-hour ([price](https://aws.amazon.com/fargate/pricing/), checked 2026-12-23) | USD 0.03 | USD 0 |
| Fargate memory on arm64: 1 GB per task, the same task count | 2.5 × USD 0.0026 per GB-hour ([price](https://aws.amazon.com/fargate/pricing/), checked 2026-12-23) | USD 0.0065 | USD 0 |
| Data through the interface endpoints (ECR logins and manifests, log events: a few MB) | 0.02 × USD 0.01 per GB processed ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0 | USD 0.0002 |
| Data between AZs (tasks in ap-south-1b reaching the endpoints in ap-south-1a) | 0.01 × USD 0.01 per GB in each direction ([price](https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer), checked 2026-12-23) | USD 0 | USD 0.0001 |
| ECR storage: images 1.5.0 and 1.6.0 share about 160 MB of layers, prorated by the hour | 0.16 × USD 0.1 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/ecr/pricing/), checked 2026-12-23) | USD 0.000022 | USD 0 |
| CloudWatch Logs ingestion (start-up lines and the requests the service logs, a few MB) | 0.01 × USD 0.67 per GB ingested ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0 | USD 0.0067 |
| Data transfer out to the internet (answers to the probe, a few MB) | 0.01 × USD 0.109 per GB ([price](https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer), checked 2026-12-23) | USD 0 | USD 0.0011 |
| ECS, the cluster and task definitions, basic scanning, the S3 gateway endpoint and the image layers through it, VPC, subnets, route tables, internet gateway | USD 0 once · No charge: ECS itself is free on Fargate, and ECR pulls by Fargate in the same Region carry no data transfer charge. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.118  
**If left running for 24 hours:** USD 2.64  
**If left running for 30 days (730 h):** USD 80.04

Almost all of the cost is billed by the hour, whether or not traffic arrives: kl-alb with its two public IPv4 addresses, the three interface endpoints and the task-hours. The endpoints are the largest single line. They keep the tasks private without a NAT gateway, which would cost USD 0.056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) plus USD 0.056 per GB processed (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/), including about 160 MB of layers at every task start. Putting the tasks in the public subnets with public IP addresses would cost USD 0.005 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) for each task instead, at the price of a public address on every task. The cost estimator's Module 10 preset in lesson 10.2 (Fargate, capacity providers and deployments) has the same lines as this table apart from the capacity units, so you can change the task count, the endpoints or the hours there and compare. Fargate bills each task per second with a one-minute minimum, so the failed version 3 tasks cost only the minutes they ran. Leaving everything running for a month costs about USD 74.42 (ap-south-1 prices checked 2026-12-23) before capacity units, data and storage, with two tasks.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
