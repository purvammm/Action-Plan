# Lab 4: Put the KiranaLoop storefront behind CloudFront and AWS WAF

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 4 · Edge, DNS, load balancing and protection  
**Time:** about 60 minutes  
**Portfolio project:** P1 (M4 edge)

> **Hourly-billed resources.** kl-alb is billed from the moment `cdk deploy` creates it: USD 0.024 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/elasticloadbalancing/pricing/) per hour plus load balancer capacity units (USD 0.0080 per LCU-hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/elasticloadbalancing/pricing/) per LCU-hour), and its two public IPv4 addresses cost USD 0.0050 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) each per hour. The web ACL (USD 5.00 per month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/waf/pricing/) a month) and its rule (USD 1.00 per month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/waf/pricing/) a month) are prorated by the hour, and WAF charges USD 0.6 per million requests (ap-south-1, checked 2026-12-23, https://aws.amazon.com/waf/pricing/) per million requests it inspects, blocked ones included. On the Free plan these come out of your credits. Run `cleanup.sh` before you stop for the day: deleting the distribution alone leaves the load balancer running. Set a timer for 50 minutes and clean up before it ends.

## Goal

Put a CDN and a web application firewall in front of KiranaLoop, by hand with the CLI so that every setting is one you chose. You build a CloudFront distribution with the default certificate that serves the storefront page from a private S3 bucket through origin access control and sends `/api/*` to the load balancer kl-alb, and the web ACL kl-edge-acl with a rate-based rule that limits each IP address. Then you prove each layer with `curl`: the edge cache, the closed bucket, the closed load balancer and the rate limit.

## Done when

The second `curl` for the storefront shows `X-Cache: Hit from cloudfront`; the bucket's own URL answers 403; a burst of 300 requests from your WSL 2 terminal gets 429 answers, and `verify.sh` finds them as BlockedRequests for kl-rate-per-ip in CloudWatch; after `cleanup.sh` the sweep is clean.

## How this lab was tested

Tested on 25 December 2026 in the build sandbox, which has no AWS account. AWS Emulator 1.0.1367 runs working CloudFront, load balancer, Lambda and WAF data planes on local addresses, so these ran for real against it: `base-emulator.sh` (twice; the second run found kl-alb and stopped), `starter/build-edge.sh` (it stopped at EXERCISE 2, and with the finished JSON files at EXERCISE 1, as designed), `solution/build-edge.sh` (twice, to confirm that it reuses what exists), the `curl` checks, the 300-request burst, `verify.sh` (also with `SKIP_WAF_METRICS=1` before the burst), `EDGE_ONLY=1 ./cleanup.sh` followed by a fresh build, and `cleanup.sh` (twice). A headless Chromium opened the storefront through the emulator's distribution and showed the Pune and Bengaluru catalogues from `/api/catalogue` with no script errors. The outputs on this page come from the example runner. `tools/cdk-check.sh` passed for base-cdk: six unit tests and `cdk synth` with cdk-nag, with a written reason for every acknowledgement. All scripts pass `bash -n`; shellcheck is not installed in the sandbox. Not run, because they need a real account: `cdk deploy` of base-cdk, a real d….cloudfront.net distribution, and the real WAF detection delay and CloudWatch delivery time, so your burst split and timings will differ.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep) and `jq` and `curl` in WSL 2. To deploy base-cdk you also need Java 25, Maven and the AWS CDK CLI (`npm install -g aws-cdk`, then check `cdk --version`). Work in `labs/m04-edge`. `starter/build-edge.sh` and the JSON files next to it have four EXERCISE gaps; `solution/` is complete.

**What is ready-made, and why.** `base-cdk/` deploys the parts that are not this lab's topic: kl-vpc with a public subnet in each of two AZs and no NAT gateway, the internet-facing load balancer kl-alb, and the private bucket kl-storefront-<suffix> with a small storefront page. The `/api/*` target is the Lambda function kl-catalogue-fn in the target group kl-catalogue-tg. That is the cheapest robust choice for a one-hour lab: the function costs nothing while idle, the monthly free allowance covers a few hundred calls, and there is nothing to patch. One small instance running the shared catalogue service would add instance and volume hours, plus a way to get the JAR onto it, for no gain in what this lab teaches.

*Diagram (shown in the course app): What you build.* You, in WSL 2, send HTTPS requests to the CloudFront distribution at d….cloudfront.net, which uses the default certificate. The web ACL kl-edge-acl, created in us-east-1 for the CLOUDFRONT scope, inspects every request first; its rule kl-rate-per-ip blocks an IP address that sends more than 100 requests in 60 seconds. The default cache behaviour sends requests to the private bucket kl-storefront-… in ap-south-1, signed with SigV4 by the origin access control. The /api/* cache behaviour sends requests to kl-alb in the public subnets of kl-vpc, adding the X-KL-Origin-Verify header; kl-alb forwards them to the Lambda target kl-catalogue-fn and answers 403 to anything without the header. A direct request to the bucket URL gets 403.

**Two decisions to notice.** First, the listener on kl-alb answers 403 to everything except `/api/*` requests that carry the header X-KL-Origin-Verify with a value you choose at deploy time. CloudFront adds that header, so a caller who skips CloudFront, and with it the WAF rules, gets nothing. Production adds a second lock: a security group that admits only the managed prefix list com.amazonaws.global.cloudfront.origin-facing.

Second, CloudFront talks to kl-alb over plain HTTP. With the default certificate there is no domain of your own, so there is no certificate that matches the load balancer's name, and CloudFront checks that match before it uses HTTPS to an origin. Viewers still get HTTPS to the edge. In production you give the load balancer a name in your domain with an ACM certificate (lesson 4.2 (Load balancers and TLS: ALB, NLB and ACM certificates)) and set the origin to `https-only`.

## Steps

### 1. Rehearse in AWS Emulator: create the base

Rehearse first, before anything is billed. Point a terminal at the emulator (`source ../tools/emulator-env.sh`) and run `base-emulator.sh`. It creates in the emulator what base-cdk deploys in your account, with the same names, from the same function code and page, and it refuses to run against a real account. In the emulator the load balancer's DNS name is a local address and port; in AWS it looks like kl-alb-1234567890.ap-south-1.elb.amazonaws.com.

```bash
./base-emulator.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ ./base-emulator.sh
== kl-vpc: two public subnets, internet gateway, no NAT gateway
vpc-0000000000000008f, subnets subnet-000000000000000a9 subnet-000000000000000ac, security group kl-alb-sg sg-000000000000000af
== kl-catalogue-fn from base-cdk/lambda/catalogue.py
arn:aws:lambda:ap-south-1:000000000000:function:kl-catalogue-fn
== kl-alb: HTTP 80, 403 by default, /api/* to kl-catalogue-tg only with the X-KL-Origin-Verify value
kl-alb	internet-facing	active	127.0.0.1:40841
== Private storefront bucket with base-cdk/site/index.html
kl-storefront-ea194b5b: Block Public Access on, no bucket policy yet
```

**Expected:** Four sections: kl-vpc with two subnets and kl-alb-sg, the function, kl-alb as "internet-facing active" with its DNS name, and the bucket with Block Public Access on and no bucket policy yet.

### 2. Rehearse: build the edge with the solution

Read `solution/build-edge.sh` and the three JSON files next to it, then run it. Section 0 checks the JSON files and reads the X-KL-Origin-Verify value from kl-alb's listener rule, so the value never sits in a file you commit. The web ACL goes to us-east-1 because a web ACL in the CLOUDFRONT scope always lives there, wherever the origins are (lesson 4.5 (AWS WAF and Shield)). The distribution uses the managed cache policies from lesson 4.3 (CloudFront: caching, private origins and edge code): CachingOptimized for the page and CachingDisabled for the API.

```bash
solution/build-edge.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ solution/build-edge.sh
== 0. Check the JSON files and find what base-cdk deployed
bucket kl-storefront-ea194b5b; load balancer 127.0.0.1:40841; the X-KL-Origin-Verify value comes from its listener rule
== 1. Origin access control kl-storefront-oac (origin access controls take no tags)
created EY40VCM27RHAX2: CloudFront signs every request to the bucket with SigV4
== 2. Web ACL kl-edge-acl in the CLOUDFRONT scope (us-east-1)
created arn:aws:wafv2:us-east-1:000000000000:global/webacl/kl-edge-acl/2739a0bc-7fe0-4d9f-9d50-a4bd008bd478
kl-rate-per-ip	IP	100	60	Block
== 3. Distribution: the bucket by default, /api/* to kl-alb, the default certificate, kl-edge-acl
created EZR9NQP0VJJ7H1
s3-storefront, alb-api	/api/*	PriceClass_200
== 4. Bucket policy: CloudFront may read objects only for this distribution, and never without TLS
AllowCloudFrontServicePrincipalReadOnly: Allow s3:GetObject
DenyInsecureTransport: Deny s3:*
== 5. Wait until the distribution is deployed to the edge locations (usually a few minutes)
Deployed. Storefront: https://127.0.0.1:38357/   API: https://127.0.0.1:38357/api/catalogue?city=pune
```

**Expected:** The origin access control ID, the web ACL with the rule line "kl-rate-per-ip IP 100 60 Block", the distribution with two origins and one `/api/*` behaviour, the two bucket policy statements, and "Deployed" with the storefront and API addresses.

### 3. Rehearse: prove the cache and the two closed doors

`lab-env.sh` finds the distribution, the bucket, the load balancer and the web ACL by name and sets shell variables for them. Before you read the output, predict each answer: the first and second X-Cache value, the bucket URL, the API through CloudFront, the API straight at kl-alb, and plain HTTP.

```bash
source ./lab-env.sh
curl -s -D - -o /dev/null "https://$DOMAIN/" | grep -i '^x-cache'
curl -s -D - -o /dev/null "https://$DOMAIN/" | grep -i '^x-cache'
curl -s -o /dev/null -w 'bucket URL: %{http_code}\n' "$BUCKET_URL"
curl -s "https://$DOMAIN/api/catalogue?city=pune" | jq -c '{city, skus: [.items[].sku], servedBy}'
curl -s -D - -o /dev/null "https://$DOMAIN/api/catalogue?city=pune" | grep -i '^x-cache'
curl -s -w ' %{http_code}\n' "http://$ALB_DNS/api/catalogue?city=pune"
curl -s -o /dev/null -w 'plain HTTP: %{http_code} -> %{redirect_url}\n' "http://$DOMAIN/"
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ source ./lab-env.sh
distribution EZR9NQP0VJJ7H1  https://127.0.0.1:38357/
bucket       kl-storefront-ea194b5b
kl-alb       127.0.0.1:40841
kl-edge-acl  2739a0bc-7fe0-4d9f-9d50-a4bd008bd478
$ curl -s -D - -o /dev/null "https://$DOMAIN/" | grep -i '^x-cache'
X-Cache: Miss from cloudfront
$ curl -s -D - -o /dev/null "https://$DOMAIN/" | grep -i '^x-cache'
X-Cache: Hit from cloudfront
$ curl -s -o /dev/null -w 'bucket URL: %{http_code}\n' "$BUCKET_URL"
bucket URL: 403
$ curl -s "https://$DOMAIN/api/catalogue?city=pune" | jq -c '{city, skus: [.items[].sku], servedBy}'
{"city":"pune","skus":["PR-ATTA-5KG","PR-TOORDAL-1KG","PR-SUNOIL-1L"],"servedBy":"kl-catalogue-fn"}
$ curl -s -D - -o /dev/null "https://$DOMAIN/api/catalogue?city=pune" | grep -i '^x-cache'
X-Cache: Miss from cloudfront
$ curl -s -w ' %{http_code}\n' "http://$ALB_DNS/api/catalogue?city=pune"
{"error":"Use the CloudFront address."} 403
$ curl -s -o /dev/null -w 'plain HTTP: %{http_code} -> %{redirect_url}\n' "http://$DOMAIN/"
plain HTTP: 301 -> https://127.0.0.1:38357/
```

**Expected:** Miss, then Hit, for `/`; 403 for the bucket URL; the Pune catalogue through CloudFront with X-Cache Miss, because CachingDisabled sends every API request to the origin; the load balancer's own 403 message for the direct request; and a 301 to HTTPS for plain HTTP. The Hit and the bucket's 403 are the first two parts of Done.

### 4. Rehearse: send a burst of 300 requests from one address

The rule allows 100 requests per IP address in a 60-second window. The loop starts five requests a second for a minute, three times the limit, all over IPv4 (`curl -4`) so that they count against one address. Rate-based rules work on an estimate, not an exact counter: WAF usually starts blocking within about 30 seconds of an address going over the limit, so expect a run of 200s before the 429s. Predict the split before you read it.

```bash
source ./lab-env.sh
{ for i in $(seq 1 300); do curl -4 -s -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/" & sleep 0.2; done; wait; } | sort | uniq -c
aws wafv2 get-sampled-requests --web-acl-arn "$ACL_ARN" --rule-metric-name kl-rate-per-ip --scope CLOUDFRONT --region us-east-1 \
  --time-window StartTime=$(date -u -d '-10 min' +%s),EndTime=$(date -u +%s) --max-items 100 --output json \
  --query '{sampled: length(SampledRequests), action: SampledRequests[0].Action, matchedInWindow: PopulationSize}'
aws wafv2 get-rate-based-statement-managed-keys --scope CLOUDFRONT --region us-east-1 --web-acl-name kl-edge-acl \
  --web-acl-id "$ACL_ID" --rule-name kl-rate-per-ip --query ManagedKeysIPV4.Addresses --output text
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ source ./lab-env.sh
distribution EZR9NQP0VJJ7H1  https://127.0.0.1:38357/
bucket       kl-storefront-ea194b5b
kl-alb       127.0.0.1:40841
kl-edge-acl  2739a0bc-7fe0-4d9f-9d50-a4bd008bd478
$ { for i in $(seq 1 300); do curl -4 -s -o /dev/null -w '%{http_code}\n' "https://$DOMAIN/" & sleep 0.2; done; wait; } | sort | uniq -c
    136 200
    164 429
$ aws wafv2 get-sampled-requests --web-acl-arn "$ACL_ARN" --rule-metric-name kl-rate-per-ip --scope CLOUDFRONT --region us-east-1 \
  --time-window StartTime=$(date -u -d '-10 min' +%s),EndTime=$(date -u +%s) --max-items 100 --output json \
  --query '{sampled: length(SampledRequests), action: SampledRequests[0].Action, matchedInWindow: PopulationSize}'
{
    "sampled": 100,
    "action": "BLOCK",
    "matchedInWindow": 160
}
$ aws wafv2 get-rate-based-statement-managed-keys --scope CLOUDFRONT --region us-east-1 --web-acl-name kl-edge-acl \
  --web-acl-id "$ACL_ID" --rule-name kl-rate-per-ip --query ManagedKeysIPV4.Addresses --output text
127.0.0.1/32
```

**Expected:** A split of 200s and 429s, here about 140 and 160 (yours will differ), up to 100 sampled requests with the action BLOCK, and your own address in the list of addresses the rule is blocking right now. Blocked viewers get 429 Too Many Requests because the rule's Block action sets a custom response code.

### 5. Complete the four exercises

First clear the rehearsal edge with `EDGE_ONLY=1 ./cleanup.sh`, which keeps the emulator's base, so that your version builds its own distribution instead of reusing the solution's. Then fill the gaps in `starter/`: the origin access control (EXERCISE 1, in `build-edge.sh`), the statement that lets CloudFront read the bucket (EXERCISE 2, `bucket-policy.json`), the `/api/*` cache behaviour (EXERCISE 3, `dist-config.json`) and the rate-based rule (EXERCISE 4, `edge-acl-rules.json`). For each one, predict what would break without it and which line of `verify.sh` would fail. The starter script refuses to create anything while an exercise is missing, so each run tells you what is left.

**Expected:** `starter/build-edge.sh` against the emulator gets past section 0 and ends with "Deployed".

### 6. Deploy the base in your account

Open a fresh terminal (not pointed at the emulator), sign in, and deploy base-cdk to the profile's Region, ap-south-1. `cdk bootstrap` is needed once per account and Region (it creates the CDKToolkit stack with its assets bucket); skip it if you have done it before. `cdk deploy` lists the IAM and security group changes and asks before it makes them: read them, then answer y. The deploy takes about five minutes. Start the lab timer when it finishes.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
cd base-cdk
cdk bootstrap "aws://$(aws sts get-caller-identity --query Account --output text)/ap-south-1"
cdk deploy -c expires="$(date -u -d '+2 days' +%F)" --parameters OriginVerifyValue="$(openssl rand -hex 16)"
cd ..
```

*Illustrative (not run): Needs a real AWS account; kl-alb is billed by the hour from here on.*

**Expected:** The deploy ends with the outputs KlEdgeBase.AlbDnsName and KlEdgeBase.StorefrontBucket. The random OriginVerifyValue is a NoEcho parameter, so CloudFormation does not show it; build-edge.sh reads it from the listener rule.

### 7. Build the edge in your account

Run your starter version. CloudFront usually needs a few minutes to deploy a new distribution to its edge locations, and the script waits for it. Then open the storefront address in a browser: the page loads the Pune catalogue from `/api/catalogue` on the same address, so the browser needs no cross-origin rules.

```bash
starter/build-edge.sh
```

*Illustrative (not run): Needs a real AWS account; the distribution, the web ACL and kl-alb are billed while they exist.*

**Expected:** The same sections as in step 2 with real IDs, ending with "Deployed" and your d….cloudfront.net address.

### 8. Repeat the checks and the burst from WSL 2

Run the commands from steps 3 and 4 in this terminal. In AWS, responses also carry an X-Amz-Cf-Pop header that names the edge location that answered; add it to the `grep` to see where your requests land. Expect different burst numbers from the rehearsal: real detection can take up to about half a minute, and the 429s continue for a little while after the burst stops, until the rate over the window falls below the limit.

**Expected:** Miss then Hit, 403 from the bucket URL and from kl-alb, and a mix of 200s and 429s for the burst. Run `verify.sh` next: its last check confirms the blocked requests in CloudWatch, the third part of Done.

## Verify

`verify.sh` checks the distribution (enabled and deployed, the default certificate, the bucket origin signed by kl-storefront-oac, HTTP redirected to HTTPS, `/api/*` to kl-alb with CachingDisabled and the origin header, kl-edge-acl attached), the rate-based rule, and the bucket (Block Public Access, the statement for this distribution's ARN, the TLS deny). Then it sends requests: a cache hit for `/`, 403 from the bucket URL and from kl-alb, and 200 from the API through CloudFront. Last, it reads AWS/WAFV2 BlockedRequests from CloudWatch in us-east-1, where web ACLs for CloudFront report once a minute with the dimensions WebACL and Rule and no Region. If the rule is still blocking an address after the burst, the script waits for it to clear first, because its own requests would be blocked too. Here it ran against the emulator straight after the burst in step 4; in your account, run it after step 8. `SKIP_WAF_METRICS=1` skips the metric check for a run before the burst.

```bash
./verify.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
PASS  base: bucket kl-storefront-ea194b5b and load balancer kl-alb
PASS  distribution EZR9NQP0VJJ7H1 is enabled and deployed: https://127.0.0.1:38357/
PASS  viewers get HTTPS with the default *.cloudfront.net certificate
PASS  default behaviour: requests to the bucket are signed by kl-storefront-oac (EY40VCM27RHAX2)
PASS  default behaviour: HTTP is redirected to HTTPS
PASS  /api/* behaviour: origin kl-alb
PASS  /api/* behaviour: managed CachingDisabled policy, so no API answer is cached
PASS  /api/* origin: CloudFront adds the X-KL-Origin-Verify header
PASS  kl-edge-acl is attached to the distribution
PASS  kl-edge-acl: rule kl-rate-per-ip blocks an IP address that sends more than 100 requests in 60 s
PASS  bucket: all four Block Public Access settings are on
PASS  bucket policy: CloudFront may read objects only for distribution EZR9NQP0VJJ7H1
PASS  bucket policy: requests without TLS are denied
INFO  kl-rate-per-ip is still blocking 1 address(es), probably yours after the burst; waiting until it lets them through
PASS  / is served from the edge cache (request 1: Hit from cloudfront, request 2: Hit from cloudfront)
PASS  direct request to the bucket is refused: 403
PASS  /api/catalogue through CloudFront: 200 from kl-catalogue-fn (X-Cache: Miss from cloudfront)
PASS  direct request to kl-alb (no origin header) is refused: 403
PASS  CloudWatch AWS/WAFV2 BlockedRequests for kl-rate-per-ip in the last 3 hours: 164
All checks passed.
```

## If something goes wrong

- **The storefront through CloudFront answers 403 with an S3 AccessDenied XML body.** Cause: S3 refuses CloudFront's request: the bucket policy is missing or names the wrong source (the distribution ID instead of its ARN, or another distribution), or the S3 origin has no origin access control, so CloudFront sends unsigned requests. Fix: Compare `aws s3api get-bucket-policy --bucket $BUCKET` with `aws cloudfront get-distribution --id $DIST_ID --query Distribution.ARN`, and check that the S3 origin shows an OriginAccessControlId. Fix bucket-policy.json (EXERCISE 2) and run build-edge.sh again: it applies the policy on every run.
- **`/api/catalogue` through CloudFront returns `{"error":"Use the CloudFront address."}`, S3 AccessDenied XML, or 502.** Cause: The load balancer's message means the X-KL-Origin-Verify header is missing or wrong; S3 XML means there is no `/api/*` behaviour, so the request went to the bucket (EXERCISE 3); 502 means CloudFront could not talk to the origin, usually because the origin protocol is HTTPS while kl-alb listens only on HTTP. Fix: Read the distribution with `aws cloudfront get-distribution-config --id $DIST_ID`. Fix dist-config.json, run `EDGE_ONLY=1 ./cleanup.sh` (it keeps the base stack), then run build-edge.sh again: the script never edits an existing distribution.
- **The burst shows only 200s, or verify.sh finds no BlockedRequests.** Cause: The web ACL is not attached (WebACLId empty, or a REGIONAL web ACL instead of one in the CLOUDFRONT scope in us-east-1), the burst stopped before WAF reacted, or you queried CloudWatch in ap-south-1 or with a Region dimension, which CloudFront web ACL metrics do not have. Fix: Check that `aws cloudfront get-distribution-config --id $DIST_ID --query DistributionConfig.WebACLId` shows kl-edge-acl, send the burst again (it lasts a minute), wait two minutes and run verify.sh, which queries us-east-1 with the WebACL and Rule dimensions.

## Clean up

`cleanup.sh` finds everything by comment, name and tag, so it works even if you closed the terminal. It disables the distribution and waits for that change to deploy (CloudFront deletes only disabled distributions), deletes it, the origin access control and kl-edge-acl in us-east-1 (retrying while CloudFront releases the association), empties the bucket, deletes the base stack KlEdgeBase, removes any part of the base that still exists by name and tag, and ends with the sweep. It keeps the CDKToolkit bootstrap stack, which later CDK labs reuse. Here it ran against the emulator after `verify.sh`.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
disabled distribution EZR9NQP0VJJ7H1; waiting until that is deployed (usually a few minutes)
deleted distribution EZR9NQP0VJJ7H1
deleted origin access control EY40VCM27RHAX2
deleted web ACL kl-edge-acl (us-east-1)
emptied bucket kl-storefront-ea194b5b
stack KlEdgeBase: not found
deleted load balancer kl-alb
deleted target group kl-catalogue-tg
deleted function kl-catalogue-fn
deleted role kl-catalogue-fn-role
deleted bucket kl-storefront-ea194b5b
deleted kl-vpc vpc-0000000000000008f with its subnets, route table and internet gateway
KiranaLoop sweep: 2026-12-25 04:24 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 60 checks.
```

## Reflection

The rule blocked you at 100 requests a minute. In production, hundreds of kirana stores in one city can reach CloudFront through the same mobile carrier's NAT address, and the KiranaLoop app retries failed calls. What would you change in kl-rate-per-ip before going live (limit, evaluation window, aggregation key, a scope-down statement, the action), and how would you choose the numbers from data rather than guess?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
