/* Lesson 12.3 (30 minutes): tracing with OpenTelemetry (traces, spans and context propagation, sampling, the AWS
   Distro for OpenTelemetry, the Lambda layer and the Collector, X-Ray as the trace backend, the X-Ray SDK and daemon
   maintenance timeline, Application Signals and SLOs, CloudWatch Omni at awareness level). */
COURSE.addLessons('m12', [{
  id: 'm12-l3',
  num: '12.3',
  title: 'Tracing with OpenTelemetry',
  minutes: 30,
  label: 'High priority',
  prereqs: ['m12-l1', 'm12-l2', 'm08-l7'],
  exam: ['2.2', '3.2'],
  simple: `A trace follows one request through every service it touches, like the tracking history of a parcel. Each step is a span with a start time and a duration, so the slow or failing step stands out at a glance. OpenTelemetry is the open standard for producing traces; AWS's distribution of it sends them to X-Ray, and Application Signals turns them into health figures and targets for each service.`,
  analogy: {
    text: `A parcel from a Pune distributor to a kirana store in Bengaluru is scanned at every hub: picked up, sorted, loaded, delivered. The tracking number travels on the label, so all the scans join into one history, and you can see that the parcel sat for two days at one hub. In a trace the tracking number is the trace ID carried in request headers, and each scan is a span.`,
    limit: `A courier scans every parcel, but tracing usually records only a sample of requests to control cost, so the one slow order a customer complains about may have no trace unless you sample enough or capture all spans.`
  },
  how: [
    `### Traces, spans and context
A {{term:trace}} is a tree of operations for one request. Each operation is a {{term:span}}: a name, a start and end time, attributes (key and value pairs such as \`orderId\`), a status and the ID of its parent span. A **server** span is work a service does for a caller, a **client** span is a call it makes (DynamoDB \`PutItem\`), and an **internal** span is a step inside it (\`ReserveStock\`). The trace ID and the current span ID travel with every call in a header: the W3C \`traceparent\` header (\`00-<32 hex trace ID>-<16 hex span ID>-<flags>\`) in OpenTelemetry, or \`X-Amzn-Trace-Id\` (\`Root=1-<8 hex>-<24 hex>\`) in X-Ray. Lose the header at one hop and the trace splits in two.

**Sampling** keeps cost down by recording only some requests. X-Ray's default rule records the first request each second and 5% of the rest, and the decision is made once, at the first traced service, then inherited by everything downstream. For KiranaLoop that is \`kl-place-order\`: \`kl-orders-api\` is an HTTP API, and HTTP APIs send no traces to X-Ray (REST APIs do).

### OpenTelemetry, ADOT and the Collector
{{term:OpenTelemetry}} (OTel) is the vendor-neutral standard for traces, metrics and logs: an API, SDKs, instrumentation libraries that create spans for the AWS SDK, HTTP clients and JDBC without code changes, the OTLP protocol and the **{{term:OpenTelemetry Collector}}**, a separate process that receives telemetry, processes it (batching, filtering, tail sampling) and exports it. The **{{term:AWS Distro for OpenTelemetry}}** (ADOT) is AWS's supported build of these pieces with AWS extras: X-Ray sampling, the X-Ray propagator, an ID generator that puts the start time in the first 4 bytes of the trace ID, and resource detectors for Lambda, ECS and EC2.

- **Lambda (KiranaLoop's functions):** add the AWS Lambda Layer for OpenTelemetry, set \`AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument\` and attach the managed policy \`CloudWatchLambdaApplicationSignalsExecutionRolePolicy\`; turning on Lambda active tracing as well is recommended. The layer supports Java 11, 17, 21 and 25 on x86_64 and arm64, instruments handlers that implement \`RequestHandler\` or \`RequestStreamHandler\`, enables only AWS SDK and HTTP instrumentation by default to keep cold starts short, and sends spans without a separate collector. Container images copy the layer's contents in at build time.
- **ECS and EC2 (the catalogue service):** run the ADOT Java agent (\`-javaagent\`) in the JVM and send OTLP to the CloudWatch agent (version 1.300025.0 or later) or an ADOT Collector sidecar, which forwards to X-Ray.
- **Anywhere:** the X-Ray OTLP endpoint accepts spans directly, signed with SigV4 or, since October 2026, with an X-Ray API key.`,
    { type: 'table', caption: 'X-Ray words and their OpenTelemetry equivalents', head: ['X-Ray', 'OpenTelemetry', 'Note'], rows: [
      ['Segment', 'Server span', 'One per service that handles the request'],
      ['Subsegment', 'Client or internal span', 'Calls and steps inside a service'],
      ['Annotation (indexed) and metadata (not indexed)', 'Attribute', 'Attributes become metadata unless listed in `aws.xray.annotations`; only annotations can be searched'],
      ['X-Ray daemon', 'Collector or CloudWatch agent', 'Receives spans locally and forwards them'],
      ['`X-Amzn-Trace-Id` header', 'W3C `traceparent` header', 'X-Ray accepts W3C trace IDs since 2023']
    ] },
    `### X-Ray as the trace store, and why not its SDK
{{term:AWS X-Ray}} stores traces, draws the trace map and searches traces with **filter expressions** such as \`duration > 3\`, \`responsetime > 1\`, \`fault\` or \`annotation[storeId] = "ST-BLR-0113"\`. **Transaction Search** (an option) stores every span as a structured log in the \`aws/spans\` log group and indexes a share of them as trace summaries. Recording costs {{price:xray.traces.million}} and retrieving or scanning {{price:xray.traces.retrieved.million}}, with 100,000 traces recorded free each month.

The **X-Ray SDKs and the X-Ray daemon have been in maintenance mode since 25 February 2026**: AWS releases only security fixes and no new features. On 26 December 2026 the support timeline shows no end-of-support date. The X-Ray service itself keeps gaining features, and AWS recommends OpenTelemetry for new and existing applications. The Powertools tracing utility from {{lesson:m08-l2}} is a thin wrapper over the X-Ray SDK for Java, so new KiranaLoop work uses ADOT; Lambda active tracing, which the Lambda service records itself, stays useful.

### Application Signals and SLOs
{{term:Application Signals}} builds on the same OpenTelemetry instrumentation: for each service and operation it computes volume, latency (p50, p90, p99), faults (5xx) and errors (4xx), draws a service map and links each figure to traces and logs. On top of it you define an {{term:SLO}}: a **service level indicator** (a metric and a threshold, such as "p99 of \`OrderConfirmLatency\` per minute is at most 2,000 ms" for a period-based SLO, or "the share of good requests" for a request-based one), a **goal** (99.5%) and an **interval** (a rolling 28 days or a calendar month). What the goal allows to be bad is the **{{term:error budget}}**: 0.5% of 28 days is 201.6 minutes. Alarms on how fast the budget burns page someone before it runs out, instead of on every slow minute.

### CloudWatch Omni, for awareness
**CloudWatch Omni** (generally available since September 2026, in Mumbai since October 2026) is an AI-assisted, application-centred way to work with CloudWatch data outside the console: a team signs in at its own domain URL through its identity provider. It discovers services and their dependencies, shows request rate, errors and duration, writes SQL or PromQL for questions asked in plain language, and starts investigations with the AWS DevOps Agent. It reads the same metrics, logs and traces you send today, so nothing in this module changes if a team adopts it.`
  ],
  examples: [
    {
      title: 'One slow order across Lambda, DynamoDB and Step Functions',
      intro: `The store owner said orders "hang", yet the API p99 looks fine. This Python program builds the spans of one \`POST /orders\` the way OpenTelemetry records them: \`kl-place-order\` answers quickly, and the saga that the function starts takes longer. The trace starts at the function, as in the Module 12 lab, because HTTP APIs such as \`kl-orders-api\` send no traces to X-Ray. The program converts the spans the way the ADOT exporter does (server spans to segments, the rest to subsegments) and sends them to X-Ray in AWS Emulator, then searches and draws the trace. In your account the layer and the agent produce these spans for you; building them by hand shows the data model. The CLI tab defines the latency SLO. Real output from AWS Emulator.`,
      tabs: [
        { label: 'Python', lang: 'python', code: `"""One POST /orders as OpenTelemetry records it, sent to X-Ray the way the ADOT exporter converts it."""
import json, secrets, time
import boto3

now = time.time()
trace_w3c = f"{int(now):08x}{secrets.token_hex(12)}"     # X-Ray-compatible: first 4 bytes = start time in seconds
xray_id = f"1-{trace_w3c[:8]}-{trace_w3c[8:]}"
print("traceparent header:", f"00-{trace_w3c}-{secrets.token_hex(8)}-01")
print("X-Ray trace ID    :", xray_id)

spans = []
def span(name, kind, start_ms, end_ms, parent=None, **extra):
    s = {"id": secrets.token_hex(8), "name": name, "kind": kind, "parent": parent,
         "start": now + start_ms / 1000, "end": now + end_ms / 1000, **extra}
    spans.append(s)
    return s["id"]

# No API Gateway span: kl-orders-api is an HTTP API, and only REST APIs send traces to X-Ray.
fn = span("kl-place-order", "SERVER", 0, 199, origin="AWS::Lambda::Function",
          annotations={"orderId": "ORD-2026-000190", "storeId": "ST-BLR-0113"})
span("DynamoDB", "CLIENT", 22, 35, parent=fn, aws={"operation": "PutItem", "table_name": "kl-orders"})
start = span("StepFunctions", "CLIENT", 41, 57, parent=fn, aws={"operation": "StartExecution"})
saga = span("kl-order-saga", "SERVER", 64, 3329, parent=start, origin="AWS::StepFunctions::StateMachine",
            annotations={"orderId": "ORD-2026-000190"})
span("ReserveStock", "INTERNAL", 69, 112, parent=saga)
pay_state = span("MockUpiPayment", "INTERNAL", 118, 3146, parent=saga)
span("kl-mock-upi-payment", "SERVER", 125, 3134, parent=pay_state, origin="AWS::Lambda::Function")
span("ConfirmOrder", "INTERNAL", 3154, 3192, parent=saga)

# Server spans become segments; every other span becomes a subsegment inside its parent's document.
docs, where = {}, {}
for s in spans:
    if s["kind"] == "SERVER":
        d = {"trace_id": xray_id, "id": s["id"], "name": s["name"], "start_time": s["start"], "end_time": s["end"]}
        for key in ("origin", "annotations"):
            if key in s:
                d[key] = s[key]
        if s["parent"]:
            d["parent_id"] = s["parent"]
        docs[s["id"]] = where[s["id"]] = d
for s in spans:
    if s["kind"] != "SERVER":
        sub = {"id": s["id"], "name": s["name"], "start_time": s["start"], "end_time": s["end"]}
        if "aws" in s:
            sub.update(namespace="aws", aws=s["aws"])
        where[s["parent"]].setdefault("subsegments", []).append(sub)
        where[s["id"]] = sub
xray = boto3.client("xray")
r = xray.put_trace_segments(TraceSegmentDocuments=[json.dumps(d) for d in docs.values()])
print("segments sent     :", len(docs), "| unprocessed:", len(r["UnprocessedTraceSegments"]))
time.sleep(2)

for expr in ('duration > 3', 'responsetime > 3', 'annotation[storeId] = "ST-BLR-0113"'):
    hits = xray.get_trace_summaries(StartTime=now - 60, EndTime=now + 60, FilterExpression=expr)["TraceSummaries"]
    print(f"{expr:<36} -> {[(round(t['ResponseTime'], 3), round(t['Duration'], 3)) for t in hits]}")

# Draw the trace: X-Ray adds "inferred" segments for AWS services it saw only as subsegments; skip those.
segs = [json.loads(s["Document"]) for s in xray.batch_get_traces(TraceIds=[xray_id])["Traces"][0]["Segments"]]
pending = sorted((s for s in segs if not s.get("inferred")), key=lambda s: s["start_time"])
depth_of, rows = {}, []
def walk(node, depth):
    depth_of[node["id"]] = depth
    rows.append((node["start_time"], depth, node["name"], node["end_time"] - node["start_time"]))
    for child in node.get("subsegments", []):
        walk(child, depth + 1)
for _ in range(len(pending)):
    for s in list(pending):
        if s.get("parent_id") is None or s["parent_id"] in depth_of:
            walk(s, 0 if s.get("parent_id") is None else depth_of[s["parent_id"]] + 1)
            pending.remove(s)
print()
print(f"{'span':<30}{'starts':>8}{'takes':>8}   one # = 100 ms")
t0 = min(r[0] for r in rows)
for start_t, depth, name, dur in sorted(rows):
    print(f"{'  ' * depth + name:<30}{(start_t - t0) * 1000:>6.0f}ms{dur * 1000:>6.0f}ms   " + "#" * max(1, round(dur * 10)))`, run: { id: 'm12-l3-trace', env: 'python', emulator: true, normalize: [['00-(<hex>|[0-9a-f]{32})-[0-9a-f]{16}-01', '<traceparent>'], ['1-[0-9a-f]{8}-[0-9a-f]{24}', '<xray-trace-id>']] } },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. The sampling rule every new account starts with
aws xray get-sampling-rules --query 'SamplingRuleRecords[].SamplingRule.[RuleName, ReservoirSize, FixedRate]' --output text
# 2. A period-based SLO: each minute is good when p99 OrderConfirmLatency is at most 2,000 ms; goal 99.5% over 28 days
cat > sli.json <<'JSON'
{"SliMetricConfig": {"MetricDataQueries": [{"Id": "p99", "ReturnData": true, "MetricStat": {"Period": 60, "Stat": "p99",
   "Metric": {"Namespace": "KiranaLoop/Orders", "MetricName": "OrderConfirmLatency",
              "Dimensions": [{"Name": "Service", "Value": "kl-order-saga"}]}}}]},
 "MetricThreshold": 2000, "ComparisonOperator": "LessThanOrEqualTo"}
JSON
aws application-signals create-service-level-objective --name kl-order-confirm-p99 --sli-config file://sli.json \\
  --goal '{"Interval": {"RollingInterval": {"Duration": 28, "DurationUnit": "DAY"}}, "AttainmentGoal": 99.5, "WarningThreshold": 50}' \\
  --query 'Slo.[Name, EvaluationType, Goal.AttainmentGoal]' --output text
BUDGET=$(aws application-signals batch-get-service-level-objective-budget-report --timestamp "$(date +%s)" \\
  --slo-ids kl-order-confirm-p99 --query 'Reports[0].TotalBudgetSeconds' --output text)
awk -v s="$BUDGET" 'BEGIN { printf "error budget: %d seconds = %.1f minutes of slow p99 allowed in 28 days\\n", s, s / 60 }'`, run: { id: 'm12-l3-slo', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **Two IDs for one trace.** The W3C trace ID starts with the current time in hexadecimal, so the X-Ray form is the same digits with dashes: that is why ADOT generates IDs this way.
- **\`duration > 3\` found the trace and \`responsetime > 3\` did not.** \`kl-place-order\`, the first segment of the trace, returned its \`201\` in 199 ms (response time), while the whole trace lasted 3.3 seconds (duration), because the function starts the Standard saga asynchronously ({{lesson:m08-l7}}). An API latency alarm cannot see this delay; the \`OrderConfirmLatency\` p99 alarm from {{lesson:m12-l1}} can.
- **The waterfall points at one span**: \`kl-mock-upi-payment\`, inside the \`MockUpiPayment\` state, takes about 3,000 ms of the saga's 3,265. The saga's segment hangs under the \`StepFunctions\` subsegment of the function because its \`parent_id\` is that subsegment: this is context propagation through \`StartExecution\`.
- **The annotation search** worked because \`storeId\` was an annotation. As an OpenTelemetry attribute it would have become metadata, which cannot be searched, unless listed in \`aws.xray.annotations\`.
- **The SLO's error budget** is 0.5% of 28 days: 12,096 seconds, about 201.6 minutes in which p99 may exceed 2 seconds. (The emulator reports the budget; it does not compute attainment from history the way Application Signals does.)`
    }
  ],
  tryIt: [
    { type: 'command', prompt: `Write the X-Ray filter expression that finds traces for store \`ST-BLR-0113\` (an annotation named \`storeId\`) whose whole trace took longer than 3 seconds.`, accept: ['duration > 3 AND annotation[storeId] = "ST-BLR-0113"', 'annotation[storeId] = "ST-BLR-0113" AND duration > 3', 'duration > 3 AND annotation.storeId = "ST-BLR-0113"', 'annotation.storeId = "ST-BLR-0113" AND duration > 3', 're:^duration\\s*>\\s*3\\s+and\\s+annotation(\\.storeid|\\[storeid\\])\\s*=\\s*\\W?st-blr-0113\\W?$', 're:^annotation(\\.storeid|\\[storeid\\])\\s*=\\s*\\W?st-blr-0113\\W?\\s+and\\s+duration\\s*>\\s*3$'], model: 'duration > 3 AND annotation[storeId] = "ST-BLR-0113"', explain: '`duration` is the length of the whole trace; `responsetime` is how long the first traced service took to answer, which for KiranaLoop is `kl-place-order` returning its fast 201. Annotations are searched with `annotation[<key>]` (older examples write `annotation.<key>`); metadata cannot be searched.' },
    { type: 'open', prompt: `\`kl-place-order\` (java25, SnapStart, Powertools tracing with \`@Tracing\`) must move to OpenTelemetry without losing the end-to-end trace into \`kl-order-saga\`. Write your plan: what you add, what you remove, and how you prove it works.`, checklist: [
      'Adds the AWS Lambda Layer for OpenTelemetry, the exec wrapper variable and the managed policy, and keeps or turns on active tracing',
      'Removes the X-Ray-SDK-based Powertools tracing (annotations and dependency) instead of running two tracers',
      'Turns business IDs into searchable annotations (aws.xray.annotations) or relies on Transaction Search',
      'Checks that tracing is on for the state machine so the trace continues through StartExecution',
      'Measures cold start and SnapStart restore duration before and after, and checks the sampling rate'
    ], model: `Add the AWS Lambda Layer for OpenTelemetry to \`kl-place-order\` (Java 25 is supported), set \`AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument\`, attach \`CloudWatchLambdaApplicationSignalsExecutionRolePolicy\` and keep active tracing on, all in the CDK stack. Remove \`powertools-tracing\` and its \`@Tracing\` annotations, because that utility wraps the X-Ray SDK, now in maintenance mode, and two tracers produce duplicate or broken spans. Keep \`orderId\` and \`storeId\` searchable by listing them in \`aws.xray.annotations\` (or enable Transaction Search). Turn on X-Ray tracing for \`kl-order-saga\` so the trace header passed by \`StartExecution\` continues the trace. Then deploy to a test stage, place an order and check that one trace shows the function, DynamoDB and every saga state (the HTTP API adds no segment); compare cold start and SnapStart \`Restore Duration\` in the \`REPORT\` lines before and after; and confirm the default sampling (one a second plus 5%) is what you want.` }
  ],
  mistakes: [
    { mistake: `Starting new instrumentation with the X-Ray SDK, the X-Ray daemon or Powertools tracing because older tutorials use them.`, fix: `They are in maintenance mode (security fixes only) since 25 February 2026. Use OpenTelemetry through ADOT: the Lambda layer for functions, the Java agent with the CloudWatch agent or Collector for containers. X-Ray stays the backend.` },
    { mistake: `Expecting one trace across an asynchronous hop (Step Functions, SQS, EventBridge) without checking that the context travels.`, fix: `Turn on tracing where the service supports it (Step Functions, Lambda, and API Gateway for REST APIs only) and use instrumented AWS SDK clients, which pass the trace header. Then check the trace map: two disconnected traces mean the context was dropped.` },
    { mistake: `Adding \`orderId\` as an OpenTelemetry attribute and then failing to find the trace with \`annotation[orderId]\`.`, fix: `Attributes become X-Ray metadata, which is not indexed. List the keys you search by in \`aws.xray.annotations\`, or use Transaction Search, which keeps every span attribute searchable as a log.` },
    { mistake: `Raising sampling to 100% "so no trace is missing" on a busy API.`, fix: `Cost grows with every recorded and scanned trace. Keep the default rule, add a rule with a higher rate only for a narrow path you are investigating, or use Transaction Search to keep all spans as logs.` }
  ],
  production: `**Instrumentation per runtime.** Lambda functions get the layer through CDK; ECS services get the Java agent and a CloudWatch agent sidecar that receives OTLP. One tracing stack for the whole platform keeps the trace unbroken from \`kl-place-order\` to the payment mock.

**Choose SLOs with the business.** For KiranaLoop: \`POST /orders\` succeeds for 99.9% of requests (request-based), and the order is confirmed within 2 seconds at p99 for 99.5% of minutes (period-based, as in the example). Alarm on the burn rate of the error budget, and keep the threshold alarms of {{lesson:m12-l1}} for fast, obvious failures.

**Cost.** X-Ray records {{price:xray.traces.million}}: at one trace a second plus 5% of 50 orders a second, about 3.5 traces a second or 9 million a month, roughly {{cost:xray.traces.million * 9}} a month after the free 100,000. Application Signals is billed per signal ({{price:cloudwatch.appsignals.million}} for the first 100 million): one per request and one per dependency call, plus two per SLO per SLI period, with three months free on a new account.

**Security.** Spans carry attributes and sometimes SQL or URLs. Never put tokens, UPI IDs or phone numbers in attributes, and restrict \`xray:BatchGetTraces\` like log access.`,
  deeper: `### Head and tail sampling
X-Ray sampling is **head-based**: the decision is made when the request starts, before anyone knows whether it will be slow. A Collector can do **tail sampling** instead: it waits until a trace is complete and keeps, for example, every trace with an error or longer than 2 seconds plus a small share of the rest. That needs all spans of a trace to reach the same Collector. Transaction Search solves the same problem differently, by keeping every span as a log and indexing only a share.

### Trace IDs
X-Ray IDs are \`1-\` plus eight hex digits of epoch seconds plus 24 random hex digits. W3C IDs are 32 hex digits with no time inside; X-Ray accepts them since 2023, but ADOT still puts the time first so older tools can use the ID. Span IDs are 16 hex digits in both.

### The Collector pipeline
A Collector configuration has **receivers** (OTLP over gRPC on port 4317 or HTTP on 4318), **processors** (batch, memory limiter, attribute redaction, tail sampling) and **exporters** (X-Ray, CloudWatch EMF, OTLP to another backend), joined into pipelines per signal. The CloudWatch agent covers the common AWS case with less configuration.

Application Signals computes its latency and error metrics from spans, so a service gets these metrics without EMF code; business metrics such as \`OrdersPlaced\` still need EMF.`,
  interview: {
    answer: `I instrument with OpenTelemetry through the AWS Distro: the Lambda layer for functions and the Java agent with the CloudWatch agent for containers, sending traces to X-Ray. The X-Ray SDKs and daemon are in maintenance mode, so I do not start new work on them. The trace context travels in headers, including through Step Functions with tracing on, so one order shows Lambda, DynamoDB and every saga step in one trace; our HTTP API sends no traces, so API Gateway's share comes from its metrics. I keep searchable business IDs as annotations, sample at the default rate, and use Application Signals for per-service latency and errors with SLOs and burn-rate alarms on top.`,
    followups: [
      { q: 'The API p99 is fine but orders confirm late. How do traces help?', a: 'The API answers 201 before the asynchronous saga finishes, so its response time hides the delay. I search for traces by duration, not response time, filtered by an annotation such as the store, and the waterfall shows which span, here the payment Lambda inside the MockUpiPayment state, takes the time.' },
      { q: 'What is an error budget?', a: 'The amount of bad time or bad requests an SLO allows: with 99.5% of minutes good over 28 days, about 201.6 minutes. Teams alarm on how fast the budget burns and slow down risky releases when little is left.' }
    ]
  },
  recall: {
    line: 'Trace = tree of spans joined by a trace ID in headers (W3C traceparent or X-Amzn-Trace-Id). OpenTelemetry via ADOT: Lambda layer + /opt/otel-instrument; Java agent + CloudWatch agent or Collector. X-Ray SDKs and daemon: maintenance mode since 25 Feb 2026. Annotations are searchable, metadata is not. SLO = SLI + goal + interval; error budget = what the goal allows to be bad.',
    cards: [
      { front: 'What does maintenance mode for the X-Ray SDKs and daemon mean, and since when?', back: 'Since 25 February 2026: security fixes only, no new features; no end-of-support date on the timeline (checked 26 Dec 2026). New work uses OpenTelemetry (ADOT); X-Ray the service is still developed.' },
      { front: 'How do you add OpenTelemetry tracing to a Java Lambda function?', back: 'Add the AWS Lambda Layer for OpenTelemetry, set AWS_LAMBDA_EXEC_WRAPPER=/opt/otel-instrument, attach CloudWatchLambdaApplicationSignalsExecutionRolePolicy, and (recommended) enable active tracing. The handler must implement RequestHandler or RequestStreamHandler.' },
      { front: 'duration versus responsetime in an X-Ray filter expression?', back: 'duration is the length of the whole trace; responsetime is how long the root service took to answer. With asynchronous work after the response, the two differ.' }
    ]
  },
  quick: [
    { id: 'm12-l3-q1', type: 'single', stem: 'A team starts a new Java service on ECS in 2027 and wants traces in X-Ray. What should it use?', options: [
      { text: 'The ADOT Java agent, sending OTLP to the CloudWatch agent or an ADOT Collector that exports to X-Ray', correct: true, why: 'OpenTelemetry through ADOT is AWS\'s recommendation for new work, and X-Ray remains the trace backend.' },
      { text: 'The X-Ray SDK for Java with the X-Ray daemon as a sidecar', correct: false, why: 'Both have been in maintenance mode since 25 February 2026: security fixes only, no new features.' },
      { text: 'Powertools for AWS Lambda tracing', correct: false, why: 'Powertools is for Lambda functions, and its tracing utility wraps the X-Ray SDK.' },
      { text: 'CloudWatch Logs metric filters on the access log', correct: false, why: 'They create metrics, not traces; they cannot show which downstream call was slow.' }
    ] },
    { id: 'm12-l3-q2', type: 'multi', stem: 'Which statements about tracing on AWS are true? (Choose two.)', options: [
      { text: 'X-Ray annotations are indexed and can be used in filter expressions; metadata cannot.', correct: true, why: 'That is the difference between the two; ADOT maps attributes to metadata unless listed in aws.xray.annotations.' },
      { text: 'By default X-Ray records the first request each second and 5% of the rest, decided at the first service.', correct: true, why: 'The default rule has a reservoir of 1 per second and a rate of 5%, and sampling is parent-based.' },
      { text: 'A trace continues across services even if the trace header is not passed on.', correct: false, why: 'Without the header the next service starts a new trace, and the trace splits.' },
      { text: 'Application Signals needs the X-Ray SDK in the application.', correct: false, why: 'Application Signals uses OpenTelemetry instrumentation, such as the ADOT Lambda layer or Java agent.' }
    ] },
    { id: 'm12-l3-q3', type: 'short', stem: 'A period-based SLO allows 0.5% bad minutes over a rolling 28 days. About how many minutes is its error budget? (Round to the nearest whole minute.)', accept: ['202', '201.6', '202 minutes', '201.6 minutes', 're:^20[12](\\.6)?\\s*(min(utes?)?)?$'], explain: '28 days × 1,440 minutes = 40,320 minutes; 0.5% of that is 201.6 minutes, about 202.' }
  ],
  refs: [
    { title: 'Migrating from X-Ray instrumentation to OpenTelemetry instrumentation (AWS X-Ray Developer Guide)', url: 'https://docs.aws.amazon.com/xray/latest/devguide/xray-sdk-migration.html' },
    { title: 'Enable your applications on Lambda: Application Signals (Amazon CloudWatch User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Application-Signals-Enable-LambdaMain.html' },
    { title: 'X-Ray SDK and Daemon Support timeline', url: 'https://docs.aws.amazon.com/xray/latest/devguide/xray-sdk-daemon-timeline.html' }
  ]
}]);
