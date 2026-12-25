# Lab 5: Run the catalogue service on an Auto Scaling group behind kl-alb

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 5 · EC2, Auto Scaling and purchase options  
**Time:** about 60 minutes  
**Portfolio project:** P1 (M5 compute)

> **Hourly-billed resources.** kl-alb bills from the moment `cdk deploy` creates it: USD 0.024 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/elasticloadbalancing/pricing/) per hour plus load balancer capacity units (USD 0.0080 per LCU-hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/elasticloadbalancing/pricing/) per LCU-hour), and USD 0.0050 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) per hour for each of its two public IPv4 addresses. The three interface endpoints cost USD 0.013 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/privatelink/pricing/) each per hour, and every t4g.small instance USD 0.011 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/ec2/pricing/on-demand/) per hour plus its gp3 volume, two to four of them. T4g instances run in unlimited mode by default, so CPU above the baseline during the load test is billed as surplus credits if the instance is terminated before it earns them back: a small amount here ([unlimited mode pricing](https://aws.amazon.com/ec2/pricing/on-demand/)). Terminating an instance by hand does not stop the bill, because the group launches a replacement: run `cleanup.sh`, which deletes the group first. On the Free plan these charges come out of your credits. Set a timer for 50 minutes and clean up before it ends.

## Goal

Run the KiranaLoop catalogue service, the Java 25 JAR from `labs/shared/catalogue-service`, on a fleet that heals and scales by itself, built by hand with the CLI so that every setting is one you chose. You write the launch template kl-catalogue-lt and the user data that installs Amazon Corretto 25 with no internet access, create the Auto Scaling group kl-catalogue-asg across two AZs behind kl-alb with ELB health checks and the launch lifecycle hook kl-launch-ready, and attach the target tracking policy kl-cpu-50. Then you push the CPU from WSL 2 until the group scales out and back in, and roll out version 1.5.0 with an instance refresh while a probe counts every failed request.

## Done when

The activity history of kl-catalogue-asg shows kl-cpu-50 changing the desired capacity from 2 to 4 during the load test and from 4 back to 2 about a quarter of an hour after it. The instance refresh to launch template version 2 ends `Successful`, the probe sees only 200 responses, and `verify.sh` finds both scaling activities and, for the refresh window, requests with zero load balancer 5xx and zero target 5xx responses on kl-alb. After `cleanup.sh` the sweep is clean.

## How this lab was tested

Tested on 25 December 2026 in the build sandbox, which has no AWS account. Run locally: the Maven build of the catalogue service, the service on port 18080 with `curl`, KlLoad at 10 requests a second (the service used one core, as the arithmetic predicts) and oha 1.17.0 at the same rate. The user data ran with stand-ins for dnf, systemd and the instance metadata service against AWS Emulator 1.0.1367: it read the bucket name from Parameter Store, copied the JAR, started the service, saw `/health` answer and completed kl-launch-ready with CONTINUE; with a missing JAR its ERR trap reported ABANDON and the group replaced the instance. The AL2023 claim was checked against the ap-south-1 repository itself: its mirror list, the repository file in amazon-linux-repo-s3 2023.9.20251208 (the S3 bucket al2023-repos-ap-south-1-de612dc2) and java-25-amazon-corretto-headless 25.0.5.1.2 for aarch64 in its metadata. Against AWS Emulator, which runs EC2, Auto Scaling, load balancer and CloudWatch control planes and judges target health from the security group rules: `base-emulator.sh` (twice), `solution/build-asg.sh` (twice), `starter/build-asg.sh` (it stopped at each exercise in turn), `emulator-hooks.sh` (also with the S3 route removed, when it reports ABANDON), `solution/roll-out.sh`, `verify.sh`, both checkpoint scripts and `cleanup.sh` (twice). The outputs on this page come from the example runner. `tools/cdk-check.sh` passed for base-cdk: eight unit tests and `cdk synth` with cdk-nag, with a written reason for every acknowledgement. All scripts pass `bash -n`; shellcheck is not installed in the sandbox. Not run, because they need a real account: `cdk deploy`, real boots, CPU metrics and target tracking alarms (the emulator never evaluates them), Session Manager, and traffic through kl-alb during a refresh.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep) and `jq` and `curl` in WSL 2. Java 25 and Maven build the catalogue service and run KlLoad, the lab's load generator; to deploy base-cdk you also need the AWS CDK CLI (`npm install -g aws-cdk`, then check `cdk --version`). Work in `labs/m05-asg`. The files in `starter/` have five EXERCISE gaps; `solution/` is complete.

**What is ready-made, and why.** `base-cdk/` deploys what earlier modules taught: kl-vpc with public subnets for the load balancer and isolated app subnets (10.20.10.0/24 and 10.20.11.0/24) with no route out of the VPC; kl-alb with an HTTP listener that forwards to kl-catalogue-tg (instance targets on 8080, `/health` every 10 seconds, two checks either way, 30 seconds of draining); the security groups kl-alb-sg, kl-app-sg and kl-vpce-sg; the JAR bucket kl-artifacts-<suffix>, with its name in the parameter /kl/catalogue/artifact-bucket; and the instance profile kl-app-role. You build what this module teaches: the launch template, the Auto Scaling group, its target tracking scaling policy and the instance refresh.

**No NAT gateway.** The instances need four things from outside their subnets: packages (Amazon Corretto 25), the JAR, Parameter Store, and the Auto Scaling API for the lifecycle hook. A NAT gateway would carry all four for USD 0.056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) per hour plus USD 0.056 per GB processed (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) per GB. Here a free S3 gateway endpoint carries the packages and the JAR, and an interface endpoint each for ssm, ssmmessages and autoscaling carries the API calls. The packages part works because AL2023 on EC2 reads its repositories from an S3 bucket in its own Region: the repository file in the AMI (package amazon-linux-repo-s3) points dnf at al2023-repos-ap-south-1-de612dc2, which the gateway endpoint reaches with no internet access. Its endpoint policy allows that bucket and the JAR bucket and nothing else. (AL2023 containers install amazon-linux-repo-cdn instead, which uses cdn.amazonlinux.com and needs the internet.) The interface endpoints sit in the first AZ only, which costs USD 0.039 (ap-south-1 prices checked 2026-12-23) an hour, half of one per AZ; instances in the second AZ reach them across the AZ boundary. Production puts every endpoint in every AZ it uses, so that losing one AZ cannot cut the others off.

