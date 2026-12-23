# Core research: verified facts for the AWS course (checked 23 December 2026)

This file records what the research task verified for A12 items 1–7 and 13 of `research/BUILD-PROMPT.md`, plus the A7 toolchain versions. The data itself is in `src/content/02-facts.js` (prices, versions, values and sources); small extracts are in `research/data/`. Job market and interview research is in `research/JOB-MARKET.md`. A12 items 8–12 and 14 (observability, security services, Regions, Well-Architected, S3 limits, re:Invent launches) belong to the module writers and are not covered here.

All pages were read on 23 December 2026. "n.d." means the page shows no date. "Page data" means the JSON file that an aws.amazon.com pricing page loads to draw its price tables (from `b0.p.awsstatic.com`), which is what a reader of the human page sees for Asia Pacific (Mumbai).

## Corrections to the brief

| Brief (section) | What I found | Source |
|---|---|---|
| A3: optional domain "about USD 15 a year" | A `.com` through Route 53 Domains costs **USD 16.00 a year** (registration and renewal), and promotional credits, which is what Free plan credits are, **cannot pay for domain registration**: it is a real card charge. | Route 53 pricing page; Route 53 TLD price list (PDF) |
| A12 item 1: "credits must be used within 12 months of account creation" | The AWS Free Tier Terms and one FAQ answer say 12 months, but two other Free Tier FAQ answers (written for the new AWS experience) say **6 months**. On the Free plan this rarely matters because the plan itself ends after 6 months. The facts file records 12 (the Terms) with a note. | Free Tier Terms; Free Tier FAQs |
| Task wording: "AISPL (Amazon Internet Services Private Limited)" | The Indian seller is now **Amazon Web Services India Private Limited (AWS India)**, "formerly known as Amazon Internet Services Private Limited". | AWS India FAQs |
| A12 item 7: Free plan eligible instance types | The list is longer than the usual t3/t4g/c7i-flex/m7i-flex set: **t3.micro, t3.small, t4g.micro, t4g.small, t8i.micro, t8i.small, t9g.micro, t9g.small, c7i-flex.large, m7i-flex.large**. They have no free hours: their usage is paid from the credits. | Free Tier usage for Amazon EC2 |
| Part 1 note on the regional NAT gateway | A regional NAT gateway is billed **per hour for each Availability Zone it is configured in** (three AZs for one hour = three NAT gateway-hours), at the zonal hourly rate, plus the same per-GB processing charge. Note fixed in `vpc.nat.regional.hour`. | Amazon VPC pricing |
| A12 item 2: the new sign-up "offers spend limits" | True only on the **Paid plan**: a monthly pre-tax limit per project from USD 20, alerts at 50%, 75% and 90%, and the project pauses at the limit. | Free Tier FAQs; Compare sign-up options |
| A7: "use AWS Emulator for … CDK synth-and-deploy rehearsals" | In release 1.0.1371, only **37.7%** of CloudFormation test units pass (5.3% of wire-protocol units). S3, DynamoDB, SQS, SNS and Lambda score 85–95%. Deploy rehearsals against the emulator will often fail; label them. | aws-emulator release v1.0.1371, `scores.json.gz` |
| A7 versions: AWS Emulator | Latest release is **1.0.1371** (23 Dec 2026); the build sandbox has 1.0.1367. | aws-emulator releases |
| A7/M8.6: Lambda Web Functions | Web Functions offer only **nodejs24.x, nodejs26.x and a python3.15 preview: no Java runtime**. Java examples must use Event Functions. | Lambda Web Function runtimes |
| A12 item 4 (new detail) | `java17` now exists as two identifiers: `java17` on Amazon Linux 2 (deprecated 30 Jun 2027) and `java17.al2023` (30 Jun 2029). | Lambda Event Function runtimes |
| A7 account path (new detail) | An account made with Sign up for AWS (new) can activate advanced features only **after upgrading to the Paid plan**, and can never return to the Free plan. This strengthens the brief's advice to use the advanced sign-up. The advanced sign-up **requires a payment method**; the new one usually does not. | Activate advanced AWS features; Sign up for AWS (advanced); Free Tier FAQs |
| A12 item 1 (new detail) | The extra USD 100 is earned through activities in the Explore AWS widget, within 6 months of opening the account; joining an AWS Organization or setting up a Control Tower landing zone **ends the activities**. | Free Tier FAQs |
| A12 item 3 (new detail) | SAA-C03 exam guide version 1.1 (29 Oct 2026) removed Amazon Elastic Transcoder from the in-scope services. | SAA-C03 exam guide revisions |

