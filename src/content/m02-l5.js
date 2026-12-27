COURSE.addLessons('m02', [{
  id: 'm02-l5',
  num: '2.5',
  title: 'Troubleshooting AccessDenied',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m02-l2', 'm02-l3'],
  exam: ['1.1'],
  simple: `An AccessDenied error is AWS telling you which principal tried which action on which resource, and usually which kind of policy stopped it. Read the message carefully, confirm the identity, find the event in CloudTrail, then check the policy types in evaluation order. With a fixed routine you can find the cause in minutes instead of guessing.`,
  analogy: {
    text: `A rejected order at a distributor comes back with a reason code: "credit limit", "store not approved for this product", "warehouse closed". You do not resend the order louder; you read the code, look up the store's account, and fix the one rule that blocked it.`,
    limit: `Unlike a reason code, an AccessDenied message sometimes cannot say everything (for security, cross-account denials reveal less), so you still need CloudTrail and the simulator to confirm.`
  },
  how: [
    `### Step 1: read the whole message
Current AccessDenied messages follow a pattern:

\`User: <principal ARN> is not authorized to perform: <action> on resource: <resource ARN> because no identity-based policy allows the <action> action\`

or, for an explicit deny, \`… with an explicit deny in a <policy type>\`, where the policy type is one of identity-based policy, resource-based policy, permissions boundary, session policy, service control policy, resource control policy or role trust policy. For some explicit denies the message also gives the **ARN of the policy** that denied. Four facts come straight out of it:

1. **Who**: is that the principal you expected? A Lambda function using the wrong role, or a CLI using the wrong profile, explains many errors.
2. **What and where**: the exact action and resource ARN (check the ARN shape: bucket vs object, the right Region and account).
3. **Explicit or implicit**: "explicit deny" means a Deny statement matched; "no … policy allows" means a grant is missing or a limit leaves the action out.
4. **Which policy type**: go straight to that layer.

### Step 2: confirm the identity
Run \`aws sts get-caller-identity\` in the same environment (same shell, same container, same Lambda via a log line). Wrong profile, an unexpected \`AWS_PROFILE\`, expired \`aws login\` session or a container picking credentials from the instance role are common surprises.

### Step 3: find the event in CloudTrail
Management events appear in **event history** within minutes. Filter by event name or by username, open the event and read \`userIdentity\` (the real principal and how it authenticated), \`eventSource\` and \`eventName\`, \`errorCode\` and \`errorMessage\`, \`requestParameters\`, \`sourceIPAddress\` and \`vpcEndpointId\`. Data events (for example S3 GetObject) appear only if a trail records them.

### Step 4: test the policies
- **IAM policy simulator** (console or \`aws iam simulate-principal-policy\`): evaluates the principal's real attached policies against an action, resource and context values, and shows which statement matched. Note its limits: it includes SCPs only when the account is a member of an organisation (and never shows which SCP statement matched), it does not support RCPs at all, and it uses a resource policy only when you supply it (the console can fetch it for S3 buckets, SQS queues, SNS topics and Glacier vaults).
- **IAM Access Analyzer** helps around the edges: *policy validation* finds errors and risky patterns as you write; *external and internal access analysers* list resources and roles reachable from outside your account or organisation; *unused access* findings show permissions nobody uses (a paid feature); *policy generation* builds a least-privilege policy from CloudTrail history; *custom policy checks* answer "does this change grant new access?" in pipelines.

### The ten most common causes
1. The wrong principal (profile, role, credentials chain).
2. A missing Allow in the identity policy, or the wrong resource ARN shape (bucket vs object, missing \`/*\`).
3. An explicit Deny somewhere (SCP Region rule, bucket policy, boundary).
4. A permissions boundary or session policy that leaves the action out.
5. Cross-account: only one side allows (lesson 2.2).
6. KMS: the key policy or a grant does not allow the principal to use the key (S3 or Secrets Manager then fails with a KMS-flavoured AccessDenied; lesson 2.6).
7. A condition that fails: \`aws:SourceIp\` seen through a VPC endpoint, \`aws:SecureTransport\` false, \`aws:RequestedRegion\`, missing MFA or tags.
8. A trust policy that does not trust the caller (\`sts:AssumeRole\` denied).
9. An S3 bucket with Block Public Access or Object Ownership settings that ignore an ACL you expected to work.
10. Eventual consistency: a policy changed seconds ago has not propagated yet.`,
    { type: 'diagram', id: 'm02-l5-d1', title: 'A ten-minute AccessDenied routine',
      desc: 'Five steps in sequence: read the whole message (who, what, where, explicit or implicit, policy type); confirm the identity with get-caller-identity in the same environment; find the event in CloudTrail and read userIdentity, errorCode and errorMessage; test with the policy simulator and IAM Access Analyzer; then fix the one policy layer that caused it and retest. A side branch notes KMS: if the resource is encrypted with a customer managed key, check the key policy too.',
      w: 6, h: 2,
      nodes: [
        { id: 'read', label: 'Read the message', sub: 'who · what · where · type', icon: 'log', at: [0, 0] },
        { id: 'who', label: 'Confirm identity', sub: 'get-caller-identity', icon: 'user', at: [1, 0] },
        { id: 'trail', label: 'Find the event', sub: 'CloudTrail', icon: 'trace', at: [2, 0] },
        { id: 'sim', label: 'Test policies', sub: 'simulator · Access Analyzer', icon: 'shield', at: [3, 0] },
        { id: 'fix', label: 'Fix one layer, retest', icon: 'lock', at: [4, 0], tone: 'ok' },
        { id: 'kms', label: 'Encrypted? Check the KMS key policy', icon: 'key', at: [3, 1], tone: 'accent' }
      ],
      edges: [ { from: 'read', to: 'who' }, { from: 'who', to: 'trail' }, { from: 'trail', to: 'sim' }, { from: 'sim', to: 'fix' }, { from: 'sim', to: 'kms', style: 'dashed' } ] }
  ],
  examples: [
    {
      title: 'Pull the four facts out of an AccessDenied message',
      intro: `These are realistic messages in the documented formats (written for this course, not captured from an account). A few lines of bash and sed turn each into the facts you need.`,
      tabs: [
        { label: 'bash', lang: 'bash', code: `cat > errors.txt <<'EOF'
User: arn:aws:sts::111122223333:assumed-role/kl-app-role/kl-place-order is not authorized to perform: dynamodb:PutItem on resource: arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders because no identity-based policy allows the dynamodb:PutItem action
User: arn:aws:iam::111122223333:user/purvam is not authorized to perform: ec2:RunInstances on resource: arn:aws:ec2:us-west-2:111122223333:instance/* with an explicit deny in a service control policy
User: arn:aws:sts::111122223333:assumed-role/kl-github-deploy/GitHubActions is not authorized to perform: s3:PutObject on resource: arn:aws:s3:::kl-storefront-x7k2/index.html because no permissions boundary allows the s3:PutObject action
EOF
while IFS= read -r line; do
  who=$(sed -E 's/^User: ([^ ]+) is not.*/\\1/' <<< "$line")
  what=$(sed -E 's/.*to perform: ([^ ]+) .*/\\1/' <<< "$line")
  kind=$(grep -q 'explicit deny' <<< "$line" && echo explicit || echo implicit)
  layer=$(sed -E 's/.*(explicit deny in an? |because no )([a-z -]+policy|permissions boundary).*/\\2/' <<< "$line")
  printf 'who=%s\\n  action=%s  %s deny  layer=%s\\n' "\${who##*/}" "$what" "$kind" "$layer"
done < errors.txt`, run: { id: 'm02-l5-parse', env: 'bash' } }
      ],
      after: `Three errors, three different places to look: the app role's identity policy, an SCP that blocks us-west-2, and the permissions boundary on the deploy role. Guessing would have taken much longer.`
    },
    {
      title: 'Find the failing calls in a CloudTrail event',
      intro: `A CloudTrail record for a denied call (a sample written for the course in CloudTrail's JSON shape) and the jq filter you would use on events downloaded from event history or a trail.`,
      tabs: [
        { label: 'event.json', lang: 'json', file: 'event.json', code: `{ "Records": [
  { "eventTime": "2026-12-23T10:41:07Z", "eventSource": "dynamodb.amazonaws.com", "eventName": "PutItem",
    "awsRegion": "ap-south-1", "sourceIPAddress": "lambda.amazonaws.com",
    "userIdentity": { "type": "AssumedRole", "arn": "arn:aws:sts::111122223333:assumed-role/kl-app-role/kl-place-order",
      "sessionContext": { "sessionIssuer": { "arn": "arn:aws:iam::111122223333:role/kl-app-role" } } },
    "errorCode": "AccessDenied",
    "errorMessage": "User: arn:aws:sts::111122223333:assumed-role/kl-app-role/kl-place-order is not authorized to perform: dynamodb:PutItem on resource: arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders because no identity-based policy allows the dynamodb:PutItem action",
    "requestParameters": { "tableName": "kl-orders" } },
  { "eventTime": "2026-12-23T10:41:09Z", "eventSource": "dynamodb.amazonaws.com", "eventName": "GetItem",
    "awsRegion": "ap-south-1", "sourceIPAddress": "lambda.amazonaws.com",
    "userIdentity": { "type": "AssumedRole", "arn": "arn:aws:sts::111122223333:assumed-role/kl-app-role/kl-place-order" },
    "requestParameters": { "tableName": "kl-orders" } } ] }` },
        { label: 'jq', lang: 'bash', code: `jq -r '.Records[] | select(.errorCode == "AccessDenied" or .errorCode == "AccessDeniedException")
  | [.eventTime, .userIdentity.sessionContext.sessionIssuer.arn // .userIdentity.arn, .eventSource + ":" + .eventName, .requestParameters.tableName]
  | @tsv' event.json`, run: { id: 'm02-l5-trail', env: 'bash' } }
      ],
      after: `The \`sessionIssuer\` ARN is the role behind the session: that is the identity whose policies you fix. In a real investigation you would run the same filter over files from the trail's S3 bucket, or use CloudTrail Lake with SQL.`
    },
    {
      title: 'Ask the simulator which statement decides',
      intro: `\`simulate-principal-policy\` evaluates the role's real attached policies. Here kl-app-role has an inline policy with an Allow for reads and a Deny for deletes (AWS Emulator's implementation; use the IAM policy simulator in your account).`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws iam simulate-principal-policy \\
  --policy-source-arn arn:aws:iam::000000000000:role/kl-app-role \\
  --action-names dynamodb:Query dynamodb:PutItem dynamodb:DeleteItem \\
  --resource-arns arn:aws:dynamodb:ap-south-1:000000000000:table/kl-orders \\
  --query 'EvaluationResults[].[EvalActionName,EvalDecision,join(\`,\`,MatchedStatements[].SourcePolicyId)]' --output text`,
          run: { id: 'm02-l5-simulate', env: 'emulator', transcript: true, setup: `aws iam create-role --role-name kl-app-role --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' >/dev/null
aws iam put-role-policy --role-name kl-app-role --policy-name orders --policy-document '{"Version":"2012-10-17","Statement":[{"Sid":"ReadOrders","Effect":"Allow","Action":["dynamodb:GetItem","dynamodb:Query"],"Resource":"arn:aws:dynamodb:ap-south-1:000000000000:table/kl-orders"},{"Sid":"NoDeletes","Effect":"Deny","Action":"dynamodb:DeleteItem","Resource":"*"}]}'` } }
      ],
      after: `Query is allowed by the inline policy \`orders\`; PutItem is an implicit deny with no matching statement (add an Allow); DeleteItem is an explicit deny from the same policy (an Allow will never fix it).`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `The message says: \`… is not authorized to perform: s3:GetObject on resource: arn:aws:s3:::kl-invoices-x7k2/invoices/ORD-2026-000187.pdf with an explicit deny in a resource-based policy\`. Where do you look first?`, options: [
      { text: 'The bucket policy of kl-invoices-x7k2, for a Deny statement that matches (often aws:SecureTransport or aws:SourceVpce)', correct: true, why: 'The message names an explicit deny in a resource-based policy, and the bucket policy is the resource policy here.' },
      { text: 'The role\'s identity policy, to add s3:GetObject', correct: false, why: 'An added Allow cannot override an explicit Deny.' },
      { text: 'The KMS key policy', correct: false, why: 'A KMS denial would name kms:Decrypt; this message is about s3:GetObject in the bucket policy.' }
    ] },
    { type: 'order', prompt: `Put the AccessDenied routine in order.`, items: ['Read the whole message: principal, action, resource, explicit or implicit, policy type', 'Confirm the identity with aws sts get-caller-identity in the same environment', 'Find the event in CloudTrail and read userIdentity, errorCode and requestParameters', 'Test with the policy simulator and IAM Access Analyzer', 'Change one policy layer and retest'], explain: 'Each step narrows the search. Changing several policies at once makes it impossible to know what fixed it, and often grants too much.' },
    { type: 'command', prompt: `Write the CLI command that simulates whether the role arn:aws:iam::111122223333:role/kl-app-role may call dynamodb:PutItem on the table kl-orders in ap-south-1.`, accept: ['re:^aws iam simulate-principal-policy --policy-source-arn arn:aws:iam::111122223333:role/kl-app-role --action-names dynamodb:PutItem --resource-arns arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders( --query .+)?( --output \\w+)?$'], model: 'aws iam simulate-principal-policy --policy-source-arn arn:aws:iam::111122223333:role/kl-app-role --action-names dynamodb:PutItem --resource-arns arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders', explain: 'simulate-principal-policy uses the policies actually attached to the role; simulate-custom-policy tests policies you paste in.' },
    { type: 'widget', widget: 'iam-eval', preset: 'secure-transport', prompt: `A store's mobile app gets AccessDenied on invoices only when it uses an old HTTP endpoint. Reproduce it in the evaluator and explain the fix.`, model: 'The bucket policy denies any request where aws:SecureTransport is false. The fix is in the client: use HTTPS. The Deny is correct and should stay.' }
  ],
  mistakes: [
    { mistake: `Granting AdministratorAccess "to see if that fixes it".`, fix: `It hides the cause and may not even help (an explicit Deny or SCP still wins). Follow the routine and change one layer.` },
    { mistake: `Ignoring the principal in the message.`, fix: `Check it first: a Lambda function on the wrong execution role, or a shell on the wrong profile, is the cause surprisingly often.` },
    { mistake: `Expecting the policy simulator to include RCPs and every resource policy.`, fix: `Know its limits: it evaluates SCPs only for organisation members and RCPs never, so confirm RCPs with your platform team or the Organizations console, and resource policies on the resource itself.` },
    { mistake: `Retrying immediately after changing a policy and concluding the change did not work.`, fix: `IAM changes are eventually consistent; wait a few seconds and retry.` },
    { mistake: `Looking only at IAM when the resource is encrypted.`, fix: `For S3 objects, secrets or tables with a customer managed KMS key, the principal also needs permission in the key policy (or a grant) to use the key.` }
  ],
  production: [
    `On-call engineers keep this routine as a runbook. Teams make it faster by logging \`get-caller-identity\` at service start-up (so the role is visible in logs), giving roles and sessions meaningful names (\`kl-place-order\` rather than a random ID), and keeping policies in code so the "which policy changed?" question is a Git diff.

Access Analyzer earns its place in pipelines: policy validation and *custom policy checks* fail a pull request that would grant new public or cross-account access, and external access findings are reviewed weekly. Unused access findings (a paid feature) drive regular clean-ups of permissions nobody uses. When the denial comes from an SCP or RCP, the fix is a conversation with the platform team, not a workaround: guardrails exist on purpose.`
  ],
  deeper: [
    `### Why cross-account denials say less
When the denial happens in another account's policies, AWS avoids revealing that account's policy details to the caller. Messages may omit the policy ARN or say less about which layer denied. The resource owner can see the full picture in their own CloudTrail.

### Encoded authorisation messages
Some services (notably EC2) return an **encoded authorization message** with the error. \`aws sts decode-authorization-message --encoded-message <text>\` (which itself needs \`sts:DecodeAuthorizationMessage\`) decodes it into JSON that lists the matched statements and the context, which is gold during debugging.

### Testing changes before they ship
Access Analyzer's \`check-no-new-access\` compares a new policy with the current one and reports whether it grants anything new; \`check-access-not-granted\` fails if a policy would allow listed sensitive actions (for example \`iam:PassRole\` or \`s3:DeleteBucket\`). Both run in CI without deploying anything.`
  ],
  interview: {
    answer: `I start with the full message, because it tells me the principal, the action, the resource ARN, whether it was an explicit deny, and usually which policy type denied. Then I confirm the identity with get-caller-identity in the same environment, since a wrong profile or role is common. Next I find the event in CloudTrail and read userIdentity and the error. Then I test with the IAM policy simulator, and I check the layers in evaluation order: explicit denies, SCPs and RCPs, the resource policy, the identity policy, the boundary, the session policy, and for encrypted objects the KMS key policy. I fix one layer at a time and retest, never by adding administrator access.`,
    followups: [
      { q: 'A user gets AccessDenied on s3:GetObject but their policy allows it. What next?', a: 'Check the object ARN shape and Region, an explicit deny in the bucket policy (for example a VPC endpoint or HTTPS condition), the object being encrypted with a KMS key the user cannot use, SCPs, and whether the object owner is another account with ACLs disabled.' },
      { q: 'What does IAM Access Analyzer add?', a: 'Policy validation while writing, findings for resources and roles reachable from outside the account or organisation, unused-access findings, policy generation from CloudTrail, and custom checks for pipelines.' }
    ]
  },
  recall: {
    line: 'Read the message, confirm the identity, find the CloudTrail event, simulate, fix one layer; remember KMS and conditions.',
    cards: [
      { front: 'Four facts in an AccessDenied message', back: 'Who (principal ARN), what (action), where (resource ARN), and explicit vs implicit with the policy type.' },
      { front: 'Which CloudTrail field identifies the role behind a session?', back: 'userIdentity.sessionContext.sessionIssuer.arn.' },
      { front: 'simulate-principal-policy vs simulate-custom-policy', back: 'Principal: uses the identity\'s attached policies. Custom: tests policies you supply.' },
      { front: 'Name three Access Analyzer capabilities', back: 'Policy validation, external/internal access findings, unused access findings, policy generation from CloudTrail, custom policy checks (any three).' }
    ]
  },
  quick: [
    { id: 'm02-l5-q1', type: 'single', stem: 'The error ends with "because no permissions boundary allows the s3:PutObject action". What fixes it?', options: [
      { text: 'Add s3:PutObject (for that resource) to the boundary policy, if the boundary\'s owner agrees', correct: true, why: 'The boundary is the layer that leaves the action out.' },
      { text: 'Add s3:PutObject to the identity policy', correct: false, why: 'The identity policy may already allow it; the boundary still caps it.' },
      { text: 'Remove the bucket policy', correct: false, why: 'The message points at the boundary, not the bucket policy.' }
    ] },
    { id: 'm02-l5-q2', type: 'multi', stem: 'Which are common causes of AccessDenied even when the identity policy looks right? Choose three.', options: [
      { text: 'An explicit Deny in an SCP', correct: true, why: 'Guardrails override identity grants.' },
      { text: 'A KMS key policy that does not allow the principal to use the key', correct: true, why: 'Encrypted resources need key permissions too.' },
      { text: 'A condition such as aws:SourceIp failing because traffic arrives through a VPC endpoint', correct: true, why: 'Through a VPC endpoint the request has no public source IP to match.' },
      { text: 'The resource being in the same account', correct: false, why: 'Same account makes it simpler, not harder.' }
    ] },
    { id: 'm02-l5-q3', type: 'short', stem: 'Which STS command decodes the encoded authorization message that EC2 returns with an AccessDenied?', accept: ['aws sts decode-authorization-message', 'sts decode-authorization-message', 'decode-authorization-message'], explain: 'It reveals the matched statements and context; the caller needs sts:DecodeAuthorizationMessage.' }
  ],
  refs: [
    { title: 'Troubleshoot access denied error messages (IAM User Guide)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/troubleshoot_access-denied.html' },
    { title: 'Testing IAM policies with the IAM policy simulator', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_testing-policies.html' },
    { title: 'Using AWS IAM Access Analyzer', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/what-is-access-analyzer.html' }
  ]
}]);
