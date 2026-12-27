# Lab 13: Run a DR drill: fail KiranaLoop over to Hyderabad and back

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 13 · Architecture: resilience, governance, cost and migration  
**Time:** about 60 minutes  
**Portfolio project:** P3 (M13 DR, governance and cost)

## Goal

Prove KiranaLoop's pilot light in a drill instead of trusting the design from lesson 13.2 (High availability and disaster recovery). You replicate the storefront bucket from Mumbai to `kl-storefront-dr-<suffix>` in Hyderabad (ap-south-2) and put both buckets behind one CloudFront origin group, and you turn `kl-orders` into a global table with a replica in ap-south-2. Then you cut Mumbai off on purpose while a probe requests the storefront and writes an order every second, move the orders to Hyderabad, and bring everything back. Two scripts turn the evidence into numbers: the RTO from the probe's log, and the RPO from what Hyderabad held at the moment of failure, dated by S3 replication timestamps and cross-checked with the global table's ReplicationLatency metric. You finish with a drill record and a failback plan, and you delete every replica.

## Done when

`~/aws-course/m13-drill/drill-record.md` shows the RTO and RPO measured for the orders and for the storefront, as computed by `rto-rpo.py` from the probe's log, the heartbeat versions in the replica bucket and ReplicationLatency, and it contains your failback plan. `verify.sh` passes before you clean up (replication rule, origin group with failover criteria, the kl-orders replica ACTIVE in ap-south-2, a finished failback, the record). After `cleanup.sh`, `verify.sh --after-cleanup` finds no replica bucket, no kl-orders replica and no origin group. DynamoDB keeps `kl-orders` in Mumbai for up to 24 hours after its replica was added; a second `cleanup.sh` the next day deletes it and the sweep is then clean.

## How this lab was tested

Tested on 27 December 2026 in the build sandbox, which has no AWS account. AWS Emulator 1.0.1367 supports almost the whole drill: it enables ap-south-2 at once, creates buckets there, copies new object versions to the replica bucket within a second (`ReplicationStatus` COMPLETED and REPLICA, the same version IDs and LastModified), serves the distribution on a local port, signs requests to both buckets with the origin access control, evaluates their bucket policies and honours the origin group (after the deny on the Mumbai bucket, the next probe was answered by the replica, with no failed request), and runs the kl-orders replica in both directions within about a second. So the whole drill ran for real against it, through the example runner: `enable-region.sh`, `base.sh`, the three solution scripts, the drill (`probe.sh` in the background, `fail-primary.sh`, `failover-orders.sh`, `failback.sh`), `measure.sh`, `verify.sh`, `cleanup.sh` and `verify.sh --after-cleanup`; outside the runner also `REPLICAS_ONLY=1 ./cleanup.sh` followed by `verify.sh --after-cleanup` (the distribution back to one origin), each starter script with its gaps filled one at a time (they stopped at EXERCISE 2, then 1, 3 and 4, and finished like the solution once filled; `measure.sh` with the starter plan left EXERCISE 5 open, and `verify.sh` failed that one check), a second run of every build script (they reuse what exists), a second drill (the probe archived the first), and `cleanup.sh` twice. The outputs on this page come from the example runner. What the emulator cannot show: it publishes no ReplicationLatency datapoints, does not enforce DynamoDB's 24-hour rule or S3's 15-minute versioning wait, and replicates far faster than AWS. The calculator therefore also ran on `sample/`, a drill in an account that is made up in the scripts' formats and labelled as sample data in every file. The extension's SCP was tested with the IAM policy simulator in the emulator (`extension/test-scp.sh`); the emulator returns NotImplemented for CreateAccount, EnablePolicyType and CreatePolicy, so `create-org.sh`, `prove-deny.sh` and `cleanup-org.sh` were not run. All scripts pass `bash -n` and shellcheck 0.12.0, and `rto-rpo.py` compiles with Python 3.12. Not run, because they need a real AWS account: the opt-in wait, a real d….cloudfront.net distribution and its deployment times, real replication delays and ReplicationLatency, the 24-hour wait before kl-orders can be deleted, and the whole Paid plan extension.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep), and `jq`, `curl` and `python3` in WSL 2 (Ubuntu includes Python 3). Work in `labs/m13-dr-drill`. The files in `starter/` have five EXERCISE gaps; `solution/` is complete. Every script finds what it needs by name and tag through `lab-env.sh`, so you can close a terminal and carry on later. The drill keeps its evidence in `~/aws-course/m13-drill`: the probe's log, the failure snapshot, the results and the drill record, which `cleanup.sh` never deletes.

**What is ready-made, and why.** `base.sh` builds the primary side that the drill protects, which is not this lab's topic: the storefront from the Module 4 lab without its load balancer and WAF, and `kl-orders` from Module 7. That is the private bucket `kl-storefront-<suffix>` with the page, `catalogue.json` and `drill/heartbeat.json`; the origin access control `kl-storefront-oac`; the distribution "kl-storefront (lab m13)" with the default certificate, the managed CachingOptimized policy for the pages and a `/drill/*` cache behaviour with CachingDisabled, so that every probe request reaches a bucket instead of the edge cache; and `kl-orders` (on-demand, `PK` and `SK`, `GSI1`) with store ST-PUN-0042 and three orders. From Module 11 on, labs ship no base-cdk app: the CLI builds this in a minute. If `kl-orders` already exists, from your Module 11 CDK app for example, `base.sh` uses it, and `cleanup.sh` removes only its replica.

**What you build** is the DR layer of the pilot light: the replica bucket, the S3 Replication rule and its role, the origin group, and the kl-orders replica.