*Diagram (shown in the course app): What you build.* You, in WSL 2, send HTTP requests on port 80 to kl-alb in the public subnets of kl-vpc in ap-south-1. kl-alb forwards each request on port 8080 to one of the kl-catalogue instances of the Auto Scaling group kl-catalogue-asg, one in each isolated app subnet (ap-south-1a and ap-south-1b); the group launches and terminates the instances, between two and four of them. At boot each instance reaches the AL2023 package repositories and the JAR bucket in S3 through the S3 gateway endpoint, and Parameter Store, Auto Scaling (for the launch lifecycle hook) and Session Manager through interface endpoints in the first AZ. CloudWatch alarms owned by the target tracking policy kl-cpu-50 tell the group when to change its desired capacity. There is no NAT gateway.

**Two decisions to notice.** First, an instance counts only once it can serve. The group uses ELB health checks, so it replaces an instance whose service dies, not only one whose hardware fails, and the hook kl-launch-ready holds each new instance in `Pending:Wait` until its user data has seen `/health` answer and called `complete-lifecycle-action` with CONTINUE. If any command in the user data fails, it reports ABANDON at once and the group replaces the instance (lesson 5.4 (Auto Scaling groups and placement) explains the states).

Second, the load generator. These tools were checked for WSL 2 (Ubuntu 24.04) on 25 December 2026. **oha** 1.17.0 is one static binary from its GitHub releases; it sends at a fixed total rate (`-q`), shows progress and ends with a status-code summary. The lab uses it, and it ran in the build sandbox. **hey** is in Ubuntu's universe archive (`sudo apt install hey`, version 0.1.4), but its rate flag counts per worker and it reports only at the end. **k6** (2.4, from Grafana's apt repository) runs JavaScript scenarios with arrival-rate executors, which is more than this lab needs. The fallback needs no install: **KlLoad** (`load/KlLoad.java`), a single-file Java 25 program in this lab. The roll-out uses it as a probe, because every ten seconds it prints which versions answered and how many requests failed.

## Steps

### 1. Build the service and measure what one request costs

Everything in this lab follows from one number: the CPU that one request costs. `/api/work?ms=100` keeps one vCPU busy for 100 ms, so ten such requests a second keep one vCPU busy all the time. Build the JAR that the instances will download, start it on port 18080 (8080 is often taken on a developer laptop by Tomcat or Jenkins), and let KlLoad send ten requests a second for 20 seconds. KlLoad sends at a fixed rate whatever the answers do, as real users do; `ps -o times=` reads the CPU seconds the service has used so far.

```bash
(cd ../shared/catalogue-service && mvn -q package)
ls -l ../shared/catalogue-service/target/kl-catalogue.jar | awk '{ print $5 " bytes", $NF }'
PORT=18080 java -jar ../shared/catalogue-service/target/kl-catalogue.jar & APP=$!
sleep 2
curl -s localhost:18080/health; echo
curl -s localhost:18080/api/info; echo
curl -s -i localhost:18080/api/products/PR-ATTA-5KG | tr -d '\r' | grep -iE '^(HTTP|x-kl-version)|^\{'
BEFORE=$(ps -o times= -p "$APP")
java load/KlLoad.java --url "http://localhost:18080/api/work?ms=100" --rate 10 --seconds 20 --every 5
echo "CPU seconds used by the service in those 20 seconds: $(( $(ps -o times= -p "$APP") - BEFORE ))"
kill "$APP"; wait "$APP" 2>/dev/null || echo "service stopped"
```

Output (real, ran 2026-12-25 locally):

