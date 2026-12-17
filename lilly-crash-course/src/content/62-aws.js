/* AWS practical scenarios. All situations are practice scenarios written for this course, not real client incidents. */
COURSE.awsScenarios.push(
{
  id: 'aws-01', title: 'Design the shipment file pipeline', difficulty: 'Medium', minutes: 15, p: 'P0', tags: ['aws-pipeline'],
  situation: `<p>Three warehouses upload a CSV of shipments once a day. The data must be validated, loaded into a relational database for reporting, and bad rows must be returned to the data owners. Files are under 20 MB.</p>`,
  given: TABLE(['Requirement', 'Value'], [['Arrival', 'Any time between 18:00 and 23:00 IST'], ['Volume', '3 files/day, up to ~100k rows each'], ['Consumers', 'Analysts using SQL'], ['Constraint', 'No duplicates even if a file is re-sent']]),
  task: `<p>Propose the AWS services and the flow. Mention permissions, failure handling and monitoring.</p>`,
  expected: `<p>A component list with the order of events, one sentence per component on why it is there, and how duplicates and failures are handled.</p>`,
  hints: ['Where do files land, and what can notify your code when they arrive?', 'Which compute suits a short job per file? Check its time limit against file size.', 'How do you stop a re-sent file creating duplicate rows?'],
  approach: `<p>Event-driven and serverless fits small, spiky daily files: S3 for landing, an S3 event to Lambda for processing, RDS for SQL reporting. Make the load idempotent and transactional, and capture failures.</p>`,
  model: `<p><b>Flow:</b> Warehouses upload to <code>s3://helix-landing/incoming/&lt;site&gt;/&lt;date&gt;/</code> (private, encrypted, versioned). An ObjectCreated event on <code>incoming/</code> invokes a Python Lambda. The function reads the file, validates rows, loads valid rows into RDS PostgreSQL in one transaction with <code>INSERT … ON CONFLICT (shipment_id) DO NOTHING</code>, writes rejects to <code>rejected/</code>, and moves the original to <code>processed/</code>. <b>Permissions:</b> a least-privilege execution role (GetObject on incoming/*, PutObject on rejected/* and processed/*, GetSecretValue on the DB secret, log writing); warehouses get PutObject only on their own prefix. <b>Failures:</b> system errors raise so Lambda retries (2 retries by default for async), then a dead-letter queue; bad rows are handled data, not errors. <b>Monitoring:</b> structured logs, alarms on errors and DLQ messages, and a check that each site’s file arrived by 23:30. <b>Duplicates:</b> the primary key plus a processed-files table keyed on bucket/key/ETag.</p>`,
  dryrun: OL(['Upload → S3 stores the object.', 'S3 publishes the event (at least once).', 'Lambda assumes its role and reads the file.', 'Validation splits rows into valid/rejected.', 'One DB transaction inserts valid rows idempotently.', 'Rejects to S3, summary to CloudWatch.', 'Analysts query RDS.']),
  edge: ['A file that takes longer than 15 minutes (switch to ECS/Fargate, AWS Batch or Glue).', 'Partner uploads a partial file (use a final rename or a manifest file as the trigger).', 'Two versions of the same file in one day.'],
  wrong: ['A cron job on an always-on EC2 server polling S3 every minute.', 'No idempotency.', 'Writing output into incoming/ (trigger loop).', 'Database open to the internet.'],
  followups: ['How would you reprocess yesterday’s files after a bug fix?', 'What changes at 10 GB per file?', 'Where would Glue or Athena fit?'],
  rubric: ['S3 landing bucket/prefix with private access', 'S3 event triggers Lambda (or an equivalent event-driven choice)', 'Validation with rejected rows stored separately', 'Database load in one transaction', 'Idempotency for re-sent files / duplicate events', 'Least-privilege IAM role, no keys in code, secret for DB credentials', 'Retries plus dead-letter queue / alerting', 'Mentioned the 15-minute Lambda limit or file-size check']
},
{
  id: 'aws-02', title: 'The same file was loaded twice', difficulty: 'Medium', minutes: 10, p: 'P0', tags: ['aws-lambda', 'aws-pipeline'],
  situation: `<p>An analyst reports that yesterday’s Pune shipments are counted twice in the dashboard. CloudWatch shows two Lambda invocations for the same object key, 40 seconds apart, both successful.</p>`,
  given: TXT`
    2026-12-18T19:02:11Z START RequestId: 7c1e... key=incoming/pune/2026-12-18/shipments.csv
    2026-12-18T19:02:13Z {"event":"load_run","inserted":412,"rejected":9}
    2026-12-18T19:02:51Z START RequestId: 0b9a... key=incoming/pune/2026-12-18/shipments.csv
    2026-12-18T19:02:53Z {"event":"load_run","inserted":412,"rejected":9}`,
  task: `<p>Explain the likely cause, fix the data, and change the design so it cannot happen again.</p>`,
  expected: `<p>Cause, a clean-up approach, and an idempotency design.</p>`,
  hints: ['Two invocations, one object. What does the AWS documentation say about S3 event delivery and Lambda async invocations?', 'Why did the second run insert rows at all?', 'Which database feature makes a second insert of the same shipment do nothing?'],
  approach: `<p>At-least-once delivery means duplicates are normal, so the processing must be idempotent. The bug is the missing unique key, not S3.</p>`,
  model: `<p><b>Cause:</b> S3 event notifications are delivered at least once, and Lambda’s async queue can deliver the same event more than once, so two invocations for one object is expected behaviour. The table had no unique constraint on shipment_id, so the second run inserted the same 412 rows again. (A partner re-uploading the same file would produce the same symptom; the logs or S3 versions/ETags would show which.) <b>Fix the data:</b> in a transaction, delete the duplicates keeping the lowest surrogate id per shipment_id (ROW_NUMBER &gt; 1), verify counts, commit. <b>Prevent:</b> add a PRIMARY KEY/UNIQUE constraint on shipment_id and load with <code>INSERT … ON CONFLICT DO NOTHING</code> (or upsert); optionally record processed objects in a table keyed on bucket + key + ETag/version and skip if present; keep the whole file in one transaction.</p>`,
  dryrun: OL(['Event delivered twice → two invocations.', 'Without a key constraint both inserts succeed.', 'With the constraint, the second run inserts 0 and logs already_loaded = 412.']),
  edge: ['A corrected file re-sent with the same name but different content (different ETag → should it replace? Ask the business).', 'Two different shipments wrongly sharing an ID.'],
  wrong: ['“Turn off retries” (does not stop duplicate delivery).', 'Using an in-memory set in the Lambda to remember processed files (not shared between execution environments).', 'Deleting duplicates without a transaction or a preview.'],
  followups: ['How do you make sure the clean-up itself is safe?', 'What is idempotency in one sentence?', 'Would DynamoDB be an alternative for the processed-files record?'],
  rubric: ['Recognised at-least-once delivery / duplicate events as normal', 'Identified missing unique constraint as the real bug', 'Safe clean-up (preview, keep one copy, transaction)', 'Primary key or unique constraint on shipment_id', 'Idempotent insert (ON CONFLICT / upsert) or processed-files table', 'Did not rely on in-memory state or on turning off retries']
},
{
  id: 'aws-03', title: 'AccessDenied when the Lambda reads S3', difficulty: 'Easy', minutes: 10, p: 'P0', tags: ['aws-iam'],
  situation: `<p>After a new site prefix was added, the function fails for files from that site only.</p>`,
  given: TXT`
    [ERROR] ClientError: An error occurred (AccessDenied) when calling the GetObject operation:
    User: arn:aws:sts::111122223333:assumed-role/helix-loader-role/helix-loader
    is not authorized to perform: s3:GetObject on resource:
    "arn:aws:s3:::helix-landing/incoming-hyd/2026-12-18/shipments.csv"`,
  task: `<p>Read the error, find the cause, and describe the minimal fix and how you would verify it.</p>`,
  expected: `<p>The specific missing permission, the scoped fix, verification steps.</p>`,
  hints: ['Which identity, which action, which resource?', 'Compare the resource path with the prefix the role allows (incoming/*).', 'Is there a reason to suspect the bucket policy or KMS as well?'],
  approach: `<p>Read the error fields literally: the role <code>helix-loader-role</code> lacks <code>s3:GetObject</code> on <code>incoming-hyd/…</code>. The new site was given a prefix outside the allowed pattern.</p>`,
  model: `<p><b>Cause:</b> the role policy allows <code>s3:GetObject</code> on <code>helix-landing/incoming/*</code>, but the new site writes to <code>incoming-hyd/</code>, which does not match. Probably the S3 trigger was also added for that prefix, which is why the function runs at all. <b>Fix (preferred):</b> move the site to the agreed layout <code>incoming/hyd/…</code> so existing permissions and triggers apply. <b>Alternative:</b> add <code>arn:aws:s3:::helix-landing/incoming-hyd/*</code> to the GetObject statement. Do not attach broad policies. <b>Also check:</b> no explicit Deny in the bucket policy; if the bucket uses SSE-KMS, the role needs <code>kms:Decrypt</code> on the key (that error would mention KMS). <b>Verify:</b> invoke with a test event for that key, or use the IAM policy simulator; then replay failed events from the DLQ.</p>`,
  dryrun: OL(['Identity: assumed-role/helix-loader-role.', 'Action: s3:GetObject.', 'Resource: incoming-hyd/...', 'Policy match? incoming/* does not match incoming-hyd/... → implicit deny.']),
  edge: ['KMS-encrypted objects need kms:Decrypt too.', 'Explicit Deny in the bucket policy overrides any Allow.', 'Cross-account bucket: both the role policy and the bucket policy must allow.'],
  wrong: ['Attaching AmazonS3FullAccess or AdministratorAccess.', 'Making the bucket public.', 'Creating an IAM user with access keys for the function.'],
  followups: ['What is the difference between an implicit and an explicit deny?', 'How does CloudTrail help here?', 'How would you prevent this next time? (naming convention, infrastructure as code, a test per prefix)'],
  rubric: ['Read identity, action and resource from the error', 'Explained that the prefix does not match the allowed resource', 'Proposed a minimal, scoped fix (or fixing the prefix layout)', 'Rejected broad/admin permissions', 'Mentioned bucket policy Deny or KMS as other possible causes', 'Described how to verify and replay failed events']
},
{
  id: 'aws-04', title: 'Lambda times out on large files', difficulty: 'Medium', minutes: 10, p: 'P1', tags: ['aws-lambda', 'aws-ec2'],
  situation: `<p>Month-end files are 15× larger than normal. The function hits its timeout on those files and the retries time out too.</p>`,
  given: TXT`
    REPORT RequestId: 41d2...  Duration: 900000.00 ms  Billed Duration: 900000 ms
    Memory Size: 512 MB  Max Memory Used: 498 MB
    Status: timeout`,
  task: `<p>Explain what the log tells you and give options, short-term and long-term.</p>`,
  expected: `<p>Diagnosis from the numbers and a ranked list of options with trade-offs.</p>`,
  hints: ['900000 ms is how many minutes? Is there room to increase it?', 'Memory used is close to the limit. What does memory also control in Lambda?', 'If a single file cannot finish in 15 minutes, what other compute or design could you use?'],
  approach: `<p>The run hit 15 minutes, the Lambda maximum, and memory was nearly full. Increase memory (more CPU) and optimise first; if it still does not fit, split the work or move to a service without the 15-minute limit.</p>`,
  model: `<p><b>Diagnosis:</b> 900,000 ms = 15 minutes, the maximum Lambda timeout, so raising the timeout is not an option. Memory use (498 of 512 MB) suggests the code loads the whole file or keeps all rows in memory, and low memory also means little CPU. <b>Short term:</b> raise memory (CPU scales with it), stream the CSV row by row, and insert in batches with <code>executemany</code> inside one transaction or per-chunk transactions with idempotent inserts. <b>Medium term:</b> split large files into chunks (by line count) and process chunks in parallel, each idempotent. <b>Long term:</b> run large files on ECS/Fargate or AWS Batch (no 15-minute limit), triggered by the same event, or use AWS Glue for Spark-scale data. Add an alarm on Duration near the timeout so this is seen before month-end.</p>`,
  dryrun: OL(['Read duration = 15 min → hard limit reached.', 'Read memory → nearly full → streaming and more memory.', 'Measure after changes.', 'If still > ~10 min at peak, move compute.']),
  edge: ['Retries of a timed-out run start from the beginning: inserts must be idempotent.', 'Per-chunk commits change atomicity: track progress in load_runs.'],
  wrong: ['“Set the timeout to 60 minutes” (not possible).', 'Retrying forever.', 'Loading the whole file into a pandas DataFrame in 512 MB.'],
  followups: ['How does Lambda memory relate to CPU?', 'What are the trade-offs of Fargate versus EC2 for this job?', 'How do you keep the load atomic if you split it?'],
  rubric: ['Recognised 15 minutes as the hard Lambda maximum', 'Noticed memory pressure and the memory–CPU link', 'Streaming / batching as a code fix', 'Splitting files or chunked parallel processing', 'Alternative compute without the limit (ECS/Fargate, Batch, Glue, EC2)', 'Kept idempotency in mind for retries', 'Monitoring: alarm on duration']
},
{
  id: 'aws-05', title: 'A developer wants to put access keys in the code', difficulty: 'Easy', minutes: 8, p: 'P0', tags: ['aws-iam'],
  situation: `<p>A teammate’s script runs on an EC2 instance and calls S3. They propose hard-coding an IAM user’s access key and secret “just for now”. The repository is shared with 30 people.</p>`,
  task: `<p>Respond as you would in a team chat: explain the risk and the right approach, including for the database password.</p>`,
  expected: `<p>Risk, alternative for AWS access, alternative for the DB password, and what to do if keys were already committed.</p>`,
  hints: ['What happens to secrets committed to Git history?', 'How do workloads on EC2 or Lambda get AWS credentials without keys?', 'Where should a database password live?'],
  approach: `<p>Long-term keys in code are the most common cloud breach path. Workloads should use roles with temporary credentials; other secrets go to a secrets store.</p>`,
  model: `<p>“Please don’t. Keys in code end up in Git history, logs and laptops, and anyone with repo access can use them until they are rotated. AWS’s IAM best practice is for workloads to use roles with temporary credentials: attach an IAM role to the EC2 instance (instance profile) with only the S3 actions and prefixes needed; boto3 picks up the credentials automatically, no code change beyond removing the keys. For the database password, store it in AWS Secrets Manager (or SSM Parameter Store SecureString) and read it at start-up; the role gets permission to read just that secret. If a key was already committed: deactivate and delete it immediately, check CloudTrail for its use, and remove it from history; deleting the file alone is not enough.”</p>`,
  dryrun: OL(['Remove keys.', 'Create role with least privilege; attach to instance.', 'SDK uses the instance metadata credentials automatically.', 'Secrets Manager for the DB password.', 'Rotate/delete any leaked key; review CloudTrail.']),
  edge: ['Code running outside AWS (CI, on-prem): use federation, IAM Roles Anywhere or OIDC rather than static keys where possible.', 'Local development: use SSO/Identity Center profiles.'],
  wrong: ['Encoding the key in base64.', 'Putting keys in an environment variable inside the repo’s config file.', 'Using the root account’s keys.'],
  followups: ['How do you rotate a database password stored in Secrets Manager?', 'What does an instance profile do?', 'How do you detect leaked keys?'],
  rubric: ['Explained the leak risk (Git history, broad exposure)', 'IAM role / instance profile with temporary credentials', 'Least privilege for that role', 'Secrets Manager or Parameter Store for the DB password', 'What to do if a key was already committed (deactivate, rotate, check CloudTrail)']
},
{
  id: 'aws-06', title: 'The application went down when one AZ failed', difficulty: 'Medium', minutes: 10, p: 'P0', tags: ['aws-scaling', 'aws-regions'],
  situation: `<p>An internal reporting app runs on one EC2 instance with a MySQL database installed on the same instance, both in <code>ap-south-1a</code>. During an AZ issue, the app was unavailable for 3 hours.</p>`,
  task: `<p>Explain why, and redesign for high availability within the Region. Keep it proportionate for an internal tool.</p>`,
  expected: `<p>The single points of failure and a multi-AZ design with trade-offs.</p>`,
  hints: ['List every component that exists only once.', 'How do you run the web tier in two AZs and send traffic only to healthy servers?', 'What does RDS Multi-AZ give you that MySQL on the same EC2 instance does not?'],
  approach: `<p>Everything was in one AZ on one machine. Separate the database into a managed Multi-AZ service, run the app in two AZs behind a load balancer, and make the app stateless.</p>`,
  model: `<p><b>Why:</b> one instance in one AZ is a single point of failure, and the database shared that fate. <b>Redesign:</b> (1) Move the database to RDS MySQL with Multi-AZ: a synchronous standby in another AZ and automatic failover to the same endpoint. (2) Run the app in an Auto Scaling group across two AZs (minimum 2 instances) behind an Application Load Balancer with health checks. (3) Keep sessions and files out of instance memory/disk (database, S3). (4) Back-ups with point-in-time recovery for data mistakes. <b>Proportionality:</b> for an internal tool with relaxed uptime needs, a cheaper middle step is RDS Multi-AZ plus one app instance in an Auto Scaling group of size 1 that relaunches in another AZ, accepting a few minutes of downtime. Choose based on the agreed availability target.</p>`,
  dryrun: OL(['AZ a fails.', 'ALB health checks fail for AZ a instances → traffic to AZ b.', 'RDS fails over to the standby in AZ b.', 'Users see a short interruption, not 3 hours.']),
  edge: ['Region-wide outage: needs cross-Region backups/replication and a runbook.', 'Multi-AZ does not protect against a bad DELETE.'],
  wrong: ['Bigger instance (vertical scaling does not remove the single point of failure).', 'Daily snapshots only (recovery, not availability).', 'Multi-Region active-active for an internal tool.'],
  followups: ['What does the 99.9% target allow per month?', 'What is the difference between RDS Multi-AZ and a read replica?', 'How do you test failover?'],
  rubric: ['Identified single instance and single AZ as single points of failure', 'Separated DB to RDS (or equivalent) with Multi-AZ', 'App across ≥ 2 AZs behind a load balancer with health checks', 'Auto Scaling / automatic replacement', 'Stateless app (sessions/files elsewhere)', 'Proportionate design or trade-off discussion', 'Backups for data errors are separate from HA']
},
{
  id: 'aws-07', title: 'The AWS bill doubled', difficulty: 'Medium', minutes: 10, p: 'P1', tags: ['aws-cost'],
  situation: `<p>The project account cost ₹1.2 lakh last month and ₹2.5 lakh this month. Nobody launched anything “big”.</p>`,
  given: TABLE(['Service (Cost Explorer)', 'Last month', 'This month'], [['EC2-Instances', '₹38,000', '₹41,000'], ['EC2-Other (NAT Gateway)', '₹9,000', '₹71,000'], ['RDS', '₹42,000', '₹43,000'], ['CloudWatch', '₹3,000', '₹18,000'], ['S3', '₹6,000', '₹7,500'], ['Lambda', '₹1,000', '₹48,000']]),
  task: `<p>Interpret the table and describe what you would check and change.</p>`,
  expected: `<p>The likely causes of each jump and concrete fixes plus preventive controls.</p>`,
  hints: ['Which three lines changed the most? Could they be linked?', 'What could make Lambda invocations, logs and NAT data all rise together?', 'Which VPC feature avoids sending S3 traffic through a NAT gateway?'],
  approach: `<p>Three related jumps: Lambda, CloudWatch and NAT. A runaway invocation pattern (for example a trigger loop) in a VPC-attached function that reads/writes S3 through NAT would raise all three.</p>`,
  model: `<p><b>Reading:</b> EC2, RDS and S3 are flat; Lambda (48×), CloudWatch (6×) and NAT Gateway (8×) jumped together. <b>Hypothesis:</b> a function is being invoked far more than expected, e.g. it writes output into its own trigger prefix (an S3 → Lambda loop) or retries continuously; each run writes logs (CloudWatch) and, because it runs in a private subnet, its S3 traffic goes through the NAT gateway (per-GB processing charges). <b>Checks:</b> Lambda Invocations metric by function and day; S3 event configuration and the keys being written; CloudWatch log volume by log group; NAT bytes processed; recent deployments. <b>Fixes:</b> stop the loop (separate prefixes, fix the trigger), add an S3 gateway VPC endpoint so S3 traffic skips NAT, set log retention and reduce log verbosity. <b>Prevention:</b> AWS Budgets alert at 80%, cost anomaly detection, cost-allocation tags, and an alarm on unusual invocation counts.</p>`,
  dryrun: OL(['Group costs by service and compare.', 'Correlate the jumping services.', 'Confirm with metrics (invocations, NAT bytes, log bytes).', 'Fix the cause, then add guardrails.']),
  edge: ['Data transfer to the internet can also appear under EC2-Other.', 'A forgotten load test or a development instance left running are other common causes.'],
  wrong: ['Deleting resources before understanding what uses them.', 'Only buying Savings Plans (does not fix a loop).', 'Looking at the biggest absolute line (RDS) instead of the biggest change.'],
  followups: ['What is the difference between a gateway endpoint and a NAT gateway?', 'How do tags help with cost?', 'How would you detect a trigger loop early?'],
  rubric: ['Focused on what changed, not the largest line', 'Linked Lambda + CloudWatch + NAT increases', 'Suggested a trigger loop / runaway invocations as a cause', 'Proposed S3 gateway endpoint to avoid NAT charges', 'Log retention / verbosity', 'Budgets, anomaly detection or tagging as prevention']
},
{
  id: 'aws-08', title: 'Lambda in a VPC: RDS works, S3 times out', difficulty: 'Medium', minutes: 12, p: 'P1', tags: ['aws-vpc'],
  situation: `<p>To reach RDS, the function was attached to the VPC’s private subnets. Now database inserts work, but every S3 call hangs until the function times out.</p>`,
  given: TXT`
    botocore.exceptions.ConnectTimeoutError: Connect timeout on endpoint URL:
    "https://helix-landing.s3.ap-south-1.amazonaws.com/incoming/pune/2026-12-18/shipments.csv"`,
  task: `<p>Explain the cause and two fixes. Which would you choose?</p>`,
  expected: `<p>Network explanation and fixes with cost/security trade-offs.</p>`,
  hints: ['A connect timeout is a network problem, not a permission problem (that would be AccessDenied).', 'Where can a private subnet send traffic? Look for a route to the internet or to S3.', 'There is a VPC feature specifically for reaching S3 privately.'],
  approach: `<p>Once in a private subnet, the function has no route to S3’s public endpoint. Add a route: an S3 gateway endpoint (cheapest, private) or a NAT gateway.</p>`,
  model: `<p><b>Cause:</b> a VPC-attached Lambda uses network interfaces in the private subnets. Those subnets have no internet gateway route and no NAT, so calls to the public S3 endpoint cannot connect. RDS works because it is inside the VPC. <b>Fix 1 (preferred):</b> create a gateway VPC endpoint for S3 and associate it with the private subnets’ route tables; traffic stays on the AWS network and gateway endpoints for S3 have no hourly charge. You can add an endpoint policy restricting it to the project bucket. <b>Fix 2:</b> a NAT gateway in a public subnet with a default route from the private subnets; it also enables other internet calls but adds hourly and per-GB costs. For Secrets Manager, an interface endpoint (or NAT) is needed too. Also check the function’s security group allows outbound HTTPS.</p>`,
  dryrun: OL(['Error type: ConnectTimeout → routing/network.', 'Subnet route table: no 0.0.0.0/0, no S3 prefix list → no path.', 'Add gateway endpoint → route to S3 prefix list appears.', 'Retry → success.']),
  edge: ['Other AWS APIs (Secrets Manager, CloudWatch) also need endpoints or NAT.', 'Security group outbound rules restricted.', 'DNS resolution disabled in the VPC.'],
  wrong: ['Adding S3 permissions (it is not an IAM error).', 'Moving the function to a public subnet (Lambda ENIs do not get public IPs).', 'Increasing the timeout.'],
  followups: ['Gateway endpoint versus interface endpoint?', 'Why not move RDS to a public subnet?', 'How do you check a subnet’s routes?'],
  rubric: ['Recognised a network (not permission) error', 'Explained private subnet has no route to S3', 'S3 gateway VPC endpoint as a fix', 'NAT gateway as an alternative with cost trade-off', 'Mentioned other services needing endpoints/NAT (e.g., Secrets Manager)', 'Avoided wrong fixes (public subnet, more IAM)']
},
{
  id: 'aws-09', title: 'Reports on RDS are slow and hurt the loader', difficulty: 'Medium', minutes: 10, p: 'P1', tags: ['aws-rds', 'sql-optimization'],
  situation: `<p>Analysts run a monthly report that takes 6 minutes. While it runs, the nightly load slows down and sometimes times out. The shipments table has grown to 40 million rows.</p>`,
  given: SQL`
    SELECT location, strftime('%Y-%m', shipment_date) AS month, SUM(quantity)
    FROM shipments
    WHERE strftime('%Y', shipment_date) = '2026'
    GROUP BY location, month;`,
  task: `<p>Suggest improvements at the query level and the architecture level.</p>`,
  expected: `<p>Concrete query fixes, indexing, and options to separate reporting from loading.</p>`,
  hints: ['Is the WHERE clause index-friendly?', 'What could serve heavy reads without competing with writes?', 'Does the report need raw rows every time?'],
  approach: `<p>First make the query sargable and indexed; then separate read load (read replica) or pre-aggregate.</p>`,
  model: `<p><b>Query:</b> the filter applies a function to every row’s date, which prevents index use. Rewrite as a range: <code>WHERE shipment_date &gt;= '2026-01-01' AND shipment_date &lt; '2027-01-01'</code>, and add an index on <code>(shipment_date)</code> or <code>(shipment_date, location, quantity)</code> as a covering index; check with EXPLAIN. <b>Architecture:</b> run reports on an RDS read replica so they do not compete with the loader (replication lag is acceptable for monthly reports); or maintain a monthly summary table updated by the loader (small and fast to query); schedule heavy reports away from the load window. At larger scale, move analytics to a warehouse/lakehouse (Redshift, Athena on Parquet, Databricks). Monitor with Performance Insights to confirm the bottleneck.</p>`,
  dryrun: OL(['EXPLAIN shows a full scan of 40M rows.', 'Range filter + index → index range scan.', 'Replica isolates read load.', 'Summary table turns 40M-row scans into hundreds of rows.']),
  edge: ['Index slows inserts: measure the loader after adding it.', 'Read replica lag during heavy writes.'],
  wrong: ['Just scaling the instance up without fixing the query.', 'Adding indexes on every column.', 'Running the report on the primary during the load window.'],
  followups: ['What is a covering index?', 'Multi-AZ standby versus read replica for reporting?', 'How would partitioning by month help?'],
  rubric: ['Identified function-on-column (non-sargable) filter', 'Range rewrite and suitable index; verify with EXPLAIN', 'Read replica for reporting', 'Pre-aggregation / summary table', 'Scheduling or workload separation', 'Measured impact on writes / monitoring']
},
{
  id: 'aws-10', title: 'An auditor asks who changed a shipment file', difficulty: 'Medium', minutes: 10, p: 'P1', tags: ['aws-cloudwatch', 'aws-s3'],
  situation: `<p>A quality auditor asks: “The 12 December Pune file in S3 does not match what the warehouse says it sent. Who changed it, when, and what did it look like originally?”</p>`,
  task: `<p>Explain which AWS features answer each part, what must have been enabled in advance, and what you would recommend for the future.</p>`,
  expected: `<p>Mapping of “who/when/what before” to CloudTrail, S3 versioning and logs, with preconditions and recommendations.</p>`,
  hints: ['Which service records API calls with the caller’s identity?', 'Which S3 feature keeps previous object contents?', 'Are S3 object-level calls recorded by default?'],
  approach: `<p>Who/when = CloudTrail (S3 data events must be enabled for object-level calls). Previous content = S3 versioning. Without those enabled beforehand, the answer may be “we cannot prove it”, which is the key lesson for regulated data.</p>`,
  model: `<p><b>Who and when:</b> AWS CloudTrail. Bucket-level management events are recorded by default (90-day Event history), but object-level calls like PutObject and DeleteObject are <b>data events</b> that must be enabled on a trail; if enabled, the event shows the identity (user or role), source IP, time and request. S3 server access logs are another source. <b>What it looked like:</b> if versioning was enabled, list the object’s versions and retrieve the earlier version ID; compare it with the warehouse’s copy (e.g., by checksum). <b>If these were not enabled:</b> say so honestly; the history cannot be reconstructed from S3 itself. <b>Recommendations:</b> enable versioning (and consider Object Lock for write-once retention), CloudTrail data events for the bucket to a protected log bucket, least-privilege write access (only the warehouse role may PutObject to its prefix), checksums in a manifest, and our pipeline’s own audit tables (load_runs, rejected_records). These support data-integrity expectations in regulated environments such as 21 CFR Part 11 audit trails; the exact controls are defined by the client’s quality and validation teams.</p>`,
  dryrun: OL(['CloudTrail data events → PutObject by which principal, when.', 'S3 versions → original content.', 'Compare checksums.', 'Report findings; recommend controls.']),
  edge: ['Same key overwritten several times (several versions).', 'Logs retained shorter than the audit period.', 'Access through a shared role hides the individual: prefer individual identities via SSO.'],
  wrong: ['Looking in CloudWatch Logs for S3 API calls (that is CloudTrail).', 'Claiming the history exists without checking what was enabled.', 'Granting the auditor broad write access to investigate.'],
  followups: ['What is S3 Object Lock?', 'How do you protect the audit logs themselves?', 'How does your pipeline’s load_runs table help the auditor?'],
  rubric: ['CloudTrail for who/when', 'Noted S3 data events must be enabled explicitly', 'S3 versioning for previous content', 'Honest about what is impossible if not enabled', 'Future controls (versioning, Object Lock, data events, least privilege, checksums)', 'Connected to audit trail / data integrity without overstating regulation details']
}
);
