/* Lesson 13.5: cost management and FinOps (the Pricing Calculator, Cost Explorer, Data Exports with CUR 2.0 and
   FOCUS, cost allocation tags, Cost Optimization Hub, Compute Optimizer, Savings Plans recommendations, data transfer
   charges, and unit economics as cost per 1,000 orders for the serverless order platform of Modules 7-9).
   Examples: a Python model of the billed quantities per 1,000 orders (prices applied with cost tokens), and a run
   against AWS Emulator with a tag-filtered budget, a CUR 2.0 export, Cost Optimization Hub and Compute Optimizer;
   Cost Explorer commands are illustrative because the emulator does not implement them. Embeds cost-estimator
   presets nat-vs-endpoints, left-running and orders-per-1000. Task m13b; sources in research/modules/m13-b.md. */
(function () {
  // Billed quantities per 1,000 orders and per month, printed by the Python model below
  var VAR = 'apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038';
  var FIX = 'cognito.essentials.mau * 10000 + kms.key.month + secrets.secret.month + cloudwatch.alarm.month * 12 + cloudwatch.metric.month * 4 + ddb.pitr.gbmonth * 10';
  function per1000(ordersK) { return '{{cost:' + VAR + ' + (' + FIX + ') / ' + ordersK + '}}'; }
  function fixShare(ordersK) { return '{{cost:(' + FIX + ') / ' + ordersK + '}}'; }

  COURSE.addLessons('m13', [{
    id: 'm13-l5',
    num: '13.5',
    title: 'Cost management and FinOps',
    minutes: 60,
    label: 'Core',
    prereqs: ['m13-l4', 'm01-l4', 'm05-l5', 'm08-l6', 'm03-l4'],
    exam: ['4.2', '4.4', '4.1', '4.3'],
    simple: `An architect has to say what a system costs, why, and how to make it cheaper without breaking it. AWS gives you a calculator to estimate before you build, Cost Explorer and billing exports to explain the bill afterwards, tags to split it by team or feature, and tools that point at waste and suggest commitments. The number the business understands is not the bill itself but the cost of one unit of work, for KiranaLoop the cost of 1,000 orders.`,
    analogy: {
      text: `A kirana store owner does not judge the month by the electricity bill alone. She asks what each sale cost her: the rent and the fridge run whether customers come or not, while bags and delivery cost money per order. A busy month makes each sale cheaper, because the rent is shared by more sales. Cost per 1,000 orders is the same sum for KiranaLoop, and the fridge left on in the empty back room is the NAT gateway nobody deleted.`,
      limit: `A shop's rent is fixed for the year; most AWS "fixed" costs are only fixed while the resource exists, so deleting it ends the cost the same hour.`
    },
    how: [
      `### The FinOps loop
{{term:FinOps}} is the practice of making cost a shared engineering metric, with finance, product and engineers looking at the same numbers. The FinOps Foundation describes three repeating phases: *inform* (see and allocate the spend), *optimise* (remove waste, pick cheaper options, commit where usage is steady) and *operate* (budgets, reviews and ownership, so it stays that way). The AWS tools map onto that loop (a simplification: most tools help in more than one phase).`,
      { type: 'table', caption: 'AWS cost tools and the question each answers', head: ['Tool', 'Question', 'What it costs', 'KiranaLoop use'], rows: [
        ['{{term:AWS Pricing Calculator}}', 'What will this design cost before we build it?', 'Public calculator and workload estimates free; console bill estimates beyond five a month {{price:calculator.bill.estimate}}', 'Estimate the DR standby in Hyderabad (13.2) and the order platform at festival volume'],
        ['{{term:AWS Cost Explorer}}', 'What did we spend, on what, and where is it heading?', 'Console free; API {{price:ce.api.request}}', 'Group by service, usage type and the `component` tag every week'],
        ['{{term:cost allocation tag}}s and cost categories', 'Which team, component or feature does each line belong to?', 'No charge', '`project`, `owner` and `component` activated in Billing'],
        ['Data Exports (CUR 2.0, FOCUS)', 'Every line item, for our own queries and dashboards', 'Export free; S3 storage and queries billed', 'Daily CUR 2.0 export queried with Athena for cost per 1,000 orders'],
        ['{{term:Cost Optimization Hub}}', 'What should we change first, and what is it worth?', 'No charge (opt in)', 'Weekly list of rightsizing, idle and commitment actions'],
        ['{{term:AWS Compute Optimizer}}', 'Is this instance, function, task or database the right size?', 'Free; enhanced metrics {{price:computeoptimizer.eim.hour}}', 'Lambda memory for `kl-place-order`, Fargate task size for `kl-catalogue`'],
        ['Savings Plans recommendations', 'How much steady usage could we commit to?', 'Free; the plan itself is a commitment', 'Not on the Free plan; modelled for the Paid plan'],
        ['{{term:AWS Budgets}} and {{term:Cost Anomaly Detection}}', 'Tell me before the month surprises me', 'Monitoring free; action-enabled budgets beyond two {{price:budgets.action.day}}', '`kl-zero-spend`, `kl-monthly` (M1) and one budget per component']
      ] },
      `### Estimate, then explain the bill
The **Pricing Calculator** at calculator.aws needs no account; you describe usage per service and it prices it. Its answers are only as good as your usage assumptions, so write them next to the estimate. The console version adds *bill estimates*, which apply a planned change to your real bill, discounts and commitments included.

**Cost Explorer** shows 13 months of history and an 18-month forecast, refreshed at least once a day, so it is never real time. Group by **service** to see the trend, then by **usage type** to see the cause: "EC2-Other" is where NAT gateway hours, EBS volumes, snapshots, public IPv4 addresses and data transfer hide. Its API costs {{price:ce.api.request}}, so a script should ask once a day, not once a minute.

**Cost allocation tags** split the bill by your own keys. A user-defined key appears for activation up to 24 hours after you first apply it, and reports use it after the next refresh; costs are tagged only from activation onward, except that a backfill can reapply tags to {{fact:values.costMgmt.tagBackfill}}. KiranaLoop adds one tag for FinOps, \`component\` (\`orders-api\`, \`catalogue\`, \`storefront\`), next to the four from Module 1. **Cost categories** then group accounts, tags and services into the units finance reports on.

**Data Exports** deliver line items to an S3 bucket, refreshed as the bill updates (at least daily), in Parquet or CSV, with the columns you choose by SQL. **CUR 2.0** is the current AWS format, recommended over the legacy Cost and Usage Report; **FOCUS** (FinOps Open Cost and Usage Specification) 1.2 with AWS columns uses the same column names as other clouds, such as \`BilledCost\` and \`EffectiveCost\`, which helps a company that runs more than one.

### Act on recommendations
**Compute Optimizer** reads CloudWatch metrics and recommends sizes for EC2 instances and Auto Scaling groups, EBS volumes, Lambda memory, ECS tasks on Fargate, RDS and Aurora, and flags idle resources such as NAT gateways; its lookback is {{fact:values.costMgmt.computeOptimizerLookback}}. **Cost Optimization Hub** collects those rightsizing and idle findings, plus Savings Plans and Reserved Instance recommendations, across accounts and Regions, removes duplicates and states each saving after your discounts. **Savings Plans** come in four types: {{fact:values.costMgmt.savingsPlansTypes}}. The recommendation is computed from your past usage, which is why you rightsize first: a commitment sized on today's oversized fleet locks the waste in ({{lesson:m05-l5}}). The Free plan blocks {{fact:values.freePlan.blocked}}.

### Data transfer: where architectures leak money
Data **into** AWS from the internet is free. Data **out** to the internet costs {{price:data.internet.out.gb}} after the first 100 GB a month, which are free across all Regions. Inside a Region, traffic between Availability Zones costs {{price:data.interaz.gb}}: once leaving one AZ and again entering the other. Traffic within one AZ over private addresses is free. A NAT gateway adds {{price:vpc.nat.zonal.gb}} on top of any transfer, plus {{price:vpc.nat.zonal.hour}} while it exists. Gateway endpoints for S3 and DynamoDB are free; interface endpoints cost {{price:vpc.endpoint.interface.hour}} per AZ plus {{price:vpc.endpoint.interface.gb}}.`,
      { type: 'table', caption: 'KiranaLoop data transfer, a month at a time (ap-south-1 list prices)', head: ['Flow', 'Volume', 'Charge', 'Cheaper design'], rows: [
        ['Product images from S3 straight to store owners', '1 TB out', '{{cost:data.internet.out.gb * 924}} (after the free 100 GB)', 'CloudFront in front of S3 (M4): origin fetches are free, edge caching cuts the volume'],
        ['Catalogue tasks in ap-south-1a reading a cache node in ap-south-1b', '300 GB each way', '{{cost:data.interaz.gb * 600}}', 'A cache node or replica per AZ, or accept it as the price of two AZs'],
        ['Fargate tasks reaching S3 through a NAT gateway', '900 GB', '{{cost:vpc.nat.zonal.gb * 900}} processing', 'S3 gateway endpoint: {{cost:vpc.endpoint.gateway * 900}}'],
        ['Replicating the storefront to Hyderabad (13.2)', '200 GB', '{{cost:data.interregion.gb * 200}}', 'Replicate only what the recovery plan needs']
      ] },
      { type: 'widget', widget: 'cost-estimator', preset: 'nat-vs-endpoints', caption: 'Move S3 and DynamoDB traffic to gateway endpoints, add interface endpoints, or share one NAT gateway between AZs, and watch the monthly bill change.' },
      `### Unit economics: cost per 1,000 orders
{{term:Unit economics}} divides the cost of a system by the work it does: cost per 1,000 orders = monthly cost of everything the order path uses ÷ orders that month × 1,000. Thousands keep the numbers readable, because one order costs a fraction of a cent. Split the costs into **variable** ones, which grow with every order (requests, GB-seconds, write units, transitions, log GB), and **fixed** ones, which exist all month (users who sign in, keys, secrets, alarms, PITR, anything billed by the hour). At low volume the fixed part dominates, so the unit cost falls as orders grow; at scale the variable part sets the floor, and only architecture changes move it. The worked example below does this for the order platform of Modules 7 to 9, and the number goes on the \`kl-orders\` dashboard next to p99 latency, closing the "no cost per 1,000 orders" risk from the review in {{lesson:m13-l1}}.`
    ],
    examples: [
      {
        title: 'Cost per 1,000 orders for the serverless order platform',
        intro: `This Python program lists the quantities AWS bills for 1,000 KiranaLoop orders, using the usage per order measured in earlier lessons (the comment on each line says where), the fixed monthly items, and the billable GB of the data transfer flows priced in the table above. The tables after the run turn the order quantities into money with current ap-south-1 prices. It runs locally; no AWS calls. Predict first: which line is the largest?`,
        tabs: [
          { label: 'Python', lang: 'python', code: `"""Cost per 1,000 orders for the KiranaLoop order platform (Modules 7-9): the quantities AWS bills.
Usage per order comes from the earlier lessons; measure your own with CloudWatch and the cost export."""
GB = 1024 ** 3

# Per order (variable): what one order makes each service do
PER_ORDER = {
    "apigw_requests": 2,                  # POST /orders, then GET /orders/{id} (8.4)
    "lambda_invocations": 7,              # kl-place-order, three saga tasks, three queue consumers (8.7, 9.2)
    "lambda_gb_seconds": 7 * 0.5 * 0.12,  # 512 MB for 120 ms on average, arm64 (8.6)
    "ddb_wru": 17,                        # stock transaction, GSI1 entry, three status updates (7.8)
    "ddb_rru": 4.5,                       # stock check, four status reads, order history (7.8)
    "sfn_transitions": 8,                 # kl-order-saga, about eight states (8.7)
    "events": 1,                          # one OrderPlaced on kl-orders-bus (9.2)
    "sqs_requests": 3 * 3,                # three queues: send, receive, delete (9.1)
    "log_bytes": 7 * 1200 + 2 * 1000,     # 1.2 KB per invocation, 1 KB access log per API request (12.2)
    "internet_bytes": 2 * 2 * 1024,       # about 2 KB of JSON per API response
}

# Per month (fixed): what exists whether or not anyone orders
PER_MONTH = {
    "cognito_paid_mau": 20_000 - 10_000,  # 20,000 store owners; the first 10,000 are free on Essentials (8.5)
    "kms_keys": 1,                        # alias/kl-app (2.6)
    "secrets": 1,                         # kl/orders/db (2.7)
    "alarms": 12,                         # API, Lambda, saga, queue age, DLQs (12.1)
    "custom_metrics": 4,                  # OrdersPlaced in total and per city (12.1)
    "pitr_gb": 10,                        # kl-orders with point-in-time recovery (7.9)
}

print("Per 1,000 orders (variable)")
for name, qty in PER_ORDER.items():
    total = qty * 1000
    shown = f"{total / GB:.4f} GB" if name.endswith("bytes") else f"{total:,.0f}"
    print(f"  {name:<20}{shown:>14}")

print("Per month (fixed)")
for name, qty in PER_MONTH.items():
    print(f"  {name:<20}{qty:>14,}")

print("Share of the fixed month that 1,000 orders carry")
for orders in (40_000, 1_200_000, 3_600_000):   # launch month, a normal month, a festival month
    print(f"  {orders:>9,} orders a month: 1/{orders // 1000:,}")

print("Data transfer flows from 'How it works': GB billed a month")
FREE_OUT_GB = 100                                 # free each month to the internet, all Regions together
FLOWS = {
    "images, S3 to the internet": max(0, 1024 - FREE_OUT_GB),
    "cache reads across AZs, 300 GB each way": 300 * 2,   # billed leaving one AZ and entering the other
    "S3 traffic through a NAT gateway": 900,          # processing, on top of any transfer
    "storefront replication to Hyderabad": 200,
}
for name, gb in FLOWS.items():
    print(f"  {name:<42}{gb:>6,} GB")`, run: { id: 'm13-l5-unit-cost', env: 'python' } }
        ],
        after: `The same quantities at ap-south-1 list prices, before the always-free allowances (which matter in a lab, not at a million orders):

| Variable line | Per 1,000 orders | Cost |
| --- | --- | --- |
| API Gateway HTTP API | 2,000 requests | {{cost:apigw.http.million * 0.002}} |
| Lambda requests and compute (arm64) | 7,000 requests, 420 GB-s | {{cost:lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420}} |
| DynamoDB on-demand | 17,000 WRU, 4,500 RRU | {{cost:ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045}} |
| **Step Functions Standard** | **8,000 transitions** | **{{cost:sfn.standard.1k * 8}}** |
| EventBridge and SQS | 1,000 events, 9,000 requests | {{cost:eventbridge.events.million * 0.001 + sqs.standard.million * 0.009}} |
| CloudWatch Logs ingestion | 0.0097 GB | {{cost:cloudwatch.logs.ingest.gb * 0.0097}} |
| Data transfer out | 0.0038 GB | {{cost:data.internet.out.gb * 0.0038}} |
| **Variable total** | | **{{cost:${VAR}}}** |

| Fixed line | Per month | Cost |
| --- | --- | --- |
| **Cognito Essentials** | **10,000 paid monthly active users** | **{{cost:cognito.essentials.mau * 10000}}** |
| KMS key and Secrets Manager secret | 1 each | {{cost:kms.key.month + secrets.secret.month}} |
| Alarms and custom metrics | 12 and 4 | {{cost:cloudwatch.alarm.month * 12 + cloudwatch.metric.month * 4}} |
| DynamoDB PITR | 10 GB | {{cost:ddb.pitr.gbmonth * 10}} |
| **Fixed total** | | **{{cost:${FIX}}}** |

| Orders a month | Fixed share per 1,000 orders | **Cost per 1,000 orders** |
| --- | --- | --- |
| 40,000 (launch) | ${fixShare(40)} | ${per1000(40)} |
| 1,200,000 (20,000 stores, 2 orders a day) | ${fixShare(1200)} | ${per1000(1200)} |
| 3,600,000 (festival month) | ${fixShare(3600)} | ${per1000(3600)} |

What to notice:

- **The saga is the variable cost.** Step Functions Standard is about seven-eighths of the variable total; everything Lambda and DynamoDB do is small beside it. The lever is the one from {{lesson:m08-l7}}: wait for the payer with a callback (one transition) instead of a polling loop. Do not swap to Express to save money, because payments need exactly-once steps.
- **Users, not orders, are the fixed cost.** Cognito's monthly active users are almost the whole fixed month. The Lite feature plan would cost {{cost:cognito.lite.mau * 10000}} instead, without managed login or passkeys: a product decision with a price on it, which is what unit economics is for.
- **Volume changes the answer.** At launch the fixed month makes each 1,000 orders cost many times more than at 1.2 million orders. Always quote the volume with the unit cost.
- **What is not in it.** The storefront (CloudFront, S3), the catalogue service on Fargate behind the ALB, and the security services of {{lesson:m13-l4}} are separate components with their own units (cost per 1,000 page views). Tag each one with \`component\` and the CUR 2.0 export gives you every line without guessing.`
      },
      {
        title: 'Cost guardrails per component: a tagged budget, a CUR 2.0 export and the recommendation hubs',
        intro: `This creates a budget for the \`component=orders-api\` tag with a forecast alert, a daily CUR 2.0 export to an S3 bucket with the policy Data Exports needs, then opts in to Cost Optimization Hub and Compute Optimizer. Real output from AWS Emulator, which has no real bill: its Cost Optimization Hub returns a fixed set of sample recommendations. The second tab holds the Cost Explorer commands, which the emulator does not implement.`,
        tabs: [
          { label: 'AWS CLI', lang: 'bash', code: `ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
BUCKET=kl-billing-exports-\${KL_SUFFIX:-demo}

# 1. A budget for one component: alert when the month is forecast to pass USD 5
aws budgets create-budget --account-id "$ACCOUNT" \\
  --budget '{"BudgetName":"kl-orders-api","BudgetLimit":{"Amount":"5","Unit":"USD"},"TimeUnit":"MONTHLY","BudgetType":"COST",
             "CostFilters":{"TagKeyValue":["user:component$orders-api"]}}' \\
  --notifications-with-subscribers '[{"Notification":{"NotificationType":"FORECASTED","ComparisonOperator":"GREATER_THAN",
    "Threshold":100,"ThresholdType":"PERCENTAGE"},"Subscribers":[{"SubscriptionType":"EMAIL","Address":"purvam@example.com"}]}]'
aws budgets describe-budgets --account-id "$ACCOUNT" --query 'Budgets[].[BudgetName,BudgetLimit.Amount,CostFilters.TagKeyValue[0]]' --output text

# 2. A bucket that only Data Exports, for this account, may write to
aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration LocationConstraint=ap-south-1 --query Location --output text
jq -n --arg b "$BUCKET" --arg a "$ACCOUNT" '{Version:"2012-10-17",Statement:[{Sid:"EnableAWSDataExportsToWriteToS3",Effect:"Allow",
  Principal:{Service:["bcm-data-exports.amazonaws.com"]},Action:["s3:PutObject"],Resource:"arn:aws:s3:::\\($b)/*",
  Condition:{ArnLike:{"aws:SourceArn":"arn:aws:bcm-data-exports:us-east-1:\\($a):export/*"},StringEquals:{"aws:SourceAccount":$a}}}]}' > exports-policy.json
aws s3api put-bucket-policy --bucket "$BUCKET" --policy file://exports-policy.json

# 3. The tables you can export, then a daily CUR 2.0 export with only the columns we query
aws bcm-data-exports list-tables --query 'Tables[].TableName' --output text
jq -n --arg b "$BUCKET" '{Name:"kl-cur2-daily",
  DataQuery:{QueryStatement:"SELECT line_item_usage_start_date, line_item_product_code, line_item_usage_type, line_item_resource_id, line_item_unblended_cost, resource_tags FROM COST_AND_USAGE_REPORT",
    TableConfigurations:{COST_AND_USAGE_REPORT:{TIME_GRANULARITY:"DAILY",INCLUDE_RESOURCES:"TRUE",INCLUDE_SPLIT_COST_ALLOCATION_DATA:"FALSE",INCLUDE_MANUAL_DISCOUNT_COMPATIBILITY:"FALSE"}}},
  DestinationConfigurations:{S3Destination:{S3Bucket:$b,S3Prefix:"cur2",S3Region:"ap-south-1",
    S3OutputConfigurations:{OutputType:"CUSTOM",Format:"PARQUET",Compression:"PARQUET",Overwrite:"OVERWRITE_REPORT"}}},
  RefreshCadence:{Frequency:"SYNCHRONOUS"}}' > cur2-export.json
aws bcm-data-exports create-export --export file://cur2-export.json --query ExportArn --output text | cut -d: -f1-5
aws bcm-data-exports list-exports --query 'Exports[].[ExportName,ExportStatus.StatusCode]' --output text
aws bcm-data-exports get-table --table-name FOCUS_1_2_AWS --query 'Schema[?ends_with(Name, \`Cost\`)].Name' --output text

# 4. Opt in to the recommendation services (both free), then read the summary
aws cost-optimization-hub update-enrollment-status --status Active --query status --output text
aws compute-optimizer update-enrollment-status --status Active --query status --output text
aws cost-optimization-hub list-recommendation-summaries --group-by ActionType \\
  --query 'items[].[group,recommendationCount,estimatedMonthlySavings]' --output text`, run: { id: 'm13-l5-guardrails', env: 'emulator', transcript: true } },
          { label: 'Cost Explorer', lang: 'bash', code: `# Activate the FinOps tag keys (management or standalone account; keys appear up to 24 hours after first use)
aws ce update-cost-allocation-tags-status --cost-allocation-tags-status TagKey=component,Status=Active TagKey=project,Status=Active

# December by component tag, then the usage types behind EC2-Other (each paginated call is billed)
aws ce get-cost-and-usage --time-period Start=2026-12-01,End=2026-12-27 --granularity MONTHLY \\
  --metrics UnblendedCost --group-by Type=TAG,Key=component
aws ce get-cost-and-usage --time-period Start=2026-12-01,End=2026-12-27 --granularity MONTHLY \\
  --metrics UnblendedCost --filter '{"Dimensions":{"Key":"SERVICE","Values":["EC2 - Other"]}}' \\
  --group-by Type=DIMENSION,Key=USAGE_TYPE

# What a one-year, no-upfront Compute Savings Plan would have saved over the last 30 days
aws ce get-savings-plans-purchase-recommendation --savings-plans-type COMPUTE_SP \\
  --term-in-years ONE_YEAR --payment-option NO_UPFRONT --lookback-period-in-days THIRTY_DAYS`, illustrative: 'needs a real account with billing data: AWS Emulator returns NotImplemented for the Cost Explorer cost, tag and Savings Plans recommendation operations' }
        ],
        after: `What to notice:

- **A budget can watch one component.** The filter \`user:component$orders-api\` works only after \`component\` is an active cost allocation tag; until then the budget sees nothing and never alerts. A forecast alert at 100% warns mid-month, while there is still time to act.
- **The export bucket accepts writes from one service for one account.** The \`aws:SourceArn\` and \`aws:SourceAccount\` conditions stop anyone else's export from landing in it (the confused-deputy guard from {{lesson:m02-l3}}). Exports live in us-east-1, the billing Region, whatever bucket Region you choose.
- **Seven tables.** CUR 2.0 (\`COST_AND_USAGE_REPORT\`), FOCUS 1.0 and 1.2 (plus a FOCUS 1.0 preview table), Cost Optimization Hub recommendations, carbon emissions and the dashboard feed. Selecting six columns instead of all of them keeps the files small and the Athena queries cheap.
- **FOCUS names the costs plainly.** \`ListCost\` (list price), \`ContractedCost\` (after negotiated rates), \`BilledCost\` (what the invoice shows) and \`EffectiveCost\` (amortised, with commitments spread over the hours they cover).
- **The recommendations are the emulator's samples** (in us-east-1 and us-west-2). In your account they take time to appear after you opt in, and Compute Optimizer needs enough metrics (at least 30 hours for an instance, {{lesson:m05-l5}}) before it recommends anything.`
      }
    ],
    tryIt: [
      { type: 'widget', widget: 'cost-estimator', preset: 'orders-per-1000', prompt: `The widget's defaults are simpler than the model above. Set **DynamoDB write units per order** to 17 and **Step Functions transitions per order** to 8 (the counts from lessons 7.8 and 8.7). Which service now costs the most per 1,000 orders, and roughly what share of the widget's total is it? Then set the transitions to 12, a payer who takes a long time with a polling loop, and note the change.`, model: `With 17 write units and 8 transitions, **Step Functions** is the largest line by far, about 90% of the widget's total; DynamoDB is a distant second. At 12 transitions the Step Functions line grows by half and the total by about 45%, while nothing else changes. The widget covers only the variable services; add the fixed month (Cognito users, keys, alarms, PITR) yourself, as in the worked example, before you quote a unit cost.` },
      { type: 'command', prompt: `KiranaLoop has started tagging every resource with \`component\`. Write the command that activates \`component\` as a cost allocation tag.`, accept: [
        're:^aws\\s+ce\\s+update-cost-allocation-tags-status\\s+--cost-allocation-tags-status\\s+TagKey=component,Status=Active$',
        're:^aws\\s+ce\\s+update-cost-allocation-tags-status\\s+--cost-allocation-tags-status\\s+Status=Active,TagKey=component$'
      ], model: `aws ce update-cost-allocation-tags-status --cost-allocation-tags-status TagKey=component,Status=Active`, explain: `Cost allocation tags are activated in the management account (or a standalone account) through Billing or this Cost Explorer API call, up to 20 keys per call. The key must have been used on a resource first (it appears up to 24 hours later), and costs carry the tag only from activation onward unless you request a backfill.` },
      { type: 'open', prompt: `It is 3 January. KiranaLoop's December bill is twice November's. Write the steps you take in the first hour to find out why, and what you change so it is caught earlier next time.`, checklist: [
        'Starts in Cost Explorer with a month-on-month comparison grouped by service, then drills into usage type and Region',
        'Uses tags (`component`, `owner`, `lab`) or accounts to find who owns the growth',
        'Separates "more business" (orders grew, unit cost flat) from waste (unit cost grew)',
        'Checks the usual suspects: data transfer, NAT processing, idle or forgotten hourly resources, logs without retention, a trial that ended',
        'Prevention: anomaly monitor per service and tag, forecast budgets per component, the weekly review and the sweep'
      ], model: `**First, is it growth or waste?** December was the festival month, so compare orders as well as dollars: if orders doubled and cost per 1,000 orders stayed flat, the bill is fine. **Then narrow it down in Cost Explorer:** month-on-month by service, then the biggest mover by usage type and Region (for example EC2-Other into NAT gateway bytes, inter-AZ transfer or public IPv4 hours), then by \`component\` and \`owner\` tag. Look at the daily graph to find the day it started, and match it to a deployment or a lab. **Usual suspects:** a NAT gateway carrying S3 or ECR traffic, a forgotten lab resource, CloudWatch Logs without retention, a security trial that turned into billing, provisioned concurrency left on after the sale. **Fix and prevent:** delete or right-size the cause, then add a Cost Anomaly Detection monitor for that service or tag, a forecast budget per component, the weekly review of top movers, and \`sweep.sh\` after every experiment.` }
    ],
    mistakes: [
      { mistake: `Tagging every resource but never activating the keys in Billing, then finding three months of untagged cost.`, fix: `Activate \`project\`, \`owner\` and \`component\` the day after you first use them, and request a backfill (up to 12 previous months) if you were late. Tag policies and pipeline checks keep new resources tagged.` },
      { mistake: `Reading Cost Explorer by service only, seeing "EC2-Other" grow and blaming the instances.`, fix: `Group EC2-Other by usage type: NAT gateway hours and bytes, EBS volumes and snapshots, public IPv4 addresses and data transfer all land there.` },
      { mistake: `Buying a Savings Plan for the festival peak, or before rightsizing.`, fix: `Commit only to the steady floor that runs every hour, after Compute Optimizer and the fleet have settled. On the Free plan you cannot buy one at all; model it and decide when you upgrade.` },
      { mistake: `Quoting cost per order from the variable services alone, or from an average month.`, fix: `Add the fixed month (users, keys, secrets, alarms, PITR, hourly resources) divided by that month's orders, and always state the volume. Recompute after every architecture change.` },
      { mistake: `A dashboard or script that calls the Cost Explorer API every few minutes.`, fix: `Each paginated request is billed and the data refreshes only about daily. Fetch once a day (or query the CUR 2.0 export with Athena) and store the result as a metric.` }
    ],
    production: [`### FinOps as a habit
KiranaLoop's version of the practice is small and regular. **Allocation:** every resource carries \`project\`, \`owner\` and \`component\`; production and non-production live in separate accounts once there is an organisation ({{lesson:m13-l3}}), which makes environment cost trivial. **Weekly review (20 minutes):** top movers in Cost Explorer, open Cost Optimization Hub actions, and cost per 1,000 orders against last week. **Guardrails:** a forecast budget per component, Cost Anomaly Detection monitors by service and by \`component\`, and the sweep after every experiment. **Decisions:** each architecture decision record states the unit cost before and after, so "Express workflows are cheaper" is weighed against exactly-once payment steps with a number.

### The classic surprise bill
Most unplanned spend in a learning account is not traffic but things that exist: a NAT gateway with its public IPv4 address, a load balancer, interface endpoints and an instance left from a lab, billing every hour whether or not anyone uses them. The cost-traps cheat sheet lists them with their hourly prices.`,
      { type: 'widget', widget: 'cost-estimator', preset: 'left-running', caption: 'Untick what you deleted and compare the cost of a day, a week and a month with your remaining Free plan credits.' },
      `### Commitments at company scale
In an organisation, Savings Plans and Reserved Instances bought in one account are shared across the organisation by default, so a central team buys them for the steady floor of all accounts, then watches utilisation (are we using what we committed?) and coverage (how much of the steady usage is committed?) in Cost Explorer. Low utilisation means over-commitment; low coverage means money left on the table.`
    ],
    deeper: [
      `### Unblended, amortised, net
**Unblended** cost is the rate charged at the hour of use, so an upfront Savings Plan payment shows up as one big line on the purchase day. **Amortised** cost spreads upfront fees over the hours they cover, which is what unit economics should use. **Net** variants subtract credits and discounts. FOCUS calls these \`BilledCost\` and \`EffectiveCost\`; pick one basis and keep it.

### Cost per 1,000 orders on the dashboard
A small scheduled function can read yesterday's cost for \`component=orders-api\` once a day and divide it by yesterday's \`OrdersPlaced\` sum, then publish \`CostPer1000Orders\` to the \`KiranaLoop/Orders\` namespace. One Cost Explorer call and one custom metric cost {{cost:ce.api.request * 30 + cloudwatch.metric.month}} a month. Cost data for a day settles over the following days, so plot a seven-day average.`,
      { type: 'code', lang: 'python', caption: 'The daily unit-cost metric (sketch of the scheduled handler)', illustrative: 'needs a real account with billing data: AWS Emulator does not implement GetCostAndUsage', code: `import datetime as dt
import boto3

ce, cw = boto3.client("ce", region_name="us-east-1"), boto3.client("cloudwatch")


def handler(event, context):
    day = dt.date.today() - dt.timedelta(days=1)
    span = {"Start": day.isoformat(), "End": (day + dt.timedelta(days=1)).isoformat()}
    cost = ce.get_cost_and_usage(TimePeriod=span, Granularity="DAILY", Metrics=["AmortizedCost"],
                                 Filter={"Tags": {"Key": "component", "Values": ["orders-api"]}})
    usd = float(cost["ResultsByTime"][0]["Total"]["AmortizedCost"]["Amount"])
    start = dt.datetime.combine(day, dt.time())
    orders = cw.get_metric_statistics(Namespace="KiranaLoop/Orders", MetricName="OrdersPlaced", StartTime=start,
                                      EndTime=start + dt.timedelta(days=1), Period=86400, Statistics=["Sum"])
    count = sum(p["Sum"] for p in orders["Datapoints"])
    if count:
        cw.put_metric_data(Namespace="KiranaLoop/Orders", MetricData=[
            {"MetricName": "CostPer1000Orders", "Timestamp": start, "Value": usd / count * 1000, "Unit": "None"}])` },
      `### Split cost allocation data
Containers share instances, so the instance line says nothing about which ECS service or EKS pod used it. With split cost allocation data turned on, the CUR 2.0 export divides each instance's cost by the CPU and memory each task or pod reserved, which lets \`kl-catalogue\` carry its own share.`
    ],
    interview: {
      answer: `I make cost a number per unit of business. For KiranaLoop that is cost per 1,000 orders: I list what one order makes each service do, requests, GB-seconds, write units, state transitions, log bytes, price it, then add the fixed month divided by the month's orders. That showed the Step Functions saga was most of the variable cost and Cognito users most of the fixed cost, so the levers were a callback instead of polling and a decision on the Cognito plan. To keep it honest I tag by component, activate the tags, export CUR 2.0, and review Cost Explorer and Cost Optimization Hub weekly. Commitments come last, after rightsizing, and only for the steady floor.`,
      followups: [
        { q: 'The bill doubled this month. Where do you start?', a: 'Check whether orders doubled too: if cost per 1,000 orders is flat, it is growth. Otherwise Cost Explorer month-on-month by service, then usage type, Region and tag, and the daily graph to find the day it started. Usual causes: NAT and data transfer, forgotten hourly resources, logs without retention, a trial that ended.' },
        { q: 'When is a Savings Plan worth it?', a: 'When usage is steady every hour of the term. I size the commitment on the floor after rightsizing, prefer a Compute Savings Plan when the instance family or service may change, and watch utilisation and coverage afterwards.' }
      ]
    },
    recall: {
      line: 'Estimate (Pricing Calculator), explain (Cost Explorer by usage type, activated tags, CUR 2.0 or FOCUS exports), act (Compute Optimizer, Cost Optimization Hub, Savings Plans on the floor), guard (budgets, anomaly monitors); data out and inter-AZ and NAT bytes cost; cost per 1,000 orders = variable + fixed ÷ volume.',
      cards: [
        { front: 'Which data transfers are free, and which are not, in one Region?', back: 'Free: data in from the internet, traffic within one AZ over private IPs, gateway endpoints. Charged: internet out after 100 GB a month, inter-AZ (both directions), NAT gateway bytes processed, interface endpoint bytes, inter-Region.' },
        { front: 'How do cost allocation tags behave?', back: 'User-defined keys appear for activation up to 24 hours after first use; costs are tagged only from activation onward; a backfill can reapply them to up to 12 previous months.' },
        { front: 'Cost Optimization Hub versus Compute Optimizer?', back: 'Compute Optimizer analyses metrics and recommends sizes and idle deletions per resource. Cost Optimization Hub collects those plus Savings Plans and RI recommendations across accounts and Regions, deduplicated and net of discounts. Both free to opt in.' },
        { front: 'How is cost per 1,000 orders computed?', back: 'Monthly cost of everything on the order path ÷ orders that month × 1,000: variable per-order costs plus the fixed month shared by the volume. Always state the volume.' }
      ]
    },
    quick: [
      { id: 'm13-l5-q1', type: 'single', stem: 'Which AWS feature lists rightsizing, idle-resource and Savings Plans recommendations from many accounts and Regions in one place, deduplicated and net of your discounts, at no charge?', options: [
        { text: 'Cost Optimization Hub', correct: true, why: 'It consolidates recommendations (rightsizing and idle data from Compute Optimizer, plus commitment recommendations) and states each saving after discounts.' },
        { text: 'AWS Pricing Calculator', correct: false, why: 'The calculator estimates designs you describe; it does not inspect your resources.' },
        { text: 'AWS Budgets', correct: false, why: 'Budgets alert on thresholds; they recommend nothing.' },
        { text: 'Data Exports', correct: false, why: 'Exports deliver billing line items (and can export the hub\'s recommendations), but they do not produce recommendations themselves.' }
      ] },
      { id: 'm13-l5-q2', type: 'multi', stem: 'Which of these KiranaLoop flows are charged for data transfer or processing? (Choose two.)', options: [
        { text: 'A catalogue task in ap-south-1a reading from a cache node in ap-south-1b over private IP addresses', correct: true, why: 'Traffic between Availability Zones is charged in each direction.' },
        { text: 'A Fargate task in a private subnet downloading from S3 through a NAT gateway', correct: true, why: 'The NAT gateway charges per GB processed on top of its hourly charge; an S3 gateway endpoint would carry the same traffic free.' },
        { text: 'Store owners uploading invoices to S3 from the internet', correct: false, why: 'Data transferred in from the internet is free.' },
        { text: 'A Lambda function in ap-south-1 reading DynamoDB in ap-south-1 without a VPC', correct: false, why: 'Requests are billed by DynamoDB, but there is no data transfer charge within the Region for this path.' }
      ] },
      { id: 'm13-l5-q3', type: 'short', stem: 'Up to how many hours after you first apply a new user-defined tag key can it take to appear in Billing for activation as a cost allocation tag?', accept: ['24', '24 hours', 're:^24\\s*h(ours?)?$'], explain: 'New keys appear for activation within 24 hours; after activation, reports use them from the next refresh. Costs are tagged only from activation onward unless you request a backfill.' }
    ],
    refs: [
      { title: 'AWS Cost Explorer: costs and usage over time (Cost Management User Guide)', url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html' },
      { title: 'What is AWS Data Exports? (Data Exports User Guide)', url: 'https://docs.aws.amazon.com/cur/latest/userguide/what-is-data-exports.html' },
      { title: 'Identifying opportunities with Cost Optimization Hub (Cost Management User Guide)', url: 'https://docs.aws.amazon.com/cost-management/latest/userguide/cost-optimization-hub.html' }
    ]
  }]);
})();