```text
$ (cd ../shared/catalogue-service && mvn -q package)
$ ls -l ../shared/catalogue-service/target/kl-catalogue.jar | awk '{ print $5 " bytes", $NF }'
8546 bytes ../shared/catalogue-service/target/kl-catalogue.jar
$ PORT=18080 java -jar ../shared/catalogue-service/target/kl-catalogue.jar & APP=$!
$ sleep 2
kl-catalogue 1.0.0 listening on port 18080
$ curl -s localhost:18080/health; echo
ok
$ curl -s localhost:18080/api/info; echo
{"service":"kl-catalogue","version":"1.0.0","host":"ip-10-141-125-99.us-east-1.compute.internal","az":"local","uptimeSeconds":2,"requestsServed":1}
$ curl -s -i localhost:18080/api/products/PR-ATTA-5KG | tr -d '\r' | grep -iE '^(HTTP|x-kl-version)|^\{'
HTTP/1.1 200 OK
X-kl-version: 1.0.0
{"id":"PR-ATTA-5KG","name":"Whole wheat atta","unit":"5 kg bag","priceInr":265.00,"category":"staples"}
$ BEFORE=$(ps -o times= -p "$APP")
$ java load/KlLoad.java --url "http://localhost:18080/api/work?ms=100" --rate 10 --seconds 20 --every 5
KlLoad: GET http://localhost:18080/api/work?ms=100 at 10.0 requests per second for 20 s
07:36:48  sent 50  2xx 49  4xx 0  5xx 0  no answer 0  p50 103 ms  p95 103 ms  versions 1.0.0=49
07:36:53  sent 50  2xx 50  4xx 0  5xx 0  no answer 0  p50 103 ms  p95 103 ms  versions 1.0.0=50
07:36:58  sent 50  2xx 50  4xx 0  5xx 0  no answer 0  p50 102 ms  p95 103 ms  versions 1.0.0=50
07:37:03  sent 50  2xx 50  4xx 0  5xx 0  no answer 0  p50 102 ms  p95 103 ms  versions 1.0.0=50
Total: sent 201  2xx 201  4xx 0  5xx 0  no answer 0  p50 102 ms  p95 103 ms  versions 1.0.0=201
5xx or no answer: 0
$ echo "CPU seconds used by the service in those 20 seconds: $(( $(ps -o times= -p "$APP") - BEFORE ))"
CPU seconds used by the service in those 20 seconds: 20
$ kill "$APP"; wait "$APP" 2>/dev/null || echo "service stopped"
service stopped
```

**Expected:** `ok`, version 1.0.0 (nothing set APP_VERSION), the atta product with its X-KL-Version header, four KlLoad lines of about 50 requests with a median near 100 ms, and about 20 CPU seconds in 20 seconds: one core. Now do the same sum for the fleet. Two t4g.small instances have four vCPUs, so 20 requests a second make 50% average CPU, the target of kl-cpu-50, and the load test's 35 a second make 87.5%.

### 2. Read the user data that every instance runs

This is `solution/user-data.sh`; `build-asg.sh` puts it, base64-encoded, into the launch template. Read it before you rehearse, because in AWS it is the only thing that runs on a new instance. Notice the IMDSv2 token before the first metadata read, the Region taken from the metadata, the ERR trap that reports ABANDON on any failure, dnf and `aws s3 cp` going through the gateway endpoint, and the loop that reports CONTINUE only once `/health` answers on the instance itself. The service runs as a systemd unit with `DynamicUser=yes`, so it never runs as root. lesson 5.1 (Instances, AMIs, user data and IMDSv2) covers user data and cloud-init.

```bash
#!/bin/bash
# kl-catalogue user data for the launch template kl-catalogue-lt. cloud-init runs it once, as root, at first boot;
# its output goes to /var/log/cloud-init-output.log (read it with Session Manager) and to the console output.
set -euo pipefail
APP_VERSION=1.4.0
ASG=kl-catalogue-asg
HOOK=kl-launch-ready

# IMDSv2: get a session token first, then read who and where this instance is
TOKEN=$(curl -sf -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 300')
imds() { curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/$1"; }
INSTANCE_ID=$(imds instance-id)
AZ=$(imds placement/availability-zone)
REGION=$(imds placement/region)
export AWS_DEFAULT_REGION="$REGION"

# Tell Auto Scaling how the boot went: CONTINUE puts the instance in service, ABANDON makes the group replace it.
report() {
  aws autoscaling complete-lifecycle-action --auto-scaling-group-name "$ASG" --lifecycle-hook-name "$HOOK" \
    --instance-id "$INSTANCE_ID" --lifecycle-action-result "$1" || echo "could not report $1 for $HOOK" >&2
}
# Any command below that fails: give up at once instead of waiting for the hook's timeout.
trap 'report ABANDON' ERR

dnf install -y java-25-amazon-corretto-headless
BUCKET=$(aws ssm get-parameter --name /kl/catalogue/artifact-bucket --query Parameter.Value --output text)
mkdir -p /opt/kl
aws s3 cp "s3://$BUCKET/kl-catalogue-$APP_VERSION.jar" /opt/kl/kl-catalogue.jar --only-show-errors

cat > /etc/systemd/system/kl-catalogue.service <<EOF
[Unit]
Description=KiranaLoop catalogue service $APP_VERSION
After=network-online.target
Wants=network-online.target
[Service]
DynamicUser=yes
Environment=PORT=8080 APP_VERSION=$APP_VERSION AZ=$AZ
ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar /opt/kl/kl-catalogue.jar
Restart=on-failure
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now kl-catalogue

# Ready only when the service answers on this instance; give up after two minutes
for attempt in $(seq 1 60); do
  if curl -sf http://localhost:8080/health > /dev/null; then
    trap - ERR
    report CONTINUE
    echo "kl-catalogue $APP_VERSION answered /health after $attempt check(s); reported CONTINUE to $HOOK"
    exit 0
  fi
  sleep 2
done
trap - ERR
echo "kl-catalogue $APP_VERSION did not answer /health within two minutes; reporting ABANDON" >&2
report ABANDON
exit 1
```