Confirmed as written in the brief: USD 100 at sign-up plus up to USD 100 earned; the six-month Free plan; 90-day retention; Savings Plans and Reserved Instances blocked; automatic upgrade on joining AWS Organizations or setting up Control Tower; the new sign-up's missing Region choice, opt-in Regions, IAM Access Analyzer and Savings Plans, and its lack of a root user; SAA-C03 still current with no SAA-C04 announced, 65 questions (50 scored, 15 unscored), 130 minutes, 100–1,000 scale, 720 to pass, domain weights 30/26/24/20, USD 150, three-year validity, Pearson VUE test centre or online proctoring, the 50% voucher, Italian retired after 31 Dec 2026; CLF-C02 current; `java25`, `java21`, `nodejs26.x` and `python3.15`; the Event Functions and Web Functions naming; SnapStart for Java 25; `aws login` from CLI 2.32.0; CLI 2.44.x; `aws-cdk-lib` 2.279.0; CDK CLI 2.1152.0; Maven 3.10.x with Maven 4 still a release candidate; LocalStack needing an account and auth token.

## 1. Prices (A12 item 7)

**Method.** Prices are on-demand USD for ap-south-1 from the AWS Price List Bulk API (`https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/{OfferCode}/current/ap-south-1/index.json`; global items from the `aws-other` file). The orchestrator's part 1 was kept; I checked a sample of it against the page data, added every missing contract id in part 2, and fixed the regional NAT note. All 114 contract price ids are present (125 with extras). **No id is unverified.** One price, `route53.domain.com.year`, comes from the per-TLD price list that the Route 53 pricing page links to, because domain fees are not in the Price List API.

### Prices added in part 2

| Id | USD | Unit | Where it came from |
|---|---|---|---|
| `vpc.reachability.analysis` | 0.10 | per analysis | AmazonVPC, usage type Analysis-Runs; VPC pricing page |
| `vpc.flowlogs.cwl.gb` | 0.67 | per GB ingested (first 10 TB per month) | AmazonCloudWatch, VendedLog-Bytes; CloudWatch page data "Vended Logs First 10TB" = 0.67. Tiers 0.335, 0.134, 0.067; Infrequent Access 0.335 |
| `cloudfront.india.https.10k` | 0.012 | per 10,000 requests | AmazonCloudFront (aws-other), IN-Requests-Tier2-HTTPS = 0.0000012 per request |
| `route53.domain.com.year` | 16.00 | per year | Route 53 TLD price list PDF: registration and renewal 16.00, transfer 16.00, change of ownership 0.00 |
| `shield.advanced.month` | 3,000 | per month | AWSShield (aws-other), Shield-Monthly-Fee; 1-year commitment (Shield pricing page) |
| `lambda.provisioned.gbsecond.x86` | 0.0000044985 | per GB-second | AWSLambda, Lambda-Provisioned-Concurrency; Lambda page data matches |
| `lambda.provisioned.duration.gbsecond.x86` (extra) | 0.0000104966 | per GB-second | AWSLambda, Lambda-Provisioned-GB-Second |
| `s3.deep-archive.gbmonth` | 0.002 | per GB-month | Separate offer **AmazonS3GlacierDeepArchive**, TimedStorage-GDA-ByteHrs (this is why it was missing from the AmazonS3 file); S3 page data `s3glacierdeeparchive.json` "Glacier Deep Archive GB Mo" = 0.002 |
| `rds.pg.t4g.micro.hour` | 0.021 | per hour | AmazonRDS, InstanceUsage:db.t4g.micro, PostgreSQL, Single-AZ; page data matches |
| `rds.pg.t4g.micro.multiaz.hour` | 0.042 | per hour | AmazonRDS, Multi-AZUsage:db.t4g.micro; page data matches |
| `rds.gp3.gbmonth` | 0.131 | per GB-month | AmazonRDS, RDS:GP3-Storage (PostgreSQL); Multi-AZ 0.262 |
| `rds.extended.vcpu.hour` | 0.114 | per vCPU-hour (years 1–2) | AmazonRDS, ExtendedSupport:Yr1-Yr2:PostgreSQL11/12/13; year 3 is 0.228 |
| `aurora.serverless.acu.hour` | 0.18 | per ACU-hour | AmazonRDS, Aurora:ServerlessV2Usage; I/O-Optimized 0.24 |
| `aurora.storage.gbmonth` | 0.11 | per GB-month | AmazonRDS, Aurora:StorageUsage; I/O-Optimized 0.248 |
| `aurora.io.million` | 0.22 | per million requests | AmazonRDS, Aurora:StorageIOUsage = 0.00000022 per I/O |
| `elasticache.serverless.valkey.gbhour` | 0.054 | per GB-hour | AmazonElastiCache, CachedData:Valkey; minimum 100 MB per cache (pricing page) |
| `elasticache.t4g.micro.valkey.hour` (extra) | 0.016 | per node-hour | ElastiCache page data, cache.t4g.micro Valkey |
| `cloudwatch.dashboard.month` | 3.00 | per dashboard per month (global) | AmazonCloudWatch (aws-other), DashboardsUsageHour; first 3 custom dashboards free |

