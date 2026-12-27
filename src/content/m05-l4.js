/* Lesson 5.4: Auto Scaling groups and placement (launch templates, EC2 versus ELB health checks, target
   tracking, step, scheduled and predictive scaling, warm pools, lifecycle hooks, instance refresh,
   placement groups and AZ balance). */
COURSE.addLessons('m05', [{
  id: 'm05-l4',
  num: '5.4',
  title: 'Auto Scaling groups and placement',
  minutes: 60,
  label: 'Core',
  prereqs: ['m05-l1', 'm04-l2'],
  exam: ['2.1', '2.2', '3.2'],
  simple: `An Auto Scaling group keeps a set of identical instances running, all launched from one launch template and spread across Availability Zones. It replaces any instance that fails its health checks, and it adds or removes instances as load changes, following the scaling policies you give it. To ship a new version you create a new template version and let an instance refresh replace the instances a few at a time while the load balancer keeps serving.`,
  analogy: {
    text: `Think of the delivery desk at the KiranaLoop distribution centre DS-HYD-0007. The shift manager keeps a roster: at least two riders on duty, never more than four, all trained from the same handbook. If a rider falls ill, a substitute is called in. Before the 5:30 pm rush the manager rosters an extra rider, and if orders still pile up at the counter, more are called. When the handbook changes, riders are retrained one at a time, so deliveries never stop.`,
    limit: `Riders remember yesterday's shortcuts; an instance in the group must remember nothing, because whatever it writes to its own disk disappears when the group replaces it.`
  },
  how: [
    `### One recipe, many versions: the launch template
A {{term:launch template}} holds everything EC2 needs to start an instance: the AMI ID, instance type, security groups, IAM instance profile, {{term:user data}}, metadata options ({{term:IMDSv2}} required, from {{lesson:m05-l1}}), volumes and tags. Every change creates a new numbered version, and a version never changes once created. A group can follow \`$Default\`, \`$Latest\` or a version number. Pin the number. Otherwise a version that someone creates to test an idea reaches the fleet at the next scale-out, and automatic rollback (below) refuses \`$Latest\`, \`$Default\` and an image ID that resolves an SSM parameter. So read \`/aws/service/ami-amazon-linux-latest/…\` once and write the literal AMI ID into each version. Launch configurations, the older alternative, get no new features; use templates.

### The group: capacity, Availability Zones and health
An {{term:Auto Scaling group}} keeps its instance count between a **minimum** and a **maximum**, at the **desired capacity** its policies choose. Give it a private subnet in each AZ and it launches into them in turn, keeping the AZs even. If one AZ cannot take a launch, the default distribution, **balanced best effort**, launches in another; **balanced only** keeps retrying the same AZ, for quorum systems that must stay even. When AZs drift apart, rebalancing launches new instances before it terminates old ones.

Health checks decide when an instance is replaced:

- **EC2 status checks** are always on. They catch failed hardware, a broken operating system or an instance that stopped running, but not a Java process that crashed or hung on a running instance.
- **ELB health checks** are opt-in (health check type \`ELB\`). The group then also trusts the target group's {{term:health check}} from {{lesson:m04-l2}}: a target the ALB marks unhealthy is terminated and replaced. Amazon EBS, VPC Lattice and your own \`set-instance-health\` calls can report failures too.
- The **health check grace period** ignores failed ELB checks while a new instance starts. It is 300 seconds by default in the console but 0 from the CLI and SDKs, which kills a JVM that needs a minute before it ever serves a request.
- **Replacement is paced.** An instance that stopped running is replaced at once. Other unhealthy instances are replaced in batches of up to 10% of the desired capacity by default, and when the load balancer reports every instance unhealthy together, the group marks even fewer unhealthy at a time, so a broken check does not terminate the whole group in one go.`,
    { type: 'diagram', id: 'm05-l4-d1', title: 'kl-catalogue-asg behind kl-alb, across two AZs', desc: 'Store apps send HTTPS requests to the Application Load Balancer kl-alb, which forwards them on port 8080 to catalogue instances in private subnets in ap-south-1a and ap-south-1b and health-checks each one with GET /health. The Auto Scaling group kl-catalogue-asg (minimum 2, desired 2, maximum 4) launches instances from a pinned version of the launch template kl-catalogue-lt. Its scaling policies (target tracking on CPU and a scheduled action for the evening rush) only set the desired capacity. A new instance in ap-south-1b waits in Pending:Wait until its launch lifecycle hook completes; the group can instead wake a stopped, already initialised instance from the warm pool. An instance that fails the ALB health check is terminated and replaced because the group uses ELB health checks.', w: 5, h: 3,
      groups: [
        { label: 'ap-south-1a · private 10.20.10.0/24', from: [2, 0], to: [2, 1], kind: 'az' },
        { label: 'ap-south-1b · private 10.20.11.0/24', from: [3, 0], to: [3, 1], kind: 'az' }
      ],
      nodes: [
        { id: 'users', label: 'Store apps', sub: 'ST-PUN-0042 and 19,999 more', icon: 'users', at: [0, 0] },
        { id: 'alb', label: 'kl-alb', sub: 'health check GET /health', icon: 'lb', at: [1, 0] },
        { id: 'ia', label: 'Catalogue · 1a', sub: 'version 1 · InService', icon: 'instance', at: [2, 0], tone: 'ok' },
        { id: 'ib', label: 'Catalogue · 1b', sub: 'version 1 · InService', icon: 'instance', at: [3, 0], tone: 'ok' },
        { id: 'warm', label: 'Warm pool', sub: 'Stopped, already initialised', icon: 'instance', at: [2, 1], tone: 'muted' },
        { id: 'inew', label: 'New instance · 1b', sub: 'Pending:Wait (launch hook)', icon: 'instance', at: [3, 1], tone: 'accent' },
        { id: 'lt', label: 'kl-catalogue-lt', sub: 'launch template, pinned version', icon: 'file', at: [4, 0] },
        { id: 'asg', label: 'kl-catalogue-asg', sub: 'min 2 · desired 2 · max 4', icon: 'asg', at: [4, 1] },
        { id: 'pol', label: 'Scaling policies', sub: 'CPU 50% + 17:30 IST schedule', icon: 'alarm', at: [4, 2] }
      ],
      edges: [
        { from: 'users', to: 'alb', label: 'HTTPS' },
        { from: 'alb', to: 'ia', label: '8080' }, { from: 'alb', to: 'ib' },
        { from: 'lt', to: 'asg', label: 'version 1' },
        { from: 'pol', to: 'asg', label: 'desired capacity' },
        { from: 'asg', to: 'inew', label: 'launches' },
        { from: 'warm', to: 'inew', label: 'or wakes', style: 'dashed' }
      ] },
    `### Scaling policies
Policies only change the desired capacity; the group then launches or terminates instances to match it.`,
    { type: 'table', caption: 'Ways to change the desired capacity of kl-catalogue-asg', head: ['Option', 'How it decides', 'KiranaLoop use'], rows: [
      ['{{term:target tracking scaling}}', 'You choose a metric and a target, such as average CPU 50%. The group creates and manages two CloudWatch alarms (never edit them) and adds capacity roughly in proportion to the overshoot; it scales in more slowly.', 'The default: CPU 50%, or `ALBRequestCountPerTarget` once a load test shows how many requests one instance serves.'],
      ['Step scaling', 'You create the alarm; the policy adds or removes a set number of instances for each band of breach, for example +1 at 0–20 points over and +2 beyond.', 'When small and large breaches need different responses.'],
      ['Scheduled', 'A cron expression in a time zone sets the minimum, maximum or desired capacity at fixed times.', '`30 17 * * *` in `Asia/Kolkata`: minimum 3 before the evening rush, back to 2 at 22:30.'],
      ['Predictive', 'Learns daily and weekly patterns from at least 24 hours of a metric (two weeks is better) and forecasts each hour of the next 48 hours, refreshed every 6 hours. It launches ahead of the forecast but never scales in.', 'Run it in forecast-only mode for two weeks, compare the forecast with real rushes, then switch to forecast and scale.']
    ] },
    `When several policies are active, the group follows the one that asks for the most capacity: it scales out if any policy says so, and scales in only when all agree. Target tracking needs a metric that falls as instances are added, so average CPU and requests per target work, while the ALB's total request count and its latency do not. EC2 publishes CPU every five minutes unless the launch template turns on detailed monitoring (every minute). Set the group's **default instance warmup** to the time a new instance needs before its metrics mean something; for a JIT-compiled Java service that is longer than its start-up. Until it ends, the instance is left out of the average and scale-in waits.

### Lifecycle hooks and warm pools
A {{term:lifecycle hook}} parks an instance in \`Pending:Wait\` at launch or \`Terminating:Wait\` at termination, for one hour by default, until something calls \`complete-lifecycle-action\` with \`CONTINUE\` or \`ABANDON\`. The catalogue's user data makes that call itself once \`localhost:8080/health\` answers, so no instance enters service half-started and the grace period can stay short. At termination the hook gives the instance time to ship its last logs; the ALB's deregistration delay has already drained in-flight requests.

A {{term:warm pool}} holds instances that have already booted and run their user data, parked \`Stopped\` (you pay for their EBS volumes, not for compute), \`Hibernated\` or \`Running\`. On scale-out the group starts one of them instead of building a new instance, which saves most of a Java service's start-up time. Warm pools do not work with Spot Instances or weighted mixed-instance groups, and an instance entering the pool is stopped without waiting for long user data, so let a launch hook mark the end of initialisation.

### Shipping a version: instance refresh
An {{term:instance refresh}} replaces instances in rolling batches until every instance matches a desired configuration, usually a new template version. Two preferences set the pace, both as a share of desired capacity. The **minimum healthy percentage** (default 90%) must stay in service; the **maximum healthy percentage** (default 100%, up to 200%) caps how far the group may grow meanwhile. With 100% and 150% on a two-instance group, each new instance launches, passes its health checks and warms up before an old one is drained, so capacity never drops. **Skip matching** leaves instances already on the target alone, **checkpoints** pause at chosen percentages, and a CloudWatch alarm such as ALB 5xx can fail the refresh, after which **auto rollback** returns the group to the previous version.`,
    { type: 'diagram', kind: 'sequence', id: 'm05-l4-d2', title: 'One replacement in an instance refresh (minimum 100%, maximum 150%)', desc: 'You start an instance refresh towards launch template version 2. The group launches one new instance from version 2, so it briefly runs three. The new instance waits in Pending:Wait while its user data installs Java and starts the JAR, then calls complete-lifecycle-action with CONTINUE. The group registers it with kl-alb, whose health check gets 200 from /health. After the default instance warmup, the group deregisters one version 1 instance; the ALB stops sending it new requests and lets in-flight ones finish during the deregistration delay. The old instance passes through its termination hook and is terminated. The group repeats this for the next version 1 instance, and reports Successful at 100%. If the 5xx alarm goes into ALARM during the refresh, the refresh fails and auto rollback restores version 1.',
      actors: ['You', 'kl-catalogue-asg', 'New instance (v2)', 'kl-alb', 'Old instance (v1)'],
      steps: [
        { from: 0, to: 1, label: 'start-instance-refresh → version 2' },
        { from: 1, to: 2, label: 'launch from version 2 (3 instances now)' },
        { note: 'Pending:Wait: user data installs Java, starts the JAR', at: 2 },
        { from: 2, to: 1, label: 'complete-lifecycle-action CONTINUE' },
        { from: 1, to: 3, label: 'register target' },
        { from: 3, to: 2, label: 'GET /health → 200, healthy' },
        { note: 'default instance warmup', at: 1 },
        { from: 1, to: 3, label: 'deregister one v1 target' },
        { from: 3, to: 4, label: 'no new requests; in-flight ones finish', style: 'dashed' },
        { from: 1, to: 4, label: 'Terminating:Wait, then terminate' },
        { note: 'repeat for the next v1 instance; 5xx alarm → rollback', at: 1 },
        { from: 1, to: 0, label: 'Successful, 100%', style: 'dashed' }
      ] },
    `### Placement groups, and why most fleets need none
Spreading across AZs protects against the largest common failure. A {{term:placement group}} controls placement inside an AZ:`,
    { type: 'table', caption: 'Placement strategies', head: ['Strategy', 'What EC2 does', 'Limits', 'Typical use'], rows: [
      ['Cluster', 'Packs instances close together in one AZ', 'One AZ; one instance type recommended; up to 10 Gbps per flow between members; no burstable or M7i-flex types', 'HPC and tightly coupled jobs'],
      ['Partition', 'Divides instances into partitions that share no racks', 'Up to 7 partitions per AZ; instances limited only by account quotas', 'Kafka, Cassandra and HDFS, which place replicas by partition'],
      ['Spread', 'Puts each instance on its own rack', 'Up to 7 running instances per AZ per group', 'A handful of critical instances, such as a three-node coordination cluster']
    ] },
    `A group can launch into a placement group, but a spread group stops it at the eighth instance in an AZ, and a cluster group ties the whole fleet to one AZ. The catalogue fleet uses none.`
  ],
  examples: [
    {
      title: 'Build the catalogue fleet: template, group, hooks and policies',
      intro: `Against AWS Emulator, which implements launch templates and Auto Scaling, including lifecycle hooks, scaling policies and the CloudWatch alarms that target tracking creates. These are the commands of the lab, except that the lab's base-cdk stack creates kl-vpc, the subnets, kl-app-sg and the target group, so step 2 makes stand-ins for them and for the instance profile kl-app-role (the emulator checks that the profile exists). The emulator runs no real instances, so nothing boots: where an instance would call \`complete-lifecycle-action\` from its user data, you make the call yourself. The first tab is the user data (it reads the artifact bucket from {{term:Parameter Store}}, see {{lesson:m05-l3}}); the run checks its syntax with \`bash -n\`.`,
      tabs: [
        { label: 'user-data.sh', lang: 'bash', file: 'user-data.sh', code: `#!/bin/bash
# kl-catalogue user data. cloud-init runs it once, as root, at first boot.
set -euo pipefail
APP_VERSION=1.4.0
export AWS_DEFAULT_REGION=ap-south-1

dnf install -y java-25-amazon-corretto-headless
BUCKET=$(aws ssm get-parameter --name /kl/catalogue/artifact-bucket --query Parameter.Value --output text)
mkdir -p /opt/kl
aws s3 cp "s3://$BUCKET/kl-catalogue-$APP_VERSION.jar" /opt/kl/kl-catalogue.jar

# IMDSv2: get a session token first, then read the instance ID and AZ
TOKEN=$(curl -sf -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 300')
imds() { curl -sf -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/$1"; }
INSTANCE_ID=$(imds instance-id)
AZ=$(imds placement/availability-zone)

cat > /etc/systemd/system/kl-catalogue.service <<EOF
[Unit]
Description=KiranaLoop catalogue service $APP_VERSION
After=network-online.target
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

# Report ready only when the service answers locally; give up after two minutes
RESULT=ABANDON
for attempt in $(seq 1 60); do
  if curl -sf http://localhost:8080/health > /dev/null; then RESULT=CONTINUE; break; fi
  sleep 2
done
aws autoscaling complete-lifecycle-action --auto-scaling-group-name kl-catalogue-asg \\
  --lifecycle-hook-name kl-launch-ready --instance-id "$INSTANCE_ID" --lifecycle-action-result "$RESULT"` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. The latest AL2023 arm64 AMI, written into the template as a literal ID
AMI_ID=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --query Parameter.Value --output text)
aws ec2 describe-images --image-ids "$AMI_ID" --query 'Images[0].[ImageId,Architecture,Name]' --output text
# 2. Stand-ins for what base-cdk creates in the lab
VPC_ID=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
APP_A=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.10.0/24 --availability-zone ap-south-1a --query Subnet.SubnetId --output text)
APP_B=$(aws ec2 create-subnet --vpc-id "$VPC_ID" --cidr-block 10.20.11.0/24 --availability-zone ap-south-1b --query Subnet.SubnetId --output text)
SG_ID=$(aws ec2 create-security-group --group-name kl-app-sg --description "8080 from kl-alb-sg only" --vpc-id "$VPC_ID" --query GroupId --output text)
TG_ARN=$(aws elbv2 create-target-group --name kl-catalogue-tg --protocol HTTP --port 8080 --vpc-id "$VPC_ID" --health-check-path /health --query 'TargetGroups[0].TargetGroupArn' --output text)
aws iam create-role --role-name kl-app-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' > /dev/null
aws iam create-instance-profile --instance-profile-name kl-app-role > /dev/null
aws iam add-role-to-instance-profile --instance-profile-name kl-app-role --role-name kl-app-role
# 3. Launch template version 1
bash -n user-data.sh && echo "user-data.sh: syntax OK"
jq -n --arg ami "$AMI_ID" --arg sg "$SG_ID" --arg ud "$(base64 -w0 user-data.sh)" '{
  ImageId: $ami, InstanceType: "t4g.small", SecurityGroupIds: [$sg],
  IamInstanceProfile: {Name: "kl-app-role"}, UserData: $ud, Monitoring: {Enabled: true},
  MetadataOptions: {HttpTokens: "required", HttpPutResponseHopLimit: 1},
  TagSpecifications: [{ResourceType: "instance", Tags: [{Key: "project", Value: "kiranaloop"}, {Key: "lab", Value: "m05"}]}]
}' > lt-v1.json
aws ec2 create-launch-template --launch-template-name kl-catalogue-lt --version-description "kl-catalogue 1.4.0" \\
  --launch-template-data file://lt-v1.json --query 'LaunchTemplate.[LaunchTemplateName,LatestVersionNumber]' --output text
# 4. The group: two AZs, ELB health checks, a launch hook and a termination hook
aws autoscaling create-auto-scaling-group --auto-scaling-group-name kl-catalogue-asg \\
  --launch-template LaunchTemplateName=kl-catalogue-lt,Version=1 \\
  --min-size 2 --max-size 4 --desired-capacity 2 --vpc-zone-identifier "$APP_A,$APP_B" \\
  --target-group-arns "$TG_ARN" --health-check-type ELB --health-check-grace-period 60 --default-instance-warmup 120 \\
  --lifecycle-hook-specification-list \\
    LifecycleHookName=kl-launch-ready,LifecycleTransition=autoscaling:EC2_INSTANCE_LAUNCHING,HeartbeatTimeout=300,DefaultResult=ABANDON \\
    LifecycleHookName=kl-drain,LifecycleTransition=autoscaling:EC2_INSTANCE_TERMINATING,HeartbeatTimeout=120,DefaultResult=CONTINUE \\
  --tags Key=project,Value=kiranaloop,PropagateAtLaunch=true Key=lab,Value=m05,PropagateAtLaunch=true
sleep 2
aws autoscaling describe-auto-scaling-instances --query 'AutoScalingInstances[].[InstanceId,AvailabilityZone,LifecycleState,LaunchTemplate.Version]' --output text
# 5. Play the instances' part: each reports ready, as its user data would
for ID in $(aws autoscaling describe-auto-scaling-instances --query "AutoScalingInstances[?LifecycleState=='Pending:Wait'].InstanceId" --output text); do
  aws autoscaling complete-lifecycle-action --auto-scaling-group-name kl-catalogue-asg --lifecycle-hook-name kl-launch-ready --lifecycle-action-result CONTINUE --instance-id "$ID"
done
sleep 2
aws autoscaling describe-auto-scaling-instances --query 'AutoScalingInstances[].[InstanceId,AvailabilityZone,LifecycleState,HealthStatus]' --output text
# 6. Target tracking on average CPU, and the two alarms the group creates for it
aws autoscaling put-scaling-policy --auto-scaling-group-name kl-catalogue-asg --policy-name kl-cpu-50 --policy-type TargetTrackingScaling \\
  --target-tracking-configuration '{"PredefinedMetricSpecification":{"PredefinedMetricType":"ASGAverageCPUUtilization"},"TargetValue":50}' \\
  --query 'Alarms[].AlarmName' --output text
aws cloudwatch describe-alarms --alarm-name-prefix TargetTracking-kl-catalogue-asg \\
  --query 'MetricAlarms[].[MetricName,ComparisonOperator,Threshold,Period,EvaluationPeriods]' --output text
# 7. The evening rush, in India time
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name kl-catalogue-asg --scheduled-action-name kl-evening-rush --recurrence "30 17 * * *" --time-zone Asia/Kolkata --min-size 3
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name kl-catalogue-asg --scheduled-action-name kl-after-rush --recurrence "30 22 * * *" --time-zone Asia/Kolkata --min-size 2
aws autoscaling describe-scheduled-actions --auto-scaling-group-name kl-catalogue-asg \\
  --query 'ScheduledUpdateGroupActions[].[ScheduledActionName,Recurrence,TimeZone,MinSize,StartTime]' --output text`, run: { id: 'm05-l4-fleet', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `Notice four things. The template holds a literal AMI ID (the emulator's IDs are its own; in AWS the name tells you the AL2023 build), so version 1 means the same image forever. The two instances landed one per AZ and sat in \`Pending:Wait\` until the hook completed; only then did they become \`InService\`. The target tracking policy created a high alarm (above 50 for 3 one-minute periods) and a low alarm (below 45 for 15 periods): scale-out reacts in about three minutes, scale-in waits a quarter of an hour. The scheduled actions are stored in \`Asia/Kolkata\`, and \`StartTime\` shows the next run in UTC (17:30 IST is 12:00 UTC).`
    },
    {
      title: 'Roll out version 1.5.0 with an instance refresh',
      intro: `The same emulator session, continuing from the fleet above. Version 2 of the template changes one line of the user data. The refresh launches before it terminates (minimum 100%, maximum 150%), skips instances already on version 2, and rolls back by itself if the 5xx alarm fires. The loop plays the instances' part again: it completes the launch hook for each new instance, the termination hook for each old one, and prints every change in the refresh status.`,
      tabs: [
        { label: 'prefs.json', lang: 'json', file: 'prefs.json', code: `{
  "MinHealthyPercentage": 100,
  "MaxHealthyPercentage": 150,
  "SkipMatching": true,
  "AutoRollback": true,
  "AlarmSpecification": { "Alarms": ["kl-catalogue-5xx"] }
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. Version 2: the same template with APP_VERSION=1.5.0 in the user data
sed 's/^APP_VERSION=1.4.0$/APP_VERSION=1.5.0/' user-data.sh > user-data-v2.sh
bash -n user-data-v2.sh && grep '^APP_VERSION' user-data-v2.sh
aws ec2 create-launch-template-version --launch-template-name kl-catalogue-lt --source-version 1 --version-description "kl-catalogue 1.5.0" \\
  --launch-template-data "{\\"UserData\\":\\"$(base64 -w0 user-data-v2.sh)\\"}" --query 'LaunchTemplateVersion.[VersionNumber,VersionDescription]' --output text
# 2. The alarm that stops a bad rollout: target 5xx responses on the ALB in 2 of 3 minutes
aws cloudwatch put-metric-alarm --alarm-name kl-catalogue-5xx --namespace AWS/ApplicationELB --metric-name HTTPCode_Target_5XX_Count \\
  --dimensions Name=LoadBalancer,Value=app/kl-alb/50dc6c495c0c9188 --statistic Sum --period 60 --evaluation-periods 3 --datapoints-to-alarm 2 \\
  --threshold 0 --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching
# 3. Refresh towards version 2 (a pinned number, so auto rollback is allowed)
aws autoscaling start-instance-refresh --auto-scaling-group-name kl-catalogue-asg \\
  --desired-configuration '{"LaunchTemplate":{"LaunchTemplateName":"kl-catalogue-lt","Version":"2"}}' --preferences file://prefs.json
# 4. Play the instances' part and print each change of status
LAST=""
for i in $(seq 1 90); do
  for ID in $(aws autoscaling describe-auto-scaling-instances --query "AutoScalingInstances[?LifecycleState=='Pending:Wait'].InstanceId" --output text); do
    aws autoscaling complete-lifecycle-action --auto-scaling-group-name kl-catalogue-asg --lifecycle-hook-name kl-launch-ready --lifecycle-action-result CONTINUE --instance-id "$ID" && echo "  $ID reported ready"
  done
  for ID in $(aws autoscaling describe-auto-scaling-instances --query "AutoScalingInstances[?LifecycleState=='Terminating:Wait'].InstanceId" --output text); do
    aws autoscaling complete-lifecycle-action --auto-scaling-group-name kl-catalogue-asg --lifecycle-hook-name kl-drain --lifecycle-action-result CONTINUE --instance-id "$ID" && echo "  $ID drained"
  done
  NOW=$(aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg --query 'InstanceRefreshes[0].[Status,PercentageComplete]' --output text)
  if [ "$NOW" != "$LAST" ]; then echo "refresh: $NOW"; LAST="$NOW"; fi
  case "$NOW" in Successful*|Failed*|Cancelled*|RollbackSuccessful*|RollbackFailed*) break ;; esac
  sleep 2
done
# 5. Every instance on version 2, and the history that explains how it got there
aws autoscaling describe-auto-scaling-instances --query 'AutoScalingInstances[].[InstanceId,AvailabilityZone,LifecycleState,LaunchTemplate.Version]' --output text
aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg --query 'Activities[].[Description]' --output text`, run: { id: 'm05-l4-refresh', env: 'emulator', transcript: true, timeout: 480 } }
      ],
      after: `Read the order of events: each version 2 instance reported ready before a version 1 instance was drained, so the group never had fewer than two instances in service, and the refresh reported \`Successful\` only after the last new instance's warmup. The activity history (newest first) is the record to check after a real refresh; the lab's Done criterion uses it. One result differs from AWS: the emulator put both new instances in ap-south-1a. AWS keeps the AZs balanced, and when they drift, rebalancing launches in the short AZ before it terminates in the long one; check the AZ column after every refresh all the same. Had the 5xx alarm gone into \`ALARM\`, the status would have moved to \`RollbackInProgress\` and the group would have relaunched version 1.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: 'kl-catalogue-asg has a target tracking policy for average CPU 50%. Three instances are running at 80% average CPU and the load stays there. Roughly what desired capacity will target tracking set?', options: [
      { text: '4', correct: false, why: 'Four instances would carry the load at about 60% CPU (3 × 80 ÷ 4), still above the target.' },
      { text: '5', correct: true, why: 'Target tracking scales roughly in proportion: 3 × 80 ÷ 50 = 4.8, rounded up to 5, which brings the average to about 48%.' },
      { text: '6', correct: false, why: 'Six would give about 40%. Target tracking aims at the target, not below it, and it rounds up only to the next whole instance.' },
      { text: '4, because target tracking adds one instance at a time', correct: false, why: 'That is closer to simple scaling. Target tracking computes the capacity it needs from how far the metric is above the target.' }
    ] },
    { type: 'widget', widget: 'vpc-trace', preset: 'sg-healthcheck-block', prompt: 'The activity history of kl-catalogue-asg shows a new instance launched and terminated every few minutes, each time because of an ELB health check failure, yet the instances\' own logs show the service started. Trace the health check from kl-alb to an app instance on port 8080 and find the hop that blocks it. Then explain why the group keeps replacing instances.', model: 'The route tables and network ACLs let the packet through, but kl-app-sg has no inbound rule for TCP 8080 from kl-alb-sg, so every health check times out and each target becomes unhealthy. Because the group uses ELB health checks, it terminates each unhealthy instance after the grace period and launches a replacement, which fails the same way: a replacement loop. The fix is an inbound rule on kl-app-sg for TCP 8080 with source kl-alb-sg. A longer grace period would only slow the loop down.' },
    { type: 'order', prompt: 'The refresh in the second example runs with minimum 100%, maximum 150%, two instances and a launch hook. Put the steps of one replacement in order.', items: [
      'The group launches one instance from template version 2, so it briefly has three',
      'The new instance waits in Pending:Wait while its user data starts the JAR',
      'The user data calls complete-lifecycle-action with CONTINUE once /health answers',
      'The instance is registered with kl-catalogue-tg and passes the ALB health check',
      'The default instance warmup ends',
      'One version 1 instance is deregistered, drained and terminated'
    ], explain: 'With minimum 100% the group may not drop below two healthy instances, and with maximum 150% it may grow to three, so it must launch first. A launching instance is registered with the load balancer after its launch hook completes and before it enters InService. The refresh then waits for the instance warmup before it replaces the next instance, and termination goes through deregistration (connection draining) and the termination hook.' }
  ],
  mistakes: [
    { mistake: 'Leaving the health check type at `EC2` for a group behind an ALB. A JVM that runs out of memory leaves a running instance; the ALB stops routing to it, but the group never replaces it, so the fleet quietly runs one instance short.', fix: 'Set `--health-check-type ELB` on every group that serves through a load balancer, and alarm on `UnHealthyHostCount` so you see failures even while replacement works.' },
    { mistake: 'Creating the group from the CLI without `--health-check-grace-period`. The CLI default is 0, so each new instance fails its first ALB checks while the JVM starts, and is terminated before it ever serves: a replacement loop.', fix: 'Set a grace period that covers start-up (or use a launch lifecycle hook that completes only when `/health` answers), and set `--default-instance-warmup` so scaling ignores the cold instance.' },
    { mistake: 'A deep `/health` that also checks the database. During a database failover every target fails at once, and with ELB health checks the group starts replacing instances that were fine. It slows down when every target is unhealthy rather than terminating the whole group, but a 30-second blip still becomes a long stretch of cold starts and lost capacity.', fix: 'Keep the load balancer health check shallow: the process is up and can serve. Report dependency health in metrics and logs, not in the check that decides termination ({{lesson:m04-l2}}).' },
    { mistake: 'Pointing the group at `$Latest` with an image ID of `resolve:ssm:/aws/service/ami-amazon-linux-latest/…` in the template. A test version or a new AMI reaches production at the next scale-out, and auto rollback refuses to run.', fix: 'Pin a version number and a literal AMI ID in each version. Roll forward with an instance refresh to the new number, with auto rollback and a 5xx alarm.' },
    { mistake: 'A scheduled action that raises the minimum for the evening rush with no action that lowers it again, so three instances run all night, every night.', fix: 'Pair each raise with a matching lower (17:30 and 22:30 in `Asia/Kolkata` here) and check `describe-scheduled-actions` after every change.' }
  ],
  production: [
    `**Cost.** The Auto Scaling group itself is free. You pay for the instances, their EBS volumes, the ALB, and detailed monitoring, which bills each instance's one-minute metrics at the custom-metric rate. Stopped instances in a warm pool cost their EBS volumes (and any public IPv4 address). Size for losing an AZ: with two AZs and a 50% CPU target, the survivors run near 100% until replacements launch in the healthy AZ. If that is too tight, add a third AZ rather than raising every instance's size.

**Security.** The launch template is the security baseline of the whole fleet: IMDSv2 required with a hop limit of 1, no key pair, the instance profile kl-app-role with least privilege (for the hook, \`autoscaling:CompleteLifecycleAction\` on this group's ARN only), and kl-app-sg open only to kl-alb-sg. Change it through a new version and a refresh, never by hand on a running instance.

**Operations.** The activity history records why every instance was launched or terminated; send Auto Scaling events to EventBridge, turn on group metrics and alarm when \`GroupInServiceInstances\` stays below the minimum. Pair every refresh with the 5xx alarm and auto rollback, and keep the old template version until the new one has run a full evening rush.`,
    { type: 'widget', widget: 'cost-estimator', preset: 'm05-asg-lab', caption: 'The lab\'s ALB and two to four small instances: the cost per day, week and month if you forget to clean up.' }
  ],
  deeper: `### What target tracking does under the hood
The policy owns two alarms. In the run above the high alarm needs 3 one-minute periods above 50 and the low alarm 15 periods below 45; AWS creates, tunes and may replace them, which is why you never edit them. The new desired capacity is roughly the current capacity times the metric divided by the target, rounded up, which is why the metric must fall in proportion as instances are added. For faster reactions there is a high-resolution CPU metric (\`ASGAverageCPUUtilizationHighResolution\`), published at intervals of seconds once the launch template enables it.

### Group-wide replacement rules
An **instance maintenance policy** sets minimum and maximum healthy percentages on the group itself, and they become the defaults for every refresh. **Maximum instance lifetime** replaces any instance older than a limit you set (at least a day), which forces regular rotation onto patched AMIs. A refresh can also use **root volume replacement**, which swaps only the root volume and keeps the instance, with its own lifecycle hook states.

### Predictive scaling details
In forecast-and-scale mode, \`SchedulingBufferTime\` launches instances a set number of seconds before each forecast hour, so a slow-starting JVM is ready when the load arrives. \`MaxCapacityBreachBehavior\` can raise the maximum when the forecast exceeds it, but the raised maximum stays until you lower it by hand. A forecast assumes all instances have equal capacity, so treat it with care in a mixed-instance group whose types differ in size.`,
  interview: {
    answer: `To run a Java service on EC2, I'd use an Auto Scaling group across at least two AZs behind an ALB, with ELB health checks, so the group replaces instances whose application fails, not only broken hardware. The launch template pins a literal AMI ID, requires IMDSv2 and has no SSH key; user data starts the JAR and completes a launch lifecycle hook only when /health answers. Target tracking on CPU or requests per target handles surprises, and a scheduled action prepares for the evening rush. To deploy, I create a new template version and run an instance refresh at minimum 100% and maximum 150% healthy, with a 5xx alarm and auto rollback, so capacity never drops and a bad build reverses itself.`,
    followups: [
      { q: 'Why not keep the default EC2 health check type?', a: 'EC2 status checks only see the hardware, the hypervisor and the operating system. A JVM that is out of memory or deadlocked runs on a healthy instance; the ALB stops routing to it, but the group never replaces it, so you silently lose capacity. ELB health checks close that gap.' },
      { q: 'New instances are terminated a minute after launch, again and again. Where do you look?', a: 'The activity history gives the cause. Then I compare the grace period with the JVM\'s start-up time, check the target group\'s health check path and port, check that kl-app-sg allows 8080 from kl-alb-sg (the usual culprit), read /var/log/cloud-init-output.log through Session Manager for user data errors, and check whether the launch hook times out with ABANDON.' }
    ]
  },
  recall: {
    line: 'Pin the template version, use ELB health checks with a launch hook, combine target tracking with a schedule, and ship with an instance refresh at 100/150 with rollback.',
    cards: [
      { front: 'EC2 versus ELB health check type in an Auto Scaling group', back: 'EC2 status checks are always on and see hardware, the OS and the running state. ELB is opt-in and also replaces instances the target group marks unhealthy, so a dead JVM gets replaced.' },
      { front: 'Health check grace period defaults', back: '300 seconds in the console, 0 from the CLI and SDKs. With a launch lifecycle hook it can stay short.' },
      { front: 'Instance refresh settings that launch before terminating', back: 'Minimum healthy 100% and maximum healthy above 100% (up to 200%). The defaults are 90% and 100%.' },
      { front: 'Spread, partition and cluster placement groups', back: 'Spread: each instance on its own rack, at most 7 running per AZ. Partition: up to 7 rack-isolated partitions per AZ. Cluster: one AZ, lowest latency between members.' }
    ]
  },
  quick: [
    { id: 'm05-l4-q1', type: 'single', stem: 'The catalogue service\'s Java process hangs, but the instance keeps running. The group behind kl-alb uses the default health check type. What happens?', options: [
      { text: 'The ALB stops sending the instance requests, but the group keeps it, so the fleet runs one instance short until someone acts', correct: true, why: 'With the EC2 type only status checks count, and they pass on a running instance. The ALB health check fails, which removes the target from rotation but does not trigger a replacement.' },
      { text: 'The group replaces it within a few minutes because the EC2 status checks fail', correct: false, why: 'Status checks test the hardware, hypervisor and operating system, not your process. They keep passing.' },
      { text: 'The group replaces it as soon as the health check grace period ends', correct: false, why: 'The grace period only delays action on failed health checks of the types the group uses; with the EC2 type there is no failed check to act on.' }
    ] },
    { id: 'm05-l4-q2', type: 'multi', stem: 'Which instance refresh preferences make a two-instance group launch each replacement before it terminates an old instance? Select all that apply.', options: [
      { text: 'MinHealthyPercentage 100', correct: true, why: 'The group may not drop below two healthy instances, so it cannot terminate first.' },
      { text: 'MaxHealthyPercentage 150', correct: true, why: 'This lets the group grow to three instances during the refresh, which it needs in order to launch first. Without room above 100%, minimum 100% could not be met.' },
      { text: 'SkipMatching true', correct: false, why: 'Skip matching only leaves instances that already match the desired configuration alone; it does not change the order of launch and termination.' },
      { text: 'CheckpointPercentages [50, 100]', correct: false, why: 'Checkpoints pause the refresh at those percentages for verification; they do not decide whether launch or termination comes first.' }
    ] },
    { id: 'm05-l4-q3', type: 'short', stem: 'Which placement strategy splits instances into groups that share no racks, with up to seven per Availability Zone, so that Cassandra or Kafka can place replicas on separate hardware?', accept: ['partition', 're:^partition( placement( group)?)?$'], explain: 'A partition placement group gives each partition its own racks, up to seven partitions per AZ, and tells topology-aware software which partition each instance is in. Spread also uses separate racks, but per instance and with at most seven running instances per AZ.' }
  ],
  refs: [
    { title: 'Health checks for instances in an Auto Scaling group (Amazon EC2 Auto Scaling User Guide)', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-health-checks.html' },
    { title: 'Understand the default values for an instance refresh (Amazon EC2 Auto Scaling User Guide)', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/understand-instance-refresh-default-values.html' },
    { title: 'Placement strategies for your placement groups (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/placement-strategies.html' }
  ]
}]);