*Illustrative (not run): cloud-init runs this as root on each new instance at first boot; the build ran it with stand-ins for dnf, systemd and the metadata service (see "How this lab was tested").*

**Expected:** Three ways a boot ends: CONTINUE once `/health` answers; ABANDON from the trap when a command fails, or after two minutes of silence; and, if the script hangs, the hook's own timeout of 300 seconds with its default result, ABANDON.

### 3. Rehearse in AWS Emulator: create the base

Rehearse first, before anything is billed. Start AWS Emulator in a second terminal (`aws-emulator`), point this one at it with `source ../tools/emulator-env.sh`, and run `base-emulator.sh`. It creates in the emulator what base-cdk deploys in your account, with the same names and tags, and it refuses to run against a real account. In the emulator the load balancer's DNS name is a local address and port; in AWS it looks like kl-alb-1234567890.ap-south-1.elb.amazonaws.com.

```bash
./base-emulator.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ ./base-emulator.sh
== kl-vpc: public and app subnets in two AZs, an internet gateway, no NAT gateway
vpc-0000000000000008f: public subnets subnet-000000000000000a8 subnet-000000000000000ac, app subnets subnet-000000000000000b0 subnet-000000000000000b4
== Security groups kl-alb-sg, kl-app-sg and kl-vpce-sg
kl-alb-sg sg-000000000000000b8, kl-app-sg sg-000000000000000ba, kl-vpce-sg sg-000000000000000bc
== JAR bucket and the parameter /kl/catalogue/artifact-bucket
kl-artifacts-484e000a (Block Public Access on, TLS only), named in /kl/catalogue/artifact-bucket
== VPC endpoints: S3 gateway on the app route tables; ssm, ssmmessages and autoscaling in kl-app-1a
Gateway	com.amazonaws.ap-south-1.s3
Interface	com.amazonaws.ap-south-1.autoscaling
Interface	com.amazonaws.ap-south-1.ssm
Interface	com.amazonaws.ap-south-1.ssmmessages
== kl-alb (HTTP 80) forwarding to kl-catalogue-tg (instances, HTTP 8080, /health)
kl-alb	internet-facing	active	127.0.0.1:36703
kl-catalogue-tg	instance	HTTP	8080	/health	10	2	2
== Instance role and instance profile kl-app-role
kl-app-role: AmazonSSMManagedInstanceCore plus kl-catalogue-boot (read kl-catalogue-*.jar, complete the launch hook)
```

**Expected:** kl-vpc with two public and two app subnets, the three security groups, the bucket and its parameter, one gateway and three interface endpoints, kl-alb `active` with its local address, kl-catalogue-tg with its health check settings, and kl-app-role.

### 4. Rehearse: the launch template, the group and the policy

Read `solution/build-asg.sh` and the files next to it, then run it. Section 2 resolves the public parameter for the newest AL2023 arm64 image and stores the literal AMI ID in version 1, so version 1 means the same image for as long as it exists (lesson 5.4 (Auto Scaling groups and placement) explains why the group must not follow `$Latest`). `launch-template.json` adds t4g.small, kl-app-sg, kl-app-role, IMDSv2 with a hop limit of 1, detailed monitoring (one-minute CPU datapoints, so the policy reacts in minutes) and an encrypted 8 GB gp3 root volume. Section 3 creates the group with ELB health checks and the hook. Its grace period of 120 seconds starts only when an instance goes into service, which the hook delays until `/health` answers, so it only has to cover the first two health checks. Section 4 attaches kl-cpu-50 from `cpu-target.json`.

