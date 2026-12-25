// Lesson 3.4 · Logging for incidents
export default {
  id: 'l3-4',
  num: '3.4',
  title: 'Logging for incidents',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l3-3'],
  simple:
    'Your code logs through SLF4J, a small logging interface, and Boot sends those messages to Logback with sensible defaults. For incidents, each log line should be one JSON object, carry a correlation ID that ties together every line of one request, and never contain tokens, OTPs or Aadhaar numbers. Boot 4.2 switches on JSON output with one property and lets you change log levels on a running service.',
  analogy: {
    text:
      'Each Rasoi Rush dark store keeps registers at the packing counter, the dispatch desk and the handover point, and every entry has the same columns: time, person, order ID. When Ananya complains about order RR-PNQ-2027-000123, the manager follows that one ID through all three registers in minutes. Riders write "OTP verified", never the OTP itself. On a bad evening the manager can ask one counter to write more detail for an hour, then go back to normal.',
    limit:
      'The analogy breaks at scale and permanence: machines index every field of a JSON log, so inconsistent field names break searches across services, and a leaked value is copied into backups and search indexes that nobody can fully clean.',
  },
  how: `#### SLF4J, Logback and Boot's logging system

Application code calls the SLF4J 2.0.20 API (\`LoggerFactory.getLogger(...)\`), and \`spring-boot-starter-logging\` supplies the backend: Logback 1.6.8, plus the bridges \`log4j-to-slf4j\` and \`jul-to-slf4j\`, so libraries that log through the Log4j API or \`java.util.logging\` end up in the same place. \`LoggingApplicationListener\` initialises Boot's \`LoggingSystem\` on \`ApplicationEnvironmentPreparedEvent\`, step 3 of lesson 3.1, before the context exists. That is why \`logging.*\` settings must come from config files, environment variables or arguments, never from \`@PropertySource\`.

Most needs are covered by properties. \`logging.level.<logger>=DEBUG\` sets a level, and \`logging.group.pricing=in.rasoirush.catalogue.web,in.rasoirush.catalogue.pricing\` gives several loggers one name; Boot predefines the groups \`web\` and \`sql\`. \`logging.pattern.console\` changes the text layout, \`logging.file.name\` adds a file, and \`logging.logback.rollingpolicy.*\` rotates it (10 MB per file and 7 days of history by default). For more control, use \`logback-spring.xml\` rather than \`logback.xml\`, because only the \`-spring\` variant understands \`<springProfile>\` and \`<springProperty>\`.

#### Structured JSON logs

\`logging.structured.format.console=ecs\` (or \`logging.structured.format.file\`) replaces the text pattern with one JSON object per event. The recorded ECS line has \`@timestamp\`, \`log.level\`, \`log.logger\`, \`process.pid\`, \`process.thread.name\`, \`service.name\` (from \`spring.application.name\`), \`service.version\` (from \`spring.application.version\`, which Boot reads from the jar manifest: 1.4.0), \`service.environment\` and \`ecs.version\` 8.11. Two kinds of extra data become fields of their own: every MDC entry, such as \`correlationId\`, and every SLF4J 2 key-value pair, such as \`log.atInfo().setMessage("price lookup").addKeyValue("sku", sku).log()\`. A search then filters on \`sku: "RR-SKU-0042"\` instead of parsing message text.

{{diagram:l3-4-pipeline}}

| Format | Value | Level and logger fields | Extra data | Usual destination |
|---|---|---|---|---|
| Elastic Common Schema | \`ecs\` | \`log.level\`, \`log.logger\` (nested) | top-level fields | Elasticsearch or OpenSearch |
| Graylog Extended Log Format | \`gelf\` | \`level\` (syslog number), \`_level_name\`, \`_log_logger\` | fields prefixed with \`_\` | Graylog |
| Logstash JSON | \`logstash\` | \`level\`, \`level_value\`, \`logger_name\` | top-level fields | Logstash and most log vendors |

\`logging.structured.json.include\`, \`exclude\`, \`rename\` and \`add\` adjust members without code, and \`logging.structured.json.stacktrace.*\` shortens stack traces (\`root: first\`, \`max-length\`). For a schema of your own, implement \`StructuredLoggingJsonMembersCustomizer\` or a whole \`StructuredLogFormatter\`.

#### Correlation IDs with the MDC

The *MDC* (Mapped Diagnostic Context) is a per-thread map that the backend copies into each event. The recorded \`CorrelationIdFilter\`, a \`OncePerRequestFilter\` ordered first, reads \`X-Correlation-Id\` from the gateway, accepts it only if it is 8 to 64 letters, digits or dashes (a caller-controlled value lands in every line), otherwise generates a UUID, puts it in the MDC, echoes it in the response, and removes it in \`finally\`, because the same server thread serves another request next. The MDC does not follow work onto other threads: \`@Async\` methods, \`CompletableFuture.supplyAsync\` and executor tasks start with an empty map. Boot applies any \`TaskDecorator\` bean to its auto-configured executor, so a small decorator that copies \`MDC.getCopyOfContextMap()\` into the task, and clears it afterwards, carries the ID across. With Micrometer Tracing (module 12), Boot puts \`traceId\` and \`spanId\` into the MDC itself, prints them through \`logging.pattern.correlation\`, and \`spring.task.execution.propagate-context=true\` adds Spring's \`ContextPropagatingTaskDecorator\`.

#### Levels at run time

The Actuator \`loggers\` endpoint (lesson 3.5) reads and changes levels without a restart. \`GET /actuator/loggers/pricing\` showed the group's members, and \`POST\` with \`{"configuredLevel":"DEBUG"}\` returned 204 and turned on both members' debug lines. Two details from the recording matter at 2 a.m. First, \`POST {}\` *clears* the configured level instead of restoring the start-up value, so the group inherited \`root\`'s WARN and its INFO lines vanished; post the original level back. Second, the change lives in one JVM's memory: with ten pods, you change ten pods, and a restart forgets it. Disabled log calls are cheap only with placeholders: \`log.debug("cache miss for {}", sku)\` does nothing when DEBUG is off, while \`"..." + order\` builds the string anyway; the fluent API also accepts \`addArgument(() -> expensive())\`.

#### What never goes into a log

Logs are copied to shippers, search clusters, backups and support tickets, kept for months and read by many people. Never log bearer tokens, session cookies, OTPs, UPI PINs, card numbers, PaySetu webhook secrets, passwords or Aadhaar numbers (India's 12-digit identity number). Use layers of defence:

- Do not log request or response bodies, or all headers, wholesale.
- A record's generated \`toString()\` prints every component, so \`DeliveryOtp\` overrides it (\`DeliveryOtp[otp=****]\` in the recording); if support needs a hint, mask to the last four digits (\`XXXX-XXXX-9012\`).
- Prove it: the recorded \`grep -c 4821 app.log\` printed 0, and a JUnit test with \`OutputCaptureExtension\` can assert the same in CI.
- Treat scrubbing in the log pipeline as the last line of defence, not the first.`,
  diagrams: [
    {
      id: 'l3-4-pipeline',
      type: 'flow',
      title: 'From a log call to a searchable incident trail',
      desc:
        'A request arrives at catalogue-service with an X-Correlation-Id header. The CorrelationIdFilter validates it, or generates one, puts it in the MDC and removes it when the request ends. The controller logs with SLF4J and adds key-value pairs such as the SKU; tokens, OTPs and Aadhaar numbers are never logged. Logback, configured by Boot with logging.structured.format.console=ecs, writes one JSON line per event to standard output, including the MDC entry and the key-value pairs. A log shipper sends the lines to a search store, where support filters on correlationId to see every line of one request.',
      cols: 4,
      rows: 2,
      cellW: 158,
      nodes: [
        { id: 'req', label: 'Request', sub: 'X-Correlation-Id', kind: 'actor', at: [0, 0] },
        { id: 'filter', label: 'CorrelationIdFilter', sub: 'MDC put, then remove', kind: 'box', at: [1, 0] },
        { id: 'code', label: 'Controller', sub: 'addKeyValue(sku)', kind: 'service', at: [2, 0] },
        { id: 'logback', label: 'Logback', sub: 'ECS JSON, stdout', kind: 'box', at: [3, 0] },
        { id: 'never', label: 'Never logged', sub: 'tokens, OTPs, Aadhaar', kind: 'danger', at: [2, 1] },
        { id: 'store', label: 'Search store', sub: 'correlationId: c-7f3a…', kind: 'store', at: [3, 1] },
      ],
      edges: [
        { from: 'req', to: 'filter', style: 'call' },
        { from: 'filter', to: 'code', style: 'call' },
        { from: 'code', to: 'logback', label: 'SLF4J', style: 'call' },
        { from: 'logback', to: 'store', label: 'shipper', style: 'event' },
        { from: 'never', to: 'code', style: 'line' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs against real servers on ports 18081 and 18082 (both started through `port-lock.sh`, so parallel builds never share a port). The first sends three requests to a `catalogue-service` that logs ECS JSON: one with a correlation ID, one without, and one carrying a delivery OTP. It then prints the log, checks it for the OTP and repeats one request in the Logstash and GELF formats. The second changes the level of the `pricing` log group through the Actuator `loggers` endpoint while the service runs.',
    tabs: [
      { label: 'JSON logs with a correlation ID', example: 'm03/l3-4/structured-logs' },
      { label: 'Change a level on a running service', example: 'm03/l3-4/runtime-levels' },
    ],
    after:
      'In the JSON run, every request got its correlation ID back in the response header: the one the caller sent, or a fresh UUID. In `app.log`, the same ID sits in each request\'s line as a top-level `correlationId`, next to the key-value fields `sku` and `orderId`, and the OTP appears only as `****`; `grep -c 4821` found it zero times. The Logstash and GELF lines carry the same data under different names (`logger_name`, `_log_logger`, `_correlationId`), which is why one platform should standardise on one format. In the levels run, the first request logged one INFO line; after the `POST` with `DEBUG`, the same request logged two extra DEBUG lines, one from each member of the group. After `POST {}`, the group had no level of its own, inherited WARN from `root` and logged nothing, until `INFO` was posted back.',
  },
  tryIt: [
    {
      id: 'l3-4-t1',
      type: 'predict',
      prompt:
        'The service starts with `logging.level.root=WARN` and `logging.level.pricing=INFO`. During an incident you post `{"configuredLevel":"DEBUG"}` to `/actuator/loggers/pricing`, and afterwards you post `{}` to "reset" it. What does the next price request log from the `pricing` group?',
      options: [
        { text: 'Nothing: with no configured level, its loggers inherit WARN from `root`.', correct: true, why: 'Right. `{}` clears the configured level rather than restoring the start-up value. The recorded run logged nothing until `INFO` was posted back.' },
        { text: 'The INFO line only, because the start-up level comes back.', correct: false, why: 'The endpoint does not remember the value from `application.properties`; it removes the configured level.' },
        { text: 'The DEBUG and INFO lines, because changes through the endpoint are permanent until a restart.', correct: false, why: 'The `{}` request did change the level; it cleared it.' },
        { text: 'The request fails with 400 because `configuredLevel` is required.', correct: false, why: 'The recorded `POST {}` returned 204; a missing or null level means "clear".' },
      ],
    },
    {
      id: 'l3-4-t2',
      type: 'fixbug',
      prompt: 'A support engineer finds Meera\'s delivery OTP in the log search. Click the line that put it there.',
      code: `record DeliveryOtp(String otp) {}

@PostMapping("/orders/{orderId}/delivery")
DeliveryStatus confirmDelivery(@PathVariable String orderId, @RequestBody DeliveryOtp body) {
    log.info("delivery confirmed for {}: {}", orderId, body);
    return new DeliveryStatus(orderId, "DELIVERED");
}`,
      bugLines: [5],
      fix: 'Log the fact and the ID, not the payload: `log.atInfo().setMessage("delivery confirmed").addKeyValue("orderId", orderId).log();`. As a second layer, override `toString()` in the record to print `otp=****`, as the recorded `DeliveryOtp` does.',
      why: 'A record\'s generated `toString()` prints every component, so passing `body` as an argument writes `DeliveryOtp[otp=4821]` into every copy of the log.',
    },
    {
      id: 'l3-4-t3',
      type: 'fill',
      prompt: 'Complete `application-prod.properties` so that production writes ECS JSON to the console and labels every line with the environment `prod`.',
      code: `logging.structured.format.___=ecs
logging.structured.ecs.service.___=prod`,
      blanks: [['console'], ['environment']],
      why: '`logging.structured.format.console` (or `.file`) selects the JSON format, and `logging.structured.ecs.service.environment` fills `service.environment`. The recorded run set it to `dev`; `service.name` and `service.version` default to the application\'s name and version.',
    },
  ],
  mistakes: [
    {
      mistake: 'Logging whole request bodies, response bodies or all headers "temporarily" while debugging.',
      fix: 'They carry tokens, OTPs and personal data. Log IDs, sizes and outcomes; if a body is truly needed, log a masked projection, and remove the line after the incident.',
    },
    {
      mistake: 'Calling `MDC.put` in a filter without removing the entry in `finally`.',
      fix: 'Server threads are reused, so the next request on that thread inherits the old ID. Always remove it in `finally`, as the recorded filter does.',
    },
    {
      mistake: 'Expecting the correlation ID to appear in logs from `@Async` methods or `CompletableFuture` tasks.',
      fix: 'The MDC is per thread. Register a `TaskDecorator` bean that copies the MDC into each task (Boot applies it to its executor), or pass the ID explicitly; with tracing, enable `spring.task.execution.propagate-context`.',
    },
    {
      mistake: 'Building log messages with string concatenation, such as `log.debug("price " + order)`.',
      fix: 'Use placeholders (`log.debug("price {}", order)`) or fluent suppliers, so a disabled level costs nothing and `toString()` is never called.',
    },
    {
      mistake: 'Letting each service invent its own field names (`corrId`, `correlation_id`, `requestId`).',
      fix: 'Agree on one format and one set of names for the platform, and ship them in a shared starter, as the module lab does, so searches work across services.',
    },
  ],
  production:
    'In production, services write JSON to standard output and the platform ships it: a node agent such as Fluent Bit, Vector or the OpenTelemetry Collector forwards it to Elasticsearch, OpenSearch, Graylog or a vendor. Writing files inside containers only adds disk to fill. Logs are often the largest observability bill, so be deliberate about volume: one INFO line per business event, not per item in a loop, and DEBUG only for a group, on one pod, for a limited time. During the IPL-final spike, a per-item INFO line in the order path can turn into gigabytes an hour and slow the service down. Secure the `loggers` endpoint: changing levels changes behaviour, and DEBUG on a busy service can fill disks or leak data. Personal data in logs also falls under data-protection law (India\'s DPDP Act 2023, the GDPR in Europe), another reason to keep it out rather than clean it up later. The gateway should create the correlation ID, every service should return it in responses so support can ask customers for it, and traces (module 12) add `traceId` and `spanId` for the cross-service view. Keep the ID valid across asynchronous boundaries, or the most interesting lines will be the ones that are missing.',
  deeper:
    'Boot touches logging twice. On `ApplicationStartingEvent` it installs the `java.util.logging` bridge and a Logback filter that suppresses all output, so nothing is logged with half-read settings; on `ApplicationEnvironmentPreparedEvent` it applies the configuration and removes the filter. In JSON mode, Logback\'s appender uses Boot\'s `StructuredLogEncoder`, which delegates to the formatter named by the property; a value that is not `ecs`, `gelf` or `logstash` is treated as the class name of your own `StructuredLogFormatter`. The JSON writer escapes control characters, so a CR/LF in a message cannot forge a second log line, an attack that still works against plain-text logs. The message itself, however, can still mislead, which is why the filter validates the header. MDC entries are per thread and per request, while SLF4J key-value pairs belong to one event; prefer key-value pairs for business data (`sku`, `orderId`) and the MDC for request context. SLF4J markers end up in the ECS `tags` array, and Boot\'s own start-up lines carry the tag `COMMONS-LOGGING`, because Spring logs through Apache Commons Logging, which detects SLF4J. To use Log4j 2 instead, exclude `spring-boot-starter-logging` and add `spring-boot-starter-log4j2`; structured logging works the same. With virtual threads, one request still runs on one thread, so the MDC works; it is the hand-offs that lose context, and in your own code a `ScopedValue` (lesson 1.7) can carry it.',
  interview: {
    answer:
      'Code logs through SLF4J and Boot routes it to Logback. In production I set `logging.structured.format.console=ecs`, so every event is one JSON line with timestamp, level, logger, thread, service name and version, plus every MDC entry and SLF4J key-value pair as its own field. A servlet filter takes `X-Correlation-Id` from the gateway or generates one, puts it in the MDC, returns it in the response and removes it in `finally`, so one ID finds every line of a request. During an incident I raise a logger group to DEBUG through the Actuator `loggers` endpoint on one pod, then set it back. We never log tokens, OTPs or Aadhaar numbers: no bodies, masked `toString` on records, and a test that checks the output.',
    followUps: [
      {
        q: 'Why would the correlation ID be missing from lines logged in an `@Async` method?',
        a: 'The MDC is thread-local and the async task runs on another thread with an empty map. A `TaskDecorator` bean that copies the MDC into each task fixes it, because Boot applies it to its executor; with tracing, `spring.task.execution.propagate-context=true` propagates the trace context.',
      },
      {
        q: 'Which structured format would you choose, and does it matter?',
        a: 'The one the log platform indexes natively: ECS for Elasticsearch or OpenSearch, GELF for Graylog, Logstash JSON for Logstash pipelines and many vendors. What matters more is that every service uses the same format and field names, so one query works everywhere.',
      },
    ],
  },
  recall: {
    line: 'SLF4J API, Logback backend; logging.structured.format.console=ecs|gelf|logstash; MDC (per thread) + key-value pairs (per event) become JSON fields; remove MDC in finally; /actuator/loggers changes one JVM, {} clears; never log tokens, OTPs, Aadhaar.',
    cards: [
      { front: 'Which property makes Boot write ECS JSON logs to the console?', back: '`logging.structured.format.console=ecs`. The other built-in values are `gelf` and `logstash`, and `logging.structured.format.file` does the same for file output.' },
      { front: 'How does a correlation ID in the MDC reach the JSON log line?', back: 'Logback copies the thread\'s MDC into each event, and the structured formats add every entry as a field: `correlationId` in ECS and Logstash, `_correlationId` in GELF.' },
      { front: 'Why must a correlation-ID filter remove its MDC entry in `finally`?', back: 'Server threads are reused for later requests; without the removal, the next request on that thread logs the previous request\'s ID.' },
      { front: 'What happens when you POST `{}` to `/actuator/loggers/pricing`?', back: 'The configured level is cleared, not reset to the start-up value, so the loggers inherit from their parent; in the recorded run they fell back to `root` WARN and stopped logging INFO.' },
    ],
  },
  quick: [
    {
      id: 'l3-4-q1',
      type: 'single',
      prompt: 'Where does the ECS `service.version` field come from when you do not set `logging.structured.ecs.service.version`?',
      options: [
        { text: 'From `spring.application.version`, which Boot reads from the jar manifest\'s `Implementation-Version`', correct: true, why: 'The recorded lines showed 1.4.0, the project version that the Maven build wrote into the manifest.' },
        { text: 'From the Spring Boot version', correct: false, why: 'The field describes your service, not the framework.' },
        { text: 'From the Git commit ID', correct: false, why: 'Git information can feed the `info` endpoint, but not this field by default.' },
        { text: 'It is always empty unless set', correct: false, why: 'Boot fills it from the application version when one is known.' },
      ],
    },
    {
      id: 'l3-4-q2',
      type: 'multi',
      prompt: 'Which values must never appear in Rasoi Rush logs? Select all that apply.',
      options: [
        { text: 'The bearer token from the `Authorization` header', correct: true, why: 'Anyone who reads the log could replay it until it expires.' },
        { text: 'A customer\'s delivery OTP', correct: true, why: 'It proves delivery; leaked, it allows a false confirmation.' },
        { text: 'A rider\'s Aadhaar number', correct: true, why: 'A national identity number is sensitive personal data; mask it to the last four digits at most.' },
        { text: 'The order ID `RR-PNQ-2027-000123`', correct: false, why: 'Business identifiers are what make logs useful; they are not secrets.' },
        { text: 'The correlation ID', correct: false, why: 'Its whole purpose is to be searchable in every line.' },
      ],
    },
    {
      id: 'l3-4-q3',
      type: 'short',
      prompt: 'What is the name of the per-thread map that SLF4J backends copy into each log event, for example to carry `correlationId`?',
      accept: ['MDC', 'Mapped Diagnostic Context', '/^(the )?(mdc|mapped diagnostic context)$/i'],
      answer: 'The MDC, Mapped Diagnostic Context (`org.slf4j.MDC`).',
      why: 'Values put in it appear in every line logged on that thread until they are removed, which is why the filter removes them in `finally`.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Logging', url: 'https://docs.spring.io/spring-boot/reference/features/logging.html' },
    { title: 'Spring Boot Actuator API: Loggers', url: 'https://docs.spring.io/spring-boot/api/rest/actuator/loggers.html' },
    { title: 'SLF4J user manual (fluent API and key-value pairs)', url: 'https://www.slf4j.org/manual.html' },
  ],
};
