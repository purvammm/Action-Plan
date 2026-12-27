/* Lesson 10.2: Fargate, capacity providers and deployments (Fargate versus EC2 capacity versus ECS Managed
   Instances, task sizes and prices on arm64 and x86, Fargate Spot with base and weight, rolling deployments with
   the deployment circuit breaker and rollback, built-in blue/green, linear and canary deployments, service auto
   scaling, logs to CloudWatch, and ECS Express Mode at awareness level). The first worked example runs a full
   rolling deployment and an automatic rollback in AWS Emulator; the second computes billable quantities in Python. */
COURSE.addLessons('m10', [{
  id: 'm10-l2',
  num: '10.2',
  title: 'Fargate, capacity providers and deployments',
  minutes: 60,
  label: 'Core',
  prereqs: ['m10-l1', 'm05-l4', 'm05-l5', 'm08-l6'],
  exam: ['3.2', '4.2', '2.2', '2.1'],
  simple: `Fargate runs each task on machines that AWS manages, and you pay per second for the CPU and memory the task asks for. Capacity providers decide where tasks go: Fargate, cheaper Fargate Spot that can be taken back at two minutes' notice, your own EC2 instances, or EC2 instances that AWS runs for you. A deployment replaces old tasks with new ones a few at a time, and the circuit breaker stops a bad version and brings back the last good one.`,
  analogy: {
    text: `KiranaLoop can get delivery capacity three ways. It can book drivers with vans from an agency by the minute, naming only the van size; the agency looks after fuel, servicing and spares (Fargate). It can take the agency's standby drivers at a deep discount, knowing any of them may be called away with two minutes' notice (Fargate Spot). Or it can run vans of its own, cheaper per trip when they are full but serviced by its own mechanics (EC2 capacity), or lease vans that the agency services for a fee (ECS Managed Instances). The shift supervisor who cancels the new roster when three new drivers fail to turn up, and calls back yesterday's drivers, is the deployment circuit breaker.`,
    limit: `An agency driver who sits idle is not billed, but a Fargate task is billed for every second it runs, busy or idle, which is why steady traffic and right-sizing matter so much.`
  },
  how: [
    `### Three places a task can run
Every task needs a machine somewhere. ECS gives you three kinds:`,
    { type: 'table', caption: 'Where ECS tasks run', head: ['', 'AWS Fargate', 'EC2 capacity (your Auto Scaling group)', 'ECS Managed Instances'], rows: [
      ['Who runs the machines', 'AWS; you never see them', 'You: ECS-optimised AMI, ECS agent, patching, scaling', 'AWS, inside your account: Bottlerocket, patched, replaced after at most 14 days'],
      ['Isolation', 'Each task in its own environment: own kernel, CPU, memory, network interface', 'Tasks share the instance and its kernel', 'Several tasks per instance, sharing it'],
      ['What you choose', 'CPU and memory from fixed pairs, x86 or arm64', 'Any instance type, GPUs, daemons', 'Instance attributes or types, GPUs, privileged Linux capabilities'],
      ['How you pay', 'Per vCPU-hour and GB-hour, per second', 'The instances (On-Demand, Savings Plans, Spot), whether full or not', 'The instance price plus a fee per instance-hour, for example {{price:ecs.mi.m8g.large.hour}} for an m8g.large on top of {{price:ec2.m8g.large.hour}}'],
      ['Fits', 'The default: no servers to run, small and medium services', 'Large steady fleets packed tightly, special hardware, teams that already run AMIs', 'Workloads that need EC2 features without running a fleet']
    ] },
    `KiranaLoop starts on Fargate. Nothing about the task definition locks you in: a task definition can list \`FARGATE\` and \`MANAGED_INSTANCES\` ({{term:ECS Managed Instances}}) in \`requiresCompatibilities\`, and moving later is a capacity change and a deployment.

### Sizing and paying for a Fargate task
{{term:AWS Fargate}} bills the CPU and memory a task **asks for**, not what it uses, per second from the start of the image pull until the task stops, with a one-minute minimum. You choose from fixed pairs; anything else is rejected when you register the task definition:`,
    { type: 'table', caption: 'Valid Fargate task sizes (Linux)', head: ['CPU (units)', 'vCPU', 'Memory'], rows: [
      ['256', '0.25', '512 MiB, 1 GB or 2 GB'],
      ['512', '0.5', '1 to 4 GB, in 1 GB steps'],
      ['1024', '1', '2 to 8 GB, in 1 GB steps'],
      ['2048', '2', '4 to 16 GB, in 1 GB steps'],
      ['4096', '4', '8 to 30 GB, in 1 GB steps'],
      ['8192', '8', '16 to 60 GB, in 4 GB steps'],
      ['16384', '16', '32 to 120 GB, in 8 GB steps'],
      ['32768', '32', '60, 120 or 244 GB']
    ] },
    `Every task also gets 20 GB of ephemeral storage free; more, up to 200 GB, costs {{price:fargate.storage.gb.hour}}.

On arm64 (Graviton) the same size costs less: {{price:fargate.vcpu.hour.arm}} and {{price:fargate.gb.hour.arm}}, against {{price:fargate.vcpu.hour.x86}} and {{price:fargate.gb.hour.x86}} on x86. Java runs unchanged on arm64, as on the t4g instances of {{lesson:m05-l5}}, but the image must contain arm64 binaries: a single-architecture x86 image fails on an \`ARM64\` task with \`exec format error\` ({{lesson:m10-l3}} builds a multi-architecture image).

The catalogue task, 0.5 vCPU and 1 GB on arm64, costs {{cost:730 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} a month. The Module 5 \`t4g.small\` costs {{cost:730 * ec2.t4g.small.hour}} plus {{cost:8 * ebs.gp3.gbmonth}} for its 8 GiB gp3 volume, for two burstable vCPUs whose baseline is 20% each, so 0.4 vCPU sustained. The task keeps its half vCPU at all times, with no credits to run out and no instance to patch; the instance is cheaper if you keep it busy and look after it yourself. Compute Savings Plans cover Fargate too.

### Capacity providers: base, weight and Fargate Spot
A **{{term:capacity provider}}** is a pool that tasks can be placed in: \`FARGATE\`, \`FARGATE_SPOT\`, an Auto Scaling group of your instances, or Managed Instances. A **capacity provider strategy** on a cluster, service or task splits tasks between providers. **Base** is a number of tasks that always goes to one provider first; the remaining tasks are shared in proportion to each provider's **weight**. With base 2 and weight 1 on \`FARGATE\` and weight 3 on \`FARGATE_SPOT\`, ten tasks become two base tasks plus a 1:3 split of the other eight: four on Fargate and six on Spot. A strategy mixes Fargate providers or Auto Scaling group providers, never both.

**{{term:Fargate Spot}}** runs tasks on spare capacity at up to 70% off the Fargate price, and AWS can take a task back with a two-minute warning: an EventBridge task state change with \`stopCode: SpotInterruption\`, and \`SIGTERM\` to the container. Your Java code must finish in-flight requests and exit within the container's \`stopTimeout\` (30 seconds by default, 120 at most). When Spot capacity runs short, ECS does not fall back to Fargate on its own; the service keeps retrying Spot. So the base stays on \`FARGATE\`, Spot takes the extra tasks, and jobs that can restart without harm, such as the nightly price import, can run on Spot alone.

### Rolling deployments and the circuit breaker
Registering revision 2 changes nothing until the service uses it. \`update-service --task-definition kl-catalogue:2\` starts a **deployment**, and in a **rolling update** two settings decide its pace. \`minimumHealthyPercent\` (default 100) is the floor of healthy tasks during the deployment, rounded up; \`maximumPercent\` (default 200) is the ceiling of running tasks, rounded down. With four tasks and the defaults, ECS may start four new tasks, waits until they are healthy, then stops the four old ones. A task counts as healthy once it is \`RUNNING\`, has passed its container health check if it has one, and is healthy in the target group if the service has a load balancer.

The **{{term:deployment circuit breaker}}** stops a deployment that cannot succeed. It counts failures in two stages: tasks that never reach \`RUNNING\` (a missing image, a missing secret permission, a crash on start), and then tasks replaced because their load balancer, Cloud Map or container health checks failed. By default only consecutive failures count, and the threshold is half the desired count, at least 3 and at most 200: three for a two-task or four-task service. At the threshold the deployment becomes \`FAILED\`; with \`rollback\` on, ECS starts a new deployment of the last deployment that \`COMPLETED\`, and EventBridge receives a \`SERVICE_DEPLOYMENT_FAILED\` event you can alert on. A deployment can also watch CloudWatch alarms, for example the 5xx rate on \`kl-alb\`, and roll back when one fires, which catches versions that start fine but serve errors.

One more safety net: at the start of a deployment, ECS resolves the image tag to its digest, the content hash of the image, and starts every task of that deployment from the digest. Even if someone pushes a different image under the same tag midway, all tasks run identical bits.`,
    { type: 'diagram', kind: 'sequence', id: 'm10-l2-d1', title: 'Revision 3 fails and the circuit breaker rolls back to revision 2', desc: 'Four participants: you, the ECS service scheduler, tasks of revision 3 and tasks of revision 2. You call update-service with revision 3. The scheduler starts revision 3 tasks; they fail to start with CannotPullContainerError because the image tag was never pushed. The scheduler retries, and after the third consecutive failure, the circuit breaker threshold for this service, it marks the deployment FAILED and sends SERVICE_DEPLOYMENT_FAILED to EventBridge. Because rollback is on, it starts a new deployment of revision 2, the last completed one. The revision 2 tasks keep serving traffic the whole time, so customers see no outage; the rollback deployment completes and the service reaches a steady state on revision 2.',
      actors: ['You', 'ECS service scheduler', 'Tasks of revision 3', 'Tasks of revision 2'],
      steps: [
        { from: 0, to: 1, label: 'update-service --task-definition kl-catalogue:3' },
        { from: 1, to: 2, label: 'start tasks' },
        { from: 2, to: 1, label: 'CannotPullContainerError: tag 1.7.0 not found', style: 'dashed' },
        { note: 'Failure count reaches the threshold (3)', at: 1 },
        { from: 1, to: 0, label: 'deployment FAILED; SERVICE_DEPLOYMENT_FAILED event', style: 'dashed' },
        { from: 1, to: 3, label: 'rollback: new deployment of revision 2' },
        { note: 'Revision 2 tasks served traffic throughout', at: 3 },
        { from: 3, to: 1, label: 'healthy; deployment COMPLETED', style: 'dashed' }
      ] },
    `### Blue/green, linear and canary, built in
Since July 2025 ECS can deploy services behind an ALB, an NLB or Service Connect with a built-in **blue/green** strategy, no CodeDeploy needed: the new revision (green) starts beside the old one (blue), can receive test traffic on a separate listener, and takes production traffic all at once; the blue tasks stay for a **bake time** so a rollback is instant. **Linear** and **canary** strategies (October 2025) shift traffic in equal steps or in a small first slice. **Lifecycle hooks** run a Lambda function or pause the deployment at stages such as after the test traffic shift, for automated tests or a manual approval. The price is capacity: for a while both revisions run in full.

### Scaling the service
Service auto scaling uses Application Auto Scaling to change the desired count, the same idea as the Auto Scaling group of {{lesson:m05-l4}} applied to tasks. A target tracking policy keeps a metric near a target: \`ECSServiceAverageCPUUtilization\` at 60%, or \`ALBRequestCountPerTarget\` for request-driven services. Scheduled actions raise the minimum before a festival sale, and predictive scaling learns daily patterns. Scale-in pauses while a deployment runs. On EC2 capacity, the capacity provider's managed scaling then grows the Auto Scaling group to fit the tasks; on Fargate there is nothing else to scale.

### Logs
The \`awslogs\` log driver sends each container's standard output and error to CloudWatch Logs, one stream per task named \`prefix/container/task-id\`. The log group must exist, or the option \`awslogs-create-group\` needs \`logs:CreateLogGroup\` on the execution role. Since 25 June 2025 the default delivery mode is \`non-blocking\`: if CloudWatch cannot keep up, lines wait in a 10 MB buffer and the overflow is lost, rather than freezing your application. Set a retention period, or the logs are kept and billed forever ({{price:cloudwatch.logs.ingest.gb}} to ingest, {{price:cloudwatch.logs.storage.gbmonth}} to store).`,
    { type: 'callout', kind: 'note', title: 'ECS Express Mode, for awareness', md: `Generally available since November 2025, Express Mode creates a whole web service from three inputs: a container image, a task execution role and an infrastructure role. One call (\`aws ecs create-express-gateway-service\`) sets up a Fargate service, an HTTPS Application Load Balancer that up to 25 Express Mode services can share, auto scaling, logging and an AWS-provided URL; arm64 is supported since September 2026. Express Mode itself costs nothing extra: you pay for the resources it creates, which all stay visible and editable in your account. It suits prototypes and simple HTTP APIs. This course builds each part by hand so that you can read, debug and defend every setting, and because KiranaLoop already has \`kl-alb\`.` }
  ],
  examples: [
    {
      title: 'Spread tasks over Fargate and Fargate Spot, roll out revision 2, and watch revision 3 roll back',
      intro: `This runs against AWS Emulator. The hidden setup step rebuilt the network and roles from {{lesson:m10-l1}}, created \`kl-cluster\` with both Fargate capacity providers, and pushed images \`1.5.0\` and \`1.6.0\`; \`1.7.0\` was never pushed. Predict two things: how the four tasks split between \`FARGATE\` and \`FARGATE_SPOT\`, and what the service looks like a few minutes after revision 3 is deployed.`,
      tabs: [
        { label: 'kl-catalogue-td.json', lang: 'json', file: 'kl-catalogue-td.json', code: `{
  "family": "kl-catalogue",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "awsvpc",
  "cpu": "512",
  "memory": "1024",
  "runtimePlatform": { "cpuArchitecture": "ARM64", "operatingSystemFamily": "LINUX" },
  "executionRoleArn": "arn:aws:iam::ACCOUNT_ID:role/kl-ecs-execution-role",
  "taskRoleArn": "arn:aws:iam::ACCOUNT_ID:role/kl-catalogue-task-role",
  "containerDefinitions": [
    {
      "name": "catalogue",
      "image": "ACCOUNT_ID.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue:1.5.0",
      "essential": true,
      "stopTimeout": 30,
      "portMappings": [{ "name": "http", "containerPort": 8080, "protocol": "tcp" }],
      "environment": [
        { "name": "PORT", "value": "8080" },
        { "name": "APP_VERSION", "value": "1.5.0" }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/kl-catalogue",
          "awslogs-region": "ap-south-1",
          "awslogs-stream-prefix": "catalogue"
        }
      }
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REPO=$ACCOUNT.dkr.ecr.ap-south-1.amazonaws.com/kl-catalogue
SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-private-1a,kl-private-1b \\
  --query 'Subnets[].SubnetId' --output text | tr '\\t' ',')
APP_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-app-sg \\
  --query 'SecurityGroups[0].GroupId' --output text)
aws ecr describe-images --repository-name kl-catalogue \\
  --query 'sort_by(imageDetails, &imagePushedAt)[].imageTags[0]' --output text

# 1. Three revisions that differ only in the image tag and version label (1.7.0 was never pushed)
sed "s/ACCOUNT_ID/$ACCOUNT/g" kl-catalogue-td.json > td.json
for v in 1.5.0 1.6.0 1.7.0; do
  jq --arg img "$REPO:$v" --arg v "$v" \\
    '.containerDefinitions[0].image = $img | (.containerDefinitions[0].environment[] | select(.name == "APP_VERSION")).value = $v' \\
    td.json > "td-$v.json"
  aws ecs register-task-definition --cli-input-json "file://td-$v.json" \\
    --query 'taskDefinition.[family,revision,containerDefinitions[0].image]' --output text
done

# 2. Four tasks: two always on FARGATE (base), the rest split 1:1 with FARGATE_SPOT; circuit breaker on
aws ecs create-service --cluster kl-cluster --service-name kl-catalogue --task-definition kl-catalogue:1 \\
  --desired-count 4 \\
  --capacity-provider-strategy capacityProvider=FARGATE,base=2,weight=1 capacityProvider=FARGATE_SPOT,weight=1 \\
  --deployment-configuration "deploymentCircuitBreaker={enable=true,rollback=true},minimumHealthyPercent=100,maximumPercent=200" \\
  --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$APP_SG]}" \\
  --query 'service.deploymentConfiguration.deploymentCircuitBreaker' --output json
aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue
aws ecs describe-tasks --cluster kl-cluster \\
  --tasks $(aws ecs list-tasks --cluster kl-cluster --service-name kl-catalogue --query taskArns --output text) \\
  --query 'tasks[].capacityProviderName' --output text | tr '\\t' '\\n' | sort | uniq -c

# 3. Revision 2: a rolling update (up to 8 tasks for a moment, never fewer than 4 healthy)
aws ecs update-service --cluster kl-cluster --service kl-catalogue --task-definition kl-catalogue:2 \\
  --query 'service.deployments[].[status,taskDefinition]' --output text
aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue
aws ecs describe-services --cluster kl-cluster --services kl-catalogue \\
  --query 'services[0].[taskDefinition,runningCount]' --output text

# 4. Revision 3 points at an image tag that does not exist
aws ecs update-service --cluster kl-cluster --service kl-catalogue --task-definition kl-catalogue:3 \\
  --query 'service.deployments[0].[status,taskDefinition,rolloutState]' --output text
for i in $(seq 1 60); do   # wait until the circuit breaker has finished its work
  STATE=$(aws ecs list-service-deployments --cluster kl-cluster --service kl-catalogue \\
    --query 'serviceDeployments[0].status' --output text)
  case "$STATE" in ROLLBACK_SUCCESSFUL|ROLLBACK_FAILED) break ;; esac
  sleep 5
done
aws ecs describe-tasks --cluster kl-cluster \\
  --tasks $(aws ecs list-tasks --cluster kl-cluster --desired-status STOPPED --query taskArns --output text) \\
  --query "tasks[?ends_with(taskDefinitionArn, ':3')] | [0].[taskDefinitionArn,stoppedReason]" --output text
aws ecs describe-service-deployments --service-deployment-arns $(aws ecs list-service-deployments \\
    --cluster kl-cluster --service kl-catalogue --query 'serviceDeployments[0].serviceDeploymentArn' --output text) \\
  --query 'serviceDeployments[0].{status:status,reason:statusReason,circuitBreaker:deploymentCircuitBreaker}' --output json
aws ecs describe-services --cluster kl-cluster --services kl-catalogue \\
  --query "services[0].events[?contains(message, 'deployment')].message" --output text | tr '\\t' '\\n'
aws ecs describe-services --cluster kl-cluster --services kl-catalogue \\
  --query 'services[0].[taskDefinition,runningCount,deployments[0].rolloutState]' --output text

# 5. Service auto scaling: 2 to 6 tasks, keeping average CPU near 60%
aws application-autoscaling register-scalable-target --service-namespace ecs \\
  --resource-id service/kl-cluster/kl-catalogue --scalable-dimension ecs:service:DesiredCount \\
  --min-capacity 2 --max-capacity 6 --query ScalableTargetARN --output text > /dev/null
aws application-autoscaling put-scaling-policy --service-namespace ecs --policy-name kl-catalogue-cpu-60 \\
  --resource-id service/kl-cluster/kl-catalogue --scalable-dimension ecs:service:DesiredCount \\
  --policy-type TargetTrackingScaling \\
  --target-tracking-scaling-policy-configuration '{"TargetValue": 60, "PredefinedMetricSpecification": {"PredefinedMetricType": "ECSServiceAverageCPUUtilization"}, "ScaleOutCooldown": 60, "ScaleInCooldown": 300}' \\
  --query 'length(Alarms)' --output text
aws cloudwatch describe-alarms --alarm-name-prefix TargetTracking-service/kl-cluster/kl-catalogue \\
  --query 'MetricAlarms[].[MetricName,ComparisonOperator,Threshold]' --output text`, run: { id: 'm10-l2-rollout', env: 'emulator', transcript: true, timeout: 900, normalize: [['service-deployment/kl-cluster/kl-catalogue/[A-Za-z0-9]+', 'service-deployment/kl-cluster/kl-catalogue/<id>']], setup: `PY="$PYTHON_BIN"; [ -n "$PY" ] || PY=python3
tag() { echo "ResourceType=$1,Tags=[{Key=Name,Value=$2},{Key=project,Value=kiranaloop},{Key=lab,Value=m10},{Key=owner,Value=purvam}]"; }
VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "$(tag vpc kl-vpc)" --query Vpc.VpcId --output text)
aws ec2 modify-vpc-attribute --vpc-id "$VPC" --enable-dns-hostnames '{"Value":true}'
sub() { aws ec2 create-subnet --vpc-id "$VPC" --cidr-block "$1" --availability-zone "$2" --tag-specifications "$(tag subnet "$3")" --query Subnet.SubnetId --output text; }
APP1=$(sub 10.20.10.0/24 ap-south-1a kl-private-1a); APP2=$(sub 10.20.11.0/24 ap-south-1b kl-private-1b)
PRIVRT=$(aws ec2 create-route-table --vpc-id "$VPC" --tag-specifications "$(tag route-table kl-rtb-private)" --query RouteTable.RouteTableId --output text)
for s in "$APP1" "$APP2"; do aws ec2 associate-route-table --route-table-id "$PRIVRT" --subnet-id "$s" > /dev/null; done
APP_SG=$(aws ec2 create-security-group --group-name kl-app-sg --description "kl-catalogue tasks" --vpc-id "$VPC" --query GroupId --output text)
VPCE_SG=$(aws ec2 create-security-group --group-name kl-vpce-sg --description "Interface endpoints: HTTPS from kl-app-sg" --vpc-id "$VPC" --query GroupId --output text)
aws ec2 authorize-security-group-ingress --group-id "$VPCE_SG" --protocol tcp --port 443 --source-group "$APP_SG" > /dev/null
aws ec2 create-vpc-endpoint --vpc-id "$VPC" --vpc-endpoint-type Gateway --service-name com.amazonaws.ap-south-1.s3 --route-table-ids "$PRIVRT" > /dev/null
for s in ecr.api ecr.dkr logs; do
  aws ec2 create-vpc-endpoint --vpc-id "$VPC" --vpc-endpoint-type Interface --service-name "com.amazonaws.ap-south-1.$s" --subnet-ids "$APP1" "$APP2" --security-group-ids "$VPCE_SG" --private-dns-enabled > /dev/null
done
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
TRUST='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ecs-tasks.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws iam create-role --role-name kl-ecs-execution-role --assume-role-policy-document "$TRUST" > /dev/null
aws iam attach-role-policy --role-name kl-ecs-execution-role --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy
aws iam create-role --role-name kl-catalogue-task-role --assume-role-policy-document "$TRUST" > /dev/null
aws logs create-log-group --log-group-name /ecs/kl-catalogue
aws logs put-retention-policy --log-group-name /ecs/kl-catalogue --retention-in-days 14
aws ecs create-cluster --cluster-name kl-cluster --capacity-providers FARGATE FARGATE_SPOT --default-capacity-provider-strategy capacityProvider=FARGATE,weight=1 > /dev/null
aws ecr create-repository --repository-name kl-catalogue --image-tag-mutability IMMUTABLE > /dev/null
cat > push_image.py <<'PYEOF'
"""Push tiny OCI images to ECR through the registry API (the calls docker push makes); the sandbox has no Docker."""
import gzip, hashlib, io, json, sys, tarfile
import boto3

ecr = boto3.client("ecr")
repo = sys.argv[1]

def blob(data):
    digest = "sha256:" + hashlib.sha256(data).hexdigest()
    found = ecr.batch_check_layer_availability(repositoryName=repo, layerDigests=[digest]).get("layers", [])
    if found and found[0].get("layerAvailability") == "AVAILABLE":
        return digest
    upload = ecr.initiate_layer_upload(repositoryName=repo)["uploadId"]
    ecr.upload_layer_part(repositoryName=repo, uploadId=upload, partFirstByte=0, partLastByte=len(data) - 1, layerPartBlob=data)
    ecr.complete_layer_upload(repositoryName=repo, uploadId=upload, layerDigests=[digest])
    return digest

for version in sys.argv[2:]:
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w") as tar:
        body = ("kl-catalogue " + version).encode()
        info = tarfile.TarInfo("opt/kl/VERSION")
        info.size, info.mtime = len(body), 0
        tar.addfile(info, io.BytesIO(body))
    layer = gzip.compress(raw.getvalue(), mtime=0)
    config = json.dumps({"architecture": "arm64", "os": "linux",
        "config": {"Env": ["APP_VERSION=" + version], "ExposedPorts": {"8080/tcp": {}},
                   "Entrypoint": ["java", "-XX:MaxRAMPercentage=75", "-jar", "/opt/kl/kl-catalogue.jar"]},
        "rootfs": {"type": "layers", "diff_ids": ["sha256:" + hashlib.sha256(raw.getvalue()).hexdigest()]}}).encode()
    manifest = {"schemaVersion": 2, "mediaType": "application/vnd.oci.image.manifest.v1+json",
        "config": {"mediaType": "application/vnd.oci.image.config.v1+json", "digest": blob(config), "size": len(config)},
        "layers": [{"mediaType": "application/vnd.oci.image.layer.v1.tar+gzip", "digest": blob(layer), "size": len(layer)}]}
    ecr.put_image(repositoryName=repo, imageTag=version, imageManifest=json.dumps(manifest))
PYEOF
"$PY" push_image.py kl-catalogue 1.5.0 1.6.0` } }
      ],
      after: `What to notice:

- **The split**: with base 2 on \`FARGATE\` and weights 1:1, four tasks became three on \`FARGATE\` and one on \`FARGATE_SPOT\` (the base two, then one each). In the circuit breaker settings you can also read the newer defaults: \`resetOnHealthyTask\` true and a \`BOUNDED_PERCENT\` threshold of 50.
- **Revision 2** replaced all four tasks with no gap: \`maximumPercent\` 200 let ECS start four new tasks before stopping the old ones.
- **Revision 3 never ran.** Its tasks stopped with \`CannotPullContainerError … not found\`, the deployment failed after the failure count passed the threshold of 3, and ECS deployed revision 2 again: the service deployment reads \`ROLLBACK_SUCCESSFUL\` with the reason, and the service is back on \`kl-catalogue:2\` with four tasks. Throughout, the revision 2 tasks kept running, so customers would have seen no outage.
- **The service events** tell the same story in plain text (newest first). They are where the lab's "rolled back automatically" evidence comes from.
- **Target tracking** created two CloudWatch alarms for you: one above 60% that adds tasks, and one at 90% of the target that removes them slowly. Do not edit them; change the policy instead.
- AWS Emulator runs no application code, so a version that starts but fails its health check (the catalogue service's \`FAIL_HEALTH=true\`) cannot fail here. In AWS, stage 2 of the circuit breaker catches it once the ALB or container health checks have failed often enough; that is the failure to rehearse in your own account.`
    },
    {
      title: 'What the catalogue service bills in a month',
      intro: `Prices change, so this Python program computes the quantities AWS bills (vCPU-hours, GB-hours, instance-hours) for five ways to run the catalogue service, and checks task sizes against the Fargate table. The table after the run turns the quantities into ap-south-1 money. It runs locally; no AWS calls.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `"""Billable quantities for the KiranaLoop catalogue service on Fargate, Fargate Spot, EC2 and ECS Managed Instances."""
HOURS = 730  # hours in an average month, as AWS pricing pages use

# Valid Fargate (Linux) task sizes: vCPU -> allowed memory in GB
VALID = {0.25: [0.5, 1, 2], 0.5: [1, 2, 3, 4], 1: list(range(2, 9)), 2: list(range(4, 17)),
         4: list(range(8, 31)), 8: list(range(16, 61, 4)), 16: list(range(32, 121, 8)), 32: [60, 120, 244]}


def valid(vcpu, gb):
    return gb in VALID.get(vcpu, [])


def fargate(tasks, vcpu, gb, hours=HOURS):
    """vCPU-hours and GB-hours billed for tasks that run for the given hours."""
    return tasks * vcpu * hours, tasks * gb * hours


def split(desired, base, weights):
    """Tasks per capacity provider: base on the first provider, the rest in proportion to weight."""
    names = list(weights)
    placed = {n: 0 for n in names}
    placed[names[0]] = min(base, desired)
    rest = desired - placed[names[0]]
    total = sum(weights.values())
    shares = {n: rest * w / total for n, w in weights.items()}
    for n in names:
        placed[n] += int(shares[n])
    leftover = rest - sum(int(s) for s in shares.values())
    for n in sorted(names, key=lambda n: shares[n] - int(shares[n]), reverse=True)[:leftover]:
        placed[n] += 1
    return placed


print("Task sizes:")
for vcpu, gb in [(0.5, 1), (0.5, 8), (0.25, 4), (2, 16), (32, 244)]:
    print(f"  {vcpu:>5} vCPU {gb:>4} GB  {'valid' if valid(vcpu, gb) else 'rejected by register-task-definition'}")

vh, gh = fargate(2, 0.5, 1)
print(f"1) Two tasks of 0.5 vCPU and 1 GB all month: {vh:.0f} vCPU-hours and {gh:.0f} GB-hours (arm64 or x86)")
print(f"2) Module 5 fleet: two t4g.small = {2 * HOURS} instance-hours, plus 2 x 8 GiB gp3 = 16 GB-months")
print(f"3) ECS Managed Instances: one m8g.large (2 vCPU, 8 GiB, room for about four such tasks) = {HOURS} instance-hours")
vh, gh = fargate(4, 0.5, 1, hours=10)
print(f"4) Festival day, four extra tasks for 10 hours: {vh:.0f} vCPU-hours and {gh:.0f} GB-hours")
print("5) Base 2 on FARGATE, weights 1 (FARGATE) and 3 (FARGATE_SPOT):")
for desired in (2, 6, 10, 14):
    print(f"   desired {desired:>2}: {split(desired, 2, {'FARGATE': 1, 'FARGATE_SPOT': 3})}")`, run: { id: 'm10-l2-billing', env: 'python' } }
      ],
      after: `Turning the quantities into ap-south-1 money for one month:

| Option | Monthly cost | What you get and give up |
| --- | --- | --- |
| Two Fargate tasks on arm64 (0.5 vCPU, 1 GB) | {{cost:730 * 2 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} | No servers; half a vCPU each, all the time |
| The same two tasks on x86 | {{cost:730 * 2 * (0.5 * fargate.vcpu.hour.x86 + fargate.gb.hour.x86)}} | Only if a dependency has no arm64 build |
| Two t4g.small with 8 GiB gp3 each (Module 5) | {{cost:730 * 2 * ec2.t4g.small.hour + 16 * ebs.gp3.gbmonth}} | Cheapest, but you patch the AMI, and the burst credits can run out |
| One m8g.large on ECS Managed Instances | {{cost:730 * (ec2.m8g.large.hour + ecs.mi.m8g.large.hour)}} | Room for about four tasks on one instance in one AZ; pays off with more tasks or EC2 features |
| Festival day: four extra arm64 tasks for 10 hours | {{cost:10 * 4 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} | Pay for the peak only while it lasts |

Fargate Spot has no fixed rate: the discount of up to 70% changes with spare capacity, so price the Spot share of row 5 from the Fargate pricing page on the day. None of these rows includes the ALB ({{cost:730 * elb.alb.hour}} a month before capacity units), the VPC endpoints from {{lesson:m10-l1}} or CloudWatch Logs: compare whole designs, not compute alone, as {{lesson:m08-l6}} did for Lambda.`
    }
  ],
  tryIt: [
    { type: 'fill', prompt: `With the default circuit breaker threshold, a service with a desired count of 2 fails a deployment after ___ failed tasks, one with 30 tasks after ___, and one with 1,000 tasks after ___.`, answers: [['3', 'three'], ['15', 'fifteen'], ['200']], explain: `The default threshold is 50% of the desired count, rounded up, but never below 3 or above 200: 3 for two tasks (1 is below the minimum), 15 for thirty, and 200 for a thousand (500 is above the maximum).` },
    { type: 'predict', prompt: `A service runs 10 tasks with the strategy \`FARGATE\` base 2 weight 1, \`FARGATE_SPOT\` weight 3. AWS takes back all Spot capacity in one AZ for an hour, and none is free elsewhere. How many tasks are running during that hour, and where?`, options: [
      { text: 'Four on FARGATE; the six Spot tasks stay stopped while ECS keeps retrying Spot', correct: true, why: 'Base 2 plus a 1:3 split of the other 8 puts 4 on Fargate and 6 on Spot. ECS does not move Spot tasks to Fargate by itself, so the service runs short until Spot capacity returns.' },
      { text: 'Ten on FARGATE, because ECS falls back to On-Demand Fargate', correct: false, why: 'There is no automatic fallback from FARGATE_SPOT to FARGATE. If you need a guaranteed floor, raise the base.' },
      { text: 'Two on FARGATE: only the base survives', correct: false, why: 'Two base tasks plus two weighted tasks run on FARGATE, so four survive.' },
      { text: 'None, because the whole service is interrupted', correct: false, why: 'Interruptions affect only tasks on Spot capacity.' }
    ] },
    { type: 'widget', widget: 'cost-estimator', preset: 'm10-fargate-lab', prompt: `Open the Module 10 lab preset: two arm64 Fargate tasks behind \`kl-alb\` in private subnets, which reach ECR and CloudWatch Logs through three interface endpoints. Which lines dominate the cost of leaving it running for a day, and what does a month cost?`, model: `Per day, the three interface endpoints cost {{cost:24 * 3 * vpc.endpoint.interface.hour}}, the tasks {{cost:24 * 2.5 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} (the preset counts about 2.5 tasks, because each deployment briefly runs four), the ALB {{cost:24 * elb.alb.hour}} before capacity units and its two public IPv4 addresses {{cost:24 * 2 * vpc.ipv4.hour}}; ECR storage, data and a little logging add only cents. A month costs about {{cost:730 * (3 * vpc.endpoint.interface.hour + 2.5 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm) + elb.alb.hour + 2 * vpc.ipv4.hour)}}, almost all of it charged by the hour whether or not traffic arrives. The endpoints are the largest line: they are the price of private tasks without a NAT gateway. That is why the lab's clean-up deletes the base stack with the endpoints and kl-alb, not only the service, even though each task costs little per hour.` }
  ],
  mistakes: [
    { mistake: `Turning on the circuit breaker without \`rollback\`, or relying on it for the very first deployment of a service.`, fix: `Set \`rollback=true\`. A rollback needs a previous deployment that \`COMPLETED\`; when the first deployment fails there is nothing to go back to, and the deployment stops launching tasks.` },
    { mistake: `Setting \`minimumHealthyPercent\` 100 and \`maximumPercent\` 100 on a small service, so ECS can neither stop an old task nor start a new one, and the deployment never moves.`, fix: `Leave room: the defaults 100 and 200 start new tasks first. If capacity is tight (EC2 capacity), use 50 and 100, which stops half the old tasks first.` },
    { mistake: `Running a one-task or two-task service only on Fargate Spot "to save money", then losing all of it during an interruption.`, fix: `Keep a base on \`FARGATE\` for the minimum the service needs, put the extra tasks on \`FARGATE_SPOT\`, and handle \`SIGTERM\` within \`stopTimeout\`.` },
    { mistake: `Leaving the health check grace period at 0 for a JVM that takes 40 seconds to warm up, so the ALB marks new tasks unhealthy and the circuit breaker rolls back a good version.`, fix: `Set \`--health-check-grace-period-seconds\` (60 to 120 for this service) and a container health check \`startPeriod\` long enough for start-up. Measure the start time first.` },
    { mistake: `Registering an \`ARM64\` task definition with an image built only for x86 on a laptop, and seeing every task exit with \`exec format error\`.`, fix: `Build for \`linux/arm64\`, or as a multi-architecture image (\`docker buildx build --platform linux/amd64,linux/arm64\`), and check the image's platforms in ECR before deploying.` }
  ],
  production: `### Deploy like you mean it
Turn on the circuit breaker with rollback for every service, and add deployment alarms on what customers feel, such as \`HTTPCode_Target_5XX_Count\` and p99 latency on \`kl-alb\` (Module 12 builds these). Send \`SERVICE_DEPLOYMENT_FAILED\` events from EventBridge to the team's chat or email, because an automatic rollback still means a broken build reached production. Use built-in blue/green or canary deployments for changes you cannot test well before release, such as a new database driver, and accept the doubled capacity while they run.

### Capacity and cost
Run arm64 unless a dependency forbids it. Size tasks from measurements: Container Insights or the task metadata \`/stats\` endpoint show real CPU and memory, and many Java services are over-provisioned on memory. Put a Compute Savings Plan under the steady part of the bill once a month of usage is known; Fargate Spot takes the burst and the batch jobs. For non-production environments, scale services to zero at night with a scheduled action, which Fargate makes free.

### Plan for replacement
Fargate retires tasks running on an old platform revision after giving notice, Spot takes tasks back, and deployments replace everything. Treat every task as disposable: keep state in DynamoDB, RDS or S3, handle \`SIGTERM\`, and run at least two tasks in two AZs so that losing one is invisible.

### Logs
Give every log group a retention period (14 to 30 days is common), send structured JSON lines so Logs Insights can query them (Module 12), and remember that very chatty services pay more for log ingestion than for Fargate itself.`,
  deeper: `### How the circuit breaker counts
Stage 1 watches whether tasks of the new deployment reach \`RUNNING\`. Once at least one has, stage 2 counts tasks replaced because their ELB, Cloud Map or container health checks failed. With \`resetOnHealthyTask\` true (the default), each healthy task resets the count, so only consecutive failures trip it; false makes every failure count, which reacts faster to versions that fail now and then. \`thresholdConfiguration\` replaces the default (\`BOUNDED_PERCENT\` 50, clamped to 3–200) with \`UNBOUNDED_PERCENT\` for very large services or a fixed \`COUNT\` for fast rollbacks in development. ECS also fails the deployment, and rolls it back, if it cannot resolve the image digest three times.

### Lifecycle stages of a blue/green deployment
A built-in blue/green, linear or canary deployment moves through stages: \`RECONCILE_SERVICE\`, \`PRE_SCALE_UP\`, \`POST_SCALE_UP\`, \`TEST_TRAFFIC_SHIFT\`, \`POST_TEST_TRAFFIC_SHIFT\`, \`PRE_PRODUCTION_TRAFFIC_SHIFT\`, \`PRODUCTION_TRAFFIC_SHIFT\` and \`POST_PRODUCTION_TRAFFIC_SHIFT\`. A Lambda hook returns \`SUCCEEDED\`, \`FAILED\` or \`IN_PROGRESS\`; a pause hook waits for \`ContinueServiceDeployment\`. A typical KiranaLoop pipeline would run its API tests against the test listener in a \`POST_TEST_TRAFFIC_SHIFT\` hook and roll back automatically if they fail.

### EC2 capacity in more detail
An Auto Scaling group capacity provider with **managed scaling** keeps the group sized to the tasks that need placing (a target capacity of 100% packs instances full), and **managed termination protection** stops the group from terminating an instance that still runs tasks. Task placement strategies (\`spread\` by AZ, \`binpack\` on memory) and constraints decide which instance gets each task. All of this is what Fargate and Managed Instances do for you.

### Why Fargate tasks take tens of seconds to start
Fargate must find capacity, attach the network interface, pull the image and start the JVM. The image pull is usually the largest part, so small images (a JRE-only base, no build tools) start faster; {{lesson:m10-l3}} returns to image size.`,
  interview: {
    answer: `I run the catalogue service on Fargate with arm64 tasks of half a vCPU and 1 GB: no servers to patch, per-second billing, and Graviton prices. The service keeps a base of two tasks on Fargate and puts extra tasks on Fargate Spot, which is up to 70% cheaper but can be reclaimed with two minutes' notice, so the code handles SIGTERM. Deployments are rolling updates with minimum healthy 100% and maximum 200%, the circuit breaker with rollback on, and CloudWatch alarms on 5xx errors; a broken revision fails after three failed tasks and ECS redeploys the last completed one by itself. For risky changes I use the built-in blue/green or canary strategy. Service auto scaling tracks 60% CPU between two and six tasks.`,
    followups: [
      { q: 'When would you choose EC2 capacity or ECS Managed Instances over Fargate?', a: 'When I need EC2 features Fargate lacks, such as GPUs, particular instance families or privileged capabilities, or when a large steady fleet packs well onto instances covered by Savings Plans. Managed Instances gives that without running the AMIs and scaling myself, for a fee per instance-hour.' },
      { q: 'A deployment rolled back. Where do you look?', a: 'The service events and describe-service-deployments for the reason and the circuit breaker count, then the stopped tasks\' stoppedReason (image not found, AccessDenied on a secret, failed health check), and the container logs in CloudWatch for a crash. The SERVICE_DEPLOYMENT_FAILED event should already have alerted the team.' }
    ]
  },
  recall: {
    line: 'Fargate: per-second vCPU and GB billing, fixed sizes, arm64 cheaper. EC2 capacity: you run the instances. Managed Instances: AWS runs EC2 in your account for a fee. Strategy: base first, then weight. Spot: up to 70% off, two-minute warning, no fallback. Rolling 100/200; circuit breaker threshold 50% of desired, 3 to 200, rollback to last COMPLETED.',
    cards: [
      { front: 'Capacity provider strategy: what do base and weight do?', back: 'Base: that many tasks go to one provider first. Weight: the remaining tasks are shared in proportion. FARGATE base 2 weight 1 and FARGATE_SPOT weight 3 with 10 tasks: 4 on Fargate, 6 on Spot.' },
      { front: 'Default deployment circuit breaker threshold?', back: 'Half the desired count (rounded up), at least 3 and at most 200; by default only consecutive failures count. With rollback on, ECS redeploys the last COMPLETED deployment.' },
      { front: 'What happens when AWS takes back a Fargate Spot task?', back: 'A two-minute warning: an EventBridge task state change (stopCode SpotInterruption) and SIGTERM to the container; stopTimeout up to 120 s. ECS does not fall back to FARGATE; the service retries Spot.' },
      { front: 'ECS Managed Instances in one line', back: 'EC2 instances that AWS provisions, patches (Bottlerocket, at most 14 days old) and scales inside your account for ECS; you pay the EC2 price plus a management fee per instance-hour.' }
    ]
  },
  quick: [
    { id: 'm10-l2-q1', type: 'single', stem: 'Which task size does `register-task-definition` reject for a Fargate task?', options: [
      { text: '0.5 vCPU with 8 GB', correct: true, why: 'Half a vCPU allows 1 to 4 GB. 8 GB needs at least 1 vCPU.' },
      { text: '0.25 vCPU with 2 GB', correct: false, why: 'Valid: 0.25 vCPU allows 512 MiB, 1 GB or 2 GB.' },
      { text: '1 vCPU with 8 GB', correct: false, why: 'Valid: 1 vCPU allows 2 to 8 GB.' },
      { text: '2 vCPU with 16 GB', correct: false, why: 'Valid: 2 vCPUs allow 4 to 16 GB.' }
    ] },
    { id: 'm10-l2-q2', type: 'multi', stem: 'A deployment of `kl-catalogue:3` keeps failing because the image tag does not exist. The circuit breaker is on with rollback. Which statements are true? (Choose two.)', options: [
      { text: 'ECS marks the deployment FAILED once the failure count reaches the threshold', correct: true, why: 'Tasks that never reach RUNNING count in stage 1.' },
      { text: 'ECS starts a new deployment of the last deployment that COMPLETED', correct: true, why: 'That is what rollback means; here revision 2.' },
      { text: 'ECS deletes task definition revision 3', correct: false, why: 'Revisions stay registered; only the service goes back to revision 2.' },
      { text: 'The revision 2 tasks are stopped first, so the service is down until the rollback completes', correct: false, why: 'With minimumHealthyPercent 100 the old tasks keep running until new ones are healthy; a failed deployment never replaced them.' }
    ] },
    { id: 'm10-l2-q3', type: 'short', stem: 'What `stopCode` does an ECS task state change event carry when AWS reclaims a Fargate Spot task?', accept: ['SpotInterruption', 're:^spot\\s*interruption$'], explain: 'The event says stopCode SpotInterruption and stoppedReason "Your Spot Task was interrupted."; the container receives SIGTERM two minutes before it is stopped.' }
  ],
  refs: [
    { title: 'Amazon ECS task definitions for Fargate: task CPU and memory (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-tasks-services.html' },
    { title: 'How the Amazon ECS deployment circuit breaker detects failures (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html' },
    { title: 'Amazon ECS clusters for Fargate: capacity providers and Fargate Spot (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-capacity-providers.html' }
  ]
}]);
