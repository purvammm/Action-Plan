// Lesson 11.7 · Distributed tracing
export default {
  id: 'l11-7',
  num: '11.7',
  title: 'Distributed tracing',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l3-4', 'l10-1', 'l10-3'],
  simple:
    'A trace follows one request through every service it touches, as a tree of timed steps called spans. Each service passes a small header called `traceparent` to the next, so all of them record their spans under the same trace ID, and the same ID appears in their log lines. When an order takes four seconds, you open its trace and see which hop spent them.',
  analogy: {
    text:
      'A Speed Post consignment number works like a trace ID. The Baner post office prints it on the receipt, and every sorting hub on the way to Hyderabad scans it with a timestamp: "arrived Pune hub 19:10, left 21:40, arrived Hyderabad hub 06:05". When the parcel is late, one search for the number shows that it sat in the Pune hub for two and a half hours.',
    limit:
      'A parcel carries its number physically; a request keeps its trace ID only if every hop copies the header onward, and one client built the wrong way breaks the chain without any error.',
  },
  how: `#### Traces, spans and the traceparent header

A *trace* is a tree of *spans* that share one trace ID (16 bytes, 32 hex digits). A span is one timed operation in one service: an 8-byte span ID, the ID of its parent span, a *kind* (\`SERVER\`, \`CLIENT\`, \`PRODUCER\`, \`CONSUMER\` or \`INTERNAL\`), start and end times, a status and attributes. *Context propagation* links them. Before a call, the caller writes the current trace ID and its own span ID into the request. The callee reads them and starts a child span.

The W3C Trace Context format is \`traceparent: 00-<trace-id>-<parent-id>-<flags>\`. The first field is the version, then the trace ID, then the caller's span ID, then the flags. Flag \`01\` means *sampled*: record and export this trace. Trace Context Level 2 adds \`02\`, which says the trace ID is random; traces that order-service started itself carried \`03\`. A second header, \`tracestate\`, carries vendor data, and W3C \`baggage\` carries application key-value pairs.

#### The Observation API

Spring Framework 7, Boot 4 and Spring for Apache Kafka are instrumented with Micrometer's *Observation API*. You instrument a piece of work once, as an \`Observation\`, and the \`ObservationRegistry\` hands it to every registered handler. The meter handler records a \`Timer\`, the tracing handler records a span, and the tracing context puts the IDs into the logging MDC.

{{diagram:l11-7-observation}}

Key-values come in two kinds. *Low-cardinality* ones, such as the store, become metric tags and span attributes. *High-cardinality* ones, such as the order ID, become span attributes only, because a tag with a million values would create a million time series. The recorded \`order.place\` observation became the \`INTERNAL\` span between the server span and its calls. To use \`@Observed\` instead, set \`management.observations.annotations.enabled=true\` (the default is \`false\`) and add \`spring-boot-starter-aspectj\`.

#### Micrometer Tracing with the OpenTelemetry bridge

\`spring-boot-starter-opentelemetry\` brings Micrometer Tracing 1.8.1 with \`micrometer-tracing-bridge-otel\`, the OpenTelemetry SDK 1.68.0 with its OTLP exporter, and Micrometer's OTLP metrics registry. Micrometer Tracing is a facade, as SLF4J is for logging, and the bridge maps it onto the OpenTelemetry SDK. The SDK queues finished spans in a \`BatchSpanProcessor\`: an export every 5 s by default (\`management.opentelemetry.tracing.export.schedule-delay\`), at most 512 spans per batch and 2,048 in the queue. It sends them over OTLP/HTTP as protobuf. \`management.opentelemetry.otlp.endpoint\` sets one endpoint for traces, metrics and logs, and Boot appends \`/v1/traces\`. In the run, the stand-in collector received \`/v1/traces\` from the OpenTelemetry exporter and \`/v1/metrics\` from Micrometer's. Boot also writes \`[traceId-spanId]\` into every log line by default.

#### Propagation over HTTP and Kafka

- **Incoming HTTP.** Servers read W3C, B3 and B3 multi-header context (\`management.tracing.propagation.consume\`) and send W3C (\`.produce\`).
- **Outgoing HTTP.** Only clients built from Boot's auto-configured \`RestClient.Builder\` (or \`WebClient.Builder\`, or HTTP service groups) carry the \`ObservationRegistry\` and add \`traceparent\`. \`RestClient.create(url)\` does not, and in the broken run inventory-service started a trace of its own.
- **Kafka.** \`spring.kafka.template.observation-enabled\` and \`spring.kafka.listener.observation-enabled\` both default to \`false\`. With them on, \`KafkaTemplate\` writes \`traceparent\` as a record header and the listener continues the trace in a \`CONSUMER\` span. With them off, notification-service logged its line without any trace ID.
- **Other threads.** Context lives in the current thread. \`@Async\` work keeps it only with \`spring.task.execution.propagate-context=true\` (default \`false\`), which decorates Boot's executor with a \`ContextPropagatingTaskDecorator\`. An outbox relay that publishes later must store the \`traceparent\` in the outbox row and send it as a header.

{{diagram:l11-7-propagation}}

#### Sampling

*Head sampling* decides at the root of the trace, and every later hop follows the \`sampled\` flag. Boot samples 10 % by default (\`management.tracing.sampling.probability=0.1\`). Its OpenTelemetry sampler, \`management.opentelemetry.tracing.sampler\`, defaults to \`parent-based-trace-id-ratio\`: a new trace is sampled by the ratio, and a continued trace keeps its parent's decision. Meera's request arrived with flags \`00\`. Her spans were never exported, but her trace ID still crossed all three services and appeared in every log line, so log search still works for unsampled requests.

*Tail sampling* decides after a trace has finished, in the OpenTelemetry Collector. It keeps every trace with an error or above a latency threshold, plus a small share of the rest. It needs all spans to reach the Collector, and all spans of one trace to reach the same Collector instance. At the public edge, do not trust a client's \`sampled\` flag: the gateway should start new traces for outside callers, or anyone can force you to record everything.

#### Boot's starter or the Java agent

| | \`spring-boot-starter-opentelemetry\` | OpenTelemetry Java agent 2.34.0 |
|---|---|---|
| How it attaches | a dependency and Boot auto-configuration | \`-javaagent:\` rewrites bytecode as classes load |
| What it instruments | Spring's observations: MVC, builder-made clients, Kafka once switched on, \`@Observed\` | over a hundred libraries with no code changes: Tomcat, the JDK \`HttpClient\`, \`kafka-clients\`, JDBC |
| Span names | Micrometer conventions (\`http post /orders\`); \`management.observations.conventions=open-telemetry\` switches | OpenTelemetry semantic conventions (\`POST /orders\`, \`order-events publish\`) |
| Configuration | \`management.*\` properties; Boot maps the \`OTEL_*\` variables it supports | \`otel.*\` system properties or \`OTEL_*\` variables |
| Default sampling | 10 %, parent-based | 100 %, parent-based (\`parentbased_always_on\`) |
| Start-up | ordinary auto-configuration | transforms classes as they load; the recorded JVM warned that class-data sharing was limited |

Use the starter for Spring services you own, and the agent for services you cannot change or estates in several languages. Never use both on one JVM.`,
  diagrams: [
    {
      id: 'l11-7-observation',
      type: 'raw',
      title: 'One observation, two signals',
      desc:
        'Your code creates an Observation named order.place with a low-cardinality key-value for the store and a high-cardinality key-value for the order ID, and hands it to the ObservationRegistry. The registry calls every matching handler. The meter handler records a Timer named order.place tagged by store into the Micrometer registry, which exports to Prometheus or OTLP. The tracing handler records a span with the order ID as an attribute and puts the trace and span IDs into the logging MDC; the OpenTelemetry bridge and SDK batch the span and export it over OTLP to /v1/traces.',
      svg: `<svg viewBox="0 0 640 250" xmlns="http://www.w3.org/2000/svg">
<path class="dg-edge dg-call" d="M150,106 L183,106" fill="none" marker-end="url(#ah-l11-7-observation)"/>
<path class="dg-edge dg-call" d="M360,106 L380,106 L380,53 L398,53" fill="none" marker-end="url(#ah-l11-7-observation)"/>
<path class="dg-edge dg-call" d="M360,106 L380,106 L380,165 L398,165" fill="none" marker-end="url(#ah-l11-7-observation)"/>
<g class="dg-node dg-box"><rect class="dg-shape" x="10" y="70" width="140" height="72" rx="8"/><text class="dg-text dg-strong" x="80" y="90.0" text-anchor="middle" dominant-baseline="middle">Observation</text><text class="dg-sub" x="80" y="106.0" text-anchor="middle" dominant-baseline="middle">order.place</text><text class="dg-sub" x="80" y="122.0" text-anchor="middle" dominant-baseline="middle">store, order.id</text></g>
<g class="dg-node dg-box"><rect class="dg-shape" x="185" y="70" width="175" height="72" rx="8"/><text class="dg-text dg-strong" x="272.5" y="98.0" text-anchor="middle" dominant-baseline="middle">ObservationRegistry</text><text class="dg-sub" x="272.5" y="114.0" text-anchor="middle" dominant-baseline="middle">calls every handler</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="400" y="14" width="230" height="78" rx="14"/><text class="dg-text dg-strong" x="515" y="37.0" text-anchor="middle" dominant-baseline="middle">Meter handler</text><text class="dg-sub" x="515" y="53.0" text-anchor="middle" dominant-baseline="middle">Timer order.place{store}</text><text class="dg-sub" x="515" y="69.0" text-anchor="middle" dominant-baseline="middle">exported as metrics</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="400" y="118" width="230" height="94" rx="14"/><text class="dg-text dg-strong" x="515" y="141.0" text-anchor="middle" dominant-baseline="middle">Tracing handler</text><text class="dg-sub" x="515" y="157.0" text-anchor="middle" dominant-baseline="middle">span, attribute order.id</text><text class="dg-sub" x="515" y="173.0" text-anchor="middle" dominant-baseline="middle">IDs into the log MDC</text><text class="dg-sub" x="515" y="189.0" text-anchor="middle" dominant-baseline="middle">OTel SDK, OTLP /v1/traces</text></g>
<text class="dg-small dg-muted" x="320" y="238" text-anchor="middle">low-cardinality key-values become metric tags; high-cardinality ones stay on spans</text>
</svg>`,
    },
    {
      id: 'l11-7-propagation',
      type: 'raw',
      title: 'One trace across HTTP and Kafka',
      desc:
        'The gateway starts or continues a trace and sends traceparent to order-service. order-service records its server span, sends traceparent in the HTTP request to inventory-service, and writes traceparent as a record header when it publishes to the order-events topic. notification-service reads the header and continues the same trace in a consumer span. Every service exports its own spans over OTLP to the OpenTelemetry Collector, which can apply tail sampling and forwards them to Tempo, where they are joined by trace ID.',
      svg: `<svg viewBox="0 0 620 312" xmlns="http://www.w3.org/2000/svg">
<path class="dg-edge dg-call" d="M92,72 L184,72" fill="none" marker-end="url(#ah-l11-7-propagation)"/>
<g class="dg-elabel"><rect x="95.7" y="50" width="84.6" height="19" rx="5"/><text class="dg-small" x="138" y="60" text-anchor="middle" dominant-baseline="middle">traceparent</text></g>
<path class="dg-edge dg-call" d="M336,72 L428,72" fill="none" marker-end="url(#ah-l11-7-propagation)"/>
<g class="dg-elabel"><rect x="339.7" y="50" width="84.6" height="19" rx="5"/><text class="dg-small" x="382" y="60" text-anchor="middle" dominant-baseline="middle">traceparent</text></g>
<path class="dg-edge dg-event" d="M261,104 L261,148" fill="none" marker-end="url(#ahe-l11-7-propagation)"/>
<g class="dg-elabel"><rect x="208.8" y="116" width="38.4" height="19" rx="5"/><text class="dg-small" x="228" y="126" text-anchor="middle" dominant-baseline="middle">send</text></g>
<path class="dg-edge dg-event" d="M336,178 L428,178" fill="none" marker-end="url(#ahe-l11-7-propagation)"/>
<g class="dg-elabel"><rect x="352.9" y="156" width="58.2" height="19" rx="5"/><text class="dg-small" x="382" y="166" text-anchor="middle" dominant-baseline="middle">process</text></g>
<path class="dg-edge dg-call" d="M154,272 L202,272" fill="none" marker-end="url(#ah-l11-7-propagation)"/>
<g class="dg-elabel"><rect x="158.8" y="246" width="38.4" height="19" rx="5"/><text class="dg-small" x="178" y="256" text-anchor="middle" dominant-baseline="middle">OTLP</text></g>
<path class="dg-edge dg-call" d="M364,272 L422,272" fill="none" marker-end="url(#ah-l11-7-propagation)"/>
<g class="dg-elabel"><rect x="367.2" y="246" width="51.6" height="19" rx="5"/><text class="dg-small" x="393" y="256" text-anchor="middle" dominant-baseline="middle">export</text></g>
<g class="dg-node dg-gateway"><path class="dg-shape" d="M4,100 V68 Q4,44 28,44 H68 Q92,44 92,68 V100 Z"/><text class="dg-text dg-strong" x="48" y="67.0" text-anchor="middle" dominant-baseline="middle">gateway</text><text class="dg-sub" x="48" y="83.0" text-anchor="middle" dominant-baseline="middle">root span</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="186" y="40" width="150" height="64" rx="14"/><text class="dg-text dg-strong" x="261" y="56.0" text-anchor="middle" dominant-baseline="middle">order-service</text><text class="dg-sub" x="261" y="72.0" text-anchor="middle" dominant-baseline="middle">SERVER, CLIENT,</text><text class="dg-sub" x="261" y="88.0" text-anchor="middle" dominant-baseline="middle">PRODUCER spans</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="430" y="44" width="160" height="56" rx="14"/><text class="dg-text dg-strong" x="510" y="64.0" text-anchor="middle" dominant-baseline="middle">inventory-service</text><text class="dg-sub" x="510" y="80.0" text-anchor="middle" dominant-baseline="middle">SERVER span</text></g>
<g class="dg-node dg-topic"><rect class="dg-shape" x="186" y="150" width="150" height="56" rx="6"/><line class="dg-seg" x1="223.5" y1="150" x2="223.5" y2="158"/><line class="dg-seg" x1="261" y1="150" x2="261" y2="158"/><line class="dg-seg" x1="298.5" y1="150" x2="298.5" y2="158"/><text class="dg-text dg-strong" x="261" y="170.0" text-anchor="middle" dominant-baseline="middle">order-events</text><text class="dg-sub" x="261" y="186.0" text-anchor="middle" dominant-baseline="middle">header traceparent</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="430" y="150" width="180" height="56" rx="14"/><text class="dg-text dg-strong" x="520" y="170.0" text-anchor="middle" dominant-baseline="middle">notification-service</text><text class="dg-sub" x="520" y="186.0" text-anchor="middle" dominant-baseline="middle">CONSUMER span</text></g>
<g class="dg-node dg-note"><rect class="dg-shape" x="4" y="244" width="150" height="56" rx="4"/><text class="dg-text dg-strong" x="79" y="264.0" text-anchor="middle" dominant-baseline="middle">every service</text><text class="dg-sub" x="79" y="280.0" text-anchor="middle" dominant-baseline="middle">exports its own spans</text></g>
<g class="dg-node dg-box"><rect class="dg-shape" x="204" y="244" width="160" height="56" rx="8"/><text class="dg-text dg-strong" x="284" y="264.0" text-anchor="middle" dominant-baseline="middle">OTel Collector</text><text class="dg-sub" x="284" y="280.0" text-anchor="middle" dominant-baseline="middle">batches, tail sampling</text></g>
<g class="dg-node dg-store"><path class="dg-shape" d="M424,248 a85,8 0 0 0 170,0 v46 a85,8 0 0 1 -170,0 z"/><ellipse class="dg-shape" cx="509" cy="248" rx="85" ry="8"/><text class="dg-text dg-strong" x="509" y="268.0" text-anchor="middle" dominant-baseline="middle">Tempo</text><text class="dg-sub" x="509" y="284.0" text-anchor="middle" dominant-baseline="middle">spans joined by trace ID</text></g>
</svg>`,
    },
  ],
  example: {
    intro:
      'Three recorded runs on Boot 4.2.1 and Kafka 4.4.0. One jar plays three services, each in its own JVM on its own port: order-service calls inventory-service over HTTP and publishes to `order-events`, which notification-service consumes. A small Python server stands in for the OpenTelemetry Collector, and in the first two runs a `SpanExporter` bean prints every finished span so that the script can rebuild the trees. The first run sends three orders through correctly configured services. The second repeats Rohan\'s order with two common mistakes. The third drops Boot\'s tracing starter and starts every service with the OpenTelemetry Java agent 2.34.0 instead.',
    tabs: [
      { label: 'Three services, one trace', example: 'm11/l11-7/trace-propagation' },
      { label: 'Two ways to break a trace', example: 'm11/l11-7/broken-trace' },
      { label: 'The OpenTelemetry Java agent', example: 'm11/l11-7/java-agent' },
      {
        label: 'Collector with tail sampling',
        illustrative: true,
        code: {
          lang: 'yaml',
          title: 'otel-collector.yaml (contrib distribution)',
          code: `receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318          # services set management.opentelemetry.otlp.endpoint=http://otel-collector:4318
processors:
  tail_sampling:
    decision_wait: 10s                  # wait for late spans before deciding (default 30s)
    num_traces: 50000                   # traces held in memory while waiting
    policies:
      - name: every-error
        type: status_code
        status_code:
          status_codes: [ERROR]
      - name: slow-checkouts
        type: latency
        latency:
          threshold_ms: 1000
      - name: one-in-twenty
        type: probabilistic
        probabilistic:
          sampling_percentage: 5
  batch: {}
exporters:
  otlp_grpc/tempo:                      # OTLP over gRPC; older collector releases call this exporter otlp
    endpoint: tempo:4317
    tls:
      insecure: true
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [tail_sampling, batch]
      exporters: [otlp_grpc/tempo]
# Services send 100 % of spans (management.tracing.sampling.probability=1.0);
# with several Collectors, a load-balancing layer routes each trace ID to one instance.`,
        },
        why: 'Needs the OpenTelemetry Collector and Tempo in containers, which the build sandbox cannot start; the M12 lab Images, observability and load runs the same pipeline with Docker Compose.',
      },
    ],
    after:
      'In the first run, follow one order across the log lines. Ananya\'s request came without a header, so order-service started trace `4d57…` and every later hop carried it with flags `03`, sampled and random. Rohan\'s continued the gateway\'s trace `4bf92f…`, and each hop received a different parent ID: the span ID of the `CLIENT` or `PRODUCER` span that made the call. Meera\'s carried flags `00`: her trace ID still reached all three services and their logs, but no spans were exported. The rebuilt trees show six spans from three services, and the stand-in collector received both `/v1/traces` and `/v1/metrics`. In the second run the same order produced two trace IDs and one log line with none: inventory-service received no `traceparent` because of `RestClient.create`, and notification-service saw no record header because Kafka observations are off by default. In the third run the agent produced one connected trace with no tracing code in the application. Its spans follow OpenTelemetry\'s naming, come from library instrumentations such as `java-http-client` and `kafka-clients-0.11`, and include no `order.place` span, because nothing in that controller asks for one.',
  },
  tryIt: [
    {
      id: 'l11-7-t1',
      type: 'fixbug',
      prompt:
        'payment-service logs show a new trace ID for every request from order-service, although both services use `spring-boot-starter-opentelemetry`. Click the line that breaks the trace.',
      code: `@Component
class PaymentsClient {
    private final RestClient rest;

    PaymentsClient(@Value("\${payments.base-url}") String baseUrl) {
        this.rest = RestClient.builder().baseUrl(baseUrl).build();
    }

    PaymentResult charge(String orderId, Money amount, String idempotencyKey) {
        return rest.post().uri("/payments")
                .header("Idempotency-Key", idempotencyKey)
                .body(new PaymentRequest(orderId, amount))
                .retrieve().body(PaymentResult.class);
    }
}`,
      bugLines: [6],
      fix: 'Inject Boot\'s auto-configured builder and use it: `PaymentsClient(RestClient.Builder builder, ...)` then `this.rest = builder.baseUrl(baseUrl).build();`. Better still, declare the client as an HTTP service group (lesson 10.2), which Boot configures with observations.',
      why: '`RestClient.builder()` creates a fresh builder without the `ObservationRegistry`, so no client observation runs and no `traceparent` is sent; payment-service then starts a new trace for each request, as inventory-service did in the broken run.',
    },
    {
      id: 'l11-7-t2',
      type: 'design',
      prompt:
        'During the IPL final Rasoi Rush expects about 3,000 orders a minute. Product wants every failed or slow checkout traced, and the trace store has a fixed budget. Which sampling set-up do you choose?',
      options: [
        { text: 'Keep Boot\'s default: 10 % head sampling in every service', correct: false, why: 'Cheap and consistent, but nine out of ten failed checkouts have no trace, which is exactly the trace product asked for.' },
        { text: 'Sample 100 % with head sampling and store everything', correct: false, why: 'Complete, but the trace store grows tenfold on the busiest night and the budget is gone; most of those traces are fast successes nobody opens.' },
        { text: 'Services send every span to a Collector tier that tail-samples: all errors, all traces over 1 s, and 5 % of the rest, with trace-ID routing so each trace reaches one Collector', correct: true, why: 'The decision is made with the whole trace in view, so every failure and slow checkout is kept and storage stays near 5 %; the cost moves to Collector memory and network, which is sized for the peak.' },
        { text: 'Let each service sample 10 % on its own, ignoring the parent\'s decision', correct: false, why: 'Independent decisions produce traces with missing hops: the order span is kept while the payment span is dropped.' },
      ],
    },
    {
      id: 'l11-7-t3',
      type: 'self',
      prompt:
        'Make one connected trace per order across the gateway, order-service, inventory-service (HTTP), payment-service (HTTP and PaySetu\'s webhook) and notification-service (Kafka through the outbox). List the dependencies, properties and code changes, and say how you would prove it works. Then compare with the model.',
      checklist: [
        'Every Spring service has `spring-boot-starter-opentelemetry` and one OTLP endpoint.',
        'All HTTP clients come from Boot\'s builders or HTTP service groups.',
        'Kafka template and listener observations are switched on.',
        'The outbox stores the `traceparent` of the transaction that wrote the row, and the relay sends it as a header.',
        'Asynchronous work keeps the context (`spring.task.execution.propagate-context=true`).',
        'The public edge starts new traces for outside callers; PaySetu\'s webhook becomes a new trace linked by order ID.',
        'Proof: a test or script asserts one trace ID per order in all log lines and the span tree in the trace store.',
      ],
      model: `Each service gets \`spring-boot-starter-opentelemetry\` and the same settings:

\`\`\`properties
management.opentelemetry.otlp.endpoint=http://otel-collector:4318
management.tracing.sampling.probability=1.0     # the Collector tail-samples
spring.kafka.template.observation-enabled=true
spring.kafka.listener.observation-enabled=true
spring.task.execution.propagate-context=true    # @Async keeps the trace
\`\`\`

All HTTP calls go through HTTP service groups or clients built from the injected \`RestClient.Builder\`; a code-review rule (or an ArchUnit test) bans \`RestClient.create\` and \`RestClient.builder()\`. The outbox table gets a \`traceparent\` column: when order-service writes the row, it stores the current span's context; the relay sets it as the record header, so notification-service's \`CONSUMER\` span joins the order's trace even though the relay runs later on its own thread. The gateway starts a new trace for every request from the internet and ignores the client's \`sampled\` flag. PaySetu's webhook arrives without our context, so payment-service starts a new trace, tags it with the order ID and adds a span link to the payment trace. To prove it, a script places an order, greps all services' logs for that order and asserts a single trace ID, then fetches the trace from Tempo by ID and checks the expected spans, as the recorded run does with a printing exporter.`,
    },
  ],
  mistakes: [
    {
      mistake: 'Building HTTP clients with `RestClient.create(url)` or `RestClient.builder()` and expecting traces to follow.',
      fix: 'Inject Boot\'s auto-configured `RestClient.Builder` or use HTTP service groups; only they carry the `ObservationRegistry` that adds `traceparent`.',
    },
    {
      mistake: 'Assuming Kafka propagates traces by default.',
      fix: 'Set `spring.kafka.template.observation-enabled=true` and `spring.kafka.listener.observation-enabled=true`; both default to `false`. Check for the `traceparent` record header, as the recorded listener does.',
    },
    {
      mistake: 'Losing the context across threads: `@Async` methods, executors and the outbox relay start traces of their own.',
      fix: 'Set `spring.task.execution.propagate-context=true` so Boot\'s executor copies the context (a `ContextPropagatingTaskDecorator`), and store the `traceparent` with each outbox row so the relay can send it as a header.',
    },
    {
      mistake: 'Putting an order ID or customer ID into a low-cardinality key-value.',
      fix: 'IDs go into `highCardinalityKeyValue`, which only spans see. Low-cardinality values (store, status, outcome) become metric tags, and every distinct value makes a new time series.',
    },
    {
      mistake: 'Running the OpenTelemetry Java agent on a service that also has Boot\'s tracing starter.',
      fix: 'Choose one per JVM. Together they produce duplicate spans and two tracers that disagree about the current context.',
    },
    {
      mistake: 'Continuing any `traceparent` from the internet with its `sampled` flag.',
      fix: 'Start a new trace at the gateway for outside callers. Otherwise anyone can force full tracing or inject trace IDs into your logs.',
    },
  ],
  production:
    'Tracing pays for itself at 2 a.m., when the question is "which hop is slow?". Its cost is volume: a span is a few hundred bytes, and the recorded order produced six of them in three services. Multiply that by every service and every order at the evening peak, and decide the sampling policy with the storage budget in hand. Run a Collector tier rather than exporting from services straight to the store: services hand off spans quickly, and the Collector retries, batches, tail-samples and removes attributes centrally. Treat span attributes as logged data. Never record phone numbers, VPAs, OTPs or tokens, and remember that W3C forbids personal data in `traceparent`. Join the three signals: trace IDs in every log line (Boot does it by default), exemplars that link a slow bucket in a latency histogram to an example trace (`management.tracing.exemplars.include=sampled-traces`), and the trace ID in problem-details error responses so support can quote it. Watch the pipeline too: a full span queue drops spans without any error in the application, so size the queue for the peak and alert on the Collector\'s refused and failed span counts. After the double charge, the incident review used the trace of one order to show three layers of retries in a single picture, which is why every retry now records an event on its span.',
  deeper:
    'Micrometer Tracing also supports Brave, the tracer behind Zipkin; Boot\'s `spring-boot-starter-zipkin` wires Brave to a Zipkin server, and the Observation code stays the same. B3 is Zipkin\'s older header format (`X-B3-TraceId`, or the single `b3` header); Boot consumes it alongside W3C, so mixed estates keep their traces while services migrate. *Baggage* carries business context through the same propagation: `management.tracing.baggage.remote-fields=rr-store` sends a field over the wire, `correlation.fields` copies it into the MDC, and `tag-fields` adds it to spans. Treat baggage as visible to every downstream service. A *span link* connects spans that are related but not parent and child, such as a batch consumer span and the producer spans of every record in its batch, or the PaySetu webhook trace and the payment trace. Boot maps the `OTEL_*` variables it supports, such as `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_TRACES_SAMPLER`, onto its properties (`management.opentelemetry.map-environment-variables`), so platform teams can configure Spring and agent-instrumented services the same way. The agent can be extended with `@WithSpan` annotations from `opentelemetry-instrumentation-annotations` when you need custom spans without Micrometer.',
  interview: {
    answer:
      'I use W3C Trace Context end to end. Each Boot 4 service has `spring-boot-starter-opentelemetry`, which gives Micrometer Tracing with the OpenTelemetry bridge and an OTLP exporter to a Collector and then Tempo. Spring\'s observations create a server span per request, and clients built from Boot\'s `RestClient.Builder` add a `traceparent` header, so the next service continues the same trace. For Kafka I switch on template and listener observations, so `traceparent` travels as a record header; the outbox stores it with the row for the relay. Every log line carries `[traceId-spanId]`, so logs and traces join. I keep head sampling parent-based, send full traces to the Collector and tail-sample there: every error, every slow checkout and a small share of the rest.',
    followUps: [
      {
        q: 'A trace stops at one service. What do you check?',
        a: 'Whether that hop received a `traceparent` at all. Usually a client was built without Boot\'s builder, Kafka observations are off, or the work moved to another thread or the outbox relay without its context. The recorded broken run shows the first two.',
      },
      {
        q: 'Boot\'s starter or the OpenTelemetry Java agent?',
        a: 'The starter for Spring services we own: no agent, Spring properties, one stack for metrics and traces. The agent for services we cannot change or other languages: it instruments many libraries with no code, at some start-up cost. Never both on one JVM.',
      },
    ],
  },
  recall: {
    line: 'traceparent = version-traceId-parentSpanId-flags; Observation API feeds metrics and spans; use Boot\'s client builders and switch on Kafka observations; parent-based 10 % head sampling by default, tail sampling in the Collector; starter or agent, never both.',
    cards: [
      { front: 'What are the four fields of a W3C `traceparent` header?', back: 'Version (`00`), the 32-hex trace ID, the 16-hex span ID of the caller (parent ID) and the flags (`01` = sampled; Level 2 adds `02`, random trace ID).' },
      { front: 'Which two properties make Spring for Apache Kafka propagate traces, and what are their defaults?', back: '`spring.kafka.template.observation-enabled` and `spring.kafka.listener.observation-enabled`, both `false` by default.' },
      { front: 'What are Boot 4.2\'s default sampling settings with OpenTelemetry?', back: '`management.tracing.sampling.probability=0.1` with the `parent-based-trace-id-ratio` sampler: 10 % of new traces, and continued traces follow their parent\'s decision.' },
      { front: 'Why must HTTP clients come from Boot\'s auto-configured builder?', back: 'Only the auto-configured `RestClient.Builder` (or `WebClient.Builder`, or HTTP service groups) carries the `ObservationRegistry` that records the client span and adds `traceparent`.' },
    ],
  },
  quick: [
    {
      id: 'l11-7-q1',
      type: 'single',
      prompt: 'Meera\'s request reached order-service with `traceparent: 00-0af7…-b7ad…-00`. What did the recorded run show?',
      options: [
        { text: 'Her trace ID reached all three services and their log lines, but no spans were exported', correct: true, why: 'With a parent-based sampler the unsampled decision is inherited, yet the context is still propagated, so log correlation keeps working.' },
        { text: 'order-service started a new, sampled trace', correct: false, why: 'A parent-based sampler continues the caller\'s trace and its decision; it does not restart it.' },
        { text: 'order-service rejected the request with 400', correct: false, why: 'Unsampled is a normal state, not an error; the request returned 200.' },
        { text: 'Her spans were exported because sampling probability was 1.0', correct: false, why: 'The probability applies to new traces only; continued traces follow their parent.' },
      ],
    },
    {
      id: 'l11-7-q2',
      type: 'multi',
      prompt: 'Which statements about `spring-boot-starter-opentelemetry` on Boot 4.2 are true? Select all that apply.',
      options: [
        { text: 'It brings Micrometer Tracing with the OpenTelemetry bridge and an OTLP span exporter.', correct: true, why: 'That is the combination the recorded run used, with SDK 1.68.0.' },
        { text: '`management.opentelemetry.otlp.endpoint` sets one endpoint for traces, metrics and logs.', correct: true, why: 'Boot appends `/v1/traces`, `/v1/metrics` or `/v1/logs`; the stand-in collector received two of them.' },
        { text: 'It samples every trace by default.', correct: false, why: 'The default probability is 0.1; the recorded run set 1.0 explicitly. The Java agent is the one that samples everything by default.' },
        { text: 'It instruments `RestClient.create(url)` clients automatically.', correct: false, why: 'Only builder-made clients are observed, as the broken run showed.' },
      ],
    },
    {
      id: 'l11-7-q3',
      type: 'short',
      prompt: 'Which Boot property sets the probability that a new trace is sampled?',
      accept: ['management.tracing.sampling.probability', '/^management\\.tracing\\.sampling\\.probability(\\s*[=:].*)?$/i'],
      answer: '`management.tracing.sampling.probability`, default `0.1` (10 %).',
      why: 'It feeds the sampler that `management.opentelemetry.tracing.sampler` selects; with the default parent-based sampler it only decides for traces that start in this service.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: tracing', url: 'https://docs.spring.io/spring-boot/reference/actuator/tracing.html' },
    { title: 'W3C Trace Context', url: 'https://www.w3.org/TR/trace-context/' },
    { title: 'OpenTelemetry documentation: Java agent', url: 'https://opentelemetry.io/docs/zero-code/java/agent/' },
  ],
};