*Diagram (shown in the course app): What you build, and what the drill cuts off.* The probe runs on your laptop in WSL 2. Once a second it sends GET /drill/heartbeat.json to the CloudFront distribution, which uses the origin group kl-storefront-failover: CloudFront asks the primary origin, the bucket kl-storefront-<suffix> in Mumbai (ap-south-1), and asks the secondary, kl-storefront-dr-<suffix> in Hyderabad (ap-south-2), only when the primary answers 403 or a 5xx code or cannot be reached. S3 Replication copies every new object version from the Mumbai bucket to the Hyderabad bucket. Every five seconds the probe also writes a new heartbeat version to the Mumbai bucket, and every second it writes an order to kl-orders in the Region the application uses: Mumbai before the failover, the replica in Hyderabad after it. The two kl-orders tables form a global table that replicates both ways within seconds. The drill cuts Mumbai off in two places: a bucket policy that denies CloudFront on the Mumbai bucket, and a switch that sends the probe's calls to Mumbai to a closed local port.

**How the drill loses Mumbai without breaking anything.** A real Regional failure cannot be ordered, and you must not damage your own data to imitate one. The drill cuts Mumbai off in two reversible places. `fail-primary.sh` replaces the Mumbai bucket's bucket policy with one that denies `s3:GetObject` to CloudFront, so S3 answers 403, a status code in the origin group's failover criteria. It also creates the file `~/aws-course/m13-drill/primary-down`; while that file exists, the probe sends every call meant for Mumbai to a closed port on your own machine, so its order writes and heartbeats fail as if the Region could not be reached. That is the lesson's "switch the application's Region and measure": nothing in `kl-orders` changes. `failback.sh` undoes both.

Because Mumbai is not really down, it keeps replicating after the failure, so the evidence at the end would make the RPO look better than a real loss would. `fail-primary.sh` therefore records, within about a second of the failure, what Hyderabad already held: the probe's newest orders in the replica and the heartbeat versions in the replica bucket.

| Measured | Storefront | Orders (`kl-orders`) |
| --- | --- | --- |
| RTO | From the first failed storefront request after the deny to the start of 30 good answers in a row; 0 if no request failed | From the first failed order write to the start of 30 successful writes in a row, in either Region |
| RPO | Failure time minus the newest heartbeat that Hyderabad held, with every earlier one, dated by its LastModified. Replicas keep the source's creation time, so that is the time the heartbeat was written in Mumbai | Failure time minus the newest order Mumbai acknowledged that Hyderabad held, with every earlier one. The highest ReplicationLatency in the five-minute period of the failure is the cross-check; the larger value counts |
| Lost data | Heartbeat versions that had not arrived | Orders acknowledged in Mumbai but missing in Hyderabad: the orders to re-enter |

> **Three waits that only your account has:** - **The opt-in Region.** ap-south-2 is an opt-in Region: you must enable it before you can create anything there. Enabling is free, but AWS first prepares the Region for your account, which takes a few minutes for most accounts and can take several hours. Start it at the beginning of the session (step 1), or the day before.
> - **Versioning.** S3 asks you to wait up to 15 minutes after you first turn on versioning for a bucket before you write objects to it. `replicate-storefront.sh` waits out the rest of those 15 minutes in your account before it copies the site; use the time to add the origin group and the table replica in a second terminal.
> - **Deleting kl-orders.** DynamoDB refuses to delete a table until 24 hours after a replica was added to it. `cleanup.sh` deletes every replica at once and tells you when to run it again for the table itself. At this size the table costs nothing while it waits.

## Steps

### 1. Start the opt-in to Hyderabad in your account

