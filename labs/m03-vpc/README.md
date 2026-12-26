# Lab 3: Build the KiranaLoop VPC

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 3 · VPC networking  
**Time:** about 60 minutes  
**Portfolio project:** P1 (M3 network)

> **Hourly-billed resources.** Two interface endpoints (ssm and ssmmessages, USD 0.013 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/privatelink/pricing/) each per hour in one AZ), a t4g.micro instance (USD 0.0056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/ec2/pricing/on-demand/) per hour) and its 8 GB gp3 volume are billed from the moment they exist, and each Reachability Analyzer analysis costs USD 0.1 per analysis (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/). On the Free plan these come out of your credits. Run `cleanup.sh` before you stop for the day. Set a timer for 50 minutes and clean up before it ends.

## Goal

Build the network the rest of the course runs in, with the CLI so that every resource is something you created on purpose: kl-vpc across two AZs with public, private and isolated subnets, route tables that make each tier what it is, the three-tier security groups, and a private instance with no public address that you reach through Session Manager and that reads S3 through a gateway endpoint, with no NAT gateway anywhere.

## Done when

The instance lists the lab bucket through the gateway endpoint, the private route table shows the S3 prefix list route, Reachability Analyzer reports no path from the internet to port 8080, and after `cleanup.sh` the sweep is clean.

## How this lab was tested

Tested on 24 and 25 December 2026 in the build sandbox, which has no AWS account. Against AWS Emulator 1.0.1367: `solution/build-vpc.sh` (twice, to confirm it reuses what exists), `verify.sh` with the instance checks skipped, and `cleanup.sh` (twice), with the outputs shown on this page. The emulator implements the EC2 control plane, endpoints, Systems Manager registration and Reachability Analyzer, but runs no real instance: the Session Manager shell and the S3 listing from inside the instance need your account and were not run. All scripts pass `bash -n`.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep) and, to open a shell on the instance, the Session Manager plugin for the AWS CLI installed in WSL 2. Work in `labs/m03-vpc`. `starter/build-vpc.sh` has three EXERCISE gaps; `solution/build-vpc.sh` is complete.

*Diagram (shown in the course app): What you build.* kl-vpc 10.20.0.0/16 spans ap-south-1a and ap-south-1b. Public subnets 10.20.0.0/24 and 10.20.1.0/24 route 0.0.0.0/0 to the internet gateway. Private subnets 10.20.10.0/24 and 10.20.11.0/24 have only the local route and the S3 prefix-list route to the gateway endpoint. Isolated subnets 10.20.20.0/24 and 10.20.21.0/24 have only the local route. The instance kl-m03-app runs in the private subnet in ap-south-1a with no public IP; Session Manager reaches it through the ssm and ssmmessages interface endpoints in the same subnet; it reads the lab bucket through the S3 gateway endpoint.

## Steps

### 1. Rehearse the whole build against AWS Emulator

Point a terminal at the emulator (`source ../tools/emulator-env.sh`) and run the solution once, end to end. Each section prints the IDs it created; read them against the diagram. Then run it again: it finds everything by name and tag and creates nothing new.

```bash
IAM_WAIT=1 solution/build-vpc.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
$ IAM_WAIT=1 solution/build-vpc.sh
== VPC kl-vpc
vpc-0000000000000009f
== Subnets
public subnet-000000000000000a7 subnet-000000000000000a9
private subnet-000000000000000ab subnet-000000000000000ad
isolated subnet-000000000000000af subnet-000000000000000b1
== Internet gateway and route tables
igw igw-000000000000000b3
public rtb-000000000000000b4 (0.0.0.0/0 -> igw)
private rtb-000000000000000b7 (local + S3 endpoint)
isolated rtb-000000000000000ba (local only)
== Security groups
kl-alb-sg sg-000000000000000bd
kl-app-sg sg-000000000000000bf
kl-db-sg sg-000000000000000c1
kl-vpce-sg sg-000000000000000c3
== VPC endpoints
vpce-000000000000000c9
vpce-000000000000000cb
vpce-000000000000000d0
== Bucket kl-m03-000000000000
s3://kl-m03-000000000000/hello.txt
== Instance role kl-m03-instance-role
arn:aws:iam::000000000000:role/kl-m03-instance-role
arn:aws:iam::000000000000:instance-profile/kl-m03-instance-profile
== Instance kl-m03-app
i-02d9f3a114f1bcdb0	t4g.micro	ap-south-1a	10.20.10.6	none
== Done. Session Manager needs a few minutes after first boot: run ./verify.sh, then connect with
aws ssm start-session --target i-02d9f3a114f1bcdb0
```

