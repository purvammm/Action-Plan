// Lesson 9.1 · Unit tests that pay off
export default {
  id: 'l9-1',
  num: '9.1',
  title: 'Unit tests that pay off',
  minutes: 60,
  label: 'Core',
  prereqs: ['l1-5'],
  simple:
    'A unit test runs one small piece of code, such as the delivery-fee rule, in milliseconds with no database or network. It earns its keep when it fails for a real bug and stays green when you tidy the code. Use real values for data, replace only the slow or remote collaborators, and fix the clock so a time-based rule gives the same answer on every run.',
  analogy: {
    text:
      'Before a new paneer tikka kit goes on the Rasoi Rush menu, the head cook tests it at one counter in the Baner kitchen. The paneer, spices and pan are real. The kitchen timer is set to a fixed time, and a colleague plays the customer and writes down exactly what was served. Nobody phones a real customer or waits for the dinner rush. If the dish fails, the cook knows the recipe is at fault, not the rider or the weather.',
    limit:
      'It breaks at verification: the tasting colleague judges the plate, whereas a Mockito mock records calls, and tests that check calls instead of results are the ones that break on every refactoring.',
  },
  how: `#### JUnit 6: the platform, the engine and the test life cycle

JUnit 6 has three parts with one version number (6.1.3 for all of them since 6.0). The **JUnit Platform** discovers and launches tests for build tools and IDEs; Maven Surefire 3 talks to it, and JUnit 6 dropped support for Surefire versions older than 3.0. **Jupiter** is the programming model you write against (\`@Test\`, \`@ParameterizedTest\`, \`@Nested\`, extensions). **Vintage** runs JUnit 3 and 4 tests and is deprecated. JUnit 6 needs Java 17, marks its API with JSpecify nullability annotations, parses \`@CsvSource\` with the FastCSV library, and runs \`@Nested\` classes in a deterministic order. JUnit 6.1 added \`@DefaultTimeZone\`, \`@DefaultLocale\` and \`@SetSystemProperty\` as built-in extensions (lesson 9.5 shows where they help).

By default Jupiter creates **a new instance of the test class for every test method**, so a field such as \`InMemoryOrders orders = new InMemoryOrders()\` starts empty in each test. \`@BeforeEach\` methods run before every test, including those in \`@Nested\` inner classes, which share the outer fields and add their own set-up. Nested classes with \`@DisplayName\` turn a test class into a specification you can read in a report: "when PaySetu declines, releases the reserved stock and saves nothing".

#### Parameterised tests sit on the boundaries

Business rules fail at their edges. \`@ParameterizedTest\` with \`@CsvSource\` runs one method per row and converts each text cell to the parameter type, so \`"198.99"\` arrives as a \`BigDecimal\`. Put rows on both sides of every boundary: ₹198.99 and ₹199.00 for free delivery, 22:59 and 23:00 for the night surcharge. The \`name\` attribute builds the display name from the arguments; since 6.0 JUnit puts text arguments in quotes (\`₹"30.00"\`), and \`quoteTextArguments = false\` removes them. \`@MethodSource\` supplies rows from a static method, \`@EnumSource\` iterates enum constants, and \`@ParameterizedClass\` (since 5.13) runs a whole class once per argument set.

#### AssertJ: assertions that explain themselves

AssertJ 3.27.7 (managed by Boot) reads left to right and writes useful failure messages: \`assertThat(order.promisedBy()).isEqualTo(...)\`, \`assertThat(orders).extracting(Order::orderId).containsExactly(...)\`, \`assertThatThrownBy(() -> checkout.placeOrder(cart)).isInstanceOf(PaymentDeclinedException.class).hasMessageContaining(...)\`. For money, use \`isEqualByComparingTo("85.00")\`: \`BigDecimal.equals\` compares the scale as well as the value, so \`0.00\` is not equal to \`0\`, and records that hold a \`BigDecimal\` inherit the same rule. Both traps are in the second recorded run. \`SoftAssertions.assertSoftly(...)\` reports every failed check in one go instead of stopping at the first.

#### Test doubles and Mockito

A *test double* replaces a real collaborator during a test. The names matter because each answers a different question.

| Double | What it does | Example | Use it for |
|---|---|---|---|
| Stub | returns canned answers | \`when(stock.reserve(...)).thenReturn(true)\` | queries the unit needs answered |
| Mock | records calls so the test can verify them | \`verify(stock).release(ORDER_ID)\` | commands with side effects (charge, release, send) |
| Spy | a real object with some methods overridden or recorded | \`spy(new InMemoryOrders())\` | rare; legacy code you cannot split yet |
| Fake | a small working implementation | \`InMemoryOrders\` | your own ports, such as a repository |
| Fixed clock | a \`Clock\` that never moves | \`Clock.fixed(Instant.parse(...), zone)\` | anything that reads the time |

Mockito 5.24.0 creates mocks with its *inline mock maker*, the default since Mockito 5, which can also mock final classes. It instruments classes through a Java agent. On JDK 21 and later the JVM warns when a library attaches an agent to its own process, and a future JDK will refuse; the recorded run shows both warnings. The fix, from Mockito's documentation, is to load Mockito as an agent: the \`maven-dependency-plugin\` \`properties\` goal exposes the jar path as \`\${org.mockito:mockito-core:jar}\`, and Surefire's \`argLine\` passes \`-javaagent:\` with it. If JaCoCo also sets \`argLine\`, write \`@{argLine} -javaagent:...\` so that both agents load.

\`MockitoExtension\` uses *strict stubs*: a stub that no test path uses fails with \`UnnecessaryStubbingException\`, and a stubbed method called with different arguments fails at once with \`PotentialStubbingProblem\`, which is much easier to diagnose than a \`null\` returned somewhere deep in the code. An \`ArgumentCaptor\` (\`@Captor\`) captures what the unit sent, so you can assert on it with AssertJ; \`inOrder(stock, paySetu)\` checks a sequence; \`verifyNoInteractions(paySetu)\` proves that an out-of-stock order never reached PaySetu. \`BDDMockito.given(...)\` and \`then(...)\` are aliases that read as given-when-then. On a spy, stub with \`doReturn(x).when(spy).method()\`: \`when(spy.method())\` calls the real method while you are still setting up.

{{diagram:l9-1-doubles}}

#### Time, test data and what not to mock

Rules that read the time take a \`Clock\`; production passes \`Clock.systemUTC()\`, tests pass \`Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"))\`, which is 19:10 in Pune. A *test-data builder* such as \`aCart().withTonedMilk(2).build()\` gives every field a sensible default, so each test states only what it is about, and a new mandatory field changes one builder instead of fifty tests.

Mock roles at the edge of the unit, nothing else. Do not mock values (records, \`BigDecimal\`, \`List\`: Mockito's own documentation says to use a real list). Do not mock types you do not own, such as \`RestClient\` or \`JdbcClient\`: their fluent chains turn into ten lines of stubs that pass while the real call fails. Put them behind a port that you own, mock the port here, and test the adapter against a real or simulated server (lessons 9.2 to 9.4). Never mock the class under test, and never mock a \`Clock\`.`,
  diagrams: [
    {
      id: 'l9-1-doubles',
      type: 'flow',
      title: 'CheckoutService under test: what is real and what is replaced',
      desc:
        'The test class calls CheckoutService.placeOrder with a cart built by CartBuilder. CheckoutService is real, and so are DeliveryFeePolicy and the record values. Two remote collaborators are replaced by Mockito mocks: StockClient for inventory-service, and PaymentGateway for PaySetu, whose request is captured with an ArgumentCaptor. The order repository is a fake, InMemoryOrders, and the clock is Clock.fixed at 19:10 IST.',
      cols: 4,
      rows: 3,
      cellW: 176,
      nodes: [
        { id: 'builder', label: 'CartBuilder', sub: 'real records', kind: 'box', at: [0, 0] },
        { id: 'test', label: 'JUnit test', sub: 'CheckoutServiceTest', kind: 'actor', at: [1, 0] },
        { id: 'svc', label: 'CheckoutService', sub: 'the unit, real', kind: 'service', at: [1, 1] },
        { id: 'clock', label: 'Clock.fixed', sub: '19:10 IST', kind: 'note', at: [2, 1] },
        { id: 'fee', label: 'DeliveryFeePolicy', sub: 'real', kind: 'box', at: [0, 2] },
        { id: 'stock', label: 'StockClient', sub: 'mock', kind: 'external', at: [1, 2] },
        { id: 'pay', label: 'PaymentGateway', sub: 'mock + captor', kind: 'external', at: [2, 2] },
        { id: 'repo', label: 'InMemoryOrders', sub: 'fake', kind: 'store', at: [3, 2] },
      ],
      edges: [
        { from: 'builder', to: 'test', style: 'line' },
        { from: 'test', to: 'svc', label: 'placeOrder(cart)' },
        { from: 'clock', to: 'svc', style: 'line' },
        { from: 'svc', to: 'fee', label: 'feeFor', fromSide: 'bottom', toSide: 'top', dx: -88 },
        { from: 'svc', to: 'stock', label: 'reserve', fromSide: 'bottom', toSide: 'top' },
        { from: 'svc', to: 'pay', label: 'collect', fromSide: 'bottom', toSide: 'top', dx: 88 },
        { from: 'svc', to: 'repo', label: 'save', fromSide: 'bottom', toSide: 'top', dx: 176 },
      ],
    },
  ],
  example: {
    intro:
      'A plain Java module for the checkout rules of `order-service`: no Spring, versions managed by Boot\'s BOM. The first run executes the suite with Maven as CI does, with Mockito loaded as an agent, then prints the display-name tree that an IDE shows, using the JUnit console launcher. The second project fails four tests on purpose and does not configure the agent, so you can read the exact messages and warnings.',
    tabs: [
      { label: 'Unit suite and its tree', example: 'm09/l9-1/checkout-unit' },
      { label: 'What failures tell you', example: 'm09/l9-1/failure-messages' },
    ],
    after:
      'In the tree, every boundary row has its own name (`subtotal ₹198.99 -> fee ₹25.00`, `subtotal ₹199.00 -> fee ₹0.00`), and the nested classes read as a specification. The nested classes did not run in source order: "when PaySetu declines" is declared second but ran last, because JUnit 6 orders them deterministically by its own rule, so never make one test depend on another. The captor line shows what PaySetu received: ₹85.00 and the order number as the idempotency key. In the second run, read each message: `expected: 0 but was: 0.00` is the `BigDecimal` scale; `UnnecessaryStubbingException` names lines 54 and 55, two stubs that the empty-cart path never reaches; `PotentialStubbingProblem` shows the call and the stub side by side; and "Wanted but not invoked" is the scale trap again, hidden inside a record\'s `equals`. That project has no agent configuration, so the JVM printed the dynamic-agent warnings that the first project avoids.',
  },
  tryIt: [
    {
      id: 'l9-1-t1',
      type: 'fixbug',
      prompt:
        'All tests in this class used to pass. After someone added the out-of-stock test, it fails with `UnnecessaryStubbingException`. Click the line that causes it.',
      code: `@ExtendWith(MockitoExtension.class)
class CheckoutServiceTest {
    @Mock StockClient stock;
    @Mock PaymentGateway paySetu;

    @BeforeEach
    void paySetuCaptures() {
        when(paySetu.collect(any())).thenReturn(PaymentStatus.CAPTURED);
    }

    @Test
    void chargesOnce() {
        when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(true);
        checkout.placeOrder(cart);
        verify(paySetu).collect(any());
    }

    @Test
    void outOfStockNeverCharges() {
        when(stock.reserve(eq(ORDER_ID), anyList())).thenReturn(false);
        assertThatThrownBy(() -> checkout.placeOrder(cart)).isInstanceOf(OutOfStockException.class);
        verifyNoInteractions(paySetu);
    }
}`,
      bugLines: [8],
      fix: 'Move the `paySetu.collect` stub into the tests (or a `@Nested` class) whose path reaches PaySetu, as the recorded `Captured` class does. Marking it `lenient()` hides the smell instead of fixing it.',
      why: 'Strict stubs check every stub created for a test, including those from `@BeforeEach`. On the out-of-stock path the service throws before calling PaySetu, so the shared `collect` stub is dead code for that test only: `chargesOnce` passes and `outOfStockNeverCharges` fails, as lines 54 and 55 did in the recorded failure.',
    },
    {
      id: 'l9-1-t2',
      type: 'command',
      prompt:
        'Write the `<argLine>` value for Surefire that loads Mockito as a Java agent, using the property that the `maven-dependency-plugin` `properties` goal defines. Assume JaCoCo also sets `argLine`.',
      accept: ['@{argLine} -javaagent:${org.mockito:mockito-core:jar}', '/^@\\{argLine\\}\\s+-javaagent:\\$\\{org\\.mockito:mockito-core:jar\\}(\\s+-Xshare:off)?$/'],
      answer: '`@{argLine} -javaagent:${org.mockito:mockito-core:jar}`',
      why: '`@{argLine}` is replaced late by Surefire, so JaCoCo\'s agent survives; `${org.mockito:mockito-core:jar}` is the absolute path of the Mockito jar. Without JaCoCo, leave out `@{argLine}` or define an empty `<argLine/>` property, otherwise the forked JVM receives the literal text and crashes.',
    },
    {
      id: 'l9-1-t3',
      type: 'design',
      prompt:
        '`RefundService` in `payment-service` calls PaySetu\'s refund API through a `RestClient`, writes a refund row with `JdbcClient` and reads `Instant.now()`. Which design gives fast unit tests that still catch real bugs?',
      options: [
        { text: 'Mock `RestClient` and `JdbcClient` and stub each fluent call (`post()`, `uri()`, `body()`, `retrieve()`...).', correct: false, why: 'Those are types you do not own. The stubs mirror the implementation line by line, break on every refactoring and still pass when the real request is wrong.' },
        { text: 'Put PaySetu behind a `RefundGateway` port and the table behind a `RefundRepository` port, inject a `Clock`; mock the gateway, use an in-memory fake repository and `Clock.fixed` in unit tests, and test the two adapters separately.', correct: true, why: 'The unit test checks the refund rules quickly, and each adapter gets the test that suits it: WireMock for the PaySetu client (lesson 9.4), PostgreSQL for the repository (lesson 9.3).' },
        { text: 'Skip unit tests and cover `RefundService` with `@SpringBootTest` only.', correct: false, why: 'Every rule then costs a context start and a database, edge cases go untested because each one is slow to set up, and failures point at the whole application instead of one rule.' },
        { text: 'Spy on `RefundService` and stub its private helper that does the HTTP call.', correct: false, why: 'Mockito cannot stub private methods, and partially mocking the class under test means the test no longer checks the real behaviour.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Mocking values: `mock(Order.class)`, `mock(List.class)` or a mocked `BigDecimal` total.',
      fix: 'Build real values with records and test-data builders. Mock only roles that cross a boundary: remote services, message brokers, the payment provider.',
    },
    {
      mistake: 'Stubbing the fluent chain of `RestClient`, `JdbcClient` or `KafkaTemplate` to unit-test an adapter.',
      fix: 'Wrap the library behind a port you own and mock the port in service tests. Test the adapter itself against a real or simulated server: `@RestClientTest`, WireMock, Testcontainers.',
    },
    {
      mistake: 'Verifying every call, including queries such as `verify(stock).isAvailable(...)`, so any refactoring breaks the test.',
      fix: 'Assert on results and state. Use `verify` only for commands whose side effect is the point: charge once, release stock, send nothing to PaySetu.',
    },
    {
      mistake: 'Comparing money with `isEqualTo` or `equals`, directly or through a record that holds a `BigDecimal`.',
      fix: 'Use `isEqualByComparingTo("85.00")`, keep money at scale 2 everywhere, or compare records with `usingRecursiveComparison().withComparatorForType(BigDecimal::compareTo, BigDecimal.class)`.',
    },
    {
      mistake: 'Calling `Instant.now()` or `LocalDateTime.now()` inside a rule and testing it with `Thread.sleep` or "close enough" assertions.',
      fix: 'Inject a `Clock` and pass `Clock.fixed(...)` or `Clock.offset(...)` in tests. The 20-minute promise then has one exact answer.',
    },
    {
      mistake: 'Silencing strict stubs for a whole class with `@MockitoSettings(strictness = Strictness.LENIENT)`.',
      fix: 'Delete or move the unused stub, or mark a single legitimate one with `lenient()`. The exception is pointing at dead or misleading test code.',
    },
  ],
  production:
    'In a product team the unit suite is what runs on every push and inside the IDE, so its budget is seconds, not minutes: the domain module of `order-service` should finish in under ten seconds, and the lab holds the whole `./mvnw verify` to under four minutes. Reviewers read test names as documentation, so behaviour names and `@Nested` scenarios pay for themselves in code review and on-call. The tests that catch money bugs are the boundary rows, not the happy path; a fee rule with no ₹198.99 and ₹199.00 rows is effectively untested, which lesson 9.5 measures with mutation testing. Configure the Mockito agent in every module now: the JDK 21+ warning is harmless today, but a future JDK disallows dynamic loading by default and the build will break on the day you upgrade. Keep unit tests free of Spring: once a test needs a context, it is a slice or integration test and belongs in the next lessons. Finally, treat a test that needs ten stubs as a design signal: the class has too many collaborators, and splitting it makes both the code and its tests simpler.',
  deeper:
    'The JUnit Platform finds engines through `ServiceLoader`, so Jupiter, Vintage and third-party engines (Pact\'s provider verification runs inside Jupiter as a test template) can share one launcher and one report. Jupiter\'s extension model is a set of callbacks: `MockitoExtension` implements `BeforeEachCallback` to create mocks and `AfterEachCallback` to check strictness, and it is a `ParameterResolver`, so a test method can declare `@Mock StockClient stock` as a parameter. The inline mock maker uses Byte Buddy to retransform the bytecode of the mocked class through `java.lang.instrument`, which is why it needs an agent and why it can mock final classes. `ArgumentMatchers.argThat(...)` and Mockito 5.3\'s `assertArg(...)` check an argument inline; captors are clearer when you assert several fields. `@TestInstance(PER_CLASS)` shares one instance across methods (needed for non-static `@MethodSource` and `@BeforeAll`), at the cost of state leaking between tests. JUnit 6.1 also added an experimental memory clean-up mode and a new thread-pool-based executor for parallel runs, which matter for suites with thousands of tests.',
  interview: {
    answer:
      'For me a unit test pays off when it fails for a real bug and survives refactoring. So I test one rule or service in isolation, with real values built by test-data builders and a fixed `Clock`, and I replace only collaborators that cross a boundary. In our checkout service, inventory and PaySetu are Mockito mocks, the repository is an in-memory fake, and the fee policy is real. I use parameterised tests on both sides of every boundary, like ₹198.99 and ₹199.00 for free delivery, AssertJ for readable failures, and `isEqualByComparingTo` for money. I verify only commands, such as charging once with the order number as the idempotency key, which I check with a captor. Strict stubs flag dead set-up code.',
    followUps: [
      {
        q: 'What is the difference between a stub, a mock, a spy and a fake?',
        a: 'A stub returns canned answers, a mock records calls so you can verify them, a spy wraps a real object and overrides or records some methods, and a fake is a small working implementation, such as an in-memory repository. I prefer fakes for my own ports and mocks for remote commands.',
      },
      {
        q: 'Why does Mockito print a warning on Java 21 and later?',
        a: 'Its inline mock maker self-attaches a Java agent, and JDK 21 warns about dynamically loaded agents and will disallow them in a future release. Load Mockito with `-javaagent` in Surefire\'s `argLine`, using the path from the dependency plugin\'s `properties` goal.',
      },
    ],
  },
  recall: {
    line: 'Real values, fixed Clock, boundary rows; mock only remote roles, fake your own ports, verify only commands; strict stubs; Mockito as -javaagent on JDK 21+.',
    cards: [
      { front: 'Why does `assertThat(new BigDecimal("0.00")).isEqualTo(BigDecimal.ZERO)` fail?', back: '`BigDecimal.equals` compares the scale too, so 0.00 and 0 differ. Use `isEqualByComparingTo`, which uses `compareTo`. Records holding a `BigDecimal` have the same trap.' },
      { front: 'What does Mockito\'s `UnnecessaryStubbingException` tell you?', back: 'Under strict stubs (the `MockitoExtension` default) a stub was never used by the test. The set-up is dead or misleading code: remove it or move it to the tests that need it.' },
      { front: 'How do you load Mockito as an agent in a Maven build on JDK 21+?', back: 'Run the `maven-dependency-plugin` `properties` goal and set Surefire\'s `argLine` to `@{argLine} -javaagent:${org.mockito:mockito-core:jar}` (drop `@{argLine}` if nothing else defines it).' },
      { front: 'Name three things you should not mock.', back: 'Values (records, `BigDecimal`, collections), types you do not own (`RestClient`, `JdbcClient`), and the class under test. Use real objects, ports with fakes, and a fixed `Clock` instead.' },
    ],
  },
  quick: [
    {
      id: 'l9-1-q1',
      type: 'single',
      prompt: 'By default, how many instances of a Jupiter test class are created for a class with four `@Test` methods?',
      options: [
        { text: 'Four: one per test method', correct: true, why: 'The default life cycle is `PER_METHOD`, so every test starts with fresh fields such as an empty `InMemoryOrders`.' },
        { text: 'One, shared by all four methods', correct: false, why: 'That is `@TestInstance(Lifecycle.PER_CLASS)`, which you must ask for.' },
        { text: 'One per `@Nested` class only', correct: false, why: 'Nested classes get their own instances too, but the outer class is still instantiated per test.' },
      ],
    },
    {
      id: 'l9-1-q2',
      type: 'multi',
      prompt: 'Which of these are good uses of a Mockito mock in a unit test of `CheckoutService`? Select all that apply.',
      options: [
        { text: 'The `PaymentGateway` port to PaySetu, verified to be called once', correct: true, why: 'A remote command with a side effect: exactly what a mock is for.' },
        { text: 'The `StockClient` port to `inventory-service`', correct: true, why: 'A remote collaborator at the edge of the unit; stubbing `reserve` returns the answer each scenario needs.' },
        { text: 'The `Cart` record passed to `placeOrder`', correct: false, why: 'A value: build a real one with a test-data builder.' },
        { text: 'The `Clock`', correct: false, why: 'Use `Clock.fixed`, a real implementation that never moves.' },
        { text: 'The `DeliveryFeePolicy` the service owns', correct: false, why: 'It is fast, deterministic domain logic; using the real one tests that the service and the policy work together.' },
      ],
    },
    {
      id: 'l9-1-q3',
      type: 'short',
      prompt: 'Which `@ParameterizedTest` attribute, new in JUnit 6.0, stops JUnit from putting text arguments in quotes in display names?',
      accept: ['quoteTextArguments', 'quoteTextArguments = false', '/^quoteTextArguments(\\s*=\\s*false)?$/i'],
      answer: '`quoteTextArguments = false`',
      why: 'It defaults to `true`, which is why a `@CsvSource` cell shows up as `₹"30.00"` unless you turn it off, as the recorded tree does.',
    },
  ],
  refs: [
    { title: 'JUnit 6.1.3 User Guide', url: 'https://docs.junit.org/6.1.3/overview.html' },
    { title: 'Mockito documentation (javadoc), including inline mock making on Java 21+', url: 'https://javadoc.io/doc/org.mockito/mockito-core/latest/org.mockito/org/mockito/Mockito.html' },
    { title: 'AssertJ documentation', url: 'https://assertj.github.io/doc/' },
  ],
};
