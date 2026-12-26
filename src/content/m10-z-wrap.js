/* Module 10 wrap: one-screen summary, module references, the inline cheat sheet (Module 10 has no reference cheat
   sheet) and the module quiz over lessons 10.1–10.4. No review and no checkpoint in this module. */
COURSE.extendModule('m10', {
  summary: `**From instances to tasks.** {{term:Amazon ECS}} runs containers from a {{term:task definition}}: a versioned recipe of image, CPU and memory, CPU architecture, ports, environment and secrets, health check, log configuration and two IAM roles. An {{term:ECS service}} keeps a desired number of tasks of one revision running, registers them in a target group and replaces any that fail. Most of the Module 5 launch template and user data moves into the image; the rest moves into the task definition ({{lesson:m10-l1}}).

**Two roles, one network interface per task.** The {{term:task execution role}} lets ECS pull the image, write the logs and inject secrets before your code runs; the {{term:task role}} is what your code's SDK uses. The {{term:awsvpc network mode}} gives every task its own network interface, private address and security groups, so target groups use type \`ip\`. A task in a private subnet needs the ecr.api, ecr.dkr and logs endpoints and the S3 gateway endpoint (plus secretsmanager for injected secrets), or a NAT gateway, before it can start.

**Where tasks run and what they cost.** {{term:AWS Fargate}} bills the vCPU and memory a task asks for, per second from the image pull until it stops, in fixed size pairs; arm64 costs {{price:fargate.vcpu.hour.arm}} against {{price:fargate.vcpu.hour.x86}} on x86. A {{term:capacity provider}} strategy puts a base on \`FARGATE\` and the extra tasks on {{term:Fargate Spot}} (up to 70% off, a two-minute warning, no automatic fallback); EC2 capacity and ECS Managed Instances bring EC2 features ({{lesson:m10-l2}}).

**Deploy safely.** Rolling updates with minimum healthy 100% and maximum 200% start new tasks before they stop old ones. The {{term:deployment circuit breaker}} counts tasks that never reach \`RUNNING\` and tasks replaced after failed health checks; at the threshold (half the desired count, at least 3 and at most 200) the deployment fails, and with rollback on, ECS deploys the last \`COMPLETED\` one again. Deployment alarms catch versions that pass \`/health\` but serve errors; built-in blue/green, linear and canary deployments suit risky changes. Give a JVM a health check grace period, and every log group a retention period.

**Images you can trust.** Each service gets a private {{term:Amazon ECR}} repository with immutable tags, a lifecycle policy that you preview first, basic scanning (operating system packages) or enhanced scanning with {{term:Amazon Inspector}} (the JARs too), and base images through a pull through cache ({{lesson:m10-l3}}). Build for \`linux/arm64\`: a JRE-only Dockerfile with no \`RUN\` step needs no emulation on an x86 laptop. Run as a non-root user with an exec-form \`ENTRYPOINT\` and \`-XX:MaxRAMPercentage=75\`, and put the health check in the task definition, because ECS ignores a \`HEALTHCHECK\` built into the image.

**ECS or EKS.** {{term:Amazon EKS}} runs the Kubernetes control plane for {{price:eks.cluster.hour}}, six times as much in extended support, which is on by default. Nodes come from {{term:EKS Auto Mode}}, managed node groups, {{term:Karpenter}}, Fargate or your own instances, and {{term:EKS Pod Identity}} gives pods IAM roles. Choose EKS for Kubernetes skills, portability or its ecosystem; for a small team that runs only on AWS, choose ECS on Fargate ({{lesson:m10-l4}}).

**What the lab proved.** Version 2 replaced version 1 with no failed health checks. Version 3, the same image with \`FAIL_HEALTH=true\`, failed its health checks and was rolled back to revision 2 without help, as the service events show, while kl-alb kept serving version 2.`,
  references: [
    { title: 'Choosing an AWS container service (AWS Decision Guides)', url: 'https://docs.aws.amazon.com/decision-guides/latest/containers-on-aws-how-to-choose/choosing-aws-container-service.html' },
    { title: 'Amazon ECS best practices (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/ecs-best-practices.html' },
    { title: 'What is Amazon Elastic Container Registry? (Amazon ECR User Guide)', url: 'https://docs.aws.amazon.com/AmazonECR/latest/userguide/what-is-ecr.html' },
    { title: 'Amazon EKS best practices guide', url: 'https://docs.aws.amazon.com/eks/latest/best-practices/introduction.html' }
  ],
  cheatsheet: {
    title: 'Containers on AWS: ECS, Fargate, ECR and EKS',
    blocks: [
      { type: 'table', caption: 'Task definition anatomy (the lab\'s revision 2)', head: ['Field', 'What it decides', 'Lab value'], rows: [
        ['`family`, revision', 'The name; every registration adds a new, read-only revision, and rolling back means deploying an older one', '`kl-catalogue:2`'],
        ['`requiresCompatibilities`, `networkMode`', 'Where it may run; `awsvpc` gives each task its own network interface (Fargate supports only `awsvpc`)', '`FARGATE`, `awsvpc`'],
        ['`cpu`, `memory` (task level)', 'What Fargate reserves and bills; only fixed pairs are valid; 1,024 CPU units are one vCPU', '`512` (0.5 vCPU), `1024` MiB'],
        ['`runtimePlatform`', 'CPU architecture and operating system; the image must contain that architecture', '`ARM64`, `LINUX`'],
        ['`executionRoleArn`', 'The role ECS and the Fargate agent use: image pull, logs, injected secrets', '`kl-ecs-execution-role`'],
        ['`taskRoleArn`', 'The role your code\'s SDK uses; leave it out if the code calls no AWS API', 'none'],
        ['`image`', 'Registry, repository and a version tag (or a digest), never `latest`', '`…/kl-catalogue:1.6.0`'],
        ['`portMappings`', 'The container port the target group sends to', '`8080` tcp'],
        ['`environment`, `secrets`', 'Plain settings; secrets as ARNs that the execution role reads when the container starts', '`FAIL_HEALTH=true` only in revision 3'],
        ['`healthCheck`', 'A command inside the container: interval 5–300 s (default 30), timeout 2–60 (5), retries 1–10 (3), `startPeriod` 0–300 (off)', '`curl -sf http://localhost:8080/health || exit 1`, 10 s, 5 s, 3, 30 s'],
        ['`logConfiguration`', '`awslogs` group, Region and stream prefix; the group must exist unless `awslogs-create-group` is set', '`/ecs/kl-catalogue`, prefix `catalogue`'],
        ['`essential`, `stopTimeout`', 'An essential container that exits stops the task; time from SIGTERM to SIGKILL (Fargate allows up to 120 s)', '`true`, 30 s']
      ] },
      { type: 'table', caption: 'Task execution role or task role', head: ['', 'Task execution role', 'Task role'], rows: [
        ['Used by', 'ECS and the Fargate agent, before and around your code', 'Your code, through the SDK\'s container credentials'],
        ['Permissions', '`AmazonECSTaskExecutionRolePolicy` (ECR pulls, log streams and events), plus `secretsmanager:GetSecretValue` and `kms:Decrypt` on injected secrets', 'Only the calls the service makes, for example `dynamodb:Query` on `kl-orders`'],
        ['Reaches the container?', 'Never', 'Yes: `169.254.170.2` and `AWS_CONTAINER_CREDENTIALS_RELATIVE_URI`'],
        ['Trust', '`ecs-tasks.amazonaws.com`', '`ecs-tasks.amazonaws.com`, with `aws:SourceAccount` and `aws:SourceArn` against the confused deputy'],
        ['A missing permission shows as', '`ResourceInitializationError` or `CannotPullContainerError` naming `assumed-role/<execution role>`; the task never starts', 'An `AccessDenied` exception in your application\'s log, from a running task']
      ] },
      { type: 'table', caption: 'Fargate task sizes (Linux)', head: ['CPU units', 'vCPU', 'Memory'], rows: [
        ['256', '0.25', '512 MiB, 1 GB or 2 GB'],
        ['512', '0.5', '1 to 4 GB in 1 GB steps'],
        ['1024', '1', '2 to 8 GB in 1 GB steps'],
        ['2048', '2', '4 to 16 GB in 1 GB steps'],
        ['4096', '4', '8 to 30 GB in 1 GB steps'],
        ['8192', '8', '16 to 60 GB in 4 GB steps'],
        ['16384', '16', '32 to 120 GB in 8 GB steps'],
        ['32768', '32', '60, 120 or 244 GB']
      ] },
      { type: 'table', caption: 'What Fargate and its neighbours cost (ap-south-1)', head: ['Item', 'Price', 'Rule'], rows: [
        ['Fargate arm64', '{{price:fargate.vcpu.hour.arm}} and {{price:fargate.gb.hour.arm}}', 'Per second from the start of the image pull until the task stops, one-minute minimum; one catalogue task (0.5 vCPU, 1 GB) costs {{cost:730 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} a month'],
        ['Fargate x86', '{{price:fargate.vcpu.hour.x86}} and {{price:fargate.gb.hour.x86}}', 'Only when a dependency has no arm64 build'],
        ['Ephemeral storage above 20 GB', '{{price:fargate.storage.gb.hour}}', '20 GB per task is included; up to 200 GB'],
        ['Fargate Spot', 'Up to 70% off, varies', 'Two-minute warning (`stopCode` `SpotInterruption`, SIGTERM); no fallback to `FARGATE`; keep a base on `FARGATE`'],
        ['ECS itself', 'No charge', 'You pay for capacity, load balancers, endpoints or NAT gateways, and logs'],
        ['ECR storage', '{{price:ecr.storage.gbmonth}}', 'Shared layers are stored once; pulls by Fargate in the same Region carry no data transfer charge'],
        ['Interface endpoint', '{{price:vpc.endpoint.interface.hour}} for each endpoint in each AZ, plus {{price:vpc.endpoint.interface.gb}}', 'ecr.api, ecr.dkr and logs (and secretsmanager); the S3 gateway endpoint for the layers is free'],
        ['EKS control plane', '{{price:eks.cluster.hour}}, or {{price:eks.cluster.extended.hour}} in extended support', '{{cost:eks.cluster.hour * 730}} a month per cluster before any node; ECS has no cluster fee']
      ] },
      { type: 'table', caption: 'Deployment options and circuit breaker settings', head: ['Setting', 'Default', 'Rule'], rows: [
        ['`minimumHealthyPercent`', '100', 'The floor of healthy tasks during a deployment, rounded up'],
        ['`maximumPercent`', '200', 'The ceiling of running tasks, rounded down; 100 and 100 together leave ECS unable to start or stop anything'],
        ['`deploymentCircuitBreaker` `enable`, `rollback`', 'Off', 'Turn both on. Rollback deploys the newest `COMPLETED` deployment again; with none, as on a first deployment, the deployment stalls'],
        ['`thresholdConfiguration`', '`BOUNDED_PERCENT` 50', 'Half the desired count, rounded up, at least 3 and at most 200: 2 tasks → 3, 30 → 15, 1,000 → 200; `UNBOUNDED_PERCENT` or a fixed `COUNT` instead'],
        ['`resetOnHealthyTask`', '`true`', 'Only consecutive failures count; `false` counts every failure'],
        ['Stage 1, stage 2', '', 'First, tasks that never reach `RUNNING` (missing image, AccessDenied, crash); then tasks replaced after failed ELB, Cloud Map or container health checks'],
        ['Deployment alarms', 'None', 'CloudWatch alarms (5xx, latency) that fail and roll back a version that passes `/health` but serves errors'],
        ['`healthCheckGracePeriodSeconds`', '0', 'Seconds after start in which ECS ignores failed load balancer and container health checks; 60 for this JVM'],
        ['Strategy', '`ROLLING`', '`BLUE_GREEN` (test listener, bake time, lifecycle hooks), `LINEAR` and `CANARY`, built in without CodeDeploy; both revisions run in full for a while'],
        ['Evidence', '', '`describe-services` events (the newest 100), `list-service-deployments` and `describe-service-deployments`, stopped tasks\' `stoppedReason`, `SERVICE_DEPLOYMENT_FAILED` in EventBridge']
      ] },
      { type: 'table', caption: 'ECR settings', head: ['Setting', 'Choose', 'Why'], rows: [
        ['Tag mutability', '`IMMUTABLE` (or `IMMUTABLE_WITH_EXCLUSION` for a moving `dev-*` tag)', 'A version tag always means one digest; a second push fails with `ImageTagAlreadyExistsException`, so publish 1.6.1 instead'],
        ['Tags', 'Version and Git commit, never `latest`', 'You can tell what runs and roll back to a revision whose image still exists'],
        ['Lifecycle policy', 'Untagged after 7 days (`sinceImagePushed`); keep the 20 newest releases (`imageCountMoreThan`)', 'Lowest `rulePriority` first; `expire` or `transition` to archive; run `start-lifecycle-policy-preview` before every change'],
        ['Scanning', 'Basic on push (OS packages, once per image per 24 hours); enhanced with Amazon Inspector for production', 'Enhanced also scans the JAR\'s libraries and rescans as new CVEs appear: {{price:inspector.ecr.scan}} and {{price:inspector.ecr.rescan}}'],
        ['Encryption', 'AES-256 by default, or a KMS key', 'Chosen at creation only'],
        ['Pull through cache', 'A rule per upstream, for example `ecr-public`', 'Avoids public rate limits, keeps builds working when the upstream is down, scans base images too'],
        ['Login', '`aws ecr get-login-password | docker login --username AWS --password-stdin <registry>`', 'The token lasts 12 hours']
      ] },
      { type: 'table', caption: 'A Dockerfile for the JVM on Fargate', head: ['Choice', 'Rule'], rows: [
        ['Base image', 'JRE-only `public.ecr.aws/amazoncorretto/amazoncorretto:25.0.5-al2023-headless`, pinned to a patch tag; it ships `curl` for the health check'],
        ['Build stage', 'None when Maven builds the JAR first; a multi-stage build starts its Maven stage with `FROM --platform=$BUILDPLATFORM`, because a JAR runs on any processor'],
        ['arm64 on an x86 laptop', '`docker buildx build --platform linux/arm64` on a `docker-container` builder; no `RUN` step means no emulation. A `RUN` step needs QEMU (bundled with BuildKit and Docker Desktop; `docker run --privileged --rm tonistiigi/binfmt --install arm64` registers it on the host if that fails) or an arm64 build host such as `ubuntu-24.04-arm`'],
        ['User', '`USER 65534:65534` (nobody); the base image runs as root'],
        ['Start', 'Exec-form `ENTRYPOINT ["java", …]`, so java is process 1 and receives SIGTERM'],
        ['Heap', '`-XX:MaxRAMPercentage=75` (default 25%: 256 of 1,024 MiB); `-XX:+ExitOnOutOfMemoryError`, so ECS replaces a JVM out of heap'],
        ['Health check', 'In the task definition; ECS ignores a `HEALTHCHECK` built into the image']
      ] },
      { type: 'table', caption: 'ECS on Fargate or EKS', head: ['Question', 'ECS on Fargate', 'EKS'], rows: [
        ['What the team learns and runs', 'Task definitions and services; nothing to upgrade but your images', 'The Kubernetes API, manifests, Helm, controllers and add-ons; an upgrade at least once a year'],
        ['Fixed cost', 'None', '{{price:eks.cluster.hour}}; extended support is on by default and costs six times as much'],
        ['Nodes', 'None to run on Fargate', 'EKS Auto Mode, managed node groups, Karpenter, Fargate for EKS or self-managed nodes'],
        ['IAM for workloads', 'Task roles, built in', 'EKS Pod Identity (an association per service account) or IRSA'],
        ['Portability and ecosystem', 'AWS only', 'Any conformant Kubernetes; operators, service meshes, GitOps tools'],
        ['Choose it when', 'A small or medium team runs its services only on AWS', 'The team knows Kubernetes, needs portability or Kubernetes-native tools, or runs a shared platform']
      ] },
      { type: 'code', lang: 'bash', illustrative: 'A reference list from lesson 10.3 and the lab: the aws ecr commands ran there against AWS Emulator, with the real output shown; the docker commands need Docker, which the build sandbox does not have.', caption: 'Images and repositories', code: `aws ecr create-repository --repository-name kl-catalogue --image-tag-mutability IMMUTABLE \\
  --image-scanning-configuration scanOnPush=true --encryption-configuration encryptionType=AES256
aws ecr start-lifecycle-policy-preview --repository-name kl-catalogue --lifecycle-policy-text file://lifecycle-policy.json
aws ecr put-lifecycle-policy --repository-name kl-catalogue --lifecycle-policy-text file://lifecycle-policy.json
aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin "$REGISTRY"
docker buildx build --platform linux/arm64 --provenance=false --build-arg APP_VERSION=1.6.0 -f solution/Dockerfile \\
  -t "$REGISTRY/kl-catalogue:1.6.0" --push ../shared/catalogue-service/target
aws ecr describe-images --repository-name kl-catalogue --query 'imageDetails[].[imageTags[0],imageSizeInBytes]'
aws ecr describe-image-scan-findings --repository-name kl-catalogue --image-id imageTag=1.6.0` },
      { type: 'code', lang: 'bash', illustrative: 'A reference list: these commands ran in lessons 10.1 and 10.2 and in the lab, where the real output is shown.', caption: 'Task definitions, services and deployments', code: `aws ecs register-task-definition --cli-input-json file://task-definition.json
aws ecs create-cluster --cluster-name kl-cluster --capacity-providers FARGATE FARGATE_SPOT \\
  --default-capacity-provider-strategy capacityProvider=FARGATE,weight=1
aws ecs create-service --cluster kl-cluster --service-name kl-catalogue --task-definition kl-catalogue:1 \\
  --desired-count 2 --capacity-provider-strategy capacityProvider=FARGATE,weight=1 \\
  --deployment-configuration "deploymentCircuitBreaker={enable=true,rollback=true},minimumHealthyPercent=100,maximumPercent=200" \\
  --network-configuration "awsvpcConfiguration={subnets=[$APP_SUBNETS],securityGroups=[$APP_SG],assignPublicIp=DISABLED}" \\
  --load-balancers "targetGroupArn=$TG_ARN,containerName=catalogue,containerPort=8080" --health-check-grace-period-seconds 60
aws ecs update-service --cluster kl-cluster --service kl-catalogue --task-definition kl-catalogue:2
aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue
aws application-autoscaling register-scalable-target --service-namespace ecs \\
  --resource-id service/kl-cluster/kl-catalogue --scalable-dimension ecs:service:DesiredCount --min-capacity 2 --max-capacity 6` },
      { type: 'code', lang: 'bash', illustrative: 'A reference list: these commands ran in lessons 10.1 and 10.2 and in the lab, where the real output is shown.', caption: 'When a deployment goes wrong', code: `aws ecs describe-services --cluster kl-cluster --services kl-catalogue \\
  --query 'services[0].[taskDefinition, deployments[0].rolloutState, events[:5].message]'
aws ecs list-service-deployments --cluster kl-cluster --service kl-catalogue \\
  --query 'serviceDeployments[].[status, targetServiceRevisionArn]'
aws ecs describe-service-deployments --service-deployment-arns "$ARN" \\
  --query 'serviceDeployments[0].[status, statusReason, deploymentCircuitBreaker]'
aws ecs describe-tasks --cluster kl-cluster --tasks $(aws ecs list-tasks --cluster kl-cluster --desired-status STOPPED \\
  --query 'taskArns[0:3]' --output text) --query 'tasks[].[stopCode, stoppedReason, containers[0].healthStatus]'
aws elbv2 describe-target-health --target-group-arn "$TG_ARN" \\
  --query 'TargetHealthDescriptions[].[Target.Id, TargetHealth.State, TargetHealth.Reason]'` },
      { type: 'code', lang: 'bash', illustrative: 'A reference list from lesson 10.4: its worked example ran describe-cluster-versions, create-cluster and create-pod-identity-association against the EKS control plane that AWS Emulator models; update-cluster-config is the answer to its try-it task.', caption: 'EKS support tier and Pod Identity', code: `aws eks describe-cluster-versions --query 'clusterVersions[].[clusterVersion, status]'
aws eks create-cluster --name kl-eks --kubernetes-version 1.37 --role-arn "$CLUSTER_ROLE" \\
  --resources-vpc-config "subnetIds=$SUBNETS,endpointPublicAccess=false,endpointPrivateAccess=true" \\
  --upgrade-policy supportType=STANDARD
aws eks update-cluster-config --name kl-eks --upgrade-policy supportType=STANDARD
aws eks create-pod-identity-association --cluster-name kl-eks --namespace catalogue \\
  --service-account kl-catalogue --role-arn "$POD_ROLE_ARN"` },
      { type: 'callout', kind: 'cost', title: 'Clean up in this order', md: `Scale the service to zero first (a stopped task is replaced while the service wants it), then delete the service, the task definition revisions and the cluster, then the images and the repository, then the base with kl-alb and the endpoints, and run the sweep. Remove the lab's tags from ECS resources before you delete them: deleted clusters, services and task definitions can stay visible for a while, and the sweep searches for \`project=kiranaloop\`.` }
    ]
  },
  quiz: [
    { id: 'm10-q01', type: 'match', difficulty: 1, lesson: 'm10-l1', stem: 'Match each part of the Module 5 design to where it lives when the catalogue service runs on ECS.', pairs: [
      { left: 'Instance refresh to launch template version 2', right: 'A new task definition revision and a rolling deployment' },
      { left: 'The instance profile kl-app-role', right: 'The task role' },
      { left: 'Instance type t4g.small', right: 'Task cpu and memory with runtimePlatform ARM64' },
      { left: 'The kl-launch-ready hook and its curl /health loop', right: 'The container health check and the health check grace period' },
      { left: 'The group\'s desired capacity', right: 'The service\'s desiredCount' }
    ], explain: 'Most of the old recipe moves into the image (the JDK, the JAR, the start command), and the rest into the task definition and the service. A task definition revision plays the part of a launch template version, and the service plays the Auto Scaling group\'s part for tasks ({{lesson:m10-l1}}).' },
    { id: 'm10-q02', type: 'single', difficulty: 2, lesson: 'm10-l1', stem: 'The catalogue tasks start and pass their health checks, but every call to `s3:GetObject` on the product-images bucket fails with AccessDenied. The task execution role has `s3:GetObject` on that bucket; the task role has no policies. What is the fix?', options: [
      { text: 'Grant `s3:GetObject` on the bucket to the task role, the one whose credentials the SDK in the container uses', correct: true, why: 'Calls made by your code are signed with the task role\'s credentials from the container credentials endpoint. The execution role is used only by ECS and the Fargate agent.' },
      { text: 'Attach `AmazonS3ReadOnlyAccess` to the execution role as well', correct: false, why: 'The execution role already has the permission; its credentials never reach the container, so more of it changes nothing.' },
      { text: 'Add a secret with access keys to the task definition', correct: false, why: 'Long-lived keys are exactly what task roles replace, and they would be visible to anyone who can read the secret.' },
      { text: 'Give the task a public IP so that it can reach S3', correct: false, why: 'AccessDenied is an authorisation answer: the request reached S3 and was refused.' }
    ] },
    { id: 'm10-q03', type: 'multi', difficulty: 2, lesson: 'm10-l1', stem: 'A Fargate task in an isolated subnet (no NAT gateway, no internet route) pulls its image from ECR and logs with `awslogs`. It injects no secrets. Which network paths must exist before it can start? (Choose four.)', options: [
      { text: 'An interface endpoint for ecr.api', correct: true, why: 'Authentication and the image manifest go through the ECR API.' },
      { text: 'An interface endpoint for ecr.dkr, with private DNS', correct: true, why: 'The registry calls of the pull use it, and it needs private DNS so that the registry name resolves to the endpoint.' },
      { text: 'The S3 gateway endpoint on the subnet\'s route table', correct: true, why: 'ECR serves the image layers from S3, so without it the layer downloads time out.' },
      { text: 'An interface endpoint for logs', correct: true, why: 'The awslogs driver must reach CloudWatch Logs, or the container is not started.' },
      { text: 'An interface endpoint for secretsmanager', correct: false, why: 'Only tasks that inject secrets from Secrets Manager need it.' },
      { text: 'A NAT gateway in each private subnet as well', correct: false, why: 'The endpoints replace the NAT gateway for these services; adding one would only add its hourly and per-GB charges.' }
    ] },
    { id: 'm10-q04', type: 'short', difficulty: 1, lesson: 'm10-l1', stem: 'Which network mode do all Fargate tasks use, the one that gives each task its own elastic network interface and private IP address?', accept: ['awsvpc', 're:^awsvpc( network mode| mode)?$'], explain: 'Fargate supports only awsvpc. Each task gets its own network interface with your security groups, which is why the load balancer\'s target group must use target type ip.' },
    { id: 'm10-q05', type: 'single', difficulty: 2, lesson: 'm10-l2', stem: 'With the default circuit breaker threshold, after how many failed tasks does ECS mark a deployment of a 10-task service as `FAILED`?', options: [
      { text: '5', correct: true, why: 'The default is BOUNDED_PERCENT 50: half of 10 is 5, which lies inside the bounds of 3 and 200.' },
      { text: '3', correct: false, why: '3 is the lower bound, used when half the desired count is smaller, as for services of up to 5 tasks.' },
      { text: '10', correct: false, why: 'The default counts half the desired count, not all of it.' },
      { text: '200', correct: false, why: '200 is the upper bound, reached only by services of 400 tasks or more.' }
    ] },
    { id: 'm10-q06', type: 'order', difficulty: 2, lesson: 'm10-l2', stem: 'Put the events of the lab\'s version 3 deployment in order.', items: [
      'deploy.sh registers revision 3: image 1.6.0 with FAIL_HEALTH=true',
      'update-service points kl-catalogue at revision 3, and a new service deployment starts',
      'Revision 3 tasks start and register in kl-catalogue-tg while revision 2 keeps serving',
      'kl-alb reports them unhealthy and ECS replaces them; the circuit breaker counts each failure',
      'The count reaches the threshold of 3, and the deployment fails ("deployment failed" in the service events)',
      'ECS deploys revision 2 again, the last completed deployment, and the service deployment ends ROLLBACK_SUCCESSFUL'
    ], explain: 'With minimum healthy 100% the revision 2 tasks are never stopped for the failing ones, so kl-alb always has healthy targets. Stage 2 of the circuit breaker counts tasks replaced after failed health checks, and rollback needs an earlier COMPLETED deployment, here version 2 ({{lesson:m10-l2}}).' },
    { id: 'm10-q07', type: 'multi', difficulty: 2, lesson: 'm10-l2', stem: 'Which statements about Fargate Spot are true? (Choose two.)', options: [
      { text: 'AWS gives a two-minute warning: a task state change event with stopCode SpotInterruption, and SIGTERM to the container', correct: true, why: 'Your code must finish in-flight work and exit within stopTimeout, at most 120 seconds.' },
      { text: 'When Spot capacity runs out, ECS does not move the tasks to FARGATE on its own', correct: true, why: 'The service keeps retrying Spot; a base on FARGATE is what guarantees a floor.' },
      { text: 'Spot tasks cost a fixed 70% less than Fargate', correct: false, why: 'The discount is up to 70% and changes with spare capacity.' },
      { text: 'A base on FARGATE_SPOT guarantees that those tasks keep running', correct: false, why: 'Nothing on Spot is guaranteed; put the base on FARGATE and the extra tasks on Spot.' }
    ] },
    { id: 'm10-q08', type: 'single', difficulty: 3, lesson: 'm10-l2', stem: 'Version 4 starts, passes `/health`, but answers HTTP 500 on `/api/products` for every store. The service has the circuit breaker with rollback on and nothing else. What makes ECS roll version 4 back automatically?', options: [
      { text: 'Deployment alarms: a CloudWatch alarm on kl-alb\'s target 5xx count, attached to the service\'s deployment configuration with rollback', correct: true, why: 'The circuit breaker only sees tasks that fail to start or fail health checks. An alarm on what customers feel fails the deployment and rolls it back.' },
      { text: 'Nothing more: the circuit breaker already rolls it back', correct: false, why: 'Every task is RUNNING and healthy by its checks, so the failure count stays at zero.' },
      { text: 'A lower circuit breaker threshold, such as COUNT 1', correct: false, why: 'A lower threshold still needs failed tasks to count, and there are none.' },
      { text: 'A HEALTHCHECK instruction in the Dockerfile that calls /api/products', correct: false, why: 'ECS ignores health checks built into the image; only the task definition\'s healthCheck counts, and a deep check there would fail every task when a dependency is slow.' }
    ] },
    { id: 'm10-q09', type: 'single', difficulty: 2, lesson: 'm10-l3', stem: 'After a week of quick builds, a lifecycle rule "keep the five newest tagged images" expired `kl-catalogue:1.4.0`, which the service still runs. Fargate then retires one of the tasks for maintenance. What happens to its replacement?', options: [
      { text: 'It stops with CannotPullContainerError … not found, because the image the revision names no longer exists', correct: true, why: 'Every Fargate task pulls its image when it starts; a running task keeps working only until it is replaced.' },
      { text: 'It starts from the copy that Fargate cached on the host', correct: false, why: 'Fargate does not cache images: each task runs on its own single-use host and pulls the whole image.' },
      { text: 'ECS moves the service to the newest image in the repository', correct: false, why: 'ECS runs the image the task definition names; it never chooses another one by itself.' },
      { text: 'The push of a new image fails with ImageTagAlreadyExistsException', correct: false, why: 'That error is about pushing an existing tag to an immutable repository, not about pulls.' }
    ] },
    { id: 'm10-q10', type: 'match', difficulty: 2, lesson: 'm10-l3', stem: 'Match each ECR feature to what it does.', pairs: [
      { left: 'Immutable tags', right: 'A push of an existing tag fails, so 1.6.0 always means one digest' },
      { left: 'Lifecycle policy', right: 'Expires or archives images by count or by age, lowest rule priority first' },
      { left: 'Basic scanning', right: 'Checks operating system packages, on push or on request, once per image every 24 hours' },
      { left: 'Enhanced scanning', right: 'Amazon Inspector checks OS and programming-language packages and rescans as new CVEs appear' },
      { left: 'Pull through cache', right: 'Copies images from an upstream registry into your registry on first pull' }
    ], explain: 'Together they give trustworthy tags, bounded storage cost, vulnerability findings and base images that keep working when Docker Hub limits pulls ({{lesson:m10-l3}}).' },
    { id: 'm10-q11', type: 'short', difficulty: 2, lesson: 'm10-l3', stem: 'You build the catalogue image on an x86 laptop for arm64 Fargate tasks. Which option of `docker buildx build`, with its value, selects the target platform?', accept: ['--platform linux/arm64', '--platform=linux/arm64', 're:^--platform(=|\\s+)linux/arm64(/v8)?$', 'linux/arm64'], explain: 'docker buildx build --platform linux/arm64 builds the arm64 variant. A Dockerfile without RUN steps needs no emulation for it; with RUN steps, BuildKit uses QEMU or a native arm64 builder. Without the option the image is x86, and an ARM64 task fails with exec format error.' },
    { id: 'm10-q12', type: 'single', difficulty: 2, lesson: 'm10-l4', stem: 'KiranaLoop compares an EKS cluster with ECS on Fargate for the same two catalogue tasks. Before any node or task runs, what does the control plane cost each month?', options: [
      { text: 'EKS about {{cost:eks.cluster.hour * 730}} per cluster in standard support; ECS nothing', correct: true, why: 'EKS bills {{price:eks.cluster.hour}} for as long as a cluster exists; ECS has no charge of its own.' },
      { text: 'Both nothing: you pay only for the tasks or nodes', correct: false, why: 'That is true for ECS only.' },
      { text: 'EKS about {{cost:eks.cluster.extended.hour * 730}}; ECS {{cost:eks.cluster.hour * 730}}', correct: false, why: 'The higher rate is EKS extended support, and ECS has no cluster fee.' },
      { text: 'Both {{cost:eks.cluster.hour * 730}}', correct: false, why: 'ECS clusters are free; only EKS charges per cluster-hour.' }
    ] },
    { id: 'm10-q13', type: 'multi', difficulty: 2, lesson: 'm10-l4', stem: 'Which are good reasons to choose EKS over ECS on Fargate? (Choose two.)', options: [
      { text: 'The team already runs Kubernetes and relies on Helm charts and operators', correct: true, why: 'Existing skills and Kubernetes-native tools are the main reasons EKS pays for its extra work.' },
      { text: 'The same manifests must also run on another cloud or on premises', correct: true, why: 'Portability across conformant Kubernetes clusters is what ECS cannot offer.' },
      { text: 'A team of five wants the least to operate and no cluster fee', correct: false, why: 'That describes ECS on Fargate: nothing to upgrade but the images, and no fee.' },
      { text: 'The services need IAM roles per workload', correct: false, why: 'Both give per-workload roles: task roles on ECS, Pod Identity on EKS.' }
    ] },
    { id: 'm10-q14', type: 'short', difficulty: 2, lesson: 'm10-l4', stem: 'Which EKS feature gives pods an IAM role through an association between the role and a Kubernetes service account, without an OIDC provider per cluster?', accept: ['EKS Pod Identity', 'Pod Identity', 're:^(amazon )?(eks )?pod identity( association)?$'], explain: 'With EKS Pod Identity you create an association for a namespace and service account; the role trusts pods.eks.amazonaws.com, and the Pod Identity Agent hands short-lived credentials to the pods. IRSA, the older method, needs an OIDC provider per cluster.' }
  ]
});
