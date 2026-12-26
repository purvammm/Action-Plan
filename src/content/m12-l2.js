/* Lesson 12.2: Logs and Logs Insights (log events, streams and groups, retention and its cost, account-level
   retention policies, log classes Standard, Essentials and Delivery, structured JSON logs from Java and Lambda's
   advanced logging controls, Logs Insights queries and limits, metric filters, subscription filters). */
COURSE.addLessons('m12', [{
  id: 'm12-l2',
  num: '12.2',
  title: 'Logs and Logs Insights',
  minutes: 60,
  label: 'Core',
  prereqs: ['m12-l1', 'm08-l2', 'm09-l4'],
  exam: ['2.2', '1.2', '4.1'],
  simple: `A log is the diary your code writes while it works: "order ORD-2026-000190 placed for ST-BLR-0113, took 3,120 ms, payment timed out". CloudWatch Logs collects those lines from Lambda, containers and servers, keeps them as long as you tell it to, and lets you search millions of them in seconds with Logs Insights. Written as JSON with the same keys every time, logs answer the questions metrics cannot: which store, which order, which error.`,
  analogy: {
    text: `A metric is the shop's daily total; a log is the bill book with every bill in it. When a customer disputes a payment, the total is no help: you open the bill book and search by date and bill number. If every bill is written in the same columns (date, store, items, amount), the search takes seconds; if each assistant writes free-form notes, you read them one by one. And a shop that never throws away old bill books runs out of space, which is what retention prevents.`,
    limit: `Old paper bills cost nothing to keep, but CloudWatch charges every month for every stored gigabyte and again for every gigabyte a search reads, so how long you keep logs and how widely you search them are cost decisions.`
  },
  how: [
    `### Log events, streams and groups
A **log event** is a timestamp and a message of up to 1 MB. A **log stream** is the sequence of events from one source, such as one Lambda execution environment or one ECS task. A {{term:log group}} holds streams that share settings: retention, encryption, access, metric filters and subscription filters. Lambda writes to \`/aws/lambda/<function-name>\` and creates the group on the first invocation if it does not exist; ECS tasks write through the \`awslogs\` driver ({{lesson:m10-l2}}); API Gateway access logs and Step Functions execution logs go to groups you choose. CloudWatch Logs rejects events more than 14 days old or 2 hours ahead, and a log group cannot be renamed.

### Retention is a cost decision
A new log group keeps events **forever** ("Never expire"). {{term:log retention}} is set per group with \`put-retention-policy\` to one of the allowed values, from 1 day to 10 years (1, 3, 5, 7, 14, 30, 60, 90 … 3653). Expired events can take up to 72 hours to disappear, but you stop paying for them at once. Three prices make up the bill in Mumbai:

- **Ingestion**, per GB of uncompressed log data: {{price:cloudwatch.logs.ingest.gb}} in the Standard class.
- **Storage**, per GB-month of compressed data: {{price:cloudwatch.logs.storage.gbmonth}}.
- **Logs Insights**, per GB of uncompressed data a query scans: {{price:cloudwatch.logs.insights.gb}}.

Take \`kl-place-order\` writing 2 GB a day and, as the CloudWatch pricing examples assume, compressing about 5:1. Ingestion is {{cost:cloudwatch.logs.ingest.gb * 60}} a month whatever you do. Storage with 30-day retention stays near 12 GB, about {{cost:cloudwatch.logs.storage.gbmonth * 12}} a month; with no retention it grows by 12 GB every month, {{cost:cloudwatch.logs.storage.gbmonth * 144}} a month after one year and rising. Ingestion is the bigger lever (log less, at the right level), retention stops the slow leak, and narrow queries keep Insights cheap.

As a backstop, an **account-level retention policy** (\`put-account-policy --policy-type RETENTION_POLICY\`) applies a retention of at least 30 days to every log group, or to those whose names start with a prefix such as \`/aws/lambda/\`. It overrides the group's own setting, takes effect after 24 hours and can apply to new groups only (\`NEW_ONLY\`) or to existing ones too (\`RETROACTIVE\`); \`--dry-run\` shows what would change first.`,
    { type: 'table', caption: 'CloudWatch Logs log classes (the class is fixed when the group is created)', head: ['Class', 'Ingestion (Mumbai)', 'What you give up', 'KiranaLoop uses it for'], rows: [
      ['Standard', '{{price:cloudwatch.logs.ingest.gb}}', 'Nothing: every feature', 'Application logs of `kl-place-order`, the saga and the containers'],
      ['Essentials (formerly Infrequent Access; API value `INFREQUENT_ACCESS` or `ESSENTIALS`)', '{{price:cloudwatch.logs.ingest.essentials.gb}}', 'Metric filters, subscription filters, EMF extraction, Live Tail, field indexes, `FilterLogEvents`; Logs Insights still works', 'Logs searched only after the fact, such as VPC Flow Logs kept for an audit'],
      ['Delivery', 'Charged as delivery to S3 or Firehose (see the pricing page)', 'Logs Insights and almost everything else; events kept 2 days, fixed', 'Only for Lambda logs you send on to S3 or Firehose']
    ] },
    `Storage and query prices are the same in Standard and Essentials. Since December 2026 the API reports Essentials groups as \`ESSENTIALS\`; older tools and AWS Emulator still show \`INFREQUENT_ACCESS\`.

### Structured JSON logs from Java
Write **one JSON object per line** with the same keys every time: \`timestamp\` (RFC 3339), \`level\`, \`message\`, \`service\` and a correlation key such as \`requestId\`, then the business keys that make a line findable: \`orderId\`, \`storeId\`, \`city\`, \`latencyMs\`, \`errorType\`. Logs Insights discovers JSON keys as fields automatically, so \`filter latencyMs > 1000\` needs no parsing. Free-text lines such as \`"Order " + id + " failed"\` force a \`parse\` with a pattern in every query.

Lambda's **advanced logging controls** help: with \`LogFormat=JSON\` it wraps \`LambdaLogger\` output in JSON (\`timestamp\`, \`level\`, \`message\`, \`AWSrequestId\`) and leaves lines that are already JSON alone; \`ApplicationLogLevel\` and \`SystemLogLevel\` drop lines below a level before they are ingested and billed (your lines need \`level\` and \`timestamp\` keys for that); and you can name the log group. In Java, Powertools logging (\`powertools-logging-log4j\`, {{lesson:m08-l2}}) or the Log4j2 \`JsonTemplateLayout\` produce such lines and add the request ID, cold-start flag and your own keys. Never log secrets, JWTs, full UPI IDs or phone numbers; a data protection policy can mask what slips through.

### Logs Insights
{{term:Logs Insights}} runs a pipeline of commands over the events of up to 50 log groups (more with \`SOURCE\`): \`fields\` picks or computes fields, \`filter\` keeps matching events, \`stats\` aggregates (\`count()\`, \`avg()\`, \`pct(latencyMs, 99)\`, \`count_distinct()\`) \`by\` fields or \`bin(5m)\`, \`sort\` and \`limit\` order and cut, \`parse\` extracts fields from text, \`dedup\` drops repeats and \`pattern\` clusters similar messages. It also accepts OpenSearch PPL and SQL. You pay per GB scanned, so pick few log groups and a narrow time range; the \`estimate\` command reports the bytes a query would scan, and field indexes let queries skip events. A query times out after 60 minutes, an account runs up to 100 queries at once, results are kept for 7 days, and a query cannot see events older than the log group itself.

### Metric filters
A {{term:metric filter}} turns matching events into a metric as they arrive: a term pattern (\`ERROR\`), a JSON pattern (\`{ $.level = "ERROR" && $.latencyMs > 2000 }\`) or a space-delimited one. Each match publishes \`1\` or a field's value (\`$.latencyMs\`), with up to three dimensions taken from fields. Filters are not retroactive, the metric is billed as a custom metric, and a default value of 0 makes it report zeros when logs arrive but none match (not allowed together with dimensions). A filter that produces 1,000 different dimension values in a short time is switched off to protect your bill. For code you own, EMF ({{lesson:m12-l1}}) is the better source of metrics; metric filters shine for logs you cannot change, such as a vendor's.

### Subscription filters
A {{term:subscription filter}} streams matching events, usually within three minutes, to Kinesis Data Streams, Data Firehose, a Lambda function, OpenSearch Service or an HTTPS endpoint that accepts OpenTelemetry (OTLP). A log group can have five; an account can add one account-level filter per Region. Batches arrive gzip-compressed (base64 in the Lambda event's \`awslogs.data\`), and delivery is at least once. The destination must allow CloudWatch Logs in: a resource-based policy on the Lambda function, or an IAM role that Logs assumes to write to Kinesis or Firehose. A common shape: 30 days in CloudWatch for investigations and a Firehose stream to S3 for cheap long-term keeping ({{lesson:m09-l4}}).`,
    { type: 'diagram', id: 'm12-l2-d1', title: 'One log group, four ways to use it', desc: 'The function kl-place-order prints one JSON line per event to stdout, and Lambda delivers it to the log group /aws/lambda/kl-place-order in the Standard class with 30-day retention. From the log group, four paths branch out. Logs Insights runs ad hoc queries, billed per gigabyte scanned. A metric filter turns ERROR lines into the PaymentErrors metric, which an alarm watches. A first subscription filter streams ERROR lines to the Lambda function kl-log-alerts. A second subscription filter sends every line to a Firehose stream, which writes to an S3 bucket for long-term keeping.', w: 5, h: 4,
      groups: [
        { label: 'CloudWatch Logs', from: [1, 0], to: [2, 3], kind: 'boundary' }
      ],
      nodes: [
        { id: 'fn', label: 'kl-place-order', sub: 'prints JSON lines', icon: 'function', at: [0, 1] },
        { id: 'lg', label: '/aws/lambda/kl-place-order', sub: 'Standard, 30 days', icon: 'log', at: [1, 1], tone: 'accent' },
        { id: 'li', label: 'Logs Insights', sub: 'billed per GB scanned', icon: 'monitor', at: [2, 0] },
        { id: 'mf', label: 'Metric filter', sub: 'level is ERROR', icon: 'monitor', at: [2, 1] },
        { id: 'sf1', label: 'Subscription filter', sub: 'ERROR lines', icon: 'stream', at: [2, 2] },
        { id: 'sf2', label: 'Subscription filter', sub: 'every line', icon: 'stream', at: [2, 3] },
        { id: 'metric', label: 'PaymentErrors', sub: 'metric, then an alarm', icon: 'alarm', at: [3, 1] },
        { id: 'alerts', label: 'kl-log-alerts', sub: 'Lambda function', icon: 'function', at: [3, 2] },
        { id: 'fh', label: 'Firehose stream', icon: 'stream', at: [3, 3] },
        { id: 's3', label: 'Archive bucket', sub: 'S3, lifecycle rules', icon: 'bucket', at: [4, 3] }
      ],
      edges: [
        { from: 'fn', to: 'lg', label: 'stdout' }, { from: 'lg', to: 'li', style: 'dashed', label: 'query' },
        { from: 'lg', to: 'mf' }, { from: 'mf', to: 'metric' }, { from: 'lg', to: 'sf1' }, { from: 'lg', to: 'sf2' },
        { from: 'sf1', to: 'alerts' }, { from: 'sf2', to: 'fh' }, { from: 'fh', to: 's3' }
      ] }
  ],
  examples: [
    {
      title: 'Structured logs from Java, then four incident questions in Logs Insights',
      intro: `A Bengaluru store says orders hang. The Java program writes 60 order events the way \`kl-place-order\` prints them: one JSON object per line with fixed keys and business keys. It sends them to the function's log group with the AWS SDK for Java 2.x (in Lambda, \`System.out.println\` does that part), against AWS Emulator. The CLI tab sets a retention and asks Logs Insights the questions an on-call engineer asks first. Real output from AWS Emulator.`,
      tabs: [
        { label: 'Java', lang: 'java', code: `import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import software.amazon.awssdk.services.cloudwatchlogs.CloudWatchLogsClient;
import software.amazon.awssdk.services.cloudwatchlogs.model.InputLogEvent;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

/** A minimal structured logger: one JSON object per line, fixed keys first, then business keys. */
public class OrderLogs {
    static final ObjectMapper JSON = new ObjectMapper();
    static final List<InputLogEvent> BATCH = new ArrayList<>();
    static boolean errorShown = false;

    static void log(long ts, String level, String message, String requestId, Map<String, Object> fields) {
        ObjectNode line = JSON.createObjectNode();
        line.put("timestamp", Instant.ofEpochMilli(ts).toString());   // RFC 3339, which Lambda needs to filter by level
        line.put("level", level);
        line.put("message", message);
        line.put("service", "kl-place-order");
        line.put("requestId", requestId);                              // correlation: one request, many lines
        fields.forEach(line::putPOJO);
        String text = line.toString();
        if (BATCH.size() < 2 || (level.equals("ERROR") && !errorShown)) {
            System.out.println(text);
            errorShown |= level.equals("ERROR");
        }
        BATCH.add(InputLogEvent.builder().timestamp(ts).message(text).build());   // in Lambda: System.out.println(text)
    }

    public static void main(String[] args) {
        String group = "/aws/lambda/kl-place-order", stream = "2026/12/26/[12]demo";
        String[][] stores = {{"ST-PUN-0042", "Pune"}, {"ST-PUN-0108", "Pune"}, {"ST-HYD-0007", "Hyderabad"},
                             {"ST-BLR-0113", "Bengaluru"}, {"ST-BLR-0250", "Bengaluru"}};
        try (CloudWatchLogsClient logs = CloudWatchLogsClient.create()) {
            logs.createLogGroup(b -> b.logGroupName(group).tags(Map.of("project", "kiranaloop", "owner", "purvam")));
            logs.createLogStream(b -> b.logGroupName(group).logStreamName(stream));
            Random rnd = new Random(42);                  // fixed seed: the same 60 orders every run
            long start = Instant.now().toEpochMilli();    // after the group exists: Insights cannot see older events
            for (int i = 0; i < 60; i++) {
                String[] s = stores[rnd.nextInt(stores.length)];
                String orderId = String.format("ORD-2026-%06d", 187 + i);
                boolean timeout = s[1].equals("Bengaluru") && rnd.nextInt(4) == 0;   // the payment mock is slow there
                long latency = timeout ? 3000 + rnd.nextInt(200) : 120 + rnd.nextInt(140);
                Map<String, Object> f = new LinkedHashMap<>();
                f.put("orderId", orderId);
                f.put("storeId", s[0]);
                f.put("city", s[1]);
                f.put("totalInr", 300 + rnd.nextInt(2500));
                f.put("latencyMs", latency);
                String requestId = UUID.nameUUIDFromBytes(orderId.getBytes()).toString();
                if (timeout) {
                    f.put("errorType", "PaymentTimeout");
                    log(start + i * 50L, "ERROR", "payment mock did not answer within 3000 ms", requestId, f);
                } else {
                    log(start + i * 50L, "INFO", "order placed", requestId, f);
                }
            }
            logs.putLogEvents(b -> b.logGroupName(group).logStreamName(stream).logEvents(BATCH));
        }
        System.out.println("Sent " + BATCH.size() + " JSON log lines to " + group);
    }
}`, run: { id: 'm12-l2-json-logs', env: 'java', emulator: true } },
        { label: 'AWS CLI', lang: 'bash', code: `G=/aws/lambda/kl-place-order
# 1. Keep 30 days, not forever
aws logs put-retention-policy --log-group-name "$G" --retention-in-days 30
aws logs describe-log-groups --log-group-name-prefix "$G" \\
  --query 'logGroups[].[logGroupName, retentionInDays, logGroupClass]' --output text
# 2. A small helper: start a Logs Insights query, wait until it completes, print the rows
q() {
  local id
  id=$(aws logs start-query --log-group-name "$G" --query-string "$1" --query queryId --output text \\
    --start-time $(( $(date +%s) - 600 )) --end-time $(( $(date +%s) + 60 )))
  for i in $(seq 1 30); do
    [ "$(aws logs get-query-results --query-id "$id" --query status --output text)" = Complete ] && break
    sleep 1
  done
  aws logs get-query-results --query-id "$id" --output json \\
    | jq -r '.results[] | map(select(.field != "@ptr") | "\\(.field)=\\(.value)") | join("  ")'
}
# 3. Every city, or one?
q 'stats count(*) as orders, avg(latencyMs) as avgMs, pct(latencyMs, 50) as p50, pct(latencyMs, 99) as p99 by city | sort p99 desc'
# 4. Which errors, and which stores?
q 'filter level = "ERROR" | stats count(*) as errors by errorType, storeId | sort errors desc'
# 5. The slowest orders, with IDs that support can quote to the store owner
q 'fields orderId, storeId, latencyMs | filter latencyMs > 1000 | sort latencyMs desc | limit 3'
# 6. Free text still works: pull a number out of the message
q 'parse message "within * ms" as waitedMs | filter ispresent(waitedMs) | stats count(*) as events by waitedMs'`, run: { id: 'm12-l2-insights', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **Three printed lines** show the shape: fixed keys (\`timestamp\`, \`level\`, \`message\`, \`service\`, \`requestId\`) and business keys. Logs Insights used \`latencyMs\`, \`city\` and \`errorType\` as fields with no parsing because every line is JSON.
- **Query 3 answers "every city or one?"**: Pune and Hyderabad have a p99 near 250 ms; Bengaluru's average is several times higher and its p99 is above 3 seconds. That is the same question as the p99 alarm of {{lesson:m12-l1}}, but here you can break it down by any field, including \`storeId\`, without paying for a metric per store.
- **Query 4** names the error and the stores, and **query 5** gives order IDs that support can read back to the store owner.
- **Query 6** is the fallback for free text: \`parse\` with a glob pattern extracts a field from the message at query time.
- **Each query reports what it scanned** in the \`statistics\` part of \`get-query-results\` (the helper prints only the rows); in AWS that byte count is what the {{price:cloudwatch.logs.insights.gb}} price applies to.`
    },
    {
      title: 'What a function\'s log group does for you: JSON, levels, retention, a metric filter and a subscription',
      intro: `The emulator runs Python and Node.js functions but not Java, so this example uses a small Python notifier, \`kl-notify-store\`, that texts a store when its order is confirmed; Lambda's logging controls work the same way for the java25 runtime. Watch four things: which lines reach the log group, what retention Lambda gives the group, what the metric filter counts, and what the alerts function receives. Real output from AWS Emulator.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. A notifier with JSON logs: application lines at INFO and above, system lines at WARN and above
cat > app.py <<'PY'
import logging
log = logging.getLogger()


def handler(event, context):
    log.debug("raw event", extra={"event": event})               # below INFO: Lambda drops it
    if not event.get("phoneOnFile"):
        log.error("no phone number on file",
                  extra={"orderId": event["orderId"], "storeId": event["storeId"], "errorType": "MissingPhone"})
        return {"sent": False}
    log.info("SMS queued", extra={"orderId": event["orderId"], "storeId": event["storeId"]})
    return {"sent": True}
PY
zip -q notify.zip app.py
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ROLE=$(aws iam create-role --role-name kl-notify-store-role --query Role.Arn --output text \\
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}')
aws iam attach-role-policy --role-name kl-notify-store-role \\
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
aws lambda create-function --function-name kl-notify-store --runtime python3.12 --handler app.handler \\
  --zip-file fileb://notify.zip --role "$ROLE" \\
  --logging-config LogFormat=JSON,ApplicationLogLevel=INFO,SystemLogLevel=WARN --query LoggingConfig
aws lambda wait function-active-v2 --function-name kl-notify-store
aws lambda invoke --function-name kl-notify-store --cli-binary-format raw-in-base64-out \\
  --payload '{"orderId": "ORD-2026-000187", "storeId": "ST-PUN-0042", "phoneOnFile": true}' out.json --query StatusCode
# 2. Lambda created the log group on first use, with no retention; fix it, and add an account-wide backstop
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/kl-notify-store \\
  --query 'logGroups[].[logGroupName, retentionInDays]' --output text
aws logs put-retention-policy --log-group-name /aws/lambda/kl-notify-store --retention-in-days 14
aws logs put-account-policy --policy-name kl-lambda-retention --policy-type RETENTION_POLICY \\
  --policy-document '{"retentionInDays": 30, "enforcementMode": "NEW_ONLY"}' \\
  --selection-criteria 'LogGroupNamePrefix="/aws/lambda/"' \\
  --query 'accountPolicy.[policyName, policyType, selectionCriteria]' --output text
# 3. Count failures with a metric filter (test the pattern first)
aws logs test-metric-filter --filter-pattern '{ $.level = "ERROR" && $.errorType = "MissingPhone" }' \\
  --log-event-messages '{"level": "ERROR", "errorType": "MissingPhone"}' '{"level": "INFO", "message": "SMS queued"}' \\
  --query 'matches[].[eventNumber, eventMessage]' --output text
aws logs put-metric-filter --log-group-name /aws/lambda/kl-notify-store --filter-name kl-notify-failures \\
  --filter-pattern '{ $.level = "ERROR" }' \\
  --metric-transformations metricName=NotifyFailures,metricNamespace=KiranaLoop/Orders,metricValue=1,defaultValue=0,unit=Count
# 4. Send ERROR lines on to an alerts function: the first attempt fails until Logs may invoke it
cat > alerts.py <<'PY'
import base64, gzip, json


def handler(event, context):
    batch = json.loads(gzip.decompress(base64.b64decode(event["awslogs"]["data"])))
    for e in batch["logEvents"]:
        line = json.loads(e["message"])
        print(f"ALERT from {batch['logGroup']}: {line['errorType']} for {line['orderId']} at {line['storeId']}")
PY
zip -q alerts.zip alerts.py
ALERTS=$(aws lambda create-function --function-name kl-log-alerts --runtime python3.12 --handler alerts.handler \\
  --zip-file fileb://alerts.zip --role "$ROLE" --query FunctionArn --output text)
aws lambda wait function-active-v2 --function-name kl-log-alerts
aws logs put-subscription-filter --log-group-name /aws/lambda/kl-notify-store --filter-name kl-errors-to-alerts \\
  --filter-pattern '{ $.level = "ERROR" }' --destination-arn "$ALERTS"
aws lambda add-permission --function-name kl-log-alerts --statement-id logs-kl-notify-store \\
  --action lambda:InvokeFunction --principal logs.amazonaws.com \\
  --source-arn "arn:aws:logs:ap-south-1:$ACCOUNT:log-group:/aws/lambda/kl-notify-store:*" \\
  --query Statement --output text | jq -c '{Sid, Principal, Condition}'
aws logs put-subscription-filter --log-group-name /aws/lambda/kl-notify-store --filter-name kl-errors-to-alerts \\
  --filter-pattern '{ $.level = "ERROR" }' --destination-arn "$ALERTS"
# 5. Two more notifications, one of which fails; then read all three outputs
aws lambda invoke --function-name kl-notify-store --cli-binary-format raw-in-base64-out \\
  --payload '{"orderId": "ORD-2026-000188", "storeId": "ST-HYD-0007", "phoneOnFile": false}' out.json --query StatusCode
aws lambda invoke --function-name kl-notify-store --cli-binary-format raw-in-base64-out \\
  --payload '{"orderId": "ORD-2026-000189", "storeId": "ST-BLR-0113", "phoneOnFile": true}' out.json --query StatusCode
sleep 5
aws logs filter-log-events --log-group-name /aws/lambda/kl-notify-store --query 'events[].message' --output text \\
  | tr '\\t' '\\n' | grep -v '^$'
aws cloudwatch get-metric-statistics --namespace KiranaLoop/Orders --metric-name NotifyFailures \\
  --statistics Sum SampleCount --period 300 \\
  --start-time "$(date -u -d '-10 min' +%FT%H:%M:00Z)" --end-time "$(date -u -d '+5 min' +%FT%H:%M:00Z)" \\
  --query 'Datapoints[].[Sum, SampleCount]' --output text
aws logs filter-log-events --log-group-name /aws/lambda/kl-log-alerts --filter-pattern ALERT \\
  --query 'events[].message' --output text`, run: { id: 'm12-l2-lambda-logs', env: 'emulator', transcript: true, timeout: 240 } }
      ],
      after: `What to notice:

- **Only three lines reached the log group** for three invocations: the \`DEBUG\` line was dropped by \`ApplicationLogLevel=INFO\`, and the \`START\`, \`END\` and \`REPORT\` system lines by \`SystemLogLevel=WARN\`. Dropped lines are never ingested, so they are never billed. Lambda added \`timestamp\`, \`level\`, \`requestId\` and turned \`extra\` into top-level keys.
- **Retention was \`None\`** on the group Lambda created: kept forever until you set one. In your account, create the group yourself in CDK with a retention before the first invocation; the account policy catches the groups you forget (it applies after 24 hours).
- **\`test-metric-filter\`** showed which sample lines a pattern matches before you create anything.
- **The metric filter counted only what came after it**: the first invocation happened before the filter existed, so \`NotifyFailures\` has one data point of 1 (the failure) and one of 0 (the default value for the matching-free line): Sum 1, SampleCount 2.
- **The first \`put-subscription-filter\` failed** with "Could not execute the lambda function": CloudWatch Logs needs a resource-based policy on the destination function. After \`add-permission\`, scoped with \`--source-arn\` to this one log group, the filter was created, and \`kl-log-alerts\` received only the \`ERROR\` line, decoded from gzip and base64.`
    }
  ],
  tryIt: [
    { type: 'predict', multi: true, prompt: `A metric filter on \`/aws/lambda/kl-place-order\` has the pattern \`{ $.level = "ERROR" && $.latencyMs > 2000 }\`. Which of these log lines does it count? (Choose all that apply.)`, options: [
      { text: '`{"level":"ERROR","message":"payment mock did not answer within 3000 ms","orderId":"ORD-2026-000190","latencyMs":3120}`', correct: true, why: 'Both conditions hold: level is ERROR and 3,120 is greater than 2,000.' },
      { text: '`{"level":"ERROR","message":"stock check failed","orderId":"ORD-2026-000191","latencyMs":180}`', correct: false, why: 'The level matches, but 180 is not greater than 2,000, and && needs both.' },
      { text: '`{"city":"Pune","latencyMs":2001,"orderId":"ORD-2026-000194","level":"ERROR","message":"saga step timed out"}`', correct: true, why: 'Key order does not matter in a JSON pattern, and 2,001 is greater than 2,000.' },
      { text: '`{"level":"INFO","message":"order placed","orderId":"ORD-2026-000192","latencyMs":2450}`', correct: false, why: 'Slow, but the level is INFO.' },
      { text: '`ERROR payment timeout ORD-2026-000193 latencyMs=3300`', correct: false, why: 'A JSON pattern only matches events whose message is JSON; this plain-text line has no $.level field. A term pattern such as ERROR would match it.' }
    ] },
    { type: 'fill', prompt: `Metric filters and subscription filters work only in the ___ log class. One metric filter can have at most ___ dimensions, and one log group can have up to ___ subscription filters.`, answers: [['Standard'], ['3', 'three'], ['5', 'five']], explain: `Essentials (formerly Infrequent Access) halves ingestion but gives up metric filters, subscription filters, EMF and Live Tail. A metric filter takes up to three dimensions from fields. A log group can have five subscription filters, and an account one account-level subscription filter per Region.` },
    { type: 'command', prompt: `Write the AWS CLI command that makes \`/aws/lambda/kl-place-order\` keep its events for 30 days.`, accept: ['aws logs put-retention-policy --log-group-name /aws/lambda/kl-place-order --retention-in-days 30', 'aws logs put-retention-policy --retention-in-days 30 --log-group-name /aws/lambda/kl-place-order', 're:^aws logs put-retention-policy (--log-group-name /aws/lambda/kl-place-order --retention-in-days 30|--retention-in-days 30 --log-group-name /aws/lambda/kl-place-order)( --region ap-south-1)?$'], model: 'aws logs put-retention-policy --log-group-name /aws/lambda/kl-place-order --retention-in-days 30', explain: `\`put-retention-policy\` sets one of the allowed values (1, 3, 5, 7, 14, 30, 60, 90 days and so on up to 3,653); anything else is rejected with the list of valid values. In CDK, set \`retention\` on the \`LogGroup\` you pass to the function.` }
  ],
  mistakes: [
    { mistake: `Leaving every log group that Lambda, API Gateway or a container created at "Never expire".`, fix: `Create log groups yourself in CDK with a retention before the first invocation (\`logGroup\` on the function, \`retention: RetentionDays.ONE_MONTH\`), add an account-level retention policy as a backstop, and archive to S3 through a subscription and Firehose if you must keep logs for years.` },
    { mistake: `Logging at DEBUG in production, or logging whole requests and responses "in case we need them", including JWTs, phone numbers and UPI IDs.`, fix: `Log at INFO with business keys, let \`ApplicationLogLevel\` drop the rest before ingestion, raise the level for one function only while you investigate, and mask sensitive fields with a data protection policy. Ingestion is the largest part of a log bill.` },
    { mistake: `Writing free-text lines (\`"Order " + id + " failed after " + ms + "ms"\`), then writing a fragile \`parse\` pattern in every query and every metric filter.`, fix: `Write one JSON object per line with fixed keys (\`timestamp\`, \`level\`, \`message\`, \`requestId\`) and business keys (\`orderId\`, \`storeId\`, \`latencyMs\`). Logs Insights discovers them, and JSON metric filter patterns can test them.` },
    { mistake: `Creating a metric filter after an incident and expecting it to count the incident, or alarming on a filter metric that has gaps between matches.`, fix: `Filters are not retroactive: create them with the function. Set \`defaultValue=0\` (on filters without dimensions) so the metric reports zeros, or treat missing data as not breaching in the alarm.` },
    { mistake: `Putting application logs in the Essentials class to halve ingestion, then needing a metric filter, EMF or a subscription on them.`, fix: `The class cannot be changed after creation. Use Standard for application logs that drive metrics and alerts; keep Essentials for logs you only search after the fact.` }
  ],
  production: `### KiranaLoop's logging rules
- Every service writes one JSON object per line with \`timestamp\`, \`level\`, \`message\`, \`service\`, \`requestId\` and the business keys \`orderId\`, \`storeId\` and \`city\`, and passes the request ID (and the trace ID from {{lesson:m12-l3}}) to everything it calls, so one order can be followed across functions.
- Log groups are created in CDK: Standard class, 30 days for application logs, 14 days for noisy platform logs, KMS encryption with a customer managed key for groups that can hold customer data (\`associate-kms-key\`), tags like every other resource. An account-level retention policy catches anything else.
- Long-term keeping is S3 through Firehose, with lifecycle rules ({{lesson:m06-l2}}), not years of CloudWatch storage.

### Cost
At 2 GB a day the ingestion is {{cost:cloudwatch.logs.ingest.gb * 60}} a month in Standard and {{cost:cloudwatch.logs.ingest.essentials.gb * 60}} in Essentials; dropping DEBUG lines often removes half of it. A Logs Insights query over 30 days of that group scans about 60 GB, {{cost:cloudwatch.logs.insights.gb * 60}} each time it runs, so a dashboard widget that re-runs it every minute becomes a real bill. The Free plan includes 5 GB of ingestion, storage and scanning a month.

### Security and access
Logs are data. Grant \`logs:StartQuery\` and \`logs:GetLogEvents\` only to roles that need them, keep the audit trail (CloudTrail) in a separate log group or bucket that application roles cannot delete, and never put secrets in log lines: the first person who searches for an error will see them.`,
  deeper: `### Why "the log group is older than the event" matters
Logs Insights cannot see events whose timestamps are earlier than the creation time of the log group. If a job creates a group and then back-fills last week's events, the events are stored and billed, but Insights queries do not return them. Create groups before data arrives (the Java example takes its first timestamp after creating the group).

### Making queries cheaper and faster
Field indexes on fields such as \`requestId\` or \`orderId\` let \`filterIndex\` skip events that cannot match; \`estimate\` reports the bytes a query would scan before you run it; \`limit any\` stops scanning when enough rows are found. The cheapest query is still the one with one log group and a 15-minute window.

### When subscriptions fail
A destination that throttles or returns a retryable error is retried for up to 24 hours. A non-retryable error, such as a missing permission or a deleted stream, pauses the filter for up to 10 minutes and the events in that window are skipped, so watch the forwarding metrics CloudWatch Logs publishes. A Lambda function subscribed to its own log group would feed itself; CloudWatch Logs has recursion prevention, but design so it never happens.

### Lambda's Delivery class
For very high-volume functions you can send logs straight to S3 or Firehose: the function's log group uses the Delivery class, keeps events for two days only and offers no Insights queries. It trades searchability for cost.`,
  interview: {
    answer: `I log one JSON object per line with fixed keys such as timestamp, level, message and a request ID, plus business keys such as order and store, so Logs Insights can filter and aggregate without parsing. Lambda's JSON format and log levels drop debug lines before they are ingested, because ingestion is most of the bill. Every log group is created in infrastructure code with a retention, 30 days for application logs, with an account-level policy as a backstop and Firehose to S3 for long-term keeping. Metrics I own come from EMF; metric filters cover logs I cannot change, and subscription filters feed real-time alerts. Secrets and personal data never go into logs.`,
    followups: [
      { q: 'How would you find every order a store placed in the last hour?', a: 'A Logs Insights query on the order function log group for the last hour: filter storeId = "ST-BLR-0113", fields @timestamp, orderId, level, latencyMs, sorted by time. Because the logs are JSON the field is already discovered, and narrowing to one group and one hour keeps the scan small.' },
      { q: 'Metric filter or Embedded Metric Format?', a: 'For code I own, EMF: the metric is defined next to the code and extracted from the same line. Metric filters are for logs I cannot change, such as a vendor component or AWS service logs, and for counting log events after the fact. Both are billed as custom metrics, and neither should use high-cardinality dimensions.' }
    ]
  },
  recall: {
    line: 'Log group = retention, class, filters. Default retention is forever: set it (or an account-level policy). Ingestion per GB is the big cost; drop DEBUG before ingestion. Standard has every feature; Essentials halves ingestion without metric or subscription filters. JSON lines with fixed keys; Logs Insights is billed per GB scanned. Metric filters: new events only, up to 3 dimensions. Subscriptions: 5 per group, gzip, at least once.',
    cards: [
      { front: 'What are the three prices of CloudWatch Logs?', back: 'Ingestion per GB uncompressed, storage per GB-month compressed, and Logs Insights per GB scanned. Ingestion is usually the largest; storage grows forever without retention.' },
      { front: 'Standard versus Essentials log class?', back: 'Essentials (formerly Infrequent Access) halves ingestion and keeps storage and query prices, but has no metric filters, subscription filters, EMF extraction, Live Tail or field indexes. The class cannot be changed after the group is created.' },
      { front: 'What does a subscription filter deliver, and where?', back: 'Matching log events, gzip-compressed and at least once, usually within three minutes, to Kinesis Data Streams, Firehose, a Lambda function (base64 in awslogs.data), OpenSearch Service or an OTLP endpoint. Up to five per log group; the destination must allow CloudWatch Logs.' },
      { front: 'Why did a new metric filter not count yesterday\'s errors?', back: 'Metric filters are not retroactive: they publish only for events ingested after the filter was created. Use Logs Insights for the past.' }
    ]
  },
  quick: [
    { id: 'm12-l2-q1', type: 'single', stem: 'Finance asks why the CloudWatch bill keeps growing although traffic is flat. The log groups of 40 Lambda functions show "Never expire". What is the most effective first fix?', options: [
      { text: 'Set retention on every log group and add an account-level retention policy for new ones', correct: true, why: 'Storage of logs that are never deleted grows every month; retention stops it, and the account policy catches groups that services create later.' },
      { text: 'Move the log groups to the Essentials class', correct: false, why: 'The class of an existing group cannot be changed, and Essentials lowers ingestion, not storage.' },
      { text: 'Delete the metric filters', correct: false, why: 'Filter metrics cost a little each, but they are not what grows month after month here.' },
      { text: 'Turn on high-resolution metrics', correct: false, why: 'That raises metric cost and does nothing about log storage.' }
    ] },
    { id: 'm12-l2-q2', type: 'multi', stem: 'Which statements about CloudWatch Logs are true? (Choose two.)', options: [
      { text: 'A metric filter publishes data only for log events ingested after it was created.', correct: true, why: 'Filters are not retroactive; use Logs Insights to look back.' },
      { text: 'Logs Insights is billed by the amount of log data a query scans.', correct: true, why: 'Narrow log groups and time ranges keep it cheap; estimate shows the bytes first.' },
      { text: 'A log group in the Essentials class can stream to Firehose with a subscription filter.', correct: false, why: 'Subscription filters, metric filters and EMF are Standard-class features.' },
      { text: 'Lambda sets a 30-day retention on the log groups it creates.', correct: false, why: 'Groups that Lambda creates keep events forever until you set a retention.' }
    ] },
    { id: 'm12-l2-q3', type: 'short', stem: 'Which Logs Insights command aggregates events, for example count(*) or pct(latencyMs, 99) by city?', accept: ['stats', 'stats command', 're:^stats$'], explain: '`stats` computes aggregates such as count(), avg(), sum(), pct() and count_distinct(), grouped by fields or by time bins with bin(5m).' }
  ],
  refs: [
    { title: 'Log classes (Amazon CloudWatch Logs User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CloudWatch_Logs_Log_Classes.html' },
    { title: 'CloudWatch Logs Insights language query syntax', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html' },
    { title: 'Real-time processing of log data with subscriptions', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/Subscriptions.html' }
  ]
}]);
