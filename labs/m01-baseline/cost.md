# Cost: lab 1, Day-zero baseline

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| CloudTrail: first copy of management events | USD 0 once · The first trail that delivers management events is free. | USD 0 | USD 0 |
| S3 storage for the trail logs (about 10 MB) | 0.01 × USD 0.025 per GB-month ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.00025 |
| AWS Budgets without actions | USD 0 once · Budgets that only alert are free. | USD 0 | USD 0 |
| Cost Anomaly Detection | USD 0 once · No charge. | USD 0 | USD 0 |
| SNS email notifications | USD 0 once · Within the monthly free allowance for email notifications. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.00025  
**If left running for 24 hours:** USD 0.00025  
**If left running for 30 days (730 h):** USD 0.00025

Nothing in this lab is billed by the hour. The only lasting cost is the trail's log storage, a fraction of a cent per month, which the lifecycle rule caps by deleting logs after 365 days.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
