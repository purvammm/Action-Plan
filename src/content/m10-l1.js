/* Lesson 10.1: ECS core concepts (clusters, task definitions, tasks and services; what moves from the
   Module 5 launch template and user data into a task definition; the task execution role versus the task
   role; awsvpc networking and the network path a task needs to start; Service Connect, service discovery
   and an internal ALB). Both worked examples run against AWS Emulator, which pulls images from its own ECR
   over the VPC endpoints it models and checks the execution role when ECS injects a secret. */
COURSE.addLessons('m10', [{
  id: 'm10-l1',
  num: '10.1',
  title: 'ECS core concepts',
  minutes: 60,
  label: 'Core',
  prereqs: ['m05-l4', 'm02-l4', 'm03-l5', 'm04-l2'],
  exam: ['3.2', '1.2', '2.1'],
  simple: `Amazon ECS runs containers for you. You write a task definition that says what to run: the image, how much CPU and memory, which ports, which settings and which permissions. An ECS service then keeps the number of copies you asked for running, and replaces any copy that stops. Each copy gets its own address in your VPC, so security groups and load balancers treat it much like a small server.`,
  analogy: {
    text: `Think of KiranaLoop's dispatch desk for delivery vans. The task definition is the printed loading sheet: which crates go in, the weight limit, and which documents the driver carries. The service is the standing instruction "keep two vans on the Pune route at all times; if one breaks down, send another". Each task is one van on the road with its own number plate. The warehouse pass that lets the loader take goods out of the godown is the task execution role; the driver's authority to collect payment from the stores is the task role.`,
    limit: `A van keeps its number plate for years, but a task gets a new address every time it is replaced, so nothing may depend on reaching one particular task.`
  },
  how: [
    `### What runs: containers and images
A **container** is an ordinary Linux process that the kernel fences off: it sees its own file system, network interfaces and process list, and it can be held to a share of CPU and memory. Its file system comes from a **{{term:container image}}**, a read-only, versioned bundle of the operating system libraries, the JDK and your JAR. You build the image once and start it anywhere in seconds. For the catalogue service the image is \`kl-catalogue:1.5.0\` in Amazon ECR; {{lesson:m10-l3}} shows how it is built and stored. This lesson starts from the point where the image exists.

### The four objects ECS works with
{{term:Amazon ECS}} is a Regional control plane that decides where containers run and keeps them running. ECS itself has no charge; you pay for the capacity the containers use ({{lesson:m10-l2}}).

- A **cluster** (\`kl-cluster\`) is a named group of services and tasks, plus the capacity they may use. A cluster that uses only Fargate contains no servers at all.
- A **{{term:task definition}}** is the recipe, written in JSON. At task level it sets CPU and memory, the network mode, two IAM roles and the CPU architecture. For each container it sets the image, port mappings, environment variables and secrets, a health check and the log configuration. Every registration creates a new, read-only **revision** (\`kl-catalogue:1\`, \`kl-catalogue:2\` and so on). You never edit a revision, which is what makes going back to the previous one possible.
- A **task** is one running copy of a task definition. Its containers run side by side on the same host and share one network interface, so they can reach each other on \`localhost\`. If a container marked \`essential\` exits, the whole task stops.
- An **{{term:ECS service}}** keeps a desired number of tasks of one revision running. It replaces tasks that stop or fail their health checks, registers them with a load balancer target group, and swaps old tasks for new ones when you deploy a new revision. One-off jobs, such as a nightly price import from distributor \`DS-HYD-0007\`, run as standalone tasks with \`aws ecs run-task\` instead.

### From a launch template to a task definition
In Module 5 the recipe for a working catalogue server was spread over an AMI, the launch template \`kl-catalogue-lt\`, a user data script and a systemd unit ({{lesson:m05-l4}}). With ECS most of it moves into the image, built once, and the rest into the task definition and the service:`,
    { type: 'table', caption: 'Where each Module 5 setting lives on ECS', head: ['Module 5 (EC2 and Auto Scaling)', 'On ECS', 'What changes'], rows: [
      ['Amazon Linux 2023 AMI, then `dnf install java-25-amazon-corretto-headless` in user data', 'The image\'s base layers, `amazoncorretto:25-al2023-headless`', 'Nothing is installed at boot, so a task starts in seconds instead of minutes'],
      ['`aws s3 cp` of `kl-catalogue-1.4.0.jar` from the artefact bucket', 'A layer of the image; the version is the image tag `kl-catalogue:1.5.0`', 'The artefact you tested is byte for byte the one that runs'],
      ['`ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar …` in the systemd unit', 'The image\'s `ENTRYPOINT` (or `command` in the container definition)', 'Same JVM flags; the maximum heap is now 75% of the task memory'],
      ['`Environment=PORT=8080 APP_VERSION=…` in the unit', '`environment` for settings, `secrets` for anything sensitive', 'Secrets appear in the task definition only as an ARN'],
      ['`AZ` read from IMDS by user data', 'Not settable per task in a task definition; the app (or its entrypoint) reads `AvailabilityZone` from the task metadata endpoint', 'Every task of a revision gets the same environment'],
      ['Instance type `t4g.small`', 'Task `cpu` `512` and `memory` `1024`, `runtimePlatform` `ARM64`', 'Sized per copy of the service, not per virtual machine'],
      ['Instance profile `kl-app-role`, credentials from IMDSv2', 'Task role for the app, plus a task execution role for ECS itself', 'Two roles with different jobs (below)'],
      ['`kl-app-sg` on the instance\'s network interface', 'The same group on each task\'s own network interface (`awsvpc`)', 'Target group type becomes `ip`'],
      ['Lifecycle hook `kl-launch-ready` and a `curl /health` loop', 'Container `healthCheck`, the target group health check and the service\'s health check grace period', 'ECS replaces unhealthy tasks itself'],
      ['`Restart=on-failure`; the group replaces failed instances', 'The service replaces stopped tasks; `essential: true`', 'Replacement takes seconds'],
      ['Group capacity and the target tracking policy `kl-cpu-50`', 'Service `desiredCount` and Application Auto Scaling ({{lesson:m10-l2}})', 'Scales tasks, not instances'],
      ['Instance refresh to launch template version 2', 'A new task definition revision and a rolling deployment ({{lesson:m10-l2}})', 'Rollback is a revision number'],
      ['`/var/log/cloud-init-output.log`, read through Session Manager', '`awslogs` log driver to CloudWatch Logs; ECS Exec for a shell', 'No instance to log in to on Fargate']
    ] },
    `### Two roles, two jobs
A task definition can name two IAM roles, both trusted by the service principal \`ecs-tasks.amazonaws.com\` ({{lesson:m02-l4}}):

- The **{{term:task execution role}}** is used by ECS and the Fargate agent around your code: to pull the image from ECR, create the log stream and fetch every secret the task definition injects. The AWS managed policy \`AmazonECSTaskExecutionRolePolicy\` covers the pulls and the logs only. Reading a secret needs \`secretsmanager:GetSecretValue\` on that secret (and \`kms:Decrypt\` if a customer managed key encrypts it) added to this role. Its credentials never reach your container.
- The **{{term:task role}}** is used by your code. ECS sets the environment variable \`AWS_CONTAINER_CREDENTIALS_RELATIVE_URI\`, and the AWS SDK for Java's default credentials chain fetches short-lived credentials from the local endpoint \`169.254.170.2\`, the way an EC2 instance gets its instance profile's credentials through IMDS. Give each service its own task role with only the calls that service makes.

Put sensitive values in \`secrets\`, never in \`environment\`: anyone who can describe the task definition can read an environment variable, but a secret appears there only as its ARN. ECS reads the value when each container starts, so a rotated secret reaches the containers only with the next deployment.`,
    { type: 'diagram', kind: 'sequence', id: 'm10-l1-d1', title: 'Which role is used when a catalogue task starts', desc: 'Five participants: ECS with the Fargate agent, AWS STS, the services ECR, CloudWatch Logs and Secrets Manager, the catalogue container, and Amazon S3. First ECS assumes the task execution role kl-ecs-execution-role through STS and receives temporary credentials. With them it pulls the image layers from ECR, creates the log stream and reads the price-feed secret from Secrets Manager; a note says the managed policy covers ECR and logs, but the secret needs its own permission on the execution role. ECS then starts the container with the secret already in its environment. Later the application asks the local credentials endpoint 169.254.170.2 for credentials and receives kl-catalogue-task-role credentials, which it uses to sign its own call to S3. The container never sees the execution role.',
      actors: ['ECS and Fargate agent', 'AWS STS', 'ECR, Logs, Secrets Manager', 'Catalogue container', 'Amazon S3'],
      steps: [
        { from: 0, to: 1, label: 'AssumeRole kl-ecs-execution-role' },
        { from: 1, to: 0, label: 'temporary credentials', style: 'dashed' },
        { from: 0, to: 2, label: 'pull layers, create log stream, GetSecretValue' },
        { note: 'Managed policy: ECR and logs only. The secret needs its own Allow.', at: 2 },
        { from: 0, to: 3, label: 'start container with PRICE_FEED_KEY set' },
        { from: 3, to: 0, label: 'GET 169.254.170.2 (task role credentials)' },
        { from: 0, to: 3, label: 'kl-catalogue-task-role credentials', style: 'dashed' },
        { from: 3, to: 4, label: 'GetObject signed with the task role' }
      ] },
    `### awsvpc: every task gets its own network interface
With the **{{term:awsvpc network mode}}**, the only mode Fargate supports, ECS creates an elastic network interface for each task in a subnet you choose, with its own private IP address and your security groups. On the network a task looks like a small instance: \`kl-app-sg\` applies to each task, and an ALB target group for the service must use target type \`ip\`, because the target is the task's address, not an instance ID. A service spreads its tasks across the Availability Zones of the subnets you list, and each task takes one IP address from its subnet. The address changes whenever a task is replaced.

Before a task can start it needs network paths that a Module 5 instance did not need at boot: to the ECR API and registry, to S3 (where ECR keeps image layers), to CloudWatch Logs and to Secrets Manager. From a private subnet there are three ways:`,
    { type: 'table', caption: 'How a task in a private subnet reaches ECR, S3, Logs and Secrets Manager', head: ['Path', 'What it needs', 'What it costs'], rows: [
      ['Public subnet and a public IP', '`assignPublicIp=ENABLED` and a route to the internet gateway', '{{price:vpc.ipv4.hour}} per task, and the task can be reached from the internet if its security group allows it'],
      ['NAT gateway', 'A route to a NAT gateway ({{lesson:m03-l4}})', '{{price:vpc.nat.zonal.hour}} per gateway plus {{price:vpc.nat.zonal.gb}} for every GB through it, including every image pull'],
      ['VPC endpoints', 'Interface endpoints `ecr.api`, `ecr.dkr`, `logs` and `secretsmanager` with private DNS, a security group on them that allows 443 from the tasks, and the S3 gateway endpoint ({{lesson:m03-l5}})', '{{price:vpc.endpoint.interface.hour}} per endpoint per AZ plus {{price:vpc.endpoint.interface.gb}}; the gateway endpoint is free']
    ] },
    `With none of the three, the task stops with \`CannotPullContainerError … i/o timeout\` before your code runs. KiranaLoop uses the endpoints: the tasks stay private and image pulls never pass through a NAT gateway.`,
    { type: 'diagram', id: 'm10-l1-d2', title: 'The catalogue service on ECS in kl-vpc', desc: 'A store owner on the internet reaches kl-alb in the public subnets on port 80 or 443. The load balancer forwards to two catalogue tasks on port 8080. Each task runs in its own private subnet, task 1 in ap-south-1a with an address in 10.20.10.0/24 and task 2 in ap-south-1b with an address in 10.20.11.0/24, and each has its own network interface protected by kl-app-sg. The ECS service kl-catalogue in kl-cluster keeps two tasks running. To start, the tasks reach interface endpoints for ecr.api, ecr.dkr, logs and secretsmanager on port 443, and the S3 gateway endpoint for the image layers; through them they reach Amazon ECR with the kl-catalogue repository, CloudWatch Logs and Secrets Manager outside the VPC. Nothing passes through a NAT gateway.', w: 5, h: 3,
      groups: [
        { label: 'kl-vpc 10.20.0.0/16', from: [1, 0], to: [3, 2], kind: 'vpc' },
        { label: 'Public subnets', from: [1, 0], to: [1, 1], kind: 'public' },
        { label: 'Private subnets (app)', from: [2, 0], to: [2, 2], kind: 'private' },
        { label: 'Endpoints', from: [3, 0], to: [3, 1], kind: 'plain' }
      ],
      nodes: [
        { id: 'user', label: 'Store owner', sub: 'ST-PUN-0042', icon: 'user', at: [0, 0] },
        { id: 'alb', label: 'kl-alb', sub: 'listener 80/443', icon: 'lb', at: [1, 0] },
        { id: 't1', label: 'Task 1', sub: 'ap-south-1a · 10.20.10.x · kl-app-sg', icon: 'container', at: [2, 0], tone: 'accent' },
        { id: 't2', label: 'Task 2', sub: 'ap-south-1b · 10.20.11.x · kl-app-sg', icon: 'container', at: [2, 1], tone: 'accent' },
        { id: 'svc', label: 'Service kl-catalogue', sub: 'kl-cluster · desired 2', icon: 'cluster', at: [2, 2] },
        { id: 'vpce', label: 'Interface endpoints', sub: 'ecr.api, ecr.dkr, logs, secretsmanager', icon: 'endpoint', at: [3, 0] },
        { id: 's3gw', label: 'S3 gateway endpoint', sub: 'image layers', icon: 'gateway', at: [3, 1] },
        { id: 'ecr', label: 'Amazon ECR', sub: 'kl-catalogue:1.5.0', icon: 'repo', at: [4, 0] },
        { id: 'logs', label: 'CloudWatch Logs', sub: '/ecs/kl-catalogue', icon: 'log', at: [4, 1] },
        { id: 'sec', label: 'Secrets Manager', sub: 'kl/catalogue/price-feed', icon: 'secret', at: [4, 2] }
      ],
      edges: [
        { from: 'user', to: 'alb', label: 'HTTPS' },
        { from: 'alb', to: 't1', label: '8080' },
        { from: 'alb', to: 't2', label: '8080' },
        { from: 'svc', to: 't2', label: 'keeps 2 running', style: 'dotted' },
        { from: 't1', to: 'vpce', label: '443', style: 'dashed' },
        { from: 't2', to: 's3gw', label: 'layers', style: 'dashed' },
        { from: 'vpce', to: 'ecr', style: 'dashed' },
        { from: 'vpce', to: 'logs', style: 'dashed' },
        { from: 'vpce', to: 'sec', style: 'dashed' }
      ] },
    `### How services find each other
When the order service needs a product's price, it calls the catalogue service. Inside a VPC there are three common ways for it to find the catalogue:`,
    { type: 'table', caption: 'Service-to-service options for kl-orders calling kl-catalogue', head: ['Option', 'How the caller finds the catalogue', 'Fits', 'Cost'], rows: [
      ['Internal ALB', 'The load balancer\'s DNS name; the ALB checks health and spreads requests', 'Any caller in the VPC, on ECS or not', 'ALB hours and capacity units ({{price:elb.alb.hour}} plus LCUs)'],
      ['Service discovery with {{term:AWS Cloud Map}}', 'A DNS name such as `catalogue.kl.local` in a private namespace; DNS returns up to eight healthy task IPs and the client connects directly', 'Simple lookups from anywhere in the VPC; the client must cope with DNS caching', 'A Route 53 private hosted zone, DNS queries and Cloud Map API calls'],
      ['{{term:ECS Service Connect}}', 'A short name such as `http://catalogue`, answered by a proxy that ECS adds to every task in the namespace; the proxy retries, skips failing tasks and reports per-service metrics', 'ECS services calling ECS services', 'No extra charge; the proxy runs in each task, and AWS suggests adding 256 CPU units and 64 MiB to the task for it']
    ] },
    `Service discovery and Service Connect both group services in an AWS Cloud Map namespace, and only clients inside the same namespace resolve Service Connect names. For calls between VPCs or accounts, VPC Lattice ({{lesson:m03-l6}}) is the managed option.`
  ],
  examples: [
    {
      title: 'Register the catalogue task definition and start the service',
      intro: `This runs against AWS Emulator, which pulls the image from its own ECR through the VPC endpoints it models, gives each task a network interface, and checks the execution role when ECS fetches a secret. The hidden setup step rebuilt the Module 3 network (\`kl-vpc\`, the private subnets \`kl-private-1a\` and \`kl-private-1b\`, the S3, ECR, Logs and Secrets Manager endpoints, \`kl-app-sg\`), pushed image \`1.5.0\` to \`kl-catalogue\` and stored the distributor price-feed key as \`kl/catalogue/price-feed\`. Predict first: the execution role gets only the AWS managed policy. Will the tasks start?`,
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
      "portMappings": [
        { "name": "http", "containerPort": 8080, "protocol": "tcp", "appProtocol": "http" }
      ],
      "environment": [
        { "name": "PORT", "value": "8080" },
        { "name": "APP_VERSION", "value": "1.5.0" }
      ],
      "secrets": [
        { "name": "PRICE_FEED_KEY", "valueFrom": "SECRET_ARN" }
      ],
      "healthCheck": {
        "command": ["CMD-SHELL", "curl -sf http://localhost:8080/health || exit 1"],
        "interval": 15, "timeout": 5, "retries": 3, "startPeriod": 30
      },
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/kl-catalogue",
          "awslogs-region": "ap-south-1",
          "awslogs-stream-prefix": "catalogue"
        }
      }
    }
  ],
  "tags": [
    { "key": "project", "value": "kiranaloop" },
    { "key": "owner", "value": "purvam" }
  ]
}` },
        { label: 'trust-ecs-tasks.json', lang: 'json', file: 'trust-ecs-tasks.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "ecs-tasks.amazonaws.com" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "StringEquals": { "aws:SourceAccount": "ACCOUNT_ID" },
        "ArnLike": { "aws:SourceArn": "arn:aws:ecs:ap-south-1:ACCOUNT_ID:*" }
      }
    }
  ]
}` },
        { label: 'read-price-feed.json', lang: 'json', file: 'read-price-feed.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "InjectThePriceFeedKey",
      "Effect": "Allow",
      "Action": "secretsmanager:GetSecretValue",
      "Resource": "arn:aws:secretsmanager:ap-south-1:ACCOUNT_ID:secret:kl/catalogue/price-feed-??????"
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# What the setup built, found by name (in your account these come from Modules 3 and 10.3)
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-private-1a,kl-private-1b \\
  --query 'Subnets[].SubnetId' --output text | tr '\\t' ',')
