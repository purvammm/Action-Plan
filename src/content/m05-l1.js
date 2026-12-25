/* Lesson 5.1: instances, AMIs, user data and IMDSv2 (instance type names, Nitro, burstable credits and the
   unlimited-mode trap, Amazon Linux 2023 AMI parameters, cloud-init, IMDSv2 required). */
COURSE.addLessons('m05', [{
  id: 'm05-l1',
  num: '5.1',
  title: 'Instances, AMIs, user data and IMDSv2',
  minutes: 60,
  label: 'Core',
  prereqs: ['m02-l4', 'm03-l3'],
  exam: ['3.2', '1.2', '4.2'],
  simple: `An EC2 instance is a virtual server that you rent by the second. Its instance type, for example m8g.large, fixes the processor, memory and network; its AMI is the disk image it starts from; its user data is a script it runs on the first boot. Software on the instance asks the instance metadata service who it is and collects temporary credentials from it, and IMDSv2 makes that service demand a session token, so a tricked web request cannot steal the credentials.`,
  analogy: {
    text: `Think of renting a furnished flat in a large housing complex in Pune. The instance type is the flat size (1BHK, 2BHK, 3BHK). The AMI is the builder's standard fit-out, installed before you arrive. User data is the move-in checklist the caretaker follows on day one: connect the gas, fit the water purifier. The metadata service is the intercom inside the flat that tells you your flat number and hands over your access card, and IMDSv2 is the intercom asking for a one-time PIN that can only be collected from inside the flat.`,
    limit: `A tenant expects the flat and its contents to stay theirs; a well-run fleet treats every instance as replaceable, rebuilt from the same image at any time, and local instance-store disks are wiped when the instance stops.`
  },
  how: [
    `### What you rent when you launch an instance
An {{term:Amazon EC2}} instance is a virtual machine on a physical server (a host) in one Availability Zone. Almost every type launched since 2018, including all the types in this course, runs on the {{term:Nitro System}}. Dedicated Nitro cards do the work a hypervisor used to do in software (VPC networking, EBS and local storage, monitoring), a Nitro Security Chip protects the host's firmware, and the small Nitro Hypervisor only divides CPU and memory between instances. Two results matter: almost all of the host's capacity reaches your instance, and AWS operators have no mechanism to log in to the host or read instance memory. The Graviton5 types that reached Mumbai on 17 December 2026 (C9g, C9gd, M9g, M9gd) are the first with the Nitro Isolation Engine, which uses formal verification to prove that isolation.`,
    { type: 'diagram', id: 'm05-l1-d1', title: 'A catalogue instance on a Nitro host', desc: 'A physical Nitro host in ap-south-1a runs the kl-catalogue instance, an m8g.large with 2 vCPUs and 8 GiB of memory. The Nitro Hypervisor under it only divides CPU and memory. The Nitro Cards carry the instance\'s network traffic to the kl-vpc subnet and its storage traffic over the network to the EBS root volume, which lives on separate storage servers in the same AZ. Inside the host are the instance metadata service at 169.254.169.254, which the instance calls with an IMDSv2 token, the local NVMe instance store found on d types, and the Nitro Security Chip.', w: 5, h: 3,
      groups: [
        { label: 'Nitro host in ap-south-1a', from: [0, 0], to: [2, 2], kind: 'boundary' },
        { label: 'ap-south-1a, outside the host', from: [3, 0], to: [4, 2], kind: 'az' }
      ],
      nodes: [
        { id: 'imds', label: 'Instance metadata service', sub: '169.254.169.254', icon: 'key', at: [0, 0] },
        { id: 'inst', label: 'kl-catalogue', sub: 'm8g.large: 2 vCPU, 8 GiB', icon: 'instance', at: [1, 0], tone: 'accent' },
        { id: 'store', label: 'Instance store', sub: 'local NVMe, d types only', icon: 'disk', at: [0, 1], tone: 'muted' },
        { id: 'hv', label: 'Nitro Hypervisor', sub: 'CPU and memory only', icon: 'shield', at: [1, 1] },
        { id: 'cards', label: 'Nitro Cards', sub: 'VPC, EBS, monitoring', icon: 'router', at: [2, 1] },
        { id: 'chip', label: 'Nitro Security Chip', sub: 'protects the firmware', icon: 'lock', at: [1, 2] },
        { id: 'vpc', label: 'kl-vpc subnet', sub: 'ENI, security groups', icon: 'gateway', at: [3, 0] },
        { id: 'ebs', label: 'EBS root volume', sub: 'gp3, storage servers', icon: 'disk', at: [3, 2] }
      ],
      edges: [
        { from: 'inst', to: 'imds', label: 'PUT token, then GET' },
        { from: 'inst', to: 'store', style: 'dotted', label: 'lost on stop' },
        { from: 'inst', to: 'hv', dir: '--' },
        { from: 'hv', to: 'cards', dir: '--' },
        { from: 'cards', to: 'vpc', label: 'network' },
        { from: 'cards', to: 'ebs', label: 'NVMe over the network' }
      ] },
    `### Reading an instance type name
An {{term:instance type}} name packs four facts. In \`m8gd.2xlarge\`, **m** is the series (general purpose), **8** the generation, then the options **g** ({{term:AWS Graviton}}, an Arm processor) and **d** (local instance store disks), and **2xlarge** is the size. Other series: **c** compute optimised (2 GiB of memory per vCPU), **m** general purpose (4 GiB per vCPU), **r** memory optimised (8 GiB per vCPU), **t** burstable. Other options: **i** Intel, **a** AMD, **n** extra network bandwidth, **flex** a Flex instance, which costs less than its twin because it does not promise full CPU all the time. Each size step doubles vCPUs, memory and price: large has 2 vCPUs, xlarge 4, 2xlarge 8. On Graviton a vCPU is a whole core; on Intel types it is one hyperthread, half a core. The Free plan lets you launch only {{fact:values.freePlan.eligibleInstanceTypes}}, paid from your credits.`,
    { type: 'table', caption: 'Types this course uses (Linux, On-Demand, ap-south-1)', head: ['Type', 'Read it as', 'vCPU, memory', 'Per hour'], rows: [
      ['t4g.small', 'Burstable, 4th generation, Graviton2', '2, 2 GiB', '{{price:ec2.t4g.small.hour}}'],
      ['t3.small', 'Burstable, 3rd generation, Intel', '2, 2 GiB', '{{price:ec2.t3.small.hour}}'],
      ['c7i-flex.large', 'Compute, 7th generation, Intel, Flex', '2, 4 GiB', '{{price:ec2.c7i-flex.large.hour}}'],
      ['m7i.large', 'General purpose, 7th generation, Intel', '2, 8 GiB', '{{price:ec2.m7i.large.hour}}'],
      ['m8g.large', 'General purpose, 8th generation, Graviton4', '2, 8 GiB', '{{price:ec2.m8g.large.hour}}'],
      ['c8g.large', 'Compute, 8th generation, Graviton4', '2, 4 GiB', '{{price:ec2.c8g.large.hour}}'],
      ['m9g.large', 'General purpose, 9th generation, Graviton5', '2, 8 GiB', '{{price:ec2.m9g.large.hour}}']
    ] },
    `The newest generation is not automatically the cheapest per hour, so compare price per unit of work with a benchmark ({{lesson:m05-l5}}).

### Burstable instances and the unlimited-mode trap
A {{term:burstable instance}} (t4g, t3, and the newer t8i and t9g) is priced on the assumption that it mostly idles. Each size has a **baseline**: a t4g.small may use 20% of each of its 2 vCPUs. Below the baseline it earns CPU credits (one credit is one vCPU at 100% for one minute), 24 an hour, and banks up to a day's worth (576). Above the baseline it spends them.

When the bank is empty, the credit mode decides. In **standard** mode the instance is held at its baseline: slow, with no extra charge. In **unlimited** mode it keeps full speed on surplus credits, and if its 24-hour average stays above the baseline, AWS bills the difference at a flat rate per vCPU-hour ([unlimited mode pricing](https://aws.amazon.com/ec2/pricing/on-demand/)). T4g, T3, T3a, T8i and T9g instances **launch in unlimited mode by default**. AWS's own example: a T3 bursting at 100% all the time costs about 1.5 times an equivalent M5. Java makes this likely: JIT compilation at start-up, a garbage collector working hard on a small heap, or one runaway thread can hold the average above 20% for weeks unnoticed. Alarm on the \`CPUSurplusCreditsCharged\` metric, and if the normal average is above the baseline, choose a fixed-performance type.

### AMIs: the image an instance boots from
An {{term:AMI}} (Amazon Machine Image) bundles snapshots of the root volume and any data volumes, a block device mapping, the architecture (\`arm64\` or \`x86_64\`), the boot mode, launch permissions and an \`ImdsSupport\` flag. AMIs are Regional: the same image has another ID in ap-south-2. Never hard-code an ID. AWS publishes the latest Amazon Linux 2023 IDs as public Parameter Store values: \`/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64\` for Graviton, \`…-x86_64\` for Intel and AMD, \`al2023-ami-minimal-…\` with fewer packages, and kernel-pinned names such as \`al2023-ami-kernel-6.1-arm64\`. Since 17 August 2026 the kernel-default images boot kernel 6.18 instead of 6.1. Write \`resolve:ssm:<parameter>\` as the image ID in \`run-instances\` or a {{term:launch template}} and EC2 reads the current value at each launch.

Production teams go one step further: a pipeline such as EC2 Image Builder **bakes** an AMI with Corretto and the catalogue JAR already installed, publishes its ID in KiranaLoop's own parameter, and {{term:instance refresh}} rolls it out ({{lesson:m05-l4}}). A baked image boots in seconds and is identical everywhere; installing at boot takes minutes and needs the package repositories to be reachable.

### User data and cloud-init
{{term:User data}} is a shell script or a \`#cloud-config\` document passed at launch. cloud-init runs it once, as root, late in the first boot, and logs to \`/var/log/cloud-init-output.log\`. The limit is 16 KB before base64 encoding. Make it fail loudly (\`set -euo pipefail\`) and never put secrets in it: anyone with \`ec2:DescribeInstanceAttribute\` or a shell on the instance can read it. Read secrets at boot with the instance role instead (lesson 5.3).

### The metadata service and IMDSv2
Software on an instance reads the instance metadata service (IMDS) at \`http://169.254.169.254\`: the instance ID, the AZ, the user data and the temporary credentials of its {{term:instance profile}} role ({{lesson:m02-l4}}). With IMDSv1 a plain GET returns them, which is what server-side request forgery (SSRF) exploits: if the catalogue service fetches a URL a user supplies, an attacker supplies the metadata URL and reads the role's keys.

{{term:IMDSv2}} demands a session token. The client first sends a PUT to \`/latest/api/token\` with a header asking for a lifetime of up to six hours, then sends the token in an \`X-aws-ec2-metadata-token\` header with every GET. An SSRF bug rarely lets an attacker choose the method and add headers. IMDS also refuses token requests carrying \`X-Forwarded-For\`, and the token's packets carry a hop limit so they cannot travel past the instance. A hop limit of 1 is the tightest; images flagged \`ImdsSupport: v2.0\`, such as AL2023, default to 2, which containers in bridge networking need. The AWS SDK for Java 2.x and the CLI use IMDSv2 automatically.`,
    { type: 'callout', kind: 'prod', md: `**Require IMDSv2 at three levels.** At launch: \`--metadata-options HttpTokens=required\`, or the same in the launch template. In the AMI: images registered with \`ImdsSupport: v2.0\`, which includes every AL2023 AMI, launch with tokens required. For the account: \`aws ec2 modify-instance-metadata-defaults --http-tokens required\` in each Region, or an AWS Organizations declarative policy that nobody in the account can override. Before you enforce it on an older fleet, the \`MetadataNoToken\` CloudWatch metric shows which instances still make IMDSv1 calls.` }
  ],
  examples: [
    {
      title: 'Launch a catalogue instance the production way',
      intro: `The first tab is the user data: it reads the Region from IMDS with a token, installs Corretto 25 from the Amazon Linux 2023 repositories (reachable through the S3 gateway endpoint, no NAT), downloads the JAR from the location kept in Parameter Store and starts a systemd service. The second tab checks it locally and then launches on AWS Emulator, which accepts and stores every setting but does not boot an operating system. Before you run it, predict the credit mode the instance gets and the hop limit new instances get after the last command.`,
      tabs: [
        { label: 'user-data.sh', lang: 'bash', file: 'user-data.sh', code: `#!/bin/bash
# kl-catalogue user data: cloud-init runs this once, as root, on the first boot
set -euo pipefail
exec > >(tee -a /var/log/kl-bootstrap.log) 2>&1

# IMDSv2: a session token first, then the request that carries it
TOKEN=$(curl -sS -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 300')
REGION=$(curl -sS -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/region)

# Java 25 from the Amazon Linux 2023 repositories
dnf install -y java-25-amazon-corretto-headless

# A system user with no login shell, and the JAR from S3 (its location lives in Parameter Store)
useradd --system --no-create-home --shell /sbin/nologin catalogue || true
mkdir -p /opt/catalogue
JAR_URI=$(aws ssm get-parameter --region "$REGION" --name /kl/catalogue/jar-uri --query Parameter.Value --output text)
aws s3 cp --region "$REGION" "$JAR_URI" /opt/catalogue/catalogue-service.jar
chown -R catalogue:catalogue /opt/catalogue

# systemd restarts the service if it dies and starts it on every later boot
cat > /etc/systemd/system/catalogue.service <<'UNIT'
[Unit]
Description=KiranaLoop catalogue service
After=network-online.target
Wants=network-online.target

[Service]
User=catalogue
ExecStart=/usr/bin/java -XX:MaxRAMPercentage=75 -jar /opt/catalogue/catalogue-service.jar
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now catalogue

# Fail the boot visibly if the service never answers its health check
for i in $(seq 1 30); do
  curl -sf http://localhost:8080/health && exit 0
  sleep 2
done
echo "catalogue did not become healthy" >&2
exit 1` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. Check the user data before AWS sees it: syntax, then size (the limit is 16 KB before base64)
bash -n user-data.sh && echo "user-data.sh: syntax OK"
wc -c < user-data.sh

# 2. The newest Amazon Linux 2023 AMI for Graviton, from a public SSM parameter
AMI=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --query Parameter.Value --output text)
aws ec2 describe-images --image-ids $AMI --query 'Images[0].[ImageId,Name,Architecture,ImdsSupport]' --output text

# 3. Three candidate types side by side
aws ec2 describe-instance-types --instance-types t4g.small c7i-flex.large m8g.large --query 'InstanceTypes[].[InstanceType,ProcessorInfo.SupportedArchitectures[0],VCpuInfo.DefaultVCpus,MemoryInfo.SizeInMiB,BurstablePerformanceSupported]' --output table

# 4. Launch: AMI resolved at launch time, IMDSv2 required, standard credits, tags
IID=$(aws ec2 run-instances --image-id resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --instance-type t4g.small --user-data file://user-data.sh --metadata-options HttpTokens=required,HttpEndpoint=enabled,HttpPutResponseHopLimit=1 --credit-specification CpuCredits=standard --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=kl-catalogue-1},{Key=app,Value=catalogue}]' --query 'Instances[0].InstanceId' --output text)
aws ec2 describe-instances --instance-ids $IID --query 'Reservations[0].Instances[0].{Type:InstanceType,AMI:ImageId,Arch:Architecture,Tokens:MetadataOptions.HttpTokens,HopLimit:MetadataOptions.HttpPutResponseHopLimit}' --output table
aws ec2 describe-instance-credit-specifications --instance-ids $IID --query 'InstanceCreditSpecifications[0].CpuCredits' --output text
aws ec2 describe-instance-attribute --instance-id $IID --attribute userData --query UserData.Value --output text | base64 -d | sed -n '1,3p'

# 5. An arm64 image on an Intel type
aws ec2 run-instances --image-id $AMI --instance-type c7i-flex.large --query 'Instances[0].InstanceId' --output text || echo "rejected: the AMI and the instance type disagree on architecture"

# 6. Account defaults in this Region: what a launch gets when it does not say
aws ec2 get-default-credit-specification --instance-family t4g --query InstanceFamilyCreditSpecification.CpuCredits --output text
aws ec2 modify-instance-metadata-defaults --http-tokens required --http-put-response-hop-limit 2
aws ec2 get-instance-metadata-defaults --query AccountLevel`, run: { id: 'm05-l1-launch', env: 'emulator', transcript: true } },
        { label: 'On the instance', lang: 'bash', illustrative: 'runs only inside an EC2 instance: the metadata service is a link-local address that AWS Emulator does not serve', code: `# An IMDSv1-style request is refused when tokens are required (prints 401)
curl -s -o /dev/null -w '%{http_code}\\n' http://169.254.169.254/latest/meta-data/instance-id

# IMDSv2: a token valid for six hours, then requests that carry it
TOKEN=$(curl -s -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 21600')
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/placement/availability-zone
curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/iam/security-credentials/

# Did the user data succeed?
sudo tail -n 20 /var/log/cloud-init-output.log
systemctl status catalogue --no-pager` }
      ],
      after: `What to notice:
- **The checks cost nothing and catch real faults.** \`bash -n\` parses the script without running it, and the size is far below 16 KB. A typo in user data otherwise shows up only as an instance that never becomes healthy.
- **No AMI ID was typed.** The public parameter returned the current AL2023 image for arm64, and \`describe-images\` shows its name (with the 6.18 kernel), its architecture and \`ImdsSupport\` set to \`v2.0\`.
- **The table** shows the trade at the same 2 vCPUs: t4g.small has 2 GiB and is the only burstable one, c7i-flex.large is x86_64 with 4 GiB, m8g.large is arm64 with 8 GiB.
- **The instance** has tokens required with hop limit 1, and \`standard\` credits because the launch asked for them.
- **User data comes back base64-encoded**, readable by anyone allowed to call \`DescribeInstanceAttribute\`. That is why it holds a parameter name, not a password.
- **The mismatched launch** was refused, and the error names both architectures: an arm64 image needs a Graviton type, an x86_64 image an Intel or AMD type.
- **The account defaults** explain the trap: a t4g launch that says nothing gets \`unlimited\`. After \`modify-instance-metadata-defaults\`, new instances get tokens required and hop limit 2 unless a launch overrides it.
- **What the emulator cannot show:** it never boots Linux, so the user data did not run. On AWS, read \`/var/log/cloud-init-output.log\` through Session Manager, as in the third tab.`
    },
    {
      title: 'Model a month of CPU credits for a t4g.small',
      intro: `The catalogue service idles at 10% CPU most of the day and runs at 60% during the evening ordering rush (16:00 to 22:00). A second profile has a bug: a stuck thread keeps the average at 60% all day. The model replays 30 days hour by hour in both credit modes. Predict which profile is throttled in standard mode, and which one produces a surplus bill in unlimited mode.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `"""CPU credits for one t4g.small over 30 days, in standard and unlimited mode.
Credit table values: 2 vCPUs, 20% baseline per vCPU, 24 credits earned per hour,
at most 576 earned credits banked. One credit = one vCPU at 100% for one minute.
A model for reasoning, not a bill: AWS meters credits by the millisecond."""

VCPUS, BASELINE = 2, 0.20
EARN = BASELINE * VCPUS * 60          # 24 credits per hour
CAP = EARN * 24                       # 576, one day of earnings

def evening_rush(hour):               # stores order between 16:00 and 22:00
    return 0.60 if 16 <= hour < 22 else 0.10

def runaway_thread(hour):             # a stuck thread keeps the average at 60%
    return 0.60

def simulate(profile, mode, days=30):
    balance = surplus = charged = 0.0 # T4g instances get no launch credits
    slow_hours = 0
    for h in range(24 * days):
        net = EARN - profile(h % 24) * VCPUS * 60
        if net >= 0:                  # quiet hour: repay surplus first, then bank
            repay = min(surplus, net)
            surplus -= repay
            balance = min(CAP, balance + net - repay)
        elif balance >= -net:         # busy hour paid from the bank
            balance += net
        elif mode == "standard":      # bank empty: held at the baseline
            balance = 0.0
            slow_hours += 1
        else:                         # unlimited: run on surplus credits
            surplus += -net - balance
            balance = 0.0
            if surplus > CAP:         # more than a day of earnings: billed at once
                charged += surplus - CAP
                surplus = CAP
    return slow_hours, (charged + surplus) / 60

for name, profile in (("evening rush", evening_rush), ("runaway thread", runaway_thread)):
    avg = sum(profile(h) for h in range(24)) / 24
    slow, _ = simulate(profile, "standard")
    _, billed = simulate(profile, "unlimited")
    print(f"{name}: average CPU {avg:.1%} against a {BASELINE:.0%} baseline")
    print(f"  standard mode : {slow} of 720 hours held at the baseline")
    print(f"  unlimited mode: {billed:.1f} surplus vCPU-hours billed (charged, or due when it stops)")`, run: { id: 'm05-l1-credits', env: 'python' } }
      ],
      after: `What to notice:
- **The evening rush averages 22.5%, barely above the 20% baseline.** In standard mode the bank empties two hours before the rush ends, so for the last two hours of every rush the instance is held at the baseline (60 slow hours in the month). Slow catalogue pages at 20:00, during the busiest ordering time, are worse than a small bill.
- **In unlimited mode the same profile is billed 36 surplus vCPU-hours a month**, 72 credits a day. That is cheap insurance, and a sign that a t4g.medium or a fixed-performance type deserves a look.
- **The runaway thread** is the trap: 576 surplus vCPU-hours a month on one instance, with no slowness to make anyone look. At the T4g rate on the pricing page that is more than the instance's own {{cost:ec2.t4g.small.hour * 730}} a month. Multiply by the number of instances in an Auto Scaling group.
- **The fix is visibility, not fear:** a CloudWatch alarm on \`CPUSurplusCreditBalance\` or \`CPUSurplusCreditsCharged\`, and a rule of thumb that a workload whose normal average is above the baseline belongs on m8g, c8g or a flex type.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A t4g.small in unlimited mode (baseline 20% of each of its 2 vCPUs) averages 30% CPU over a full day. What does it cost beyond its hourly price for that day?`, options: [
      { text: 'Nothing: unlimited mode is included in the price', correct: false, why: 'Bursting is free only while the 24-hour average stays at or below the baseline.' },
      { text: '4.8 vCPU-hours at the flat surplus rate', correct: true, why: 'The excess is 10 percentage points on each of 2 vCPUs, so 0.2 vCPU-hours per hour, times 24 hours: 4.8 vCPU-hours, billed at the per-vCPU-hour rate for unlimited mode.' },
      { text: 'Nothing, but the instance is slowed to 20% when its credits run out', correct: false, why: 'That is standard mode. In unlimited mode the instance never slows; it is billed instead.' },
      { text: 'The On-Demand price of an m8g.large for every hour above the baseline', correct: false, why: 'The surplus rate is a flat price per vCPU-hour; there is no switch to another instance type\'s price.' }
    ] },
    { type: 'fill', prompt: `Decode \`c8gd.xlarge\`: series ___ (compute optimised), generation 8, option g means an AWS ___ processor, option d means local ___ disks, and the size xlarge has ___ vCPUs.`, answers: [['c', 'C'], ['Graviton', 'Graviton4', 'AWS Graviton'], ['instance store', 'NVMe instance store', 'instance-store', 'NVMe'], ['4', 'four']], explain: `c is compute optimised (2 GiB per vCPU), 8 the generation (Graviton4), g Graviton, d instance store volumes, and xlarge is 4 vCPUs: large is 2 and each size step doubles.` },
    { type: 'predict', prompt: `The catalogue service has an image-preview feature that fetches any URL a store owner pastes. An attacker pastes \`http://169.254.169.254/latest/meta-data/iam/security-credentials/kl-catalogue-ec2\`. The instance was launched with \`HttpTokens=required\`. What does the attacker get?`, options: [
      { text: 'The role\'s temporary access key, secret key and session token', correct: false, why: 'That is what happens with IMDSv1 (tokens optional): a plain GET returns the credentials.' },
      { text: 'A 401 Unauthorized response and no credentials', correct: true, why: 'With tokens required, a GET without the X-aws-ec2-metadata-token header is refused. The feature makes a plain GET; it cannot first send the PUT and then add the header.' },
      { text: 'Nothing, because the security group blocks 169.254.169.254', correct: false, why: 'Security groups do not filter traffic to the link-local metadata service; IMDSv2 is the control.' },
      { text: 'A timeout, because the hop limit is 1', correct: false, why: 'The request starts on the instance itself, so the hop limit does not stop it. The hop limit stops token responses travelling past the instance, for example to a container behind a bridge.' }
    ] }
  ],
  mistakes: [
    { mistake: 'Copying an AMI ID from a blog post or another Region into scripts and templates. It fails with `InvalidAMIID.NotFound` in ap-south-2, and in ap-south-1 it slowly ages into an unpatched image.', fix: 'Use `resolve:ssm:/aws/service/ami-amazon-linux-latest/…` or your own parameter that the image pipeline updates, so every launch gets the current image.' },
    { mistake: 'Running a Java service that averages 35% CPU on t3 or t4g instances, because they look cheap, and finding `CPUSurplusCreditsCharged` on the bill a month later.', fix: 'Burstable types launch in unlimited mode by default. Alarm on surplus credits, and move steady workloads above the baseline to m8g, c8g or a flex type.' },
    { mistake: 'Putting a database password or an API key in user data "because it is only read at boot".', fix: 'User data is readable from IMDS by anything on the instance and through `DescribeInstanceAttribute` by anyone with that permission. Store the secret in Secrets Manager or as a SecureString parameter and read it at boot with the instance role.' },
    { mistake: 'Enforcing IMDSv2 on an old fleet in one step and breaking an agent that still uses IMDSv1, or never enforcing it because of that fear.', fix: 'Read the `MetadataNoToken` metric, upgrade the SDKs and agents it points to, then set `HttpTokens=required` and the account default. New AL2023 launches are already token-only.' },
    { mistake: 'Building the catalogue JAR with an x86-only native library and launching it on Graviton from an arm64 AMI.', fix: 'Match the AMI architecture (`arm64` or `x86_64`) to the instance type, and test native dependencies on Arm before switching; lesson 5.5 shows how to benchmark.' }
  ],
  production: `**Images.** Bake an AMI per release (AL2023, Corretto 25, the catalogue JAR, the CloudWatch agent) and keep user data for the few values that differ per environment. Boot time decides how fast an Auto Scaling group can react to the evening rush, and a baked image removes the dependency on package repositories during scale-out. Publish each image ID in a parameter such as \`/kl/ami/catalogue\` and copy the image to ap-south-2 for disaster recovery.

**Choosing a type.** Start Java services on a Graviton general-purpose type (m8g, or m9g where its price performance wins) and confirm with a benchmark of your own code. Use t4g for development, test and low steady load, with credit alarms. Monthly On-Demand cost for one instance running all month: t4g.small {{cost:ec2.t4g.small.hour * 730}}, c7i-flex.large {{cost:ec2.c7i-flex.large.hour * 730}}, m8g.large {{cost:ec2.m8g.large.hour * 730}}. Savings Plans and Spot change these figures ({{lesson:m05-l5}}); the Free plan does not allow Savings Plans or Reserved Instances.

**Security.** IMDSv2 required everywhere and as the account default, no key pair (lesson 5.3), an instance profile that allows only what the service calls, encrypted EBS volumes (lesson 5.2), and a private subnet with no public IPv4 address. On a JVM, set \`-XX:MaxRAMPercentage\` so the heap fits the instance's memory and leaves room for the operating system and agents.`,
  deeper: `### Why the token stops SSRF
SSRF bugs usually let an attacker choose a URL that the server then fetches with GET and the server's own headers. IMDSv2 needs a PUT with a custom header to create the token, and a second request carrying that token in another custom header. Open proxies and misconfigured reverse proxies usually add \`X-Forwarded-For\`, and IMDS refuses token requests that carry it. The hop limit is the IP time-to-live on the token response: at 1 it dies at the first router, so even a proxy elsewhere on the network cannot relay a token. The 2019 breach that made IMDSv2 famous used a misconfigured web application firewall to send a plain GET to IMDSv1.

### What cloud-init does on the first boot
cloud-init runs in stages: it sets up networking from the metadata, writes SSH host keys and \`/etc/hosts\`, applies \`#cloud-config\` modules (packages, users, files), and in the final stage runs user-data scripts through its scripts-user module. Scripts run once per instance; a stop and start does not repeat them. For work on every boot, put a script in \`/var/lib/cloud/scripts/per-boot/\` or write a systemd unit as the example does. Changing user data requires the instance to be stopped, so in a fleet you change the launch template and replace instances instead.

### Instance metadata tags
With \`InstanceMetadataTags=enabled\`, software can read the instance's tags from IMDS (\`/latest/meta-data/tags/instance\`), for example an \`env\` tag that picks the parameter path. Tag keys must not contain spaces or a slash to appear there.`,
  interview: {
    answer: `I start from the workload. For a Java service I usually choose a Graviton general-purpose type such as m8g.large, after benchmarking my own code, and keep burstable t4g types for development or spiky low-average loads, with CPU-credit alarms, because T instances launch in unlimited mode by default. I launch from an AMI resolved through an SSM parameter, ideally an image baked with the runtime and the JAR, so boot is fast and every instance is identical; user data only handles per-environment settings and never carries secrets. Every instance requires IMDSv2, which closes the SSRF path to the role's credentials, and I set it as the account default too. There is no key pair: access goes through Session Manager.`,
    followups: [
      { q: 'Why does IMDSv2 stop SSRF when IMDSv1 did not?', a: 'IMDSv1 returns credentials to any GET from the instance, and an SSRF bug is exactly a GET to a URL the attacker picks. IMDSv2 needs a PUT with a custom header to create a session token and the token in another header on every request. A typical SSRF cannot do either, IMDS rejects token requests with X-Forwarded-For, and the hop limit keeps tokens from leaving the instance.' },
      { q: 'When would you bake an AMI rather than install everything in user data?', a: 'For production fleets that scale: a baked image boots in seconds, is tested once and is identical on every instance, and scale-out does not depend on package repositories. User data suits labs, fast-changing prototypes and per-environment values. Most teams combine them: a baked image plus a short user-data script that reads configuration.' }
    ]
  },
  recall: {
    line: 'Name = series + generation + options + size (m8gd.2xlarge); T types launch unlimited (watch surplus credits); AMI ID from /aws/service/ami-amazon-linux-latest/…; user data runs once as root, no secrets; IMDSv2 = PUT token, then GET with the token header.',
    cards: [
      { front: 'What does each part of `c8gd.xlarge` mean?', back: 'c compute optimised, 8th generation, g Graviton, d local instance store, xlarge = 4 vCPUs (8 GiB on a c type).' },
      { front: 'What happens when a T instance runs out of credits?', back: 'Standard mode: it is held at its baseline. Unlimited mode (the default for T4g and T3): it keeps full speed and surplus credits are billed per vCPU-hour if the 24-hour average stays above the baseline.' },
      { front: 'Which two requests does an IMDSv2 client make?', back: 'PUT /latest/api/token with X-aws-ec2-metadata-token-ttl-seconds, then GET the metadata path with X-aws-ec2-metadata-token.' }
    ]
  },
  quick: [
    { id: 'm05-l1-q1', type: 'single', stem: 'Which launch setting makes the instance metadata service refuse requests that carry no session token?', options: [
      { text: '`HttpTokens=required`', correct: true, why: 'That is IMDSv2 required: requests without a valid token get 401.' },
      { text: '`HttpEndpoint=disabled`', correct: false, why: 'That switches the metadata service off completely, which also stops the SDK from getting the role\'s credentials.' },
      { text: '`HttpPutResponseHopLimit=1`', correct: false, why: 'The hop limit controls how far token responses can travel; on its own it does not make tokens mandatory.' },
      { text: '`InstanceMetadataTags=enabled`', correct: false, why: 'That exposes the instance\'s tags through IMDS; it has nothing to do with tokens.' }
    ] },
    { id: 'm05-l1-q2', type: 'short', stem: 'Complete the public Parameter Store name for the latest standard Amazon Linux 2023 AMI for Graviton: `/aws/service/ami-amazon-linux-latest/___`', accept: ['al2023-ami-kernel-default-arm64', 're:^\\s*al2023-ami-kernel-default-arm64\\s*$'], explain: '`al2023-ami-kernel-default-arm64` (use `-x86_64` for Intel and AMD, `al2023-ami-minimal-kernel-default-…` for the minimal image). Pass it as `resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64`.' },
    { id: 'm05-l1-q3', type: 'multi', stem: 'Which two statements about t4g instances are true? (Choose two.)', options: [
      { text: 'They launch in unlimited credit mode unless the launch or the account default says otherwise', correct: true, why: 'T4g, T3, T3a, T8i and T9g all default to unlimited.' },
      { text: 'A t4g.small earns 24 CPU credits per hour', correct: true, why: 'Baseline 20% × 2 vCPUs × 60 minutes = 24 credits per hour, up to 576 banked.' },
      { text: 'In standard mode, surplus credits are billed per vCPU-hour', correct: false, why: 'Standard mode never bills surplus; the instance is held at its baseline instead.' },
      { text: 'They run on Intel processors', correct: false, why: 'The g means AWS Graviton (Arm); t3 is the Intel burstable family.' }
    ] }
  ],
  refs: [
    { title: 'Configure instance metadata options for new instances (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-IMDS-new-instances.html' },
    { title: 'Unlimited mode concepts for burstable instances (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances-unlimited-mode-concepts.html' },
    { title: 'Launching AL2023 using the SSM parameter and AWS CLI (Amazon Linux 2023 User Guide)', url: 'https://docs.aws.amazon.com/linux/al2023/ug/ec2.html' }
  ]
}]);
