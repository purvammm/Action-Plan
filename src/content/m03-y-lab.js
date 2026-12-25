/* Module 3 lab: build the KiranaLoop VPC. Files in labs/m03-vpc/. */
COURSE.extendModule('m03', {
  lab: {
    id: 'm03-lab',
    title: 'Build the KiranaLoop VPC',
    minutes: 60,
    project: 'P1',
    milestone: 'M3 network',
    billing: { hourly: true, warning: `Two interface endpoints (ssm and ssmmessages, {{price:vpc.endpoint.interface.hour}} each per hour in one AZ), a t4g.micro instance ({{price:ec2.t4g.micro.hour}} per hour) and its 8 GB gp3 volume are billed from the moment they exist, and each Reachability Analyzer analysis costs {{price:vpc.reachability.analysis}}. On the Free plan these come out of your credits. Run \`cleanup.sh\` before you stop for the day.`, timerMinutes: 50 },
    goal: `Build the network the rest of the course runs in, with the CLI so that every resource is something you created on purpose: kl-vpc across two AZs with public, private and isolated subnets, route tables that make each tier what it is, the three-tier security groups, and a private instance with no public address that you reach through Session Manager and that reads S3 through a gateway endpoint, with no NAT gateway anywhere.`,
    done: `The instance lists the lab bucket through the gateway endpoint, the private route table shows the S3 prefix list route, Reachability Analyzer reports no path from the internet to port 8080, and after \`cleanup.sh\` the sweep is clean.`,
    ran: `Tested on 24 and 25 December 2026 in the build sandbox, which has no AWS account. Against AWS Emulator 1.0.1367: \`solution/build-vpc.sh\` (twice, to confirm it reuses what exists), \`verify.sh\` with the instance checks skipped, and \`cleanup.sh\` (twice), with the outputs shown on this page. The emulator implements the EC2 control plane, endpoints, Systems Manager registration and Reachability Analyzer, but runs no real instance: the Session Manager shell and the S3 listing from inside the instance need your account and were not run. All scripts pass \`bash -n\`.`,
    setup: [
      `You need the Module 1 baseline (the \`kl-dev\` profile and the sweep) and, to open a shell on the instance, the Session Manager plugin for the AWS CLI installed in WSL 2. Work in \`labs/m03-vpc\`. \`starter/build-vpc.sh\` has three EXERCISE gaps; \`solution/build-vpc.sh\` is complete.`,
      { type: 'diagram', id: 'm03-lab-d1', title: 'What you build', desc: 'kl-vpc 10.20.0.0/16 spans ap-south-1a and ap-south-1b. Public subnets 10.20.0.0/24 and 10.20.1.0/24 route 0.0.0.0/0 to the internet gateway. Private subnets 10.20.10.0/24 and 10.20.11.0/24 have only the local route and the S3 prefix-list route to the gateway endpoint. Isolated subnets 10.20.20.0/24 and 10.20.21.0/24 have only the local route. The instance kl-m03-app runs in the private subnet in ap-south-1a with no public IP; Session Manager reaches it through the ssm and ssmmessages interface endpoints in the same subnet; it reads the lab bucket through the S3 gateway endpoint.', w: 5, h: 3,
        groups: [
          { label: 'kl-vpc 10.20.0.0/16', from: [1, 0], to: [3, 2], kind: 'vpc' },
          { label: 'Public · 10.20.0.0/24, 10.20.1.0/24', from: [1, 0], to: [3, 0], kind: 'public' },
          { label: 'Private · 10.20.10.0/24, 10.20.11.0/24', from: [1, 1], to: [3, 1], kind: 'private' },
          { label: 'Isolated · 10.20.20.0/24, 10.20.21.0/24', from: [1, 2], to: [3, 2], kind: 'isolated' }
        ],
        nodes: [
          { id: 'you', label: 'You (WSL 2)', sub: 'aws ssm start-session', icon: 'laptop', at: [0, 1] },
          { id: 'igw', label: 'Internet gateway', sub: 'public route tables only', icon: 'gateway', at: [0, 0] },
          { id: 'ssm', label: 'ssm, ssmmessages', sub: 'interface endpoints, 1a', icon: 'endpoint', at: [1, 1] },
          { id: 'app', label: 'kl-m03-app', sub: 't4g.micro, no public IP', icon: 'instance', at: [2, 1], tone: 'accent' },
          { id: 'vpce', label: 'S3 gateway endpoint', sub: 'pl-… route', icon: 'endpoint', at: [3, 1] },
          { id: 's3', label: 'kl-m03-<account>', sub: 'hello.txt', icon: 'bucket', at: [4, 1] },
          { id: 'db', label: 'Data tier (empty)', sub: 'local route only', icon: 'db', at: [2, 2], tone: 'muted' }
        ],
        edges: [
          { from: 'you', to: 'ssm', label: 'Session Manager', style: 'dashed' }, { from: 'ssm', to: 'app' },
          { from: 'app', to: 'vpce', label: 'S3 API' }, { from: 'vpce', to: 's3' }, { from: 'igw', to: 'app', label: 'no path', style: 'dotted' }
        ] }
    ],
    steps: [
      { title: 'Rehearse the whole build against AWS Emulator', md: `Point a terminal at the emulator (\`source ../tools/emulator-env.sh\`) and run the solution once, end to end. Each section prints the IDs it created; read them against the diagram. Then run it again: it finds everything by name and tag and creates nothing new.`,
        code: { lang: 'bash', code: `IAM_WAIT=1 solution/build-vpc.sh`, run: { id: 'm03-lab-build', env: 'emulator', transcript: true, cwd: 'labs/m03-vpc' } },
        expect: `Sections for the VPC, six subnets, the internet gateway and three route tables, four security groups, three endpoints, the bucket, the instance role and finally the instance with "none" as its public IP.` },
      { title: 'Check it against the emulator', md: `Run \`verify.sh\` with the instance checks skipped (the emulator has no real operating system to run commands in). Every network check should pass, including the Reachability Analyzer analysis, which the emulator does implement.`,
        code: { lang: 'bash', code: `SKIP_INSTANCE_CHECKS=1 ./verify.sh`, run: { id: 'm03-lab-verify-emulator', env: 'emulator', cwd: 'labs/m03-vpc' } },
        expect: `PASS lines for the VPC, subnets, the three route tables, no NAT gateway, kl-app-sg, both interface endpoints, the instance and Reachability Analyzer, one SKIP line, then "All checks passed."` },
      { title: 'Complete the three exercises', md: `In \`starter/build-vpc.sh\`, fill the gaps: the isolated route table (EXERCISE 1), the rule that lets the app tier reach the interface endpoints (EXERCISE 2), and the S3 gateway endpoint (EXERCISE 3). Predict what would break without each one before you write it: which check in \`verify.sh\` would fail, and what would the instance experience?`, expect: `\`bash -n starter/build-vpc.sh\` prints nothing, and a run against the emulator ends with the instance line.` },
      { title: 'Build it in your account', md: `Open a fresh terminal (not pointed at the emulator), sign in, and run your version. Start the lab timer now: the endpoints and the instance are billed by the hour. Add \`EC2MESSAGES=1\` only if you use an AMI with an SSM Agent older than 3.3.40.0; the current Amazon Linux 2023 image does not need it.`,
        code: { lang: 'bash', code: `aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
starter/build-vpc.sh`, illustrative: 'Needs a real AWS account; billed by the hour from here on.' },
        expect: `The same sections with real IDs, ending with the start-session command for your instance.` },
      { title: 'Open a shell without SSH and read S3 without NAT', md: `Wait three to five minutes after the instance starts, then connect. Inside the shell, check that the instance has no route to the internet and that S3 still works, because its traffic follows the prefix-list route to the gateway endpoint.`,
        code: { lang: 'bash', code: `aws ssm start-session --target "$(aws ec2 describe-instances --filters Name=tag:Name,Values=kl-m03-app Name=instance-state-name,Values=running --query 'Reservations[0].Instances[0].InstanceId' --output text)"
# inside the instance:
ip route
curl -sS -m 5 https://checkip.amazonaws.com || echo "no internet: as designed"
aws s3 ls "s3://kl-m03-$(aws sts get-caller-identity --query Account --output text)/" --region ap-south-1
exit`, illustrative: 'Needs a running instance in a real account and the Session Manager plugin.' },
        expect: `\`ip route\` shows only the VPC router as default gateway; the curl times out ("no internet: as designed"); \`aws s3 ls\` lists hello.txt. This is the first part of Done.` },
      { title: 'Prove it with verify.sh and Reachability Analyzer', md: `Run the full check. It also asks Session Manager to run \`aws s3 ls\` on the instance and starts one Reachability Analyzer analysis from the internet gateway to the instance on port 8080 (billed per analysis).`,
        code: { lang: 'bash', code: `./verify.sh`, illustrative: 'Needs a real AWS account with the instance running.' },
        expect: `All PASS lines, including "the instance lists s3://kl-m03-… through the gateway endpoint" and "Reachability Analyzer: no path from the internet to port 8080". Together with the route table check, this is the second and third part of Done.` }
    ],
    verify: {
      md: `\`verify.sh\` checks the VPC and its DNS attributes, the six subnets and their AZs, the three route tables (public default route to the internet gateway, the S3 prefix-list route and no default route in the private table, only the local route in the isolated table), that there is no NAT gateway, that kl-app-sg accepts only 8080 from kl-alb-sg, both interface endpoints with private DNS, the instance's subnet and missing public IP, Session Manager registration, the S3 listing from the instance, and Reachability Analyzer. \`SKIP_INSTANCE_CHECKS=1\` and \`SKIP_REACHABILITY=1\` turn off the last checks when you only want to look at the network.`,
      code: { lang: 'bash', code: `./verify.sh`, illustrative: 'The full check needs a real instance; the emulator run with SKIP_INSTANCE_CHECKS=1 is in step 2.' }
    },
    failures: [
      { symptom: '`aws ssm start-session` says the target is not connected, or verify.sh reports Session Manager status None.', cause: 'The agent on the instance cannot reach Systems Manager: the endpoints are still pending, private DNS is off, kl-vpce-sg does not accept 443 from kl-app-sg, or the instance profile was not attached at launch.', fix: 'Wait five minutes after boot, then check the endpoints are available with private DNS and the kl-vpce-sg rule exists (EXERCISE 2). If the instance profile was missing, terminate the instance and run the build again; it launches a new one.' },
      { symptom: '`aws s3 ls` on the instance hangs and times out.', cause: 'No route to S3: the gateway endpoint is missing or not associated with kl-rtb-private (EXERCISE 3). With no NAT gateway there is no other way out.', fix: 'Check `aws ec2 describe-route-tables` for the pl-… route in kl-rtb-private, create the endpoint, and run the command again (open connections may need a retry after the route appears).' },
      { symptom: '`cleanup.sh` stops with DependencyViolation on a security group or the VPC.', cause: 'Something still uses it: usually interface endpoint network interfaces still being deleted, or an instance still shutting down.', fix: 'Wait a minute and run `cleanup.sh` again: it is idempotent, retries security group deletion, and waits for the endpoints and the instance to be gone before deleting subnets and the VPC.' }
    ],
    cleanup: {
      md: `\`cleanup.sh\` finds everything by name and tag, so it works even if you closed the terminal. It terminates the instance and waits, deletes the Reachability Analyzer paths and analyses, the instance role and profile, the endpoints (and waits for their network interfaces to go), the security groups in reference order, subnets, route tables, the internet gateway, the VPC and the bucket, and ends with the sweep. Here it ran against the emulator after the build.`,
      code: { lang: 'bash', code: `./cleanup.sh`, run: { id: 'm03-lab-cleanup', env: 'emulator', cwd: 'labs/m03-vpc', timeout: 400 } }
    },
    cost: {
      items: [
        { label: 'Interface endpoints ssm and ssmmessages, one AZ', price: 'vpc.endpoint.interface.hour', qty: 2 },
        { label: 'EC2 t4g.micro instance', price: 'ec2.t4g.micro.hour', qty: 1 },
        { label: 'EBS gp3 root volume, 8 GB', price: 'ebs.gp3.gbmonth', qty: 8, per: 'month' },
        { label: 'Reachability Analyzer, one analysis', price: 'vpc.reachability.analysis', qty: 1, per: 'lab' },
        { label: 'Data processed by the interface endpoints (about 10 MB)', price: 'vpc.endpoint.interface.gb', qty: 0.01, per: 'lab' },
        { label: 'S3 gateway endpoint', usdOnce: 0, note: 'Gateway endpoints have no charge.' },
        { label: 'VPC, subnets, route tables, internet gateway, security groups', usdOnce: 0, note: 'No charge; there is no public IPv4 address in this lab.' }
      ],
      sessionHours: 1,
      notes: `Most of the hourly cost is the two interface endpoints. Creating them in both AZs would double it, which is why this lab uses one AZ; a production VPC would place them in every AZ that runs workloads. Leaving everything running for a month costs the hourly items times 730 hours.`
    },
    reflection: `The instance reached S3 with no NAT gateway, but it cannot download a package from a public mirror. Name two ways to give it that ability, what each costs per month in this design, and which one you would choose for KiranaLoop's production app tier.`,
    folder: 'labs/m03-vpc'
  }
});
