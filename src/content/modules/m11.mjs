// M11 · Microservices architecture and patterns
// Each lesson lives in its own file (m11-l11-N.mjs); this file imports them in
// syllabus order and holds the module-level fields: quiz, checkpoint, summary,
// cheat sheet and references.
import l11_1 from './m11-l11-1.mjs';
import l11_2 from './m11-l11-2.mjs';
import l11_3 from './m11-l11-3.mjs';
import l11_4 from './m11-l11-4.mjs';
import l11_5 from './m11-l11-5.mjs';
import l11_6 from './m11-l11-6.mjs';
import l11_7 from './m11-l11-7.mjs';

const quiz = [
  {
    id: 'm11-q01',
    type: 'single',
    prompt: 'Rasoi Rush runs a modular monolith whose `verify()` passes in CI. Which situation is the strongest reason to extract the payment module into its own service?',
    options: [
      { text: 'PaySetu\'s SDK needs a separate audit before every upgrade, and that audit keeps blocking releases of every other module', correct: true, why: 'A different release cadence is a concrete extraction trigger: separating payment lets the rest of the platform ship while the audit runs (lesson 11.1).' },
      { text: 'The payment package has grown past 40 classes', correct: false, why: 'Size is not a reason to add a network hop; a large module with verified boundaries is fine, and nested modules can structure it.' },
      { text: 'Product companies use microservices, so the team should too', correct: false, why: 'Fashion is not a trigger. Eight engineers would pay a pipeline, dashboards, on-call and contracts for each new service.' },
      { text: 'The payment team wants to query the `orders` table directly for its reports', correct: false, why: 'Shared tables across services make a distributed monolith; reports should read events or a replica built from them.' },
    ],
  },
  {
    id: 'm11-q02',
    type: 'multi',
    prompt: 'Which problems does `ApplicationModules.of(RasoiRushApplication.class).verify()` report? Select all that apply.',
    options: [
      { text: 'A cycle between the order and payment modules', correct: true, why: 'The tangled run reported it with every constructor, field and method reference, even with `@Lazy` on the constructor parameter.' },
      { text: 'order referencing `inventory.internal.StockLedger`', correct: true, why: 'Sub-packages are internal to their module, even for `public` types.' },
      { text: 'catalogue calling inventory although its `package-info.java` declares `allowedDependencies = {}`', correct: true, why: 'Explicit allowed dependencies are checked like the other rules.' },
      { text: 'A service method that is missing `@Transactional`', correct: false, why: '`verify()` checks module structure with ArchUnit; transaction boundaries are not part of it.' },
      { text: 'A `public` class in a module\'s base package', correct: false, why: 'The base package is the module\'s API, so its public types are meant to be used by others.' },
    ],
  },
  {
    id: 'm11-q03',
    type: 'single',
    prompt: 'order-service calls `publishEvent(new OrderPlaced(...))` inside a transaction that then fails and rolls back. Two `@ApplicationModuleListener`s exist and `spring-modulith-starter-jdbc` is on the classpath. What does `event_publication` hold for this event afterwards?',
    options: [
      { text: 'No rows', correct: true, why: 'The registry writes its rows inside the publishing transaction, so they rolled back with the order, as Rohan\'s recorded order showed.' },
      { text: 'Two `FAILED` rows, one per listener', correct: false, why: 'Listeners never ran: module listeners run only after a successful commit.' },
      { text: 'One `PUBLISHED` row waiting for a resubmission', correct: false, why: 'There is one row per listener, and none survive a rollback.' },
      { text: 'Two `COMPLETED` rows, because the listeners ran before the rollback', correct: false, why: '`@ApplicationModuleListener` is a transactional event listener that runs after the commit, in its own transaction.' },
    ],
  },
  {
    id: 'm11-q04',
    type: 'match',
    prompt: 'Match each mechanism to the failure it is designed to absorb.',
    pairs: [
      { left: 'Event publication registry', right: 'A module listener throws after the order committed' },
      { left: 'Transactional outbox', right: 'The JVM dies between the database commit and the Kafka send' },
      { left: 'Inbox table keyed by event ID', right: 'The relay publishes the same event twice' },
      { left: '`Idempotency-Key` header', right: 'order-service retries a payment POST after a read timeout' },
      { left: 'Saga compensation', right: 'PaySetu declines the payment after stock was reserved' },
    ],
    why: 'Each tool closes one gap: the registry keeps failed listener work resubmittable, the outbox makes publishing part of the local commit, the inbox turns at-least-once delivery into effectively-once processing, the idempotency key ties HTTP retries to one logical payment, and the compensation undoes work that a later step made pointless.',
  },
  {
    id: 'm11-q05',
    type: 'single',
    prompt: 'The gateway runs three replicas, each keeping Bucket4j buckets in Caffeine with 3 tokens per customer per minute. In the worst case, how many order attempts can one customer make per minute?',
    options: [
      { text: '9', correct: true, why: 'Each replica has its own bucket, so requests spread over three replicas get three full buckets; the recorded run shared buckets in Valkey to avoid exactly this.' },
      { text: '3', correct: false, why: 'Only with a shared store, such as the Valkey-backed `AsyncProxyManager` in the recorded run.' },
      { text: '1', correct: false, why: 'The capacity is 3 tokens per bucket.' },
      { text: 'Unlimited', correct: false, why: 'Each replica still enforces its own bucket; the limit is multiplied, not removed.' },
    ],
  },
  {
    id: 'm11-q06',
    type: 'short',
    prompt: 'Which starter gives a Boot 4.2 project Spring Cloud Gateway 5.1 on the servlet stack (Spring MVC)?',
    accept: ['spring-cloud-starter-gateway-server-webmvc', '/^(org\\.springframework\\.cloud:)?spring-cloud-starter-gateway-server-webmvc$/i'],
    answer: '`spring-cloud-starter-gateway-server-webmvc`, with routes under `spring.cloud.gateway.server.webmvc.*`.',
    why: 'The old `spring-cloud-starter-gateway` and `-gateway-mvc` artefacts stop at 4.3.5; the 5.x line has server-webmvc and server-webflux starters (lesson 11.3).',
  },
  {
    id: 'm11-q07',
    type: 'single',
    prompt: 'During a PaySetu outage, the gateway, order-service and payment-service each retry a failing call twice. How many calls can one customer request make to PaySetu?',
    options: [
      { text: '27', correct: true, why: 'Each layer makes 3 attempts and each attempt fans out to the layer below: 3 × 3 × 3, as the recorded retry storm printed.' },
      { text: '9', correct: false, why: 'That counts two layers; the third multiplies again.' },
      { text: '6', correct: false, why: 'Retries multiply across layers, they do not add.' },
      { text: '3', correct: false, why: 'Only when a single layer retries, which is the fix.' },
    ],
  },
  {
    id: 'm11-q08',
    type: 'order',
    prompt: 'With Resilience4j\'s Spring annotations on one method, order the aspects from outermost to innermost (the default aspect order).',
    items: ['Retry', 'CircuitBreaker', 'RateLimiter', 'TimeLimiter', 'Bulkhead'],
    why: 'Retry wraps the breaker, so every attempt is recorded by the breaker; once the breaker opens, its `CallNotPermittedException` reaches the retry, which is why it belongs in the retry\'s ignored exceptions. The bulkhead sits closest to the call and caps concurrency of the real invocations.',
  },
  {
    id: 'm11-q09',
    type: 'multi',
    prompt: 'Which statements match the recorded outbox run on PostgreSQL 19 and Kafka 4.4.0? Select all that apply.',
    options: [
      { text: 'The relay was killed after Kafka\'s acknowledgement and before its commit, so the row stayed pending and was published again at offset 1.', correct: true, why: 'Ack-then-mark turns a crash into a duplicate, never a loss.' },
      { text: 'inventory-service skipped the duplicate because its inbox already held the event ID.', correct: true, why: 'The inbox insert and the reservation share one transaction, so the second copy inserted zero rows.' },
      { text: 'The order with an unknown SKU left no outbox row, because it rolled back with the order.', correct: true, why: 'The outbox row is part of the same local transaction as the order.' },
      { text: 'The dual write sent no event for the order that rolled back.', correct: false, why: 'It did: inventory-service reserved stock for an order that never existed, the ghost event of the dual-write problem.' },
    ],
  },
  {
    id: 'm11-q10',
    type: 'single',
    prompt: 'payment-service receives a request whose `Idempotency-Key` it already stored as completed, but the amount is ₹9.00 instead of the original ₹90.00. What does it answer?',
    options: [
      { text: '422, because the key is reused with a different request', correct: true, why: 'The stored fingerprint does not match; the recorded run answered "Idempotency-Key reused with a different request".' },
      { text: '409 with `Retry-After`', correct: false, why: '409 is for a retry that arrives while the first request is still in progress.' },
      { text: 'The stored 201 with `Idempotent-Replayed: true`', correct: false, why: 'Replay is only correct for the same request; replaying it here would hide a client bug.' },
      { text: 'A new charge for ₹9.00', correct: false, why: 'A key identifies one logical operation; a new payment needs a new key.' },
    ],
  },
  {
    id: 'm11-q11',
    type: 'order',
    prompt: 'Order the steps of the place-order saga so that every step before the pivot can be compensated and every step after it is retried until it succeeds.',
    items: ['Reserve stock in inventory-service', 'Capture the UPI payment through PaySetu', 'Confirm the order', 'Send the "order confirmed" SMS'],
    why: 'Reserving stock can be undone by a release. The capture is the pivot: once money moves, the saga goes forward. Confirmation and the SMS cannot be taken back, so they come last and are retried rather than compensated (lesson 11.6).',
  },
  {
    id: 'm11-q12',
    type: 'single',
    prompt: 'In the recorded two-phase-commit run, why did the update for order `RR-PNQ-2027-000126` fail after 2 seconds?',
    options: [
      { text: 'The prepared transaction of `RR-PNQ-2027-000123` kept its row lock after its session ended, waiting for a coordinator that had crashed', correct: true, why: 'An in-doubt transaction holds its locks until someone runs `COMMIT PREPARED` or `ROLLBACK PREPARED`; `pg_locks` showed the lock with no process behind it.' },
      { text: '`max_prepared_transactions` was 0', correct: false, why: 'That was the other recording; this server had it set to 10, so the prepare succeeded.' },
      { text: 'PostgreSQL detected a deadlock between the two orders', correct: false, why: 'There was no cycle: one transaction waited for another that nobody would finish, until `lock_timeout` cancelled it.' },
      { text: 'The stock check found fewer than 1 unit', correct: false, why: 'Baner had 8 units left after the reservation; the update never got to check them.' },
    ],
  },
  {
    id: 'm11-q13',
    type: 'match',
    prompt: 'Match each field of `traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-406e88958e96b682-01` (the header inventory-service received for Rohan\'s order) to its meaning.',
    pairs: [
      { left: '`00`', right: 'The version of the format' },
      { left: '`4bf92f3577b34da6a3ce929d0e0e4736`', right: 'The trace ID shared by every span of the request' },
      { left: '`406e88958e96b682`', right: 'The span ID of order-service\'s client span, the parent' },
      { left: '`01`', right: 'The sampled flag: record and export this trace' },
    ],
    why: 'The trace ID stays the same at every hop, while the parent ID changes to the span that made the call; the flags carry the sampling decision so that every service follows the root\'s choice.',
  },
  {
    id: 'm11-q14',
    type: 'multi',
    prompt: 'In the recorded broken run, Rohan\'s order produced two trace IDs and one log line with none. Which causes did the run demonstrate? Select all that apply.',
    options: [
      { text: 'order-service built its inventory client with `RestClient.create(url)`, which sends no `traceparent`', correct: true, why: 'Only clients from Boot\'s auto-configured builder carry the `ObservationRegistry`; inventory-service started a new trace.' },
      { text: 'Kafka template and listener observations were left at their default, `false`', correct: true, why: 'No record header was sent and the listener had no observation, so notification-service logged without a trace ID.' },
      { text: 'The sampling probability was 0.1, so most spans were dropped', correct: false, why: 'The run sampled at 1.0, and sampling never changes trace IDs; unsampled traces still propagate.' },
      { text: 'The gateway sent `traceparent` with flags `00`', correct: false, why: 'Rohan\'s header had flags `01`, and order-service continued that trace correctly.' },
    ],
  },
  {
    id: 'm11-q15',
    type: 'short',
    prompt: 'Which Boot 4.2 property makes `KafkaTemplate` write a `traceparent` header on the records it sends? Give the full key.',
    accept: ['spring.kafka.template.observation-enabled', '/^spring\\.kafka\\.template\\.observation-enabled(\\s*[=:]\\s*true)?$/i'],
    answer: '`spring.kafka.template.observation-enabled=true`, together with `spring.kafka.listener.observation-enabled=true` on the consumer side.',
    why: 'Both default to `false`, so Kafka hops break traces until you switch them on (lesson 11.7).',
  },
];

