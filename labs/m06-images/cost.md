# Cost: lab 6, The KiranaLoop product-image pipeline

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| S3 Standard storage: about 2 MB of photos and their versions, counted as a whole month | 0.002 × USD 0.025 per GB-month ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.00005 |
| S3 PUT, COPY, POST and LIST requests: bucket settings, uploads, copies and listings (about 100) | 0.1 × USD 0.005 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.0005 |
| S3 GET and other requests: downloads, HEAD and configuration reads by the scripts and verify.sh (about 200) | 0.2 × USD 0.0004 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.00008 |
| SQS requests: queue setup, the events S3 sends, long polls and deletes (about 300); the first million a month are free | 0.0003 × USD 0.4 per million requests ([price](https://aws.amazon.com/sqs/pricing/), checked 2026-12-23) | USD 0 | USD 0.00012 |
| Data transfer out to the internet: the preview downloads (under 1 MB; the first 100 GB a month are free) | 0.001 × USD 0.109 per GB ([price](https://aws.amazon.com/ec2/pricing/on-demand/#Data_Transfer), checked 2026-12-23) | USD 0 | USD 0.00011 |
| The bucket, versioning, Block Public Access, bucket and queue policies, lifecycle configuration, event notifications, SSE-S3, SSE-SQS, the queues themselves, DELETE requests | USD 0 once · No charge while they exist; the first 2,000 general purpose buckets in an account are free. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.00086  
**If left running for 24 hours:** USD 0.00086  
**If left running for 30 days (730 h):** USD 0.00086

Nothing here is billed by the hour, so forgetting the lab costs almost nothing: left for a month, the photos cost about USD 0.00005 (ap-south-1 prices checked 2026-12-23) in storage and the idle queues nothing. Still run `cleanup.sh`: the sweep reports buckets named kl-* and anything tagged project=kiranaloop, and later labs expect a clean account. The costs that matter at KiranaLoop's scale come from the same items. 20,000 stores replacing 50 photos each is a million PUTs, USD 5.00 (ap-south-1 prices checked 2026-12-23), and a million events cost USD 0.4 (ap-south-1 prices checked 2026-12-23) beyond the free tier. A worker that long-polls one queue all month makes about 130,000 empty receives (one every 20 seconds), USD 0.052 (ap-south-1 prices checked 2026-12-23), while a loop without long polling can make millions. Every version is billed as a full object, which is why the hygiene rule expires noncurrent versions after 30 days.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
