/* Module 12 wrap: one-screen summary, module references, the inline cheat sheet (Module 12 has no reference cheat
   sheet), the module quiz over lessons 12.1–12.4 and the weekly review of Modules 10 to 12 with two incident
   walk-throughs. Task m12w. */
COURSE.extendModule('m12', {
  summary: `**Metrics.** A CloudWatch {{term:metric}} is a namespace, a name and its dimensions; every combination of dimension values is a separate metric, billed on its own, so dimensions get few values (\`Service\`, \`City\`) and IDs stay in logs. One-minute data is kept 15 days, then rolled up. Alarm on latency with a {{term:percentile}} (p99), never the average: the average hides the slow tail. Business metrics such as \`OrdersPlaced\` come from Java as {{term:Embedded Metric Format}}: one JSON line on stdout with an \`_aws\` directive, extracted by CloudWatch Logs, with no \`PutMetricData\` call.

**Alarms.** A {{term:CloudWatch alarm}} turns each period into one data point and goes to ALARM when M of the last N breach ("3 of 5"), so one bad minute does not page. Choose missing data per metric: \`notBreaching\` for error counts, \`breaching\` for traffic that must never stop. Actions run on state changes; OK actions say an incident is over. A {{term:composite alarm}} makes one incident one page, and {{term:anomaly detection}} watches metrics with daily rhythms.

**Logs.** One JSON object per line with fixed keys (\`timestamp\`, \`level\`, \`message\`, request and trace IDs, business keys) makes {{term:Logs Insights}} and {{term:metric filter}}s work without parsing. Ingestion is the largest log cost, so log at INFO and drop the rest before it is ingested; {{term:log retention}} on every group stops storage growing forever. The Essentials class halves ingestion but loses metric filters, subscription filters and EMF. A {{term:subscription filter}} streams lines to Firehose, Kinesis or a function.

**Traces.** A {{term:trace}} is a tree of {{term:span}}s joined by a trace ID carried in headers. New work uses {{term:OpenTelemetry}} through the {{term:AWS Distro for OpenTelemetry}} (the Lambda layer, or the Java agent with the CloudWatch agent), with X-Ray as the store: the X-Ray SDKs and daemon are in maintenance mode since 25 February 2026. Context must cross every asynchronous hop: a function that starts a Step Functions execution passes its trace header. HTTP APIs send no traces; REST APIs do. {{term:Application Signals}} adds per-service health and {{term:SLO}}s on the same spans.

**Operations.** Known failures get a {{term:runbook}} in Systems Manager Automation (narrow role, checks before and after, approval before anything destructive), started by an EventBridge rule on an alarm. A {{term:canary}} checks the customer path when no one is ordering; AWS Health and the Basic Support Trusted Advisor checks reach you through EventBridge and the console. The cost traps are cardinality, verbose logs, no retention, wide queries on a timer and sampling everything.

**In the lab** a 3-second delay in the mock UPI gateway left the API answering 201 at once, because the payment runs later in the saga. The alarm on the p99 of the saga's \`ExecutionTime\` fired and notified \`kl-ops-alerts\`, the API's own p99 alarm stayed quiet, and the trace found from an order's log line showed the 3 seconds under \`kl-order-saga\`. Alarm on what the customer waits for, wherever in the system it happens.`,
  references: [
    { title: 'Using Amazon CloudWatch alarms (Amazon CloudWatch User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Alarms.html' },
    { title: 'CloudWatch Logs Insights language query syntax (Amazon CloudWatch Logs User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html' },
    { title: 'Migrating from X-Ray instrumentation to OpenTelemetry instrumentation (AWS X-Ray Developer Guide)', url: 'https://docs.aws.amazon.com/xray/latest/devguide/xray-sdk-migration.html' },
    { title: 'Trace Step Functions request data in AWS X-Ray (AWS Step Functions Developer Guide)', url: 'https://docs.aws.amazon.com/step-functions/latest/dg/concepts-xray-tracing.html' },
    { title: 'Instrumenting distributed systems for operational visibility (Amazon Builders\' Library)', url: 'https://aws.amazon.com/builders-library/instrumenting-distributed-systems-for-operational-visibility/' }
  ],
  cheatsheet: {
    title: 'Observability on AWS: metrics, alarms, logs, traces and their costs',
    blocks: [
      { type: 'table', caption: 'Anatomy of a CloudWatch metric', head: ['Part', 'Rule', 'KiranaLoop'], rows: [
        ['Namespace', 'A container for metrics; `AWS/` is reserved for AWS services', '`KiranaLoop/Orders`; `AWS/States`, `AWS/ApiGateway`, `AWS/Lambda` come free'],
        ['Metric name', 'What is measured', '`OrdersPlaced`, `OrderValueInr`, `PlaceOrderErrors`'],
        ['Dimensions', 'Up to 30 name and value pairs; each unique combination is a separate metric; custom metrics are not added up across dimensions for you', '`Service`, `City` (3 values). Never `orderId`, `storeId` or `requestId`: 20,000 stores are 20,000 metrics per name'],
        ['Data point', 'Timestamp (up to 2 weeks old, 2 hours ahead), value, unit', 'EMF `Timestamp` in epoch milliseconds'],
        ['Resolution', 'Standard: one point a minute. High: one a second (`StorageResolution` 1); periods of 1, 5, 10, 30 s or multiples of 60', 'Standard everywhere; high resolution only where 10-second reactions matter'],
        ['Retention', 'Under 60 s: 3 hours; 60 s: 15 days; 5 min: 63 days; 1 h: 455 days', 'Write numbers into the incident report before they roll up'],
        ['Price', '{{price:cloudwatch.metric.month}} for each of the first 10,000 custom metrics, prorated by the hour, only for hours with data; next 240,000 at {{price:cloudwatch.metric.month.next240k}}', 'Two EMF metrics × 3 cities: {{cost:cloudwatch.metric.month * 6}} a month']
      ] },
      { type: 'table', caption: 'Statistics and percentiles', head: ['Statistic', 'Use it for', 'Watch out'], rows: [
        ['`Sum`, `SampleCount`', 'Counts: orders, 5xx, errors; how many points stand behind a percentile', 'A count alarm needs a missing-data decision'],
        ['`Average`', 'Smooth signals such as CPU; dashboards', 'Hides the slow tail: 2% of orders 3 s slower barely move it'],
        ['`Minimum`, `Maximum`', 'Capacity limits (`ConcurrentExecutions`)', 'One freak request moves `Maximum`; never page on it for latency'],
        ['`p50`, `p90`, `p99`, `p99.9`', 'Latency users feel: p99 is the slowest order in a hundred', 'Needs raw values (not statistic sets), no negative values; percentiles cannot be averaged across periods or dimensions'],
        ['`TM(1%:99%)`', 'A trimmed mean: a stable trend without freak points', 'Not a substitute for p99 alarms'],
        ['Low traffic', '`--evaluate-low-sample-count-percentile ignore` keeps the state when too few samples exist', 'At the lab\'s handful of orders a minute, keep the default (evaluate) or p99 never moves']
      ] },
      { type: 'table', caption: 'Alarm settings that decide when someone is paged', head: ['Setting', 'Meaning', 'Lab value (kl-order-confirm-p99)'], rows: [
        ['Period', 'The window each data point summarises', '60 s'],
        ['Evaluation periods (N), datapoints to alarm (M)', 'ALARM when M of the last N points breach, consecutive or not', '5 and 3: "3 of 5 minutes"'],
        ['Threshold, comparison', 'The line and the side that is bad', '2,000 ms, `GreaterThanThreshold`'],
        ['Treat missing data', '`missing` (default; all missing means `INSUFFICIENT_DATA`), `notBreaching`, `breaching`, `ignore` (keep the state)', '`notBreaching`: no executions means nothing is slow'],
        ['Actions', 'SNS, Lambda, EC2, Auto Scaling, Systems Manager OpsItems; run on state changes only (Auto Scaling repeats); every change also reaches EventBridge', 'ALARM and OK to `kl-ops-alerts`'],
        ['Price', '{{price:cloudwatch.alarm.month}} per metric in the alarm; high resolution {{price:cloudwatch.alarm.highres.month}}', 'Three alarms: {{cost:cloudwatch.alarm.month * 3}} a month'],
        ['Test it', '`aws cloudwatch set-alarm-state --state-value ALARM` runs the actions; `describe-alarm-history` shows every move', 'Game day once a month']
      ] },
      { type: 'table', caption: 'Composite and anomaly-detection alarms', head: ['Kind', 'How it works', 'Rule of thumb'], rows: [
        ['Composite alarm', 'A rule over other alarms: `ALARM("a") OR ALARM("b")`, `AND`, `NOT`, `OK()`, `INSUFFICIENT_DATA()`; `--actions-suppressor` silences it while another alarm (a deployment) is on; no Auto Scaling actions; {{price:cloudwatch.alarm.composite.month}}', 'Actions on the composite, none on its children: one incident, one page'],
        ['Anomaly detection', 'A model per metric and statistic, trained on up to two weeks, with hourly, daily and weekly patterns; `ANOMALY_DETECTION_BAND(m, 3)`; alarm above, below or outside the band; billed as three alarm metrics, {{cost:cloudwatch.alarm.month * 3}} a month', 'For "orders fell below normal" on a metric with a daily rhythm; exclude sales such as Diwali from training'],
        ['Metric math in an alarm', '`100 * m5xx / mCount`, `FILL(m, 0)`, `SEARCH(...)`', 'Rates instead of counts once traffic is steady']
      ] },
      { type: 'table', caption: 'Embedded Metric Format from Java', head: ['Item', 'Rule'], rows: [
        ['Shape', '`{"_aws": {"Timestamp": <epoch ms>, "CloudWatchMetrics": [{"Namespace": "KiranaLoop/Orders", "Dimensions": [["Service", "City"]], "Metrics": [{"Name": "OrdersPlaced", "Unit": "Count"}]}]}, "Service": "kl-place-order", "City": "Pune", "OrdersPlaced": 1, "orderId": "ORD-2026-000187"}`'],
        ['Dimension values', 'Top-level keys of the same line, named exactly as the dimensions'],
        ['Properties', 'Every other key (`orderId`, `storeId`, `traceId`): searchable in Logs Insights, no metric, no metric charge'],
        ['Limits', '100 metric definitions per line, 30 keys per dimension set, arrays of up to 100 values, 1 MB per event; extraction is at least once'],
        ['Lambda', 'Print the line with `System.out.println`. With the JSON log format, `LambdaLogger` output is wrapped in Lambda\'s own object, which buries `_aws` inside `message`; lines that already are JSON pass through'],
        ['Does not work', 'In the Essentials log class; with `Timestamp` in seconds or older than 14 days; with a dimension key missing at the top level'],
        ['Libraries', 'Powertools for AWS Lambda (Java) `powertools-metrics` writes and batches EMF; ADOT can export OpenTelemetry metrics as EMF (`OTEL_METRICS_EXPORTER=awsemf`)']
      ] },
      { type: 'table', caption: 'Log classes, retention and prices (ap-south-1)', head: ['Item', 'Rule', 'Price'], rows: [
        ['Standard class', 'Every feature: metric filters, subscription filters, EMF, Live Tail', 'Ingestion {{price:cloudwatch.logs.ingest.gb}}'],
        ['Essentials class (formerly Infrequent Access)', 'Half the ingestion; no metric filters, subscription filters, EMF extraction, Live Tail or `FilterLogEvents`; Logs Insights works; fixed at creation', 'Ingestion {{price:cloudwatch.logs.ingest.essentials.gb}}'],
        ['Delivery class', 'Lambda logs sent on to S3 or Firehose only; 2 days, fixed; no Logs Insights', 'See the pricing page'],
        ['Storage', 'Compressed bytes, kept until the retention expires; a new group keeps logs forever', '{{price:cloudwatch.logs.storage.gbmonth}}'],
        ['Retention', '`put-retention-policy` with 1, 3, 5, 7, 14, 30, 60, 90 … 3653 days; an account-level policy (`put-account-policy --policy-type RETENTION_POLICY`, at least 30 days) is the backstop', 'Expired data stops billing at once'],
        ['Logs Insights', 'Per GB of uncompressed data scanned; few groups, narrow time ranges; the `estimate` command reports the bytes first', '{{price:cloudwatch.logs.insights.gb}}'],
        ['Lambda log controls', '`--logging-config LogFormat=JSON,ApplicationLogLevel=INFO,SystemLogLevel=INFO`: lines below the level are dropped before they are ingested; they need `level` and `timestamp` keys', 'Dropping DEBUG often halves ingestion']
      ] },
      { type: 'table', caption: 'Logs Insights patterns used in this module', head: ['Question', 'Query'], rows: [
        ['p99 per city, slowest first', '`stats count(*) as orders, pct(latencyMs, 99) as p99 by city | sort p99 desc`'],
        ['Errors by type and store', '`filter level = "ERROR" | stats count(*) as errors by errorType, storeId | sort errors desc`'],
        ['The slowest orders, with their traces', '`fields orderId, storeId, latencyMs, traceId | filter latencyMs > 1000 | sort latencyMs desc | limit 3`'],
        ['A number out of free text', '`parse message "within * ms" as waitedMs | filter ispresent(waitedMs) | stats count(*) by waitedMs`'],
        ['New orders only (EMF lines)', '`fields orderId, status, latencyMs, traceId | filter ispresent(OrdersPlaced) | limit 3`'],
        ['A time series per minute', '`filter outcome = "PAID" | stats count(*) as payments, max(delayMs) as delayMs, pct(latencyMs, 99) as p99 by bin(1m)`'],
        ['The latest orders (the dashboard\'s log widget)', '`SOURCE \'/aws/lambda/kl-place-order\' | fields @timestamp, orderId, status, traceId | sort @timestamp desc | limit 20`: a log widget names its log group with `SOURCE`']
      ] },
      { type: 'table', caption: 'Metric filters and subscription filters', head: ['', 'Metric filter', 'Subscription filter'], rows: [
        ['Does', 'Turns matching events into a metric as they arrive (1, or a field\'s value)', 'Streams matching events, gzip-compressed, usually within three minutes'],
        ['Patterns', 'Term (`ERROR`), JSON (`{ $.level = "ERROR" && $.latencyMs > 2000 }`), space-delimited', 'The same patterns'],
        ['Limits', '100 per log group; up to 3 dimensions; switched off if it makes 1,000 dimension values in a short time; default value only without dimensions', '5 per log group, plus one account-level filter per Region'],
        ['Destinations', 'A custom metric, billed like any other', 'Kinesis Data Streams, Firehose, Lambda (resource policy for `logs.amazonaws.com`), OpenSearch, an OTLP HTTPS endpoint'],
        ['Not', 'Retroactive: only events after it exists; use Logs Insights for the past', 'Exactly once: at least once']
      ] },
      { type: 'table', caption: 'OpenTelemetry on AWS: the pieces', head: ['Piece', 'What it is', 'KiranaLoop'], rows: [
        ['API and SDK', 'The vendor-neutral way code creates spans, metrics and logs', 'Not used by hand: the layer and the agent instrument the code'],
        ['Instrumentation', 'Libraries that create spans for the AWS SDK, HTTP clients, JDBC without code changes', 'DynamoDB and Step Functions calls of `kl-place-order`'],
        ['ADOT Lambda layer', 'AWS Lambda Layer for OpenTelemetry + `AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument` + `CloudWatchLambdaApplicationSignalsExecutionRolePolicy`; Java 11, 17, 21, 25; only `RequestHandler` and `RequestStreamHandler` handlers get spans; no collector needed', '`kl-place-order`, with Lambda active tracing on as well'],
        ['ADOT Java agent', '`-javaagent` in the JVM, sending OTLP to the CloudWatch agent (1.300025.0 or later) or an ADOT Collector sidecar', 'The catalogue service on ECS'],
        ['OpenTelemetry Collector', 'A process with receivers (OTLP on 4317 gRPC or 4318 HTTP), processors (batch, tail sampling, redaction) and exporters (X-Ray, EMF, OTLP)', 'Only where the CloudWatch agent is not enough'],
        ['Backends', 'X-Ray stores traces ({{price:xray.traces.million}}, 100,000 a month free); Transaction Search keeps every span in `aws/spans`; Application Signals turns spans into per-service health and SLOs ({{price:cloudwatch.appsignals.million}})', 'X-Ray and Application Signals'],
        ['Not for new work', 'X-Ray SDKs, the X-Ray daemon and Powertools tracing (a wrapper over the X-Ray SDK): maintenance mode since 25 February 2026, security fixes only', 'Migrate when you next touch the code']
      ] },
      { type: 'table', caption: 'Tracing rules that decide whether you see one trace or two', head: ['Rule', 'Detail'], rows: [
        ['Headers', 'W3C `traceparent` (`00-<32 hex>-<16 hex>-<flags>`) or X-Ray `X-Amzn-Trace-Id` (`Root=1-<8 hex>-<24 hex>;Parent=<16 hex>;Sampled=1`)'],
        ['Java on Lambda', 'Java 17 and later: the header of the invocation is in the system property `com.amazonaws.xray.traceHeader` (other runtimes: `_X_AMZN_TRACE_ID`)'],
        ['Step Functions', 'Joins the caller\'s trace only if `StartExecution` carries the header: the `traceHeader` parameter or the HTTP header (preferred when both exist); the role needs `xray:PutTraceSegments`, `PutTelemetryRecords`, `GetSamplingRules`, `GetSamplingTargets`'],
        ['API Gateway', 'REST APIs send traces to X-Ray; **HTTP APIs do not**: use `Latency` against `IntegrationLatency` and access logs, joined by request ID'],
        ['Sampling', 'Default rule: the first request each second and 5% of the rest, decided at the first service and inherited downstream'],
        ['Search', '`duration` is the whole trace, `responsetime` the first service\'s answer; `annotation[storeId] = "ST-BLR-0113"` needs an annotation (OpenTelemetry attributes become metadata unless listed in `aws.xray.annotations`)'],
        ['Correlate', 'Put the trace ID in every log line; a trace ID in a log line does not prove a stored trace if the request was not sampled']
      ] },
      { type: 'table', caption: 'What to alarm on: KiranaLoop\'s rules', head: ['Page a person for', 'Dashboard or ticket for'], rows: [
        ['p99 of what the customer waits for: `AWS/States` `ExecutionTime` of the saga (order confirmed), p99 `Latency` of the API', 'Causes: the payment function\'s `Duration`, Lambda throttles, DynamoDB throttles, CPU'],
        ['5xx rate of the API (or a 5xx count while traffic is low)', '4xx: usually the client, unless they jump after a release'],
        ['Any message in a dead-letter queue (`ApproximateNumberOfMessagesVisible > 0`)', 'Queue age while it is within the agreed delay'],
        ['A drop in `OrdersPlaced` below its anomaly band, with missing data as breaching', 'Orders per city, order value'],
        ['A failing canary on the critical path', 'Trusted Advisor and AWS Health findings (route them to the topic)'],
        ['The decision rule', 'If the work happens after the response, the response time cannot see it: alarm where the customer waits']
      ] },
      { type: 'table', caption: 'The cost traps of observability', head: ['Trap', 'What it costs', 'Fix'], rows: [
        ['High-cardinality dimensions', '`storeId` as a dimension: 2 names × 20,000 stores ≈ 40,000 metrics, about {{cost:cloudwatch.metric.month * 10000 + cloudwatch.metric.month.next240k * 30000}} a month', 'IDs as properties; ask per-store questions in Logs Insights'],
        ['Verbose logs', 'Ingestion is per GB: 2 GB a day is {{cost:cloudwatch.logs.ingest.gb * 60}} a month in Standard', 'INFO by default, DEBUG dropped before ingestion, no request bodies'],
        ['No retention', 'Storage grows every month: 144 GB after a year is {{cost:cloudwatch.logs.storage.gbmonth * 144}} a month and rising', '7 to 30 days per group, an account-level policy, S3 for long-term keeping'],
        ['Wide queries on a timer', 'A widget scanning 60 GB at every refresh costs {{cost:cloudwatch.logs.insights.gb * 60}} per run', 'Graph metrics; short time ranges in log widgets; slow refresh'],
        ['Sampling everything', '9 million traces a month cost about {{cost:xray.traces.million * 9}} after the free tier', 'Default sampling; a narrow rule while investigating'],
        ['Forgotten dashboards and alarms', '{{price:cloudwatch.dashboard.month}} per dashboard beyond three, {{price:cloudwatch.alarm.month}} per alarm metric, for as long as they exist', 'Keep them in code and delete them with the stack']
      ] },
      { type: 'code', lang: 'bash', caption: 'Commands of Module 12', illustrative: 'A reference list: lessons 12.1 to 12.4 and the lab run each of these, with full arguments, against AWS Emulator and show the real output; variables such as $SAGA_ARN, $TOPIC and $QID come from those runs.', code: `# Metrics and alarms
aws cloudwatch list-metrics --namespace KiranaLoop/Orders
aws cloudwatch get-metric-statistics --namespace AWS/States --metric-name ExecutionTime \\
  --dimensions Name=StateMachineArn,Value="$SAGA_ARN" --extended-statistics p99 --period 60 \\
  --start-time "$(date -u -d '-15 min' +%FT%TZ)" --end-time "$(date -u +%FT%TZ)"
aws cloudwatch put-metric-alarm --alarm-name kl-order-confirm-p99 --namespace AWS/States --metric-name ExecutionTime \\
  --dimensions Name=StateMachineArn,Value="$SAGA_ARN" --extended-statistic p99 --period 60 \\
  --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 2000 --comparison-operator GreaterThanThreshold \\
  --treat-missing-data notBreaching --alarm-actions "$TOPIC" --ok-actions "$TOPIC"
aws cloudwatch put-composite-alarm --alarm-name kl-orders-customer-impact \\
  --alarm-rule 'ALARM("kl-order-confirm-p99") OR ALARM("kl-orders-api-5xx")' --alarm-actions "$TOPIC"
aws cloudwatch set-alarm-state --alarm-name kl-orders-customer-impact --state-value ALARM --state-reason "Game day"
aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate

# Dashboards: keep the body in code, export what is live
aws cloudwatch put-dashboard --dashboard-name kl-orders --dashboard-body file://kl-orders-body.json
aws cloudwatch get-dashboard --dashboard-name kl-orders --query DashboardBody --output text | jq . > kl-orders-dashboard.json

# Logs
aws logs put-retention-policy --log-group-name /aws/lambda/kl-place-order --retention-in-days 7
aws logs put-metric-filter --log-group-name /aws/lambda/kl-place-order --filter-name kl-place-order-errors \\
  --filter-pattern '{ $.level = "ERROR" }' \\
  --metric-transformations metricName=PlaceOrderErrors,metricNamespace=KiranaLoop/Orders,metricValue=1,defaultValue=0
aws logs start-query --log-group-name /aws/lambda/kl-place-order --start-time $(( $(date +%s) - 3600 )) \\
  --end-time "$(date +%s)" --query-string 'filter level = "ERROR" | stats count(*) by errorType'
aws logs get-query-results --query-id "$QID"

# Traces
aws xray get-trace-summaries --start-time $(( $(date +%s) - 900 )) --end-time "$(date +%s)" --filter-expression 'duration >= 3'
aws xray batch-get-traces --trace-ids "$TRACE_ID"
aws stepfunctions update-state-machine --state-machine-arn "$SAGA_ARN" --tracing-configuration enabled=true
aws lambda update-function-configuration --function-name kl-place-order --tracing-config Mode=Active \\
  --logging-config LogFormat=JSON,ApplicationLogLevel=INFO,SystemLogLevel=INFO` }
    ]
  },
  quiz: [
    { id: 'm12-q01', type: 'single', difficulty: 2, lesson: 'm12-l1', stem: 'One UPI gateway in Bengaluru makes 2% of payments 3 seconds slower. `kl-place-order` answers 201 before `kl-order-saga` takes the payment. Which alarm pages for this, without paging for a single freak request?', options: [
      { text: 'p99 of `AWS/States` `ExecutionTime` for `kl-order-saga` above 2,000 ms in 3 of 5 one-minute periods', correct: true, why: 'The saga is where the store owner waits for confirmation, and 2% of orders 3 seconds slower lift its p99 past the line. M of N ignores one slow minute.' },
      { text: 'p99 of `AWS/ApiGateway` `Latency` for `kl-orders-api` above 500 ms in 3 of 5 periods', correct: false, why: 'The API answered 201 in about 200 ms, before the payment happened, so its latency cannot see the delay. Keep this alarm for faults on the synchronous path.' },
      { text: 'Average of `ExecutionTime` above 2,000 ms in 3 of 5 periods', correct: false, why: 'Two orders in a hundred that are 3 seconds slower raise the average by about 60 ms: it stays green.' },
      { text: 'Maximum of the payment function\'s `Duration` above 1,000 ms in 1 of 1 periods', correct: false, why: 'It is a cause metric, and the maximum with 1 of 1 pages on one slow call. Put the payment\'s duration on the dashboard instead.' }
    ] },
    { id: 'm12-q02', type: 'multi', difficulty: 2, lesson: 'm12-l1', stem: 'Which statements about Embedded Metric Format lines printed by `kl-place-order` are true? (Choose two.)', options: [
      { text: 'CloudWatch Logs extracts the metrics from the line asynchronously, so the handler makes no `PutMetricData` call', correct: true, why: 'That is the point of EMF: no extra call, charge or throttling on the request path, and the line stays searchable.' },
      { text: 'Every name in a dimension set must also be a top-level key of the same line, holding the dimension\'s value', correct: true, why: 'EMF reads the value of `Service` and `City` from the keys with those names; a missing key means no valid metric.' },
      { text: '`orderId` can be a dimension at no cost, because the metrics come from logs', correct: false, why: 'Extracted metrics are custom metrics, billed per unique dimension combination: one per order would grow without limit.' },
      { text: 'EMF works in every log class, including Essentials', correct: false, why: 'The Essentials class (formerly Infrequent Access) does not extract EMF, run metric filters or deliver subscription filters.' },
      { text: 'The `_aws.Timestamp` is in epoch seconds', correct: false, why: 'It is in epoch milliseconds; a value in seconds looks like a date in 1970, far outside the two weeks CloudWatch accepts.' }
    ] },
    { id: 'm12-q03', type: 'short', difficulty: 1, lesson: 'm12-l1', stem: 'An alarm has a 60-second period, 5 evaluation periods and 3 datapoints to alarm. At least how many one-minute periods must breach before it can go to ALARM?', accept: ['3', 'three', '3 periods', '3 minutes', 're:^3\\s*(periods?|minutes?|mins?|datapoints?)?$'], explain: 'Datapoints to alarm (M) is 3 out of the last 5 (N). The three breaching periods need not be consecutive, so a single slow minute never pages.' },
    { id: 'm12-q04', type: 'match', difficulty: 1, lesson: 'm12-l1', stem: 'Match each treat-missing-data setting to the KiranaLoop metric it suits best.', pairs: [
      { left: '`notBreaching`', right: 'The 5xx count of `kl-orders-api`: no data means no errors' },
      { left: '`breaching`', right: '`OrdersPlaced` during trading hours: silence means the order path is down' },
      { left: '`ignore`', right: 'A nightly batch metric that reports once a day' },
      { left: '`missing`', right: 'EC2 `CPUUtilization`, which always reports while the instance runs' }
    ], explain: 'The default is `missing`: with every point missing the alarm goes to `INSUFFICIENT_DATA`. Choose per metric: sparse bad-event counts are good when silent, traffic that should never stop is bad when silent, and `ignore` keeps the current state through the gaps of a metric that reports rarely.' },
    { id: 'm12-q05', type: 'single', difficulty: 2, lesson: 'm12-l2', stem: 'To halve ingestion, a teammate recreates `/aws/lambda/kl-place-order` in the Essentials log class (formerly Infrequent Access). Orders still work and their lines arrive. What stops working?', options: [
      { text: 'EMF extraction and metric filters, so `OrdersPlaced` and `PlaceOrderErrors` get no new data; subscription filters stop too', correct: true, why: 'Essentials gives up exactly these features (and Live Tail) for half the ingestion price. Application log groups that feed metrics stay in Standard.' },
      { text: 'Logs Insights queries', correct: false, why: 'Logs Insights works in both classes; it is how Essentials logs are searched.' },
      { text: 'Retention, which Essentials groups cannot set', correct: false, why: 'Retention works the same in both classes, as do storage and query prices.' },
      { text: 'Nothing: the class only changes the price', correct: false, why: 'It changes features too, and the class cannot be changed after the group is created.' }
    ] },
    { id: 'm12-q06', type: 'order', difficulty: 2, lesson: 'm12-l2', stem: 'Put the commands of this Logs Insights query in a working order: the ten store and error combinations with the most errors.', items: [
      'filter level = "ERROR"',
      'stats count(*) as errors by errorType, storeId',
      'sort errors desc',
      'limit 10'
    ], explain: 'Filter first, so `stats` aggregates only error lines (and the query scans less work downstream); `sort` can only use the `errors` field after `stats` has made it; `limit` cuts the sorted result last. With JSON lines no `parse` is needed: `level`, `errorType` and `storeId` are discovered as fields.' },
    { id: 'm12-q07', type: 'single', difficulty: 2, lesson: 'm12-l2', stem: 'After yesterday\'s outage Purvam adds a metric filter `{ $.level = "ERROR" }` to the function\'s log group, but its metric shows nothing for yesterday. Why, and how does he count yesterday\'s errors?', options: [
      { text: 'Metric filters only see events that arrive after the filter exists; a Logs Insights query over yesterday counts them', correct: true, why: 'Filters are not retroactive. Logs Insights reads stored events, as far back as the log group\'s retention.' },
      { text: 'The metric needs 24 hours before it shows data; wait until tomorrow', correct: false, why: 'New data appears within minutes; old events are never processed.' },
      { text: 'JSON filter patterns do not work on Lambda logs; use a term pattern', correct: false, why: 'JSON patterns work on any JSON line; the problem is timing.' },
      { text: 'The default value 0 overwrote yesterday\'s data', correct: false, why: 'The default only fills periods after creation in which logs arrive without a match.' }
    ] },
    { id: 'm12-q08', type: 'single', difficulty: 2, lesson: 'm12-l3', stem: 'In the lab\'s starter, the trace found from an order\'s log line ends at the `StartExecution` call, and `kl-order-saga` shows up in X-Ray as a separate trace. What is missing?', options: [
      { text: 'The trace header in the `StartExecution` request (the `traceHeader` parameter, or the HTTP header an instrumented SDK adds)', correct: true, why: 'Step Functions continues a trace only from a header the caller passes; without it, a traced state machine starts a trace of its own.' },
      { text: 'X-Ray tracing on the `$default` stage of `kl-orders-api`', correct: false, why: 'HTTP APIs do not send traces to X-Ray at all, and the API is not between the function and the saga.' },
      { text: 'A sampling rule with a rate of 100%', correct: false, why: 'Sampling decides whether a trace is recorded, not whether two services share one trace.' },
      { text: 'Transaction Search', correct: false, why: 'Transaction Search keeps every span as a log; it cannot join spans that carry different trace IDs.' }
    ] },
    { id: 'm12-q09', type: 'multi', difficulty: 2, lesson: 'm12-l3', stem: 'Which statements about tracing KiranaLoop\'s HTTP API `kl-orders-api` are true? (Choose two.)', options: [
      { text: 'HTTP APIs send no traces to X-Ray, so each trace starts at the Lambda function', correct: true, why: 'Only REST APIs support X-Ray tracing; the function\'s active tracing or OpenTelemetry layer starts the trace.' },
      { text: 'The API\'s own share of a slow request is visible as `Latency` against `IntegrationLatency`, and in the access log', correct: true, why: '`Latency` includes the integration time and API Gateway\'s overhead; the access log carries `$context.requestId`, which the function can log too.' },
      { text: 'Turning on X-Ray tracing for the stage adds an API Gateway segment to every trace', correct: false, why: 'That setting exists for REST API stages only.' },
      { text: 'The X-Ray daemon must run as a sidecar next to the API', correct: false, why: 'API Gateway is managed; and the daemon is in maintenance mode, with OpenTelemetry recommended instead.' }
    ] },
    { id: 'm12-q10', type: 'short', difficulty: 1, lesson: 'm12-l3', stem: 'In an X-Ray filter expression, which keyword is the length of the whole trace, including work that runs after the first service has answered?', accept: ['duration', 're:^duration$'], explain: '`duration` covers the whole trace; `responsetime` is how long the first service took to answer. For KiranaLoop the two differ because the saga runs after the 201, so slow confirmations are found with `duration > 3`, not `responsetime > 3`.' },
    { id: 'm12-q11', type: 'single', difficulty: 2, lesson: 'm12-l4', stem: 'An EventBridge rule starts a Systems Manager Automation runbook when `kl-orders-customer-impact` enters ALARM. Which runbook is safe to start without a person?', options: [
      { text: 'One that switches payments to queue-only mode: an allowed-values parameter, a check of the current mode before the change and of the new mode after it, and a role that may change only that one parameter', correct: true, why: 'It is reversible and idempotent, verifies its own effect, and cannot do anything else even if it is started by mistake.' },
      { text: 'One that restarts every function and deletes the saga\'s running executions, with an administrator role so it never fails', correct: false, why: 'Destructive and broad: an automatic start needs a narrow, reversible action; anything destructive waits for `aws:approve`.' },
      { text: 'One that scales DynamoDB down to save money during the incident', correct: false, why: 'It changes capacity in the middle of an incident without checking anything, and on-demand tables have no capacity to scale.' },
      { text: 'Any runbook, as long as CloudTrail records it', correct: false, why: 'An audit trail explains what happened afterwards; it does not make an action safe.' }
    ] },
    { id: 'm12-q12', type: 'match', difficulty: 1, lesson: 'm12-l4', stem: 'Match each tool to what it tells KiranaLoop or does for it.', pairs: [
      { left: 'CloudWatch Synthetics canary', right: 'Whether the customer path works at 3 a.m., when no real orders arrive' },
      { left: 'AWS Health events on EventBridge', right: 'Planned maintenance or runtime end of support that affects this account' },
      { left: 'Trusted Advisor on Basic Support', right: 'Service limits checks and six security checks, refreshed by hand' },
      { left: 'Systems Manager Automation', right: 'Runs a tested runbook step by step with a narrow role' }
    ], explain: 'Canaries test from the outside on a schedule; Health reports AWS-side events for your resources at no cost through EventBridge; Basic Support gets all service limits checks plus EBS and RDS public snapshots, S3 bucket permissions, root MFA, open ports and STS global endpoint usage; Automation turns a written procedure into an executable, audited one.' },
    { id: 'm12-q13', type: 'multi', difficulty: 2, lesson: 'm12-l4', stem: 'KiranaLoop\'s CloudWatch bill tripled while traffic stayed flat. Which changes would you suspect first? (Choose three.)', options: [
      { text: '`storeId` was added to the EMF dimension set', correct: true, why: 'Every store becomes a new metric per metric name: tens of thousands of custom metrics.' },
      { text: 'A release turned on DEBUG logging with request bodies', correct: true, why: 'Ingestion is billed per GB and is usually the largest log cost.' },
      { text: 'A dashboard log widget runs a seven-day Logs Insights query at every refresh', correct: true, why: 'Each refresh scans the same data again and is billed per GB scanned.' },
      { text: 'An alarm was changed from the Average to the p99 statistic', correct: false, why: 'A percentile alarm costs the same as any standard alarm.' },
      { text: 'Retention was set to 30 days on every log group', correct: false, why: 'Retention lowers storage cost; it never raises it.' }
    ] },
    { id: 'm12-q14', type: 'single', difficulty: 2, lesson: 'm12-l1', stem: 'During one incident the on-call engineer gets five pages: the 5xx alarm, the p99 alarm, the saga-failures alarm, the DLQ alarm and the orders-drop alarm, all for the same broken deployment. What reduces this to one page without losing any signal?', options: [
      { text: 'A composite alarm whose rule ORs the five and which holds the SNS action, with no actions on the five children', correct: true, why: 'Each child still evaluates and shows on the dashboard; only the composite notifies, once per incident. An actions suppressor can also silence it during planned deployments.' },
      { text: 'Delete four of the alarms', correct: false, why: 'Each watches a different symptom; another incident may show in only one of them.' },
      { text: 'Raise every threshold until only one alarm fires', correct: false, why: 'That hides real problems to fix a notification problem.' },
      { text: 'Send each alarm to a different email address', correct: false, why: 'The same person still receives five notifications, from five places.' }
    ] }
  ],
  review: {
    id: 'm12-review',
    title: 'Weekly review: Modules 10, 11 and 12',
    minutes: 60,
    covers: ['m10', 'm11', 'm12'],
    steps: [
      'Clear your due flashcards first (about 10 minutes), rating honestly.',
      'Take the 12-question mixed quiz drawn from Modules 10, 11 and 12, missed questions first, without looking anything up.',
      'Work through the first incident below on paper before you read its walk-through: write the first three pieces of evidence you would collect, in order, and what each would rule in or out. Then read the walk-through and mark what you missed.',
      'Do the same for the second incident, and add the one test or check that would have stopped the change before it reached `main`.',
      'Explain aloud, in under two minutes, how you would find the cause of "orders are slow" in ten minutes: which alarm or dashboard first, which metric splits symptom from cause, which log line or trace narrows it to one component, and where you look for what changed (deployments, `cdk diff`, CloudTrail).',
      'Pick the weakest lesson from the quiz results, redo its try-it tasks, and write two lines in today\'s note about what you would explain differently now.'
    ],
    quiz: { count: 12, from: ['m10', 'm11', 'm12'] },
    focus: 'The results screen counts misses per lesson. Container misses (Module 10): the task-definition and deployment tables of the Module 10 cheat sheet, then {{lesson:m10-l2}} for health checks, the circuit breaker and rollbacks. Infrastructure-as-code misses (Module 11): {{lesson:m11-l1}} for change sets and replacement, {{lesson:m11-l4}} for assertions and reading `cdk diff`. Observability misses (Module 12): the matching table of this module\'s cheat sheet, then {{lesson:m12-l1}} for alarms and statistics or {{lesson:m12-l3}} for trace context. If an incident walk-through went wrong, write next to it the signal that would have taken you to the cause soonest, and the setting or test that would have prevented the incident.',
    extra: [
      `### Two incident walk-throughs

Interviewers ask "a request is failing, walk me through it" because a good answer shows an order of work, not a list of services. For each incident, decide what you would look at first and why before you read on. Collect evidence in this order: **metrics** (what customers feel, and since when), **logs** (which requests and which component), **traces** (where the time or the error is), **deployment events** (what changed, and when), **CloudTrail** (who changed it, with which parameters). Then name the cause, the fix, and what you change so that it cannot happen again.`,
      `#### Incident 1: catalogue tasks fail health checks after a deploy

**Symptoms.** At 18:02 the pipeline deploys \`kl-catalogue\` 1.7.0 to the ECS service \`kl-catalogue\` in \`kl-cluster\`. Twenty minutes later the service still runs version 1.6.0: the deployment ended \`FAILED\` and was rolled back. Store owners saw nothing, because the old tasks kept serving, but the release is blocked, and every retry fails the same way.`,
      { type: 'steps', items: [
        '**Metrics.** In `AWS/ApplicationELB`, `UnHealthyHostCount` of the target group rises each time a new task registers, then falls when the task is stopped; `HTTPCode_Target_5XX_Count` stays flat and `HealthyHostCount` never drops below 2. So customers are not affected and the new tasks never become healthy: the problem is inside the new version or its health check, not the load balancer.',
        '**Deployment events.** `aws ecs describe-services` shows the deployment with `rolloutState: FAILED`. A little over a minute after each new task started, an event reports that task as unhealthy in the target group because its health checks failed; the last events report that the deployment failed and that the service is rolling back to the 1.6.0 deployment. `aws ecs describe-tasks` on a stopped task gives `stoppedReason: Task failed ELB health checks …` and an exit code 143 (SIGTERM): ECS stopped it; it did not crash.',
        '**Logs.** In `/ecs/kl-catalogue`, the streams of the 1.7.0 tasks end with "warming product cache: 72%" and no "listening on 8080" line: the JVM was still starting when it was stopped. A Logs Insights query over the 1.6.0 and 1.7.0 streams shows start-up rising from about 10 seconds to about 95.',
        '**Traces.** There are none for the failing tasks: the ALB health check is not traced, and no customer request reached them. An empty trace view is evidence too: the failure is before the first request.',
        '**What changed.** `aws ecs describe-task-definition` for revisions 4 and 5: the image tag moved to 1.7.0 and nothing else. The service keeps the `healthCheckGracePeriodSeconds` of 60 from Module 10, chosen for a JVM that started in about 10 seconds, and the target group checks `/health` every 15 seconds. CloudTrail shows `RegisterTaskDefinition` and `UpdateService` by the pipeline role `kl-github-deploy` at 18:02, and no other change.'
      ] },
      { type: 'callout', kind: 'interview', title: 'Cause, fix and prevention', md: `**Cause.** Version 1.7.0 warms a product cache before it opens port 8080, so the service needs about 95 seconds to start. Once the 60-second grace period was over, ECS acted on the failed load balancer checks and replaced each new task, and the {{term:deployment circuit breaker}} counted the replacements and rolled back, as it should.

**Fix.** Make the service tell starting from broken: set \`healthCheckGracePeriodSeconds\` well above the measured start-up (150 seconds), and give the container health check a \`startPeriod\` to match; better still, open the port at once and report \`/health\` as starting until the cache is ready, or warm the cache lazily. Deploy again through the pipeline.

**Prevent it.** Assert the grace period in the CDK unit tests of the service ({{lesson:m11-l4}}), measure start-up time in CI against the health-check budget, keep an alarm on \`UnHealthyHostCount\` and on failed deployments (ECS deployment state changes reach EventBridge), and mark deployments on the dashboard so the next person sees the change and the symptom together.` },
      `#### Incident 2: the order API's p99 jumps after a CDK change

**Symptoms.** At 18:25 \`kl-orders-api-p99\` goes to ALARM: the p99 of \`Latency\` has risen from about 250 ms to about 1,900 ms. \`kl-orders-api-5xx\` stays OK, \`OrdersPlaced\` is unchanged and the saga's p99 is normal. Orders succeed, slowly. At 18:12 a pull request titled "Tidy up Lambda construction" was merged and deployed by GitHub Actions.`,
      { type: 'steps', items: [
        '**Metrics.** `IntegrationLatency` rose exactly as much as `Latency`, so the time is spent in `kl-place-order`, not in API Gateway. `AWS/Lambda` `Duration` p99 of the function went up at 18:14, the minute the stack update finished; `Throttles` and `ConcurrentExecutions` look normal, and DynamoDB latency metrics are flat.',
        '**Logs.** The function\'s JSON lines show `latencyMs` around 1,800 for every request, not just the first one in each environment, so it is not a cold start. Its `platform.report` lines (the JSON form of REPORT) show `memorySizeMB` 128 and `maxMemoryUsedMB` close to 128; before 18:14 they showed 1024.',
        '**Traces.** Slow traces have no long `Restore` subsegment (SnapStart functions show `Restore` instead of `Initialization`): the time is spread over every part of the handler, the DynamoDB calls included. That points at the machine, not at one dependency.',
        '**What changed.** The CloudFormation events of the stack `KlApi` at 18:13 show `UPDATE_COMPLETE` for the function. The pull request\'s `cdk diff` contained `[-] "MemorySize": 1024` for `kl-place-order`, which the reviewer did not notice. The new helper in `Lambdas.java` builds every function with the construct\'s defaults.',
        '**CloudTrail.** `UpdateFunctionConfiguration20150331v2` (the name CloudTrail gives `UpdateFunctionConfiguration`) at 18:13, made by CloudFormation with the CDK execution role during the deployment that `kl-github-deploy` started, with `memorySize: 128` in its request parameters (CloudTrail leaves out the environment variables, not the memory). Nobody changed the function by hand.'
      ] },
      { type: 'callout', kind: 'interview', title: 'Cause, fix and prevention', md: `**Cause.** The refactor stopped setting \`memorySize\`, so the property disappeared from the template and the function went back to the default of 128 MB. Lambda gives CPU in proportion to memory, so the JVM had about an eighth of the CPU it had at 1,024 MB and spent much of it on garbage collection. Every request slowed down, and only the API's p99 alarm could see it, because the delay was on the synchronous path this time.

**Fix.** Put \`memorySize(1024)\` (and the timeout) back into the helper, review the \`cdk diff\`, merge and let the pipeline deploy; publishing a new version moves the alias \`live\` to it. Check the next \`platform.report\` lines for 1024 MB and the p99 back near 250 ms.

**Prevent it.** Add fine-grained assertions on \`MemorySize\`, \`Timeout\`, \`SnapStart\` and the architecture of every function ({{lesson:m11-l4}}); make the pull request workflow fail when the diff changes those properties without a label that says it is intended; deploy to a test stage and run a short load test before production; and keep the API's p99 alarm next to the saga's, because the two catch different faults, as this incident and the lab show.` },
      { type: 'code', lang: 'bash', caption: 'Evidence commands for the two incidents', illustrative: 'For an incident in your own account: the ECS service events, ALB health checks, CloudFormation stack events and CloudTrail records these read are not produced by the course\'s runs; $TASK_ARN and the time window come from the incident.', code: `# Incident 1: the deployment, the stopped tasks, the start-up in the logs
aws ecs describe-services --cluster kl-cluster --services kl-catalogue \\
  --query 'services[0].[deployments[].[taskDefinition, rolloutState, failedTasks], events[:6].message]'
aws ecs describe-tasks --cluster kl-cluster --tasks "$TASK_ARN" \\
  --query 'tasks[0].[stoppedReason, containers[0].exitCode, startedAt, stoppedAt]'
aws ecs describe-services --cluster kl-cluster --services kl-catalogue --query 'services[0].healthCheckGracePeriodSeconds'
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=UpdateService \\
  --start-time "$(date -u -d '-2 hours' +%FT%TZ)" --query 'Events[].[EventTime, Username]' --output text

# Incident 2: where the time went, what the function runs with, and who changed it
aws logs start-query --log-group-name /aws/lambda/kl-place-order \\
  --start-time $(( $(date +%s) - 7200 )) --end-time "$(date +%s)" \\
  --query-string 'filter type = "platform.report" | stats max(record.metrics.maxMemoryUsedMB) as maxMemoryMB, pct(record.metrics.durationMs, 99) as p99 by bin(10m)'
aws cloudformation describe-stack-events --stack-name KlApi \\
  --query 'StackEvents[?ResourceType==\`AWS::Lambda::Function\`] | [:5].[Timestamp, LogicalResourceId, ResourceStatus]' --output text
aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=UpdateFunctionConfiguration20150331v2 \\
  --start-time "$(date -u -d '-2 hours' +%FT%TZ)" --query 'Events[].[EventTime, Username, Resources[0].ResourceName]' --output text` },
      `Compare your notes with the walk-throughs. The common thread: the metrics told you **what** and **since when**, the logs and traces **where**, and the deployment record and CloudTrail **why**. In both incidents the cause was a change that a test or a careful read of the diff could have stopped, which is why Module 11's tests and Module 12's alarms belong to the same pipeline.`
    ]
  }
});
