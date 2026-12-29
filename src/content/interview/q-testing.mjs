// Interview question bank: Testing (category `testing`).
// One object per question; the shape is described in src/content/README.md and
// checked by tools/lib/schema.mjs (checkInterview). Model answers target JUnit 6.1.3,
// Mockito 5.24.0, Testcontainers 2.0.5 and Pact JVM 4.7.7, and stay consistent with module 9.
export default [
  {
    id: 'iq-testing-01',
    cat: 'testing',
    q: 'What is the difference between `@Mock`, `@Spy`, `@InjectMocks` and `@MockitoBean`?',
    answer: `The first three are plain Mockito and need no Spring; \`@MockitoBean\` replaces a bean inside a Spring test context.

\`@Mock\` creates a mock: every method returns a default (\`null\`, 0, an empty collection) until you stub it, and every call is recorded for \`verify\`. \`@Spy\` wraps a real object, so real methods run unless stubbed. Stub a spy with \`doReturn(x).when(spy).method()\`, because \`when(spy.method())\` calls the real method while you are still setting up. \`@InjectMocks\` creates the class under test and injects the \`@Mock\` and \`@Spy\` fields: by the biggest constructor first, then setters, then fields. If nothing fits, it fails silently and leaves \`null\`s, so I usually construct the class myself in \`@BeforeEach\`, which also documents its dependencies.

\`@MockitoBean\` and \`@MockitoSpyBean\` come from Spring Framework (since 6.2) and replace or wrap a bean in the application context, resetting after each test. Boot's \`@MockBean\` was removed in Boot 4, so old snippets no longer compile. The cost of a \`@MockitoBean\` is easy to miss: every distinct set of overrides is part of the context cache key, so it can force Spring to build a new context.

At Rasoi Rush, \`CheckoutServiceTest\` uses \`@Mock StockClient\` and \`@Mock PaymentGateway\` with a real \`DeliveryFeePolicy\`, under \`MockitoExtension\`. \`OrderControllerTest\`, a \`@WebMvcTest\`, uses \`@MockitoBean OrderService\`. Mockito 5's default inline mock maker can also mock final classes and, with \`mockStatic\`, static methods, but needing either is usually a design smell.`,
    why: `A warm-up that still separates levels. A 3 defines each annotation. A 4 knows that \`@InjectMocks\` fails silently, why spies need \`doReturn\`, that \`@MockitoBean\` lives in the Spring context and affects context caching, and that \`@MockBean\` is gone in Boot 4. The trap is using \`@MockitoBean\` in a plain unit test, which starts Spring for nothing. See [lesson 9.1](#/learn/m09/l9-1).`,
    followUps: [
      {
        q: 'What does strict stubbing catch?',
        a: `Under \`MockitoExtension\`, a stub that the test never uses fails with \`UnnecessaryStubbingException\`, and a stubbed method called with different arguments fails at once with \`PotentialStubbingProblem\`. Both point at dead or misleading set-up, often a shared \`@BeforeEach\` stub that one scenario never reaches. Move the stub into the tests that need it rather than making it lenient.`,
      },
      {
        q: 'Why does Mockito print a warning on JDK 21 and later?',
        a: `Its inline mock maker attaches a Java agent to its own JVM at run time, and JDK 21 warns about dynamically loaded agents, which a future release will refuse by default. Load Mockito explicitly with \`-javaagent\` in Surefire's \`argLine\`, using the jar path that the dependency plugin's \`properties\` goal exposes.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'Mockito annotation questions (mock versus spy, @Mock versus @InjectMocks) are among the most common testing items in Java question banks',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-02',
    cat: 'testing',
    q: 'What should you not mock in a unit test, and why?',
    answer: `I mock roles at the edge of the unit that cross a boundary, such as a remote service or the payment provider, and almost nothing else.

Values: records, \`BigDecimal\`, collections and a \`Cart\` are built for real, with test-data builders; a mocked value returns \`null\` or 0 and lies about behaviour. Types I do not own: \`RestClient\`, \`JdbcClient\` or \`KafkaTemplate\`. Their fluent chains turn into ten stubs that mirror the implementation, break on every refactoring and still pass when the real request is wrong. I wrap them behind ports I own, \`PaymentGateway\` and \`StockClient\`, mock the ports in service tests, and test each adapter against WireMock or PostgreSQL. The class under test: a partial mock no longer tests the real code. The clock: I inject a \`Clock\` and pass \`Clock.fixed(...)\`, so the evening delivery fee has one exact answer. My own fast domain logic, such as \`DeliveryFeePolicy\`: the real one tests that the service and the policy work together.

For repositories I own, an in-memory fake often reads better than a mock, because tests then set up and assert state instead of calls. And I \`verify\` only commands whose side effect is the point: charge once, release stock, or \`verifyNoInteractions(paySetu)\` for an out-of-stock order. Verifying queries makes every refactoring a broken test.

A test that needs ten stubs is a design signal: the class has too many collaborators, and splitting it simplifies the code and the test together.`,
    why: `This checks judgement, not Mockito syntax. A 3 says "mock the external dependencies". A 4 names the specific exclusions (values, types you do not own, the class under test, the clock), explains the port and adapter split and where each adapter gets its own test, and limits \`verify\` to commands. The trap is tests that mirror the implementation call by call, which fail on every refactoring and catch no bugs.`,
    followUps: [
      {
        q: 'Fake or mock for a repository?',
        a: `For my own repository port, a small in-memory fake usually reads better: tests arrange state and assert on state, and the fake can enforce simple rules such as unique order numbers. The real SQL still needs its own test against PostgreSQL in a container, because a fake proves nothing about queries, constraints or locks.`,
      },
      {
        q: 'How do you test a rule that calls `Instant.now()`?',
        a: `Change the code to take a \`Clock\`. Production passes \`Clock.systemUTC()\`; tests pass \`Clock.fixed(Instant.parse("2027-10-25T13:40:00Z"), ZoneId.of("Asia/Kolkata"))\`, which is 19:10 in Pune, so the 20-minute promise has one exact answer with no sleeps. Mocking the static \`Instant.now()\` with \`mockStatic\` works, but it hides the dependency instead of naming it.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Over-mocking and test design come up in experienced-level testing discussions and take-home reviews, especially in European interviews',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-03',
    cat: 'testing',
    q: '`@WebMvcTest` vs `@SpringBootTest`, and why Testcontainers instead of H2?',
    answer: `They answer different questions, so a good suite uses both. \`@WebMvcTest(OrderController.class)\` starts a slice: the MVC infrastructure, that controller, \`@ControllerAdvice\`, converters, filters and Spring Security, but no services, repositories or \`DataSource\`. In lesson 9.2's recorded run that was 132 beans against 269 for the full \`order-service\`. I replace \`OrderService\` with \`@MockitoBean\`, drive requests with \`MockMvcTester\`, and test mapping, validation, RFC 9457 error bodies and access rules (with \`@Import(SecurityConfig.class)\`). \`@SpringBootTest\` starts the whole application, optionally on \`RANDOM_PORT\` with \`RestTestClient\`, and I keep it for a few flows that cross layers. Each distinct test configuration builds and caches its own context, so I standardise a handful of shapes.

The data side is where H2 misleads. "PostgreSQL mode" imitates some syntax, not the engine. In the course's recorded run the real migration failed on \`TIMESTAMPTZ\`; \`insert ... on conflict do update\` did not parse; the partial unique index allowing one active reservation per order line could not be expressed, so a duplicate was accepted; H2 carried on after a failed statement where PostgreSQL aborts the transaction; and Hibernate generated different locking SQL for the other dialect. A green H2 build tests an imaginary database.

Testcontainers starts \`postgres:19\`, and Kafka or Valkey when needed, in throwaway containers on random ports. \`@ServiceConnection\` hands Boot the connection details and Flyway runs the production migrations. I declare containers as \`@Bean\`s so cached contexts share them, and run those tests as \`*IT\` classes in Failsafe.`,
    why: `Two must-know comparisons in one. A 3 says slices are faster and H2 is not the real database. A 4 says what each slice loads and leaves out, links context caching to suite time, and gives concrete H2 failures: types, upserts, partial indexes, transaction behaviour and dialect SQL. The trap is \`@SpringBootTest\` everywhere, or a second set of "H2-compatible" migrations. See [lesson 9.3](#/learn/m09/l9-3).`,
    followUps: [
      {
        q: 'What does `@DataJpaTest` do to your `DataSource`?',
        a: `It carries \`@AutoConfigureTestDatabase\` with \`replace = NON_TEST\`, which swaps the \`DataSource\` for an embedded one unless it already points at a test database, such as a \`@ServiceConnection\` container. With an external URL from \`SPRING_DATASOURCE_URL\`, write \`replace = Replace.NONE\`. It also runs Flyway and wraps each test in a transaction that rolls back.`,
      },
      {
        q: 'Isn\'t Docker in tests too slow?',
        a: `One PostgreSQL start costs seconds per suite, not per test, as long as the container lives as long as the cached context or the JVM. Most cases stay in unit tests; only SQL, migrations and broker behaviour need containers. Reusable containers cut restarts further on laptops, and in CI pinned images come from a registry mirror.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Very often',
    freqNote: 'Spring Boot test annotations are a standard question; Testcontainers versus H2 is a frequent modern follow-up in back-end interview reports',
    modules: ['m09'],
    mustInclude: 22,
  },
  {
    id: 'iq-testing-04',
    cat: 'testing',
    q: 'The `order-service` build takes 12 minutes and people have stopped running it locally. How do you find out why, and make it faster?',
    answer: `I measure before changing anything, because Spring suites are usually slow for two reasons: too many application contexts and too many container or server starts.

Set the logger \`org.springframework.test.context.cache\` to \`DEBUG\`: its statistics line shows \`missCount\`, the number of contexts the suite built. Every distinct \`MergedContextConfiguration\` is a separate cache key: configuration classes, profiles, properties, \`@Import\`s and bean overrides, including the field name of a \`@MockitoBean\`. A suite of 140 classes can easily build 60 contexts. The fix is a few agreed test shapes shared through abstract base classes or meta-annotations: a web slice that mocks the service layer, a data slice on PostgreSQL, and one or two \`@SpringBootTest\` configurations. \`@DirtiesContext\` needs a written reason, and rule checks move out of \`@SpringBootTest\` into unit tests.

Containers start once per context (\`@Bean @ServiceConnection\`) or once per JVM, never once per class. Unit and slice tests run in Surefire and \`*IT\` classes in Failsafe, so a red unit test fails the build in seconds. Surefire's per-class times find the outliers, usually a sleep or a real timeout.

Two tempting changes make it worse. Raising \`spring.test.context.cache.maxSize\` (32 by default) does nothing, because contexts are rebuilt when keys differ, not when they are evicted. And \`reuseForks=false\` throws the cache away with every JVM. The course lab's target is \`./mvnw verify\` under four minutes, recorded before and after.`,
    why: `Interviewers want a measurement-first approach and real knowledge of the context cache. A 3 suggests parallel runs or a faster CI agent. A 4 counts contexts, explains what makes cache keys differ, standardises test shapes, manages container lifetimes and splits Surefire from Failsafe. The trap is raising the cache size or forking a JVM per class, which builds more contexts, not fewer. [Lesson 9.2](#/learn/m09/l9-2) records the cache statistics.`,
    followUps: [
      {
        q: 'Why does renaming a `@MockitoBean` field create a new context?',
        a: `For a by-type override, Spring includes the bean type, the qualifiers and the field name in the override's identity, and that identity is part of the cache key. Two classes that mock \`PaySetuClient\` as \`paySetu\` share a context; one that calls it \`paySetuClient\` builds its own. Declare shared mocks once, in a base class.`,
      },
      {
        q: 'Should you run the tests in parallel?',
        a: `Only after the context count is under control. Parallel classes in one JVM share cached contexts and containers, so tests must not depend on shared mutable data, and parallel forks each build their own contexts. With unique test data per test it works; parallelising a suite with shared state turns slowness into flakiness.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'Build speed and test-suite health come up in senior rounds and take-home reviews rather than as a standard question',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-05',
    cat: 'testing',
    q: 'Two integration test classes pass on their own but fail together with "Connection refused" to the database container. What is wrong?',
    answer: `The container and the Spring context have different lifetimes. The usual set-up is a shared base class with \`@Testcontainers\` and a static \`@Container\` field marked \`@ServiceConnection\`. The JUnit extension starts that container before each test class and stops it after. Spring, meanwhile, caches the application context of the first class, including the \`JdbcConnectionDetails\` that point at the container's random host port. The second class has the same configuration, so it receives the cached context and dials a port where nothing listens any more.

There are three fixes, in order of preference. Declare the container as a \`@Bean @ServiceConnection\` in a \`@TestConfiguration\`, so the context owns it: it starts when the context is created, stops when the context closes, and is shared by every class that reuses the context. Or use the singleton pattern: a static container started once in a static initialiser, which Ryuk removes when the JVM exits. Or put \`@DirtiesContext\` on every class, which works but throws the cache away and slows the whole suite.

Neighbouring traps fail in similar ways: a hard-coded \`localhost:5432\` instead of the mapped port, a \`latest\` image tag that moved overnight, and container reuse switched on in CI. Testcontainers 2 also renamed the artefacts (\`testcontainers-postgresql\`) and moved the classes (\`org.testcontainers.postgresql.PostgreSQLContainer\`), so copied 1.x snippets do not even compile.`,
    why: `This checks whether you can reason about two life cycles at once: JUnit's per-class extension and Spring's cached contexts. A 3 adds \`@DirtiesContext\` and moves on. A 4 explains the stale connection details, binds the container to the context with \`@Bean\` or makes it a JVM singleton, and knows what Ryuk does. The trap is "fixing" it with fixed host ports. See [lesson 9.3](#/learn/m09/l9-3).`,
    followUps: [
      {
        q: 'What does Ryuk do, and when would you disable it?',
        a: `Ryuk is a small companion container that removes everything the test JVM created once that JVM disconnects, even after a crash or a kill. Disable it only on runtimes that cannot run it, such as some rootless Podman set-ups (\`TESTCONTAINERS_RYUK_DISABLED=true\`), and then clean up yourself, or build agents fill up with orphaned containers.`,
      },
      {
        q: 'When is container reuse acceptable?',
        a: `On a developer laptop, opted in per machine with \`testcontainers.reuse.enable=true\` and \`.withReuse(true)\` on the container, to skip start-up on every run. The container outlives the JVM and keeps old data, so tests must clean up after themselves. Never in CI, where shared state between builds makes results depend on what ran before.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Debugging',
    freq: 'Sometimes',
    freqNote: 'A typical follow-up once a candidate says they use Testcontainers; it appears in experienced-level testing discussions',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-06',
    cat: 'testing',
    q: 'What is consumer-driven contract testing, and how is it different from an OpenAPI diff or an end-to-end test?',
    answer: `A consumer-driven contract records what one consumer sends to a provider and only the parts of the response it reads; the provider then proves, in its own build, that it still satisfies every such record.

With Pact JVM, \`order-service\`'s consumer test describes each interaction: a provider state such as "PaySetu will capture a UPI collect for ananya@paysetu", the \`POST /payments\` request, and a minimal response with matchers, such as \`decimalType\` for the amount and a regular expression for \`paymentId\`. The test runs the real \`PaymentClient\` against Pact's mock server and writes a pact file. \`payment-service\`'s provider test fetches the pacts from a Pact Broker, calls the matching \`@State\` methods to arrange data, replays each request against the running application and checks the responses. The broker's \`can-i-deploy\` answers whether a version is compatible with what runs in an environment.

The tools answer different questions. An OpenAPI diff compares the branch's document with the last release and catches structural breaks for clients you do not know, such as an old app version, but not changes in meaning. An end-to-end test exercises everything together, but late, slowly and with many unrelated reasons to fail. A contract checks one pair of services in seconds, in the build that can fix the problem. Providers may add fields freely; renaming a field a consumer reads fails the provider's build, as lesson 9.4's recorded run shows. I use Pact because Spring Cloud Contract is not in the Spring Cloud 2026.0 train.`,
    why: `This checks that you know who owns what in a contract and why that matters. A 3 says a contract is an agreement on the API format. A 4 explains consumer tests, provider verification with states, the broker and \`can-i-deploy\`, and where diffs and end-to-end tests still fit. The trap is pacts that pin every field and exact value, which turn the contract into a brittle copy of the API. See [lesson 9.4](#/learn/m09/l9-4).`,
    followUps: [
      {
        q: 'Can you use Pact with a third party such as PaySetu?',
        a: `Not as intended: a contract only protects you if the provider verifies it, and a third party will not run your pacts. For PaySetu I use WireMock stubs built from its documentation and recorded sandbox responses, plus a scheduled smoke test against its sandbox that alerts when responses change shape.`,
      },
      {
        q: 'How do contracts work for Kafka events?',
        a: `With Pact's message pacts. The consumer test declares the \`OrderPlaced\` message it expects and checks that its handler accepts it; the provider verification checks that the producer's code builds a matching message, with no broker running. A renamed event field then fails a build before either side deploys.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Consumer-driven contracts appear in microservices question banks, usually as a definition; a worked answer stands out',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-07',
    cat: 'testing',
    q: 'How do you test `payment-service`\'s client for PaySetu, including timeouts and dropped connections?',
    answer: `In layers, with the tool that can see each failure. Unit tests of the payment rules mock my own \`PaymentGateway\` port. The adapter, the \`RestClient\` code that speaks HTTP to PaySetu, gets two kinds of test.

\`@RestClientTest\` with \`MockRestServiceServer\` checks request mapping and error handling quickly: the URI template, headers such as \`Idempotency-Key\`, and that a 409 problem detail becomes a domain exception. But it replaces the request factory, so no socket opens, no timeout can fire and no connection can be reset; the course recorded a 3-second mock answer passing a 2-second read timeout.

For transport behaviour I use WireMock through \`wiremock-spring-boot\`: a real server on a random port, with \`@EnableWireMock\` setting \`paysetu.base-url\`. Then I test the cases that cause incidents. A reply delayed past the 1-second read timeout must become \`UNKNOWN\` and never a blind resend; a \`CONNECTION_RESET_BY_PEER\` fault must be handled; a stateful scenario answers 503 and then 202, so exactly one retry happens; and \`verify\` checks that both attempts carried the same \`Idempotency-Key\`.

One trap from the recorded run: WireMock puts Apache HttpClient and Jetty on the test classpath, and Boot picks the first HTTP library it detects, so the tests exercised a different client from production. Pinning \`spring.http.clients.imperative.factory=jdk\` fixes that. Finally, a scheduled smoke test against PaySetu's sandbox catches drift between my stubs and the real API.`,
    why: `This checks whether you test the failure modes behind real incidents, not only the happy path. A 3 mocks the HTTP client. A 4 separates request mapping (mock server) from transport behaviour (WireMock), tests delays, resets and stateful 503s, and asserts the idempotency key on the wire. The trap is calling the provider's sandbox in every CI build, which makes builds flaky and cannot produce a timeout on demand. See [lesson 9.4](#/learn/m09/l9-4).`,
    followUps: [
      {
        q: 'Why is a read timeout an unknown outcome rather than a failure?',
        a: `The request may have reached PaySetu and been processed; only the answer was lost. Treating it as a failure and resending without the same idempotency key is how a double charge starts. The client reports \`UNKNOWN\`, and the caller either retries with the same key or asks PaySetu for the payment's status.`,
      },
      {
        q: 'Where do the WireMock stubs come from, and how do you keep them honest?',
        a: `From the provider's documentation and real sandbox responses, kept in version control next to the tests; WireMock can also proxy to the sandbox and record. A scheduled job makes a few real sandbox calls and compares their shape with the stubs, so a change at PaySetu shows up as an alert rather than as a production incident.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Testing external integrations with WireMock is a common practical discussion in microservices interviews and take-home reviews',
    modules: ['m09', 'm10'],
  },
  {
    id: 'iq-testing-08',
    cat: 'testing',
    q: 'A test fails once in 50 runs on CI. How do you find and fix the cause?',
    answer: `I treat it as a bug with a hidden dependency (on order, time, timing, ports or shared data) and reproduce it before changing anything.

First I capture context on every failure: the random method-order seed, the machine's time zone, the timings. Then I try to provoke it: \`MethodOrderer.Random\` with that seed, runs in UTC and in \`Asia/Kolkata\`, runs under CPU load, alone and together with its neighbours. The usual causes map to cures. Shared static state or a dirty cached context needs fresh state per test and no dependence on order. The wall clock and the default time zone need an injected \`Clock\` and an explicit store zone; the course run printed "14:00" in UTC for a slip that should say 19:30. Fixed sleeps for asynchronous work need Awaitility instead of \`Thread.sleep(500)\`: \`await().atMost(Duration.ofSeconds(5)).untilAsserted(...)\` polls every 100 ms and returns as soon as the condition holds. Fixed ports and shared databases need random ports and a container per build. Assertions on unordered collections need \`containsExactlyInAnyOrder\`.

For process, a flaky test that blocks others is quarantined with an owner and a deadline, fixed at the cause, and released. I avoid \`surefire.rerunFailingTestsCount\` except as a visible, temporary measure, because silent reruns teach the team to ignore red builds and can hide a real race in production code. At Rasoi Rush, \`SmsNotifierIT\` passed on laptops with a 300 ms gateway and failed on CI's 800 ms one until Awaitility replaced the sleep.`,
    why: `The interviewer wants a method and an attitude. A 3 says "add a retry" or "increase the sleep". A 4 reproduces the failure on purpose, maps it to a cause (order, clock, timing, ports, collections), fixes the cause with fresh state, an injected \`Clock\` or Awaitility, and runs a visible quarantine process. The trap is automatic reruns that hide a real concurrency bug. See [lesson 9.5](#/learn/m09/l9-5).`,
    followUps: [
      {
        q: 'When is a flaky test really a production bug?',
        a: `When the nondeterminism lives in the code, not the test: two threads updating stock without a lock, a missing happens-before edge, a listener that assumes ordering. If the failure survives a fixed clock, fresh data and Awaitility, stress the code itself with many threads and repeated runs before blaming the test.`,
      },
      {
        q: 'What does JUnit 6.1\'s `@DefaultTimeZone` do?',
        a: `It sets the JVM's default time zone for a test or class and restores it afterwards, and it declares that the test touches that global, so the parallel executor will not run it alongside tests that read it. Use it to pin a legacy test; in new code, pass the zone explicitly.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Flaky tests are a common experienced-level question and a regular theme in discussions of CI reliability',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-09',
    cat: 'testing',
    q: 'Your module has 95% line coverage. Is it well tested, and how would you know?',
    answer: `Not necessarily. Coverage tells me which code the tests executed, not whether they would notice a bug; a suite can run every line and assert almost nothing. Branch coverage is stricter: in the course run, a weak suite covered all 17 lines of the fee and promise rules but only 3 of the 4 branches in \`DeliveryPromise\`. It still says nothing about assertions.

Mutation testing answers the real question. PIT changes the compiled code one small way at a time: \`>=\` becomes \`>\`, a condition is negated, a return value is replaced, a void call is removed. For each mutant it runs the covering tests. A failing test kills the mutant; an all-green run lets it survive, and every survivor is a bug the suite would ship. The weak suite had 100% line coverage and a mutation score of 55%. Its survivors sat on boundaries such as \`subtotal.compareTo(FREE_FROM) >= 0\`, the ₹199 free-delivery rule, and the strong suite's boundary rows, such as ₹198.99 and ₹199.00, killed all 11 mutants.

In practice, I use JaCoCo to find code no test runs (declaring its version, because Boot does not manage it) and run PIT on the domain module, with \`mutationThreshold\` failing the build below 70% as in the lab, \`withHistory\` for incremental analysis and a full run nightly. I review survivors rather than chase 100%, since some mutants are equivalent. And I never gate the build on line coverage alone, which teams meet with tests that assert nothing.`,
    why: `This checks whether you know what coverage measures. A 3 says coverage is not enough and tests need review. A 4 explains mutation testing, reads survivors as missing boundary cases or weak assertions, and runs it where it pays: the domain module, incrementally. The trap is a hard 90% line-coverage gate, which rewards tests that execute code without checking it. [Lesson 9.5](#/learn/m09/l9-5) records both suites.`,
    followUps: [
      {
        q: 'What is an equivalent mutant?',
        a: `A mutant whose behaviour no test can tell apart from the original, for example a boundary change on a condition that an earlier check means never sees the boundary value. It survives forever, which is why 100% is not the target: review the survivors, kill the meaningful ones, and accept the rest.`,
      },
      {
        q: 'Why is PIT slow, and how do you keep it practical?',
        a: `It runs the covering tests once per mutant, so the cost grows with code size times test time. Point it at the domain module with \`targetClasses\`, use \`withHistory\` so unchanged code is not analysed again, run the full analysis nightly, and keep the unit tests fast; mutating code that only slow Spring context tests cover is rarely worth it.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'Coverage questions are common; mutation testing is a stand-out follow-up in senior and European interviews',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-10',
    cat: 'testing',
    q: 'Test pyramid or testing trophy: how do you decide the shape of a service\'s test suite?',
    answer: `I start from the service's risks rather than from a picture. The pyramid says many fast unit tests, fewer integration tests and very few end-to-end tests, because cost and flakiness grow towards the top. The trophy says most confidence per minute comes from integration tests that exercise several units with real collaborators, standing on static analysis. Both are heuristics.

For a Spring Boot service the risks map onto levels. Rules and calculations, such as fees and the 20-minute promise, get unit tests with boundary rows. Request mapping, validation, JSON and access rules get \`@WebMvcTest\` and \`@JsonTest\` slices. SQL, migrations, constraints, locks and Kafka behaviour get Testcontainers tests in Failsafe. Agreements with our other services get Pact contracts, and PaySetu gets WireMock. A handful of end-to-end smoke tests cover the order flow.

So \`order-service\` ends up trophy-shaped, because much of its risk sits in SQL and integration, while a pricing library is pyramid-shaped. Two numbers keep the strategy honest: build time, with \`./mvnw verify\` under about four minutes so people run it before pushing, and the rate of red builds that were not real failures. When a bug reaches production, I add a test at the lowest level that would have caught it and ask why that level missed it.`,
    why: `An easy opener that reveals whether you think in risks. A 3 recites the pyramid. A 4 maps concrete risks to test levels and tools, admits the shape differs per service, and names the measures that keep a suite useful. The trap is treating either diagram as a rule, such as "70% unit tests" imposed on a service whose bugs live in SQL. See [lesson 9.5](#/learn/m09/l9-5).`,
    followUps: [
      {
        q: 'Surefire or Failsafe for container tests?',
        a: `Failsafe. Surefire runs \`*Test\` classes in the \`test\` phase; Failsafe runs \`*IT\` classes in \`integration-test\`, after \`package\`, and fails the build in \`verify\`, after \`post-integration-test\` has stopped whatever the tests started. Naming container tests \`*IT\` keeps unit feedback fast and makes \`-DskipITs\` available locally.`,
      },
      {
        q: 'Where do end-to-end tests still pay off?',
        a: `For a few critical journeys that cross every service, such as placing and paying for an order, run against a deployed environment after each release as smoke tests. They catch configuration and wiring mistakes that no single service's build can see. Keep them few, because each one is slow and can fail for many reasons.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: '"How do you test microservices?" and the test pyramid are standard questions in microservices and testing question banks',
    modules: ['m09'],
  },
  {
    id: 'iq-testing-11',
    cat: 'testing',
    q: 'How do you test that Rohan cannot read Ananya\'s order, without a running Keycloak?',
    answer: `With \`spring-security-test\` inside a \`@WebMvcTest\`, faking the outcome of authentication rather than the identity provider. The \`jwt()\` request post-processor puts a \`JwtAuthenticationToken\` with the subject and authorities I choose into the security context, without any signature check. Three details matter. The slice does not load my \`@Configuration\` classes, so I write \`@Import(SecurityConfig.class)\`; otherwise the test runs against Boot's default chain. \`oauth2ResourceServer\` still needs a \`JwtDecoder\` bean to build, so I declare \`@MockitoBean JwtDecoder\`. And the ownership code must really run: if it lives in the service's query, I import the service with an in-memory fake repository instead of mocking it, because a mocked \`OrderService\` only proves that the controller passes the subject on.

\`\`\`java
@ParameterizedTest
@CsvSource({"ananya, 200", "rohan, 404"})
void onlyTheOwnerReadsTheOrder(String subject, int status) {
    assertThat(mvc.get().uri("/orders/RR-PNQ-2027-000123")
            .with(jwt().jwt(j -> j.subject(subject))
                    .authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER"))))
        .hasStatus(status);
}
\`\`\`

I write it as a matrix for every endpoint that takes an ID: anonymous gets 401, the owner 200, another customer 404 with an owner-scoped query (or 403 with an \`AuthorizationManager\`), staff 200, and a token without the required scope 403. I write the test before the fix and watch it fail against the buggy build, which proves it tests the bug.

Token validation itself (wrong audience, expired token, unknown \`kid\`) needs a separate test against the real decoder, because \`jwt()\` skips validation entirely.`,
    why: `This checks that you can test authorisation fast and know what each test double skips. A 3 writes one happy-path test with \`@WithMockUser\`. A 4 imports the real configuration, keeps the ownership code real, builds a caller matrix with \`jwt()\`, writes the failing test first, and tests token validation separately. The trap is a \`@WebMvcTest\` without \`@Import\` that passes against Boot's default chain. [Lesson 8.3](#/learn/m08/l8-3) records such a matrix.`,
    followUps: [
      {
        q: '`@WithMockUser` or `jwt()`?',
        a: `\`@WithMockUser\` creates a \`UsernamePasswordAuthenticationToken\`, which suits form-login or Basic applications. A resource server's code reads a \`Jwt\` principal and its claims, such as the subject, so \`jwt()\` with a subject and authorities exercises the same types as production. For method-security tests outside MockMvc, \`@WithMockUser\` or a custom \`@WithSecurityContext\` annotation works.`,
      },
      {
        q: 'How do you test the audience and expiry checks?',
        a: `Against the real decoder: mint tokens in the test with a local RSA key, serve the JWK Set from a local server, and configure \`issuer-uri\`, \`jwk-set-uri\` and \`audiences\`. Then assert a 401 with the expected \`error_description\` for a wrong audience, an expired token and an unknown \`kid\`, as lesson 8.5's example does.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Coding',
    freq: 'Sometimes',
    freqNote: 'Security testing comes up when candidates claim Spring Security experience, and in take-home reviews',
    modules: ['m09', 'm08'],
  },
];
