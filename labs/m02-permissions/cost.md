# Cost: lab 2, Build and prove the KiranaLoop permission model

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| KMS customer managed key alias/kl-app | 1 × USD 1.00 per key per month, prorated over 730 hours ([price](https://aws.amazon.com/kms/pricing/), checked 2026-12-23) | USD 0.0014 | USD 0 |
| Secrets Manager secret kl/orders/db | 1 × USD 0.4 per secret per month, prorated over 730 hours ([price](https://aws.amazon.com/secrets-manager/pricing/), checked 2026-12-23) | USD 0.00055 | USD 0 |
| KMS requests (encrypt, decrypt, data keys) | 0.01 × USD 0.03 per 10,000 requests ([price](https://aws.amazon.com/kms/pricing/), checked 2026-12-23) | USD 0 | USD 0.00030 |
| Secrets Manager API calls | 0.01 × USD 0.05 per 10,000 calls ([price](https://aws.amazon.com/secrets-manager/pricing/), checked 2026-12-23) | USD 0 | USD 0.00050 |
| IAM roles, policies and the OIDC provider | USD 0 once · IAM has no charge. | USD 0 | USD 0 |
| S3: two buckets with a few small objects | USD 0 once · A few kilobytes for an hour; rounds to zero. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.0027  
**If left running for 24 hours:** USD 0.047  
**If left running for 30 days (730 h):** USD 1.40

Monthly prices are prorated by the hour, so one session costs a fraction of a cent. Forgetting the clean-up for a month costs the full monthly price of the key and the secret. A second account for the optional cross-account step is on the Paid plan and is billed for its few S3 requests.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
