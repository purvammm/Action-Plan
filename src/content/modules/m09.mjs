// M9 · Testing Spring applications
// Each lesson lives in its own file (m09-l9-1.mjs ... m09-l9-5.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
// The lab "A test suite for order-service" (lab-m09-testing) follows lesson 9.5.
import l9_1 from './m09-l9-1.mjs';
import l9_2 from './m09-l9-2.mjs';
import l9_3 from './m09-l9-3.mjs';
import l9_4 from './m09-l9-4.mjs';
import l9_5 from './m09-l9-5.mjs';

const quiz = [
  {
    id: 'm09-q01',
    type: 'single',
    prompt:
      '`CheckoutService` sent `new PaymentRequest(orderId, new BigDecimal("85.00"), vpa, orderId)` to the PaySetu mock. The test then runs `verify(paySetu).collect(new PaymentRequest(orderId, new BigDecimal("85"), vpa, orderId))`. What happens?',
    options: [
      { text: 'The verification fails with "Wanted but not invoked", listing the one call that did happen.', correct: true, why: 'The record\'s `equals` uses `BigDecimal.equals`, which compares scale, so `85` and `85.00` differ. Recorded in lesson 9.1; capture the argument and use `isEqualByComparingTo` instead.' },
      { text: 'It passes, because Mockito compares numbers by value.', correct: false, why: 'Mockito uses the argument\'s `equals` unless you give a matcher.' },
      { text: 'It fails with `UnnecessaryStubbingException`.', correct: false, why: 'That exception is about stubs that no test path used, not about verification.' },
      { text: 'It fails to compile.', correct: false, why: 'Both expressions are valid `PaymentRequest` values; the difference only shows at run time.' },
    ],
  },
  {
    id: 'm09-q02',
    type: 'multi',
    prompt: 'Which choices make the unit test of the 20-minute delivery promise give the same result on every machine and every day? Select all that apply.',
    options: [
      { text: 'Inject a `Clock` and pass `Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"))`', correct: true, why: 'The test controls "now" completely, so 19:10 IST plus 20 minutes is always 19:30.' },
      { text: 'Format times with an explicit store zone instead of `ZoneId.systemDefault()`', correct: true, why: 'The flaky slip in lesson 9.5 printed 14:00 on a UTC agent because it used the machine\'s zone.' },
      { text: 'Call `Thread.sleep(1_000)` to let real time pass', correct: false, why: 'Sleeping makes the test slow and still depends on the wall clock.' },
      { text: 'Mock `Clock` with Mockito and stub `instant()`', correct: false, why: '`Clock.fixed` is a real, simpler implementation; mocking a value-like JDK type is the kind of mock lesson 9.1 warns against.' },
      { text: 'Keep the boundary rows at exactly 20 minutes and 20 minutes plus one second', correct: true, why: 'Boundaries are where the `<=` versus `<` mutants survive, as PIT showed in lesson 9.5.' },
    ],
  },
  {
    id: 'm09-q03',
    type: 'match',
    prompt: 'Match each test tool to the job it does best.',
    pairs: [
      { left: '`MockMvcTester`', right: 'AssertJ assertions on MVC responses without a server' },
      { left: '`RestTestClient`', right: 'One fluent client for MockMvc or a server on a random port' },
      { left: '`MockRestServiceServer`', right: 'Stub a `RestClient` call with no socket opened' },
      { left: 'WireMock', right: 'A real HTTP stand-in with delays, faults and scenarios' },
      { left: '`JacksonTester`', right: 'Check the JSON that the application\'s mapper writes and reads' },
      { left: '`TestEntityManager`', right: 'Persist fixtures inside a `@DataJpaTest`' },
    ],
    why: 'Each tool sits at one layer. Picking the one that matches the risk keeps tests fast and their failures precise: request mapping in MockMvc, real HTTP behaviour in WireMock, serialisation in `@JsonTest`, persistence on a real database.',
  },
  {
    id: 'm09-q04',
    type: 'single',
    prompt: 'You want to check that `POST /orders` with an invalid UPI address returns a 400 problem detail and never reaches `OrderService`. Which test set-up fits best?',
    options: [
      { text: '`@WebMvcTest(OrderController.class)` with `@MockitoBean OrderService` and `MockMvcTester`, then `then(orders).shouldHaveNoInteractions()`', correct: true, why: 'Validation, error handling and JSON are all in the MVC slice; the recorded slice test did exactly this with 132 beans.' },
      { text: '`@SpringBootTest(webEnvironment = RANDOM_PORT)` with PostgreSQL and Kafka', correct: false, why: 'It works, but starts 269 beans and real infrastructure to test something the web layer decides alone.' },
      { text: 'A plain unit test that calls the controller method directly', correct: false, why: 'Bean Validation and the problem-details handling happen in Spring MVC, not inside the method, so a direct call skips them.' },
      { text: '`@DataJpaTest`', correct: false, why: 'That slice has no web layer at all.' },
    ],
  },
  {
    id: 'm09-q05',
    type: 'short',
    prompt: 'Which Spring Framework annotation replaces Boot 3\'s removed `@MockBean` in Boot 4 tests?',
    accept: ['@MockitoBean', 'MockitoBean', '/^@?(org\\.springframework\\.test\\.context\\.bean\\.override\\.mockito\\.)?mockitobean$/i'],
    answer: '`@MockitoBean` (with `@MockitoSpyBean` for spies)',
    why: 'Both live in `org.springframework.test.context.bean.override.mockito` since Framework 6.2. Each one becomes part of the context cache key.',
  },
  {
    id: 'm09-q06',
    type: 'multi',
    prompt: 'Two `@SpringBootTest` classes are otherwise identical. Which differences make Spring build a second application context? Select all that apply.',
    options: [
      { text: 'One declares `@MockitoBean PaySetuClient paySetu`, the other `@MockitoBean PaySetuClient paySetuClient`', correct: true, why: 'For by-type overrides the field name is part of the key, as `CancellationApiTest` showed in lesson 9.2 by building context 3.' },
      { text: 'One sets `properties = "rasoi.fees.night-surcharge=20.00"`', correct: true, why: 'Inlined properties are part of the key; `NightFeeTest` built its own context.' },
      { text: 'One has three `@Test` methods, the other one', correct: false, why: 'Test methods do not affect the context configuration.' },
      { text: 'One is annotated `@ActiveProfiles("perf")`', correct: true, why: 'Active profiles are part of `MergedContextConfiguration`.' },
      { text: 'They have different `@Order` values for the class orderer', correct: false, why: '`@Order` only decides when the class runs.' },
    ],
  },
  {
    id: 'm09-q07',
    type: 'single',
    prompt: 'A `@TestConfiguration` declares `@Bean @ServiceConnection GenericContainer<?> valkey()` with no further attributes. What goes wrong?',
    options: [
      { text: 'Boot cannot tell from the return type which connection details to create; add `@ServiceConnection(name = "redis")`.', correct: true, why: 'For `@Bean` methods Boot does not call the method to read the image name; a typed container or the `name` hint is needed, as in the recorded `ContainersConfig`.' },
      { text: 'Nothing: Boot always reads the image name from the container.', correct: false, why: 'That works for containers in static fields, not for `@Bean` methods, which Boot will not call early.' },
      { text: 'The container starts twice, once per test class.', correct: false, why: 'A bean container lives as long as its context; cached contexts share it.' },
      { text: 'Testcontainers refuses `GenericContainer` in version 2.', correct: false, why: '`GenericContainer` is still the base of every container in Testcontainers 2.' },
    ],
  },
  {
    id: 'm09-q08',
    type: 'order',
    prompt: 'Put the steps of a test run with a `@Bean @ServiceConnection PostgreSQLContainer` in order.',
    items: [
      'Testcontainers looks for a Docker daemon',
      'Testcontainers starts the Ryuk companion container',
      'postgres:19 starts with port 5432 mapped to a random host port',
      'The wait strategy sees "ready to accept connections" twice',
      'Boot creates JdbcConnectionDetails from the container',
      'Flyway migrates the schema and the tests run',
      'The context closes the container when the JVM ends',
    ],
    why: 'Discovery and Ryuk come first, then the container and its readiness check; only then can Boot hand connection details to the DataSource and Flyway. Clean-up happens when the context closes, with Ryuk as the safety net after a crash.',
  },
  {
    id: 'm09-q09',
    type: 'single',
    prompt: 'In lesson 9.3\'s run with a migration "ported" to H2, which result is the most dangerous for a team that relies on H2?',
    options: [
      { text: 'H2 accepted a second ACTIVE reservation for the same order line, because the partial unique index could not be created.', correct: true, why: 'A missing constraint passes silently: without a test that expects the rejection, the suite stays green while production behaves differently.' },
      { text: 'The upsert failed with a syntax error.', correct: false, why: 'Loud failures are annoying but safe: you notice them at once.' },
      { text: 'The production migration failed on `timestamptz`.', correct: false, why: 'Also loud, so the team finds out immediately; the silent difference is worse.' },
      { text: 'PostgreSQL passed all four tests.', correct: false, why: 'That is the expected, correct result.' },
    ],
  },
  {
    id: 'm09-q10',
    type: 'single',
    prompt: 'A developer renames the response field `status` to `state` in `payment-service`. With Pact in place, when and where does the team find out?',
    options: [
      { text: 'In `payment-service`\'s own build: provider verification fails with "Actual map is missing the following keys: status".', correct: true, why: 'The provider replays `order-service`\'s pact against itself on every build, so the break shows before either service is released.' },
      { text: 'In `order-service`\'s build, when its consumer test runs.', correct: false, why: 'The consumer test runs against Pact\'s mock, which still answers with `status`; the provider is where the change happened.' },
      { text: 'Only in production, when checkout fails.', correct: false, why: 'That is what happens without contracts or an end-to-end test.' },
      { text: 'Never, because Pact allows extra fields.', correct: false, why: 'Extra fields are allowed; a missing field the consumer reads is not.' },
    ],
  },
  {
    id: 'm09-q11',
    type: 'multi',
    prompt: 'Which statements about contract testing for Rasoi Rush on Boot 4.2 are true? Select all that apply.',
    options: [
      { text: 'Spring Cloud Contract is not part of the Spring Cloud 2026.0 train; its last release is 5.0.3.', correct: true, why: 'Checked on Maven Central: the 2026.0.1 BOM has no Contract entry, and 5.0.3 belongs to the 2025.1 train.' },
      { text: 'A pact protects the provider only once the provider\'s build verifies it.', correct: true, why: 'An unverified pact is documentation; verification and `can-i-deploy` make it a gate.' },
      { text: 'PaySetu should verify `payment-service`\'s pact in its own pipeline.', correct: false, why: 'Third parties do not run your contracts; simulate them with WireMock and smoke-test their sandbox.' },
      { text: 'Consumers should list only the response fields they read.', correct: true, why: 'That leaves providers free to add fields, as `orderNumber` and `amount` showed.' },
      { text: 'An OpenAPI diff that reports "backward compatible" proves no consumer breaks.', correct: false, why: 'It checks structure, not meaning; semantic changes pass it.' },
    ],
  },
  {
    id: 'm09-q12',
    type: 'short',
    prompt: 'Which Maven plugin runs `*IT` test classes and fails the build only in the `verify` phase?',
    accept: ['maven-failsafe-plugin', 'Failsafe', 'failsafe', 'Maven Failsafe', '/^(the )?(maven[- ])?failsafe( plugin)?$/i', 'maven-failsafe'],
    answer: '`maven-failsafe-plugin` (Failsafe)',
    why: 'Failsafe runs in `integration-test` and fails in `verify`, after `post-integration-test` has stopped anything the tests started. Boot\'s parent configures its goals, but you must declare it in `<build><plugins>`.',
  },
  {
    id: 'm09-q13',
    type: 'order',
    prompt: 'Put these phases of `./mvnw verify` in the order Maven runs them.',
    items: ['test', 'package', 'pre-integration-test', 'integration-test', 'post-integration-test', 'verify'],
    why: 'Surefire\'s unit and slice tests run before packaging, Failsafe\'s integration tests after it, and the build fails at `verify` so that the post-integration clean-up still runs.',
  },
  {
    id: 'm09-q14',
    type: 'match',
    prompt: 'Match each flaky-test symptom to its most likely cause.',
    pairs: [
      { left: 'Prints "14:00" on CI where the laptop printed "19:30"', right: 'The machine\'s default time zone' },
      { left: 'Passes alone, fails when another test runs first', right: 'Shared mutable static state' },
      { left: 'Fails only on slow or busy agents', right: 'A fixed `Thread.sleep` before an assertion' },
      { left: '"Address already in use" when two builds run at once', right: 'A fixed port' },
    ],
    why: 'Each symptom points at a hidden dependency, and each has a structural fix: an explicit zone or `Clock`, fresh state per test, Awaitility, random ports.',
  },
  {
    id: 'm09-q15',
    type: 'single',
    prompt: 'A JaCoCo report shows coverage that no current test can explain. What is the most likely reason?',
    options: [
      { text: '`prepare-agent` appends to an existing `target/jacoco.exec`, so data from an earlier run is included.', correct: true, why: 'Append is the default; lesson 9.5\'s run deletes the file before each suite for exactly this reason.' },
      { text: 'JaCoCo counts lines covered by PIT\'s mutants.', correct: false, why: 'PIT runs in its own JVMs and does not write to the JaCoCo execution data.' },
      { text: 'Branch coverage includes lines from test classes.', correct: false, why: 'JaCoCo reports the main classes; test classes are not part of the report.' },
      { text: 'JaCoCo estimates coverage from the source code.', correct: false, why: 'It measures execution with a Java agent; nothing is estimated.' },
    ],
  },
];

