// Lesson 12.1 · Metrics with Micrometer
export default {
  id: 'l12-1',
  num: '12.1',
  title: 'Metrics with Micrometer',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l3-5', 'l11-7'],
  simple:
    'A metric is a number that your service keeps up to date, such as how many orders it has taken or how long checkout takes, and a monitoring system reads it every few seconds and draws it over time. Micrometer is the library Spring Boot uses to keep those numbers. The two decisions that matter are which kind of number you record and which labels you attach, because the labels decide both what you can ask later and how much the monitoring costs.',
  analogy: {
    text:
      'The night manager of the Baner dark store keeps a shift board. A tally of orders packed only ever goes up: that is a counter. A magnet strip shows how many riders are free right now: a gauge. A stopwatch log sorts every packing time into bands, under 2 minutes, under 5, under 10: a histogram. At the end of the night, head office adds up the bands from all four stores to find the slowest 1% of orders across the company. It cannot do that from each store\'s own "slowest 1%" figure, because those figures do not add up.',
    limit:
      'The analogy stops at cost: a shift board has no price per line, while every distinct combination of labels on a metric becomes a separate time series that Prometheus must store, index and query.',
  },
  how: `#### Meters, tags and the registry

Micrometer is a facade, like SLF4J for logs: your code records into a \`MeterRegistry\`, and a registry implementation formats the values for one monitoring system. Boot 4.2 auto-configures a \`PrometheusMeterRegistry\` when \`micrometer-registry-prometheus\` is on the class path and serves it at \`/actuator/prometheus\` once you expose that endpoint (lesson 3.5). A *meter* is identified by its name plus its *tags*, the key-value labels such as \`store="PNQ-BANER"\`. Each distinct combination of tag values is one *time series*. \`management.metrics.tags.application=order-service\` adds a common tag to every meter, which is how one dashboard tells services apart.

| Meter | Records | Prometheus output (recorded) | Use for |
|---|---|---|---|
| \`Counter\` | a count that only increases | \`rasoi_orders_placed_total\` | orders, errors, retries |
| \`Gauge\` | a value read at scrape time | \`rasoi_riders_free\` | queue depth, pool size, riders free |
| \`Timer\` | count, total time and maximum of events | \`rasoi_checkout_seconds_count\`, \`_sum\`, \`_max\` | latency of a request or a call |
| \`DistributionSummary\` | the same for values that are not time | \`rasoi_basket_value_rupees_*\` | basket value, payload size |
| \`LongTaskTimer\` | tasks still running and how long they have run | active count and duration | batch jobs, long uploads |

Micrometer names use dots, and the registry converts them: the timer \`rasoi.checkout\` becomes \`rasoi_checkout_seconds_*\` because a timer's base unit is seconds, and a counter gains \`_total\`. A gauge stores no value: it holds a *weak* reference to an object plus a function, and calls the function at every scrape. The recorded \`OrderMetrics\` keeps its \`AtomicInteger\`s in a map for that reason; a gauge on an object that nothing else references reports \`NaN\` after the next garbage collection. Boot also registers JVM, process and HikariCP meters, and \`http.server.requests\`, which comes from the Observation API, the same instrumentation that produces the spans of lesson 11.7.

#### Histograms or client-side percentiles

A timer always gives count, sum and maximum, so a dashboard can draw rate and average. Averages hide the slow tail, so you also want percentiles, and Micrometer offers two ways to get them.

\`publishPercentiles(0.5, 0.95, 0.99)\` computes the percentiles inside the JVM over a decaying window (two minutes, rotated through three buffers, by default) and exports them as a Prometheus \`summary\` with a \`quantile\` label. They are cheap, but they describe one JVM, and percentiles cannot be combined. In the recorded fleet run, a healthy pod had a p99 of 0.060 s and a pod on a noisy node 0.889 s; the average of the two was 0.474 s, while the true p99 of all 10,000 requests was 0.854 s.

\`publishPercentileHistogram()\` exports cumulative buckets instead: \`rasoi_checkout_seconds_bucket{le="0.1"} 7\` means 7 checkouts took at most 100 ms. Buckets from many pods can be added together, and Prometheus estimates a percentile from the sum with \`histogram_quantile\`, which gave 0.852 s in the same run. The price is series: a Micrometer 1.18.1 timer histogram spans 1 ms to 30 s by default, which is 69 bucket series per tag combination, \`+Inf\` included (measured). Clamping the range with \`minimumExpectedValue(5 ms)\` and \`maximumExpectedValue(2 s)\` and adding two SLO edges gave 43 per store in the recorded run. \`serviceLevelObjectives(100 ms, 300 ms)\` adds exact bucket edges at your thresholds, so "how many checkouts finished within 300 ms" is a count, not an estimate: 12 of 15 for Baner in the run. Boot's own meters take the same settings from properties, for example \`management.metrics.distribution.percentiles-histogram.http.server.requests=true\` and \`management.metrics.distribution.slo.http.server.requests=100ms,300ms\`.

{{diagram:l12-1-pipeline}}

#### Tags and cardinality

Every tag multiplies series. \`store\` (4 values) times \`payment\` (2 values) gives at most 8 series for the orders counter; the recorded scrape shows the 6 that were used. A tag whose values are unbounded, such as an order ID, a customer ID, a full URL or an exception message, creates a new series for every new value. The planted \`rasoi.tracking.polls\` counter, tagged with the order ID, would have made 500 series for 500 orders; the recorded \`MeterFilter.maximumAllowableTags(..., 100, MeterFilter.deny())\` stopped it at 100. That filter is a safety net that silently drops data, not a fix. The fix is a bounded tag (store, outcome, status class), and Boot's \`http.server.requests\` shows the pattern: it tags by the URI *template* \`/orders/{orderId}/track\`, so the same 500 polls added one series, and the whole scrape held 355 bucket lines (5 endpoint series times 71 buckets). Per-order detail belongs in logs and traces, which are built for high cardinality.

#### RED, pull and push

Three questions per endpoint find most incidents: the **R**ate of requests, the **E**rrors among them and their **D**uration. All three come from one meter:

\`\`\`text
rate:     sum by (uri) (rate(http_server_requests_seconds_count{application="order-service"}[5m]))
errors:   sum by (uri) (rate(http_server_requests_seconds_count{application="order-service",outcome="SERVER_ERROR"}[5m]))
duration: histogram_quantile(0.99, sum by (le, uri) (rate(http_server_requests_seconds_bucket{application="order-service"}[5m])))
\`\`\`

Prometheus *pulls*: it scrapes every pod at a fixed interval, typically 15 to 60 seconds. OTLP *pushes*: with \`spring-boot-starter-opentelemetry\`, an \`OtlpMeterRegistry\` sends the meters as protobuf over HTTP every \`management.otlp.metrics.export.step\` (1 minute by default, 2 s in the recorded run), usually to an OpenTelemetry Collector that forwards them to Prometheus or a vendor. Boot 4.2 adds \`management.opentelemetry.otlp.endpoint\`, one base URL for traces, logs and metrics that appends \`/v1/metrics\` or \`/v1/traces\` itself; signal-specific properties such as \`management.otlp.metrics.export.url\` still win. \`management.observations.conventions=open-telemetry\` switches meter and span names from Micrometer's conventions to OpenTelemetry's stable semantic conventions. Service-level objectives and burn-rate alerts built on these meters belong to the SRE course.`,
  diagrams: [
    {
      id: 'l12-1-pipeline',
      type: 'flow',
      title: 'Two ways order-service metrics reach a dashboard',
      desc:
        'Top row, pull: Prometheus scrapes GET /actuator/prometheus on each order-service pod, where a PrometheusMeterRegistry renders counters, gauges and histogram buckets as text, and Grafana queries Prometheus with PromQL for the RED panels. Bottom row, push: an OtlpMeterRegistry in order-service sends meters over OTLP/HTTP every step to an OpenTelemetry Collector on port 4318, which forwards metrics to Prometheus and spans to Tempo. Grafana reads both stores.',
      cols: 4,
      rows: 2,
      cellW: 160,
      nodes: [
        { id: 'pull', label: 'order-service', sub: 'Prometheus registry', kind: 'service', at: [0, 0] },
        { id: 'prom', label: 'Prometheus', sub: 'scrape: 15 s', kind: 'store', at: [2, 0] },
        { id: 'graf', label: 'Grafana', sub: 'PromQL: RED panels', kind: 'box', at: [3, 0] },
        { id: 'push', label: 'order-service', sub: 'pushes OTLP each step', kind: 'service', at: [0, 1] },
        { id: 'col', label: 'OTel Collector', sub: 'port 4318', kind: 'box', at: [1, 1] },
        { id: 'tempo', label: 'Tempo', sub: 'traces', kind: 'store', at: [3, 1] },
      ],
      edges: [
        { from: 'prom', to: 'pull', label: 'GET /actuator/prometheus', style: 'call' },
        { from: 'push', to: 'col', style: 'call' },
        { from: 'col', to: 'prom', label: 'metrics', style: 'call' },
        { from: 'col', to: 'tempo', label: 'spans', style: 'call' },
        { from: 'graf', to: 'prom', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs on Boot 4.2.1 and Micrometer 1.18.1. The first starts order-service with business meters, sends 30 orders and 2 declined UPI payments, and reads `/actuator/prometheus` the way Prometheus does. The second simulates two pods on IPL-final night and compares three ways of getting a fleet p99. The third swaps Prometheus for OTLP push, with a small Python receiver standing in for the OpenTelemetry Collector. A fourth tab shows the Prometheus rules that a RED dashboard runs on.',
    tabs: [
      { label: 'Meters scraped like Prometheus', example: 'm12/l12-1/order-metrics' },
      { label: 'Fleet p99: averages or buckets', example: 'm12/l12-1/fleet-p99' },
      { label: 'Push over OTLP', example: 'm12/l12-1/otlp-push' },
      {
        label: 'RED rules for Prometheus',
        illustrative: true,
        code: {
          lang: 'yaml',
          code: `# prometheus/rules/order-service.yml
groups:
  - name: order-service-red
    rules:
      - record: service:http_requests:rate5m
        expr: sum by (application, uri) (rate(http_server_requests_seconds_count[5m]))
      - record: service:http_errors:ratio5m
        expr: |
          sum by (application, uri) (rate(http_server_requests_seconds_count{outcome="SERVER_ERROR"}[5m]))
            / sum by (application, uri) (rate(http_server_requests_seconds_count[5m]))
      - record: service:http_latency:p99_5m
        expr: histogram_quantile(0.99, sum by (application, uri, le) (rate(http_server_requests_seconds_bucket[5m])))
      - alert: CheckoutP99Slow
        expr: service:http_latency:p99_5m{application="order-service", uri="/checkout"} > 0.3
        for: 10m
        labels:
          severity: page
        annotations:
          summary: "order-service /checkout p99 above 300 ms for 10 minutes"`,
        },
        why: 'Needs a running Prometheus server, which the build sandbox does not have. The lab "Images, observability and load" loads these rules into Prometheus in Compose.',
      },
    ],
    after:
      'In the first run, read the types before the values: `rasoi_checkout_seconds` is a `histogram`, `rasoi_paysetu_call_seconds` a `summary`, and each `_max` a separate gauge. The riders gauge reads 5 for Baner because 15 of the 30 orders came from there and each took one of its 20 riders. The two declined payments appear only in `http_server_requests_seconds_count` with `status="502"`: the business timer `rasoi.checkout` never saw them, which the first task below asks you to fix. The 500 tracking polls produced exactly 100 `rasoi_tracking_polls_total` series (the filter\'s limit) but no new `http.server.requests` series, because Boot tags by URI template. In the fleet run, compare the last three lines: averaging two client-side p99s was wrong by almost 400 ms, while summed buckets came within 2 ms of the truth. The OTLP run shows a push every 2.0 s as protobuf, carrying the same meter names in dot notation, plus one trace request with the server spans.',
  },
  tryIt: [
    {
      id: 'l12-1-t1',
      type: 'fixbug',
      prompt:
        'The checkout dashboard, built on the business timer, showed zero failures on IPL-final night while customers saw PaySetu errors. Click the line that makes the timer blind to failures.',
      code: `@PostMapping("/checkout")
String checkout(@RequestBody Basket basket) {
    Timer.Sample sample = Timer.start(registry);
    PaymentResult result = paySetu.collect(basket);      // throws PaymentDeclinedException
    orders.save(basket, result);
    sample.stop(registry.timer("rasoi.checkout", "store", basket.store()));
    return "placed";
}`,
      bugLines: [6],
      fix: 'Stop the sample in a `finally` block and record the outcome as a bounded tag: set `String outcome = "error";` before the `try`, `outcome = "placed";` after `orders.save`, and in `finally` call `sample.stop(Timer.builder("rasoi.checkout").tag("store", basket.store()).tag("outcome", outcome).register(registry))`.',
      why: 'An exception from `collect` skips line 6, so failed checkouts are never timed or counted. The recorded run shows the same blind spot: the two declined UPI payments appear only in `http.server.requests` with status 502, never in `rasoi_checkout_seconds_count`.',
    },
    {
      id: 'l12-1-t2',
      type: 'design',
      prompt:
        'Operations wants the p99 of checkout latency per city (Pune, Bengaluru, Hyderabad) across six order-service pods, and support wants to look up how long one particular order took. What do you instrument?',
      options: [
        { text: 'A `rasoi.checkout` timer with `publishPercentileHistogram()`, tagged `city` (3 values) and `outcome`; Prometheus sums buckets per city; per-order duration comes from the trace and the log line of that order', correct: true, why: 'Right. Buckets aggregate across pods, the tags are bounded (3 × a few outcomes), and the one-order question goes to the signals built for high cardinality: traces and logs carry the order ID.' },
        { text: 'A timer with `publishPercentiles(0.99)` tagged `orderId`, so both questions are answered by one metric', correct: false, why: 'Client-side p99s cannot be combined across pods, and an `orderId` tag creates a series per order: millions a week, which is how metrics bills explode.' },
        { text: 'A histogram tagged `city` and `customer`, so support can filter by customer', correct: false, why: 'Customers are unbounded; every new customer multiplies 69 bucket series. Bounded tags only.' },
        { text: 'Only count and sum per city, and plot the average', correct: false, why: 'An average hides exactly the slow tail operations asked about; one slow pod barely moves it.' },
      ],
    },
    {
      id: 'l12-1-t3',
      type: 'self',
      prompt:
        'Write the PromQL for a RED panel of order-service\'s `POST /checkout` (rate, error ratio, p99) and one alert that pages when customers are really hurting. Then compare with the model.',
      checklist: [
        'Rate uses `rate(..._count[5m])` and sums over pods, not `increase` of a single pod.',
        'The error ratio divides server errors by all requests of the same `uri`, using the `outcome` or `status` tag.',
        'The p99 is `histogram_quantile` over `sum by (le) (rate(..._bucket[5m]))`, never an average of quantiles.',
        'The alert has a `for:` duration, so one slow scrape does not page anyone.',
        'Labels stay bounded: no order or customer IDs anywhere.',
      ],
      model: `\`\`\`text
rate:   sum(rate(http_server_requests_seconds_count{application="order-service", uri="/checkout"}[5m]))
errors: sum(rate(http_server_requests_seconds_count{application="order-service", uri="/checkout", outcome="SERVER_ERROR"}[5m]))
          / sum(rate(http_server_requests_seconds_count{application="order-service", uri="/checkout"}[5m]))
p99:    histogram_quantile(0.99, sum by (le) (rate(http_server_requests_seconds_bucket{application="order-service", uri="/checkout"}[5m])))

alert:  errors > 0.02 or p99 > 0.3, for: 10m, severity: page
\`\`\`

The alert fires on symptoms customers feel (failed or slow checkouts), not on causes such as CPU. Ten minutes of \`for:\` filters out a single noisy scrape. A burn-rate alert against an error budget is the next step, covered in the SRE course.`,
    },
  ],
  mistakes: [
    {
      mistake: 'Tagging meters with unbounded values: order IDs, customer IDs, full URLs, exception messages.',
      fix: 'Use bounded tags (store, city, outcome, status class) and put IDs in logs and traces. Add `MeterFilter.maximumAllowableTags` as a safety net, and watch the series count per metric in Prometheus.',
    },
    {
      mistake: 'Averaging client-side percentiles across pods, or summing them.',
      fix: 'Publish a percentile histogram and compute `histogram_quantile(0.99, sum by (le) (rate(x_bucket[5m])))`. The recorded average was 0.474 s against a true 0.854 s.',
    },
    {
      mistake: 'Stopping a `Timer.Sample` only on the success path, so failures are never timed.',
      fix: 'Stop it in `finally` with an `outcome` tag, or use the Observation API, which records errors for you.',
    },
    {
      mistake: 'Registering a gauge on a temporary object and seeing `NaN` a minute later.',
      fix: 'Gauges hold weak references. Keep the observed object in a field or map, as `OrderMetrics` does, or use `Gauge.builder(...).strongReference(true)`.',
    },
    {
      mistake: 'Switching on full percentile histograms for every timer and every tag, to be safe.',
      fix: 'Histograms cost 69 series per tag combination by default. Enable them for the meters you alert on, clamp `minimumExpectedValue` and `maximumExpectedValue`, and add SLO edges at your thresholds.',
    },
    {
      mistake: 'Exposing `/actuator/prometheus` on the public port next to the API.',
      fix: 'Serve Actuator on the management port (`management.server.port`) behind a NetworkPolicy, as in lesson 3.5. Meter names and tags reveal business volumes.',
    },
  ],
  production:
    'On IPL-final night the order-service latency panel looked calm because it averaged per-pod p99s; pods on one noisy node were far slower, and Kothrud customers waited. The recorded fleet run reproduces the shape: 0.474 s on the panel against a true 0.854 s. Since then every latency panel and alert at Rasoi Rush is built from summed histogram buckets, and recording rules pre-compute `histogram_quantile` per service and URI so dashboards stay fast during an incident, when everyone opens them at once. Series are budgeted like any other resource: Prometheus memory and query time grow with active series, so new tags get a review, and the tracking-poll counter with an order ID was caught before it added a series per order. Scrape every 15 s; a 1-minute interval blurs the 20-minute innings-break spike into a few points. Keep Actuator on the management port. With OTLP, the Collector sits in the data path, so give it memory limits and a queue, and alert on dropped data points. Exemplars (`management.tracing.exemplars.include`) attach a trace ID to a histogram bucket, so a spike on the p99 panel links straight to one slow trace from lesson 11.7.',
  deeper:
    '`histogram_quantile` assumes that observations are spread evenly inside the bucket where the percentile falls and interpolates linearly, so its error can be as large as that bucket\'s width; SLO edges at your thresholds make the answers that matter exact. OTLP adds two choices that Prometheus scraping does not have. *Temporality*: Prometheus counters are cumulative, while OTLP can send cumulative or delta values (`management.otlp.metrics.export.aggregation-temporality`), and some backends accept only one. *Histogram flavour*: `management.otlp.metrics.export.histogram-flavor` can switch to base-2 exponential histograms, whose buckets follow the data and keep the relative error bounded at a lower series cost; Prometheus native histograms are the same idea on the scraping side. Client-side percentiles come from an HdrHistogram per meter, kept in a ring of buffers that rotates every expiry divided by buffer length, which is why a p99 decays gradually after a spike instead of dropping at once; `_max` decays the same way. Finally, Boot 4.2 no longer creates a `LongTaskTimer` for every active observation; set `management.metrics.observations.include-active-long-task-timer=true` if dashboards relied on it.',
  interview: {
    answer:
      'I start with RED for every endpoint: rate, errors and duration, which Boot gives me from `http.server.requests`, plus a few business meters such as orders placed per store. For latency I publish percentile histograms, not client-side percentiles, because buckets can be summed across pods and Prometheus computes the fleet p99 with `histogram_quantile`. Averaging per-pod p99s is mathematically wrong and hides the slow pod; in one run the average was 0.47 seconds while the real p99 was 0.85. I add SLO buckets at the thresholds I alert on. I treat tags as a cost: every value is a time series, so tags stay bounded, like store or outcome, never order IDs. Per-request detail goes into traces and logs.',
    followUps: [
      {
        q: 'Why not compute the p99 in the application?',
        a: 'Because a per-JVM percentile cannot be combined with others: the fleet p99 is not any function of the pods\' p99s. Client-side percentiles are fine for a single instance or for a backend that cannot aggregate histograms.',
      },
      {
        q: 'Your Prometheus memory doubled overnight. What do you check?',
        a: 'The series count per metric name and per label, then the latest deploys for an unbounded tag such as an ID, a raw URL or an exception message. I fix the tag in code and add a `MeterFilter` limit as a safety net.',
      },
    ],
  },
  recall: {
    line: 'Counter, gauge, timer, summary; histograms aggregate across pods, client-side percentiles do not; every tag value is a series; RED from http.server.requests; Prometheus pulls, OTLP pushes.',
    cards: [
      { front: 'Why can you not average per-pod p99 values?', back: 'Percentiles do not combine. In the recorded run pods at 0.060 s and 0.889 s averaged 0.474 s, while the true p99 was 0.854 s. Sum histogram buckets and use `histogram_quantile`.' },
      { front: 'What does a Micrometer gauge hold, and why can it report NaN?', back: 'A weak reference to an object plus a function that reads it at scrape time. If nothing else references the object, it is garbage collected and the gauge reports NaN.' },
      { front: 'How many bucket series does a default Micrometer 1.18 timer histogram publish?', back: '69 per tag combination, from 1 ms to 30 s plus `+Inf` (measured). Clamp the range with `minimumExpectedValue` and `maximumExpectedValue`; add exact edges with `serviceLevelObjectives`.' },
      { front: 'Which Boot 4.2 property sets one OTLP endpoint for traces, logs and metrics?', back: '`management.opentelemetry.otlp.endpoint`. Boot appends `/v1/traces`, `/v1/logs` or `/v1/metrics` for HTTP, and signal-specific properties take precedence.' },
    ],
  },
  quick: [
    {
      id: 'l12-1-q1',
      type: 'single',
      prompt: 'Which meter fits "riders free right now at HSR Layout"?',
      options: [
        { text: 'A gauge', correct: true, why: 'The value goes up and down and only the current reading matters; the registry reads it at each scrape.' },
        { text: 'A counter', correct: false, why: 'Counters only increase. Riders returning from deliveries would need a decrement.' },
        { text: 'A timer', correct: false, why: 'Timers measure durations of events, not a level.' },
        { text: 'A distribution summary', correct: false, why: 'It records the distribution of event values, such as basket sizes, not a current level.' },
      ],
    },
    {
      id: 'l12-1-q2',
      type: 'multi',
      prompt: 'Which tags are safe on a checkout timer that six pods publish as a histogram? Select all that apply.',
      options: [
        { text: '`store` (four dark stores)', correct: true, why: 'Four values: bounded and useful for per-store panels.' },
        { text: '`outcome` (placed, declined, error)', correct: true, why: 'A handful of values that separate fast failures from slow successes.' },
        { text: '`payment` (UPI, card)', correct: true, why: 'Bounded, and the recorded counter used it.' },
        { text: '`orderId`', correct: false, why: 'One series per order, each with 69 buckets: cardinality explosion.' },
        { text: '`customerPhone`', correct: false, why: 'Unbounded and personal data; it belongs nowhere in metrics.' },
      ],
    },
    {
      id: 'l12-1-q3',
      type: 'short',
      prompt: 'Which PromQL function estimates a percentile from summed histogram buckets? Give its name.',
      accept: ['histogram_quantile', '/^histogram_quantile(\\s*\\(.*\\))?$/i'],
      answer: '`histogram_quantile`, for example `histogram_quantile(0.99, sum by (le) (rate(rasoi_checkout_seconds_bucket[5m])))`.',
      why: 'It finds the bucket that contains the rank and interpolates inside it; the recorded fleet estimate was 0.852 s against a true 0.854 s.',
    },
  ],
  refs: [
    { title: 'Micrometer reference: histograms and percentiles', url: 'https://docs.micrometer.io/micrometer/reference/concepts/histogram-quantiles.html' },
    { title: 'Spring Boot reference: metrics', url: 'https://docs.spring.io/spring-boot/reference/actuator/metrics.html' },
    { title: 'Spring Boot reference: observability and OpenTelemetry', url: 'https://docs.spring.io/spring-boot/reference/actuator/observability.html' },
  ],
};
