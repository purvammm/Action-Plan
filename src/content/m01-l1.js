COURSE.addLessons('m01', [{
  id: 'm01-l1',
  num: '1.1',
  title: 'Cloud concepts and shared responsibility',
  minutes: 60,
  label: 'Core',
  prereqs: [],
  exam: ['1.1', '1.2', '4.2'],
  simple: `Cloud computing means renting computing (servers, storage, databases, networks) from a provider such as AWS, by the second or by the request, instead of buying and running the hardware yourself. You get capacity when you need it and hand it back when you do not. Security is shared: AWS secures the data centres, hardware and the services it runs, and you secure what you build and store on top. Where the line sits depends on the service you choose.`,
  analogy: {
    text: `Think of renting a fully equipped commercial kitchen in Pune for a festival catering order, instead of building your own. The owner maintains the building, the gas lines, the fire exits and the cold room. You bring the recipes, the staff, the ingredients and the hygiene of your own counter. If you rent a "meal kit" service instead, the owner also preps the ingredients and you only cook and serve: less work for you, less control.`,
    limit: `Unlike a kitchen, a mistake in the cloud (a public bucket, a leaked key) can expose data to the whole internet within minutes, and the exact split of duties is written down per service by AWS rather than agreed by handshake.`
  },
  how: [
    `### What makes it "cloud"
The National Institute of Standards and Technology (NIST) definition that AWS and most textbooks use has five characteristics. Four matter every day:

- **On-demand self-service.** You create a server, a database or a queue with an API call or a console click, without raising a ticket with a data-centre team.
- **Rapid elasticity.** Capacity grows and shrinks with demand. KiranaLoop's traffic jumps about 20 times during the Diwali sale; it can run about 70 servers at the sale's evening peak and 2 to 4 for most of the month.
- **Measured service (pay as you go).** You are billed for what you use: instance-seconds, GB-months of storage, requests. Nothing is free just because it is idle: an idle server still costs money every hour it exists.
- **Resource pooling and broad network access.** AWS runs huge shared pools of hardware in each Region and you reach them over the network, isolated from other customers by the hypervisor and the network design.

The financial shift is from **capital expense** (buying servers sized for the peak, years in advance) to **operating expense** (paying monthly for what you used). That is the classic *capacity planning* problem: on-premises you either buy for the Diwali peak and waste capacity for eleven months, or buy for the average and fall over during the sale.`,
    { type: 'table', caption: 'Service models: who manages what', head: ['Model', 'You manage', 'The provider manages', 'AWS examples'], rows: [
      ['IaaS (infrastructure as a service)', 'Operating system, runtime, application, data, network rules', 'Hardware, hypervisor, physical network, data centres', 'Amazon EC2, Amazon EBS, Amazon VPC'],
      ['PaaS / managed service', 'Application, data, configuration, access', 'Also the OS, patching of the engine, scaling of the platform', 'Amazon RDS, Elastic Beanstalk, Amazon ECS on Fargate'],
      ['Serverless', 'Code (or data), configuration, permissions', 'Also servers, capacity and scaling; you never see a host', 'AWS Lambda, Amazon S3, Amazon DynamoDB, Amazon SQS'],
      ['SaaS (software as a service)', 'Your users, your data, settings', 'The whole application', 'Amazon WorkMail, Amazon Connect; outside AWS, Gmail or Zoho']
    ] },
    `### The shared responsibility model
AWS states it in two phrases. **AWS is responsible for security *of* the cloud**: the facilities, the hardware, the hypervisor (the Nitro System), the global network and the software that runs each managed service. **You are responsible for security *in* the cloud**: your data, who can access it (identity and access management), how you configure each service, and, for the services where you control a server, everything from the operating system upwards.

The line moves with the service. The more AWS manages, the less you do, and the less you can change.`,
    { type: 'diagram', kind: 'stack', id: 'm01-l1-d1', title: 'Shared responsibility for four services KiranaLoop uses',
      desc: 'Four columns, one per service. EC2: KiranaLoop owns data and access, the application, the runtime and libraries, guest operating system patching and the network rules; AWS owns the hypervisor, the hardware and the data centre. RDS: KiranaLoop owns data and access, database users and network rules, and backup and encryption settings; AWS owns database engine patching, the operating system, the hardware and the data centre. Lambda: KiranaLoop owns data and access, the function code and its libraries, and the function\'s IAM role and settings; AWS owns the runtime patching, the operating system, capacity and the hardware. S3: KiranaLoop owns the data, the bucket policies and Block Public Access, and the encryption and versioning settings; AWS owns the storage service, its durability, the hardware and the data centre.',
      legend: { customer: 'KiranaLoop (you)', aws: 'AWS' },
      columns: [
        { title: 'Amazon EC2', layers: [ { label: 'Data and access (IAM)', owner: 'customer' }, { label: 'Application code', owner: 'customer' }, { label: 'Runtime and libraries (JDK 25)', owner: 'customer' }, { label: 'Guest OS patching', owner: 'customer' }, { label: 'Security groups, NACLs', owner: 'customer' }, { label: 'Hypervisor (Nitro)', owner: 'aws' }, { label: 'Hardware and data centre', owner: 'aws' } ] },
        { title: 'Amazon RDS', layers: [ { label: 'Data and access (IAM)', owner: 'customer' }, { label: 'Database users and grants', owner: 'customer' }, { label: 'Network access, encryption and backup settings', owner: 'customer' }, { label: 'Engine and OS patching', owner: 'aws' }, { label: 'Hardware and data centre', owner: 'aws' } ] },
        { title: 'AWS Lambda', layers: [ { label: 'Data and access (IAM)', owner: 'customer' }, { label: 'Function code and libraries', owner: 'customer' }, { label: 'Function role, settings, secrets handling', owner: 'customer' }, { label: 'Managed runtime patching', owner: 'aws' }, { label: 'OS, capacity, hardware', owner: 'aws' } ] },
        { title: 'Amazon S3', layers: [ { label: 'Your objects', owner: 'customer' }, { label: 'Bucket policy, Block Public Access', owner: 'customer' }, { label: 'Encryption and versioning choices', owner: 'customer' }, { label: 'Storage service and durability', owner: 'aws' }, { label: 'Hardware and data centre', owner: 'aws' } ] }
      ] },
    `Three details trip people up:

1. **"Managed" does not mean "configured for you".** RDS patches the database engine during the maintenance window you choose, but whether the database is reachable from the internet, which users exist, and how long backups are kept are your settings.
2. **Defaults have improved, but they are still defaults.** New S3 buckets have Block Public Access on, object ACLs disabled and server-side encryption with S3-managed keys (SSE-S3) applied automatically. You can still turn those off, and a bucket policy you write can still grant access too widely.
3. **Some controls are shared.** Patch management, configuration management and awareness training sit on both sides: AWS patches its infrastructure, you patch your guest OS and your libraries; AWS trains its staff, you train yours.

### When the cloud is the wrong choice
Cloud is a tool, not a virtue. It can be the wrong answer when a workload is large, steady and predictable for years and you already run efficient data centres (rented capacity at full utilisation can cost more than owned hardware); when a regulation or contract requires a location or control that no Region offers; when a factory or hospital system needs single-digit-millisecond latency to on-site equipment (AWS Outposts or Local Zones may help, but often on-site wins); when licences are tied to physical cores; or when the team has no time to learn cloud security, so the move would add risk faster than value. A sensible migration starts with the workloads where elasticity, managed services or speed of delivery clearly pay back.`,
    { type: 'callout', kind: 'cost', title: 'Idle is not free', md: `One m7i.large running all month costs about {{cost:ec2.m7i.large.hour * 730}} before storage and data transfer. Keep 67 of them running all year "just in case Diwali comes" and you pay for 67 × 730 instance-hours every month, about {{cost:ec2.m7i.large.hour * 730 * 67}}. The cloud saves money only when you scale down and delete what you are not using.` }
  ],
  examples: [
    {
      title: 'Elasticity in numbers: fixed fleet vs a fleet that follows demand',
      intro: `KiranaLoop's catalogue service handles about 150 requests a second per server. The script models one month of demand (a normal baseline, an evening peak, and a four-day Diwali sale at about 20 times normal), then compares a fleet sized for the peak all month with a fleet that scales every hour. It counts **instance-hours** (one server running for one hour), so you can multiply by any instance price.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `import math

RPS_PER_SERVER = 150          # requests per second one server handles comfortably
HOURS = 30 * 24               # a 30-day month

def demand(hour):
    """Requests per second in a given hour of the month."""
    day, hod = divmod(hour, 24)
    base = 300 if 9 <= hod < 22 else 80          # shops are open 09:00-22:00
    if 19 <= hod < 22:
        base = 500                                # evening ordering peak
    if 24 <= day < 28:                            # Diwali sale, days 25-28
        base *= 20
    return base

servers_needed = [max(2, math.ceil(demand(h) / RPS_PER_SERVER)) for h in range(HOURS)]
peak = max(servers_needed)

fixed = peak * HOURS                 # buy for the peak, run it all month
elastic = sum(servers_needed)        # scale every hour (minimum 2 for availability)

print(f"Peak servers needed:          {peak}")
print(f"Fixed fleet instance-hours:   {fixed:,}")
print(f"Elastic fleet instance-hours: {elastic:,}")
print(f"Elastic uses {elastic / fixed:.1%} of the fixed fleet's hours")`, run: { id: 'm01-l1-elastic', env: 'python' } }
      ],
      after: `The elastic fleet uses under a tenth of the fixed fleet's instance-hours (4,292 against 48,240). At the m7i.large price of {{price:ec2.m7i.large.hour}}, every instance-hour you avoid is money saved. The saving depends on how spiky the demand is: a flat workload gains little from elasticity, which is one reason steady workloads sometimes stay on-premises.`
    },
    {
      title: 'Defaults on AWS\'s side, decisions on yours: a new S3 bucket',
      intro: `This runs against AWS Emulator on your laptop (no AWS account needed). It creates the KiranaLoop invoices bucket and reads back the settings that AWS applies by default. Notice that the bucket has encryption and Block Public Access, but no bucket policy: who may read invoices is still your decision.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws s3api create-bucket --bucket kl-invoices-demo \\
  --create-bucket-configuration LocationConstraint=ap-south-1 --output text
aws s3api get-bucket-encryption --bucket kl-invoices-demo \\
  --query 'ServerSideEncryptionConfiguration.Rules[0].ApplyServerSideEncryptionByDefault'
aws s3api get-public-access-block --bucket kl-invoices-demo
aws s3api get-bucket-policy --bucket kl-invoices-demo`, run: { id: 'm01-l1-s3-defaults', env: 'emulator', transcript: true, expectExit: 'nonzero' } }
      ],
      after: `The last command fails with NoSuchBucketPolicy: there is no policy until you write one. That is the shared responsibility model in four commands: AWS gives you a safe starting point and durable storage; access to KiranaLoop's invoices is yours to design (you will do it in Module 6).`
    }
  ],
  tryIt: [
    { type: 'mcq', multi: true, prompt: `KiranaLoop runs its catalogue service on **Amazon EC2**. Which of these are KiranaLoop's responsibility? Choose all that apply.`, options: [
      { text: 'Patching the Amazon Linux operating system on the instances', correct: true, why: 'On EC2 you control the guest OS, so patching it is yours (Systems Manager Patch Manager can automate it).' },
      { text: 'Replacing a failed disk in the physical server', correct: false, why: 'Physical hardware is AWS\'s side of the model.' },
      { text: 'The security group rules that decide who can reach port 8080', correct: true, why: 'Network configuration inside your VPC is yours.' },
      { text: 'Updating the JDK and the libraries in the application', correct: true, why: 'Everything above the OS (runtime, libraries, code) is yours on EC2.' },
      { text: 'Patching the Nitro hypervisor', correct: false, why: 'The hypervisor is part of the infrastructure AWS secures.' }
    ] },
    { type: 'predict', prompt: `The order service moves from EC2 to **AWS Lambda** on a managed Java runtime. A critical vulnerability is announced in the Java runtime itself. Who patches the runtime that runs the function?`, options: [
      { text: 'AWS, because managed runtimes are patched by AWS (you can choose when updates apply through runtime management controls)', correct: true, why: 'With managed runtimes AWS patches the runtime and OS. Your code and the libraries you package are still yours.' },
      { text: 'KiranaLoop, by rebuilding the AMI', correct: false, why: 'Lambda has no AMI you manage; that is the EC2 model.' },
      { text: 'Nobody: serverless functions have no runtime', correct: false, why: 'There is always a runtime; you just do not manage it on a managed runtime.' }
    ] },
    { type: 'open', prompt: `Classify each KiranaLoop component as IaaS, managed service (PaaS), serverless or SaaS, and write one responsibility KiranaLoop keeps for each: (1) catalogue service on EC2, (2) orders database on Amazon RDS for PostgreSQL, (3) invoices in Amazon S3, (4) order API on AWS Lambda, (5) staff email on a SaaS mail product.`,
      checklist: ['EC2 is IaaS: OS patching, SGs, runtime are yours', 'RDS is a managed service: users, network access, backup retention, encryption settings are yours', 'S3 and Lambda are serverless: access policies, data, code and IAM roles are yours', 'SaaS: user accounts, MFA, data classification are still yours', 'Every answer includes data and access, which are always yours'],
      model: `1 IaaS: patch the OS and JDK, set security groups. 2 Managed service: database users and grants, keep it off the internet, choose backup retention and encryption. 3 Serverless storage: bucket policy, Block Public Access, encryption and versioning choices. 4 Serverless compute: function code and libraries, the function's IAM role, secrets handling. 5 SaaS: who has accounts, MFA for staff, what data goes in. In every case **data and access are KiranaLoop's**.` }
  ],
  mistakes: [
    { mistake: `"We are on AWS, so security is AWS's job."`, fix: `AWS secures the infrastructure and its services; you secure your data, identities and configuration. Most cloud breaches come from customer-side settings: public buckets, leaked access keys, over-broad IAM policies.` },
    { mistake: `Assuming a managed service is configured safely and backed up the way you need.`, fix: `Read the defaults and set them deliberately: for RDS, choose the backup retention (1–35 days), Multi-AZ, encryption at creation and that the database is not publicly accessible.` },
    { mistake: `"Serverless means no operations or security work."`, fix: `You still own code vulnerabilities, dependency updates, least-privilege IAM roles, input validation, secrets handling, timeouts and monitoring.` },
    { mistake: `Moving servers to EC2 unchanged and expecting the bill to drop.`, fix: `Lift-and-shift saves little unless you also rightsize, scale with demand and switch off idle resources. Measure utilisation first and plan the changes that use elasticity.` },
    { mistake: `Treating "the cloud" as always cheaper or always better.`, fix: `Compare total cost and risk per workload. Steady, high-utilisation, latency-critical or licence-bound workloads can be better on-premises or in a hybrid design.` }
  ],
  production: [
    `In product companies the shared responsibility model turns into a written **responsibility matrix** per service: who patches what, who reviews IAM, who owns backups and restore tests. Security reviews and audits (ISO 27001, SOC 2, and for Indian fintechs the RBI and CERT-In expectations) ask for this split explicitly. AWS publishes its side as audit reports you download from **AWS Artifact**; your side you have to prove yourself.

Cost follows the same logic. Elasticity only saves money if the architecture can scale in as well as out, and if someone watches the bill. Teams set budgets and anomaly alerts on day one (lesson 1.4), tag resources by owner, and review idle resources weekly. Choosing a higher-level service (Lambda or Fargate instead of EC2) is often a trade: a higher unit price in exchange for less patching, less capacity planning and fewer on-call pages. For a small team like KiranaLoop's, that trade usually pays.`
  ],
  deeper: [
    `### Inherited, shared and customer-specific controls
In compliance language, controls fall into three groups. **Inherited** controls you take over completely from AWS (physical and environmental controls). **Shared** controls apply to both layers in different ways: patch management, configuration management, awareness and training. **Customer-specific** controls are yours alone, such as zoning which data may live in which Region, or service and communications protection within your own environment.

### Isolation on shared hardware
"Resource pooling" raises a fair question: what stops another customer on the same physical host from reading KiranaLoop's memory? On current EC2 instances the Nitro System offloads networking, storage and management to dedicated hardware, and the Nitro Hypervisor is deliberately minimal; AWS states that its operators have no mechanism to log in to Nitro hosts or read customer memory. If a regulation requires it, Dedicated Instances or Dedicated Hosts put you on hardware no other customer uses, at extra cost.

### NIST's fifth characteristic
The NIST SP 800-145 definition also lists *broad network access* separately from resource pooling, and defines deployment models (public, private, community, hybrid cloud). Interviewers rarely ask for the list, but "elasticity versus capacity planning" and "OpEx versus CapEx" come up often.`
  ],
  interview: {
    answer: `AWS secures the cloud itself: data centres, hardware, the hypervisor, the network and the software behind each managed service. I secure what I put in it, and the line moves with the service. On EC2 I own the guest operating system, its patches, the runtime, my code and the security group rules. On RDS, AWS patches the engine and the OS, but I still own database users, network exposure, encryption and backup settings. On Lambda, AWS also patches the managed runtime and runs the capacity, so I own the code, its libraries and the function's IAM role. Across all three, data classification and access control are always mine.`,
    followups: [
      { q: 'Who is responsible if an S3 bucket with customer invoices becomes public?', a: 'The customer. AWS provides Block Public Access, encryption and access controls with safe defaults, but bucket policies and the decision to override defaults are customer configuration.' },
      { q: 'Name a control that is shared.', a: 'Patch management: AWS patches the infrastructure and managed runtimes, the customer patches guest operating systems and application dependencies. Configuration management and training are also shared.' }
    ]
  },
  recall: {
    line: 'AWS secures the cloud; you secure what you put in it, and the more managed the service, the less you patch.',
    cards: [
      { front: 'Shared responsibility: what does AWS secure?', back: 'Security OF the cloud: facilities, hardware, hypervisor, global network and the software of managed services.' },
      { front: 'On EC2, who patches the guest OS and the JDK?', back: 'You do (for example with Systems Manager Patch Manager). AWS patches the hypervisor and hardware.' },
      { front: 'On RDS, what stays yours?', back: 'Data, database users and grants, network exposure, encryption at creation, backup retention and Multi-AZ choices.' },
      { front: 'Name three signs the cloud may be the wrong choice.', back: 'Steady high-utilisation workloads with efficient existing data centres; residency or latency needs no Region meets; licences tied to physical hardware.' }
    ]
  },
  quick: [
    { id: 'm01-l1-q1', type: 'single', stem: 'Which statement best describes "security of the cloud"?', options: [
      { text: 'AWS protects the infrastructure that runs all AWS services', correct: true, why: 'That is AWS\'s half of the model: facilities, hardware, hypervisor, network and managed-service software.' },
      { text: 'AWS protects your data from misconfigured IAM policies', correct: false, why: 'IAM configuration is security in the cloud, which is yours.' },
      { text: 'AWS patches every operating system you run', correct: false, why: 'Guest operating systems on EC2 are yours to patch.' }
    ] },
    { id: 'm01-l1-q2', type: 'multi', stem: 'For an AWS Lambda function on a managed runtime, which are the customer\'s responsibility? Choose two.', options: [
      { text: 'The function\'s IAM execution role', correct: true, why: 'Permissions you grant to your code are always yours.' },
      { text: 'Vulnerable libraries packaged with the code', correct: true, why: 'Dependencies you ship are part of your code.' },
      { text: 'Patching the runtime\'s operating system', correct: false, why: 'AWS patches the OS and the managed runtime.' },
      { text: 'Adding servers when traffic grows', correct: false, why: 'Lambda scales the capacity; you manage concurrency limits, not servers.' }
    ] },
    { id: 'm01-l1-q3', type: 'short', stem: 'In one word: the cloud characteristic that lets KiranaLoop run about 70 servers at the Diwali peak and 2 afterwards.', accept: ['elasticity', 'rapid elasticity', 'elastic'], explain: 'Elasticity is capacity that grows and shrinks with demand, so you pay for the peak only while it lasts.' }
  ],
  refs: [
    { title: 'Shared Responsibility Model (AWS)', url: 'https://aws.amazon.com/compliance/shared-responsibility-model/' },
    { title: 'Types of cloud computing (Overview of Amazon Web Services whitepaper)', url: 'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/types-of-cloud-computing.html' },
    { title: 'Security in AWS Lambda: shared responsibility and runtime management', url: 'https://docs.aws.amazon.com/lambda/latest/dg/lambda-security.html' }
  ]
}]);