Do this first, so that AWS prepares the Region while you rehearse. Open a terminal that is not pointed at the emulator and sign in. `enable-region.sh` reads the Region's status with the Account Management API, sends one `enable-region` request if it is DISABLED, then checks every 20 seconds. The four statuses are DISABLED, ENABLING, ENABLED and DISABLING. `WAIT_MINUTES=2` makes it stop checking after two minutes: if the Region is still ENABLING, it says so and exits, which is normal; rehearse, and run it again later.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
WAIT_MINUTES=2 ./enable-region.sh
```

*Illustrative (not run): Needs a real AWS account: the opt-in takes minutes to hours there, while AWS Emulator enables the Region at once (next step).*

**Expected:** "ap-south-2 is DISABLED", the time of the request, then a status line every 20 seconds. Either "ap-south-2 is ENABLED" with "opted-in", or "still ENABLING after 2 minutes", which is normal: rehearse, then run it again.

### 2. Rehearse in AWS Emulator: enable the Region and build the primary side

Rehearse first, before anything is billed. Start AWS Emulator in a new terminal (`aws-emulator`), open one more, point it at the emulator with `source ../tools/emulator-env.sh`, and run the opt-in and `base.sh` there; keep the terminal signed in to your account for later. Every script works against the emulator and against your account; `lab-env.sh` prints "(AWS Emulator)" next to the account when it sees the emulator's account 000000000000. Write down the suffix that `base.sh` prints and `export KL_SUFFIX=…` in later sessions.

```bash
./enable-region.sh
./base.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ ./enable-region.sh
ap-south-2 is DISABLED
requested at 14:41:45 IST: AWS is preparing ap-south-2 for this account
14:41:45 ap-south-2 is ENABLED
ap-south-2	opted-in
$ ./base.sh
== 1. Storefront bucket in ap-south-1
created kl-storefront-f1d588 (Block Public Access on). Keep the suffix for later sessions: export KL_SUFFIX=f1d588
catalogue.json	376
drill/heartbeat.json	53
index.html	2681
== 2. Origin access control and distribution
created origin access control EELFBOJTQZNKL2
created distribution EHVH9DCDC7A3F3
== 3. Bucket policy: only this distribution reads, only over TLS
AllowCloudFrontServicePrincipalReadOnly: Allow s3:GetObject
DenyInsecureTransport: Deny s3:*
== 4. Table kl-orders in ap-south-1
created kl-orders
kl-orders	ACTIVE	PAY_PER_REQUEST	1	0
== 5. Wait until the distribution is deployed (usually a few minutes in your account)
Deployed. https://127.0.0.1:42031/ answers 200; the bucket, the distribution and kl-orders live only in ap-south-1 so far.
```

**Expected:** ap-south-2 ENABLED and "opted-in" at once (the emulator does not make you wait), then the four parts of the base: the bucket with three objects, the origin access control and the distribution, the two bucket policy statements, and `kl-orders` ACTIVE with one GSI and no replicas. The distribution answers 200 on a local address; in AWS it is a d….cloudfront.net name.

### 3. Rehearse: replicate the storefront to Hyderabad

Read `solution/replicate-storefront.sh` and the two JSON files next to it, then run it. It creates the replica bucket in ap-south-2 (private, tagged), turns on versioning for both buckets, because S3 Replication works on object versions, and creates the role `kl-s3-replication-role`: its trust policy lets `s3.amazonaws.com` assume it, and its permissions are the minimum from the S3 User Guide, to read the replication rule and each source version and to write replicas. The rule in `replication.json` copies every object (an empty filter) to the replica in S3 Standard and does not replicate delete markers, so a delete in Mumbai never removes the copy in Hyderabad. Last, it writes the site again, because live replication copies only objects written after the rule exists (lesson 6.3 (Versioning, replication and Object Lock)), and waits until the replica holds the same version of each file.

```bash
solution/replicate-storefront.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/replicate-storefront.sh
== 0. Check the files, the Region and the base
source kl-storefront-f1d588 (ap-south-1), replica kl-storefront-dr-f1d588 (ap-south-2)
== 1. Replica bucket in ap-south-2
created kl-storefront-dr-f1d588 (Block Public Access on)
location: ap-south-2
== 2. Versioning on both buckets
kl-storefront-f1d588: Enabled; kl-storefront-dr-f1d588: Enabled
== 3. Role kl-s3-replication-role
created kl-s3-replication-role (trusted by s3.amazonaws.com)
ReadTheReplicationRuleAndListTheSource: s3:GetReplicationConfiguration, s3:ListBucket
ReadEachSourceObjectVersion: s3:GetObjectVersionForReplication, s3:GetObjectVersionAcl, s3:GetObjectVersionTagging
WriteReplicasIntoTheDestination: s3:ReplicateObject, s3:ReplicateDelete, s3:ReplicateTags
== 4. Replication rule
kl-storefront-to-hyderabad	Enabled	arn:aws:s3:::kl-storefront-dr-f1d588	Disabled	RTC off
== 5. Write the site again, so that live replication copies it
index.html             source COMPLETED replica REPLICA same version TbkunHZFNneKKjHrrXwpEj9zfr3AzYxU
catalogue.json         source COMPLETED replica REPLICA same version SuQR5sUxmcSaLpzfbMmKJvZv7rDtFlnN
drill/heartbeat.json   source COMPLETED replica REPLICA same version SgVCfgaXpJHiW22NZtVV7HjHqL5Uuioz
Replicated in 8 s. New and changed objects now follow to ap-south-2 by themselves.
```

**Expected:** The replica bucket in ap-south-2, versioning Enabled on both, the role's three statements, the rule "Enabled … Disabled RTC off", and for each file "source COMPLETED replica REPLICA" with the same version ID on both sides. In your account the copy takes seconds to minutes; S3 Replication Time Control (RTC) would add a 15-minute promise and a charge, which this storefront, with its RPO of a day, does not need.

### 4. Rehearse: put both buckets behind an origin group

Read `solution/add-origin-group.sh` and `origin-group.json`, then run it. An **origin group** is a pair of origins, a primary and a secondary, that a cache behaviour uses as if it were one origin. CloudFront sends every request to the primary first and repeats it on the secondary when the primary answers one of the status codes in the group's failover criteria, or cannot be reached; this works for GET, HEAD and OPTIONS only (lesson 4.3 (CloudFront: caching, private origins and edge code)). The script gives the replica bucket the same policy as the primary (only this distribution, only over TLS), adds the origin `s3-hyderabad` signed by the same origin access control, adds the group and points both behaviours at it. It also makes CloudFront give up on Mumbai sooner: one connection attempt of 4 seconds instead of three of 10, so a Region that does not answer costs a viewer 4 seconds, not 30.

```bash
solution/add-origin-group.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/add-origin-group.sh
== 0. Check origin-group.json and find the distribution and the replica
distribution EHVH9DCDC7A3F3, primary kl-storefront-f1d588, secondary kl-storefront-dr-f1d588
== 1. Replica bucket policy: only distribution EHVH9DCDC7A3F3 reads, only over TLS
AllowCloudFrontServicePrincipalReadOnly: Allow s3:GetObject
DenyInsecureTransport: Deny s3:*
== 2. Second origin, origin group and behaviours
InProgress
{
    "origins": [
        [
            "s3-mumbai",
            "kl-storefront-f1d588.s3.ap-south-1.amazonaws.com",
            "EELFBOJTQZNKL2",
            1,
            4
        ],
        [
            "s3-hyderabad",
            "kl-storefront-dr-f1d588.s3.ap-south-2.amazonaws.com",
            "EELFBOJTQZNKL2",
            3,
            10
        ]
    ],
    "group": [
        "kl-storefront-failover",
        [
            "s3-mumbai",
            "s3-hyderabad"
        ],
        [
            403,
            500,
            502,
            503,
            504
        ]
    ],
    "behaviours": [
        "kl-storefront-failover",
        [
            "/drill/*",
            "kl-storefront-failover"
        ]
    ]
}
== 3. Wait until the change is deployed (usually a few minutes in your account), then ask CloudFront
GET /drill/heartbeat.json: 200 in 0.006489 s
answered by the primary in ap-south-1 (x-amz-replication-status: COMPLETED)
Deployed. CloudFront now tries kl-storefront-f1d588 first and kl-storefront-dr-f1d588 when the primary answers one of the listed codes or does not answer.
```

**Expected:** Two origins (s3-mumbai with 1 attempt of 4 s, s3-hyderabad with 3 of 10), the group with the codes 403, 500, 502, 503 and 504, both behaviours on the group, and a heartbeat answered by the primary: `x-amz-replication-status: COMPLETED`. That header tells the probe which bucket answered: S3 sends COMPLETED (or PENDING) from the source and REPLICA from the replica, and CloudFront passes it through.

### 5. Rehearse: add the kl-orders replica in Hyderabad

Read `solution/add-table-replica.sh`, then run it. One `update-table` call with a `Create` replica update turns `kl-orders` into a global table in multi-Region eventual consistency, the default mode: DynamoDB creates the table in ap-south-2 with the same keys and `GSI1`, copies the existing items and from then on replicates every write both ways, usually within a second; if two Regions change the same item, the later write wins (lesson 7.9 (Backups, global tables and choosing a database)). Tags are not copied, so the script tags the replica itself, or the sweep could not find it. It also records when the replica was added, because `cleanup.sh` must wait 24 hours from then before it can delete `kl-orders`.

```bash
solution/add-table-replica.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/add-table-replica.sh
== 1. kl-orders in ap-south-1
kl-orders is ACTIVE; replica in ap-south-2: None
== 2. Add the replica in ap-south-2
UPDATING
ap-south-2	CREATING
== 3. Wait until the replica is ACTIVE, then tag it
14:42:43 replica CREATING
replica ACTIVE after 24 s: arn:aws:dynamodb:ap-south-2:000000000000:table/kl-orders
ap-south-1	ACTIVE	2019.11.21	GSI1	no stream shown
ap-south-2	ACTIVE	2019.11.21	GSI1	no stream shown
== 4. Write an order in ap-south-1, read it in ap-south-2
ORD-2026-000190 written in ap-south-1 was readable in ap-south-2 after 1070 ms (an upper bound: each CLI call itself takes a few hundred ms)
```

**Expected:** "UPDATING" and "ap-south-2 CREATING", the replica ACTIVE after some seconds (several minutes in your account), both tables on global tables version 2019.11.21 with GSI1, and ORD-2026-000190 readable in Hyderabad about a second after it was written in Mumbai. The emulator shows no stream; in your account the last column shows the view type of the stream that the replication runs on, which DynamoDB turns on by itself and which cannot be turned off.

### 6. Rehearse: run the drill

In your account the probe gets its own terminal and you watch it while you decide; here one shell runs everything, so the probe runs in the background and `sleep` stands in for you. Predict before you read the output: which line shows the failure first, the storefront or the orders? Does any storefront request fail? Which Region do the orders go to after `failback.sh`?

The drill follows a runbook: **fail** (`fail-primary.sh`: the deny and the closed port, plus the snapshot of what Hyderabad held), **decide** (here 15 seconds; in a real event, minutes), **fail over** (`failover-orders.sh` checks the replica in ap-south-2 only, never Mumbai, then switches the probe's Region), **serve** from Hyderabad for longer than the 30 good writes that end the RTO, and **fail back** (`failback.sh`: Mumbai returns, the orders written in Hyderabad must be readable in Mumbai before the traffic moves back). The last command prints only the lines of the probe's log where something changed.

```bash
PROBE_QUIET=1 ./probe.sh &
sleep 20
./fail-primary.sh
sleep 15
./failover-orders.sh
sleep 40
./failback.sh
sleep 5
kill "$(cat ~/aws-course/m13-drill/probe.pid)"; wait
awk '{ k = ($3 == "beat") ? $4 : $4 " " $5 } $3 == "note" || k != last[$3] { print; last[$3] = k }' ~/aws-course/m13-drill/probe.log
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ PROBE_QUIET=1 ./probe.sh &
$ sleep 20
$ ./fail-primary.sh
Mumbai cut off at 14:43:32 IST: CloudFront gets 403 from kl-storefront-f1d588, the probe cannot reach ap-south-1.
Hyderabad held 21 drill order(s), newest ORD-2026-900021, and 5 heartbeat version(s), newest written 2026-12-27T09:13:27+00:00.
Snapshot taken 1.1 s after the failure. Decide, then run ./failover-orders.sh; watch the probe meanwhile.
$ sleep 15
$ ./failover-orders.sh
kl-orders in ap-south-2: ACTIVE, store ST-PUN-0042 is "Shree Ganesh Kirana"
Orders now go to ap-south-2 (switched at 14:43:52 IST, 20 s after the failure). Watch the probe: its next writes should be "order ap-south-2 ok".
$ sleep 40
$ ./failback.sh
== 1. Mumbai returns
kl-orders in ap-south-1: ACTIVE (in a real event: wait until the AWS Health Dashboard and your own checks show Mumbai healthy)
the probe reaches ap-south-1 again and CloudFront may read kl-storefront-f1d588 again (14:44:36 IST)
== 2. Bring the data home: orders written in ap-south-2 must be readable in ap-south-1
all 42 order(s) the probe wrote in ap-south-2 are in ap-south-1 (checked within 1 s)
== 3. Move the order traffic back to ap-south-1
orders go to ap-south-1 again (14:44:37 IST)
== 4. Check the last orders written in ap-south-2, record the failback
all 43 order(s) written in ap-south-2 during the drill are in ap-south-1. Stop the probe (Ctrl+C), then run ./measure.sh.
$ sleep 5
$ kill "$(cat ~/aws-course/m13-drill/probe.pid)"; wait
$ awk '{ k = ($3 == "beat") ? $4 : $4 " " $5 } $3 == "note" || k != last[$3] { print; last[$3] = k }' ~/aws-course/m13-drill/probe.log
1798362791.036 14:43:11.036 note probe started: GET https://127.0.0.1:42031/drill/heartbeat.json, orders to kl-orders in ap-south-1, heartbeats to kl-storefront-f1d588
1798362791.059 14:43:11.059 web 200 mumbai beat=0 0.005060s
1798362791.609 14:43:11.609 order ap-south-1 ok ORD-2026-900001 seq=1
1798362792.175 14:43:12.175 beat ok seq=1 version=TFsNWdVoNe9MDmpW6nw2WpjFmKwB7LoW
1798362813.020 14:43:33.020 beat fail seq=5 no-connection
1798362813.086 14:43:33.086 web 200 hyderabad beat=4 0.049294s
1798362813.628 14:43:33.628 order ap-south-1 fail ORD-2026-900022 seq=22 no-connection
1798362832.944 14:43:52.944 note orders now go to ap-south-2
1798362833.490 14:43:53.490 order ap-south-2 ok ORD-2026-900041 seq=41
1798362877.076 14:44:37.076 web 200 mumbai beat=4 0.046190s
1798362878.043 14:44:38.043 note orders now go to ap-south-1
1798362878.582 14:44:38.582 order ap-south-1 ok ORD-2026-900084 seq=84
1798362881.227 14:44:41.227 beat ok seq=18 version=VHlxdQGy95EWhf1osbHcy1UFqzAtLo74
1798362885.891 14:44:45.891 note probe stopped
```

**Expected:** The storefront never fails: one request after the deny, the probe's `web` lines change from `200 mumbai` to `200 hyderabad`, because the origin group retried each request on the replica. The orders fail with `no-connection` from a second or two after the failure (the write already on its way to Mumbai still succeeded) until the switch, then succeed in ap-south-2, and go back to ap-south-1 after the failback, which first found every order written in Hyderabad in Mumbai. Heartbeats fail while Mumbai is cut off and resume after it.

### 7. Rehearse: measure RTO and RPO and write the drill record

`measure.sh` reads ReplicationLatency for `kl-orders` from CloudWatch for the drill's time window, in both directions: DynamoDB publishes it for every global table at no charge, in milliseconds, aggregated over five minutes, with the dimensions TableName and ReceivingRegion. Then it runs the calculator, `rto-rpo.py`, which applies the definitions in the table above to the evidence and writes `drill-result.json` and the drill record with the failback plan from the file you name. Here it uses the model plan in `solution/`; with no argument it takes yours from `starter/failback-plan.md` (EXERCISE 5).

```bash
./measure.sh solution/failback-plan.md
sed -n '/^## Measured/,/Storefront RPO:/p' ~/aws-course/m13-drill/drill-record.md
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ ./measure.sh solution/failback-plan.md
ReplicationLatency datapoints: 0 five-minute period(s) Mumbai to Hyderabad, 0 back

