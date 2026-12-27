# Cost: lab 4, Put the KiranaLoop storefront behind CloudFront and AWS WAF

> Generated from the course content by `tools/build.mjs`. Prices are on-demand prices for the Asia Pacific (Mumbai) Region, ap-south-1, unless a row says otherwise. New accounts on the Free plan pay these amounts from their credits.

| Resource | Basis | Per hour while running | Usage in one lab |
|---|---|---|---|
| Application Load Balancer kl-alb | 1 × USD 0.024 per hour ([price](https://aws.amazon.com/elasticloadbalancing/pricing/), checked 2026-12-23) | USD 0.024 | USD 0 |
| Load balancer capacity units (a few hundred requests use a small fraction of one LCU) | 0.05 × USD 0.008 per LCU-hour ([price](https://aws.amazon.com/elasticloadbalancing/pricing/), checked 2026-12-23) | USD 0.0004 | USD 0 |
| Public IPv4 addresses of kl-alb, one per AZ | 2 × USD 0.005 per hour ([price](https://aws.amazon.com/vpc/pricing/), checked 2026-12-23) | USD 0.01 | USD 0 |
| WAF web ACL kl-edge-acl, prorated by the hour | 1 × USD 5.00 per month, prorated over 730 hours ([price](https://aws.amazon.com/waf/pricing/), checked 2026-12-23) | USD 0.0068 | USD 0 |
| WAF rule kl-rate-per-ip, prorated by the hour | 1 × USD 1.00 per month, prorated over 730 hours ([price](https://aws.amazon.com/waf/pricing/), checked 2026-12-23) | USD 0.0014 | USD 0 |
| WAF requests inspected (about 500, blocked ones included) | 0.0005 × USD 0.6 per million requests ([price](https://aws.amazon.com/waf/pricing/), checked 2026-12-23) | USD 0 | USD 0.0003 |
| CloudFront HTTPS requests from India (about 500) | 0.05 × USD 0.012 per 10,000 requests ([price](https://aws.amazon.com/cloudfront/pricing/), checked 2026-12-23) | USD 0 | USD 0.0006 |
| CloudFront data transfer to viewers in India (about 2 MB) | 0.002 × USD 0.109 per GB ([price](https://aws.amazon.com/cloudfront/pricing/), checked 2026-12-23) | USD 0 | USD 0.00022 |
| Lambda requests for /api/* (about 20) | 0.00002 × USD 0.2 per million requests ([price](https://aws.amazon.com/lambda/pricing/), checked 2026-12-23) | USD 0 | USD 0.000004 |
| S3 GET requests from CloudFront on cache misses | 0.01 × USD 0.0004 per 1,000 requests ([price](https://aws.amazon.com/s3/pricing/), checked 2026-12-23) | USD 0 | USD 0.000004 |
| VPC, subnets, internet gateway, origin access control, the distribution itself, WAF metrics | USD 0 once · No charge while they exist; WAF publishes its CloudWatch metrics at no cost. | USD 0 | USD 0 |

**One lab session (1 h, then clean up):** USD 0.044  
**If left running for 24 hours:** USD 1.02  
**If left running for 30 days (730 h):** USD 31.04

Most of the cost is kl-alb and its two public IPv4 addresses, billed by the hour whether or not traffic arrives. The WAF fees are prorated, so an hour costs a small slice of the monthly price, and the few hundred requests of this lab fall inside the monthly always-free allowances of CloudFront and Lambda on most accounts. AWS has announced new [AWS WAF pricing](https://aws.amazon.com/waf/pricing/) from 1 February 2027, with USD 0.01 per protected resource per hour (ap-south-1, checked 2026-12-26, https://aws.amazon.com/waf/pricing/) in place of the web ACL and rule fees; this estimate uses the prices that apply until then. The CDKToolkit bootstrap stack that stays behind stores a few megabytes in S3. Leaving everything running for a month costs the hourly items times 730 hours.

Run `cleanup.sh`, then `../tools/sweep.sh`, before you stop. The sweep exits non-zero if anything billable is left.
