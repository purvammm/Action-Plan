COURSE.addLessons('m01', [{
  id: 'm01-l4',
  num: '1.4',
  title: 'Sign-up paths, account plans, credits and cost guardrails',
  minutes: 60,
  label: 'High priority',
  prereqs: ['m01-l3'],
  exam: ['4.1', '4.2'],
  simple: `There are two ways to open an AWS account and two account plans. This course uses the "advanced" sign-up with the Free plan, which gives you credits to spend for six months. Before you create anything, you set up guardrails that email you when spending starts, watch for unusual costs, label every resource, and sweep for anything left running.`,
  analogy: {
    text: `It is like a prepaid mobile connection: you get a balance that lasts a fixed number of months, the operator sends an SMS at 50% and 80% of your data, and you check the app before a long trip. Labelling every grocery bag with the store's name (tags) tells you later whose bag is whose.`,
    limit: `Unlike most prepaid plans, AWS budget alerts do not stop usage on their own: a resource keeps running and charging until you delete it (only budget actions or the new sign-up's Paid-plan spend limits can intervene).`
  },
  how: [
    `### Two sign-up paths
AWS now offers **Sign up for AWS (new)**, a simplified experience built around *projects*, and **Sign up for AWS (advanced)**, the standard AWS account with a root user. They are not interchangeable for this course:`,
    { type: 'table', caption: 'The two sign-up paths, as documented on 23 Dec 2026', head: ['Feature', 'Sign up for AWS (new)', 'Sign up for AWS (advanced)'], rows: [
      ['Choose the Region', 'No: assigned from your country (India gets ap-south-1)', 'Yes, any Region'],
      ['Opt-in Regions such as ap-south-2', 'Not available', 'Available after you enable them'],
      ['IAM Access Analyzer', 'Not available', 'Available'],
      ['Savings Plans, Marketplace', 'Not available', 'Available (on the Paid plan)'],
      ['Root user and console IAM users', 'No root user; IAM principals are for programmatic access only', 'Root user plus full IAM'],
      ['Spend limits per project', 'Yes, on the Paid plan', 'No: use AWS Budgets'],
      ['Policies managed for you', 'AWS manages SCPs and RCPs in an organization it creates', 'You manage everything']
    ] },
    `The course uses **Sign up for AWS (advanced)** and chooses the **Free plan** when asked. You need Region choice and the Hyderabad opt-in Region for the disaster recovery drill (Module 13), IAM Access Analyzer for Module 2, and the standard account model that the exam and employers expect. An account opened with the new path can activate advanced features later, but only after upgrading to the Paid plan, and it cannot go back to the Free plan.

### The Free plan and the Paid plan
On the **Free plan** a new account gets {{fact:values.freePlan.creditsAtSignup}} USD of credits at sign-up and can earn up to {{fact:values.freePlan.creditsEarnMax}} USD more by completing the activities in the *Explore AWS* widget on Console Home. The plan ends after **{{fact:values.freePlan.months}} months or when the credits run out, whichever comes first**. While it lasts, usage is paid from the credits and you are never charged on your card. Some things are blocked because they could use all the credits at once: {{fact:values.freePlan.blocked}}.

When the Free plan ends, the account is closed unless you upgrade; AWS keeps your content for **{{fact:values.freePlan.retentionDays}} days**, during which upgrading restores access. Several actions upgrade a Free plan account to the **Paid plan** immediately and permanently, including {{fact:values.freePlan.upgradeTriggers}}. After an ordinary upgrade your remaining credits keep paying bills until they expire; joining or creating an organization is the exception, because the account can then no longer use or earn Free Tier credits. That is why the optional multi-account extension in Module 13 is clearly marked: creating an organization ends the Free plan.

A common surprise: "Free Tier eligible" instance types ({{fact:values.freePlan.eligibleInstanceTypes}}) are the ones the Free plan *lets you launch*, but their hours are **paid from your credits**. Nothing that runs is free; it is only prepaid.

### If your address is in India
With an Indian contact address the account is with **AWS India** (Amazon Web Services India Private Limited, formerly AISPL). Invoices are in rupees with 18% GST, you complete a CERT-In customer verification with an identity document before services work, and you can pay with cards (including RuPay), net banking or UPI. The Free plan and its credits apply in the same way; the prices on AWS pricing pages are still published in USD.

### Guardrails before the first resource
Set these up on day one (the lab does it with the CLI):

1. **A zero-spend budget** (\`kl-zero-spend\`): an AWS Budgets cost budget with a USD 0.01 threshold that emails you the moment anything costs money beyond credits.
2. **A monthly cost budget** (\`kl-monthly\`): USD 10, with alerts at 50%, 80% and 100% of *actual* spend and at 100% of *forecast* spend. The forecast alert warns you early in the month.
3. **Cost Anomaly Detection**: a monitor that learns your normal spending per service and alerts on unusual jumps (for example a NAT gateway left running). Budget monitoring and anomaly detection cost nothing; only budgets with automatic actions beyond the first two are charged.
4. **Tags on everything**: \`project=kiranaloop\`, \`lab=mNN\`, \`owner=purvam\`, \`expires=YYYY-MM-DD\`. Activate \`project\`, \`lab\` and \`owner\` as **cost allocation tags** in the Billing console so Cost Explorer can group costs by them (new tags appear for activation within about a day).
5. **A weekly credit check**: the Cost and Usage widget on Console Home, or \`aws freetier get-account-plan-state\`, which returns the plan type, its status, the expiry date and the remaining credits.
6. **The clean-up sweep**: every lab ends with its own \`cleanup.sh\` and then \`labs/tools/sweep.sh\`, which lists billable resources (tagged ones, plus untaggable traps such as unattached Elastic IPs and NAT gateways) in ap-south-1, ap-south-2 and us-east-1, and exits non-zero if anything is left.`,
    { type: 'callout', kind: 'cost', title: 'Why the sweep matters', md: `Most surprise bills come from small hourly charges left running: a NAT gateway is {{price:vpc.nat.zonal.hour}} (about {{cost:vpc.nat.zonal.hour * 730}} a month), each public IPv4 address {{price:vpc.ipv4.hour}}, an idle load balancer {{price:elb.alb.hour}}. Try the simulator below to see how fast a forgotten lab eats the credits.` },
    { type: 'widget', widget: 'cost-estimator', preset: 'left-running', caption: 'Pick what was left running and see the cost after a day, a week and a month, against the remaining Free plan credits.' }
  ],
  examples: [
    {
      title: 'Create the two budgets with the CLI',
      intro: `Budgets are configured as JSON. These files are the ones the lab uses. The commands run here against AWS Emulator, which implements the Budgets API, so you can rehearse before using a real account (where the account ID comes from \`aws sts get-caller-identity\`).`,
      tabs: [
        { label: 'monthly-budget.json', lang: 'json', file: 'monthly-budget.json', code: `{
  "BudgetName": "kl-monthly",
  "BudgetLimit": { "Amount": "10", "Unit": "USD" },
  "TimeUnit": "MONTHLY",
  "BudgetType": "COST"
}` },
        { label: 'notifications.json', lang: 'json', file: 'notifications.json', code: `[
  { "Notification": { "NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN", "Threshold": 50, "ThresholdType": "PERCENTAGE" },
    "Subscribers": [ { "SubscriptionType": "EMAIL", "Address": "you@example.com" } ] },
  { "Notification": { "NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN", "Threshold": 80, "ThresholdType": "PERCENTAGE" },
    "Subscribers": [ { "SubscriptionType": "EMAIL", "Address": "you@example.com" } ] },
  { "Notification": { "NotificationType": "ACTUAL", "ComparisonOperator": "GREATER_THAN", "Threshold": 100, "ThresholdType": "PERCENTAGE" },
    "Subscribers": [ { "SubscriptionType": "EMAIL", "Address": "you@example.com" } ] },
  { "Notification": { "NotificationType": "FORECASTED", "ComparisonOperator": "GREATER_THAN", "Threshold": 100, "ThresholdType": "PERCENTAGE" },
    "Subscribers": [ { "SubscriptionType": "EMAIL", "Address": "you@example.com" } ] }
]` },
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
aws budgets create-budget --account-id "$ACCOUNT_ID" \\
  --budget file://monthly-budget.json \\
  --notifications-with-subscribers file://notifications.json
aws budgets describe-budgets --account-id "$ACCOUNT_ID" \\
  --query 'Budgets[].{Name:BudgetName,Limit:BudgetLimit.Amount,Unit:BudgetLimit.Unit,Period:TimeUnit}' --output table
aws budgets describe-notifications-for-budget --account-id "$ACCOUNT_ID" --budget-name kl-monthly \\
  --query 'Notifications[].[NotificationType,Threshold]' --output text`, run: { id: 'm01-l4-budgets', env: 'emulator', transcript: true } }
      ],
      after: `Four notifications: 50%, 80% and 100% of actual spend, and 100% of forecast spend. In your own account, replace you@example.com with an address you read, and confirm the subscription email AWS sends.`
    },
    {
      title: 'Find everything tagged for KiranaLoop',
      intro: `Tags make clean-up and cost reports possible. Here two tagged resources are created and found again with the Resource Groups Tagging API, which is the first thing \`sweep.sh\` does.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `TAGS='Key=project,Value=kiranaloop Key=lab,Value=m01 Key=owner,Value=purvam Key=expires,Value=2027-01-31'
aws sqs create-queue --queue-name kl-m01-test-q --tags project=kiranaloop,lab=m01,owner=purvam --query QueueUrl --output text
aws s3api create-bucket --bucket kl-m01-tagged-demo --create-bucket-configuration LocationConstraint=ap-south-1 --output text >/dev/null
aws s3api put-bucket-tagging --bucket kl-m01-tagged-demo --tagging "TagSet=[{Key=project,Value=kiranaloop},{Key=lab,Value=m01},{Key=owner,Value=purvam}]"
aws resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=kiranaloop \\
  --query 'ResourceTagMappingList[].ResourceARN' --output text | tr '\\t' '\\n'`, run: { id: 'm01-l4-tags', env: 'emulator', transcript: true } }
      ],
      after: `Both ARNs come back from one call, whatever the service. Resources that cannot be tagged, or that someone forgot to tag, are why the sweep also runs service-specific checks.`
    },
    {
      title: 'Check the Free plan balance',
      intro: `In a real Free plan account this is the quickest way to see how much credit is left and when the plan ends.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `aws freetier get-account-plan-state \\
  --query '{Plan:accountPlanType,Status:accountPlanStatus,Ends:accountPlanExpirationDate,Credits:accountPlanRemainingCredits}'`, illustrative: 'AWS Emulator has no Free plan state (it returns ResourceNotFound); run this in your own account.', output: `{
    "Plan": "FREE",
    "Status": "ACTIVE",
    "Ends": "<date six months after sign-up>",
    "Credits": { "amount": <remaining>, "unit": "USD" }
}` }
      ],
      after: `Put this in a weekly calendar reminder alongside the sweep.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `Your kl-monthly budget hits 100% of actual spend on the 20th. What does AWS do to your running resources?`, options: [
      { text: 'Nothing: the budget sends the alert; resources keep running and charging until you act', correct: true, why: 'Budgets alert by default. Only budget actions (which you configure) or Paid-plan spend limits in the new sign-up can apply policies or stop resources.' },
      { text: 'It stops every EC2 instance in the account', correct: false, why: 'Only a configured budget action could stop instances, and only the ones you choose.' },
      { text: 'It closes the account', correct: false, why: 'Accounts are not closed for exceeding a budget.' }
    ] },
    { type: 'mcq', multi: true, prompt: `Which of these would end KiranaLoop's Free plan immediately? Choose all that apply.`, options: [
      { text: 'Creating an AWS organization', correct: true, why: 'Joining or creating AWS Organizations upgrades the account to the Paid plan.' },
      { text: 'Setting up an AWS Control Tower landing zone', correct: true, why: 'Control Tower needs an organization and upgrades the account.' },
      { text: 'Enabling the ap-south-2 Region', correct: false, why: 'Enabling an opt-in Region does not change the plan.' },
      { text: 'Creating an IAM user with MFA', correct: false, why: 'Normal IAM use is part of the Free plan.' }
    ] },
    { type: 'command', prompt: `Write the CLI command that lists the ARNs of every resource tagged project=kiranaloop in the current Region.`, accept: ['re:^aws resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=kiranaloop( --query .+)?( --output \\w+)?$'], model: `aws resourcegroupstaggingapi get-resources --tag-filters Key=project,Values=kiranaloop --query 'ResourceTagMappingList[].ResourceARN'`, explain: 'The Resource Groups Tagging API searches across services. It is Regional, so the sweep runs it in each Region you use.' }
  ],
  mistakes: [
    { mistake: `Believing a budget alert stops spending.`, fix: `Treat alerts as a prompt to act: open Cost Explorer, find the resource, delete it. For hard stops in real projects, add a budget action that applies a deny policy, or stop resources yourself.` },
    { mistake: `Sending alerts to an inbox nobody reads, or never confirming the subscription email.`, fix: `Use an address you check daily (and optionally an SNS topic to a phone); confirm the subscription; trigger a test by setting a tiny threshold once.` },
    { mistake: `Thinking "Free Tier eligible" means the instance is free.`, fix: `On the Free plan, eligible instance types are allowed and paid from your credits. Watch the credit balance and stop instances you are not using.` },
    { mistake: `Creating an AWS organization "to try Identity Center" on a Free plan account.`, fix: `That upgrades the account to the Paid plan and ends the Free plan's credits. In this course you use an IAM user with MFA and \`aws login\` instead (lesson 1.5); Organizations comes in Module 13 as an optional, clearly marked Paid-plan extension.` },
    { mistake: `Tagging resources but never activating the tags for cost allocation.`, fix: `Activate project, lab and owner as cost allocation tags in Billing, then group by them in Cost Explorer.` }
  ],
  production: [
    `In companies the same guardrails exist at larger scale: budgets per team and per environment, Cost Anomaly Detection monitors per account and service, tag policies that reject untagged resources, and a scheduled job that reports idle resources (unattached EBS volumes, idle load balancers, old snapshots) to their owners. FinOps teams review the top movers in Cost Explorer every week and tie cost to a business unit, for example KiranaLoop's cost per 1,000 orders (Module 13).

For sandbox accounts, platform teams add hard limits: an SCP that denies expensive services or Regions, budget actions that apply a deny-all policy when spend crosses a threshold, and automatic deletion of resources whose \`expires\` tag has passed. You will write the account-level pieces yourself in this course; the organization-level pieces come in Module 13.`
  ],
  deeper: [
    `### Budget actions
A budget can run an **action** when a threshold is crossed: apply an IAM policy or an SCP (for example one that denies \`ec2:RunInstances\`), or stop specific EC2 or RDS instances. Actions can run automatically or wait for approval. Use them where a hard stop is acceptable; never on production databases without approval.

### Budgets, Cost Explorer and Data Exports
**Budgets** watch thresholds and alert. **Cost Explorer** answers "what did we spend, on what, and how is it trending?" with grouping by service, account, Region or cost allocation tag (data refreshes at least daily, so it is not real time). **Data Exports** (the successor of the Cost and Usage Report) deliver line-item billing data to S3 for analysis with Athena or a BI tool. Billing data lags usage by hours, which is another reason not to rely on alerts alone: delete lab resources when the lab ends.

### How credits apply
Credits are applied to eligible charges before your payment method; they do not cover everything (for example domain registration in Route 53 cannot be paid with credits). The Credits page in the Billing console shows each credit's remaining amount and expiry date.`
  ],
  interview: {
    answer: `On day one I put guardrails in place before anything else. A zero-spend budget and a monthly cost budget with alerts at 50, 80 and 100% of actual spend and 100% of forecast, sent to an inbox I read. Cost Anomaly Detection to catch unusual jumps per service. Mandatory tags such as project, owner and expiry, activated as cost allocation tags. And a scripted clean-up sweep across every Region we use, because budgets only alert; they do not stop a NAT gateway from charging every hour. In a company I would add SCPs that block unused Regions and expensive services in sandbox accounts.`,
    followups: [
      { q: 'Why add a forecast alert as well as actual-spend alerts?', a: 'Forecast alerts fire early in the month when the trend will exceed the budget, before most of the money is spent.' },
      { q: 'What does Cost Anomaly Detection add over budgets?', a: 'It learns normal spending per service or account and flags unusual changes even when the total is still under budget, such as a new NAT gateway charge.' }
    ]
  },
  recall: {
    line: 'Advanced sign-up + Free plan; budgets and anomaly alerts on day one; tag everything; alerts do not stop charges, the sweep does.',
    cards: [
      { front: 'When does the Free plan end?', back: 'After six months or when the credits run out, whichever comes first; AWS keeps content for 90 days afterwards.' },
      { front: 'Name two actions that move a Free plan account to the Paid plan', back: 'Creating or joining AWS Organizations; setting up an AWS Control Tower landing zone (also APN membership, an Enterprise Agreement and others).' },
      { front: 'What are KiranaLoop\'s four standard tags?', back: 'project=kiranaloop, lab=mNN, owner=purvam, expires=YYYY-MM-DD.' },
      { front: 'Do AWS Budgets alerts stop resources?', back: 'No. They notify. Only configured budget actions (or Paid-plan spend limits in the new sign-up) can intervene.' }
    ]
  },
  quick: [
    { id: 'm01-l4-q1', type: 'single', stem: 'Why does this course use "Sign up for AWS (advanced)"?', options: [
      { text: 'It allows Region choice, opt-in Regions such as ap-south-2, IAM Access Analyzer and the standard account model', correct: true, why: 'All four are needed later in the course and in real jobs.' },
      { text: 'It is the only path that gives credits', correct: false, why: 'New accounts get credits on either path.' },
      { text: 'It includes spend limits', correct: false, why: 'Spend limits belong to the new sign-up, on the Paid plan only.' }
    ] },
    { id: 'm01-l4-q2', type: 'multi', stem: 'Which settings does the kl-monthly budget use? Choose two.', options: [
      { text: 'Alerts at 50%, 80% and 100% of actual spend', correct: true, why: 'Three actual-spend thresholds give early and late warnings.' },
      { text: 'An alert at 100% of forecast spend', correct: true, why: 'The forecast alert warns before the money is spent.' },
      { text: 'An action that deletes all resources at 100%', correct: false, why: 'Budget actions can apply policies or stop instances, but the course budget only alerts.' },
      { text: 'A limit of USD 1,000', correct: false, why: 'The course budget is USD 10.' }
    ] },
    { id: 'm01-l4-q3', type: 'short', stem: 'Which AWS CLI service command returns the Free plan type, status, expiry date and remaining credits? (Give the service and operation, for example "s3api list-buckets".)', accept: ['freetier get-account-plan-state', 'aws freetier get-account-plan-state'], explain: 'aws freetier get-account-plan-state calls the GetAccountPlanState API.' }
  ],
  refs: [
    { title: 'Choosing an AWS Free Tier plan (AWS Billing User Guide)', url: 'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html' },
    { title: 'Compare the sign-up options (AWS Account Management)', url: 'https://docs.aws.amazon.com/accounts/latest/reference/sign-up-for-aws.html' },
    { title: 'Managing your costs with AWS Budgets', url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html' }
  ]
}]);