APP_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-app-sg \\
  --query 'SecurityGroups[0].GroupId' --output text)
SECRET_ARN=$(aws secretsmanager describe-secret --secret-id kl/catalogue/price-feed --query ARN --output text)

# 1. A cluster whose default capacity is Fargate
aws ecs create-cluster --cluster-name kl-cluster \\
  --capacity-providers FARGATE FARGATE_SPOT \\
  --default-capacity-provider-strategy capacityProvider=FARGATE,weight=1 \\
  --tags key=project,value=kiranaloop key=owner,value=purvam \\
  --query 'cluster.[clusterName,status,defaultCapacityProviderStrategy[0].capacityProvider]' --output text

# 2. Two roles trusted by ecs-tasks.amazonaws.com, limited to this account's ECS
sed "s/ACCOUNT_ID/$ACCOUNT/g" trust-ecs-tasks.json > trust.json
aws iam create-role --role-name kl-ecs-execution-role \\
  --assume-role-policy-document file://trust.json --query Role.Arn --output text
aws iam attach-role-policy --role-name kl-ecs-execution-role \\
  --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy
aws iam get-policy-version --version-id v1 \\
  --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy \\
  --query 'PolicyVersion.Document.Statement[0].Action' --output text
aws iam create-role --role-name kl-catalogue-task-role \\
  --assume-role-policy-document file://trust.json --query Role.Arn --output text

