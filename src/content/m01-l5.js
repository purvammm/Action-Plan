COURSE.addLessons('m01', [{
  id: 'm01-l5',
  num: '1.5',
  title: 'Root protection, IAM Identity Center, CLI access and CloudTrail',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m01-l4'],
  exam: ['1.1'],
  simple: `The root user can do anything in the account, including closing it, so you protect it with MFA and then stop using it. Day-to-day work happens as a normal identity that signs in with MFA and gets short-lived credentials for the CLI, never long-term access keys on your laptop. CloudTrail records who did what, so you can always answer "what changed?".`,
  analogy: {
    text: `The root user is the original registration papers and master key of KiranaLoop's warehouse: you lock them in a bank locker and use them only to change the lock itself. Staff get personal badges that open only what their job needs, and badges issued for a day expire on their own. The CCTV recorder at the gate (CloudTrail) keeps a record of every entry.`,
    limit: `A stolen warehouse badge works only at the gate; leaked AWS access keys work from anywhere on the internet within seconds, which is why long-lived keys are avoided entirely.`
  },
  how: [
    `### The root user
When you sign up, AWS creates the **root user**: the email address and password that own the account. It has every permission, and a few tasks *only* the root user can do: changing the account's contact details and root email, closing the account, restoring permissions after a mistaken policy locks everyone out, and some billing settings. Protect it once, then put it away:

1. **Turn on MFA for root.** Use a **passkey** (stored on your phone or a security key) or an authenticator app. Passkeys resist phishing because they only work on the real AWS sign-in page.
2. **Never create root access keys.** If any exist, delete them. Root keys cannot be restricted by IAM policies.
3. **Set alternate contacts** (billing, operations, security) so AWS can reach the right person about an incident or a bill.
4. **Use a strong, unique password** stored in a password manager, and an email address that only you control.

### Who you are day to day
Every person and program should use an identity with only the permissions it needs (*least privilege*, Module 2). There are two standard ways:

- **IAM Identity Center** (successor to AWS SSO) is the recommended way for people: one sign-in portal, MFA, and *permission sets* that become short-lived role credentials in each account. Its full power needs an **AWS organization**, and creating one on a Free plan account moves it to the Paid plan and ends its Free Tier credits (an ordinary upgrade would keep them until they expire). Identity Center's standalone *account instance* cannot grant access to the AWS account itself.
- **An IAM user with console access and MFA** works without an organization. This course uses it on the Free plan: user \`purvam\`, a strong password, MFA, membership of an admin group for the setup lab, and **no access keys**.

You will meet Identity Center again in Module 13 (multi-account governance) and as the normal choice in every company account you work in.

### CLI access without access keys
Long-term access keys (an access key ID and secret in \`~/.aws/credentials\`) are the most common way AWS accounts get compromised: they leak in Git commits, screenshots and laptops. Use short-lived credentials instead:

- **\`aws login\`** (AWS CLI {{fact:values.awsLoginMinCli}} or later) opens a browser, you sign in to the console with your IAM user and MFA, and the CLI receives credentials that refresh automatically for up to 12 hours. \`aws login --profile kl-dev\` stores the profile; \`aws logout\` removes the session. On a machine without a browser, \`aws login --remote\` gives you a URL and a code to complete elsewhere.
- **\`aws configure sso\`** does the same with IAM Identity Center in organisation accounts: it sets up a profile tied to a permission set, and \`aws sso login\` refreshes the session.

Either way, the credentials on disk expire on their own. Programs running *in* AWS (EC2, Lambda, ECS) use roles and never need keys (Module 2).`,
    { type: 'diagram', kind: 'sequence', id: 'm01-l5-d1', title: 'aws login: short-lived CLI credentials without access keys',
      desc: 'The developer runs aws login in WSL. The CLI opens the AWS sign-in page in a browser. The developer signs in as the IAM user purvam with password and MFA. AWS sign-in returns short-lived credentials to the CLI, which caches them for the kl-dev profile and refreshes them automatically for up to 12 hours. Later CLI calls use these temporary credentials; nothing long-lived is written to disk.',
      actors: ['Developer (WSL)', 'AWS CLI', 'Browser', 'AWS sign-in', 'AWS APIs'],
      steps: [
        { from: 0, to: 1, label: 'aws login --profile kl-dev' },
        { from: 1, to: 2, label: 'open sign-in URL' },
        { from: 2, to: 3, label: 'IAM user purvam + password + MFA' },
        { from: 3, to: 1, label: 'short-lived credentials (refresh up to 12 h)', style: 'dashed' },
        { from: 1, to: 4, label: 'signed API calls with temporary credentials' },
        { note: 'No access key is ever stored', at: 1 }
      ] },
    `### CloudTrail: the account's memory
**AWS CloudTrail** records API activity. Two levels matter:

- **Event history** is on by default: the last **90 days** of management events (create, change and delete calls) in each Region, searchable in the console or with \`aws cloudtrail lookup-events\`. It costs nothing.
- **A trail** delivers events continuously to an S3 bucket (and optionally CloudWatch Logs) and keeps them as long as you like. A **multi-Region trail** captures every Region with one configuration, including Regions you do not use, which is exactly where an attacker would hide resources. The first copy of management events delivered by a trail is free; you pay for the S3 storage, and extra copies or data events (for example every S3 object read) are charged.

The bucket that receives the trail needs a bucket policy that lets the CloudTrail service write to it, scoped with \`aws:SourceArn\` to your trail, which is your first example of a service principal policy (Module 2 explains it). Turn on log file validation so you can prove logs were not altered.`,
    { type: 'table', caption: 'Day-zero identity checklist', head: ['Control', 'Why', 'How to check'], rows: [
      ['Root MFA (passkey or authenticator)', 'Root can do everything, including closing the account', '`aws iam get-account-summary` → `AccountMFAEnabled: 1`'],
      ['No root access keys', 'Root keys cannot be limited by policies', '`AccountAccessKeysPresent: 0` in the same summary'],
      ['Alternate contacts', 'AWS must reach the right person in an incident', '`aws account get-alternate-contact --alternate-contact-type SECURITY`'],
      ['IAM user with MFA, no keys', 'Daily work with least privilege and short-lived CLI credentials', '`aws iam list-access-keys --user-name purvam` returns none'],
      ['Multi-Region trail with log validation', 'A permanent record of every management call in every Region', '`aws cloudtrail get-trail-status --name kl-trail` → `IsLogging: true`']
    ] }
  ],
  examples: [
    {
      title: 'Read the account summary and look up recent events',
      intro: `\`get-account-summary\` exposes two root-protection flags. In a fresh account both are 0: root MFA is not on yet (bad) and there are no root keys (good). The emulator's account starts the same way. \`lookup-events\` searches the 90-day event history (AWS Emulator keeps no event history, so its table is empty; in your account you will see your own recent calls).`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws iam get-account-summary \\
  --query 'SummaryMap.{RootMfaEnabled:AccountMFAEnabled,RootAccessKeys:AccountAccessKeysPresent,Users:Users,Roles:Roles}'
aws iam create-user --user-name purvam --tags Key=project,Value=kiranaloop --query 'User.Arn' --output text
aws iam list-access-keys --user-name purvam --query 'AccessKeyMetadata' --output json
aws cloudtrail lookup-events --max-results 3 \\
  --query 'Events[].{Event:EventName,Source:EventSource}' --output table`, run: { id: 'm01-l5-summary', env: 'emulator', transcript: true } }
      ],
      after: `In your real account, \`RootMfaEnabled\` must read 1 after the lab. The empty access-key list is what you want for \`purvam\`: console sign-in with MFA plus \`aws login\` for the CLI.`
    },
    {
      title: 'A multi-Region trail and the bucket policy it needs',
      intro: `Without the bucket policy, \`create-trail\` fails with InsufficientS3BucketPolicyException; the emulator reproduces that check. The policy allows only the CloudTrail service, only for this trail (\`aws:SourceArn\`), to write under \`AWSLogs/<account>/\`.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
BUCKET=kl-trail-logs-$ACCOUNT_ID
TRAIL_ARN="arn:aws:cloudtrail:ap-south-1:$ACCOUNT_ID:trail/kl-trail"
aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint=ap-south-1 --output text >/dev/null
cat > trail-bucket-policy.json <<EOF
{ "Version": "2012-10-17",
  "Statement": [
    { "Sid": "AclCheck", "Effect": "Allow", "Principal": { "Service": "cloudtrail.amazonaws.com" },
      "Action": "s3:GetBucketAcl", "Resource": "arn:aws:s3:::$BUCKET",
      "Condition": { "StringEquals": { "aws:SourceArn": "$TRAIL_ARN" } } },
    { "Sid": "Write", "Effect": "Allow", "Principal": { "Service": "cloudtrail.amazonaws.com" },
      "Action": "s3:PutObject", "Resource": "arn:aws:s3:::$BUCKET/AWSLogs/$ACCOUNT_ID/*",
      "Condition": { "StringEquals": { "s3:x-amz-acl": "bucket-owner-full-control", "aws:SourceArn": "$TRAIL_ARN" } } } ] }
EOF
aws s3api put-bucket-policy --bucket "$BUCKET" --policy file://trail-bucket-policy.json
aws cloudtrail create-trail --name kl-trail --s3-bucket-name "$BUCKET" \\
  --is-multi-region-trail --enable-log-file-validation \\
  --query '{Trail:Name,MultiRegion:IsMultiRegionTrail,Validation:LogFileValidationEnabled}'
aws cloudtrail start-logging --name kl-trail
aws cloudtrail get-trail-status --name kl-trail --query '{IsLogging:IsLogging}'`, run: { id: 'm01-l5-trail', env: 'emulator', transcript: true } }
      ],
      after: `A real trail writes compressed JSON files to the bucket every few minutes. In the lab you also add the \`project\` tags and a lifecycle rule that expires old logs, so storage cost stays tiny.`
    },
    {
      title: 'Sign in to the CLI with aws login',
      intro: `This needs your real account, a browser and MFA, so it is shown, not run. \`aws configure list\` afterwards shows that the credentials come from a login session, not from a keys file.`,
      tabs: [
        { label: 'bash (WSL)', lang: 'bash', code: `aws --version                      # must be 2.32.0 or later
aws login --profile kl-dev         # opens the browser; sign in as purvam with MFA
aws sts get-caller-identity --profile kl-dev
export AWS_PROFILE=kl-dev          # use the profile for the rest of the shell
aws logout --profile kl-dev        # end the session when you are done`, illustrative: 'Needs a real AWS account, a browser and your MFA device.', output: `{
    "UserId": "AIDA…",
    "Account": "<your 12-digit account ID>",
    "Arn": "arn:aws:iam::<your account ID>:user/purvam"
}` }
      ],
      after: `The ARN must end in \`user/purvam\`, never \`root\`. If it says root, sign out and sign in again as the IAM user.`
    }
  ],
  tryIt: [
    { type: 'mcq', multi: true, prompt: `Which tasks still need the root user, even after you have an admin IAM user? Choose all that apply.`, options: [
      { text: 'Closing the AWS account', correct: true, why: 'Account closure is a root-only task.' },
      { text: 'Changing the root user\'s email address', correct: true, why: 'Only root can change its own sign-in email.' },
      { text: 'Creating an S3 bucket', correct: false, why: 'Any principal with s3:CreateBucket permission can do this.' },
      { text: 'Turning on CloudTrail', correct: false, why: 'An admin IAM user can create trails.' }
    ] },
    { type: 'predict', prompt: `A developer pastes an access key and secret into a public GitHub repository by mistake. How long before it can be abused?`, options: [
      { text: 'Minutes: automated scanners watch public repositories for AWS keys', correct: true, why: 'Leaked keys are found and used very quickly; AWS may also quarantine them. Rotate and delete immediately, and check CloudTrail.' },
      { text: 'Weeks: nobody reads small repositories', correct: false, why: 'Scanning is automated and continuous.' },
      { text: 'Never: keys only work from the developer\'s laptop', correct: false, why: 'Access keys work from anywhere unless a policy condition restricts them.' }
    ] },
    { type: 'order', prompt: `Put the day-zero identity steps in a sensible order.`, items: ['Turn on root MFA and delete any root access keys', 'Set alternate contacts', 'Create the IAM user purvam with MFA and no access keys', 'Sign in to the CLI with aws login and check the identity', 'Create the multi-Region trail'], explain: 'Protect root first, because everything else is created while signed in. Then make the daily identity, move the CLI to it, and turn on the trail early so the rest of the setup is recorded.' }
  ],
  mistakes: [
    { mistake: `Using root for everyday work "because it is my personal account".`, fix: `Use root only for root-only tasks. Create an IAM user with MFA (or use Identity Center in an organization) and work as that identity.` },
    { mistake: `Creating long-term access keys for the CLI.`, fix: `Use \`aws login\` (or \`aws configure sso\` with Identity Center). If a key is ever needed for a tool that cannot use temporary credentials, scope it tightly, store it in a secrets manager and rotate it.` },
    { mistake: `Relying on CloudTrail event history and never creating a trail.`, fix: `Event history keeps only 90 days and only management events per Region. A multi-Region trail to S3 keeps a permanent record.` },
    { mistake: `A trail bucket policy that lets CloudTrail write but has no aws:SourceArn condition.`, fix: `Scope the service principal to your trail with aws:SourceArn (and aws:SourceAccount), so no other account's trail can write to your bucket.` },
    { mistake: `Ignoring the CLI version when \`aws login\` "does not exist".`, fix: `\`aws login\` needs AWS CLI 2.32.0 or later. Check with \`aws --version\` and update the CLI.` }
  ],
  production: [
    `In companies, people sign in through IAM Identity Center connected to the corporate identity provider (Microsoft Entra ID, Okta, Google Workspace), with MFA enforced there and permission sets per role. There are no IAM users for people, root credentials of member accounts are often removed entirely (centralised root access management in Organizations), and break-glass access is documented and alarmed. Workloads use roles; CI pipelines use OIDC federation (Module 2).

CloudTrail is organisation-wide: one organisation trail delivers every account's events to a log-archive account that nobody can delete from, often with S3 Object Lock. Security teams alarm on sensitive events such as root sign-in, IAM policy changes and trail changes, and use CloudTrail Lake or Athena to investigate. Expect to be asked in interviews how you would find out who deleted a resource: the answer starts with CloudTrail.`
  ],
  deeper: [
    `### What credential types exist
**Root credentials** (email, password, MFA; optionally root keys, which you never create). **IAM user credentials**: a console password and up to two access keys per user. **Temporary credentials** from AWS STS: an access key ID, a secret and a session token with an expiry; they come from roles, Identity Center, \`aws login\` and federation. Prefer temporary credentials everywhere.

### Management events, data events and Insights
Management events are control-plane calls (CreateBucket, PutBucketPolicy, RunInstances). **Data events** are high-volume data-plane calls such as S3 GetObject or Lambda Invoke; you opt into them per resource because they cost more. **CloudTrail Insights** detects unusual API call rates. For investigations across months, **CloudTrail Lake** stores events in a queryable data store with SQL.

### Why passkeys
An authenticator app's six-digit code can be phished by a fake sign-in page that relays it in real time. A passkey is bound to the real domain, so a look-alike site gets nothing useful. AWS supports several MFA devices per root user and IAM user, so register a backup.`
  ],
  interview: {
    answer: `I lock the root user away: MFA with a passkey, no root access keys, alternate contacts set, and I only use root for the few root-only tasks. People work through IAM Identity Center with permission sets, or, in a single account without an organization, IAM users with MFA. For the CLI I use short-lived credentials from aws login or aws configure sso, never long-term access keys, because leaked keys are the most common way accounts are compromised. Then I turn on a multi-Region CloudTrail trail to S3 with log file validation, so every management call in every Region is recorded beyond the 90-day event history.`,
    followups: [
      { q: 'How would you find out who deleted an S3 bucket last week?', a: 'Search CloudTrail for the DeleteBucket event (event history if within 90 days, otherwise the trail\'s logs in S3 via Athena or CloudTrail Lake) and read the userIdentity, source IP and time.' },
      { q: 'Why is a multi-Region trail important even if you use one Region?', a: 'An attacker or a mistake can create resources in Regions you never look at; a multi-Region trail records activity there too.' }
    ]
  },
  recall: {
    line: 'Root: MFA, no keys, locked away. People: MFA and short-lived credentials (aws login or Identity Center). Always a multi-Region trail.',
    cards: [
      { front: 'Name three root-only tasks', back: 'Close the account, change the root email or account contact details, restore access after a policy locks everyone out (and some billing settings).' },
      { front: 'Why avoid long-term access keys?', back: 'They do not expire, leak easily (Git, screenshots, laptops) and work from anywhere; temporary credentials expire on their own.' },
      { front: 'CloudTrail event history vs a trail', back: 'Event history: 90 days of management events per Region, free, on by default. A trail: continuous delivery to S3 for as long as you keep it, multi-Region, optional data events.' },
      { front: 'Minimum CLI version for aws login', back: 'AWS CLI 2.32.0.' }
    ]
  },
  quick: [
    { id: 'm01-l5-q1', type: 'single', stem: 'On a Free plan account, why does the course use an IAM user with MFA instead of IAM Identity Center permission sets?', options: [
      { text: 'Permission sets for AWS accounts need an organization, and creating one moves the account to the Paid plan', correct: true, why: 'Identity Center\'s account instance cannot grant AWS account access; the organisation instance would end the Free plan.' },
      { text: 'Identity Center does not support MFA', correct: false, why: 'It does; it is the recommended option in organisations.' },
      { text: 'IAM users are more secure than Identity Center', correct: false, why: 'In organisations Identity Center is preferred; the choice here is driven by the Free plan.' }
    ] },
    { id: 'm01-l5-q2', type: 'multi', stem: 'Which settings belong on KiranaLoop\'s trail? Choose two.', options: [
      { text: 'Multi-Region', correct: true, why: 'Captures activity in every Region, including unused ones.' },
      { text: 'Log file validation', correct: true, why: 'Lets you prove log files were not modified.' },
      { text: 'Public read access on the log bucket', correct: false, why: 'Logs contain sensitive information; the bucket stays private.' },
      { text: 'Data events for every S3 object in every bucket', correct: false, why: 'Data events cost extra; enable them only where you need them.' }
    ] },
    { id: 'm01-l5-q3', type: 'short', stem: 'How many days of management events does CloudTrail event history keep?', accept: ['90', '90 days'], explain: 'Event history keeps 90 days per Region at no cost; a trail keeps events for as long as you retain them in S3.' }
  ],
  refs: [
    { title: 'Root user best practices for your AWS account', url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html' },
    { title: 'Sign in through the AWS Command Line Interface (aws login)', url: 'https://docs.aws.amazon.com/signin/latest/userguide/command-line-sign-in.html' },
    { title: 'Working with CloudTrail event history and trails', url: 'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-concepts.html' }
  ]
}]);
