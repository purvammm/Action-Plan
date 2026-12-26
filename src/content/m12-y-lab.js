/* Module 12 lab: instrument the KiranaLoop order API of Module 8 (kl-orders-api, kl-place-order, kl-order-saga,
   kl-mock-upi-payment) with JSON logs, the EMF metric OrdersPlaced, three alarms with actions, one trace per order
   and the dashboard kl-orders; then inject a 3-second delay in the mock UPI gateway, prove that the latency alarm on
   the saga fires and the trace shows the slow span, and export the dashboard as JSON. Files in
   labs/m12-observability/. Task m12w. */
(function () {
  // --check comparisons: IDs, times, durations and the counts that depend on timing (orders per load run, notifications
  // in arrival order, minutes with data) are replaced, so that only real differences show.
  const N = [
    ['\\b\\d{13}\\b', '<epoch-ms>'],
    ['ORD-2026-\\d{6}', 'ORD-2026-<n>'], ['1-[0-9a-f]{8}-[0-9a-f]{24}', '<trace-id>'], ['\\b\\d\\d:\\d\\d:\\d\\d\\b', '<hh:mm:ss>'],
    ['(<hh:mm:ss> HTTP 201 ORD-2026-<n>\\n)+', '<orders>\n'],
    ['\\d+\\.\\d+ \\(\\d\\d/\\d\\d/\\d\\d <hh:mm:ss>\\)', '<v> (<time>)'], ['-?\\d+ms', '<n>ms'], ['#+', '#'], ['612\\d{9}', '612<n>'],
    ['https://127\\.0\\.0\\.1:\\d+', 'https://127.0.0.1:<port>'], ['\\b\\d+ of \\d+ orders', '<n> of <n> orders'], ['[A-Za-z0-9+/]{15}=', '<api-request-id>'],
    ['\\b[0-9a-f]{8}\\b', '<hex8>'], ['ORDER#2026-12-\\d\\d#', 'ORDER#<date>#'], ['\\d+(\\.\\d+)? bytes', '<n> bytes'], ['\\b\\d{3,5}(\\.\\d+)?\\b', '<n>'],
    ['(OK|ALARM): "kl-[a-z0-9-]+" in ap-south-1', '<notification>'],
    [': (<n>|\\d+)(, (<n>|\\d+))*', ': <values>'], ['(bin\\(1m\\)=[^\\n]*\\n?)+', '<bins>\n'],
    ['has \\d+ JSON', 'has <n> JSON'], ['data: \\d+ orders', 'data: <n> orders'], ['delivered \\d+ notification', 'delivered <n> notification'],
    [' \\d+ missing datapoints? (was|were) treated as \\[NonBreaching\\]\\.', '']
  ];

  COURSE.extendModule('m12', {
    lab: {
      id: 'm12-lab',
      title: 'Instrument the order API and catch a slow payment',
      minutes: 60,
      project: 'P3',
      milestone: 'M12 observability',
      billing: { hourly: true, timerMinutes: 50, warning: `The three alarms and the dashboard \`kl-orders\` have monthly prices that CloudWatch charges by the hour for as long as they exist: about {{cost:(cloudwatch.alarm.month * 3 + cloudwatch.dashboard.month) / 730}} an hour, or {{cost:cloudwatch.alarm.month * 3 + cloudwatch.dashboard.month}} a month if they are forgotten (an account's first 10 alarms and 3 dashboards are free). Small next to a NAT gateway, but they never stop on their own. Custom metrics are charged only for hours in which data arrives, and everything else per request. Run \`cleanup.sh\` before the timer ends.` },
      goal: `Make the order path of Module 8 explain itself, then break it on purpose and prove that it does. You add the three signals of this module to \`kl-place-order\`, \`kl-order-saga\` and \`kl-orders-api\`: one JSON log line per request that carries the order ID and the X-Ray trace ID ({{lesson:m12-l2}}), the business metric \`OrdersPlaced\` in Embedded Metric Format with no \`PutMetricData\` call ({{lesson:m12-l1}}), and one trace per order from the Java function through every state of the saga ({{lesson:m12-l3}}). On top come three alarms that notify the SNS topic \`kl-ops-alerts\`, a metric filter, 7-day retention on every log group and the dashboard \`kl-orders\`. Then you inject the fault a store owner would feel: the mock UPI gateway answers 3 seconds late. The API still answers 201 at once, because the payment happens later in the saga, so the lab is also a lesson in what to alarm on.`,
      done: `With a 3-second delay injected in \`kl-mock-upi-payment\`, the latency alarm **\`kl-order-confirm-p99\`** (the p99 of \`kl-order-saga\`'s \`ExecutionTime\` in \`AWS/States\`, above 2,000 ms in 3 of 5 minutes) goes to **ALARM** and notifies \`kl-ops-alerts\`, while the API's own p99 alarm \`kl-orders-api-p99\` stays quiet. The **trace** of an order placed during the delay starts at \`kl-place-order\` and shows the **slow span** inside the saga. Every request leaves a JSON log line with \`orderId\` and \`traceId\`, \`OrdersPlaced\` has data, and the dashboard **\`kl-orders\` is exported** to \`work/kl-orders-dashboard.json\`. \`verify.sh\` checks these and the configuration: retention on the three log groups, tracing on both functions and the saga, the JSON log format, access logs, the metric filter, and the three alarms (\`kl-order-confirm-p99\`, \`kl-orders-api-p99\`, \`kl-orders-api-5xx\`) on the right metrics with ALARM and OK actions. After \`cleanup.sh\` the sweep is clean.`,
      ran: `Tested on 26 December 2026 in the build sandbox, which has no AWS account. In the example runner, in one group with one AWS Emulator 1.0.1367: the Maven builds of \`solution/\` (19 unit tests) and \`starter/\` (two tests skipped for EXERCISE 1 and 2); \`base-emulator.sh\`, \`seed-stock.sh\`, \`solution/deploy-saga.sh\` and \`solution/deploy-api.sh\`; \`solution/observe.sh\`; one order followed to its log line, its EMF metric and its trace; a minute of normal load; \`inject-delay.sh 3000\` and three minutes of load, until \`kl-order-confirm-p99\` went to ALARM and its notification reached \`kl-ops-inbox\`; the evidence (alarm history, metrics side by side, Logs Insights on both functions, the trace of a slow order); \`inject-delay.sh 0\` and the recovery to OK; the dashboard export; the starter stopping at EXERCISE 5 and 3; \`verify.sh\` (every check passed, with NOTE lines for what only an account shows) and \`cleanup.sh\` with the sweep. The Java handler ran on the build machine through \`LocalApi\`, because the emulator cannot run java25 functions; \`kl-orders.sh\` sent its log lines to \`/aws/lambda/kl-place-order\` and its segment to X-Ray, where the emulator extracted the EMF metrics, applied the metric filter and joined the segment to the saga's. The emulator evaluated the alarms by itself, published \`AWS/States\`, \`AWS/Lambda\` and \`AWS/ApiGateway\` metrics, ran the Python mock gateway with active tracing, traced \`kl-order-saga\` from the header in \`StartExecution\`, ran Logs Insights queries, validated the dashboard and delivered SNS to SQS. Three gaps showed: it records the saga's states with no duration; it runs a Standard workflow inside \`StartExecution\` until the first Wait state, so in the rehearsal the handler waits for the payment (\`LocalTracing\` gives that call 10 seconds so the SDK does not retry it, which made the emulator run the saga twice in an earlier attempt); and it moved an alarm when new data points arrived rather than every minute, so the recovery step keeps placing orders until the alarm is OK. \`tools/cdk-check.sh labs/m12-observability/base-cdk\` passed (four unit tests, cdk-nag with two written acknowledgements); every script passes \`bash -n\` and shellcheck 0.12.0. Not run, because they need a real account: \`cdk deploy\`, kl-place-order on Lambda behind the API, the OpenTelemetry layer and Application Signals, real API Gateway latency and 5xx data, X-Ray traces with state durations and the payment function inside the saga's trace, email notifications and IAM evaluation of the X-Ray and Logs permissions.`,
      setup: [
        `You need the Module 1 baseline (the \`kl-dev\` profile and the sweep), Java 25, Maven 3.10, \`jq\`, \`curl\`, \`zip\`, Python 3, the AWS CDK CLI with the \`cdk bootstrap\` from Module 5, and AWS Emulator. Work in \`labs/m12-observability\`, with the three terminals of Module 8: terminal 1 for your account (\`aws login\`, \`AWS_PROFILE=kl-dev\`), terminal 2 running \`aws-emulator\`, and terminal 3 pointed at it with \`source ../tools/emulator-env.sh\`. Start from a clean account: if the \`kl-orders\` table or \`kl-orders-api\` of Module 8 or Module 11 still exist, run that lab's cleanup first.

**What is ready-made, and what you build.** The order path is the one you built in Module 8, copied here with this lab's tags (\`lab=m12\`): \`base-cdk/\` (the table \`kl-orders\` and the user pool \`kl-store-users\`), \`base-emulator.sh\`, \`seed-stock.sh\` (ten times the Module 8 stock, so the load runs never sell out), \`token.sh\`, and in \`solution/\` the saga, the Java function and the scripts that deploy them. Module 12's additions are the topic: \`OrderTelemetry\` and the trace header in the Java code, the tracing and log settings in \`deploy-saga.sh\` and \`deploy-api.sh\`, and \`observe.sh\` with \`dashboard.jq\` for retention, the metric filter, the topic, the alarms and the dashboard. \`starter/\` has five EXERCISE gaps. Three helpers drive the lab: \`kl-orders.sh\` places, reads, loads and traces orders, \`inject-delay.sh\` makes the mock gateway slow, and \`trace-waterfall.py\` draws a trace.

**What bills.** The alarms and the dashboard are the only lines that keep billing while they exist: monthly prices, charged by the hour (see the warning at the top). Custom metrics are charged only for the hours in which data arrives, and the functions, the saga, the API, logs and traces per request or per GB. \`cleanup.sh\` removes everything that bills.`,
        { type: 'diagram', id: 'm12-lab-d1', title: 'The order path and its signals', desc: 'On the left, you in WSL 2 run kl-orders.sh, which sends POST /orders to the HTTP API kl-orders-api. API Gateway publishes Latency and 5xx metrics and writes an access log line, and passes the request to the Java function kl-place-order, which answers 201 before any payment happens. The function prints one JSON line per request to its log group: CloudWatch Logs keeps it 7 days, a metric filter counts ERROR lines, and the Embedded Metric Format part of the line becomes the metric OrdersPlaced. The function starts the Standard workflow kl-order-saga and passes its X-Ray trace header with StartExecution. The saga invokes the mock UPI gateway kl-mock-upi-payment, where inject-delay.sh adds a 3-second delay. Step Functions publishes the saga\'s ExecutionTime to CloudWatch metrics. The function, the saga and the mock gateway send their segments to X-Ray, which joins them into one trace per order. Three alarms watch the metrics; the one on the saga\'s p99 ExecutionTime fires during the delay and notifies the SNS topic kl-ops-alerts, which delivers to your email and to the test queue kl-ops-inbox. The dashboard kl-orders shows the metrics and a Logs Insights table of the latest orders, and is exported as JSON.', w: 5, h: 3,
          groups: [ { label: 'ap-south-1 · your account (or AWS Emulator)', from: [1, 0], to: [4, 2], kind: 'region' } ],
          nodes: [
            { id: 'you', label: 'You (WSL 2)', sub: 'kl-orders.sh load', icon: 'laptop', at: [0, 0] },
            { id: 'api', label: 'kl-orders-api', sub: 'Latency, 5xx, access log', icon: 'api', at: [1, 0] },
            { id: 'fn', label: 'kl-place-order', sub: '201 first; JSON + EMF line', icon: 'function', at: [2, 0], tone: 'accent' },
            { id: 'saga', label: 'kl-order-saga', sub: 'ExecutionTime, tracing on', icon: 'workflow', at: [3, 0], tone: 'accent' },
            { id: 'upi', label: 'kl-mock-upi-payment', sub: '3-second delay injected', icon: 'function', at: [4, 0], tone: 'bad' },
            { id: 'logs', label: 'Log groups', sub: '7 days, metric filter', icon: 'log', at: [2, 1] },
            { id: 'metrics', label: 'CloudWatch metrics', sub: 'OrdersPlaced, ExecutionTime', icon: 'monitor', at: [3, 1] },
            { id: 'xray', label: 'X-Ray', sub: 'one trace per order', icon: 'trace', at: [4, 1] },
            { id: 'dash', label: 'Dashboard kl-orders', sub: 'exported as JSON', icon: 'monitor', at: [2, 2] },
            { id: 'alarms', label: 'Three alarms', sub: 'kl-order-confirm-p99 fires', icon: 'alarm', at: [3, 2], tone: 'accent' },
            { id: 'topic', label: 'kl-ops-alerts', sub: 'email, kl-ops-inbox', icon: 'topic', at: [4, 2] }
          ],
          edges: [
            { from: 'you', to: 'api', label: 'POST /orders' },
            { from: 'api', to: 'fn' },
            { from: 'fn', to: 'saga', label: 'trace header' },
            { from: 'saga', to: 'upi', label: 'invoke' },
            { from: 'fn', to: 'logs', label: 'stdout', style: 'dashed' },
            { from: 'logs', to: 'metrics', label: 'EMF' },
            { from: 'saga', to: 'metrics', style: 'dotted' },
            { from: 'upi', to: 'xray', label: 'segments', style: 'dotted' },
            { from: 'metrics', to: 'alarms' },
            { from: 'alarms', to: 'topic', label: 'ALARM, OK' },
            { from: 'logs', to: 'dash', style: 'dotted' }
          ] },
        { type: 'table', caption: 'The signals of the order path, and the question each one answers', head: ['Signal', 'Where it comes from', 'What it answers during this incident'], rows: [
          ['One JSON line per request of `kl-place-order`', '`System.out` → `/aws/lambda/kl-place-order` (7 days)', 'Which order, which store, which trace? (`orderId`, `storeId`, `traceId`, `latencyMs`)'],
          ['`OrdersPlaced`, `OrderValueInr` (`KiranaLoop/Orders`, dimensions `Service`, `City`)', 'The `_aws` part of the same line, extracted by CloudWatch Logs', 'Are store owners still ordering, and for how much?'],
          ['`PlaceOrderErrors`', 'Metric filter `kl-place-order-errors` on `{ $.level = "ERROR" }`', 'Is the handler failing requests?'],
          ['`ExecutionTime` p99 of `kl-order-saga` (`AWS/States`)', 'Step Functions, at no charge', 'How long do store owners wait for confirmation? Alarm **`kl-order-confirm-p99`**'],
          ['`Latency` p99 and `5xx` of `kl-orders-api` (`AWS/ApiGateway`)', 'API Gateway, at no charge', 'Is the synchronous path slow or failing? Alarms `kl-orders-api-p99`, `kl-orders-api-5xx`'],
          ['`Duration` of `kl-mock-upi-payment` (`AWS/Lambda`)', 'Lambda, at no charge', 'Which step is slow? A cause: dashboard only'],
          ['Access log of `kl-orders-api`', 'The `$default` stage → `/aws/apigateway/kl-orders-api`', 'What did API Gateway see for one request? (`requestId` = the line\'s `apiRequestId`)'],
          ['One trace per order', 'Lambda active tracing, the OpenTelemetry layer, Step Functions tracing', 'Where exactly did the time go for this order?']
        ] },
        `**Decisions to notice.**

- **Alarm on what the fault slows.** \`kl-place-order\` writes the order, starts the saga and answers 201 in about 200 ms; the payment happens afterwards, inside \`kl-order-saga\`. A 3-second delay at the UPI gateway therefore leaves the API's latency where it was, and an alarm on it would stay green while every store owner waits for a confirmation. So the latency alarm \`kl-order-confirm-p99\` watches the p99 of the saga's \`ExecutionTime\`, the time from the start to the close of each execution: Step Functions publishes it at no charge, and it measures what the store owner waits for. \`kl-orders-api-p99\` stays, because a slow synchronous path is a different fault with a different cause. The payment function's \`Duration\` is a cause, not a symptom: it goes on the dashboard, not on the pager. Lesson 12.1 rehearsed the same alarm on a custom \`OrderConfirmLatency\` metric; the saga's own metric measures the same interval with no code and no custom-metric charge, and keeps reporting when your code is broken.
- **3 of 5 minutes, missing data as good.** One slow minute does not page anyone; three in five do. No executions means nothing is slow, and no 5xx means no errors, so missing data counts as not breaching. A saga that never closes produces no \`ExecutionTime\` at all: the reflection question comes back to this.
- **One action per alarm, here.** Each alarm notifies \`kl-ops-alerts\` on ALARM and on OK, so you can watch each one. In production, put them under the composite alarm of {{lesson:m12-l1}}, so that one incident is one page.
- **The order's log line is its metric.** It is printed with \`System.out.println\`: with the JSON log format, Lambda wraps \`LambdaLogger\` output in its own JSON object, which would bury the \`_aws\` directive inside \`message\`, while a line that already is JSON passes through unchanged. \`orderId\` and \`storeId\` stay plain properties; the only dimensions are \`Service\` and \`City\`. Replays of an \`Idempotency-Key\` are logged but not counted.
- **The trace header crosses the asynchronous hop.** Step Functions joins a caller's trace only if the caller passes its trace header. Lambda gives a Java function its header in the system property \`com.amazonaws.xray.traceHeader\`; \`StepFunctionsSaga\` passes it to \`StartExecution\`, and the OpenTelemetry layer's SDK instrumentation also sends one as an HTTP header, which Step Functions prefers.
- **An HTTP API sends no traces to X-Ray.** Only REST APIs do. So each trace starts at \`kl-place-order\`, and API Gateway's share of a request is in its metrics (\`Latency\` against \`IntegrationLatency\`) and in the access log, joined to the function's line by request ID.
- **Seven days of logs.** Every log group of the lab gets its retention before its first line arrives, and \`observe.sh\` sets it again on all three.`
      ],
      steps: [
        { title: 'Build kl-place-order with its telemetry, and run the unit tests', md: `The Maven project is Module 8's \`kl-place-order\` with one new class and two changes. \`OrderTelemetry\` builds the JSON line of each request and, for a new order, turns it into an Embedded Metric Format document. \`PlaceOrderHandler\` prints that line once per request. \`StepFunctionsSaga\` passes the invocation's trace header to \`StartExecution\`. Two classes are for the rehearsal only and stay out of the Lambda zip: \`LocalApi\`, which plays API Gateway and Lambda as in Module 8, and \`LocalTracing\`, which records the handler's SDK calls as X-Ray subsegments, the job the OpenTelemetry layer does in Lambda. Build both folders; the dependencies are those of Module 8.`,
          code: { lang: 'bash', code: `(cd solution && mvn -q -B package)
grep -h 'Tests run' solution/target/surefire-reports/*.txt
(cd starter && mvn -q -B package)
grep -h 'Tests run' starter/target/surefire-reports/*.txt | grep 'Skipped: [1-9]'`, run: { id: 'm12-lab-build', env: 'bash', transcript: true, cwd: 'labs/m12-observability', timeout: 600, normalize: [['Time elapsed: [0-9.]+ s', 'Time elapsed: <t> s']] } },
          expect: `Five test classes and 19 tests with no failures in \`solution/\`: the 12 of Module 8, five for \`OrderTelemetry\` and two for \`StepFunctionsSaga\`. The starter compiles, with one skipped test for each Java exercise.` },
        { title: 'Read what the handler now writes', md: `Open \`solution/src/main/java/com/kiranaloop/orders/OrderTelemetry.java\` next to this excerpt. Every request prints exactly one line, after the reply is known, so a single Logs Insights query or metric filter can see the route, the status and the time together. The trace header comes from Lambda, not from the request, and is read once per invocation.`,
          code: { lang: 'java', code: `// PlaceOrderHandler.handleRequest: one JSON line per request, printed to stdout
OrderTelemetry.Request request = new OrderTelemetry.Request(route, storeId, context.getAwsRequestId(),
    event.getRequestContext() == null ? null : event.getRequestContext().getRequestId(),
    System.getProperty(OrderTelemetry.TRACE_PROPERTY), environmentId);
long latencyMs = (System.nanoTime() - started) / 1_000_000;
System.out.println(OrderTelemetry.toJson(OrderTelemetry.line(Instant.now(), request, reply, latencyMs)));

// OrderTelemetry.line: a new order (201, not a replay) also becomes an EMF document
if (status == 201 && !reply.replayed() && total instanceof Number n) {
  addOrderMetrics(line, now.toEpochMilli(), n.intValue());
}

// StepFunctionsSaga.start: the saga joins the trace of the request that started it
String traceHeader = System.getProperty(OrderTelemetry.TRACE_PROPERTY, "");
sfn.startExecution(b -> {
  b.stateMachineArn(stateMachineArn).name(orderId).input(inputJson);
  if (!traceHeader.isBlank()) {
    b.traceHeader(traceHeader);   // Root=<trace ID>;Parent=<segment ID>;Sampled=<0 or 1>
  }
});`, illustrative: 'An excerpt of three files in solution/src/main/java/com/kiranaloop/orders; the following steps run them through LocalApi against AWS Emulator.' },
          expect: `In \`OrderTelemetry.java\`, find the keys every line carries and the \`_aws\` object of \`addOrderMetrics\`; in \`OrderTelemetryTest.java\`, the two assertions that fail if \`orderId\` or \`storeId\` ever becomes a dimension.` },
        { title: 'Rehearse in AWS Emulator: the order path, with tracing and JSON logs', md: `Start AWS Emulator in terminal 2 and point terminal 3 at it. The base and the stock come first, then the saga and the function. Compared with Module 8, \`deploy-saga.sh\` turns on Lambda active tracing for the mock gateway (with \`KL_PAYMENT_DELAY_MS=0\`) and X-Ray tracing for \`kl-order-saga\`, with the four X-Ray actions on the saga's role; \`deploy-api.sh\` adds active tracing and the JSON log format to \`kl-place-order\`, JSON access logs on the API's \`$default\` stage and, when \`KL_OTEL_LAYER_ARN\` is set, the OpenTelemetry layer. AWS Emulator serves no layers of other accounts, so the rehearsal runs without it.`,
          code: { lang: 'bash', code: `./base-emulator.sh
./seed-stock.sh
solution/deploy-saga.sh
solution/deploy-api.sh`, run: { id: 'm12-lab-deploy', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 300, normalize: N } },
          expect: `\`kl-mock-upi-payment\` with \`Active\` tracing and no injected delay, \`kl-order-saga\` with \`tracing=true\`, \`kl-place-order\` version 1 with SnapStart \`On\`, \`Active\` tracing, the \`JSON\` log format and no layer, both routes behind \`JWT\`, and the access log in \`/aws/apigateway/kl-orders-api\`.` },
        { title: 'Rehearse: the observability layer', md: `Read \`solution/observe.sh\` and \`solution/dashboard.jq\`, then run the script. It sets 7-day retention on the three log groups, creates the metric filter, the topic \`kl-ops-alerts\` with \`kl-ops-inbox\` subscribed (an SQS queue that stands in for your inbox, so scripts can read the notifications), the three alarms and the dashboard. The dashboard is a jq program because a dashboard body is JSON, which allows no comments and no parameters; jq fills in the API ID, the saga's ARN and the account. Predict the state of the three alarms right after they are created.`,
          code: { lang: 'bash', code: `solution/observe.sh`, run: { id: 'm12-lab-observe', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 300, normalize: N } },
          expect: `Three log groups with 7 days, the metric filter on \`{ $.level = "ERROR" }\`, the SQS subscription, three alarms in \`INSUFFICIENT_DATA\` (no evaluation yet), each with one action, and a dashboard of 9 widgets with no validation messages.` },
        { title: 'Rehearse: one order, followed through its log line, its metric and its trace', md: `Before breaking anything, follow one healthy order through all three signals. \`kl-orders.sh trace\` reads the order's line in \`/aws/lambda/kl-place-order\`, takes its \`traceId\` and asks X-Ray for that trace: this is how you go from "ORD-2026-… is stuck" to the right trace in seconds. Logs Insights finds the same order by its fields, and the EMF part of its line has already become a data point of \`OrdersPlaced\`. A minute of normal load then gives the dashboard a baseline.`,
          code: { lang: 'bash', code: `OUT=$(./kl-orders.sh place --item PR-ATTA-5KG:2); echo "$OUT"
ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
./kl-orders.sh wait "$ORDER"
./kl-orders.sh trace "$ORDER"
q() {   # a Logs Insights query over the last 15 minutes of one log group
  local id
  id=$(aws logs start-query --log-group-name "$1" --query-string "$2" --query queryId --output text \\
    --start-time $(( $(date +%s) - 900 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json | jq -r '.results[] | map(select(.field != "@ptr") | "\\(.field)=\\(.value)") | join("  ")'
}
q /aws/lambda/kl-place-order 'fields orderId, status, latencyMs, traceId | filter ispresent(OrdersPlaced) | limit 3'
aws cloudwatch get-metric-statistics --namespace KiranaLoop/Orders --metric-name OrdersPlaced \\
  --dimensions Name=Service,Value=kl-place-order Name=City,Value=Pune --statistics Sum --period 60 \\
  --start-time "$(date -u -d '-5 min' +%FT%TZ)" --end-time "$(date -u -d '+1 min' +%FT%TZ)" --query 'Datapoints[].Sum' --output text
./kl-orders.sh load 1 10 | tail -2`, run: { id: 'm12-lab-order', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 400, normalize: N } },
          expect: `The handler's JSON line, with its \`_aws\` directive, then \`HTTP 201\` and the saga \`SUCCEEDED\` through ReserveStock, MockUpiPayment and ConfirmOrder. The waterfall shows \`kl-place-order\` at about 250 ms with two DynamoDB calls and the \`StartExecution\` call, and \`kl-order-saga\` under it. The emulator records the saga's states with no duration; in your account each state has its own time. Logs Insights returns the order's fields, \`OrdersPlaced\` for Pune has a Sum of 1, and the minute of load places six more orders.` },
        { title: 'Rehearse: inject the 3-second delay and watch the alarms', md: `Now the fault. \`inject-delay.sh 3000\` sets \`KL_PAYMENT_DELAY_MS\` on \`kl-mock-upi-payment\`, so every payment waits 3 seconds, as a slow UPI switch would. Three minutes of load then place an order every 10 seconds. Predict which of the three alarms goes to ALARM, and after how many minutes, before you run it. In your account allow up to five minutes: metrics arrive about a minute late, and alarms are evaluated once a minute.`,
          code: { lang: 'bash', code: `./inject-delay.sh 3000
./kl-orders.sh load 3 10
for i in $(seq 1 24); do
  [ "$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)" = ALARM ] && break
  sleep 5
done
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 kl-orders-api-p99 kl-orders-api-5xx \\
  --query 'MetricAlarms[].[AlarmName, StateValue]' --output text
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateReason' --output text
QURL=$(aws sqs get-queue-url --queue-name kl-ops-inbox --query QueueUrl --output text)
aws sqs receive-message --queue-url "$QURL" --max-number-of-messages 10 --visibility-timeout 0 \\
  --query 'Messages[].Body' --output json | jq -r '.[] | fromjson | .Subject'`, run: { id: 'm12-lab-fault', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 900, normalize: N } },
          expect: `Every order still answers 201. After the third slow minute \`kl-order-confirm-p99\` is \`ALARM\`, and its reason lists three p99 data points of about 3,600 ms against the threshold of 2,000. The inbox holds its ALARM notification next to the OK notifications the three alarms sent when they were first evaluated. \`kl-orders-api-p99\` and \`kl-orders-api-5xx\` stay \`OK\`: in the rehearsal no request passes through \`kl-orders-api\`, because \`LocalApi\` plays it, and in your account they stay OK for the reason this lab is about.` },
        { title: 'Rehearse: follow the evidence from the alarm to the slow span', md: `Follow the evidence the way you would at 2 a.m.: the alarm says what customers feel, the metrics say which part is slow, the logs say which orders, and the trace says where the time went. One \`get-metric-data\` call puts the saga's p99, the payment function's p99, the handler's errors and the API's p99 side by side, minute by minute. The mock gateway's own JSON lines carry \`delayMs\` and \`latencyMs\`, which Logs Insights groups by minute. The newest slow payment names an order, and its trace is one command away.

In this rehearsal \`kl-place-order\`'s own span is long too, about 3.2 seconds. That is a gap of the emulator, not of the design: AWS Emulator runs a Standard workflow inside the \`StartExecution\` call until the workflow's first Wait state, so the handler waits for the payment (AWS starts the execution and answers at once; \`LocalTracing\` gives that one call 10 seconds in the rehearsal, or the SDK would time out after 800 ms, retry, and the emulator would run the saga twice). In your account the same waterfall shows \`kl-place-order\` at about 200 ms and the 3 seconds inside \`MockUpiPayment\` and \`kl-mock-upi-payment\`, the picture of {{lesson:m12-l3}}.`,
          code: { lang: 'bash', code: `aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate --output json \\
  | jq -r '.AlarmHistoryItems[0] | "\\(.Timestamp)  \\(.HistorySummary)"'
SAGA_ARN=$(aws stepfunctions list-state-machines --query "stateMachines[?name=='kl-order-saga'].stateMachineArn | [0]" --output text)
API_ID=$(aws apigatewayv2 get-apis --query "Items[?Name=='kl-orders-api'].ApiId | [0]" --output text)
jq -n --arg saga "$SAGA_ARN" --arg api "$API_ID" '[
  {Id: "saga", Label: "kl-order-saga ExecutionTime p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/States",
     MetricName: "ExecutionTime", Dimensions: [{Name: "StateMachineArn", Value: $saga}]}}},
  {Id: "upi", Label: "kl-mock-upi-payment Duration p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/Lambda",
     MetricName: "Duration", Dimensions: [{Name: "FunctionName", Value: "kl-mock-upi-payment"}]}}},
  {Id: "errors", Label: "PlaceOrderErrors", MetricStat: {Period: 60, Stat: "Sum", Metric: {Namespace: "KiranaLoop/Orders",
     MetricName: "PlaceOrderErrors"}}},
  {Id: "api", Label: "kl-orders-api Latency p99", MetricStat: {Period: 60, Stat: "p99", Metric: {Namespace: "AWS/ApiGateway",
     MetricName: "Latency", Dimensions: [{Name: "ApiId", Value: $api}]}}}]' > side-by-side.json
aws cloudwatch get-metric-data --metric-data-queries file://side-by-side.json --scan-by TimestampAscending \\
  --start-time "$(date -u -d '-15 min' +%FT%TZ)" --end-time "$(date -u -d '+1 min' +%FT%TZ)" --output json \\
  | jq -r '.MetricDataResults[] | "\\(.Label): \\(.Values | map(floor | tostring) | join(", "))"'
rm side-by-side.json
q() {   # the Logs Insights helper of the previous step
  local id
  id=$(aws logs start-query --log-group-name "$1" --query-string "$2" --query queryId --output text \\
    --start-time $(( $(date +%s) - 900 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json | jq -r '.results[] | map(select(.field != "@ptr") | "\\(.field)=\\(.value)") | join("  ")'
}
q /aws/lambda/kl-mock-upi-payment 'filter outcome = "PAID" | stats count(*) as payments, max(delayMs) as delayMs, pct(latencyMs, 99) as p99 by bin(1m)'
ORDER=$(aws logs filter-log-events --log-group-name /aws/lambda/kl-mock-upi-payment --filter-pattern '{ $.delayMs = 3000 }' \\
  --query 'events[-1].message' --output json | jq -r 'fromjson | .orderId')
./kl-orders.sh trace "$ORDER"`, run: { id: 'm12-lab-evidence', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 300, normalize: N } },
          expect: `The alarm history's last move, from OK to ALARM. Side by side: the saga's p99 jumps from about 600 ms to about 3,600 ms and the payment function's from a few milliseconds to about 3,000, while \`PlaceOrderErrors\` stays 0, so nothing failed: it is slow. The API row has no values here because no request went through \`kl-orders-api\`; in your account it stays flat. Logs Insights shows the payments of each minute with their \`delayMs\` and p99, and the trace of the newest slow order puts the time under \`kl-order-saga\`.` },
        { title: 'Rehearse: remove the delay and watch the alarm recover', md: `Fix the fault and let the alarm close the incident: remove the delay and keep the orders flowing for four minutes, as store owners would. The OK notification is how the people who were paged learn that it is over. Predict how long the alarm stays in ALARM after the last slow minute.`,
          code: { lang: 'bash', code: `./inject-delay.sh 0
./kl-orders.sh load 4 10 | tail -1
for i in $(seq 1 12); do
  [ "$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)" = OK ] && break
  sleep 5
done
aws cloudwatch describe-alarm-history --alarm-name kl-order-confirm-p99 --history-item-type StateUpdate --output json \\
  | jq -r '.AlarmHistoryItems[] | "\\(.Timestamp)  \\(.HistorySummary)"'`, run: { id: 'm12-lab-recover', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 900, normalize: N } },
          expect: `New orders confirm fast again, and a few minutes after the last slow minute (about four here) the alarm is \`OK\`: it needs fewer than 3 breaching points among the last 5. The history, newest first, shows the alarm going from INSUFFICIENT_DATA to OK when it was created, to ALARM during the delay and back to OK, and each move sent a notification to \`kl-ops-alerts\`. (In this rehearsal the emulator moved the alarm on arriving data points, so the run keeps placing orders until it is OK; CloudWatch evaluates every minute either way.)` },
        { title: 'Export the dashboard as JSON', md: `A dashboard someone built by clicking is gone the day someone deletes it. \`get-dashboard\` returns the body exactly as CloudWatch stores it; \`jq .\` makes it readable. Copy \`work/kl-orders-dashboard.json\` into your \`kiranaloop-platform\` repository (for example as \`observability/kl-orders-dashboard.json\`) before \`cleanup.sh\` deletes \`work/\`. The export holds your account ID, the API ID and the saga's ARN, so treat it as generated output: the source stays \`dashboard.jq\`, or a \`Dashboard\` construct in the CDK app of Module 11.`,
          code: { lang: 'bash', code: `mkdir -p work
aws cloudwatch get-dashboard --dashboard-name kl-orders --query DashboardBody --output text | jq . > work/kl-orders-dashboard.json
jq -r '.widgets[] | "\\(.type)\\t\\(.x),\\(.y)\\t\\(.properties.title // "title row")"' work/kl-orders-dashboard.json
wc -c < work/kl-orders-dashboard.json | awk '{print $1 " bytes"}'`, run: { id: 'm12-lab-export', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', normalize: N } },
          expect: `Nine widgets with their positions: the title row, three symptom graphs, three cause graphs, the alarm status and the Logs Insights table, about 8 KB of JSON.` },
        { title: 'Write your own: the five exercises', md: `Fill the gaps in \`starter/\`. Each one says what breaks without it:

1. \`OrderTelemetry.addOrderMetrics\`: the \`_aws\` directive and the two metric values. Without it orders still work, which is right (telemetry must never break the order path), but \`OrdersPlaced\` has no data and the first graph stays empty.
2. \`StepFunctionsSaga.start\`: pass the trace header to \`StartExecution\`. Without it the saga starts a trace of its own, and the trace you find from an order's log line ends at the \`StartExecution\` call.
3. \`observe.sh\`: the alarm \`kl-order-confirm-p99\` on the p99 of \`AWS/States\` \`ExecutionTime\`. Without it nothing pages anyone when payments are slow.
4. \`dashboard.jq\`: the graph of the saga's \`ExecutionTime\`, the first thing the person on call needs.
5. \`deploy-saga.sh\`: X-Ray permissions on the saga's role and tracing on the state machine.

The scripts stop with a message while an exercise is missing, as below; the Java gaps show in the output instead. When the Java is done, delete the \`@Disabled\` lines in \`src/test/java\`, run \`(cd starter && mvn -q -B package)\` so the tests check your work, then \`export KL_CODE="$PWD/starter"\` so that \`kl-orders.sh\` runs your handler, and repeat the rehearsal with \`starter/deploy-saga.sh\`, \`starter/deploy-api.sh\` and \`starter/observe.sh\` (run \`./cleanup.sh\` against the emulator first for a clean start).`,
          code: { lang: 'bash', code: `starter/deploy-saga.sh
OUT=$(KL_CODE="$PWD/starter" ./kl-orders.sh place); ORDER=$(tail -1 <<< "$OUT" | jq -r .orderId)
grep '^{"timestamp"' <<< "$OUT" | jq -c '{message, orderId, traceId, emf: has("_aws")}'
./kl-orders.sh wait "$ORDER" | head -1
./kl-orders.sh trace "$ORDER"
starter/observe.sh > /dev/null`, run: { id: 'm12-lab-starter', env: 'emulator', transcript: true, cwd: 'labs/m12-observability', timeout: 300, expectExit: 'nonzero', normalize: N } },
          expect: `\`starter/deploy-saga.sh\` stops before it changes anything: "EXERCISE 5 is not done". The starter's handler answers 201, but its line has no \`_aws\` (EXERCISE 1). The saga still confirms the order, yet the order's trace holds only \`kl-place-order\` and its three SDK calls: the saga is in a trace of its own (EXERCISE 2). \`starter/observe.sh\` stops at "EXERCISE 3 is not done".` },
        { title: 'Deploy the base and the order path in your account', md: `Open terminal 1, which is not pointed at the emulator, sign in, and deploy base-cdk. Turn on Application Signals once for the account (it creates a service-linked role), then build your starter and deploy it with two values the scripts read from the environment: the ap-south-1 ARN of the Java layer from the table "AWS Lambda Layer for OpenTelemetry ARNs" on the [ADOT Lambda page](https://aws-otel.github.io/docs/getting-started/lambda/) (layer versions change often, so the lab does not pin one), and the email address for \`kl-ops-alerts\`. Confirm the subscription from the email AWS sends, or no notification arrives. Publishing the SnapStart version takes a minute or two, as in Module 8.`,
          code: { lang: 'bash', code: `aws login --profile kl-dev --remote
export AWS_PROFILE=kl-dev
(cd base-cdk && cdk deploy -c expires="$(date -u -d '+2 days' +%F)")
./seed-stock.sh
aws application-signals start-discovery
read -r -p 'Java layer ARN for ap-south-1 (ADOT Lambda page): ' KL_OTEL_LAYER_ARN; export KL_OTEL_LAYER_ARN
read -r -p 'Email address for kl-ops-alerts: ' KL_ALERT_EMAIL; export KL_ALERT_EMAIL
(cd starter && mvn -q -B package)
starter/deploy-saga.sh
starter/deploy-api.sh
starter/observe.sh`, illustrative: 'Needs a real AWS account: AWS Emulator cannot run java25 or attach the OpenTelemetry layer, and only your account sends email.' },
          expect: `The stack outputs as in Module 8, \`kl-place-order\` version 1 \`On\`, \`Active\`, \`JSON\` and \`1\` layer, the line "email subscription for …: open the message from AWS Notifications and confirm it", and the three alarms. In the CloudWatch console, the dashboard \`kl-orders\` appears under Dashboards.` },
        { title: 'Break it in your account and read the real trace', md: `Give the dashboard a few normal minutes, inject the delay and keep the load running while you watch the dashboard and your inbox. Then read the real trace and Application Signals: this is the picture the rehearsal could only approximate.`,
          code: { lang: 'bash', code: `./kl-orders.sh load 2 10 | tail -1
./inject-delay.sh 3000
./kl-orders.sh load 6 10 | tail -1
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 kl-orders-api-p99 kl-orders-api-5xx \\
  --query 'MetricAlarms[].[AlarmName, StateValue]' --output text
ORDER=$(aws logs filter-log-events --log-group-name /aws/lambda/kl-mock-upi-payment --filter-pattern '{ $.delayMs = 3000 }' \\
  --query 'events[-1].message' --output json | jq -r 'fromjson | .orderId')
./kl-orders.sh trace "$ORDER"
./inject-delay.sh 0
./kl-orders.sh load 5 10 | tail -1
mkdir -p work && aws cloudwatch get-dashboard --dashboard-name kl-orders --query DashboardBody --output text | jq . > work/kl-orders-dashboard.json`, illustrative: 'Needs a real AWS account: the calls through kl-orders-api, real traces and the email notifications happen only there.' },
          expect: `An ALARM email for \`kl-order-confirm-p99\` within about five minutes of the first slow order, none for \`kl-orders-api-p99\`, and an OK email a few minutes after the delay is removed. The waterfall starts with \`kl-place-order\` at about 200 ms; under \`kl-order-saga\`, \`MockUpiPayment\` and the segments of \`kl-mock-upi-payment\` take about 3,000 ms each. On the dashboard the saga's p99 climbs while the API's stays flat. In Application Signals, \`kl-place-order\` appears with its latency, faults and the DynamoDB and Step Functions calls the layer recorded.` }
      ],
      verify: {
        md: `\`verify.sh\` checks the configuration first: retention on the three log groups, active tracing and the JSON log format on \`kl-place-order\`, active tracing on the mock gateway, tracing on \`kl-order-saga\`, the API's access log, the metric filter, the three alarms with their metrics, statistics, thresholds and ALARM and OK actions on \`kl-ops-alerts\`, the inbox subscription and the dashboard. Then the Done criteria, from what the last two hours left behind: JSON lines with an order ID and a trace ID, \`OrdersPlaced\` data, an ALARM in the history of \`kl-order-confirm-p99\` whose breaching data points are all above 3,000 ms, the API's p99 alarm quiet, notifications in the inbox, a trace that starts at \`kl-place-order\` with a slow span of at least 2,900 ms below it, and the export matching the live dashboard. NOTE lines are information, not checks. Here it ran against AWS Emulator after the recovery; in your account the NOTE about the handler waiting becomes a check that \`kl-place-order\` answered in under a second.`,
        code: { lang: 'bash', code: `./verify.sh`, run: { id: 'm12-lab-verify', env: 'emulator', cwd: 'labs/m12-observability', timeout: 600, normalize: N } }
      },
      failures: [
        { symptom: '`kl-order-confirm-p99` stays `OK` (or `INSUFFICIENT_DATA`) although the payments are slow, and the dashboard\'s confirmation graph is empty.', cause: 'The alarm does not watch the metric the saga publishes: the `StateMachineArn` dimension is mistyped or names another state machine, the statistic is `Average` instead of `p99`, or the alarm was created on the API\'s `Latency`. Or there was too little slow traffic: three of five one-minute periods must breach, and in your account metrics arrive about a minute late.', fix: 'Copy the dimensions from `aws cloudwatch list-metrics --namespace AWS/States --metric-name ExecutionTime`, compare them with `aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query "MetricAlarms[0].[Dimensions, ExtendedStatistic]"`, and re-run `observe.sh`. Keep `./kl-orders.sh load` running for at least five minutes after `./inject-delay.sh 3000`, and read the alarm\'s `StateReason`, which lists the data points it judged.' },
        { symptom: '`./kl-orders.sh trace ORD-…` shows `kl-place-order` and its SDK calls but no `kl-order-saga`, while X-Ray holds the saga in a separate trace (or nothing at all).', cause: 'The trace context did not cross the asynchronous hop: `StartExecution` carried no trace header (EXERCISE 2), tracing is off on `kl-order-saga`, or its role lacks the X-Ray actions, so Step Functions cannot send its segments (EXERCISE 5). In your account a request that was not sampled has no trace at all; at the lab\'s load every request falls inside the reservoir of one a second.', fix: 'Check `aws stepfunctions describe-execution --execution-arn …:ORD-… --query traceHeader` (empty means no header was passed), `aws stepfunctions describe-state-machine --state-machine-arn … --query tracingConfiguration` and the role\'s policy in `aws iam get-role-policy --role-name kl-order-saga-role --policy-name kl-order-saga-role-access`. Fix and redeploy, then place a new order: X-Ray cannot join traces after the fact. Allow half a minute after the saga ends before you look.' },
        { symptom: 'Orders succeed and their lines are in `/aws/lambda/kl-place-order`, but `OrdersPlaced` never appears in `aws cloudwatch list-metrics --namespace KiranaLoop/Orders`.', cause: 'CloudWatch Logs found no valid EMF document: the line was written through `LambdaLogger`, which the JSON log format wraps in its own object so `_aws` sits inside `message`; `Timestamp` is in seconds instead of milliseconds, or older than two weeks; a dimension named in `Dimensions` has no top-level key of the same name; or the log group uses the Essentials class (formerly Infrequent Access), which extracts no metrics.', fix: 'Read one raw line with `aws logs filter-log-events --log-group-name /aws/lambda/kl-place-order --max-items 1`: it must start with `{` and have `_aws`, `Service`, `City` and `OrdersPlaced` at the top level. Check the class with `aws logs describe-log-groups --log-group-name-prefix /aws/lambda/kl-place-order --query "logGroups[0].logGroupClass"`; a group created in the wrong class must be deleted and created again as Standard. The unit test `aNewOrderIsAnEmbeddedMetricFormatDocument` catches the first three causes before you deploy.' }
      ],
      cleanup: {
        md: `\`cleanup.sh\` deletes newest first: the dashboard and the three alarms, the metric filter, the topic (its subscriptions go with it) and the inbox, then the order path as in Module 8 (the API and its access log group, \`kl-place-order\` with its versions, alias, log group and role, \`kl-order-saga\` and its role, \`kl-mock-upi-payment\` with its log group and role), then the base (the stack \`KlOrdersBase\` in your account, or what \`base-emulator.sh\` built), then \`work/\` with the exported dashboard. Custom metrics and X-Ray traces cannot be deleted; they cost nothing more once no data arrives. It ends with the sweep. Here it ran against the emulator after \`verify.sh\`.`,
        code: { lang: 'bash', code: `./cleanup.sh`, run: { id: 'm12-lab-cleanup', env: 'emulator', cwd: 'labs/m12-observability', timeout: 300, normalize: [['\\d\\d:\\d\\d UTC', '<hh:mm> UTC']] } }
      },
      cost: {
        items: [
          { label: 'Three standard alarms (percentile alarms are standard alarms), billed by the hour while they exist', price: 'cloudwatch.alarm.month', qty: 3, per: 'month' },
          { label: 'The dashboard kl-orders, billed by the hour while it exists (an account\'s first three dashboards are free)', price: 'cloudwatch.dashboard.month', qty: 1, per: 'month' },
          { label: 'Custom metrics OrdersPlaced and OrderValueInr for Pune, and PlaceOrderErrors: three metrics for about two hours with data', price: 'cloudwatch.metric.month', qty: 0.0082, per: 'lab' },
          { label: 'CloudWatch Logs ingestion: JSON and EMF lines, access logs and Lambda platform lines (under 1 MB)', price: 'cloudwatch.logs.ingest.gb', qty: 0.001, per: 'lab' },
          { label: 'Logs Insights: the lab\'s queries and the dashboard\'s log widget, which runs its query at every refresh', price: 'cloudwatch.logs.insights.gb', qty: 0.01, per: 'lab' },
          { label: 'X-Ray: about 100 traces recorded (100,000 a month are free)', price: 'xray.traces.million', qty: 0.0001, per: 'lab' },
          { label: 'X-Ray: traces retrieved and scanned by kl-orders.sh trace and verify.sh (1 million a month are free)', price: 'xray.traces.retrieved.million', qty: 0.001, per: 'lab' },
          { label: 'Application Signals from the OpenTelemetry layer: one signal per request and per SDK call, a few hundred (new accounts get a three-month trial)', price: 'cloudwatch.appsignals.million', qty: 0.0005, per: 'lab' },
          { label: 'Lambda requests: kl-place-order and kl-mock-upi-payment, about 150 invocations', price: 'lambda.requests.million', qty: 0.00015, per: 'lab' },
          { label: 'Lambda compute on arm64: the handler at 1 GB for about 0.3 s per order, the mock gateway at 128 MB waiting 3 s per slow order', price: 'lambda.gbsecond.arm', qty: 30, per: 'lab' },
          { label: 'Step Functions Standard state transitions: about 70 orders at 4 or 5 transitions (4,000 a month are free)', price: 'sfn.standard.1k', qty: 0.35, per: 'lab' },
          { label: 'HTTP API requests to kl-orders-api', price: 'apigw.http.million', qty: 0.0001, per: 'lab' },
          { label: 'DynamoDB on-demand writes and reads for about 70 orders', price: 'ddb.ondemand.wru.million', qty: 0.001, per: 'lab' },
          { label: 'SNS notifications to kl-ops-inbox and your email (the first 1,000 emails a month are free)', price: 'sns.publish.million', qty: 0.00001, per: 'lab' },
          { label: 'DynamoDB storage and point-in-time recovery for a few kilobytes, prorated', price: 'ddb.pitr.gbmonth', qty: 0.001, per: 'month' },
          { label: 'Cognito user pool kl-store-users: one monthly active user', usdOnce: 0, note: 'Inside the 10,000 Essentials monthly active users that are free each month.' }
        ],
        sessionHours: 1,
        notes: `The lab itself costs a fraction of a cent, mostly inside free allowances: the first 10 alarms, 10 custom metrics and 3 dashboards of an account, 100,000 X-Ray traces, 5 GB of log ingestion, the always-free Lambda allowance and 4,000 Step Functions transitions each month. What keeps billing if you forget \`cleanup.sh\` is what exists, not what runs: three alarms cost {{cost:cloudwatch.alarm.month * 3}} a month and a fourth dashboard {{price:cloudwatch.dashboard.month}}, so the dashboard is the largest line once an account has three. Custom metrics stop billing in the first hour without data. At KiranaLoop's production volume the traces become the line to watch: at the default sampling of one request a second plus 5%, about 9 million traces a month cost roughly {{cost:xray.traces.million * 9}} after the free 100,000 ({{lesson:m12-l3}}), and the dashboard's log widget scans its log group at every refresh, so give it a short time range.`
      },
      reflection: `\`kl-order-confirm-p99\` caught the slow payment because it watches the saga, not the API. Name one customer-facing failure that none of the three alarms would catch, for example a saga that never closes (so \`ExecutionTime\` has no data point at all) or a store app that cannot reach the API (so there is no traffic to be slow), and the metric, alarm and missing-data setting you would add for it.`,
      folder: 'labs/m12-observability'
    }
  });
})();