# 3. The log group must exist before the first task starts
aws logs create-log-group --log-group-name /ecs/kl-catalogue
aws logs put-retention-policy --log-group-name /ecs/kl-catalogue --retention-in-days 14

# 4. Register revision 1 of the family kl-catalogue
sed -e "s/ACCOUNT_ID/$ACCOUNT/g" -e "s|SECRET_ARN|$SECRET_ARN|" kl-catalogue-td.json > td.json
jq -r '"\\(.family): \\(.cpu) CPU units, \\(.memory) MiB, \\(.containerDefinitions | length) container, \\(.runtimePlatform.cpuArchitecture)"' td.json
aws ecs register-task-definition --cli-input-json file://td.json \\
  --query 'taskDefinition.[taskDefinitionArn,cpu,memory,runtimePlatform.cpuArchitecture,networkMode]' --output text
aws ecs describe-task-definition --task-definition kl-catalogue:1 \\
  --query 'taskDefinition.containerDefinitions[0].secrets[0]' --output json

# 5. The service: two tasks in the two private subnets, no public IP
aws ecs create-service --cluster kl-cluster --service-name kl-catalogue \\
  --task-definition kl-catalogue:1 --desired-count 2 \\
  --network-configuration "awsvpcConfiguration={subnets=[$SUBNETS],securityGroups=[$APP_SG],assignPublicIp=DISABLED}" \\
  --tags key=project,value=kiranaloop key=owner,value=purvam --propagate-tags SERVICE \\
  --query 'service.[serviceName,desiredCount,capacityProviderStrategy[0].capacityProvider]' --output text