Drill of 27 Dec 2026: 203 probe lines from 14:43:11 to 14:44:45 IST
  failure        14:43:32.217  Mumbai cut off (fail-primary.sh)
  failover       14:43:52.582  orders switched to ap-south-2, 20.4 s after the failure (decision time)
  failback       14:44:37.284  orders back in ap-south-1; 43 orders written in ap-south-2 all found in ap-south-1

Orders (kl-orders)
  RTO  0:00:20  target 1:00:00  met: first failed write 14:43:33.628, 30 successful writes in a row from 14:43:53.490 (19 failed writes, 43 written in ap-south-2)
  RPO  0:00:01  target 0:15:00  met: newest write that Hyderabad held with every earlier one: ORD-2026-900020 at 14:43:31.434; lost (acknowledged in Mumbai, not in Hyderabad): none
       ReplicationLatency ap-south-1 -> ap-south-2: no datapoints: AWS Emulator does not publish ReplicationLatency (your account does)
Storefront (CloudFront origin group)
  RTO  0:00:00  target 0:15:00  met: no failed request; answered from Hyderabad from 14:43:33.086
  RPO  0:00:06  target 1 day  met: newest heartbeat in the replica with every earlier one: seq 4, written 14:43:27 (its LastModified); missing: none

wrote ~/aws-course/m13-drill/drill-result.json
wrote ~/aws-course/m13-drill/drill-record.md with the failback plan from solution/failback-plan.md
$ sed -n '/^## Measured/,/Storefront RPO:/p' ~/aws-course/m13-drill/drill-record.md
## Measured RTO and RPO

