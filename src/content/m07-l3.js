/* Lesson 7.3 (30 minutes): RDS Proxy, credentials and upgrades (connection pooling for Lambda, IAM database
   authentication, Secrets Manager integration, blue/green deployments for engine upgrades). */
COURSE.addLessons('m07', [{
  id: 'm07-l3',
  num: '7.3',
  title: 'RDS Proxy, credentials and upgrades',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m07-l1', 'm02-l7'],
  exam: ['3.3', '1.2', '1.1', '2.2'],
  simple: `A Lambda function can run hundreds of copies at once, and each copy that opens its own database connection uses memory on the database until it refuses new logins. RDS Proxy sits in between and shares a small pool of real connections among all those callers. It can also accept IAM credentials instead of passwords, and a blue/green deployment upgrades the database engine with about a minute of downtime.`,
  analogy: {
    text: `RDS Proxy is the token system at a busy railway reservation office. Hundreds of passengers arrive, but there are only so many windows; each passenger takes the next free window for the minute they need it and then leaves it for the next. Nobody builds a new window for every passenger.`,
    limit: `A passenger who starts a long personal conversation keeps that clerk to themselves; in RDS Proxy, session state such as \`SET\` commands or temporary tables does the same, called pinning, and switches sharing off for that client.`
  },
  how: [
    `### Why Lambda and relational databases clash
Each PostgreSQL connection is a server process with its own memory, so RDS derives \`max_connections\` from instance memory (\`LEAST({DBInstanceClassMemory/9531392}, 5000)\`): at most about 110 on a db.t4g.micro and about 900 on a db.m6gd.large, a little less once RDS subtracts its own reserve. Lambda (Module 8) runs one execution environment, with its own connection, per concurrent request, and keeps environments connected for minutes after a burst. A sale spike to 500 concurrent invocations means 500 TLS logins, and the micro instance answers \`FATAL: sorry, too many clients already\` after about a hundred.

### What RDS Proxy does
{{term:Amazon RDS Proxy}} is a managed proxy inside your VPC, never public, with one target: an RDS instance, a Multi-AZ DB cluster or an Aurora cluster. Clients connect to it exactly as to the database (port 5432 for PostgreSQL). It keeps a pool of real connections and *multiplexes*: a client borrows a connection for one transaction and returns it at \`COMMIT\`.

- \`MaxConnectionsPercent\` caps the pool as a share of \`max_connections\`; \`ConnectionBorrowTimeout\` is how long a client queues for a free connection before getting an error.
- **Pinning**: session state (\`SET\` outside the proxy's initialisation query, temporary tables, advisory locks, statements over 16 KB) ties a client to one connection. Watch \`DatabaseConnectionsCurrentlySessionPinned\`.
- **Failover**: the proxy keeps idle client connections open and routes to the new primary without waiting for DNS.
- Engines: RDS for PostgreSQL, MySQL, MariaDB and SQL Server, and Aurora; not Oracle or Db2. A proxy keeps every instance busy, so Aurora Serverless v2 instances behind it never auto-pause ({{lesson:m07-l2}}).
- Price: {{price:rdsproxy.vcpu.hour}} per vCPU of the target ({{price:rdsproxy.acu.hour}} per ACU for Aurora Serverless v2), so {{cost:rdsproxy.vcpu.hour * 2 * 730}} a month in front of a 2-vCPU instance.

### Credentials without passwords in code
The proxy logs in to the database with each user's credentials from Secrets Manager (\`kl/orders/db\` for \`kl_app\`, from {{lesson:m02-l7}}); its IAM role needs \`secretsmanager:GetSecretValue\` on those secrets. With \`IAMAuth=REQUIRED\`, clients must use {{term:IAM database authentication}}: the Lambda role gets \`rds-db:connect\` on the proxy's database user, and the function signs a token with its own credentials (\`generate-db-auth-token\` in the CLI, \`RdsUtilities.generateAuthenticationToken\` in the AWS SDK for Java 2.x). The token is valid for 15 minutes and travels as the password over TLS. Removing the IAM permission removes access.`,
    { type: 'code', lang: 'json', caption: 'The Lambda role\'s permission to connect through the proxy as kl_app', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": "rds-db:connect",
    "Resource": "arn:aws:rds-db:ap-south-1:111122223333:dbuser:prx-0a1b2c3d4e5f60718/kl_app"
  }]
}`, illustrative: 'an IAM policy with an example account and proxy resource ID; AWS Emulator does not enforce IAM, so attaching it would prove nothing' },
    { type: 'diagram', kind: 'sequence', id: 'm07-l3-d1', title: 'A Lambda function reaches kl-reporting through RDS Proxy with IAM authentication', desc: 'The Lambda function signs a 15-minute token locally with its role credentials and opens a TLS connection to the RDS Proxy as kl_app, with the token as the password. The proxy asks IAM whether the role may call rds-db:connect for kl_app and gets yes. It already holds kl_app\'s database password from the Secrets Manager secret kl/orders/db. For each transaction it lends the function one pooled connection to kl-reporting and takes it back at COMMIT, so hundreds of Lambda environments share a few dozen real connections.',
      actors: ['Lambda function', 'IAM', 'RDS Proxy', 'kl-reporting'],
      steps: [
        { note: 'signs a 15-minute token with its role credentials', at: 0 },
        { from: 0, to: 2, label: 'TLS connect as kl_app, password = token' },
        { from: 2, to: 1, label: 'rds-db:connect allowed?' },
        { from: 1, to: 2, label: 'yes', style: 'dashed' },
        { note: 'already holds kl_app\'s password from Secrets Manager (kl/orders/db)', at: 2 },
        { from: 0, to: 2, label: 'BEGIN … COMMIT' },
        { from: 2, to: 3, label: 'runs on a borrowed pooled connection' }
      ] },
    `### Engine upgrades with blue/green deployments
An in-place major upgrade of a Multi-AZ instance takes primary and standby down together ({{lesson:m07-l1}}). A {{term:blue/green deployment}} copies the production (*blue*) topology into a *green* environment kept in sync by replication: logical replication for a PostgreSQL major upgrade, which needs \`rds.logical_replication = 1\` and a primary key on every table. You upgrade and test green, which is read-only by default. The *switchover* checks lag and health, makes blue read-only, applies the last changes and swaps names and endpoints, typically in under a minute, with no application change.

Limits: RDS for MariaDB, MySQL and PostgreSQL and Aurora only; not Multi-AZ DB clusters, and not instances whose master password RDS manages. Register the blue instance with RDS Proxy before creating the deployment. Afterwards the old instance is kept as \`<name>-old1\`, still billed, and the new production instance's point-in-time history starts when green was created.`
  ],
  examples: [
    {
      title: 'Put RDS Proxy in front of kl-reporting, then upgrade it to PostgreSQL 18 with blue/green',
      intro: `Against AWS Emulator, which models the proxy and blue/green control planes but pools no real connections. A hidden setup step has recreated \`kl-reporting\` as {{lesson:m07-l1}} left it (PostgreSQL 17, Multi-AZ, logical replication on), the secret \`kl/orders/db\` for \`kl_app\` and a parameter group \`kl-reporting-pg18\`. Predict the instance names after the switchover.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `SUBNETS=$(aws ec2 describe-subnets --filters Name=tag:Name,Values=kl-isolated-1a,kl-isolated-1b --query 'Subnets[].SubnetId' --output text)
DB_SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=kl-db-sg --query 'SecurityGroups[0].GroupId' --output text)
SECRET_ARN=$(aws secretsmanager describe-secret --secret-id kl/orders/db --query ARN --output text)

# 1. The proxy's role: trusted by RDS, may read the application's secret and nothing else
ROLE_ARN=$(aws iam create-role --role-name kl-rds-proxy-role --query Role.Arn --output text \\
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"rds.amazonaws.com"},"Action":"sts:AssumeRole"}]}')
aws iam put-role-policy --role-name kl-rds-proxy-role --policy-name read-kl-orders-db \\
  --policy-document "{\\"Version\\":\\"2012-10-17\\",\\"Statement\\":[{\\"Effect\\":\\"Allow\\",\\"Action\\":\\"secretsmanager:GetSecretValue\\",\\"Resource\\":\\"$SECRET_ARN\\"}]}"