# Wait for the first stopped task, then read why it stopped
for i in $(seq 1 30); do
  STOPPED=$(aws ecs list-tasks --cluster kl-cluster --desired-status STOPPED --query 'taskArns[0]' --output text)
  [ "$STOPPED" != "None" ] && break
  sleep 5
done
aws ecs describe-tasks --cluster kl-cluster --tasks "$STOPPED" --query 'tasks[0].[stopCode,stoppedReason]' --output text

# 6. ECS fetched the secret with the execution role, so that is where the permission goes
sed "s/ACCOUNT_ID/$ACCOUNT/g" read-price-feed.json > read-secret.json
aws iam put-role-policy --role-name kl-ecs-execution-role --policy-name read-price-feed \\
  --policy-document file://read-secret.json
aws ecs update-service --cluster kl-cluster --service kl-catalogue --force-new-deployment \\
  --query 'service.deployments[0].[status,rolloutState]' --output text
aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue
aws ecs describe-services --cluster kl-cluster --services kl-catalogue \\
  --query 'services[0].[runningCount,deployments[0].rolloutState]' --output text

# 7. awsvpc: every task has its own network interface and private address
TASKS=$(aws ecs list-tasks --cluster kl-cluster --service-name kl-catalogue --query taskArns --output text)
aws ecs describe-tasks --cluster kl-cluster --tasks $TASKS \\
  --query "tasks[].[lastStatus, healthStatus, attachments[0].details[?name=='networkInterfaceId'].value | [0], attachments[0].details[?name=='privateIPv4Address'].value | [0]]" \\
  --output text`, run: { id: 'm10-l1-service', env: 'emulator', transcript: true, timeout: 600, normalize: [['price-feed-[A-Za-z0-9]{6}', 'price-feed-<id>'], ['10\\.20\\.1[01]\\.\\d+', '10.20.1x.<n>']], setup: `PY="$PYTHON_BIN"; [ -n "$PY" ] || PY=python3
