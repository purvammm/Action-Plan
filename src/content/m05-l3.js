/* Lesson 5.3 (30 minutes): operating without SSH. Session Manager, Run Command, Patch Manager and
   Parameter Store through the SSM Agent, Default Host Management Configuration, EC2 Instance Connect,
   and when a key pair is still needed. */
COURSE.addLessons('m05', [{
  id: 'm05-l3',
  num: '5.3',
  title: 'Operating without SSH: Systems Manager and EC2 Instance Connect',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m05-l1', 'm03-l5', 'm02-l7'],
  exam: ['1.2', '1.1'],
  simple: `Production teams do not open port 22 or hand out SSH keys. An agent on each instance connects out to AWS Systems Manager, which lets you open a shell (Session Manager), run a command across the fleet (Run Command), patch on a schedule (Patch Manager) and read configuration (Parameter Store). IAM decides who may do what, and CloudTrail records it. When you really need SSH, EC2 Instance Connect gives you a key that lives for 60 seconds.`,
  analogy: {
    text: `KiranaLoop's warehouse in Bhiwandi does not give every technician a copy of the shutter key. A staffed reception desk checks the technician's ID against the day's list, writes the visit in the register, and the staff inside open the door. For the rare job that needs the back gate, reception issues a pass that expires in one minute.`,
    limit: `A reception desk cannot see what a visitor does once inside; Session Manager can record the whole session, keystrokes and output, to CloudWatch Logs or S3.`
  },
  how: [
    `### Why production instances have no SSH
An open port 22 is a target for every scanner on the internet. SSH keys get copied to laptops, shared, never rotated, and outlive the people who held them, and nothing records who ran which command. KiranaLoop's app instances sit in private subnets, accept traffic only from the ALB, have no key pair and need no bastion host.

### How Systems Manager reaches a private instance
The SSM Agent, preinstalled on Amazon Linux 2023 AMIs, makes outbound HTTPS connections to {{term:AWS Systems Manager}}; nothing connects inwards. An instance becomes a **managed instance** when three things are true:

1. The agent is running.
2. It can reach the \`ssm\` and \`ssmmessages\` endpoints on port 443, through {{term:interface endpoint}}s ({{lesson:m03-l5}}) or a NAT gateway.
3. It has credentials: an {{term:instance profile}} whose role has the AWS managed policy \`AmazonSSMManagedInstanceCore\` ({{lesson:m02-l4}}), or **Default Host Management Configuration** (DHMC), an account setting per Region that gives every instance a Systems Manager role without a profile. DHMC needs IMDSv2 and SSM Agent 3.2.582.0 or later, and can take 30 minutes to apply.`,
    { type: 'diagram', kind: 'sequence', id: 'm05-l3-d1', title: 'A Session Manager session, with no inbound port', desc: 'First the SSM Agent on the kl-catalogue instance connects outwards to Systems Manager on HTTPS port 443 and keeps a channel open. An engineer then calls StartSession or SendCommand, signed with IAM credentials; IAM authorises the call and CloudTrail records who, what and when. Systems Manager passes the session or command to the agent over the channel the agent opened. The agent streams output back, and Systems Manager can log the session to CloudWatch Logs or S3. The engineer sees the shell or the command output. No inbound port, key pair or bastion is involved.', actors: ['Engineer', 'IAM and CloudTrail', 'Systems Manager', 'SSM Agent on kl-catalogue'],
      steps: [
        { from: 3, to: 2, label: 'outbound HTTPS 443: register, keep a channel open' },
        { from: 0, to: 2, label: 'StartSession or SendCommand, signed with IAM credentials' },
        { note: 'IAM authorises the call; CloudTrail records who, what and when', at: 1 },
        { from: 2, to: 3, label: 'session or command over the agent\'s own channel' },
        { from: 3, to: 2, label: 'output stream; session log to CloudWatch Logs or S3', style: 'dashed' },
        { from: 2, to: 0, label: 'shell or command output', style: 'dashed' },
        { note: 'no inbound port, no key pair, no bastion', at: 3 }
      ] },
    { type: 'table', caption: 'Four Systems Manager tools that use the same agent', head: ['Tool', 'What it does', 'KiranaLoop uses it to'], rows: [
      ['{{term:Session Manager}}', 'A shell or port forwarding through the agent, with no inbound port or key. IAM decides who may open a session on which instances, for example by tag; sessions can be logged to CloudWatch Logs or S3 and encrypted with KMS.', 'Inspect a slow catalogue instance; reach the orders database from a laptop through port forwarding'],
      ['Run Command', 'Runs an SSM document such as `AWS-RunShellScript` on instances chosen by ID or tag, with concurrency and error limits, and keeps the output.', 'Restart the service or collect thread dumps across the fleet'],
      ['Patch Manager', 'Patch baselines (`AWS-AmazonLinux2023DefaultPatchBaseline`) and the `AWS-RunPatchBaseline` document in `Scan` or `Install` mode, on a schedule.', 'Produce weekly evidence that the fleet is patched'],
      ['{{term:Parameter Store}}', 'Configuration and {{term:SecureString}} values by path ({{lesson:m02-l7}}), plus AWS public parameters such as the latest AMI.', 'Let user data read `/kl/catalogue/prod/*` at boot']
    ] },
    `Every action is an AWS API call, so CloudTrail shows who started which session or command. In an Auto Scaling group, replace rather than patch in place: bake a patched AMI and roll it out with instance refresh ({{lesson:m05-l4}}), and keep Patch Manager scans as evidence.

### EC2 Instance Connect, and when a key pair is still needed
**EC2 Instance Connect** covers the rare job that needs real SSH, such as copying a heap dump with \`scp\`. Its \`SendSSHPublicKey\` API, allowed by IAM per instance and OS user, places your public key in the instance metadata for 60 seconds, and your SSH client must connect within that time. It is preinstalled on AL2023, recorded in CloudTrail and free. It is still SSH, so port 22 must be reachable: from a public address, or privately through an **EC2 Instance Connect Endpoint**, which needs no public IP and no bastion.

A key pair is still needed for Windows instances when you must decrypt the Administrator password, for AMIs that have neither SSM Agent nor Instance Connect (some vendor appliances), and as a last resort when the agent is broken; for an instance that will not boot properly, the EC2 Serial Console is the better tool. KiranaLoop launches app instances with no key pair at all.`
  ],
  examples: [
    {
      title: 'Manage the catalogue fleet without a single open port',
      intro: `The first tab is an IAM policy for engineers; the second runs on AWS Emulator, which registers instances with Systems Manager the way AWS does but simulates the agent, so commands return a plausible result instead of running on a real operating system. Before you run it, predict which of the two instances appears as a managed instance.`,
      tabs: [
        { label: 'session-policy.json', lang: 'json', file: 'session-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "SessionsOnlyOnCatalogueInstances",
      "Effect": "Allow",
      "Action": "ssm:StartSession",
      "Resource": "arn:aws:ec2:ap-south-1:*:instance/*",
      "Condition": { "StringEquals": { "ssm:resourceTag/app": "catalogue" } }
    },
    {
      "Sid": "ShellAndDatabasePortForwardingOnly",
      "Effect": "Allow",
      "Action": "ssm:StartSession",
      "Resource": [
        "arn:aws:ssm:ap-south-1:*:document/SSM-SessionManagerRunShell",
        "arn:aws:ssm:ap-south-1::document/AWS-StartPortForwardingSessionToRemoteHost"
      ]
    },
    {
      "Sid": "EndOrResumeOnlyYourOwnSessions",
      "Effect": "Allow",
      "Action": ["ssm:TerminateSession", "ssm:ResumeSession"],
      "Resource": "arn:aws:ssm:*:*:session/\${aws:userid}-*"
    }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. The instance role: core Systems Manager permissions only, inside an instance profile
aws iam create-role --role-name kl-catalogue-ec2 --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}' --query Role.Arn --output text
aws iam attach-role-policy --role-name kl-catalogue-ec2 --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam create-instance-profile --instance-profile-name kl-catalogue-ec2 --query InstanceProfile.Arn --output text
aws iam add-role-to-instance-profile --instance-profile-name kl-catalogue-ec2 --role-name kl-catalogue-ec2

# 2. Two instances, no key pair, IMDSv2 required; only kl-catalogue-1 gets the profile
A=$(aws ec2 run-instances --image-id resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --instance-type t4g.small --metadata-options HttpTokens=required --iam-instance-profile Name=kl-catalogue-ec2 --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=kl-catalogue-1},{Key=app,Value=catalogue}]' --query 'Instances[0].InstanceId' --output text)
B=$(aws ec2 run-instances --image-id resolve:ssm:/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-arm64 --instance-type t4g.small --metadata-options HttpTokens=required --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=kl-catalogue-2},{Key=app,Value=catalogue}]' --query 'Instances[0].InstanceId' --output text)
echo "kl-catalogue-1 is $A, kl-catalogue-2 is $B"
sleep 3
aws ec2 describe-instances --instance-ids $A $B --query 'Reservations[].Instances[].[Tags[?Key==\`Name\`]|[0].Value,KeyName,IamInstanceProfile.Arn]' --output text
aws ssm describe-instance-information --query 'InstanceInformationList[].[InstanceId,PingStatus,PlatformName,PlatformVersion,AgentVersion]' --output text
aws ssm get-service-setting --setting-id /ssm/managed-instance/default-ec2-instance-management-role --query ServiceSetting.SettingValue --output text

# 3. Run Command on every managed instance tagged app=catalogue, half of them at a time
CMD=$(aws ssm send-command --document-name AWS-RunShellScript --targets Key=tag:app,Values=catalogue --parameters 'commands=["uptime"]' --max-concurrency 50% --max-errors 0 --comment "kl: uptime check" --query Command.CommandId --output text)
aws ssm wait command-executed --command-id $CMD --instance-id $A
aws ssm list-command-invocations --command-id $CMD --details --query 'CommandInvocations[].[InstanceId,Status,CommandPlugins[0].Output]' --output text

# 4. Configuration the boot script reads, by path
aws ssm put-parameter --name /kl/catalogue/prod/db-host --type String --value orders-db.internal.kiranaloop.in --query Version
aws ssm put-parameter --name /kl/catalogue/prod/page-size --type String --value 50 --query Version
aws ssm get-parameters-by-path --path /kl/catalogue/prod --query 'Parameters[].[Name,Value]' --output text

# 5. Patch Manager: the default AL2023 baseline, and a weekly scan at 02:30 IST on Sundays (21:00 UTC Saturday)
aws ssm describe-patch-baselines --filters Key=NAME_PREFIX,Values=AWS-AmazonLinux2023 --query 'BaselineIdentities[].[BaselineName,OperatingSystem,DefaultBaseline]' --output text
aws ssm create-association --association-name kl-weekly-patch-scan --name AWS-RunPatchBaseline --targets Key=tag:app,Values=catalogue --parameters Operation=Scan --schedule-expression 'cron(0 21 ? * SAT *)' --query 'AssociationDescription.[AssociationName,Name,ScheduleExpression]' --output text

# 6. Who may open sessions: the policy from the first tab
aws iam create-policy --policy-name kl-sessions-catalogue --policy-document file://session-policy.json --query Policy.Arn --output text

# 7. EC2 Instance Connect: a throwaway key that stays in the instance metadata for 60 seconds
ssh-keygen -q -t ed25519 -N '' -C kl-oncall -f kl-oncall-key
aws ec2-instance-connect send-ssh-public-key --instance-id $A --instance-os-user ec2-user --ssh-public-key file://kl-oncall-key.pub`, run: { id: 'm05-l3-ssm', env: 'emulator', transcript: true } },
        { label: 'Sessions', lang: 'bash', illustrative: 'needs a real instance and the Session Manager plugin for the AWS CLI; AWS Emulator has no session data channel', code: `# A shell on the instance: no port 22, no key, and the session is logged if logging is on
aws ssm start-session --target i-0123456789abcdef0

# Port forwarding to the private orders database through the instance (no SSH, no bastion)
aws ssm start-session --target i-0123456789abcdef0 --document-name AWS-StartPortForwardingSessionToRemoteHost --parameters '{"host":["kl-orders-db.c1a2b3d4e5f6.ap-south-1.rds.amazonaws.com"],"portNumber":["5432"],"localPortNumber":["15432"]}'
# then, in another terminal on your machine: psql -h localhost -p 15432 -U kl_reader kl_orders

# Real SSH for a rare job: Instance Connect through an EC2 Instance Connect Endpoint
aws ec2-instance-connect ssh --instance-id i-0123456789abcdef0 --os-user ec2-user --connection-type eice` }
      ],
      after: `What to notice:
- **Neither instance has a key pair** (\`None\` in the \`KeyName\` column), and only kl-catalogue-1 has the instance profile.
- **Only kl-catalogue-1 is a managed instance.** kl-catalogue-2 runs the same AMI with the same agent, but it has no credentials, and Default Host Management Configuration is off (\`$None\`), so it cannot register. On AWS you would see the same: an agent with no credentials stays invisible.
- **Run Command targeted a tag, not instance IDs**, so instances launched tomorrow by an Auto Scaling group are included automatically. It reached only the managed instance. \`--max-concurrency 50%\` and \`--max-errors 0\` are the safety catch for fleet-wide changes. The \`uptime\` output here comes from the emulator's simulated agent.
- **Parameters by path** return the whole \`/kl/catalogue/prod\` tree in one call, which is how a boot script or the application loads its settings.
- **Patch Manager** has an AWS default baseline for Amazon Linux 2023, and the association runs \`AWS-RunPatchBaseline\` in \`Scan\` mode, which reports missing patches without installing anything or rebooting.
- **The session policy** was accepted. Its tag condition limits sessions to app=catalogue instances, and the session resource pattern lets engineers end only their own sessions. AWS Emulator does not enforce IAM, so test such policies with the IAM policy simulator on AWS.
- **Instance Connect** accepted a freshly generated public key for kl-catalogue-1. Within 60 seconds an SSH client holding the private key could log in, if a network path to port 22 existed; afterwards the key is gone.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `kl-catalogue-3 is in a private subnet with working interface endpoints for ssm and ssmmessages. SSM Agent is running and IMDSv2 is required. It has **no instance profile**, and Default Host Management Configuration is **on** in ap-south-1. Will it become a managed instance?`, options: [
      { text: 'Yes, within about 30 minutes, using the DHMC role', correct: true, why: 'DHMC gives the agent credentials without an instance profile, as long as IMDSv2 is used and the agent is 3.2.582.0 or later. It can take up to 30 minutes.' },
      { text: 'No: an instance profile is always required', correct: false, why: 'That was true before DHMC. Now an account and Region setting can supply the role.' },
      { text: 'No: a private subnet also needs a NAT gateway', correct: false, why: 'The interface endpoints already give the agent its path to Systems Manager.' },
      { text: 'Only after port 22 is opened to the endpoints', correct: false, why: 'The agent makes outbound connections on 443; no inbound port is involved.' }
    ] },
    { type: 'mcq', prompt: 'Which situation still needs an EC2 key pair?', options: [
      { text: 'Retrieving and decrypting the Administrator password of a Windows instance with `get-password-data`', correct: true, why: 'The password is encrypted with the key pair\'s public key, so you need the private key to read it.' },
      { text: 'SSH with EC2 Instance Connect', correct: false, why: 'Instance Connect pushes a temporary public key for 60 seconds; no key pair is needed at launch.' },
      { text: 'Port forwarding to an RDS database with Session Manager', correct: false, why: 'Session Manager uses the SSM Agent and IAM, not SSH keys.' },
      { text: 'Installing patches with Patch Manager', correct: false, why: 'Patch Manager runs through the agent like Run Command.' }
    ] },
    { type: 'command', prompt: 'Write one AWS CLI command that runs `systemctl restart catalogue` on every instance tagged `app=catalogue`, two instances at a time, stopping after the first error.', accept: ['re:^(?=.*\\bsend-command\\b)(?=.*AWS-RunShellScript)(?=.*Key=tag:app,Values=catalogue)(?=.*--max-concurrency[ =]2\\b)(?=.*--max-errors[ =]0\\b)(?=.*systemctl restart catalogue).*$'], model: `aws ssm send-command --document-name AWS-RunShellScript --targets Key=tag:app,Values=catalogue --parameters 'commands=["systemctl restart catalogue"]' --max-concurrency 2 --max-errors 0 --comment "kl: rolling restart"`, explain: '`--targets` with a tag picks the fleet, `--max-concurrency 2` limits how many instances run it at once, and `--max-errors 0` stops sending the command to more instances after the first failure, so one bad change cannot take down every instance behind the ALB.' }
  ],
  mistakes: [
    { mistake: 'Opening port 22 to 0.0.0.0/0 "for a quick look" during an incident and leaving it open.', fix: 'Use Session Manager. If SSH is really needed, use Instance Connect through an EC2 Instance Connect Endpoint and allow port 22 only from the endpoint\'s security group. The AWS Config rule `restricted-ssh` finds the open ones.' },
    { mistake: 'An instance never appears in Systems Manager, and the team adds a public IP to "fix the network".', fix: 'Check the three requirements: the agent is running; the subnet reaches ssm and ssmmessages on 443 (endpoints with private DNS and a security group that allows 443 from the instance, or a NAT route); and there are credentials (an instance profile with `AmazonSSMManagedInstanceCore`, or DHMC with IMDSv2).' },
    { mistake: 'Granting every developer `ssm:StartSession` and `ssm:SendCommand` on `*`.', fix: '`AWS-RunShellScript` runs as root, so SendCommand on production is root access. Scope both by tag and document, use separate roles for production, and log every session.' },
    { mistake: 'Patching Auto Scaling instances in place with `RebootIfNeeded` at 19:00, in the middle of the evening rush, while new instances keep launching from the old AMI.', fix: 'Bake a patched AMI and use instance refresh. Use Patch Manager in `Scan` mode for evidence, and schedule any in-place installs in a maintenance window outside the rush.' }
  ],
  production: `**Cost.** Session Manager, Run Command, Patch Manager and standard parameters have no charge of their own. You pay for the path and the logs. In private subnets without NAT, the ssm and ssmmessages interface endpoints cost {{price:vpc.endpoint.interface.hour}} per endpoint per AZ per hour, about {{cost:vpc.endpoint.interface.hour * 2 * 2 * 730}} a month for both in two AZs, plus CloudWatch Logs storage for session logs. Advanced parameters and higher Parameter Store throughput are billed ([pricing](https://aws.amazon.com/systems-manager/pricing/)).

**Security.** Turn on session logging to S3 or CloudWatch Logs with a KMS key, set an idle session timeout, and run sessions as a named OS user rather than root. Restrict \`StartSession\` and \`SendCommand\` by tag, keep no security group rule for port 22, and if Instance Connect is allowed, allow it only through an Instance Connect Endpoint and only to an on-call role. CloudTrail records \`StartSession\`, \`SendCommand\` and \`SendSSHPublicKey\`; alarm on their use in production outside planned work.

**Operations.** Store fleet procedures (thread dumps, log collection, a safe restart) as versioned SSM documents rather than pasted shell, and send Run Command output to S3 so it survives the instance.`,
  deeper: `### Inside a session
The agent keeps a WebSocket connection open to ssmmessages. Session traffic travels inside it over TLS, and you can add a second layer of encryption with a KMS key in the session preferences. Port forwarding documents (\`AWS-StartPortForwardingSession\` and \`…ToRemoteHost\`) carry a TCP stream through the same channel, so an engineer can reach the orders database on 5432 through an app instance without a bastion and without opening the database to anything new.

### DHMC or an instance profile?
DHMC assumes the role you choose (AWS suggests \`AWSSystemsManagerDefaultEC2InstanceManagementRole\` with the \`AmazonSSMManagedEC2InstanceDefaultPolicy\` policy) for every instance in the Region. The agent tries the instance profile first: if the profile's role allows \`ssm:UpdateInstanceInformation\`, DHMC is not used. A clean split is DHMC for management everywhere and instance profiles for each application's own permissions, such as reading its parameters and its S3 bucket.

### SSH tools over Session Manager
Tools that insist on SSH, such as \`scp\` or remote development in an IDE, can tunnel through Session Manager with the \`AWS-StartSSHSession\` document as an SSH ProxyCommand. That removes the open port but still needs a key on the instance, which EC2 Instance Connect can supply for 60 seconds.`,
  interview: {
    answer: `I don't open port 22 or create key pairs. Every instance runs the SSM Agent, which connects outbound to Systems Manager through interface endpoints, with credentials from an instance profile that has AmazonSSMManagedInstanceCore or from Default Host Management Configuration. Engineers use Session Manager, authorised by IAM policies scoped by tags, with sessions logged to S3 or CloudWatch Logs and every start in CloudTrail. Fleet-wide work goes through Run Command with concurrency and error limits, patch compliance through Patch Manager scans, and configuration through Parameter Store. If someone truly needs SSH, EC2 Instance Connect pushes a 60-second key through an Instance Connect Endpoint, so there is still no public address and no long-lived key.`,
    followups: [
      { q: 'An instance does not appear in Systems Manager. How do you troubleshoot it?', a: 'Check the three requirements in order. Is the agent running? Can it reach ssm and ssmmessages on 443: interface endpoints with private DNS, an endpoint security group that allows 443 from the instance, or a NAT route? Does it have credentials: an instance profile with AmazonSSMManagedInstanceCore, or DHMC with IMDSv2 and a recent agent? Reachability Analyzer tests the network path, and the agent log, readable through the EC2 Serial Console, shows the error.' },
      { q: 'When would you still create a key pair?', a: 'For Windows instances when I need to decrypt the Administrator password, for vendor AMIs that run neither SSM Agent nor Instance Connect, and as a documented break-glass path. Even then I keep the private key in Secrets Manager and port 22 closed by default.' }
    ]
  },
  recall: {
    line: 'SSM Agent dials out on 443 (ssm, ssmmessages); managed instance = agent + path + credentials (AmazonSSMManagedInstanceCore profile or DHMC); Session Manager = shell and port forwarding with IAM and logs; Run Command = fleet commands by tag; Patch Manager = baselines + AWS-RunPatchBaseline; Instance Connect = SSH key for 60 seconds.',
    cards: [
      { front: 'What three things make an EC2 instance a managed instance?', back: 'A running SSM Agent, a network path to ssm and ssmmessages on 443, and credentials from an instance profile (AmazonSSMManagedInstanceCore) or Default Host Management Configuration.' },
      { front: 'How long does an EC2 Instance Connect key stay valid, and where is it put?', back: '60 seconds, in the instance metadata, where sshd looks it up when you connect.' },
      { front: 'Which Patch Manager operation reports missing patches without changing the instance?', back: '`Scan` in the AWS-RunPatchBaseline document; `Install` applies patches and may reboot.' }
    ]
  },
  quick: [
    { id: 'm05-l3-q1', type: 'single', stem: 'What does EC2 Instance Connect do when you connect to an instance with it?', options: [
      { text: 'It places your SSH public key in the instance metadata for 60 seconds', correct: true, why: 'sshd on the instance looks the key up there; after 60 seconds it is gone.' },
      { text: 'It creates a key pair and stores the private key in Secrets Manager', correct: false, why: 'No key pair is created; you bring a public key, often a fresh one.' },
      { text: 'It adds an inbound rule for port 22 to the security group', correct: false, why: 'It changes no security group; you still need a network path to port 22.' },
      { text: 'It opens a Session Manager session', correct: false, why: 'Instance Connect is SSH. Session Manager is a separate tool that uses the SSM Agent.' }
    ] },
    { id: 'm05-l3-q2', type: 'multi', stem: 'An instance in a private subnet with no NAT gateway must be reachable through Session Manager. Which two are required? (Choose two.)', options: [
      { text: 'Interface endpoints for ssm and ssmmessages that the instance can reach on port 443', correct: true, why: 'They are the agent\'s path to Systems Manager without NAT.' },
      { text: 'Credentials for the agent: an instance profile with AmazonSSMManagedInstanceCore, or DHMC', correct: true, why: 'Without credentials the agent cannot register.' },
      { text: 'An inbound security group rule for port 22', correct: false, why: 'Session Manager needs no inbound rule at all.' },
      { text: 'An Elastic IP address on the instance', correct: false, why: 'The endpoints are private; a public address would only add exposure.' }
    ] },
    { id: 'm05-l3-q3', type: 'short', stem: 'Name the AWS managed policy that gives an instance role the core Systems Manager permissions.', accept: ['AmazonSSMManagedInstanceCore', 're:^\\s*(arn:aws:iam::aws:policy/)?AmazonSSMManagedInstanceCore\\s*$'], explain: '`AmazonSSMManagedInstanceCore` lets the agent register and use Session Manager, Run Command and Patch Manager. Add the application\'s own permissions in separate policies.' }
  ],
  refs: [
    { title: 'AWS Systems Manager Session Manager (AWS Systems Manager User Guide)', url: 'https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html' },
    { title: 'Managing EC2 instances automatically with Default Host Management Configuration', url: 'https://docs.aws.amazon.com/systems-manager/latest/userguide/fleet-manager-default-host-management-configuration.html' },
    { title: 'Connect to your Linux instance using EC2 Instance Connect (Amazon EC2 User Guide)', url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/connect-linux-inst-eic.html' }
  ]
}]);