const cheatsheets = [
  {
    id: 'cs-resilience-kafka',
    title: 'Resilience4j and Spring Kafka settings',
    intro: 'Resilience4j 2.4.0 on Boot 4.2.1, Spring Framework 7.1.1\'s resilience annotations, Spring for Apache Kafka 4.2.1 on Kafka client 4.4.0, and the SQL behind the outbox, inbox and saga. Defaults were printed from the 2.4.0 and 4.4.0 jars and Boot 4.2.1\'s configuration metadata; "paysetu" values are the ones from the M11 recordings.',
    sections: [
      {
        title: 'Resilience4j circuit breaker on Boot 4',
        md: `\`\`\`xml
<!-- resilience4j-bom 2.4.0 manages the spring-boot3 module only: declare the version -->
<dependency>
  <groupId>io.github.resilience4j</groupId>
  <artifactId>resilience4j-spring-boot4</artifactId>
  <version>2.4.0</version>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-aspectj</artifactId>
</dependency>
\`\`\`

| \`resilience4j.circuitbreaker.instances.<name>.\` | Default | paysetu |
|---|---|---|
| \`sliding-window-type\` / \`sliding-window-size\` | \`COUNT_BASED\` / 100 | \`COUNT_BASED\` / 10 |
| \`minimum-number-of-calls\` | 100 | 5 |
| \`failure-rate-threshold\` | 50 | 50 |
| \`slow-call-duration-threshold\` / \`slow-call-rate-threshold\` | 60 s / 100 | set them: 800 ms / 50 |
| \`wait-duration-in-open-state\` | 60 s | 2 s |
| \`permitted-number-of-calls-in-half-open-state\` | 10 | 2 |
| \`automatic-transition-from-open-to-half-open-enabled\` | \`false\` | \`false\` |
| \`record-exceptions\` / \`ignore-exceptions\` | all exceptions count / none | \`PaySetuUnavailableException\` / \`PaymentDeclinedException\` |

Health indicators are off (\`management.health.circuitbreakers.enabled=false\`); keep breakers out of liveness probes. Metrics: \`resilience4j.circuitbreaker.state\`, \`.calls\`, \`.failure.rate\`.`,
      },
      {
        title: 'Retry, bulkhead, time limiter and rate limiter',
        md: `| Property under \`resilience4j.\` | Default | Note |
|---|---|---|
| \`retry.instances.<name>.max-attempts\` | 3 | total calls, not retries |
| \`retry.instances.<name>.wait-duration\` | 500 ms | fixed unless back-off is enabled |
| \`retry.instances.<name>.enable-exponential-backoff\`, \`exponential-backoff-multiplier\` | off | for example 2 |
| \`retry.instances.<name>.enable-randomized-wait\`, \`randomized-wait-factor\` | off | jitter |
| \`retry.instances.<name>.retry-exceptions\`, \`ignore-exceptions\` | retry all | never retry declines or \`CallNotPermittedException\` |
| \`bulkhead.instances.<name>.max-concurrent-calls\` | 25 | semaphore bulkhead |
| \`bulkhead.instances.<name>.max-wait-duration\` | 0 | reject at once when full |
| \`timelimiter.instances.<name>.timeout-duration\` | 1 s | \`CompletableFuture\` calls only |
| \`ratelimiter.instances.<name>.limit-for-period\`, \`limit-refresh-period\`, \`timeout-duration\` | 50, 500 ns, 5 s | set all three explicitly |

Aspect order, outermost first: Retry, CircuitBreaker, RateLimiter, TimeLimiter, Bulkhead.`,
      },
      {
        title: 'Spring Framework 7 resilience annotations',
        md: `\`\`\`java
@Configuration
@EnableResilientMethods                       // without it the annotations are silently ignored
class ResilienceConfig { }

@Component
class PaySetuStatusClient {
    @Retryable(includes = PaySetuUnavailableException.class, maxRetries = 2,
               delay = 200, multiplier = 2, jitter = 50, timeout = 1200)   // up to 3 calls
    String status(String orderId) { ... }

    @ConcurrencyLimit(limit = 20, policy = ThrottlePolicy.REJECT)          // InvocationRejectedException
    String charge(String orderId) { ... }
}
\`\`\`

| Attribute | Default |
|---|---|
| \`@Retryable(maxRetries)\` | 3 retries after the first call |
| \`delay\`, \`multiplier\`, \`jitter\`, \`maxDelay\` | 1000 ms, 1.0, 0, none |
| \`timeout\` (7.0.2) | none |
| \`@ConcurrencyLimit(policy)\` | \`BLOCK\`; \`accessTimeout\` (7.1.1) bounds the wait |

Each failed attempt publishes a \`MethodRetryEvent\`. Self-invocation bypasses the proxy (lesson 2.4).`,
      },
      {
        title: 'Spring Kafka 4.2 consumers',
        md: `\`\`\`java
@Bean
DefaultErrorHandler errorHandler(KafkaTemplate<Object, Object> template) {
    var recoverer = new DeadLetterPublishingRecoverer(template);   // <topic>-dlt, same partition
    var backOff = new ExponentialBackOff(1_000, 2.0);
    backOff.setMaxElapsedTime(60_000);                               // keep well below max.poll.interval.ms
    var handler = new DefaultErrorHandler(recoverer, backOff);
    handler.addNotRetryableExceptions(InvalidPhoneNumberException.class);
    return handler;
}
\`\`\`

\`\`\`properties
spring.kafka.consumer.value-deserializer=org.springframework.kafka.support.serializer.ErrorHandlingDeserializer
spring.kafka.consumer.properties.spring.deserializer.value.delegate.class=org.springframework.kafka.support.serializer.JacksonJsonDeserializer
spring.kafka.consumer.properties.spring.json.value.default.type=in.rasoirush.notification.OrderPlaced
spring.kafka.producer.properties.spring.json.add.type.headers=false
spring.kafka.listener.ack-mode=record           # default BATCH
spring.kafka.template.observation-enabled=true  # default false: no traceparent header
spring.kafka.listener.observation-enabled=true  # default false
\`\`\`

| Setting | Default |
|---|---|
| \`DefaultErrorHandler\` back-off | \`FixedBackOff(0, 9)\`: 10 instant attempts, then log and skip |
| \`@RetryableTopic\` | 3 attempts, 1 s fixed back-off, then \`<topic>-dlt\`; \`ALWAYS_RETRY_ON_ERROR\`; with exponential back-off the retry topics carry the delay (\`-retry-1000\`, lesson 10.4) |
| \`spring.kafka.retry.topic.enabled\` | \`false\`; \`attempts=3\`, \`backoff.delay=1s\`, \`backoff.max-delay=30s\` |
| container poll timeout, shutdown timeout | 5 s, 10 s |`,
      },
      {
        title: 'Kafka 4.4 client defaults that matter',
        md: `| Producer | Default | Why it matters |
|---|---|---|
| \`acks\` | \`all\` | the leader waits for in-sync replicas |
| \`enable.idempotence\` | \`true\` | broker drops duplicate retried batches |
| \`max.in.flight.requests.per.connection\` | 5 | the most idempotence allows while keeping order |
| \`retries\`, \`delivery.timeout.ms\` | \`Integer.MAX_VALUE\`, 120 s | the send fails after 2 minutes, not after N tries |
| \`linger.ms\`, \`batch.size\` | 5 ms, 16 KB | small batching delay by default |

| Consumer | Default | Why it matters |
|---|---|---|
| \`auto.offset.reset\` | \`latest\` | a new group skips old records |
| \`enable.auto.commit\` | \`true\` in the client | Spring's container turns it off and commits itself |
| \`max.poll.records\` / \`max.poll.interval.ms\` | 500 / 5 min | slow batches trigger a rebalance |
| \`session.timeout.ms\` / \`heartbeat.interval.ms\` | 45 s / 3 s | how fast a dead consumer is noticed |
| \`isolation.level\` | \`read_uncommitted\` | set \`read_committed\` with transactional producers |
| \`group.protocol\` | \`classic\` | \`consumer\` opts into the KIP-848 protocol |`,
      },
      {
        title: 'Outbox, inbox and saga in SQL',
        md: `The statements behind lessons 11.5 and 11.6, for PostgreSQL. Each one runs inside the local transaction of the service that owns the table, and each one is safe to repeat.

\`\`\`sql
-- relay: one batch per transaction; mark only after the broker's ack
select id, event_id, aggregate_id, event_type, payload from outbox
 where published_at is null order by id limit 100 for update skip locked;
update outbox set published_at = now() where id = any(:ids);
create index outbox_pending on outbox (id) where published_at is null;

-- inbox: in the same transaction as the side effect; 0 rows = duplicate, skip
insert into inbox (consumer, event_id) values ('inventory', :eventId) on conflict do nothing;

-- saga: every transition is conditional; 0 rows = duplicate or stale message
update saga set state = 'COMPENSATING', updated_at = now()
 where order_id = :orderId and state = 'STOCK_RESERVED';
-- sweeper: sagas past their deadline
select order_id from saga where state = 'PAYMENT_PENDING' and deadline < now();
\`\`\``,
      },
    ],
  },
];

