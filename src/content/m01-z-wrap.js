COURSE.extendModule('m01', {
  summary: `**AWS is a set of Regional APIs you call with signed requests.** AWS secures the cloud (facilities, hardware, hypervisor, network, managed-service software); you secure what you build in it, and the line moves with the service: on EC2 you patch the OS, on RDS you own users, exposure and backup settings, on Lambda you own code and its role. Data and access are always yours.

**Choose the Region deliberately** with four questions: latency, data residency and compliance, service availability, price (including inter-Region transfer). KiranaLoop runs in ap-south-1 across at least two AZs, with ap-south-2 (opt-in) for recovery. Use AZ IDs when coordinating across accounts.

**Every call is SigV4-signed**, authenticated, then authorised by IAM. ARNs name everything. Quotas and throttling are normal: bounded retries with backoff and jitter, idempotency tokens for creates, waiters for eventually consistent control-plane changes.

**Open the account with "Sign up for AWS (advanced)" on the Free plan**: credits for six months or until used; Organizations or Control Tower end the Free plan. Guardrails on day one: zero-spend and monthly budgets, Cost Anomaly Detection, the four tags, a weekly credit check, and the sweep at the end of every lab. Alerts do not stop charges; deleting does.

**Lock root away** (MFA, no keys, alternate contacts), work as an IAM user with MFA and no access keys, sign the CLI in with \`aws login\`, and keep a multi-Region CloudTrail trail with log file validation.`,
  cheatsheet: {
    title: 'Day-zero account checklist',
    blocks: [
      { type: 'table', caption: 'Controls, why they exist, and how to check them', head: ['Control', 'Why', 'Check'], rows: [
        ['Sign up for AWS (advanced), Free plan', 'Region choice, opt-in Regions, IAM Access Analyzer, standard account model', 'Billing console → Plan; `aws freetier get-account-plan-state`'],
        ['Root MFA (passkey), no root keys', 'Root can do anything and cannot be limited by IAM', '`aws iam get-account-summary` → MFA 1, keys 0'],
        ['Alternate contacts', 'AWS reaches the right person about security and billing', '`aws account get-alternate-contact --alternate-contact-type SECURITY`'],
        ['IAM user purvam with MFA, no access keys', 'Least-privilege daily identity', '`aws iam list-access-keys --user-name purvam` is empty'],
        ['CLI through aws login (CLI 2.32.0+)', 'Short-lived credentials, nothing long-lived on disk', '`aws sts get-caller-identity` ends in user/purvam'],
        ['Budgets kl-zero-spend and kl-monthly', 'Email before money is spent beyond credits', '`aws budgets describe-budgets --account-id <id>`'],
        ['Cost Anomaly Detection monitor + subscription', 'Catches unusual cost even under budget', '`aws ce get-anomaly-monitors`'],
        ['Tags project, lab, owner, expires (cost allocation)', 'Find, clean up and attribute every resource', '`aws resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=kiranaloop`'],
        ['Multi-Region trail with log validation', 'Permanent record of every management call in every Region', '`aws cloudtrail get-trail-status --name kl-trail`'],
        ['Sweep after every lab', 'Budgets alert; only deletion stops charges', '`labs/tools/sweep.sh` exits 0']
      ] },
      { type: 'table', caption: 'Choosing a Region', head: ['Question', 'What to check'], rows: [
        ['Latency', 'Where users and dependencies are; measure with curl from their location'],
        ['Residency and compliance', 'DPDP Act, sector rules (for example RBI payment data), contracts; ask counsel'],
        ['Service availability', 'Every service and feature in the home and DR Region'],
        ['Price', 'Per-Region prices and inter-Region data transfer']
      ] },
      `**Errors to recognise:** \`SignatureDoesNotMatch\` / \`RequestTimeTooSkewed\` (bad secret or clock: \`sudo hwclock -s\` in WSL), \`ThrottlingException\` (slow down, batch, backoff), \`AccessDenied\` (authorisation: Module 2), \`OptInRequired\`/\`AuthFailure\` in ap-south-2 (enable the Region first).

**ARN shapes:** \`arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders\` · \`arn:aws:iam::111122223333:role/kl-app-role\` · \`arn:aws:s3:::bucket/key\`.`
    ]
  },
  references: [
    { title: 'AWS Shared Responsibility Model', url: 'https://aws.amazon.com/compliance/shared-responsibility-model/' },
    { title: 'AWS Free Tier plans (AWS Billing User Guide)', url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html' },
    { title: 'Security best practices in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html' },
    { title: 'AWS CloudTrail User Guide', url: 'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-user-guide.html' }
  ],
  quiz: [
    { id: 'm01-q01', type: 'single', difficulty: 1, lesson: 'm01-l1', stem: 'KiranaLoop moves its PostgreSQL database from EC2 to Amazon RDS. Which responsibility moves from KiranaLoop to AWS?', options: [
      { text: 'Patching the database engine and the underlying operating system', correct: true, why: 'RDS patches the engine and OS during your maintenance window.' },
      { text: 'Deciding who can connect to the database', correct: false, why: 'Database users, grants and network access stay with the customer.' },
      { text: 'Choosing how long automated backups are kept', correct: false, why: 'Backup retention is a setting you choose.' },
      { text: 'Classifying which data is sensitive', correct: false, why: 'Data classification is always the customer\'s.' }
    ] },
    { id: 'm01-q02', type: 'multi', difficulty: 2, lesson: 'm01-l1', stem: 'Which are good reasons to keep a workload on-premises rather than move it to AWS? Choose two.', options: [
      { text: 'A large, steady workload already running efficiently on owned hardware for years ahead', correct: true, why: 'With little variation, elasticity saves little and owned hardware can be cheaper.' },
      { text: 'Single-digit-millisecond latency to equipment on a factory floor', correct: true, why: 'On-site processing (or Outposts) may be required.' },
      { text: 'The team wants to avoid patching operating systems', correct: false, why: 'Managed services remove patching; that argues for the cloud.' },
      { text: 'Traffic spikes twenty times during festivals', correct: false, why: 'Spiky demand is where elasticity pays most.' }
    ] },
    { id: 'm01-q03', type: 'match', difficulty: 1, lesson: 'm01-l1', stem: 'Match each AWS service to its service model.', pairs: [
      { left: 'Amazon EC2', right: 'Infrastructure as a service' },
      { left: 'Amazon RDS', right: 'Managed service (platform)' },
      { left: 'AWS Lambda', right: 'Serverless compute' },
      { left: 'Amazon WorkMail', right: 'Software as a service' }
    ], explain: 'EC2 gives you a server; RDS manages the database platform; Lambda runs code without servers you see; WorkMail is a finished application.' },
    { id: 'm01-q04', type: 'single', difficulty: 2, lesson: 'm01-l2', stem: 'A partner account and KiranaLoop\'s account must place resources in the same physical Availability Zone. What should they compare?', options: [
      { text: 'AZ IDs such as aps1-az2', correct: true, why: 'AZ IDs identify the same physical zone in every account.' },
      { text: 'AZ names such as ap-south-1b', correct: false, why: 'Names are mapped independently per account.' },
      { text: 'Subnet IDs', correct: false, why: 'Subnet IDs are unique per subnet and say nothing about matching zones across accounts.' }
    ] },
    { id: 'm01-q05', type: 'order', difficulty: 2, lesson: 'm01-l2', stem: 'Put the Region decision questions in the order the course recommends asking them for KiranaLoop.', items: ['Where are the users and dependent systems (latency)?', 'Where may the data live (residency and compliance)?', 'Are all needed services available in the home and DR Regions?', 'What will it cost, including inter-Region transfer?'], explain: 'Latency and residency usually narrow the choice to a few Regions; availability and price then decide between them.' },
    { id: 'm01-q06', type: 'single', difficulty: 1, lesson: 'm01-l2', stem: 'What must happen before KiranaLoop can create anything in ap-south-2?', options: [
      { text: 'The account must enable the Region, because Hyderabad is an opt-in Region', correct: true, why: 'Regions launched after 20 March 2019 are disabled by default.' },
      { text: 'AWS Support must approve a request', correct: false, why: 'Enabling a Region is self-service.' },
      { text: 'Nothing: all Regions are enabled for new accounts', correct: false, why: 'Opt-in Regions are not.' }
    ] },
    { id: 'm01-q07', type: 'short', difficulty: 1, lesson: 'm01-l3', stem: 'An S3 object ARN starts with which exact prefix (partition and service included, before the bucket name)?', accept: ['arn:aws:s3:::'], explain: 'S3 ARNs leave the Region and account fields empty: arn:aws:s3:::bucket/key.' },
    { id: 'm01-q08', type: 'multi', difficulty: 2, lesson: 'm01-l3', stem: 'A script fails with RequestTimeTooSkewed from WSL after the laptop woke from sleep. Which are true? Choose two.', options: [
      { text: 'SigV4 signatures include a timestamp that AWS checks', correct: true, why: 'Requests outside the allowed time window are rejected.' },
      { text: 'Resynchronising the WSL clock fixes it', correct: true, why: 'WSL 2 clock drift after sleep is a common cause.' },
      { text: 'The IAM policy is missing a permission', correct: false, why: 'Authorisation is checked only after authentication succeeds.' },
      { text: 'The secret key must be rotated', correct: false, why: 'Nothing indicates the key is compromised or wrong.' }
    ] },
    { id: 'm01-q09', type: 'single', difficulty: 2, lesson: 'm01-l3', stem: 'Why should a script that creates EC2 instances pass a ClientToken?', options: [
      { text: 'So a retried request does not launch a second set of instances', correct: true, why: 'The token makes the create idempotent across retries.' },
      { text: 'So the request is encrypted', correct: false, why: 'TLS encrypts the request; the token is about idempotency.' },
      { text: 'So the instances are tagged automatically', correct: false, why: 'Tags are separate parameters.' }
    ] },
    { id: 'm01-q10', type: 'single', difficulty: 2, lesson: 'm01-l4', stem: 'KiranaLoop\'s Free plan account is three months old and has credits left. Which action ends the Free plan immediately?', options: [
      { text: 'Creating an AWS organization to try Identity Center permission sets', correct: true, why: 'Organizations moves the account to the Paid plan.' },
      { text: 'Enabling the ap-south-2 Region', correct: false, why: 'Region opt-in does not change the plan.' },
      { text: 'Creating a second budget', correct: false, why: 'Budgets are part of normal use.' },
      { text: 'Launching a t4g.micro instance', correct: false, why: 'Eligible instances are allowed and paid from credits.' }
    ] },
    { id: 'm01-q11', type: 'multi', difficulty: 2, lesson: 'm01-l4', stem: 'Which statements about AWS Budgets are true? Choose two.', options: [
      { text: 'Budget monitoring and notifications are free', correct: true, why: 'Only action-enabled budgets beyond the first two are charged.' },
      { text: 'A forecast alert can warn before actual spend reaches the limit', correct: true, why: 'Forecasted thresholds use the spending trend.' },
      { text: 'Reaching 100% of a budget stops all resources automatically', correct: false, why: 'Alerts notify; only configured actions intervene.' },
      { text: 'Budgets update the moment a resource starts', correct: false, why: 'Billing data lags usage by hours.' }
    ] },
    { id: 'm01-q12', type: 'single', difficulty: 2, lesson: 'm01-l5', stem: 'What is the safest way for Purvam to use the AWS CLI on his laptop with a Free plan account?', options: [
      { text: 'Sign in with aws login as the IAM user purvam (with MFA) to get short-lived credentials', correct: true, why: 'Nothing long-lived is stored and the session expires on its own.' },
      { text: 'Create root access keys and store them in ~/.aws/credentials', correct: false, why: 'Root keys are never created; they cannot be restricted.' },
      { text: 'Create long-term access keys for purvam and rotate them yearly', correct: false, why: 'Long-term keys are the most common leak; avoid them when temporary credentials are available.' }
    ] },
    { id: 'm01-q13', type: 'short', difficulty: 1, lesson: 'm01-l5', stem: 'Which CloudTrail setting makes a single trail record events from every Region? (two words)', accept: ['multi-region', 'multi region', 'multi-region trail', 'is-multi-region-trail', '--is-multi-region-trail'], explain: 'A multi-Region trail captures activity in all Regions, including ones you do not use.' }
  ]
});
