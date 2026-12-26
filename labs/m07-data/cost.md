# Cost: lab 7, The KiranaLoop data model: 10,000 items, no oversells and a tested restore

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| RDS for PostgreSQL db.t4g.micro kl-reporting, Single-AZ | 1 × USD 0.021 per hour ([price](https://aws.amazon.com/rds/postgresql/pricing/), checked 2026-12-23) | USD 0.021 | USD 0 |
| RDS for PostgreSQL db.t4g.micro kl-reporting-restored (about 20 minutes of the session, a full hour if forgotten) | 1 × USD 0.021 per hour ([price](https://aws.amazon.com/rds/postgresql/pricing/), checked 2026-12-23) | USD 0.021 | USD 0 |
| RDS gp3 storage: 20 GB for each instance, prorated by the hour | 40 × USD 0.131 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/rds/postgresql/pricing/), checked 2026-12-23) | USD 0.0072 | USD 0 |
| Manual snapshot kl-reporting-before-offer: free while it fits in the provisioned storage of your running instances; about 1 GB billed per month if it outlives them | 1 × USD 0.095 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/rds/postgresql/pricing/), checked 2026-12-26) | USD 0.00013 | USD 0 |
| Interface endpoints ssm and ssmmessages, one AZ each | 2 × USD 0.013 per hour ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0.026 | USD 0 |
| Data through the endpoints (Session Manager traffic, a few MB) | 0.01 × USD 0.01 per GB processed ([price](https://aws.amazon.com/privatelink/pricing/), checked 2026-12-23) | USD 0 | USD 0.0001 |
| EC2 t4g.micro kl-db-tunnel | 1 × USD 0.0056 per hour ([price](https://aws.amazon.com/ec2/pricing/on-demand/), checked 2026-12-23) | USD 0.0056 | USD 0 |
| Its 8 GB gp3 root volume, prorated by the hour | 8 × USD 0.091 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/ebs/pricing/), checked 2026-12-23) | USD 0.001 | USD 0 |
| Secrets Manager secret kl/reporting/admin, prorated by the hour | 1 × USD 0.4 per secret per month, prorated over 730 hours ([price](https://aws.amazon.com/secrets-manager/pricing/), checked 2026-12-23) | USD 0.00055 | USD 0 |
| Secrets Manager API calls (about 30) | 0.003 × USD 0.05 per 10,000 calls ([price](https://aws.amazon.com/secrets-manager/pricing/), checked 2026-12-23) | USD 0 | USD 0.00015 |
| DynamoDB write request units: the load (about 18,300), the oversell runs and resets (about 3,000), the low-stock update | 0.022 × USD 0.71 per million WRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.016 |
| DynamoDB read request units: the patterns, the oversell reads and verify.sh's audit Scan (about 2,000) | 0.002 × USD 0.142 per million RRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.00028 |
| DynamoDB storage (about 5 MB), VPC, subnets, route tables, security groups, the DB subnet group, CloudFormation, Session Manager, KMS encryption with AWS managed keys | USD 0 once · No charge: DynamoDB's first 25 GB of storage are free, and the rest has no price of its own. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.099  
**If left running for 24 hours:** USD 2.00  
**If left running for 30 days (730 h):** USD 60.21

Almost all of the cost is hours: the two database instances, the two endpoints and the tunnel, about USD 0.074 (ap-south-1 prices checked 2026-12-23) an hour before storage. The DynamoDB work is a rounding error: the whole load costs about USD 0.013 (ap-south-1 prices checked 2026-12-23), and a festival day of 200,000 orders at 17 write units each would cost about USD 2.41 (ap-south-1 prices checked 2026-12-23) in writes. Left running for a month, the lab costs about USD 60.10 (ap-south-1 prices checked 2026-12-23), a large bite of the Free plan credits. Two traps outlive a careless clean-up: a manual or final snapshot keeps billing backup storage at USD 0.095 per GB-month (ap-south-1, checked 2026-12-26, https://aws.amazon.com/rds/postgresql/pricing/) after its instance is gone, and an RDS instance that you only stopped starts again by itself after seven days. `cleanup.sh` deletes both on purpose, and `verify.sh --after-cleanup` checks it.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