| Component | RPO target | RPO measured | RTO target | RTO measured | Both met |
|---|---|---|---|---|---|
| Orders (kl-orders) | 0:15:00 | 0:00:01 | 1:00:00 | 0:00:20 | yes |
| Storefront (CloudFront origin group) | 1 day | 0:00:06 | 0:15:00 | 0:00:00 | yes |

- **Orders RTO:** first failed write 14:43:33.628, 30 successful writes in a row from 14:43:53.490; 19 writes failed, 43 were written in ap-south-2.
- **Orders RPO:** newest write that Hyderabad held with every earlier one: ORD-2026-900020; lost (acknowledged in Mumbai, not in Hyderabad at the failure): none; CloudWatch had no ReplicationLatency datapoints for that window.
- **Storefront RTO:** no request failed; Hyderabad answered from 14:43:33.086.
- **Storefront RPO:** newest heartbeat in the replica with every earlier one: seq 4, written 14:43:27 (the LastModified that S3 Replication keeps); 0 heartbeat(s) missing.
```

**Expected:** No ReplicationLatency datapoints (the emulator publishes none), then both objectives with their evidence. Orders: the RTO is about the decision time, because the writes recovered at the switch; the RPO is about a second, the gap between the last acknowledged write and the failure, with nothing lost, because the emulator replicates in half a second. Storefront: an RTO of 0 with no failed request, and an RPO of a few seconds, because heartbeats are five seconds apart and LastModified counts whole seconds. All four meet KiranaLoop's targets.

### 8. What a drill in your account looks like: the calculator on sample data

The emulator replicates much faster than AWS and publishes no ReplicationLatency, so its numbers are too kind. `sample/` holds the evidence of a drill in an account, made up for the course in the exact formats the scripts write and labelled as sample data in every file: a decision time of 75 seconds, orders replicating about a second behind, heartbeats a few seconds behind, and ReplicationLatency datapoints. Before you run it, predict: will any order be lost, and which number decides the orders' RPO?

```bash
python3 rto-rpo.py sample
```

Output (real, ran 2026-12-27 locally):

```text
$ python3 rto-rpo.py sample
SAMPLE DATA: made up for the course in the formats probe.sh, fail-primary.sh, failover-orders.sh, failback.sh and measure.sh write, to show what a drill in an AWS account produces (a decision time of 75 s, S3 Replication a few seconds behind, ReplicationLatency datapoints). It was not recorded in a real account.
Drill of 24 Dec 2026: 429 probe lines from 10:13:19 to 10:16:40 IST
  failure        10:14:00.400  Mumbai cut off (fail-primary.sh)
  failover       10:15:15.300  orders switched to ap-south-2, 74.9 s after the failure (decision time)
  failback       10:16:17.600  orders back in ap-south-1; 60 orders written in ap-south-2 all found in ap-south-1

