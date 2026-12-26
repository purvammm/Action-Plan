# Cost: lab 12, Instrument the order API and catch a slow payment

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| Three standard alarms (percentile alarms are standard alarms), billed by the hour while they exist | 3 × USD 0.1 per alarm metric-month, prorated over 730 hours ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0.00041 | USD 0 |
| The dashboard kl-orders, billed by the hour while it exists (an account's first three dashboards are free) | 1 × USD 3.00 per dashboard per month, prorated over 730 hours ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0.0041 | USD 0 |
| Custom metrics OrdersPlaced and OrderValueInr for Pune, and PlaceOrderErrors: three metrics for about two hours with data | 0.0082 × USD 0.3 per metric-month ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0 | USD 0.0025 |
| CloudWatch Logs ingestion: JSON and EMF lines, access logs and Lambda platform lines (under 1 MB) | 0.001 × USD 0.67 per GB ingested ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0 | USD 0.00067 |
| Logs Insights: the lab's queries and the dashboard's log widget, which runs its query at every refresh | 0.01 × USD 0.0067 per GB scanned ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0 | USD 0.000067 |
| X-Ray: about 100 traces recorded (100,000 a month are free) | 0.0001 × USD 5.00 per million traces ([price](https://aws.amazon.com/xray/pricing/), checked 2026-12-23) | USD 0 | USD 0.0005 |
| X-Ray: traces retrieved and scanned by kl-orders.sh trace and verify.sh (1 million a month are free) | 0.001 × USD 0.5 per million traces ([price](https://aws.amazon.com/xray/pricing/), checked 2026-12-26) | USD 0 | USD 0.0005 |
| Application Signals from the OpenTelemetry layer: one signal per request and per SDK call, a few hundred (new accounts get a three-month trial) | 0.0005 × USD 1.50 per million signals ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-26) | USD 0 | USD 0.00075 |
| Lambda requests: kl-place-order and kl-mock-upi-payment, about 150 invocations | 0.00015 × USD 0.2 per million requests ([price](https://aws.amazon.com/lambda/pricing/), checked 2026-12-23) | USD 0 | USD 0.00003 |
| Lambda compute on arm64: the handler at 1 GB for about 0.3 s per order, the mock gateway at 128 MB waiting 3 s per slow order | 30 × USD 0.000013 per GB-second ([price](https://aws.amazon.com/lambda/pricing/), checked 2026-12-23) | USD 0 | USD 0.0004 |
| Step Functions Standard state transitions: about 70 orders at 4 or 5 transitions (4,000 a month are free) | 0.35 × USD 0.029 per 1,000 transitions ([price](https://aws.amazon.com/step-functions/pricing/), checked 2026-12-23) | USD 0 | USD 0.01 |
| HTTP API requests to kl-orders-api | 0.0001 × USD 1.05 per million requests ([price](https://aws.amazon.com/api-gateway/pricing/), checked 2026-12-23) | USD 0 | USD 0.00011 |
| DynamoDB on-demand writes and reads for about 70 orders | 0.001 × USD 0.71 per million WRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.00071 |
| SNS notifications to kl-ops-inbox and your email (the first 1,000 emails a month are free) | 0.00001 × USD 0.5 per million requests ([price](https://aws.amazon.com/sns/pricing/), checked 2026-12-23) | USD 0 | USD 0.000005 |
| DynamoDB storage and point-in-time recovery for a few kilobytes, prorated | 0.001 × USD 0.228 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | under USD 0.000001 | USD 0 |
| Cognito user pool kl-store-users: one monthly active user | USD 0 once · Inside the 10,000 Essentials monthly active users that are free each month. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.021  
**If left running for 24 hours:** USD 0.125  
**If left running for 30 days (730 h):** USD 3.32

The lab itself costs a fraction of a cent, mostly inside free allowances: the first 10 alarms, 10 custom metrics and 3 dashboards of an account, 100,000 X-Ray traces, 5 GB of log ingestion, the always-free Lambda allowance and 4,000 Step Functions transitions each month. What keeps billing if you forget `cleanup.sh` is what exists, not what runs: three alarms cost USD 0.3 (ap-south-1 prices checked 2026-12-23) a month and a fourth dashboard USD 3.00 per dashboard per month (global, checked 2026-12-23, https://aws.amazon.com/cloudwatch/pricing/), so the dashboard is the largest line once an account has three. Custom metrics stop billing in the first hour without data. At KiranaLoop's production volume the traces become the line to watch: at the default sampling of one request a second plus 5%, about 9 million traces a month cost roughly USD 45.00 (ap-south-1 prices checked 2026-12-23) after the free 100,000 (lesson 12.3 (Tracing with OpenTelemetry)), and the dashboard's log widget scans its log group at every refresh, so give it a short time range.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
