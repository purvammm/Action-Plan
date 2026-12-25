// M10 · Calling services: HTTP clients and Kafka
// Each lesson lives in its own file (m10-l10-1.mjs ... m10-l10-4.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l10_1 from './m10-l10-1.mjs';
import l10_2 from './m10-l10-2.mjs';
import l10_3 from './m10-l10-3.mjs';
import l10_4 from './m10-l10-4.mjs';

const quiz = [
  {
    id: 'm10-q01',
    type: 'single',
    prompt: 'You are writing a new Spring MVC service on Boot 4.2 that calls inventory-service synchronously, with virtual threads switched on. Which client do you choose?',
    options: [
      { text: '`RestClient`, or an HTTP interface client backed by it', correct: true, why: 'The fluent, synchronous client of Framework 6.1 and later; with virtual threads, a blocking call parks only a cheap thread (lessons 10.1 and 10.2).' },
      { text: '`RestTemplate`, because the team knows it', correct: false, why: 'It has been deprecated for removal since Framework 7.1, and Boot\'s `RestTemplateBuilder` since Boot 4.2.0; new code should not add to the migration.' },
      { text: '`WebClient` with `.block()` after every call', correct: false, why: 'That pulls Reactor and a second threading model into a blocking service for no benefit. `WebClient` fits reactive services and streaming.' },
      { text: 'The JDK `HttpClient` directly, with Jackson by hand', correct: false, why: 'It works, but you rebuild converters, status handling, observations and Boot\'s configuration that `RestClient` already gives you on top of the same library.' },
    ],
  },
  {
    id: 'm10-q02',
    type: 'single',
    prompt: 'order-service runs with `spring.http.clients.connect-timeout=1s` and `spring.http.clients.read-timeout=500ms` on the JDK client. A call goes to a host that silently drops packets. When does it fail, according to the recorded run?',
    options: [
      { text: 'After about 0.5 s, because Spring applies the JDK client\'s read timeout to the whole exchange, connection included', correct: true, why: 'Recorded: `ResourceAccessException after 0.5 s`, caused by `HttpTimeoutException`. Only the client with a 4 s read timeout showed the 1 s `HttpConnectTimeoutException`.' },
      { text: 'After about 1 s, the connect timeout', correct: false, why: 'That needs a read timeout longer than the connect timeout, as the recorded per-client override had.' },
      { text: 'After 1.5 s, the sum of both timeouts', correct: false, why: 'The timeouts do not add up; the first deadline to expire wins.' },
      { text: 'After about two minutes, the Linux TCP limit', correct: false, why: 'That happens with no timeouts at all, which is Boot\'s default.' },
    ],
  },
  {
    id: 'm10-q03',
    type: 'multi',
    prompt: 'Which statements about `RestClient` status handling in Framework 7.1 are true? Select all that apply.',
    options: [
      { text: 'Without your own handlers, `retrieve()` throws `HttpClientErrorException` for 4xx and `HttpServerErrorException` for 5xx.', correct: true, why: 'Both extend `RestClientResponseException`, with subclasses for the common statuses such as `HttpClientErrorException$NotFound`.' },
      { text: '`exchange()` runs the builder\'s `defaultStatusHandler`s.', correct: false, why: '`exchange()` runs no status handlers: the recorded 503 came back as `Unavailable[retryAfter=5]`.' },
      { text: 'A request\'s own `onStatus` handlers run before the builder\'s default handlers.', correct: true, why: 'Per-request handlers, then default handlers, then the built-in one; the first that matches handles the response.' },
      { text: 'The `ResponseErrorHandler` variants of `onStatus` and `defaultStatusHandler` are deprecated for removal.', correct: true, why: 'Use the predicate-and-`ErrorHandler` forms instead.' },
      { text: 'A read timeout surfaces as `HttpServerErrorException.GatewayTimeout`.', correct: false, why: 'No HTTP response exists, so it is a `ResourceAccessException` wrapping the I/O error.' },
    ],
  },
  {
    id: 'm10-q04',
    type: 'match',
    prompt: 'Match each recorded outcome to its cause.',
    pairs: [
      { left: '`HttpClientErrorException$NotFound`', right: '`retrieve()` received a 404 and no handler matched it' },
      { left: '`OutOfStockException`', right: 'An `onStatus` or group handler mapped inventory\'s 409 problem detail' },
      { left: '`ResourceAccessException` caused by `HttpTimeoutException`', right: 'The read timeout expired' },
      { left: '`IllegalArgumentException: URI with undefined scheme`', right: 'A client with no base URL called a relative URI' },
      { left: 'A plain-body interface method returned `null`', right: '`NotFoundRestClientAdapterDecorator` applied to the whole group' },
    ],
    why: 'Each exception points to a layer: status handling, your own error mapping, the HTTP library, configuration, or a proxy decorator. Knowing the layer tells you where to fix it.',
  },
  {
    id: 'm10-q05',
    type: 'single',
    prompt: 'Two HTTP interfaces for inventory-service and one for PaySetu are imported with `@ImportHttpServices(types = {...})` and no `group` attribute. What is wrong?',
    options: [
      { text: 'All three join the `default` group and share one `RestClient`, so they share one base URL, timeouts and error mapping', correct: true, why: 'A group is one remote service. Use `group = "inventory"` and `group = "paysetu"`, each with its own `spring.http.serviceclient.<group>.*`.' },
      { text: 'Nothing: each interface gets its own `RestClient` automatically', correct: false, why: 'Interfaces in a group share the group\'s client.' },
      { text: 'Start-up fails, because `group` is mandatory', correct: false, why: 'It defaults to `default`, which is why the mistake is silent.' },
    ],
  },
  {
    id: 'm10-q06',
    type: 'short',
    prompt: 'Which property makes every request of the `inventory` HTTP service group carry its API version in the `API-Version` header? Give the full key.',
    accept: ['spring.http.serviceclient.inventory.apiversion.insert.header', 'spring.http.serviceclient.inventory.apiversion.insert.header=API-Version', '/^spring\\.http\\.serviceclient\\.inventory\\.apiversion\\.insert\\.header(\\s*[=:]\\s*API-Version)?$/i'],
    answer: '`spring.http.serviceclient.inventory.apiversion.insert.header=API-Version`, together with `apiversion.default` for the version itself.',
    why: 'Boot builds an `ApiVersionInserter` from the `insert.*` keys (header, query parameter, path segment or media-type parameter); a method can still override the version with `version = "2"`.',
  },
  {
    id: 'm10-q07',
    type: 'single',
    prompt: 'You must prove that `InventoryClient` gives up after its 2 s read timeout when inventory-service stalls. Which test does that?',
    options: [
      { text: 'A `@SpringBootTest` with WireMock and `withFixedDelay(3000)`', correct: true, why: 'WireMock is a real server, so the real HTTP library times out: recorded `ResourceAccessException after 2.0 s`.' },
      { text: '`@AutoConfigureMockRestServiceServer` with a response creator that sleeps for 3 s', correct: false, why: 'The mock replaces the request factory, so nothing can time out: the recorded call passed after 3.0 s.' },
      { text: '`@RestClientTest` for the interface', correct: false, why: 'It imports no HTTP service client auto-configuration, and it uses the same mock server.' },
      { text: 'A unit test that calls the proxy with Mockito', correct: false, why: 'Mocking the interface tests the caller, not the client\'s HTTP behaviour.' },
    ],
  },
  {
    id: 'm10-q08',
    type: 'order',
    prompt: 'Put the journey of one `OrderPlaced` record in order, from `KafkaTemplate` to a committed offset.',
    items: [
      'order-service calls `kafka.send("order-events", orderId, event)`',
      'The client hashes the key to choose the partition and adds the record to a batch',
      'The batch leaves after `linger.ms` or when it is full',
      'The leader appends the record at the next offset, and the in-sync replicas copy it (`acks=all`)',
      'The group member that owns the partition polls the record',
      'The listener method processes it on the consumer thread',
      'The container commits the next offset for the group',
    ],
    why: 'Each step has a failure mode from this module: a future nobody checks, a bad key choice, batching delay, under-replicated topics, rebalances that move partitions, slow listeners, and crashes before the commit that cause redelivery.',
  },
  {
    id: 'm10-q09',
    type: 'single',
    prompt: 'In the recorded run, Ananya\'s orders `RR-PNQ-2027-000123` and `RR-PNQ-2027-000126` landed in partitions 2 and 1. What follows?',
    options: [
      { text: 'Events of each order stay in order, but the two orders may be processed in either order', correct: true, why: 'The key is the order ID, so each order has its own partition and sequence; Kafka gives no order across partitions.' },
      { text: 'The partitioner is broken: one customer\'s records must share a partition', correct: false, why: 'The key is the order ID, not the customer. Keying by customer would order per customer, at the risk of hot partitions.' },
      { text: 'notification-service will receive the second order before the first', correct: false, why: 'It may or may not; nothing orders records across partitions.' },
    ],
  },
  {
    id: 'm10-q10',
    type: 'multi',
    prompt: 'Which statements fit the events-or-HTTP decision for Rasoi Rush? Select all that apply.',
    options: [
      { text: 'Stock reservation is an HTTP call, because checkout cannot continue without the answer.', correct: true, why: 'The caller needs a yes or no now; an event would only tell it later.' },
      { text: 'The order SMS is an event, so a slow SMS provider never delays checkout.', correct: true, why: 'order-service publishes `OrderPlaced` and moves on; notification-service catches up from its offset.' },
      { text: 'Events remove the need for idempotent consumers.', correct: false, why: 'Delivery is at least once, so duplicates are normal.' },
      { text: 'A loyalty service added later can process past orders by starting its group at `earliest`.', correct: true, why: 'Retention keeps events after they are read; a new group with `earliest` replays them.' },
    ],
  },
  {
    id: 'm10-q11',
    type: 'single',
    prompt: 'A listener throws on one record every time. The application declares no `CommonErrorHandler` bean. What happens with Spring Kafka 4.2?',
    options: [
      { text: 'Ten attempts with no delay, then the record is logged and skipped', correct: true, why: '`DefaultErrorHandler` with `FixedBackOff(0, 9)` and a logging recoverer: the SMS is lost unless you add a dead-letter recoverer.' },
      { text: 'The record goes to `order-events-dlt` after three attempts', correct: false, why: 'A DLT needs a `DeadLetterPublishingRecoverer` or `@RetryableTopic`; neither is configured by default.' },
      { text: 'The container stops', correct: false, why: 'Listener exceptions are handled by the error handler; the container keeps running.' },
      { text: 'It is retried indefinitely, blocking the partition', correct: false, why: 'That needs `FixedBackOff.UNLIMITED_ATTEMPTS`, or a poison pill without `ErrorHandlingDeserializer`.' },
    ],
  },
  {
    id: 'm10-q12',
    type: 'match',
    prompt: 'Match each notification-service failure to the handling the recorded runs used for it.',
    pairs: [
      { left: 'Truncated JSON on the topic', right: '`ErrorHandlingDeserializer`, then straight to the DLT with the original bytes' },
      { left: 'SMS provider returns 503 twice, then recovers', right: 'Retried with back-off; the third attempt succeeds' },
      { left: 'Provider outage longer than all retries', right: 'Dead-letter topic after the last attempt' },
      { left: 'Invalid phone number', right: 'Not retryable: one attempt, then the DLT' },
      { left: 'The same event delivered twice', right: '`processed_event` insert affects 0 rows, so the SMS is skipped' },
    ],
    why: 'Sort failures by whether time can fix them. Transient ones get retries, permanent ones go to the DLT at once, and duplicates are absorbed by idempotent processing rather than by error handling.',
  },
  {
    id: 'm10-q13',
    type: 'short',
    prompt: 'notification-service records each processed event with `insert into processed_event (consumer, event_id) values (?, ?)`. Which PostgreSQL clause makes a duplicate insert affect 0 rows instead of failing?',
    accept: ['on conflict do nothing', '/^on\\s+conflict(\\s*\\([^)]*\\))?\\s+do\\s+nothing;?$/i'],
    answer: '`on conflict do nothing`, with a primary key on `(consumer, event_id)`.',
    why: 'The update count tells the listener whether the event is new (1) or a duplicate (0), inside the same transaction as the SMS row (recorded: naive 2 SMS, idempotent 1).',
  },
  {
    id: 'm10-q14',
    type: 'single',
    prompt: 'When is a Kafka share group (KIP-932) a better fit than a consumer group?',
    options: [
      { text: 'For order-insensitive work, such as sending SMS, that needs more parallel consumers than the topic has partitions', correct: true, why: 'Share consumers read partitions together and acknowledge each record; Spring Kafka has supported them fully since 4.1 on Kafka 4.2.' },
      { text: 'For per-order state changes that must stay in sequence', correct: false, why: 'Share groups give no ordering guarantee; keep consumer groups and keys for that.' },
      { text: 'To get exactly-once delivery without idempotent consumers', correct: false, why: 'Records can be redelivered after a lock expires or a release, so idempotency is still needed.' },
    ],
  },
];

