/* Lesson 12.4 (30 minutes): safe operations (Systems Manager Automation runbooks triggered from alarms through
   EventBridge, CloudWatch Synthetics canaries, AWS Health events and the Trusted Advisor checks of a Basic Support
   account, the cost traps of observability, and where incident practice is taught). */
COURSE.addLessons('m12', [{
  id: 'm12-l4',
  num: '12.4',
  title: 'Safe operations',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m12-l1', 'm12-l2', 'm05-l3'],
  exam: ['2.2', '1.2', '4.1'],
  simple: `Alarms tell you something is wrong; operations decide what happens next. A runbook is a tested procedure, and Systems Manager Automation can run it for you, the same way every time, even at 2 a.m. Canaries check the shop from the outside like a customer would, AWS Health tells you when AWS itself has a problem or planned work that affects you, and Trusted Advisor points at risky settings. All of it costs money, so the last part of this lesson is about the observability bill.`,
  analogy: {
    text: `A kirana shop has a laminated card behind the counter: "If the UPI machine stops working: put up the 'cash or credit only' sign, note each credit sale in the red book, call the bank's helpline." Anyone on shift can follow it without phoning the owner. A runbook is that card, and Automation is an assistant who follows it exactly and writes down every step. A canary is a friend who walks in every five minutes to buy one packet of biscuits and calls you if the door is locked.`,
    limit: `A shop assistant notices when the card no longer fits the situation; an Automation runbook does exactly what it says, so it must check the state before and after each change and stop instead of improvising.`
  },
  how: [
    `### Runbooks with Systems Manager Automation
A {{term:runbook}} is a written, tested procedure for a known situation. **Systems Manager Automation** ({{term:AWS Systems Manager}}, first met in {{lesson:m05-l3}}) runs runbooks written as Automation documents: YAML or JSON with \`schemaVersion: '0.3'\`, parameters, steps and outputs. Common step actions are \`aws:executeAwsApi\` (call any AWS API), \`aws:assertAwsResourceProperty\` and \`aws:waitForAwsResourceProperty\` (check a value), \`aws:branch\` (decide), \`aws:approve\` (wait for a person), \`aws:executeScript\` (Python or PowerShell) and \`aws:sleep\`. Each execution uses the role you pass as \`AutomationAssumeRole\`, so the runbook can do exactly what its steps need and nothing more, and every step's input, output and status is recorded. AWS publishes hundreds of runbooks of its own (\`AWS-RestartEC2Instance\`, \`AWS-PublishSNSNotification\`, the \`AWSSupport-\` troubleshooters).

You start a runbook by hand, from an EventBridge rule (for example when an alarm enters \`ALARM\`), as an AWS Config remediation or in a maintenance window. Alarms can also open Systems Manager OpsCenter items that link the runbook. (Incident Manager, the older incident service, stopped accepting new customers on 7 November 2025.) Automation charges {{price:ssm.automation.step}} per step and {{price:ssm.automation.script.second}} per second of script time; the old free tier ended in 2025, but a five-step runbook still costs a fraction of a rupee per run.

Good runbooks are **idempotent** (running twice is harmless), check the state before and after every change, ask for approval before anything destructive, and are practised on game days, not first used during an incident.`,
    { type: 'diagram', id: 'm12-l4-d1', title: 'From an alarm to a safe mode, without waking anyone', desc: 'The composite alarm kl-orders-customer-impact changes to ALARM and CloudWatch sends a CloudWatch Alarm State Change event to the default EventBridge bus. The rule kl-impact-to-safe-mode matches only that alarm entering ALARM and starts the Automation runbook kl-orders-safe-mode, using the role kl-events-to-automation. The runbook runs as kl-automation-role: it reads the parameter /kl/orders/payment-mode in Parameter Store, sets it to queue-only and asserts the new value. The function kl-place-order reads that parameter and holds payments while it says queue-only. In parallel, the same alarm notifies the on-call engineer through the SNS topic kl-ops-alerts.', w: 5, h: 2,
      groups: [
        { label: 'Systems Manager', from: [3, 0], to: [4, 0], kind: 'plain' }
      ],
      nodes: [
        { id: 'alarm', label: 'kl-orders-customer-impact', sub: 'composite, now in ALARM', icon: 'alarm', at: [0, 0], tone: 'accent' },
        { id: 'bus', label: 'EventBridge rule', sub: 'kl-impact-to-safe-mode', icon: 'bus', at: [1, 0] },
        { id: 'sns', label: 'kl-ops-alerts', sub: 'SNS to on-call', icon: 'topic', at: [0, 1] },
        { id: 'oncall', label: 'On-call engineer', sub: 'reads, decides', icon: 'user', at: [1, 1] },
        { id: 'rb', label: 'kl-orders-safe-mode', sub: 'Automation runbook', icon: 'workflow', at: [3, 0] },
        { id: 'param', label: '/kl/orders/payment-mode', sub: 'Parameter Store: queue-only', icon: 'key', at: [4, 0] },
        { id: 'fn', label: 'kl-place-order', sub: 'reads the flag', icon: 'function', at: [4, 1] }
      ],
      edges: [
        { from: 'alarm', to: 'bus', label: 'state change event' }, { from: 'bus', to: 'rb', label: 'StartAutomationExecution' },
        { from: 'rb', to: 'param', label: 'read, set, assert' }, { from: 'fn', to: 'param', style: 'dashed' },
        { from: 'alarm', to: 'sns', style: 'dashed' }, { from: 'sns', to: 'oncall' }
      ] },
    `### Synthetics canaries
A CloudWatch Synthetics {{term:canary}} is a script that runs on a schedule, as often as once a minute, as a Lambda function in your account. It does what a customer does: load the storefront, sign in, call \`GET /orders/{id}\`. Scripts are Node.js (Playwright or Puppeteer), Python (Selenium) or Java without a browser. Each run publishes \`SuccessPercent\` and \`Duration\` in the \`CloudWatchSynthetics\` namespace with the \`CanaryName\` dimension and stores screenshots and logs in an S3 bucket; an alarm such as "SuccessPercent below 100 in 2 of 3 runs" catches an outage at 3 a.m., when no real traffic would. A run costs {{price:cloudwatch.synthetics.run}} plus Lambda, S3 and logs, with 100 runs a month free; one canary every five minutes is 8,640 runs a month.

### AWS Health and Trusted Advisor
{{term:AWS Health}} reports events that affect **your** account: an instance scheduled for retirement, planned maintenance, a Lambda runtime reaching end of support (a planned lifecycle event), or a service issue in a Region you use. Every account gets the AWS Health Dashboard and the same events on EventBridge (\`source\` \`aws.health\`, \`detail-type\` \`AWS Health Event\`) at no cost, so a rule can route them to the team's topic. The AWS Health API needs Business Support+ or a higher support plan.

{{term:Trusted Advisor}} checks accounts against best practices in six categories: cost optimisation, performance, security, fault tolerance, service limits and operational excellence. On the Basic Support plan you get every service-limits check plus six others: Amazon EBS public snapshots, Amazon RDS public snapshots, Amazon S3 bucket permissions, MFA on the root account, security groups with specific ports unrestricted, and AWS STS global endpoint usage. They do not refresh automatically there; refresh the security checks by hand. All checks, automatic refresh and the API come with Business Support+ and higher (Developer and Business Support end on 1 January 2027).

### The cost traps of observability
Observability is usually cheap per unit and expensive by accident. The second example measures each trap for KiranaLoop's 3.6 million orders a month; the rules are short:

- **Cardinality**: every dimension value is a metric. Store, order and request IDs belong in log lines, not dimensions.
- **Verbose logs**: ingestion per GB is the biggest log cost. Log at INFO, drop DEBUG before ingestion, never log whole bodies.
- **No retention**: storage grows every month. Set retention everywhere and an account-level policy as a backstop.
- **Wide queries on a timer**: a dashboard widget that re-runs a seven-day Logs Insights query every few minutes scans the same data again and again. Graph metrics instead.
- **Sample everything**: traces and canaries are billed per trace and per run. Keep default sampling, and one end-to-end canary on the critical path.

### Where incident practice lives
This module gives you the instruments and the first automated responses. Running incidents (on-call rotations, incident command, blameless post-incident reviews, SLO policies, chaos experiments) is the subject of the **Site Reliability Engineering and Observability** course.`
  ],
  examples: [
    {
      title: 'A runbook that an alarm starts: KiranaLoop payments into safe mode',
      intro: `When the payment gateway fails, KiranaLoop prefers to accept orders and take payment later rather than reject stores. The switch is the Parameter Store value \`/kl/orders/payment-mode\` ({{term:Parameter Store}}): \`normal\` or \`queue-only\`, which \`kl-place-order\` would read with a short cache. This runs against AWS Emulator, which executes Automation runbooks and delivers alarm events to EventBridge targets. First test the runbook by hand, then wire it to the composite alarm and run a drill with \`set-alarm-state\`. Real output from AWS Emulator.`,
      tabs: [
        { label: 'kl-orders-safe-mode.yaml', lang: 'yaml', file: 'kl-orders-safe-mode.yaml', code: `schemaVersion: '0.3'
description: Put KiranaLoop payments into a safe mode (orders queue instead of calling the payment gateway), then prove it.
assumeRole: '{{ AutomationAssumeRole }}'
parameters:
  AutomationAssumeRole:
    type: String
    description: Role that Automation uses for every step
  Mode:
    type: String
    allowedValues: [normal, queue-only]
    default: queue-only
mainSteps:
  - name: readCurrentMode
    action: aws:executeAwsApi
    inputs:
      Service: ssm
      Api: GetParameter
      Name: /kl/orders/payment-mode
    outputs:
      - Name: Before
        Selector: $.Parameter.Value
        Type: String
  - name: setMode
    action: aws:executeAwsApi
    inputs:
      Service: ssm
      Api: PutParameter
      Name: /kl/orders/payment-mode
      Value: '{{ Mode }}'
      Overwrite: true
  - name: verifyMode
    action: aws:assertAwsResourceProperty
    timeoutSeconds: 60
    inputs:
      Service: ssm
      Api: GetParameter
      Name: /kl/orders/payment-mode
      PropertySelector: $.Parameter.Value
      DesiredValues: ['{{ Mode }}']
outputs:
  - readCurrentMode.Before` },
        { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
aws ssm put-parameter --name /kl/orders/payment-mode --type String --value normal --query Version --output text
# 1. The role the runbook runs as: it may read and write this one parameter, nothing else
ROLE=$(aws iam create-role --role-name kl-automation-role --query Role.Arn --output text \\
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ssm.amazonaws.com"},"Action":"sts:AssumeRole"}]}')
jq -n --arg p "arn:aws:ssm:ap-south-1:$ACCOUNT:parameter/kl/orders/payment-mode" \\
  '{Version: "2012-10-17", Statement: [{Effect: "Allow", Action: ["ssm:GetParameter", "ssm:PutParameter"], Resource: $p}]}' > runbook-policy.json
aws iam put-role-policy --role-name kl-automation-role --policy-name payment-mode --policy-document file://runbook-policy.json
# 2. Register the runbook and test it by hand
aws ssm create-document --name kl-orders-safe-mode --document-type Automation --document-format YAML \\
  --content file://kl-orders-safe-mode.yaml --tags Key=project,Value=kiranaloop --query 'DocumentDescription.[Name, DocumentType]' --output text
EID=$(aws ssm start-automation-execution --document-name kl-orders-safe-mode \\
  --parameters "Mode=queue-only,AutomationAssumeRole=$ROLE" --query AutomationExecutionId --output text)
for i in $(seq 1 30); do
  status=$(aws ssm get-automation-execution --automation-execution-id "$EID" --query AutomationExecution.AutomationExecutionStatus --output text)
  case "$status" in Success|Failed|Cancelled|TimedOut) break ;; esac
  sleep 1
done
aws ssm get-automation-execution --automation-execution-id "$EID" \\
  --query 'AutomationExecution.StepExecutions[].[StepName, Action, StepStatus]' --output text
aws ssm get-automation-execution --automation-execution-id "$EID" --query 'AutomationExecution.Outputs' --output json
# 3. A mistyped mode is refused before any step runs
aws ssm start-automation-execution --document-name kl-orders-safe-mode --parameters "Mode=fast-lane,AutomationAssumeRole=$ROLE"
aws ssm put-parameter --name /kl/orders/payment-mode --type String --value normal --overwrite --query Version --output text
# 4. Wire it to the composite alarm: EventBridge starts the runbook when the alarm enters ALARM
aws cloudwatch put-metric-alarm --alarm-name kl-orders-api-5xx --namespace KiranaLoop/Orders --metric-name Api5xx \\
  --statistic Sum --period 60 --evaluation-periods 3 --datapoints-to-alarm 2 --threshold 5 \\
  --comparison-operator GreaterThanOrEqualToThreshold --treat-missing-data notBreaching
aws cloudwatch put-composite-alarm --alarm-name kl-orders-customer-impact --alarm-rule 'ALARM("kl-orders-api-5xx")'
EVROLE=$(aws iam create-role --role-name kl-events-to-automation --query Role.Arn --output text \\
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"events.amazonaws.com"},"Action":"sts:AssumeRole"}]}')
jq -n --arg doc "arn:aws:ssm:ap-south-1:$ACCOUNT:automation-definition/kl-orders-safe-mode:*" --arg role "$ROLE" \\
  '{Version: "2012-10-17", Statement: [{Effect: "Allow", Action: "ssm:StartAutomationExecution", Resource: $doc},
    {Effect: "Allow", Action: "iam:PassRole", Resource: $role}]}' > events-policy.json
aws iam put-role-policy --role-name kl-events-to-automation --policy-name start-safe-mode --policy-document file://events-policy.json
aws events put-rule --name kl-impact-to-safe-mode --query RuleArn --output text --event-pattern \\
  '{"source":["aws.cloudwatch"],"detail-type":["CloudWatch Alarm State Change"],"detail":{"alarmName":["kl-orders-customer-impact"],"state":{"value":["ALARM"]}}}'
jq -n --arg arn "arn:aws:ssm:ap-south-1:$ACCOUNT:automation-definition/kl-orders-safe-mode:\\$DEFAULT" --arg events "$EVROLE" --arg runas "$ROLE" \\
  '[{Id: "safe-mode", Arn: $arn, RoleArn: $events, Input: ({Mode: ["queue-only"], AutomationAssumeRole: [$runas]} | tostring)}]' > targets.json
aws events put-targets --rule kl-impact-to-safe-mode --targets file://targets.json --query FailedEntryCount
# 5. Drill: force the composite alarm into ALARM, as on a game day
aws cloudwatch set-alarm-state --alarm-name kl-orders-customer-impact --state-value ALARM --state-reason "Game day: payment gateway down"
sleep 8
aws ssm describe-automation-executions --query 'AutomationExecutionMetadataList[].[AutomationExecutionStatus, ExecutedBy]' --output text
aws ssm get-parameter --name /kl/orders/payment-mode --query 'Parameter.[Value, Version]' --output text
# 6. AWS Health events reach EventBridge too: check that a rule for the services KiranaLoop uses matches one
aws events test-event-pattern \\
  --event-pattern '{"source":["aws.health"],"detail-type":["AWS Health Event"],"detail":{"service":["LAMBDA","DYNAMODB","APIGATEWAY","STATES"]}}' \\
  --event '{"version":"0","id":"7bf73129-1428-4cd3-a780-95db273d1602","detail-type":"AWS Health Event","source":"aws.health","account":"000000000000","time":"2026-12-26T09:00:00Z","region":"ap-south-1","resources":[],"detail":{"service":"LAMBDA","eventTypeCode":"AWS_LAMBDA_PLANNED_LIFECYCLE_EVENT","eventTypeCategory":"scheduledChange","eventScopeCode":"ACCOUNT_SPECIFIC"}}'`, run: { id: 'm12-l4-runbook', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice:

- **Each step is recorded** with its action and status, and the runbook's output says what the value was **before** the change (\`normal\`): the first line of an incident timeline, written by the runbook itself.
- **\`allowedValues\` protected the parameter**: \`fast-lane\` was refused with \`InvalidAutomationExecutionParametersException\` before any step ran.
- **Two roles, two jobs.** \`kl-events-to-automation\` may only start this one runbook and pass \`kl-automation-role\`; \`kl-automation-role\` may only read and write one parameter. Neither can do anything else if a rule or a runbook is misused.
- **The drill worked end to end**: \`set-alarm-state\` moved the composite alarm to \`ALARM\`, CloudWatch sent the state-change event, EventBridge started the runbook (\`ExecutedBy\` is the assumed events role), and the parameter is \`queue-only\` again at a new version. In AWS the state change also reaches the on-call engineer through the composite's SNS action from {{lesson:m12-l1}}; set the mode back to \`normal\` by running the runbook with \`Mode=normal\` once the gateway recovers.
- **\`test-event-pattern\` returned \`true\`**: a planned Lambda lifecycle event for the account matches the rule, so Health notices about runtimes, DynamoDB or API Gateway would reach the team without anyone watching the Health Dashboard.`
    },
    {
      title: 'What the traps cost: KiranaLoop\'s observability bill with and without limits',
      intro: `This Python program computes the monthly quantities that CloudWatch and X-Ray bill for 3.6 million orders a month, once with the traps and once with the limits from this module. It runs locally with no AWS calls; the table after it turns the quantities into Mumbai prices.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `"""Monthly quantities that KiranaLoop's observability bills, with and without limits (prices are applied below)."""
STORES, CITIES, ORDERS_PER_DAY, DAYS = 20_000, 3, 120_000, 30
orders = ORDERS_PER_DAY * DAYS
KB_PER_GB = 1024 * 1024


def gb(kb):
    return kb / KB_PER_GB


rows = []
# 1. Cardinality: two EMF metrics (OrdersPlaced, OrderValueInr) per store, or per city
rows.append(("custom metrics", 2 * STORES, 2 * CITIES, "storeId as a dimension", "City as the dimension"))
# 2. Log volume: 8 lines of about 4 KB per order (DEBUG plus whole bodies), or 2 INFO lines of 0.4 KB
verbose, lean = gb(orders * 8 * 4), gb(orders * 2 * 0.4)
rows.append(("GB of logs ingested", verbose, lean, "DEBUG with bodies", "INFO, business keys only"))
# 3. Storage after a year, compressed about 5:1: never expire, or 30 days
rows.append(("GB-months stored (month 12)", verbose / 5 * 12, verbose / 5, "never expire", "30-day retention"))
# 4. A dashboard widget re-running a 7-day Logs Insights query every 5 minutes, 10 hours a day;
#    or a 1-hour query every 15 minutes over the lean logs
runs_heavy, runs_light = 12 * 10 * DAYS, 4 * 10 * DAYS
rows.append(("GB scanned by Logs Insights", runs_heavy * verbose / DAYS * 7, runs_light * lean / DAYS / 24,
             "7 days, every 5 min", "1 hour, every 15 min"))
# 5. Canaries: three checks every minute, or one end-to-end check every 5 minutes
rows.append(("canary runs", 3 * 60 * 24 * DAYS, 12 * 24 * DAYS, "3 canaries, every minute", "1 canary, every 5 min"))
# 6. Traces: POST /orders plus three GET /orders/{id} polls per order, all sampled, or X-Ray's default rule
requests = orders * 4
per_second = 1 * 24 * 3600 * DAYS                     # the reservoir: the first request each second
default_rule = per_second + 0.05 * (requests - per_second)
rows.append(("traces recorded", requests, default_rule, "100% sampling", "default rule (1/s + 5%)"))


def show(v):
    return f"{v:,.0f}" if v >= 100 or float(v).is_integer() else f"{v:,.1f}"


print(f"{orders:,} orders a month from {STORES:,} stores")
print(f"{'quantity':<30}{'trap':>14}{'with limits':>14}   trap / fix")
for name, trap, fixed, how_trap, how_fix in rows:
    print(f"{name:<30}{show(trap):>14}{show(fixed):>14}   {how_trap} / {how_fix}")`, run: { id: 'm12-l4-cost-traps', env: 'python' } }
      ],
      after: `The same quantities at ap-south-1 prices, per month and before free tiers:

| Trap | With the trap | With the limit | The limit |
| --- | --- | --- | --- |
| storeId as an EMF dimension (40,000 metrics) | {{cost:cloudwatch.metric.month * 10000 + cloudwatch.metric.month.next240k * 30000}} | {{cost:cloudwatch.metric.month * 6}} | City as the dimension; storeId as a property |
| DEBUG logs with bodies (110 GB) | {{cost:cloudwatch.logs.ingest.gb * 109.9}} | {{cost:cloudwatch.logs.ingest.gb * 2.7}} | INFO, business keys, log levels in Lambda |
| No retention (264 GB stored by month 12) | {{cost:cloudwatch.logs.storage.gbmonth * 263.7}}, and rising | {{cost:cloudwatch.logs.storage.gbmonth * 22}} | 30-day retention, account-level policy |
| A 7-day Insights widget every 5 minutes | {{cost:cloudwatch.logs.insights.gb * 92285}} | {{cost:cloudwatch.logs.insights.gb * 4.6}} | Metrics on the dashboard; short, rare queries |
| 3 canaries every minute | {{cost:cloudwatch.synthetics.run * 129600}} | {{cost:cloudwatch.synthetics.run * 8640}} | One end-to-end canary every 5 minutes |
| 100% trace sampling | {{cost:xray.traces.million * 14.4}} | {{cost:xray.traces.million * 3.18}} | Default sampling rule |

What to notice: the two biggest lines are the ones nobody sees as a decision. A dimension added "to see each store" and a dashboard widget left open on a team screen cost more than all the logs together. Log storage, the trap people expect, is the smallest line in the first year; ingestion is larger, which is why log levels come before retention. Canary prices add Lambda, S3 and log charges that are not in this table.`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `Write the AWS CLI command that starts the runbook \`kl-orders-safe-mode\` with \`Mode=normal\` to switch payments back, passing the role ARN that is in the shell variable \`ROLE\`.`, accept: ['aws ssm start-automation-execution --document-name kl-orders-safe-mode --parameters "Mode=normal,AutomationAssumeRole=$ROLE"', 'aws ssm start-automation-execution --document-name kl-orders-safe-mode --parameters "AutomationAssumeRole=$ROLE,Mode=normal"', 're:^aws ssm start-automation-execution --document-name kl-orders-safe-mode --parameters \\W?(mode=normal,automationassumerole=\\$\\{?role\\}?|automationassumerole=\\$\\{?role\\}?,mode=normal)\\W?$'], model: 'aws ssm start-automation-execution --document-name kl-orders-safe-mode --parameters "Mode=normal,AutomationAssumeRole=$ROLE"', explain: 'The same runbook switches both ways because Mode is a parameter with allowed values. Recording the change as an execution, rather than editing the parameter by hand, keeps the before value, the person or rule that started it and every step in the execution history.' },
    { type: 'open', prompt: `KiranaLoop runs on a Free plan account with Basic Support. Design the cheapest set-up that tells the team, without anyone watching a console, when (a) AWS schedules work or retires something that KiranaLoop uses, (b) the storefront is unreachable at night, and (c) a security setting drifts into a risky state that Trusted Advisor can see.`, checklist: [
      'Uses an EventBridge rule on source aws.health (free) routed to the team topic, not the Health API (needs a paid support plan)',
      'Adds one Synthetics canary on the critical path at a modest schedule, with an alarm on SuccessPercent and a note of its per-run price',
      'Names the Trusted Advisor checks Basic Support includes and says they must be refreshed by hand (or covered by AWS Config rules later)',
      'Keeps notifications in one SNS topic with confirmed subscriptions and tests the path'
    ], model: `(a) An EventBridge rule on the default bus with \`source\` \`aws.health\` and \`detail-type\` \`AWS Health Event\`, filtered to the services KiranaLoop uses (Lambda, DynamoDB, API Gateway, Step Functions), targeting the \`kl-ops-alerts\` topic. AWS Health events reach EventBridge for every account at no cost; the Health API is not needed. (b) One Synthetics canary that loads the storefront and calls \`GET /health\` every five minutes, about 8,640 runs a month at {{price:cloudwatch.synthetics.run}} each plus a little Lambda and S3, with an alarm when \`SuccessPercent\` is below 100 in 2 of 3 runs; its execution role must be able to write artifacts to the canary bucket. (c) On Basic Support, Trusted Advisor covers the service-limits checks plus six others (public EBS and RDS snapshots, S3 bucket permissions, root MFA, unrestricted security group ports, STS global endpoint usage) and does not refresh them automatically, so add a weekly reminder to refresh them, and plan AWS Config rules (Module 13) for continuous checks. Test every path once with a drill.` }
  ],
  mistakes: [
    { mistake: `Running a fix by hand during an incident from a wiki page, slightly differently each time, with an administrator role.`, fix: `Turn the procedure into an Automation runbook with parameters and allowed values, checks before and after each change, and a role that can do only what the steps need. Practise it on a game day.` },
    { mistake: `Wiring an alarm straight to a destructive runbook (restart, delete, scale to zero) with no approval and no check of the current state.`, fix: `Automate safe, reversible actions (a feature flag, extra capacity, a notification). For risky ones add an \`aws:approve\` step or an \`aws:branch\` on the measured state, and keep a runbook to undo the change.` },
    { mistake: `Creating a canary whose execution role cannot write to its artifact bucket, or pointing it at a test page that does not exercise the order path.`, fix: `Give the role \`s3:PutObject\` on the canary bucket (plus logs and \`cloudwatch:PutMetricData\` for the \`CloudWatchSynthetics\` namespace), and script the path customers use: storefront, sign-in, one API call. Alarm on \`SuccessPercent\`.` },
    { mistake: `Waiting for a Trusted Advisor email or the Health API on a Basic Support account.`, fix: `Basic Support has no automatic Trusted Advisor refresh and no Health API. Use the free EventBridge events for AWS Health, refresh the Trusted Advisor checks you get by hand, and use AWS Config rules for continuous configuration checks.` }
  ],
  production: `**Response tiers.** KiranaLoop uses three: automatic and reversible (the safe-mode runbook, extra capacity), automatic with approval (restarting a component: \`aws:approve\` sends a request to the on-call topic), and human only (anything that deletes data). Every runbook is in Git and deployed with CDK as an \`AWS::SSM::Document\`, and its roles are as narrow as the example's.

**Practise.** A monthly game day forces \`kl-orders-customer-impact\` into ALARM with \`set-alarm-state\` and checks the chain: notification received, runbook succeeded, flag back to normal afterwards. An untested runbook is a wish.

**Budget for observability.** Expect it to be a noticeable share of a serverless bill and track it in Cost Explorer by service (Module 13). Review custom metric counts (\`list-metrics\` by namespace), the largest log groups by \`storedBytes\`, and the queries behind dashboard widgets each month. An AWS Budgets alert on CloudWatch spend catches a cardinality mistake in days instead of at the end of the month.

**Security.** Health and Trusted Advisor findings often mean security work: a public snapshot, an open port, a root user without MFA. Route them to the same topic as alarms, and keep the Automation and EventBridge roles out of reach of application roles.`,
  deeper: `### Approvals and rate control
\`aws:approve\` pauses an execution until named IAM principals approve it (in the console or with \`send-automation-signal\`), optionally after a notification to an SNS topic. When a runbook acts on many targets (all instances with a tag), rate control sets how many run at once and how many errors stop the whole execution, so a bad step does not run everywhere.

### Multilocation and API canaries
Canaries can run from several Regions to tell a regional problem from a global one, inside a VPC to check private endpoints, and as API canaries that chain HTTP steps with \`executeHttpStep\`. Their results also appear in Application Signals next to the services they call.

### Trusted Advisor beyond Basic Support
With Business Support+ and higher you get every check, automatic refresh, the Trusted Advisor API and EventBridge events for check results, and checks powered by AWS Config and Compute Optimizer. In an organisation, the organisational view aggregates checks across accounts.`,
  interview: {
    answer: `I treat alarms as the start of a response, not the end. Known failures get runbooks in Systems Manager Automation: parameters with allowed values, checks before and after each change, a narrow role, and an EventBridge rule that starts the safe, reversible ones automatically, such as switching payments to a queue-only mode, while the composite alarm pages a person. A canary checks the critical path from outside every few minutes, AWS Health events go to the same topic through EventBridge, and I review Trusted Advisor checks. Then I watch the observability bill itself: cardinality, log levels, retention and dashboard queries.`,
    followups: [
      { q: 'Which actions would you never automate from an alarm?', a: 'Anything destructive or hard to undo: deleting data, failing over a database Region, scaling a service to zero. Those get a runbook with an approval step or stay manual. Automatic actions should be reversible and idempotent, like a feature flag or extra capacity.' },
      { q: 'How do you test a runbook before you need it?', a: 'Run it by hand in a test account with each allowed value, then hold game days: force the alarm with set-alarm-state, check the EventBridge rule started the runbook, the step outputs, the notification and the change, and run the undo. Keep the runbook in Git so changes are reviewed.' }
    ]
  },
  recall: {
    line: 'Runbook = Automation document (schemaVersion 0.3, parameters, steps, outputs) run with an assume role; start it by hand, from EventBridge on an alarm state change, or from Config. Canary = scheduled script as a Lambda function, SuccessPercent in CloudWatchSynthetics, billed per run. AWS Health events reach EventBridge free; the Health API needs a paid plan. Trusted Advisor on Basic Support = service limits + six checks, refreshed by hand. Biggest observability traps: cardinality and wide queries on a timer.',
    cards: [
      { front: 'How does an alarm start a Systems Manager Automation runbook automatically?', back: 'An EventBridge rule matches the "CloudWatch Alarm State Change" event for that alarm entering ALARM and targets the automation definition, with a role allowed to call ssm:StartAutomationExecution and pass the runbook\'s assume role.' },
      { front: 'Which Trusted Advisor checks does a Basic Support account get?', back: 'All service limits checks plus EBS public snapshots, RDS public snapshots, S3 bucket permissions, MFA on root account, security groups with specific ports unrestricted, and STS global endpoint usage; no automatic refresh and no API.' },
      { front: 'Name four cost traps of observability.', back: 'High-cardinality dimensions (a metric per value), verbose logs (ingestion per GB), no retention (storage grows forever), and wide Logs Insights queries re-run by dashboards; also 100% trace sampling and canaries every minute.' }
    ]
  },
  quick: [
    { id: 'm12-l4-q1', type: 'single', stem: 'A team on Basic Support wants to hear automatically when AWS schedules maintenance on resources they use. What is the cheapest option that works?', options: [
      { text: 'An EventBridge rule on source aws.health that targets an SNS topic', correct: true, why: 'AWS Health events reach EventBridge for every account at no cost.' },
      { text: 'A Lambda function that polls the AWS Health API every hour', correct: false, why: 'The Health API needs Business Support+ or higher, and polling is unnecessary.' },
      { text: 'A CloudWatch Synthetics canary', correct: false, why: 'A canary checks your endpoints; it does not know about AWS maintenance plans.' },
      { text: 'Trusted Advisor automatic refresh', correct: false, why: 'Trusted Advisor checks configuration against best practices, and Basic Support has no automatic refresh.' }
    ] },
    { id: 'm12-l4-q2', type: 'multi', stem: 'Which practices make an alarm-triggered Automation runbook safe? (Choose two.)', options: [
      { text: 'Parameters with allowed values, and an assert step that checks the result', correct: true, why: 'Bad input is refused before any step runs, and the assert proves the change took effect.' },
      { text: 'A role that can do only what the steps need', correct: true, why: 'Least privilege limits the damage if the rule or the runbook is misused.' },
      { text: 'Running it as the account administrator so no step fails on permissions', correct: false, why: 'Any mistake in the runbook then has unlimited reach.' },
      { text: 'Automating every action, including deleting data, so nobody is woken', correct: false, why: 'Destructive actions need an approval step or a person.' }
    ] },
    { id: 'm12-l4-q3', type: 'short', stem: 'In which CloudWatch namespace do Synthetics canaries publish metrics such as SuccessPercent?', accept: ['CloudWatchSynthetics', 'cloudwatchsynthetics'], explain: 'Canaries publish SuccessPercent, Duration and other metrics in the CloudWatchSynthetics namespace with the CanaryName dimension (and StepName for step functions in the script).' }
  ],
  refs: [
    { title: 'AWS Systems Manager Automation (AWS Systems Manager User Guide)', url: 'https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-automation.html' },
    { title: 'Synthetic monitoring (canaries) (Amazon CloudWatch User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html' },
    { title: 'AWS Trusted Advisor check reference (AWS Support User Guide)', url: 'https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor-check-reference.html' }
  ]
}]);
