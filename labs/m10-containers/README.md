# Lab 10: Run the catalogue service on ECS Fargate behind kl-alb

> Generated from the course content by `tools/build.mjs`. Edit `src/content/`, not this file.

**Module:** 10 · Containers on AWS  
**Time:** about 60 minutes  
**Portfolio project:** P3 (M10 containers)

> **Hourly-billed resources.** kl-alb bills from the moment `cdk deploy` creates it: USD 0.024 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/elasticloadbalancing/pricing/) plus load balancer capacity units, and USD 0.005 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) for each of its two public IPv4 addresses. The three interface endpoints (ecr.api, ecr.dkr and logs) cost USD 0.013 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/privatelink/pricing/) each. Fargate bills every task per second, from the start of its image pull until it stops, for the vCPU and memory it asks for: USD 0.024 per vCPU-hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/fargate/pricing/) and USD 0.0026 per GB-hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/fargate/pricing/) on arm64, so one catalogue task of 0.5 vCPU and 1 GB costs USD 0.015 (ap-south-1 prices checked 2026-12-23) an hour, and a deployment runs up to four for a few minutes. ECR stores the images at USD 0.1 per GB-month (ap-south-1, checked 2026-12-23, https://aws.amazon.com/ecr/pricing/). Stopping a task by hand does not stop the bill, because the service starts a replacement: run `cleanup.sh`, which scales the service to zero first. On the Free plan these charges come out of your credits. Set a timer for 50 minutes and clean up before it ends.

## Goal

Move the KiranaLoop catalogue service, the same Java 25 JAR that ran on the Module 5 Auto Scaling group, from virtual machines to containers. You write the Dockerfile that packages it on the Amazon Corretto 25 runtime for arm64, create the private repository kl-catalogue with immutable tags, scan on push and a lifecycle policy, and write the task definition and the deployment configuration of the ECS service kl-catalogue in kl-cluster, which runs two Fargate tasks behind kl-alb with the deployment circuit breaker and rollback on. Then you release version 2 while a probe counts every failed request, and release a deliberately broken version 3 that the circuit breaker must roll back without your help.

## Done when

Version 2 (task definition revision 2, image 1.6.0) replaces version 1 as a rolling update with no failed health checks: its service deployment ends `SUCCESSFUL` with a circuit breaker count of 0 and no unhealthy-task events, and the probe through kl-alb sees only 200 responses. Version 3 (revision 3: the same image with `FAIL_HEALTH=true`) fails its health checks, and the circuit breaker rolls the service back to revision 2 by itself: the service deployment ends `ROLLBACK_SUCCESSFUL`, and the service events show the failed health checks followed by "deployment failed". `verify.sh` prints only PASS lines in your account, and after `cleanup.sh` the sweep is clean.

## How this lab was tested

Tested on 26 December 2026 in the build sandbox, which has no AWS account and no Docker. Run locally: the Maven build of the catalogue service, versions 2 and 3 of the JAR with the Dockerfile's JVM flags on ports 18080 and 18081 (`/health` answered 200 and 503), the JVM's maximum heap for a 1 GB memory limit, and the Dockerfile checks of `build-push.sh --dry-run`. The base image was checked in the ECR Public registry API: the tag `25.0.5-al2023-headless` exists for linux/arm64, and its layers hold `/usr/bin/curl` and the user nobody (65534). Against AWS Emulator 1.0.1367: `base-emulator.sh`, `solution/setup-ecr.sh`, `emulator-images.sh`, `solution/deploy.sh` for versions 1, 2 and 3, `lab-status.sh`, `verify.sh` and `cleanup.sh` with the sweep, several times; and the starter scripts, which stopped at each of the five exercises in turn. The emulator runs the ECS scheduler, rolling deployments, the circuit breaker and its rollback, pulls images from its own ECR only over the endpoints, and sends real HTTP health checks from kl-alb and from the container. It runs a container's program itself with a few built-in programs (sh, curl, httpd) but no Java, so the images there are stand-ins (setup explains them): the health checks passed and failed against those, and `verify.sh` read the stand-in's image configuration through the registry API. The outputs on this page come from the example runner, nine runs in one emulator. `tools/cdk-check.sh` passed for base-cdk: eight unit tests and `cdk synth` with cdk-nag, with a written reason for every acknowledgement. All scripts pass `bash -n` and shellcheck 0.12.0. Not run, because they need Docker or a real account: `docker buildx build` and the push, `cdk deploy`, the JVM in a Fargate task, the probe through kl-alb, basic scanning of a real image, the spread of tasks over two AZs, and the deletion of a real stack.

## Setup

You need the Module 1 baseline (the `kl-dev` profile and the sweep), `jq` and `curl`, Java 25 and Maven for the JAR, and the AWS CDK CLI to deploy base-cdk (`npm install -g aws-cdk`). For the image you need **Docker Engine with the buildx plugin inside WSL 2**: install it from Docker's apt repository with the packages `docker-ce`, `docker-ce-cli`, `containerd.io` and `docker-buildx-plugin` ([Install Docker Engine on Ubuntu](https://docs.docker.com/engine/install/ubuntu/)), then add yourself to the `docker` group as its post-install steps describe. Docker Desktop also works; check its licence terms first. Work in `labs/m10-containers`. The files in `starter/` have five EXERCISE gaps; `solution/` is complete.

**What is ready-made, and why.** `base-cdk/` deploys what earlier modules and lesson 10.1 (ECS core concepts) taught: kl-vpc with public subnets for the load balancer and isolated app subnets (10.20.10.0/24 and 10.20.11.0/24) with no route out of the VPC; kl-alb with an HTTP listener that forwards to kl-catalogue-tg, whose target type is `ip` because each awsvpc network mode task has its own address (`/health` every 10 seconds, two checks either way, 30 seconds of draining); the security groups kl-alb-sg, kl-app-sg and kl-vpce-sg; the log group /ecs/kl-catalogue with 14 days of retention; and the task execution role kl-ecs-execution-role with the AWS managed policy for image pulls and logs. The catalogue service calls no AWS API, so the task gets no task role at all. You build what this module teaches: the container image, the repository, the task definition, the cluster and the ECS service with its deployments.

**The network path a task needs before Java starts.** A Fargate task in an isolated subnet must reach ECR for authentication and the image manifest, S3 for the image layers, and CloudWatch Logs for the `awslogs` driver. A NAT gateway would carry all of it for USD 0.056 per hour (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/) plus USD 0.056 per GB processed (ap-south-1, checked 2026-12-23, https://aws.amazon.com/vpc/pricing/), and every task start pulls about 160 MB of layers. Here the free S3 gateway endpoint carries the layers, with an endpoint policy that allows only the bucket ECR keeps them in (`prod-ap-south-1-starport-layer-bucket`), and an interface endpoint each for ecr.api, ecr.dkr and logs carries the rest. As in Module 5, the interface endpoints sit in the first AZ only, which halves their hourly cost for a lab; tasks in the second AZ reach them across the AZ boundary. Production puts each endpoint in every AZ it uses.

*Diagram (shown in the course app): What you build.* You, in WSL 2, build the image with docker buildx and push it over HTTPS to the private ECR repository kl-catalogue in ap-south-1, which has immutable tags and scan on push. A probe in WSL 2 sends HTTP requests on port 80 to kl-alb in the public subnets of kl-vpc. kl-alb forwards each request on port 8080 to one of two catalogue tasks, one in each isolated app subnet (ap-south-1a and ap-south-1b). Each task is an arm64 Fargate task of 0.5 vCPU and 1 GB with its own network interface and kl-app-sg. The ECS service kl-catalogue in kl-cluster keeps two tasks running and deploys new revisions with the circuit breaker on. To start, a task reaches the interface endpoints for ecr.api, ecr.dkr and logs in the first app subnet on port 443, which lead to Amazon ECR and CloudWatch Logs (log group /ecs/kl-catalogue), and the S3 gateway endpoint, which leads to the S3 bucket that holds the image layers. There is no NAT gateway.

**Three decisions to notice.** First, the health check lives in the task definition, not in the Dockerfile. ECS ignores a `HEALTHCHECK` that is built into an image and uses only the container `healthCheck` of the task definition, which is versioned with each revision. It runs `curl -sf http://localhost:8080/health` inside the container; the Corretto image on Amazon Linux 2023 ships `curl`. kl-catalogue-tg checks `/health` as well: the target group decides which tasks get traffic, the container check shows each task's health in `describe-tasks` and also catches a hung JVM, and the circuit breaker counts failures of either.

Second, the image is JRE-only. Maven builds and tests the JAR on your laptop, and the Dockerfile only adds it to the `amazoncorretto:25.0.5-al2023-headless` runtime: no JDK, no Maven and no build tools in production. A Dockerfile without a `RUN` step executes nothing while it builds, so `docker buildx build --platform linux/arm64` produces the Graviton image on an x86 laptop with no emulation. Add a `RUN` step (a `dnf install`, say) and that step must run arm64 binaries: BuildKit then uses QEMU emulation, which official BuildKit releases and Docker Desktop bundle (if it fails on Docker Engine, `docker run --privileged --rm tonistiigi/binfmt --install arm64` registers QEMU on the host), and which is much slower. The alternatives are a native arm64 build host, such as a Graviton instance or GitHub's `ubuntu-24.04-arm` runners for the Module 11 pipeline, or a multi-stage build whose Maven stage starts with `FROM --platform=$BUILDPLATFORM`: Java bytecode runs on any processor, so a JAR compiled natively on x86 is copied into the arm64 runtime stage ([Docker's multi-platform guide](https://docs.docker.com/build/building/multi-platform/)).

Third, the rehearsal uses stand-in images. AWS Emulator runs a container's program itself, with a few built-in programs (`sh`, `curl`, `httpd` and others) and no Java, and the build sandbox has no Docker. So `emulator-images.sh` pushes small linux/arm64 images through the same registry API calls that `docker push` makes. Their entrypoint is a short `sh` script that serves `/health` and `/api/info` from files with the emulator's `httpd` on port 8080, and leaves `/health` out when `FAIL_HEALTH=true`. The container health check and kl-alb's checks really pass and fail there, so version 3 rolls back in the rehearsal for the same reason as in your account; the stand-in answers 404 where the Java service answers 503.

## Steps

### 1. Build the JAR and run versions 2 and 3 on your laptop

Before any container, see what the two releases do. The image will run the JAR with the Dockerfile's flags and with `APP_VERSION` and `PORT` set; version 3 adds one setting, `FAIL_HEALTH=true`, which makes `/health` fail (lesson 10.2 (Fargate, capacity providers and deployments)). Run both side by side on ports 18080 and 18081 (8080 is often taken on a developer laptop), stop them the way ECS stops a task, with SIGTERM, and then ask the JVM what heap it would take inside a 1 GB task: `-XX:MaxRAM` stands in for the memory limit that the container gives it.

```bash
(cd ../shared/catalogue-service && mvn -q package)
ls -l ../shared/catalogue-service/target/kl-catalogue.jar | awk '{ print $5 " bytes", $NF }'
JAR=../shared/catalogue-service/target/kl-catalogue.jar
APP_VERSION=1.6.0 PORT=18080 java -XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -jar $JAR & V2=$!
APP_VERSION=1.6.0 PORT=18081 FAIL_HEALTH=true java -XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -jar $JAR & V3=$!
sleep 3
curl -s -w '  HTTP %{http_code}\n' localhost:18080/health
curl -s localhost:18080/api/info | jq -c '{service, version}'
curl -s -w '  HTTP %{http_code}\n' localhost:18081/health
kill $V2 $V3; wait $V2 $V3 2>/dev/null || echo "both JVMs stopped on SIGTERM (exit status $?)"
for flags in "" "-XX:MaxRAMPercentage=75"; do
  java -XX:MaxRAM=1g $flags -XX:+PrintFlagsFinal -version 2>/dev/null \
    | awk -v f="${flags:-default}" '$2 == "MaxHeapSize" { printf "%-24s maximum heap %d MiB of 1024\n", f, $4 / 1048576 }'
done
```

Output (real, ran 2026-12-27 locally):

```text
$ (cd ../shared/catalogue-service && mvn -q package)
$ ls -l ../shared/catalogue-service/target/kl-catalogue.jar | awk '{ print $5 " bytes", $NF }'
8546 bytes ../shared/catalogue-service/target/kl-catalogue.jar
$ JAR=../shared/catalogue-service/target/kl-catalogue.jar
$ APP_VERSION=1.6.0 PORT=18080 java -XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -jar $JAR & V2=$!
$ APP_VERSION=1.6.0 PORT=18081 FAIL_HEALTH=true java -XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError -jar $JAR & V3=$!
$ sleep 3
kl-catalogue 1.6.0 listening on port 18080
kl-catalogue 1.6.0 listening on port 18081
$ curl -s -w '  HTTP %{http_code}\n' localhost:18080/health
ok  HTTP 200
$ curl -s localhost:18080/api/info | jq -c '{service, version}'
{"service":"kl-catalogue","version":"1.6.0"}
$ curl -s -w '  HTTP %{http_code}\n' localhost:18081/health
unhealthy (FAIL_HEALTH=true)  HTTP 503
$ kill $V2 $V3; wait $V2 $V3 2>/dev/null || echo "both JVMs stopped on SIGTERM (exit status $?)"
both JVMs stopped on SIGTERM (exit status 143)
$ for flags in "" "-XX:MaxRAMPercentage=75"; do
  java -XX:MaxRAM=1g $flags -XX:+PrintFlagsFinal -version 2>/dev/null \
    | awk -v f="${flags:-default}" '$2 == "MaxHeapSize" { printf "%-24s maximum heap %d MiB of 1024\n", f, $4 / 1048576 }'
done
default                  maximum heap 256 MiB of 1024
-XX:MaxRAMPercentage=75  maximum heap 768 MiB of 1024
```

**Expected:** Version 2 answers `ok` with HTTP 200 and reports version 1.6.0; version 3 answers `unhealthy (FAIL_HEALTH=true)` with HTTP 503. Both JVMs exit at once on SIGTERM with status 143 (128 + 15), well inside the task's `stopTimeout` of 30 seconds. The default heap is 256 MiB of the 1,024; with `MaxRAMPercentage=75` it is 768 MiB, and the remaining quarter is left for metaspace, thread stacks and the JIT.

### 2. Read the Dockerfile and the arm64 build

This is `solution/Dockerfile`. Notice the base image pinned to a patch tag from ECR Public (the newest Corretto 25 patch on 26 December 2026), `APP_VERSION` passed in at build time so that the version label travels with the image, `USER 65534:65534` because the base image runs as root, the exec-form `ENTRYPOINT` that makes `java` process 1, so that it receives the SIGTERM you saw in step 1 (the shell form runs the command under `/bin/sh -c`, which does not pass signals on), and no `RUN` and no `HEALTHCHECK`. `build-push.sh` builds it with one command: `docker buildx build --platform linux/arm64 --provenance=false --build-arg APP_VERSION=… --push`, on a `docker-container` builder named kl-builder that it creates once. `--provenance=false` keeps the tag a single arm64 image rather than an image index with a build attestation, which keeps this lab's checks simple; release pipelines often keep provenance and sign their images (lesson 10.3 (ECR and image hygiene)).

```dockerfile
# KiranaLoop catalogue service (labs/shared/catalogue-service) as a container image for ECS Fargate on arm64.
FROM public.ecr.aws/amazoncorretto/amazoncorretto:25.0.5-al2023-headless

# The version label travels with the image: build-push.sh passes the tag it pushes, for example 1.6.0.
ARG APP_VERSION=1.0.0
ENV APP_VERSION=${APP_VERSION} \
    PORT=8080

WORKDIR /opt/kl
COPY kl-catalogue.jar /opt/kl/kl-catalogue.jar
EXPOSE 8080

# The base image runs as root. nobody (65534) exists in its /etc/passwd and needs no write access here.
USER 65534:65534

# No HEALTHCHECK: ECS ignores one that is built into an image; the health check lives in the task definition.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-XX:+ExitOnOutOfMemoryError", "-jar", "/opt/kl/kl-catalogue.jar"]
```

*Illustrative (not run): docker buildx builds it in your WSL 2; the build sandbox has no Docker. build-push.sh --dry-run checks its FROM, USER and ENTRYPOINT lines in step 5, and the base image tag was read from the ECR Public registry API on 26 December 2026.*

**Expected:** Nothing to run yet. Compare this file with `starter/Dockerfile`: the three missing instructions are EXERCISE 1.

### 3. Rehearse in AWS Emulator: create the base

Rehearse first, before anything is billed. Start AWS Emulator in a second terminal (`aws-emulator`), point this one at it with `source ../tools/emulator-env.sh`, and run `base-emulator.sh`. It creates in the emulator what base-cdk deploys in your account, with the same names and tags, and it refuses to run against a real account. In the emulator the load balancer's DNS name is a local address and port.

```bash
./base-emulator.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ ./base-emulator.sh
== kl-vpc: public and app subnets in two AZs, an internet gateway, no NAT gateway
vpc-0000000000000008f: public subnets subnet-000000000000000a8 subnet-000000000000000ac, app subnets subnet-000000000000000b0 subnet-000000000000000b4
== Security groups kl-alb-sg, kl-app-sg and kl-vpce-sg
kl-alb-sg sg-000000000000000b8, kl-app-sg sg-000000000000000ba, kl-vpce-sg sg-000000000000000bc
== VPC endpoints: S3 gateway on the app route tables; ecr.api, ecr.dkr and logs in kl-app-1a
Gateway	com.amazonaws.ap-south-1.s3
Interface	com.amazonaws.ap-south-1.ecr.api
Interface	com.amazonaws.ap-south-1.ecr.dkr
Interface	com.amazonaws.ap-south-1.logs
== kl-alb (HTTP 80) forwarding to kl-catalogue-tg (target type ip, HTTP 8080, /health)
kl-alb	internet-facing	active	127.0.0.1:40119
kl-catalogue-tg	ip	HTTP	8080	/health	10	2	2
== Log group /ecs/kl-catalogue (14 days) and the task execution role kl-ecs-execution-role
/ecs/kl-catalogue	14
kl-ecs-execution-role: AmazonECSTaskExecutionRolePolicy
```

**Expected:** kl-vpc with two public and two app subnets, the three security groups, one gateway and three interface endpoints, kl-alb `active`, kl-catalogue-tg with target type `ip` and its health check settings, the log group with 14 days, and kl-ecs-execution-role with AmazonECSTaskExecutionRolePolicy.

### 4. Rehearse: the repository and its lifecycle policy

Read `solution/setup-ecr.sh` and `solution/lifecycle-policy.json`, then run the script. It creates kl-catalogue with immutable tags, scan on push and AES-256 encryption (a KMS key can only be chosen at creation), previews the two lifecycle rules (untagged images go after seven days; the 20 newest releases stay, so a rollback always finds its image) and applies them. An empty repository expires nothing, so the preview says 0; lesson 10.3 (ECR and image hygiene) showed a preview with something to delete.

```bash
solution/setup-ecr.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/setup-ecr.sh
== 0. Check lifecycle-policy.json
rule 1: Untagged images (replaced builds, failed pushes) go seven days after they were pushed
rule 2: Keep the 20 newest release images, so that a rollback always finds its image
== 1. The repository kl-catalogue
created kl-catalogue
kl-catalogue: tags IMMUTABLE, scan on push True, encryption AES256
registry: 000000000000.dkr.ecr.ap-south-1.amazonaws.com (repository URI 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue)
== 2. Preview the lifecycle policy, then apply it
IN_PROGRESS
preview COMPLETE: 0 image(s) would expire now
applied rule 1: untagged, sinceImagePushed 7 days -> expire
applied rule 2: tagged, imageCountMoreThan 20 -> expire
```

**Expected:** `kl-catalogue: tags IMMUTABLE, scan on push True, encryption AES256`, the registry name, a preview that completes with 0 images to expire, and the two applied rules.

### 5. Rehearse: check the Dockerfile and push the stand-in images

`build-push.sh --dry-run` does everything except Docker's part: it checks the Dockerfile (EXERCISE 1), the JAR from step 1 and the repository, and prints the three commands it would run. Then `emulator-images.sh` puts images tagged 1.5.0 and 1.6.0 into the emulator's kl-catalogue, the stand-ins described in the setup. In your account, `build-push.sh 1.5.0` and `build-push.sh 1.6.0` push the real images instead.

```bash
solution/build-push.sh 1.5.0 --dry-run
./emulator-images.sh 1.5.0 1.6.0
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/build-push.sh 1.5.0 --dry-run
== 1. Check the Dockerfile, the JAR and the repository
FROM public.ecr.aws/amazoncorretto/amazoncorretto:25.0.5-al2023-headless
USER 65534:65534
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-XX:+ExitOnOutOfMemoryError", "-jar", "/opt/kl/kl-catalogue.jar"]
JAR: 8546 bytes in ../shared/catalogue-service/target
target: 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.5.0
== 2. Log in, build linux/arm64 and push 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.5.0
dry run: the commands this step runs are
  aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin 000000000000.dkr.ecr.ap-south-1.amazonaws.com
  docker buildx inspect kl-builder >/dev/null 2>&1 || docker buildx create --name kl-builder --driver docker-container --bootstrap
  docker buildx build --builder kl-builder --platform linux/arm64 --provenance=false --build-arg APP_VERSION=1.5.0 -f solution/Dockerfile -t 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.5.0 --push ../shared/catalogue-service/target
$ ./emulator-images.sh 1.5.0 1.6.0
pushed stand-in 1.5.0	sha256:e681fdf907a1d126f27853f378f70be13fe4cc4dd62a26ce689d1a3f4267d22c
pushed stand-in 1.6.0	sha256:7cf2ddf1d6fcb5951bc8e9480872bbdf635d8d5470ca6228baf50ad428f0f8f0
```

**Expected:** The Dockerfile's FROM, USER and ENTRYPOINT lines, the JAR's size, the target `…/kl-catalogue:1.5.0` and the three docker commands; then two pushed stand-ins, each with its own digest.

### 6. Rehearse: version 1

Read `solution/task-definition.json` and `solution/deploy.sh`. Every version goes through `deploy.sh`, so versions differ only in the image tag and one flag. The script checks the task definition (EXERCISE 4) and its deployment configuration (EXERCISE 5), registers a new revision with `jq` filling in the role, the image and the tags, creates kl-cluster (Fargate only) and the service the first time, and then follows the service deployment (the ECS record of one rollout, with its status and circuit breaker count) until it ends. The service runs two tasks in the two app subnets with kl-app-sg and no public IP, registers them in kl-catalogue-tg, ignores failed load balancer and container health checks of a new task for its first 60 seconds (the grace period), and deploys with minimum healthy 100%, maximum 200% and the deployment circuit breaker with rollback.

```bash
solution/deploy.sh 1.5.0
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/deploy.sh 1.5.0
== 1. Check the files, the base and the image
app subnets subnet-000000000000000b0,subnet-000000000000000b4; kl-app-sg sg-000000000000000ba; kl-catalogue-tg; image 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.5.0
== 2. Register a new revision of the task definition family kl-catalogue
kl-catalogue:1  kl-catalogue:1.5.0  ARM64  512 CPU units, 1024 MiB  environment: none
== 3. Point the service at kl-catalogue:1
created cluster kl-cluster (Fargate only)
created service kl-catalogue: 2 tasks of kl-catalogue:1 in the app subnets, no public IP, registered in kl-catalogue-tg
deployment configuration: circuit breaker True, rollback True, minimum healthy 100%, maximum 200%
== 4. Follow the deployment of kl-catalogue:1
08:58:42  +4s  IN_PROGRESS  kl-catalogue:1: 2 running unknown
08:58:49  +11s  IN_PROGRESS  kl-catalogue:1: 2 running healthy
08:58:55  +17s  SUCCESSFUL  kl-catalogue:1: 2 running healthy
deployment SUCCESSFUL: ECS deployment ecs-svc/0000000000000000001 completed.
circuit breaker: MONITORING_COMPLETE, 0 failed task(s), threshold 3
service events of this deployment, oldest first:
  08:58:39  (deployment ecs-svc/0000000000000000001) deployment completed.
  08:58:39  has reached a steady state.
  08:58:40  has started 1 tasks: (task 00000000000000000000000000000001).
  08:58:40  has started 1 tasks: (task 00000000000000000000000000000002).
tasks now:
  00000001  kl-catalogue:1  RUNNING  HEALTHY  ap-south-1a  10.20.10.7
  00000002  kl-catalogue:1  RUNNING  HEALTHY  ap-south-1a  10.20.10.8
kl-catalogue-tg now:
  10.20.10.7:8080  healthy
  10.20.10.8:8080  healthy
RESULT: kl-catalogue:1 (kl-catalogue:1.5.0) is live.
```

**Expected:** Revision `kl-catalogue:1` (ARM64, 512 CPU units, 1024 MiB), the cluster and the service, the deployment configuration read back, then the two tasks going from `unknown` to `healthy` and the deployment `SUCCESSFUL` with a circuit breaker count of 0. Both targets are healthy. The emulator places both tasks in ap-south-1a; AWS spreads them over the two subnets' AZs.

### 7. Rehearse: version 2, a rolling update

Predict before you run it: with two tasks, minimum healthy 100% and maximum 200%, how many tasks run at the busiest moment, and when do the version 1 tasks stop?

```bash
solution/deploy.sh 1.6.0
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/deploy.sh 1.6.0
== 1. Check the files, the base and the image
app subnets subnet-000000000000000b0,subnet-000000000000000b4; kl-app-sg sg-000000000000000ba; kl-catalogue-tg; image 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.6.0
== 2. Register a new revision of the task definition family kl-catalogue
kl-catalogue:2  kl-catalogue:1.6.0  ARM64  512 CPU units, 1024 MiB  environment: none
== 3. Point the service at kl-catalogue:2
updated service kl-catalogue to kl-catalogue:2
deployment configuration: circuit breaker True, rollback True, minimum healthy 100%, maximum 200%
== 4. Follow the deployment of kl-catalogue:2
08:59:15  +4s  IN_PROGRESS  kl-catalogue:1: 2 running healthy | kl-catalogue:2: 2 running unknown
08:59:22  +11s  IN_PROGRESS  kl-catalogue:1: 2 running healthy | kl-catalogue:2: 2 running healthy
08:59:29  +18s  IN_PROGRESS  kl-catalogue:2: 2 running healthy
08:59:35  +24s  SUCCESSFUL  kl-catalogue:2: 2 running healthy
deployment SUCCESSFUL: ECS deployment ecs-svc/0000000000000000002 completed.
circuit breaker: MONITORING_COMPLETE, 0 failed task(s), threshold 3
service events of this deployment, oldest first:
  08:59:13  (deployment ecs-svc/0000000000000000002) deployment completed.
  08:59:13  has reached a steady state.
  08:59:13  has started 1 tasks: (task 00000000000000000000000000000003).
  08:59:13  has started 1 tasks: (task 00000000000000000000000000000004).
  08:59:28  has stopped 1 running tasks: (task 00000000000000000000000000000002).
  08:59:28  has stopped 1 running tasks: (task 00000000000000000000000000000001).
tasks now:
  00000003  kl-catalogue:2  RUNNING  HEALTHY  ap-south-1a  10.20.10.9
  00000004  kl-catalogue:2  RUNNING  HEALTHY  ap-south-1a  10.20.10.10
kl-catalogue-tg now:
  10.20.10.10:8080  healthy
  10.20.10.7:8080  draining  Target.DeregistrationInProgress
  10.20.10.8:8080  draining  Target.DeregistrationInProgress
  10.20.10.9:8080  healthy
RESULT: kl-catalogue:2 (kl-catalogue:1.6.0) is live.
```

**Expected:** Revision 2 with the 1.6.0 image. For a moment four tasks run, two of each revision; only when the new two are healthy does ECS stop the old two, whose targets drain for 30 seconds. The deployment ends `SUCCESSFUL` with a circuit breaker count of 0: version 2 deployed with no failed health checks.

### 8. Rehearse: version 3 fails and rolls back

Revision 3 is the 1.6.0 image with one environment variable added. In real life the cause would be a wrong database address or a missing feature flag; here it is `FAIL_HEALTH=true`. A configuration change is a deployment like any other, and the circuit breaker protects it in the same way. Predict the order of the service events, and how many failed tasks the circuit breaker needs for a service of two (lesson 10.2 (Fargate, capacity providers and deployments)). `deploy.sh` exits with status 1 when a deployment fails, as a pipeline step should; `lab-status.sh` then shows the service on one screen.

```bash
solution/deploy.sh 1.6.0 --fail-health; echo "deploy.sh exit status: $?"
./lab-status.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
$ solution/deploy.sh 1.6.0 --fail-health; echo "deploy.sh exit status: $?"
== 1. Check the files, the base and the image
app subnets subnet-000000000000000b0,subnet-000000000000000b4; kl-app-sg sg-000000000000000ba; kl-catalogue-tg; image 000000000000.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.6.0
== 2. Register a new revision of the task definition family kl-catalogue
kl-catalogue:3  kl-catalogue:1.6.0  ARM64  512 CPU units, 1024 MiB  environment: FAIL_HEALTH=true
== 3. Point the service at kl-catalogue:3
updated service kl-catalogue to kl-catalogue:3
deployment configuration: circuit breaker True, rollback True, minimum healthy 100%, maximum 200%
== 4. Follow the deployment of kl-catalogue:3
08:59:53  +4s  IN_PROGRESS  kl-catalogue:2: 2 running healthy | kl-catalogue:3: 2 running unknown
09:00:47  +58s  IN_PROGRESS  kl-catalogue:2: 2 running healthy | kl-catalogue:3: 2 running unhealthy
09:00:54  +65s  IN_PROGRESS  kl-catalogue:2: 2 running healthy | kl-catalogue:3: 2 running unknown
09:01:48  +119s  IN_PROGRESS  kl-catalogue:2: 2 running healthy | kl-catalogue:3: 2 running unhealthy
09:01:55  +126s  ROLLBACK_REQUESTED  kl-catalogue:2: 2 running healthy
09:02:01  +132s  ROLLBACK_IN_PROGRESS  kl-catalogue:2: 4 running healthy
09:02:15  +146s  ROLLBACK_SUCCESSFUL  kl-catalogue:2: 2 running healthy
deployment ROLLBACK_SUCCESSFUL: Service deployment rolled back because the circuit breaker threshold was exceeded.
circuit breaker: TRIGGERED, 4 failed task(s), threshold 3
service events of this deployment, oldest first:
  08:59:51  has started 1 tasks: (task 00000000000000000000000000000006).
  08:59:51  has started 1 tasks: (task 00000000000000000000000000000005).
  09:00:51  (instance 10.20.10.8) (port 8080) is unhealthy in (target-group kl-catalogue-tg) due to (reason Health checks failed with these codes: [404])
  09:00:51  (instance 10.20.10.7) (port 8080) is unhealthy in (target-group kl-catalogue-tg) due to (reason Health checks failed with these codes: [404])
  09:00:52  has started 1 tasks: (task 00000000000000000000000000000007).
  09:00:52  has started 1 tasks: (task 00000000000000000000000000000008).
  09:01:52  (instance 10.20.10.11) (port 8080) is unhealthy in (target-group kl-catalogue-tg) due to (reason Health checks failed with these codes: [404])
  09:01:52  (deployment ecs-svc/0000000000000000003) deployment failed: tasks failed to start.
  09:01:52  (instance 10.20.10.12) (port 8080) is unhealthy in (target-group kl-catalogue-tg) due to (reason Health checks failed with these codes: [404])
  09:01:55  (deployment ecs-svc/0000000000000000004) deployment completed.
  09:01:55  has reached a steady state.
  09:01:56  has started 1 tasks: (task 00000000000000000000000000000009).
  09:01:56  has started 1 tasks: (task 0000000000000000000000000000000a).
  09:02:11  has stopped 1 running tasks: (task 00000000000000000000000000000004).
  09:02:11  has stopped 1 running tasks: (task 00000000000000000000000000000003).
tasks now:
  00000009  kl-catalogue:2  RUNNING  HEALTHY  ap-south-1a  10.20.10.7
  0000000a  kl-catalogue:2  RUNNING  HEALTHY  ap-south-1a  10.20.10.8
kl-catalogue-tg now:
  10.20.10.10:8080  draining  Target.DeregistrationInProgress
  10.20.10.11:8080  draining  Target.DeregistrationInProgress
  10.20.10.12:8080  draining  Target.DeregistrationInProgress
  10.20.10.7:8080  healthy
  10.20.10.8:8080  healthy
  10.20.10.9:8080  draining  Target.DeregistrationInProgress
RESULT: kl-catalogue:3 failed, and the circuit breaker rolled the service back to kl-catalogue:2.
deploy.sh exit status: 1
$ ./lab-status.sh
kl-catalogue on kl-cluster: desired 2, running 2, pending 0; task definition kl-catalogue:2
  deployment PRIMARY kl-catalogue:2: COMPLETED, 2 running of 2
  task 00000009  kl-catalogue:2  RUNNING  HEALTHY  ap-south-1a  10.20.10.7
  task 0000000a  kl-catalogue:2  RUNNING  HEALTHY  ap-south-1a  10.20.10.8
kl-catalogue-tg: 10.20.10.10 draining (Target.DeregistrationInProgress), 10.20.10.7 healthy, 10.20.10.8 healthy, 10.20.10.9 draining (Target.DeregistrationInProgress)
latest service deployment: ROLLBACK_SUCCESSFUL, circuit breaker TRIGGERED 4/3: Service deployment rolled back because the circuit breaker threshold was exceeded.
latest service events, newest first:
  09:02:11  has stopped 1 running tasks: (task 00000000000000000000000000000003).
  09:02:11  has stopped 1 running tasks: (task 00000000000000000000000000000004).
  09:01:56  has started 1 tasks: (task 0000000000000000000000000000000a).
  09:01:56  has started 1 tasks: (task 00000000000000000000000000000009).
  09:01:55  has reached a steady state.
  09:01:55  (deployment ecs-svc/0000000000000000004) deployment completed.
```

**Expected:** The version 3 tasks start, kl-alb reports them unhealthy (`Health checks failed with these codes: [404]` from the stand-in; `[503]` in your account), and ECS replaces them. After the failure count passes the threshold of 3, the service deployment goes through `ROLLBACK_REQUESTED` and `ROLLBACK_IN_PROGRESS` to `ROLLBACK_SUCCESSFUL`, the events show "deployment failed", and the service is back on revision 2 with two healthy tasks. The revision 2 tasks served the whole time. In the emulator the rollback starts two fresh revision 2 tasks before it stops the older ones.

### 9. Complete the five exercises

Clear the rehearsal service with `SERVICE_ONLY=1 ./cleanup.sh`, which keeps the emulator's base. Then fill the gaps in `starter/`: the FROM, USER and ENTRYPOINT instructions (EXERCISE 1, `Dockerfile`), the create-repository command (EXERCISE 2, `setup-ecr.sh`), the two lifecycle rules (EXERCISE 3, `lifecycle-policy.json`), the runtime platform and the container health check (EXERCISE 4, `task-definition.json`) and the deployment configuration (EXERCISE 5, `deploy.sh`). For each one, predict what would go wrong in your account without it and which line of `verify.sh` would fail. The scripts stop with a message while an exercise is missing. Then run `starter/setup-ecr.sh`, `starter/build-push.sh 1.5.0 --dry-run`, `./emulator-images.sh 1.5.0 1.6.0` and `starter/deploy.sh` for versions 1, 2 and 3 against the emulator.

**Expected:** The starter scripts end like the solution's, and `./verify.sh` in the emulator prints the same PASS, INFO and SKIP lines as in the verification step below.

### 10. Deploy the base in your account

Open a fresh terminal that is not pointed at the emulator, sign in, and deploy base-cdk. `cdk bootstrap` is needed once per account and Region; skip it if an earlier lab did it. `-c allowedCidr` lets only your current public IPv4 address reach kl-alb. `cdk deploy` lists the IAM and security group changes and asks before it makes them. The deploy takes about five minutes; start the lab timer when it finishes.

```bash
aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
cd base-cdk
cdk bootstrap "aws://$(aws sts get-caller-identity --query Account --output text)/ap-south-1"
cdk deploy -c expires="$(date -u -d '+2 days' +%F)" -c allowedCidr="$(curl -s https://checkip.amazonaws.com)/32"
cd ..
```

*Illustrative (not run): Needs a real AWS account; kl-alb and the interface endpoints are billed by the hour from here on.*

**Expected:** The outputs KlContainersBase.AlbDnsName, KlContainersBase.TargetGroupArn and KlContainersBase.ExecutionRoleArn.

### 11. Create the repository and push versions 1 and 2

Run your `setup-ecr.sh`, build the JAR if step 1 ran on another machine, and push both versions. The first build pulls the arm64 Corretto base, about 156 MB; the second reuses it, so it takes seconds, and ECR stores the shared layers once. Then read what ECR stored: the image's architecture and user come from its configuration, which `build-push.sh` fetches from the registry without pulling the image. Optional smoke test of the arm64 image on your x86 laptop: register QEMU once with `docker run --privileged --rm tonistiigi/binfmt --install arm64`, then `docker run --rm --platform linux/arm64 -p 18080:8080 "$REPO_URI:1.6.0"` and `curl localhost:18080/health` from another terminal; under emulation the JVM takes several seconds to start.

```bash
starter/setup-ecr.sh
(cd ../shared/catalogue-service && mvn -q package)
starter/build-push.sh 1.5.0
starter/build-push.sh 1.6.0
source ./lab-env.sh
aws ecr describe-images --repository-name kl-catalogue \
  --query 'sort_by(imageDetails, &imagePushedAt)[].[imageTags[0], imageSizeInBytes, imageScanStatus.status]' --output text
```

*Illustrative (not run): Needs Docker Engine with buildx in WSL 2 and a real ECR repository.*

**Expected:** Each push ends with the tag, its digest, about 156 MB compressed, `{"architecture":"arm64","os":"linux","user":"65534:65534",…}` and a basic scan that completes within minutes; the findings list the Amazon Linux 2023 packages that have known CVEs, if any. Pushing 1.6.0 a second time stops: the tag is immutable.

### 12. Run version 1 on Fargate

Run your `deploy.sh`. A Fargate task needs about a minute here: capacity, its network interface, the image pull through the endpoints, the JVM, then two load balancer health checks. While you wait, open the log stream of a task in the CloudWatch console (/ecs/kl-catalogue, prefix catalogue) and look for the service's start-up line. Then ask kl-alb a few times which task answers.

```bash
starter/deploy.sh 1.5.0
source ./lab-env.sh
for i in 1 2 3 4; do curl -s "http://$ALB_DNS/api/info" | jq -c '{version, host}'; done
```

*Illustrative (not run): Needs a real AWS account; every task is billed from the start of its image pull.*

**Expected:** `RESULT: kl-catalogue:1 (kl-catalogue:1.5.0) is live.`, tasks in ap-south-1a and ap-south-1b with addresses in 10.20.10.0/24 and 10.20.11.0/24, two healthy targets, and `/api/info` answering version 1.5.0 from two different host names (each task's own).

### 13. Roll out version 2 under a probe

Start the probe first, in a second terminal: the Module 5 load generator sends five requests a second to `/api/info` for 20 minutes and reports which versions answered and how many requests failed. Then deploy version 2 and watch the probe's versions column change while its 5xx count stays at zero.

```bash
# terminal 2: the probe (it runs through versions 2 and 3)
source ./lab-env.sh && java ../m05-asg/load/KlLoad.java --url "http://$ALB_DNS/api/info" --rate 5 --minutes 20
# terminal 1: version 2
starter/deploy.sh 1.6.0
```

*Illustrative (not run): Needs a real AWS account: in the emulator the probe would only reach the stand-ins.*

**Expected:** `deploy.sh` ends with `SUCCESSFUL` and a circuit breaker count of 0 after three to five minutes. The probe's lines move from `versions 1.5.0=50` through a mix to `versions 1.6.0=50`, with `5xx 0` and `no answer 0` in every line: the first part of Done.

### 14. Release version 3 and watch the circuit breaker roll it back

Keep the probe running. The version 3 tasks start and register in kl-catalogue-tg, fail their health checks with 503, and are replaced, while kl-alb keeps sending all traffic to the healthy version 2 tasks. Each failed task needs the 60-second grace period and two failed checks before ECS replaces it, so the rollback takes several minutes in your account. Watch `watch -n 10 ./lab-status.sh` in a third terminal if you like. Do not stop anything by hand: the point is that the service recovers without you.

```bash
starter/deploy.sh 1.6.0 --fail-health; echo "deploy.sh exit status: $?"
aws ecs describe-services --cluster kl-cluster --services kl-catalogue \
  --query "services[0].events[?contains(message, 'deployment') || contains(message, 'unhealthy')].[createdAt, message]" --output text | head -12
```

*Illustrative (not run): Needs a real AWS account: there the JVM answers 503 and the health checks fail on real tasks.*

**Expected:** `RESULT: kl-catalogue:3 failed, and the circuit breaker rolled the service back to kl-catalogue:2.` with exit status 1, after events such as `is unhealthy in (target-group …) due to (reason Health checks failed with these codes: [503])` and `deployment failed: tasks failed to start.` The probe still shows only `versions 1.6.0` and `5xx 0`, and ends with `5xx or no answer: 0`. Run `verify.sh` next: the second part of Done.

## Verify

`verify.sh` checks the repository (immutable tags, scan on push, the two lifecycle rules, the images 1.5.0 and 1.6.0, and in your account an arm64 image that does not run as root), the service (Fargate, the app subnets without public IPs, kl-catalogue-tg on port 8080 with a grace period, 100% and 200%, the circuit breaker with rollback), the revision it runs (ARM64 on Linux, 0.5 vCPU and 1 GB, kl-ecs-execution-role, a version tag, a container health check, awslogs, no `FAIL_HEALTH`), the steady state (one deployment `COMPLETED`, every task on that revision and `HEALTHY`, the healthy targets exactly the tasks' addresses, two AZs, `/api/info` through kl-alb answering 1.6.0) and Done: version 2's deployment `SUCCESSFUL` with no health check failures in its time window, and version 3's `ROLLBACK_SUCCESSFUL` back to the running revision, with the health check failures and "deployment failed" in the service events. Here it ran against the emulator after the rehearsal, so the image check prints INFO (the images are stand-ins) and the AZ spread prints SKIP, because the emulator puts every task in one AZ. In your account, run it after the last step; the service keeps only its 100 newest events, so do not wait days.

```bash
./verify.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
PASS  base: kl-vpc, kl-alb with kl-catalogue-tg (ip targets), kl-ecs-execution-role
PASS  kl-catalogue has immutable tags
PASS  kl-catalogue scans every image on push
PASS  lifecycle policy: untagged sinceImagePushed 7; tagged imageCountMoreThan 20
PASS  images in kl-catalogue: 1.5.0 1.6.0
INFO  image 1.6.0: arm64, user 65534:65534 (a stand-in from emulator-images.sh; in your account this checks the image your Dockerfile built)
PASS  kl-catalogue runs on Fargate
PASS  tasks go into the two kl-app subnets with kl-app-sg and no public IP
PASS  the service registers container catalogue, port 8080, in kl-catalogue-tg (grace period 60 s)
PASS  deployment circuit breaker on with rollback (threshold BOUNDED_PERCENT 50)
PASS  rolling updates keep 100% healthy and run up to 200% of the tasks
PASS  kl-catalogue:2: runtime platform ARM64 on LINUX
PASS  kl-catalogue:2: Fargate, awsvpc, 512 CPU units (0.5 vCPU) and 1024 MiB
PASS  kl-catalogue:2: image kl-catalogue:1.6.0 with a version tag, execution role kl-ecs-execution-role
PASS  kl-catalogue:2: container health check on /health every 10 s, logs to /ecs/kl-catalogue
PASS  kl-catalogue:2: no FAIL_HEALTH, so this is a healthy release
PASS  steady: one deployment, COMPLETED, 2 of 2 tasks running
PASS  every task runs kl-catalogue:2 and is RUNNING and HEALTHY (2 tasks)
PASS  kl-catalogue-tg: the healthy targets are exactly the tasks' addresses (10.20.10.7,10.20.10.8)
SKIP  AZ spread: every task is in ap-south-1a (AWS Emulator places all tasks in one AZ; AWS spreads them)
PASS  http://127.0.0.1:40119/api/info answers version 1.6.0 (the stand-in)
PASS  version 2: kl-catalogue:2 replaced kl-catalogue:1 with no failed health checks (circuit breaker count 0, no unhealthy-task events)
PASS  version 3: kl-catalogue:3 failed and was rolled back to kl-catalogue:2 (circuit breaker TRIGGERED, 4 failed tasks, threshold 3)
PASS  service events: 4 health check failure(s), then "(deployment ecs-svc/0000000000000000003) deployment failed: tasks failed to start."
All checks passed.
```

## If something goes wrong

- **Every task of a new revision stops a few seconds after it starts, `stoppedReason` says "Essential container in task exited", and the task's log stream shows `exec format error`. On version 1 the deployment never completes; on a later version the circuit breaker rolls it back.** Cause: The image holds x86 binaries but the task definition asks for `ARM64`: it was built with a plain `docker build` (or `--platform linux/amd64`) on the x86 laptop, so the Corretto layer it contains cannot run on Graviton. Fix: Build with `--platform linux/arm64`, as `build-push.sh` does, and check the result with `source ./lab-env.sh && kl_image_config 1.6.1 | jq .architecture` before you deploy. Tags are immutable, so push the fixed image as a new version (1.6.1) and deploy that.
- **Version 1 never reaches `SUCCESSFUL`: `deploy.sh` shows tasks starting again and again, the events say "failed container health checks" or "is unhealthy in (target-group …)", and with no earlier completed deployment there is nothing to roll back to.** Cause: The container health check cannot pass: the image has no `curl` (a different base image, such as a distroless or minimal one), the service listens on another port than 8080, or `startPeriod` and the grace period are shorter than the JVM's start-up on half a vCPU. The target group's check fails for the port mistake too. Fix: Read why the tasks stopped: `aws ecs describe-tasks --cluster kl-cluster --tasks $(aws ecs list-tasks --cluster kl-cluster --desired-status STOPPED --query "taskArns[0:3]" --output text) --query "tasks[].[stoppedReason, containers[0].healthStatus]"`, and the start-up lines in /ecs/kl-catalogue. Keep the Amazon Linux 2023 Corretto base (it ships `curl`), `PORT=8080` and the 8080 port mapping, then push a new version and deploy it.
- **`deploy.sh 1.6.0 --fail-health` prints `IN_PROGRESS` for many minutes, and you suspect it is stuck.** Cause: Nothing is wrong: each failed task needs its image pull and JVM start, the 60-second grace period, two failed checks 10 seconds apart and 30 seconds of draining before ECS replaces it, and the circuit breaker needs three such failures for a service of two. If `deploy.sh` ends with the deployment `FAILED` or `STOPPED` instead of rolled back, rollback was off in the deployment configuration (EXERCISE 5). Fix: Wait, and watch `./lab-status.sh`: the circuit breaker count rises to the threshold, then the rollback runs. Do not stop tasks by hand. If rollback was off, put `rollback=true` back into `DEPLOYMENT_CONFIG` and restore the service with `starter/deploy.sh 1.6.0`, which registers a healthy revision and deploys it.

## Clean up

`cleanup.sh` scales kl-catalogue to zero tasks first, so that nothing starts replacements, waits for the tasks to stop, and deletes the service. Then it deregisters and deletes every revision of the family kl-catalogue, deletes kl-cluster, deletes every image in kl-catalogue and then the repository, deletes the stack KlContainersBase (and again, skipping what failed, if a task's network interface was still attached), removes any part of the base that still exists by name and tag, and ends with the sweep. It removes the lab's tags from the ECS resources before deleting them, because a deleted cluster, service or task definition can stay visible as `INACTIVE` for a while, and the sweep searches for the tag. It keeps the CDKToolkit bootstrap stack, which later CDK labs reuse, and your local kl-builder (`docker buildx rm kl-builder` removes it). `SERVICE_ONLY=1 ./cleanup.sh` stops after the repository and keeps the base, which is still billed by the hour. Here it ran against the emulator after `verify.sh`.

```bash
./cleanup.sh
```

Output (real, ran 2026-12-27 against AWS Emulator):

```text
scaled kl-catalogue to 0 tasks; waiting for them to stop
deleted service kl-catalogue
deregistered kl-catalogue:1
deregistered kl-catalogue:2
deregistered kl-catalogue:3
deleted task definition kl-catalogue:1
deleted task definition kl-catalogue:2
deleted task definition kl-catalogue:3
deleted cluster kl-cluster
deleted 2 image ID(s) from kl-catalogue
deleted repository kl-catalogue
stack KlContainersBase: not found
deleted load balancer kl-alb
deleted target group kl-catalogue-tg
deleted the VPC endpoints
deleted kl-vpc vpc-0000000000000008f with its security groups, subnets, route tables and internet gateway
deleted log group /ecs/kl-catalogue
deleted role kl-ecs-execution-role
KiranaLoop sweep: 2026-12-27 09:03 UTC, Regions: ap-south-1 ap-south-2 us-east-1
STATE REGION      CHECK                          RESOURCE
SKIP  ap-south-2  Region not enabled             -

Skipped (not enabled): ap-south-2
PASS: nothing billable found in 86 checks.
```

## Reflection

The circuit breaker caught version 3 only because `/health` failed. Suppose version 4 passes `/health` but answers 500 on `/api/products` for every store in Pune: what would you add so that ECS rolls it back as well (think of the deployment alarms in lesson 10.2 (Fargate, capacity providers and deployments)), and how would you set the grace period and the failure threshold for a 40-task service released during the 17:30 evening rush?

## Files

- `starter/`: what you begin with
- `solution/`: a finished version to compare with
- `verify.sh`: prints PASS or FAIL per check
- `cleanup.sh`: deletes everything this lab created
- `cost.md`: what the lab costs, and what it costs if left running
