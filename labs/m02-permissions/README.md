# Lab 2: Build and prove the KiranaLoop permission model

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 2 · IAM, encryption keys and secrets  
**Time:** about 60 minutes  
**Portfolio project:** — (Foundation: identity, keys and secrets for every later lab)

> **Hourly-billed resources.** The KMS key alias/kl-app (USD 1.00 per key per month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/kms/pricing/)) and the secret kl/orders/db (USD 0.4 per secret per month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/secrets-manager/pricing/)) are charged per month, prorated by the hour, from the moment they exist; on the Free plan this comes out of your credits. Run `cleanup.sh` at the end of the session: it schedules both for deletion (7 days, the shortest window, during which you can still undo it). Set a timer for 55 minutes and clean up before it ends.

## Goal

Turn Module 2 into evidence. You create the roles a small team really needs (a developer, a read-only auditor, the application's own role and a GitHub Actions deploy role), a KMS key and a secret that only the application can read, write down what you expect each role to be allowed to do, and then try ten actions to see whether IAM agrees with you. Optionally, you prove the cross-account rule from lesson 2.2 (Policy types and the evaluation logic) with a second account.

## Done when

`work/results.csv` shows ten attempted actions with predicted and actual outcomes, all matching, from a live run in your account; `verify.sh` passes; and one cross-account S3 read works only while both the bucket policy in account B and the identity policy in account A allow it (or, without a second account, the same result in the IAM policy evaluator presets).

## How this lab was tested

Tested on 24 December 2026 in the build sandbox, which has no AWS account. Against AWS Emulator 1.0.1367: `setup-permissions.sh` (twice, to confirm it is idempotent), `run-checks.sh` in simulate mode with the solution predictions (10 of 10 match), `verify.sh` (all checks pass) and `cleanup.sh` (twice), whose outputs appear on this page. AWS Emulator does not enforce IAM, so live AccessDenied results cannot be produced there: the live mode of `run-checks.sh`, the MFA prompts and the cross-account read need your real account and were not run. All scripts pass `bash -n`.

## Setup

Finish the Module 1 lab first: you need the IAM user purvam with MFA, the `kl-dev` profile signed in with `aws login`, and the guardrails. Work in `labs/m02-permissions`. The policies are in `starter/policies` (three EXERCISE notes, in `_exercise` fields that the setup script strips before use) and, finished, in `solution/policies`.

*What the lab builds*

| Resource | Purpose | Who can use it |
|---|---|---|
| Role kl-developer | Daily development: kl-dev-* buckets, read-only EC2 and logs, home Regions only, cannot touch the trail | IAM user purvam, with MFA in the last hour |
| Role kl-readonly-auditor | Reads configuration (IAM, CloudTrail, bucket and key policies), never data | IAM user purvam, with MFA |
| Role kl-app-role | The application: only the secret kl/orders/db and keys aliased alias/kl-app | EC2 instances (and, for this lab only, purvam with MFA) |
| Role kl-github-deploy | CI/CD: may assume the CDK bootstrap roles | GitHub Actions, only from the main branch of purvammm/kiranaloop-platform |
| KMS key alias/kl-app and secret kl/orders/db | Encrypts the orders database credentials | kl-app-role; a resource policy Deny stops everyone else, administrators included |
| Buckets kl-dev-<account> and kl-invoices-<account> | Something to allow and deny | As the policies say |

On the Free plan, IAM Identity Center cannot give access to the account without AWS Organizations, and creating an organisation moves the account to the Paid plan. These roles therefore stand in for what a company would create as the permission sets KlDeveloper and KlReadOnlyAuditor: the policies are the same, only the way people reach them differs.

**The GitHub role's `sub` value.** `trust-github.json` pins the classic subject format, `repo:purvammm/kiranaloop-platform:ref:refs/heads/main`, which is what this lab's checks expect. A repository created after 15 July 2026 sends the immutable format with owner and repository IDs instead (lesson 2.4 (Federation and workload identity)), so the role will not accept its tokens until you change the value. Nothing in this lab needs GitHub to call AWS; the Module 11 lab updates the trust policy for the real repository before its first pipeline run.

## Steps

### 1. Rehearse the setup against AWS Emulator

In a terminal pointed at the emulator (`source ../tools/emulator-env.sh`), run the setup with the emulator's built-in user in place of purvam and without CLI profiles. Read the output: two buckets, the OIDC provider, four roles, the key, a sample ciphertext and the secret with its resource policy. Run it a second time: every resource reports "exists" or "updated".

```bash
LAB_USER=emulator NO_PROFILES=1 ./setup-permissions.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ LAB_USER=emulator NO_PROFILES=1 ./setup-permissions.sh
== Buckets
kl-dev-000000000000 created
kl-invoices-000000000000 created
uploaded invoices/ORD-2026-000187.pdf
== Roles
arn:aws:iam::000000000000:oidc-provider/token.actions.githubusercontent.com
arn:aws:iam::000000000000:role/kl-developer
arn:aws:iam::000000000000:role/kl-readonly-auditor
arn:aws:iam::000000000000:role/kl-app-role
arn:aws:iam::000000000000:role/kl-github-deploy
== KMS key alias/kl-app
created key b2b5c84c-d8c1-48d8-8545-4adf4bbb12c9
wrote work/sample.enc
== Secret kl/orders/db
arn:aws:secretsmanager:ap-south-1:000000000000:secret:kl/orders/db-Xbm7T2
kl/orders/db
== Skipping CLI profiles (NO_PROFILES=1)
== Done. Next: fill in starter/predictions.csv, then run ./run-checks.sh
```

**Expected:** Sections for buckets, roles, the KMS key and the secret, ending with "Done. Next: fill in starter/predictions.csv".

### 2. Complete the three exercises

Open `starter/policies/developer.json`, `auditor.json` and `secret-policy.json` and do what each `_exercise` note says: the Region guard for developers, the two read-only actions the auditor is missing, and the Deny that keeps the database password away from everyone except the application. Compare with `solution/policies` only after you have written your own.

**Expected:** `jq empty starter/policies/*.json` prints nothing (all files are valid JSON).

### 3. Predict ten outcomes before you test anything

Fill in the prediction column (Allow or Deny) and a short reason in `starter/predictions.csv` for each row: four actions as kl-developer, four as kl-readonly-auditor and two as kl-app-role. Decide from the policies alone, using the evaluation order from lesson 2.2 (Policy types and the evaluation logic): explicit Deny anywhere, then an Allow in the applicable policies, otherwise implicit Deny. Row 4 has two reasons to be denied; find both.

**Expected:** Ten rows with Allow or Deny. Writing the reason is the point: it is what you would say in an interview.

### 4. Ask the policy simulator

Simulate mode calls `iam simulate-principal-policy` for each row with the role's identity policies and the Region as context. It works in the emulator and in your account, and it is a good first check, but it ignores resource policies such as the secret's Deny. Here it runs against the emulator with the solution predictions.

```bash
MODE=simulate PREDICTIONS=solution/predictions.csv ./run-checks.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ MODE=simulate PREDICTIONS=solution/predictions.csv ./run-checks.sh
Mode: simulate, predictions: solution/predictions.csv

#   principal            action                             predicted actual  match
1   kl-developer         s3:PutObject                       Allow     Allow   yes
2   kl-developer         s3:GetObject                       Deny      Deny    yes
3   kl-developer         ec2:DescribeInstances (us-west-2)  Deny      Deny    yes
4   kl-developer         secretsmanager:GetSecretValue      Deny      Deny    yes
5   kl-readonly-auditor  cloudtrail:LookupEvents            Allow     Allow   yes
6   kl-readonly-auditor  s3:GetBucketPolicy                 Allow     Allow   yes
7   kl-readonly-auditor  s3:GetObject                       Deny      Deny    yes
8   kl-readonly-auditor  kms:Decrypt                        Deny      Deny    yes
9   kl-app-role          secretsmanager:GetSecretValue      Allow     Allow   yes
10  kl-app-role          s3:ListAllMyBuckets                Deny      Deny    yes

10 of 10 outcomes match your predictions. Saved work/results.csv
```

**Expected:** A ten-row table and "10 of 10 outcomes match your predictions".

### 5. Build it in your account

Open a fresh terminal (not pointed at the emulator), sign in, and run your own policies. The script also writes three CLI profiles (kl-developer, kl-readonly-auditor, kl-app) that assume the roles from `kl-dev` with your MFA device.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
SET=starter ./setup-permissions.sh
```

*Illustrative (not run): Needs a real AWS account, your IAM user and its MFA device.*

**Expected:** The same sections as the rehearsal with your account ID, then three "profile … -> role …" lines.

### 6. Run the ten actions for real

Live mode assumes each role through its profile (the CLI asks for an MFA code once per role and caches the session for an hour) and performs the action. A refused call shows up as Deny; anything else that fails shows up as Error with its first line, which usually means a typo or a missing resource rather than a permission. If a row does not match, read the policy again, change the prediction or the policy, and run again.

```bash
./run-checks.sh
column -s, -t < work/results.csv
```

*Illustrative (not run): Needs a real AWS account: AWS Emulator does not enforce IAM, so it would allow all ten.*

**Expected:** "10 of 10 outcomes match your predictions." This table is the first part of Done.

### 7. Prove the cross-account rule (optional second account)

A cross-account read needs **both** sides: the identity policy in account A (kl-developer already allows `s3:GetObject` on `kl-partner-*/catalogue/*`) and the bucket policy in account B. A second account cannot use Free Tier credits (the Free Tier terms allow credits for one account only), so account B would be on the Paid plan and bill real money, a fraction of a cent for this test. If you create it: sign up with a different email address, add the `kl-zero-spend` budget there first, sign in with its own profile (`kl-partner`), and delete everything afterwards. Otherwise skip to the next step.

```bash
ACCOUNT_A_ID=$(aws sts get-caller-identity --profile kl-dev --query Account --output text)
# 1. Without a bucket policy: the read from A must fail
ACCOUNT_A_ID=$ACCOUNT_A_ID WITH_POLICY=0 AWS_PROFILE=kl-partner partner/setup-partner.sh
aws s3 cp "s3://kl-partner-$(aws sts get-caller-identity --profile kl-partner --query Account --output text)/catalogue/PR-ATTA-5KG.json" - --profile kl-developer
# 2. With the bucket policy: the same read works
ACCOUNT_A_ID=$ACCOUNT_A_ID AWS_PROFILE=kl-partner partner/setup-partner.sh
aws s3 cp "s3://kl-partner-$(aws sts get-caller-identity --profile kl-partner --query Account --output text)/catalogue/PR-ATTA-5KG.json" - --profile kl-developer
# 3. Clean up account B
AWS_PROFILE=kl-partner partner/cleanup-partner.sh
```

*Illustrative (not run): Needs two real AWS accounts; the build sandbox has none, and AWS Emulator has only one account (000000000000).*

**Expected:** First read: AccessDenied (B never granted access). Second read: the JSON line for PR-ATTA-5KG. Removing the `PartnerCatalogueRead` statement from kl-developer would make it fail again, from A's side.

### 8. Without a second account: the same proof in the evaluator

Open the IAM policy evaluator presets **cross-account-s3-missing-bucket-policy** and **cross-account-s3-both** (Practice → Simulators). Predict, then step through each: the first is an implicit deny in account B, the second is allowed because both accounts' policies allow it. Then open **m02-lab-model** and check your ten predictions against it.

**Expected:** You can explain, in two sentences, why the same identity policy works in one preset and not the other.

## Verify

`verify.sh` checks the four roles, the MFA conditions in the human roles' trust policies, the GitHub trust conditions (audience and the main-branch subject), that kl-app-role can read only kl/orders/db, that the key policy names kl-app-role, that the secret's resource policy denies every other principal, and that `work/results.csv` has ten matching rows. Here it ran against the emulator after the simulated run.

```bash
./verify.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
PASS  role kl-developer exists
PASS  role kl-readonly-auditor exists
PASS  role kl-app-role exists
PASS  role kl-github-deploy exists
PASS  kl-developer can be assumed only with MFA
PASS  kl-readonly-auditor can be assumed only with MFA
PASS  kl-github-deploy trusts only the main branch of purvammm/kiranaloop-platform
PASS  kl-app-role reads only the secret kl/orders/db
PASS  KMS key alias/kl-app exists
PASS  the key policy names kl-app-role
PASS  the secret's resource policy denies every principal except kl-app-role
PASS  all 10 outcomes in work/results.csv match the predictions
All checks passed.
```

## If something goes wrong

- **Every live check shows Error with "An error occurred (AccessDenied) when calling the AssumeRole operation".** Cause: The trust policy did not match: no MFA in the session, an MFA code typed after it expired, or the trust policy names a different user than the one in your kl-dev session. Fix: Check `aws sts get-caller-identity --profile kl-dev` shows user/purvam, re-run the setup (it rewrites the trust policies) and enter a fresh MFA code when the CLI asks.
- **Row 9 (kl-app-role reads the secret) is Deny instead of Allow.** Cause: Usually the secret's resource policy Deny does not exempt the role (a typo in aws:PrincipalArn), or the role cannot decrypt with the key that protects the secret. Fix: Compare your `starter/policies/secret-policy.json` with the solution, and check that the app policy allows kms:Decrypt on keys with the alias alias/kl-app; run the setup again after fixing.
- **`create-key` keeps failing with MalformedPolicyDocumentException.** Cause: The key policy names kl-app-role, and a role created seconds earlier is not yet visible to KMS (IAM is eventually consistent). Fix: The script retries six times, 10 seconds apart; if it still fails, wait a minute and run it again. It never creates a second key, because it looks up the alias first.

## Clean up

`cleanup.sh` deletes newest first: the secret (scheduled for deletion after a 7-day recovery window, so `restore-secret` can undo a mistake), the key (alias deleted, key scheduled for deletion after 7 days, the shortest waiting period allowed), the four roles with their inline policies, the GitHub OIDC provider and both buckets, then runs the sweep. The sweep ignores the key and secret once they are scheduled for deletion. Remember account B if you created it.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
secret kl/orders/db scheduled for deletion on 2027-01-03T08:15:49.099000+00:00 (restore-secret undoes it until then)
key b2b5c84c-d8c1-48d8-8545-4adf4bbb12c9 is PendingDeletion for 7 days (cancel-key-deletion undoes it until then)
deleted role kl-github-deploy
deleted role kl-app-role
deleted role kl-readonly-auditor
deleted role kl-developer
deleted the GitHub OIDC provider
deleted bucket kl-invoices-000000000000
deleted bucket kl-dev-000000000000
The CLI profiles kl-developer, kl-readonly-auditor and kl-app stay in ~/.aws/config; they are harmless without the roles.
KiranaLoop sweep: 2026-12-27 08:16 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 86 checks.
```

## Reflection

Row 4 is denied twice over. If someone later added secretsmanager:GetSecretValue on * to kl-developer "to unblock a release", which policy would still protect the password, and what would CloudTrail show?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
