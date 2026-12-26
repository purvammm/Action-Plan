# Cost: lab 11, KiranaLoop as one CDK app: tested, checked by cdk-nag, deployed through OIDC

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| CDK assets in the bootstrap bucket: about 12 MB per version of kl-place-order plus templates; they stay after cdk destroy until the bucket's 30-day rule for old versions removes them | 0.03 × USD 0.025 per GB-month ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.00075 |
| S3 PUT requests: the CLI uploads the assets and templates, about 20 per deploy | 0.04 × USD 0.005 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.0002 |
| DynamoDB on-demand table and point-in-time recovery for a nearly empty kl-orders, prorated by the hour | 0.001 × USD 0.228 per GB-month, prorated over 730 hours ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | under USD 0.000001 | USD 0 |
| CloudWatch Logs: API access logs, flow log records and the saga, a few KB | 0.001 × USD 0.67 per GB ingested ([price](https://aws.amazon.com/cloudwatch/pricing/), checked 2026-12-23) | USD 0 | USD 0.00067 |
| EventBridge: the test event from verify.sh, published and archived | 0.000002 × USD 1.00 per million events ([price](https://aws.amazon.com/eventbridge/pricing/), checked 2026-12-23) | USD 0 | USD 0.000002 |
| SQS requests: verify.sh long-polls each queue and deletes its test message (about 30 requests; the first million a month are free) | 0.00003 × USD 0.4 per million requests ([price](https://aws.amazon.com/sqs/pricing/), checked 2026-12-23) | USD 0 | USD 0.000012 |
| HTTP API requests: the request without a token in verify.sh | 0.00001 × USD 1.05 per million requests ([price](https://aws.amazon.com/api-gateway/pricing/), checked 2026-12-23) | USD 0 | USD 0.000011 |
| VPC, subnets, route tables, internet gateway, the two gateway endpoints, IAM roles and the OIDC provider, CloudFormation for AWS:: resource types, the user pool (one active user inside the Essentials free tier), SnapStart for Java, GitHub Actions in a public repository | USD 0 once · No charge while they exist; nothing in the app bills by the hour. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.0016  
**If left running for 24 hours:** USD 0.0017  
**If left running for 30 days (730 h):** USD 0.0019

Nothing in the four stacks bills by the hour: there is no NAT gateway, no interface endpoint, no load balancer, no public IPv4 address and no customer managed key. The stacks exist for about an hour: a deploy of under 30 minutes (P3's acceptance criterion), the checks, then `cdk destroy --all`. Everything else is billed per request or per GB and stays at fractions of a cent. Left running for a month, the lines above stay below one US cent: only the log storage and the backups of an almost empty table grow with time. The traps are the resources this design avoids on purpose: one NAT gateway would add USD 40.88 (ap-south-1 prices checked 2026-12-23) a month, one interface endpoint in two AZs USD 18.98 (ap-south-1 prices checked 2026-12-23), and one customer managed key USD 1.00 per key per month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/kms/pricing/). GitHub Actions costs nothing in a public repository.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
