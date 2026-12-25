// Lesson 9.2 · Boot test slices
export default {
  id: 'l9-2',
  num: '9.2',
  title: 'Boot test slices',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l9-1', 'l3-2'],
  simple:
    'A Spring test can start the whole application or only the part a test needs. `@WebMvcTest` starts the web layer, `@DataJpaTest` the database layer, and `@SpringBootTest` everything. Smaller test contexts start faster and fail for clearer reasons, and Spring keeps each context so that later test classes with the same set-up reuse it.',
  analogy: {
    text:
      'Before the Diwali sale, the operations team at the Baner dark store checks its stations one at a time. To check the packing counter they set up the counter, its scales and the label printer, with a colleague standing in for the stock room. To check the cold room they need only the cold room and its thermometers. Once, before opening, they run a full rehearsal with every station working. A station that is already set up stays set up, so the next person with the same checklist starts at once.',
    limit:
      'It stops at reuse: people share a station knowingly, whereas Spring silently builds a new context whenever any detail of the test configuration differs, even the name of one `@MockitoBean` field.',
  },
  how: `#### The test context and how Boot finds it

Every Boot test annotation is meta-annotated with \`@ExtendWith(SpringExtension.class)\`, so with JUnit 6 you never add it yourself. The extension hands the test class to the Spring TestContext Framework, which merges everything that shapes the context (configuration classes, profiles, property sources, imported configuration, bean overrides and other customisers) into a \`MergedContextConfiguration\`. That object is both the recipe and the **cache key**. Boot's bootstrapper finds the configuration by searching up the packages from the test for the class annotated \`@SpringBootConfiguration\`, which is normally your \`@SpringBootApplication\` class. Anything you declare on that class (an \`@EnableScheduling\`, a \`@Bean\` method) is therefore loaded by every slice too; put it in its own \`@Configuration\` class, because slices ignore scanned configuration classes.

#### @SpringBootTest: the whole application

\`@SpringBootTest\` runs \`SpringApplication\` with all auto-configuration and component scanning. Its \`webEnvironment\` decides the web side: \`MOCK\` (the default) builds a servlet context without a server, used with \`@AutoConfigureMockMvc\`; \`RANDOM_PORT\` starts the embedded Tomcat on a free port that \`@LocalServerPort\` injects; \`DEFINED_PORT\` uses \`server.port\`; \`NONE\` builds no web context at all. With a real server, the HTTP call is served on a different thread, so a \`@Transactional\` test cannot roll back what the server committed: clean up explicitly or give each test its own data. In the recorded run, the \`@SpringBootTest\` context held **269 bean definitions** and placed and read back an order over HTTP against PostgreSQL 19.

#### Slices: a fixed list of auto-configurations plus a filter

A slice annotation such as \`@WebMvcTest\` combines four things: its own bootstrapper; \`@OverrideAutoConfiguration(enabled = false)\`, which switches normal auto-configuration off; \`@TypeExcludeFilters\`, which lets component scanning keep only certain types; and one or more \`@AutoConfigure...\` annotations, each importing a fixed list of auto-configurations from a file such as \`META-INF/spring/org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureWebMvc.imports\`. You can add one more with \`@ImportAutoConfiguration\`.

{{diagram:l9-2-beans}}

| Annotation | Loads | Leaves out | Tools you inject | Recorded beans |
|---|---|---|---|---|
| \`@WebMvcTest(OrderController.class)\` | MVC infrastructure, that controller, \`@ControllerAdvice\`, filters, converters, \`WebMvcConfigurer\`, Jackson, Spring Security if present | \`@Service\`, \`@Repository\`, \`@Component\`, the \`DataSource\` | \`MockMvcTester\`, \`MockMvc\`, \`RestTestClient\` | 132 |
| \`@DataJpaTest\` | \`DataSource\`, Flyway, Hibernate, Spring Data repositories; every test in a transaction that rolls back | web, services, other components | \`TestEntityManager\`, \`JdbcClient\` | 90 |
| \`@RestClientTest(PaySetuClient.class)\` | the client, a \`RestClient.Builder\` bound to a mock server, Jackson | everything else | \`MockRestServiceServer\` | 52 |
| \`@JsonTest\` | the application's JSON mapper and its modules | everything else | \`JacksonTester\` | 34 |
| \`@SpringBootTest\` | everything | nothing | anything | 269 |

Other slices follow the same pattern: \`@JdbcTest\` (lesson 9.3 uses it), \`@DataRedisTest\`, \`@WebMvcTest\` with \`spring-boot-starter-security-test\` (lesson 8.3). Boot 4 has one test starter per technology, such as \`spring-boot-starter-webmvc-test\` and \`spring-boot-starter-data-jpa-test\`; the slice annotations moved with them into packages like \`org.springframework.boot.webmvc.test.autoconfigure\`. Two defaults catch people out. \`@DataJpaTest\` carries \`@AutoConfigureTestDatabase\`, whose default \`replace = Replace.NON_TEST\` swaps your \`DataSource\` for an embedded database unless it already points at a test database (a \`@ServiceConnection\` container, Docker Compose, or a URL from \`@DynamicPropertySource\`); with a database given by \`SPRING_DATASOURCE_URL\`, as in the sandbox, write \`replace = Replace.NONE\`. And \`@DataJpaTest\` logs every SQL statement unless you set \`showSql = false\`.

#### MockMvcTester and RestTestClient

\`MockMvcTester\` (Framework 6.2) wraps \`MockMvc\` in AssertJ: \`assertThat(mvc.get().uri("/orders/{n}", n)).hasStatusOk().bodyJson().isLenientlyEqualTo(...)\`. It throws no checked exceptions, and \`.exchange()\` returns an \`MvcTestResult\` you can inspect. \`RestTestClient\` (Framework 7.0) is one fluent client for three targets: a \`MockMvc\` instance, a running server, or an application context. Boot's \`@AutoConfigureRestTestClient\` binds it to the running server under \`RANDOM_PORT\` and to \`MockMvc\` otherwise. In Boot 4.2 both come with \`spring-boot-starter-webmvc-test\`.

> [!LEGACY]
> \`TestRestTemplate\` is deprecated since Boot 4.2.0 and scheduled for removal in 4.4.0. In Boot 4 it moved to \`spring-boot-resttestclient\` and needs \`@AutoConfigureTestRestTemplate\`. Replace code like this with \`RestTestClient\`:
>
> \`\`\`java
> @SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
> @AutoConfigureTestRestTemplate
> class LegacyOrderApiTest {
>     @Autowired TestRestTemplate rest;
>
>     @Test
>     void readsAnOrder() {
>         ResponseEntity<OrderView> response = rest.getForEntity("/orders/RR-PNQ-2027-000123", OrderView.class);
>         assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
>     }
> }
> \`\`\`

#### @MockitoBean replaces a bean in the context

\`@MockitoBean\` and \`@MockitoSpyBean\` come from Spring Framework (since 6.2, package \`org.springframework.test.context.bean.override.mockito\`); Boot's \`@MockBean\` was removed in Boot 4. A \`@MockitoBean\` field replaces the bean of that type (or name) with a Mockito mock and resets it after each test. \`@TestBean\` replaces a bean with the result of a static factory method. Every override is part of the cache key: for a by-type override, Spring compares the type, the qualifiers **and the field name**.

#### Context caching

The TestContext Framework keeps contexts in a static cache inside the test JVM, so caching works across test classes run in the same Surefire fork. A class whose \`MergedContextConfiguration\` equals an earlier one gets the stored context in milliseconds; anything different builds a new one. The cache holds 32 contexts by default (\`spring.test.context.cache.maxSize\`) and evicts the least recently used. \`@DirtiesContext\` closes a context and removes it. If a context fails to load, later classes with the same key fail immediately: the failure threshold \`spring.test.context.failure.threshold\` defaults to 1. Since Framework 7.0.3 the cache also *pauses* a context when the next test class needs a different one (\`spring.test.context.cache.pause\`, default \`on_context_switch\`): its \`SmartLifecycle\` beans, such as schedulers and message listeners, stop, and they start again when the context is reused. Set the logger \`org.springframework.test.context.cache\` to \`DEBUG\` to see the statistics after every lookup.

{{diagram:l9-2-cache}}`,
  diagrams: [
    {
      id: 'l9-2-beans',
      type: 'raw',
      title: 'Bean definitions in each test context of order-service (recorded)',
      desc:
        'A horizontal bar chart of bean definition counts recorded from the same order-service on Boot 4.2.1. @SpringBootTest: 269 beans, the whole application. @WebMvcTest(OrderController.class): 132 beans, MVC infrastructure and one controller, with the service as a Mockito mock. @DataJpaTest: 90 beans, the DataSource, Flyway, Hibernate and repositories. @RestClientTest(PaySetuClient.class): 52 beans, the client and a mock server. @JsonTest: 34 beans, the JSON mapper and testers.',
      svg: `<svg viewBox="0 0 620 300" xmlns="http://www.w3.org/2000/svg">
<text class="dg-small dg-muted" x="16" y="20">bean definitions in the test context</text>
<text class="dg-text dg-strong" x="200" y="50" text-anchor="end">@SpringBootTest</text>
<text class="dg-small dg-muted" x="200" y="66" text-anchor="end">the whole application</text>
<g class="dg-node dg-service"><rect class="dg-shape" x="212" y="38" width="340" height="30" rx="6"/></g>
<text class="dg-small dg-strong" x="560" y="57">269</text>
<text class="dg-text dg-strong" x="200" y="102" text-anchor="end">@WebMvcTest</text>
<text class="dg-small dg-muted" x="200" y="118" text-anchor="end">MVC + OrderController</text>
<g class="dg-node dg-box"><rect class="dg-shape" x="212" y="90" width="167" height="30" rx="6"/></g>
<text class="dg-small dg-strong" x="387" y="109">132</text>
<text class="dg-text dg-strong" x="200" y="154" text-anchor="end">@DataJpaTest</text>
<text class="dg-small dg-muted" x="200" y="170" text-anchor="end">JPA, Flyway, repositories</text>
<g class="dg-node dg-box"><rect class="dg-shape" x="212" y="142" width="114" height="30" rx="6"/></g>
<text class="dg-small dg-strong" x="334" y="161">90</text>
<text class="dg-text dg-strong" x="200" y="206" text-anchor="end">@RestClientTest</text>
<text class="dg-small dg-muted" x="200" y="222" text-anchor="end">PaySetuClient + mock server</text>
<g class="dg-node dg-box"><rect class="dg-shape" x="212" y="194" width="66" height="30" rx="6"/></g>
<text class="dg-small dg-strong" x="286" y="213">52</text>
<text class="dg-text dg-strong" x="200" y="258" text-anchor="end">@JsonTest</text>
<text class="dg-small dg-muted" x="200" y="274" text-anchor="end">JSON mapper + testers</text>
<g class="dg-node dg-box"><rect class="dg-shape" x="212" y="246" width="43" height="30" rx="6"/></g>
<text class="dg-small dg-strong" x="263" y="265">34</text>
</svg>`,
    },
    {
      id: 'l9-2-cache',
      type: 'timeline',
      title: 'Nine test classes, five contexts: the recorded context-cache run',
      desc:
        'Lanes are the five application contexts that the run built; ticks are the nine test classes in order. Context 1 is built for OrderApiTest and reused by OrderHistoryApiTest. CheckoutApiTest, with a @MockitoBean field named paySetu, builds context 2, and context 1 is paused. RefundApiTest, with the same mock and field name, reuses context 2. CancellationApiTest names its mock field paySetuClient and builds context 3. NightFeeTest sets a different property and builds context 4. TrackingApiTest reuses context 1, which is restarted. ResetsOrderBookTest reuses context 1 and closes it with @DirtiesContext, so ReportsApiTest, with the same configuration as the first class, builds context 5.',
      labelW: 92,
      stepW: 84,
      lanes: [
        { id: 'c1', label: 'context #1' },
        { id: 'c2', label: 'context #2' },
        { id: 'c3', label: 'context #3' },
        { id: 'c4', label: 'context #4' },
        { id: 'c5', label: 'context #5' },
      ],
      events: [
        { lane: 'c1', at: 0, label: 'OrderApi: new', kind: 'commit' },
        { lane: 'c1', at: 1, label: 'History: hit', kind: 'ok' },
        { lane: 'c1', at: 2, label: 'paused', kind: 'wait' },
        { lane: 'c2', at: 2, label: 'Checkout: new', kind: 'commit' },
        { lane: 'c2', at: 3, label: 'Refund: hit', kind: 'ok' },
        { lane: 'c2', at: 4, label: 'paused', kind: 'wait' },
        { lane: 'c3', at: 4, label: 'Cancel: new', kind: 'commit' },
        { lane: 'c3', at: 5, label: 'paused', kind: 'wait' },
        { lane: 'c4', at: 5, label: 'NightFee: new', kind: 'commit' },
        { lane: 'c4', at: 6, label: 'paused', kind: 'wait' },
        { lane: 'c1', at: 6, label: 'Tracking: restart', kind: 'ok' },
        { lane: 'c1', at: 7, label: 'Resets: hit, closed', kind: 'rollback' },
        { lane: 'c5', at: 8, label: 'Reports: new', kind: 'commit' },
      ],
    },
  ],
  example: {
    intro:
      'The first project is a small `order-service`: a controller, a service, a JPA repository on PostgreSQL 19 with Flyway, and a `RestClient` adapter for PaySetu. Five test classes each use a different kind of context, and each prints which application beans its context holds, through `SliceReport`. The second project runs nine `@SpringBootTest` classes in a fixed order and prints, after each class, the last cache statistics line that spring-test logged. A `SmartLifecycle` bean numbers the contexts and reports when it is started and stopped.',
    tabs: [
      { label: 'Five kinds of test context', example: 'm09/l9-2/slices' },
      { label: 'Context cache statistics', example: 'm09/l9-2/context-cache' },
    ],
    after:
      'Read the first run as a table. The `@WebMvcTest` context has the controller but only a mock of `OrderService`, no repository and no `DataSource`; it still produced a real RFC 9457 body for the 404, because the MVC infrastructure is in the slice. `@JsonTest` loaded 34 beans and showed what Boot\'s Jackson 3 mapper writes: `"total":85.00` as a number and `placedAt` as an ISO-8601 string. `@DataJpaTest` talked to PostgreSQL 19.0, thanks to `replace = NONE`, and its `@AfterTransaction` check proved the test rolled back. In the second run, `missCount` is the number of contexts built: five for nine classes. `CheckoutApiTest` and `RefundApiTest` shared context 2 because their `@MockitoBean` fields have the same type and name; `CancellationApiTest` differs only in the field name and paid for context 3. Each switch printed "poller stopped" for the context left behind (the Framework 7 pause), and `TrackingApiTest` restarted context 1 instead of building it again. `@DirtiesContext` closed context 1, so `ReportsApiTest`, identical to the first class, built context 5.',
  },
  tryIt: [
    {
      id: 'l9-2-t1',
      type: 'predict',
      prompt:
        'These four classes run in one Surefire fork, in this order. How many application contexts does Spring build?',
      code: `@SpringBootTest @AutoConfigureMockMvc
class A_OrderApiTest { }

@SpringBootTest @AutoConfigureMockMvc
class B_CheckoutTest { @MockitoBean PaySetuClient paySetu; }

@SpringBootTest @AutoConfigureMockMvc
class C_RefundTest { @MockitoBean PaySetuClient paySetu; }

@SpringBootTest(properties = "spring.jpa.show-sql=true") @AutoConfigureMockMvc
class D_DebugSqlTest { }`,
      options: [
        { text: '1', correct: false, why: 'A mock override and an extra property both change the cache key, so B and D cannot reuse A\'s context.' },
        { text: '3', correct: true, why: 'A builds one; B builds a second because of the override; C has the same override type and field name as B, so it reuses B\'s context; D\'s extra property builds a third. The recorded run shows the same pattern with `CheckoutApiTest` and `RefundApiTest`.' },
        { text: '4', correct: false, why: 'That would be true if C named its field differently (for example `paySetuClient`), as `CancellationApiTest` does in the recording.' },
        { text: '2', correct: false, why: 'Properties set on `@SpringBootTest` are part of the key too, so D cannot share with A.' },
      ],
    },
    {
      id: 'l9-2-t2',
      type: 'fill',
      prompt:
        'Complete the slice test for the order controller so that the service is replaced by a mock and requests are checked with AssertJ.',
      code: `@___(OrderController.class)
class OrderControllerTest {
    @Autowired ___ mvc;
    @___ OrderService orders;
}`,
      blanks: [['WebMvcTest', '@WebMvcTest'], ['MockMvcTester'], ['MockitoBean', '@MockitoBean']],
      why: '`@WebMvcTest(OrderController.class)` loads the MVC slice with that controller; `MockMvcTester` is the AssertJ API over `MockMvc`; `@MockitoBean` (from Spring Framework, not Boot\'s removed `@MockBean`) puts a Mockito mock in place of `OrderService`.',
    },
    {
      id: 'l9-2-t3',
      type: 'design',
      prompt:
        'The `order-service` suite has 140 test classes and takes nine minutes. The debug log shows 61 contexts built. Which change cuts the time most?',
      options: [
        { text: 'Raise `spring.test.context.cache.maxSize` to 100.', correct: false, why: 'Contexts are built because their keys differ, not because they are evicted; a bigger cache does not reduce `missCount`.' },
        { text: 'Standardise test configuration: shared base classes or meta-annotations with the same `@MockitoBean` fields and properties, slices for web and data tests, and no `@DirtiesContext` without a reason.', correct: true, why: 'Fewer distinct keys means fewer contexts. Teams typically end with a handful of shapes (web slice, data slice, one or two full contexts), and `missCount` tells you whether it worked.' },
        { text: 'Run every class in its own JVM with `forkCount=1C` and `reuseForks=false`.', correct: false, why: 'The cache lives in the JVM, so a fresh JVM per class throws every context away and builds even more.' },
        { text: 'Replace all slices with `@SpringBootTest` so that every class shares one context.', correct: false, why: 'Only classes with identical configuration share; mocks and properties still split them, and each context is now the full 269-bean application.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Using `@SpringBootTest` for every test, including pure controller and JSON checks.',
      fix: 'Use the smallest slice that contains what the test exercises: `@WebMvcTest` for request mapping, validation, error bodies and security rules; `@DataJpaTest` or `@JdbcTest` for queries; `@SpringBootTest` for a few end-to-end flows.',
    },
    {
      mistake: 'Each test class declares its own mix of `@MockitoBean` fields and properties, so the suite builds dozens of contexts.',
      fix: 'Agree on a few test shapes and share them through abstract base classes or custom meta-annotations. Watch `missCount` in the `org.springframework.test.context.cache` DEBUG log.',
    },
    {
      mistake: 'A `@DataJpaTest` against a database from `SPRING_DATASOURCE_URL` fails with "Failed to replace DataSource with an embedded database", or silently runs on H2 because H2 is on the test classpath.',
      fix: 'Write `@AutoConfigureTestDatabase(replace = Replace.NONE)` (or set `spring.test.database.replace=none`), or provide the database with a `@ServiceConnection` container, which the default `NON_TEST` leaves alone.',
    },
    {
      mistake: 'Putting `@EnableScheduling`, `@EnableCaching` or `@Bean` methods on the `@SpringBootApplication` class.',
      fix: 'Slices load the main class, so its extras leak into every test. Move them into separate `@Configuration(proxyBeanMethods = false)` classes, which slices do not scan.',
    },
    {
      mistake: 'Expecting a `@Transactional` `RANDOM_PORT` test to roll back what the endpoint wrote.',
      fix: 'The server handles the request on its own thread and transaction. Use unique data per test, clean up in `@AfterEach`, or test the transaction boundaries in a slice.',
    },
    {
      mistake: 'Writing new integration tests with `TestRestTemplate` or `@MockBean` copied from Boot 3 examples.',
      fix: '`@MockBean` is gone in Boot 4 and `TestRestTemplate` is deprecated in 4.2. Use `@MockitoBean` and `RestTestClient` with `@AutoConfigureRestTestClient`.',
    },
  ],
  production:
    'Context count is the main lever on the time of a Spring test suite, and that time decides whether developers run the suite before pushing. A full `order-service` context with JPA, Flyway and Kafka takes seconds to start; fifty of them make a ten-minute build that people stop running locally. Teams that keep builds fast agree on test shapes early: a web-slice base class that mocks the service layer, a data-slice base class on PostgreSQL, and one or two `@SpringBootTest` configurations for flows that cross layers. They review new `@MockitoBean` fields and `properties` like any other cost, and fail the build when the context count grows, by counting `missCount` in the DEBUG log or the "Started ... in" lines. Slices also improve diagnosis: when the `@WebMvcTest` for the order API fails, the cause is in the web layer, not in Kafka configuration. Do not mistake slices for complete coverage, though: they replace the database, the broker and other services, so keep a few full-context tests that run against real infrastructure (lesson 9.3). Context pausing in Framework 7 removes a classic source of flakiness: a cached context\'s scheduler or Kafka listener no longer runs while other test classes are using a different context.',
  deeper:
    'The cache key is `MergedContextConfiguration`, whose `equals` compares the configuration classes and locations, initialisers, active profiles, property source locations and inlined properties, the context loader, the parent configuration and the set of `ContextCustomizer`s. Boot and Framework features join the key through customisers: `@Import` on a test class becomes an `ImportsContextCustomizer`, bean overrides become a `BeanOverrideContextCustomizer` holding the override handlers (type, name, qualifiers and, for by-type lookups, the field name), and `@DynamicPropertySource` methods become a `DynamicPropertiesContextCustomizer`. That is why a mock declared in a shared base class keeps the key stable while the same mock repeated with different names does not. Contexts live in a static `DefaultContextCache`, one per class loader, so Surefire\'s `forkCount` and `reuseForks` settings directly control how much sharing is possible. Slices are open for extension: a custom `@AutoConfigure...` annotation meta-annotated with `@ImportAutoConfiguration` and its own `.imports` file adds auto-configurations to a slice, which is how Boot\'s own `@AutoConfigureRestTestClient` works. AOT-processed test contexts (`spring.aot.enabled` for tests) precompute the bean definitions, which helps when a suite must also run on GraalVM Native Image.',
  interview: {
    answer:
      'They answer different questions. `@WebMvcTest` starts a slice: Spring MVC, the controller I name, its advice, filters, converters and security, but no services, repositories or `DataSource`, so I replace the service with `@MockitoBean` and drive requests with `MockMvcTester`. It is fast and ideal for mapping, validation, error bodies and access rules. `@SpringBootTest` starts the whole application, optionally on a random port, so I use it for a few flows that cross layers, with `RestTestClient` and real infrastructure. On our order-service the web slice had 132 beans against 269 for the full context. I also keep the number of distinct test configurations small, because Spring caches contexts by configuration and every different mock or property builds a new one.',
    followUps: [
      {
        q: 'How does Spring decide whether a test class can reuse a cached context?',
        a: 'It compares the merged configuration: configuration classes, profiles, properties, imports, bean overrides and other customisers. If they are equal, the context comes from a static cache in the test JVM; otherwise a new one is built. The DEBUG log for `org.springframework.test.context.cache` shows hits and misses.',
      },
      {
        q: 'What replaces `TestRestTemplate` and `@MockBean` in Boot 4?',
        a: '`RestTestClient` from Framework 7, injected with `@AutoConfigureRestTestClient`; `TestRestTemplate` is deprecated in 4.2 and due to be removed in 4.4. `@MockBean` was removed; use Spring Framework\'s `@MockitoBean` and `@MockitoSpyBean`.',
      },
    ],
  },
  recall: {
    line: 'Smallest slice that covers the test; @MockitoBean for what the slice leaves out; RestTestClient, not TestRestTemplate; few distinct configurations so the context cache hits.',
    cards: [
      { front: 'What does `@WebMvcTest(OrderController.class)` load, and what does it leave out?', back: 'MVC infrastructure, that controller, `@ControllerAdvice`, filters, converters, `WebMvcConfigurer`, Jackson and security. It leaves out services, repositories, other components and the `DataSource`.' },
      { front: 'What is the default of `@AutoConfigureTestDatabase(replace = ...)` in Boot 4.2, and what does it do?', back: '`Replace.NON_TEST`: it replaces the `DataSource` with an embedded one unless it already points at a test database, such as a `@ServiceConnection` container or a `@DynamicPropertySource` URL. Use `Replace.NONE` for an external database.' },
      { front: 'Name four things that make Spring build a new test context instead of reusing one.', back: 'Different `@MockitoBean` or `@MockitoSpyBean` fields (type, qualifiers or field name), different `properties` or `@TestPropertySource`, different `@Import` or active profiles, and `@DirtiesContext` closing the previous one.' },
      { front: 'What does Spring Framework 7 do to a cached context that is not in use?', back: 'It pauses it when the next test class needs a different context (`spring.test.context.cache.pause`, default `on_context_switch`): `SmartLifecycle` beans stop and start again when the context is reused.' },
    ],
  },
  quick: [
    {
      id: 'l9-2-q1',
      type: 'single',
      prompt: 'Which client should a new Boot 4.2 integration test use to call the application on a random port?',
      options: [
        { text: '`RestTestClient`, injected with `@AutoConfigureRestTestClient`', correct: true, why: 'It is the Framework 7 test client, and Boot binds it to the running server under `RANDOM_PORT`.' },
        { text: '`TestRestTemplate`', correct: false, why: 'Deprecated since Boot 4.2.0, scheduled for removal in 4.4.0.' },
        { text: 'A plain `RestTemplate` built in the test', correct: false, why: '`RestTemplate` is deprecated for removal in Framework 7.1, and you would lose the test client\'s assertions and base URL handling.' },
      ],
    },
    {
      id: 'l9-2-q2',
      type: 'multi',
      prompt: 'Which statements about `@DataJpaTest` are true? Select all that apply.',
      options: [
        { text: 'Each test runs in a transaction that is rolled back afterwards.', correct: true, why: 'The annotation is meta-annotated with `@Transactional`; the recorded `@AfterTransaction` check found no rows.' },
        { text: 'It loads `@Service` beans so that repositories can be tested through them.', correct: false, why: 'Services are not part of the slice; import one explicitly with `@Import` if a test needs it.' },
        { text: 'It runs Flyway migrations before the tests.', correct: true, why: 'Flyway\'s auto-configuration is in the slice, so the schema is the production schema.' },
        { text: 'It logs SQL unless you set `showSql = false`.', correct: true, why: 'Its `showSql` attribute defaults to `true`.' },
      ],
    },
    {
      id: 'l9-2-q3',
      type: 'short',
      prompt: 'Which logger, set to `DEBUG`, prints "Spring test ApplicationContext cache statistics" with hit and miss counts?',
      accept: ['org.springframework.test.context.cache', '/^logging\\.level\\.org\\.springframework\\.test\\.context\\.cache(=debug)?$/i'],
      answer: '`org.springframework.test.context.cache`',
      why: 'The recorded run set it in `logback-test.xml`. `missCount` is the number of contexts the suite had to build.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Testing Spring Boot applications', url: 'https://docs.spring.io/spring-boot/reference/testing/spring-boot-applications.html' },
    { title: 'Spring Framework reference: Context caching', url: 'https://docs.spring.io/spring-framework/reference/testing/testcontext-framework/ctx-management/caching.html' },
    { title: 'Spring Framework reference: MockMvcTester (AssertJ integration)', url: 'https://docs.spring.io/spring-framework/reference/testing/mockmvc/assertj.html' },
  ],
};