export default {
  id: 'm09',
  num: 9,
  phase: 4,
  title: 'Testing Spring applications',
  intro:
    'In the weeks after the leaked order list, Rasoi Rush released fixes to `order-service` almost every day, and twice a release passed every test and still broke checkout: once a Flyway migration that ran on H2 but failed on PostgreSQL, once a renamed JSON field that `payment-service` no longer understood. This module builds the suite that stops both, and keeps it fast enough that people run it. You will write unit tests that fail for real bugs, choose Boot test slices and control the context cache, run PostgreSQL, Redis and Kafka in Testcontainers, guard service boundaries with Pact contracts, WireMock and OpenAPI diffs, and judge the whole suite with JaCoCo, PIT and a hunt for flaky tests. Every behaviour shown is recorded from JUnit 6.1.3 and Boot 4.2.1 runs. The lab *A test suite for order-service* then puts it together under a four-minute build.',
  objectives: [
    'Write fast, readable unit tests with JUnit 6, AssertJ and Mockito strict stubs, using fakes, captors, a fixed `Clock` and test-data builders.',
    'Choose between `@WebMvcTest`, `@DataJpaTest`, `@JsonTest`, `@RestClientTest` and `@SpringBootTest`, replace beans with `@MockitoBean`, and call the application with `MockMvcTester` and `RestTestClient`.',
    'Keep a Spring test suite fast by controlling the context cache, and read its statistics.',
    'Run integration tests against PostgreSQL, Redis and Kafka with Testcontainers 2 and `@ServiceConnection`, and explain why H2 is no substitute.',
    'Protect service boundaries with Pact consumer contracts and provider verification, WireMock simulations of PaySetu, and OpenAPI diffs.',
    'Design a test strategy with Surefire and Failsafe, judge it with JaCoCo and PIT, and remove the causes of flaky tests.',
  ],
  lessons: [l9_1, l9_2, l9_3, l9_4, l9_5],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m09',
    title: 'Review: Testing Spring applications',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m06', 'm08', 'm09'],
        count: 12,
        body: 'Twelve questions mixed from JPA and Hibernate, Spring Security and this module. Commit to each answer before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M9 lesson with your lowest score and rebuild it from its recorded output, not from memory. For 9.1, cover the second run and say which tool printed each of the four messages and why. For 9.2, predict the context number and `missCount` for each of the nine classes in the cache run, then check. For 9.3, explain each H2 failure aloud and say which one would pass silently in a real project. For 9.4, retell the pact file line by line and explain why the provider\'s extra fields passed but the rename failed. For 9.5, name the mutant behind each survivor line and the row of `RulesTest` that kills it. Finish with that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'Your team\'s `order-service` suite takes 14 minutes, uses H2 for repository tests and mocks `payment-service`, and in one month it let two bugs reach production: a migration that failed on PostgreSQL and a renamed field that broke checkout. Walk me through the test strategy you would put in place, and how you would show that it works.',
      points: [
        'Start from the escaped bugs: which test level should have caught each one, and why it did not.',
        'Replace H2 with PostgreSQL in Testcontainers (`@ServiceConnection`, production migrations), with the reasons: syntax, constraints, transaction behaviour, dialect.',
        'Add Pact contracts between `order-service` and `payment-service`, verified in the provider build and gated with `can-i-deploy`; WireMock for PaySetu\'s failure modes.',
        'Shape the rest by risk: unit tests with boundary rows for rules, slices for web and JSON, a few end-to-end smoke tests.',
        'Make it fast: fewer distinct Spring context configurations, containers started once per context, Failsafe for `*IT`, measured context count and class times.',
        'Prove it: build time before and after, a PIT score of 70% or more on the domain module, and a flaky-test log with owners.',
      ],
      model:
        'I would start from the two escaped bugs, because each tells me which layer is missing. The migration bug passed because H2 is a different database: it has no `timestamptz`, no partial indexes and no `on conflict do update`, and it behaves differently after an error. So repository and migration tests move to PostgreSQL 19 in Testcontainers, declared as `@Bean` containers with `@ServiceConnection` so that cached contexts share them, running the real Flyway migrations. The renamed field passed because each service only tested itself, so I would add a Pact contract: `order-service` records the request and the fields it reads, `payment-service` verifies that pact in its own build, and `can-i-deploy` gates the release. PaySetu cannot verify contracts, so WireMock covers its slow replies, 503s and dropped connections. Then I would rebalance: pricing and promise rules get unit tests with boundary rows, controllers and JSON get `@WebMvcTest` and `@JsonTest`, and only a few flows use `@SpringBootTest`. For speed, I would read the context-cache log, standardise the test configurations so there are a handful of contexts instead of dozens, and move container tests into Failsafe as `*IT`. To show it works, I would report the build time before and after, aiming for under four minutes, a PIT mutation score of at least 70% on the domain module, and a list of flaky tests with owners and causes, not reruns.',
    },
  },
  summary: `A useful test fails for a real bug, passes otherwise, and runs fast enough that people run it. Every choice in this module serves those three properties.

- **Unit tests (9.1):** JUnit 6.1.3, AssertJ and Mockito 5 with strict stubs. Real values from test-data builders, a fixed \`Clock\`, boundary rows, mocks only for remote roles, fakes for your own ports, \`verify\` only for commands. Load Mockito as a \`-javaagent\` on JDK 21+.
- **Slices (9.2):** the smallest context that holds what the test exercises; \`@MockitoBean\` for the rest; \`MockMvcTester\` and \`RestTestClient\` (\`TestRestTemplate\` is deprecated in 4.2). Contexts are cached by configuration, so every distinct mock, property or import costs a context.
- **Testcontainers (9.3):** \`testcontainers-*\` 2.0.5 modules, \`@Bean @ServiceConnection\` containers that live as long as the context, the external-services switch when there is no Docker, and never H2 for a PostgreSQL service.
- **Boundaries (9.4):** Pact between your own services, WireMock for PaySetu, an OpenAPI diff against the last release.
- **Strategy (9.5):** shape by risk; Surefire for \`*Test\`, Failsafe for \`*IT\`; JaCoCo finds untested code, PIT measures whether tests notice bugs; flaky tests have causes.

| Risk | Test with |
|---|---|
| Pricing, promise and order rules | unit tests with boundary rows, PIT on the module |
| Request mapping, validation, error bodies, access rules | \`@WebMvcTest\` + \`MockMvcTester\` |
| JSON shape | \`@JsonTest\` + \`JacksonTester\` |
| Queries, migrations, constraints, locks | \`@DataJpaTest\` or \`@JdbcTest\` on PostgreSQL in Testcontainers |
| Calls to your other services | Pact consumer test + provider verification |
| Calls to PaySetu | WireMock with delays, 503s and faults |
| A few flows end to end | \`@SpringBootTest(RANDOM_PORT)\` + \`RestTestClient\` |

#### Top traps

1. \`BigDecimal\` equality, directly or inside a record: use \`isEqualByComparingTo\`.
2. Mocking values or types you do not own.
3. A new Spring context per test class because mocks and properties differ, even only in a field name.
4. \`@DataJpaTest\` silently swapping your database, or running on H2.
5. \`@Container\` static fields with cached contexts.
6. WireMock changing the HTTP client your tests use.
7. Treating coverage as quality, and sleeping instead of waiting.`,
  cheatsheets: [
    {
      id: 'cs-testing',
      title: 'Testing',
      intro: 'The annotations, settings and commands of this module, for JUnit 6.1.3, Mockito 5.24.0, AssertJ 3.27.7, Testcontainers 2.0.5, Pact JVM 4.7.7, WireMock Spring Boot 4.4.5, JaCoCo 0.8.16 and PIT 1.31.1 on Spring Boot 4.2.1 and Java 25.',
      sections: [
        {
          title: 'Pick the test',
          md: `| You are testing | Use | Notes |
|---|---|---|
| A rule or calculation | plain JUnit + AssertJ | no Spring; \`Clock.fixed\`, builders, \`@ParameterizedTest\` boundary rows |
| A service with remote collaborators | JUnit + \`MockitoExtension\` | mock remote ports, fake your own, \`@Captor\` for what was sent |
| A controller | \`@WebMvcTest(OrderController.class)\` | \`@MockitoBean\` for services, \`MockMvcTester\` |
| JSON | \`@JsonTest\` | \`JacksonTester<T>\`, \`write\`, \`parseObject\` |
| A \`RestClient\` adapter's mapping | \`@RestClientTest(PaySetuClient.class)\` | \`MockRestServiceServer\`; no sockets |
| Timeouts, 5xx, resets from a third party | \`@SpringBootTest\` + WireMock | \`@EnableWireMock\`, pin the HTTP client |
| JPA repositories | \`@DataJpaTest(showSql = false)\` | PostgreSQL via \`@ServiceConnection\`, or \`replace = Replace.NONE\` |
| JDBC repositories | \`@JdbcTest\` + \`@Import(Repo.class)\` | repositories are not scanned by slices |
| A flow across layers | \`@SpringBootTest(webEnvironment = RANDOM_PORT)\` | \`@AutoConfigureRestTestClient\` |
| Another of your services | Pact consumer test and provider verification | broker + \`can-i-deploy\` |
| A published API | openapi-diff against the last release | \`failOnIncompatible\` |`,
        },
        {
          title: 'JUnit 6, AssertJ and Mockito',
          md: `\`\`\`java
@ExtendWith(MockitoExtension.class)                 // strict stubs
class CheckoutServiceTest {
    @Mock StockClient stock;
    @Mock PaymentGateway paySetu;
    @Captor ArgumentCaptor<PaymentRequest> sent;
    static final Clock CLOCK = Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"));

    @Nested @DisplayName("when PaySetu declines")
    class Declined {
        @Test void releasesStock() {
            when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(true);
            when(paySetu.collect(any())).thenReturn(PaymentStatus.DECLINED);
            assertThatThrownBy(() -> checkout.placeOrder(cart)).isInstanceOf(PaymentDeclinedException.class);
            verify(stock).release(ORDER_ID);
        }
    }
}

@ParameterizedTest(name = "subtotal ₹{0} -> fee ₹{1}", quoteTextArguments = false)
@CsvSource({ "198.99, 25.00", "199.00, 0.00" })
void fee(BigDecimal subtotal, BigDecimal expected) {
    assertThat(policy.feeFor(subtotal)).isEqualByComparingTo(expected);
}
\`\`\`

- Life cycle: a new test instance per method; \`@BeforeEach\` also runs for \`@Nested\` tests.
- Spy: \`doReturn(x).when(spy).method()\`, never \`when(spy.method())\`.
- \`UnnecessaryStubbingException\`: a stub no path used. \`PotentialStubbingProblem\`: called with other arguments.
- Mockito agent on JDK 21+: \`maven-dependency-plugin:properties\`, then Surefire \`<argLine>@{argLine} -javaagent:\${org.mockito:mockito-core:jar}</argLine>\`.`,
        },
        {
          title: 'Slices, @MockitoBean and the context cache',
          md: `| Setting or annotation | Effect |
|---|---|
| \`@SpringBootTest(webEnvironment = MOCK \\| RANDOM_PORT \\| DEFINED_PORT \\| NONE)\` | whole app; \`MOCK\` is the default |
| \`@AutoConfigureMockMvc\`, \`@AutoConfigureRestTestClient\` | inject \`MockMvcTester\` / \`RestTestClient\` |
| \`@MockitoBean\`, \`@MockitoSpyBean\`, \`@TestBean\` | replace a bean; part of the cache key (type, qualifiers, field name) |
| \`@AutoConfigureTestDatabase(replace = Replace.NONE)\` | keep an external \`DataSource\`; default \`NON_TEST\` |
| \`@DirtiesContext\` | close the context and remove it from the cache |
| \`spring.test.context.cache.maxSize\` | contexts kept per JVM, default 32 (LRU) |
| \`spring.test.context.cache.pause\` | \`on_context_switch\` (default), \`always\`, \`never\` (Framework 7.0.3+) |
| \`spring.test.context.failure.threshold\` | failed loads before skipping, default 1 |
| logger \`org.springframework.test.context.cache\` = \`DEBUG\` | cache statistics: size, hitCount, missCount |

\`TestRestTemplate\` is deprecated since Boot 4.2.0 (removal planned for 4.4.0), and \`@MockBean\` was removed in Boot 4: use \`RestTestClient\` and \`@MockitoBean\`.`,
        },
        {
          title: 'Testcontainers 2',
          md: `\`\`\`xml
<dependency><groupId>org.springframework.boot</groupId><artifactId>spring-boot-testcontainers</artifactId><scope>test</scope></dependency>
<dependency><groupId>org.testcontainers</groupId><artifactId>testcontainers-postgresql</artifactId><scope>test</scope></dependency>
<dependency><groupId>org.testcontainers</groupId><artifactId>testcontainers-kafka</artifactId><scope>test</scope></dependency>
\`\`\`

\`\`\`java
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class ContainersConfig {
    @Bean @ServiceConnection PostgreSQLContainer postgres() { return new PostgreSQLContainer("postgres:19"); }
    @Bean @ServiceConnection(name = "redis") GenericContainer<?> valkey() {
        return new GenericContainer<>("valkey/valkey:9.2.2").withExposedPorts(6379);
    }
    @Bean @ServiceConnection KafkaContainer kafka() { return new KafkaContainer("apache/kafka:4.4.0"); }
}
\`\`\`

- Classes: \`org.testcontainers.postgresql.PostgreSQLContainer\`, \`org.testcontainers.kafka.KafkaContainer\`, \`com.redis.testcontainers.RedisContainer\` (\`com.redis:testcontainers-redis\` 2.2.4).
- Local runs: \`SpringApplication.from(App::main).with(ContainersConfig.class).run(args)\`, \`./mvnw spring-boot:test-run\`.
- Reuse (laptop only): \`testcontainers.reuse.enable=true\` in \`~/.testcontainers.properties\` plus \`.withReuse(true)\`.
- Parallel bean start: \`spring.testcontainers.beans.startup=parallel\`.
- No Docker: \`RR_EXTERNAL_SERVICES=true\`, then \`SPRING_DATASOURCE_URL\`, \`SPRING_DATA_REDIS_HOST\`/\`PORT\`, \`SPRING_KAFKA_BOOTSTRAP_SERVERS\`.`,
        },
        {
          title: 'Contracts and HTTP stand-ins',
          md: `| Tool | Key API |
|---|---|
| Pact consumer (\`au.com.dius.pact.consumer:junit5\` 4.7.7) | \`@ExtendWith(PactConsumerTestExt.class)\`, \`@PactTestFor(providerName = "payment-service")\`, \`@Pact(consumer = "order-service") V4Pact ...\`, \`given\`, \`uponReceiving\`, \`willRespondWith\`, \`MockServer\` parameter |
| Pact provider (\`au.com.dius.pact.provider:junit5\` 4.7.7) | \`@Provider\`, \`@PactFolder\` or \`@PactBroker\`, \`@TestTemplate\` + \`PactVerificationInvocationContextProvider\`, \`context.setTarget(new HttpTestTarget("localhost", port))\`, \`@State\` |
| Pact settings | \`pact_do_not_track=true\`; \`pact.verifier.publishResults=true\` in CI |
| WireMock (\`org.wiremock.integrations:wiremock-spring-boot\` 4.4.5) | \`@EnableWireMock(@ConfigureWireMock(name = "paysetu", baseUrlProperties = "paysetu.base-url"))\`, \`@InjectWireMock("paysetu") WireMockServer\` |
| WireMock stubs | \`stubFor(post("/v1/collect").willReturn(okJson(...).withStatus(202).withFixedDelay(2_000)))\`, \`aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)\`, \`inScenario(...).whenScenarioStateIs(STARTED)\`, \`verify(2, postRequestedFor(urlEqualTo(...)))\` |
| Pin the HTTP client | \`spring.http.clients.imperative.factory=jdk\`; timeouts \`spring.http.clients.connect-timeout\`, \`read-timeout\` |
| OpenAPI diff (\`openapi-diff-maven\` 2.1.8) | goal \`diff\` in \`test\`; \`oldSpec\`, \`newSpec\`, \`failOnIncompatible\`, \`failOnChanged\` |

Spring Cloud Contract is not in the Spring Cloud 2026.0 train (last release 5.0.3).`,
        },
        {
          title: 'Build, coverage, mutation and waiting',
          md: `| Command | What it does |
|---|---|
| \`./mvnw test\` | Surefire: \`Test*\`, \`*Test\`, \`*Tests\`, \`*TestCase\` |
| \`./mvnw verify\` | also Failsafe: \`IT*\`, \`*IT\`, \`*ITCase\`; fails in \`verify\` |
| \`./mvnw verify -DskipITs\` | skip Failsafe only |
| \`./mvnw test -Dtest=CheckoutServiceTest\`, \`verify -Dit.test=OrderFlowIT\` | one class |
| \`./mvnw test -Djunit.jupiter.execution.order.random.seed=271828182845\` | replay a random method order (with \`MethodOrderer$Random\` as default) |
| \`./mvnw clean test jacoco:report\` | JaCoCo report in \`target/site/jacoco\` (plugin version 0.8.16, not Boot-managed) |
| \`./mvnw test-compile org.pitest:pitest-maven:mutationCoverage\` | PIT report in \`target/pit-reports\`; add \`-DwithHistory\` for incremental runs |

- PIT: \`pitest-junit5-plugin\` 1.2.3, \`targetClasses\`, \`targetTests\`, \`mutationThreshold\` (the lab: 70 on the domain module).
- JaCoCo: \`prepare-agent\` appends to \`jacoco.exec\`; prefer branch counters for \`check\` rules.
- Awaitility 4.3.0: \`await().atMost(Duration.ofSeconds(5)).untilAsserted(() -> ...)\`; defaults poll 100 ms, give up after 10 s.
- JUnit 6.1: \`@DefaultTimeZone("Asia/Kolkata")\`, \`@DefaultLocale\`, \`@SetSystemProperty\` set and restore JVM state.`,
        },
      ],
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Testing', url: 'https://docs.spring.io/spring-boot/reference/testing/index.html' },
    { title: 'Spring Framework reference: Testing', url: 'https://docs.spring.io/spring-framework/reference/testing.html' },
    { title: 'JUnit 6.1.3 User Guide', url: 'https://docs.junit.org/6.1.3/overview.html' },
    { title: 'Testcontainers for Java documentation', url: 'https://java.testcontainers.org/' },
    { title: 'Pact documentation', url: 'https://docs.pact.io/implementation_guides/jvm' },
  ],
};
