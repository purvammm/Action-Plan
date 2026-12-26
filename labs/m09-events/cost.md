# Cost: lab 9, Fan out OrderPlaced to three consumers, park a poison event and replay one

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| EventBridge custom events: the lab publishes 7 events, verify.sh 1 and the replay 1, each under 64 KB (replayed events are billed as published ones) | 0.00001 × USD 1.00 per million events ([price](https://aws.amazon.com/eventbridge/pricing/), checked 2026-12-23) | USD 0 | USD 0.00001 |
| EventBridge archive processing: those events, about 10 KB in all | 0.00001 × USD 0.12 per GB archived ([price](https://aws.amazon.com/eventbridge/pricing/), checked 2026-12-26) | USD 0 | USD 0.0000012 |
| EventBridge archive storage: about 10 KB for 30 days | 0.00001 × USD 0.025 per GB-month ([price](https://aws.amazon.com/eventbridge/pricing/), checked 2026-12-26) | USD 0 | under USD 0.000001 |
| SQS requests: deliveries, long polls, deletes and the scripts' attribute reads (about 600); the first million a month are free | 0.0006 × USD 0.4 per million requests ([price](https://aws.amazon.com/sqs/pricing/), checked 2026-12-23) | USD 0 | USD 0.00024 |
| Firehose ingestion: about 10 records, each billed as 5 KB | 0.00005 × USD 0.034 per GB ingested ([price](https://aws.amazon.com/firehose/pricing/), checked 2026-12-23) | USD 0 | USD 0.0000017 |
| S3 PUT and LIST requests: Firehose's objects, the bucket settings and data-lake.sh's listings (about 100) | 0.1 × USD 0.005 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.0005 |
| S3 GET requests: data-lake.sh downloads each object once (about 20) | 0.02 × USD 0.0004 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.000008 |
| S3 Standard storage: a few KB of GZIP rows, counted as a whole month | 0.00001 × USD 0.025 per GB-month ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | under USD 0.000001 |
| DynamoDB on-demand writes: claims and figures in transactions, which count double (about 50 write request units) | 0.00005 × USD 0.71 per million WRUs ([price](https://aws.amazon.com/dynamodb/pricing/), checked 2026-12-23) | USD 0 | USD 0.000036 |
| The bus, rules, queues and their policies, the archive itself, an idle Firehose stream, the IAM role, SSE-SQS, an empty table, finished replays | USD 0 once · No charge while they exist: every line above is billed per use. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.0008  
**If left running for 24 hours:** USD 0.0008  
**If left running for 30 days (730 h):** USD 0.0008

Nothing in this lab is billed by the hour, so forgetting it costs almost nothing: the rows and the archived events cost fractions of a cent a month. Still run `cleanup.sh`: the sweep reports anything tagged project=kiranaloop and buckets named kl-*, and later labs expect a clean account. At KiranaLoop's scale the same lines matter. 1.2 million `OrderPlaced` events a month cost USD 1.20 (ap-south-1 prices checked 2026-12-23) to publish, about USD 0.174 (ap-south-1 prices checked 2026-12-26) to archive for a month at 1 KB each, and about 10.8 million SQS requests across the three queues (send, receive and delete each), USD 3.92 (ap-south-1 prices checked 2026-12-23) after the free million, less with batching. Firehose bills each record as at least 5 KB, so one row per record costs USD 0.194 (ap-south-1 prices checked 2026-12-23) a month; joining ten rows into one record (still under 5 KB) cuts that to USD 0.019 (ap-south-1 prices checked 2026-12-23). A replay of the whole month to one rule bills all 1.2 million events again, USD 1.20 (ap-south-1 prices checked 2026-12-23), which is another reason to replay narrow windows to one rule.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
