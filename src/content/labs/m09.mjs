// Lab page for module 9. The lab folder's README.md carries the same content.
export default {
  labs: [
    {
      id: 'lab-m09-testing',
      title: 'A test suite for order-service',
      after: 'l9-5',
      minutes: 60,
      dir: 'labs/m09-testing',
      project: 'P2',
      goal: `The \`order-service\` build is green, and that is the problem. Its suite has 15 tests: five happy-path unit tests for the checkout rules, six slice tests, and two integration test classes that Maven never runs. PIT kills 14 of the 25 mutants it plants in the domain module (56%), so most boundary bugs in the delivery fee or the payment window would ship unnoticed ([lesson 9.5](#/learn/m09/l9-5)).

In this lab you give \`order-service\` a test suite at every level of module 9, on Spring Boot 4.2.1 and Java 25:

- **unit** tests for the plain-Java domain module, with JUnit 6, AssertJ, Mockito, a test-data builder and a fixed \`Clock\` ([lesson 9.1](#/learn/m09/l9-1));
- **slice** tests: \`@WebMvcTest\` with \`MockMvcTester\` and \`@MockitoBean\`, \`@JsonTest\` and \`@RestClientTest\` ([lesson 9.2](#/learn/m09/l9-2));
- **Testcontainers** tests on PostgreSQL 19 with \`@ServiceConnection\`, run by Failsafe ([lesson 9.3](#/learn/m09/l9-3));
- **WireMock** tests where WireMock plays the PaySetu UPI sandbox, signed callbacks and a late one included, and inventory-service;
- a **contract** with Pact JVM 4.7.7: \`order-service\` records what it needs from inventory-service's reservation API, and a small \`inventory-provider\` module verifies it in the same build, through a folder instead of a broker ([lesson 9.4](#/learn/m09/l9-4)).

The production code is complete and correct. You write the tests and switch on the integration-test phase; the starter marks each gap with \`// STEP n\`.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal.

\`\`\`terminal
$ cd labs/m09-testing
$ java -version
$ docker compose version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project: one Maven build with one \`./mvnw\` and three modules, \`order-domain\`, \`order-service\` and \`inventory-provider\` |
| \`solution/\` | the reference solution, for after you have tried |
| \`compose.yaml\` | PostgreSQL 19 with an \`orders\` database (profile \`db\`), for \`verify.sh\` and for test runs with \`RR_EXTERNAL_SERVICES=true\` |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and throwaway secrets; copy it to \`.env\` to change them |

The three modules, built in this order:

| Module | What it holds | Its tests |
|---|---|---|
| \`order-domain\` | \`CheckoutService\`, \`DeliveryFeePolicy\`, \`Order\` and the ports \`StockClient\`, \`PaymentGateway\`, \`Orders\`, \`OrderNumbers\`: plain Java, no Spring | unit tests, plus PIT 1.31.1 with \`pitest-junit5-plugin\` 1.2.3 in the \`verify\` phase and \`mutationThreshold\` 70 |
| \`order-service\` | \`OrderController\` (\`POST /orders\`, \`GET /orders/{orderNumber}\`), \`PaySetuCallbackController\`, \`PaySetuClient\`, \`InventoryClient\`, JPA and a PostgreSQL sequence for order numbers | slices and the Pact consumer test under Surefire (\`*Test\`); \`OrderRepositoryIT\` and \`CheckoutFlowIT\` under Failsafe (\`*IT\`) |
| \`inventory-provider\` | inventory-service's reservation API from lab 5, in memory | \`InventoryPactVerificationTest\` replays the pact from \`target/pacts\` |

The rules under test are illustrative configuration: the delivery fee is ₹25.00, ₹35.00 from 19:00 to 22:00 IST, and nothing from a subtotal of ₹199.00; the store promises delivery 20 minutes after the order. PaySetu answers a UPI collect with \`202\` and reports the result later in a callback signed with HMAC-SHA256. A capture within 10 minutes of the order confirms it; a later one, or one for a cancelled order, means the money must go back (\`REFUND_DUE\`); a failed payment cancels the order and releases the stock.

The tests need PostgreSQL only. \`./mvnw verify\` starts \`postgres:19\` with Testcontainers, so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the image. \`./verify.sh\` starts \`compose.yaml\` instead and sets \`RR_EXTERNAL_SERVICES=true\`, which makes \`ContainersConfig\` back off. The same switch saves a container start on every run you make yourself, and \`-DskipPitest\` leaves PIT out while you work on the other modules (it took 5 to 22 seconds in the recorded runs):

\`\`\`terminal
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders
\`\`\``,
      steps: [
        {
          title: 'Run the starter: a green build that proves little',
          body: `Run the checks against the untouched starter:

\`\`\`terminal
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 44149
[PASS] build: 15 tests in 3 modules pass; clean verify with PIT took 24 s (limit 240 s)
[FAIL] unit: 5 tests, 0 failing (want 15 or more, all passing; step 2): CheckoutServiceTest, DeliveryFeePolicyTest, OrderTest
[FAIL] slice: 6 tests, 0 failing (want 7 or more, all passing; step 3): OrderControllerTest, OrderJsonTest, PaySetuClientTest
[FAIL] Testcontainers: OrderRepositoryIT never ran (no *IT class ran: is maven-failsafe-plugin declared in order-service/pom.xml? (step 4))
[FAIL] WireMock: CheckoutFlowIT never ran (no *IT class ran: is maven-failsafe-plugin declared in order-service/pom.xml? (step 4))
[FAIL] contract: 2 interactions recorded (want 3 or more), 0 consumer tests failing; inventory-provider verified 2 of 2 (step 6)
[FAIL] PIT on order-domain: 14 of 25 mutants killed (56%, want 70% or more; step 2); first survivors: CheckoutService.java:63 replaced return value with null; CheckoutService.java:68 replaced return value with null; CheckoutService.java:64 replaced return value with null
FAIL
\`\`\`

This run was recorded in the course build sandbox, where PostgreSQL comes from a local binary; on your laptop the first line says that Docker Compose started it. Every test that ran passed, and still most lines fail: there are too few tests, two classes never ran, and the mutation score is low. \`verify.sh\` runs the build with \`-Dmaven.test.failure.ignore=true -Dpit.threshold=0\` so that every module reports, then applies the limits itself. Your own \`./mvnw verify\` is stricter, because PIT runs in the \`verify\` phase of \`order-domain\`:

\`\`\`terminal
$ cd starter
$ ./mvnw -pl order-domain verify 2>&1 | grep -E '^>> Generated [0-9]+ mutations|Test strength|BUILD|below threshold'
>> Generated 25 mutations Killed 14 (56%)
>> Mutations with no coverage 9. Test strength 88%
[ERROR] BUILD FAILURE
[ERROR] Failed to execute goal org.pitest:pitest-maven:1.31.1:mutationCoverage (mutation-score) on project order-domain: Mutation score of 56 is below threshold of 70 -> [Help 1]
\`\`\`

Nine mutants are never reached by any test (no coverage): nothing calls the payment callbacks of \`CheckoutService\`. Two are reached and survive: "changed conditional boundary" on \`subtotal.compareTo(FREE_FROM) >= 0\`, because no row sits at exactly ₹199.00, and "replaced return value with null" on \`placeOrder\`, because no test looks at the order it returns. Open \`order-domain/target/pit-reports/index.html\` in a browser: each line of the domain code shows which mutants it produced and which survived.`,
        },
        {
          title: 'Unit tests that kill mutants',
          body: `Work in \`order-domain/src/test/java/in/rasoirush/order/domain\`, where each \`// STEP 2\` comment lists what is missing:

1. \`DeliveryFeePolicyTest\`: add a \`@CsvSource\` row on each side of every boundary: ₹198.99 and ₹199.00, 18:59 and 19:00, 21:59 and 22:00 IST. The policy reads a fixed \`Clock\`, so 19:00 means exactly 19:00.
2. \`OrderTest\`: a capture at exactly \`Order.PAYMENT_WINDOW\` (still \`CONFIRMED\`) and one second later (\`REFUND_DUE\`), a failed payment, and two \`@Nested\` classes for a cancelled and a confirmed order.
3. \`CheckoutServiceTest\`: what the saved order looks like (status, \`placedAt\`, \`promisedBy\` 20 minutes later, total), an \`UNKNOWN\` collect that is never sent twice, a decline that releases the stock in the right order (\`inOrder(stock, paySetu)\`), an empty cart, and the callbacks through the service, where a repeated failure must not release the stock twice.

Use the given \`CartBuilder\` (\`aCart().withTonedMilk(2).build()\`) and \`InMemoryOrders\` fake; mock only the two remote ports, \`StockClient\` and \`PaymentGateway\`. Compare money with \`isEqualByComparingTo("95.00")\`.

\`\`\`terminal
$ ./mvnw -pl order-domain verify 2>&1 | grep -E 'Tests run:.*Skipped: [0-9]+$|^>> Generated [0-9]+ mutations|Test strength|BUILD'
[INFO] Tests run: 25, Failures: 0, Errors: 0, Skipped: 0
>> Generated 25 mutations Killed 25 (100%)
>> Mutations with no coverage 0. Test strength 100%
[INFO] BUILD SUCCESS
\`\`\`

The reference suite has 25 tests and kills all 25 mutants; 70% is the floor the build enforces, not the goal. The survivor that took longest to kill in the reference was "negated conditional" on the release in \`paymentFailed\`: a test that called it twice and checked one release passed with the bug, because the release then happened on the second call. Checking right after the first call kills it.`,
        },
        {
          title: 'Two slice tests for the web layer',
          body: `\`OrderControllerTest\` is a \`@WebMvcTest(OrderController.class)\`: the MVC infrastructure, the controller and \`ApiErrors\`, with \`CheckoutService\` and \`Orders\` replaced by \`@MockitoBean\` mocks. Find \`// STEP 3\` and add two tests with \`MockMvcTester\`:

1. A cart whose \`upiVpa\` is \`"not a vpa"\` gets \`400\` with \`application/problem+json\`, and \`then(checkout).shouldHaveNoInteractions()\`: validation stops it before the domain.
2. When \`placeOrder\` throws \`OutOfStockException\`, the answer is \`409\` with the type \`https://api.rasoirush.in/problems/out-of-stock\`.

\`\`\`terminal
$ ./mvnw -pl order-service -am test -DskipPitest -Dtest=OrderControllerTest -Dsurefire.failIfNoSpecifiedTests=false 2>&1 | grep -E 'Tests run:.*OrderControllerTest|BUILD'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 3.706 s -- in in.rasoirush.order.OrderControllerTest
[INFO] BUILD SUCCESS
\`\`\`

Read the other two slices before you go on: \`OrderJsonTest\` (\`@JsonTest\`: money as a number, times as ISO-8601) and \`PaySetuClientTest\` (\`@RestClientTest\` with \`MockRestServiceServer\`: the \`Idempotency-Key\` header, the 64-character signature, \`422\` read as \`DECLINED\`).`,
        },
        {
          title: 'Let Failsafe run the integration tests',
          body: `\`OrderRepositoryIT\` (\`@DataJpaTest\` on PostgreSQL) and \`CheckoutFlowIT\` (the whole service with WireMock) are complete, and have never run. Surefire runs only \`*Test\` classes; \`*IT\` classes belong to Failsafe, which Boot's parent configures but does not switch on:

\`\`\`terminal
$ ./mvnw -pl order-service -am verify -DskipPitest 2>&1 | grep -E -- '--- (surefire|failsafe):|Tests run:.*Skipped: [0-9]+$'
[INFO] --- surefire:3.6.1:test (default-test) @ order-domain ---
[INFO] Tests run: 25, Failures: 0, Errors: 0, Skipped: 0
[INFO] --- surefire:3.6.1:test (default-test) @ order-service ---
[INFO] Tests run: 10, Failures: 0, Errors: 0, Skipped: 0
\`\`\`

In \`order-service/pom.xml\`, find \`STEP 4\` and declare the plugin without a version (Boot manages 3.6.1):

\`\`\`xml title="order-service/pom.xml"
<plugin>
  <groupId>org.apache.maven.plugins</groupId>
  <artifactId>maven-failsafe-plugin</artifactId>
</plugin>
\`\`\`

\`\`\`terminal
$ ./mvnw -pl order-service -am verify -DskipPitest 2>&1 | grep -E -- '--- (surefire|failsafe):|Tests run:.*Skipped: [0-9]+$'
[INFO] --- surefire:3.6.1:test (default-test) @ order-domain ---
[INFO] Tests run: 25, Failures: 0, Errors: 0, Skipped: 0
[INFO] --- surefire:3.6.1:test (default-test) @ order-service ---
[INFO] Tests run: 10, Failures: 0, Errors: 0, Skipped: 0
[INFO] --- failsafe:3.6.1:integration-test (default) @ order-service ---
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0
[INFO] --- failsafe:3.6.1:verify (default) @ order-service ---
\`\`\`

Both outputs come from runs after steps 2 and 3. Failsafe runs after \`package\`, and its \`verify\` goal fails the build only after the integration tests have finished. \`OrderRepositoryIT\` imports \`ContainersConfig\`, so on a laptop it gets \`postgres:19\` from Testcontainers with \`@ServiceConnection\`; it keeps that database with \`@AutoConfigureTestDatabase(replace = Replace.NONE)\` and checks what only PostgreSQL can tell you: the order-number sequence, \`numeric(12,2)\` and \`timestamptz\` round trips, and the \`CHECK\` constraint on the total.`,
        },
        {
          title: 'WireMock as PaySetu: the late callback',
          body: `Open \`CheckoutFlowIT\`. It starts the whole service on a random port with two WireMock servers, \`paysetu\` and \`inventory\`, whose URLs \`@EnableWireMock\` writes into \`paysetu.base-url\` and \`inventory.base-url\`. \`placeOrderAndCallBack(...)\` stubs PaySetu's \`POST /v1/collect\` with \`202\` and a webhook: 300 ms after answering, WireMock posts PaySetu's callback to \`/payments/paysetu/callback\`, signed with the test's webhook secret. Because the signature covers the order number, \`place(...)\` first sets the PostgreSQL sequence with \`setval\`, so the order number is known before the order exists. \`awaitStatus(...)\` polls \`GET /orders/{orderNumber}\` with Awaitility until the status arrives, for at most 10 seconds, instead of sleeping.

Find \`// STEP 5\` and write the late callback: order number 502, \`CAPTURED\` at \`2027-10-25T13:51:00Z\`, 11 minutes after the order that \`TestClock\` places at 13:40:00Z (19:10 IST). The order must end as \`REFUND_DUE\`, not \`CONFIRMED\`.

\`\`\`terminal
$ ./mvnw -pl order-service -am verify -DskipPitest -Dtest=NoUnitTests -Dsurefire.failIfNoSpecifiedTests=false -Dit.test=CheckoutFlowIT 2>&1 | grep -E '^>> |Tests run:.* in '
>> callback for RR-PNQ-2027-000503 arrived: CANCELLED after 256 ms
>> PaySetu answered after 2 s: RR-PNQ-2027-000504 stays PAYMENT_PENDING, collect requests sent: 1
>> callback for RR-PNQ-2027-000502 arrived: REFUND_DUE after 346 ms
>> callback for RR-PNQ-2027-000501 arrived: CONFIRMED after 344 ms
>> forged callback for RR-PNQ-2027-000505: 401, order stays PAYMENT_PENDING
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 18.53 s -- in in.rasoirush.order.CheckoutFlowIT
\`\`\`

The other four tests show why WireMock, a real HTTP server, is the right tool here, where \`MockRestServiceServer\` opens no socket: a reply after 2 seconds hits the 1-second read timeout, and the collect is reported \`UNKNOWN\` and never sent again; a callback with a forged signature gets \`401\` and changes nothing. \`HttpClientConfig\` pins the JDK HTTP client and HTTP/1.1 for every \`RestClient\`, so tests and production use the same client; its comment says what went wrong in this lab without it.`,
        },
        {
          title: 'A contract with inventory-service',
          body: `\`InventoryClientPactTest\` is the consumer side of a consumer-driven contract. Each \`@Pact\` method records one interaction: a provider state, the request \`InventoryClient\` sends, and only the parts of the answer it reads. The test then drives the real \`InventoryClient\` against Pact's mock server, and Pact writes \`target/pacts/order-service-inventory-service.json\` at the root of the build (the \`pact.rootDir\` system property in \`order-service/pom.xml\`). \`inventory-provider\` builds next, and \`InventoryPactVerificationTest\` replays every interaction against the real reservation API, with \`@PactFolder("../target/pacts")\` instead of a Pact Broker.

Find \`// STEP 6\` and add the interaction the starter forgot: sold out. Use the provider state \`RR-SKU-0042 is sold out at PNQ-BANER\`, the same request as the reservation above, and a \`409\` response with no body, because \`InventoryClient\` reads only the status. Its test expects \`reserve(...)\` to return \`false\`.

\`\`\`terminal
$ ./mvnw -pl order-service,inventory-provider -am verify -DskipPitest -DskipITs 2>&1 | grep -E 'Verifying|Given|has status|matching body|Tests run:.*Verification'
Verifying a pact between order-service and inventory-service
  Given RR-PNQ-2027-000123 holds a reservation at PNQ-BANER
      has status code 204 (OK)
      has a matching body (OK)
Verifying a pact between order-service and inventory-service
  Given RR-SKU-0042 has 50 packs at PNQ-BANER
      has status code 201 (OK)
      has a matching body (OK)
Verifying a pact between order-service and inventory-service
  Given RR-SKU-0042 is sold out at PNQ-BANER
      has status code 409 (OK)
      has a matching body (OK)
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 3.298 s -- in in.rasoirush.inventory.InventoryPactVerificationTest
\`\`\`

The provider's \`@State\` methods set up the stock for each state before the request is replayed. The real provider returns more than the consumer asked for (a \`Location\` header, \`storeCode\`, \`availableAfter\`, a problem detail for \`409\`) and still passes: only what a consumer reads is part of the contract. This course uses Pact JVM because Spring Cloud Contract is not part of the Spring Cloud 2026.0 train that matches Boot 4.2.`,
        },
        {
          title: 'Verify, and record your build time',
          body: `From the lab folder, run the checks against your starter:

\`\`\`terminal
$ cd ..
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\`, and the last line must be \`PASS\`. The \`build\` line is the measurement the lab asks for: a clean \`verify\` of all three modules, PIT included, under 240 seconds. In six recorded runs of the solution on the course build machine (shared, Linux x86_64, 8 cores) on 29 December 2026 it took 40 to 61 seconds; the Maven reactor summary of one of them gave 23.4 s for \`order-domain\` (unit tests and PIT), 30.0 s for \`order-service\` (Surefire and Failsafe, two Spring contexts plus the slices) and 4.2 s for \`inventory-provider\`. Write down your own number from your laptop, with the first-run downloads excluded; that is the number for your project README.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (8 vCPU, shared) with PostgreSQL 19.0 provided from outside. On your laptop the first line reads \`PostgreSQL 19 started with Docker Compose on port 5432\`, and the build time differs.

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 50421
[PASS] build: 47 tests in 3 modules pass; clean verify with PIT took 45 s (limit 240 s)
[PASS] unit: 25 tests pass (order-domain, JUnit 6, AssertJ, Mockito: CheckoutServiceTest, DeliveryFeePolicyTest, OrderTest)
[PASS] slice: 8 tests pass (@WebMvcTest, @JsonTest, @RestClientTest: OrderControllerTest, OrderJsonTest, PaySetuClientTest)
[PASS] Testcontainers: 3 tests pass (PostgreSQL 19 under Failsafe: OrderRepositoryIT)
[PASS] WireMock: 5 tests pass (PaySetu and inventory-service stubbed, signed callbacks, a late one included: CheckoutFlowIT)
[PASS] contract: order-service recorded 3 interactions in target/pacts/order-service-inventory-service.json; inventory-provider verified 3 of 3
[PASS] PIT on order-domain: 25 of 25 mutants killed (100%); the build fails below 70%
PASS
\`\`\`

The same output is in \`expected-output.txt\`.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded runs it printed the same lines as \`verify.sh\`.

The script starts \`compose.yaml\`, sets \`RR_EXTERNAL_SERVICES=true\` and \`SPRING_DATASOURCE_URL\`, and times one \`./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true -Dpit.threshold=0\`. The two flags only stop failures from ending the build early, so that every module reports; the script applies the same limits itself. It always ends with \`docker compose down -v\`. If you provide PostgreSQL yourself, create a database called \`orders\` and set \`RR_EXTERNAL_SERVICES=true\` and \`RR_PG_PORT\`.

| Line | What it checks |
|---|---|
| \`build\` | every test passes, and the clean build with PIT takes under 240 seconds |
| \`unit\` | 15 or more tests in \`order-domain\`, all passing |
| \`slice\` | 7 or more tests in classes with \`@WebMvcTest\`, \`@JsonTest\` or \`@RestClientTest\` |
| \`Testcontainers\` | 3 or more tests in \`*IT\` classes that import \`ContainersConfig\` (not WireMock tests), with Failsafe reports |
| \`WireMock\` | 5 or more tests in \`@EnableWireMock\` classes, one of them expecting \`REFUND_DUE\` after a late callback |
| \`contract\` | 3 or more interactions in the pact file, every consumer test passing, and \`inventory-provider\` verifying all of them |
| \`PIT\` | 70% or more of \`order-domain\`'s mutants killed, and \`mutationThreshold\` still 70 or more in its \`pom.xml\` |

A class counts once, for the first kind that matches its source, in the order contract, WireMock, Testcontainers, slice. The numbers come from the Surefire and Failsafe reports, the pact file and \`order-domain/target/pit-reports/mutations.xml\`.`,
      failures: [
        {
          symptom: '`OrderRepositoryIT never ran`, and the build shows no `failsafe:` lines',
          fix: `Failsafe is not declared in \`order-service/pom.xml\`, or a class that needs PostgreSQL is not named \`*IT\`. Surefire skips \`*IT\` classes, so they compile and never run, and the build stays green: the starter's recorded run passed 15 tests with both integration classes silent. Declare \`maven-failsafe-plugin\` in \`<build><plugins>\` (step 4) and keep the \`IT\` suffix on container tests.`,
        },
        {
          symptom: '`Failed to replace DataSource with an embedded database for tests`',
          fix: `\`@DataJpaTest\` carries \`@AutoConfigureTestDatabase\`, whose default swaps your \`DataSource\` for an embedded database, and there is none on the classpath. In the recorded run, removing \`@AutoConfigureTestDatabase(replace = Replace.NONE)\` from \`OrderRepositoryIT\` stopped its context with exactly this message. Keep the annotation: the test must run on PostgreSQL with the real Flyway migration ([lesson 9.2](#/learn/m09/l9-2)).`,
        },
        {
          symptom: 'The callback tests end in `ConditionTimeoutException` while the forged-signature test passes',
          fix: `The webhook reached \`order-service\`, which answered \`401\` because the signature did not match, so the status never changed and Awaitility gave up after 10 seconds. In the recorded run, signing the callback with the \`signing-secret\` (the one for requests to PaySetu) instead of \`paysetu.webhook-secret\` made all three callback tests time out. Sign the exact body that the webhook sends, with the webhook secret the test injects, as \`placeOrderAndCallBack(...)\` does.`,
        },
        {
          symptom: '`Did not find a test class method annotated with @State("RR-SKU-0042 is out of stock at PNQ-BANER")`',
          fix: `The provider state in your new interaction does not match any \`@State\` method of \`InventoryPactVerificationTest\`; in the recorded run the verification of that interaction failed with "Provider state change callback failed". State names are part of the contract and must match exactly. Use \`RR-SKU-0042 is sold out at PNQ-BANER\`, or, when a consumer really needs a new state, add the \`@State\` method on the provider side in the same pull request.`,
        },
        {
          symptom: '`Mutation score of 56 is below threshold of 70` from `./mvnw verify`',
          fix: `PIT's threshold is working. Open \`order-domain/target/pit-reports/index.html\`: lines with surviving mutants are marked, and each mutant names its change, such as "changed conditional boundary". Add the test that would notice that change, usually a row on the other side of a boundary. Do not lower \`pit.threshold\`; \`verify.sh\` checks that it is still 70 or more.`,
        },
        {
          symptom: '`Could not find a valid Docker environment` when you run `./mvnw verify`',
          fix: `Testcontainers cannot reach Docker. Start Docker Desktop (on Windows 11, tick Settings, Resources, WSL integration, Ubuntu) or Docker Engine, and check with \`docker run hello-world\`. Or use the shortcut from the setup: \`docker compose --profile db up -d --wait\`, then \`export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders\`.`,
        },
      ],
      cleanup: `Stop and delete the database, then see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile db down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\`, Testcontainers removes its own containers when the test JVM exits, and WireMock's servers stop with their Spring context. \`./mvnw clean\` in \`starter/\` and \`solution/\` deletes the build output, including the pact files in \`target/pacts\` and PIT's reports. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `\`order-service\` trusts the \`capturedAt\` in PaySetu's callback because the signature is valid. What would happen to Ananya's order if PaySetu's clock ran three minutes slow, which level of this suite could catch that, and would you rather compare the time the callback arrives with the order's payment window?`,
      done: `\`./verify.sh\` ends with \`PASS\`: at least 15 unit, 7 slice, 3 Testcontainers and 5 WireMock tests pass, the late callback among them; \`order-service\` records 3 interactions that \`inventory-provider\` verifies; PIT kills 70% or more of \`order-domain\`'s mutants with the 70% threshold still in place; and the clean build with PIT takes under 4 minutes.`,
    },
  ],
};