**Regional NAT gateway (launched 19 Nov 2025).** The Price List has `RegionalNatGateway-Hours` and `RegionalNatGateway-Bytes` at 0.056 each in Mumbai, the same as a zonal gateway. The VPC pricing page explains the hours: you pay for each hour the gateway is configured in each Availability Zone, so a gateway spanning three AZs costs three NAT gateway-hours per hour; when the gateway stops serving an AZ, billing for that AZ stops. Partial hours count as full hours, data processing is charged per GB whatever the source or destination, and normal data transfer charges apply on top. For a lab, a regional gateway across three AZs costs about three times a single zonal gateway per hour: 3 AZs × 0.056 × 730 hours is USD 122.64 a month before data processing (in course text, write `{{cost:vpc.nat.regional.hour * 3 * 730}}`).

**Provisioned concurrency's two charges** (in the `lambda.provisioned.gbsecond.x86` note): a concurrency charge for memory × configured concurrency × time enabled, paid even with no traffic, plus a lower duration price (and the normal request price) for invocations that run on those environments; invocations beyond the configured concurrency pay standard duration.

### Sample check of part 1 against the pricing pages

| Prices checked | Part 1 value | Page data (published) | Result |
|---|---|---|---|
| EC2 t4g.micro, t4g.small, t3.micro, t3.small, c7i-flex.large, m7i-flex.large, m7i.large, c7i.large, m7g.large, m8g.large, c8g.large, m9g.large, c9g.large (Linux) | 0.0056 … 0.10266 | EC2 page data for Mumbai/Linux (22 Dec 2026) | All 13 match |
| NAT gateway (zonal) hour and GB | 0.056, 0.056 | `ec2/natgateway.json` (Mumbai) | Match |
| ALB hour, ALB LCU, NLB hour, NLB LCU | 0.0239, 0.008, 0.0239, 0.006 | `elb/elb.json` (10 Dec 2026) | Match |
| Lambda duration x86 and Arm | 0.0000166667, 0.0000133334 | `lambda/lambda.json` (10 Dec 2026) | Match |
| DynamoDB WRU, RRU, storage, PITR | 0.71, 0.1425, 0.285, 0.228 per unit stated | `dynamodb/dynamodb.json` (10 Dec 2026) | Match |
| S3 Standard, Intelligent-Tiering frequent tier and monitoring, Glacier Instant Retrieval, Glacier Flexible Retrieval | 0.025, 0.025, 0.0025 per 1,000, 0.005, 0.0045 | `s3/s3.json` (14 Dec 2026) | Match |
| ElastiCache cache.t4g.micro (Redis OSS), Serverless Valkey ECPU | 0.02, 0.0015 per million | `elasticache/elasticache.json` (10 Dec 2026) | Match |
| CloudWatch Logs Insights, standard alarm | 0.0067, 0.10 | `cloudwatch/cloudwatch.json` | Match |
| Public IPv4, data transfer out (first 10 TB), Kinesis on-demand data written, Cognito Essentials MAU | 0.005, 0.1093, 0.1023, 0.015 | Offer files re-queried | Match |