# 2. The proxy: isolated subnets, TLS required, clients must authenticate with IAM
aws rds create-db-proxy --db-proxy-name kl-reporting-proxy --engine-family POSTGRESQL \\
  --auth "AuthScheme=SECRETS,SecretArn=$SECRET_ARN,IAMAuth=REQUIRED" --role-arn "$ROLE_ARN" \\
  --vpc-subnet-ids $SUBNETS --vpc-security-group-ids "$DB_SG" --require-tls \\
  --tags Key=project,Value=kiranaloop Key=lab,Value=m07 Key=owner,Value=purvam Key=expires,Value=2027-01-31 \\
  --query 'DBProxy.[DBProxyName,Status,RequireTLS]' --output text

# 3. One target, and a pool capped at 60% of max_connections
aws rds register-db-proxy-targets --db-proxy-name kl-reporting-proxy --db-instance-identifiers kl-reporting \\
  --query 'DBProxyTargets[].[RdsResourceId,Role]' --output text
aws rds modify-db-proxy-target-group --db-proxy-name kl-reporting-proxy --target-group-name default \\
  --connection-pool-config MaxConnectionsPercent=60,MaxIdleConnectionsPercent=20,ConnectionBorrowTimeout=30 \\
  --query 'DBProxyTargetGroup.ConnectionPoolConfig' --output yaml

