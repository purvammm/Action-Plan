# Lab 1: Day-zero baseline

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 1 · Cloud foundations and safe account setup  
**Time:** about 60 minutes  
**Portfolio project:** —

## Goal

Make the new AWS account safe before you build anything in it. You rehearse every command against AWS Emulator on your laptop first, then create the account and add the guardrails the rest of the course relies on: a protected root user, an IAM user for daily work that signs the CLI in with `aws login` (no access keys), two budgets and an anomaly monitor that email you, one multi-Region CloudTrail trail, and the sweep script that every later lab ends with.

## Done when

`aws sts get-caller-identity --profile kl-dev` returns the IAM user purvam through `aws login` (short-lived credentials, no access keys); the test alert email sent through the budgets' topic arrives in your inbox; and `labs/tools/sweep.sh` reports nothing billable.

## How this lab was tested

Tested on 23 December 2026 in the build sandbox, which has no AWS account. Against AWS Emulator 1.0.1367: the CLI checks, `solution/setup-guardrails.sh` (run twice to confirm it is idempotent), `verify.sh`, `cleanup.sh` and `labs/tools/sweep.sh` (also with deliberately left-over resources, to see it fail); the outputs on this page are from those runs. All scripts pass `bash -n`. Not run: sign-up, root MFA, the IAM user, `aws login`, real emails and cost allocation tags, because they need a real account and a browser; those steps are marked illustrative.

## Setup

You need WSL 2 with Ubuntu, AWS CLI 2.32.0 or later (for `aws login`; the build used 2.44.7), `jq`, a phone or security key for MFA, and an email address you read. Clone or download the course labs so that `labs/m01-baseline` and `labs/tools` are on your disk, and work from `labs/m01-baseline`.

> **This lab is free:** Budgets without actions, Cost Anomaly Detection, SNS email notifications (within the monthly free allowance) and the first copy of CloudTrail management events cost nothing. The trail's S3 bucket holds a few megabytes of logs. Nothing here is billed by the hour.

## Steps

### 1. Check your tools in WSL 2

Open Ubuntu in Windows Terminal and check the versions. `aws login` needs CLI 2.32.0 or later; update with the official installer if yours is older.

```bash
aws --version
jq --version
```

Output (real, ran 2026-12-26 locally):

```text
aws-cli/2.44.7 Python/3.14.10 Linux/6.1.193-244.421.amzn2023.x86_64 exe/x86_64.amzn.2023
jq-1.8.1
```

**Expected:** An `aws-cli/2.x` line (2.32.0 or later) and a `jq-1.x` line.

### 2. Install AWS Emulator

AWS Emulator answers AWS API calls on your laptop, so you can rehearse without an account and without cost. Install the Debian package (use `arm64` instead of `amd64` on an Arm laptop), then start it in its own terminal. It serves HTTPS on 127.0.0.1:9297 and keeps everything in memory: Ctrl+C stops it and deletes what you created.

```bash
curl -fsSLo aws-emulator.deb https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/latest/aws-emulator_amd64.deb
sudo apt-get install -y ./aws-emulator.deb
aws-emulator -v
aws-emulator            # leave this terminal open
```

*Illustrative (not run): Installs software on your machine; the build sandbox installed the same release from its package archive instead.*

**Expected:** A version line, then a startup log line that contains `"endpoint_url":"https://127.0.0.1:9297"`.

### 3. Point a second terminal at the emulator

