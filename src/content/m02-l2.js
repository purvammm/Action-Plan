COURSE.addLessons('m02', [{
  id: 'm02-l2',
  num: '2.2',
  title: 'Policy types and the evaluation logic',
  minutes: 60,
  label: 'Core',
  prereqs: ['m02-l1'],
  exam: ['1.1'],
  simple: `Up to six kinds of policy can apply to one request. Some grant permissions (identity-based and resource-based policies), others only set limits (permissions boundaries, SCPs, RCPs and session policies). AWS denies by default, an explicit Deny anywhere always wins, every limit that applies must allow the request, and at least one policy must grant it. A request that crosses accounts needs permission on both sides.`,
  analogy: {
    text: `Think of an employee opening the KiranaLoop vault. Head office rules (SCPs) say what any staff member in any branch may ever do. The vault's own access list (a resource policy) names who may open it. The employee's ID card lists their permissions (identity policy), the job description caps what any ID card can say (permissions boundary), and today's temporary pass is limited to one task (session policy). A single "No entry" notice anywhere ends the discussion.`,
    limit: `Real rules have exceptions decided by people; IAM follows a fixed documented order, including one surprise: inside one account, the vault's own access list can let someone in even if their ID card says nothing.`
  },
  how: [
    `### The policy types`,
    { type: 'table', caption: 'Policy types: who attaches them, and whether they grant or only limit', head: ['Type', 'Attached to', 'Grants?', 'Typical use'], rows: [
      ['Identity-based', 'Users, groups, roles', 'Yes', 'What a person or workload may do'],
      ['Resource-based', 'Resources: S3 buckets, KMS keys, SQS queues, SNS topics, Lambda functions, secrets; role trust policies', 'Yes (names principals)', 'Who may use this resource, including other accounts'],
      ['Permissions boundary', 'A user or role (a managed policy set as the boundary)', 'No, only limits identity-based grants', 'Let developers create roles that can never exceed a ceiling'],
      ['Service control policy (SCP)', 'Organizations: root, OUs or accounts', 'No, only limits principals in member accounts', 'Organisation-wide guardrails (Regions, protect CloudTrail)'],
      ['Resource control policy (RCP)', 'Organizations: root, OUs or accounts', 'No, only limits access to resources in member accounts', 'Data perimeter: only our organisation may reach our S3 buckets, KMS keys, SQS queues, secrets and DynamoDB tables. RCPs now cover more than 80 services, including STS, SNS, ECR, EFS, EBS, CloudFront and CloudWatch Logs, but not, for example, Lambda, API Gateway or RDS: check the current list'],
      ['Session policy', 'Passed when a role is assumed or a user federates', 'No, only limits that session', 'Hand out narrower temporary credentials, such as one S3 prefix'],
      ['ACLs (legacy)', 'S3 buckets and objects (disabled by default), some network resources', 'Yes, coarsely', 'Avoid; use policies']
    ] },
    `### How AWS decides, inside one account
Picture the request context from lesson 2.1 passing through these checks in order:

1. **Default deny.** Nothing is allowed unless a policy says so.
2. **Explicit deny?** If any applicable policy of any type has a \`Deny\` statement that matches, the answer is **Deny**. No Allow anywhere can override it.
3. **Organisation guardrails.** If the account is a member of an organisation, the SCPs on the path from the root to the account must allow the action for the principal, and the RCPs must allow it on the resource. If not: implicit deny. (SCPs never apply to the management account or to service-linked roles.)
4. **Resource-based policy.** If the resource has a policy that allows this principal, the request can be **allowed here, in the same account**, even without an identity policy. (When the resource policy names a role rather than a specific role session, the role's permissions boundary and session policy still apply; the documentation has a table of the exact cases.)
5. **Identity-based policy** must allow.
6. **Permissions boundary** (if set) must allow.
7. **Session policy** (if the principal is a session created with one) must allow.

If the request passes every check that applies, it is **allowed**; otherwise it is an **implicit deny**. The difference matters when you debug: an *explicit* deny means "find the Deny statement"; an *implicit* deny means "find the missing Allow, or the boundary, SCP or session policy that does not include it".`,
    { type: 'diagram', id: 'm02-l2-d1', title: 'Evaluation order for a request in one account',
      desc: 'A left-to-right flow. The request first meets default deny. Then: is there an explicit deny in any policy? If yes, the decision is Deny. If no, the SCPs and RCPs must allow; otherwise implicit deny. Then a resource-based policy that allows the principal can grant access within the same account. Otherwise the identity-based policy must allow, then the permissions boundary must allow, then the session policy must allow. Passing all applicable checks gives Allow; failing any gives implicit deny.',
      w: 6, h: 2,
      nodes: [
        { id: 'req', label: 'Request context', icon: 'api', at: [0, 0] },
        { id: 'deny', label: 'Explicit Deny anywhere?', sub: 'yes → Deny', icon: 'firewall', at: [1, 0], tone: 'bad' },
        { id: 'org', label: 'SCPs and RCPs allow?', sub: 'no → implicit deny', icon: 'org', at: [2, 0] },
        { id: 'res', label: 'Resource policy allows?', sub: 'same account: can grant', icon: 'bucket', at: [3, 0] },
        { id: 'id', label: 'Identity policy allows?', icon: 'user', at: [3, 1] },
        { id: 'pb', label: 'Boundary allows?', icon: 'shield', at: [4, 1] },
        { id: 'sess', label: 'Session policy allows?', icon: 'lock', at: [5, 1] },
        { id: 'allow', label: 'Allow', icon: 'lock', at: [5, 0], tone: 'ok' }
      ],
      edges: [
        { from: 'req', to: 'deny' }, { from: 'deny', to: 'org', label: 'no' }, { from: 'org', to: 'res', label: 'yes' },
        { from: 'res', to: 'allow', label: 'yes', style: 'dashed' }, { from: 'res', to: 'id', label: 'no' },
        { from: 'id', to: 'pb', label: 'yes' }, { from: 'pb', to: 'sess', label: 'yes' }, { from: 'sess', to: 'allow', label: 'yes' }
      ] },
    `### Across accounts: both sides must say yes
When a principal in account A calls a resource in account B, AWS evaluates **two** decisions and needs both to be Allow:

- **In account A**, the principal's identity policy must allow the action on B's resource (and A's SCPs, boundary and session policy must permit it).
- **In account B**, the resource's policy must allow the principal from A (by account, role or condition such as \`aws:PrincipalOrgID\`), and B's RCPs must permit it.

So the same-account shortcut in step 4 does not exist across accounts: a bucket policy in B that allows A's role is not enough if the role in A has no permission to call \`s3:GetObject\`, and vice versa. KMS keys add a third gate (lesson 2.6).`,
    { type: 'table', caption: 'Worked decision table (KiranaLoop examples)', head: ['Situation', 'Decision', 'Why'], rows: [
      ['Identity policy allows s3:GetObject on the invoices bucket; no other policies', 'Allow', 'One grant, no limits, no deny'],
      ['Identity allows s3:*; another statement denies s3:DeleteObject', 'Deny for delete', 'Explicit deny wins over any allow'],
      ['Identity allows dynamodb:PutItem; boundary allows only GetItem and Query', 'Implicit deny', 'The boundary does not include PutItem'],
      ['Identity allows; SCP allows; boundary does not mention the action', 'Implicit deny', 'Every limit that applies must allow; silence is not permission'],
      ['Same account: bucket policy allows role kl-reader; the role has no S3 permissions', 'Allow (same account)', 'A resource policy can grant on its own within one account'],
      ['Cross-account: bucket policy in B allows A\'s role; the role in A has no S3 permissions', 'Implicit deny', 'Account A has not granted its own principal'],
      ['SCP denies actions outside ap-south-1 and ap-south-2; a developer calls us-west-2', 'Deny', 'Explicit deny in the SCP (aws:RequestedRegion)']
    ] }
  ],
  examples: [
    {
      title: 'A permissions boundary caps an identity policy',
      intro: `KiranaLoop lets developers create roles for their services, but every such role must carry the boundary \`kl-dev-boundary\`, which allows only reads on DynamoDB. Here the identity policy allows PutItem and GetItem; the boundary allows GetItem and Query. AWS Emulator's SimulateCustomPolicy reports the decision and whether the boundary allowed it.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `IDENTITY='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["dynamodb:PutItem","dynamodb:GetItem"],"Resource":"arn:aws:dynamodb:ap-south-1:000000000000:table/kl-orders"}]}'
BOUNDARY='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":["dynamodb:GetItem","dynamodb:Query"],"Resource":"*"}]}'
for ACTION in dynamodb:GetItem dynamodb:PutItem; do
  aws iam simulate-custom-policy --policy-input-list "$IDENTITY" \\
    --permissions-boundary-policy-input-list "$BOUNDARY" \\
    --action-names "$ACTION" --resource-arns arn:aws:dynamodb:ap-south-1:000000000000:table/kl-orders \\
    --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output text
done`, run: { id: 'm02-l2-boundary', env: 'emulator', transcript: true } }
      ],
      after: `GetItem is allowed (both the identity policy and the boundary include it). PutItem is an implicit deny: the identity policy allows it, but the boundary does not, and a boundary never grants anything by itself.`
    },
    {
      title: 'Same account: a resource policy can grant by itself',
      intro: `The role \`kl-reader\` has an identity policy about SQS only. The bucket policy names the role and allows GetObject. In the same account, that is enough. The emulator evaluates the resource policy when you pass \`--resource-policy\` and the caller ARN.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `IDENTITY='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"sqs:SendMessage","Resource":"*"}]}'
BUCKET_POLICY='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":"arn:aws:iam::000000000000:role/kl-reader"},"Action":"s3:GetObject","Resource":"arn:aws:s3:::kl-invoices-x7k2/*"}]}'
aws iam simulate-custom-policy --policy-input-list "$IDENTITY" \\
  --resource-policy "$BUCKET_POLICY" --caller-arn arn:aws:iam::000000000000:role/kl-reader \\
  --action-names s3:GetObject --resource-arns arn:aws:s3:::kl-invoices-x7k2/invoices/ORD-2026-000187.pdf \\
  --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output text`, run: { id: 'm02-l2-resource', env: 'emulator', transcript: true } }
      ],
      after: `Allowed, with no S3 permission in the identity policy. Repeat the same thought experiment with the role in another account and the answer becomes an implicit deny, because account A must also grant its own principal. Try both in the evaluator below.`
    }
  ],
  tryIt: [
    { type: 'order', prompt: `Put the checks in the order AWS applies them for a request in one account.`, items: ['Default deny', 'Look for an explicit Deny in any policy', 'SCPs and RCPs must allow', 'A resource-based policy may grant (same account)', 'The identity-based policy must allow', 'The permissions boundary must allow', 'The session policy must allow'], explain: 'Explicit deny is checked first and always wins. Guardrails (SCPs, RCPs, boundary, session policy) only limit; identity and resource policies grant.' },
    { type: 'widget', widget: 'iam-eval', preset: 'boundary-gap', prompt: `Predict the decision for dynamodb:PutItem, then step through the evaluation. Which policy stops it, and is it an explicit or an implicit deny?`, model: 'The permissions boundary allows only GetItem and Query, so PutItem is an implicit deny at the boundary step, even though the identity policy allows it.' },
    { type: 'widget', widget: 'iam-eval', preset: 'cross-account-s3-missing-bucket-policy', prompt: `The analytics role in account A can read the invoices bucket in account B according to its own identity policy. Predict the outcome, run it, then add the statement that fixes it.`, model: 'Implicit deny: account B has no bucket policy allowing account A\'s role. Adding a bucket policy statement in B that allows the role (or account A with aws:PrincipalOrgID) to s3:GetObject on the bucket\'s objects makes both sides allow.' },
    { type: 'predict', prompt: `An SCP on KiranaLoop's workloads OU denies every action when aws:RequestedRegion is not ap-south-1 or ap-south-2. A developer with AdministratorAccess runs \`aws iam create-role …\`. IAM is global and its requests are reported in us-east-1. What happens if the SCP has no exception for global services?`, options: [
      { text: 'Denied: the SCP\'s explicit deny matches the us-east-1 request, so even administrators cannot use IAM', correct: true, why: 'This is why Region-deny SCPs use NotAction to exempt global services such as IAM, Organizations, Route 53, CloudFront and STS global calls.' },
      { text: 'Allowed: AdministratorAccess overrides SCPs', correct: false, why: 'SCPs limit every principal in member accounts, including administrators.' },
      { text: 'Allowed: SCPs never apply to IAM', correct: false, why: 'SCPs apply to IAM actions like any other; that is why the exception must be written.' }
    ] }
  ],
  mistakes: [
    { mistake: `Expecting a permissions boundary, SCP or session policy to grant access.`, fix: `They only set a ceiling. Something must still grant: an identity policy, or a resource policy.` },
    { mistake: `Adding an Allow to "fix" an explicit Deny.`, fix: `Find and change (or narrow) the Deny statement or its condition; no Allow can override it.` },
    { mistake: `Assuming a bucket policy alone grants another account's role.`, fix: `Cross-account needs both: the identity policy in the caller's account and the resource policy in the resource's account.` },
    { mistake: `Writing a Region-deny SCP with Action "*" and no exemptions.`, fix: `Use NotAction to exempt global services (IAM, Organizations, Route 53, CloudFront, STS, Support, billing), and test it on one OU first.` },
    { mistake: `Treating "implicit deny" and "explicit deny" as the same thing when debugging.`, fix: `Explicit: search for the matching Deny (often in an SCP, a bucket policy or a boundary). Implicit: find the missing grant or the limit that leaves the action out.` }
  ],
  production: [
    `Large organisations layer these types on purpose. **SCPs** hold the few rules nobody may break: stay in approved Regions, never disable CloudTrail or GuardDuty, never leave the organisation. **RCPs** build a *data perimeter* around resources: S3 buckets and KMS keys accept only principals from the organisation (\`aws:PrincipalOrgID\`), whatever a bucket policy says. **Permissions boundaries** make delegation safe: a platform team lets service teams create their own roles, as long as every role carries the boundary. **Session policies** narrow credentials handed out by brokers (for example a support tool that gives an engineer read access to one customer's prefix for an hour).

All of this is code reviewed like any other code, and tested before rollout: an SCP mistake can stop every deployment in the organisation. Teams attach new SCPs to a sandbox OU first and watch CloudTrail for unexpected denies.`
  ],
  deeper: [
    `### Boundaries, sessions and resource policies in one account
The documented cases: if a resource policy allows an **IAM user ARN** directly, the user's permissions boundary does not limit that access. If it allows a **role ARN**, the boundary and any session policy still apply to the role's sessions; if it allows the specific **role session ARN**, they do not. If it allows the **account** (\`arn:aws:iam::111122223333:root\`), the account must still grant through identity policies, so the normal identity, boundary and session checks apply. The evaluator implements the common cases; the IAM User Guide's evaluation pages have the full table.

### What SCPs do not affect
SCPs do not restrict the management account, service-linked roles, or actions performed by AWS services on your behalf with their own service principals. They do restrict the root user of member accounts.

### Data perimeters
A data perimeter combines three ideas: only trusted identities (\`aws:PrincipalOrgID\` in resource policies and RCPs), only trusted resources (\`aws:ResourceOrgID\` in identity policies and SCPs, so your code cannot write to someone else's bucket), and only expected networks (\`aws:SourceVpce\`, \`aws:SourceIp\`). AWS publishes example policies for each; you will see them again in Module 13.`
  ],
  interview: {
    answer: `AWS starts from deny. It checks every applicable policy for an explicit Deny first, and if one matches, that is the answer. Then every limiting policy that applies must allow the request: SCPs and RCPs from the organisation, the permissions boundary and any session policy. And something must grant it: an identity policy, or, within the same account, a resource policy. So if an identity policy allows an action, the SCP allows it, but the permissions boundary does not mention it, the result is an implicit deny, because boundaries are a ceiling and silence is not permission. Across accounts, both the caller's account and the resource's account must allow.`,
    followups: [
      { q: 'Does an SCP apply to the root user of a member account?', a: 'Yes. SCPs restrict every principal in member accounts, including root. They do not apply to the management account or to service-linked roles.' },
      { q: 'How do you tell an explicit from an implicit deny in practice?', a: 'The AccessDenied message usually names the policy type, and says "with an explicit deny" when a Deny matched; the policy simulator shows the matched statement. Implicit means no Allow, or a limit that leaves the action out.' }
    ]
  },
  recall: {
    line: 'Explicit deny wins; every limit (SCP, RCP, boundary, session) must allow; a grant must exist; cross-account needs both sides.',
    cards: [
      { front: 'Which policy types grant permissions?', back: 'Identity-based and resource-based policies (and legacy ACLs). Boundaries, SCPs, RCPs and session policies only limit.' },
      { front: 'Identity allows, SCP allows, boundary silent: decision?', back: 'Implicit deny: the boundary does not allow the action.' },
      { front: 'Same account vs cross-account with a resource policy', back: 'Same account: a resource policy that allows the principal can grant on its own. Cross-account: the caller\'s identity policy AND the resource policy must both allow.' },
      { front: 'What does an RCP protect?', back: 'Resources in member accounts: it caps who can access them (for example only principals in the organisation), for the more than 80 supported services, such as S3, KMS, SQS, STS, Secrets Manager and DynamoDB (not Lambda or RDS).' }
    ]
  },
  quick: [
    { id: 'm02-l2-q1', type: 'single', stem: 'A role\'s identity policy allows s3:* on the invoices bucket. A bucket policy in the same account denies s3:DeleteObject to everyone except the backup role. The role tries to delete an object. Result?', options: [
      { text: 'Explicit deny', correct: true, why: 'The bucket policy\'s Deny matches and explicit denies always win.' },
      { text: 'Allow, because the identity policy allows s3:*', correct: false, why: 'An Allow cannot override an explicit Deny.' },
      { text: 'Implicit deny', correct: false, why: 'A Deny statement matched, so it is explicit.' }
    ] },
    { id: 'm02-l2-q2', type: 'multi', stem: 'Which of these only limit permissions and never grant them? Choose three.', options: [
      { text: 'Service control policies', correct: true, why: 'SCPs cap what principals in member accounts can do.' },
      { text: 'Permissions boundaries', correct: true, why: 'A boundary is a ceiling on identity-based grants.' },
      { text: 'Session policies', correct: true, why: 'They narrow a session\'s permissions.' },
      { text: 'Bucket policies', correct: false, why: 'Resource-based policies grant access to the principals they name.' },
      { text: 'Identity-based policies', correct: false, why: 'They are the main way to grant.' }
    ] },
    { id: 'm02-l2-q3', type: 'short', stem: 'Which global condition key do resource policies and RCPs use to allow only principals from your AWS organisation?', accept: ['aws:PrincipalOrgID', 'aws:principalorgid'], explain: 'aws:PrincipalOrgID compares the caller\'s organisation ID with the value in the condition.' }
  ],
  refs: [
    { title: 'Policy evaluation logic (IAM User Guide)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html' },
    { title: 'Cross-account policy evaluation logic', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html' },
    { title: 'Permissions boundaries for IAM entities', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html' }
  ]
}]);
