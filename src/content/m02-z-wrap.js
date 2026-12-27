COURSE.addCheatsheet({
  id: 'iam',
  module: 'm02',
  title: 'IAM evaluation and condition keys',
  blocks: [
    { type: 'table', caption: 'Evaluation order (one account)', head: ['Step', 'Check', 'If it fails'], rows: [
      ['1', 'Explicit Deny in any applicable policy', 'Deny (nothing overrides it)'],
      ['2', 'SCPs (member accounts) allow the action; RCPs allow it on the resource', 'Implicit deny'],
      ['3', 'Resource-based policy allows the principal', 'Same account: can grant on its own (role sessions still limited by boundary and session policy when the policy names the role)'],
      ['4', 'Identity-based policy allows', 'Implicit deny'],
      ['5', 'Permissions boundary allows (if set)', 'Implicit deny'],
      ['6', 'Session policy allows (if used)', 'Implicit deny']
    ] },
    `**Cross-account:** the caller's account (identity policy, its SCPs, boundary, session policy) AND the resource's account (resource policy, its RCPs) must both allow. KMS-encrypted resources also need the key policy.`,
    { type: 'table', caption: 'Policy types', head: ['Type', 'Grants?', 'Attached to'], rows: [
      ['Identity-based', 'Yes', 'User, group, role'],
      ['Resource-based (incl. trust policy)', 'Yes', 'Bucket, key, queue, topic, function, secret, role'],
      ['Permissions boundary', 'No (ceiling)', 'User or role'],
      ['SCP', 'No (ceiling for principals)', 'Org root, OU, account (not the management account)'],
      ['RCP', 'No (ceiling for resources)', 'Org root, OU, account; supported services only'],
      ['Session policy', 'No (ceiling for a session)', 'Passed at AssumeRole / federation']
    ] },
    { type: 'table', caption: 'Condition operators', head: ['Operator', 'Use'], rows: [
      ['StringEquals / StringNotEquals / StringEqualsIgnoreCase', 'Exact text (no wildcards)'],
      ['StringLike / StringNotLike', 'Text with * and ? wildcards'],
      ['ArnEquals / ArnLike', 'Compare ARNs (aws:SourceArn, aws:PrincipalArn)'],
      ['IpAddress / NotIpAddress', 'CIDR ranges (aws:SourceIp)'],
      ['Bool', 'true/false keys (aws:SecureTransport, aws:MultiFactorAuthPresent)'],
      ['NumericLessThan, NumericGreaterThanEquals …', 'Numbers (s3:max-keys, aws:MultiFactorAuthAge)'],
      ['DateGreaterThan, DateLessThan …', 'Times (aws:CurrentTime)'],
      ['Null', 'true if the key is absent'],
      ['…IfExists suffix', 'Pass when the key is missing'],
      ['ForAnyValue: / ForAllValues:', 'Multi-valued keys; ForAllValues is true for an empty set']
    ] },
    `**Rules:** different keys and operators in a block are ANDed; several values for one key are ORed. Always \`"Version": "2012-10-17"\`.`,
    { type: 'table', caption: 'Global condition keys you will use', head: ['Key', 'Typical use'], rows: [
      ['aws:PrincipalOrgID', 'Only principals from our organisation (resource policies, RCPs)'],
      ['aws:ResourceOrgID', 'Only resources owned by our organisation (identity policies, SCPs)'],
      ['aws:SourceIp', 'Office ranges (not seen through VPC endpoints)'],
      ['aws:SourceVpce / aws:SourceVpc', 'Only through our VPC endpoint or VPC'],
      ['aws:SecureTransport', 'Deny plain HTTP'],
      ['aws:RequestedRegion', 'Region guardrails (exempt global services with NotAction)'],
      ['aws:PrincipalTag/… , aws:ResourceTag/…', 'Attribute-based access control'],
      ['aws:MultiFactorAuthPresent', 'Require MFA for sensitive actions'],
      ['aws:SourceArn, aws:SourceAccount', 'Confused-deputy protection for service principals'],
      ['sts:ExternalId', 'Confused-deputy protection for third parties']
    ] },
    `**Trust policy patterns:** service (\`{"Service": "lambda.amazonaws.com"}\`), account (\`{"AWS": "arn:aws:iam::111122223333:root"}\` + caller-side permission), GitHub OIDC (\`Federated\` provider + \`aud = sts.amazonaws.com\` + \`sub = repo:owner/repo:ref:refs/heads/main\`, StringEquals), vendor (\`sts:ExternalId\`).

**S3 ARN shapes:** ListBucket → \`arn:aws:s3:::bucket\`; Get/PutObject → \`arn:aws:s3:::bucket/*\`.

**Debug:** read the message (who, action, resource, explicit/implicit, policy type) → \`aws sts get-caller-identity\` → CloudTrail event → \`aws iam simulate-principal-policy\` → Access Analyzer → fix one layer.`
  ]
});