export default {
  id: 'm11',
  num: 11,
  phase: 4,
  title: 'Microservices architecture and patterns',
  intro:
    'On a busy evening PaySetu\'s UPI switch slowed down. The gateway, order-service and payment-service each retried, the extra load kept PaySetu slow, and Ananya was charged ₹120 for a ₹60 order. This module turns that incident into a design. You decide when a modular monolith beats microservices and enforce its boundaries with Spring Modulith 2.2, move events through a publication registry to Kafka, and put a Spring Cloud Gateway 5.1 edge in front. Then you add timeouts, one retry layer, breakers and bulkheads, make writes safe with idempotency keys and an outbox, keep orders consistent with a saga, and follow each order across services with distributed traces. Every lesson builds on recorded runs, and the lab *The place-order saga* and the phase checkpoint prove the design under injected failures.',
  objectives: [
    'Choose between a monolith, a modular monolith and microservices for a given team, and enforce module boundaries with `ApplicationModules.verify()` and module tests.',
    'Connect modules and services with events through Spring Modulith\'s publication registry and Kafka externalisation, and evolve event payloads without breaking consumers.',
    'Put a Spring Cloud Gateway 5.1 edge in front of the services with routes, filters, token relay and shared rate limits, and choose configuration and discovery for Kubernetes.',
    'Protect every call with timeouts, one retry layer with back-off and jitter, circuit breakers, bulkheads and load shedding, using Resilience4j 2.4 and Framework 7\'s `@Retryable` and `@ConcurrencyLimit`.',
    'Remove dual writes with a transactional outbox and an inbox, and make payment requests idempotent from the app to PaySetu.',
    'Design an orchestrated saga with compensations, deadlines and a sweeper, and explain why two-phase commit does not fit.',
    'Trace one request across HTTP and Kafka with Micrometer Tracing and OpenTelemetry, choose a sampling strategy, and choose between Boot\'s starter and the Java agent.',
  ],
  lessons: [l11_1, l11_2, l11_3, l11_4, l11_5, l11_6, l11_7],
  quiz,
  closing: {
    type: 'checkpoint',
    id: 'cp-m11',
    title: 'Checkpoint: Testing, integration and microservices',
    minutes: 60,
    steps: [
      {
        title: 'Mixed test',
        minutes: 15,
        kind: 'mixed-quiz',
        from: ['m09', 'm10', 'm11'],
        count: 15,
        body: 'Fifteen questions drawn from testing, HTTP clients and Kafka, and this module, interleaved: about one minute each, the pace of a technical screen. Commit to each answer before revealing it, aim for 12 or more, and turn every miss into a card with **Make a card**.',
      },
      {
        title: 'Practical: Make an inconsistent order flow consistent',
        minutes: 35,
        kind: 'practical',
        body: 'A provided order flow publishes events with a dual write, retries payments without idempotency keys and never compensates. Under injected failures (a relay crash, a duplicate delivery and a payment timeout) it double-charges and loses stock. Write the failing tests first, then fix the flow with an outbox, an idempotent consumer, an idempotency key and a compensating step until the tests and the verify script pass. Read the brief and the checklist before you start, and open the model solution only after your attempt.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'On a busy evening PaySetu slowed down, every layer retried, and Ananya was charged ₹120 for a ₹60 order. Walk me through what went wrong, then redesign the place-order flow so it cannot happen again: the calls and their timeouts, retries and breakers, idempotency, events, the saga and its compensations, and how you would prove the fix with tests and traces.',
      points: [
        'Names the mechanism: a read timeout is an unknown outcome, not a failure; three retrying layers turned one request into up to 27 calls and kept PaySetu slow; nothing tied the attempts together.',
        'Timeouts on every client derived from the checkout budget; one retry layer next to PaySetu with back-off, jitter and a retry budget; a breaker that counts slow calls and ignores declines; a concurrency limit.',
        'An `Idempotency-Key` created once per payment, claimed in a committed insert, answered with replay, 409 or 422, and passed on to PaySetu.',
        'An outbox for `OrderPlaced` and the saga\'s commands, and consumers that deduplicate by event ID in the same transaction as their work.',
        'An orchestrated saga: reserve stock, capture payment as the pivot, then confirm and notify; release and refund as idempotent compensations; deadlines with a sweeper; late captures refunded.',
        'Proof: WireMock tests for timeouts and retries, a chaos script (relay crash, duplicate, payment timeout) asserting one charge per order and consistent stock, and one trace per order showing every retry.',
        'Operations: alerts on breaker state, stuck sagas, outbox age and payments per order above one, plus a daily reconciliation with PaySetu.',
      ],
      model:
        'The root cause was a read timeout treated as a failure. order-service waited one second, PaySetu took one and a half, and the retry looked like a new payment, so PaySetu collected twice. It got worse because the gateway, order-service and payment-service all retried: one customer request could become 27 calls to a provider that was already slow, and the extra load kept it slow. I would fix it at each layer. Every client gets connect and read timeouts derived from the checkout budget, because Boot sets none. Only payment-service retries PaySetu, at most twice, with exponential back-off, jitter and a retry budget, and only on unavailability, never on a decline. A circuit breaker sized to real traffic counts slow calls and ignores declines, and a concurrency limit keeps PaySetu from holding every thread. Then idempotency: the app creates one `Idempotency-Key` per payment and reuses it on every retry. payment-service claims the key in a committed insert, replays the stored response, answers 409 while the first attempt runs and 422 if the request differs, and passes the same key to PaySetu so the provider deduplicates too. Order placement writes `OrderPlaced` to an outbox in the same transaction, and consumers deduplicate by event ID. The flow itself becomes an orchestrated saga in order-service: reserve stock, capture payment as the pivot, then confirm and send the SMS. A decline or a passed deadline releases the stock and cancels the order; a capture that arrives after cancellation is refunded with the order ID as the key, and a sweeper ends stuck sagas. To prove it, I would write WireMock tests that delay PaySetu past the timeout, run a chaos script that crashes the relay, duplicates a reply and times out a payment, and assert one capture per order and consistent stock. One trace per order would show every retry. Finally I would alert on breaker state, stuck sagas, outbox age and more than one payment per order, and reconcile with PaySetu every night.',
    },
  },
  summary: `Distribution buys independent deploys and scaling, and costs partial failure, no ACID across services, and an operations bill for every service. This module's patterns make that trade safe.

- **11.1** Start with a modular monolith. \`ApplicationModules.verify()\` rejects cycles, internal access and undeclared dependencies; extract a module only for a named reason.
- **11.2** \`@ApplicationModuleListener\` runs after the commit; the JDBC registry writes one row per listener in the business transaction; resubmit \`FAILED\`, alert on \`ABANDONED\`, evolve payloads additively.
- **11.3** Gateway 5.1 uses \`server-webmvc\` or \`server-webflux\` starters; share rate-limit buckets across replicas, set \`trusted-proxies\`, and on Kubernetes use DNS and ConfigMaps.
- **11.4** Timeouts first, one retry layer with jitter and a budget, breakers that ignore business errors, bulkheads, and 503 for load shedding.
- **11.5** An outbox ends dual writes, an inbox absorbs duplicates, and an \`Idempotency-Key\` from the app to PaySetu stops double charges.
- **11.6** No 2PC across services: an orchestrated saga with compensations, a pivot, deadlines and a sweeper.
- **11.7** \`traceparent\` over HTTP and Kafka, Boot's builders and Kafka observations switched on, parent-based head sampling and tail sampling in the Collector.

| Situation | Choose |
|---|---|
| One team, boundaries still moving | modular monolith with \`verify()\` in CI |
| Side effects after a module's commit | \`@ApplicationModuleListener\` with the JDBC registry |
| Publish an event when an order commits | outbox and a relay (polling or CDC) |
| A consumer sees duplicates | inbox keyed by event ID, same transaction |
| Payment POST retried after a timeout | \`Idempotency-Key\`, claimed before the work, passed to PaySetu |
| A dependency is down or slow | timeout, breaker, bulkhead and an honest fallback |
| Several services must agree on an order | orchestrated saga with compensations |
| "Which hop is slow?" | one trace per order, tail sampling for errors and slow traces |

#### Top traps

1. Retrying in every layer: 27 calls for one request.
2. Retrying a payment POST without an idempotency key.
3. \`kafkaTemplate.send\` inside \`@Transactional\`: ghost or lost events.
4. Marking outbox rows before the broker's acknowledgement.
5. Waiting states without deadlines, and late replies ignored.
6. \`RestClient.create\` and Kafka observations left off: broken traces.`,
  cheatsheets,
  refs: [
    { title: 'Spring Modulith reference documentation', url: 'https://docs.spring.io/spring-modulith/reference/' },
    { title: 'Spring Cloud Gateway reference documentation', url: 'https://docs.spring.io/spring-cloud-gateway/reference/' },
    { title: 'Spring Framework reference: resilience features', url: 'https://docs.spring.io/spring-framework/reference/core/resilience.html' },
    { title: 'Resilience4j documentation', url: 'https://resilience4j.readme.io/docs' },
    { title: 'Micrometer Tracing reference documentation', url: 'https://docs.micrometer.io/tracing/reference/' },
  ],
};