export default {
  id: 'm10',
  num: 10,
  phase: 4,
  title: 'Calling services: HTTP clients and Kafka',
  intro:
    'Rasoi Rush is now several services, and they must talk. order-service asks inventory-service for stock before it confirms an order, and every placed order must reach notification-service, analytics and loyalty. On the Saturday the Gachibowli store opened, inventory-service slowed to 30 seconds during database maintenance; order-service had no timeouts, its threads all waited, and checkout stopped in every city. This module covers both integration styles with recorded runs on Boot 4.2.1, Spring for Apache Kafka 4.2.1 and Kafka 4.4.0: `RestClient` and its timeouts, declarative HTTP interface clients in groups, `KafkaTemplate` and `@KafkaListener`, and consumers that survive retries, poison pills and duplicates. The lab *HTTP interface client and Kafka* then wires order-service to inventory-service and notification-service and proves that a consumer outage loses nothing.',
  objectives: [
    'Call another service with `RestClient`, choose between `retrieve()` and `exchange()`, and map remote errors to domain exceptions at the client boundary.',
    'Set connect and read timeouts per downstream, explain Boot 4.2\'s defaults and HTTP library detection, and migrate a `RestTemplate` client.',
    'Declare HTTP interface clients, register them in `@ImportHttpServices` groups configured by `spring.http.serviceclient.*`, send client-side API versions, and test them with `MockRestServiceServer` and WireMock.',
    'Publish keyed events with `KafkaTemplate`, consume them with `@KafkaListener`, and reason about partitions, consumer groups, offsets and lag on KRaft Kafka 4.4.',
    'Decide between an HTTP call and an event for an interaction, and say what each costs.',
    'Make consumers reliable with `DefaultErrorHandler`, `@RetryableTopic`, dead-letter topics, `ErrorHandlingDeserializer` and idempotent processing keyed by event ID.',
  ],
  lessons: [l10_1, l10_2, l10_3, l10_4],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m10',
    title: 'Review: HTTP clients and Kafka',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m08', 'm09', 'm10'],
        count: 12,
        body: 'Twelve questions mixed from security, testing and this module. Commit to each answer before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M10 lesson with your lowest score and rebuild it from its recorded output. For 10.1, cover the right-hand side of the timeouts run and predict every duration, including the 2.0 s for Apache HttpClient. For 10.2, read the `[inventory]` lines of the interface run and explain where each header came from. For 10.3, predict the partition and consumer thread of each `sent` line before reading the listeners\' output. For 10.4, retell the crash-and-redelivery run step by step, and say why the naive group sent two SMS for each order. Finish with that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'Design how order-service places an order: it must reserve stock in inventory-service and make sure notification-service sends exactly one SMS. Walk me through the calls, the timeouts and what happens when each service is slow, down or fed bad data.',
      points: [
        'Reservation is a synchronous HTTP call because checkout needs the answer; notification is an `OrderPlaced` event because nobody should wait for SMS.',
        'The inventory client (`RestClient` or an HTTP interface group) has connect and read timeouts derived from checkout\'s budget, because Boot sets none.',
        'Errors are mapped at the boundary: 409 becomes "out of stock" (no retry), 5xx and timeouts become "unavailable" (retry later with an idempotency key).',
        'The event is keyed by order ID, the send result is checked, and the dual write of order row plus event is named as the outbox problem of lesson 11.5.',
        'The consumer is at-least-once and idempotent: event ID in a processed-event table in the same transaction as the SMS row.',
        'Failures are classified: `ErrorHandlingDeserializer` for poison pills, back-off or retry topics for transient errors, a watched DLT for the rest; plus client latency metrics and consumer lag alerts.',
      ],
      model:
        'Reserving stock needs an answer before I can confirm, so order-service calls inventory-service over HTTP through an HTTP interface client in an `inventory` group. Checkout has a 300 ms budget, so I set a 200 ms connect timeout and a read timeout of about 250 ms on that group; Boot sets none, and without them one slow inventory pod once stalled every checkout thread. I map errors in a group configurer: a 409 problem detail becomes `OutOfStockException` and the customer sees "only 2 left", while 5xx and timeouts become `InventoryUnavailableException`, retried later with the same idempotency key. Once the order is saved, I publish `OrderPlaced` keyed by order ID, so all events of one order stay in one partition; saving and publishing are two writes, which is why lesson 11.5 moves the event into an outbox. notification-service consumes it at least once, so it is idempotent: the event ID goes into `processed_event` in the same transaction as the SMS row, and a duplicate inserts nothing and is skipped. A truncated message must not stop the partition, so I wrap the deserialiser in `ErrorHandlingDeserializer`; provider outages go through retry topics with back-off; invalid phone numbers go straight to the DLT, which alerts the on-call person. Finally I watch `http.client.requests` latency for inventory and consumer lag for notification-service, and I test the timeouts with WireMock, not with a mock request factory.',
    },
  },
  summary: `Services talk in two ways. A **request** (HTTP) when the caller needs the answer to continue; an **event** (Kafka) when something happened and others react in their own time. Both fail, so every call and every listener is written for the failure first.

- **RestClient (10.1):** inject Boot's prototype builder and build the client once; \`retrieve()\` runs status handlers, \`exchange()\` runs none; map remote errors to domain exceptions at the boundary; Boot sets **no timeouts**, so set connect and read per downstream; Apache HttpClient 5 allows 5 connections per route; \`RestTemplate\` is deprecated for removal in Framework 7.1.
- **HTTP interface clients (10.2):** \`@HttpExchange\` interfaces become proxies over \`RestClient\`; \`@ImportHttpServices\` groups are configured by \`spring.http.serviceclient.<group>.*\` and group configurers; clients pin their API version; mock servers test requests, WireMock tests timeouts.
- **Kafka basics (10.3):** keys choose partitions and order exists only within one; a group gives each partition to one consumer; new groups start at \`latest\`; wait for send futures; no JSON type headers.
- **Reliable consumers (10.4):** at-least-once by design; back-off plus a DLT recoverer, \`ErrorHandlingDeserializer\` for poison pills, retry topics for slow partners, idempotency by event ID in the same transaction.

| Situation | Choose |
|---|---|
| Checkout needs stock confirmed now | HTTP interface client, short read timeout, 409 mapped to a domain exception |
| SMS, analytics, loyalty after an order | \`OrderPlaced\` event keyed by order ID |
| Partner slow by contract (PaySetu) | its own client and timeout, off the customer's request path |
| Short glitches on ordered state changes | \`DefaultErrorHandler\` with back-off and a DLT |
| Slow partner, order does not matter | \`@RetryableTopic\` with back-off and a watched DLT |
| Any side effect in a consumer | processed-event row in the same transaction |

#### Top traps

1. No timeouts: Boot's defaults are \`null\`, and the JDK client waits indefinitely.
2. Testing timeouts with \`MockRestServiceServer\`: the mock cannot time out.
3. \`NotFoundRestClientAdapterDecorator\` turns 404 into \`null\` for every method of the group.
4. Events without keys lose per-order ordering.
5. Default \`DefaultErrorHandler\`: ten instant attempts, then the record is skipped.
6. No \`ErrorHandlingDeserializer\`: one bad record stops the partition and floods the log.
7. Deduplicating in memory, or in a different transaction from the side effect.`,
  cheatsheets: [
    {
      id: 'cs-http-clients',
      title: 'HTTP clients',
      intro: '`RestClient`, HTTP interface clients, timeouts, HTTP libraries, error handling, testing and the `RestTemplate` migration on Boot 4.2.1 and Spring Framework 7.1.1. Values marked "recorded" come from the M10 runs.',
      sections: [
        {
          title: 'RestClient essentials',
          md: `\`\`\`java
@Component
class InventoryClient {
    private final RestClient rest;

    InventoryClient(RestClient.Builder builder, @Value("\${inventory.base-url}") String baseUrl) {
        this.rest = builder.baseUrl(baseUrl)                       // prototype builder: yours alone
                .defaultHeader("X-Caller", "order-service")
                .requestInterceptor((req, body, exec) -> {
                    req.getHeaders().set("X-Correlation-Id", MDC.get("correlationId"));
                    return exec.execute(req, body);
                })
                .defaultStatusHandler(HttpStatusCode::is5xxServerError, (req, res) -> {
                    throw new InventoryUnavailableException(res.getStatusCode().value(),
                            res.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                })
                .build();                                           // once: thread-safe, owns the pool
    }

    StockLevel stock(String store, String sku) {
        return rest.get().uri("/stock/{store}/{sku}", store, sku)  // template: encoded, low-cardinality metrics
                .retrieve()
                .onStatus(s -> s.value() == 409, (req, res) -> { throw new OutOfStockException(sku); })
                .body(StockLevel.class);
    }
}
\`\`\`

| Call | Returns |
|---|---|
| \`retrieve().body(T.class)\` | body; 4xx and 5xx throw |
| \`retrieve().requiredBody(T.class)\` | body, never \`null\` (7.0.4) |
| \`retrieve().toEntity(T.class)\` | status, headers, body |
| \`retrieve().toBodilessEntity()\` | status and headers |
| \`body(new ParameterizedTypeReference<List<T>>() {})\` | generic bodies |
| \`exchange((req, res) -> ...)\` | anything; no status handlers run |`,
        },
        {
          title: 'Boot 4.2 properties',
          md: `\`\`\`properties
# All imperative clients (RestClient builders, HTTP service groups)
spring.http.clients.connect-timeout=1s          # default: none
spring.http.clients.read-timeout=500ms          # default: none (JDK client: whole-exchange deadline)
spring.http.clients.imperative.factory=jdk      # http-components | jetty | reactor | jdk | simple
spring.http.clients.redirects=dont-follow       # default: redirects are followed
spring.http.clients.ssl.bundle=paysetu

# One HTTP service group, for example "inventory"
spring.http.serviceclient.inventory.base-url=http://inventory-service:8082
spring.http.serviceclient.inventory.connect-timeout=1s
spring.http.serviceclient.inventory.read-timeout=2s
spring.http.serviceclient.inventory.default-header.X-Caller=order-service
spring.http.serviceclient.inventory.apiversion.default=1
spring.http.serviceclient.inventory.apiversion.insert.header=API-Version
\`\`\`

Group values fall back to \`spring.http.clients.*\`. Library detection order: Apache HttpClient 5, Jetty, Reactor Netty, JDK \`HttpClient\`, \`HttpURLConnection\`.`,
        },
        {
          title: 'HTTP interface clients',
          md: `\`\`\`java
@HttpExchange(accept = "application/json")
public interface InventoryClient {
    @GetExchange("/stock/{store}/{sku}")
    StockLevel stock(@PathVariable String store, @PathVariable String sku);

    @GetExchange(url = "/stock/{store}/{sku}", version = "2")
    StockLevelV2 stockV2(@PathVariable String store, @PathVariable String sku);

    @GetExchange("/stock/{store}/{sku}")
    Optional<StockLevel> findStock(@PathVariable String store, @PathVariable String sku);

    @PostExchange("/reservations")
    ResponseEntity<Reservation> reserve(@RequestBody ReservationRequest request,
            @RequestHeader("Idempotency-Key") String idempotencyKey);
}

@Configuration(proxyBeanMethods = false)
@ImportHttpServices(group = "inventory", types = InventoryClient.class)
class HttpClientsConfig {
    @Bean
    RestClientHttpServiceGroupConfigurer inventoryGroup() {
        return groups -> groups.filterByName("inventory").forEachGroup((group, client, proxyFactory) -> {
            client.defaultStatusHandler(s -> s.value() == 409, (req, res) -> { throw new OutOfStockException(); });
            proxyFactory.exchangeAdapterDecorator(NotFoundRestClientAdapterDecorator::new);  // whole group
        });
    }
}
\`\`\`

- Bean name: \`inventory#in.rasoirush.order.InventoryClient\` (recorded); no \`group\` means \`default\`.
- Order of configurers: Boot's properties, then all \`RestClientCustomizer\` beans, then yours.
- Without \`base-url\`: \`IllegalArgumentException: URI with undefined scheme\` on the first call.`,
        },
        {
          title: 'Timeouts and libraries',
          md: `| | JDK \`HttpClient\` | Apache HttpClient 5 |
|---|---|---|
| detected when | nothing better is on the classpath | \`httpclient5\` is present (first in order) |
| connect timeout | none unless set | 3 minutes unless set |
| read timeout | none unless set; Spring applies it to the whole exchange | none unless set; socket timeout between packets |
| pool | no per-host cap | **5 per route, 25 total**; waiting for a free connection times out after 3 minutes |
| recorded: 10 parallel 1-s calls | 1.0 s | 2.0 s (1.0 s with \`setMaxConnPerRoute(20)\`) |

\`\`\`java
ClientHttpRequestFactory factory = ClientHttpRequestFactoryBuilder.jdk()
        .build(HttpClientSettings.defaults().withTimeouts(Duration.ofSeconds(1), Duration.ofSeconds(4)));
ClientHttpRequestFactory pooled = ClientHttpRequestFactoryBuilder.httpComponents()
        .withConnectionManagerCustomizer(pool -> pool.setMaxConnPerRoute(20).setMaxConnTotal(50))
        .build();
\`\`\`

Rule: timeout above the downstream's p99, below your own budget; a black-holed host without a connect timeout costs about two minutes on Linux.`,
        },
        {
          title: 'Error handling',
          md: `| What happened | Exception | Usually |
|---|---|---|
| 4xx, no handler | \`HttpClientErrorException\` (\`$NotFound\`, \`$Conflict\`, ...) | map: 404 to empty, 409 or 422 to a domain exception; never retry |
| 5xx, no handler | \`HttpServerErrorException\` | map to "unavailable"; retry later if idempotent |
| timeout, refused, reset | \`ResourceAccessException\` | retriable; check the cause |
| body does not convert | \`RestClientException\` | a contract bug |

- Read an error body: \`e.getResponseBodyAs(ProblemDetail.class)\` on \`RestClientResponseException\`; inside \`onStatus\`, read \`response.getBody()\` yourself.
- Handler order: request \`onStatus\`, builder \`defaultStatusHandler\`, built-in.
- Retries, breakers and bulkheads go around the client (lesson 11.4); POST retries need an \`Idempotency-Key\`.`,
        },
        {
          title: 'Testing HTTP clients',
          md: `| Tool | Sees | Cannot see |
|---|---|---|
| \`MockRestServiceServer\` (\`@AutoConfigureMockRestServiceServer\` in \`@SpringBootTest\`) | URL, method, headers, JSON body, your error mapping | timeouts, pools, the real wire |
| WireMock (\`@EnableWireMock\`, \`\${wiremock.server.baseUrl}\`) | all of the above plus \`withFixedDelay\`, \`Fault.CONNECTION_RESET_BY_PEER\` | the real provider's quirks |
| \`@RestClientTest\` | \`RestClient.Builder\`-based beans | HTTP service groups (not imported) |
| contract test (lesson 9.4) | the agreed request and response shapes | runtime behaviour |

\`\`\`java
server.expect(requestTo("http://inventory-service:8082/stock/PNQ-BANER/RR-SKU-0042"))
      .andExpect(header("API-Version", "2"))
      .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));
wireMock.stubFor(get("/stock/HYD-GACHI/RR-SKU-0042").willReturn(okJson(json).withFixedDelay(3000)));
\`\`\``,
        },
        {
          title: 'Migrating from RestTemplate',
          md: `\`RestTemplate\` has been deprecated for removal since Framework 7.1 (removal planned for 8.0); Boot's \`RestTemplateBuilder\` and \`RestTemplateAutoConfiguration\` since Boot 4.2.0 (removal planned for 4.4.0); \`MockRestServiceServer.bindTo(RestTemplate)\` since 7.1.

> [!LEGACY]
> Step 1 keeps the old configuration; steps 2 and 3 remove it.
>
> \`\`\`java
> RestClient rest = RestClient.create(restTemplate);   // reuses factory, interceptors, converters, base URI, error handler
>
> // before: restTemplate.getForObject("/stock/{store}/{sku}", StockLevel.class, store, sku)
> rest.get().uri("/stock/{store}/{sku}", store, sku).retrieve().body(StockLevel.class);
>
> // before: restTemplate.exchange(url, HttpMethod.GET, null, new ParameterizedTypeReference<List<StockLevel>>() {})
> rest.get().uri(url).retrieve().toEntity(new ParameterizedTypeReference<List<StockLevel>>() {});
>
> // before: restTemplate.setErrorHandler(new InventoryErrorHandler())
> RestClient.builder().defaultStatusHandler(HttpStatusCode::isError, (req, res) -> {
>     throw new InventoryException(res.getStatusCode());
> });
> \`\`\``,
        },
      ],
    },
  ],
  refs: [
    { title: 'Spring Framework reference: REST clients and HTTP service clients', url: 'https://docs.spring.io/spring-framework/reference/integration/rest-clients.html' },
    { title: 'Spring Boot reference: calling REST services', url: 'https://docs.spring.io/spring-boot/reference/io/rest-client.html' },
    { title: 'Spring for Apache Kafka reference', url: 'https://docs.spring.io/spring-kafka/reference/index.html' },
    { title: 'Spring Boot reference: Apache Kafka support', url: 'https://docs.spring.io/spring-boot/reference/messaging/kafka.html' },
    { title: 'Apache Kafka 4.4 documentation: design', url: 'https://kafka.apache.org/44/design/design/' },
  ],
};
