/* Day 4 — AWS fundamentals and integration. Conceptual simulations only; no AWS account needed. */
COURSE.flows = {
  regions: {
    nodes: [
      { id: 'users', title: 'Users', sub: 'warehouse staff, reports', info: 'Requests come over the internet to one entry point. They do not know which data centre serves them.' },
      { id: 'alb', title: 'Load balancer', sub: 'spans both AZs', info: 'An Application Load Balancer runs across several AZs, checks the health of each server and only sends traffic to healthy ones.' },
      { id: 'az1', title: 'AZ ap-south-1a', sub: 'app server + DB primary', info: 'One isolated location in the Mumbai Region: its own power, cooling and network. Runs one app server and the primary database.' },
      { id: 'az2', title: 'AZ ap-south-1b', sub: 'app server + DB standby', info: 'A second isolated location in the same Region, connected by low-latency links. Runs a second app server and a synchronous standby database (RDS Multi-AZ).' },
      { id: 'dr', title: 'Region us-east-1', sub: 'backup copies (only if configured)', info: 'A separate Region. AWS does not copy your resources here automatically. You must set up cross-Region backups or replication and a recovery runbook.' }
    ],
    rows: [['users', 'alb'], ['az1', 'az2'], ['dr']],
    scenarios: [
      { title: 'Normal day', desc: 'Traffic is spread over two AZs; the database standby stays in sync.', steps: [
        { n: 'users', s: 'on', log: 'Users send requests to the application endpoint.' },
        { n: 'alb', s: 'okn', log: 'Load balancer health checks pass for both servers.' },
        { n: 'az1', s: 'okn', log: 'Half the requests are served in AZ a; database writes go to the primary.' },
        { n: 'az2', s: 'okn', log: 'Half the requests are served in AZ b; the standby receives every committed change.' } ] },
      { title: 'One AZ fails', desc: 'A power event takes AZ a offline. Multi-AZ design keeps the service running.', steps: [
        { n: 'az1', s: 'fail', log: 'AZ a becomes unavailable. Its app server and the primary DB stop responding.' },
        { n: 'alb', s: 'on', log: 'Health checks for the AZ a server fail; the load balancer stops routing to it.' },
        { n: 'az2', s: 'okn', log: 'RDS promotes the standby in AZ b to primary (typically within a couple of minutes). The DNS name stays the same.' },
        { n: 'users', s: 'okn', log: 'Users see a short blip, then continue. Data committed before the failure is preserved.' } ] },
      { title: 'Whole Region fails (rare)', desc: 'Multi-AZ does not help. Only a prepared cross-Region plan does.', steps: [
        { n: 'az1', s: 'fail', log: 'AZ a unavailable.' },
        { n: 'az2', s: 'fail', log: 'AZ b unavailable as well: the Region-wide service is impaired.' },
        { n: 'dr', s: 'on', log: 'If backups were copied to us-east-1 and a runbook exists, the team restores there. Recovery time depends entirely on that preparation.' } ] }
    ]
  },
  s3: {
    nodes: [
      { id: 'partner', title: 'Partner system', sub: 'uploads daily CSV', info: 'Uses an IAM role or a pre-signed URL allowing only PutObject on incoming/.' },
      { id: 'incoming', title: 'S3 incoming/', sub: 'bucket helix-landing', info: 'Private by default, Block Public Access on, default encryption, versioning enabled.' },
      { id: 'event', title: 'Event notification', sub: 'ObjectCreated, prefix incoming/', info: 'S3 publishes an event when an object is created. AWS documents delivery as at least once, usually within seconds.' },
      { id: 'lambda', title: 'Lambda function', sub: 'Python validate + load', info: 'Invoked asynchronously with the bucket name and key in the event. Reads the object using its execution role.' },
      { id: 'processed', title: 'S3 processed/', sub: 'archive after success', info: 'The function copies the file here after a successful load. Different prefix, so no new trigger.' },
      { id: 'rejected', title: 'S3 rejected/', sub: 'rows that failed checks', info: 'Rejected rows with reasons are written here for the data owner to fix.' }
    ],
    rows: [['partner', 'incoming', 'event', 'lambda'], ['processed', 'rejected']],
    scenarios: [
      { title: 'Happy path', desc: 'One file arrives and is processed once.', steps: [
        { n: 'partner', s: 'on', log: 'PutObject incoming/2026-12-18/shipments.csv' },
        { n: 'incoming', s: 'okn', log: 'Object stored. A GET right now would already return it (strong read-after-write consistency).' },
        { n: 'event', s: 'on', log: 'ObjectCreated:Put event published for prefix incoming/.' },
        { n: 'lambda', s: 'okn', log: 'Function reads the file, loads 10 valid rows, finds 12 rejects.' },
        { n: 'rejected', s: 'okn', log: 'Writes rejected/2026-12-18/rejects.csv (no trigger: different prefix).' },
        { n: 'processed', s: 'okn', log: 'Copies the original to processed/2026-12-18/shipments.csv.' } ] },
      { title: 'Same event delivered twice', desc: 'At-least-once delivery means duplicates can happen. The design must tolerate them.', steps: [
        { n: 'event', s: 'on', log: 'Event delivered.' },
        { n: 'lambda', s: 'okn', log: 'First run inserts 10 rows.' },
        { n: 'event', s: 'on', log: 'The same event is delivered again.' },
        { n: 'lambda', s: 'okn', log: 'Second run: primary key / processed-files check finds the rows already loaded. Inserts 0. Totals stay correct.' } ] },
      { title: 'Trigger loop mistake', desc: 'What happens if the function writes its output into the prefix that triggers it.', steps: [
        { n: 'lambda', s: 'on', log: 'Function writes its output to incoming/shipments_clean.csv.' },
        { n: 'incoming', s: 'fail', log: 'That PUT matches the trigger prefix.' },
        { n: 'event', s: 'fail', log: 'A new event fires for the function’s own output…' },
        { n: 'lambda', s: 'fail', log: '…which invokes the function again, which writes again: a loop that burns money. AWS documentation warns about exactly this. Fix: write to a different prefix or bucket.' } ] }
    ]
  },
  pipeline: {
    nodes: [
      { id: 's3in', title: 'S3 incoming/', sub: 'CSV lands here', info: '<b>Role:</b> durable landing zone. <b>Security:</b> private, encrypted, versioned. <b>Failure modes:</b> wrong prefix, partial upload by the partner (use a final rename or a manifest).' },
      { id: 'evt', title: 'S3 event', sub: 'ObjectCreated', info: '<b>Role:</b> starts the pipeline without polling. <b>Fact:</b> delivered at least once, usually in seconds, sometimes a minute or more. <b>Design:</b> idempotent processing.' },
      { id: 'lam', title: 'Lambda (Python)', sub: 'validate → transform → load', info: '<b>Role:</b> the same logic as pipeline.py, wrapped in <code>handler(event, context)</code>. <b>Limits:</b> max 15-minute run, memory 128 MB–10 GB. <b>Retries:</b> for asynchronous invocations AWS retries a failed run twice by default (about 1 and 2 minutes apart).' },
      { id: 'role', title: 'IAM execution role', sub: 'temporary credentials', info: '<b>Least privilege:</b> s3:GetObject on incoming/*, s3:PutObject on rejected/* and processed/*, secretsmanager:GetSecretValue on one secret, CloudWatch Logs write. No access keys in code.' },
      { id: 'sm', title: 'Secrets Manager', sub: 'DB username/password', info: 'Stores the database credentials so they are not in code or environment variables in plain text. Supports rotation.' },
      { id: 'rds', title: 'RDS PostgreSQL', sub: 'private subnet, Multi-AZ', info: '<b>Role:</b> the relational store for reports. Tables: shipments (PK shipment_id), load_runs, rejected_records. One transaction per file. The Lambda must run in the VPC with a security group allowed to reach port 5432.' },
      { id: 'cw', title: 'CloudWatch', sub: 'logs, metrics, alarms', info: 'Function logs (rows read/inserted/rejected), Lambda error and duration metrics, an alarm on Errors &gt; 0 or on messages in the dead-letter queue.' },
      { id: 'dlq', title: 'Dead-letter queue', sub: 'SQS / on-failure destination', info: 'Events that still fail after all retries are kept here instead of being lost, so they can be inspected and replayed after a fix.' },
      { id: 'rej', title: 'S3 rejected/', sub: 'bad rows + reasons', info: 'Bad data is a business outcome, not a system error: write it here, count it, and do not throw an exception that would trigger pointless retries.' },
      { id: 'rep', title: 'SQL reports', sub: 'analysts / dashboards', info: 'The same SQL as reports.sql: totals per product, monthly per location, rejection reasons, load history.' }
    ],
    rows: [['s3in', 'evt', 'lam', 'rds', 'rep'], ['role', 'sm', 'cw'], ['rej', 'dlq']],
    scenarios: [
      { title: '1 · Happy path', desc: 'A valid file with some bad rows is loaded exactly once.', steps: [
        { n: 's3in', s: 'okn', log: 'shipments.csv uploaded to incoming/2026-12-18/.' },
        { n: 'evt', s: 'on', log: 'ObjectCreated event invokes the Lambda asynchronously.' },
        { n: 'role', s: 'okn', log: 'Lambda runs with its execution role; the SDK picks up temporary credentials automatically.' },
        { n: 'lam', s: 'on', log: 'GetObject succeeds. 22 rows read: 10 valid, 12 rejected (bad quantity, bad date, duplicates…).' },
        { n: 'sm', s: 'okn', log: 'Fetches DB credentials from Secrets Manager (cached for warm invocations).' },
        { n: 'rds', s: 'okn', log: 'BEGIN; 10 × INSERT … ON CONFLICT DO NOTHING; INSERT load_runs; COMMIT.' },
        { n: 'rej', s: 'okn', log: 'Writes 12 rejected rows with reasons to rejected/.' },
        { n: 'cw', s: 'okn', log: 'Logs: run_id=41 read=22 inserted=10 rejected=12 status=SUCCESS.' },
        { n: 'rep', s: 'okn', log: 'Report queries now include the 10 new shipments.' } ] },
      { title: '2 · Duplicate event', desc: 'S3 delivers the same event twice. Totals must not double.', steps: [
        { n: 'evt', s: 'on', log: 'Event delivered a second time for the same object.' },
        { n: 'lam', s: 'on', log: 'Function runs again on the same file.' },
        { n: 'rds', s: 'okn', log: 'All 10 shipment_ids already exist: ON CONFLICT DO NOTHING inserts 0 rows. (Alternative: a processed_files table keyed on bucket + key + ETag.)' },
        { n: 'cw', s: 'okn', log: 'Logs: inserted=0 already_loaded=10. No double counting.' } ] },
      { title: '3 · Missing permission', desc: 'The role was created without s3:GetObject on the new prefix.', steps: [
        { n: 'lam', s: 'fail', log: 'GetObject → AccessDenied.' },
        { n: 'cw', s: 'on', log: 'Error and stack trace logged; Errors metric = 1.' },
        { n: 'lam', s: 'fail', log: 'Asynchronous retry after ~1 minute: AccessDenied again.' },
        { n: 'lam', s: 'fail', log: 'Second retry after ~2 more minutes: AccessDenied again. Retries cannot fix a permission problem.' },
        { n: 'dlq', s: 'on', log: 'Event sent to the dead-letter queue instead of being lost.' },
        { n: 'cw', s: 'fail', log: 'Alarm fires (DLQ has messages). On-call engineer reads the log: action s3:GetObject, resource incoming/2026-12-18/….' },
        { n: 'role', s: 'okn', log: 'Fix: add s3:GetObject for incoming/* to the role policy (not AdministratorAccess).' },
        { n: 'lam', s: 'okn', log: 'Replay the event from the DLQ: file loads successfully.' } ] },
      { title: '4 · Database outage mid-load', desc: 'The connection drops after 3 inserts. Transactions and idempotency make the retry safe.', steps: [
        { n: 'rds', s: 'fail', log: 'Connection lost after 3 of 10 inserts.' },
        { n: 'rds', s: 'on', log: 'The transaction was never committed, so the database rolls back: 0 rows from this file remain.' },
        { n: 'lam', s: 'fail', log: 'Function raises an error (it does not swallow it), so Lambda will retry.' },
        { n: 'cw', s: 'on', log: 'load_runs marked FAILED in a separate transaction if possible; error logged.' },
        { n: 'lam', s: 'on', log: 'Retry after ~1 minute; database is back (RDS Multi-AZ failover finished).' },
        { n: 'rds', s: 'okn', log: 'All 10 rows inserted in one transaction. Because inserts are idempotent, a retry can never create duplicates.' } ] },
      { title: '5 · Bad file layout', desc: 'The partner sends a file with a missing column. Retrying will not help.', steps: [
        { n: 'lam', s: 'on', log: 'Header check fails: column "quantity" missing.' },
        { n: 'rej', s: 'on', log: 'Whole file copied to rejected/ with reason MISSING_COLUMN.' },
        { n: 'cw', s: 'on', log: 'Logged as a handled business failure; a notification goes to the data owner.' },
        { n: 'lam', s: 'okn', log: 'Function returns normally, so there are no pointless retries.' } ] }
    ]
  }
};