```bash
solution/build-asg.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ solution/build-asg.sh
== 0. Check the files and find what base-cdk deployed
app subnets subnet-000000000000000b0,subnet-000000000000000b4; kl-app-sg sg-000000000000000ba; kl-catalogue-tg; JAR bucket kl-artifacts-484e000a
== 1. Upload the JAR as kl-catalogue-1.4.0.jar
s3://kl-artifacts-484e000a/kl-catalogue-1.4.0.jar: 8546 bytes
== 2. Launch template kl-catalogue-lt, version 1
created lt-000000000000000d4 with version 1
kl-catalogue 1.4.0	ami-0000001000c7b9790	t4g.small	required	kl-app-role	no key pair
al2023-ami-2023.8.20251104.0-kernel-6.18-arm64	arm64
== 3. Auto Scaling group kl-catalogue-asg: two to four instances in two AZs behind kl-catalogue-tg
created kl-catalogue-asg (health check grace period 120 s)
size 2-4, desired 2, health checks ELB (grace 120 s), template version 1, AZs ap-south-1a,ap-south-1b
kl-launch-ready	autoscaling:EC2_INSTANCE_LAUNCHING	300	ABANDON
== 4. Target tracking policy kl-cpu-50 from cpu-target.json
TargetTracking-kl-catalogue-asg-AlarmHigh-<id>: CPUUtilization > 50.0 for 3 x 60 s
TargetTracking-kl-catalogue-asg-AlarmLow-<id>: CPUUtilization < 45.0 for 15 x 60 s
Next in AWS Emulator: ./emulator-hooks.sh plays the instances' part of the boot, then ./lab-status.sh.
```

**Expected:** Version 1 with the arm64 AL2023 image, t4g.small, IMDSv2 `required`, kl-app-role and no key pair; the group at size 2–4 with ELB health checks, grace 120 s, version 1 and two AZs, and the hook with its 300-second timeout; and the two alarms that target tracking created: above 50% for 3 one-minute periods to scale out, below 45% for 15 to scale in.

### 5. Rehearse: boot the instances and read the fleet

Both instances now wait in `Pending:Wait`. In AWS their user data ends the wait; nothing boots in the emulator, so `emulator-hooks.sh` plays that part. It reports CONTINUE, or ABANDON when the instance's subnet has no route to the S3 gateway endpoint, because in AWS dnf would then time out. Then `lab-status.sh` shows the whole fleet on one screen; you will keep it open during the load test. The emulator judges target health from the security group rules, so the targets turn healthy once kl-app-sg admits kl-alb-sg. It publishes no CPU metrics, so the alarms stay at `INSUFFICIENT_DATA`.

```bash
./emulator-hooks.sh
sleep 25   # two health checks, 10 seconds apart, before a target counts as healthy
./lab-status.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ ./emulator-hooks.sh
i-01dc514b38588dbb3: kl-launch-ready completed with CONTINUE (in AWS its user data does this once /health answers)
i-01dc514e6c43fdf69: kl-launch-ready completed with CONTINUE (in AWS its user data does this once /health answers)
$ sleep 25   # two health checks, 10 seconds apart, before a target counts as healthy
$ ./lab-status.sh
kl-catalogue-asg  desired 2  min 2  max 4  launch template kl-catalogue-lt version 1
  i-01dc514b38588dbb3  ap-south-1a  InService  Healthy  v1  target healthy
  i-01dc514e6c43fdf69  ap-south-1b  InService  Healthy  v1  target healthy
average CPU %, one value per minute, oldest first: none (AWS Emulator publishes no EC2 metrics)
target tracking alarms: AlarmHigh INSUFFICIENT_DATA, AlarmLow INSUFFICIENT_DATA
latest activities, newest first:
  07:37:55  Successful  Launching a new EC2 instance: i-01dc514e6c43fdf69
  07:37:55  Successful  Launching a new EC2 instance: i-01dc514b38588dbb3
```

**Expected:** Two instances, one in each AZ, `InService` on version 1, each with a healthy target; no CPU data; both alarms at `INSUFFICIENT_DATA`; two launch activities.

### 6. Rehearse: roll out 1.5.0 with an instance refresh

`solution/roll-out.sh` uploads the same build as kl-catalogue-1.5.0.jar (the service reports whatever version its user data passes in APP_VERSION, so the label is what changes here). It creates version 2 from version 1 with the new user data and the AMI looked up again, which picks up a newer AL2023 image if AWS has published one since. Then it creates the alarm kl-catalogue-5xx and starts the refresh with `refresh-prefs.json`: minimum healthy 100% and maximum 150%, so the group launches a replacement before it terminates an old instance, skips instances already on version 2, and rolls back by itself if the alarm fires. It prints every change of status and of the fleet. Predict the sequence for two instances before you read it.

```bash
solution/roll-out.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
$ solution/roll-out.sh
== 0. Check the files and find the group
kl-catalogue-asg runs kl-catalogue-lt version 1
== 1. Upload the JAR as kl-catalogue-1.5.0.jar
s3://kl-artifacts-484e000a/kl-catalogue-1.5.0.jar
== 2. Launch template kl-catalogue-lt: a new version for kl-catalogue 1.5.0
created version 2 from version 1: new user data; the AMI stays ami-0000001000c7b9790, still the newest AL2023 image
1	kl-catalogue 1.4.0	ami-0000001000c7b9790
2	kl-catalogue 1.5.0	ami-0000001000c7b9790
== 3. Alarm kl-catalogue-5xx: target 5xx responses on kl-alb in two of three minutes
kl-catalogue-5xx	HTTPCode_Target_5XX_Count	0.0	INSUFFICIENT_DATA
== 4. Instance refresh to version 2: launch before terminating, roll back if kl-catalogue-5xx fires
started instance refresh 00000008-0000-4000-8000-000000000008
== 5. Follow the refresh: each line is a change (in AWS about ten minutes for two instances)
07:39:02  Pending 0% | InService v1 x2
07:39:10  InProgress 0% | InService v1 x2, InService v2 x1
07:39:15  InProgress 50% | InService v1 x1, InService v2 x1, Terminating v1 x1
07:39:21  InProgress 50% | InService v1 x1, InService v2 x1
07:40:24  InProgress 50% | InService v1 x1, InService v2 x2
07:40:29  InProgress 100% | InService v2 x2, Terminating v1 x1
07:40:34  InProgress 100% | InService v2 x2
07:41:34  Successful 100% | InService v2 x2
refresh Successful: 07:38:59 to 07:41:29 UTC
i-01dc5159612801374	ap-south-1a	InService	2
i-01dc5166fec0c92ba	ap-south-1a	InService	2
```

