/* Module 5 wrap: the ec2 reference cheat sheet, module quiz, summary and references, the weekly review of
   Modules 3 to 5, and the Phase 2 checkpoint (20-question test and the two-fault storefront practical). */
COURSE.addCheatsheet({
  id: 'ec2',
  module: 'm05',
  title: 'EC2 naming, purchase options and Auto Scaling',
  blocks: [
    { type: 'table', caption: 'Reading an instance type name: m8gd.2xlarge', head: ['Part', 'Meaning', 'Values you will meet'], rows: [
      ['Series: **m**', 'What the type is balanced for', '**c** compute optimised (2 GiB per vCPU), **m** general purpose (4 GiB per vCPU), **r** memory optimised (8 GiB per vCPU), **t** burstable'],
      ['Generation: **8**', 'Higher is newer, not always cheaper per unit of work', 'Graviton2 t4g; Graviton3 m7g, c7g; Graviton4 m8g, c8g; Graviton5 m9g, c9g (ap-south-1 since 17 December 2026)'],
      ['Options: **g**, **d**', 'Processor and extras', '**g** Graviton (Arm64), **i** Intel, **a** AMD, **d** local NVMe instance store, **n** extra network bandwidth, **flex** a cheaper Flex instance that does not promise full CPU all the time'],
      ['Size: **2xlarge**', 'Each step doubles vCPUs, memory and price', 'large 2 vCPUs, xlarge 4, 2xlarge 8; a Graviton vCPU is a physical core, an Intel vCPU one hyperthread']
    ] },
    { type: 'table', caption: 'Types this course uses (Linux, On-Demand, ap-south-1)', head: ['Type', 'vCPUs, memory', 'Per hour', 'Use it for'], rows: [
      ['t4g.small', '2, 2 GiB', '{{price:ec2.t4g.small.hour}}', 'Labs and spiky loads with a low average; Free plan eligible'],
      ['t3.small', '2, 2 GiB', '{{price:ec2.t3.small.hour}}', 'An x86 comparison in labs; Free plan eligible'],
      ['c7i-flex.large', '2, 4 GiB', '{{price:ec2.c7i-flex.large.hour}}', 'Steady x86 work that rarely needs full CPU; Free plan eligible'],
      ['m7i.large', '2, 8 GiB', '{{price:ec2.m7i.large.hour}}', 'The x86 side of the Graviton benchmark'],
      ['m7g.large', '2, 8 GiB', '{{price:ec2.m7g.large.hour}}', 'Graviton3: one more Spot pool'],
      ['m8g.large', '2, 8 GiB', '{{price:ec2.m8g.large.hour}}', 'The catalogue service (Java on Graviton4)'],
      ['c8g.large', '2, 4 GiB', '{{price:ec2.c8g.large.hour}}', 'CPU-bound work; one more Spot pool'],
      ['m9g.large', '2, 8 GiB', '{{price:ec2.m9g.large.hour}}', 'Graviton5: benchmark before you switch']
    ] },
    { type: 'table', caption: 'Burstable instances, AMIs, user data and IMDSv2', head: ['Item', 'Rule'], rows: [
      ['CPU credit', 'One vCPU at 100% for one minute'],
      ['t4g.small, t3.small', 'Baseline 20% of each vCPU; earn 24 credits an hour; bank up to 576'],
      ['t4g.micro, t3.micro', 'Baseline 10% of each vCPU; earn 12 credits an hour; bank up to 288'],
      ['Credit mode', 'T4g, T3, T3a, T8i and T9g launch in **unlimited** mode: full speed on surplus credits, billed per vCPU-hour when the 24-hour average stays above the baseline. **Standard** mode holds the instance at its baseline instead. Alarm on `CPUSurplusCreditsCharged`; a steady average above the baseline needs a fixed-performance type'],
      ['Latest AL2023 AMI', '`/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64` (Graviton) or `…-x86_64`; `al2023-ami-minimal-…` has fewer packages; `resolve:ssm:<name>` reads it at launch'],
      ['AMI IDs', 'Regional: the same image has another ID in ap-south-2. Never copy IDs from blog posts or other Regions; pin the literal ID in each launch template version you roll out'],
      ['User data', 'Runs once, as root, late in the first boot; 16 KB before base64; start with `set -euo pipefail`; log in `/var/log/cloud-init-output.log`; no secrets (read them with the instance role)'],
      ['IMDSv2', '`PUT /latest/api/token` (lifetime up to six hours), then every GET with the `X-aws-ec2-metadata-token` header; hop limit 1, or 2 (the AL2023 default) for containers in bridge networking'],
      ['Require IMDSv2', '`HttpTokens=required` in the launch template; AMIs with `ImdsSupport: v2.0`; `aws ec2 modify-instance-metadata-defaults --http-tokens required` per Region, or an Organizations declarative policy. The `MetadataNoToken` metric finds IMDSv1 callers first']
    ] },
    { type: 'table', caption: 'EBS volume types and instance store (ap-south-1)', head: ['Type', 'Performance and limits', 'Use it for', 'Price'], rows: [
      ['gp3 (SSD)', '3,000 IOPS and 125 MiB/s included at any size; up to 80,000 IOPS (500 per GiB) and 2,000 MiB/s (0.25 MiB/s per IOPS); 1 GiB to 64 TiB; single-digit milliseconds', 'Boot volumes, application servers, most databases', '{{price:ebs.gp3.gbmonth}} per GB-month; extra IOPS {{price:ebs.gp3.iops.month}}, extra MiB/s {{price:ebs.gp3.throughput.month}}, each per month'],
      ['io2 Block Express (SSD)', 'Up to 256,000 IOPS (1,000 per GiB) and 4,000 MiB/s; under 500 microseconds on average; 99.999% durability', 'Databases that need steady sub-millisecond latency or more than 80,000 IOPS', '{{price:ebs.io2.gbmonth}} per GB-month plus {{price:ebs.io2.iops.month}} per IOPS-month'],
      ['st1 (HDD)', 'Up to 500 MiB/s; cannot be a boot volume', 'Large sequential jobs: log processing, exports', '{{price:ebs.st1.gbmonth}} per GB-month'],
      ['sc1 (HDD)', 'Up to 250 MiB/s; cannot be a boot volume', 'Cold data read a few times a year', '{{price:ebs.sc1.gbmonth}} per GB-month'],
      ['gp3a, io2a (Adaptive Volumes, since 30 November 2026)', 'Billed for data stored; gp3a includes no baseline (provision at least 1,000 IOPS and 125 MiB/s)', 'Volumes that usually have more than 250 GiB unused; check the Region list first', 'gp3a stored data from {{price:ebs.gp3a.gbmonth}} per GB-month'],
      ['Instance store (local NVMe)', 'Fast and local; survives a reboot; lost on stop, hibernation, termination or host failure', 'Caches and scratch data you can rebuild', 'Included with d types such as m8gd and c9gd']
    ] },
    { type: 'table', caption: 'Snapshots, encryption and volume changes', head: ['Item', 'Rule'], rows: [
      ['Snapshots', 'Incremental and block level, stored per Region, so they restore to any AZ; copy to ap-south-2 for disaster recovery; schedule with Data Lifecycle Manager or AWS Backup; {{price:ebs.snapshot.gbmonth}} per GB-month'],
      ['Restored volumes', 'Usable at once, but each block loads from S3 on first read. Fast snapshot restore (billed per snapshot per AZ-hour) or reading every block once removes the slow first hour'],
      ['Several volumes', 'Multi-volume, crash-consistent snapshots: `aws ec2 create-snapshots --instance-specification InstanceId=$INSTANCE_ID`'],
      ['Encryption by default', 'An account setting per Region (`aws ec2 enable-ebs-encryption-by-default`) with `aws/ebs` or a customer managed key; no IOPS penalty; existing volumes stay unencrypted until restored from an encrypted snapshot copy; share encrypted snapshots only through a customer managed key: the one that encrypts them, or one associated with an `aws/ebs` snapshot (`associate-kms-key-id`, since November 2026)'],
      ['Elastic Volumes', 'Grow a volume or change its type, IOPS or throughput while in use; one change per volume every six hours; never shrink'],
      ['Orphans', 'Data volumes with `DeleteOnTermination` false outlive the instance: `aws ec2 describe-volumes --filters Name=status,Values=available`']
    ] },
    { type: 'table', caption: 'Operating without SSH', head: ['Need', 'Use', 'Requires'], rows: [
      ['A shell or port forwarding', 'Session Manager: `aws ssm start-session --target $INSTANCE_ID`', 'SSM Agent running (preinstalled on AL2023); port 443 to the `ssm` and `ssmmessages` endpoints (interface endpoints or NAT); `AmazonSSMManagedInstanceCore` on the instance role, or Default Host Management Configuration (IMDSv2, agent 3.2.582.0 or later)'],
      ['Control and audit', 'IAM: `ssm:StartSession` and `ssm:SendCommand` scoped by instance tag', 'Session logs to CloudWatch Logs or S3; CloudTrail records every session start and command'],
      ['A command across the fleet', 'Run Command: `AWS-RunShellScript` targeted by tag', 'Concurrency and error limits; output kept per instance'],
      ['Patch evidence', 'Patch Manager: `AWS-RunPatchBaseline` in `Scan` or `Install` mode with `AWS-AmazonLinux2023DefaultPatchBaseline`', 'In an Auto Scaling group, bake a patched AMI and refresh; keep Scan as evidence'],
      ['Configuration at boot', 'Parameter Store, for example `/kl/catalogue/artifact-bucket`', '`ssm:GetParameter` on the path; a SecureString also needs `kms:Decrypt`'],
      ['Real SSH, such as scp of a heap dump', 'EC2 Instance Connect: your public key sits in instance metadata for 60 seconds; an EC2 Instance Connect Endpoint reaches private subnets', 'Port 22 reachable from the endpoint; IAM per instance and OS user'],
      ['A key pair', 'Only for the Windows Administrator password, appliances without an agent, or as a last resort', 'The EC2 Serial Console for an instance that will not boot properly']
    ] },
    { type: 'table', caption: 'Auto Scaling group settings that decide its behaviour', head: ['Setting', 'Choose', 'Why'], rows: [
      ['Launch template version', 'A version number, not `$Latest` or `$Default`, with a literal AMI ID', 'Versions never change once created, so a test version cannot reach the fleet at the next scale-out; auto rollback refuses `$Latest`, `$Default` and SSM-resolved image IDs'],
      ['Subnets', 'One private subnet per AZ, at least two AZs', 'Balanced best effort keeps the AZs even and launches elsewhere when one AZ cannot; rebalancing launches before it terminates'],
      ['Health check type', '`ELB` behind a load balancer', 'EC2 status checks miss a crashed or hung JVM on a running instance'],
      ['Health check grace period', 'Longer than start-up; 300 s by default in the console, 0 from the CLI and SDKs', 'Or a launch hook that completes when `localhost:8080/health` answers'],
      ['Health check path', 'Shallow: the process and its local dependencies', 'A check that queries the database fails every target at once during a failover, and the group starts replacing healthy instances (fewer at a time when every target fails, but still cold starts)'],
      ['Default instance warmup', "The time until a new instance's metrics mean something; longer than JVM start-up", 'Keeps new instances out of the average; scale-in waits'],
      ['Lifecycle hooks', '`kl-launch-ready` on launch (`HeartbeatTimeout` 300, `DefaultResult` ABANDON); one on termination to ship the last logs', '`Pending:Wait` or `Terminating:Wait` until `complete-lifecycle-action` (one hour if you set no timeout)'],
      ['Warm pool', 'Stopped instances that have already run their user data', 'Saves most of a JVM start-up; you pay for their EBS volumes while they wait; not with Spot or a mixed-instances group']
    ] },
    { type: 'table', caption: 'Scaling policies', head: ['Policy', 'How it decides', 'KiranaLoop use'], rows: [
      ['Target tracking', 'Keeps a metric near a target and manages its own two alarms; the metric must fall as instances are added (average CPU, `ALBRequestCountPerTarget`); turn on detailed monitoring for one-minute CPU', 'The default: average CPU 50%'],
      ['Step', 'Your alarm; a bigger breach adds a bigger step', '+1 for a small breach, +2 beyond'],
      ['Scheduled', 'A cron expression in a time zone sets minimum, maximum or desired capacity', '`30 17 * * *` in Asia/Kolkata: minimum 3; `30 22 * * *`: back to 2'],
      ['Predictive', 'Forecasts the next 48 hours from at least 24 hours of history (two weeks is better), refreshed every 6 hours', 'Forecast only for two weeks, then forecast and scale'],
      ['Several at once', 'The policy asking for the most capacity wins; scale-in only when all agree', 'Target tracking plus the schedule']
    ] },
    { type: 'table', caption: 'Instance refresh preferences', head: ['Preference', 'Default', 'KiranaLoop'], rows: [
      ['MinHealthyPercentage', '90%', '100%: capacity never drops'],
      ['MaxHealthyPercentage', '100% (up to 200%)', '150% on two instances: launch one, wait until it is healthy and warm, then drain one'],
      ['SkipMatching', 'Off', 'On: instances already on the target version stay'],
      ['CheckpointPercentages', 'None', 'Optional pause at 50% to compare metrics'],
      ['AlarmSpecification, AutoRollback', 'Off', 'An ALB 5xx alarm fails the refresh and returns the group to the previous version']
    ] },
    { type: 'table', caption: 'Placement groups', head: ['Strategy', 'Rule', 'Use'], rows: [
      ['Cluster', 'Packed close together in one AZ; up to 10 Gbps per flow between members; no burstable or M7i-flex types', 'HPC and tightly coupled jobs'],
      ['Partition', 'Up to 7 partitions per AZ that share no racks', 'Kafka, Cassandra, HDFS'],
      ['Spread', 'Each instance on its own rack; up to 7 running instances per AZ per group', 'A handful of critical instances'],
      ['None', 'Spread across AZs instead', 'The catalogue fleet']
    ] },
    { type: 'table', caption: 'Purchase options for the same instance', head: ['Option', 'You commit to', 'Discount on On-Demand', 'Can AWS take it back?', 'Use it for'], rows: [
      ['On-Demand Instance', 'Nothing; Linux is billed per second with a 60-second minimum', 'None', 'No', 'New or unmeasured work, short peaks'],
      ['Compute Savings Plan', 'USD per hour for 1 or 3 years', 'Up to 66%', 'No', 'The always-on floor across families, sizes, Regions, Fargate and Lambda'],
      ['EC2 Instance Savings Plan', 'USD per hour for one family in one Region', 'Up to 72%', 'No', 'A floor certain to stay on that family, for example m8g in Mumbai'],
      ['Reserved Instance', 'One configuration for 1 or 3 years, Standard or Convertible', 'Up to 72%; Convertible less', 'No', 'Older estates; only a zonal RI also reserves capacity'],
      ['Spot Instance', 'Nothing', 'Large; different for each pool', 'Yes, with a two-minute notice', 'Stateless, interruption-tolerant work across several types']
    ] },
    { type: 'callout', kind: 'cost', title: 'Commit to the floor, not the peak', md: `A commitment bills every hour of its term. With a plan rate of 0.7 × On-Demand, one more instance's worth of commitment pays off only if that instance runs more than 0.7 × 24 = 16.8 hours a day, so the evening-rush instances stay On-Demand or Spot. Buy after rightsizing and the Graviton decision, in steps. All Upfront saves the most, three years more than one.

**Free plan:** it excludes {{fact:values.freePlan.blocked}}. EC2 launches are limited to {{fact:values.freePlan.eligibleInstanceTypes}}.` },
    { type: 'table', caption: 'Spot and mixed-instances groups', head: ['Item', 'Rule'], rows: [
      ['Spot pool', 'One instance type in one AZ: four types in two AZs make eight pools'],
      ['Interruption notice', 'Two minutes: the EventBridge event `EC2 Spot Instance Interruption Warning` and `spot/instance-action` in instance metadata (check every 5 seconds)'],
      ['Rebalance recommendation', 'An earlier warning; Capacity Rebalancing launches a replacement before the interruption'],
      ['Allocation strategy', '`price-capacity-optimized` (AWS recommends it); `capacity-optimized`; `capacity-optimized-prioritized`; `lowest-price` carries the highest interruption risk'],
      ['Mixed-instances policy', "`OnDemandBaseCapacity` (the committed floor) and `OnDemandPercentageAboveBaseCapacity`; overrides must match the AMI's architecture unless an override names its own launch template; no warm pool"]
    ] },
    { type: 'table', caption: 'Graviton and rightsizing', head: ['Step', 'Rule'], rows: [
      ['Port', 'arm64 AMI and JDK (Corretto 25 has aarch64 packages); find JNI libraries with Porting Advisor for Graviton; build container images for linux/arm64'],
      ['Benchmark', 'Same JAR, JDK and flags (`-Xms` equal to `-Xmx`), same size (m8g.large against m7i.large), JIT warmed up, repeated, median and spread, near the latency target; then throughput per hourly price'],
      ['Compute Optimizer', 'Opt in; it reads 14 days of metrics (30 hours minimum); memory only with the CloudWatch agent; set the Graviton (aws-arm64) preference'],
      ['Order that saves most', 'Rightsize, move to Graviton, commit to the remaining floor, run the flexible part on Spot']
    ] },
    { type: 'code', lang: 'bash', illustrative: 'Reference commands for your own account; the lessons and the lab run them step by step.', code: `# Latest AL2023 AMI for Graviton, pinned into a new launch template version
AMI=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 \\
  --query Parameter.Value --output text)
aws ec2 create-launch-template-version --launch-template-name kl-catalogue-lt --source-version 1 \\
  --launch-template-data "$(jq -n --arg ami "$AMI" '{ImageId: $ami, MetadataOptions: {HttpTokens: "required"}}')"

# IMDSv2 from a shell on the instance
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 300')
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/availability-zone

# Health, scaling and the evening rush
aws autoscaling update-auto-scaling-group --auto-scaling-group-name kl-catalogue-asg \\
  --health-check-type ELB --health-check-grace-period 300 --default-instance-warmup 120
aws autoscaling put-scaling-policy --auto-scaling-group-name kl-catalogue-asg --policy-name kl-cpu-50 \\
  --policy-type TargetTrackingScaling --target-tracking-configuration \\
  '{"PredefinedMetricSpecification":{"PredefinedMetricType":"ASGAverageCPUUtilization"},"TargetValue":50}'
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name kl-catalogue-asg \\
  --scheduled-action-name kl-rush-start --recurrence '30 17 * * *' --time-zone Asia/Kolkata --min-size 3
aws autoscaling put-scheduled-update-group-action --auto-scaling-group-name kl-catalogue-asg \\
  --scheduled-action-name kl-rush-end --recurrence '30 22 * * *' --time-zone Asia/Kolkata --min-size 2

# Ship version 3 with no lost capacity, then watch it
aws autoscaling start-instance-refresh --auto-scaling-group-name kl-catalogue-asg \\
  --desired-configuration '{"LaunchTemplate":{"LaunchTemplateName":"kl-catalogue-lt","Version":"3"}}' \\
  --preferences '{"MinHealthyPercentage":100,"MaxHealthyPercentage":150,"SkipMatching":true,"AutoRollback":true}'
aws autoscaling describe-instance-refreshes --auto-scaling-group-name kl-catalogue-asg --max-records 1
aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg --max-items 5

# Fleet work without SSH
aws ssm send-command --document-name AWS-RunShellScript --targets Key=tag:app,Values=catalogue \\
  --parameters 'commands=["systemctl restart kl-catalogue"]' --max-concurrency 1 --max-errors 0
aws ssm start-session --target "$INSTANCE_ID" --document-name AWS-StartPortForwardingSessionToRemoteHost \\
  --parameters "host=$DB_HOST,portNumber=5432,localPortNumber=15432"` }
  ]
});