COURSE.lessons.push(
{
  id: 'aws-cloud-models', day: 4, subj: 'aws', p: 'P0', min: 20, tags: ['aws-cloud'], title: 'What cloud computing is, why companies use it, IaaS/PaaS/SaaS and deployment models',
  what: `<p>Cloud computing is on-demand access to computing resources over the internet with pay-as-you-go pricing. <b>Service models:</b> <b>IaaS</b> (you get virtual machines, networks and storage: EC2), <b>PaaS</b> (you deploy code or use a managed platform and the provider runs the servers: Lambda, RDS, Elastic Beanstalk), <b>SaaS</b> (you use finished software: Gmail, Salesforce). <b>Deployment models:</b> public cloud (shared provider infrastructure, e.g. AWS), private cloud (dedicated to one organisation), hybrid (both, connected).</p>`,
  why: `<p>Companies move to the cloud to avoid buying hardware up front, to scale up and down quickly, to reach many Regions, and to use managed services so teams spend time on business logic instead of patching servers.</p>`,
  where: `<p>A pharma company might keep some validated manufacturing systems on-premises, run analytics and data pipelines on AWS, and use SaaS tools for email and CRM: a hybrid setup.</p>`,
  inside: `<p>Behind the scenes the provider runs huge data centres and virtualises hardware, so many customers share physical machines in isolated environments. You consume capacity through APIs. The trade-off: you give up some control and must design for the provider’s model (regions, quotas, shared responsibility), and you must watch costs because usage is metered.</p>`,
  java: `<p>Deploying your Java app on-premises means requesting a server, installing the JDK, Tomcat and the database, and maintaining them. On IaaS you still install the JDK yourself on EC2. On PaaS you upload the JAR (Elastic Beanstalk) or function (Lambda) and the platform runs it. SaaS is software you just log into.</p>`,
  ex: { html: TABLE(['', 'On-premises', 'IaaS (EC2)', 'PaaS (Lambda, RDS)', 'SaaS'], [['Hardware, data centre', 'You', 'Provider', 'Provider', 'Provider'], ['Operating system patching', 'You', 'You', 'Provider', 'Provider'], ['Runtime / database engine', 'You', 'You', 'Provider', 'Provider'], ['Your code and data', 'You', 'You', 'You', 'Provider runs code; your data is still yours'], ['Up-front cost', 'High (buy servers)', 'None', 'None', 'None'], ['Scaling', 'Weeks (buy hardware)', 'Minutes', 'Automatic or a setting', 'Vendor handles it']]) },
  steps: OL(['Identify the workload (for example: nightly file processing).', 'Choose the lowest-maintenance model that fits: SaaS if a product exists, PaaS if you write code, IaaS if you need OS-level control.', 'Choose the deployment model: public, private, or hybrid, based on regulation, latency and existing investment.', 'Estimate and monitor cost.']),
  visual: TABLE(['Model', 'Meaning', 'Typical reason'], [['Public', 'Provider-owned infrastructure shared by many customers', 'Speed, scale, no hardware'], ['Private', 'Infrastructure dedicated to one organisation', 'Control, specific compliance needs'], ['Hybrid', 'Mix of on-premises/private and public, connected', 'Gradual migration, systems that must stay on-site']]),
  mistakes: ['Saying the cloud is “just someone else’s computer” and stopping there; explain elasticity and managed services.', 'Calling Lambda IaaS.', 'Assuming the cloud is always cheaper; idle resources still cost money.', 'Ignoring regulatory and data-residency requirements in pharma.'],
  iq: { q: `<p>“Why would a company move an application from on-premises to AWS?”</p>`, a: `<p>To avoid capital spending on hardware and pay for usage instead; to scale up for peaks and down afterwards; to improve availability using multiple Availability Zones; to deploy closer to users in other Regions; and to use managed services like RDS and Lambda so the team spends less time on patching and backups. I would also mention the costs and responsibilities that remain: architecture, security configuration, cost monitoring and compliance.</p>` },
  task: { kind: 'text', q: `<p>Classify each as IaaS, PaaS or SaaS and say why: (a) EC2 instance running your own PostgreSQL, (b) Amazon RDS PostgreSQL, (c) AWS Lambda, (d) Microsoft 365.</p>`,
    model: `<p><b>Model answer:</b> (a) IaaS: you manage the OS, database installation, patching and backups. (b) PaaS (managed database): AWS patches the engine, runs backups and failover; you manage schema, users and queries. (c) PaaS / serverless compute: you provide code; AWS runs and scales it. (d) SaaS: finished software used through a browser or app.</p>` },
  fu: { q: `<p>“What is serverless?”</p>`, a: `<p>There are still servers, but you do not provision or manage them. You pay per use (for Lambda, per request and per duration), scaling is automatic, and capacity can drop to zero. Lambda, S3, DynamoDB and SQS are common serverless services.</p>` },
  sum: ['Cloud = on-demand, metered, API-driven resources.', 'IaaS (EC2) → PaaS (Lambda, RDS) → SaaS: less for you to manage.', 'Public, private, hybrid.', 'Benefits: no capex, elasticity, global reach, managed services.', 'Costs and compliance still need attention.']
},
{
  id: 'aws-shared', day: 4, subj: 'aws', p: 'P0', min: 15, tags: ['aws-shared'], title: 'The shared responsibility model',
  what: `<p>AWS is responsible for security <b>of</b> the cloud (hardware, data centres, the network and the software that runs AWS services). The customer is responsible for security <b>in</b> the cloud: data, identities and permissions, configuration, and anything they install. The split shifts with the service type.</p>`,
  why: `<p>It is the standard question for checking that a candidate understands that “it’s on AWS” does not mean “AWS secures it for us”. In regulated pharma work, the customer’s part includes access control, encryption choices and audit trails.</p>`,
  where: `<p>Deciding who patches what: on EC2 the team patches the operating system; on RDS AWS patches the database engine; on S3 the team must still configure bucket access and encryption.</p>`,
  inside: `<p>AWS’s published description: for IaaS like EC2, customers manage the guest operating system (including updates and security patches), installed software and the security group configuration. For abstracted services like S3 and DynamoDB, AWS operates the infrastructure, operating system and platform, while customers manage their data (including encryption options), classify assets and use IAM to apply permissions. Some controls are shared, for example patch management (AWS patches infrastructure, you patch your OS and applications) and training.</p>`,
  java: `<p>It is like renting a flat: the landlord maintains the building structure, wiring and locks on the main door; you decide who gets a key to your flat and you lock your windows.</p>`,
  ex: { html: TABLE(['Responsibility', 'EC2 (IaaS)', 'RDS (managed DB)', 'Lambda', 'S3'], [['Physical security, hardware', 'AWS', 'AWS', 'AWS', 'AWS'], ['OS patching', 'Customer', 'AWS', 'AWS', 'AWS'], ['Database engine patching', 'Customer (if self-installed)', 'AWS (you choose maintenance window)', 'n/a', 'n/a'], ['Network rules (security groups)', 'Customer', 'Customer', 'Customer (if in VPC)', 'n/a (bucket policies instead)'], ['IAM users, roles, policies', 'Customer', 'Customer', 'Customer', 'Customer'], ['Data, encryption choices, backups policy', 'Customer', 'Customer (AWS runs automated backups you configure)', 'Customer', 'Customer'], ['Application code', 'Customer', 'Customer (queries, schema)', 'Customer', 'Customer']]) },
  steps: OL(['Name the service.', 'Ask: who manages the OS? (EC2: you. Managed services: AWS.)', 'Your part always includes data, IAM and configuration.', 'Give one concrete example per side.']),
  mistakes: ['Saying AWS is responsible for securing your S3 bucket permissions.', 'Forgetting that EC2 OS patching is the customer’s job.', 'Thinking “managed” means no customer responsibility.', 'Leaving out IAM, which is always the customer’s responsibility.'],
  iq: { q: `<p>“Explain the shared responsibility model.”</p>`, a: `<p>AWS secures the cloud itself: data centres, hardware, networking and the software running its services. We secure what we put in the cloud: our data and its encryption, IAM users, roles and policies, network configuration like security groups, and our application code. The boundary moves with the service: on EC2 we also patch the operating system; on RDS or Lambda AWS handles the OS and runtime, but we still own data, access and configuration.</p>` },
  task: { kind: 'text', q: `<p>An S3 bucket with shipment files was accidentally made public. Whose responsibility was that, and what controls would have prevented it?</p>`,
    model: `<p><b>Model answer:</b> The customer’s: bucket configuration and access policies are security in the cloud. Prevention: keep S3 Block Public Access on at the account and bucket level (it is on by default for new buckets), grant access only through least-privilege IAM roles, use IAM Access Analyzer to flag public or cross-account access, and monitor configuration changes with CloudTrail and AWS Config alerts.</p>` },
  fu: { q: `<p>“With Lambda, who patches the runtime?”</p>`, a: `<p>AWS patches the managed runtimes and the underlying OS. The customer is responsible for their code and its dependencies (for example updating a vulnerable library they package), the execution role’s permissions, and moving to supported runtime versions when old ones are deprecated.</p>` },
  sum: ['AWS: security OF the cloud.', 'Customer: security IN the cloud.', 'EC2: you patch the OS. RDS/Lambda/S3: AWS does.', 'Always yours: data, IAM, configuration, code.', 'Example: a public bucket is the customer’s mistake.']
},
{
  id: 'aws-ec2', day: 4, subj: 'aws', p: 'P0', min: 20, tags: ['aws-ec2'], title: 'Amazon EC2',
  what: `<p>EC2 (Elastic Compute Cloud) provides virtual servers called <b>instances</b>. You choose an <b>AMI</b> (machine image with the OS), an <b>instance type</b> (CPU/memory size, e.g. t3.medium), storage (<b>EBS</b> volumes), a network location (VPC subnet, so an AZ), and <b>security groups</b> (virtual firewalls).</p>`,
  why: `<p>EC2 is the most basic AWS compute service and the reference point for comparing Lambda, containers and managed services.</p>`,
  where: `<p>Long-running applications, legacy software that needs OS access, batch jobs longer than Lambda’s 15-minute limit, self-managed databases.</p>`,
  inside: `<p>An instance runs on a physical host in one AZ, isolated by a hypervisor. EBS volumes are network-attached block storage in the same AZ that survive instance stops; instance store disks are temporary. Security groups are <b>stateful</b> allow-lists: if inbound traffic is allowed, the reply is allowed automatically. Pricing options: On-Demand (per second/hour), Savings Plans or Reserved Instances (commitment for a discount), Spot (spare capacity at a large discount that can be reclaimed with 2 minutes’ notice). An IAM role attached through an instance profile gives the software on the instance temporary credentials.</p>`,
  java: `<p>EC2 is where you would deploy your Spring Boot JAR as you would on an on-premises Linux server: install Java, copy the JAR, run it as a service. The difference is you create the server in minutes through an API and pay only while it runs.</p>`,
  ex: { html: TABLE(['Choice', 'Example', 'Why it matters'], [['AMI', 'Amazon Linux 2023', 'OS and pre-installed software'], ['Instance type', 't3.medium (2 vCPU, 4 GiB)', 'Performance and cost'], ['Subnet / AZ', 'private subnet in ap-south-1a', 'Network reachability and availability'], ['Security group', 'allow 443 from the load balancer only', 'Firewall rules'], ['IAM role', 'role allowing s3:GetObject on one prefix', 'No keys stored on the server'], ['EBS volume', '30 GiB gp3', 'Persistent disk'], ['Purchase option', 'On-Demand now, Savings Plan later', 'Cost']]) },
  steps: OL(['Launch: pick AMI, type, subnet, security group, IAM role, storage.', 'Instance boots; user-data script can install software.', 'Application runs; logs go to CloudWatch through the agent.', 'For availability: run instances in two AZs behind a load balancer with an Auto Scaling group.', 'Stop or terminate when no longer needed to stop paying for compute (EBS storage is still billed while it exists).']),
  mistakes: ['Opening SSH (port 22) to 0.0.0.0/0.', 'Storing access keys on the instance instead of attaching a role.', 'Running a single instance and calling it highly available.', 'Leaving development instances running all weekend.', 'Confusing stop (keeps EBS, can restart) with terminate (deletes the instance).'],
  iq: { q: `<p>“What is an EC2 security group?”</p>`, a: `<p>A stateful virtual firewall attached to an instance’s network interface. It contains allow rules only, for inbound and outbound traffic, by protocol, port and source (CIDR range or another security group). Because it is stateful, responses to allowed requests are automatically allowed. Best practice is to reference other security groups, for example allow port 5432 on the database only from the application’s security group.</p>` },
  task: { kind: 'text', q: `<p>Your Python batch job takes 40 minutes every night. Explain why Lambda does not fit and outline an EC2-based option, including how you would keep costs low.</p>`,
    model: `<p><b>Model answer:</b> Lambda has a maximum run time of 15 minutes, so a 40-minute job would be killed. Option: an EC2 instance (or a container on ECS/Fargate, or AWS Batch) started on a schedule by EventBridge, with an IAM role for S3/RDS access and logs in CloudWatch. Keep costs low by right-sizing the instance type, running it only for the job (start/stop or use Batch, which provisions on demand), considering Spot capacity if the job can restart safely, and alerting if it runs much longer than usual.</p>` },
  fu: { q: `<p>“Vertical or horizontal scaling for EC2?”</p>`, a: `<p>Vertical: change to a bigger instance type (needs a stop/start, has an upper limit, single point of failure). Horizontal: add more instances behind a load balancer with an Auto Scaling group; better for availability and elasticity, but the app must be stateless or keep state in a shared store.</p>` },
  sum: ['EC2 = virtual servers in one AZ.', 'AMI, instance type, EBS, security group, IAM role.', 'Security groups: stateful allow rules.', 'On-Demand, Savings Plans/RIs, Spot.', 'HA = several AZs + load balancer + Auto Scaling.']
},
{
  id: 'aws-lambda', day: 4, subj: 'aws', p: 'P0', min: 25, tags: ['aws-lambda'], title: 'AWS Lambda',
  what: `<p>Lambda runs your function code in response to events (an S3 upload, an API request, a schedule, a queue message) without you managing servers. You write a <b>handler</b>, for Python <code>def handler(event, context):</code>, choose memory and timeout, and attach an <b>execution role</b>. You pay per request and per duration.</p>`,
  why: `<p>Event-driven file processing with Python is a natural first project task, and Lambda appears in Lilly data-engineering job descriptions next to S3, Glue and IAM.</p>`,
  where: `<p>Processing a CSV when it lands in S3, small APIs behind API Gateway, scheduled clean-up jobs, reacting to queue messages.</p>`,
  inside: `<p>AWS creates an execution environment (a micro-VM) on the first request: the <b>cold start</b> loads the runtime and your code outside the handler. Later requests may reuse it (<b>warm</b>), so put clients and database connections outside the handler for reuse. Limits to remember: timeout up to 15 minutes; memory 128 MB to 10,240 MB (CPU scales with memory). S3 invokes Lambda <b>asynchronously</b>; per the AWS documentation, if the function returns an error Lambda by default tries two more times (about 1 minute, then 2 minutes later), and the same event can occasionally arrive more than once even without errors, so handlers must tolerate duplicates. Failed events can go to a dead-letter queue or on-failure destination.</p>`,
  java: JP(R`
    // Java Lambda handler (aws-lambda-java-core)
    public class Handler implements RequestHandler<S3Event, String> {
        private static final S3Client S3 = S3Client.create(); // reused when warm
        @Override
        public String handleRequest(S3Event event, Context ctx) {
            String key = event.getRecords().get(0).getS3().getObject().getKey();
            ...
            return "ok";
        }
    }`, R`
    import boto3
    s3 = boto3.client("s3")          # created once, reused when warm

    def handler(event, context):
        record = event["Records"][0]
        bucket = record["s3"]["bucket"]["name"]
        key = record["s3"]["object"]["key"]
        ...
        return {"status": "ok"}`),
  ex: { code: R`
    import json

    def process_event(event, read_object, processed):
        """Core logic, testable locally: read_object and processed are injected."""
        results = []
        for record in event["Records"]:
            bucket = record["s3"]["bucket"]["name"]
            key = record["s3"]["object"]["key"]
            etag = record["s3"]["object"]["eTag"]
            if (key, etag) in processed:
                results.append("skip duplicate event for " + key)
                continue
            rows = read_object(bucket, key).strip().splitlines()[1:]
            processed.add((key, etag))
            results.append("loaded %d rows from %s" % (len(rows), key))
        return {"statusCode": 200, "body": json.dumps(results)}

    # In AWS the handler would be:
    # def handler(event, context):
    #     return process_event(event, read_from_s3, processed_files_table)

    event = {"Records": [{"s3": {"bucket": {"name": "helix-landing"},
                                 "object": {"key": "incoming/day1.csv", "eTag": "abc123"}}}]}
    fake_s3 = {("helix-landing", "incoming/day1.csv"): "id,qty\nSHP-1,5\nSHP-2,7\n"}
    seen = set()
    reader = lambda b, k: fake_s3[(b, k)]
    print(process_event(event, reader, seen)["body"])
    print(process_event(event, reader, seen)["body"])`, out: R`
    ["loaded 2 rows from incoming/day1.csv"]
    ["skip duplicate event for incoming/day1.csv"]`, trace: false, note: 'This runs locally with no AWS account. The second call simulates S3 delivering the same event twice. In production, <code>processed</code> would be a database table (for example a <code>processed_files</code> table with a unique key on bucket + key + ETag), because memory is not shared between invocations.' },
  steps: OL(['S3 sends an event JSON containing bucket name, key, size and ETag.', 'Lambda finds or creates an execution environment and calls the handler.', 'The handler reads the object using the role’s temporary credentials.', 'It processes the rows, writes to the database, logs a summary.', 'Returning normally = success. Raising an exception = failure → automatic retries for async invocations.']),
  visual: TABLE(['Fact', 'Value / behaviour'], [['Maximum timeout', '15 minutes'], ['Memory', '128 MB – 10,240 MB (CPU grows with memory)'], ['S3 → Lambda invocation', 'Asynchronous'], ['Default async retries on error', '2 more attempts (≈1 min, then ≈2 min later)'], ['Duplicate events', 'Possible even without errors → be idempotent'], ['After final failure', 'Discarded unless a dead-letter queue / on-failure destination is configured'], ['Credentials', 'Execution role, delivered automatically']]),
  mistakes: ['Assuming exactly-once execution.', 'Creating the database connection inside the handler on every call (slow, may exhaust connections).', 'Catching every exception and returning success, which hides failures and prevents retries.', 'Throwing an exception for bad data rows, causing pointless retries.', 'Processing files longer than 15 minutes.'],
  iq: { q: `<p>“Your Lambda processes S3 uploads. How do you make it safe if the same file is processed twice?”</p>`, a: `<p>Make the processing idempotent. Use a natural primary key like shipment_id with <code>INSERT … ON CONFLICT DO NOTHING</code> (or an upsert), and optionally record each processed object (bucket, key, ETag or version ID) in a table with a unique constraint and skip if it is already there. Do the whole file in one transaction so a failed run leaves nothing behind and the retry starts clean.</p>` },
  task: { q: `<p>Write <code>keys_to_process(event, already_done)</code>. Return the list of object keys from <code>event["Records"]</code> whose key starts with <code>"incoming/"</code>, ends with <code>".csv"</code>, and is not in the list <code>already_done</code>. Keep event order and do not return the same key twice.</p>`, fn: 'keys_to_process', starter: 'def keys_to_process(event, already_done):\n    pass\n',
    tests: [T([{ Records: [{ s3: { object: { key: 'incoming/a.csv' } } }, { s3: { object: { key: 'rejected/a.csv' } } }, { s3: { object: { key: 'incoming/b.txt' } } }] }, []], ['incoming/a.csv']),
      T([{ Records: [{ s3: { object: { key: 'incoming/a.csv' } } }, { s3: { object: { key: 'incoming/a.csv' } } }, { s3: { object: { key: 'incoming/c.csv' } } }] }, ['incoming/c.csv']], ['incoming/a.csv']),
      T([{ Records: [] }, []], [])],
    sol: R`
      def keys_to_process(event, already_done):
          done = set(already_done)
          result = []
          for record in event["Records"]:
              key = record["s3"]["object"]["key"]
              if key.startswith("incoming/") and key.endswith(".csv") and key not in done:
                  result.append(key)
                  done.add(key)
          return result`,
    why: `<p>The prefix filter mirrors the trigger configuration and protects against loops; the set gives O(1) duplicate checks; adding to <code>done</code> as we go handles duplicate records inside one event. Real S3 events URL-encode keys (spaces become <code>+</code>), so production code would also call <code>urllib.parse.unquote_plus(key)</code>.</p>` },
  fu: { q: `<p>“What is a cold start and how do you reduce its impact?”</p>`, a: `<p>The delay when Lambda must create a new execution environment and initialise the runtime and your code. Reduce it by keeping the deployment package small, doing heavy initialisation once outside the handler so warm invocations reuse it, choosing more memory (more CPU), and, for latency-critical APIs, provisioned concurrency. For file processing a cold start of a second is usually irrelevant.</p>` },
  sum: ['Event-driven functions; you manage code, not servers.', 'handler(event, context); reuse clients outside the handler.', '15-minute max; memory sets CPU.', 'Async: 2 retries by default; duplicates possible → idempotent.', 'Execution role for permissions; DLQ for final failures.']
},
{
  id: 'aws-rds', day: 4, subj: 'aws', p: 'P0', min: 20, tags: ['aws-rds'], title: 'Amazon RDS',
  what: `<p>RDS (Relational Database Service) runs managed relational databases: PostgreSQL, MySQL, MariaDB, Oracle, SQL Server, and Amazon Aurora (AWS’s MySQL/PostgreSQL-compatible engine). AWS handles provisioning, patching, automated backups, point-in-time recovery, and optional <b>Multi-AZ</b> standby. You handle schema, users, queries, indexes and connection security.</p>`,
  why: `<p>The SQL you practise runs on databases like this in projects. Interviewers ask how RDS differs from running a database on EC2 and what Multi-AZ and read replicas do.</p>`,
  where: `<p>Storing validated shipments for reporting, application back ends, any workload that needs joins, constraints and transactions.</p>`,
  inside: `<p>An RDS instance lives in your VPC, usually in private subnets, reached through an endpoint DNS name. <b>Multi-AZ</b> keeps a synchronous standby in another AZ; on failure AWS fails over and the endpoint name points to the new primary. The standby is not used for reads in the classic setup. <b>Read replicas</b> are asynchronous copies that serve read traffic (and can be in another Region) but may lag slightly. Automated backups plus transaction logs allow restore to a point in time within the retention period.</p>`,
  java: `<p>Your Java app’s JDBC URL would point at the RDS endpoint (<code>jdbc:postgresql://helix-db.xxxx.ap-south-1.rds.amazonaws.com:5432/helix</code>). Nothing else in JDBC changes. From Python, the same with psycopg.</p>`,
  ex: { html: TABLE(['Feature', 'What it gives you', 'What it does NOT give you'], [['Automated backups + PITR', 'Restore to any second in the retention window', 'Protection if retention is too short'], ['Multi-AZ', 'Automatic failover to a standby in another AZ', 'Extra read capacity; protection from bad DELETEs'], ['Read replica', 'Offload read-heavy reports', 'Strong consistency (replication is asynchronous)'], ['Patching', 'Engine updates in a maintenance window you choose', 'Query or schema tuning'], ['Encryption at rest', 'KMS-encrypted storage and backups', 'Access control (that is IAM + DB users + security groups)']]) },
  steps: OL(['Create a DB subnet group (private subnets in two AZs) and a security group allowing port 5432 only from the app/Lambda security group.', 'Create the instance (engine, class, storage, Multi-AZ on for production).', 'Store the master credentials in Secrets Manager.', 'Connect from the application using the endpoint; create schema and least-privilege DB users.', 'Monitor with CloudWatch metrics (CPU, connections, free storage) and Performance Insights.']),
  mistakes: ['Making the database publicly accessible.', 'Thinking Multi-AZ doubles read throughput.', 'Opening many connections from many Lambda invocations; use connection reuse or RDS Proxy.', 'Assuming RDS removes the need for indexes and query tuning.', 'Using the master user in the application.'],
  iq: { q: `<p>“Multi-AZ versus read replica?”</p>`, a: `<p>Multi-AZ is for availability: a synchronous standby in another AZ that takes over automatically if the primary fails; applications keep the same endpoint. A read replica is for read scaling: an asynchronous copy that serves reads, possibly slightly behind, and can be promoted manually. A production database often uses both.</p>` },
  task: { kind: 'text', q: `<p>The monthly report query on RDS is slowing down the order-entry application. Give three options with trade-offs.</p>`,
    model: `<p><b>Model answer:</b> (1) Optimise the query and add the right index (cheapest; check the plan first). (2) Run reports on a read replica so heavy reads do not compete with writes (extra cost; slight replication lag is fine for monthly reports). (3) Pre-aggregate: a nightly job writes summary tables, so the report reads small tables (more pipeline code; data is as fresh as the last run). For very large analytics, move reporting to a warehouse or lakehouse (Redshift, Athena, Databricks).</p>` },
  fu: { q: `<p>“Why choose RDS over a database on EC2?”</p>`, a: `<p>Less operational work: AWS handles installation, patching, backups, point-in-time recovery and Multi-AZ failover. EC2 gives full control (custom extensions, OS access) at the cost of doing all of that yourself. For most project databases RDS is the default choice.</p>` },
  sum: ['Managed PostgreSQL/MySQL/Oracle/SQL Server/Aurora.', 'AWS: patching, backups, failover. You: schema, users, queries.', 'Multi-AZ = availability; read replica = read scaling.', 'Private subnets + security groups + Secrets Manager.', 'Backups ≠ Multi-AZ.']
},
{
  id: 'aws-vpc', day: 4, subj: 'aws', p: 'P1', min: 15, tags: ['aws-vpc'], title: 'VPC fundamentals',
  what: `<p>A VPC (Virtual Private Cloud) is your isolated network in an AWS Region, defined by an IP range (CIDR, e.g. 10.0.0.0/16). It is divided into <b>subnets</b>, each in one AZ. A <b>public subnet</b> has a route to an <b>internet gateway</b>; a <b>private subnet</b> does not, and can reach the internet only through a <b>NAT gateway</b>. <b>Security groups</b> filter traffic at the instance level; <b>network ACLs</b> filter at the subnet level.</p>`,
  why: `<p>Databases belong in private subnets, and many “my Lambda can’t connect” problems are networking problems. At beginner level you need the vocabulary and the standard layout.</p>`,
  where: `<p>Load balancer in public subnets, application servers and RDS in private subnets, a VPC endpoint so private resources reach S3 without the internet.</p>`,
  inside: `<p>Route tables attached to subnets decide where traffic goes. Security groups are stateful and allow-only; network ACLs are stateless, ordered, and can deny. A Lambda function attached to a VPC gets network interfaces in your private subnets: it can reach RDS, but to reach S3 or other AWS APIs it needs a NAT gateway or a VPC endpoint. NAT gateways are billed per hour and per GB processed, a common surprise on the bill.</p>`,
  java: `<p>If you have worked with an office network, a VPC is the private LAN, subnets are network segments, the internet gateway is the router to the outside, security groups are host firewalls, and the NAT gateway is the corporate proxy for outbound traffic.</p>`,
  ex: { html: TABLE(['Component', 'Purpose', 'Typical setting in the pipeline'], [['VPC 10.0.0.0/16', 'Private network for the project', 'One per environment'], ['Public subnets (2 AZs)', 'Things reachable from the internet', 'Load balancer, NAT gateway'], ['Private subnets (2 AZs)', 'Things that must not be reachable', 'RDS, Lambda ENIs, app servers'], ['Internet gateway', 'Internet access for public subnets', 'Attached to the VPC'], ['NAT gateway', 'Outbound-only internet for private subnets', 'Optional; costs money'], ['Gateway VPC endpoint for S3', 'Private route to S3', 'Lets VPC Lambda read S3 without NAT'], ['Security group (DB)', 'Inbound 5432 only from Lambda SG', 'Least-privilege networking']]) },
  steps: OL(['Lambda in a private subnet starts.', 'It reads S3 through the S3 gateway endpoint (route table entry).', 'It connects to RDS: the DB security group allows inbound 5432 from the Lambda’s security group.', 'No route to the internet exists unless a NAT gateway is added.']),
  mistakes: ['Putting the database in a public subnet.', 'Putting a VPC-attached Lambda in a private subnet with no NAT or endpoint, then wondering why S3 calls time out.', 'Using IP addresses instead of security-group references in rules.', 'Forgetting NAT gateway costs.'],
  iq: { q: `<p>“Security group versus network ACL?”</p>`, a: `<p>Security groups apply to network interfaces (instances, Lambda ENIs, RDS), are stateful, and contain allow rules only. Network ACLs apply to subnets, are stateless (return traffic must be explicitly allowed), are evaluated in rule-number order and support deny rules. Most teams rely mainly on security groups and keep NACLs simple.</p>` },
  task: { kind: 'text', q: `<p>A Lambda in a private subnet can connect to RDS but times out calling S3. What are two fixes and which is cheaper?</p>`,
    model: `<p><b>Model answer:</b> The private subnet has no route to S3’s public endpoint. Fix 1: add a gateway VPC endpoint for S3 to the subnet’s route table (no hourly charge for gateway endpoints). Fix 2: add a NAT gateway in a public subnet and route 0.0.0.0/0 to it (hourly plus per-GB charges). The S3 gateway endpoint is cheaper and keeps traffic on the AWS network.</p>` },
  fu: { q: `<p>“What does a /16 CIDR mean?”</p>`, a: `<p>The first 16 bits of the address are fixed, leaving 16 bits for hosts: 65,536 addresses (AWS reserves 5 per subnet). 10.0.0.0/16 covers 10.0.0.0–10.0.255.255; subnets like 10.0.1.0/24 take 256 addresses each.</p>` },
  sum: ['VPC = your network in a Region.', 'Subnets live in one AZ; public has an IGW route.', 'Private + NAT or VPC endpoint for outbound.', 'SG = stateful allow; NACL = stateless allow/deny.', 'Databases in private subnets.']
},
{
  id: 'aws-cloudwatch', day: 4, subj: 'aws', p: 'P0', min: 15, tags: ['aws-cloudwatch'], title: 'Amazon CloudWatch (and CloudTrail)',
  what: `<p>CloudWatch is AWS’s monitoring service: <b>Logs</b> (application output, e.g. everything a Lambda prints), <b>Metrics</b> (numbers over time: Lambda errors and duration, RDS CPU), <b>Alarms</b> (notify or act when a metric crosses a threshold) and <b>Dashboards</b>. <b>CloudTrail</b> is different: it records API calls (who did what, when) for auditing.</p>`,
  why: `<p>“How would you know the pipeline failed at 2 a.m.?” and “Who deleted that file?” are operational questions every project asks. In pharma, audit trails matter for data integrity.</p>`,
  where: `<p>Lambda logs with run summaries, an alarm when the dead-letter queue has messages, a dashboard of rows loaded per day, CloudTrail to see who changed a bucket policy.</p>`,
  inside: `<p>Lambda sends anything written to stdout/stderr (print, logging) to a CloudWatch Logs log group, one log stream per execution environment. Structured logs (JSON with fields like run_id, rows_inserted) can be searched with Logs Insights and turned into metrics with metric filters. Log retention defaults to never expire, which costs money over time, so set a retention period. CloudTrail management events are recorded by default for 90 days in Event history; data events such as S3 GetObject must be enabled explicitly.</p>`,
  java: `<p>CloudWatch Logs plays the role of your log files and log viewer (Log4j/SLF4J output); metrics and alarms are like a monitoring tool such as Prometheus/Grafana or Nagios; CloudTrail is an audit log of administrative actions.</p>`,
  ex: { code: R`
    import json, logging, sys

    logging.basicConfig(level=logging.INFO, format="%(message)s", stream=sys.stdout)
    log = logging.getLogger("pipeline")

    def log_run(run_id, read, inserted, rejected, status):
        log.info(json.dumps({"event": "load_run", "run_id": run_id, "rows_read": read,
                             "inserted": inserted, "rejected": rejected, "status": status}))

    log_run(41, 22, 10, 12, "SUCCESS")
    log_run(42, 22, 0, 12, "SUCCESS")`, out: R`
    {"event": "load_run", "run_id": 41, "rows_read": 22, "inserted": 10, "rejected": 12, "status": "SUCCESS"}
    {"event": "load_run", "run_id": 42, "rows_read": 22, "inserted": 0, "rejected": 12, "status": "SUCCESS"}`, trace: false, note: 'In Lambda these lines land in CloudWatch Logs automatically. JSON fields can be queried, for example: “show runs where inserted = 0 and rows_read &gt; 0”.' },
  steps: OL(['The function logs one structured line per run.', 'A metric filter counts lines with status FAILED.', 'An alarm triggers when that count &gt; 0 in 5 minutes, or when the DLQ has messages.', 'The alarm notifies the team through SNS (email, chat).', 'CloudTrail answers “who changed the role policy?” during the investigation.']),
  mistakes: ['Printing unstructured text that nobody can search.', 'Logging secrets or full patient/customer records.', 'No alarms, so failures are found days later.', 'Confusing CloudWatch (monitoring) with CloudTrail (API audit).', 'Never setting log retention.'],
  iq: { q: `<p>“CloudWatch versus CloudTrail?”</p>`, a: `<p>CloudWatch monitors resources and applications: logs, metrics, alarms, dashboards. CloudTrail records API activity in the account: which identity called which API, from where, and when. For “the Lambda is failing” I look in CloudWatch; for “who deleted the bucket policy” I look in CloudTrail.</p>` },
  task: { kind: 'text', q: `<p>List the minimum monitoring you would set up for the S3 → Lambda → RDS pipeline before go-live.</p>`,
    model: `<p><b>Model answer:</b> (1) Structured run-summary logs per file (run_id, file key, rows read/inserted/rejected, status, duration). (2) Alarms on Lambda Errors &gt; 0, on Throttles, and on Duration close to the timeout. (3) Dead-letter queue with an alarm on any message. (4) An alarm if no file has been processed by the expected time (missing-data alert). (5) RDS alarms on CPU, free storage and connections. (6) Log retention set (e.g. 90 days or per policy). (7) CloudTrail enabled for audit.</p>` },
  fu: { q: `<p>“How would you detect a file that never arrived?”</p>`, a: `<p>Errors cannot detect missing work. Publish a custom metric (files processed per day) or check the load_runs table on a schedule, and alarm when the count is below the expected value by a cut-off time. CloudWatch alarms can treat missing data as breaching.</p>` },
  sum: ['CloudWatch: logs, metrics, alarms, dashboards.', 'CloudTrail: who called which API.', 'Structured JSON logs; never log secrets.', 'Alarm on errors, DLQ, duration, missing files.', 'Set log retention.']
},
{
  id: 'aws-scaling', day: 4, subj: 'aws', p: 'P0', min: 20, tags: ['aws-scaling', 'aws-cost'], title: 'Scalability, availability and cost awareness',
  what: `<p><b>Scalability</b> is handling more load by adding resources: <b>vertical</b> (a bigger machine) or <b>horizontal</b> (more machines). <b>Availability</b> is the share of time a system works; it improves by removing single points of failure (multiple AZs, health checks, automatic failover). <b>Cost awareness</b> means knowing what you pay for: running time, storage, requests, and data transfer.</p>`,
  why: `<p>Even beginner AWS interviews include “how would you make it highly available?” and “the bill doubled, what do you check?”.</p>`,
  where: `<p>An API that gets 10× traffic during month-end, a database that must survive an AZ failure, a development account left running over a holiday.</p>`,
  inside: `<p>Horizontal scaling requires stateless application servers (session state in a database or cache) and a load balancer; Auto Scaling groups add and remove instances based on metrics. Lambda scales horizontally by running more concurrent environments up to the account concurrency limit. Common cost drivers: idle EC2 and RDS instances, over-sized instance types, NAT gateway data processing, cross-AZ and internet data transfer, never-expiring logs, old S3 objects in Standard class, and unattached EBS volumes or snapshots. Tools: AWS Budgets alerts, Cost Explorer, tags per project, S3 lifecycle rules, Savings Plans.</p>`,
  java: `<p>Scaling a Java service vertically is moving it to a server with more RAM and a bigger heap. Horizontally is running several instances behind a load balancer, which only works if no instance keeps user state in memory.</p>`,
  ex: { html: TABLE(['', 'Vertical scaling', 'Horizontal scaling'], [['How', 'Bigger instance type', 'More instances / concurrent functions'], ['Limit', 'Largest available size', 'Practically very high'], ['Downtime', 'Usually a restart', 'None; add capacity live'], ['Availability', 'Still one machine', 'Survives a machine or AZ failure'], ['App requirement', 'None', 'Stateless design'], ['Example', 'db.t3.medium → db.r6g.large', 'Auto Scaling group 2 → 6 EC2 instances']]) + TABLE(['Cost lever', 'Example'], [['Turn off idle resources', 'Stop dev EC2/RDS at night'], ['Right-size', 'Use the smallest instance that meets the metrics'], ['Pay for commitment', 'Savings Plans for steady workloads'], ['Lifecycle storage', 'Move processed files to cheaper S3 classes after 30 days'], ['Watch data transfer', 'VPC endpoints instead of NAT for S3 traffic'], ['Alert early', 'AWS Budgets email at 80% of the monthly budget']]) },
  steps: OL(['Find the single points of failure (one instance, one AZ, one database without standby).', 'Duplicate them across AZs; add health checks and automatic failover.', 'Make the app stateless and put it behind a load balancer with Auto Scaling.', 'Set budgets and tags; review Cost Explorer weekly.']),
  mistakes: ['Equating “scalable” with “available”.', 'Scaling vertically forever.', 'Ignoring data transfer and NAT costs.', 'No budget alerts in a new account.', 'Over-engineering a small internal tool with multi-Region setups.'],
  iq: { q: `<p>“How would you make a web application on AWS highly available?”</p>`, a: `<p>Run the application on at least two instances in different AZs behind an Application Load Balancer with health checks, in an Auto Scaling group so failed instances are replaced. Use RDS Multi-AZ for the database, keep sessions out of instance memory, store files in S3, and monitor with CloudWatch alarms. For disaster recovery beyond a Region, add cross-Region backups based on the business’s recovery objectives.</p>` },
  task: { kind: 'text', q: `<p>The team’s AWS bill doubled this month. Describe your first five checks.</p>`,
    model: `<p><b>Model answer:</b> (1) Cost Explorer grouped by service and by usage type, compared with last month, to find what grew. (2) Look for resources left running: EC2/RDS instances, especially large or unused ones. (3) NAT gateway and data-transfer charges (a VPC endpoint can remove S3 traffic from NAT). (4) Storage growth: S3 without lifecycle rules, CloudWatch Logs without retention, old EBS snapshots. (5) Unexpected usage spikes such as a Lambda trigger loop. Then add cost-allocation tags and a budget alert so it is caught earlier next time.</p>` },
  fu: { q: `<p>“What does 99.9% availability mean in downtime?”</p>`, a: `<p>About 43.8 minutes per month (0.1% of roughly 730 hours), or about 8.8 hours per year. 99.99% is about 4.4 minutes per month.</p>` },
  sum: ['Vertical = bigger; horizontal = more.', 'Availability = no single point of failure: multi-AZ, health checks, failover.', 'Stateless apps scale horizontally.', 'Main cost traps: idle resources, NAT/data transfer, storage growth.', 'Budgets + tags + Cost Explorer.']
},
{
  id: 'aws-compare', day: 4, subj: 'aws', p: 'P0', min: 15, tags: ['aws-ec2', 'aws-lambda', 'aws-iam', 'aws-regions'], title: 'Comparisons interviewers ask for',
  what: `<p>Five side-by-side comparisons that cover most beginner AWS questions: EC2 vs Lambda, S3 vs RDS, IAM users vs roles, vertical vs horizontal scaling, and Regions vs Availability Zones.</p>`,
  why: `<p>Comparison answers show understanding of trade-offs, which is what interviewers listen for, instead of memorised definitions.</p>`,
  where: `<p>Choosing compute for the file processor, deciding where each kind of data lives, choosing how a job authenticates.</p>`,
  inside: `<p>Every comparison answer follows the same pattern: what each one is, one line on how it works, when you would choose each, and one trade-off (cost, control, limits, operational effort).</p>`,
  java: `<p>Map them to Java experience: EC2 ≈ your own Tomcat server; Lambda ≈ a function the platform calls per event; RDS ≈ the Oracle/MySQL server behind JDBC; S3 ≈ a shared file store accessed over HTTP; IAM role ≈ a service account with rotating credentials.</p>`,
  ex: { html: '<h4>EC2 vs Lambda</h4>' + TABLE(['', 'EC2', 'Lambda'], [['Model', 'Virtual server you manage', 'Function run per event'], ['Run time', 'Unlimited', 'Max 15 minutes'], ['Scaling', 'You configure Auto Scaling', 'Automatic per request'], ['Billing', 'Per second while running', 'Per request + duration'], ['Ops work', 'Patch OS, runtime', 'Code and config only'], ['Choose when', 'Long-running, OS control, steady load', 'Event-driven, spiky, short tasks']]) +
    '<h4>S3 vs RDS</h4>' + TABLE(['', 'S3', 'RDS'], [['Type', 'Object storage', 'Relational database'], ['Data', 'Files of any size and format', 'Rows in tables with schema and constraints'], ['Access', 'GET/PUT whole objects by key', 'SQL queries, joins, transactions'], ['Scale and cost', 'Virtually unlimited, cheap per GB', 'Sized instance, higher cost per GB'], ['Choose when', 'Raw files, archives, data lake', 'Validated records you query and update']]) +
    '<h4>IAM users vs roles</h4>' + TABLE(['', 'User', 'Role'], [['Credentials', 'Long-term password/keys', 'Temporary, auto-expiring'], ['Used by', 'One person or legacy tool', 'Services (Lambda, EC2), federated people, other accounts'], ['Best practice', 'Avoid for workloads', 'Default choice']]) +
    '<h4>Regions vs AZs</h4>' + TABLE(['', 'Region', 'Availability Zone'], [['What', 'Separate geographic area', 'Isolated location(s) inside a Region'], ['Isolation', 'From other Regions', 'Power/network independent of other AZs'], ['Use for', 'Latency, data residency, disaster recovery', 'High availability within a Region']]) },
  steps: `<p>Practise saying each comparison in about 30 seconds: definition of each side, one key difference, when to choose each, one trade-off.</p>`,
  mistakes: ['Listing features without saying when to choose which.', 'Saying Lambda is always cheaper (not for constant heavy load).', 'Calling S3 a database.', 'Mixing up Regions and AZs.'],
  iq: { q: `<p>“Would you use EC2 or Lambda for the shipment file processor?”</p>`, a: `<p>Lambda: files arrive as events, each file takes seconds to a few minutes, volume is spiky, and there is no server to patch. I would revisit EC2 or a container (ECS/Fargate, AWS Batch) if processing a file could exceed 15 minutes, needed special OS libraries, or ran constantly at high volume, where a server might be cheaper.</p>` },
  task: { kind: 'text', q: `<p>For each item, choose S3 or RDS and justify in one line: (a) original CSV files from partners, (b) validated shipments used in daily reports, (c) monthly PDF reports, (d) the rejected-rows log analysts query by reason.</p>`,
    model: `<p><b>Model answer:</b> (a) S3: raw files, cheap durable storage, versioning, triggers. (b) RDS: structured rows with constraints, joins and transactions. (c) S3: files to download, lifecycle to cheaper storage. (d) Either; RDS if analysts filter and aggregate it with SQL often (as in the mini-project table), S3 if it is mainly kept for audit and queried rarely (Athena can query it in place).</p>` },
  fu: { q: `<p>“What is Amazon Athena?”</p>`, a: `<p>A serverless query service that runs SQL directly on files in S3 (CSV, JSON, Parquet), billed by data scanned. It is useful for ad-hoc analysis of a data lake without loading the data into a database. It appears in Lilly data-engineering job listings alongside Glue and Redshift; at your level, knowing what it is suffices.</p>` },
  sum: ['EC2 = servers; Lambda = event functions ≤ 15 min.', 'S3 = files; RDS = relational rows.', 'Users = long-term; roles = temporary.', 'Vertical = bigger; horizontal = more.', 'Region = geography; AZ = isolated location inside it.']
},
{
  id: 'aws-pipeline', day: 4, subj: 'aws', p: 'P0', min: 30, tags: ['aws-pipeline'], title: 'Scenario: S3 file arrival → Python → database → SQL reports',
  intro: `This lesson connects everything: your mini-project code, the AWS services, permissions, logs, failures and safe retries.`,
  what: `<p>An event-driven pipeline: a shipment CSV lands in S3, an S3 event invokes a Python Lambda function, the function validates and transforms the rows, loads valid rows into RDS PostgreSQL in one transaction, writes rejected rows back to S3, logs a summary to CloudWatch, and analysts query the database with SQL.</p>`,
  why: `<p>This is a realistic first project task and the best scenario to talk through in an interview because it covers Python, SQL and AWS together, and it maps directly to code you will have written and run locally.</p>`,
  where: `<p>Daily partner files (distributors, warehouses), cold-chain sensor exports, lab instrument outputs. The design is generic; the client’s real systems and names are unknown to us.</p>`,
  inside: `<p>Key design decisions: (1) <b>Permissions</b>: one execution role with least privilege. (2) <b>Idempotency</b>: shipment_id primary key + <code>ON CONFLICT DO NOTHING</code>, optionally a processed-files table, because S3 events are at-least-once and Lambda retries. (3) <b>Atomicity</b>: one transaction per file. (4) <b>Error classes</b>: bad rows are data problems → reject and continue; system errors (DB down, AccessDenied) → raise so Lambda retries, then dead-letter queue. (5) <b>Observability</b>: structured logs, alarms on errors and DLQ, load_runs table. (6) <b>Limits</b>: files that could take more than 15 minutes need another compute choice.</p>`,
  java: `<p>In Java you might have built this as a Spring Batch job reading a file from a shared folder on a schedule. Here the trigger is an event, the “server” is Lambda, the shared folder is S3, and the JDBC connection string points at RDS. The reader/processor/writer split of Spring Batch maps to read → validate/transform → load.</p>`,
  ex: { html: PY`
    # Illustrative Lambda wrapper around the mini-project code (not run here: needs AWS).
    import os, csv, io, json, boto3, psycopg      # psycopg: PostgreSQL driver
    from pipeline import validate_rows, PRODUCT_MASTER

    s3 = boto3.client("s3")
    secrets = boto3.client("secretsmanager")
    _conn = None                                    # reused while the environment is warm

    def get_conn():
        global _conn
        if _conn is None or _conn.closed:
            creds = json.loads(secrets.get_secret_value(SecretId=os.environ["DB_SECRET_ID"])["SecretString"])
            _conn = psycopg.connect(host=creds["host"], dbname="helix", user=creds["username"],
                                    password=creds["password"], connect_timeout=5)
        return _conn

    def handler(event, context):
        for record in event["Records"]:
            bucket = record["s3"]["bucket"]["name"]
            key = record["s3"]["object"]["key"]
            body = s3.get_object(Bucket=bucket, Key=key)["Body"].read().decode("utf-8")
            rows = list(enumerate(csv.DictReader(io.StringIO(body)), start=2))
            valid, rejected = validate_rows(rows, {p.lower(): p for p in PRODUCT_MASTER})
            conn = get_conn()
            with conn.transaction():                 # one transaction per file
                with conn.cursor() as cur:
                    for r in valid:
                        cur.execute("INSERT INTO shipments (shipment_id, product_name, quantity, shipment_date, location) "
                                    "VALUES (%s, %s, %s, %s, %s) ON CONFLICT (shipment_id) DO NOTHING",
                                    (r["shipment_id"], r["product_name"], r["quantity"], r["shipment_date"], r["location"]))
            if rejected:
                s3.put_object(Bucket=bucket, Key=key.replace("incoming/", "rejected/", 1),
                              Body="\n".join("%d,%s" % (line, reason) for line, _, reason in rejected))
            print(json.dumps({"event": "load_run", "key": key, "read": len(rows),
                              "valid": len(valid), "rejected": len(rejected)}))
        return {"status": "ok"}` + `<p class="small muted">This sketch has not been executed in AWS by this course. The validation function it imports is the one you run locally in the mini-project.</p>` },
  steps: `<p>Use the interactive diagram below. Pick a scenario and press <b>Next event</b> to follow the flow, including failures and retries. Tap any box for its role, permissions and failure modes.</p>`,
  visual: WIDGET('awsflow', 'pipeline'),
  mistakes: ['Catching all exceptions and returning success (silent data loss).', 'Raising exceptions for bad rows (endless retries of a file that will never be valid).', 'Inserting row by row with commits, leaving partial loads.', 'No idempotency, so retries double-count shipments.', 'Database password in environment variables in plain text or in code.', 'Writing outputs to the trigger prefix.'],
  iq: { q: `<p>“Walk me through how you would build a pipeline that processes CSV files uploaded to S3 and loads them into a database.”</p>`, a: `<p>Files land in an <code>incoming/</code> prefix of a private, versioned bucket. An S3 ObjectCreated event invokes a Python Lambda with a least-privilege execution role. The function reads the object, validates each row (required fields, types, ranges, duplicates), and loads valid rows into RDS PostgreSQL in one transaction using parameterized inserts with <code>ON CONFLICT DO NOTHING</code> on the shipment ID, so retries and duplicate events are safe. Rejected rows with reasons go to a <code>rejected/</code> prefix. It logs a structured summary to CloudWatch; alarms watch errors and a dead-letter queue that captures events that still fail after Lambda’s retries. Credentials come from Secrets Manager. Reports are SQL queries on the loaded tables. I built and tested the same validation and loading logic locally with SQLite.</p>` },
  task: { kind: 'text', q: `<p>The interviewer asks: “What happens if the database is down when a file arrives?” Answer in 5–6 sentences covering transaction, retry, idempotency, alerting and recovery.</p>`,
    model: `<p><b>Model answer:</b> “The connection or an insert fails, so the transaction is never committed and the database keeps none of that file’s rows. The function lets the error propagate instead of swallowing it, so Lambda treats the invocation as failed and, because S3 invokes it asynchronously, retries it automatically, by default twice over a few minutes. Because inserts are idempotent on shipment_id, a retry after a partial attempt cannot create duplicates. If all retries fail, the event goes to a dead-letter queue and an alarm notifies the team. After the database is back, we replay the event from the queue, and the load_runs table and logs show which files were affected.”</p>` },
  fu: { q: `<p>“How would you test this without deploying to AWS?”</p>`, a: `<p>Keep the logic in plain functions (read, validate, load) that take inputs as parameters, and test them locally with sample CSVs and SQLite or a local PostgreSQL, as in the mini-project. Test the handler with a saved sample S3 event JSON and a fake S3 reader. For integration tests, tools like moto can mock AWS APIs, and a test AWS account can run end-to-end tests before production.</p>` },
  sum: ['S3 event → Lambda (Python) → RDS → SQL reports.', 'Least-privilege role; secrets in Secrets Manager.', 'One transaction per file; idempotent inserts.', 'Bad rows → reject file; system errors → raise → retry → DLQ.', 'Structured logs + alarms; logic testable locally.']
}
);
