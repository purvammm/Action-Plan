/* Lesson 13.6 (30 minutes): migration strategies and multi-cloud literacy (the 7 Rs of AWS Prescriptive Guidance
   applied to a fictional on-premises Java and Oracle application, AWS Transform MGN (formerly AWS Application
   Migration Service) and DMS at awareness level, migration waves, and the AWS, Azure and Google Cloud mapping with the
   real differences in identity, networking and managed Kubernetes). The example runs against AWS Emulator: MGN
   applications and waves, and DMS endpoints and a serverless full-load-and-CDC configuration with credentials in
   Secrets Manager. Task m13b; sources in research/modules/m13-b.md. */
COURSE.addLessons('m13', [{
  id: 'm13-l6',
  num: '13.6',
  title: 'Migration strategies and multi-cloud literacy',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m13-l5', 'm13-l3', 'm07-l1', 'm10-l4'],
  exam: ['3.5', '3.3'],
  simple: `Moving an existing application to AWS is a set of decisions, one per component: switch it off, leave it, move it as it is, move it with small changes, replace it with a product, or rebuild it. Tools copy servers and databases while they keep running, so the final switch takes minutes, and the work is done in waves of applications that belong together. Azure and Google Cloud offer the same building blocks under other names, but identity, networking and Kubernetes behave differently in ways an architect must know.`,
  analogy: {
    text: `Moving house from Pune to Hyderabad: you throw out the broken cooler (retire), leave grandmother's almirah with relatives for now (retain), load the beds as they are (rehost), send the fully packed wardrobe unit without emptying it (relocate), service the fridge before it goes (replatform), sell the old sofa and buy one there (repurchase), and redesign the kitchen in the new flat (refactor). You also move room by room, so the family can still cook while the rest is on the truck.`,
    limit: `Furniture does not call other furniture hundreds of times a second; application components do, which is why the order of moving (the waves) matters far more than in a house move.`
  },
  how: [
    `### The 7 Rs
AWS Prescriptive Guidance names seven migration strategies, the {{term:7 Rs}}. You choose one per component, not per company. Large migrations lean on the fast ones (retire, rehost, relocate, replatform) and modernise after the move, when the system runs in AWS and its real usage is measurable. Take a fictional system of the kind an IT services company maintains for a client: **DistriBill**, the billing platform of a wholesale distributor (KiranaLoop's partner \`DS-HYD-0007\`), with Java 8 on an application server, Oracle Database 19c Enterprise Edition, a nightly batch, an SFTP drop for bank files and a report scheduler.`,
    { type: 'table', caption: 'A 7R plan for DistriBill (fictional), one decision per component', head: ['Strategy', 'Meaning', 'DistriBill component and reason'], rows: [
      ['Retire', 'Switch it off', 'The old supplier portal: 4 users and under 5% CPU for a year. Archive its data to S3, then turn it off'],
      ['Retain', 'Keep it where it is, for now', 'The LDAP directory shared with the warehouse systems; reached over Site-to-Site VPN ({{lesson:m03-l6}}) until an identity project replaces it'],
      ['{{term:rehost}}', 'Move the server unchanged ("lift and shift")', 'The two application server VMs, copied to EC2 with AWS Transform MGN in wave 2'],
      ['Relocate', 'Move a whole platform or environment without changing each server', 'The test environment the vendor already runs in its own AWS account moves into the distributor\'s account as it is'],
      ['{{term:replatform}}', 'Move with a few cloud changes', 'Oracle to Amazon RDS for Oracle with DMS: AWS takes backups, patching and Multi-AZ. Licence-included RDS for Oracle is Standard Edition 2 only, so the Enterprise Edition licence comes along (BYOL). The SFTP drop moves to AWS Transfer Family'],
      ['Repurchase', 'Replace with a software-as-a-service product', 'The report scheduler, replaced by the SaaS reporting tool the distributor already licenses'],
      ['{{term:refactor}}', 'Re-architect for the cloud', 'Later, with data: order intake as Lambda and DynamoDB like KiranaLoop (Module 8), and PL/SQL packages to Aurora PostgreSQL as a separate project']
    ] },
    `### The tools: AWS Transform MGN and AWS DMS
{{term:AWS Application Migration Service}} is now called **{{fact:values.migration.mgnRename}}**. An agent on each source server (physical, virtual or in another cloud) copies its disks block by block into a staging subnet in your account, where small replication servers and EBS volumes keep a live copy. You launch test instances as often as you like; the cutover launches the real ones from the latest replicated state. Each server replicates free for {{fact:values.migration.mgnFreeHours}}, then costs {{price:mgn.server.hour}}, plus the EC2 and EBS it uses.

{{term:AWS DMS}} (Database Migration Service) copies a database with a **full load**, then **change data capture** (CDC): it reads the source's change log and applies every insert, update and delete to the target until you cut over, so the database is down only while the last changes drain. It works between the same engine (Oracle to RDS for Oracle) or different ones (Oracle to Aurora PostgreSQL, with DMS Schema Conversion). DMS Serverless bills capacity units at {{price:dms.serverless.dcu.hour}}. For discovery and wave planning, **AWS Transform** replaces Migration Hub and Application Discovery Service, {{fact:values.migration.migrationHubStatus}}.

### Waves
A **wave** is a set of applications that cut over in one window; in MGN, applications group servers and waves group applications. Group by dependency: components that call each other many times per request move together, because a chatty call across the VPN slows every request. A pilot wave of low-risk servers proves the landing zone ({{lesson:m13-l3}}), the tools and the runbook. Every wave then repeats: replicate, test launch, freeze, cut over, hypercare (a few days of close watching), and only then decommission the source, so you stop paying twice.`,
    { type: 'diagram', id: 'm13-l6-d1', title: 'Wave 2 of DistriBill: servers through AWS Transform MGN, data through DMS', desc: 'The distributor\'s data centre holds the two Java application server VMs with the replication agent, the Oracle 19c database and the LDAP directory, which stays (retain). A Site-to-Site VPN links it to the AWS account in ap-south-1. The agents copy disk blocks continuously to a staging subnet of replication servers and EBS volumes; at cutover AWS Transform MGN launches the servers as EC2 instances. DMS Serverless reads Oracle with a full load, then change data capture, and writes to RDS for Oracle in the isolated subnets, which the new instances reach over JDBC.', w: 5, h: 3,
      groups: [
        { label: 'Distributor data centre', from: [0, 0], to: [0, 2], kind: 'onprem' },
        { label: 'AWS account · ap-south-1', from: [2, 0], to: [4, 2], kind: 'region' }
      ],
      nodes: [
        { id: 'app', label: 'App server VMs', sub: 'Java 8, replication agent', icon: 'server', at: [0, 0] },
        { id: 'ora', label: 'Oracle 19c EE', sub: 'source database', icon: 'db', at: [0, 1] },
        { id: 'ldap', label: 'LDAP directory', sub: 'retain', icon: 'building', at: [0, 2], tone: 'muted' },
        { id: 'vpn', label: 'Site-to-Site VPN', icon: 'gateway', at: [1, 1] },
        { id: 'stage', label: 'Staging subnet', sub: 'replication servers, EBS', icon: 'disk', at: [2, 0] },
        { id: 'ec2', label: 'EC2 instances', sub: 'launched at cutover', icon: 'instance', at: [3, 0], tone: 'accent' },
        { id: 'dms', label: 'DMS Serverless', sub: 'full load, then CDC', icon: 'workflow', at: [2, 2] },
        { id: 'rds', label: 'RDS for Oracle', sub: 'isolated subnets, Multi-AZ', icon: 'db', at: [4, 2], tone: 'accent' }
      ],
      edges: [
        { from: 'app', to: 'vpn', label: 'block copies' }, { from: 'ora', to: 'vpn', label: 'redo log changes' },
        { from: 'ldap', to: 'vpn', dir: '<->', style: 'dashed' },
        { from: 'vpn', to: 'stage' }, { from: 'stage', to: 'ec2', label: 'cutover launch' },
        { from: 'vpn', to: 'dms' }, { from: 'dms', to: 'rds', label: 'apply' },
        { from: 'ec2', to: 'rds', label: 'JDBC 1521', style: 'dashed' }
      ] },
    `### AWS, Azure and Google Cloud
Indian services companies run all three, so an architect maps concepts, not logos. The rows below come from Microsoft Learn's [Azure for AWS professionals](https://learn.microsoft.com/en-us/azure/architecture/aws-professional/) (updated 20 November 2026) and Google Cloud's [service comparison](https://docs.cloud.google.com/docs/get-started/aws-azure-gcp-service-comparison) (updated 8 December 2026), both checked on 26 December 2026.`,
    { type: 'table', caption: 'The same building blocks under three names', head: ['Concept', 'AWS', 'Microsoft Azure', 'Google Cloud'], rows: [
      ['Billing and isolation boundary, hierarchy', 'Account; AWS Organizations with OUs', 'Subscription; management groups (resource groups inside)', 'Project; organisation and folders'],
      ['Identity and access', 'IAM, IAM Identity Center', 'Microsoft Entra ID with Azure RBAC', 'Cloud IAM'],
      ['Organisation guardrails', 'SCPs and RCPs', 'Azure Policy', 'Organization Policy'],
      ['Virtual machines', 'EC2', 'Virtual Machines', 'Compute Engine'],
      ['Managed Kubernetes', 'EKS', 'AKS', 'GKE'],
      ['Functions', 'Lambda', 'Azure Functions', 'Cloud Run functions'],
      ['Object storage', 'S3', 'Blob Storage', 'Cloud Storage'],
      ['Databases', 'RDS, Aurora, DynamoDB', 'Azure SQL Database, Azure Database for PostgreSQL, Cosmos DB', 'Cloud SQL, Spanner, Firestore, Bigtable'],
      ['Messaging and streams', 'SQS, SNS, EventBridge, Kinesis', 'Service Bus, Event Grid, Event Hubs', 'Pub/Sub'],
      ['Load balancing and DNS', 'ALB, NLB, Route 53', 'Application Gateway, Load Balancer, Azure DNS, Traffic Manager', 'Cloud Load Balancing, Cloud DNS'],
      ['Threat detection and posture', 'GuardDuty, Security Hub', 'Microsoft Defender for Cloud', 'Security Command Center'],
      ['Server migration', 'AWS Transform MGN', 'Azure Catalyst (formerly Azure Migrate)', 'Migrate to Virtual Machines']
    ] },
    `#### What really differs
- **Identity.** In AWS, permissions are policies on principals and on resources, evaluated per request, and the account is the hard wall ({{lesson:m02-l2}}). In Azure, one Entra ID tenant holds users, groups and application identities, and access is an RBAC role assignment at a scope (management group, subscription, resource group or resource) that every level below inherits. In Google Cloud, allow policies on the organisation, a folder or a project grant roles to principals, service accounts included, and are inherited downwards. The question "where do I attach this permission?" has a different answer in each.
- **Networking.** An AWS VPC is regional and each subnet lives in one AZ, so two AZs need two subnets per tier ({{lesson:m03-l2}}). An Azure virtual network is regional too, but its subnets span all the zones of the Region, and network security groups (stateful) attach to subnets or network interfaces. A Google Cloud VPC network is global: subnets are regional, routes and firewall rules belong to the whole network and are enforced at each VM, so one network can span Regions without peering.
- **Managed Kubernetes.** EKS bills {{price:eks.cluster.hour}} for the control plane ({{lesson:m10-l4}}). AKS has a Free tier with no cluster management fee and no financially backed SLA, meant for small and non-production clusters, and paid Standard and Premium tiers. GKE charges a management fee per cluster-hour with a monthly credit that covers one zonal or Autopilot cluster per billing account, and Autopilot bills the resources Pods request rather than nodes. Check each provider's pricing page for today's rates.`
  ],
  examples: [
    {
      title: 'Plan DistriBill\'s waves in AWS Transform MGN and prepare DMS for the Oracle database',
      intro: `This records the plan from the table in AWS Transform MGN (two waves, two applications) and prepares the database move in DMS: credentials in Secrets Manager with generated passwords, a role DMS can assume to read them, a source and a target endpoint, and a serverless full-load-and-CDC configuration for the \`DISTRI\` schema. Real output from AWS Emulator, which has no source servers (there is no agent to install) and cannot run the replication itself. Note that the CLI still says \`mgn\` after the rename.`,
      tabs: [
        { label: 'mappings.json', lang: 'json', file: 'mappings.json', code: `{
  "rules": [
    { "rule-type": "selection", "rule-id": "1", "rule-name": "distri-schema",
      "object-locator": { "schema-name": "DISTRI", "table-name": "%" }, "rule-action": "include" }
  ]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
# 1. The plan in AWS Transform MGN: applications group servers, waves group applications
aws mgn initialize-service
W1=$(aws mgn create-wave --name wave-1-pilot --description "Batch server: low risk, proves the runbook" --query waveID --output text)
W2=$(aws mgn create-wave --name wave-2-billing --description "App servers and database together" --query waveID --output text)
A1=$(aws mgn create-application --name distribill-batch --query applicationID --output text)
A2=$(aws mgn create-application --name distribill-web --query applicationID --output text)
aws mgn associate-applications --wave-id "$W1" --application-ids "$A1"
aws mgn associate-applications --wave-id "$W2" --application-ids "$A2"
aws mgn list-waves --query 'items[].[name,waveAggregatedStatus.progressStatus]' --output text
aws mgn list-applications --filters "waveIDs=$W2" --query 'items[].name' --output text

# 2. DMS reads credentials from Secrets Manager, never from the command line
for side in source target; do
  HOST=10.40.1.20; [ "$side" = target ] && HOST=distribill.example.ap-south-1.rds.amazonaws.com
  PW=$(aws secretsmanager get-random-password --password-length 24 --exclude-punctuation --query RandomPassword --output text)
  aws secretsmanager create-secret --name "distribill/oracle/$side" --query Name --output text \\
    --secret-string "$(jq -n --arg u "dms_$side" --arg p "$PW" --arg h "$HOST" '{username:$u,password:$p,host:$h,port:1521}')"
done
aws iam create-role --role-name kl-dms-secrets-role --query Role.RoleName --output text --assume-role-policy-document \\
  '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"dms.ap-south-1.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
ROLE=arn:aws:iam::$ACCOUNT:role/kl-dms-secrets-role

# 3. Source (on premises, over the VPN) and target (RDS for Oracle) endpoints
SRC=$(aws dms create-endpoint --endpoint-identifier distribill-onprem --endpoint-type source --engine-name oracle --database-name DISTRI \\
  --oracle-settings "SecretsManagerAccessRoleArn=$ROLE,SecretsManagerSecretId=distribill/oracle/source" --query Endpoint.EndpointArn --output text)
TGT=$(aws dms create-endpoint --endpoint-identifier distribill-rds --endpoint-type target --engine-name oracle --database-name DISTRI \\
  --oracle-settings "SecretsManagerAccessRoleArn=$ROLE,SecretsManagerSecretId=distribill/oracle/target" --query Endpoint.EndpointArn --output text)
aws dms describe-endpoints --query 'Endpoints[].[EndpointIdentifier,EndpointType,EngineName,Status]' --output text

# 4. Full load, then change data capture until cutover, on DMS Serverless (1 to 16 DCUs)
aws dms create-replication-config --replication-config-identifier distribill-full-load-cdc --replication-type full-load-and-cdc \\
  --source-endpoint-arn "$SRC" --target-endpoint-arn "$TGT" --table-mappings file://mappings.json \\
  --compute-config 'MinCapacityUnits=1,MaxCapacityUnits=16,MultiAZ=false' \\
  --query 'ReplicationConfig.[ReplicationConfigIdentifier,ReplicationType,ComputeConfig.MaxCapacityUnits]' --output text`, run: { id: 'm13-l6-migration-plan', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **The plan is data, not a spreadsheet.** Both waves are \`NOT_STARTED\` and each application sits in its wave. In your account the agent's servers appear under the application, and the console shows per-wave progress from replication to cutover.
- **Wave 2 keeps the app servers with their database.** The Java servers call Oracle many times per request; splitting them across the VPN for weeks would slow every page.
- **No password appears in a command or a file.** Secrets Manager generated them, and DMS reads them through \`kl-dms-secrets-role\`, whose trust policy names the Regional service principal \`dms.ap-south-1.amazonaws.com\`.
- **What the emulator cannot show.** In AWS the endpoints need network access to the source (the VPN) and a replication subnet group; \`start-replication\` would run the full load and then CDC, which needs supplemental logging and archived redo logs on the Oracle side. DMS Serverless bills capacity-unit hours only while a replication runs.`
    }
  ],
  tryIt: [
    { type: 'order', prompt: `Put the cutover of DistriBill's wave 2 in order. AWS Transform MGN and DMS have been replicating for a week.`, items: [
      'Announce the window and freeze changes to the application',
      'Stop the application on premises so no new writes arrive',
      'Wait until DMS has applied the last changes and MGN shows the servers fully replicated',
      'Launch the cutover instances in AWS Transform MGN',
      'Run the smoke tests against the AWS copy',
      'Switch DNS to the AWS endpoints and start hypercare',
      'After hypercare, finalise the cutover and decommission the source servers'
    ], explain: `Stopping writes before the last sync makes the data consistent; the cutover launch then uses the final replicated state. DNS changes only after the smoke tests pass, and the source is decommissioned only after hypercare, so a rollback is still possible until then.` },
    { type: 'open', prompt: `Two more DistriBill components turn up during discovery: (a) a Windows file server with 2 TB of scanned delivery notes, read a few times a month and kept for eight years; (b) a small in-house leave tracker for 30 office staff, last changed in 2019. Choose an R for each and justify it in two or three sentences.`, checklist: [
      'Names exactly one strategy per component',
      'For (a): considers access pattern and retention, not only "move the server"',
      'For (b): considers whether the business still needs it and whether a product does it better',
      'Mentions one risk or check (data retention rules, who owns the decision, licences)'
    ], model: `**(a) Replatform to S3.** Copy the files to S3, move them to Glacier Instant Retrieval after a few months with a lifecycle rule and expire them after eight years ({{lesson:m06-l2}}). Rehosting the Windows server would keep paying for a VM, a licence and a disk to serve a few reads a month. Confirm the retention rule with the distributor's finance team.

**(b) Repurchase, or retire.** A leave tracker is a commodity: move the 30 staff to the HR product the distributor already pays for. Agree with the HR owner, export the history and keep it in S3 for as long as the law requires.` }
  ],
  mistakes: [
    { mistake: `Refactoring every component during the migration "since we are moving anyway".`, fix: `Migrate first with retire, rehost, relocate and replatform; modernise afterwards, one component at a time, with real usage data from AWS. A move and a rewrite in one project doubles the risk.` },
    { mistake: `Moving the application servers in one wave and their database in a later one.`, fix: `Group by dependency. Chatty components move together, or you measure the latency over the VPN or Direct Connect first and accept it for a short, planned time.` },
    { mistake: `Choosing RDS for Oracle without checking the licence.`, fix: `Licence-included RDS for Oracle is Standard Edition 2 only; Enterprise Edition needs your own licence (BYOL). Count the Enterprise features in use before deciding between RDS for Oracle, Oracle on EC2 and a move to Aurora PostgreSQL.` },
    { mistake: `Designing an Azure or Google Cloud network as if it were an AWS VPC.`, fix: `Azure subnets span all the zones of a Region, and a Google VPC network is global with regional subnets. Translate the requirement (two failure zones, private data tier), not the AWS layout.` }
  ],
  production: `### A migration programme, not a project
Teams start with the landing zone and the network (accounts, guardrails, VPN or Direct Connect), then discovery: which servers exist, what talks to what, what each costs today. AWS Transform drafts the inventory, the dependencies and a first 7R recommendation, which people then correct. Every wave has a cutover runbook with a rollback point and a named owner per application.

**Budget the overlap.** MGN is free per server for {{fact:values.migration.mgnFreeHours}}, but staging volumes, replication servers and DMS capacity bill from day one, each Site-to-Site VPN connection costs {{price:vpc.vpn.connection.hour}}, and the old data centre costs money until decommissioning. Running both is the most expensive state, so keep hypercare short.

**Multi-cloud in practice.** The same client may run Microsoft workloads in Azure and analytics in Google Cloud. Learn each identity and network model before the service names; that is where designs break.`,
  deeper: `### How the copies stay consistent
MGN's agent sends block changes continuously, so the staging copy is seconds behind; at launch MGN converts the disks to boot on EC2 and starts the instance from the chosen point. DMS CDC on Oracle reads the redo logs, so the source needs supplemental logging and archived logs kept long enough for DMS to catch up after a pause. Large objects (LOBs) are the usual reason a full load is slow; limited LOB mode with a sensible maximum size is much faster.

### Heterogeneous moves
DMS Schema Conversion converts an Oracle schema to Aurora PostgreSQL and reports which PL/SQL packages need manual work. That report is the real estimate: thousands of lines of packages and triggers make it a refactoring project, which is why DistriBill replatforms to RDS for Oracle first.`,
  interview: {
    answer: `I decide per component with the 7 Rs, after discovery shows what exists and what depends on what. For a Java and Oracle application I would usually rehost the application servers with AWS Transform MGN and replatform the database to RDS for Oracle with DMS, using a full load and change data capture so cutover takes minutes. Unused modules are retired, things that must stay are retained over a VPN, and commodity tools are repurchased as SaaS. I group components that call each other into the same wave, start with a pilot wave, and keep a rollback point until hypercare ends. Refactoring, for example to Aurora PostgreSQL, comes after the move, with real usage data.`,
    followups: [
      { q: 'Why not refactor to Lambda and DynamoDB straight away?', a: 'Because it combines two risks, a move and a rewrite, and delays the data-centre exit. Rehosting or replatforming first gets the system into AWS quickly; then we measure and refactor the parts where the business case is clear.' },
      { q: 'How do you keep database downtime short?', a: 'DMS full load while the source runs, then change data capture keeps the target in sync. At cutover we stop writes, wait for the lag to reach zero, switch the application to the target and keep the source untouched as the rollback point.' }
    ]
  },
  recall: {
    line: 'Retire, retain, rehost, relocate, replatform, repurchase, refactor: one R per component; MGN (now AWS Transform MGN) copies servers, DMS copies databases with full load plus CDC; waves group dependent applications; Azure and Google differ most in identity, networking and Kubernetes.',
    cards: [
      { front: 'Name the 7 Rs.', back: 'Retire, retain, rehost (lift and shift), relocate (move a platform or environment as it is), replatform (lift, tinker and shift), repurchase (SaaS), refactor or re-architect.' },
      { front: 'What do AWS Transform MGN and AWS DMS each migrate?', back: 'MGN (formerly Application Migration Service): whole servers, by continuous block-level replication and a cutover launch on EC2. DMS: databases, by full load plus change data capture, to the same or another engine.' },
      { front: 'One network difference each for Azure and Google Cloud?', back: 'Azure: subnets span all the zones of a Region (AWS subnets are in one AZ). Google: the VPC network is global, with regional subnets and network-wide firewall rules.' }
    ]
  },
  quick: [
    { id: 'm13-l6-q1', type: 'single', stem: 'Which migration strategy moves an on-premises server to EC2 unchanged, using continuous replication and a cutover launch?', options: [
      { text: 'Rehost', correct: true, why: 'Lift and shift: AWS Transform MGN copies the server and launches it on EC2 without changing the application.' },
      { text: 'Replatform', correct: false, why: 'Replatforming changes something on the way, for example moving the database to RDS.' },
      { text: 'Refactor', correct: false, why: 'Refactoring re-architects the application, which is the slowest option.' },
      { text: 'Repurchase', correct: false, why: 'Repurchasing replaces the application with a SaaS product.' }
    ] },
    { id: 'm13-l6-q2', type: 'multi', stem: 'Which two statements about networks across the three clouds are true? (Choose two.)', options: [
      { text: 'An AWS subnet lives in exactly one Availability Zone.', correct: true, why: 'That is why a two-AZ design needs two subnets per tier.' },
      { text: 'A Google Cloud VPC network is global, with regional subnets.', correct: true, why: 'Routes and firewall rules belong to the global network; subnets belong to Regions.' },
      { text: 'An Azure subnet lives in exactly one availability zone.', correct: false, why: 'Azure subnets span all the zones of the Region.' },
      { text: 'An AWS VPC can span several Regions.', correct: false, why: 'A VPC is regional; connecting Regions takes peering or Transit Gateway.' }
    ] },
    { id: 'm13-l6-q3', type: 'short', stem: 'Which AWS service keeps a target database in sync with an on-premises source through change data capture until cutover?', accept: ['DMS', 'AWS DMS', 'Database Migration Service', 'AWS Database Migration Service', 're:^(aws\\s+)?(dms|database migration service)$'], explain: 'AWS DMS runs a full load and then applies ongoing changes (CDC), so the source keeps serving users until the short cutover.' }
  ],
  refs: [
    { title: 'About the migration strategies (AWS Prescriptive Guidance)', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html' },
    { title: 'What is AWS Transform MGN? (formerly AWS Application Migration Service)', url: 'https://docs.aws.amazon.com/mgn/latest/ug/what-is-application-migration-service.html' },
    { title: 'What is AWS Database Migration Service? (AWS DMS User Guide)', url: 'https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html' }
  ]
}]);