Orders (kl-orders)
  RTO  0:01:15  target 1:00:00  met: first failed write 10:14:01.316, 30 successful writes in a row from 10:15:16.179 (72 failed writes, 60 written in ap-south-2)
  RPO  0:00:03  target 0:15:00  met: newest write that Hyderabad held with every earlier one: ORD-2026-900037 at 10:13:58.148; lost (acknowledged in Mumbai, not in Hyderabad): ORD-2026-900038, ORD-2026-900039
       ReplicationLatency ap-south-1 -> ap-south-2, highest in the five-minute period of the failure: 1051 ms
Storefront (CloudFront origin group)
  RTO  0:00:00  target 0:15:00  met: no failed request; answered from Hyderabad from 10:14:02.927
  RPO  0:00:09  target 1 day  met: newest heartbeat in the replica with every earlier one: seq 7, written 10:13:52 (its LastModified); missing: 8
```

**Expected:** "SAMPLE DATA" first. Two orders were acknowledged in Mumbai less than a second and a half before the failure and had not reached Hyderabad: they are the orders to re-enter. The RPO is 0:00:03, larger than the highest ReplicationLatency (about 1.1 seconds), because the probe writes only once a second: the newest order that had arrived was written 2.3 seconds before the failure. The orders' RTO (about 1 minute 15 seconds) is almost all decision time. The storefront lost one heartbeat and has an RPO of about 9 seconds and an RTO of 0.

### 9. Complete the five exercises

Fill the gaps in `starter/`: versioning on both buckets (EXERCISE 1, `replicate-storefront.sh`), the rule's destination (EXERCISE 2, `replication.json`), the origin group's failover codes (EXERCISE 3, `origin-group.json`), the replica (EXERCISE 4, `add-table-replica.sh`) and your failback plan (EXERCISE 5, `failback-plan.md`): numbered steps in the order you would run them after a real loss of Mumbai, covering the evidence that Mumbai is healthy, the data written in Hyderabad, moving the traffic back and how to undo that, the lost orders, and how you close the drill. For each of the first four, predict which line of `verify.sh` would fail without it. Each script checks its gaps and stops with a message before it changes anything that depends on them; the run below shows the first two checks against the rehearsal's resources, which stay untouched. To rehearse your versions from scratch, run `./cleanup.sh` and repeat the steps with `starter/` in place of `solution/`.

```bash
starter/replicate-storefront.sh
starter/add-origin-group.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ starter/replicate-storefront.sh
== 0. Check the files, the Region and the base
STOP  replication.json: EXERCISE 2 is not done: the rule has no Destination with the bucket arn:aws:s3:::REPLICA_BUCKET.
$ starter/add-origin-group.sh
== 0. Check origin-group.json and find the distribution and the replica
STOP  origin-group.json: EXERCISE 3 is not done: list 403 and the 5xx codes 500, 502, 503 and 504 in StatusCodes.Items, with a matching Quantity.
```

**Expected:** Two STOP lines, one for EXERCISE 2 and one for EXERCISE 3, and nothing changed. Once the gaps are filled, the starter scripts print the same sections as the solution's.

### 10. In your account: build the primary side and the DR layer

In the terminal signed in to your account, check that ap-south-2 is ENABLED (`./enable-region.sh` again) and build the base; the distribution needs a few minutes to deploy. Then run your starter version of the replication script. If versioning was first turned on less than 15 minutes ago, it waits out the rest; open a second terminal (`export AWS_PROFILE=kl-dev`) and add the origin group and the table replica in the meantime. Each script waits for its own change: the distribution to deploy, the replica to become ACTIVE.

```bash
# terminal 1
./enable-region.sh
./base.sh
starter/replicate-storefront.sh
# terminal 2, while terminal 1 waits for versioning
starter/add-origin-group.sh
starter/add-table-replica.sh
```

*Illustrative (not run): Needs a real AWS account with ap-south-2 enabled; the requests, storage and replicated writes from here on are billed (a few US cents in all).*

**Expected:** The same sections as the rehearsal with real names: a d….cloudfront.net domain, an `index.html` replicated within seconds to a few minutes, and a replica ACTIVE after several minutes. Open `https://<domain>/` in a browser: the page says it was served by the Mumbai bucket.

### 11. In your account: run the drill in two terminals

Terminal 1 runs the probe for up to 20 minutes and shows every line. In terminal 2, let it run for two minutes, cut Mumbai off, and watch terminal 1 while you decide, as you would in an incident: is it really Mumbai, is the replica healthy, who approves? Then fail over, let Hyderabad serve for at least two minutes, fail back, and stop the probe with `Ctrl+C`. Reload the storefront page during the failure: it now says it was served by the Hyderabad replica.

```bash
# terminal 1
./probe.sh
# terminal 2, about two minutes later
./fail-primary.sh
./failover-orders.sh      # when you have decided
./failback.sh             # after at least two minutes in Hyderabad
```

*Illustrative (not run): Needs a real AWS account; the rehearsal of the same scripts is the drill step above.*

**Expected:** In terminal 1, `web 200 mumbai` turning into `web 200 hyderabad` within a few seconds of the deny (S3 can take a moment to apply a new bucket policy), slower answers from Hyderabad because CloudFront asks Mumbai first every time, `order ap-south-1 fail … no-connection` until your switch, then `order ap-south-2 ok`, and `order ap-south-1 ok` again after the failback.

### 12. In your account: measure, write the failback plan and keep the record

Run `measure.sh` with no argument: it reads ReplicationLatency (real datapoints now), computes both objectives and writes the record with your plan from `starter/failback-plan.md`. Compare your numbers with the sample and with the targets in lesson 13.2 (High availability and disaster recovery): an RPO of 15 minutes and an RTO of an hour for orders, a day and 15 minutes for the storefront. Edit the plan whenever you like and run `measure.sh` again; the evidence does not change, so neither do the numbers. Copy the record into your P3 README: a measured RTO and RPO is a stronger interview answer than a design.