**Expected:** `Pending`, then `InProgress` with three instances for a while (two on v1, one on v2), 50% once the first v1 instance is terminated, the same again for the second one, then `Successful` after two to three minutes here, with both instances on version 2. The emulator places both new instances in ap-south-1a; AWS keeps the AZs balanced, so check the AZ column after every real refresh.

### 7. Complete the five exercises

Clear the rehearsal group with `ASG_ONLY=1 ./cleanup.sh`, which keeps the emulator's base. Then fill the gaps in `starter/`: install Corretto and read the bucket's name (EXERCISE 1, `user-data.sh`), require IMDSv2 (EXERCISE 2, `launch-template.json`), create the group (EXERCISE 3, `build-asg.sh`), write the target tracking configuration (EXERCISE 4, `cpu-target.json`) and the refresh preferences (EXERCISE 5, `refresh-prefs.json`). For each one, predict what would break without it and which line of `verify.sh` would fail. The scripts stop with a message while an exercise is missing. Then run `starter/build-asg.sh`, `./emulator-hooks.sh` and `starter/roll-out.sh` against the emulator.

**Expected:** Both starter scripts end like the solution's, and `./verify.sh` in the emulator prints the same PASS and SKIP lines as in the verification step below.

### 8. Deploy the base in your account

Open a fresh terminal that is not pointed at the emulator, sign in, and deploy base-cdk. `cdk bootstrap` is needed once per account and Region; skip it if an earlier lab did it. `-c allowedCidr` lets only your current public IPv4 address reach kl-alb; if your address changes (a mobile hotspot, for example), deploy again with the new one. `cdk deploy` lists the IAM and security group changes and asks before it makes them. The deploy takes about five minutes; start the lab timer when it finishes.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
cd base-cdk
cdk bootstrap "aws://$(aws sts get-caller-identity --query Account --output text)/ap-south-1"
cdk deploy -c expires="$(date -u -d '+2 days' +%F)" -c allowedCidr="$(curl -s https://checkip.amazonaws.com)/32"
cd ..
```

*Illustrative (not run): Needs a real AWS account; kl-alb and the interface endpoints are billed by the hour from here on.*

**Expected:** The outputs KlAsgBase.AlbDnsName, KlAsgBase.ArtifactBucket and KlAsgBase.TargetGroupArn.

### 9. Build the group in your account

Run your starter version. The instances need about three minutes: launch, dnf installing Corretto through the gateway endpoint, the JAR, the service, the hook, then two health checks. While you wait, connect to one instance with Session Manager (in the console, or `aws ssm start-session --target i-…` as in the Module 3 lab) and run `sudo tail -f /var/log/cloud-init-output.log` to watch its user data; an instance in `Pending:Wait` is already running. Then ask kl-alb a few times which instance answers.

```bash
starter/build-asg.sh
source ./lab-env.sh
aws elbv2 wait target-in-service --target-group-arn "$TG_ARN" && ./lab-status.sh
for i in 1 2 3 4; do curl -s "http://$ALB_DNS/api/info" | jq -c '{version, host, az}'; done
```

*Illustrative (not run): Needs a real AWS account; every instance is billed from launch.*

**Expected:** Two healthy targets, one per AZ, and `/api/info` answering version 1.4.0 from hosts such as ip-10-20-10-37 in ap-south-1a and ip-10-20-11-142 in ap-south-1b, in turn.

### 10. Push the CPU from WSL 2 and watch kl-cpu-50 scale out

Open a second terminal with `watch -n 20 ./lab-status.sh`. Then predict: 35 requests a second at 100 ms each keep 3.5 vCPUs busy, 87.5% of the fleet's four. Target tracking sets the capacity in proportion, 2 × 87.5 ÷ 50 = 3.5, rounded up to 4, after three one-minute datapoints above 50%. Send the load for eight minutes with oha (install it once; take `oha-linux-arm64` on an Arm laptop) or, with nothing to install, with KlLoad: the second command in the block does the same.

```bash
mkdir -p ~/.local/bin && curl -fsSL -o ~/.local/bin/oha https://github.com/hatoo/oha/releases/download/v1.17.0/oha-linux-amd64 && chmod +x ~/.local/bin/oha
source ./lab-env.sh
oha -z 8m -q 35 --no-tui "http://$ALB_DNS/api/work?ms=100"
# or, with nothing to install:
java load/KlLoad.java --url "http://$ALB_DNS/api/work?ms=100" --rate 35 --minutes 8
```

*Illustrative (not run): Needs a real AWS account: CPU metrics and target tracking alarms exist only there.*

**Expected:** After three to four minutes AlarmHigh goes to `ALARM` and the latest activities show "triggered policy kl-cpu-50 changing the desired capacity from 2 to 4". Two more instances boot, and once their warmup ends the average CPU settles in the low 40s. oha ends with a 100% success rate and only `[200]` responses.

### 11. Stop the load and watch the scale-in

Scale-in is slow on purpose: AlarmLow needs 15 one-minute datapoints below 45%, so a short lull never removes capacity that the next burst needs. Use the wait. Read the cause of each activity in full, and read the console output of one instance, where cloud-init printed dnf installing Corretto from the Region's repository and the user data's last line.

```bash
./lab-status.sh
aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg --max-items 6 \
  --query 'Activities[].[StartTime, StatusCode, Cause]' --output text | cut -c1-240