# 4. What a Lambda function does instead of storing a password: sign a token (locally, no AWS call)
PROXY_HOST=$(aws rds describe-db-proxies --db-proxy-name kl-reporting-proxy --query 'DBProxies[0].Endpoint' --output text)
aws rds generate-db-auth-token --hostname "\${PROXY_HOST%%:*}" --port 5432 --username kl_app \\
  | tr '?&' '\\n\\n' | grep -E '^(Action|DBUser|X-Amz-Expires)='

# 5. Blue/green: a synchronised green copy on PostgreSQL 18
BLUE_ARN=$(aws rds describe-db-instances --db-instance-identifier kl-reporting --query 'DBInstances[0].DBInstanceArn' --output text)
BGD=$(aws rds create-blue-green-deployment --blue-green-deployment-name kl-reporting-pg18 --source "$BLUE_ARN" \\
  --target-engine-version 18 --target-db-parameter-group-name kl-reporting-pg18 \\
  --query 'BlueGreenDeployment.BlueGreenDeploymentIdentifier' --output text)
until [ "$(aws rds describe-blue-green-deployments --blue-green-deployment-identifier "$BGD" --query 'BlueGreenDeployments[0].Status' --output text)" = AVAILABLE ]; do sleep 5; done
aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,EngineVersion,MultiAZ]' --output text

# 6. After testing green: switch over, then check names and the proxy target
aws rds switchover-blue-green-deployment --blue-green-deployment-identifier "$BGD" --switchover-timeout 300 \\
  --query 'BlueGreenDeployment.Status' --output text
until [ "$(aws rds describe-blue-green-deployments --blue-green-deployment-identifier "$BGD" --query 'BlueGreenDeployments[0].Status' --output text)" = SWITCHOVER_COMPLETED ]; do sleep 5; done
aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,EngineVersion]' --output text
aws rds describe-db-proxy-targets --db-proxy-name kl-reporting-proxy --query 'Targets[].[RdsResourceId,Role]' --output text`, run: { id: 'm07-l3-proxy-bg', env: 'emulator', transcript: true, timeout: 300,
          normalize: [['kl-reporting-green-[a-z0-9]+', 'kl-reporting-green-<id>']],
          setup: `VPC=$(aws ec2 create-vpc --cidr-block 10.20.0.0/16 --query Vpc.VpcId --output text)
