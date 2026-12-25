// Lesson 10.2 · HTTP interface clients
export default {
  id: 'l10-2',
  num: '10.2',
  title: 'HTTP interface clients',
  minutes: 60,
  label: 'Core',
  prereqs: ['l10-1', 'l4-6'],
  simple:
    'Instead of writing each HTTP call by hand, you write a Java interface that describes inventory-service\'s API, and Spring creates the implementation at start-up. Each method is one endpoint, and calling it sends the request. The address, timeouts and API version live in configuration, shared by a group of interfaces that talk to the same service.',
  analogy: {
    text:
      'It is like the pre-printed indent form that a Rasoi Rush dark store sends to its regional warehouse. The store manager only fills in the boxes (SKU, store code, quantity) and hands it to the dispatch desk. The desk knows the warehouse\'s address, which edition of the form the warehouse accepts this month, and how long to wait for a reply before escalating. Every form for the same warehouse goes through the same desk with the same rules.',
    limit:
      'The analogy breaks at failure: a paper form never pretends the warehouse answered, but an interface method makes a network call look like a local one, so its timeouts and error mapping need more care, not less.',
  },
  how: `#### Declaring the API as an interface

An *HTTP interface client* (Spring Framework 6.0 and later) is an interface whose methods carry the same mapping vocabulary as a Spring MVC controller. \`@HttpExchange\` on the type sets what all methods share (a URL prefix, \`accept\`, \`contentType\`, \`headers\`, \`version\`); \`@GetExchange\`, \`@PostExchange\`, \`@PutExchange\`, \`@PatchExchange\` and \`@DeleteExchange\` describe one endpoint each. Parameters use \`@PathVariable\`, \`@RequestParam\`, \`@RequestHeader\`, \`@RequestBody\`, \`@CookieValue\` and \`@RequestPart\`, or a \`URI\` argument to call an absolute URL. A method may return the body type, \`Optional<T>\`, \`ResponseEntity<T>\`, \`ResponseEntity<Void>\`, \`HttpHeaders\` or \`void\`; a WebClient-backed client may also return \`Mono\` and \`Flux\`.

At start-up \`HttpServiceProxyFactory\` creates a JDK dynamic proxy for the interface (recorded: \`JDK proxy: true\`). Every call resolves the arguments into \`HttpRequestValues\` and hands them to an \`HttpExchangeAdapter\`; for a \`RestClient\` that adapter is \`RestClientAdapter\`. So status handlers, exceptions, timeouts and the HTTP library are exactly those of lesson 10.1. Before Framework 7 you wired each proxy yourself:

\`\`\`java
InventoryClient client = HttpServiceProxyFactory
        .builderFor(RestClientAdapter.create(restClient))
        .build()
        .createClient(InventoryClient.class);
\`\`\`

{{diagram:l10-2-layers}}

#### Groups with @ImportHttpServices

Framework 7.0 added an HTTP service registry. \`@ImportHttpServices(group = "inventory", types = InventoryClient.class)\`, or \`basePackages\` to pick up a whole package, registers one bean per interface. The recorded bean name is \`inventory#in.rasoirush.order.InventoryClient\`, and every interface in a group shares one \`RestClient\` built from that group's own builder. Interfaces imported without a group join the group named \`default\`. The annotation is repeatable, so one configuration class can declare the \`inventory\` and \`paysetu\` groups.

Boot 4.2 binds \`spring.http.serviceclient.<group>.*\` to each group: \`base-url\`, \`connect-timeout\`, \`read-timeout\`, \`redirects\`, \`cookie-handling\`, \`ssl.bundle\`, \`default-header.<name>\` and the \`apiversion.*\` keys. Any value a group does not set falls back to the global \`spring.http.clients.*\`. For everything else, declare a \`RestClientHttpServiceGroupConfigurer\` bean: \`groups.filterByName("inventory").forEachGroup((group, client, proxyFactory) -> ...)\` gives you the group's \`RestClient.Builder\` and its \`HttpServiceProxyFactory.Builder\`. Boot runs its property configurer first, then a configurer that applies every \`RestClientCustomizer\` bean to the group builders, then yours.

| Need | Where |
|---|---|
| base URL, timeouts, redirects, SSL bundle | \`spring.http.serviceclient.<group>.*\` |
| a header on every request | \`default-header.<name>\` property, or \`defaultHeader\` in a configurer |
| API version header and default | \`apiversion.default\`, \`apiversion.insert.header\` |
| map 409 to \`OutOfStockException\` | \`client.defaultStatusHandler(...)\` in a configurer |
| 404 as \`null\` or \`Optional.empty()\` | \`proxyFactory.exchangeAdapterDecorator(NotFoundRestClientAdapterDecorator::new)\` |
| a rule for every client in the service | a \`RestClientCustomizer\` bean |

\`NotFoundRestClientAdapterDecorator\` (Framework 7.0) catches \`HttpClientErrorException.NotFound\` and returns \`null\` for a body, which an \`Optional\` return type turns into \`Optional.empty()\`, or a \`ResponseEntity\` with status 404. It applies to every method of the group: in the run, \`stock()\` for an unknown SKU quietly returned \`null\`. Return \`Optional\` from all methods of such a group, or keep 404-tolerant interfaces in a group of their own. A group without \`base-url\` fails on the first call, because the request URI is relative; with the JDK client the error is \`IllegalArgumentException: URI with undefined scheme\`.

#### Client-side API versions

Framework 7 versions requests on the client as well. With \`apiversion.default=1\` and \`apiversion.insert.header=API-Version\`, every request in the group carries \`API-Version: 1\`; \`@GetExchange(url = "/stock/{store}/{sku}", version = "2")\` overrides it for one method, and the server of lesson 4.6 picks the matching mapping (recorded: \`API-Version=2\` reached the v2 handler, which returned \`onHand\` and \`reserved\`). In code the same is \`defaultApiVersion("1")\` and \`apiVersionInserter(ApiVersionInserter.useHeader("API-Version"))\`; \`useQueryParam\`, \`usePathSegment\` and \`useMediaTypeParam\` cover the other strategies. Migrate one method at a time.

#### Testing a group client

\`MockRestServiceServer\` swaps the request factory for a mock that checks each expected request and returns a canned response, with no port and no sockets. In a \`@SpringBootTest\`, \`@AutoConfigureMockRestServiceServer\` registers \`MockServerRestClientCustomizer\`, a \`RestClientCustomizer\`, so Boot binds the mock to the group's builder after the properties have been applied: base URL, version header and status handlers are all tested. Because the mock replaces the HTTP library, it cannot see timeouts, connection limits or what really goes over the wire. The recorded mock answered after 3 s and the call passed, although \`read-timeout=2s\`; the Framework reference itself now recommends mock web servers for testing the transport layer. WireMock (\`wiremock-spring-boot\` 4.4.5, lesson 9.4) runs a real server on a random port: \`@EnableWireMock\`, \`base-url=\${wiremock.server.baseUrl}\`, then \`withFixedDelay(3000)\` produced \`ResourceAccessException\` after 2.0 s, and \`Fault.CONNECTION_RESET_BY_PEER\` a \`SocketException\`. \`@RestClientTest\` (lesson 9.2) imports only the converter, \`RestClient\` and \`RestTemplate\` auto-configurations, not the HTTP service client ones, so use \`@SpringBootTest\` for group clients.`,
  diagrams: [
    {
      id: 'l10-2-layers',
      type: 'layers',
      title: 'What sits behind an @HttpExchange method call',
      desc:
        'A stack from top to bottom. order-service code calls inventory.stockV2 on the InventoryClient interface. The call reaches a JDK dynamic proxy created by HttpServiceProxyFactory, which resolves the annotations and arguments into request values. An optional decorator such as NotFoundRestClientAdapterDecorator wraps the adapter. RestClientAdapter passes the request to the inventory group\'s RestClient, which was configured from spring.http.serviceclient.inventory properties (base URL, timeouts, API-Version header) and from a RestClientHttpServiceGroupConfigurer (default status handler). Below that is the request factory with the JDK HttpClient, and finally the network call to inventory-service.',
      layers: [
        { label: 'inventory.stockV2("PNQ-BANER", "RR-SKU-0042")', sub: 'your code calls an interface', kind: 'muted' },
        { label: 'JDK proxy from HttpServiceProxyFactory', sub: '@GetExchange(version = "2") -> HttpRequestValues', kind: 'accent' },
        { label: 'NotFoundRestClientAdapterDecorator (optional)', sub: '404 -> null, Optional.empty() or a 404 entity', kind: 'box' },
        { label: 'RestClientAdapter -> group "inventory" RestClient', sub: 'base-url, timeouts, API-Version, status handlers', kind: 'accent' },
        { label: 'ClientHttpRequestFactory', sub: 'JDK HttpClient, connect 1 s, read 2 s', kind: 'box' },
        { label: 'GET /stock/PNQ-BANER/RR-SKU-0042, API-Version: 2', sub: 'to inventory-service', kind: 'muted' },
      ],
      caption: 'Everything below the proxy is the RestClient of lesson 10.1, configured once per group.',
    },
  ],
  example: {
    intro:
      'order-service declares `InventoryClient` and imports it into the `inventory` group; properties set the base URL, a 2 s read timeout, the `X-Caller` header and `API-Version: 1`, and a group configurer maps 409 and 404. The first run calls an inventory-service stand-in with two API versions and one slow store (Gachibowli). The second runs the same client in two test classes, one with `MockRestServiceServer` and one with WireMock.',
    tabs: [
      { label: 'The client in a group', example: 'm10/l10-2/http-interface' },
      { label: 'MockRestServiceServer and WireMock', example: 'm10/l10-2/client-tests' },
    ],
    after:
      'Read the stand-in\'s `[inventory]` lines: every request carried `X-Caller` and an `API-Version` that nobody passed as an argument, and `stockV2()` sent `2` because of its annotation. Steps 3 and 4 hit the same 404: the `Optional` method returned `Optional.empty`, the plain one returned `null`, because the decorator covers the whole group. Step 6 shows a group-wide status handler turning the 409 problem detail into `OutOfStockException(available=42)`, and step 7 the group\'s 2 s read timeout cutting off the 3 s store. In the test run, all six tests passed, but the third mock-server test is a warning rather than a success: the mock let a 3 s answer through, while WireMock\'s real socket produced the timeout.',
  },
  tryIt: [
    {
      id: 'l10-2-t1',
      type: 'design',
      prompt:
        'order-service has three HTTP interfaces: `StockClient` and `ReservationClient` (both inventory-service) and `PaymentStatusClient` (PaySetu). How do you organise them with `@ImportHttpServices`?',
      options: [
        { text: 'Import all three with no group, so they share the `default` group', correct: false, why: 'One group has one `RestClient` and one base URL, so PaySetu calls would go to inventory-service, or you would end up passing absolute `URI` arguments everywhere.' },
        { text: 'An `inventory` group with both inventory interfaces and a `paysetu` group with the payment one', correct: true, why: 'Right. A group is one remote service: shared base URL, timeouts, version header and error mapping, configured once under `spring.http.serviceclient.inventory.*` and `.paysetu.*`.' },
        { text: 'One group per interface', correct: false, why: 'It works, but the two inventory groups duplicate every property and status handler, and drift apart over time.' },
        { text: 'Skip the registry and build each proxy with `HttpServiceProxyFactory` by hand', correct: false, why: 'Possible, but you give up the per-group properties and configurers that Boot applies for you.' },
      ],
    },
    {
      id: 'l10-2-t2',
      type: 'fill',
      prompt:
        'order-service starts calling catalogue-service (port 8081 in the lab conventions) through `ProductClient` in a group named `catalogue`. Complete the properties so every request carries `API-Version: 2` by default and times out after 800 ms.',
      code: `spring.http.serviceclient.___.base-url=http://catalogue-service:8081
spring.http.serviceclient.catalogue.___=800ms
spring.http.serviceclient.catalogue.apiversion.___=2
spring.http.serviceclient.catalogue.apiversion.insert.___=API-Version`,
      blanks: [['catalogue'], ['read-timeout', 'readTimeout', 'read_timeout'], ['default'], ['header']],
      why: 'The group name sits between `serviceclient.` and the key. `read-timeout` bounds the wait for the answer (with the JDK client, for the whole exchange), `apiversion.default` is the version sent when a method declares none, and `apiversion.insert.header` names the header that carries it, matching the server\'s `spring.mvc.apiversion.use.header` from lesson 4.6.',
    },
    {
      id: 'l10-2-t3',
      type: 'self',
      prompt:
        'Write two tests for `InventoryClient.findStock()`: one proving that a 404 becomes `Optional.empty()`, and one proving that a stalled inventory-service fails within the 2 s read timeout. Choose the right tool for each, then compare with the model.',
      checklist: [
        'The 404 test uses `MockRestServiceServer` (fast, no port) and asserts the request path and the `API-Version` header.',
        'The timeout test uses WireMock with `withFixedDelay`, because a mock request factory cannot time out.',
        'Both tests load the real group configuration (`@SpringBootTest`), not a hand-built `RestClient`.',
        'The timeout test asserts `ResourceAccessException` and an upper bound on the elapsed time.',
        'The WireMock test points the group at `${wiremock.server.baseUrl}` through a test property.',
      ],
      model: `\`\`\`java
@SpringBootTest(webEnvironment = WebEnvironment.NONE)
@AutoConfigureMockRestServiceServer
class FindStockMockTest {
    @Autowired InventoryClient inventory;
    @Autowired MockRestServiceServer server;

    @Test
    void unknownSkuIsEmpty() {
        server.expect(requestTo("http://inventory-service:8082/stock/PNQ-BANER/RR-SKU-9999"))
              .andExpect(header("API-Version", "1"))
              .andRespond(withStatus(HttpStatus.NOT_FOUND));
        assertThat(inventory.findStock("PNQ-BANER", "RR-SKU-9999")).isEmpty();
        server.verify();
    }
}

@SpringBootTest(webEnvironment = WebEnvironment.NONE,
        properties = "spring.http.serviceclient.inventory.base-url=\${wiremock.server.baseUrl}")
@EnableWireMock
class FindStockTimeoutTest {
    @Autowired InventoryClient inventory;
    @InjectWireMock WireMockServer wireMock;

    @Test
    void stalledInventoryFailsFast() {
        wireMock.stubFor(get("/stock/HYD-GACHI/RR-SKU-0042").willReturn(okJson("{}").withFixedDelay(5000)));
        long start = System.nanoTime();
        assertThatThrownBy(() -> inventory.findStock("HYD-GACHI", "RR-SKU-0042"))
                .isInstanceOf(ResourceAccessException.class);
        assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(3));
    }
}
\`\`\`

The split follows what each tool can see. The mock checks what the client *sends* and how it *interprets* answers; WireMock checks behaviour that lives in the HTTP library: timeouts, resets and connection limits.`,
    },
  ],
  mistakes: [
    {
      mistake: 'Putting interfaces for different remote services in the same group, often the implicit `default` one.',
      fix: 'One group per remote service. Each group has one `RestClient`, so it has one base URL, one set of timeouts and one error mapping.',
    },
    {
      mistake: 'Registering `NotFoundRestClientAdapterDecorator` for a group whose methods return plain bodies.',
      fix: 'Those methods now return `null` on a 404, as `stock()` did in the run. Return `Optional` (or `ResponseEntity`) from every method of the group, or move 404-tolerant interfaces to a group of their own.',
    },
    {
      mistake: 'Testing timeouts with `MockRestServiceServer`.',
      fix: 'The mock replaces the request factory, so no timeout can fire; the recorded 3 s mock answer passed a 2 s timeout. Test timeouts, resets and slow responses with WireMock or another real server.',
    },
    {
      mistake: 'Sharing one Java interface between inventory-service\'s controllers and order-service\'s client.',
      fix: 'It couples both builds and forces lock-step releases. Let the client own its interface (only the endpoints and fields it uses), and keep them honest with a consumer-driven contract (lesson 9.4) or an OpenAPI diff (lesson 4.7).',
    },
    {
      mistake: 'Forgetting `spring.http.serviceclient.<group>.base-url` in one environment.',
      fix: 'The first call fails with `IllegalArgumentException: URI with undefined scheme`. Add a start-up check or a smoke test per environment, and keep the URL in configuration, never in `@HttpExchange`.',
    },
  ],
  production:
    'Declarative clients make remote calls look free, so make their cost visible instead. Each group is one downstream: its base URL comes from configuration (a Kubernetes service name such as `http://inventory-service:8082`, never a hard-coded host), its timeouts come from the caller\'s latency budget, and its errors are mapped in one configurer. Because the proxies call a `RestClient`, the `http.client.requests` metric and trace spans appear without extra code; alert on them per `client.name`. Pin the API version on the client side and move one method to the next version at a time, so a release of inventory-service never changes order-service\'s behaviour by surprise. Keep idempotency keys as explicit `@RequestHeader` parameters on POSTs (the recorded `reserve()` did), so a retry policy added in lesson 11.4 can reuse the key. In the lab *HTTP interface client and Kafka*, order-service calls inventory-service this way with explicit timeouts and error mapping; in CI, back the client with WireMock for slow and failing responses, and with a contract test for the shape of the API.',
  deeper:
    '`HttpServiceProxyRegistry` (bean `httpServiceProxyRegistry`) returns clients by group: `registry.getClient("inventory", InventoryClient.class)`, which helps when you build groups dynamically. For full control, subclass `AbstractHttpServiceRegistrar` and register groups and types in code, for example from a list of partner banks in configuration. `@ImportHttpServices(clientType = ClientType.WEB_CLIENT)` backs a group with `WebClient`, so its methods may return `Mono` and `Flux`; Boot then reads the same `spring.http.serviceclient.<group>.*` properties and applies `WebClientHttpServiceGroupConfigurer` beans. Custom argument types are possible with `HttpServiceProxyFactory.Builder.customArgumentResolver`, for example to turn a `StoreCode` value object into a path segment. Spring AOT registers reflection hints for `@HttpExchange` interfaces, so these clients work in native images (lesson 12.6). Compared with Spring Cloud OpenFeign, HTTP interfaces are part of Spring Framework itself, run on `RestClient` or `WebClient` and need no extra library; the OpenFeign project has been treated as feature-complete since the Spring Cloud 2022.0 release train.',
  interview: {
    answer:
      'I describe the remote API as a Java interface with `@HttpExchange` methods, and Spring generates a proxy that calls a `RestClient`. Since Framework 7, I register them with `@ImportHttpServices` in groups, one group per remote service. Boot binds `spring.http.serviceclient.<group>` to each group, so the base URL, connect and read timeouts and the API-Version header live in configuration, and a group configurer adds error mapping, for example 409 to `OutOfStockException`. A method can pin `version = "2"` while the rest stay on version 1. For tests I use `MockRestServiceServer` to check the requests the client sends, and WireMock for timeouts and faults, because the mock replaces the HTTP library and cannot time out.',
    followUps: [
      {
        q: 'How is this different from Feign?',
        a: 'Same idea, but it is part of Spring Framework, runs on `RestClient` or `WebClient`, and Boot configures it per group through properties. No extra dependency, and the same status handlers, timeouts and observations as hand-written clients.',
      },
      {
        q: 'Why not share the server\'s interface with the client?',
        a: 'It couples the two builds and releases. I let the consumer own a small interface with only what it uses, and verify compatibility with a consumer-driven contract test or an OpenAPI diff in CI.',
      },
    ],
  },
  recall: {
    line: 'HTTP interface = @HttpExchange interface + proxy over RestClient; @ImportHttpServices groups = one RestClient per remote service, configured by spring.http.serviceclient.<group>.*; mock server for requests, WireMock for timeouts.',
    cards: [
      { front: 'What does `@ImportHttpServices(group = "inventory", types = InventoryClient.class)` register?', back: 'A proxy bean per interface (recorded name `inventory#in.rasoirush.order.InventoryClient`), all interfaces of the group sharing one `RestClient` built from that group\'s builder and `spring.http.serviceclient.inventory.*`.' },
      { front: 'How do you make every request of a group carry `API-Version: 1`, and one method send version 2?', back: '`spring.http.serviceclient.<group>.apiversion.default=1` and `apiversion.insert.header=API-Version`; then `@GetExchange(url = ..., version = "2")` on the method.' },
      { front: 'Why can `MockRestServiceServer` not test a read timeout?', back: 'It replaces the request factory, so no HTTP library and no socket are involved; a slow mock response completes normally. Use WireMock with `withFixedDelay` for timeouts.' },
      { front: 'What does `NotFoundRestClientAdapterDecorator` do, and what is its trap?', back: 'It turns a 404 into a `null` body (`Optional.empty()` for `Optional` returns) or a 404 `ResponseEntity`. It applies to the whole group, so plain-body methods silently return `null`.' },
    ],
  },
  quick: [
    {
      id: 'l10-2-q1',
      type: 'single',
      prompt: '`spring.http.clients.read-timeout=500ms` is set globally, and `spring.http.serviceclient.inventory.read-timeout=2s` for one group. Which read timeout do the `inventory` group\'s clients use?',
      options: [
        { text: '2 s: the group value wins, and unset group values fall back to the global ones', correct: true, why: 'Boot maps the group properties first and fills the gaps from the global `HttpClientSettings`.' },
        { text: '500 ms: global properties always win', correct: false, why: 'Global values are only the fallback.' },
        { text: 'None: group properties replace all global settings, including the connect timeout', correct: false, why: 'Only the keys the group sets are replaced; the rest are inherited.' },
      ],
    },
    {
      id: 'l10-2-q2',
      type: 'multi',
      prompt: 'Which can a method of an HTTP interface backed by `RestClient` return? Select all that apply.',
      options: [
        { text: '`StockLevel`', correct: true, why: 'The converted body.' },
        { text: '`Optional<StockLevel>`', correct: true, why: 'An empty body, for example after the 404 decorator, becomes `Optional.empty()`.' },
        { text: '`ResponseEntity<Reservation>`', correct: true, why: 'Status, headers and body, as in the recorded `reserve()`.' },
        { text: '`Mono<StockLevel>`', correct: false, why: 'Reactive return types need a `WebClient`-backed group.' },
      ],
    },
    {
      id: 'l10-2-q3',
      type: 'short',
      prompt: 'Which bean type do you declare to add a default status handler to every client of one HTTP service group backed by `RestClient`?',
      accept: ['RestClientHttpServiceGroupConfigurer', 'org.springframework.web.client.support.RestClientHttpServiceGroupConfigurer', '/^(org\\.springframework\\.web\\.client\\.support\\.)?restclienthttpservicegroupconfigurer$/i'],
      answer: '`RestClientHttpServiceGroupConfigurer`, then `groups.filterByName("inventory").forEachClient(...)` or `forEachGroup(...)`.',
      why: 'Properties cover addresses, timeouts, headers and versions; anything code-shaped, such as status handlers or decorators, goes into a group configurer.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: HTTP service clients', url: 'https://docs.spring.io/spring-framework/reference/integration/rest-clients.html' },
    { title: 'Spring Boot reference: HTTP service interface clients', url: 'https://docs.spring.io/spring-boot/reference/io/rest-client.html' },
    { title: 'Spring Framework reference: testing client applications (MockRestServiceServer)', url: 'https://docs.spring.io/spring-framework/reference/testing/spring-mvc-test-client.html' },
  ],
};
