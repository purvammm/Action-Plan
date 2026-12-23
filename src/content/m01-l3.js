COURSE.addLessons('m01', [{
  id: 'm01-l3',
  num: '1.3',
  title: 'AWS as an API',
  minutes: 60,
  label: 'Core',
  prereqs: ['m01-l1'],
  exam: ['1.1', '2.1'],
  simple: `Everything you do on AWS, whether in the console, the CLI, an SDK or CDK, becomes an HTTPS request to a service endpoint. Each request is signed with your credentials so AWS can check who sent it and that nobody changed it, then IAM decides whether it is allowed. Knowing this explains most errors you will meet: bad signatures, missing permissions, limits and throttling.`,
  analogy: {
    text: `KiranaLoop stores order stock through a distributor's order system. Every order form carries the store's ID and a signature, and the distributor checks the signature, then the store's credit limit, before packing anything. If one store sends hundreds of forms a minute, the counter asks it to slow down and resend later.`,
    limit: `A real signature on paper can be copied; an AWS request signature covers the exact contents and the time, so a captured request cannot be altered and stops being accepted after a few minutes.`
  },
  how: [
    `### One API behind every tool
The AWS Management Console is a web application that calls the same public APIs you can call yourself. The CLI, the SDK for Java 2.x, CloudFormation and CDK do the same. That has three practical consequences:

- **Anything you can click, you can script**, and most teams script it (Module 11) so environments can be rebuilt.
- **Every call can be audited.** CloudTrail records management API calls whichever tool made them (lesson 1.5).
- **Every call is authorised the same way.** A console user and a pipeline role pass through the same IAM evaluation (Module 2).

### Endpoints
Each service has an HTTPS endpoint per Region, such as \`dynamodb.ap-south-1.amazonaws.com\` or \`sqs.ap-south-1.amazonaws.com\`. A few services are global (IAM's endpoint is \`iam.amazonaws.com\`). The SDKs build the endpoint from the service and the Region you configure; you can override it with \`--endpoint-url\` or the \`AWS_ENDPOINT_URL\` variable, which is exactly how AWS Emulator receives your requests on your laptop.

### ARNs: the name of everything
An Amazon Resource Name (ARN) identifies a resource uniquely across AWS:

\`arn:partition:service:region:account-id:resource\`

| Resource | ARN | Notes |
|---|---|---|
| DynamoDB table | \`arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders\` | Regional, in one account |
| IAM role | \`arn:aws:iam::111122223333:role/kl-app-role\` | IAM is global: the Region field is empty |
| S3 bucket | \`arn:aws:s3:::kl-invoices-x7k2\` | Bucket names are global: no Region or account |
| S3 object | \`arn:aws:s3:::kl-invoices-x7k2/ST-PUN-0042/ORD-2026-000187.pdf\` | Object key after the slash |

You will write ARNs in every IAM policy, so learn to read them at a glance. Wildcards (\`*\`) are allowed in policies, not in API calls.`,
    `### Signature Version 4 in one picture
A request is signed with **Signature Version 4 (SigV4)**. Your credentials are an access key ID (public, like a username) and a secret access key (never sent over the wire); temporary credentials add a session token. The SDK:

1. Builds a **canonical request**: the method, path, query string, selected headers (always \`host\` and \`x-amz-date\`) and a SHA-256 hash of the body.
2. Builds a **string to sign** from the algorithm name, the timestamp, the *credential scope* (date/Region/service/\`aws4_request\`) and the hash of the canonical request.
3. Derives a **signing key** from your secret key with a chain of HMAC-SHA256 operations over the date, the Region and the service. The key is valid only for that day, Region and service.
4. Computes the **signature** and sends it in the \`Authorization\` header with your access key ID and the list of signed headers.

AWS repeats the same calculation with its copy of your secret. If anything differs (a header, the body, the time by more than about five minutes), the request fails with \`SignatureDoesNotMatch\` or \`RequestTimeTooSkewed\`. Authentication passed? Only then does IAM evaluate whether the action is **allowed** (authorisation, Module 2).`,
    { type: 'diagram', kind: 'sequence', id: 'm01-l3-d1', title: 'What happens when you run one CLI command',
      desc: 'Five participants: the AWS CLI on your laptop, the Regional service endpoint, the authentication step, IAM authorisation and the service itself. The CLI signs the request with SigV4 using a key derived from the secret key, the date, the Region and the service, and sends it over HTTPS. The endpoint checks the signature and the time; on success IAM evaluates the policies for that principal, action and resource; if allowed the service performs the action and returns a response, which the CLI prints. If the service is busy it may return a throttling error and the SDK retries with exponential backoff.',
      actors: ['AWS CLI (laptop)', 'Service endpoint', 'Authentication (SigV4)', 'IAM authorisation', 'Service'],
      steps: [
        { from: 0, to: 0, label: 'Sign: canonical request → string to sign → signature' },
        { from: 0, to: 1, label: 'HTTPS request + Authorization header' },
        { from: 1, to: 2, label: 'Recompute signature, check time' },
        { from: 2, to: 3, label: 'Who: principal, action, resource, context' },
        { from: 3, to: 4, label: 'Allowed: perform the action' },
        { from: 4, to: 0, label: 'Response (or ThrottlingException → retry with backoff)', style: 'dashed' }
      ] },
    `### Quotas, throttling and retries
**Service Quotas** are per-account, per-Region limits: how many vCPUs of On-Demand instances you may run, how many VPCs you may create, how many requests per second an API accepts. Many quotas are adjustable through the Service Quotas console or API; new accounts often start low. Raise the quotas KiranaLoop will need **before** the Diwali sale, not during it.

When you exceed a request rate, the API answers with a throttling error (names vary: \`ThrottlingException\`, \`RequestLimitExceeded\`, \`TooManyRequestsException\`, HTTP 429 or 503). The SDKs and the CLI retry throttling and transient errors automatically with **exponential backoff and jitter**: wait a little, then a little more, with randomness so that many clients do not retry in step. You choose the behaviour with the *retry mode* (\`standard\`, or \`adaptive\`, which also slows the client down when it sees throttling) and the maximum attempts, through \`AWS_RETRY_MODE\` and \`AWS_MAX_ATTEMPTS\`, the config file, or client settings in the SDK.

A retried "create" could create twice. APIs that create things accept an **idempotency token** (\`ClientToken\` in EC2 \`RunInstances\`, \`ClientRequestToken\` in many others): the same token means "the same request", so a retry returns the original result instead of a duplicate. You will build the same idea into KiranaLoop's order API in Module 8.

### Eventual consistency of the control plane
The **control plane** is the API that creates and changes resources; the **data plane** is the API that uses them (reading an object, putting an item). Control-plane changes can take a moment to be visible everywhere. A newly created IAM role may not be assumable for a few seconds; an instance you just launched may not appear in the next \`describe\` call. Scripts should use **waiters** (\`aws ec2 wait instance-running\`, \`aws cloudformation wait stack-create-complete\`) or retry politely, never assume instant visibility.`
  ],
  examples: [
    {
      title: 'Who am I, and what does a signed request look like?',
      intro: `Against AWS Emulator, ask STS who you are, then list buckets with \`--debug\` and keep only the signing headers. The signature itself is replaced with \`<redacted>\` before printing.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws sts get-caller-identity
aws s3api list-buckets --debug 2>&1 \\
  | grep -oE "'(Authorization|X-Amz-Date)': b?'[^']*'" \\
  | sed -E 's/Signature=[0-9a-f]+/Signature=<redacted>/' | head -2`, run: { id: 'm01-l3-sigv4', env: 'emulator', transcript: true } }
      ],
      after: `The identity shows account 000000000000 (the emulator's single account) and an ARN. The Authorization header shows the algorithm (AWS4-HMAC-SHA256), the credential scope (access key ID / date / ap-south-1 / s3 / aws4_request), the signed headers and the signature. The X-Amz-Date header is the timestamp that limits how long the request stays valid.`
    },
    {
      title: 'Read any ARN',
      intro: `A small parser makes the six fields visible. Notice which ARNs leave the Region or the account empty.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `arns = [
    "arn:aws:dynamodb:ap-south-1:111122223333:table/kl-orders",
    "arn:aws:iam::111122223333:role/kl-app-role",
    "arn:aws:s3:::kl-invoices-x7k2/ST-PUN-0042/ORD-2026-000187.pdf",
    "arn:aws:lambda:ap-south-1:111122223333:function:kl-place-order",
]
print(f"{'service':<10}{'region':<12}{'account':<14}resource")
for arn in arns:
    _, partition, service, region, account, resource = arn.split(":", 5)
    print(f"{service:<10}{region or '-':<12}{account or '-':<14}{resource}")`, run: { id: 'm01-l3-arn', env: 'python' } }
      ],
      after: `Splitting on the first five colons only (\`split(":", 5)\`) matters: Lambda ARNs and some others contain more colons inside the resource part.`
    },
    {
      title: 'Check a quota before you need it',
      intro: `The quota code L-1216C47A is "Running On-Demand Standard (A, C, D, H, I, M, R, T, Z) instances", measured in vCPUs. Before a load test or a sale, check it in each Region you use.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A \\
  --query 'Quota.{Name:QuotaName,Value:Value,Adjustable:Adjustable,Unit:Unit}'`, run: { id: 'm01-l3-quota', env: 'emulator', transcript: true } }
      ],
      after: `In a real account the value for a new account may be lower than you expect. \`request-service-quota-increase\` asks for more; approval can take hours or days, which is why you check early.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `Which fields are empty in the ARN of an S3 **bucket**?`, options: [
      { text: 'Region and account ID', correct: true, why: 'Bucket names are globally unique, so S3 bucket and object ARNs leave both fields empty: arn:aws:s3:::bucket-name.' },
      { text: 'Only the Region', correct: false, why: 'That pattern belongs to IAM (global service, but in one account).' },
      { text: 'None', correct: false, why: 'Compare with a DynamoDB table ARN, which has both.' }
    ] },
    { type: 'fill', prompt: `Complete the ARN of KiranaLoop's orders table in account 111122223333 in Mumbai: arn:aws:___:___:111122223333:table/kl-orders`, answers: [['dynamodb'], ['ap-south-1']], explain: 'Service first, then the Region code. The resource part for DynamoDB is table/<name>.' },
    { type: 'command', prompt: `Write the AWS CLI command that tells you which principal and account your current credentials belong to.`, accept: ['aws sts get-caller-identity', 're:^aws sts get-caller-identity( --output (json|text|table))?( --profile \\S+)?$'], model: 'aws sts get-caller-identity', explain: 'It needs no permissions and is the first thing to run when a command behaves unexpectedly: it shows the account, the user or role ARN and the user ID.' },
    { type: 'predict', prompt: `A deployment script creates 200 tags in a tight loop and starts failing with ThrottlingException. With the CLI's standard retry mode left at its default, what is the best first fix?`, options: [
      { text: 'Slow the script down and batch the calls (one request per resource with many tags), and let the CLI retry with backoff', correct: true, why: 'Throttling means the request rate is too high: fewer, larger requests plus backoff solves it; adaptive retry mode can also help.' },
      { text: 'Retry immediately in a loop until it works', correct: false, why: 'Immediate retries make throttling worse for everyone using that API in the account.' },
      { text: 'Open a quota increase for the tagging API and wait', correct: false, why: 'Some rate quotas cannot be raised; fix the client behaviour first.' }
    ] }
  ],
  mistakes: [
    { mistake: `Hard-coding \`arn:aws:\` everywhere.`, fix: `Use the partition from context in templates (\`\${AWS::Partition}\` in CloudFormation, \`Aws.PARTITION\` in CDK), so code also works in other partitions.` },
    { mistake: `"SignatureDoesNotMatch" or "RequestTimeTooSkewed" after the laptop wakes from sleep.`, fix: `WSL 2's clock can drift. Resynchronise it (for example \`sudo hwclock -s\`) and retry; also check that the secret key was pasted without spaces.` },
    { mistake: `Writing retry loops without backoff, or disabling SDK retries.`, fix: `Keep the SDK's retries (standard or adaptive mode) with a sensible maximum, and add idempotency tokens to create calls so a retry cannot duplicate a resource.` },
    { mistake: `Describing a resource immediately after creating it and failing the script when it is not found.`, fix: `Use waiters or a short retry with backoff; control-plane changes are eventually consistent.` },
    { mistake: `Discovering a vCPU or concurrency quota during a load spike.`, fix: `List the quotas your design depends on, check them per Region with Service Quotas, request increases weeks ahead, and alarm on usage.` }
  ],
  production: [
    `Production teams configure retries deliberately instead of trusting defaults: a bounded number of attempts, the adaptive mode for batch jobs that can safely slow down, and timeouts that fit the caller (an API answering a store owner cannot wait through ten retries). Every create call carries an idempotency token, and long workflows use waiters or Step Functions rather than sleep loops.

Quotas are tracked like capacity. Service Quotas integrates with CloudWatch, so you can alarm when usage reaches, say, 80% of the vCPU quota before a sale. For security, all calls should come from short-lived credentials (roles, IAM Identity Center or \`aws login\`), never long-term access keys in code; private workloads reach endpoints through VPC endpoints (Module 3) instead of the internet. And because every call is an API call, every change is auditable in CloudTrail: that is how you answer "who deleted this?"`
  ],
  deeper: [
    `### SigV4a, presigned URLs and the data plane
**SigV4a** is an asymmetric variant (ECDSA) whose signature is valid across several Regions; S3 Multi-Region Access Points use it. **Presigned URLs** (Module 6) are SigV4 in the query string instead of the header: the URL carries the credential scope, the expiry and the signature, so whoever holds it can make exactly that request until it expires.

### How the standard retry mode decides
In the standard mode the SDK keeps a small **retry quota** (a token bucket) per client: each retry spends tokens and each success refunds some. If the service is in real trouble, the bucket empties and the client stops retrying instead of amplifying the outage. Adaptive mode adds client-side rate limiting based on the throttling responses it sees. The exact numbers are in the AWS SDKs and Tools Reference Guide; the design idea (bounded retries, backoff with jitter, a retry budget) is what interviewers want to hear.

### Control plane vs data plane availability
AWS designs data planes to be more available than control planes. A good recovery plan never depends on creating new resources (a control-plane action) during the incident: pre-provision what you need, and fail over with data-plane operations such as DNS answers or routing controls. You will meet this again in Module 13.`
  ],
  interview: {
    answer: `Every AWS action is an HTTPS call to a Regional service endpoint. The CLI or SDK signs it with Signature Version 4: it hashes a canonical form of the request, derives a signing key from my secret key, the date, the Region and the service, and sends the signature with my access key ID. AWS recomputes it to authenticate me, then IAM decides whether the action on that resource is allowed. If I exceed a rate limit I get a throttling error and the SDK retries with exponential backoff and jitter, so I keep retries bounded and use idempotency tokens on create calls. Changes are eventually consistent, so scripts use waiters.`,
    followups: [
      { q: 'Why does a request fail with RequestTimeTooSkewed?', a: 'The signature includes a timestamp, and AWS rejects requests whose time differs from its clock by more than about five minutes. Fix the client clock.' },
      { q: 'What is an idempotency token for?', a: 'It lets a client retry a create call safely: the service recognises the same token and returns the original result instead of creating a second resource.' }
    ]
  },
  recall: {
    line: 'Every action is a SigV4-signed HTTPS call: authenticate, then authorise, then act; retry throttles with backoff.',
    cards: [
      { front: 'ARN format', back: 'arn:partition:service:region:account-id:resource (S3 buckets leave Region and account empty; IAM leaves the Region empty).' },
      { front: 'Name the four steps of SigV4 signing', back: 'Canonical request → string to sign (with credential scope) → signing key derived by HMAC from secret, date, Region, service → signature in the Authorization header.' },
      { front: 'How should a client handle ThrottlingException?', back: 'Retry with exponential backoff and jitter, bounded attempts (standard or adaptive retry mode), and reduce or batch the requests.' },
      { front: 'Why use waiters in scripts?', back: 'Control-plane changes are eventually consistent; waiters poll until the resource reaches the desired state.' }
    ]
  },
  quick: [
    { id: 'm01-l3-q1', type: 'single', stem: 'Which happens first when AWS receives a request?', options: [
      { text: 'The signature is checked (authentication)', correct: true, why: 'AWS must know who sent the request before IAM can evaluate whether it is allowed.' },
      { text: 'IAM evaluates the policies (authorisation)', correct: false, why: 'Authorisation comes after authentication.' },
      { text: 'The service performs the action and logs it', correct: false, why: 'The action runs only after both checks pass.' }
    ] },
    { id: 'm01-l3-q2', type: 'multi', stem: 'Which are good responses to throttling errors? Choose two.', options: [
      { text: 'Exponential backoff with jitter', correct: true, why: 'It spreads retries out so clients do not retry in step.' },
      { text: 'Batching work into fewer, larger requests', correct: true, why: 'Fewer requests per second avoid the limit in the first place.' },
      { text: 'Retrying immediately in a tight loop', correct: false, why: 'This makes throttling worse.' },
      { text: 'Switching off SDK retries entirely', correct: false, why: 'Bounded retries are what handles transient throttling.' }
    ] },
    { id: 'm01-l3-q3', type: 'short', stem: 'Which environment variable points the CLI and SDKs at a different endpoint, such as AWS Emulator?', accept: ['AWS_ENDPOINT_URL'], explain: 'AWS_ENDPOINT_URL (or --endpoint-url on the CLI) overrides the endpoint the SDK would build from the service and Region.' }
  ],
  refs: [
    { title: 'AWS Signature Version 4 for API requests (IAM User Guide)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv.html' },
    { title: 'Identify AWS resources with Amazon Resource Names (ARNs)', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference-arns.html' },
    { title: 'Retry behavior (AWS SDKs and Tools Reference Guide)', url: 'https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html' }
  ]
}]);