In a new terminal, source the helper. It sets the variables from the AWS Emulator User Guide (endpoint, the emulator's own credentials, config and certificate) and unsets any real credentials. Then ask STS who you are: account 000000000000 means you reached the emulator, not AWS.

```bash
source ../tools/emulator-env.sh
aws sts get-caller-identity
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ source ../tools/emulator-env.sh
This shell now talks to AWS Emulator at https://127.0.0.1:9297 (Region ap-south-1).
$ aws sts get-caller-identity
{
    "UserId": "AIDAH5I7GEMO7ADXNFAZU",
    "Account": "000000000000",
    "Arn": "arn:aws:iam::000000000000:user/emulator"
}
```

**Expected:** In your terminal the helper prints the endpoint first. The identity shows `"Account": "000000000000"` and `arn:aws:iam::000000000000:user/emulator`.

### 4. Rehearse the guardrails against the emulator

Read `solution/setup-guardrails.sh` first (or complete the three EXERCISE gaps in `starter/setup-guardrails.sh` and run that). It creates the SNS topic for alerts, both budgets, the anomaly monitor and subscription, and the trail with its bucket. Run it twice: the second run must change nothing.

```bash
EMAIL=purvam@example.com solution/setup-guardrails.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ EMAIL=purvam@example.com solution/setup-guardrails.sh
== SNS topic kl-budget-alerts
pending confirmation
== Budgets kl-zero-spend and kl-monthly
kl-monthly	10.0	USD	MONTHLY
kl-zero-spend	0.01	USD	MONTHLY
== Cost Anomaly Detection
monitor: arn:aws:ce::000000000000:anomalymonitor/8e1b879a-7f2e-8bd1-864d-5a63e5b7a47a
arn:aws:ce::000000000000:anomalysubscription/7026be3e-7b50-84db-b55c-64665311cf9f
== CloudTrail kl-trail
arn:aws:cloudtrail:ap-south-1:000000000000:trail/kl-trail
True
== Done
1. Open the email from AWS Notifications and confirm the subscription to kl-budget-alerts.
2. Then send the test alert through the same topic that the budgets use:
   aws sns publish --topic-arn arn:aws:sns:ap-south-1:000000000000:kl-budget-alerts --subject 'KiranaLoop test alert' --message 'The budget alert path works.'
```

**Expected:** Sections for the topic, the budgets (kl-monthly 10 USD and kl-zero-spend 0.01 USD), the anomaly monitor and subscription, and the trail, ending with `True` (the trail is logging) and the test-alert command.

### 5. See the sweep catch a forgotten resource

Create a tagged rehearsal bucket and a queue, as a careless lab might leave them, and run the sweep: it must fail and name both. Then run `cleanup.sh`, which deletes only the rehearsal resources, keeps the guardrails (tagged `keep=true`) and ends with the sweep.

```bash
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
aws s3api create-bucket --bucket "kl-m01-rehearsal-$ACCOUNT_ID" --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
aws s3api put-bucket-tagging --bucket "kl-m01-rehearsal-$ACCOUNT_ID" \
  --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m01},{Key=owner,Value=purvam},{Key=expires,Value=2027-01-31}]'
aws sqs create-queue --queue-name kl-m01-rehearsal --tags project=kiranaloop,lab=m01,owner=purvam --query QueueUrl --output text
../tools/sweep.sh
./cleanup.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
$ aws s3api create-bucket --bucket "kl-m01-rehearsal-$ACCOUNT_ID" --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
https://127.0.0.1:9297/kl-m01-rehearsal-000000000000/
$ aws s3api put-bucket-tagging --bucket "kl-m01-rehearsal-$ACCOUNT_ID" \
  --tagging 'TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m01},{Key=owner,Value=purvam},{Key=expires,Value=2027-01-31}]'
$ aws sqs create-queue --queue-name kl-m01-rehearsal --tags project=kiranaloop,lab=m01,owner=purvam --query QueueUrl --output text
https://127.0.0.1:9297/000000000000/kl-m01-rehearsal
$ ../tools/sweep.sh
KiranaLoop sweep: 2026-12-26 13:49 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
FAIL  ap-south-1  Tagged project=kiranaloop      arn:aws:s3:::kl-m01-rehearsal-000000000000
FAIL  ap-south-1  Tagged project=kiranaloop      arn:aws:sqs:ap-south-1:000000000000:kl-m01-rehearsal
SKIP  ap-south-2  Region not enabled             -
FAIL  global      S3 buckets named kl-*          kl-m01-rehearsal-000000000000

Skipped (not enabled): ap-south-2
FAIL: 3 billable or forgotten resource(s) remain. Delete them (or run the lab's cleanup.sh) and sweep again.
$ ./cleanup.sh
deleted bucket kl-m01-rehearsal-000000000000
deleted queue kl-m01-rehearsal
KiranaLoop sweep: 2026-12-26 13:50 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 64 checks.
```

**Expected:** The first sweep ends with `FAIL: … resource(s) remain` and lists the bucket and the queue. The clean-up deletes them and its sweep ends with `PASS`.

### 6. Create the account: Sign up for AWS (advanced), Free plan

Close the emulator terminal's shell variables (open a fresh terminal from now on). In a browser, open the AWS sign-up page and choose **Sign up for AWS (advanced)** so you see every choice. Pick the **Free plan**: credits instead of a bill, and the account closes rather than charging you if the credits or the six months run out (see lesson 1.4 (Sign-up paths, account plans, credits and cost guardrails)). With an Indian address the account is with AWS India; complete the customer verification, and add a payment method (it is not charged on the Free plan).

**Expected:** You can sign in to the console as the root user, and the Billing and Cost Management home page shows the Free plan with your credit balance.

### 7. Lock down the root user

As root: **Security credentials** → assign MFA (a passkey or a security key; an authenticator app is the fallback). Check that there are no root access keys and delete any. Then **Account** → **Alternate contacts**: add billing, operations and security contacts. Sign out of root; you will need it again only for the few tasks that require it.

**Expected:** Security credentials shows one MFA device and "No access keys".

### 8. Create the IAM user purvam for daily work

Still the only time you need broad rights: in IAM, create the group `kl-admins` with the AWS managed policy AdministratorAccess (the course narrows this in Module 2), then the user `purvam` with console access and a strong password, in that group. Sign in as purvam with the account's sign-in URL and add MFA to the user. Do **not** create access keys. On the Free plan, IAM Identity Center cannot give account access without AWS Organizations, and creating an organisation moves the account to the Paid plan, so the course uses this IAM user and `aws login` instead.

**Expected:** Signing in as purvam asks for the MFA code, and the user's Security credentials tab shows no access keys.

### 9. Sign the CLI in with aws login

`aws login` opens a browser, uses your console sign-in (with MFA) and gives the CLI short-lived credentials for the profile; nothing long-lived is stored. WSL often has no browser: add `--remote` and open the printed URL in Windows, then paste the code back.

```bash
aws login --profile kl-dev --remote
aws configure set region ap-south-1 --profile kl-dev
aws sts get-caller-identity --profile kl-dev
```

*Illustrative (not run): Needs a real AWS account, a browser and your MFA device.*

**Expected:** `"Arn": "arn:aws:iam::<your account id>:user/purvam"`. This is the first part of Done.

### 10. Create the guardrails in your account

Run the same script you rehearsed, now against your account. Then open the email from AWS Notifications and **confirm the subscription**, and send the test alert through the topic the budgets use. When it arrives, the alert path works end to end.

```bash
export AWS_PROFILE=kl-dev
EMAIL=you@example.com solution/setup-guardrails.sh
# after confirming the subscription email:
aws sns publish --topic-arn "arn:aws:sns:ap-south-1:$(aws sts get-caller-identity --query Account --output text):kl-budget-alerts" \
  --subject 'KiranaLoop test alert' --message 'The budget alert path works.'
```

*Illustrative (not run): Needs a real AWS account and a real inbox; use your own email address instead of you@example.com.*

**Expected:** The same sections as the rehearsal, with your account ID in the ARNs, and an email titled "KiranaLoop test alert" within a minute or two. This is the second part of Done.

### 11. Activate cost allocation tags

Tags only appear in Cost Explorer and the bill after you activate them. User-defined tag keys become available for activation up to 24 hours after you first use them, so do this the next day if the command reports that a key is not found.

```bash
aws ce update-cost-allocation-tags-status --region us-east-1 --cost-allocation-tags-status \
  TagKey=project,Status=Active TagKey=lab,Status=Active TagKey=owner,Status=Active
```

*Illustrative (not run): Needs a real AWS account with tagged resources.*

**Expected:** An empty `Errors` list, or an error naming a key that is not available yet.

## Verify

`verify.sh` checks the whole baseline with the CLI and `jq`: the identity is the IAM user (not root), root has MFA and no access keys, the user has no access keys, both budgets and the four kl-monthly notifications exist, the anomaly monitor and subscription exist, kl-trail is multi-Region, validating and logging, the alert email is confirmed, and the sweep passes. Run it as `./verify.sh` in your account. Below it ran against AWS Emulator with `EXPECTED_USER=emulator`: three checks fail there for honest reasons (the emulator has no root MFA, its user signs with an access key, and nobody can click the confirmation email), which is exactly why the real run matters.

```bash
EXPECTED_USER=emulator ./verify.sh     # in your account: ./verify.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
PASS  identity is the IAM user emulator (arn:aws:iam::000000000000:user/emulator)
FAIL  root user has no MFA (AccountMFAEnabled=0)
PASS  root user has no access keys
FAIL  IAM user emulator access keys: 1 (expected 0)
PASS  budget kl-zero-spend exists
PASS  budget kl-monthly exists
PASS  kl-monthly has 4 notifications
PASS  Cost Anomaly Detection monitor exists
PASS  anomaly subscription kl-anomaly-email exists
PASS  kl-trail is multi-Region
PASS  kl-trail validates log files
PASS  kl-trail is logging
FAIL  the alert email is not confirmed yet: open the email from AWS Notifications
PASS  sweep: nothing billable left
3 check(s) failed.
```

## If something goes wrong

- **`aws login` waits forever, or says it cannot open a browser.** Cause: WSL 2 has no default browser, so the redirect to the local callback never happens. Fix: Run `aws login --profile kl-dev --remote`, open the printed URL in a Windows browser, sign in with MFA and paste the code back into the terminal.
- **`create-budget` or `get-anomaly-monitors` fails with AccessDeniedException while signed in as purvam.** Cause: IAM users cannot use the billing and cost tools until the root user turns on IAM access to billing information. Fix: Sign in as root once, open Account, and activate "IAM user and role access to Billing information"; then run the script again (it skips what already exists).
- **`create-trail` fails with InsufficientS3BucketPolicyException.** Cause: The bucket policy does not match the trail: usually AWS_REGION changed between runs, so the aws:SourceArn in the policy names a different Region from the trail. Fix: Run the script again with the same AWS_REGION (ap-south-1); it rewrites the bucket policy with the matching trail ARN before creating the trail.

## Clean up

`cleanup.sh` deletes only the rehearsal resources (the kl-m01-rehearsal bucket and queue), keeps every guardrail and ends with the sweep. In your real account there is nothing to delete unless you rehearsed there; run it anyway to see the sweep pass, which is the last part of Done. Stop AWS Emulator with Ctrl+C when you finish.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
bucket kl-m01-rehearsal-000000000000: already gone
queue kl-m01-rehearsal: already gone
KiranaLoop sweep: 2026-12-26 13:51 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 64 checks.
```

## Reflection

A NAT gateway is left running after a lab next month. Which of today's guardrails would tell you, how quickly, and which one would not stop the charge at all?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