tag() { echo "ResourceType=$1,Tags=[{Key=Name,Value=$2},{Key=project,Value=kiranaloop},{Key=lab,Value=m10},{Key=owner,Value=purvam}]"; }
VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --tag-specifications "$(tag vpc kl-vpc)" --query Vpc.VpcId --output text)
aws ec2 modify-vpc-attribute --vpc-id "$VPC" --enable-dns-hostnames '{"Value":true}'
sub() { aws ec2 create-subnet --vpc-id "$VPC" --cidr-block "$1" --availability-zone "$2" --tag-specifications "$(tag subnet "$3")" --query Subnet.SubnetId --output text; }
PUB1=$(sub 10.20.0.0/24 ap-south-1a kl-public-1a); PUB2=$(sub 10.20.1.0/24 ap-south-1b kl-public-1b)
APP1=$(sub 10.20.10.0/24 ap-south-1a kl-private-1a); APP2=$(sub 10.20.11.0/24 ap-south-1b kl-private-1b)
IGW=$(aws ec2 create-internet-gateway --query InternetGateway.InternetGatewayId --output text)
aws ec2 attach-internet-gateway --internet-gateway-id "$IGW" --vpc-id "$VPC"
PUBRT=$(aws ec2 create-route-table --vpc-id "$VPC" --tag-specifications "$(tag route-table kl-rtb-public)" --query RouteTable.RouteTableId --output text)
aws ec2 create-route --route-table-id "$PUBRT" --destination-cidr-block 0.0.0.0/0 --gateway-id "$IGW" > /dev/null
for s in "$PUB1" "$PUB2"; do aws ec2 associate-route-table --route-table-id "$PUBRT" --subnet-id "$s" > /dev/null; done
PRIVRT=$(aws ec2 create-route-table --vpc-id "$VPC" --tag-specifications "$(tag route-table kl-rtb-private)" --query RouteTable.RouteTableId --output text)
for s in "$APP1" "$APP2"; do aws ec2 associate-route-table --route-table-id "$PRIVRT" --subnet-id "$s" > /dev/null; done
sg() { aws ec2 create-security-group --group-name "$1" --description "$2" --vpc-id "$VPC" --query GroupId --output text; }
ALB_SG=$(sg kl-alb-sg "kl-alb: HTTP from the internet")
APP_SG=$(sg kl-app-sg "kl-catalogue tasks: 8080 from kl-alb-sg")
VPCE_SG=$(sg kl-vpce-sg "Interface endpoints: HTTPS from kl-app-sg")
aws ec2 authorize-security-group-ingress --group-id "$ALB_SG" --protocol tcp --port 80 --cidr 0.0.0.0/0 > /dev/null
aws ec2 authorize-security-group-ingress --group-id "$APP_SG" --protocol tcp --port 8080 --source-group "$ALB_SG" > /dev/null
aws ec2 authorize-security-group-ingress --group-id "$VPCE_SG" --protocol tcp --port 443 --source-group "$APP_SG" > /dev/null
aws ec2 create-vpc-endpoint --vpc-id "$VPC" --vpc-endpoint-type Gateway --service-name com.amazonaws.ap-south-1.s3 --route-table-ids "$PRIVRT" > /dev/null
for s in ecr.api ecr.dkr logs secretsmanager; do
  aws ec2 create-vpc-endpoint --vpc-id "$VPC" --vpc-endpoint-type Interface --service-name "com.amazonaws.ap-south-1.$s" --subnet-ids "$APP1" "$APP2" --security-group-ids "$VPCE_SG" --private-dns-enabled > /dev/null
done
aws ecr create-repository --repository-name kl-catalogue --image-tag-mutability IMMUTABLE --image-scanning-configuration scanOnPush=true > /dev/null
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
"$PY" push_image.py kl-catalogue 1.5.0
aws secretsmanager create-secret --name kl/catalogue/price-feed --description "API key for the distributor price feed" --secret-string '{"apiKey":"demo-key-not-real"}' > /dev/null` } }
      ],
      after: `What to notice:

- **The cluster** costs nothing and holds no servers; its default strategy sends every task to Fargate.
- **The managed policy** lists only ECR pulls and log writes, nothing for Secrets Manager.
- **The task definition stores the secret as an ARN**: readers see where the value lives, never the value.
- **The first tasks stopped** with \`ResourceInitializationError … AccessDeniedException\`. The message names the session \`assumed-role/kl-ecs-execution-role/…\`: ECS reads injected secrets with the execution role, before your code runs. Adding the permission to the task role would not have helped.
- **After the fix and a forced deployment**, both tasks are \`RUNNING\`. The rollout still says \`IN_PROGRESS\` and the health status \`UNKNOWN\`: when a container has a health check, ECS counts the task as healthy only after the check passes. AWS Emulator runs the check with its own \`curl\` but cannot run the Java code, so nothing answers on port 8080. Left running, each task turns \`UNHEALTHY\` about a minute after it starts (the 30-second start period, then three failed checks), and ECS stops it with "Task failed container health checks" and starts a new one, so this rollout never completes. In your account \`curl /health\` passes within the start period and the deployment turns \`COMPLETED\`. There, also wait a few seconds after \`put-role-policy\`, because IAM changes can take a few seconds to apply.
- **Each task has its own network interface** (\`eni-…\`) and its own address in the private subnets. On AWS the service places the two tasks in different AZs; AWS Emulator puts both in ap-south-1a.`
    },
    {
      title: 'Put the tasks behind the load balancer',
      intro: `The setup step recreated the Module 5 front door: \`kl-alb\` in the public subnets, with an HTTP listener forwarding to \`kl-catalogue-tg\`. That target group was built to register EC2 instances. Predict what ECS says when you attach it to the service, and what the targets look like once the right kind of target group is in place.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `VPC=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
ALB=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].LoadBalancerArn' --output text)
OLD_TG=$(aws elbv2 describe-target-groups --names kl-catalogue-tg --query 'TargetGroups[0].TargetGroupArn' --output text)
aws elbv2 describe-target-groups --names kl-catalogue-tg \\
  --query 'TargetGroups[0].[TargetGroupName,TargetType,Port,HealthCheckPath]' --output text

# 1. The Module 5 target group registers instances. Try it with the awsvpc service anyway
aws ecs update-service --cluster kl-cluster --service kl-catalogue \\
  --load-balancers targetGroupArn=$OLD_TG,containerName=catalogue,containerPort=8080 \\
  --query 'service.loadBalancers' --output text

# 2. A target group's type is fixed when it is created, so replace the listener's target group
aws elbv2 delete-listener --listener-arn $(aws elbv2 describe-listeners --load-balancer-arn $ALB --query 'Listeners[0].ListenerArn' --output text)
aws elbv2 delete-target-group --target-group-arn $OLD_TG
TG=$(aws elbv2 create-target-group --name kl-catalogue-tg --protocol HTTP --port 8080 --vpc-id $VPC \\
  --target-type ip --health-check-path /health --health-check-interval-seconds 15 --healthy-threshold-count 2 \\
  --tags Key=project,Value=kiranaloop Key=owner,Value=purvam --query 'TargetGroups[0].TargetGroupArn' --output text)
aws elbv2 create-listener --load-balancer-arn $ALB --protocol HTTP --port 80 \\
  --default-actions Type=forward,TargetGroupArn=$TG --query 'Listeners[0].[Protocol,Port]' --output text

# 3. Attach the ip target group: ECS registers every task's address and starts a new deployment
aws ecs update-service --cluster kl-cluster --service kl-catalogue \\
  --load-balancers targetGroupArn=$TG,containerName=catalogue,containerPort=8080 \\
  --health-check-grace-period-seconds 60 \\
  --query 'service.[loadBalancers[0].containerName,loadBalancers[0].containerPort,healthCheckGracePeriodSeconds]' --output text
aws ecs wait services-stable --cluster kl-cluster --services kl-catalogue

# 4. The targets are task addresses, not instance IDs
aws elbv2 describe-target-health --target-group-arn $TG \\
  --query 'TargetHealthDescriptions[].[Target.Id,Target.Port,TargetHealth.State]' --output text
TASKS=$(aws ecs list-tasks --cluster kl-cluster --service-name kl-catalogue --query taskArns --output text)
aws ecs describe-tasks --cluster kl-cluster --tasks $TASKS \\
  --query "tasks[].attachments[0].details[?name=='privateIPv4Address'].value | []" --output text`, run: { id: 'm10-l1-alb', env: 'emulator', transcript: true, timeout: 600, normalize: [['targetgroup/kl-catalogue-tg/[0-9a-f]{16}', 'targetgroup/kl-catalogue-tg/<id>'], ['10\\.20\\.1[01]\\.\\d+', '10.20.1x.<n>']], setup: `VPC=$(aws ec2 describe-vpcs --filters Name=tag:Name,Values=kl-vpc --query 'Vpcs[0].VpcId' --output text)
PUB=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-public-1a,kl-public-1b --query 'Subnets[].SubnetId' --output text)
ALB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-alb-sg --query 'SecurityGroups[0].GroupId' --output text)
ALB=$(aws elbv2 create-load-balancer --name kl-alb --subnets $PUB --security-groups "$ALB_SG" --query 'LoadBalancers[0].LoadBalancerArn' --output text)
TG=$(aws elbv2 create-target-group --name kl-catalogue-tg --protocol HTTP --port 8080 --vpc-id "$VPC" --target-type instance --health-check-path /health --query 'TargetGroups[0].TargetGroupArn' --output text)
aws elbv2 create-listener --load-balancer-arn "$ALB" --protocol HTTP --port 80 --default-actions "Type=forward,TargetGroupArn=$TG" > /dev/null` } }
      ],
      after: `What to notice:

- **ECS refused the instance target group** before changing anything: an \`awsvpc\` task is a network interface, not an instance, so only target type \`ip\` fits. Target type is fixed at creation, which is why \`kl-catalogue-tg\` for ECS is created with \`--target-type ip\`.
- **Attaching the new group started a deployment.** ECS registered each new task's address in the target group, and the targets turned healthy because \`kl-app-sg\` accepts port 8080 from \`kl-alb-sg\`; AWS Emulator evaluates that rule, so without it the targets would show \`unhealthy\` with \`Target.Timeout\`.
- **The target IDs are the tasks' private addresses**, the same ones \`describe-tasks\` reports. When ECS replaces a task, it deregisters the old address and registers the new one; you never edit targets by hand.
- **The grace period** of 60 seconds tells ECS to ignore failing ALB health checks while a JVM warms up, much like the health check grace period of an Auto Scaling group.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The task definition injects \`PRICE_FEED_KEY\` from Secrets Manager. The execution role has only \`AmazonECSTaskExecutionRolePolicy\`. The task role has \`secretsmanager:GetSecretValue\` on the secret. What happens when the service starts its tasks?`, options: [
      { text: 'The tasks stop before the container starts, with ResourceInitializationError and an AccessDenied for the execution role.', correct: true, why: 'ECS fetches injected secrets with the execution role. The task role is only for calls your code makes after it starts.' },
      { text: 'The tasks start, because the task role can read the secret.', correct: false, why: 'The task role\'s credentials go to the application. ECS never uses them to prepare the container.' },
      { text: 'The tasks start, but PRICE_FEED_KEY is empty.', correct: false, why: 'ECS does not start a container with a missing secret; the task fails to start.' },
      { text: 'The task definition registration is rejected.', correct: false, why: 'Registration does not check permissions. The failure appears when a task starts.' }
    ] },
    { type: 'fill', prompt: `Fargate tasks always use the ___ network mode. A load balancer target group for them must use target type ___. A task definition with \`"cpu": "512"\` gives the task ___ vCPU.`, answers: [['awsvpc'], ['ip'], ['0.5', '.5', 'half', 'half a']], explain: `Fargate supports only awsvpc, which gives each task its own network interface, so the target is an IP address. CPU is set in units: 1,024 units are one vCPU, so 512 is half a vCPU.` },
    { type: 'predict', prompt: `\`kl-orders\` (an ECS service) must call \`kl-catalogue\` (another ECS service in the same namespace) by a short name, with retries and per-service request metrics, and without paying for another load balancer. Which option fits?`, options: [
      { text: 'ECS Service Connect', correct: true, why: 'Service Connect adds a proxy to each task: short names, retries, outlier detection and metrics, at no extra charge beyond the task resources the proxy uses.' },
      { text: 'An internal Application Load Balancer', correct: false, why: 'It works, but it is the extra load balancer the requirement rules out, and it gives no client-side retries.' },
      { text: 'Service discovery with Cloud Map DNS records', correct: false, why: 'DNS returns task IPs, but there are no retries or per-service metrics; the client handles failures and DNS caching itself.' },
      { text: 'Hard-code the task IP addresses in kl-orders', correct: false, why: 'Task addresses change every time a task is replaced.' }
    ] }
  ],
  mistakes: [
    { mistake: `Giving the application's permissions to the task execution role, or the permission for an injected secret to the task role.`, fix: `Execution role: what ECS needs to start the task (image pull, log stream, injected secrets). Task role: what your code calls at run time. Read the session name in an AccessDenied message to see which role was used.` },
    { mistake: `Running tasks in private subnets with no NAT gateway and no endpoints, then seeing \`CannotPullContainerError … i/o timeout\`.`, fix: `Give the subnets a path: interface endpoints for \`ecr.api\`, \`ecr.dkr\`, \`logs\` and \`secretsmanager\`, plus the S3 gateway endpoint (the layers come from S3), with the endpoint security group allowing 443 from the tasks.` },
    { mistake: `Reusing an \`instance\` target group from an EC2 design for an \`awsvpc\` service.`, fix: `Create the target group with \`--target-type ip\`. The type cannot be changed later; replace the group and its listener rule.` },
    { mistake: `Putting passwords and API keys in \`environment\`, where \`describe-task-definition\`, the console and anyone with read access can see them.`, fix: `Use \`secrets\` with the Secrets Manager or Parameter Store ARN and grant the execution role \`GetSecretValue\` on exactly that secret.` },
    { mistake: `Creating a service without a launch type or capacity provider strategy on a cluster that has no default strategy, and watching it wait with "no container instance met all of its requirements".`, fix: `Without either, ECS uses the EC2 launch type, and a Fargate-only cluster has no instances. Set a default capacity provider strategy on the cluster (as in the example) or pass one to the service.` }
  ],
  production: `### Least privilege per service
Give every service its own task role, and keep the execution role narrow: the managed policy plus \`GetSecretValue\` on that service's secrets only. Add \`aws:SourceAccount\` and \`aws:SourceArn\` to both trust policies, as in the example, so that no other account's ECS can use them (the confused-deputy problem from {{lesson:m02-l3}}). CloudTrail records task role sessions with the task's ARN, so you can tell which task made a call.

### Isolation
On Fargate each task has its own kernel, CPU, memory and network interface. On EC2 capacity, tasks share the instance's kernel, and a container can reach the instance's metadata service unless you block it; that is one reason teams start on Fargate.

### Addresses and subnets
Every task, every interface endpoint and the ALB take addresses from your subnets. A /24 has 251 usable addresses ({{lesson:m03-l1}}): enough for KiranaLoop now, but count the peak task number during a deployment, which can double the running tasks for a few minutes.

### Cost
ECS has no charge of its own. The bill is the capacity ({{lesson:m10-l2}}), the ALB, the endpoints or NAT gateway, and CloudWatch Logs. The four interface endpoints in two AZs cost {{cost:vpc.endpoint.interface.hour * 4 * 2 * 730}} a month before data; that is the price of private image pulls without a NAT gateway, so share them across every service in the VPC. Tag the cluster and services and use \`--propagate-tags SERVICE\` so tasks carry the tags for cost allocation.

### Operations
There is no SSH on Fargate. ECS Exec opens a shell in a running container through Systems Manager when you must look inside, and CloudTrail logs each session.`,
  deeper: `### Network modes on EC2 capacity
Tasks on EC2 instances can also use \`bridge\` (Docker's own network on the instance, with port mapping) or \`host\` (the container uses the instance's network directly). Both share the instance's network interface and security groups, which is why \`awsvpc\` is the usual choice even on EC2. The catch on EC2 is the number of network interfaces an instance type supports; **ENI trunking** (the \`awsvpcTrunking\` account setting) raises the number of \`awsvpc\` tasks per instance on supported types.

### CPU and memory at two levels
The task-level \`cpu\` and \`memory\` are what Fargate bills and enforces. Inside the task, a container can have its own \`cpu\` share, a hard \`memory\` limit (the container is stopped if it goes over) and a soft \`memoryReservation\`. For one container per task, setting only the task level is enough. For the JVM, \`-XX:MaxRAMPercentage=75\` leaves a quarter of the task's memory for metaspace, threads and the operating system, the same rule as on the \`t4g.small\`.

### What a container can learn about itself
On Fargate platform 1.4.0 ECS injects \`ECS_CONTAINER_METADATA_URI_V4\` into every container. A GET on \`$ECS_CONTAINER_METADATA_URI_V4/task\` returns the cluster, task ARN, revision, Availability Zone and network details, and \`/stats\` returns resource usage. An entrypoint script can read the AZ there and export \`AZ\` before starting Java, which replaces the IMDS lookup in the Module 5 user data.`,
  interview: {
    answer: `On ECS I describe the service in a task definition: the image, CPU and memory, ports, environment, secrets, health check and log configuration, versioned as revisions. An ECS service keeps a desired number of tasks of one revision running, replaces failed ones and registers them with a target group. Each task has two roles: the execution role, which ECS uses to pull the image, write logs and inject secrets, and the task role, which the application's SDK uses at run time. With awsvpc every task gets its own network interface, private IP and security groups, so the target group type is ip. In private subnets the tasks need endpoints for ECR, S3, Logs and Secrets Manager, or a NAT gateway, before they can even start.`,
    followups: [
      { q: 'A task stops with ResourceInitializationError and AccessDenied on GetSecretValue. What do you change?', a: 'The task execution role, not the task role: ECS fetches injected secrets with it before the container starts. I add GetSecretValue on that one secret (and kms:Decrypt if a customer managed key encrypts it), then force a new deployment.' },
      { q: 'Why does a service in a private subnet fail with CannotPullContainerError i/o timeout?', a: 'The task has no network path to ECR. It needs a NAT gateway or interface endpoints for ecr.api and ecr.dkr plus the S3 gateway endpoint for the layers, and logs and secretsmanager endpoints if it uses them, with the endpoint security group allowing 443 from the tasks.' }
    ]
  },
  recall: {
    line: 'Cluster = grouping; task definition = versioned recipe (revisions); task = running copy; service = keeps N tasks of one revision running. Execution role: ECS pulls, logs, injects secrets. Task role: your code. awsvpc: one ENI and IP per task, target type ip; private subnets need ECR, S3, Logs and Secrets Manager endpoints or NAT.',
    cards: [
      { front: 'Task execution role versus task role', back: 'Execution role: used by ECS and the Fargate agent to pull the image, create log streams and fetch injected secrets. Task role: used by the application\'s SDK through the container credentials endpoint.' },
      { front: 'What does a task in a private subnet need to start, without a NAT gateway?', back: 'Interface endpoints for ecr.api and ecr.dkr, the S3 gateway endpoint (image layers), plus logs and secretsmanager if used; private DNS on; the endpoint security group allows 443 from the tasks.' },
      { front: 'Why must the target group for a Fargate service use target type ip?', back: 'awsvpc gives each task its own network interface and private IP, so the load balancer targets addresses, not instances. The type cannot be changed after the target group is created.' }
    ]
  },
  quick: [
    { id: 'm10-l1-q1', type: 'single', stem: 'Which ECS object keeps two copies of the catalogue service running and replaces a copy that stops?', options: [
      { text: 'The ECS service', correct: true, why: 'A service maintains the desired count of tasks from one task definition revision and replaces failed tasks.' },
      { text: 'The task definition', correct: false, why: 'It is the recipe; it does not run or watch anything.' },
      { text: 'The cluster', correct: false, why: 'A cluster groups services and capacity but does not keep a count of tasks.' },
      { text: 'A standalone task started with run-task', correct: false, why: 'A standalone task runs once and is not replaced when it stops.' }
    ] },
    { id: 'm10-l1-q2', type: 'multi', stem: 'Which permissions belong on the **task execution role** of the catalogue service? (Choose two.)', options: [
      { text: 'Pulling the image from the ECR repository kl-catalogue', correct: true, why: 'ECS and the Fargate agent pull the image before the container exists.' },
      { text: 'secretsmanager:GetSecretValue on kl/catalogue/price-feed, injected through secrets', correct: true, why: 'ECS reads injected secrets with the execution role at start-up.' },
      { text: 's3:GetObject on the product-images bucket, called by the Java code', correct: false, why: 'Calls made by your code use the task role.' },
      { text: 'dynamodb:Query on kl-orders, called by the Java code', correct: false, why: 'Also a run-time call by the application: task role.' }
    ] },
    { id: 'm10-l1-q3', type: 'short', stem: 'What value of `--target-type` must the load balancer target group use for a service whose tasks use the awsvpc network mode?', accept: ['ip', 're:^--target-type\\s+ip$', 're:^ip addresses?$'], explain: 'Each awsvpc task has its own network interface and private IP, so targets are IP addresses. The instance target type is rejected.' }
  ],
  refs: [
    { title: 'Amazon ECS task definitions (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definitions.html' },
    { title: 'Amazon ECS task execution IAM role (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_execution_IAM_role.html' },
    { title: 'Amazon ECS task networking for Fargate (Amazon ECS Developer Guide)', url: 'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/fargate-task-networking.html' }
  ]
}]);