COURSE.extendModule('m05', {
  summary: `**Choose the instance on purpose.** A type name such as m8g.large reads series (c compute, m general purpose, r memory, t burstable), generation, options (g Graviton, i Intel, d local disks, flex) and size; each size step doubles vCPUs, memory and price. T instances launch in unlimited mode, so a Java service that averages above its baseline (20% per vCPU on a t4g.small) pays for surplus credits: alarm on \`CPUSurplusCreditsCharged\` and give steady load a fixed-performance type.

**Images, boot and metadata.** AMIs are Regional: read the latest Amazon Linux 2023 ID from its public SSM parameter and pin the literal ID in each {{term:launch template}} version; production bakes Corretto and the JAR into the image. User data runs once, as root, at first boot (16 KB, no secrets). Require {{term:IMDSv2}} in the template, the AMI and the account default, so a request forgery bug cannot read the role's credentials.

**Storage that matches the data.** gp3 is the default (3,000 IOPS and 125 MiB/s at any size, up to 80,000 IOPS); io2 Block Express is for steady sub-millisecond latency; st1 and sc1 suit sequential and cold data; instance store holds only what you can rebuild. Snapshots are incremental and Regional, restored volumes load lazily unless fast snapshot restore is on, and encryption by default belongs on in every Region.

**No SSH.** The SSM Agent connects out through the \`ssm\` and \`ssmmessages\` endpoints, with \`AmazonSSMManagedInstanceCore\` or Default Host Management Configuration. Session Manager gives logged shells scoped by IAM and tags, Run Command works across the fleet, Patch Manager scans for evidence, Parameter Store holds configuration, and EC2 Instance Connect covers the rare scp.

**Auto Scaling groups.** An {{term:Auto Scaling group}} across two AZs behind kl-alb uses ELB health checks, a shallow \`/health\`, and a grace period (0 from the CLI) or a launch hook that completes when the service answers. Target tracking handles surprises, a scheduled action prepares for the evening rush, a {{term:warm pool}} hides JVM start-up, and an {{term:instance refresh}} with minimum 100% and maximum 150%, a 5xx alarm and auto rollback ships each version without losing capacity.

**Pay less for the same machine.** Measure with Compute Optimizer, rightsize, benchmark Graviton fairly (same JAR, JDK and heap, warm JIT, cost per request), commit a Savings Plan to the always-on floor only, and run the peak on Spot across several Graviton types and both AZs with \`price-capacity-optimized\`. The Free plan blocks Savings Plans and Reserved Instances and allows only small instance types.

**When the tier breaks.** Read the target health reason first (\`Target.Timeout\` means no answer: the path or a hung process), then the route tables, the security groups and a {{term:Reachability Analyzer}} path, as the Phase 2 checkpoint practises.`,
  references: [
    { title: 'Amazon EC2 instance type naming conventions (Amazon EC2 Instance Types)', url: 'https://docs.aws.amazon.com/ec2/latest/instancetypes/instance-type-names.html' },
    { title: 'Amazon EBS volume types (Amazon EBS User Guide)', url: 'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html' },
    { title: 'Use an instance refresh to update instances in an Auto Scaling group (Amazon EC2 Auto Scaling User Guide)', url: 'https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-instance-refresh.html' },
    { title: 'Best practices for Amazon EC2 Spot (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-best-practices.html' },
    { title: 'What are Savings Plans? (Savings Plans User Guide)', url: 'https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html' }
  ],
  cheatsheet: { ref: 'ec2' },
  quiz: [
    { id: 'm05-q01', type: 'match', difficulty: 1, lesson: 'm05-l1', stem: 'Match each instance type to what its name tells you.', pairs: [
      { left: 'm8g.large', right: 'General purpose, Graviton4, 2 vCPUs and 8 GiB' },
      { left: 'r8g.xlarge', right: 'Memory optimised Graviton, 4 vCPUs and 32 GiB' },
      { left: 'c7i-flex.large', right: 'Compute optimised Intel Flex: cheaper, full CPU not promised all the time' },
      { left: 'm8gd.2xlarge', right: 'General purpose Graviton with local NVMe disks, 8 vCPUs' },
      { left: 't4g.small', right: 'Burstable Graviton2 with a baseline of 20% per vCPU' }
    ], explain: 'Read the series letter first (c 2 GiB per vCPU, m 4 GiB, r 8 GiB, t burstable), then the generation, then the options (g Graviton, i Intel, d local instance store, flex), then the size: each step doubles vCPUs and memory, so large is 2 vCPUs, xlarge 4 and 2xlarge 8.' },
    { id: 'm05-q02', type: 'single', difficulty: 3, lesson: 'm05-l1', stem: '`kl-reports-worker` runs on a t4g.small launched with default settings. Since a nightly export job started running all day, it averages 45% CPU around the clock. What happens, and what should change?', options: [
      { text: 'It keeps full speed in unlimited mode and AWS bills surplus credits for the average above the 20% baseline, so a fixed-performance type sized for the load is likely cheaper; alarm on `CPUSurplusCreditsCharged` either way', correct: true, why: 'T4g launches in unlimited mode by default. A 24-hour average above the baseline is billed per vCPU-hour, and AWS\'s own example puts a T3 at full load at about 1.5 times the cost of an equivalent M5.' },
      { text: 'When its banked credits run out, it is held at 20% of each vCPU until it earns more', correct: false, why: 'That is standard mode, which a T4g uses only when the launch or the account default sets it.' },
      { text: 'It is stopped when its credit balance reaches zero', correct: false, why: 'Burstable instances never stop for lack of credits: they slow down (standard) or bill surplus credits (unlimited).' },
      { text: 'Nothing changes, because unlimited mode is included in the hourly price', correct: false, why: 'Surplus credits are billed on top of the hourly price.' }
    ] },
    { id: 'm05-q03', type: 'multi', difficulty: 2, lesson: 'm05-l1', stem: 'Which statements about the catalogue service\'s user data on Amazon Linux 2023 are true? Select all that apply.', options: [
      { text: 'cloud-init runs it once, as root, late in the first boot', correct: true, why: 'By default a user data script runs once per instance, not at every reboot.' },
      { text: 'Its output goes to `/var/log/cloud-init-output.log`, the first place to look when an instance never becomes healthy', correct: true, why: 'With `set -euo pipefail`, the failing command is near the end of that log.' },
      { text: 'Anyone with `ec2:DescribeInstanceAttribute`, or a shell on the instance, can read it, so the database password does not belong there', correct: true, why: 'Read secrets at boot with the instance role from Secrets Manager or Parameter Store instead.' },
      { text: 'It runs again at every reboot, so the JAR is downloaded again each time', correct: false, why: 'Only a `#cloud-config` setting or a per-boot script changes the once-per-instance default.' },
      { text: 'It may be up to 64 KB, so the JAR can be embedded in base64', correct: false, why: 'The limit is 16 KB before base64 encoding; the JAR comes from S3.' }
    ] },
    { id: 'm05-q04', type: 'short', difficulty: 2, lesson: 'm05-l2', stem: 'The catalogue\'s search index lives on a 100 GiB gp3 volume, and a load test shows it needs 60,000 IOPS. To what size, in GiB, must the volume grow at least before you can provision that many IOPS?', accept: ['120', '120 GiB', '120 GB', 're:^\\s*120\\s*(gib|gb)?\\s*$'], explain: 'gp3 allows up to 500 IOPS per GiB, to a maximum of 80,000, so 60,000 ÷ 500 = 120 GiB. Elastic Volumes can grow the volume and raise its IOPS in one change while it stays in use; the next change must wait six hours. Throughput is a separate setting, up to 0.25 MiB/s per provisioned IOPS.' },
    { id: 'm05-q05', type: 'single', difficulty: 3, lesson: 'm05-l2', stem: 'In an incident drill, KiranaLoop restores the 500 GiB data volume of a self-managed reporting database from last night\'s snapshot. The volume attaches within a minute, but for the first hour queries are many times slower than normal. What explains it, and what removes the delay next time?', options: [
      { text: 'A restored volume fetches each block from S3 the first time it is read; turn on fast snapshot restore for that snapshot in the target AZ before the drill (billed per hour while on), or read every block once before going live', correct: true, why: 'Lazy loading is how every restored EBS volume starts; fast snapshot restore delivers full performance from the first read.' },
      { text: 'The snapshot is stored in another AZ, so the restore crosses AZs; restore it in the same AZ', correct: false, why: 'Snapshots are stored per Region and restore to any AZ at the same speed.' },
      { text: 'Encrypted volumes stay slow until the key is cached; turn off encryption by default', correct: false, why: 'The Nitro hardware encrypts with no IOPS penalty; encryption is not the cause.' },
      { text: 'gp3 starts at a low baseline and ramps up over an hour; io2 would avoid it', correct: false, why: 'gp3 has its full baseline from the start, and io2 volumes restored from a snapshot load lazily too.' }
    ] },
    { id: 'm05-q06', type: 'order', difficulty: 2, lesson: 'm05-l3', stem: 'Put the steps of a Session Manager session to a private catalogue instance in order.', items: [
      'The SSM Agent on the instance connects outbound on port 443 and keeps a channel open',
      'The engineer calls StartSession, signed with their IAM credentials',
      'IAM authorises the call and CloudTrail records who started which session',
      'Systems Manager relays the session over the agent\'s own channel',
      'Output streams back to the engineer, and the session log goes to CloudWatch Logs or S3'
    ], explain: 'Nothing connects inwards: the agent\'s outbound channel exists before any session, so the instance needs no inbound rule, key pair or bastion. Authorisation and auditing happen at the API call, before anything reaches the instance ({{lesson:m05-l3}}).' },
    { id: 'm05-q07', type: 'single', difficulty: 2, lesson: 'm05-l3', stem: 'Developers must open shells on development catalogue instances (tag `env=dev`) but never on production, and the security team wants every command they type kept for 90 days. Which setup meets both needs?', options: [
      { text: 'An IAM policy that allows `ssm:StartSession` only on instances tagged `env=dev`, and Session Manager preferences that send session logs to a CloudWatch Logs group with 90-day retention', correct: true, why: 'IAM scopes who may open a session on which instances; session logging records what was typed, and CloudTrail records each start.' },
      { text: '`ssm:StartSession` on all instances, plus a CloudTrail trail', correct: false, why: 'CloudTrail records that a session started, not what was typed, and the scope includes production.' },
      { text: 'Port 22 open from the office range on development instances only, with one shared key pair', correct: false, why: 'A shared key gives no per-person record, and an open port is what Systems Manager removes.' },
      { text: '`ec2-instance-connect:SendSSHPublicKey` on all instances', correct: false, why: 'Still SSH with port 22 reachable, no command log, and production included.' }
    ] },
    { id: 'm05-q08', type: 'single', difficulty: 2, lesson: 'm05-l4', stem: 'Purvam creates kl-catalogue-asg from the CLI with `--health-check-type ELB`, no other health settings and no lifecycle hook. Every new instance is terminated about a minute after launch, before the JVM, which needs 70 seconds to start, ever serves a request. What is the cause?', options: [
      { text: 'The health check grace period defaults to 0 from the CLI, so the group acts on the first failed ALB checks; set one that covers start-up (for example 300 seconds), or complete a launch hook only when `/health` answers', correct: true, why: 'The console defaults to 300 seconds; the CLI and SDKs default to 0 ({{lesson:m05-l4}}).' },
      { text: 'The target group\'s healthy threshold is too high', correct: false, why: 'A high healthy threshold delays traffic to a new target; it does not make the group terminate it.' },
      { text: 'The default instance warmup terminates instances that have not warmed up', correct: false, why: 'Warmup only keeps a new instance out of the scaling metrics; it never terminates anything.' },
      { text: 'EC2 status checks fail while Java starts', correct: false, why: 'Status checks test the host and the operating system, which are fine while the JVM starts.' }
    ] },
    { id: 'm05-q09', type: 'match', difficulty: 1, lesson: 'm05-l4', stem: 'Match each need of kl-catalogue-asg to the scaling option that meets it.', pairs: [
      { left: 'Keep average CPU near 50% whatever the load', right: 'Target tracking scaling' },
      { left: 'Raise the minimum to three at 17:30 IST every day', right: 'A scheduled action' },
      { left: 'Add one instance for a small breach and three for a large one', right: 'Step scaling' },
      { left: 'Launch capacity before the daily rush, learned from two weeks of history', right: 'Predictive scaling' }
    ], explain: 'Policies only change the desired capacity. When several are active, the group follows the one that asks for the most capacity, so target tracking and a schedule combine safely.' },
    { id: 'm05-q10', type: 'single', difficulty: 3, lesson: 'm05-l4', stem: 'The health check of kl-catalogue-tg calls `/health`, which also runs `SELECT 1` against the orders database, and the group uses ELB health checks. During a 40-second Multi-AZ failover of the database, what happens, and what is the better design?', options: [
      { text: 'Every target fails at once; the ALB fails open, but the group starts replacing instances that were fine (fewer at a time than usual, because every target is unhealthy), turning a 40-second blip into minutes of cold starts. Keep `/health` shallow and watch the database with its own metrics and alarms', correct: true, why: 'A health check should answer "should this instance be replaced?", and a shared dependency\'s outage is never a reason to replace every instance.' },
      { text: 'Nothing: ELB health checks ignore failures shorter than a minute', correct: false, why: 'Two failed checks are enough to mark a target unhealthy; a 40-second failover is long enough.' },
      { text: 'The ALB stops all traffic and returns 503 until the database is back', correct: false, why: 'When every target is unhealthy the ALB fails open and keeps sending requests to all of them.' },
      { text: 'Only the instances in the database\'s AZ are replaced', correct: false, why: 'Every instance queries the same database endpoint, so all of them fail together.' }
    ] },
    { id: 'm05-q11', type: 'single', difficulty: 2, lesson: 'm05-l5', stem: 'The catalogue fleet runs two m8g.large instances all day and six from 17:00 to 22:00. KiranaLoop is sure that the floor will stay on EC2 for three years. Which Savings Plan commitment fits?', options: [
      { text: 'The hourly cost of two m8g.large at the plan\'s rates; the four rush-hour instances stay On-Demand or Spot', correct: true, why: 'Commit to the always-on floor. Usage above the commitment is billed On-Demand, which is right for five hours a day.' },
      { text: 'The hourly cost of six instances, so that the rush is always discounted', correct: false, why: 'The commitment bills every hour: for 19 hours a day, two thirds of it would pay for nothing.' },
      { text: 'The daily average, about 2.8 instances', correct: false, why: 'The part above two is used only in the five rush hours, about 21% of the time, far below the break-even (70% of hours at a 0.7 plan rate).' },
      { text: 'No commitment: run all six instances on Spot', correct: false, why: 'The always-on floor should not depend on spare capacity; one capacity squeeze could interrupt the whole fleet.' }
    ] },
    { id: 'm05-q12', type: 'multi', difficulty: 3, lesson: 'm05-l5', stem: 'Which settings belong in the mixed-instances policy of kl-catalogue-asg, whose launch template uses an arm64 AMI? Select all that apply.', options: [
      { text: '`OnDemandBaseCapacity` of 2, so the Savings Plan floor never depends on Spot', correct: true, why: 'The base is launched On-Demand first and matches the commitment.' },
      { text: 'Overrides for several 2-vCPU Graviton types, such as m8g.large, m7g.large, c8g.large and r8g.large, in both AZs', correct: true, why: 'Four types in two AZs make eight Spot pools, so one capacity squeeze cannot take every instance.' },
      { text: '`SpotAllocationStrategy` `price-capacity-optimized`, with Capacity Rebalancing turned on', correct: true, why: 'AWS recommends this strategy, and Capacity Rebalancing launches a replacement on the rebalance recommendation, before the interruption.' },
      { text: 'm7i.large in the overrides with the same launch template, for more Spot pools', correct: false, why: 'An x86 type cannot boot the arm64 AMI; the update is rejected unless that override names its own x86 launch template.' },
      { text: 'A warm pool of stopped Spot instances for faster scale-out', correct: false, why: 'Warm pools are not allowed with Spot Instances or a mixed-instances group.' }
    ] },
    { id: 'm05-q13', type: 'single', difficulty: 2, lesson: 'm05-l5', stem: 'Which benchmark plan gives a fair answer to "is the catalogue service cheaper on Graviton?"', options: [
      { text: 'The same JAR, Corretto version and flags (`-Xms` equal to `-Xmx`) on m8g.large and m7i.large, the JIT warmed up first, several repeats reported as a median near the latency target, then throughput divided by each hourly price', correct: true, why: 'Same size (2 vCPUs, 8 GiB), same software, warm JIT and cost per unit of work, measured where latency matters.' },
      { text: 't4g.small against t3.small for ten seconds each, because both are Free plan eligible', correct: false, why: 'Burstable credits and a cold JVM distort the result; it is a first impression at best.' },
      { text: 'Both at 20% CPU, comparing average latency', correct: false, why: 'Graviton keeps scaling to higher utilisation; compare near the load where latency breaks.' },
      { text: 'One run on each type with the default heap, keeping the faster result', correct: false, why: 'One run hides the spread, and the default heap depends on the instance\'s memory, so the JVM settings differ.' }
    ] }
  ],
  review: {
    id: 'm05-review',
    title: 'Weekly review: Modules 3, 4 and 5',
    minutes: 60,
    covers: ['m03', 'm04', 'm05'],
    steps: [
      'Clear your due flashcards first (about 10 minutes), rating honestly.',
      'Take the 12-question mixed quiz drawn from Modules 3, 4 and 5, missed questions first, without looking anything up.',
      'Open the "left running" calculator below. Before you untick anything, write down your guess for the monthly total and for its largest line. Then untick what the Module 3, 4 and 5 cleanup scripts delete, and note what no script of yours would have caught.',
      'Answer the four cost questions on paper as resources × hours × price, then compare with the worked answers.',
      'Explain aloud, in under two minutes, the path of one catalogue request from a store owner\'s phone to an instance in kl-catalogue-asg and back: the DNS answer, the load balancer and its listener rule, the target group and its health check, the security groups and the route tables. Name the lesson behind each hop.',
      'Pick the weakest lesson from the quiz results, redo its try-it tasks, and write two lines in today\'s note about what you would explain differently now.'
    ],
    quiz: { count: 12, from: ['m03', 'm04', 'm05'] },
    focus: 'The results screen counts misses per lesson. Networking misses (Module 3): redo the packet-path tasks in {{lesson:m03-l3}} and {{lesson:m03-l7}}, then the two Module 3 review puzzles. Edge misses (Module 4): re-read the health check and listener sections of {{lesson:m04-l2}} and the Module 4 cheat sheet. EC2 misses (Module 5): read the matching table in the ec2 cheat sheet and redo that lesson\'s try-it tasks. A cost answer more than twice or less than half the worked one usually means a missing line (often the public IPv4 addresses) or the wrong number of hours: rebuild it in the cost estimator and write the formula in your note.',
    extra: [
      `### The bill nobody meant to leave`,
      { type: 'widget', widget: 'cost-estimator', preset: 'left-running', caption: 'A week of labs left a NAT gateway, an idle Elastic IP, a load balancer, three interface endpoints, an instance and a database running. Predict the monthly total and the largest line first, then untick what your cleanup scripts delete and compare the day, week and month figures with your remaining credits.' },
      `### Cost questions

Write each answer as resources × hours × price before you read the worked answers. Prices are On-Demand in ap-south-1; ignore the small per-request and LCU charges that idle resources do not run up.`,
      { type: 'steps', items: [
        '**A weekend.** The Module 5 lab is left running from Friday 18:00 to Monday 09:00 (63 hours): kl-alb with its two public IPv4 addresses, two t4g.small instances and their two 8 GB gp3 volumes. What does the weekend cost, and which line is the largest?',
        '**An idle NAT gateway.** A zonal NAT gateway created "for a quick test" in ap-south-1a carried no traffic for 30 days. What did it cost with its public IPv4 address, and what would one per AZ have cost?',
        '**Endpoints or NAT.** kl-vpc keeps three interface endpoints in two AZs between labs. What do they cost in a month with no traffic? Is one NAT gateway cheaper, and what else would change?',
        '**Public addresses.** kl-alb is internet-facing in two AZs. What do its public IPv4 addresses cost in a month, on top of its own hours? What would public addresses on the two always-on catalogue instances add, and why does KiranaLoop not give them any?'
      ] },
      { type: 'callout', kind: 'cost', title: 'Worked answers', md: `1. **A weekend:** (load balancer + 2 public IPv4 addresses + 2 × t4g.small) × 63 hours, plus 16 GB of gp3 for 63 of the month's 730 hours: {{cost:(elb.alb.hour + 2 * vpc.ipv4.hour + 2 * ec2.t4g.small.hour) * 63 + ebs.gp3.gbmonth * 16 * 63 / 730}}. The load balancer is the largest single line ({{cost:elb.alb.hour * 63}}), and it costs the same with zero requests.
2. **An idle NAT gateway:** {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 720}} for 30 days without processing a byte; one per AZ doubles it to {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1440}}. Traffic would add {{price:vpc.nat.zonal.gb}} per GB on top ({{lesson:m03-l4}}).
3. **Endpoints or NAT:** three endpoints in two AZs are six endpoint-AZ-hours every hour, {{cost:vpc.endpoint.interface.hour * 6 * 730}} a month. One zonal NAT gateway with its address costs {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 730}}, less while idle, but it makes both AZs depend on one, charges {{price:vpc.nat.zonal.gb}} per GB against {{price:vpc.endpoint.interface.gb}} for an endpoint, and opens a path to the whole internet. One per AZ costs more than the endpoints: {{cost:(vpc.nat.zonal.hour + vpc.ipv4.hour) * 1460}}.
4. **Public addresses:** at least two addresses, one per AZ (more when the load balancer scales out): {{cost:vpc.ipv4.hour * 2 * 730}} a month on top of {{cost:elb.alb.hour * 730}} for the load balancer's hours. Public addresses on the two always-on instances would add another {{cost:vpc.ipv4.hour * 2 * 730}}, and each instance would become reachable from the internet whenever a security group rule is wrong. In the private design the load balancer is the only way in ({{lesson:m03-l1}}).` }
    ]
  },
  checkpoint: {
    id: 'm05-checkpoint',
    title: 'Phase 2 checkpoint: networking, edge and compute',
    minutes: 60,
    test: [
      { id: 'm05-cp-q01', type: 'short', stem: 'KiranaLoop plans a VPC for a new business unit, with public, private and isolated subnets in two AZs. Each private subnet must hold up to 400 network interfaces (instances, endpoint interfaces and Lambda functions). What is the smallest subnet size that works? Answer as a prefix, such as /25.', accept: ['/23', '23', 're:^\\s*/\\s*23\\s*$'], explain: 'A /24 has 256 addresses, 251 usable after the five that AWS reserves in every subnet: too few. A /23 has 512, 507 usable. Leave room to grow, because a subnet cannot be resized after it is created ({{lesson:m03-l1}}).' },
      { id: 'm05-cp-q02', type: 'multi', stem: 'Which of these appear on KiranaLoop\'s bill as hourly public IPv4 charges? Select all that apply.', options: [
        { text: 'An Elastic IP address that is not attached to anything', correct: true, why: 'Idle or attached, every public IPv4 address is billed by the hour ({{price:vpc.ipv4.hour}}).' },
        { text: 'The auto-assigned public address of an instance in a public subnet', correct: true, why: 'An auto-assigned address is a public IPv4 address like any other.' },
        { text: 'The addresses of kl-alb\'s nodes, at least one per AZ', correct: true, why: 'An internet-facing load balancer has a public address for each node.' },
        { text: 'The private address of an instance in a private subnet', correct: false, why: 'Private addresses are free.' },
        { text: 'An instance\'s IPv6 address', correct: false, why: 'IPv6 addresses are not charged, one reason to go dual-stack.' }
      ] },
      { id: 'm05-cp-q03', type: 'multi', stem: 'The distributor API on kl-alb, which has no CloudFront in front of it, is flooded from one address, 198.51.100.7. Which changes block only that address before its requests reach the targets? Select all that apply.', options: [
        { text: 'An inbound deny rule for 198.51.100.7/32 in the public subnets\' network ACL, numbered lower than the allow rules', correct: true, why: 'Network ACL rules are evaluated from the lowest number, and the first match decides.' },
        { text: 'An IP set match rule with the Block action in a web ACL associated with kl-alb', correct: true, why: 'AWS WAF on the load balancer blocks by source address ({{lesson:m04-l5}}).' },
        { text: 'A deny rule for 198.51.100.7 in kl-alb-sg', correct: false, why: 'Security groups have allow rules only.' },
        { text: 'A network ACL deny rule numbered 200, after allow rule 100 for TCP 443', correct: false, why: 'Rule 100 matches first and allows the traffic; the deny is never reached.' }
      ] },
      { id: 'm05-cp-q04', type: 'single', stem: 'The security team tightens kl-vpc\'s S3 gateway endpoint policy so that object actions are allowed only on buckets owned by KiranaLoop\'s account (`aws:ResourceAccount`). The next morning, user data on new catalogue instances fails at `dnf install`, while `aws s3 cp` of the JAR from the artifact bucket, run by hand through Session Manager, still works. What is wrong?', options: [
        { text: 'The Amazon Linux 2023 package repositories are S3 buckets owned by AWS, so the new policy denies them; add a statement that allows reading the AL2023 repository bucket for ap-south-1', correct: true, why: 'The same trap as ECR\'s layer bucket in {{lesson:m03-l5}}: a strict endpoint policy must still allow the AWS-owned buckets your workloads depend on.' },
        { text: 'dnf needs a NAT gateway, because package repositories are never reachable through a gateway endpoint', correct: false, why: 'The Module 5 user data installs Corretto through the S3 gateway endpoint with no NAT, and it worked until the policy changed.' },
        { text: 'The instance role lacks `s3:GetObject` on the repositories', correct: false, why: 'dnf does not sign its requests with the role; the endpoint policy is what changed.' },
        { text: 'The route to the S3 prefix list is missing from the private route tables', correct: false, why: 'Then the JAR download would fail too, because it uses the same route.' }
      ] },
      { id: 'm05-cp-q05', type: 'single', stem: 'kl-catalogue-tg shows `Target.Timeout` for one instance. A Reachability Analyzer path from the load balancer\'s network interface to that instance on TCP 8080 reports that a path exists. Where do you look next?', options: [
        { text: 'On the instance, through Session Manager: a host firewall that drops 8080 (`firewall-cmd --list-all`, `iptables -L -n`) or a hung Java process (`curl localhost:8080/health`, a thread dump)', correct: true, why: 'Reachability Analyzer checks AWS configuration such as routes, network ACLs and security groups, not the operating system or the process; both of these give a timeout.' },
        { text: 'kl-app-sg, which must be missing its rule for 8080 from kl-alb-sg', correct: false, why: 'The analysis would have named the security group as the blocking component.' },
        { text: 'acl-app, the app subnets\' network ACL, which must deny inbound 8080', correct: false, why: 'Reachability Analyzer evaluates the network ACLs on the path and would have named it.' },
        { text: 'The health check path, which must be returning 404', correct: false, why: 'A wrong status code shows as `Target.ResponseCodeMismatch`, not as a timeout.' }
      ] },
      { id: 'm05-cp-q06', type: 'single', stem: 'KiranaLoop will run nine VPCs (development, test and production for three teams), a shared-services VPC and a Site-to-Site VPN to the Pune warehouse. Production must never reach development, and every VPC needs shared services and the warehouse. Which design fits?', options: [
        { text: 'A transit gateway with separate route tables for production and non-production, each with routes to the shared-services VPC and the VPN attachment', correct: true, why: 'Transit gateway route tables give segmentation at one hub that also terminates the VPN ({{lesson:m03-l6}}).' },
        { text: 'A full mesh of VPC peering connections, with the VPN on the shared-services VPC', correct: false, why: 'Ten VPCs need 45 peering connections, and peering has no transitive or edge-to-edge routing, so no other VPC could use the shared VPC\'s VPN.' },
        { text: 'One VPC for everything, with the environments separated by security groups', correct: false, why: 'Security groups do not separate routing domains, and one VPC puts every environment in the same blast radius.' },
        { text: 'PrivateLink endpoint services between every pair of VPCs', correct: false, why: 'PrivateLink shares one service in one direction; it is not general routing and cannot carry the VPN.' }
      ] },
      { id: 'm05-cp-q07', type: 'single', stem: '`orders.kiranaloop.example` uses failover routing. The primary record is an alias to kl-alb in ap-south-1 with Evaluate target health on; the secondary is an alias to the standby load balancer in ap-south-2. A bad security group change makes every target behind kl-alb unhealthy. What do resolvers receive once Route 53 notices?', options: [
        { text: 'The standby load balancer\'s addresses, because an alias with Evaluate target health counts as unhealthy when kl-alb has no healthy targets', correct: true, why: 'No separate health check is needed ({{lesson:m04-l1}}); the alias uses the load balancer\'s 60-second TTL, which sets how quickly clients follow.' },
        { text: 'kl-alb\'s addresses, because alias records cannot be health-checked', correct: false, why: 'Evaluate target health is exactly that check.' },
        { text: 'kl-alb\'s addresses until someone creates a Route 53 health check for it', correct: false, why: 'Evaluate target health works without a separate health check.' },
        { text: 'Both load balancers in turn, because failover records share traffic equally', correct: false, why: 'Failover routing answers with the secondary only while the primary is unhealthy.' }
      ] },
      { id: 'm05-cp-q08', type: 'single', stem: 'kl-alb\'s HTTPS listener has a rule with priority 5 that sends path `/api/*` to kl-catalogue-tg, a rule with priority 10 that sends `/api/orders/*` to kl-orders-tg, and a default action that returns 404. Where does `GET /api/orders/ORD-2026-000187` go?', options: [
        { text: 'To kl-catalogue-tg: rules are evaluated in priority order, lowest number first, and the first match wins, so the more specific path needs the lower number', correct: true, why: 'Listener rules do not compare how specific their conditions are; priority decides ({{lesson:m04-l2}}).' },
        { text: 'To kl-orders-tg, because the most specific path always wins', correct: false, why: 'That is how route tables choose (longest prefix), not listener rules.' },
        { text: 'To the default action, because two rules match', correct: false, why: 'The first matching rule applies; the default action is for requests that match no rule.' },
        { text: 'To both target groups in turn', correct: false, why: 'Sharing traffic needs one rule with a weighted forward action to two target groups.' }
      ] },
      { id: 'm05-cp-q09', type: 'match', stem: '`describe-target-health` returns these reason codes for targets in kl-catalogue-tg. Match each code to its most likely cause.', pairs: [
        { left: '`Target.Timeout`', right: 'No answer in time: a security group, network ACL or host firewall drops the check, or the process hangs' },
        { left: '`Target.ResponseCodeMismatch`', right: 'The app answers, but `/health` returns 404, 302 or 500 instead of 200' },
        { left: '`Target.FailedHealthChecks`', right: 'The connection fails: nothing listens on 8080, for example because the JVM never started' },
        { left: '`Elb.InitialHealthChecking`', right: 'The target registered moments ago and has not finished its first checks' },
        { left: '`Target.NotInUse`', right: 'The target is in an AZ that is not enabled for the load balancer' }
      ], explain: 'Codes that start with Target come from the target side, codes that start with Elb from the load balancer. A timeout means no answer at all, so look at the path or a hung process; a failed connection means nothing listens; a wrong code means the app answered. Read the code before changing anything.' },
      { id: 'm05-cp-q10', type: 'single', stem: 'After each storefront release the team invalidates `/*` on the CloudFront distribution, yet some store owners keep running the old `app.js` for hours. Which design fixes this for good?', options: [
        { text: 'Put a content hash in each asset name (`app.3f9c2e.js`) with a long TTL, and give `index.html`, which names the current assets, a short TTL', correct: true, why: 'A new name is a new cache key everywhere, browsers included, so no invalidation is needed ({{lesson:m04-l3}}).' },
        { text: 'Set every TTL to 0 so that CloudFront always asks the origin', correct: false, why: 'That throws away most of the cache\'s value and loads the origin, and browsers can still keep their copy.' },
        { text: 'Invalidate twice, once from each Region', correct: false, why: 'An invalidation is already global, and it never reaches the copies in browsers.' },
        { text: 'Turn off caching for `/assets/*`', correct: false, why: 'Every asset request then goes to the origin, slower and dearer, to fix a naming problem.' }
      ] },
      { id: 'm05-cp-q11', type: 'order', stem: 'Put the steps for adding an AWS managed rule group to kl-edge-acl, without blocking real orders, in order.', items: [
        'Add the rule group with its rules overridden to Count',
        'Read the sampled requests and WAF logs over a few days of real traffic',
        'Keep Count overrides only for the rules that match legitimate requests, such as large order uploads',
        'Remove the other overrides so that the rule group blocks',
        'Alarm on the web ACL\'s BlockedRequests metric to catch new false positives'
      ], explain: 'Count records a match and carries on, which is how you test rules on real traffic before they block anything ({{lesson:m04-l5}}).' },
      { id: 'm05-cp-q12', type: 'single', stem: 'A release changes the catalogue service so that `/health` returns 500, although the API itself still works. Every target in kl-catalogue-tg is now unhealthy. What does kl-alb do with store owners\' requests?', options: [
        { text: 'It sends them to all the registered targets anyway: when every target is unhealthy, the load balancer fails open', correct: true, why: 'A half-working service beats none ({{lesson:m04-l2}}). The Auto Scaling group, with ELB health checks, still starts replacing the instances, so fix `/health` fast.' },
        { text: 'It returns 503 to every request until a target passes its checks', correct: false, why: 'A 503 comes when the target group has no registered targets at all, not when every target is unhealthy.' },
        { text: 'It sends them to the listener\'s default action', correct: false, why: 'Rules pick a target group from the request; target health does not change which rule matches.' },
        { text: 'It routes them to the standby Region', correct: false, why: 'Only DNS failover or Global Accelerator moves traffic to another Region.' }
      ] },
      { id: 'm05-cp-q13', type: 'single', stem: 'A pipeline bakes a new catalogue AMI every Monday and publishes its ID in `/kl/ami/catalogue`. How should kl-catalogue-asg pick it up?', options: [
        { text: 'Read the parameter, create a new launch template version with that literal AMI ID, point the group at the version number and start an instance refresh with an ALB 5xx alarm and auto rollback', correct: true, why: 'Pinned versions make each change deliberate and reversible; auto rollback needs a fixed version and a literal image ID ({{lesson:m05-l4}}).' },
        { text: 'Use `resolve:ssm:/kl/ami/catalogue` as the image ID and point the group at `$Latest`', correct: false, why: 'Existing instances never change, new ones take whatever the parameter says at the next scale-out, and auto rollback refuses both settings.' },
        { text: 'Edit the image ID in the current launch template version', correct: false, why: 'A launch template version cannot change once it is created.' },
        { text: 'Terminate every instance at once so that the group relaunches them', correct: false, why: 'Capacity drops to zero, and the group still launches from the old version.' }
      ] },
      { id: 'm05-cp-q14', type: 'multi', stem: 'Which two settings make every new instance in ap-south-1 require IMDSv2, even when a launch template or a `run-instances` call says nothing about metadata options? Choose two.', options: [
        { text: 'The account default: `aws ec2 modify-instance-metadata-defaults --http-tokens required` in ap-south-1', correct: true, why: 'Launches that do not set HttpTokens take the account default for the Region.' },
        { text: 'An AWS Organizations declarative policy for EC2 that requires IMDSv2', correct: true, why: 'It applies to every account it is attached to, and nobody in those accounts can override it.' },
        { text: 'AMIs registered with `ImdsSupport: v2.0`', correct: false, why: 'That covers only instances launched from those AMIs; an AMI without the flag still allows IMDSv1.' },
        { text: 'A security group outbound rule that blocks 169.254.169.254', correct: false, why: 'Security groups do not filter traffic to the instance metadata service.' },
        { text: 'A hop limit of 1', correct: false, why: 'The hop limit controls how far token responses travel; it does not make tokens required.' }
      ] },
      { id: 'm05-cp-q15', type: 'single', stem: 'A self-managed PostgreSQL server for order history on EC2 needs 100,000 IOPS with steady sub-millisecond latency on 2 TiB of data. Which EBS volume type fits?', options: [
        { text: 'io2 Block Express', correct: true, why: 'Up to 256,000 IOPS (1,000 per GiB) at under 500 microseconds on average; check that the instance type has enough EBS bandwidth too.' },
        { text: 'gp3 at its maximum settings', correct: false, why: 'gp3 stops at 80,000 IOPS and gives single-digit milliseconds.' },
        { text: 'st1', correct: false, why: 'A throughput-optimised HDD for large sequential reads, not small random I/O.' },
        { text: 'Instance store on an m8gd instance', correct: false, why: 'Fast, but lost on stop, hibernation, termination or host failure: never the only copy of a database.' }
      ] },
      { id: 'm05-cp-q16', type: 'match', stem: 'Match each operations task to the tool KiranaLoop uses for it.', pairs: [
        { left: 'Collect thread dumps from every instance tagged `app=catalogue`', right: 'Run Command' },
        { left: 'Open a logged shell on one slow instance with no inbound port', right: 'Session Manager' },
        { left: 'Give auditors weekly evidence of missing security patches', right: 'Patch Manager in Scan mode' },
        { left: 'Copy a heap dump off a private instance with scp', right: 'EC2 Instance Connect through an EC2 Instance Connect Endpoint' },
        { left: 'Let user data find the artifact bucket\'s name at boot', right: 'Parameter Store' }
      ], explain: 'Session Manager, Run Command, Patch Manager and Parameter Store share one agent and IAM; EC2 Instance Connect is real SSH with a 60-second key, for the rare job that needs scp ({{lesson:m05-l3}}).' },
      { id: 'm05-cp-q17', type: 'multi', stem: 'The catalogue service needs about four minutes from launch to its first healthy check: user data installs Corretto, then the JIT warms up. On festival evenings the rush builds within two minutes and target tracking adds capacity too late. The group runs only On-Demand. Which two changes cut the time to add capacity? Choose two.', options: [
        { text: 'A warm pool of stopped instances that have already run their user data', correct: true, why: 'Scale-out starts one of them instead of building a new one; while stopped you pay only for its EBS volumes.' },
        { text: 'A baked AMI with Corretto and the JAR already installed', correct: true, why: 'Boot no longer waits for package installs: seconds instead of minutes ({{lesson:m05-l1}}).' },
        { text: 'A cluster placement group', correct: false, why: 'Placement changes the network between instances, not boot time, and ties the group to one AZ.' },
        { text: 'A health check grace period of 0', correct: false, why: 'New instances would be terminated before they are ready.' },
        { text: 'A target tracking target of 80% CPU instead of 50%', correct: false, why: 'A higher target scales out later, not sooner.' }
      ] },
      { id: 'm05-cp-q18', type: 'multi', stem: 'Purvam\'s account is still on the Free plan. Which of these can he do for Module 5? Select all that apply.', options: [
        { text: 'Run the lab\'s Auto Scaling group of t4g.small instances behind kl-alb, paid from his credits', correct: true, why: 't4g.small is an eligible type, and the load balancer and instances use credits by the hour.' },
        { text: 'Model a Compute Savings Plan for the catalogue fleet with the cost estimator or the AWS Pricing Calculator', correct: true, why: 'Modelling costs nothing; buying is what the Free plan blocks.' },
        { text: 'Buy a one-year Compute Savings Plan to cover the lab', correct: false, why: 'The Free plan excludes {{fact:values.freePlan.blocked}}.' },
        { text: 'Launch m8g.large instances for the Graviton benchmark', correct: false, why: 'Until he upgrades, EC2 launches are limited to {{fact:values.freePlan.eligibleInstanceTypes}}.' },
        { text: 'Buy a Reserved Instance for t4g.small', correct: false, why: 'Reserved Instances are excluded too.' }
      ] },
      { id: 'm05-cp-q19', type: 'short', stem: 'KiranaLoop\'s Savings Plan rate for m8g.large is 0.7 × the On-Demand rate. How many hours a day must one more m8g.large run before adding its worth of commitment saves money? Give the number of hours.', accept: ['16.8', '16.8 hours', '16.8 h', 're:^\\s*(more than |over )?16[.,]8\\s*(h|hrs?|hours?)?(\\s+a\\s+day)?\\s*$'], explain: 'The commitment bills all 24 hours at 0.7 of the On-Demand rate, which equals 0.7 × 24 = 16.8 On-Demand hours. An instance that runs longer than that is cheaper under the plan; the evening-rush instances, at five hours a day, never are ({{lesson:m05-l5}}).' },
      { id: 'm05-cp-q20', type: 'order', stem: 'Put the steps for cutting the catalogue fleet\'s EC2 bill in the order that saves the most.', items: [
        'Measure: opt in to Compute Optimizer and read 14 days of CloudWatch metrics',
        'Rightsize the instances and scale in at night with a schedule',
        'Move to Graviton after a fair benchmark of the same JAR',
        'Buy a Savings Plan for the always-on floor that remains',
        'Run the flexible peak on Spot across several types and both AZs'
      ], explain: 'Each step shrinks what the next one has to cover. Committing first would lock in today\'s oversized x86 fleet; Spot comes last, for the capacity that can be interrupted ({{lesson:m05-l5}}).' }
    ],
    practical: {
      title: 'Find and fix two faults in the storefront tier',
      brief: `KiranaLoop's storefront tier, kl-alb in front of kl-catalogue-asg in two private subnets, was redeployed this afternoon by a colleague's change script. Since then store owners' apps hang or get errors, and the group keeps launching and terminating instances. The script made two mistakes: a route that the tier needs is missing, and a security group rule that the health check needs is gone.

Find both faults, fix each one with a single CLI command, and explain the evidence that pointed to it: the target health reason, the route tables, the security group rules and a Reachability Analyzer result. Part A rehearses the method on a simulated storefront with its own two faults; Part B is the real thing in your Module 5 lab. Write your evidence down before you open the model answer.`,
      steps: [
        `### Part A: the simulated storefront (about 15 minutes)`,
        { type: 'widget', widget: 'vpc-trace', preset: 'checkpoint-faults', caption: 'Trace both connections: a store owner\'s phone to the load balancer on 443, and the load balancer\'s health check to the catalogue service on 8080. For each, write down the hop where it fails, the direction (request or reply) and the exact route or rule; then fix it in the editor and trace again until both connections work.' },
        `### Part B: your lab environment (about 35 minutes)

Start from a working Module 5 lab: \`./verify.sh\` in \`labs/m05-asg\` passes and the lab timer is running, because the load balancer, the instances and the endpoints bill by the hour (see the lab's cost table). Then break it. Do not read the script first: its comments name the faults.`,
        { type: 'code', lang: 'bash', illustrative: 'Needs the Module 5 lab running in your own AWS account: the script changes real route tables and security groups.', code: `cd labs/m05-asg
./checkpoint/inject-faults.sh` },
        { type: 'steps', items: [
          'Reproduce the symptom: run `./verify.sh` again and note which checks now FAIL, then time a few requests to the load balancer (first lines of the block below).',
          'Ask the load balancer first (command 1): the state, reason code and description of every target. Write the reason down before you change anything.',
          'Ask the group what it did (command 2): which instances were launched and terminated, and the status message of each activity.',
          'Check the path layer by layer: the route tables of the app subnets and the route tables that the S3 gateway endpoint serves (command 3), then the inbound rules of the app security group (command 4).',
          'Confirm with Reachability Analyzer from a load balancer network interface to an instance on TCP 8080 (command 5, {{price:vpc.reachability.analysis}} per analysis), and read what the instance printed while it booted (command 6), or open a session to it.',
          'Fix each fault with one CLI command, then run `./checkpoint/check-fix.sh` until it prints PASS for both fixes and for target health.',
          'Write two or three lines of evidence per fault, then open the model answer. Run `./cleanup.sh` if you have finished with the lab.'
        ] },
        { type: 'code', lang: 'bash', illustrative: 'Needs the Module 5 lab running in your own AWS account; Reachability Analyzer and real health checks are not available in the build sandbox.', code: `cd labs/m05-asg
ALB_DNS=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].DNSName' --output text)
ALB_SG=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].SecurityGroups[0]' --output text)
VPC_ID=$(aws elbv2 describe-load-balancers --names kl-alb --query 'LoadBalancers[0].VpcId' --output text)
TG_ARN=$(aws elbv2 describe-target-groups --names kl-catalogue-tg --query 'TargetGroups[0].TargetGroupArn' --output text)
for i in 1 2 3; do curl -s -o /dev/null -m 15 -w '%{http_code} after %{time_total}s\\n' "http://$ALB_DNS/health"; done

# 1. What the load balancer sees
aws elbv2 describe-target-health --target-group-arn "$TG_ARN" \\
  --query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State,TargetHealth.Reason,TargetHealth.Description]' --output table

# 2. What the group did, and why
aws autoscaling describe-scaling-activities --auto-scaling-group-name kl-catalogue-asg --max-items 6 \\
  --query 'Activities[].[StartTime,StatusCode,Description,StatusMessage]' --output table

# 3. Routes of the app subnets, and the route tables the S3 gateway endpoint serves
SUBNETS=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg \\
  --query 'AutoScalingGroups[0].VPCZoneIdentifier' --output text)
aws ec2 describe-route-tables --filters Name=association.subnet-id,Values="$SUBNETS" \\
  --query 'RouteTables[].[RouteTableId, Routes[].[DestinationCidrBlock || DestinationPrefixListId, GatewayId]]'
aws ec2 describe-vpc-endpoints --filters Name=vpc-id,Values="$VPC_ID" Name=service-name,Values=com.amazonaws.ap-south-1.s3 \\
  --query "VpcEndpoints[?VpcEndpointType=='Gateway'].[VpcEndpointId,RouteTableIds]"

# 4. Who may reach the app on 8080
INSTANCE_ID=$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names kl-catalogue-asg \\
  --query 'AutoScalingGroups[0].Instances[0].InstanceId' --output text)
APP_SG=$(aws ec2 describe-instances --instance-ids "$INSTANCE_ID" \\
  --query 'Reservations[0].Instances[0].SecurityGroups[0].GroupId' --output text)
aws ec2 describe-security-group-rules --filters Name=group-id,Values="$APP_SG" \\
  --query 'SecurityGroupRules[?!IsEgress].[IpProtocol,FromPort,ToPort,ReferencedGroupInfo.GroupId,CidrIpv4]' --output table

# 5. Reachability Analyzer: a load balancer interface to the instance on TCP 8080
ALB_ENI=$(aws ec2 describe-network-interfaces --filters Name=description,Values="ELB app/kl-alb/*" \\
  --query 'NetworkInterfaces[0].NetworkInterfaceId' --output text)
PATH_ID=$(aws ec2 create-network-insights-path --source "$ALB_ENI" --destination "$INSTANCE_ID" \\
  --protocol tcp --destination-port 8080 --query NetworkInsightsPath.NetworkInsightsPathId --output text)
ANALYSIS_ID=$(aws ec2 start-network-insights-analysis --network-insights-path-id "$PATH_ID" \\
  --query NetworkInsightsAnalysis.NetworkInsightsAnalysisId --output text)
sleep 60
aws ec2 describe-network-insights-analyses --network-insights-analysis-ids "$ANALYSIS_ID" \\
  --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[].ExplanationCode]'

# 6. What the instance printed while it booted (needs no access to the instance)
aws ec2 get-console-output --instance-id "$INSTANCE_ID" --latest --output text | tail -40` }
      ],
      checklist: [
        'Part A: names both failing hops in the tracer: the reply to the phone dropped at rtb-public (no 0.0.0.0/0 route to igw-kl), and the health check dropped at kl-app-sg (8080 allowed only from kl-app-sg itself)',
        'Reads the target health reason codes before changing anything, and says what Target.Timeout (no answer at all) points to and rules out',
        'Uses the scaling activity history to explain why instances keep being replaced (ELB health checks, the kl-launch-ready lifecycle action abandoned)',
        'Finds that the app subnets\' route tables have lost the S3 prefix-list route, and restores it through the gateway endpoint (modify-vpc-endpoint --add-route-table-ids) instead of adding a NAT gateway',
        'Restores inbound TCP 8080 on kl-app-sg from kl-alb-sg as a security group reference, not a CIDR range or 0.0.0.0/0',
        'Runs or explains a Reachability Analyzer path from the load balancer to an instance on 8080, before and after the fix',
        'check-fix.sh prints PASS for both fixes and for target health; new instances reach InService and the load balancer answers 200',
        'Explains how one fault hid the other, then cleans up or stops the lab timer'
      ],
      model: `**Part A, the tracer.** Connection 1 (phone to load balancer, 443) fails on the reply at hop 7: rtb-public holds only \`10.20.0.0/16 → local\`, so the load balancer's answer to the phone has no route. Without \`0.0.0.0/0 → igw-kl\` the public subnets are not public. Fix: add that route to rtb-public. Connection 2 (the health check on 8080) fails on the request at hop 5: kl-app-sg allows 8080 only from kl-app-sg itself, and the load balancer node is a member of kl-alb-sg. Fix: allow inbound TCP 8080 from kl-alb-sg. Both connections then trace end to end.

**Part B, your account.** The script removes the S3 gateway endpoint's route from the app subnets' route tables and the kl-app-sg rule that allows 8080 from kl-alb-sg. Either can be found first.

**Fault 1: the health check is blocked.**
- \`describe-target-health\`: the registered targets are \`unhealthy\` with \`Target.Timeout\` ("Request timed out"). No answer at all points at the path (a security group, network ACL or host firewall) or a hung process. A broken app would show \`Target.ResponseCodeMismatch\` (wrong status) or \`Target.FailedHealthChecks\` (connection refused).
- With every target unhealthy, kl-alb fails open, but its connections to the targets are dropped too, so \`curl\` waits and gets 504. With ELB health checks, the group starts replacing instances after their grace period, fewer at a time than usual because every target is unhealthy, and each replacement fails the same way.
- \`describe-security-group-rules\` for kl-app-sg: no inbound rule for TCP 8080 that references kl-alb-sg.
- Reachability Analyzer from a load balancer interface to an instance on TCP 8080: no path found, with an explanation that names kl-app-sg. After the fix the same path is reachable.
- Fix: \`aws ec2 authorize-security-group-ingress --group-id $APP_SG --protocol tcp --port 8080 --source-group $ALB_SG\`. A group reference keeps working as load balancer nodes change address; a CIDR range or 0.0.0.0/0 would admit more than the load balancer.

**Fault 2: new instances cannot reach S3.**
- The activity history shows instances launched and then terminated after their \`kl-launch-ready\` lifecycle action was abandoned: user data never saw \`/health\` answer.
- \`get-console-output\` (or \`/var/log/cloud-init-output.log\` through Session Manager) shows \`dnf\` and the JAR download from the artifact bucket timing out. Both reach S3; Systems Manager calls still work because they use interface endpoints.
- \`describe-route-tables\` for the app subnets: no route from the S3 prefix list (\`pl-…\`) to the gateway endpoint (\`vpce-…\`). \`describe-vpc-endpoints\` shows that the S3 gateway endpoint still exists, but its route table list no longer includes those route tables.
- Fix: \`aws ec2 modify-vpc-endpoint --vpc-endpoint-id $S3_VPCE --add-route-table-ids $RTB_A $RTB_B\` (the IDs from command 3), which puts the prefix-list route back. A NAT gateway would also restore S3 access, but it bills by the hour and per GB and opens the internet path that this design avoids ({{lesson:m03-l4}}).

**Proof.** \`./checkpoint/check-fix.sh\` prints PASS for the route, the rule and target health; \`describe-target-health\` shows \`healthy\` targets; the activity history shows launches that reach InService; \`curl\` answers 200.

**What it teaches.** The security group fault hides the route fault: while every health check times out you cannot tell whether a new instance would even start. Read the reason code before and after each fix, change one thing at a time, and prefer evidence (target health, activity messages, route and rule listings, Reachability Analyzer) to guesses ({{lesson:m03-l7}}, {{lesson:m04-l2}}).`
    }
  }
});
