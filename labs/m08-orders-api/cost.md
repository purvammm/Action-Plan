# Cost: lab 8, The KiranaLoop place-order API: JWT, SnapStart, idempotency and a saga

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| Lambda requests: kl-place-order and kl-mock-upi-payment, a few dozen invocations | 0.0001 × USD 0.2 per million requests ([price](https://aws.amazon.com/lambda/pricing/), checked 2026-12-23) | USD 0 | USD 0.00002 |
| Lambda compute on arm64: about 1 GB × 0.5 s per order call plus the small payment function | 20 × USD 0.000013 per GB-second ([price](https://aws.amazon.com/lambda/pricing/), checked 2026-12-23) | USD 0 | USD 0.00027 |
| HTTP API requests to kl-orders-api | 0.0001 × USD 1.05 per million requests ([price](https://aws.amazon.com/api-gateway/pricing/), checked 2026-12-23) | USD 0 | USD 0.00011 |
| Step Functions Standard state transitions: 3 to 10 per order, about 20 orders (4,000 transitions a month are free) | 0.2 × USD 0.029 per 1,000 transitions ([price](https://aws.amazon.com/step-functions/pricing/), checked 2026-12-23) | USD 0 | USD 0.0057 |
| DynamoDB on-demand writes: two transactions and two updates per order, at 2 units per transactional item | 0.001 × USD 0.71 per million WRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.00071 |
| DynamoDB on-demand reads: prices, GET /orders/{id}, verify.sh | 0.001 × USD 0.142 per million RRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.00014 |
| DynamoDB storage and point-in-time recovery for a few kilobytes, prorated | 0.001 × USD 0.228 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | under USD 0.000001 | USD 0 |
| CloudWatch Logs ingestion from both functions (under 1 MB) | 0.001 × USD 0.67 per GB ingested ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0 | USD 0.00067 |
| Cognito user pool kl-store-users: one monthly active user | USD 0 once · Inside the 10,000 Essentials monthly active users that are free each month. | USD 0 | USD 0 |
| SnapStart for a Java function, versions and the alias | USD 0 once · SnapStart has no charge for Java (Python and .NET pay to cache and restore snapshots); versions count only towards the code storage quota. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.0076  
**If left running for 24 hours:** USD 0.0076  
**If left running for 30 days (730 h):** USD 0.0078

Nothing in this lab bills by the hour, so there is no timer: Lambda, API Gateway and Step Functions charge per request or transition, DynamoDB on-demand per request, and the whole lab is a fraction of a cent, mostly inside the always-free Lambda allowance (lesson 8.6 (Lambda cost, quotas and Web Functions)). Left in place for a month, it costs only the storage of a few kilobytes and the logs, which expire after 7 days. The one way to turn this design into an hourly bill is provisioned concurrency, which SnapStart cannot be combined with anyway: one 1 GB x86 environment would cost about USD 11.82 (ap-south-1 prices checked 2026-12-23) a month whether or not anyone orders, which is why `verify.sh` fails if any is configured. At production volume the saga is the biggest item: about USD 0.171 (ap-south-1 prices checked 2026-12-23) per 1,000 orders at six transitions each, against USD 0.0011 (ap-south-1 prices checked 2026-12-23) for 1,000 API calls.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