**Expected:** Sections for the VPC, six subnets, the internet gateway and three route tables, four security groups, three endpoints, the bucket, the instance role and finally the instance with "none" as its public IP.

### 2. Check it against the emulator

Run `verify.sh` with the instance checks skipped (the emulator has no real operating system to run commands in). Every network check should pass, including the Reachability Analyzer analysis, which the emulator does implement.

```bash
SKIP_INSTANCE_CHECKS=1 ./verify.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
PASS  kl-vpc is 10.20.0.0/16
PASS  DNS hostnames enabled (needed for private DNS on interface endpoints)
PASS  six subnets: public, private and isolated in two AZs
PASS  public route table sends 0.0.0.0/0 to the internet gateway
PASS  private route table: pl-1658e706 (S3) -> gateway endpoint
PASS  private route table has no internet route
PASS  isolated route table has only the local route
PASS  no NAT gateway in kl-vpc
PASS  kl-app-sg accepts only 8080 from kl-alb-sg
PASS  interface endpoint ssm is available with private DNS
PASS  interface endpoint ssmmessages is available with private DNS
PASS  instance i-02d9f3a114f1bcdb0 has no public IP
PASS  instance is in the private subnet kl-private-1a
SKIP  Session Manager registration and the S3 listing from the instance
PASS  Reachability Analyzer: no path from the internet to port 8080 (NO_ROUTE_TO_DESTINATION)
All checks passed.
```

**Expected:** PASS lines for the VPC, subnets, the three route tables, no NAT gateway, kl-app-sg, both interface endpoints, the instance and Reachability Analyzer, one SKIP line, then "All checks passed."

### 3. Complete the three exercises

In `starter/build-vpc.sh`, fill the gaps: the isolated route table (EXERCISE 1), the rule that lets the app tier reach the interface endpoints (EXERCISE 2), and the S3 gateway endpoint (EXERCISE 3). Predict what would break without each one before you write it: which check in `verify.sh` would fail, and what would the instance experience?

**Expected:** `bash -n starter/build-vpc.sh` prints nothing, and a run against the emulator ends with the instance line.

### 4. Build it in your account

