/* Lesson 12.1: CloudWatch metrics, alarms and dashboards (namespaces and dimensions, cardinality, resolution and
   retention, statistics and percentiles, metric math and Metrics Insights, alarm evaluation and missing data,
   alarm actions, composite and anomaly-detection alarms, dashboards, Embedded Metric Format from Java). */
COURSE.addLessons('m12', [{
  id: 'm12-l1',
  num: '12.1',
  title: 'CloudWatch metrics, alarms and dashboards',
  minutes: 60,
  label: 'Core',
  prereqs: ['m08-l2', 'm08-l7', 'm09-l2'],
  exam: ['2.2', '3.2', '4.2'],
  simple: `A metric is a number measured over time: how many orders KiranaLoop took this minute, or how long each one took to be confirmed. CloudWatch keeps the metrics that AWS services publish about themselves and the ones you send, summarises them per minute (count, sum, average, percentiles) and draws them on dashboards. An alarm watches one of those summaries and tells a person, or starts an automatic fix, when it stays on the wrong side of a line for long enough.`,
  analogy: {
    text: `Think of the register at a busy kirana counter. Every evening the owner reads the totals: bills per hour, takings per hour, how long customers waited. The average wait might be two minutes, yet the one customer in a hundred who waited twenty minutes is the one who tells the whole street. A good assistant does not ring the owner after one slow bill; they ring when the queue has been long at three of the last five checks, and they ring once, not five times for five symptoms of the same rush.`,
    limit: `A register costs the same however many columns you rule on its page; CloudWatch bills every new column value (every dimension value) as a separate metric, so a tally per customer would cost more than the sales it records.`
  },
  how: [
    `### A metric is a named time series
{{term:Amazon CloudWatch}} is the AWS monitoring service. A {{term:metric}} is identified by three things: a **namespace** (a container, such as \`AWS/Lambda\` or KiranaLoop's own \`KiranaLoop/Orders\`), a **metric name** (\`OrdersPlaced\`) and zero or more **dimensions**: each {{term:dimension}} is a name and value pair such as \`City=Pune\` (up to 30 per metric). Each data point has a timestamp, a value and a unit. You can send data points up to two weeks old or two hours ahead.

Every unique combination of namespace, name and dimension values is a **separate metric**, billed on its own at {{price:cloudwatch.metric.month}} for the first 10,000 custom metrics. CloudWatch does not add your custom metrics up across dimensions for you, so publish the combinations you will query. The number of distinct values a dimension can take is its **cardinality**: \`City\` has three values, \`storeId\` has 20,000. One metric name with a \`storeId\` dimension is 20,000 metrics, about {{cost:cloudwatch.metric.month * 10000 + cloudwatch.metric.month.next240k * 10000}} a month; an \`orderId\` dimension grows without limit. Per-store or per-order questions belong in logs ({{lesson:m12-l2}}).

AWS services publish their own metrics at no charge (basic monitoring): \`AWS/ApiGateway\` has \`Count\`, \`4xx\`, \`5xx\` and \`Latency\` per API, \`AWS/Lambda\` has \`Invocations\`, \`Errors\`, \`Throttles\` and \`Duration\`, \`AWS/States\` has \`ExecutionsFailed\` and \`ExecutionTime\`. Do not start your own namespaces with \`AWS/\`: that prefix belongs to AWS services (AWS Emulator rejects such a call).

### Resolution and retention
Standard-resolution metrics have one data point per minute; that is what AWS services send. Custom metrics can be high resolution (one second) if you set \`StorageResolution\` to 1. A **period** is the window a statistic summarises: 1, 5, 10 or 30 seconds for high-resolution data, otherwise a multiple of 60. CloudWatch keeps sub-minute data for 3 hours, one-minute data for 15 days, five-minute data for 63 days and hourly data for 455 days (15 months), rolling older points up as it goes. A two-month-old incident can only be replayed at five-minute detail, so record what matters in the incident report.`,
    { type: 'table', caption: 'Statistics CloudWatch computes for each period', head: ['Statistic', 'What it is', 'Use it for'], rows: [
      ['`SampleCount`', 'How many data points arrived', 'Checking traffic behind a percentile; requests per period'],
      ['`Sum`', 'All values added', 'Counts: `OrdersPlaced`, `5xx`, `Errors`'],
      ['`Average`', 'Sum divided by SampleCount', 'Smooth signals such as CPU; never alone for latency'],
      ['`Minimum`, `Maximum`', 'Extremes in the period', 'Capacity limits (`ConcurrentExecutions` maximum); one outlier moves Maximum'],
      ['`p50`, `p90`, `p99`, `p99.9`', 'The value that 50, 90, 99 or 99.9 per cent of data points are at or below', 'Latency that users feel: p50 is the typical order, p99 the slowest one in a hundred'],
      ['`TM(1%:99%)` and other trimmed statistics', 'An average after dropping the extremes', 'A stable trend line that ignores a few freak points']
    ] },
    `### Why the average hides the orders that hurt
A {{term:percentile}} answers "how slow was the order that 99 per cent of orders beat?". The program below builds one minute of order confirmations in which 12 Bengaluru orders out of 1,000 wait about three seconds for the payment mock.`,
    { type: 'code', lang: 'python', caption: 'Average, p50, p90 and p99 of one minute of orders (runs locally, no AWS calls)', code: `"""Why an average hides the orders that hurt: one minute of KiranaLoop order confirmations."""
import random

random.seed(12)                                   # fixed seed: the same "minute" every run
pune = [random.gauss(190, 30) for _ in range(900)]                      # the healthy path
blr = [random.gauss(200, 30) for _ in range(88)] + [random.uniform(2800, 3400) for _ in range(12)]  # 12 wait on the payment mock


def pct(values, p):
    """Nearest-rank percentile: the smallest value with at least p per cent of the values at or below it."""
    ordered = sorted(values)
    rank = max(1, -(-len(ordered) * p // 100))   # ceiling of n * p / 100
    return ordered[int(rank) - 1]


everyone = pune + blr
print(f"{'city':<12}{'orders':>7}{'avg':>8}{'p50':>8}{'p90':>8}{'p99':>8}{'max':>8}  (ms)")
for name, v in (("Pune", pune), ("Bengaluru", blr), ("All cities", everyone)):
    print(f"{name:<12}{len(v):>7}{sum(v) / len(v):>8.0f}{pct(v, 50):>8.0f}{pct(v, 90):>8.0f}{pct(v, 99):>8.0f}{max(v):>8.0f}")
print()
print(f"Orders slower than 2 s: {sum(x > 2000 for x in everyone)} of {len(everyone)}")
print(f"Average of the two cities' p99: {(pct(pune, 99) + pct(blr, 99)) / 2:.0f} ms; "
      f"p99 of all orders: {pct(everyone, 99):.0f} ms")`, run: { id: 'm12-l1-percentiles', env: 'python' } },
    `Across all cities the average is about 230 ms and even p90 looks healthy, but p99 is close to three seconds: twelve store owners waited, and the average barely moved. The last line shows the second trap: **percentiles cannot be averaged** across dimensions or periods. Ask CloudWatch for the percentile over all the raw data instead. That needs raw values: if you publish pre-aggregated statistic sets (min, max, sum and count), percentiles are lost, and they are also unavailable when any value is negative. (Nearest-rank is a simplification of how CloudWatch computes percentiles, close enough to show the effect.)

### Metric math and Metrics Insights
**{{term:metric math}}** computes new series from existing ones in graphs, \`GetMetricData\` calls and alarms: an error rate \`100 * m5xx / mCount\`, \`FILL(m, 0)\` to treat gaps as zero, \`RATE(m)\`, or \`SUM(SEARCH('{KiranaLoop/Orders,City,Service} MetricName="OrdersPlaced"', 'Sum', 60))\`, which adds up every city that exists now or appears later. **Metrics Insights** is a SQL-like language over metrics, for example \`SELECT SUM(OrdersPlaced) FROM SCHEMA("KiranaLoop/Orders", City, Service) GROUP BY City\`; querying it in the console is free, while alarms and API calls that use it are charged.

### Alarms: when one bad minute is not an incident
A {{term:CloudWatch alarm}} is in one of three states: \`OK\`, \`ALARM\` or \`INSUFFICIENT_DATA\`. It turns each **period** into one data point, then looks at the last **evaluation periods** (N) and moves to \`ALARM\` when **datapoints to alarm** (M) of them breach the threshold; they need not be consecutive. "3 out of 5 one-minute periods" ignores a single spike yet reacts within minutes. Alarms with periods of a minute or more are evaluated every minute; high-resolution alarms (10, 20 or 30 seconds) every 10 seconds, at {{price:cloudwatch.alarm.highres.month}} instead of {{price:cloudwatch.alarm.month}}.`,
    { type: 'table', caption: 'Treat missing data: choose per alarm (the default is missing)', head: ['Setting', 'A missing point counts as', 'KiranaLoop example'], rows: [
      ['`notBreaching`', 'Good', '`5xx` and `ThrottledRequests`: no data means nothing went wrong'],
      ['`breaching`', 'Bad', '`OrdersPlaced` at noon: silence means the order path is down'],
      ['`ignore`', 'Nothing; the alarm keeps its current state', 'A nightly batch metric that reports once a day'],
      ['`missing`', 'Missing; if every point is missing the alarm goes to `INSUFFICIENT_DATA`', 'Metrics that always report, such as EC2 CPU']
    ] },
    `Actions run on **state changes** only, not every minute an alarm stays in \`ALARM\` (Auto Scaling actions are the exception). An alarm can notify an SNS topic (email, SMS, chat, HTTPS or an SQS queue, {{lesson:m09-l2}}), invoke a Lambda function, act on an EC2 instance, scale an Auto Scaling group ({{lesson:m05-l4}}) or create a Systems Manager OpsItem. Every state change also reaches EventBridge, and alarm mute rules silence actions during planned maintenance.`,
    { type: 'diagram', id: 'm12-l1-d1', title: 'From measurements to one notification', desc: 'On the left, two sources of measurements. The HTTP API kl-orders-api publishes the 5xx metric in the AWS/ApiGateway namespace by itself. The order functions print Embedded Metric Format lines to their log group, and CloudWatch Logs extracts OrderConfirmLatency into the KiranaLoop/Orders namespace. Inside CloudWatch each metric feeds one metric alarm: kl-orders-api-5xx (a Sum of 5 or more in 2 of 3 minutes) and kl-order-confirm-p99 (p99 above 2 seconds in 3 of 5 minutes). Neither child alarm has actions. Both feed the composite alarm kl-orders-customer-impact, whose rule is the OR of the two. Only the composite alarm notifies the SNS topic kl-ops-alerts, which reaches email, chat or a Lambda function. Every alarm state change is also sent to EventBridge.', w: 5, h: 2,
      groups: [
        { label: 'Amazon CloudWatch', from: [1, 0], to: [3, 1], kind: 'boundary' }
      ],
      nodes: [
        { id: 'api', label: 'kl-orders-api', sub: 'publishes 5xx, Latency', icon: 'api', at: [0, 0] },
        { id: 'saga', label: 'Order functions', sub: 'print EMF lines', icon: 'function', at: [0, 1] },
        { id: 'm5xx', label: 'AWS/ApiGateway 5xx', icon: 'monitor', at: [1, 0] },
        { id: 'logs', label: 'Log group', sub: 'extracts EMF metrics', icon: 'log', at: [1, 1] },
        { id: 'a5xx', label: 'kl-orders-api-5xx', sub: '5 or more, 2 of 3 min', icon: 'alarm', at: [2, 0], tone: 'muted' },
        { id: 'mlat', label: 'OrderConfirmLatency', sub: 'KiranaLoop/Orders', icon: 'monitor', at: [2, 1] },
        { id: 'comp', label: 'kl-orders-customer-impact', sub: 'composite: OR', icon: 'alarm', at: [3, 0], tone: 'accent' },
        { id: 'ap99', label: 'kl-order-confirm-p99', sub: 'p99 over 2 s, 3 of 5 min', icon: 'alarm', at: [3, 1], tone: 'muted' },
        { id: 'sns', label: 'kl-ops-alerts', sub: 'SNS: email, chat, Lambda', icon: 'topic', at: [4, 0] },
        { id: 'eb', label: 'EventBridge', sub: 'every state change', icon: 'bus', at: [4, 1] }
      ],
      edges: [
        { from: 'api', to: 'm5xx' }, { from: 'saga', to: 'logs', label: 'stdout' }, { from: 'logs', to: 'mlat' },
        { from: 'm5xx', to: 'a5xx' }, { from: 'mlat', to: 'ap99' },
        { from: 'a5xx', to: 'comp', style: 'dashed' }, { from: 'ap99', to: 'comp', style: 'dashed' },
        { from: 'comp', to: 'sns', label: 'actions' }, { from: 'comp', to: 'eb', style: 'dotted' }
      ] },
    `### Composite and anomaly-detection alarms
A {{term:composite alarm}} combines other alarms with \`ALARM()\`, \`OK()\` and \`INSUFFICIENT_DATA()\` joined by AND, OR and NOT. Put the actions on the composite and none on its children, and one incident sends one page instead of five. \`AND NOT ALARM("kl-deploy-in-progress")\` (or the actions suppressor setting) keeps a planned deployment quiet. A composite costs {{price:cloudwatch.alarm.composite.month}} and cannot run Auto Scaling actions.

Some metrics have no fixed "bad" line. KiranaLoop takes few orders at 6 a.m. and many at 7 p.m., more on Saturdays. **{{term:anomaly detection}}** trains a model per metric and statistic on up to two weeks of history, learns hourly, daily and weekly patterns, and draws a band of expected values; \`ANOMALY_DETECTION_BAND(m, 3)\` is three standard deviations wide. An alarm can fire above, below or outside the band, so "Pune's orders fell below normal for 15 minutes" becomes alarmable. Exclude the Diwali sale from training so it does not become normal. Each anomaly-detection alarm is billed as three alarm metrics (the metric and both band edges): {{cost:cloudwatch.alarm.month * 3}} a month.

### Dashboards
A dashboard is a JSON document of widgets (metric graphs, alarm status, log queries, text). Keep \`kl-orders\` in Git or CDK so it can be rebuilt. Three custom dashboards of up to 50 metrics each are free; each extra one costs {{price:cloudwatch.dashboard.month}}. Dashboards are for people during an investigation; alarms do the watching.

### Embedded Metric Format: business metrics from Java
Calling \`PutMetricData\` for every order adds a network call to the request path, costs {{price:cloudwatch.requests.1k}} after the first million requests a month and can be throttled. The **{{term:Embedded Metric Format}}** (EMF) avoids all three: the function prints one JSON line with an \`_aws\` object (timestamp, namespace, dimension sets and metric names) next to the values. Lambda sends stdout to CloudWatch Logs, which extracts the metrics asynchronously, and the full line stays searchable in Logs Insights. Fields that are not dimensions, such as \`orderId\`, create no metrics. One line holds at most 100 metrics, 30 dimension keys per dimension set and arrays of up to 100 values; extraction is at least once, so a value can occasionally be counted twice. {{term:Powertools for AWS Lambda}} writes EMF for you (\`metrics.addMetric\` with \`@FlushMetrics\`, {{lesson:m08-l2}}); the second example builds the line by hand so you can see the format.`
  ],
  examples: [
    {
      title: 'An average that stays green while p99 fires',
      intro: `Real output from AWS Emulator, which evaluates alarms by itself. Five minutes of \`OrderConfirmLatency\` (the time from \`POST /orders\` until the saga confirms the order, printed as an EMF line by the code that records the confirmation) arrive with 100 orders a minute; in the last three minutes two of them wait 3.2 seconds for the payment mock. Two alarms use the same rule, "above 2,000 ms in 3 of the last 5 minutes", one on the average and one on p99. A 5xx alarm watches the API, and only the composite alarm notifies. An SQS queue stands in for your email inbox so the run can read the message; with your own email, subscribe with \`--protocol email\` and confirm the link AWS sends. Predict which alarms end in \`ALARM\` before you read the output.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. Five minutes of confirmation latency: 100 orders a minute; in the last 3 minutes, 2 of them wait on the payment mock
for m in 5 4 3 2 1; do
  slow=$([ "$m" -le 3 ] && echo 3200 || echo 450)
  jq -n --arg ts "$(date -u -d "-$m min" +%FT%H:%M:00Z)" --argjson slow "$slow" \\
    '[{MetricName: "OrderConfirmLatency", Dimensions: [{Name: "Service", Value: "kl-order-saga"}], Timestamp: $ts,
       Values: [150, 180, 220, $slow], Counts: [60, 25, 13, 2], Unit: "Milliseconds"}]' > minute.json
  aws cloudwatch put-metric-data --namespace KiranaLoop/Orders --metric-data file://minute.json
done
# 2. The same minutes through four statistics: SampleCount, Average, p50, p99
aws cloudwatch get-metric-statistics --namespace KiranaLoop/Orders --metric-name OrderConfirmLatency \\
  --dimensions Name=Service,Value=kl-order-saga --period 60 \\
  --start-time "$(date -u -d '-6 min' +%FT%H:%M:00Z)" --end-time "$(date -u +%FT%H:%M:00Z)" \\
  --statistics SampleCount Average --extended-statistics p50 p99 \\
  --query 'sort_by(Datapoints, &Timestamp)[].[SampleCount, Average, ExtendedStatistics.p50, ExtendedStatistics.p99]' --output table
# 3. Two alarms with one rule (above 2,000 ms in 3 of the last 5 minutes) and different statistics, no actions
aws cloudwatch put-metric-alarm --alarm-name kl-order-confirm-avg --namespace KiranaLoop/Orders \\
  --metric-name OrderConfirmLatency --dimensions Name=Service,Value=kl-order-saga --statistic Average \\
  --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 2000 \\
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching
aws cloudwatch put-metric-alarm --alarm-name kl-order-confirm-p99 --namespace KiranaLoop/Orders \\
  --metric-name OrderConfirmLatency --dimensions Name=Service,Value=kl-order-saga --extended-statistic p99 \\
  --period 60 --evaluation-periods 5 --datapoints-to-alarm 3 --threshold 2000 \\
  --comparison-operator GreaterThanThreshold --treat-missing-data notBreaching
# 4. A 5xx alarm on the HTTP API: API Gateway publishes this metric itself, in AWS/ApiGateway
API_ID=$(aws apigatewayv2 create-api --name kl-orders-api --protocol-type HTTP --query ApiId --output text)
aws cloudwatch put-metric-alarm --alarm-name kl-orders-api-5xx --namespace AWS/ApiGateway --metric-name 5xx \\
  --dimensions Name=ApiId,Value="$API_ID" --statistic Sum --period 60 --evaluation-periods 3 \\
  --datapoints-to-alarm 2 --threshold 5 --comparison-operator GreaterThanOrEqualToThreshold --treat-missing-data notBreaching
for i in $(seq 1 30); do
  state=$(aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateValue' --output text)
  [ "$state" = ALARM ] && break
  sleep 2
done
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-avg kl-order-confirm-p99 kl-orders-api-5xx \\
  --query 'MetricAlarms[].[AlarmName, StateValue]' --output text
aws cloudwatch describe-alarms --alarm-names kl-order-confirm-p99 --query 'MetricAlarms[0].StateReason' --output text
# 5. Only the composite alarm notifies: an SNS topic, with an SQS queue standing in for an inbox
TOPIC=$(aws sns create-topic --name kl-ops-alerts --query TopicArn --output text)
QURL=$(aws sqs create-queue --queue-name kl-ops-inbox --query QueueUrl --output text)
QARN=$(aws sqs get-queue-attributes --queue-url "$QURL" --attribute-names QueueArn --query Attributes.QueueArn --output text)
jq -n --arg q "$QARN" --arg t "$TOPIC" '{Policy: ({Version: "2012-10-17", Statement: [{Effect: "Allow",
  Principal: {Service: "sns.amazonaws.com"}, Action: "sqs:SendMessage", Resource: $q,
  Condition: {ArnEquals: {"aws:SourceArn": $t}}}]} | tostring)}' > inbox-policy.json
aws sqs set-queue-attributes --queue-url "$QURL" --attributes file://inbox-policy.json
aws sns subscribe --topic-arn "$TOPIC" --protocol sqs --notification-endpoint "$QARN" --query SubscriptionArn --output text
aws cloudwatch put-composite-alarm --alarm-name kl-orders-customer-impact \\
  --alarm-rule 'ALARM("kl-order-confirm-p99") OR ALARM("kl-orders-api-5xx")' \\
  --alarm-actions "$TOPIC" --ok-actions "$TOPIC"
aws sqs receive-message --queue-url "$QURL" --wait-time-seconds 10 --query 'Messages[0].Body' --output text \\
  | jq -r '.Subject, (.Message | fromjson | .NewStateReason)'`, run: { id: 'm12-l1-alarms', env: 'emulator', transcript: true, normalize: [['\\(\\d\\d/\\d\\d/\\d\\d \\d\\d:\\d\\d:\\d\\d\\)', '(<time>)']] } }
      ],
      after: `What to notice:

- **The table** has one row per minute: 100 data points each, a p50 of 150 ms throughout, an average that rises from 172.6 to 227.6 ms and a p99 that jumps from 450 to 3,200 ms. The \`Values\` and \`Counts\` arrays sent 100 observations per call (60 orders at 150 ms, 25 at 180 and so on), which keeps percentiles available.
- **The average alarm stayed \`OK\`** and the p99 alarm went to \`ALARM\`. Its state reason lists the three breaching points of the last five, the evidence an on-call engineer reads first. In AWS the first evaluation can take a minute or two; the emulator evaluates within seconds.
- **\`kl-orders-api-5xx\` stayed \`OK\`**: the API had no traffic in the emulator, and \`notBreaching\` treats the missing points as good. The default (\`missing\`) would have left it in \`INSUFFICIENT_DATA\`.
- **SNS needed permission to write to the queue.** Without the queue policy the notification is silently withheld: in AWS you would see a failed delivery in SNS metrics, not an error here. With email there is no policy to write, but the subscription stays pending until the link is confirmed.
- **The composite alarm** evaluated its children at once and sent one \`ALARM\` message naming the child that caused it. The children have no actions, so this incident produced one notification.`
    },
    {
      title: 'Business metrics from Java with Embedded Metric Format',
      intro: `\`kl-place-order\` should report \`OrdersPlaced\` and \`OrderValueInr\` per city without calling \`PutMetricData\`. This Java 25 program builds one EMF line per order with Jackson, the way the handler prints it to stdout, and sends the lines to the function's log group with the AWS SDK for Java 2.x, which is what Lambda does with stdout. It runs on your machine against AWS Emulator (the emulator cannot run Java Lambda functions; it does extract EMF metrics as CloudWatch does). The CLI tab then reads the metrics back with metric math, adds an anomaly-detection alarm and saves the \`kl-orders\` dashboard.`,
      tabs: [
        { label: 'Java', lang: 'java', code: `import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import software.amazon.awssdk.services.cloudwatch.CloudWatchClient;
import software.amazon.awssdk.services.cloudwatch.model.Dimension;
import software.amazon.awssdk.services.cloudwatch.model.Metric;
import software.amazon.awssdk.services.cloudwatch.model.Statistic;
import software.amazon.awssdk.services.cloudwatchlogs.CloudWatchLogsClient;
import software.amazon.awssdk.services.cloudwatchlogs.model.InputLogEvent;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** One Embedded Metric Format line per placed order, as kl-place-order prints it to stdout. */
public class OrderMetrics {
    static final ObjectMapper JSON = new ObjectMapper();

    static String emf(long timestamp, String city, String orderId, String storeId, long totalInr) {
        ObjectNode root = JSON.createObjectNode();
        ObjectNode aws = root.putObject("_aws");
        aws.put("Timestamp", timestamp);
        ObjectNode directive = aws.putArray("CloudWatchMetrics").addObject();
        directive.put("Namespace", "KiranaLoop/Orders");
        directive.putArray("Dimensions").addArray().add("Service").add("City");   // one dimension set
        ArrayNode metrics = directive.putArray("Metrics");
        metrics.addObject().put("Name", "OrdersPlaced").put("Unit", "Count");
        metrics.addObject().put("Name", "OrderValueInr").put("Unit", "None");
        root.put("Service", "kl-place-order");     // dimension with one value
        root.put("City", city);                     // dimension with three values
        root.put("OrdersPlaced", 1);
        root.put("OrderValueInr", totalInr);
        root.put("orderId", orderId);               // properties: searchable in Logs Insights, no metric cost
        root.put("storeId", storeId);
        return root.toString();
    }

    public static void main(String[] args) throws Exception {
        String group = "/aws/lambda/kl-place-order", stream = "2026/12/26/[7]emf-demo";
        long now = Instant.now().toEpochMilli();
        String[][] orders = {
            {"Pune", "ORD-2026-000187", "ST-PUN-0042", "1840"},
            {"Pune", "ORD-2026-000188", "ST-PUN-0108", "920"},
            {"Hyderabad", "ORD-2026-000189", "ST-HYD-0007", "2310"},
            {"Bengaluru", "ORD-2026-000190", "ST-BLR-0113", "560"}};
        List<InputLogEvent> events = new ArrayList<>();
        for (int i = 0; i < orders.length; i++) {
            String[] o = orders[i];
            String line = emf(now + i, o[0], o[1], o[2], Long.parseLong(o[3]));
            if (i == 0) System.out.println(JSON.writerWithDefaultPrettyPrinter().writeValueAsString(JSON.readTree(line)));
            events.add(InputLogEvent.builder().timestamp(now + i).message(line).build());
        }
        try (CloudWatchLogsClient logs = CloudWatchLogsClient.create(); CloudWatchClient cw = CloudWatchClient.create()) {
            logs.createLogGroup(b -> b.logGroupName(group));
            logs.createLogStream(b -> b.logGroupName(group).logStreamName(stream));
            logs.putLogEvents(b -> b.logGroupName(group).logStreamName(stream).logEvents(events));
            System.out.println("Wrote " + events.size() + " EMF lines to " + group + "; no PutMetricData call was made.");
            Thread.sleep(3000);   // extraction is asynchronous
            for (Metric m : cw.listMetrics(b -> b.namespace("KiranaLoop/Orders")).metrics()) {
                StringBuilder dims = new StringBuilder();
                m.dimensions().forEach(d -> dims.append(d.name()).append('=').append(d.value()).append(' '));
                System.out.printf("metric %-14s %s%n", m.metricName(), dims.toString().trim());
            }
            var pune = cw.getMetricStatistics(b -> b.namespace("KiranaLoop/Orders").metricName("OrdersPlaced")
                .dimensions(Dimension.builder().name("Service").value("kl-place-order").build(),
                            Dimension.builder().name("City").value("Pune").build())
                .startTime(Instant.ofEpochMilli(now).minusSeconds(300)).endTime(Instant.ofEpochMilli(now).plusSeconds(300))
                .period(60).statistics(Statistic.SUM));
            pune.datapoints().forEach(d -> System.out.println("OrdersPlaced in Pune, Sum for the minute: " + d.sum()));
        }
    }
}`, run: { id: 'm12-l1-emf-java', env: 'java', emulator: true, normalize: [['"Timestamp" : \\d+', '"Timestamp" : <epoch-ms>']] } },
        { label: 'AWS CLI', lang: 'bash', code: `# 1. Metric math over every City that EMF created: SEARCH finds the metrics, SUM adds them
cat > queries.json <<'JSON'
[
  {"Id": "orders", "Label": "Orders per minute, all cities",
   "Expression": "SUM(SEARCH('{KiranaLoop/Orders,City,Service} MetricName=\\"OrdersPlaced\\"', 'Sum', 60))"},
  {"Id": "value", "ReturnData": false,
   "Expression": "SUM(SEARCH('{KiranaLoop/Orders,City,Service} MetricName=\\"OrderValueInr\\"', 'Sum', 60))"},
  {"Id": "avgValue", "Label": "Average order value (INR)", "Expression": "value / orders"}
]
JSON
aws cloudwatch get-metric-data --metric-data-queries file://queries.json \\
  --start-time "$(date -u -d '-10 min' +%FT%H:%M:00Z)" --end-time "$(date -u -d '+1 min' +%FT%H:%M:00Z)" \\
  --query 'MetricDataResults[].[Label, Values[0]]' --output text
# 2. An anomaly-detection alarm for a drop in Pune's orders: the band is learnt from history
aws cloudwatch put-anomaly-detector --namespace KiranaLoop/Orders --metric-name OrdersPlaced --stat Sum \\
  --dimensions Name=Service,Value=kl-place-order Name=City,Value=Pune
cat > drop-alarm.json <<'JSON'
[
  {"Id": "orders", "ReturnData": true, "MetricStat": {"Period": 300, "Stat": "Sum", "Metric": {
     "Namespace": "KiranaLoop/Orders", "MetricName": "OrdersPlaced",
     "Dimensions": [{"Name": "Service", "Value": "kl-place-order"}, {"Name": "City", "Value": "Pune"}]}}},
  {"Id": "band", "Label": "Expected range", "Expression": "ANOMALY_DETECTION_BAND(orders, 3)"}
]
JSON
aws cloudwatch put-metric-alarm --alarm-name kl-orders-pune-drop --metrics file://drop-alarm.json \\
  --threshold-metric-id band --comparison-operator LessThanLowerThreshold \\
  --evaluation-periods 3 --datapoints-to-alarm 3 --treat-missing-data breaching
aws cloudwatch describe-alarms --alarm-names kl-orders-pune-drop \\
  --query 'MetricAlarms[0].[AlarmName, StateValue, ComparisonOperator, ThresholdMetricId]' --output text
# 3. The kl-orders dashboard, as JSON you keep in Git
cat > kl-orders.json <<'JSON'
{"widgets": [
  {"type": "metric", "x": 0, "y": 0, "width": 12, "height": 6, "properties": {
     "title": "Orders per minute, all cities", "region": "ap-south-1", "view": "timeSeries", "period": 60,
     "metrics": [[{"id": "orders", "label": "orders", "expression":
       "SUM(SEARCH('{KiranaLoop/Orders,City,Service} MetricName=\\"OrdersPlaced\\"', 'Sum', 60))"}]]}},
  {"type": "metric", "x": 12, "y": 0, "width": 12, "height": 6, "properties": {
     "title": "Order confirmation latency", "region": "ap-south-1", "view": "timeSeries", "period": 60,
     "metrics": [["KiranaLoop/Orders", "OrderConfirmLatency", "Service", "kl-order-saga", {"stat": "p99", "label": "p99"}],
                 ["...", {"stat": "p50", "label": "p50"}]]}}
]}
JSON
aws cloudwatch put-dashboard --dashboard-name kl-orders --dashboard-body file://kl-orders.json
aws cloudwatch list-dashboards --query 'DashboardEntries[].[DashboardName, Size]' --output text`, run: { id: 'm12-l1-emf-cli', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **One printed line created metrics.** The pretty-printed EMF document shows the \`_aws\` directive, the dimension values (\`Service\`, \`City\`), the metric values and two plain properties. Four lines produced six metrics, two names times three cities, and no \`PutMetricData\` call (the seventh in the list, \`OrderConfirmLatency\`, is left from the first example). Pune's two orders landed in one minute with a Sum of 2.
- **\`orderId\` and \`storeId\` are not metrics.** They cost nothing in CloudWatch metrics, yet Logs Insights can still find every order of \`ST-PUN-0042\` in the log line.
- **Metric math** added the cities with \`SUM(SEARCH(...))\` (4 orders) and divided value by orders: an average order of ₹1,407.50. A city added next month appears in the same expression without a change.
- **The anomaly-detection alarm** starts in \`INSUFFICIENT_DATA\`: the model needs history before its band means anything. \`--treat-missing-data breaching\` makes silence from Pune count as a drop, because Pune never has a minute with no orders at noon.
- **The dashboard body was validated** (\`DashboardValidationMessages\` is empty); a widget with a malformed \`metrics\` array is rejected with a message per problem. The \`"..."\` row repeats the previous metric with another statistic.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `\`kl-order-confirm-p99\` uses a 60-second period, 5 evaluation periods, 3 datapoints to alarm, a 2,000 ms threshold and \`--treat-missing-data notBreaching\`. Its last five p99 values, oldest first, were **3,100 · 3,300 · (no data) · 2,900 · 450**. It was \`OK\` before. What is its state now?`, options: [
      { text: '`ALARM`: three of the last five points breach, and the missing one does not have to.', correct: true, why: 'M of N counts breaching points anywhere in the window; they need not be consecutive. Three real points are above 2,000 ms, so the alarm needs no help from the missing point.' },
      { text: '`OK`, because the newest point (450 ms) is fine.', correct: false, why: 'The alarm looks at the whole window of five, not only the newest point. It returns to OK only when fewer than three of the last five breach.' },
      { text: '`INSUFFICIENT_DATA`, because one period had no data.', correct: false, why: 'INSUFFICIENT_DATA needs every point in the range to be missing (with the missing setting). One gap filled as not breaching changes nothing here.' },
      { text: '`OK`, because notBreaching fills the gap as good and breaks the run of bad minutes.', correct: false, why: 'There is no "run" to break: datapoints to alarm need not be consecutive.' }
    ] },
    { type: 'fill', prompt: `Each unique combination of namespace, metric name and ___ values is one billed metric. Data points with a one-minute period stay available at that detail for ___ days. An anomaly-detection alarm is billed as ___ alarm metrics.`, answers: [['dimension', 'dimensions'], ['15', 'fifteen'], ['3', 'three']], explain: `Dimensions are part of a metric's identity, so every new value is a new metric. One-minute data is kept for 15 days, then rolled up to five minutes (kept 63 days) and one hour (455 days). An anomaly-detection alarm counts the metric plus the upper and lower band.` },
    { type: 'predict', prompt: `A teammate changes the EMF dimension set of \`kl-place-order\` from \`[Service, City]\` to \`[Service, storeId]\` "so we can see each store". About 20,000 stores order every month, and the line carries two metrics, \`OrdersPlaced\` and \`OrderValueInr\`. How many custom metrics does this create?`, options: [
      { text: 'About 40,000: two metric names times 20,000 store values.', correct: true, why: 'Every store ID is a new dimension value, so each metric name gets a new metric per store: about {{cost:cloudwatch.metric.month * 10000 + cloudwatch.metric.month.next240k * 30000}} a month, against {{cost:cloudwatch.metric.month * 6}} for two metrics in three cities. Keep storeId as a property and ask per-store questions in Logs Insights.' },
      { text: 'Two: the metric names stay the same.', correct: false, why: 'A metric is name plus dimensions. Changing the dimension values creates new metrics.' },
      { text: 'About 20,000: one per store.', correct: false, why: 'Each of the two metric names gets its own series per store.' },
      { text: 'None: EMF metrics are free because they come from logs.', correct: false, why: 'Metrics extracted from EMF lines are custom metrics and are billed like any other; the log ingestion is charged on top.' }
    ] }
  ],
  mistakes: [
    { mistake: `Alarming on the average latency of the order API, or on the maximum.`, fix: `Alarm on p99 (or p95) with M of N evaluation, as in the first example: the average hides the slow tail, and the maximum fires on one freak request. Keep the average on dashboards for trends only.` },
    { mistake: `Using \`orderId\`, \`storeId\`, \`requestId\` or a user ID as a dimension in EMF, \`PutMetricData\` or a metric filter.`, fix: `Dimensions should have a handful of values (Service, City, Operation). Put high-cardinality fields in the same JSON line as plain properties and query them with Logs Insights. A metric filter that produces 1,000 different dimension values in a short time is disabled by CloudWatch Logs for this reason.` },
    { mistake: `Leaving \`treat missing data\` at its default everywhere: an error-count alarm sits in \`INSUFFICIENT_DATA\` for days because errors are rare, and an orders alarm stays \`OK\` during a total outage because no data arrives.`, fix: `Decide per metric. Sparse "bad event" counts such as \`5xx\` get \`notBreaching\`; metrics that should never go quiet, such as \`OrdersPlaced\` during trading hours, get \`breaching\`.` },
    { mistake: `Calling \`PutMetricData\` synchronously in the handler for every order.`, fix: `Print EMF lines (or use Powertools metrics, which batches them): no extra call on the request path, no API charges per order, no throttling, and the values stay in the logs for investigations.` },
    { mistake: `Giving every alarm its own SNS action, never confirming the email subscription, and never testing the path end to end.`, fix: `Put actions on a composite alarm, add OK actions so people know when it is over, confirm subscriptions, and test the whole chain with \`aws cloudwatch set-alarm-state\` before you rely on it.` }
  ],
  production: `### What KiranaLoop alarms on
Page a person for symptoms that customers feel: the 5xx rate of \`kl-orders-api\` (metric math, \`5xx / Count\`), p99 latency of \`POST /orders\`, p99 \`OrderConfirmLatency\` against the target agreed with the business ({{lesson:m12-l3}} turns it into an SLO; the free \`AWS/States\` metric \`ExecutionTime\` of \`kl-order-saga\` sees the same delays), \`ExecutionsFailed\` of the saga, any message in a dead-letter queue (\`ApproximateNumberOfMessagesVisible > 0\`) and an anomaly-detection alarm on \`OrdersPlaced\`. Causes such as Lambda throttles, DynamoDB throttles or high CPU go to dashboards and tickets: they explain an incident but rarely deserve a 2 a.m. call on their own.

### Make alarms code
Define alarms, the composite and the dashboard in the CDK app from Module 11 (\`metric.createAlarm(...)\` and \`alarm.addAlarmAction(new SnsAction(topic))\`), so every environment gets the same set and a code review sees threshold changes. Tag the topic and alarms like every other resource.

### Cost
For KiranaLoop the bill is small if cardinality stays low: ten standard alarms cost {{cost:cloudwatch.alarm.month * 10}} a month, one composite {{price:cloudwatch.alarm.composite.month}}, one anomaly-detection alarm {{cost:cloudwatch.alarm.month * 3}}, and two EMF metrics for three cities {{cost:cloudwatch.metric.month * 6}}. High-resolution alarms cost three times a standard one; use them only where 10-second reaction matters, such as scaling. On the Free plan the first 10 custom metrics, 10 alarms and 3 dashboards each month cost nothing.

### Security
Limit who can call \`DisableAlarmActions\`, \`DeleteAlarms\` and \`SetAlarmState\` in production: an attacker or a tired engineer can silence monitoring with one call.`,
  deeper: `### How CloudWatch really evaluates an alarm
At each evaluation CloudWatch fetches more points than N (the evaluation range). If enough real points exist, missing ones are ignored; the missing-data setting is used only to fill the gap when there are fewer than N real points. A guard against premature alarms means a lone breaching point after a long gap does not fire at once. Windows slide by one minute and are not aligned to the clock unless you choose a wall-clock evaluation window. Alarms with a total window longer than a day are evaluated once an hour.

### Late and back-dated data
Alarms compare against the current time. Custom metrics sent late, or with old timestamps, can leave an alarm in \`INSUFFICIENT_DATA\` or delay it, which is why EMF timestamps should be the time of the event and buffering should be short. EC2 basic monitoring reports every five minutes, so alarms on it need a period of at least 300 seconds.

### Percentiles with little traffic
At 3 a.m. a p99 over a minute may rest on a handful of requests. \`--evaluate-low-sample-count-percentile ignore\` keeps the state unchanged when there are too few samples to be meaningful; the alternative is a longer period at night or a minimum \`SampleCount\` condition with metric math.

### OpenTelemetry metrics
CloudWatch now also ingests OpenTelemetry metrics with labels instead of dimensions (up to 150) and queries them with PromQL, including PromQL alarms. This course uses classic metrics, which every AWS service still publishes; the OpenTelemetry side of CloudWatch appears in {{lesson:m12-l3}}.`,
  interview: {
    answer: `I alarm on symptoms customers feel, not on every cause. For KiranaLoop's order API that means the 5xx rate as metric math over the API Gateway metrics, p99 latency of POST /orders and p99 order-confirmation time against the target, failed saga executions, any message in a dead-letter queue, and an anomaly-detection alarm on orders placed, so a silent drop is caught. I use M-of-N evaluation so one bad minute does not page, choose missing-data handling per metric, and feed the alarms into a composite alarm that holds the SNS action, so one incident is one page. Causes such as throttles or CPU go to dashboards and tickets.`,
    followups: [
      { q: 'Why p99 and not the average?', a: 'Latency is skewed: most requests are fast and a few are very slow. The average barely moves when one order in a hundred takes three seconds, but those are the customers who complain. p99 shows the tail directly, and M of N stops a single slow minute from paging.' },
      { q: 'How do you keep alerts from being ignored?', a: 'Few pages, each actionable: symptom alarms only, a composite alarm so one incident is one notification, mute rules during planned maintenance, OK notifications so people know it is over, and a review of every alarm that fired without anyone needing to act. Everything else becomes a ticket or a dashboard.' }
    ]
  },
  recall: {
    line: 'Metric = namespace + name + dimensions (each value combination billed). 1-minute data kept 15 days, then 5-minute (63 days) and hourly (455 days). Alarm on p99 with M of N; choose missing data per metric; actions on state changes; composite alarms for one page per incident; anomaly detection = 3 alarm metrics; EMF instead of PutMetricData.',
    cards: [
      { front: 'What makes two CloudWatch data points belong to different metrics?', back: 'A different namespace, metric name or any dimension value. Each unique combination is a separate metric, billed on its own, and custom metrics are not aggregated across dimensions.' },
      { front: 'Period, evaluation periods and datapoints to alarm: what does "3 out of 5" mean?', back: 'Each period (say 60 s) gives one data point; the alarm looks at the last 5 and goes to ALARM when 3 of them breach, consecutive or not.' },
      { front: 'Which treat-missing-data setting for a 5xx count, and which for OrdersPlaced?', back: '5xx: notBreaching (no data means no errors). OrdersPlaced during trading hours: breaching (silence means the order path is down). The default is missing.' },
      { front: 'Why use Embedded Metric Format in a Lambda function?', back: 'The function prints a JSON line; CloudWatch Logs extracts the metrics asynchronously. No PutMetricData call on the request path, no per-call charge or throttling, and the line stays searchable. Limits: 100 metrics and 30 dimension keys per set per line.' }
    ]
  },
  quick: [
    { id: 'm12-l1-q1', type: 'single', stem: 'Store owners complain that some orders take several seconds to confirm, but the CloudWatch graph of average confirmation time looks flat at about 230 ms. Which change makes the problem visible and alarmable?', options: [
      { text: 'Graph and alarm on p99 of the same metric, with an M-of-N alarm', correct: true, why: 'p99 shows the slow tail that the average hides; M of N stops a single slow minute from paging.' },
      { text: 'Switch the metric to high resolution', correct: false, why: 'One-second resolution shows the average more often; it is still the average.' },
      { text: 'Alarm on the Maximum statistic', correct: false, why: 'Maximum fires on a single freak request and is too noisy to page on.' },
      { text: 'Add storeId as a dimension', correct: false, why: 'It multiplies the number of metrics and the bill without changing the statistic.' }
    ] },
    { id: 'm12-l1-q2', type: 'multi', stem: 'Which statements about CloudWatch alarms are true? (Choose two.)', options: [
      { text: 'Alarm actions run when the state changes, not repeatedly while the alarm stays in ALARM (Auto Scaling actions aside).', correct: true, why: 'Actions are tied to transitions; a sustained ALARM does not send a notification every minute.' },
      { text: 'A composite alarm can combine other alarms with AND, OR and NOT and carry the actions itself.', correct: true, why: 'That is its purpose: children without actions, one notification from the composite.' },
      { text: 'Datapoints to alarm must be consecutive.', correct: false, why: 'M of N counts breaching points anywhere within the last N periods.' },
      { text: 'The default treat-missing-data setting is notBreaching.', correct: false, why: 'The default is missing; with every point missing the alarm goes to INSUFFICIENT_DATA.' }
    ] },
    { id: 'm12-l1-q3', type: 'short', stem: 'For how many days does CloudWatch keep data points that have a one-minute period at one-minute detail?', accept: ['15', '15 days', 'fifteen', 're:^15\\s*d(ays?)?$'], explain: 'One-minute data is kept for 15 days; after that it is available only as five-minute data (63 days) and hourly data (455 days). Sub-minute data is kept for 3 hours.' }
  ],
  refs: [
    { title: 'Metrics concepts (Amazon CloudWatch User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch_concepts.html' },
    { title: 'Alarm evaluation and missing data (Amazon CloudWatch User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-evaluation.html' },
    { title: 'Specification: Embedded metric format (Amazon CloudWatch User Guide)', url: 'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format_Specification.html' }
  ]
}]);