S1=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.20.0/24 --availability-zone ap-south-1a --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1a}]' --query Subnet.SubnetId --output text)
S2=$(aws ec2 create-subnet --vpc-id "$VPC" --cidr-block 10.20.21.0/24 --availability-zone ap-south-1b --tag-specifications 'ResourceType=subnet,Tags=[{Key=Name,Value=kl-isolated-1b}]' --query Subnet.SubnetId --output text)
DB_SG=$(aws ec2 create-security-group --group-name kl-db-sg --description "KiranaLoop data tier" --vpc-id "$VPC" --query GroupId --output text)
aws rds create-db-subnet-group --db-subnet-group-name kl-db-subnets --db-subnet-group-description "KiranaLoop isolated data subnets" --subnet-ids "$S1" "$S2" > /dev/null
for v in 17 18; do
  aws rds create-db-parameter-group --db-parameter-group-name kl-reporting-pg$v --db-parameter-group-family postgres$v --description "kl-reporting, PostgreSQL $v" > /dev/null
  aws rds modify-db-parameter-group --db-parameter-group-name kl-reporting-pg$v --parameters "ParameterName=rds.logical_replication,ParameterValue=1,ApplyMethod=pending-reboot" > /dev/null
done
PW=$(aws secretsmanager get-random-password --password-length 32 --exclude-punctuation --query RandomPassword --output text)
aws secretsmanager create-secret --name kl/reporting/admin --secret-string "$(jq -nc --arg p "$PW" '{username: "kl_admin", password: $p}')" > /dev/null
APP_PW=$(aws secretsmanager get-random-password --password-length 32 --exclude-punctuation --query RandomPassword --output text)
aws secretsmanager create-secret --name kl/orders/db --secret-string "$(jq -nc --arg p "$APP_PW" '{username: "kl_app", password: $p, port: 5432}')" > /dev/null
aws rds create-db-instance --db-instance-identifier kl-reporting --engine postgres --engine-version 17 --db-instance-class db.t4g.micro --storage-type gp3 --allocated-storage 20 --storage-encrypted --db-subnet-group-name kl-db-subnets --vpc-security-group-ids "$DB_SG" --no-publicly-accessible --db-parameter-group-name kl-reporting-pg17 --master-username kl_admin --master-user-password "$PW" --backup-retention-period 7 --multi-az --engine-lifecycle-support open-source-rds-extended-support-disabled > /dev/null
aws rds wait db-instance-available --db-instance-identifier kl-reporting` } }
      ],
      after: `What to notice:

- **The proxy's role reads exactly one secret**, so the application never sees \`kl_app\`'s password; with \`IAMAuth=REQUIRED\` it proves its identity with IAM instead.
- **The pool is a share of \`max_connections\`**: at 60% the proxy never takes more than about 60 of a micro instance's roughly 100 connections, leaving room for administrators and replication. A client that waits 30 seconds for a free connection gets an error rather than hanging.
- **The token is a signed request**: \`Action=connect\`, the user and \`X-Amz-Expires=900\` (15 minutes) are part of it; the credential and signature were filtered out. The emulator's endpoint ends in a port, which \`\${PROXY_HOST%%:*}\` strips; AWS returns a plain DNS name.
- **Green ran PostgreSQL 18** under the name \`kl-reporting-green-…\`. After the switchover \`kl-reporting\` runs 18 and keeps its endpoint and proxy registration, and the old instance is \`kl-reporting-old1\`. Delete that one yourself when you no longer need a way back.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-place-order\` runs on Lambda and connects to \`kl-reporting\` (db.t4g.micro) directly, opening its connection outside the handler and reusing it. During a sale, concurrency jumps from 20 to 400 in two minutes. What most likely happens?`, options: [
      { text: 'New execution environments fail with "too many clients" once about a hundred connections are open, while warm ones keep working.', correct: true, why: 'Reuse saves handshakes inside one environment, but 400 environments still need 400 connections.' },
      { text: 'Nothing, because reusing the connection means the function needs only one in total.', correct: false, why: 'Reuse works within one execution environment; Lambda runs one environment per concurrent request.' },
      { text: 'RDS raises max_connections automatically to absorb the burst.', correct: false, why: 'max_connections comes from the parameter group and instance memory; RDS does not change it under load.' },
      { text: 'Lambda queues the extra invocations until connections free up.', correct: false, why: 'Lambda knows nothing about the database; queueing for connections is what RDS Proxy adds.' }
    ] },
    { type: 'command', prompt: `Write the AWS CLI command that creates an IAM authentication token for database user \`kl_app\` on port 5432 of the proxy endpoint \`kl-reporting-proxy.proxy-c0abc123def4.ap-south-1.rds.amazonaws.com\`.`, accept: ['re:^aws rds generate-db-auth-token( --(hostname|host) kl-reporting-proxy\\.proxy-c0abc123def4\\.ap-south-1\\.rds\\.amazonaws\\.com| --port 5432| --username kl_app| --region ap-south-1){3,4}$'], model: 'aws rds generate-db-auth-token --hostname kl-reporting-proxy.proxy-c0abc123def4.ap-south-1.rds.amazonaws.com --port 5432 --username kl_app', explain: `The CLI signs the token locally with your current credentials and prints it; it is valid for 15 minutes and is sent as the password over TLS. The caller needs \`rds-db:connect\` on that database user.` }
  ],
  mistakes: [
    { mistake: `Fixing "too many clients" by raising \`max_connections\`.`, fix: `Each PostgreSQL connection costs memory, so you trade connection errors for memory pressure. Put RDS Proxy in front of Lambda callers, cap its pool, and set reserved concurrency on the function as a second brake.` },
    { mistake: `Adding RDS Proxy and seeing no gain, because every session runs \`SET search_path\` or creates a temporary table.`, fix: `That state pins each client to one connection. Move session settings into the proxy's initialisation query or the user's defaults (\`ALTER ROLE kl_app SET …\`) and avoid temporary tables.` },
    { mistake: `Deleting \`kl-reporting-old1\` as soon as a switchover succeeds.`, fix: `It holds the only point-in-time history from before the switchover and is the fastest way back. Keep it for your recovery window, then delete it on a planned date.` }
  ],
  production: `KiranaLoop puts RDS Proxy in front of the reporting database for every Lambda caller; the long-running reporting service on ECS pools its own connections. Functions connect with IAM tokens, open their connection outside the handler, and use reserved concurrency as a ceiling. \`DatabaseConnections\`, \`DatabaseConnectionsCurrentlySessionPinned\` and borrow timeouts are on the dashboard. Upgrades follow one routine: read the release calendar, rehearse on a snapshot restore, create the blue/green deployment a week ahead, test green, switch over in the Monday 03:00 IST window and keep \`-old1\` for 7 days. The proxy's {{cost:rdsproxy.vcpu.hour * 2 * 730}} a month is cheap insurance next to an outage during a sale.`,
  deeper: `### Proxy endpoints and failover
Every proxy endpoint is an interface VPC endpoint; extra endpoints (read-only ones for Aurora and Multi-AZ DB clusters, or endpoints in another VPC of the account) are billed like PrivateLink. During a failover the proxy queues requests while there is no writer; statements in flight are cancelled and must be retried, but idle connections stay open and nobody waits for DNS. For Java services without a proxy, the AWS Advanced JDBC Wrapper's failover plugin plays a similar role.

### The cost of IAM authentication
Tokens are cheap to sign, but IAM authentication directly to the database needs 300 to 1,000 MiB of extra memory on the instance, and those logins are not recorded in CloudTrail. In RDS for PostgreSQL a user granted \`rds_iam\` can no longer log in with a password, so create a separate user for IAM rather than converting one that clients still use.`,
  interview: {
    answer: `Lambda runs one execution environment per concurrent request, so a burst can open hundreds of connections and exhaust max_connections. I put RDS Proxy in front: it keeps a pool capped at a share of max_connections, lends a connection per transaction, queues clients when the pool is busy and keeps connections open during failover, and I watch for pinning. The proxy reads the database user's password from Secrets Manager, and functions authenticate with 15-minute IAM tokens, so no password lives in code. For engine upgrades I use a blue/green deployment: a synchronised green copy on the new version, tested, then a switchover of about a minute, keeping the old instance as the way back.`,
    followups: [
      { q: 'When is RDS Proxy not worth it?', a: 'For a few long-lived servers that already pool well, such as an ECS service with HikariCP and steady traffic; the proxy adds cost and a little latency. It pays off with Lambda, many short-lived clients, faster failover or IAM authentication in one place.' },
      { q: 'What does a switchover guarantee?', a: 'No data loss and usually under a minute of downtime, because guardrails check health and lag and blue is read-only before names swap. It does not test your application, carry point-in-time history to the new instance or delete the old one.' }
    ]
  },
  recall: {
    line: 'RDS Proxy: pool capped by MaxConnectionsPercent, a connection per transaction, borrow timeout, pinning from session state, faster failover; not for Oracle or Db2; priced per vCPU-hour of the target. Secrets Manager behind the proxy, 15-minute IAM tokens in front. Blue/green: synced green copy, switchover in about a minute, old instance kept as -old1.',
    cards: [
      { front: 'Why does Lambda exhaust database connections, and how does RDS Proxy help?', back: 'Each concurrent execution environment holds its own connection and stays connected after a burst. RDS Proxy shares a capped pool: a client borrows a connection per transaction and queues (up to the borrow timeout) when none is free.' },
      { front: 'What does a blue/green switchover do, and what remains afterwards?', back: 'It checks health and lag, makes blue read-only, applies the last changes and swaps names and endpoints, usually in under a minute. The old instance stays as name-old1 with its own backups; the new one\'s point-in-time history starts at green creation.' }
    ]
  },
  quick: [
    { id: 'm07-l3-q1', type: 'single', stem: 'A Lambda API on RDS for PostgreSQL fails with "too many clients" during bursts, and the security team wants no database passwords in function configuration. What should you do?', options: [
      { text: 'Put RDS Proxy in front, keep the credentials in Secrets Manager and require IAM authentication from the functions.', correct: true, why: 'The proxy pools and caps connections and reads the password itself; the functions use short-lived IAM tokens.' },
      { text: 'Double max_connections and store the password in an encrypted environment variable.', correct: false, why: 'More connections cost memory and do not stop bursts, and the variable still holds a password.' },
      { text: 'Move to a larger instance class with Multi-AZ.', correct: false, why: 'That raises the limit and adds a standby but solves neither the storm nor the password problem.' },
      { text: 'Enable IAM database authentication on the instance and keep connecting directly.', correct: false, why: 'It removes the password but not the connection storm, and adds token logins to the database\'s load.' }
    ] },
    { id: 'm07-l3-q2', type: 'multi', stem: 'Which two statements about RDS blue/green deployments are true? (Choose two.)', options: [
      { text: 'Green is kept in sync with blue by replication until you switch over.', correct: true, why: 'Logical replication for PostgreSQL major upgrades, physical replication otherwise.' },
      { text: 'After switchover the old production instance is renamed with -old1 and not deleted.', correct: true, why: 'It stays, and is billed, as your fallback until you delete it.' },
      { text: 'They work with Multi-AZ DB clusters.', correct: false, why: 'Multi-AZ DB cluster deployments are not supported; Multi-AZ DB instances are.' },
      { text: 'The switchover moves the point-in-time restore history to the new instance.', correct: false, why: 'The new production instance\'s history starts when green was created.' }
    ] },
    { id: 'm07-l3-q3', type: 'short', stem: 'For how many minutes is an RDS IAM authentication token valid?', accept: ['15', '15 minutes', 'fifteen', 're:^15\\s*min(utes?)?$'], explain: 'Tokens are SigV4-signed and valid for 15 minutes; an established session can outlive its token.' }
  ],
  refs: [
    { title: 'Amazon RDS Proxy (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html' },
    { title: 'IAM database authentication for MariaDB, MySQL, and PostgreSQL (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.IAMDBAuth.html' },
    { title: 'Overview of Amazon RDS Blue/Green Deployments (Amazon RDS User Guide)', url: 'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html' }
  ]
}]);