```bash
./measure.sh
cat ~/aws-course/m13-drill/drill-record.md
```

*Illustrative (not run): Needs a real AWS account; the rehearsal ran the same script against AWS Emulator.*

**Expected:** a ReplicationLatency datapoint for each five-minute period of the drill, an orders RTO close to your decision time, an orders RPO of a second or two (with any lost orders named), a storefront RTO of 0 and an RPO of a few seconds, and the record with your plan. Run `./verify.sh` next.

### 13. Optional extension, part 1 (any plan): test an SCP before you attach it

The extension proves in a real organisation what lesson 13.3 (Multi-account governance) taught: an SCP caps what even an administrator in a member account can do. Its policy, `extension/kl-region-guardrail.json`, is the Region guardrail from that lesson: deny every action outside ap-south-1 and ap-south-2, except for global services such as IAM and CloudFront. Test it first with the IAM policy simulator, which needs no organisation, so this part is safe on the Free plan and runs in the emulator. The simulator treats the SCP as one more policy next to an administrator's `Allow *`; for a deny-list guardrail the verdict is the same as in a real organisation, because an explicit deny wins wherever it is written.

```bash
extension/test-scp.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ extension/test-scp.sh
kl-region-guardrail.json: 407 characters without white space (an SCP may have up to 10,240)
PASS  dynamodb:ListTables        ap-south-1  allowed       decided by PolicyInputList.1
PASS  dynamodb:ListTables        ap-south-2  allowed       decided by PolicyInputList.1
PASS  dynamodb:ListTables        us-west-2   explicitDeny  decided by PolicyInputList.2
PASS  ec2:RunInstances           us-east-1   explicitDeny  decided by PolicyInputList.2
PASS  iam:CreateRole             us-east-1   allowed       decided by PolicyInputList.1
PolicyInputList.1 is the administrator policy, PolicyInputList.2 the SCP.
All five decisions match: the guardrail denies other Regions and leaves IAM, a global service, alone.
```

**Expected:** Five PASS lines: DynamoDB allowed in both Indian Regions, DynamoDB in us-west-2 and EC2 in us-east-1 denied by the second policy (the SCP), and `iam:CreateRole` allowed because IAM is exempt.

### 14. Optional extension, part 2 (Paid plan only): create the organisation and prove the denial

**Paid plan only.** Creating an organisation makes your account its management account. That moves a Free plan account to the Paid plan immediately and permanently, and the account can no longer use or earn Free Tier credits: every charge goes to your card, and the account no longer closes when the Free plan ends. Skip this step unless you have accepted that; nothing else in the course needs it. AWS Organizations, the SCP and an empty member account cost nothing in themselves.

`create-org.sh` shows your plan first (GetAccountPlanState) and stops unless you set `I_ACCEPT_PAID_PLAN=yes`. It creates the organisation, enables SCPs on the root, creates the member account `kl-dr-sandbox` with an email address no other AWS account uses, creates the SCP and attaches it to that account only, never to the root. A member account is needed because SCPs never restrict the management account. `prove-deny.sh` assumes `OrganizationAccountAccessRole` in the member account, an administrator role, and shows one allowed and one denied call; every call only lists. `cleanup-org.sh` deletes the SCP and closes the member account, which shows as CLOSED for 90 days; the organisation stays, at no charge, and the account stays on the Paid plan whatever you delete.

```bash
cd extension
MEMBER_EMAIL=you+kl-dr-sandbox@example.com I_ACCEPT_PAID_PLAN=yes ./create-org.sh
./prove-deny.sh
./cleanup-org.sh
```

*Illustrative (not run): Paid plan only, and not run in the build: AWS Emulator returns NotImplemented for CreateAccount, EnablePolicyType and CreatePolicy.*

**Expected:** `prove-deny.sh` prints the member account's assumed-role ARN, "allowed: dynamodb:ListTables in ap-south-1", then "denied: dynamodb:ListTables in us-west-2" with an AccessDeniedException that ends "with an explicit deny in a service control policy", and confirms that your own management account session is not restricted.

## Verify