Open a fresh terminal (not pointed at the emulator), sign in, and run your version. Start the lab timer now: the endpoints and the instance are billed by the hour. Add `EC2MESSAGES=1` only if you use an AMI with an SSM Agent older than 3.3.40.0; the current Amazon Linux 2023 image does not need it.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
starter/build-vpc.sh
```

*Illustrative (not run): Needs a real AWS account; billed by the hour from here on.*

**Expected:** The same sections with real IDs, ending with the start-session command for your instance.

### 5. Open a shell without SSH and read S3 without NAT

Wait three to five minutes after the instance starts, then connect. Inside the shell, check that the instance has no route to the internet and that S3 still works, because its traffic follows the prefix-list route to the gateway endpoint.

```bash
aws ssm start-session --target "$(aws ec2 describe-instances --filters Name=tag:Name,Values=kl-m03-app Name=instance-state-name,Values=running --query 'Reservations[0].Instances[0].InstanceId' --output text)"
# inside the instance:
ip route
curl -sS -m 5 https://checkip.amazonaws.com || echo "no internet: as designed"
aws s3 ls "s3://kl-m03-$(aws sts get-caller-identity --query Account --output text)/" --region ap-south-1
exit
```

*Illustrative (not run): Needs a running instance in a real account and the Session Manager plugin.*

**Expected:** `ip route` shows only the VPC router as default gateway; the curl times out ("no internet: as designed"); `aws s3 ls` lists hello.txt. This is the first part of Done.

### 6. Prove it with verify.sh and Reachability Analyzer

Run the full check. It also asks Session Manager to run `aws s3 ls` on the instance and starts one Reachability Analyzer analysis from the internet gateway to the instance on port 8080 (billed per analysis).

```bash
./verify.sh
```

*Illustrative (not run): Needs a real AWS account with the instance running.*

**Expected:** All PASS lines, including "the instance lists s3://kl-m03-… through the gateway endpoint" and "Reachability Analyzer: no path from the internet to port 8080". Together with the route table check, this is the second and third part of Done.

## Verify

`verify.sh` checks the VPC and its DNS attributes, the six subnets and their AZs, the three route tables (public default route to the internet gateway, the S3 prefix-list route and no default route in the private table, only the local route in the isolated table), that there is no NAT gateway, that kl-app-sg accepts only 8080 from kl-alb-sg, both interface endpoints with private DNS, the instance's subnet and missing public IP, Session Manager registration, the S3 listing from the instance, and Reachability Analyzer. `SKIP_INSTANCE_CHECKS=1` and `SKIP_REACHABILITY=1` turn off the last checks when you only want to look at the network.

```bash
./verify.sh
```

*Illustrative (not run): The full check needs a real instance; the emulator run with SKIP_INSTANCE_CHECKS=1 is in step 2.*

## If something goes wrong

- **`aws ssm start-session` says the target is not connected, or verify.sh reports Session Manager status None.** Cause: The agent on the instance cannot reach Systems Manager: the endpoints are still pending, private DNS is off, kl-vpce-sg does not accept 443 from kl-app-sg, or the instance profile was not attached at launch. Fix: Wait five minutes after boot, then check the endpoints are available with private DNS and the kl-vpce-sg rule exists (EXERCISE 2). If the instance profile was missing, terminate the instance and run the build again; it launches a new one.
- **`aws s3 ls` on the instance hangs and times out.** Cause: No route to S3: the gateway endpoint is missing or not associated with kl-rtb-private (EXERCISE 3). With no NAT gateway there is no other way out. Fix: Check `aws ec2 describe-route-tables` for the pl-… route in kl-rtb-private, create the endpoint, and run the command again (open connections may need a retry after the route appears).
- **`cleanup.sh` stops with DependencyViolation on a security group or the VPC.** Cause: Something still uses it: usually interface endpoint network interfaces still being deleted, or an instance still shutting down. Fix: Wait a minute and run `cleanup.sh` again: it is idempotent, retries security group deletion, and waits for the endpoints and the instance to be gone before deleting subnets and the VPC.

## Clean up

`cleanup.sh` finds everything by name and tag, so it works even if you closed the terminal. It terminates the instance and waits, deletes the Reachability Analyzer paths and analyses, the instance role and profile, the endpoints (and waits for their network interfaces to go), the security groups in reference order, subnets, route tables, the internet gateway, the VPC and the bucket, and ends with the sweep. Here it ran against the emulator after the build.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-26 against AWS Emulator):

```text
i-02d9f3a114f1bcdb0
terminated i-02d9f3a114f1bcdb0
deleted Reachability Analyzer path nip-000000000000000d9
deleted role and instance profile kl-m03-instance-*
deleted VPC endpoints vpce-000000000000000c9	vpce-000000000000000cb	vpce-000000000000000d0
deleted security group kl-vpce-sg
deleted security group kl-db-sg
deleted security group kl-app-sg
deleted security group kl-alb-sg
deleted subnets
deleted route tables
deleted internet gateway igw-000000000000000b3
deleted kl-vpc vpc-0000000000000009f
deleted bucket kl-m03-000000000000
KiranaLoop sweep: 2026-12-26 13:55 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 64 checks.
```

## Reflection

The instance reached S3 with no NAT gateway, but it cannot download a package from a public mirror. Name two ways to give it that ability, what each costs per month in this design, and which one you would choose for KiranaLoop's production app tier.

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
