COURSE.addLessons('m02', [{
  id: 'm02-l1',
  num: '2.1',
  title: 'Principals, requests and the policy language',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l3'],
  exam: ['1.1'],
  simple: `Every AWS request carries four things: who is asking (the principal), what they want to do (the action), on what (the resource), and the circumstances (the context, such as the source IP or whether HTTPS was used). IAM policies are JSON documents that allow or deny combinations of those. If no policy allows a request, it is denied.`,
  analogy: {
    text: `A housing society's gate rules work the same way: "delivery agents (who) may enter (what) Tower B (where) between 8 am and 10 pm (when)". A notice that says "no deliveries after 10 pm" overrides any permission, and anyone not on an approved list is turned away.`,
    limit: `A guard can use judgement; IAM cannot. It matches strings and values exactly as written, so a missing wildcard or the wrong ARN shape silently fails to grant what you meant.`
  },
  how: [
    `### Principals
A **principal** is an identity that can make a request:

- **IAM users**: long-term identities in one account (people, in a single-account setup such as this course's Free plan account).
- **IAM roles**: identities with no long-term credentials; you *assume* a role and receive temporary credentials. The resulting **role session** is what actually makes the calls. Workloads (Lambda, EC2, ECS) always use roles.
- **Federated principals**: people from an external identity provider (Identity Center, SAML, OIDC) who arrive as role sessions.
- **AWS service principals**: AWS services acting for you, such as \`lambda.amazonaws.com\` or \`cloudtrail.amazonaws.com\`.
- **Accounts**: in resource policies, \`arn:aws:iam::111122223333:root\` means "the account", which then delegates to its own principals through their identity policies.

**IAM groups** are collections of users for attaching policies; a group is *not* a principal and can never appear in a policy's \`Principal\` element.

### The request context
For every request AWS assembles a **request context**: the principal (and its tags, account and organisation), the action (\`s3:GetObject\`), the resource ARN, and environment data such as \`aws:SourceIp\`, \`aws:SecureTransport\`, \`aws:RequestedRegion\` and \`aws:CurrentTime\`. Policies are evaluated against this context.`,
    { type: 'diagram', id: 'm02-l1-d1', title: 'Anatomy of a request',
      desc: 'Four inputs flow into IAM policy evaluation: the principal (the role session of kl-app-role in account 111122223333), the action (s3:GetObject), the resource (an invoice object ARN in the kl-invoices bucket) and the context (source IP, HTTPS true, Region ap-south-1, principal tags). Evaluation compares them with every applicable policy and returns Allow or Deny.',
      w: 5, h: 3,
      nodes: [
        { id: 'p', label: 'Principal', sub: 'kl-app-role session', icon: 'user', at: [0, 0] },
        { id: 'a', label: 'Action', sub: 's3:GetObject', icon: 'api', at: [0, 1] },
        { id: 'r', label: 'Resource', sub: 'arn:aws:s3:::kl-invoices-…/key', icon: 'bucket', at: [0, 2] },
        { id: 'c', label: 'Context', sub: 'SourceIp, SecureTransport, Region, tags', icon: 'box', at: [1, 1] },
        { id: 'e', label: 'Policy evaluation', sub: 'identity, resource, boundary, SCP, RCP, session', icon: 'shield', at: [3, 1], tone: 'accent' },
        { id: 'd', label: 'Allow or Deny', icon: 'lock', at: [4, 1] }
      ],
      edges: [ { from: 'p', to: 'e' }, { from: 'a', to: 'e' }, { from: 'r', to: 'e' }, { from: 'c', to: 'e' }, { from: 'e', to: 'd' } ] },
    `### The policy language
A policy is a JSON document with a \`Version\` (always \`"2012-10-17"\`; without it, policy variables do not work) and a list of \`Statement\`s. Each statement has:

| Element | Meaning | Notes |
|---|---|---|
| \`Sid\` | A label | Optional; helps in reviews and error messages |
| \`Effect\` | \`Allow\` or \`Deny\` | An explicit deny always wins |
| \`Action\` / \`NotAction\` | API operations, \`service:Operation\` | Case-insensitive; wildcards allowed (\`s3:Get*\`) |
| \`Resource\` / \`NotResource\` | ARNs the statement applies to | Some actions support only \`"*"\` (for example \`s3:ListAllMyBuckets\`) |
| \`Principal\` / \`NotPrincipal\` | Who the statement applies to | Only in resource-based policies and trust policies |
| \`Condition\` | Extra tests on the request context | Optional; all conditions must match |

The **Service Authorization Reference** lists, for every service, its actions, the resource types each action supports and the condition keys you can use. When a policy "should work" but does not, check it there first.

### Conditions
A condition block maps an **operator** to **keys** and **values**:

\`"Condition": { "StringEquals": { "aws:RequestedRegion": ["ap-south-1", "ap-south-2"] }, "Bool": { "aws:SecureTransport": "true" } }\`

The rules that matter: several operators or keys in one block are combined with **AND**; several values for one key are combined with **OR**. Common operators are \`StringEquals\` and \`StringLike\` (with \`*\` and \`?\`), \`ArnLike\`, \`IpAddress\` and \`NotIpAddress\`, \`Bool\`, \`NumericLessThan\`, \`DateGreaterThan\` and \`Null\` (true if the key is absent). Add \`IfExists\` (\`StringEqualsIfExists\`) to pass when the key is missing. For multi-valued keys such as \`aws:TagKeys\`, the prefixes \`ForAnyValue:\` and \`ForAllValues:\` say whether any or every value must match (and \`ForAllValues\` is true for an empty set, a classic trap).

Global keys you will use constantly: \`aws:PrincipalOrgID\` (the caller is in our organisation), \`aws:SourceIp\` (the caller's public IP), \`aws:SecureTransport\` (HTTPS was used), \`aws:RequestedRegion\` (the Region of the call), \`aws:PrincipalTag/…\` and \`aws:ResourceTag/…\` (tags, for attribute-based access control), \`aws:MultiFactorAuthPresent\`.

**Policy variables** put request values into the policy: \`arn:aws:s3:::kl-invoices-x7k2/\${aws:PrincipalTag/store}/*\` lets each store's role reach only its own folder.

### Managed and inline policies`,
    { type: 'table', caption: 'Where a policy lives', head: ['Kind', 'Who writes it', 'Reuse', 'When to use'], rows: [
      ['AWS managed policy', 'AWS (for example ReadOnlyAccess)', 'Attach to many identities', 'Quick starts and job functions; often broader than you need'],
      ['Customer managed policy', 'You', 'Attach to many identities; versioned (up to five versions)', 'The default for your own permissions'],
      ['Inline policy', 'You, embedded in one user, group or role', 'None: lives and dies with that identity', 'A strict one-to-one relationship, such as a trust boundary you never want reused']
    ] },
    { type: 'code', lang: 'json', caption: 'kl-app-policy: what the order service may do with invoices (used in the examples below)', code: `{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "ListOwnPrefix", "Effect": "Allow", "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::kl-invoices-x7k2",
      "Condition": { "StringLike": { "s3:prefix": "invoices/*" } } },
    { "Sid": "ReadWriteInvoices", "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::kl-invoices-x7k2/invoices/*" },
    { "Sid": "DenyPlainHttp", "Effect": "Deny", "Action": "s3:*", "Resource": "*",
      "Condition": { "Bool": { "aws:SecureTransport": "false" } } }
  ]
}`, illustrative: 'Shown for reading; the same document is created and simulated in the worked examples.' }
  ],
  examples: [
    {
      title: 'Create a customer managed policy and attach it to a role',
      intro: `Against AWS Emulator: write the policy above to a file, create it as a customer managed policy, create the role \`kl-app-role\` for Lambda, attach the policy and list what is attached. (Trust policies are lesson 2.3.)`,
      tabs: [
        { label: 'kl-app-policy.json', lang: 'json', file: 'kl-app-policy.json', code: `{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "ListOwnPrefix", "Effect": "Allow", "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::kl-invoices-x7k2",
      "Condition": { "StringLike": { "s3:prefix": "invoices/*" } } },
    { "Sid": "ReadWriteInvoices", "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::kl-invoices-x7k2/invoices/*" },
    { "Sid": "DenyPlainHttp", "Effect": "Deny", "Action": "s3:*", "Resource": "*",
      "Condition": { "Bool": { "aws:SecureTransport": "false" } } }
  ]
}` },
        { label: 'trust.json', lang: 'json', file: 'trust.json', code: `{ "Version": "2012-10-17",
  "Statement": [ { "Effect": "Allow", "Principal": { "Service": "lambda.amazonaws.com" }, "Action": "sts:AssumeRole" } ] }` },
        { label: 'AWS CLI', lang: 'bash', code: `POLICY_ARN=$(aws iam create-policy --policy-name kl-app-policy \\
  --policy-document file://kl-app-policy.json --query Policy.Arn --output text)
echo "$POLICY_ARN"
aws iam create-role --role-name kl-app-role --assume-role-policy-document file://trust.json \\
  --tags Key=project,Value=kiranaloop --query Role.Arn --output text
aws iam attach-role-policy --role-name kl-app-role --policy-arn "$POLICY_ARN"
aws iam list-attached-role-policies --role-name kl-app-role --output table`, run: { id: 'm02-l1-create', env: 'emulator', transcript: true } }
      ],
      after: `The policy ARN has no Region (IAM is global) and the account in the middle. Attaching does not copy the policy: edit the managed policy (a new version) and every identity it is attached to changes at once.`
    },
    {
      title: 'Simulate four requests against the policy',
      intro: `\`simulate-custom-policy\` evaluates a policy against actions, resources and context values without making the calls (one resource per call here: the emulator mishandles several resource ARNs in one call). This is AWS Emulator's implementation of SimulateCustomPolicy; confirm real cases with the IAM policy simulator in your account.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `POLICY="$(cat kl-app-policy.json)"
for KEY in invoices/ST-PUN-0042/ORD-2026-000187.pdf payroll/salaries.csv; do
  aws iam simulate-custom-policy --policy-input-list "$POLICY" \\
    --action-names s3:GetObject --resource-arns "arn:aws:s3:::kl-invoices-x7k2/$KEY" \\
    --context-entries ContextKeyName=aws:SecureTransport,ContextKeyValues=true,ContextKeyType=boolean \\
    --query 'EvaluationResults[].[EvalResourceName,EvalDecision]' --output text
done
aws iam simulate-custom-policy --policy-input-list "$POLICY" \\
  --action-names s3:GetObject s3:DeleteObject \\
  --resource-arns arn:aws:s3:::kl-invoices-x7k2/invoices/ST-PUN-0042/ORD-2026-000187.pdf \\
  --context-entries ContextKeyName=aws:SecureTransport,ContextKeyValues=false,ContextKeyType=boolean \\
  --query 'EvaluationResults[].[EvalActionName,EvalDecision]' --output text`, run: { id: 'm02-l1-simulate', env: 'emulator', transcript: true } }
      ],
      after: `Over HTTPS, the invoice is allowed and the payroll file is an implicit deny (no statement allows it). Over plain HTTP, GetObject becomes an explicit deny from DenyPlainHttp, and DeleteObject is denied too. Two different reasons for "denied": you will learn to tell them apart in lesson 2.2.`
    },
    {
      title: 'Lint a policy for broad statements',
      intro: `Reviewers look for Allow statements with wildcard actions or resources. A dozen lines of Python find them in any policy file (here, a deliberately sloppy one).`,
      tabs: [
        { label: 'Python', lang: 'python', code: `import json

policy = json.loads("""{
  "Version": "2012-10-17",
  "Statement": [
    {"Sid": "Ok", "Effect": "Allow", "Action": "dynamodb:GetItem",
     "Resource": "arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders"},
    {"Sid": "TooBroad", "Effect": "Allow", "Action": "s3:*", "Resource": "*"},
    {"Sid": "Trap", "Effect": "Allow", "NotAction": "iam:*", "Resource": "*"}
  ]}""")

def as_list(v):
    return v if isinstance(v, list) else [v]

for i, st in enumerate(policy["Statement"]):
    if st["Effect"] != "Allow":
        continue
    problems = []
    if "NotAction" in st:
        problems.append("NotAction in an Allow grants every other action in AWS")
    if any(a == "*" or a.endswith(":*") for a in as_list(st.get("Action", []))):
        problems.append("wildcard action")
    if "*" in as_list(st.get("Resource", [])):
        problems.append("all resources")
    print(f"{st.get('Sid', i)}: {'; '.join(problems) if problems else 'looks scoped'}")`, run: { id: 'm02-l1-lint', env: 'python' } }
      ],
      after: `IAM Access Analyzer's policy validation does this properly (and much more) in a real account; lesson 2.5 uses it.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `A developer writes this to let the catalogue service list objects:\n\n\`{ "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::kl-product-images-x7k2/*" }\`\n\nDoes \`aws s3 ls s3://kl-product-images-x7k2/\` work?`, options: [
      { text: 'No: ListBucket acts on the bucket ARN (without /*), so this statement never matches', correct: true, why: 'Bucket-level actions (ListBucket) need arn:aws:s3:::bucket; object-level actions (GetObject) need arn:aws:s3:::bucket/*.' },
      { text: 'Yes: the wildcard covers everything in the bucket', correct: false, why: 'The wildcard matches object ARNs, not the bucket ARN itself.' },
      { text: 'Yes, but only over HTTPS', correct: false, why: 'Transport is not the issue; the resource ARN does not match.' }
    ] },
    { type: 'fill', prompt: `Complete the condition that denies any S3 request made without HTTPS:\n\n\`"Condition": { "___": { "aws:SecureTransport": "___" } }\``, answers: [['Bool'], ['false']], explain: 'aws:SecureTransport is a boolean key; Deny when it is false.' },
    { type: 'widget', widget: 'iam-eval', preset: 'condition-sourceip', prompt: `Open the preset, predict the decision for a request from 49.36.10.20 and from the office range, then run it. Which statement decides each case?`, model: 'Requests from outside the office CIDR match the Deny with NotIpAddress and are explicitly denied; requests from inside skip that Deny and are allowed by the Allow statement.' }
  ],
  mistakes: [
    { mistake: `Using the object ARN (\`bucket/*\`) for \`s3:ListBucket\`, or the bucket ARN for \`s3:GetObject\`.`, fix: `Check the resource type each action supports in the Service Authorization Reference: ListBucket → bucket ARN; Get/PutObject → object ARN.` },
    { mistake: `Putting a group in a resource policy's Principal element.`, fix: `Groups are not principals. Name users, roles, accounts or services; attach policies to groups instead.` },
    { mistake: `Using StringEquals with a value that contains * and expecting a wildcard match.`, fix: `Only the *Like operators (StringLike, ArnLike) treat * and ? as wildcards.` },
    { mistake: `Omitting "Version": "2012-10-17".`, fix: `Without it the old 2008 language applies and policy variables like \${aws:username} are treated as literal text.` },
    { mistake: `Allow with NotAction "iam:*" to mean "everything except IAM".`, fix: `It allows every other action in every service. Use NotAction only in Deny statements, or list the actions you want.` }
  ],
  production: [
    `Production teams keep policies in code (CloudFormation or CDK, Module 11) as customer managed policies, reviewed in pull requests like application code. They prefer narrow, purpose-named policies (\`kl-orders-writer\`) over broad AWS managed ones, and use IAM Access Analyzer to generate a least-privilege policy from real CloudTrail activity once a service has run for a while.

Size limits shape design: a customer managed policy can hold 6,144 characters (whitespace excluded) and an identity can have a limited number of managed policies attached, so large estates move towards **attribute-based access control (ABAC)**: tag principals and resources (\`project=kiranaloop\`, \`store=ST-PUN-0042\`) and write a few policies that compare \`aws:PrincipalTag\` with \`aws:ResourceTag\`. Security reviews also look for statements that allow \`iam:PassRole\` with \`"Resource": "*"\`, which lets a principal hand any role to a service and escalate privileges.`
  ],
  deeper: [
    `### Multi-valued keys and the empty-set trap
\`aws:TagKeys\` (the tag keys in a request) can hold several values. \`ForAllValues:StringEquals\` with an allowed list means "every key in the request is in my list", and it is **true when the request has no tags at all**. If you need "tags must be present and all allowed", combine it with a \`Null\` check (\`"Null": {"aws:TagKeys": "false"}\`) or a \`ForAnyValue\` condition on a required key.

### Service-specific condition keys
Beyond global keys, services define their own: \`s3:prefix\` and \`s3:x-amz-server-side-encryption\`, \`dynamodb:LeadingKeys\` (restrict access to items whose partition key matches, for example the caller's store), \`ec2:InstanceType\`, \`kms:EncryptionContext:…\`. They appear in the Service Authorization Reference next to each action.

### Principal formats in resource policies
\`"Principal": "*"\` means anyone, including anonymous users, so it is almost always paired with conditions (\`aws:PrincipalOrgID\`, \`aws:SourceVpce\`). An account principal (\`"AWS": "111122223333"\` or its root ARN) delegates to that account, whose identity policies then decide. A role ARN as principal is resolved to the role's unique ID when you save the policy, which is why deleting and recreating a role with the same name breaks resource policies that named it.`
  ],
  interview: {
    answer: `An IAM policy is a JSON document of statements. Each statement has an effect, allow or deny, the actions it covers, the resource ARNs, and optional conditions on the request context such as aws:SecureTransport, aws:SourceIp or aws:PrincipalOrgID. AWS builds a request context with the principal, action, resource and environment, and checks it against every applicable policy. Within a condition block, different keys are ANDed and multiple values for one key are ORed. I keep my own permissions in customer managed policies in code, scope resources to exact ARNs, and remember that bucket-level and object-level S3 actions need different ARNs.`,
    followups: [
      { q: 'What is the difference between StringEquals and StringLike?', a: 'StringLike treats * and ? as wildcards; StringEquals compares exactly. Using * with StringEquals matches only a literal asterisk.' },
      { q: 'When would you use an inline policy?', a: 'When the permissions must never be reused and should be deleted with the identity, a strict one-to-one relationship. Otherwise customer managed policies are easier to review and version.' }
    ]
  },
  recall: {
    line: 'Statement = Effect + Action + Resource (+ Condition); keys AND, values OR; anything not allowed is denied.',
    cards: [
      { front: 'Which elements can only appear in resource-based policies?', back: 'Principal and NotPrincipal (trust policies are resource policies on roles).' },
      { front: 'In a condition block, how are multiple keys and multiple values combined?', back: 'Different keys and operators: AND. Multiple values for one key: OR.' },
      { front: 'Why must policies include "Version": "2012-10-17"?', back: 'Without it, the 2008 language applies and policy variables such as ${aws:username} are not substituted.' },
      { front: 'Which ARN does s3:ListBucket need?', back: 'The bucket ARN, arn:aws:s3:::bucket (no /*). Object actions need arn:aws:s3:::bucket/*.' }
    ]
  },
  quick: [
    { id: 'm02-l1-q1', type: 'single', stem: 'Which of these can never be a principal in a resource-based policy?', options: [
      { text: 'An IAM group', correct: true, why: 'Groups only hold users for policy attachment; they are not principals.' },
      { text: 'An IAM role', correct: false, why: 'Roles (and role sessions) are principals.' },
      { text: 'An AWS service such as cloudtrail.amazonaws.com', correct: false, why: 'Service principals appear in bucket and key policies all the time.' }
    ] },
    { id: 'm02-l1-q2', type: 'multi', stem: 'A condition block contains StringEquals on aws:RequestedRegion with values ["ap-south-1", "ap-south-2"] and Bool on aws:SecureTransport "true". Which requests match? Choose two.', options: [
      { text: 'An HTTPS call to ap-south-1', correct: true, why: 'Region is one of the values (OR) and HTTPS is true (AND).' },
      { text: 'An HTTPS call to ap-south-2', correct: true, why: 'Same reasoning for the second Region value.' },
      { text: 'A plain HTTP call to ap-south-1', correct: false, why: 'The SecureTransport condition fails.' },
      { text: 'An HTTPS call to us-east-1', correct: false, why: 'The Region is not in the list.' }
    ] },
    { id: 'm02-l1-q3', type: 'short', stem: 'Name the reference that lists every action, resource type and condition key for each AWS service.', accept: ['Service Authorization Reference', 're:service authori[sz]ation reference'], explain: 'The Service Authorization Reference is the source of truth for what each action supports.' }
  ],
  refs: [
    { title: 'IAM JSON policy element reference', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements.html' },
    { title: 'IAM JSON policy elements: Condition operators', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_elements_condition_operators.html' },
    { title: 'Service Authorization Reference', url: 'https://docs.aws.amazon.com/service-authorization/latest/reference/reference.html' }
  ]
}]);