ID=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg \
  --query 'AutoScalingGroups[0].Instances[0].InstanceId' --output text)
aws ec2 get-console-output --instance-id "$ID" --latest --query Output --output text | grep -E 'corretto|kl-catalogue' | tail -5
```

*Illustrative (not run): Needs a real AWS account: the scale-in comes from a CloudWatch alarm on real CPU metrics.*

**Expected:** About 15 to 17 minutes after the load stops, AlarmLow goes to `ALARM`, kl-cpu-50 changes the desired capacity from 4 to 2, and two instances are deregistered (30 seconds of draining) and terminated. A scale-out and a scale-in by the policy in the activity history are the first part of Done.

### 12. Roll out 1.5.0 under a probe

Start the probe first, in the second terminal: five requests a second to `/api/info` for 15 minutes. Then run your `roll-out.sh`. The refresh needs about ten minutes for two instances, one at a time: launch, boot, health checks, a minute of warmup, then 30 seconds of draining before the old instance is terminated. Watch the probe's versions column change while its 5xx count stays at zero.

```bash
# terminal 2: the probe
source ./lab-env.sh && java load/KlLoad.java --url "http://$ALB_DNS/api/info" --rate 5 --minutes 15
# terminal 1: the roll-out
starter/roll-out.sh
```

*Illustrative (not run): Needs a real AWS account: in the emulator no instance answers through kl-alb.*

**Expected:** `roll-out.sh` ends with "refresh Successful" and both instances on version 2. The probe's lines move from `versions 1.4.0=50` through a mix to `versions 1.5.0=50`, and its summary says `5xx or no answer: 0`. Run `verify.sh` next: it confirms the same from kl-alb's metrics in CloudWatch, the second part of Done.

## Verify

`verify.sh` checks kl-app-sg (open to kl-alb-sg only), the group (size, the two app subnets, ELB health checks, the target group, a pinned template version, the hook, kl-cpu-50), the template version it runs (IMDSv2 with hop limit 1, no key pair, kl-app-role, an arm64 image, user data that installs Corretto 25 and reports ready), the fleet (in service, on that version, in two AZs, healthy targets) and then Done: a scale-out and a scale-in by kl-cpu-50 in the activity history, the latest instance refresh `Successful`, and, for the refresh window, kl-alb's RequestCount, HTTPCode_ELB_5XX_Count and HTTPCode_Target_5XX_Count from CloudWatch: requests above zero and both 5xx counts at zero. Last, `/api/info` through kl-alb must answer with the new version. Here it ran against the emulator after the rehearsal refresh, so the checks that need CPU metrics or answered requests print SKIP with the reason, and so does the AZ spread, because the emulator puts replacement instances in one AZ. In your account, run it after the last step.

```bash
./verify.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
PASS  base: kl-alb, kl-catalogue-tg and the app subnets subnet-000000000000000b0,subnet-000000000000000b4
PASS  kl-app-sg admits 8080 from kl-alb-sg
PASS  kl-app-sg admits no address range, only kl-alb-sg
PASS  kl-catalogue-asg: minimum 2, maximum 4, desired now 2
PASS  kl-catalogue-asg launches into the two kl-app subnets (ap-south-1a, ap-south-1b), which have no route to the internet
PASS  ELB health checks with a grace period of 120 s
PASS  the group registers its instances in kl-catalogue-tg
PASS  the group is pinned to kl-catalogue-lt version 2
PASS  lifecycle hook kl-launch-ready holds each new instance until its user data reports (ABANDON after 300 s)
PASS  kl-cpu-50 keeps the group's average CPU near 50%
PASS  version 2 requires IMDSv2 with a hop limit of 1
PASS  version 2 has no key pair and uses the instance profile kl-app-role
PASS  version 2: t4g.small on al2023-ami-2023.8.20251104.0-kernel-6.18-arm64
PASS  version 2 user data installs Corretto 25, starts kl-catalogue 1.5.0 and reports to kl-launch-ready
PASS  2 instance(s) in service
PASS  every instance in service runs version 2
SKIP  AZ spread: all instances in one AZ (AWS Emulator: it places replacement instances in one AZ; AWS balances them)
PASS  kl-catalogue-tg: 2 targets, all healthy
SKIP  scale-out and scale-in by kl-cpu-50 (AWS Emulator: it does not evaluate CloudWatch alarms, so target tracking never acts there)
PASS  instance refresh 00000008 to version 2: Successful (07:38:59 to 07:41:29 UTC)
SKIP  5xx responses from kl-alb during the refresh (AWS Emulator: no instance runs there to answer, so every request through kl-alb gets 502)
SKIP  kl-catalogue 1.5.0 answering through kl-alb (AWS Emulator: the same reason)
All checks passed.
```

## If something goes wrong

- **New instances never reach `InService`: the activity history shows launches marked `Cancelled` with "Lifecycle Action Completed with ABANDON Result", again and again.** Cause: The user data failed and its trap reported ABANDON (or it hung until the hook timed out). Usually dnf timed out because an app route table has no route to the S3 gateway endpoint, or `aws s3 cp` found no kl-catalogue-1.4.0.jar because the upload in section 1 failed, or the endpoint policy no longer allows the bucket. Fix: Read what the instance printed: `aws ec2 get-console-output --instance-id i-… --latest --query Output --output text | tail -40`, or `/var/log/cloud-init-output.log` through Session Manager while an instance waits in `Pending:Wait` (it stays up to five minutes). Then check `aws s3 ls "s3://$BUCKET/"` and the S3 route in the app route tables (`aws ec2 describe-route-tables --filters Name=association.subnet-id,Values=$APP_SUBNETS`).
- **The targets show `unhealthy` with the reason `Target.Timeout`, and every few minutes the group terminates an instance "in response to an ELB system health check failure" and launches another.** Cause: kl-alb cannot reach port 8080: kl-app-sg has no inbound rule from kl-alb-sg (or kl-alb-sg has lost its outbound rule to kl-app-sg). With ELB health checks the group replaces each instance after its grace period, and each replacement fails the same way. Fix: Compare `aws ec2 describe-security-group-rules --filters Name=group-id,Values=$APP_SG` with the diagram, and restore the rule with `aws ec2 authorize-security-group-ingress --group-id "$APP_SG" --protocol tcp --port 8080 --source-group "$ALB_SG"`. On an instance, `curl -s localhost:8080/health` through Session Manager proves the service itself is fine. A longer grace period would only slow the loop down.
- **The load test runs for minutes but the desired capacity stays at 2 and AlarmHigh stays `OK`.** Cause: The load is too small to pass 50% (rate × ms below two vCPUs for two instances), the template has no detailed monitoring, so CPU arrives only every five minutes, or the policy is missing or tracks another metric. Fix: Read the CPU line of `lab-status.sh`; raise oha's `-q` to 35 and keep `ms=100`. Check `aws autoscaling describe-policies --auto-scaling-group-name kl-catalogue-asg` for kl-cpu-50 with ASGAverageCPUUtilization, and `Monitoring` in the template version. Give it four minutes: the alarm needs three datapoints above the target.

## Clean up

`cleanup.sh` cancels a refresh in progress and deletes kl-catalogue-asg first, with `--force-delete`, so that nothing launches replacements. Deleting the group also removes its hook and kl-cpu-50 with the two alarms that target tracking created. Then it deletes kl-catalogue-5xx and the launch template with all its versions, empties the JAR bucket, deletes the stack KlAsgBase (and deletes it again, skipping what failed, if a rule or route you changed by hand blocks it), removes any part of the base that still exists by name and tag, and ends with the sweep. It keeps the CDKToolkit bootstrap stack, which later CDK labs reuse. `ASG_ONLY=1 ./cleanup.sh` stops after the group, the alarm and the template, and keeps the base, which is still billed by the hour. Here it ran against the emulator after `verify.sh`.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-25 against AWS Emulator):

```text
deleting kl-catalogue-asg with its instances (i-01dc5159612801374	i-01dc5166fec0c92ba); this takes a minute or two
deleted kl-catalogue-asg with its lifecycle hook, the policy kl-cpu-50 and its two alarms
deleted alarm kl-catalogue-5xx
deleted launch template kl-catalogue-lt (lt-000000000000000d4) with all its versions
emptied bucket kl-artifacts-484e000a
stack KlAsgBase: not found
deleted load balancer kl-alb
deleted target group kl-catalogue-tg
deleted the VPC endpoints
deleted kl-vpc vpc-0000000000000008f with its security groups, subnets, route tables and internet gateway
deleted bucket kl-artifacts-484e000a
deleted parameter /kl/catalogue/artifact-bucket
deleted instance profile kl-app-role
deleted role kl-app-role
KiranaLoop sweep: 2026-12-25 07:42 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 60 checks.
```

## Reflection

Done counted 5xx responses during the refresh. Which other signals would tell you that kirana store owners did not notice the roll-out (latency percentiles at the load balancer, client-side errors in the app, the time an order takes), and how would you set the minimum healthy percentage, the instance warmup and the alarm for a group of 40 instances refreshed during the 17:30 evening rush?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