COURSE.extendModule('m02', {
  summary: `**Every request is a context**: principal, action, resource and environment (IP, HTTPS, Region, tags). Policies are JSON statements of Effect, Action, Resource and Condition; condition keys are ANDed and values ORed; S3 bucket and object actions need different ARNs.

**Six policy types**: identity and resource policies grant; permissions boundaries, SCPs, RCPs and session policies only cap. AWS denies by default, any explicit Deny wins, every applicable cap must allow, and something must grant. In one account a resource policy can grant by itself; across accounts both sides must allow.

**Roles** have a trust policy (who may assume) and permission policies (what they do). STS issues expiring credentials; role chaining caps sessions at one hour. External IDs and \`aws:SourceArn\`/\`aws:SourceAccount\` stop confused deputies. Pipelines federate with OIDC and a pinned \`sub\`; workloads get credentials from instance profiles, execution roles, task roles and Pod Identity.

**AccessDenied**: read the message, confirm the identity, find the CloudTrail event, simulate, check layers in evaluation order (and the KMS key policy), fix one thing.

**KMS**: key policies are the first gate; envelope encryption with GenerateDataKey; encryption context binds ciphertext; customer managed keys for control and sharing; rotate, disable before deleting. **Secrets** live in Secrets Manager (rotation, cross-account with a customer managed key) or Parameter Store; read at run time, cache, never log values.`,
  cheatsheet: { ref: 'iam' },
  references: [
    { title: 'Policy evaluation logic (IAM User Guide)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html' },
    { title: 'AWS global condition context keys', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_condition-keys.html' },
    { title: 'Security best practices in IAM', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html' },
    { title: 'AWS Key Management Service Developer Guide', url: 'https://docs.aws.amazon.com/kms/latest/developerguide/overview.html' }
  ],
  quiz: [
    { id: 'm02-q01', type: 'single', difficulty: 1, lesson: 'm02-l1', stem: 'Which statement lets a role list the objects under invoices/ in the bucket kl-invoices-x7k2?', options: [
      { text: '{"Effect":"Allow","Action":"s3:ListBucket","Resource":"arn:aws:s3:::kl-invoices-x7k2","Condition":{"StringLike":{"s3:prefix":"invoices/*"}}}', correct: true, why: 'ListBucket acts on the bucket ARN; the s3:prefix condition limits it to the folder.' },
      { text: '{"Effect":"Allow","Action":"s3:ListBucket","Resource":"arn:aws:s3:::kl-invoices-x7k2/invoices/*"}', correct: false, why: 'Object ARNs never match ListBucket.' },
      { text: '{"Effect":"Allow","Action":"s3:GetObject","Resource":"arn:aws:s3:::kl-invoices-x7k2"}', correct: false, why: 'Wrong action and the wrong ARN shape for GetObject.' }
    ] },
    { id: 'm02-q02', type: 'match', difficulty: 2, lesson: 'm02-l2', stem: 'Match each policy type to what it does.', pairs: [
      { left: 'Permissions boundary', right: 'Caps what identity policies can grant a user or role' },
      { left: 'Service control policy', right: 'Caps what principals in member accounts can do' },
      { left: 'Resource control policy', right: 'Caps who can access resources in member accounts' },
      { left: 'Session policy', right: 'Caps one set of temporary credentials' },
      { left: 'Bucket policy', right: 'Grants access to the principals it names' }
    ], explain: 'Only identity and resource policies grant; the others set ceilings.' },
    { id: 'm02-q03', type: 'single', difficulty: 2, lesson: 'm02-l2', stem: 'An identity policy allows sqs:SendMessage, the SCP allows all actions, and the permissions boundary does not mention SQS. Result?', options: [
      { text: 'Implicit deny', correct: true, why: 'Every cap that applies must allow; the boundary does not.' },
      { text: 'Allow', correct: false, why: 'Silence in a boundary is not permission.' },
      { text: 'Explicit deny', correct: false, why: 'No Deny statement matched.' }
    ] },
    { id: 'm02-q04', type: 'multi', difficulty: 2, lesson: 'm02-l2', stem: 'A role in account A reads an object in account B\'s bucket. Which must allow it? Choose two.', options: [
      { text: 'The role\'s identity policy in account A', correct: true, why: 'Account A must grant its own principal.' },
      { text: 'The bucket policy in account B', correct: true, why: 'Account B must allow the external principal.' },
      { text: 'An SCP in account B', correct: false, why: 'SCPs never grant; B\'s SCPs apply to B\'s principals, not to A\'s role.' },
      { text: 'A permissions boundary on the bucket', correct: false, why: 'Boundaries attach to users and roles, not buckets.' }
    ] },
    { id: 'm02-q05', type: 'single', difficulty: 2, lesson: 'm02-l3', stem: 'A monitoring vendor assumes roles in many customers\' accounts. What protects KiranaLoop from another customer tricking the vendor into using KiranaLoop\'s role?', options: [
      { text: 'Requiring sts:ExternalId in the role\'s trust policy with the value the vendor issued to KiranaLoop', correct: true, why: 'The external ID prevents the confused deputy problem.' },
      { text: 'A long role name', correct: false, why: 'Role ARNs can be guessed or shared; they are not secrets.' },
      { text: 'A 12-hour maximum session duration', correct: false, why: 'Duration does not control who can assume.' }
    ] },
    { id: 'm02-q06', type: 'order', difficulty: 2, lesson: 'm02-l4', stem: 'Order the GitHub Actions OIDC flow.', items: ['The job requests an OIDC token (permission id-token: write)', 'GitHub issues a signed JWT with aud and sub claims', 'The job calls AssumeRoleWithWebIdentity with the role ARN and token', 'STS verifies the token and checks the trust policy conditions', 'STS returns temporary credentials and the job deploys'], explain: 'No stored secret is involved; the trust policy\'s aud and sub conditions decide.' },
    { id: 'm02-q07', type: 'short', difficulty: 2, lesson: 'm02-l4', stem: 'Write the sub value that allows only the production GitHub environment of purvammm/kiranaloop-platform.', accept: ['repo:purvammm/kiranaloop-platform:environment:production'], explain: 'Jobs that use an environment get sub = repo:<owner>/<repo>:environment:<name>.' },
    { id: 'm02-q08', type: 'single', difficulty: 2, lesson: 'm02-l5', stem: 'The error says "with an explicit deny in a service control policy". What is the right next step?', options: [
      { text: 'Find which SCP on the account\'s path matches (often a Region or service guardrail) and discuss the change with the platform team', correct: true, why: 'Only changing or narrowing the Deny helps; SCPs are owned centrally.' },
      { text: 'Attach AdministratorAccess to the role', correct: false, why: 'Identity grants cannot override an SCP Deny.' },
      { text: 'Recreate the role', correct: false, why: 'The role is not the cause.' }
    ] },
    { id: 'm02-q09', type: 'multi', difficulty: 3, lesson: 'm02-l5', stem: 'A Lambda function in a private subnet gets AccessDenied on s3:GetObject, although its role allows it. Which causes are plausible? Choose three.', options: [
      { text: 'The bucket policy denies requests that do not come through a specific VPC endpoint', correct: true, why: 'aws:SourceVpce conditions are common in data perimeters.' },
      { text: 'The object is encrypted with a customer managed KMS key the role cannot use', correct: true, why: 'S3 needs kms:Decrypt for SSE-KMS objects.' },
      { text: 'An SCP denies s3:GetObject outside approved Regions and the bucket is elsewhere', correct: true, why: 'SCP denies override identity grants.' },
      { text: 'The function has too much memory', correct: false, why: 'Memory has nothing to do with authorisation.' }
    ] },
    { id: 'm02-q10', type: 'single', difficulty: 2, lesson: 'm02-l6', stem: 'KiranaLoop must let a partner account decrypt invoices encrypted at rest in S3. The bucket uses SSE-KMS with aws/s3. What must change?', options: [
      { text: 'Re-encrypt with a customer managed key whose key policy allows the partner\'s role', correct: true, why: 'AWS managed key policies cannot be edited to allow other accounts.' },
      { text: 'Add the partner to the aws/s3 key policy', correct: false, why: 'You cannot edit AWS managed key policies.' },
      { text: 'Nothing: SSE-KMS is transparent to other accounts', correct: false, why: 'Decrypt permission on the key is always required.' }
    ] },
    { id: 'm02-q11', type: 'short', difficulty: 1, lesson: 'm02-l6', stem: 'Which KMS API returns a data key in plaintext and encrypted form for envelope encryption?', accept: ['GenerateDataKey', 'generate-data-key', 'kms:GenerateDataKey'], explain: 'GenerateDataKey returns both forms; GenerateDataKeyWithoutPlaintext returns only the encrypted one.' },
    { id: 'm02-q12', type: 'single', difficulty: 2, lesson: 'm02-l7', stem: 'Which is the cheapest correct place for a non-secret configuration value such as the maximum order batch size?', options: [
      { text: 'A Parameter Store String parameter', correct: true, why: 'Standard parameters have no storage charge and fit configuration.' },
      { text: 'A Secrets Manager secret', correct: false, why: 'It works but costs per secret and adds nothing for non-secret values.' },
      { text: 'A KMS-encrypted file in the JAR', correct: false, why: 'Configuration in the artefact needs a rebuild to change.' }
    ] },
    { id: 'm02-q13', type: 'multi', difficulty: 2, lesson: 'm02-l7', stem: 'Which practices keep secrets out of logs and templates? Choose two.', options: [
      { text: 'Read secrets at run time from Secrets Manager and cache them', correct: true, why: 'Nothing sensitive is stored in templates or configuration.' },
      { text: 'Log secret names and versions, never values', correct: true, why: 'Traceability without exposure.' },
      { text: 'Put passwords in CDK string literals passed to environment variables', correct: false, why: 'They end up in synthesized templates.' },
      { text: 'Store the password in the CloudFormation parameter default', correct: false, why: 'Defaults are visible in the template.' }
    ] }
  ],
  review: {
    id: 'm02-review',
    title: 'Weekly review: Modules 1 and 2',
    minutes: 60,
    covers: ['m01', 'm02'],
    steps: [
      'Clear your due flashcards first (about 10 minutes). Rate honestly: "Again" is how the scheduler learns what you need.',
      'Take the 12-question mixed quiz drawn from Modules 1 and 2, missed questions first. Do not look anything up during the quiz.',
      'Open the two IAM evaluator puzzles below. Predict each decision before you run it, then write one sentence on which policy decided.',
      'Pick your weakest topic from the quiz (the lesson with the most misses) and re-read only its "Common mistakes" and "Say this in the interview" parts, then say the interview answer aloud without notes.',
      'Write two lines in today\'s note: what you would explain differently now, and one question to look up.'
    ],
    quiz: { count: 12, from: ['m01', 'm02'] },
    focus: 'The mixed quiz shows misses per lesson on the results screen. If one lesson has two or more misses, repeat its try-it tasks; if misses are spread out, spend the time on the evaluator puzzles, which mix every IAM idea.',
    extra: [
      { type: 'widget', widget: 'iam-eval', preset: 'scp-region-deny', caption: 'Puzzle 1: a developer with AdministratorAccess calls ec2:RunInstances in us-west-2 and then iam:CreateRole. Predict both outcomes, then check how the SCP should exempt global services.' },
      { type: 'widget', widget: 'iam-eval', preset: 'session-policy', caption: 'Puzzle 2: a support engineer assumes a role with a session policy for one store\'s prefix. Predict reads inside and outside the prefix.' }
    ]
  },
  checkpoint: {
    id: 'm02-checkpoint',
    title: 'Phase 1 checkpoint: foundations and secure access',
    minutes: 60,
    test: [
      { id: 'm02-cp-q01', type: 'single', stem: 'Which responsibility stays with KiranaLoop when it moves invoices from EC2 disks to Amazon S3?', options: [
        { text: 'Deciding who can read the invoices', correct: true, why: 'Access configuration is always the customer\'s.' },
        { text: 'Replicating objects across devices for durability', correct: false, why: 'S3 handles durability.' },
        { text: 'Patching the storage servers', correct: false, why: 'Infrastructure is AWS\'s responsibility.' }
      ] },
      { id: 'm02-cp-q02', type: 'single', stem: 'What makes ap-south-2 different from ap-south-1 for a new account?', options: [
        { text: 'It is an opt-in Region that must be enabled first', correct: true, why: 'Hyderabad launched after March 2019 and is disabled by default.' },
        { text: 'It has no Availability Zones', correct: false, why: 'It has multiple AZs.' },
        { text: 'It can only host backups', correct: false, why: 'It is a full Region.' }
      ] },
      { id: 'm02-cp-q03', type: 'multi', stem: 'Which identify the same physical Availability Zone in every account? Choose one or more.', options: [
        { text: 'aps1-az1', correct: true, why: 'AZ IDs are consistent across accounts.' },
        { text: 'aps1-az3', correct: true, why: 'Also an AZ ID.' },
        { text: 'ap-south-1a', correct: false, why: 'AZ names are mapped per account.' }
      ] },
      { id: 'm02-cp-q04', type: 'short', stem: 'An IAM role ARN has which field empty? (one word)', accept: ['region', 'the region'], explain: 'IAM is global: arn:aws:iam::<account>:role/<name>.' },
      { id: 'm02-cp-q05', type: 'single', stem: 'A deployment script gets RequestLimitExceeded from EC2. What does the CLI do by default?', options: [
        { text: 'Retries with exponential backoff up to its maximum attempts', correct: true, why: 'Standard retry mode handles throttling.' },
        { text: 'Fails immediately', correct: false, why: 'Throttling errors are retried.' },
        { text: 'Requests a quota increase', correct: false, why: 'Quota increases are separate, manual requests.' }
      ] },
      { id: 'm02-cp-q06', type: 'single', stem: 'Which action on a Free plan account ends the Free plan immediately?', options: [
        { text: 'Creating an AWS organization', correct: true, why: 'Organizations moves the account to the Paid plan.' },
        { text: 'Turning on CloudTrail', correct: false, why: 'Trails are normal use.' },
        { text: 'Adding MFA to root', correct: false, why: 'Security settings do not change the plan.' }
      ] },
      { id: 'm02-cp-q07', type: 'multi', stem: 'Which are root-only tasks? Choose two.', options: [
        { text: 'Closing the account', correct: true, why: 'Only root can close the account.' },
        { text: 'Changing the root email address', correct: true, why: 'Only root can change its sign-in email.' },
        { text: 'Creating a multi-Region trail', correct: false, why: 'An admin IAM user can do it.' },
        { text: 'Creating budgets', correct: false, why: 'IAM users with Budgets permissions can.' }
      ] },
      { id: 'm02-cp-q08', type: 'single', stem: 'Policy: {"Effect":"Allow","Action":"dynamodb:*","Resource":"arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders"} plus {"Effect":"Deny","Action":"dynamodb:DeleteTable","Resource":"*"}. The role calls DeleteTable on kl-orders. Decision?', options: [
        { text: 'Explicit deny', correct: true, why: 'The Deny matches and overrides the Allow.' },
        { text: 'Allow', correct: false, why: 'Explicit denies always win.' },
        { text: 'Implicit deny', correct: false, why: 'A Deny statement matched, so it is explicit.' }
      ] },
      { id: 'm02-cp-q09', type: 'single', stem: 'Policy: {"Effect":"Allow","Action":"s3:GetObject","Resource":"*","Condition":{"IpAddress":{"aws:SourceIp":"203.0.113.0/24"}}}. A Lambda function in a VPC calls S3 through a gateway endpoint. Decision?', options: [
        { text: 'Implicit deny: through a VPC endpoint the request has no public source IP, so the condition fails', correct: true, why: 'aws:SourceIp does not match traffic through VPC endpoints; use aws:SourceVpce instead.' },
        { text: 'Allow: the policy allows GetObject on everything', correct: false, why: 'The condition must also match.' },
        { text: 'Explicit deny', correct: false, why: 'There is no Deny statement.' }
      ] },
      { id: 'm02-cp-q10', type: 'single', stem: 'Policy: {"Effect":"Allow","NotAction":"iam:*","Resource":"*"}. What does it allow?', options: [
        { text: 'Every action in every service except IAM', correct: true, why: 'NotAction in an Allow inverts the list: everything else is allowed.' },
        { text: 'Only IAM actions', correct: false, why: 'NotAction excludes IAM.' },
        { text: 'Nothing, because NotAction is only valid in Deny statements', correct: false, why: 'It is valid in Allow statements, which is exactly the trap.' }
      ] },
      { id: 'm02-cp-q11', type: 'single', stem: 'Same account: a bucket policy allows the role kl-reader s3:GetObject; the role\'s identity policy allows nothing in S3; no boundary or session policy. Decision?', options: [
        { text: 'Allow', correct: true, why: 'Within one account, a resource policy can grant on its own.' },
        { text: 'Implicit deny', correct: false, why: 'That would be the cross-account answer.' },
        { text: 'Explicit deny', correct: false, why: 'No Deny statement exists.' }
      ] },
      { id: 'm02-cp-q12', type: 'multi', stem: 'Which conditions belong in kl-github-deploy\'s trust policy? Choose two.', options: [
        { text: 'token.actions.githubusercontent.com:aud = sts.amazonaws.com', correct: true, why: 'The audience check.' },
        { text: 'token.actions.githubusercontent.com:sub = repo:purvammm/kiranaloop-platform:ref:refs/heads/main (StringEquals)', correct: true, why: 'Pins the repository and branch.' },
        { text: 'StringLike sub = repo:*', correct: false, why: 'Trusts every repository.' },
        { text: 'aws:SourceIp of GitHub runners', correct: false, why: 'Runner IP ranges are broad and change; the token claims are the control.' }
      ] },
      { id: 'm02-cp-q13', type: 'single', stem: 'A role session was created by chaining from another role. What is its maximum duration?', options: [
        { text: 'One hour', correct: true, why: 'Role chaining caps sessions at one hour.' },
        { text: '12 hours', correct: false, why: 'That is the maximum for a direct AssumeRole when the role allows it.' },
        { text: 'Unlimited', correct: false, why: 'Temporary credentials always expire.' }
      ] },
      { id: 'm02-cp-q14', type: 'order', stem: 'Order the AccessDenied routine.', items: ['Read the message (who, action, resource, explicit or implicit, policy type)', 'Confirm the identity in the same environment', 'Find the CloudTrail event', 'Simulate and check layers in evaluation order', 'Fix one layer and retest'], explain: 'Each step narrows the search; changing several layers at once hides the cause.' },
      { id: 'm02-cp-q15', type: 'single', stem: 'The default KMS key policy lets IAM policies in the account grant use of the key because it…', options: [
        { text: 'allows the account root principal kms:*', correct: true, why: 'That statement delegates to IAM.' },
        { text: 'names every IAM user', correct: false, why: 'It names the account, not users.' },
        { text: 'is attached to the AdministratorAccess policy', correct: false, why: 'Key policies are attached to keys.' }
      ] },
      { id: 'm02-cp-q16', type: 'single', stem: 'Decrypting with a different encryption context than the one used to encrypt…', options: [
        { text: 'fails, because the context is cryptographically bound to the ciphertext', correct: true, why: 'The exact same context is required.' },
        { text: 'succeeds but logs a warning', correct: false, why: 'It fails.' },
        { text: 'succeeds if the caller is an administrator', correct: false, why: 'Permissions do not override the binding.' }
      ] },
      { id: 'm02-cp-q17', type: 'multi', stem: 'Account B must read a secret in account A encrypted with A\'s customer managed key. What is needed in account A? Choose two.', options: [
        { text: 'A resource policy on the secret allowing B\'s role', correct: true, why: 'The secret must allow the external principal.' },
        { text: 'A key policy statement allowing B\'s role kms:Decrypt', correct: true, why: 'The key must allow it too.' },
        { text: 'An IAM user for account B', correct: false, why: 'Cross-account uses roles and resource policies.' },
        { text: 'Switching to the aws/secretsmanager key', correct: false, why: 'AWS managed keys cannot be shared.' }
      ] },
      { id: 'm02-cp-q18', type: 'short', stem: 'Name the Secrets Manager staging label of the version applications should read.', accept: ['AWSCURRENT'], explain: 'AWSCURRENT marks the active version; rotation moves it at the end.' },
      { id: 'm02-cp-q19', type: 'single', stem: 'Which AWS feature lists roles and resources in your account that can be accessed from outside your organisation?', options: [
        { text: 'IAM Access Analyzer external access findings', correct: true, why: 'It analyses resource and trust policies for external access.' },
        { text: 'AWS Budgets', correct: false, why: 'Budgets watch cost.' },
        { text: 'CloudTrail event history', correct: false, why: 'It records calls, not who could access a resource.' }
      ] },
      { id: 'm02-cp-q20', type: 'match', stem: 'Match the confused-deputy protection to the situation.', pairs: [
        { left: 'A third-party vendor assumes a role in your account', right: 'sts:ExternalId in the trust policy' },
        { left: 'CloudTrail writes to your bucket', right: 'aws:SourceArn for your trail in the bucket policy' },
        { left: 'SNS invokes your Lambda function', right: 'aws:SourceArn of your topic in the function\'s resource policy' }
      ], explain: 'External IDs protect role assumption by third parties; aws:SourceArn and aws:SourceAccount protect resource policies for AWS service principals.' }
    ],
    practical: {
      title: 'Fix a broken cross-account KMS decrypt',
      brief: `KiranaLoop's analytics role in account A (111122223333) must read invoice summaries from the bucket \`kl-reports-x7k2\` in account B (444455556666). The objects are encrypted with B's customer managed key \`alias/kl-reports\`. The bucket policy already allows A's role \`s3:GetObject\`. Downloads fail with an AccessDenied that mentions \`kms:Decrypt\`. Two statements are missing. Find them, write them, and explain the evidence that points to each.`,
      steps: [
        { type: 'widget', widget: 'iam-eval', preset: 'cross-account-kms-broken', caption: 'Step through the evaluation for kms:Decrypt. Note which account\'s policies deny, then switch to the fixed variant to confirm your statements.' },
        { type: 'steps', items: ['Read the error: the principal is A\'s role, the action is kms:Decrypt, the resource is B\'s key ARN.', 'Check B\'s key policy: does any statement allow A\'s role (or account A) kms:Decrypt?', 'Check A\'s role: does its identity policy allow kms:Decrypt on B\'s key ARN?', 'Write both statements; narrow the key policy statement with kms:ViaService for S3 in ap-south-1.', 'Retest the download and find the successful Decrypt in B\'s CloudTrail.'] }
      ],
      checklist: [
        'Identifies that cross-account KMS needs permission on both sides',
        'Key policy statement in B allows arn:aws:iam::111122223333:role/kl-analytics kms:Decrypt (and kms:DescribeKey if needed)',
        'The key policy statement is narrowed with kms:ViaService = s3.ap-south-1.amazonaws.com (or kms:CallerAccount)',
        'Identity policy in A allows kms:Decrypt on the full key ARN in B (an alias ARN does not match key policies reliably)',
        'Explains that the bucket policy alone was never enough because the object is SSE-KMS encrypted',
        'Names the evidence: the error message and B\'s CloudTrail Decrypt event'
      ],
      model: `**Statement 1, in account B's key policy:**
\`{"Sid":"AllowAnalyticsDecryptViaS3","Effect":"Allow","Principal":{"AWS":"arn:aws:iam::111122223333:role/kl-analytics"},"Action":["kms:Decrypt","kms:DescribeKey"],"Resource":"*","Condition":{"StringEquals":{"kms:ViaService":"s3.ap-south-1.amazonaws.com"}}}\`
(In a key policy, \`Resource: "*"\` means "this key".)

**Statement 2, in the role's identity policy in account A:**
\`{"Sid":"DecryptReportsKey","Effect":"Allow","Action":"kms:Decrypt","Resource":"arn:aws:kms:ap-south-1:444455556666:key/<key-id>"}\`

**Why both:** reading an SSE-KMS object makes S3 call KMS Decrypt on the caller's behalf. Cross-account, the key's account must allow the external principal (key policy) and the caller's account must grant its own principal (identity policy). The bucket policy only covered \`s3:GetObject\`. Evidence: the AccessDenied names \`kms:Decrypt\` and B's key ARN; A's CloudTrail shows the denied Decrypt with A's role as the principal (KMS logs a denied cross-account request only in the caller's account, so B's trail has no entry); after the fix, the same event succeeds and appears in both accounts.`
    }
  }
});
