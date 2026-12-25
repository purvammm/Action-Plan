// Lesson 10.1 · RestClient
export default {
  id: 'l10-1',
  num: '10.1',
  title: '`RestClient`',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l4-4', 'l3-2'],
  simple:
    'When order-service needs an answer from inventory-service, it sends an HTTP request and waits for the reply. `RestClient` is Spring\'s tool for writing that request in a few readable lines and turning the reply into Java objects. The hard part is the unhappy path: you decide what a "no", a broken service or a very slow answer means for your own service.',
  analogy: {
    text:
      'The owner of a kirana shop in Kothrud rings the wholesaler in Market Yard before promising a customer 40 packets of toned milk. A clear answer ("yes, 42 left" or "only 2") goes into the order book. A wrong number or a dead line means "try later", not "out of stock". And the shopkeeper decides how long to stay on hold, because the wholesaler never hangs up for them: with a queue of customers at the counter, five minutes on hold costs more than the sale.',
    limit:
      'The analogy breaks at scale: a shopkeeper makes one call at a time, while a service makes hundreds of calls at once over a shared pool of connections, so one slow wholesaler can stall every caller together.',
  },
  how: `#### What one call goes through

\`RestClient\` (Spring Framework 6.1 and later) is the synchronous HTTP client with a fluent API. A call such as \`rest.get().uri("/stock/{store}/{sku}", store, sku).retrieve().body(StockLevel.class)\` passes through four layers: request *interceptors* (\`ClientHttpRequestInterceptor\`, for example one that copies the correlation ID from the MDC into \`X-Correlation-Id\`), a \`ClientHttpRequestFactory\` that wraps the real HTTP library, the *status handlers* that decide whether the response is an error, and the \`HttpMessageConverter\`s that turn JSON into your record (Jackson 3's \`JacksonJsonHttpMessageConverter\` in Boot 4).

Boot 4.2's \`RestClientAutoConfiguration\` registers a **prototype-scoped** \`RestClient.Builder\` bean. Each injection point gets a fresh builder, already holding the message converters, the detected request factory, the timeouts from \`spring.http.clients.*\`, every \`RestClientCustomizer\` bean and, with Actuator, an observation registry that produces the \`http.client.requests\` metric. Because the builder is a prototype, \`baseUrl\` set in \`InventoryClient\` never leaks into the PaySetu client. Build the \`RestClient\` once, in the constructor: it is thread-safe, and it owns the connection pool you want to reuse.

{{diagram:l10-1-call-path}}

#### retrieve() or exchange()

\`retrieve()\` returns a \`ResponseSpec\`: \`body(Class)\`, \`body(ParameterizedTypeReference)\` for generic types, \`requiredBody\` (7.0.4, fails on an empty body), \`toEntity\` when you need the status and headers, and \`toBodilessEntity\`. Status handlers run in a fixed order: the request's own \`onStatus\` handlers, then the builder's \`defaultStatusHandler\`s, then a built-in handler that throws \`HttpClientErrorException\` for 4xx and \`HttpServerErrorException\` for 5xx. Both extend \`RestClientResponseException\`, have subclasses for the common statuses (\`HttpClientErrorException$NotFound\` in the run, \`$Conflict\`, \`$TooManyRequests\`, \`HttpServerErrorException$ServiceUnavailable\`) and can read the error body with \`getResponseBodyAs(ProblemDetail.class)\`. Failures below HTTP (refused connections, timeouts, resets) become \`ResourceAccessException\`.

\`exchange((request, response) -> ...)\` hands you the raw response with a \`bodyTo\` method and runs **no** status handlers. A 503 arrives as an ordinary value, and the response is closed when your function returns. Use it when every status has a meaning of its own, and return a sealed result type so the compiler makes callers handle each case.

| Tool | Runs for | Good for |
|---|---|---|
| \`retrieve().body()\` | 2xx only; errors throw | the common call |
| \`onStatus(predicate, handler)\` | one request | mapping a remote error to a domain exception |
| \`defaultStatusHandler(predicate, handler)\` | every \`retrieve()\` of this client | one rule per downstream, such as 5xx means "unavailable" |
| \`exchange(function)\` | every status; no handlers | statuses that are normal answers, sealed results |

#### Error mapping at the boundary

Translate the remote service's failures into your own vocabulary inside the client class, so the rest of order-service never sees HTTP. Inventory's 409 \`insufficient-stock\` problem detail becomes \`OutOfStockException\`: a business "no" that must never be retried. A 503 with \`Retry-After\` becomes \`InventoryUnavailableException\`: retriable, later, by the resilience layer of lesson 11.4. An \`onStatus\` handler receives the raw \`ClientHttpResponse\`, so read the RFC 9457 body yourself; the recorded client uses Boot's \`JsonMapper\` for that. Framework 7.1 deprecates for removal the \`ResponseErrorHandler\`-based variants of \`onStatus\` and \`defaultStatusHandler\`, together with \`ResponseErrorHandler\` and \`DefaultResponseErrorHandler\`; use the predicate-and-handler forms.

#### Timeouts and the HTTP library

A call has two waits. The **connect timeout** bounds the TCP handshake; without one, a host that silently drops packets costs the operating system's own limit, about two minutes on Linux. The **read timeout** bounds the wait for the answer. Boot sets neither by default: \`HttpClientSettings.defaults()\` leaves both \`null\`, so each library's default applies, and the JDK \`HttpClient\` then waits indefinitely (the recorded call waited the full 3 seconds; on the Saturday of the incident it would have waited 30). Set them globally with \`spring.http.clients.connect-timeout\` and \`spring.http.clients.read-timeout\`, and override per client with \`ClientHttpRequestFactoryBuilder.jdk().build(HttpClientSettings.defaults().withTimeouts(...))\`. With the JDK client, Spring applies the read timeout as a deadline for the whole exchange, connection included: the recorded call to a black-holed address failed at the 500 ms read timeout, before the 1 s connect timeout.

Boot detects the library in this order: Apache HttpClient 5, Jetty, Reactor Netty, the JDK \`HttpClient\`, and finally \`HttpURLConnection\` (\`simple\`). Adding a jar can therefore change the client of every auto-configured builder; pin it with \`spring.http.clients.imperative.factory\`.

| Library | Connection pool | When |
|---|---|---|
| JDK \`HttpClient\` | no per-host cap; HTTP/2 | the default choice; no extra jar |
| Apache HttpClient 5 | **5 per route, 25 in total** (recorded: 10 parallel calls took 2.0 s) | tuning knobs; raise \`setMaxConnPerRoute\` |
| Jetty client | configurable | already using Jetty |
| Reactor Netty | shared event loop | WebFlux is on the classpath |

#### RestTemplate and WebClient in 2026

\`RestTemplate\` has been deprecated for removal since Framework 7.1 (removal planned for 8.0), and Boot's \`RestTemplateBuilder\` since Boot 4.2.0 (removal planned for 4.4.0). Migrate in three steps: wrap the configured template with \`RestClient.create(restTemplate)\`, which reuses its request factory, interceptors, converters, base URI and error handler; rewrite call sites (\`getForObject\` becomes \`get().uri(...).retrieve().body(...)\`); then replace the \`ResponseErrorHandler\` with status handlers. Watch the HTTP library while you do it: a bare \`new RestTemplate()\` uses \`HttpURLConnection\`, while \`RestClient.create()\` picks the JDK \`HttpClient\`, which can change behaviour at the HTTP level. \`WebClient\` (spring-webflux, \`spring-boot-starter-webclient\`) returns \`Mono\` and \`Flux\`; choose it in a WebFlux service, for streaming responses, or inside reactive pipelines. In a Spring MVC service with virtual threads (\`spring.threads.virtual.enabled=true\`, lesson 1.7), a blocking \`RestClient\` call parks only a cheap virtual thread, so you get the concurrency without reactive code.`,
  diagrams: [
    {
      id: 'l10-1-call-path',
      type: 'flow',
      title: 'One RestClient call from order-service to inventory-service',
      desc:
        'InventoryClient in order-service calls RestClient with a URI template. The RestClient applies default headers and an interceptor that adds X-Correlation-Id, then hands the request to the request factory, here the JDK HttpClient with its connect and read timeouts, which sends it over the network to inventory-service. The response comes back to the status handlers: per-request onStatus handlers first, then default status handlers, then the built-in handler. A 2xx response goes on to the Jackson message converters and becomes a StockLevel record; an error status becomes an exception such as OutOfStockException or HttpClientErrorException.',
      cols: 3,
      rows: 3,
      cellW: 190,
      nodes: [
        { id: 'client', label: 'InventoryClient', sub: 'order-service', kind: 'service', at: [0, 0] },
        { id: 'rest', label: 'RestClient', sub: 'headers, interceptors', kind: 'box', at: [1, 0] },
        { id: 'factory', label: 'Request factory', sub: 'JDK HttpClient, timeouts', kind: 'box', at: [2, 0] },
        { id: 'inv', label: 'inventory-service', sub: 'GET /stock/{store}/{sku}', kind: 'service', at: [2, 1] },
        { id: 'status', label: 'Status handlers', sub: 'onStatus, default, built-in', kind: 'box', at: [1, 1] },
        { id: 'conv', label: 'Converters', sub: 'Jackson 3', kind: 'box', at: [0, 1] },
        { id: 'body', label: 'StockLevel', sub: 'a record', kind: 'note', at: [0, 2] },
        { id: 'err', label: 'Exception', sub: 'OutOfStock..., HttpClientError...', kind: 'danger', at: [1, 2] },
      ],
      edges: [
        { from: 'client', to: 'rest', style: 'call' },
        { from: 'rest', to: 'factory', style: 'call' },
        { from: 'factory', to: 'inv', label: 'HTTP', style: 'call' },
        { from: 'inv', to: 'status', style: 'back' },
        { from: 'status', to: 'conv', style: 'call' },
        { from: 'conv', to: 'body', label: '2xx', style: 'call' },
        { from: 'status', to: 'err', label: '4xx, 5xx', style: 'call' },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs. In the first, order-service\'s `InventoryClient` calls an inventory-service stand-in over a real socket (Tomcat in the same JVM, so one build is enough) and meets a 200, a 404 problem detail, a 409, a 503 and an `exchange()` call. The second measures timeouts: Boot defaults, global properties, a per-client override, and three HTTP libraries under ten parallel calls. The third, marked legacy, migrates a 2019 `RestTemplate` client.',
    tabs: [
      { label: 'RestClient against inventory', example: 'm10/l10-1/rest-client' },
      { label: 'Timeouts and the HTTP library', example: 'm10/l10-1/timeouts' },
      { label: 'Migrating from RestTemplate', example: 'm10/l10-1/rest-template-migration', legacy: true },
    ],
    after:
      'In the first run, the 404 arrived as `HttpClientErrorException$NotFound` with `application/problem+json`, and `getResponseBodyAs(ProblemDetail.class)` recovered the detail text, so the stand-in\'s RFC 9457 body survived the trip. The 409 never escaped as an HTTP exception: the `onStatus` handler read `available: 42` and threw `OutOfStockException`. Step 6 shows the difference between the two styles: the same 503 that `retrieve()` turned into an exception came back from `exchange()` as `Unavailable[retryAfter=5]`. In the timeouts run, compare the first lines of run 1 and run 2: with no properties, `connectTimeout=null readTimeout=null`, and the call waited the full 3.0 s. Apache HttpClient with Boot\'s defaults needed 2.0 s for ten 1-second calls because only five connections per route were allowed; raising the limit brought it back to 1.0 s. The legacy run shows `javac` warning that `RestTemplate` and `RestTemplateBuilder` are marked for removal, while the wrapped client sent the same `X-Caller` header and raised the same `NotFound` exception.',
  },
  tryIt: [
    {
      id: 'l10-1-t1',
      type: 'design',
      prompt:
        'order-service calls inventory-service (p99 of 120 ms, and checkout must answer within 300 ms) and PaySetu\'s payment-status API, which takes up to 8 s at the UPI evening peak. How do you configure timeouts?',
      options: [
        { text: 'One global `spring.http.clients.read-timeout=10s`, long enough for both', correct: false, why: 'Then a slow inventory-service holds checkout threads for 10 s, which is exactly the Saturday-evening incident. A timeout must fit the caller\'s own budget, per downstream.' },
        { text: 'Inventory: connect 200 ms and read 250 ms; PaySetu: a client built with its own `HttpClientSettings` (read 10 s), called off the checkout path', correct: true, why: 'Right. 250 ms sits above inventory\'s p99 of 120 ms and below checkout\'s 300 ms budget, and with the JDK client the read timeout bounds the whole exchange. The one slow-by-contract partner gets its own factory, as the recorded `withTimeouts(1 s, 4 s)` client did; polling PaySetu belongs in a background step, not in the request a customer is waiting on.' },
        { text: 'No timeouts; add a circuit breaker instead', correct: false, why: 'A breaker opens only after calls fail, and without timeouts slow calls do not fail: they pile up. Timeouts come first (lesson 11.4).' },
        { text: 'Read timeout 120 ms for inventory, equal to its p99', correct: false, why: 'Then 1 call in 100 fails on a healthy day. Set the timeout above the p99 and below your own budget.' },
      ],
    },
    {
      id: 'l10-1-t2',
      type: 'predict',
      prompt:
        'In the recorded `InventoryClient`, the builder has `defaultStatusHandler(HttpStatusCode::is5xxServerError, ...)` that throws `InventoryUnavailableException`. Inventory answers 503. What does `lookup()`, written with `exchange()`, do?',
      code: `public StockLookup lookup(String store, String sku) {
    return rest.get().uri("/stock/{store}/{sku}", store, sku)
            .exchange((request, response) -> switch (response.getStatusCode().value()) {
                case 200 -> new StockLookup.Found(response.bodyTo(StockLevel.class));
                case 404 -> new StockLookup.UnknownSku(sku);
                case 503 -> new StockLookup.Unavailable(response.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                default -> throw new IllegalStateException("inventory answered " + response.getStatusCode());
            });
}`,
      options: [
        { text: 'It throws `InventoryUnavailableException` from the default status handler.', correct: false, why: 'Status handlers apply to `retrieve()` only; `exchange()` never runs them.' },
        { text: 'It returns `Unavailable[retryAfter=5]`.', correct: true, why: 'Right, as in step 6 of the recorded run. With `exchange()`, every status is yours to interpret, including the ones you forget.' },
        { text: 'It throws `HttpServerErrorException$ServiceUnavailable`.', correct: false, why: 'That is the built-in handler of `retrieve()`, which `exchange()` does not use.' },
        { text: 'It returns `null`, because the body is a problem detail.', correct: false, why: 'The switch maps 503 to a value before any body is read.' },
      ],
    },
    {
      id: 'l10-1-t3',
      type: 'self',
      prompt:
        'Write the order-service client for PaySetu\'s `GET /v1/payments/{paymentId}` (fields `paymentId`, `status`, `amount`). PaySetu answers 404 for an unknown payment, 429 with `Retry-After` when you call too often, and 5xx during outages. Use `RestClient`, a base URL from configuration, and timeouts. Then compare with the model.',
      checklist: [
        'The `RestClient` is built once, in the constructor, from the injected `RestClient.Builder`.',
        'The URI uses a template (`/v1/payments/{paymentId}`), not string concatenation.',
        'Connect and read timeouts are set for this client, not left to the library default.',
        '404 becomes `Optional.empty()`, not an exception and not `null`.',
        '429 and 5xx become one retriable exception that carries `Retry-After`; other 4xx are bugs and are not retried.',
        'No PaySetu exception type or HTTP status leaks to the callers of the client.',
      ],
      model: `\`\`\`java
@Component
class PaySetuClient {
    record Payment(String paymentId, String status, BigDecimal amount) {}

    private final RestClient rest;

    PaySetuClient(RestClient.Builder builder, @Value("\${paysetu.base-url}") String baseUrl) {
        var settings = HttpClientSettings.defaults().withTimeouts(Duration.ofSeconds(1), Duration.ofSeconds(10));
        this.rest = builder.baseUrl(baseUrl)
                .requestFactory(ClientHttpRequestFactoryBuilder.jdk().build(settings))
                .defaultStatusHandler(s -> s.value() == 429 || s.is5xxServerError(), (req, res) -> {
                    throw new PaySetuUnavailableException(res.getStatusCode().value(),
                            res.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                })
                .build();
    }

    Optional<Payment> payment(String paymentId) {
        return rest.get().uri("/v1/payments/{paymentId}", paymentId)
                .exchange((req, res) -> switch (res.getStatusCode().value()) {
                    case 200 -> Optional.ofNullable(res.bodyTo(Payment.class));
                    case 404 -> Optional.empty();
                    case 429, 500, 502, 503, 504 -> throw new PaySetuUnavailableException(
                            res.getStatusCode().value(), res.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                    default -> throw new IllegalStateException("PaySetu answered " + res.getStatusCode());
                });
    }
}
\`\`\`

The \`exchange()\` version handles each status explicitly, so the default status handler is only a safety net for other methods of this client. A \`retrieve()\` version with \`onStatus(s -> s.value() == 404, ...)\` cannot return \`Optional.empty()\` from a handler, which is why 404-as-a-normal-answer usually means \`exchange()\`. The 10 s read timeout is acceptable only because this call runs in a background status check, never in the customer\'s checkout request.`,
    },
  ],
  mistakes: [
    {
      mistake: 'Building a new `RestClient` (or a new `HttpClient`) inside every method call.',
      fix: 'Build it once in the constructor and keep it in a field. Each new client starts a new connection pool, so every call pays for a TCP and TLS handshake and the old pools linger until garbage collection.',
    },
    {
      mistake: 'Shipping without timeouts because "inventory is fast".',
      fix: 'Boot\'s defaults are `null`: the JDK client then waits as long as the server takes. Set `spring.http.clients.connect-timeout` and `read-timeout` globally and tighter values per downstream, and test them against a slow stub (lesson 10.2).',
    },
    {
      mistake: 'Building URIs by concatenation: `uri("/stock/" + store + "/" + sku)`.',
      fix: 'Use a template, `uri("/stock/{store}/{sku}", store, sku)`. Values are encoded correctly, and the `http.client.requests` metric is tagged with the template, not with one time series per SKU.',
    },
    {
      mistake: 'Catching `RestClientException` and retrying everything, 4xx included.',
      fix: 'Map at the client: 409 or 422 is a business answer (never retry), 404 may be a normal "not found", 5xx, 429 and `ResourceAccessException` are retriable. Retry only idempotent calls, or POSTs that carry an idempotency key.',
    },
    {
      mistake: 'Declaring a singleton `@Bean RestClient.Builder` with a base URL for "convenience".',
      fix: 'It replaces Boot\'s prototype builder, so every client shares and overwrites the same mutable builder. Customise all builders with a `RestClientCustomizer` bean, and give each client its own base URL.',
    },
    {
      mistake: 'Calling `webClient.get()...block()` throughout a Spring MVC service to avoid the `RestTemplate` deprecation.',
      fix: 'Use `RestClient` in blocking code. `WebClient` plus `block()` pulls in Reactor, two thread models and harder debugging, with no gain; keep `WebClient` for reactive services and streaming.',
    },
  ],
  production:
    'An HTTP client is part of your service\'s availability. On the Saturday the Gachibowli store opened, inventory-service slowed to 30 seconds during database maintenance; order-service had no read timeout, all 200 Tomcat threads waited on inventory, and checkout stopped in every city. Since then, each downstream has a written timeout derived from the caller\'s budget, and an alert on `http.client.requests` latency per `client.name` and `uri` template. Keep the connection pool in mind: with Apache HttpClient 5 the default of five connections per route silently queues the sixth caller, so size `maxPerRoute` to your concurrency, or use the JDK client. Propagate `X-Correlation-Id` (lesson 3.4) with an interceptor; the `traceparent` header of lesson 11.7 comes from the builder\'s observation support. Never log request bodies that carry UPI IDs or phone numbers. For TLS to partners such as PaySetu, use an SSL bundle (`spring.http.clients.ssl.bundle`); for URLs that come from users, add Boot\'s `InetAddressFilter` (lesson 8.7) so the client cannot be pointed at internal addresses. Retries, circuit breakers and bulkheads go around the client in lesson 11.4, never inside the status handlers.',
  deeper:
    'Interceptors (`requestInterceptor`) can change the request and see the response, so they suit headers, signing and logging; initialisers (`requestInitializer`) only prepare the request. `bufferContent(predicate)` (7.0) buffers request and response, so a signing interceptor sees the whole body and the response can be read more than once. `RestClient.Builder` also carries client-side API versioning from Framework 7.0: `defaultApiVersion("1")` plus `apiVersionInserter(ApiVersionInserter.useHeader("API-Version"))` adds the header that lesson 4.6\'s server reads, and `apiVersion("2")` overrides it per request. Generic bodies need a type token: `body(new ParameterizedTypeReference<List<StockLevel>>() {})`, because erasure (lesson 1.3) removes the type argument. The JDK `HttpClient` negotiates HTTP/2 over TLS when the server offers it, which multiplexes many calls over one connection; over plain HTTP it uses HTTP/1.1, as in the recorded runs. Spring applies the JDK client\'s read timeout through its own timer instead of `HttpRequest.Builder#timeout`, a workaround noted in the source for JDK-8208693, which is why a timed-out call reports an `HttpTimeoutException` carrying a cancellation message, such as "Request cancelled", rather than "request timed out".',
  interview: {
    answer:
      'For new code in 2026 I use `RestClient`. It has the fluent API of `WebClient`, but it is synchronous, so it fits Spring MVC, and with virtual threads blocking is cheap. `RestTemplate` still works, but Framework 7.1 deprecated it for removal, so I migrate: first `RestClient.create(restTemplate)` to keep the existing configuration, then I rewrite the calls. I use `WebClient` only in a reactive service or for streaming. Whatever the client, I build it once from Boot\'s builder, set connect and read timeouts per downstream, because Boot sets none, and map errors at the boundary: a 409 becomes `OutOfStockException`, a 5xx becomes a retriable "unavailable" exception, and nothing HTTP-specific leaks into the domain.',
    followUps: [
      {
        q: 'When would you use `exchange()` instead of `retrieve()`?',
        a: 'When a non-2xx status is a normal answer, such as 404 for an unknown SKU, or when I need status, headers and body together. `exchange()` runs no status handlers, so I map every status myself, ideally into a sealed result type.',
      },
      {
        q: 'Your calls are fast in tests but queue up in production. What do you check?',
        a: 'The connection pool and timeouts. Apache HttpClient 5 allows five connections per route by default, so the sixth caller waits; I check the HTTP library Boot detected, raise `maxPerRoute` or switch to the JDK client, and confirm connect and read timeouts are set.',
      },
    ],
  },
  recall: {
    line: 'RestClient: prototype builder from Boot, build once; retrieve() runs status handlers, exchange() runs none; map errors at the boundary; Boot sets no timeouts, so set connect and read per downstream; RestTemplate is deprecated for removal in 7.1.',
    cards: [
      { front: 'What scope does Boot 4.2 give the auto-configured `RestClient.Builder`, and why?', back: 'Prototype: every injection point gets a fresh builder with converters, request factory, timeouts and customizers, so one client\'s base URL or headers never leak into another.' },
      { front: 'In which order do `RestClient` status handlers run for `retrieve()`?', back: 'The request\'s `onStatus` handlers, then the builder\'s `defaultStatusHandler`s, then the built-in handler that throws `HttpClientErrorException` (4xx) or `HttpServerErrorException` (5xx). `exchange()` runs none of them.' },
      { front: 'What read timeout does a Boot 4.2 `RestClient` have if you set nothing?', back: 'None from Boot: `HttpClientSettings.defaults()` leaves it `null`, so the library default applies, and the JDK `HttpClient` waits indefinitely. Set `spring.http.clients.read-timeout` and per-client values.' },
      { front: 'Which HTTP library does Boot pick when several are on the classpath?', back: 'Apache HttpClient 5, then Jetty, then Reactor Netty, then the JDK `HttpClient`, then `HttpURLConnection`. Pin one with `spring.http.clients.imperative.factory`.' },
    ],
  },
  quick: [
    {
      id: 'l10-1-q1',
      type: 'single',
      prompt: 'inventory-service drops packets, so a TCP connection never completes. order-service uses Boot 4.2 defaults with the JDK client. How long does a `RestClient` call take to fail?',
      options: [
        { text: 'About two minutes, the operating system\'s TCP connect limit', correct: true, why: 'Boot sets no connect timeout, so the call waits until Linux gives up on the handshake.' },
        { text: '30 seconds, the JDK client\'s default', correct: false, why: 'The JDK `HttpClient` has no default connect or request timeout.' },
        { text: '1 second, Boot\'s default connect timeout', correct: false, why: 'Boot\'s `HttpClientSettings.defaults()` leaves the connect timeout `null`.' },
        { text: 'It fails at once with `ConnectException`', correct: false, why: 'Only a refused connection fails at once; dropped packets cause a wait.' },
      ],
    },
    {
      id: 'l10-1-q2',
      type: 'multi',
      prompt: 'Which statements about Boot 4.2 and Framework 7.1 HTTP clients are true? Select all that apply.',
      options: [
        { text: '`RestTemplate` is deprecated for removal in Framework 7.1.', correct: true, why: 'Removal is planned for Framework 8.0.' },
        { text: '`RestClient.create(restTemplate)` reuses the template\'s interceptors and request factory.', correct: true, why: 'It also copies the converters, base URI and error handler, which makes it a safe first migration step.' },
        { text: '`exchange()` applies the builder\'s default status handlers.', correct: false, why: 'Only `retrieve()` applies status handlers.' },
        { text: 'Adding Apache HttpClient 5 to the classpath changes the request factory of auto-configured builders.', correct: true, why: 'It is first in Boot\'s detection order, unless `spring.http.clients.imperative.factory` pins another.' },
      ],
    },
    {
      id: 'l10-1-q3',
      type: 'short',
      prompt: 'Which exception does `RestClient` throw when the read timeout expires or the connection is reset? Give the class name.',
      accept: ['ResourceAccessException', 'org.springframework.web.client.ResourceAccessException', '/^(org\\.springframework\\.web\\.client\\.)?resourceaccessexception$/i'],
      answer: '`ResourceAccessException`, a `RestClientException` that wraps the I/O error (in the run, `HttpTimeoutException` or `HttpConnectTimeoutException`).',
      why: 'HTTP status errors are `RestClientResponseException` subclasses; failures below HTTP are `ResourceAccessException`, and the cause tells you which kind.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: REST clients', url: 'https://docs.spring.io/spring-framework/reference/integration/rest-clients.html' },
    { title: 'Spring Boot reference: calling REST services', url: 'https://docs.spring.io/spring-boot/reference/io/rest-client.html' },
    { title: 'Spring Framework 7.1 API: RestClient', url: 'https://docs.spring.io/spring-framework/docs/current/javadoc-api/org/springframework/web/client/RestClient.html' },
  ],
};