### Price sources

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| AWS Price List Bulk API (offer index and ap-south-1 / aws-other offer files) | https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/index.json | Offer files published 10–22 Dec 2026 (AmazonRDS 18 Dec) | 2026-12-23 | Every price in part 2; found Deep Archive in the separate AmazonS3GlacierDeepArchive offer |
| Pricing page data files | https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/ | 10–22 Dec 2026 | 2026-12-23 | The sample check above |
| Amazon VPC pricing | https://aws.amazon.com/vpc/pricing/ | n.d. | 2026-12-23 | Corrected the regional NAT note (per AZ-hour); Reachability Analyzer per analysis |
| AWS NAT Gateway now supports regional availability (What's New) | https://aws.amazon.com/about-aws/whats-new/2025/11/aws-nat-gateway-regional-availability/ | 19 Nov 2025 | 2026-12-23 | Regional mode expands and contracts across AZs; no public subnet needed |
| Amazon S3 pricing | https://aws.amazon.com/s3/pricing/ | n.d. (page data 14 Dec 2026) | 2026-12-23 | Deep Archive 0.002 for Mumbai, 180-day minimum, 40 KB metadata per object |
| Amazon CloudWatch pricing | https://aws.amazon.com/cloudwatch/pricing/ | n.d. | 2026-12-23 | Vended log tiers apply to VPC Flow Logs; 3 free dashboards |
| Amazon Route 53 pricing | https://aws.amazon.com/route53/pricing/ | n.d. | 2026-12-23 | Domain prices vary by TLD; promotional credits cannot be used for domains |
| Amazon Route 53 Pricing for Domain Registration (PDF) | https://d32ze2gidvkk54.cloudfront.net/Amazon_Route_53_Domain_Registration_Pricing_20140731.pdf?v=7KR9MP | n.d. | 2026-12-23 | Corrected A3: `.com` is 16.00 a year |
| AWS Shield pricing | https://aws.amazon.com/shield/pricing/ | n.d. | 2026-12-23 | 1-year commitment; Shield Standard at no extra cost |
| AWS Lambda pricing | https://aws.amazon.com/lambda/pricing/ | n.d. | 2026-12-23 | How provisioned concurrency is charged |
| Amazon RDS for PostgreSQL pricing | https://aws.amazon.com/rds/postgresql/pricing/ | n.d. | 2026-12-23 | t4g.micro, gp3 and Extended Support (up to three years after end of standard support) |
| Amazon Aurora pricing | https://aws.amazon.com/rds/aurora/pricing/ | n.d. | 2026-12-23 | ACUs billed per second, about 2 GiB each, 0 ACU start, 0.5 ACU steps |
| Amazon ElastiCache pricing | https://aws.amazon.com/elasticache/pricing/ | n.d. | 2026-12-23 | Valkey serverless 33% cheaper with a 100 MB minimum (1 GB for Redis OSS and Memcached) |
| Free Tier usage for Amazon EC2 | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html | n.d. | 2026-12-23 | Eligible instance types (corrected list) and EBS types |

## 2. Free plan and credits (A12 item 1)

**Findings.**

- New accounts get USD 100 in credits at sign-up on either plan and can earn up to USD 100 more (USD 200 in total) by finishing the activities in the Explore AWS widget on Console Home, each by its completion date and all within 6 months of opening the account. Joining an AWS Organization or setting up a Control Tower landing zone ends the activities.
- The Free plan ends after 6 months or when the credits are used up, whichever comes first, and cannot be extended. Then AWS suspends (closes) the account; the content is kept for 90 days, during which upgrading to the Paid plan restores access; after that the account and its content are deleted.
- Credit expiry: the Free Tier Terms say twelve months from account opening, and so does the FAQ answer about upgrading; the general FAQ answer and the "advanced features" answer say 6 months. Recorded as 12 with a note; the learner should read the date on the Credits page.
- Blocked on the Free plan: services and features that could use up the credits at once or involve hardware, named as Savings Plans, Reserved Instances and certain AWS Marketplace offers. Free plan accounts also cannot use other promotional credits (for example AWS Activate). The GuardDuty and Inspector trials are listed under the Paid plan (from the brief's sources; A12 item 9 belongs to M13).
- Automatic move to the Paid plan: joining AWS Organizations, setting up an AWS Control Tower landing zone, joining the AWS Partner Network, a Professional Services contract, an Enterprise Agreement, buying an AWS Skill Builder Team subscription, or designating the account as HIPAA or SEC compliant. A Paid plan cannot be downgraded.
- Upgrade steps: sign in, choose **Upgrade plan**, review, choose **Upgrade account** (Billing guide); in the new experience, Settings Portal, **Billing**, **Upgrade** (FAQ).
- Credit balance: the Cost and Usage widget on Console Home, email alerts, or the Free Tier API `GetAccountPlanState` (`aws freetier get-account-plan-state`, present in CLI 2.44.7), which returns `accountPlanType` (FREE or PAID), `accountPlanStatus` (NOT_STARTED, ACTIVE or EXPIRED), `accountPlanExpirationDate` and `accountPlanRemainingCredits`.
- EC2 on the Free plan: only the eligible types above can be launched, and they are paid from credits at On-Demand rates.

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| Choosing a plan (AWS Billing User Guide) | https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html | n.d. | 2026-12-23 | Credits, six months, 90 days, blocked items, all upgrade triggers, upgrade steps |
| AWS Free Tier FAQs | https://aws.amazon.com/free/free-tier-faqs/ | n.d. | 2026-12-23 | Earning rules and 6-month window, payment method usually not needed, Paid plan spend limits, no downgrade; conflicting 6-month expiry answers |
| AWS Free Tier Terms | https://aws.amazon.com/free/terms/ | n.d. | 2026-12-23 | Credits expire twelve months after the account is opened; Free plan period; closure after 90 days |
| GetAccountPlanState (API Reference) | https://docs.aws.amazon.com/aws-cost-management/latest/APIReference/API_freetier_GetAccountPlanState.html | n.d. | 2026-12-23 | Response fields and values |
| Free Tier usage for Amazon EC2 | https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html | n.d. | 2026-12-23 | Eligible instance types; usage limit expressed as the credits |

## 3. Sign-up paths (A12 item 2)

| Feature | Sign up for AWS (new) | Sign up for AWS (advanced) |
|---|---|---|
| Region | Assigned from the contact-address country and fixed (India: ap-south-1); seven possible Regions | Any Region |
| Opt-in Regions (for example ap-south-2) | No | Yes |
| IAM Access Analyzer, sign-in access policies | No | Yes |
| Savings Plans, AWS Marketplace | No | Yes |
| Spend limits | Yes, Paid plan only (from USD 20 per project per month) | No (use AWS Budgets) |
| Root user | None: your AWS Builder ID owns the project accounts; IAM users and roles are for programmatic access only | Yes |
| Organization | Created automatically; AWS manages its SCPs and RCPs; a project cannot move to another organization | You decide |
| IAM Identity Center, Cost Optimization Hub | Turned on automatically | You set them up |
| Start from the CLI | Yes, `aws signup` (CLI 2.41.0 or later) | No |
| Payment method at sign-up | Usually not required; may hold USD 1 for 3–5 days | Required |
| Later change | Activate advanced features after upgrading to the Paid plan; no way back to the Free plan | Not applicable |

**Console steps, advanced (the course's path).** Open the Sign up for AWS page; enter the root user email address and an account name and choose **Verify email address**; enter the code and choose **Verify**; set the root user password and choose **Continue**; **choose your account plan** (Free); enter contact information and accept the AWS Customer Agreement; enter billing information (a valid payment method is required); confirm your identity with a code by SMS or voice call; choose a Support plan (Basic); choose **Complete sign up** and wait for the activation email (minutes, sometimes up to 24 hours). With an Indian address the flow also asks for Business or Personal, the card CVV (AWS India charges and refunds 2 INR), an optional PAN, and CERT-In customer verification (purpose, ownership type, an accepted identity document, consent).

**Console steps, new.** Open the Sign up for AWS page; choose Google, Apple, GitHub or Amazon (or email); enter your name; verify the email code; set a password; enter contact details; AWS creates your first project in the Region assigned to your country. AWS Settings (**Manage projects**) is where you invite team members, create projects and change billing.

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| Compare sign-up options | https://docs.aws.amazon.com/accounts/latest/reference/sign-up-for-aws.html | n.d. | 2026-12-23 | The feature table above, managed SCPs and RCPs, no root user |
| Sign up for AWS (new) | https://docs.aws.amazon.com/accounts/latest/reference/sign-in-new.html | n.d. | 2026-12-23 | Steps, social logins, USD 1 hold, `aws signup` |
| Sign up for AWS (advanced) | https://docs.aws.amazon.com/accounts/latest/reference/getting-started.html | n.d. | 2026-12-23 | Steps including the plan choice; payment method required; CLI 2.32.0 for `aws login` |
| AWS Regions for your projects | https://docs.aws.amazon.com/accounts/latest/reference/project-regions.html | n.d. | 2026-12-23 | India is assigned Asia Pacific (Mumbai) |
| Activate advanced AWS features | https://docs.aws.amazon.com/accounts/latest/reference/activate-advanced-features.html | n.d. | 2026-12-23 | Paid plan required before activation; root email and password are set at activation |

## 4. AWS India (formerly AISPL)

- With an Indian contact and billing address, the agreement is with **Amazon Web Services India Private Limited (AWS India)**, formerly Amazon Internet Services Private Limited. Both sign-up paths support it.
- Invoices are in Indian rupees; GST is 18% (IGST outside Delhi, CGST 9% plus SGST 9% in Delhi, none in a Special Economic Zone).
- CERT-In rules require identity verification with an accepted document before AWS services can be used; the card is checked with a refunded 2 INR charge; a PAN can be added for tax invoices.
- Payment: Visa, Mastercard, American Express and RuPay cards, net banking and UPI; automatic payments (e-mandates) on eligible cards or UPI for charges up to INR 15,000.
- Free plan and credits: no page I read makes an exception for AWS India, and the sign-up flows are the same, so the course treats them as available. No page explains how USD credits appear on an INR invoice; the course should say so plainly rather than guess.

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| AWS India FAQs | https://aws.amazon.com/legal/awsin/ | n.d. | 2026-12-23 | Corrected the seller name (formerly AISPL) |
| Manage accounts in India | https://docs.aws.amazon.com/accounts/latest/reference/managing-accounts-india.html | n.d. | 2026-12-23 | INR invoices, steps, CERT-In verification, PAN, 2 INR check |
| Manage accounts in India in AWS Settings | https://docs.aws.amazon.com/accounts/latest/reference/manage-accounts-india-in-aws-settings.html | n.d. | 2026-12-23 | AWS India with Sign up for AWS (new) |
| AWS tax help: India | https://aws.amazon.com/tax-help/india/ | n.d. | 2026-12-23 | GST rates |
| Managing your payments in India | https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/edit-aispl-payment-method.html | n.d. | 2026-12-23 | Payment methods and the INR 15,000 e-mandate limit |

## 5. SAA-C03 and CLF-C02 (A12 item 3)

SAA-C03 is current: the AWS Certification page of upcoming exam updates lists only the SysOps Administrator to CloudOps Engineer change, with nothing about SAA. 65 questions (50 scored, 15 unscored and unmarked), multiple choice or multiple response, 130 minutes, scaled score 100–1,000, 720 to pass, USD 150 plus tax, valid 3 years, 50% off the next exam, Pearson VUE test centre or online proctoring (Pearson calls it OnVUE). Languages: English, French (France), Italian, Japanese, Korean, Portuguese (Brazil), Spanish (Latin America), Spanish (Spain), Simplified Chinese and Traditional Chinese; the Italian version is retired after 31 December 2026. CLF-C02 is the current Cloud Practitioner exam; its Italian and German versions retire on the same date.

Domains and the 14 task statements (exam guide version 1.1, 29 Oct 2026; stored as `values.saaTasks`):

| Domain (weight) | Task statements |
|---|---|
| 1 Design Secure Architectures (30%) | 1.1 Design secure access to AWS resources; 1.2 Design secure workloads and applications; 1.3 Determine appropriate data security controls |
| 2 Design Resilient Architectures (26%) | 2.1 Design scalable and loosely coupled architectures; 2.2 Design highly available and/or fault-tolerant architectures |
| 3 Design High-Performing Architectures (24%) | 3.1 Determine high-performing and/or scalable storage solutions; 3.2 Design high-performing and elastic compute solutions; 3.3 Determine high-performing database solutions; 3.4 Determine high-performing and/or scalable network architectures; 3.5 Determine high-performing data ingestion and transformation solutions |
| 4 Design Cost-Optimized Architectures (20%) | 4.1 Design cost-optimized storage solutions; 4.2 Design cost-optimized compute solutions; 4.3 Design cost-optimized database solutions; 4.4 Design cost-optimized network architectures |

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| SAA-C03 exam guide | https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html | Version 1.1, 29 Oct 2026 | 2026-12-23 | Scored/unscored split, scale, pass mark, weights; the four domain pages gave the 14 task titles |
| SAA-C03 exam guide revisions | https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/saa-03-revisions.html | 28 Aug 2026 (1.0), 29 Oct 2026 (1.1) | 2026-12-23 | Elastic Transcoder removed from in-scope services |
| AWS Certified Solutions Architect – Associate | https://aws.amazon.com/certification/certified-solutions-architect-associate/ | n.d. | 2026-12-23 | Duration, format, price, delivery, languages, Italian retirement, validity, discount |
| AWS Certification upcoming exam updates | https://aws.amazon.com/certification/coming-soon/ | n.d. | 2026-12-23 | No SAA-C04 or SAA-C03 retirement notice |
| AWS Certified Cloud Practitioner (CLF-C02) exam guide | https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html | n.d. | 2026-12-23 | CLF-C02 current |
| AWS Certified Cloud Practitioner | https://aws.amazon.com/certification/certified-cloud-practitioner/ | n.d. | 2026-12-23 | Italian and German versions retire after 31 Dec 2026 |
| AWS Certification policies: before testing | https://aws.amazon.com/certification/policies/before-testing/ | n.d. | 2026-12-23 | Online proctoring through Pearson for all exams |
| Pearson VUE: AWS OnVUE online testing (search snippet) | https://www.pearsonvue.com/us/en/aws/onvue.html | n.d. | 2026-12-23 | The OnVUE name |

## 6. Lambda runtimes and naming (A12 item 4)

The runtimes page is now titled "Lambda Event Function runtimes" and says Event Functions were previously known as Lambda functions. Web Functions (launched 12 Oct 2026, per the brief's sources) run code as an HTTP server and have their own runtime list without Java. SnapStart supports Java 11 and later (so `java25`), Python 3.12 and later and .NET 8 and later; not Node.js.

| Identifier | OS | Deprecation | Block create | Block update |
|---|---|---|---|---|
| `java25` | Amazon Linux 2023 | 30 Jun 2029 | 31 Jul 2029 | 31 Aug 2029 |
| `java21` | Amazon Linux 2023 | 30 Jun 2029 | 31 Jul 2029 | 31 Aug 2029 |
| `java17.al2023` | Amazon Linux 2023 | 30 Jun 2029 | 31 Jul 2029 | 31 Aug 2029 |
| `java17` | Amazon Linux 2 | 30 Jun 2027 | 29 Jul 2027 | 31 Aug 2027 |
| `python3.15`, `python3.14`, `python3.13` | Amazon Linux 2023 | 30 Jun 2029 | 31 Jul 2029 | 31 Aug 2029 |
| `python3.12` | Amazon Linux 2023 | 31 Oct 2028 | 30 Nov 2028 | 10 Jan 2029 |
| `nodejs26.x` | Amazon Linux 2023 | 30 Apr 2029 | 1 Jun 2029 | 1 Jul 2029 |
| `nodejs24.x` | Amazon Linux 2023 | 30 Apr 2028 | 1 Jun 2028 | 1 Jul 2028 |
| `nodejs22.x` | Amazon Linux 2023 | 30 May 2027 | 29 Jul 2027 | 31 Aug 2027 |

Web Function runtimes: `nodejs24.x` and `nodejs26.x` (supported), `python3.15` (preview).

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| Lambda Event Function runtimes | https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html | n.d. | 2026-12-23 | Identifiers and dates above; the Event Functions name |
| Lambda Web Function runtimes | https://docs.aws.amazon.com/lambda/latest/dg/web-functions-runtimes.html | n.d. | 2026-12-23 | No Java for Web Functions; python3.15 preview there |
| Improving startup performance with Lambda SnapStart | https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html | n.d. | 2026-12-23 | Supported runtimes |

## 7. AWS Emulator and LocalStack (A12 item 5)

Release **v1.0.1371** (23 Dec 2026) ships `scores.json.gz`: 69,723 test units (20,061 wire-protocol units and 49,662 behavioural checks) over 380 service models, scored on 23 Dec 2026, 82.8% passing overall. The file has no per-service score, so I computed passing units ÷ (passing + failing) for every unit that touches the service; the summary is in `research/data/emulator-fidelity-v1.0.1371.json`.

| Service | Units | Passing | Wire units passing | Behavioural passing |
|---|---|---|---|---|
| S3 | 4,583 | 86.3% | 74.8% (809 units, 52 operations) | 88.8% |
| DynamoDB | 3,886 | 94.5% | 89.5% (40 operations) | 96.4% |
| SQS | 2,343 | 90.3% | 66.3% (98 units) | 91.3% |
| SNS | 949 | 94.2% | 94.9% | 94.1% |
| Lambda | 4,647 | 84.7% | 91.8% (62 operations) | 84.1% |
| CloudFormation | 5,972 | 37.7% | 5.3% (2,339 units, 61 operations) | 58.7% |

The emulator uses one account (000000000000), returns HTTP 501 for operations it does not implement, and does not evaluate IAM or resource-based policies the way AWS does, so a request AWS would deny can succeed (AWS News Blog). LocalStack's free Hobby plan is for non-commercial use, needs a LocalStack account, and an auth token is mandatory to start the container.

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| aws/aws-emulator release v1.0.1371 | https://github.com/aws/aws-emulator/releases/tag/v1.0.1371 | 23 Dec 2026 | 2026-12-23 | Latest release; fidelity data |
| aws/aws-emulator README | https://github.com/aws/aws-emulator | n.d. | 2026-12-23 | Scores published per release; CC0-1.0 licence |
| Test your applications against AWS locally with AWS Emulator | https://aws.amazon.com/blogs/aws/test-your-applications-against-aws-locally-with-aws-emulator/ | 11 Nov 2026 | 2026-12-23 | Single account, HTTP 501, no IAM policy evaluation |
| LocalStack pricing | https://www.localstack.cloud/pricing | n.d. | 2026-12-23 | Free Hobby plan for non-commercial use |
| LocalStack docs: Auth Token | https://docs.localstack.cloud/getting-started/auth-token/ | n.d. | 2026-12-23 | Auth token mandatory |

## 8. CDK, cdk-nag, CLI and the toolchain (A12 items 6 and 13, A7)

| Tool | Version (date) | Source |
|---|---|---|
| AWS CLI v2 | 2.44.7 (22 Dec 2026); a `2.45.0-credsd-preview` tag is a preview | https://github.com/aws/aws-cli/tags |
| `aws login` minimum | 2.32.0 (`aws signup`: 2.41.0) | https://docs.aws.amazon.com/signin/latest/userguide/command-line-sign-in.html |
| aws-cdk-lib | 2.279.0 (11 Dec 2026), same on npm and Maven Central | https://github.com/aws/aws-cdk/releases |
| CDK CLI (`aws-cdk`) | 2.1152.0 (22 Dec 2026) | https://github.com/aws/aws-cdk-cli/releases |
| cdk-nag (Java `io.github.cdklabs:cdknag`) | 3.1.0 (20 Nov 2026); needs aws-cdk-lib 2.277.0 or later | https://repo1.maven.org/maven2/io/github/cdklabs/cdknag/maven-metadata.xml |
| AWS SDK for Java 2.x BOM | 2.61.6 (22 Dec 2026) | https://repo1.maven.org/maven2/software/amazon/awssdk/bom/maven-metadata.xml |
| JDK | Java 25 LTS; Amazon Corretto 25.0.5.1.2 (17 Nov 2026) | https://github.com/corretto/corretto-25/releases |
| Maven | 3.10.3 (10 Dec 2026); Maven 4 at 4.0.0-rc-7 (24 Sep 2026) | https://github.com/apache/maven/releases |
| Node.js | 26 LTS "Lithium", 26.15.1 (17 Dec 2026); Active LTS since 28 Oct 2026; 24 in maintenance until 30 Apr 2028; 22 ends 30 Apr 2027 | https://github.com/nodejs/Release |
| Python | 3.15.3 (8 Dec 2026); 3.12 or newer is fine | https://www.python.org/downloads/ |
| Docker Engine | 29.10.2 (10 Dec 2026) | https://github.com/moby/moby/releases |
| AWS Emulator | 1.0.1371 (23 Dec 2026) | https://github.com/aws/aws-emulator/releases |
| Playwright | 1.66.1 (18 Dec 2026) | https://github.com/microsoft/playwright/releases |

**cdk-nag v3 (12 Jun 2026) changed the API.** Rule packs are now CDK policy validation plugins (`IPolicyValidationPlugin`) instead of aspects. In Java: `Validations.of(app).addPlugins(new AwsSolutionsChecks(app));` replaces `Aspects.of(app).add(new AwsSolutionsChecks());`, and `Validations.of(construct).acknowledge(...)` replaces `NagSuppressions`; a finding id such as `AwsSolutions-IAM5[Action::s3:*]` replaces `appliesTo`. I checked with `javap` that cdknag 3.1.0 has the `AwsSolutionsChecks(IConstruct)` constructor and that aws-cdk-lib 2.279.0 has `Validations.of(...).addPlugins(...)` and `acknowledge(...)`. The shared template `labs/tools/cdk-java-template/pom.xml` already pins cdknag 3.1.0.

| Source | URL | Date shown | Checked on | What it confirmed or corrected |
|---|---|---|---|---|
| cdk-nag v3.0.0 release notes | https://github.com/cdklabs/cdk-nag/releases/tag/v3.0.0 | 12 Jun 2026 | 2026-12-23 | Engine moved to IPolicyValidationPlugin |
| cdk-nag README (Usage, Migrating from v2) | https://github.com/cdklabs/cdk-nag | n.d. | 2026-12-23 | `Validations.of(app).addPlugins(...)`, `acknowledge(...)`, removed APIs |
| Maven Central metadata for cdknag, aws-cdk-lib and the SDK BOM | https://repo1.maven.org/maven2/ | 20 Nov and 22 Dec 2026 | 2026-12-23 | Latest Java artifact versions |

## 9. Notes for the orchestrator

- `COURSE.setFacts` merges `values` only one level deep. A module writer's `03-facts-mNN.js` that sets `values.freePlan`, `values.saa` or another group from this file replaces the whole group. Writers should add new top-level keys instead.
- The validator's placeholder check also matches the official title of the AWS Certification page about future exams, so the facts file cites that page as "upcoming exam updates".
- Facts that are amounts in USD (`values.freePlan.creditsAtSignup`, `creditsEarnMax`, `creditsTotalMax`, `values.saa.priceUsd`) are plain numbers with `unit: 'USD'`; write "USD {{fact:values.saa.priceUsd}}".
- Domain registration cannot be paid with credits; whether a Free plan account can register a domain at all is not stated on any page I read. Treat the DNS lab's domain as an optional paid step.
- Because CloudFormation fidelity in the emulator is low, `cdk deploy` rehearsals against it should be labelled illustrative unless the runner captured a real success.
