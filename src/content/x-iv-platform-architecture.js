/* Interview bank, part 4 (task xiv4): 15 questions on containers and infrastructure as code
   (iv-containers-iac-01 to -15), 15 on observability, operations and security services
   (iv-operations-01 to -15) and 15 on architecture, DR, cost and migration (iv-architecture-01 to -15).
   Grounded in Modules 1, 10, 11, 12 and 13; facts and sources in research/modules/xiv4.md.
   Must-include questions from brief A10: 30, 31, 32 (containers-iac), 33 (operations), 1, 34, 36 (architecture). */
COURSE.addInterview([
  // ------------------------------------------------------------ containers and infrastructure as code
  {
    id: 'iv-containers-iac-01', cat: 'containers-iac', module: 'm10', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What are the main Amazon ECS objects (cluster, task definition, task and service), and how do they fit together?`,
    answer: `A task definition says what to run, a task is one running copy of it, a service keeps a number of tasks running, and a cluster is the boundary they live in.

The **task definition** is a versioned JSON document: the image, CPU and memory, ports, environment variables and secrets, the health check, the log configuration, the network mode and two IAM roles. Every change registers a new revision, such as \`kl-catalogue:3\`, and old revisions stay available for a rollback. A **task** is one instantiation of a revision: one or more containers that start and stop together. A **service** keeps a desired count of tasks of one revision running, replaces any task that stops or fails its health checks, registers tasks with a load balancer target group, scales them and runs deployments. A **cluster** groups services and tasks, and its capacity providers decide where tasks run: Fargate, Fargate Spot, your own EC2 instances or ECS Managed Instances.

At KiranaLoop, the service \`kl-catalogue\` in \`kl-cluster\` keeps two Fargate tasks of the catalogue image from ECR behind \`kl-alb\`. Each task uses the \`awsvpc\` network mode, so it gets its own network interface, private IP and security group, and the target group uses target type \`ip\`.

Standalone tasks started with \`run-task\` suit batch work such as a nightly price import, because nothing restarts them. When something goes wrong, I read the service events and the stopped task's \`stoppedReason\` first.`,
    followups: [
      { q: `How does this map to what you ran on EC2 before?`,
        a: `The launch template and user data become the task definition, the Auto Scaling group becomes the service, an instance refresh becomes a service deployment, and the instance profile becomes the task role. Start-up shrinks from an instance boot to an image pull and a JVM start.` },
      { q: `Why does an awsvpc service need target type ip?`,
        a: `Each task has its own network interface and private address rather than an instance and a port, so the load balancer registers IP addresses. The target type cannot be changed later; a group created as \`instance\` has to be replaced.` }
    ],
    why: `It defines each object by its job and shows how they connect, then grounds them in one concrete service with its network mode and target group. Revisions for rollback and the stopped-task reason for debugging show hands-on use rather than a memorised list.`
  },
  {
    id: 'iv-containers-iac-02', cat: 'containers-iac', module: 'm10', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What is the difference between an ECS task execution role and a task role?`,
    answer: `The execution role is what ECS itself uses to start the task; the task role is what your code uses once it runs. Keeping them apart stops the platform's permissions leaking into the application, and the other way round.

The **task execution role** is used by the ECS and Fargate agents, never by your containers. It pulls the image from private ECR, writes container output to CloudWatch Logs through the \`awslogs\` driver, and fetches the secrets and parameters listed in the task definition's \`secrets\` section before the container starts. The **task role** is for the application: the AWS SDK picks up its temporary credentials from the container credentials endpoint at \`169.254.170.2\`, so no access keys exist anywhere. Both roles trust \`ecs-tasks.amazonaws.com\`.

For the KiranaLoop catalogue service, the execution role has \`AmazonECSTaskExecutionRolePolicy\` plus \`secretsmanager:GetSecretValue\` on the one secret it injects, and \`kms:Decrypt\` if a customer managed key encrypts that secret. The task role allows only what the Java code calls, such as \`s3:GetObject\` on the product images prefix.

The mistakes come in pairs. Put the secret permission on the task role and the task never starts: it stops with \`ResourceInitializationError\`. Put application permissions on the execution role and the code gets AccessDenied; the role session in the error message tells you which role was used. I also keep secrets out of \`environment\`, where anyone allowed to describe the task definition can read them.`,
    followups: [
      { q: `On EC2 capacity, how do you stop containers using the instance's own role?`,
        a: `For \`awsvpc\` tasks, set \`ECS_AWSVPC_BLOCK_IMDS=true\` in the ECS agent configuration (bridge mode needs an iptables rule), so containers cannot reach the instance metadata service and only ever get their task role.` },
      { q: `The application writes some logs itself with the SDK. Which role needs the CloudWatch Logs permission for that?`,
        a: `The task role, because the application makes those calls. The execution role covers only the \`awslogs\` driver, which ECS runs on the task's behalf.` }
    ],
    why: `It explains who uses each role and when, which is exactly what the question tests, and ties each permission to a concrete need of one service. Naming the failure symptom of each mix-up shows the candidate has debugged this rather than only read about it.`
  },
  {
    id: 'iv-containers-iac-03', cat: 'containers-iac', module: 'm10', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Finance asks you to cut the cost of the catalogue service on Fargate. Would you move it to Fargate Spot, EC2 capacity or ECS Managed Instances?`,
    answer: `First I would rightsize the task and run it on arm64, then put only the extra tasks on Fargate Spot. Moving the whole service off Fargate makes sense only for a large, steady fleet.

Fargate bills the CPU and memory a task asks for, per second, so an oversized task is the first waste; Container Insights shows what the JVM really uses. Graviton is cheaper for the same size: {{price:fargate.vcpu.hour.arm}} against {{price:fargate.vcpu.hour.x86}}. The catalogue task of half a vCPU and 1 GB costs about {{cost:730 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} a month.

**Fargate Spot** is up to 70% cheaper, but AWS can reclaim a task with a two-minute warning and a SIGTERM, and ECS never falls back to regular Fargate by itself. So the capacity provider strategy keeps a base of two tasks on \`FARGATE\` and puts extra tasks on \`FARGATE_SPOT\`, and the service finishes in-flight requests within \`stopTimeout\`.

**EC2 capacity** packs tasks onto my own Auto Scaling group. It is cheapest for a big, steady fleet under a Savings Plan, but I patch AMIs and scale two layers. **ECS Managed Instances** gives EC2 instance types, GPUs or privileged capabilities while AWS patches and replaces the instances, for a fee per instance-hour on top of the EC2 price.

For two to six small tasks I would stay on Fargate, add a Compute Savings Plan once a month of usage is known, and scale non-production services to zero at night.`,
    followups: [
      { q: `With base 2 and weight 1 on FARGATE and weight 3 on FARGATE_SPOT, where do ten tasks run?`,
        a: `The base puts two tasks on Fargate first; the other eight are split 1:3, so two more on Fargate and six on Spot. Four tasks on Fargate and six on Fargate Spot in total.` },
      { q: `What breaks when you switch the task definition to ARM64?`,
        a: `Any image built only for amd64: its tasks exit with \`exec format error\`. Build a multi-architecture image with \`docker buildx\` and check the platforms of the image in ECR before the deployment.` }
    ],
    why: `It sequences the savings, rightsizing and Graviton before any platform change, and prices the task with real numbers. Each alternative comes with the operational work it adds, which is the trade-off hidden in finance's request.`
  },
  {
    id: 'iv-containers-iac-04', cat: 'containers-iac', module: 'm10', type: 'design', difficulty: 2, freq: 'very common', must: 30,
    q: `ECS on Fargate versus EKS for a team of five engineers: which would you choose, and why?`,
    answer: `For five engineers shipping services only to AWS, ECS on Fargate, unless the team already runs Kubernetes or must run the same workloads outside AWS.

The deciding factor is operating load. ECS has no cluster fee and no control plane to upgrade: the team maintains task definitions and images, and ECS works natively with IAM task roles, ALB target groups, CloudWatch Logs, and deployments with a circuit breaker or built-in blue/green. Fargate removes the servers too.

EKS gives you the Kubernetes API and its tools, such as Helm, operators and Argo CD, plus portability across clouds and data centres, and it suits a platform shared by many teams. It costs {{price:eks.cluster.hour}} per cluster before any nodes, about {{cost:eks.cluster.hour * 730}} a month. Kubernetes ships a minor version about every four months; EKS supports each for 14 months, then moves it into 12 months of extended support at {{price:eks.cluster.extended.hour}}, which is the default if nobody upgrades. So upgrades are a recurring project: control plane, add-ons, then nodes.

For KiranaLoop, five Java developers who have never run Kubernetes and deploy only to AWS, ECS on Fargate wins: fewer moving parts and more time for the product. I would revisit the choice if we hired people with Kubernetes experience, needed Kubernetes-only tools, or had to run on premises. Then I would start with EKS Auto Mode, which runs the nodes, and Pod Identity for AWS credentials, so the team operates as little as possible.`,
    followups: [
      { q: `What does EKS Auto Mode take off the team?`,
        a: `The nodes and their core add-ons: it launches, scales, patches and replaces Bottlerocket nodes with Karpenter, and runs load balancing, storage, pod networking and the Pod Identity Agent, for a fee per instance-hour on top of EC2. The cluster fee and the version upgrades of the control plane remain.` },
      { q: `An EKS cluster's bill jumped although nobody changed anything. Why?`,
        a: `Its Kubernetes version left standard support and moved into extended support, which is on by default, so the cluster fee rose to {{price:eks.cluster.extended.hour}}. Upgrade, or set the upgrade policy to \`STANDARD\` so EKS upgrades the control plane instead of charging for extended support.` }
    ],
    why: `It gives a clear recommendation tied to the team's size and skills, then backs it with the real costs of EKS: the cluster fee and the upgrade cycle with its extended-support trap. Saying what would change the decision, and how to start on EKS if it did, shows judgement rather than a preference.`
  },
  {
    id: 'iv-containers-iac-05', cat: 'containers-iac', module: 'm10', type: 'concept', difficulty: 2, freq: 'common',
    q: `How do you deploy a new version of an ECS service safely, and how does it roll back automatically?`,
    answer: `With a rolling update guarded by the deployment circuit breaker and CloudWatch alarms, or, for risky changes, a built-in blue/green or canary deployment.

A deployment starts when the service gets a new task definition revision. In a rolling update, \`minimumHealthyPercent\` (default 100) is the floor of healthy tasks and \`maximumPercent\` (default 200) the ceiling, so ECS starts new tasks before it stops old ones. A new task counts once it is running, passes its container health check and is healthy in the target group.

The **circuit breaker** counts tasks that fail to start, then tasks replaced after failed health checks. At its threshold, by default half the desired count but at least three, the deployment fails, and with \`rollback\` on ECS redeploys the last deployment that completed. **Deployment alarms** catch versions that start fine but serve errors, such as the 5xx count on \`kl-alb\`. A \`SERVICE_DEPLOYMENT_FAILED\` event goes to the team through EventBridge.

**Blue/green**, built into ECS since 2025, starts the new revision beside the old one, can send it test traffic, shifts production at once and keeps the old tasks for a bake time, so rolling back is instant; the linear and canary strategies shift traffic in steps instead. The price is double capacity while it runs.

At KiranaLoop, catalogue releases roll with the circuit breaker, and a new database driver would go blue/green. The circuit breaker cannot rescue a service's first deployment: there is no completed deployment to return to.`,
    followups: [
      { q: `Why can minimumHealthyPercent 100 with maximumPercent 100 stall a deployment?`,
        a: `ECS may neither stop an old task, which would drop below 100%, nor start a new one, which would exceed 100%. Keep the defaults, or use 50 and 100 when capacity is tight.` },
      { q: `The circuit breaker rolled back. Where do you look first?`,
        a: `The service events and \`describe-service-deployments\` for the reason, then the stopped tasks' \`stoppedReason\`, then the container logs in CloudWatch.` }
    ],
    why: `It explains the pace settings, both failure detectors and exactly what a rollback redeploys, then picks a strategy per kind of change. Knowing the first-deployment limit and the capacity cost of blue/green separates experience from a feature list.`
  },
  {
    id: 'iv-containers-iac-06', cat: 'containers-iac', module: 'm10', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `After a deployment, the new ECS tasks fail their load balancer health checks and the service rolls back. How do you find the cause?`,
    answer: `I separate three cases: the new version is broken, it is checked before it is ready, or the check cannot reach it. The evidence tells me which before I change anything.

First the service events and \`describe-service-deployments\` give the reason and the circuit breaker count, and the stopped tasks' \`stoppedReason\` confirms they started and were then stopped for failed ELB health checks. The target group's health description adds a reason code: \`Target.Timeout\` means no answer, \`Target.ResponseCodeMismatch\` an answer with the wrong status.

Then the usual causes, in order:
- **The version is broken**: a crash at start-up, a missing configuration value, or a deep \`/health\` that fails because a dependency does. The container logs in CloudWatch show it. The Module 10 lab breaks version 3 on purpose with \`FAIL_HEALTH=true\`.
- **Checked too early**: the JVM needs 40 seconds, but the service's health check grace period is 0, the default. Set 60 to 120 seconds, and a container health check \`startPeriod\`.
- **Wrong settings**: the path, port or success codes of the check no longer match the new revision, or the container listens on a different port.
- **Network**: \`kl-app-sg\` must allow 8080 from \`kl-alb-sg\`, and the tasks must sit in subnets the load balancer reaches.

To confirm, I call the health path with \`curl\` on a task's private IP from inside the VPC. The fix ships as a new revision, while the rollback keeps the old one serving customers.`,
    followups: [
      { q: `What if the tasks never reach RUNNING at all?`,
        a: `Then it is a start-up failure, not a health check: \`CannotPullContainerError\` (the tag does not exist, or there is no path to ECR), \`ResourceInitializationError\` (the execution role cannot read a secret) or \`exec format error\` (an x86 image on an ARM64 task).` },
      { q: `Why can a deep health check hurt you?`,
        a: `If \`/health\` also checks the database, one database blip makes every task fail at once and ECS replaces healthy containers. Keep the load balancer check shallow and watch dependencies with alarms.` }
    ],
    why: `It starts from evidence (events, stopped reasons, target reason codes) and narrows to the four classic causes with a fix for each. Separating start-up failures from health check failures shows a structured method, which is what a troubleshooting interview scores.`
  },
  {
    id: 'iv-containers-iac-07', cat: 'containers-iac', module: 'm10', type: 'troubleshooting', difficulty: 3, freq: 'occasional',
    q: `Over a weekend the NAT gateway charges for kl-vpc jumped, and the catalogue service's events show tasks being replaced every few minutes. What happened, and what do you change?`,
    answer: `Most likely a replacement loop: tasks kept starting, failing their health checks and being replaced, and every new Fargate task pulled the whole image from ECR through the NAT gateway.

Fargate caches nothing between tasks. Each task runs on a fresh, single-use host and downloads every layer again. ECS slows down retries only for tasks that never reach RUNNING; tasks that start and then fail their load balancer health checks are replaced at full speed, indefinitely. A deployment without the circuit breaker, or a service's first deployment, can churn like this all weekend. A 400 MB image pulled 3,000 times is about 1,200 GB, processed at {{price:vpc.nat.zonal.gb}}: roughly {{cost:vpc.nat.zonal.gb * 1200}}, plus the Fargate time of every short-lived task.

To confirm, Cost Explorer grouped by usage type shows the NAT gateway bytes rising on the day the loop began, the gateway's \`BytesOutToDestination\` metric shows the hour, and the service events and stopped reasons show the loop.

The fixes, in order:
- **Stop the loop**: roll back to the last good revision, and turn on the circuit breaker with rollback for every service.
- **Take image pulls off the NAT**: interface endpoints for \`ecr.api\` and \`ecr.dkr\`, the free S3 gateway endpoint for the layers, and a \`logs\` endpoint. Each interface endpoint costs {{price:vpc.endpoint.interface.hour}} per AZ plus {{price:vpc.endpoint.interface.gb}}, far less than NAT processing at this volume.
- **Shrink the image**: a slim base and fewer layers.
- **Alert**: an EventBridge rule on \`SERVICE_DEPLOYMENT_FAILED\` and a Cost Anomaly Detection monitor that watches the NAT usage.`,
    followups: [
      { q: `Why not remove the NAT gateway altogether?`,
        a: `Then tasks need an endpoint for everything they call: \`ecr.api\`, \`ecr.dkr\`, the S3 gateway endpoint, \`logs\` and \`secretsmanager\`. Without them new tasks fail with \`CannotPullContainerError\` and an i/o timeout, and calls to the internet, such as the payment provider, still need a NAT gateway or a proxy.` },
      { q: `How would the circuit breaker have limited the damage?`,
        a: `It fails the deployment at its threshold, three failed tasks for a small service, and rolls back to the last completed revision, so the loop stops after a handful of pulls instead of thousands.` }
    ],
    why: `It connects the bill to its mechanism, no image cache on Fargate plus no back-off for health check failures, and puts a number on it. The fixes stop the loop, move the traffic off the NAT gateway and add alerts, in the order an interviewer wants to hear.`
  },
  {
    id: 'iv-containers-iac-08', cat: 'containers-iac', module: 'm10', type: 'concept', difficulty: 2, freq: 'common',
    q: `How do you manage container images in ECR so that deployments are reproducible and safe?`,
    answer: `Four habits: tags nobody can overwrite, lifecycle rules that never delete what production needs, scanning that covers the libraries, and controlled base images.

**Immutable tags.** Each service has its own private repository, such as \`kl-catalogue\`, with tag immutability on, so pushing an existing tag fails with \`ImageTagAlreadyExistsException\`. Images carry the release version and the Git commit, never \`latest\`, so \`1.6.0\` always means one digest and a rollback deploys exactly the bits that ran before.

**Lifecycle policies.** Untagged images expire after a week and the newest twenty releases are kept, far more than we ever roll back through. A rule such as "keep the last five" can delete an image a running service still uses, and the next scale-out then fails to pull it. I run the preview before every policy change.

**Scanning.** Basic scanning checks operating system packages on push or on demand. For a Java service most of the risk sits in the JAR's dependencies, so production repositories use enhanced scanning with Amazon Inspector, which also covers language packages and rescans as new CVEs appear, at {{price:inspector.ecr.scan}} for the first scan. Findings reach EventBridge.

**Base images.** CI pulls public base images such as Corretto through a pull through cache rule, which avoids public rate limits and keeps builds working when the upstream registry is slow.

Around all four, the pipeline builds an image once, scans it and promotes the same digest from test to production instead of rebuilding it.`,
    followups: [
      { q: `Why do Fargate tasks in private subnets need the S3 gateway endpoint to pull from ECR?`,
        a: `ECR serves the image layers from S3. The \`ecr.api\` and \`ecr.dkr\` endpoints handle authentication and manifests; without a path to S3 the layer downloads time out.` },
      { q: `What does a digest give you that a tag does not?`,
        a: `A digest is the hash of the image manifest, so it always names the same content. A tag is a pointer that can move unless the repository is immutable.` }
    ],
    why: `Each practice is tied to the failure it prevents: untraceable releases, broken rollbacks, missed library vulnerabilities and rate limits. Building once and promoting by digest shows the candidate thinks about the whole supply chain.`
  },
  {
    id: 'iv-containers-iac-09', cat: 'containers-iac', module: 'm11', type: 'scenario', difficulty: 2, freq: 'very common',
    q: `A teammate's change to a CloudFormation stack renames the kl-orders table. What happens on deploy, and how do you protect stateful resources in infrastructure as code?`,
    answer: `A new name means replacement: CloudFormation creates a new, empty table under the new name, points every reference at it, and then deletes \`kl-orders\` with all its orders, unless a policy keeps it.

Every property has an update behaviour: no interruption, some interruption, or replacement. A DynamoDB table's name and key schema require replacement, and nothing is copied across. A change to the key schema that keeps the custom name fails instead, because CloudFormation cannot create the new table under a name that is still taken.

So the protections stack up:
- **Read the change set.** Its \`Replacement\` column (True, False or Conditional) and \`PolicyAction\` (for example \`ReplaceAndDelete\`) show this before anything happens. With the CDK, the pull request runs \`cdk diff --fail-on destructive\`, which fails on any replacement or deletion.
- **Keep the old resource.** \`DeletionPolicy\` and \`UpdateReplacePolicy\` set to \`Retain\` or \`Snapshot\`; the CDK writes both as \`Retain\` for a table by default. That saves the data, not the outage: the application would still switch to the empty table.
- **Service guards.** DynamoDB deletion protection and point-in-time recovery, and termination protection on the data stack.
- **A stack policy** that denies \`Update:Replace\` and \`Update:Delete\` on the table.
- **Stable identities.** In the CDK the construct path decides the logical ID, so renaming or moving a construct replaces its resource. KiranaLoop keeps tables in the \`KlData\` stack, which changes rarely.

If a new table is really needed, I create it beside the old one and migrate the data deliberately.`,
    followups: [
      { q: `What happens when a stack update fails halfway?`,
        a: `CloudFormation rolls back to the last working state and ends in \`UPDATE_ROLLBACK_COMPLETE\`. With \`--disable-rollback\` it keeps what succeeded so you can fix and retry; if the rollback itself fails, \`continue-update-rollback\` can skip the resource that blocks it.` },
      { q: `You delete a stack whose table has Retain. What is left?`,
        a: `The table, outside CloudFormation's care, with its data and its charges. Its event says \`DELETE_SKIPPED\`, so delete it deliberately and run the sweep script.` }
    ],
    why: `It names the mechanism, update behaviour and replacement, and then layers defences from preview to policy to service settings with the exact change set fields and CDK command. Pointing out that Retain saves data but not availability, and that construct IDs drive replacements, shows real experience.`
  },
  {
    id: 'iv-containers-iac-10', cat: 'containers-iac', module: 'm11', type: 'concept', difficulty: 2, freq: 'common', must: 31,
    q: `CloudFormation drift: what is it, and how do you handle it?`,
    answer: `Drift is the gap between what CloudFormation believes it deployed and what really exists, usually because someone changed a resource by hand during an incident.

Drift detection compares every property that the template or its parameters set explicitly with the live value, and marks resources \`MODIFIED\`, \`DELETED\`, \`IN_SYNC\`, or \`NOT_CHECKED\` for types it cannot check. Properties the template never set are not compared, so a changed default still looks in sync.

I handle it in three steps. **Detect** on a schedule: KiranaLoop's \`drift.yml\` workflow runs \`cdk drift --fail\` every weekday morning with a read-only role, and I run it after every incident. **Decide**, using CloudTrail to see who changed what and why. If the change was right, say a raised visibility timeout that ended a retry storm, I put it into the code and deploy, so code and reality agree again. If it was wrong, I revert it with a drift-aware change set (\`--deployment-mode REVERT_DRIFT\`, or \`cdk deploy --revert-drift\`), which compares the actual state, the last deployment and the new template, and puts the drifted values back. **Prevent**: console write access to stack-managed resources is limited, and every change goes through a reviewed diff.

Ignoring drift is the risk. An ordinary change set compares only the old and new templates, so it never reports the hand-made value; that value can be overwritten without warning the next time the code changes it, and an update fails if it needs a resource someone deleted.`,
    followups: [
      { q: `How do you bring a resource that was created by hand under a stack?`,
        a: `Resource import: add it to the template with a \`DeletionPolicy\` and its identifier, run an \`IMPORT\` change set, then confirm with drift detection. The same route works when the template should match reality: retain the resource, remove it from the stack, then import it with a template that matches its current state.` },
      { q: `Why run the drift check with a read-only role?`,
        a: `It only reads the stacks and calls the CloudFormation detect actions, which \`ReadOnlyAccess\` includes. A scheduled job should never hold deploy credentials.` }
    ],
    why: `It defines drift precisely, including the blind spot for properties the template never set, and gives a detect, decide, prevent routine with real commands. Choosing between codifying and reverting by asking whether the change was right is the judgement interviewers look for.`
  },
  {
    id: 'iv-containers-iac-11', cat: 'containers-iac', module: 'm11', type: 'concept', difficulty: 1, freq: 'common',
    q: `What does the AWS CDK add on top of CloudFormation, and what does cdk bootstrap do?`,
    answer: `The CDK lets me write infrastructure in a programming language, Java for KiranaLoop, and turns it into ordinary CloudFormation templates. CloudFormation still does the deploying, so change sets, rollback and drift detection all stay.

My code builds a tree of **constructs**. L1 constructs are the generated \`Cfn*\` classes, one per CloudFormation resource type. L2 constructs such as \`Table\` or \`Function\` add secure defaults and helpers like \`grantReadWriteData\`, which writes least-privilege IAM for me. L3 constructs are patterns that create several resources at once; useful, but I read what they create, because one Fargate pattern brings its own VPC with NAT gateways if you do not pass one. Around that I get loops, typed props, compiler errors, unit tests, and aspects that tag or check every resource.

\`cdk synth\` runs the app and writes the cloud assembly to \`cdk.out\`: one template per stack plus assets such as Lambda ZIP files and container images. \`cdk diff\` compares it with what is deployed, and \`cdk deploy\` uploads the assets and asks CloudFormation to deploy.

**Bootstrapping** prepares each account and Region once by deploying the \`CDKToolkit\` stack: an S3 bucket and an ECR repository for assets, and roles for publishing files and images, lookups, deployment, and the execution role CloudFormation acts as. Deploying to a Region that was never bootstrapped, such as ap-south-2 for recovery, fails with \`SSM parameter /cdk-bootstrap/hnb659fds/version not found\`. The execution role has administrator rights by default, so in shared accounts I narrow it with \`--cloudformation-execution-policies\`.`,
    followups: [
      { q: `Why do the CDK CLI and aws-cdk-lib have different version numbers?`,
        a: `Since February 2025 they are released separately, and the CLI line starts at 2.1000.0. A newer CLI reads every older cloud assembly, so I upgrade the CLI freely and pin the library to an exact version.` },
      { q: `Why must the construct IDs of stateful resources never change?`,
        a: `The logical ID comes from the construct path. Renaming or moving a construct changes it, and CloudFormation replaces the resource, which for a table means a new, empty one.` }
    ],
    why: `It explains what the CDK adds without overselling it, since CloudFormation still deploys. The bootstrap part names the real resources, the typical error and the over-privileged execution role, a security detail interviewers like to probe.`
  },
  {
    id: 'iv-containers-iac-12', cat: 'containers-iac', module: 'm11', type: 'troubleshooting', difficulty: 3, freq: 'occasional',
    q: `cdk deploy --all fails with "Cannot delete export … as it is in use by KlAsync". What is going on, and how do you get the change out?`,
    answer: `This is the cross-stack reference trap, sometimes called the deadly embrace: the producer stack tries to remove an export that a consumer stack still imports, and CloudFormation refuses.

When one CDK stack uses a resource from another, such as \`KlAsync\` reading the \`kl-orders\` table that \`KlData\` owns, the CDK creates a strong reference: \`KlData\` gets an output with an export, and \`KlAsync\` reads it with \`Fn::ImportValue\`. CloudFormation then blocks any change to that export, or its removal, while a stack imports it, which protects the consumer. The trap appears when the code stops using the resource. The CDK drops the export from \`KlData\` and no longer sees a dependency, so it may deploy \`KlData\` first, and \`KlData\` cannot remove an export that the deployed \`KlAsync\` still imports.

Three ways out:
- **Deploy the consumer first** with \`cdk deploy KlAsync --exclusively\`, so it stops importing, then deploy the rest.
- **Keep the export one more release** with \`exportValue(...)\` in the producer, and remove it in the following release.
- **Use a weak reference** for stacks that change often: \`Fn::GetStackOutput\` reads another stack's output without an export, even across accounts and Regions. Nothing then protects the consumer if the producer changes or deletes the value, so I add a test or a check.

To avoid it, references flow one way, from stable stacks such as network and data to changing ones such as API and async, and removals are planned across two releases.`,
    followups: [
      { q: `Why not pass table names between stacks as plain strings instead?`,
        a: `Then the CDK knows nothing about the dependency or the ARN: you write IAM by hand, lose the deployment order, and the compiler cannot catch a missing value. Pass the construct and use grant methods.` },
      { q: `Does the same trap exist in plain CloudFormation?`,
        a: `Yes. Any export that another stack imports with \`Fn::ImportValue\` cannot be changed or deleted until the importing stacks stop using it; the CDK only creates such exports automatically.` }
    ],
    why: `It explains why the error happens, the deployment order after the reference disappears, instead of only reciting a fix. Three exits with their trade-offs, including the newer weak reference, show real experience with multi-stack apps.`
  },
  {
    id: 'iv-containers-iac-13', cat: 'containers-iac', module: 'm11', type: 'design', difficulty: 2, freq: 'common', must: 32,
    q: `How do you test infrastructure code before deploying it?`,
    answer: `In layers, most of them offline and fast, so a broken change fails in the pull request instead of in production.

**Unit tests with fine-grained assertions.** A CDK app synthesises to CloudFormation in memory, so JUnit tests use \`Template.fromStack\` and \`hasResourceProperties\` to check the promises that matter: \`kl-orders\` keeps its keys, deletion protection and point-in-time recovery, every queue has a DLQ, buckets refuse plain HTTP, and grants stay least-privilege. I assert on resource types and properties, never on generated logical IDs.

**A snapshot test** compares the whole template with a stored copy and catches changes nobody intended, such as a CDK upgrade altering a default. It is a safety net, not a specification, so someone reads the change before the snapshot is updated.

**Policy checks.** cdk-nag runs rule packs such as AWS Solutions during synth, and a finding fails the build unless it is acknowledged on that construct with a reason a reviewer can challenge. For plain templates, cfn-lint and CloudFormation Guard do similar work.

**A diff against the real environment.** On every pull request, \`cdk diff --fail-on destructive\` runs with a read-only role, fails on any replacement or deletion, and shows the IAM and security group changes to the reviewer.

**Checks after deployment.** A smoke test in a test environment proves the pieces work together. A rehearsal in AWS Emulator catches wiring mistakes early, but it does not evaluate IAM the way AWS does.

Secrets never appear in templates, so test output and diffs are safe to share.`,
    followups: [
      { q: `Why not rely on snapshot tests alone?`,
        a: `They fail on every change, including harmless ones from CDK upgrades, so people learn to accept them without reading. Fine-grained assertions state what must stay true and survive refactoring.` },
      { q: `When is acknowledging a cdk-nag finding acceptable?`,
        a: `When the rule does not apply, such as a redrive policy on a queue that is itself a DLQ, or when an owner accepts the risk until a date. Scope it to one construct and one finding, with the reason in the code where reviewers see it.` }
    ],
    why: `It orders the tests by cost and speed of feedback and says what each one catches and misses, including the limits of snapshots and emulators. Ending with the diff a person reads before deploying shows that testing is part of delivery, not a checkbox.`
  },
  {
    id: 'iv-containers-iac-14', cat: 'containers-iac', module: 'm11', type: 'design', difficulty: 2, freq: 'very common',
    q: `Design a CI/CD pipeline for KiranaLoop's infrastructure code. What runs on a pull request, and what runs on merge?`,
    answer: `Every change is tested and shown as a diff before anyone approves it, and production credentials exist only after a person has said yes.

**On a pull request** (\`pr.yml\`): build, unit tests, the snapshot test, cdk-nag and \`cdk synth\`, with no AWS access at all. Then a diff job assumes a read-only role through OIDC and runs \`cdk diff --fail-on destructive\`, writing the result into the run summary, so the reviewer sees replacements, deletions and broadened IAM. Fork pull requests get no OIDC token, so the diff job skips them.

**On merge to main** (\`deploy.yml\`): synthesise once and upload \`cdk.out\` as an artifact, show the diff again, then run a deploy job that references the GitHub environment \`production\`. The environment requires a reviewer and allows only \`main\`, and the deploy role's trust policy accepts only tokens from that environment on that branch. After approval, \`cdk deploy --app cdk.out\` deploys exactly the assembly that was tested. One deploy runs at a time; a failure rolls the stack back, and we fix forward.

**On a schedule** (\`drift.yml\`): \`cdk drift --fail\` with the read-only role, so changes made by hand surface within a day.

The safety details: no access keys stored anywhere, actions pinned to full commit SHAs, \`pull_request_target\` never runs untrusted code, and a narrowed CDK execution role limits what even an approved deploy can create. With more environments, I would deploy the same artifact to staging first, with a smoke test as the gate.`,
    followups: [
      { q: `Why build once and deploy the uploaded cdk.out?`,
        a: `What was tested and diffed is exactly what reaches production, and the deploy job needs neither Java nor a rebuild that might pull a different dependency.` },
      { q: `The repository is private on GitHub Free. What breaks?`,
        a: `Required reviewers on environments work only in public repositories on the Free, Pro and Team plans, so the approval gate disappears. Make the repository public (with OIDC it holds no secrets) or use a plan that supports protection rules for private repositories.` }
    ],
    why: `It separates what runs with no credentials, with read-only credentials and with deploy credentials, and ties each to a trigger. The details that make it safe, one artifact, environment-scoped trust and the fork rules, are what interviewers probe after the happy path.`
  },
  {
    id: 'iv-containers-iac-15', cat: 'containers-iac', module: 'm11', type: 'design', difficulty: 2, freq: 'common',
    q: `Terraform or the AWS CDK: how would you choose for a new platform?`,
    answer: `By where the platform runs and who maintains it. For an AWS-only platform built by Java developers, such as KiranaLoop, the CDK. For an estate across several clouds or many SaaS providers, or a team that already knows Terraform, Terraform or OpenTofu.

The difference that matters most is **state**. CloudFormation, and so the CDK, keeps each stack's state inside the service: nothing to store, lock or back up, and a failed deployment rolls back automatically. Terraform keeps state in a file you store and lock yourself, for example in S3. It can contain secrets, so it needs encryption and tight access, and a failed apply stops where it failed and you fix forward.

**Reach.** Terraform has providers for AWS, Azure, Google Cloud, GitHub, DNS and monitoring vendors, so one workflow covers everything. CloudFormation covers AWS resource types, plus registry extensions.

**Language and testing.** The CDK is Java with typed constructs, grant methods and JUnit tests. Terraform uses HCL, a declarative language that many operations engineers already know; CDK for Terraform has been archived, so Terraform work stays in HCL.

**Licence.** CloudFormation adds no charge for AWS resource types, and the CDK is Apache-2.0. Terraform 1.6 and later uses the Business Source License, with IBM as licensor; OpenTofu is the MPL-licensed fork in the CNCF.

Both preview changes, \`cdk diff\` and \`terraform plan\`, and both belong in a reviewed pipeline. The worst option is letting both tools manage the same resources, because each treats the other's changes as drift.`,
    followups: [
      { q: `How do you protect Terraform state?`,
        a: `A versioned, encrypted S3 bucket with locking, access limited to the pipeline roles, one state per environment or component, and no secrets passed in plain variables, because state stores attribute values as readable JSON.` },
      { q: `Can the CDK manage resources outside AWS?`,
        a: `Only through CloudFormation registry extensions, or custom resources backed by Lambda that you maintain yourself. That is the main reason multi-cloud teams prefer Terraform.` }
    ],
    why: `It frames the choice around state, reach and the team rather than taste, with current facts on licences and CDK for Terraform. Warning against two tools managing the same resources shows production experience.`
  },

  // ------------------------------------------------------------ observability, operations and security services
  {
    id: 'iv-operations-01', cat: 'operations', module: 'm12', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What are metrics, logs and traces, and which do you reach for first during an incident?`,
    answer: `They answer different questions. Metrics tell you that something is wrong and how much, logs tell you what happened in one place, and traces tell you where the time went across services. In an incident I start from metrics, narrow down with traces, and read logs last.

A **metric** is a number over time with a name and a few dimensions, such as the 5xx count of \`kl-orders-api\` per minute or the business metric \`OrdersPlaced\` in the \`KiranaLoop/Orders\` namespace. Metrics are cheap to keep, fast to aggregate and the right thing to alarm on. Their weakness is detail: a dimension per order ID would create a separate metric for every order.

A **log** records one event. Structured JSON lines with the order ID, store ID, latency and request ID can be filtered and aggregated with Logs Insights, and they carry the detail metrics cannot: which store, which error message. They are billed per GB ingested, so log levels and retention matter.

A **trace** follows one request through every service as a tree of timed spans. For KiranaLoop, one order shows API Gateway, \`kl-place-order\`, DynamoDB and each step of the \`kl-order-saga\` workflow, so a slow payment step stands out. New work instruments with OpenTelemetry and sends traces to X-Ray.

The three join up through IDs: the trace ID goes into every log line, so from a slow span I jump straight to the matching log lines.`,
    followups: [
      { q: `What is cardinality, and why does it matter for metrics?`,
        a: `The number of unique combinations of dimension values. Each combination is a separate custom metric, billed every month, so a \`storeId\` dimension across 20,000 stores creates 20,000 metrics. Keep such fields in logs and query them there.` },
      { q: `Why not alarm on log patterns instead of metrics?`,
        a: `You can, through a metric filter that turns matching lines into a metric, but it counts only from its creation onwards. For code you own, publish the metric directly with Embedded Metric Format and keep the logs for detail.` }
    ],
    why: `It gives each signal its job and its weakness, then a clear order of use during an incident. Linking them through the trace ID shows the candidate has followed one request from an alarm to a log line.`
  },
  {
    id: 'iv-operations-02', cat: 'operations', module: 'm12', type: 'design', difficulty: 2, freq: 'very common', must: 33,
    q: `What would you alarm on for a customer-facing API?`,
    answer: `On the symptoms customers feel, with as few pages as possible: errors, latency and silence. Causes such as CPU or throttling go to dashboards and tickets.

For KiranaLoop's HTTP API \`kl-orders-api\` that means:
- **Error rate**: metric math over the API Gateway metrics, \`5xx / Count\`, so a quiet hour and a busy hour mean the same; 4xx only if a spike would mean we broke the clients.
- **Latency**: p99 of \`POST /orders\`, never the average, which hides the slow tail, and never the maximum, which fires on one freak request.
- **The business outcome**: the API answers before the order saga finishes, so I also alarm on the p99 order-confirmation time and on \`ExecutionsFailed\` of \`kl-order-saga\`.
- **Silence**: an anomaly-detection alarm on \`OrdersPlaced\`, with missing data treated as breaching during trading hours, because a dead order path produces no errors at all.
- **Stuck work**: any message in a dead-letter queue.

Each alarm uses M of N evaluation, such as 3 of 5 one-minute periods, so one bad minute wakes nobody, and missing data is chosen per metric: not breaching for a 5xx count, breaching for orders. They all feed one composite alarm, \`kl-orders-customer-impact\`, which holds the SNS action, so an incident is one page, with an OK message when it ends.

I define the alarms in the CDK app so every environment gets them, test the chain with \`set-alarm-state\`, and review every alarm that fired without anyone needing to act.`,
    followups: [
      { q: `Why p99 and not the average?`,
        a: `Latency is skewed: most orders are fast and a few are very slow. When one order in a hundred takes three seconds the average barely moves, but those are the store owners who call support. p99 shows the tail directly.` },
      { q: `What would you add to catch failures the API's own metrics cannot see?`,
        a: `A CloudWatch Synthetics canary that places a marked test order every few minutes from outside, with an alarm on its \`SuccessPercent\`. It catches DNS, certificate and edge failures whose requests never reach API Gateway.` }
    ],
    why: `It starts from the customer's experience and covers errors, latency, silence and stuck work, then explains the evaluation and missing-data settings that keep alarms trustworthy. One composite page per incident and a tested chain show operational maturity rather than a list of metrics.`
  },
  {
    id: 'iv-operations-03', cat: 'operations', module: 'm12', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `Store owners complain that some orders take several seconds, but the API's average latency graph is flat at about 230 ms. What is going on, and how do you find it?`,
    answer: `The average is hiding a slow tail, and the slow part may happen after the API has already answered. I switch to percentiles, then follow individual slow orders.

Latency is skewed. If 99 orders take 200 ms and one takes 3,000 ms, the average moves only to 228 ms, yet one store owner waited three seconds. So I graph p50, p90 and p99 of \`Latency\` for \`kl-orders-api\`, and p99 of the business metric \`OrderConfirmLatency\`. If the API's p99 is fine but confirmation is slow, the delay sits in the asynchronous saga, not in the request path.

Then I find which orders and which step:
- **Traces**: search X-Ray by duration rather than response time, because \`duration\` covers the whole trace, including the work after the response. The waterfall shows the slow span; in the Module 12 lab it is the \`MockUpiPayment\` step.
- **Logs**: a Logs Insights query on the function's JSON logs, \`pct(latencyMs, 99)\` grouped by city or store, shows whether one city, one distributor or one payment path is slow.
- **Correlation**: the trace ID in each log line links the two.

Typical causes are a slow dependency such as the payment provider, cold starts after a deployment, retries with backoff after throttling, or one hot partition. Afterwards I put p99 next to the average on the \`kl-orders\` dashboard and alarm on p99 with 3 of 5 evaluation.`,
    followups: [
      { q: `What is the difference between duration and responsetime in an X-Ray filter?`,
        a: `\`duration\` is the length of the whole trace; \`responsetime\` is how long the root service took to answer. With asynchronous work after the response they differ, which is exactly this case.` },
      { q: `Why not alarm on the maximum instead?`,
        a: `One freak request, a cold start or a client on a bad connection, would page someone every hour. p99 with M of N evaluation reacts to sustained tail latency, not to a single outlier.` }
    ],
    why: `It shows numerically why the average misleads, then separates the request path from the asynchronous work, a point many candidates miss. Using traces and Logs Insights together, linked by IDs, is the method interviewers want to hear.`
  },
  {
    id: 'iv-operations-04', cat: 'operations', module: 'm12', type: 'scenario', difficulty: 2, freq: 'common',
    q: `Your team gets dozens of alarm notifications a day and has started ignoring them. How do you fix the alerting?`,
    answer: `I cut pages down to the few that need a person now, and make every one of them actionable. Alert fatigue is a design problem, not a discipline problem.

First an inventory: which alarms fired last month, and did anyone have to act? One that fired without action has a wrong threshold, or watches a cause that belongs on a dashboard.

Then the redesign:
- **Page on symptoms only**: error rate, p99 latency, silence of the order path and messages in dead-letter queues. CPU, throttles and memory become tickets or dashboard panels.
- **Evaluate over time**: M of N evaluation, such as 3 breaching minutes out of 5, and a missing-data setting chosen per metric so sparse error counts do not flap.
- **One incident, one page**: a composite alarm such as \`kl-orders-customer-impact\` combines the symptom alarms with OR and holds the only SNS action. An actions suppressor can hold it back while a known cause, such as a deployment in progress, is in ALARM.
- **Planned work**: alarm mute rules silence actions during a maintenance window while the alarms keep evaluating, and an alarm whose state changed during the window notifies when it ends.
- **Severity routing**: customer impact and High security findings to the pager, the rest to a ticket queue or a daily summary.

Every remaining alarm gets an owner and a runbook link in its description, and a monthly review tunes or deletes any alarm that fired without anyone needing to act.`,
    followups: [
      { q: `How do you stop one failing dependency from paging three teams?`,
        a: `Make the dependency's alarm the actions suppressor of each team's composite alarm, or part of its rule, so the root cause pages once and the downstream symptoms stay quiet while it is in ALARM.` },
      { q: `How do you prove a page really reaches someone?`,
        a: `Force the alarm with \`aws cloudwatch set-alarm-state\` on a game day, check that the SNS subscription delivered, and that the OK message follows. An unconfirmed email subscription is a silent failure.` }
    ],
    why: `It treats fatigue as a design problem with measurable inputs, then applies the CloudWatch features that cut noise: M of N, composite alarms, suppressors and mute rules. The monthly review closes the loop, which separates a tidy-up from a lasting fix.`
  },
  {
    id: 'iv-operations-05', cat: 'operations', module: 'm12', type: 'design', difficulty: 2, freq: 'common',
    q: `How would you design logging for a Java service so that you can debug a production incident quickly?`,
    answer: `One JSON object per line with the same keys everywhere, IDs that join everything up, sensible levels, and retention set in code.

**Structure.** Every line has \`timestamp\`, \`level\`, \`message\`, \`service\` and \`requestId\`, plus business keys such as \`orderId\`, \`storeId\` and \`city\`, and the trace ID. With JSON, Logs Insights discovers the fields, so "every ERROR line for store ST-PUN-0042 in the last hour" needs no fragile parsing. In Java that means a JSON layout for the logging framework; on Lambda, the JSON log format covers the platform lines too.

**Correlation.** The request ID and trace ID travel to everything the service calls, so one order can be followed across \`kl-place-order\`, the saga and the event consumers.

**Levels.** INFO in production. Lambda's application log level drops DEBUG lines before they are ingested, which matters because ingestion, at {{price:cloudwatch.logs.ingest.gb}}, is most of a log bill. During an investigation I raise the level for one function, then lower it again.

**What never goes in**: passwords, tokens, whole request bodies, phone numbers or UPI IDs. A data protection policy masks anything that slips through.

**Retention and class.** Log groups are created in the CDK app before the first invocation, in the Standard class, with 30 days for application logs and an account-level retention policy as a backstop; long-term copies go to S3 through Firehose.

**From logs to signals.** Business metrics come from Embedded Metric Format in the same lines, and metric filters cover logs I cannot change.`,
    followups: [
      { q: `How would you find every order a store placed in the last hour?`,
        a: `A Logs Insights query on the order function's log group for the last hour: filter on \`storeId\`, show \`@timestamp\`, \`orderId\`, \`level\` and \`latencyMs\`, sorted by time. One group and one hour keep the scanned bytes, and the cost, small.` },
      { q: `Why not put application logs in the Essentials class to halve ingestion?`,
        a: `Essentials has no metric filters, subscription filters or Embedded Metric Format extraction, and the class cannot be changed after creation. It suits logs you only search after the fact.` }
    ],
    why: `Each choice is tied to the incident question it answers or the cost it avoids, from structure and correlation to levels, masking and retention. Creating log groups in code before first use shows the candidate has met the never-expiring log group in practice.`
  },
  {
    id: 'iv-operations-06', cat: 'operations', module: 'm12', type: 'troubleshooting', difficulty: 2, freq: 'occasional',
    q: `The CloudWatch bill keeps growing although traffic is flat. What do you look for?`,
    answer: `The usual traps are logs kept forever, logs that are too verbose, metrics with too many dimension values, and queries that run too often. The bill tells me which; the fix goes into code.

Cost Explorer, filtered to CloudWatch and grouped by usage type, splits the bill into log ingestion, log storage, custom metrics, alarms, Logs Insights scanning and dashboards.

- **Storage growing every month**: log groups at "Never expire", often created automatically by Lambda, API Gateway or ECS on first use. Storage costs {{price:cloudwatch.logs.storage.gbmonth}} and never stops. Set a retention on every group, 30 days for application logs, with an account-level retention policy as a backstop.
- **High ingestion**: DEBUG left on, whole requests logged, or one chatty service. At {{price:cloudwatch.logs.ingest.gb}} this is usually the largest line; the largest groups by stored bytes point at the culprit.
- **Custom metrics multiplying**: someone used \`orderId\` or \`storeId\` as a dimension in Embedded Metric Format. Every unique combination is a separate metric, so one metric per store across 20,000 stores costs about {{cost:cloudwatch.metric.month * 10000 + cloudwatch.metric.month.next240k * 10000}} a month. Keep such fields as plain JSON properties and query them with Logs Insights.
- **Insights scanning**: a dashboard widget re-running a 30-day query every minute, at {{price:cloudwatch.logs.insights.gb}} scanned.

Then guardrails: retention and log levels in the CDK app, a budget on CloudWatch spend, and a monthly look at metric counts per namespace. Tracing has the same trap at 100% sampling.`,
    followups: [
      { q: `Can you delete the extra custom metrics?`,
        a: `No, CloudWatch metrics cannot be deleted. Stop publishing the high-cardinality dimension; the old metrics then receive no new data and expire after 15 months.` },
      { q: `Would moving logs to the Essentials class help?`,
        a: `For logs you only search afterwards, yes: ingestion costs {{price:cloudwatch.logs.ingest.essentials.gb}} instead of {{price:cloudwatch.logs.ingest.gb}}. But the class is fixed at creation and loses metric filters, subscriptions and EMF, so logs that drive alarms stay in Standard.` }
    ],
    why: `It uses the bill's usage types to locate the cost before changing anything, then names the four traps with their mechanism and price, including the tiered metric maths. Fixing them in code, with a budget as a guardrail, treats observability cost as part of the design.`
  },
  {
    id: 'iv-operations-07', cat: 'operations', module: 'm12', type: 'concept', difficulty: 2, freq: 'common',
    q: `How would you trace a request across API Gateway, Lambda, DynamoDB and Step Functions, and why not use the X-Ray SDK?`,
    answer: `With OpenTelemetry through the AWS Distro for OpenTelemetry (ADOT), sending traces to X-Ray. The X-Ray SDKs and daemon have been in maintenance mode since 25 February 2026, with security fixes only, so new work uses OpenTelemetry while X-Ray stays the trace store and viewer.

A trace is a tree of spans, each with a start time and a duration. The trace context travels with the request in headers, and every instrumented component adds its span. On KiranaLoop's order path:
- **API Gateway** and **Step Functions** have tracing settings; with them on, they record spans and pass the context on.
- **Lambda**: the AWS Lambda layer for OpenTelemetry, with \`AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument\`, instruments the Java handler and its AWS SDK calls, so every DynamoDB \`PutItem\` appears as a child span.
- **Containers**, such as the catalogue service on ECS, use the OpenTelemetry Java agent with the CloudWatch agent or a Collector.

So one order shows API Gateway, \`kl-place-order\`, DynamoDB and each step of \`kl-order-saga\` in one waterfall, and a slow \`MockUpiPayment\` step stands out.

Two practical points. OpenTelemetry attributes become X-Ray metadata, which is not indexed, so I list the keys I search by, such as \`storeId\`, as annotations. And I keep default sampling on a busy API, because traces are billed at {{price:xray.traces.million}}. Application Signals then adds per-service latency, errors and SLOs on top of the same telemetry.`,
    followups: [
      { q: `One order shows up as two disconnected traces. What happened?`,
        a: `The context was dropped at an asynchronous hop: a service without tracing turned on, or an uninstrumented SDK client that did not pass the header. Turn tracing on there, or use instrumented clients, and check the trace map again.` },
      { q: `What do you gain from OpenTelemetry being vendor-neutral?`,
        a: `The same instrumentation can export to X-Ray today and to another backend later by changing the Collector's exporter configuration, not the application code.` }
    ],
    why: `It answers the "why not" with the dated official status, then shows how context propagates through each service on a real request path. The annotation and sampling details are the traps that show the candidate has used tracing, not only drawn it.`
  },
  {
    id: 'iv-operations-08', cat: 'operations', module: 'm12', type: 'concept', difficulty: 3, freq: 'occasional',
    q: `What are SLIs, SLOs and error budgets? Define one SLO for KiranaLoop's order API and say how you would alarm on it.`,
    answer: `An SLI is a measurement of good service, an SLO is the target for that measurement over a period, and the error budget is the amount of bad service the target still allows. Teams spend it on releases and slow down when it runs low.

The business agreed that an order should be confirmed within two seconds. So the SLI is the p99 order-confirmation time per minute, and the SLO is period-based: 99.5% of one-minute periods within two seconds over a rolling 28 days. A second, request-based SLO covers \`POST /orders\`: 99.9% of requests without a 5xx error.

The budget of the first is 0.5% of 28 days of minutes, about 201.6 minutes. CloudWatch Application Signals tracks attainment and the remaining budget, and computes the **burn rate**: the error rate over a look-back window divided by the allowed error rate. A burn rate of 1 uses exactly the budget by the end of the interval; above 1 the SLO is at risk.

So I alarm on burn rate rather than on single breaches. A fast-burn alarm, for example a burn rate of 36 over one hour, which would use up the whole budget in less than a day, pages someone. A slow-burn alarm over several hours opens a ticket. Plain threshold alarms stay for obvious outages, and planned maintenance can be excluded from the SLO.

The hard part is not the arithmetic but choosing SLIs that match what store owners feel, and agreeing the targets with the business.`,
    followups: [
      { q: `Why do 4xx responses not count against Application Signals availability?`,
        a: `Availability treats 5xx responses as faults and 4xx as successes, because a 4xx usually means the client sent a bad request. If a release breaks clients and 4xx responses spike, alarm on that separately.` },
      { q: `What do you do when the error budget is nearly spent?`,
        a: `Slow down risky change: pause non-urgent releases, spend the time on the reliability work the incidents exposed, and check with the business whether the target is right.` }
    ],
    why: `It defines the three terms precisely, applies them to a real target with the arithmetic, and explains burn-rate alarming with fast and slow windows. Saying that choosing SLIs with the business is the hard part shows SRE judgement.`
  },
  {
    id: 'iv-operations-09', cat: 'operations', module: 'm12', type: 'troubleshooting', difficulty: 2, freq: 'common',
    q: `At 8 p.m. the composite alarm for the order API fires: p99 order-confirmation time is above two seconds. Walk me through the first fifteen minutes.`,
    answer: `I acknowledge it, check the impact, mitigate first and find the root cause second, writing down what I see as I go.

**Minutes 0 to 3, scope.** The \`kl-orders\` dashboard shows which child alarm fired: \`kl-order-confirm-p99\`, while the API's own p99 and 5xx alarms are quiet. So the API accepts orders but confirms them late. Stores see "pending" for longer, and nothing is lost yet. I check when it started, whether a deployment went out then, and AWS Health for an event in ap-south-1.

**Minutes 3 to 8, locate.** X-Ray traces for orders in the last 15 minutes, filtered by duration, show the time going into the \`MockUpiPayment\` step of \`kl-order-saga\`. Logs Insights on the payment function's JSON logs gives p99 by city, the error messages and the provider's response times.

**Minutes 8 to 12, mitigate.** If a deployment caused it, I roll back. If the payment dependency is slow, the runbook \`kl-orders-safe-mode\` switches payments to queue-only mode, so orders are accepted now and charged when the provider recovers, and I tell the support team what stores will see.

**Minutes 12 to 15, confirm and communicate.** The alarm returns to OK, p99 falls, the safe mode is noted in the incident channel, and someone owns the follow-up.

Afterwards comes a blameless review: the timeline, the cause, whether the alarm and runbook helped, and actions with owners. In the Module 12 lab, the cause was an injected three-second delay in the payment mock.`,
    followups: [
      { q: `Why roll back before you know the root cause?`,
        a: `Because the first goal is to stop customer impact. A rollback is quick and reversible, and the investigation continues on the evidence the metrics, traces and logs have already kept.` },
      { q: `What if AWS Health shows an event for DynamoDB in ap-south-1?`,
        a: `Then the cause may not be ours: follow the event, apply the planned mitigation such as safe mode or the failover runbook, and tell stores. The review still asks how the design could tolerate that dependency failing.` }
    ],
    why: `It is a time-boxed, ordered response that mitigates before it diagnoses and keeps people informed, which is what incident interviews score. Each step names the evidence used, from the composite alarm's children to traces and logs.`
  },
  {
    id: 'iv-operations-10', cat: 'operations', module: 'm12', type: 'concept', difficulty: 1, freq: 'common',
    q: `How do you find out that the site is broken before customers tell you?`,
    answer: `By watching from the outside the way a customer does, as well as through the metrics the system reports about itself. Internal metrics cannot see a broken DNS record, an expired certificate or a CloudFront mistake, because those requests never reach the service.

**Synthetics canaries.** A CloudWatch Synthetics canary is a small scheduled script that runs from AWS and exercises the real path: open the storefront, sign in as a test store, call \`GET /api/products\` and place a test order marked as synthetic. It publishes \`SuccessPercent\` and \`Duration\` in the \`CloudWatchSynthetics\` namespace and keeps artifacts such as screenshots in S3, and an alarm on \`SuccessPercent\` pages someone. Every few minutes is enough, because each run is billed at {{price:cloudwatch.synthetics.run}}.

**Route 53 health checks** probe the public endpoints, and in the DR design they also drive DNS failover.

**Business silence.** An anomaly-detection alarm on \`OrdersPlaced\` catches what no probe models, such as stores in one city unable to order after a bad app release.

**AWS-side events.** AWS Health events arrive in EventBridge at no charge and go to the same SNS topic as the alarms, so planned maintenance or a regional issue shows up in the same place.

And when customers do notice first, the support channel must reach the on-call person within minutes, and every such case becomes a new check.`,
    followups: [
      { q: `What does Trusted Advisor add on a Basic Support account?`,
        a: `All service limits checks plus a few security and fault tolerance checks, such as open security group ports, public EBS or RDS snapshots and root MFA. They refresh only when you press refresh and have no API, so they are a monthly review item, not an alert.` },
      { q: `Why must the canary's test order be marked?`,
        a: `So it is left out of business metrics and invoices, reserves no real stock and can be cleaned up automatically. Unmarked, the monitoring pollutes the numbers it is meant to protect.` }
    ],
    why: `It explains why outside-in checks exist, the failures internal metrics cannot see, and covers canaries, health checks, business anomaly alarms and AWS Health with real metric names. Marking test traffic is a detail that shows production experience.`
  },
  {
    id: 'iv-operations-11', cat: 'operations', module: 'm12', type: 'design', difficulty: 3, freq: 'occasional',
    q: `How would you automate the response to a known failure, and what would you never automate?`,
    answer: `I automate the safe, reversible first response and keep anything destructive behind a human approval. The tool is a Systems Manager Automation runbook started by EventBridge.

A **runbook** is the tested procedure written as an Automation document: parameters with allowed values, a step that checks the current state, the change, a step that verifies the result, and a second runbook that undoes it. It runs under a narrow role that can do only what its steps need, never an administrator role.

At KiranaLoop, when the composite alarm \`kl-orders-customer-impact\` goes to ALARM, an EventBridge rule that matches the CloudWatch alarm state change event starts \`kl-orders-safe-mode\`. It switches payments to queue-only mode, a feature flag that can be switched back, while the same alarm pages a person who decides what happens next. Every run is recorded step by step.

What gets automated depends on the risk:
- **Automatic**: reversible, idempotent actions such as a feature flag, extra capacity, or re-applying Block Public Access.
- **Automatic with approval**: an \`aws:approve\` step sends a request to the on-call topic before a restart or a scale-down.
- **Human only**: deleting data, failing a database over to another Region, scaling to zero, or terminating a compromised instance, which would destroy the evidence.

A runbook nobody has run is a wish, so a monthly game day forces the alarm with \`set-alarm-state\` and checks the notification, the steps, the change and the undo. Runbooks live in Git and are deployed with the CDK.`,
    followups: [
      { q: `Why check the state before acting?`,
        a: `The alarm may be stale, the condition may already have cleared, and two runs can overlap. A check step with \`aws:branch\` makes the runbook idempotent and safe to start twice.` },
      { q: `How does EventBridge get permission to start the runbook?`,
        a: `The rule's target uses a role that may call \`ssm:StartAutomationExecution\` on that document and pass the runbook's own assume role, and nothing more.` }
    ],
    why: `It draws the line between automatic, approved and human actions by reversibility, which is the judgement the question tests. Naming the mechanism end to end, from the EventBridge rule to narrow roles and game days, shows it has been built, not imagined.`
  },
  {
    id: 'iv-operations-12', cat: 'operations', module: 'm01', type: 'troubleshooting', difficulty: 1, freq: 'very common',
    q: `Someone opened port 22 to the internet on a production security group last night. How do you find out who did it, and how do you stop it happening again?`,
    answer: `CloudTrail tells me who and when, AWS Config shows what changed, and prevention comes from removing the ability, not from finding the person.

**Who.** CloudTrail event history keeps 90 days of management events per Region at no charge. I look up \`AuthorizeSecurityGroupIngress\` events in ap-south-1 for that group. The record shows the identity, an IAM user or a role with its session name, which for a person usually names them, plus the time, the source IP, the user agent and the exact rule that was added. For older events, or searches across accounts, I use the multi-Region trail in S3 from Module 1, or CloudTrail Lake.

**What.** AWS Config's resource timeline for the group shows each configuration change next to its CloudTrail event, and the managed rule \`restricted-ssh\` would already mark the group non-compliant.

**Fix now.** Remove the rule, check VPC Flow Logs and GuardDuty for connections that used the opening, and ask the person why they needed it.

**Prevent.** KiranaLoop runs no SSH at all, because Systems Manager Session Manager replaces it. People get no permission to change production security groups by hand; changes go through the CDK app and the pipeline, where a reviewer sees the security group table in \`cdk diff\`. The Config rule stays as the safety net, with an automatic remediation that revokes such a rule within minutes.

The review is blameless: the useful question is why the process allowed it.`,
    followups: [
      { q: `The event is not in event history. Why?`,
        a: `Event history is per Region, so you may be looking in the wrong one, and it keeps only 90 days of management events. Older or cross-account searches need the trail in S3 or a CloudTrail Lake event data store.` },
      { q: `Why remove the permission instead of only alerting?`,
        a: `An alert finds the change after the exposure has started; a missing permission prevents it. Detection stays as the safety net for whatever the preventive controls miss.` }
    ],
    why: `It separates who (CloudTrail), what (Config) and prevention, and gives a concrete lookup with the fields that identify a person. Choosing to remove the capability rather than assign blame shows a mature security culture.`
  },
  {
    id: 'iv-operations-13', cat: 'operations', module: 'm13', type: 'concept', difficulty: 2, freq: 'very common',
    q: `What do GuardDuty, Inspector, Macie, AWS Config and Security Hub each do, and which would you turn on first?`,
    answer: `They answer two questions. GuardDuty asks whether someone is attacking us right now; Inspector, Macie and AWS Config ask whether things are patched and set up the way we agreed; Security Hub brings all the findings together.

- **Amazon GuardDuty** detects threats. It reads CloudTrail management events, VPC Flow Logs and DNS query logs without agents, and optional protection plans add S3 data events, runtime monitoring and malware scanning.
- **Amazon Inspector** finds software vulnerabilities and unintended network exposure in EC2 instances, ECR images and Lambda functions, and rescans when new CVEs are published.
- **Amazon Macie** discovers sensitive data in S3, such as phone numbers or bank details in invoices, and reports buckets that are public or unencrypted.
- **AWS Config** records resource configurations over time and evaluates them against rules. Security Hub CSPM, the original Security Hub, runs standards such as AWS Foundational Security Best Practices as Config-based controls.
- **AWS Security Hub**, the unified service, aggregates and correlates findings from all of these across accounts and Regions; its core capabilities carry no extra charge since {{fact:values.security.securityHubCoreNoCharge}}.

I would turn on GuardDuty first, in every Region and account from a delegated security account, because it needs no agents and catches active attacks. Then Security Hub CSPM with FSBP, Inspector for images and functions, and Macie only on buckets holding customer data, because it bills per bucket and per GB inspected. Each service is per Region, so I record what I enabled and switch trials off afterwards.`,
    followups: [
      { q: `What is the difference between Security Hub and Security Hub CSPM?`,
        a: `CSPM is the original Security Hub, renamed: it runs controls from standards such as FSBP and CIS. Security Hub is the newer unified service that ingests findings from CSPM, GuardDuty, Inspector, Macie and IAM Access Analyzer; its optional Essentials plan adds exposure findings and attack paths.` },
      { q: `Does turning off Security Hub stop the GuardDuty charges?`,
        a: `No. Security Hub only aggregates. GuardDuty, Inspector, Macie and CSPM's Config recorder and rules each bill on their own and must be switched off one by one, in every Region where they run.` }
    ],
    why: `It sorts five services into detection, posture and aggregation, the mental model interviewers want, and adds an order of adoption with cost reasons. Knowing the current Security Hub naming and that each service bills per Region shows current, hands-on knowledge.`
  },
  {
    id: 'iv-operations-14', cat: 'operations', module: 'm13', type: 'scenario', difficulty: 2, freq: 'common',
    q: `GuardDuty reports a High-severity finding: an EC2 instance in a KiranaLoop test account is querying cryptocurrency-mining domains. What should happen automatically, and what should people do?`,
    answer: `Automation contains the instance and preserves evidence; people investigate and decide. Terminating the instance straight away would destroy the evidence of how the attacker got in.

The finding, \`CryptoCurrency:EC2/BitcoinTool.B!DNS\`, comes from DNS logs and is High by default, 7.0 to 8.9 on GuardDuty's scale. An EventBridge rule that matches GuardDuty findings with severity 7 or more does three things:
- notifies the on-call topic, so a person is involved within minutes;
- starts a containment runbook that tags the instance, snapshots its EBS volumes and replaces its security groups with an isolation group that allows only an investigation path. Changing security groups does not cut connections that are already tracked, so a network ACL may be needed as well;
- revokes the active sessions of the instance's role if the finding suggests its credentials were used.

Then people investigate. CloudTrail shows what the instance role called. The snapshot, or GuardDuty's on-demand malware scan, shows what is running. The usual entry points are a leaked key, an exposed service, or a vulnerable dependency that Inspector had already flagged; on EC2, a server-side request forgery bug with IMDSv1 is a classic route to the role's credentials.

Only once the cause is known do we terminate the instance and rebuild from a clean image with the hole fixed. Medium findings become tickets, Low ones a daily review, and activity we expect gets a suppression rule rather than an ignored inbox.`,
    followups: [
      { q: `Why not let automation terminate the instance?`,
        a: `The disk, the memory and the network state are the evidence of how the attack happened. Destroying them may stop the mining but leaves the entry point open for the next attempt.` },
      { q: `What EventBridge pattern matches High and Critical findings?`,
        a: `Source \`aws.guardduty\`, detail-type \`GuardDuty Finding\`, and a numeric filter on \`detail.severity\` of 7 or more. Critical findings, 9.0 to 10.0, are attack sequences that combine several signals.` }
    ],
    why: `It separates what automation should do, contain and preserve, from what people must decide, and follows the official isolation guidance including its caveat about tracked connections. Tracing likely entry points back to other controls shows defence in depth rather than a single playbook.`
  },
  {
    id: 'iv-operations-15', cat: 'operations', module: 'm13', type: 'concept', difficulty: 2, freq: 'occasional',
    q: `What is the difference between preventive, detective and proactive controls on AWS? Give an example of each.`,
    answer: `A preventive control stops an action from happening, a detective control finds a non-compliant state after it exists, and a proactive control checks a resource before it is created. A sound design uses all three, because each covers gaps the others leave.

**Preventive**: IAM policies and permissions boundaries, SCPs and RCPs in an organisation, account-level S3 Block Public Access, and declarative policies. Example: an SCP that denies every action outside ap-south-1 and ap-south-2 except global services. Preventive controls are the strongest, but a badly written deny breaks production at once, so they are tested on one OU first.

**Detective**: AWS Config rules and conformance packs, Security Hub CSPM controls, GuardDuty and IAM Access Analyzer. Example: the managed Config rule \`restricted-ssh\`, which flags security groups that allow SSH from anywhere. Detection works after the fact, so it pairs with automatic remediation or a ticket, and it catches what no deny could express.

**Proactive**: checks in the deployment path. CloudFormation Hooks inspect resources before CloudFormation provisions them, and Control Tower offers proactive controls built on them. In KiranaLoop's pipeline, cdk-nag fails the synth and \`cdk diff --fail-on destructive\` fails the pull request before anything reaches AWS.

Control Tower uses the same three words for the controls it applies to OUs.

A common mistake is treating a Config rule as a guardrail: it reports a public bucket after the bucket became public. If an exposure must never happen, it needs a preventive control, with the Config rule proving it stays that way.`,
    followups: [
      { q: `Why not make everything preventive?`,
        a: `Some rules cannot be expressed as a deny on an API call, such as "every bucket holding invoices has versioning", and a wrong deny breaks production. Detective controls cover the rest and prove that the preventive ones still hold.` },
      { q: `Where does cdk-nag sit, and what does it miss?`,
        a: `It is proactive: it checks the synthesised templates in the pull request. It cannot see resources created outside the CDK app or changes made later by hand, which is why drift detection and Config rules stay on.` }
    ],
    why: `It defines the three types by timing, gives a concrete AWS example of each, including the course's own pipeline checks, and explains why they complement each other. Calling out the Config-rule-as-guardrail mistake shows practical understanding.`
  },

  // ------------------------------------------------------------ architecture, DR, cost and migration
  {
    id: 'iv-architecture-01', cat: 'architecture', module: 'm01', type: 'concept', difficulty: 1, freq: 'very common', must: 1,
    q: `Explain the shared responsibility model for EC2 versus Lambda versus RDS.`,
    answer: `AWS secures the cloud itself, and I secure what I run in it. The line moves with the service: the more AWS manages, the less I patch, but my data, identities and configuration always stay mine.

AWS always owns the facilities, the hardware, the Nitro hypervisor, the global network and the software that runs each managed service.

**EC2** is infrastructure as a service, so most of the stack is mine: the guest operating system and its patches, the JDK and libraries, the application, security groups, the instance role, IMDSv2, and EBS encryption and snapshots.

**RDS** is a managed database. AWS runs the hosts, the operating system and the database engine, applies patches in the maintenance window I choose, and runs backups and Multi-AZ failover. I own the database users and grants, the network exposure (a private subnet, and \`kl-db-sg\` open only to \`kl-app-sg\`), encryption, which I choose when I create the instance, backup retention, whether to pay for Multi-AZ, and major version upgrades; staying on an old major version eventually costs extended support fees.

**Lambda** is serverless. AWS also runs the servers, the scaling and the managed runtime, which it patches automatically by default. I own my code and its dependencies, the execution role, the configuration and secrets, triggers and resource policies, and my data. If I deploy a container image, patching its base image is my job again.

Some controls are shared on every service: AWS patches its layer and I patch mine.`,
    followups: [
      { q: `Where does S3 sit on that line?`,
        a: `Close to Lambda: AWS runs everything up to the storage service itself. I own the bucket policy, Block Public Access, the encryption choice, versioning, lifecycle rules and who gets presigned URLs. The defaults now help, but a policy I write can still grant too much.` },
      { q: `Is "managed" the same as "configured securely"?`,
        a: `No. RDS patches the engine, but whether the database is reachable from the internet, which users exist and how long backups are kept are settings I choose. Managed services remove work, not responsibility for configuration.` }
    ],
    why: `It states the principle, then walks the line service by service with concrete examples of who owns what, including the details that trip people up: encryption chosen at creation, major versions and container-image functions. That depth separates understanding from the slogan.`
  },
  {
    id: 'iv-architecture-02', cat: 'architecture', module: 'm01', type: 'scenario', difficulty: 1, freq: 'common',
    q: `A manager says moving to AWS will cut the company's infrastructure costs. How do you respond?`,
    answer: `It can, but not by itself. The cloud saves money when a workload uses elasticity and managed services; moving servers across unchanged often costs more.

The economics change from capital to operating expense: you pay per second or per request instead of buying servers for a peak years ahead, which pays off when demand varies. KiranaLoop's traffic jumps about twenty times in the Diwali sale. On premises it would need hardware for that peak all year; on AWS it runs about 70 servers on the sale evenings and two to four for most of the month.

It does not pay off by default:
- A rehosted server that runs all month at the same size bills every hour: an \`m7i.large\` costs about {{cost:ec2.m7i.large.hour * 730}} a month before storage and data transfer.
- Large, steady workloads in an efficient data centre can be cheaper on owned hardware.
- Licences tied to physical cores, strict latency to on-site equipment, or a residency rule that no Region meets can make the cloud the wrong choice.
- New lines appear: data transfer out, NAT gateways, idle load balancers, logs without retention.

So I would answer with a plan, not a promise: assess the portfolio, retire what nobody uses, rehost or replatform first, then rightsize with real usage data, commit with Savings Plans only for the steady floor, scale non-production down at night, and track cost per 1,000 orders. Often the stronger case for the cloud is speed and resilience rather than the bill.`,
    followups: [
      { q: `When would you advise keeping a workload on premises?`,
        a: `When it is large, steady and already efficient where it is, when a licence or a regulation ties it to specific hardware or a location no Region offers, or when it needs single-digit-millisecond latency to on-site machines. In the 7 Rs this is retain.` },
      { q: `How would you prove the savings after the move?`,
        a: `Tag everything by application and component, activate the tags, and compare a unit cost such as cost per 1,000 orders before and after. Total spend alone hides growth.` }
    ],
    why: `It answers the business claim honestly, with the conditions under which it is true, a priced example and the cases where the cloud is the wrong choice. Ending with a plan that measures unit cost shows an architect's view rather than a salesperson's.`
  },
  {
    id: 'iv-architecture-03', cat: 'architecture', module: 'm01', type: 'concept', difficulty: 1, freq: 'common',
    q: `How do you choose an AWS Region for a new workload?`,
    answer: `With four questions: latency to the users and the systems we call, data residency and compliance, whether every service we need is available, and price, including data transfer. Then I choose a recovery Region with the same questions.

**Latency.** KiranaLoop's stores are in Pune, Hyderabad and Bengaluru, so an Indian Region keeps round trips short. I measure it, for example with \`curl\` timings to regional endpoints, instead of guessing.

**Residency and compliance.** India's DPDP Act allows personal data to go abroad unless the government restricts the destination, but sector rules can be stricter: the RBI requires payment system data to be stored only in India. I treat this as awareness and ask counsel; keeping the data in India keeps the answer simple.

**Services and features.** New services and features often reach large Regions first, and opt-in Regions such as Hyderabad have shorter lists. I check every service and feature in both the home and the recovery Region before committing, because a DR plan that depends on something missing in the recovery Region fails on the day.

**Price.** The same resource can cost different amounts in different Regions, and moving data between Regions is charged: Mumbai to Hyderabad costs {{price:data.interregion.gb}}. I compare in the Pricing Calculator.

So KiranaLoop runs in ap-south-1, Mumbai, with ap-south-2, Hyderabad, as its recovery Region: low latency, the data stays in India, and Hyderabad is opt-in, so it stays empty until we enable it. Inside the Region, everything that matters spans at least two Availability Zones.`,
    followups: [
      { q: `Is ap-south-1a the same data centre in every account?`,
        a: `No. AZ names are mapped separately for each account; the AZ ID, such as \`aps1-az1\`, names the same physical zone everywhere. Use AZ IDs when you coordinate across accounts.` },
      { q: `What is an opt-in Region?`,
        a: `A Region launched after 20 March 2019, disabled until the account enables it. Hyderabad is one; until it is enabled, calls to its endpoints fail, which also stops anyone starting resources there by accident.` }
    ],
    why: `It uses a clear four-part framework and applies each part to a real choice, stating the legal point as awareness rather than advice. Checking the recovery Region with the same questions shows the candidate designs for failure from the start.`
  },
  {
    id: 'iv-architecture-04', cat: 'architecture', module: 'm13', type: 'concept', difficulty: 1, freq: 'common',
    q: `What is the AWS Well-Architected Framework, and how would you run a review of a workload?`,
    answer: `It is AWS's catalogue of design best practices, written as questions you ask about a system. A review is a structured conversation with the team that owns the workload, not an audit.

Since its rewrite on {{fact:values.wellArchitected.updated}}, the framework has two areas. **Cloud Foundations** covers what is decided once for the whole environment, usually by a platform team: seven capabilities such as the multi-account environment, identity, central observability and cloud financial management. **Cloud Workloads** holds the six pillars reviewed per workload: operational excellence, security, reliability, performance efficiency, cost optimisation and sustainability.

I run a review in three phases. **Prepare**: scope one workload, such as \`kl-platform\` with its storefront, order API, event pipeline and \`kl-orders\` data; invite the people who build and run it; choose lenses, such as the Serverless lens for the Lambda-based order API; and split the pillars across short sessions. **Review**: for each question, record what is true today with evidence in the notes, and treat "it is on the backlog" as no. The Well-Architected Tool turns missing practices into high and medium risks. **Improve**: pick three to five high risks and give each an owner, a fix and a date, or an explicit acceptance with a reason, then save a milestone so the next review can be compared.

KiranaLoop's first review found an agreed RPO and RTO for the order API but no recovery Region and no tested drill, which became the pilot light and the Module 13 drill.`,
    followups: [
      { q: `Name the five reliability design principles.`,
        a: `Automatically recover from failure; test recovery procedures; scale horizontally to increase aggregate workload availability; stop guessing capacity; manage change through automation.` },
      { q: `How do you stop a review turning into box-ticking?`,
        a: `Record the current state with evidence, treat "maybe" as no, keep sessions short with the people who know the answers, and end with a few owned improvements instead of a list of everything.` }
    ],
    why: `It explains the framework as it stands after the November 2026 rewrite and gives a practical three-phase method that ends in owned actions and a milestone. The KiranaLoop finding shows how a review turns into real architecture work.`
  },
  {
    id: 'iv-architecture-05', cat: 'architecture', module: 'm13', type: 'concept', difficulty: 1, freq: 'very common',
    q: `What is the difference between high availability and disaster recovery? Isn't Multi-AZ enough?`,
    answer: `High availability keeps a service running through small, common failures without anyone acting. Disaster recovery is the plan for rarer, larger events that high availability does not survive. Multi-AZ is high availability; on its own it is not a DR plan.

**High availability** is designed into one Region. KiranaLoop spreads its load balancer, Fargate tasks and subnets across two Availability Zones, and DynamoDB, S3 and Aurora keep copies in several AZs. When an instance or a whole AZ fails, traffic moves on automatically. It is measured as availability over time, such as 99.9% a month.

**Disaster recovery** covers events that take out more than one AZ or that copy themselves: an impaired Region or regional service, a bug that corrupts orders, ransomware, an engineer deleting a table, or a compromised account. Multi-AZ copies a bad write to every AZ within milliseconds, so it protects against none of the last four. DR is measured per event by two business numbers: RPO, how much recent data we may lose, and RTO, how long we may be down.

So the answer depends on the risk the business accepts. If a Region outage of several hours and a restore from backup are acceptable, Multi-AZ plus point-in-time backups copied to another Region may be enough. KiranaLoop's order API has an RPO of 15 minutes and an RTO of one hour, so it adds a pilot light in Hyderabad. Every tier keeps point-in-time backups, because replication copies mistakes as faithfully as data.`,
    followups: [
      { q: `What does AWS offer when one AZ is degraded but not down?`,
        a: `ARC zonal shift moves load balancer traffic away from that AZ for up to three days at no charge, and zonal autoshift lets AWS start the shift for you. It helps exactly when the AZ is impaired but health checks still pass.` },
      { q: `Why keep backups if the data is already replicated to another Region?`,
        a: `Replication copies deletes, overwrites and corruption within seconds. Point-in-time recovery and AWS Backup copies in a locked vault let you go back to before the mistake.` }
    ],
    why: `It defines both by the failures they cover and shows exactly why Multi-AZ does not help against corruption or deletion. Tying the decision to the business's RPO and RTO, with KiranaLoop's numbers, turns a definition into an architecture choice.`
  },
  {
    id: 'iv-architecture-06', cat: 'architecture', module: 'm13', type: 'concept', difficulty: 2, freq: 'very common', must: 34,
    q: `Explain RPO and RTO and the four DR strategies with their cost.`,
    answer: `RPO, the recovery point objective, is how much recent data the business can afford to lose, measured as the time back to the last good recovery point. RTO, the recovery time objective, is how long the service may be down. The business sets both, per component, and lower numbers cost more.

AWS's disaster recovery guidance puts four strategies on one scale:
- **Backup and restore**: backups copied to the recovery Region, and everything rebuilt from infrastructure as code when needed. RPO and RTO in hours. The standby cost is only backup storage and copy traffic, such as AWS Backup copies of \`kl-orders\` at {{price:backup.copy.ddb.gb}}.
- **Pilot light**: data replicated live and the application deployed but switched off, such as a global table replica with services scaled to zero. Tens of minutes. You pay mainly for replicas and replication.
- **Warm standby**: a smaller, fully working copy that serves no users until failover, then scales up. Minutes. You add always-on compute and load balancers.
- **Multi-site active/active**: full capacity in both Regions, serving users all the time. Near zero, at the price of a second production stack and of handling conflicting writes.

In every strategy, failover uses only data plane actions, such as health checks and scaling in the recovery Region, and point-in-time backups stay, because replication copies corruption too.

KiranaLoop tiers it: a pilot light for the order API (RPO 15 minutes, RTO one hour), a CloudFront origin group for the storefront, and nightly backups for analytics.`,
    followups: [
      { q: `A payments service needs an RPO of one minute. What would you use?`,
        a: `Asynchronous replication measured in seconds, such as a DynamoDB global table or Aurora Global Database, with an alarm on replication lag, plus point-in-time recovery for corruption. A zero RPO needs synchronous replication and accepts higher write latency.` },
      { q: `Why is a pilot light cheaper than a warm standby?`,
        a: `Its compute is switched off until failover, so the standby bill is mostly data replicas and replication traffic. A warm standby keeps tasks and load balancers running every hour, whether or not a disaster ever happens.` }
    ],
    why: `It defines RPO and RTO as business decisions and orders the strategies by what runs in the recovery Region, how fast it recovers and the shape of its cost. The data plane rule, the backup caveat and the tiered example are what make it an architect's answer.`
  },
  {
    id: 'iv-architecture-07', cat: 'architecture', module: 'm13', type: 'design', difficulty: 3, freq: 'common',
    q: `Design disaster recovery for KiranaLoop's order platform between Mumbai and Hyderabad, with an RPO of 15 minutes and an RTO of one hour. How do failover and failback work?`,
    answer: `A pilot light: data replicated live to Hyderabad, the application deployed there but scaled to zero, and a rehearsed switch that needs only Hyderabad and DNS.

**Before any disaster**, in ap-south-2:
- \`kl-orders\` has a global table replica, current within seconds, so the RPO sits far inside 15 minutes; an alarm on \`ReplicationLatency\` proves it every day.
- The CDK app is deployed there continuously: the order API, the functions, the \`kl-order-saga\` state machine and the catalogue service at desired count zero, which cost little while idle. Images are replicated to ECR in Hyderabad, and secrets, keys and parameters exist there too.
- The storefront bucket replicates to \`kl-storefront-dr-<suffix>\`, behind a CloudFront origin group that retries GET requests on Hyderabad when Mumbai fails.
- AWS Backup copies \`kl-orders\` nightly to a locked vault in Hyderabad, because replication would also copy a corrupting bug.

**Failover**: a named person declares the disaster on agreed evidence. The runbook scales the Hyderabad services up, then Route 53 failover sends API traffic to Hyderabad once Mumbai's health check fails. Nothing in the runbook touches Mumbai, whose control plane may be impaired. Idempotency keys absorb the orders that stores retry.

**Failback**, once Mumbai is healthy: confirm the global table has caught up, switch traffic back in a quiet hour, scale Hyderabad to zero again, and check that no orders were lost.

Last and most important: run the plan as a drill, measure the real RTO and RPO, and record them in the Well-Architected review.`,
    followups: [
      { q: `Why not create the Hyderabad resources during the incident?`,
        a: `The minutes count against the RTO, creation depends on control planes and quotas that may be under pressure, and an untested build fails in new ways. Pre-provision, then switch with data plane actions.` },
      { q: `What do teams most often forget in the recovery Region?`,
        a: `Everything except the data: container images, secrets, KMS keys, parameters, raised service quotas, alarms, DNS records, people's access and the pipeline that deploys there.` }
    ],
    why: `It maps the RPO and RTO to a specific strategy and lists exactly what exists in the recovery Region, including the non-data pieces teams forget. A failover that never touches the failed Region, a failback and a measured drill are what interviewers listen for.`
  },
  {
    id: 'iv-architecture-08', cat: 'architecture', module: 'm13', type: 'scenario', difficulty: 2, freq: 'common',
    q: `How do you know that your disaster recovery plan and your backups actually work?`,
    answer: `By running them on a schedule and measuring the results. A plan that has never run is a hypothesis.

**DR drills.** At least twice a year, and after major changes, we fail the primary on purpose. As in the Module 13 lab, a probe writes an order and reads the health endpoint every second: **RTO** runs from the first failed probe to the start of sustained success, and **RPO** is the time from the failure back to the newest point at which every acknowledged write had reached Hyderabad. AWS Fault Injection Service scenarios such as *Cross-Region: Connectivity*, which blocks traffic to the other Region and pauses replication, and *AZ Availability: Power Interruption* simulate real failures under control. Every drill includes the failback.

**Backups.** AWS Backup restore testing restores recovery points on a schedule, times the restore, can validate the data, then deletes the copy; each test costs {{price:backup.restoretest.each}} plus the restore itself. I also alarm on failed backup and copy jobs and on the age of the newest recovery point.

**People.** In most drills the decision takes longer than the technology, so the runbook names who declares a disaster, on what evidence, and the one command that starts it.

**Recording.** The measured RTO and RPO, not the designed ones, go into the Well-Architected review as a milestone, with every gap the drill found as an owned action. A first drill usually finds something missing in the recovery Region, such as a secret, a raised quota or an alarm.`,
    followups: [
      { q: `Can you test DR without putting production at risk?`,
        a: `Start on a staging copy, then run production drills in a quiet window with a clear abort plan. Fault Injection Service experiments take stop conditions tied to CloudWatch alarms, so an experiment ends itself if customers are hurt.` },
      { q: `Why measure RPO from replication timestamps instead of trusting the design?`,
        a: `Replication lag varies with load, and only a drill under real traffic shows the actual gap. The design says seconds; the measurement tells you whether the 15-minute objective really holds.` }
    ],
    why: `It turns "test your DR" into concrete, measurable procedures for both failover and backups, with the exact measurements and tools. Including the human decision and recording measured numbers shows the candidate has run a drill, not only planned one.`
  },
  {
    id: 'iv-architecture-09', cat: 'architecture', module: 'm13', type: 'scenario', difficulty: 3, freq: 'occasional',
    q: `The CEO wants KiranaLoop to run active/active in Mumbai and Hyderabad so that no Region failure is ever visible. What do you say?`,
    answer: `I would ask which problem it solves first, because active/active is the most expensive strategy and it changes how the application must handle data. For KiranaLoop's agreed RPO of 15 minutes and RTO of one hour, the pilot light already meets the target at a fraction of the cost.

Active/active means full capacity in both Regions serving users all the time: a second production stack, so roughly double the compute, plus replicated writes and inter-Region transfer, and two Regions to deploy, monitor and patch together.

The hard part is data. A DynamoDB global table in its default mode replicates asynchronously and settles concurrent writes to the same item by last writer wins, and conditional writes check only the local copy. For stock that is dangerous: a store in Pune and a distributor's order in Hyderabad could both reserve the last 20 bags of \`PR-ATTA-5KG\` in different Regions, and one reservation silently disappears, which is an oversell. The strongly consistent mode needs exactly three Regions from a list that includes Mumbai but not Hyderabad, so the data would leave India, and every write would wait longer.

So my recommendation: keep the pilot light for the order path and make its failover fast and rehearsed. If some parts really need a near-zero RTO, run them active/active only where writes do not conflict, such as the read-heavy catalogue, or give each store a home Region for its writes. Then I would put the cost and the residency question to the CEO with numbers.`,
    followups: [
      { q: `How would a home Region per store work?`,
        a: `The store's profile records its home Region and the app calls that Region's API for writes, so every item has one writer and last writer wins never has to choose. A runbook moves stores to the other Region during a failover.` },
      { q: `What does active/active cost compared with a pilot light?`,
        a: `A pilot light pays mainly for replicas and replication. Active/active runs the full stack twice, load balancers, tasks and NAT or endpoints, every hour of the year, plus replicated writes and inter-Region transfer at {{price:data.interregion.gb}}.` }
    ],
    why: `It tests the request against the business's own RPO and RTO, then explains the real obstacle, write conflicts under last writer wins, with a concrete oversell. Knowing that strong multi-Region consistency would take data out of India shows depth, and the answer still offers a practical path.`
  },
  {
    id: 'iv-architecture-10', cat: 'architecture', module: 'm13', type: 'troubleshooting', difficulty: 2, freq: 'common', must: 36,
    q: `Your AWS bill doubled this month. How do you find out why?`,
    answer: `First I check whether the business doubled too, then I narrow the bill down by service, usage type, Region and tag until one line explains it.

**Is it growth?** If orders doubled and cost per 1,000 orders is flat, the bill is doing its job. If the unit cost rose, something changed.

**Find the line.** In Cost Explorer I compare this month with last month, grouped by service, then by usage type, which turns "EC2-Other" into NAT gateway hours and bytes, EBS volumes, snapshots, public IPv4 addresses and data transfer. Then by Region, by linked account and by the \`component\` and \`owner\` tags, which work only if they were activated. The daily view shows when it started, and CloudTrail for that day shows what changed. Cost Anomaly Detection may already have flagged it, with root causes ranked by service, account, Region and usage type.

**The usual causes**:
- something left running: a NAT gateway, a load balancer, interface endpoints, an EKS cluster or a test database;
- data transfer: traffic through NAT, chatter between AZs, or images served straight from S3 to the internet;
- logs without retention, or DEBUG left on;
- a free trial that ended, such as GuardDuty or Macie;
- a retry or replacement loop, such as containers pulling their images through NAT again and again.

**Then fix and guard**: delete or rightsize, move traffic to endpoints, set retention, and add budgets per component and anomaly monitors, so the next surprise shows up within days.`,
    followups: [
      { q: `Why does Cost Explorer not show yesterday's spike yet?`,
        a: `Cost data refreshes about once a day, and Cost Anomaly Detection can take up to 24 hours to flag a change. For something burning money right now, look at the resources and their CloudWatch metrics directly.` },
      { q: `What would you change so this is caught earlier next time?`,
        a: `A forecast budget per component, Cost Anomaly Detection monitors by service and by tag, the sweep script after every experiment, and a short weekly cost review against cost per 1,000 orders.` }
    ],
    why: `It starts with the business question, growth or waste, then narrows the bill systematically with the right Cost Explorer groupings, including the EC2-Other trap. The list of usual causes and the guardrails at the end show experience with real bills.`
  },
  {
    id: 'iv-architecture-11', cat: 'architecture', module: 'm13', type: 'design', difficulty: 2, freq: 'very common',
    q: `How would you cut the AWS bill of an existing workload by about 30% without hurting reliability?`,
    answer: `Waste first, then rightsizing, then cheaper options, and commitments last, measuring unit cost throughout so the saving is real and not lost reliability.

**Measure.** Tag by component, activate the tags, and find the biggest lines in Cost Explorer. Optimising a line that is 2% of the bill is wasted effort.

**Remove waste.** Idle resources that Compute Optimizer and Cost Optimization Hub flag, unattached volumes and old snapshots, log groups without retention, and non-production environments running all night. Running development and test only in working hours removes most of their compute cost.

**Rightsize.** Compute Optimizer recommends sizes for EC2, Auto Scaling groups, EBS, Lambda memory, Fargate tasks and RDS from {{fact:values.costMgmt.computeOptimizerLookback}} of metrics. Many Java services ask for twice the memory they use.

**Cheaper options, same reliability.** Graviton instances and arm64 Fargate tasks; gp3 volumes; S3 lifecycle rules and Intelligent-Tiering; gateway endpoints instead of NAT for S3 and DynamoDB; CloudFront in front of S3; Spot or Fargate Spot for interruptible work and for capacity above the base.

**Commit last.** Once the fleet has settled, a Compute Savings Plan for the steady floor that runs every hour, sized from the recommendation and never for the peak.

Throughout, I watch cost per 1,000 orders next to p99 latency and error rates, so a cut that hurts customers shows up at once. Cost Optimization Hub gives a ranked, deduplicated list of actions across accounts, which becomes the backlog.`,
    followups: [
      { q: `Why buy Savings Plans last?`,
        a: `A commitment bills every hour for one or three years. Bought before rightsizing, it locks in today's waste; bought after, it discounts only what really runs all the time.` },
      { q: `What is the difference between Compute Optimizer and Cost Optimization Hub?`,
        a: `Compute Optimizer analyses metrics and recommends sizes or idle deletions per resource. Cost Optimization Hub gathers those with Savings Plans and Reserved Instance recommendations across accounts and Regions, removes duplicates and states each saving after your discounts.` }
    ],
    why: `It orders the levers so that no step undoes the next, waste before rightsizing before commitments, and names the specific tools and changes. Watching unit cost next to latency and errors shows the candidate protects reliability while cutting cost.`
  },
  {
    id: 'iv-architecture-12', cat: 'architecture', module: 'm13', type: 'concept', difficulty: 2, freq: 'common',
    q: `Which data transfer charges catch teams out on AWS, and how do you design around them?`,
    answer: `The ones nobody draws on the architecture diagram: traffic out to the internet, traffic between Availability Zones, traffic through NAT gateways and traffic between Regions. Data coming in from the internet is free, and so is traffic within one AZ over private addresses.

- **Out to the internet** costs {{price:data.internet.out.gb}} after the first 100 GB a month, counted across all services and Regions. KiranaLoop's product images served straight from S3 at 1 TB a month would cost about {{cost:data.internet.out.gb * 924}}. The levers are fewer bytes, such as thumbnails instead of full-size photos and compression, and CloudFront, which fetches from S3 with no transfer charge, delivers at {{price:cloudfront.india.gb}} and caches, which also cuts S3 requests and latency.
- **Between Availability Zones** costs {{price:data.interaz.gb}} in each direction. Catalogue tasks in ap-south-1a reading a cache node in ap-south-1b pay twice on every byte.
- **Through a NAT gateway** adds {{price:vpc.nat.zonal.gb}} on top of everything else. Fargate tasks reaching S3 through NAT at 900 GB a month pay {{cost:vpc.nat.zonal.gb * 900}}, which the free S3 gateway endpoint removes entirely; image pulls, logs and Secrets Manager calls can use interface endpoints.
- **Between Regions**: replicating to Hyderabad costs {{price:data.interregion.gb}}, so replicate only what the recovery plan needs.

To find them, Cost Explorer grouped by usage type shows the transfer lines, and VPC Flow Logs show who talks to whom. In design reviews I draw each data flow with a monthly volume, so its cost is discussed before it reaches the bill.`,
    followups: [
      { q: `Is data coming into AWS charged?`,
        a: `No, inbound data from the internet is free. You pay for what leaves to the internet, what crosses an AZ or Region boundary, and what a NAT gateway or interface endpoint processes.` },
      { q: `How would you cut cross-AZ charges without giving up two AZs?`,
        a: `Keep most reads local, for example a cache node or read replica in each AZ, so that only replication crosses AZs. Two AZs stay non-negotiable for availability; the charge is the price of that resilience.` }
    ],
    why: `It names each charge with its price and a concrete example, then the design change that removes or shrinks it, without overselling CloudFront. Drawing data flows with volumes during design treats cost as an architectural property.`
  },
  {
    id: 'iv-architecture-13', cat: 'architecture', module: 'm13', type: 'design', difficulty: 2, freq: 'occasional',
    q: `How would you show the business what KiranaLoop costs, and split the bill fairly between teams?`,
    answer: `With a unit cost the business understands, cost per 1,000 orders, and an allocation scheme of accounts, tags and cost categories that puts every line of the bill under an owner.

**Unit economics.** Cost per 1,000 orders is the monthly cost of everything on the order path, divided by that month's orders, times 1,000. I split it into variable costs, which grow with every order (API requests, Lambda GB-seconds, DynamoDB writes, Step Functions transitions, log bytes), and fixed costs, which exist all month (Cognito users, KMS keys, secrets, alarms, point-in-time recovery and anything billed by the hour). At low volume the fixed part dominates, so the unit cost falls as orders grow; at scale only architecture changes move it. I always state the volume, and the number sits on the \`kl-orders\` dashboard next to p99 latency.

**Allocation.** In an organisation, separate accounts for production and non-production make environment costs trivial. Inside an account, every resource carries \`project\`, \`owner\` and \`component\` tags, activated as cost allocation tags. Activation counts only from then on; a backfill can apply it to up to 12 previous months, but costs from before a resource was tagged stay untagged. Cost categories then group accounts, tags and services into what finance reports. Shared costs, such as a NAT gateway or the security tooling account, are split by an agreed rule, for example each team's share of usage.

**Habits.** Showback first: each team sees its own cost and unit cost every week, fed by CUR 2.0 data exports.`,
    followups: [
      { q: `Why not quote cost per order from the variable services only?`,
        a: `Because the fixed month, users, keys, alarms and hourly resources, can dominate at low volume. Leaving it out makes the platform look cheaper than it is and hides the effect of growth.` },
      { q: `Showback or chargeback?`,
        a: `Showback first: teams see their costs without internal invoices, which builds trust in the numbers. Chargeback, actually billing teams, works only once the allocation is accurate and shared costs have an agreed rule.` }
    ],
    why: `It makes cost a business number with a clear formula and explains the fixed-versus-variable trap, then gives an allocation scheme with the tagging details that usually go wrong. Showback before chargeback shows FinOps maturity.`
  },
  {
    id: 'iv-architecture-14', cat: 'architecture', module: 'm13', type: 'concept', difficulty: 1, freq: 'common',
    q: `What are the 7 Rs of migration, and how do you decide which one to use?`,
    answer: `They are the seven strategies for moving each application or component: retire, retain, rehost, relocate, replatform, repurchase and refactor. The decision is made per component, after discovery shows what exists, how busy it is and what depends on what.

- **Retire**: switch it off; idle servers found in discovery are the cheapest migration of all.
- **Retain**: keep it for now, because of a residency rule, a recent hardware refresh, special hardware or a planned SaaS replacement.
- **Rehost** (lift and shift): move servers unchanged to EC2, typically with AWS Transform MGN, formerly AWS Application Migration Service, which replicates disks continuously and launches the servers at cutover.
- **Relocate**: move a platform as it is, or move resources such as an RDS instance to another VPC, Region or account.
- **Replatform** (lift, tinker and shift): small changes for a clear gain, such as moving a self-managed database to RDS.
- **Repurchase**: replace it with a SaaS product, such as an HR system.
- **Refactor** or re-architect: rebuild it cloud-native, for example with Lambda and DynamoDB, when the business case is strong.

AWS's own guidance for large migrations is to rehost, relocate or replatform first and modernise after the move, with real usage data, because a move and a rewrite in one project double the risk. For the course's fictional Java and Oracle system, DistriBill, that means rehosting the application servers, replatforming the database to RDS for Oracle with DMS, retiring unused modules and refactoring later.`,
    followups: [
      { q: `What decides between RDS for Oracle and Aurora PostgreSQL for that database?`,
        a: `How much the application depends on Oracle features and PL/SQL, the licence position (licence-included RDS for Oracle is Standard Edition 2 only; Enterprise Edition needs your own licence) and the appetite for code changes. Converting to PostgreSQL refactors the data layer and usually comes after the move.` },
      { q: `How do you group components into migration waves?`,
        a: `By dependency: components that call each other often move together, so no chatty link runs over the VPN for long. Start with a small pilot wave, keep a rollback point until hypercare ends, then speed up.` }
    ],
    why: `It defines all seven with a concrete example each and states the decision rule AWS itself recommends, migrate first and modernise later. Applying it to a Java and Oracle system, with the licence detail, shows the candidate can turn the list into a plan.`
  },
  {
    id: 'iv-architecture-15', cat: 'architecture', module: 'm13', type: 'scenario', difficulty: 2, freq: 'common',
    q: `How would you migrate an on-premises Oracle database to AWS with only minutes of downtime?`,
    answer: `With AWS DMS doing a full load and then change data capture, so the target stays in sync while the source keeps running, followed by a short, rehearsed cutover.

**Prepare the target.** RDS for Oracle for a replatform, or Aurora PostgreSQL if we are converting too, in which case DMS Schema Conversion converts the schema and most of the PL/SQL, and the result is tested long before the data moves. The target sits in private subnets, and the data centre connects over Site-to-Site VPN or Direct Connect.

**Load and sync.** A DMS task of type \`full-load-and-cdc\` copies the existing tables while the application keeps writing, then applies every change captured from the source as committed transactions. For a large database the initial load can take days. DMS data validation compares source and target rows, and I watch the replication lag.

**Rehearse.** At least one full, timed rehearsal of the cutover on a copy, with application tests against the target.

**Cut over** in an agreed quiet window: stop writes to the source, wait until the lag reaches zero, run the final validation, switch the application's connection, easiest when it reads the endpoint from a parameter, and run smoke tests. The downtime is minutes.

**Keep a way back.** The source stays untouched as the rollback point until the business signs off after hypercare.

The application servers usually move in the same wave with AWS Transform MGN, so the application and its database are never split across the VPN for long.`,
    followups: [
      { q: `What usually goes wrong at cutover?`,
        a: `Writes that bypass the freeze, such as a batch job or a second application nobody listed; sequences that need resetting on the target; large objects truncated because the task used limited LOB mode with too small a size; and connection strings hard-coded where nobody looked.` },
      { q: `When would you not use DMS?`,
        a: `For a like-for-like move where native tools fit better, such as Oracle Data Pump for the initial load or Data Guard to Oracle on EC2, or when the database is small enough to export and import within the allowed downtime.` }
    ],
    why: `It gives the mechanism, full load plus change data capture, and a cutover sequence with validation, rehearsal and a rollback point, which makes "minutes of downtime" credible. Moving the application in the same wave shows awareness of what happens when components are split across a network link.`
  }
]);
