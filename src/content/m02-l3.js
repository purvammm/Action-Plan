COURSE.addLessons('m02', [{
  id: 'm02-l3',
  num: '2.3',
  title: 'Roles, STS and cross-account access',
  minutes: 60,
  label: 'Core',
  prereqs: ['m02-l2'],
  exam: ['1.1', '1.2'],
  simple: `A role is an identity with permissions but no password or long-term keys. Someone (a person, a service or another account) assumes it through AWS STS and receives temporary credentials that expire. Every role has two policies that do different jobs: the trust policy says who may assume it, and the permission policies say what the role may do once assumed.`,
  analogy: {
    text: `A role is like the "duty manager" lanyard at a KiranaLoop warehouse. The lanyard opens certain doors (permission policy). The shift roster says who may pick it up (trust policy). When a person signs it out, they get it only until the end of the shift (temporary credentials), and the register records who had it (CloudTrail).`,
    limit: `A lanyard can be handed on unseen; AWS records every assumption with the original caller's identity, and the credentials stop working at expiry even if nobody takes them back.`
  },
  how: [
    `### Trust policy and permission policy
A role has:

- A **trust policy** (a resource-based policy on the role): who may call \`sts:AssumeRole\` (or \`AssumeRoleWithWebIdentity\` / \`AssumeRoleWithSAML\`) on it. The \`Principal\` can be an AWS service (\`lambda.amazonaws.com\`), an account, a specific role or user, or a federated identity provider.
- One or more **permission policies** (identity-based): what the role's sessions may do.

Both must line up. If the trust policy does not trust you, you cannot get the credentials; if the permission policies do not allow an action, the session cannot do it.

### AWS STS and temporary credentials
**AWS Security Token Service (STS)** issues temporary credentials: an access key ID (starting \`ASIA\`), a secret and a **session token**, with an expiry. You set the session duration up to the role's maximum (one hour by default, configurable up to 12 hours). **Role chaining** (using a role session to assume another role) limits the session to **one hour**. When credentials expire, the caller simply assumes the role again; SDKs do this automatically.`,
    { type: 'diagram', kind: 'sequence', id: 'm02-l3-d1', title: 'Cross-account access with AssumeRole',
      desc: 'The analytics service in account A (444455556666 in this example is the data account B) calls STS AssumeRole for a role in account B, presenting its own credentials. STS checks two things: the trust policy of the role in B must trust account A or the specific role, with conditions such as an external ID; and the caller in A must have permission for sts:AssumeRole on that role ARN. STS returns temporary credentials for a session of the role in B. The service then calls S3 in account B with those credentials, and B\'s policies decide.',
      actors: ['Analytics role (account A)', 'AWS STS', 'Role kl-reports-reader (account B)', 'S3 bucket (account B)'],
      steps: [
        { from: 0, to: 1, label: 'AssumeRole(RoleArn, RoleSessionName, ExternalId)' },
        { note: 'Account A must allow sts:AssumeRole on the role ARN', at: 0 },
        { from: 1, to: 2, label: 'Check trust policy: principal, conditions' },
        { from: 1, to: 0, label: 'Temporary credentials (ASIA…, token, expiry)', style: 'dashed' },
        { from: 0, to: 3, label: 'GetObject signed with the session credentials' },
        { note: 'Now B\'s policies decide, as for any B principal', at: 3 }
      ] },
    `### Two ways to share a resource across accounts
KiranaLoop's data account (B) holds reports; the app account (A) needs to read them. Two patterns:

| | Role assumption | Resource-based policy |
|---|---|---|
| How | A's workload assumes a role **in B**, then acts as a B principal | B's bucket, key or queue policy names A's role or account |
| Caller identity | A role session in account B | A's own role |
| Who controls permissions | B, through the role's permission policies | B (resource policy) **and** A (identity policy) |
| Keeps the caller's other permissions? | No: while acting as the B role, it has only that role's permissions | Yes: the caller can read B's bucket and write to A's resources in one session |
| Works for | Anything | Services with resource policies: S3, KMS, SQS, SNS, Lambda, Secrets Manager, ECR … |

Resource policies are simpler for "A's job copies a file from B's bucket into A's bucket" because the job keeps its own permissions. Role assumption is better when B wants to own and audit exactly what outsiders can do.

### The confused deputy and how to prevent it
A **confused deputy** is a trusted party tricked into acting for someone else. Suppose a third-party monitoring vendor serves many customers by assuming a role in each customer's account. If the vendor accepts an arbitrary role ARN from any customer, a malicious customer could give it *KiranaLoop's* role ARN and get KiranaLoop's data through the vendor.

The fix is an **external ID**: the vendor generates a unique secret-ish value per customer, and KiranaLoop's trust policy requires it:

\`"Condition": { "StringEquals": { "sts:ExternalId": "kl-7f3a9c" } }\`

Because the vendor always sends the ID it issued to the customer who configured it, it can never be tricked into using another customer's role.

For **AWS service principals** (a service acting for you, such as CloudTrail writing to your bucket or SNS invoking your Lambda), the same problem is solved with **\`aws:SourceArn\`** and **\`aws:SourceAccount\`** conditions in the resource policy: "allow cloudtrail.amazonaws.com, but only for *my* trail in *my* account". You wrote exactly that in the CloudTrail bucket policy in lesson 1.5.`
  ],
  examples: [
    {
      title: 'Create a cross-account role with an external ID and assume it',
      intro: `In AWS Emulator there is one account, so the "other account" is simulated by trusting the emulator's own account; the commands are exactly the ones you would run with two accounts. Look at the credentials' prefix, expiry and the assumed-role ARN.`,
      tabs: [
        { label: 'trust-reports.json', lang: 'json', file: 'trust-reports.json', code: `{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::000000000000:root" },
    "Action": "sts:AssumeRole",
    "Condition": { "StringEquals": { "sts:ExternalId": "kl-7f3a9c" } }
  }]
}` },
        { label: 'AWS CLI', lang: 'bash', code: `aws iam create-role --role-name kl-reports-reader \\
  --assume-role-policy-document file://trust-reports.json \\
  --max-session-duration 3600 --query 'Role.[Arn,MaxSessionDuration]' --output text
aws iam attach-role-policy --role-name kl-reports-reader \\
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess
aws sts assume-role --role-arn arn:aws:iam::000000000000:role/kl-reports-reader \\
  --role-session-name analytics-job --external-id kl-7f3a9c --duration-seconds 900 \\
  --query '{Prefix:Credentials.AccessKeyId,Expires:Credentials.Expiration,Arn:AssumedRoleUser.Arn}'`, run: { id: 'm02-l3-assume', env: 'emulator', transcript: true, normalize: [['ASIA[A-Z0-9]+', 'ASIA<id>']] } }
      ],
      after: `The emulator's keys start with EMULATOR; real temporary access keys start with ASIA (long-term keys start with AKIA), which is a quick way to tell them apart in logs. The session ARN has the form \`arn:aws:sts::<account>:assumed-role/<role>/<session name>\`; that is what appears in CloudTrail and what resource policies can name for one specific session. (The emulator does not enforce the external ID condition, because it does not evaluate IAM policies on requests; real STS rejects a missing or wrong external ID with AccessDenied.)`
    },
    {
      title: 'Use the session credentials, then check who you are',
      intro: `Temporary credentials are three values. Export them and \`get-caller-identity\` reports the role session instead of your user.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `CREDS=$(aws sts assume-role --role-arn arn:aws:iam::000000000000:role/kl-reports-reader \\
  --role-session-name analytics-job --external-id kl-7f3a9c \\
  --query 'Credentials.[AccessKeyId,SecretAccessKey,SessionToken]' --output text)
read -r AK SK ST <<< "$CREDS"
AWS_ACCESS_KEY_ID=$AK AWS_SECRET_ACCESS_KEY=$SK AWS_SESSION_TOKEN=$ST \\
  aws sts get-caller-identity --query Arn --output text`, run: { id: 'm02-l3-session', env: 'emulator', transcript: true, setup: `aws iam create-role --role-name kl-reports-reader --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":"arn:aws:iam::000000000000:root"},"Action":"sts:AssumeRole"}]}' >/dev/null 2>&1 || true` } }
      ],
      after: `In real scripts you rarely do this by hand: a CLI profile with \`role_arn\`, \`source_profile\` (or \`credential_source\`) and \`external_id\` makes the CLI assume the role and refresh it automatically.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The role kl-reports-reader in account B trusts \`arn:aws:iam::111122223333:root\` (account A). In account A, the analytics role has no policy mentioning sts:AssumeRole. Can it assume the role?`, options: [
      { text: 'No: trusting the account delegates the decision to account A, whose identity policies must allow sts:AssumeRole on the role ARN', correct: true, why: 'An account principal in a trust policy means "whoever account A allows". Cross-account calls need both sides.' },
      { text: 'Yes: the trust policy names its account', correct: false, why: 'Naming the account is not the same as naming the role; A must still grant its principal.' },
      { text: 'Yes, but only for one hour', correct: false, why: 'Duration is irrelevant when the call is not allowed.' }
    ] },
    { type: 'fill', prompt: `Complete the trust policy condition that protects against the confused deputy problem when a third-party vendor assumes the role: "Condition": { "StringEquals": { "___": "kl-7f3a9c" } }`, answers: [['sts:ExternalId']], explain: 'The vendor sends the external ID it issued to this customer; a role ARN alone could be guessed or supplied by another customer.' },
    { type: 'open', prompt: `KiranaLoop's nightly job in account A copies invoice PDFs from a bucket in account B into a bucket in account A. Choose between role assumption and a bucket policy in B, and explain why.`, checklist: ['Chooses a bucket policy in B (resource-based access)', 'Explains that the job keeps its own permissions to write to A\'s bucket in the same session', 'Mentions that A\'s identity policy must also allow s3:GetObject on B\'s bucket', 'Mentions a condition such as aws:PrincipalArn or aws:PrincipalOrgID to narrow who B trusts'], model: `Use a bucket policy in B that allows A's job role to s3:GetObject (and s3:ListBucket) on the invoice prefix, plus an identity policy in A that allows the same actions on B's bucket. With role assumption the job would act as a B role and lose its permission to write into A's bucket, needing two sets of credentials. Narrow the bucket policy to the job role's ARN or to aws:PrincipalOrgID.` }
  ],
  mistakes: [
    { mistake: `Confusing the trust policy with the permission policy ("I gave the role S3 access, why can't the pipeline assume it?").`, fix: `Trust decides who can assume; permissions decide what it can do. Check both, and the caller's sts:AssumeRole permission for cross-account.` },
    { mistake: `Trusting "Principal": {"AWS": "*"} with no conditions.`, fix: `That lets any AWS account try to assume the role. Name the account or role, and add conditions (external ID, aws:PrincipalOrgID, aws:SourceIdentity).` },
    { mistake: `Expecting a chained role session to last 12 hours.`, fix: `Role chaining is capped at one hour. Assume the final role directly from a long-lived identity source, or refresh more often.` },
    { mistake: `Giving a vendor a role without an external ID.`, fix: `Require sts:ExternalId with the value the vendor issued to you; rotate it if the vendor relationship ends.` },
    { mistake: `Writing a bucket policy for a service principal without aws:SourceArn or aws:SourceAccount.`, fix: `Scope service principals to your own resource and account so another customer's resource cannot make the service write to your bucket.` }
  ],
  production: [
    `In multi-account organisations, people almost never hold credentials in workload accounts; they arrive through Identity Center permission sets (which are roles), and automation assumes narrowly scoped roles per account. Platform teams standardise role names (for example \`kl-deploy\` in every account) so pipelines can assume them predictably, protect them with conditions (\`aws:PrincipalOrgID\`, \`aws:PrincipalArn\` of the pipeline role), and alarm on unusual AssumeRole activity in CloudTrail.

Session settings matter for security and cost of operations: short sessions limit the damage of a stolen token; \`sts:SourceIdentity\` and session tags carry the human's identity through role chains so CloudTrail still shows who started an action. For cross-account data sharing, resource policies combined with RCPs that require \`aws:PrincipalOrgID\` give a clean data perimeter.`
  ],
  deeper: [
    `### Session tags and source identity
When assuming a role you can pass **session tags** (key-value pairs that become \`aws:PrincipalTag/…\` for that session) and a **source identity** that stays attached through role chaining. Policies can then grant access by tag (ABAC), and auditors can see the original person even after several hops. Allowing them requires \`sts:TagSession\` and \`sts:SetSourceIdentity\` in the trust policy.

### Regional STS endpoints
STS has Regional endpoints (\`sts.ap-south-1.amazonaws.com\`). Current SDKs and the CLI use the Regional endpoint for your configured Region by default, which reduces latency and avoids depending on one global endpoint. Session tokens from Regional endpoints are valid in all Regions enabled for the account.

### Why the role ID matters
When you save a trust or resource policy that names a role ARN, AWS stores the role's unique ID (starting \`AROA\`). If someone deletes and recreates a role with the same name, old policies that named it no longer match. Use stable roles in code, and re-save dependent policies if a role is recreated.`
  ],
  interview: {
    answer: `A role has two policies with different jobs. The trust policy is a resource policy on the role that says who may assume it: a service like Lambda, an account, a specific role, or a federated provider, with conditions. The permission policies say what the role's sessions may do. To assume it, the caller calls STS, the trust policy must allow it, and for cross-account calls the caller's own account must also allow sts:AssumeRole on that role. STS returns temporary credentials with a session token and an expiry. For third parties I add an external ID to prevent the confused deputy problem, and for service principals I scope resource policies with aws:SourceArn and aws:SourceAccount.`,
    followups: [
      { q: 'When would you share a bucket through a bucket policy instead of a role?', a: 'When the caller needs to keep its own permissions in the same session, for example to copy from the other account\'s bucket into its own. Role assumption is better when the resource owner wants to control and audit exactly what outsiders can do.' },
      { q: 'What limits session duration?', a: 'The role\'s maximum session duration (1 to 12 hours) and the request; role chaining is capped at one hour.' }
    ]
  },
  recall: {
    line: 'Trust policy = who may assume; permission policy = what it may do; STS hands out expiring credentials; external ID stops confused deputies.',
    cards: [
      { front: 'What are the three parts of temporary credentials?', back: 'Access key ID (ASIA…), secret access key and session token, plus an expiry time.' },
      { front: 'Role chaining session limit', back: 'One hour, whatever the role\'s maximum session duration.' },
      { front: 'What problem does sts:ExternalId solve?', back: 'The confused deputy: a vendor serving many customers cannot be tricked into assuming another customer\'s role.' },
      { front: 'Which conditions protect resource policies that allow AWS service principals?', back: 'aws:SourceArn (the specific resource acting) and aws:SourceAccount (your account).' }
    ]
  },
  quick: [
    { id: 'm02-l3-q1', type: 'single', stem: 'Which policy decides whether GitHub Actions, a vendor or a Lambda function may assume a role?', options: [
      { text: 'The role\'s trust policy', correct: true, why: 'The trust policy is the resource-based policy on the role that names who may assume it.' },
      { text: 'The role\'s permission policy', correct: false, why: 'That decides what the role can do after it is assumed.' },
      { text: 'An SCP', correct: false, why: 'An SCP can limit sts:AssumeRole but does not grant it.' }
    ] },
    { id: 'm02-l3-q2', type: 'multi', stem: 'An app in account A must read objects from a bucket in account B using its own role. Which must be true? Choose two.', options: [
      { text: 'The bucket policy in B allows A\'s role (or account) to s3:GetObject', correct: true, why: 'The resource account must allow the external principal.' },
      { text: 'A\'s role has an identity policy allowing s3:GetObject on B\'s bucket objects', correct: true, why: 'The caller\'s account must also grant its principal.' },
      { text: 'B creates an IAM user for A', correct: false, why: 'Users with long-term keys are the wrong pattern for cross-account access.' },
      { text: 'Both accounts are in the same Region', correct: false, why: 'Region does not decide cross-account permission.' }
    ] },
    { id: 'm02-l3-q3', type: 'short', stem: 'Which STS API does a GitHub Actions workflow call with its OIDC token to get AWS credentials?', accept: ['AssumeRoleWithWebIdentity', 'sts:AssumeRoleWithWebIdentity', 'assume-role-with-web-identity'], explain: 'OIDC tokens are exchanged with AssumeRoleWithWebIdentity; SAML assertions use AssumeRoleWithSAML.' }
  ],
  refs: [
    { title: 'IAM roles (IAM User Guide)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html' },
    { title: 'The confused deputy problem', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html' },
    { title: 'Methods to assume a role (and session duration limits)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_manage-assume.html' }
  ]
}]);