`verify.sh` checks the DR layer (ap-south-2 enabled; versioning on both buckets; the replica bucket in ap-south-2, private; the replication rule with its destination and role; `index.html` COMPLETED in Mumbai and REPLICA in Hyderabad with the same version ID), the origin group (s3-mumbai first, s3-hyderabad second, failover on 403 and the four 5xx codes, both behaviours on the group, s3-hyderabad signed by the origin access control, the replica's bucket policy for this distribution only), the kl-orders replica (ACTIVE in ap-south-2, tagged), and the drill: the failback finished and the storefront answers from the Mumbai bucket again, the last order written in Hyderabad is readable in Mumbai, `drill-result.json` holds all four values, the record shows the same values, and its failback plan has at least four numbered steps and no open EXERCISE. Here it ran against the emulator after the rehearsal; in your account, run it after `measure.sh`.

```bash
./verify.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
PASS  ap-south-2 is enabled for this account
PASS  kl-storefront-f1d588 (ap-south-1): versioning Enabled
PASS  kl-storefront-dr-f1d588: in ap-south-2, versioning Enabled, Block Public Access on
PASS  replication rule on kl-storefront-f1d588: Enabled, to arn:aws:s3:::kl-storefront-dr-f1d588, role kl-s3-replication-role (delete markers: Disabled)
PASS  index.html: source COMPLETED, replica REPLICA, same version ID
PASS  origin group kl-storefront-failover: primary s3-mumbai, secondary s3-hyderabad, fails over on 403,500,502,503,504
PASS  the default and /drill/* behaviours send requests to kl-storefront-failover
PASS  origin s3-hyderabad: kl-storefront-dr-f1d588.s3.ap-south-2.amazonaws.com, signed by kl-storefront-oac
PASS  distribution EHVH9DCDC7A3F3 is deployed
PASS  replica bucket policy: only distribution EHVH9DCDC7A3F3 may read
PASS  kl-orders: replica in ap-south-2 ACTIVE
PASS  the replica carries the lab tags (lab=m13), so the sweep finds it
PASS  failback finished: Mumbai serves again and orders go to ap-south-1
PASS  the storefront answers 200 through CloudFront from the Mumbai bucket (x-amz-replication-status: COMPLETED)
PASS  ORD-2026-900083, written in ap-south-2 during the failover, is in ap-south-1
PASS  drill-result.json: RTO and RPO computed for the orders and the storefront
INFO  orders: RPO 0:00:01 (target 900 s), RTO 0:00:20 (target 3600 s)
INFO  storefront: RPO 0:00:06 (target 86400 s), RTO 0:00:00 (target 900 s)
PASS  drill-record.md shows the measured RTO and RPO of both components
PASS  drill-record.md has a failback plan of 7 numbered steps
All checks passed.
```

## If something goes wrong

- **`replicate-storefront.sh` waits and then stops with "has not reached kl-storefront-dr-… in 15 minutes", and `head-object` on the source shows `ReplicationStatus` PENDING or FAILED.** Cause: FAILED means S3 could not use the role: the role policy names other buckets, its trust policy lacks `s3.amazonaws.com`, or versioning is off on the replica. No status at all means the object was written before the rule existed, because live replication ignores older objects. Fix: Compare `aws iam get-role-policy --role-name kl-s3-replication-role --policy-name kl-storefront-replication` and `aws s3api get-bucket-replication --bucket kl-storefront-$KL_SUFFIX` with the solution files, check versioning on both buckets, then run the script again: it writes the site files once more, and only new versions replicate.
- **After `fail-primary.sh` the probe shows `web 403 -` (or 502) instead of `web 200 hyderabad`, and the storefront page in the browser shows an error.** Cause: CloudFront did not fail over, or failed over to a bucket that also refused it: 403 is missing from the failover codes (EXERCISE 3), the `/drill/*` behaviour still points at s3-mumbai instead of the group, or the replica bucket's policy names another distribution. Fix: End the drill first with `./failback.sh`. Then run `./verify.sh`, whose origin group and behaviour lines name the problem; correct `origin-group.json` and run `add-origin-group.sh` again (it rebuilds the group and the replica's policy and waits for the deployment). Start a new drill afterwards: the probe archives the old evidence.
- **`measure.sh` prints an orders RTO of "not measured", or `verify.sh` fails with "drill-result.json lacks a computed RTO or RPO".** Cause: A phase of the drill was too short or missing: fewer than 30 probe writes in a row succeeded after the failover (failback came too soon, or the probe was stopped), the probe was not running when `fail-primary.sh` cut Mumbai off, or `failover-orders.sh` never ran. Fix: Read the log with the `awk` line from the drill step to see which phase is missing. Run a new drill: start `./probe.sh` (it archives the finished drill in `~/aws-course/m13-drill/archive/`), wait two minutes, and give Hyderabad at least two minutes before `./failback.sh`.

## Clean up

`cleanup.sh` removes the replicas first and then the rest. It stops a probe that still runs and ends a drill that is still on, then puts the distribution back to one origin (the group and s3-hyderabad removed, both behaviours on s3-mumbai) and disables it, deletes the replication rule, the replica bucket with every version and delete marker, the role, and the kl-orders replica in ap-south-2, waiting until DynamoDB has deleted that table. Then it deletes the distribution once the change is deployed, the origin access control, the storefront bucket with every version, and `kl-orders` if this lab created it (tag `lab=m13`), and ends with the sweep. In your account DynamoDB keeps `kl-orders` for 24 hours after its replica was added, so the first run says when to run it again and the sweep reports the table until then; it costs nothing while it waits. `REPLICAS_ONLY=1 ./cleanup.sh` stops after the replicas and keeps the storefront in Mumbai as it was before the drill. The opt-in Region stays enabled, at no charge, and `~/aws-course/m13-drill` with the drill record stays on purpose. Then `verify.sh --after-cleanup` checks that no replica is left. Here both ran against the emulator after `verify.sh`.

```bash
./cleanup.sh
./verify.sh --after-cleanup
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ ./cleanup.sh
== 0. Stop the probe and end a drill that is still on
no probe running
== 1. Replicas: the distribution back to one origin, and disabled
distribution EHVH9DCDC7A3F3: origin group and s3-hyderabad removed, disabled; deploying (usually a few minutes)
== 2. Replicas: the replication rule, the replica bucket and the replication role
deleted the replication rule of kl-storefront-f1d588
deleted bucket kl-storefront-dr-f1d588 (ap-south-2) and its 8 object version(s) and delete marker(s)
deleted role kl-s3-replication-role
== 3. Replicas: the kl-orders replica in ap-south-2
deleting the kl-orders replica in ap-south-2 (DynamoDB deletes that table and its data; a few minutes)
the kl-orders replica in ap-south-2 is gone after 12 s
== 4. The distribution and the origin access control
deleted distribution EHVH9DCDC7A3F3
deleted origin access control EELFBOJTQZNKL2
== 5. The storefront bucket
deleted bucket kl-storefront-f1d588 (ap-south-1) and its 11 object version(s) and delete marker(s)
== 6. kl-orders in ap-south-1
deleted kl-orders
kept the drill's evidence and record in ~/aws-course/m13-drill
== 7. The sweep
KiranaLoop sweep: 2026-12-27 09:16 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE

PASS: nothing billable found in 126 checks.
$ ./verify.sh --after-cleanup
PASS  no replica bucket kl-storefront-dr-* is left
PASS  kl-orders has no replica (the table is deleted)
PASS  no kl-orders table in ap-south-2
PASS  the distribution "kl-storefront (lab m13)" is deleted, so no origin group points at Hyderabad
PASS  no role kl-s3-replication-role
PASS  the drill record is kept: ~/aws-course/m13-drill/drill-record.md
All checks passed.
```

## Reflection

Your orders' RTO was mostly the time you took to decide. What would you automate so that the order API fails over without waiting for a person (a Route 53 health check, an ARC routing control, an alarm that pages and opens the runbook), and what could go wrong if a flapping health check moved KiranaLoop between Mumbai and Hyderabad every few minutes during the evening rush, with writes landing in both Regions?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
