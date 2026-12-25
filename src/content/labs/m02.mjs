// M2 lab: "Spring without Boot" (after 2.4), in labs/m02-spring-without-boot.
// The README there has the same content as this page. Outputs shown here are
// real runs of that folder (JDK 25.0.5.1, Spring Framework 7.1.1).
export default {
  labs: [
    {
      id: 'lab-m02-spring-without-boot',
      title: 'Spring without Boot',
      after: 'l2-4',
      minutes: 60,
      dir: 'labs/m02-spring-without-boot',
      goal: `Boot hides the container; in this lab you work without it. You wire part of \`order-service\`'s checkout by hand with Spring Framework 7.1.1 only (\`spring-context\`, \`spring-aop\` and \`aspectjweaver\`, no Boot parent, starter or auto-configuration), so that every bean, proxy and property source is one you asked for:

1. Java configuration for an \`AnnotationConfigApplicationContext\`: scanning, \`@Aspect\` proxies and a properties file.
2. Two profiles: a fake PaySetu client for \`dev\` and a stub that answers after a delay for \`perf\`.
3. A timing aspect on a custom \`@Timed\` annotation that counts and times every call it sees.
4. An \`OrderPlacedEvent\` with a listener that sends the customer's SMS.
5. A self-invocation bug fixed two ways: the bulk import moves to another bean, and "Repeat order" calls through the proxy with an \`ObjectProvider\`.

The tests prove which calls pass through a proxy: they count what the aspect saw and assert \`AopUtils.isAopProxy\`.`,
      setup: `You need JDK 25 and a terminal; on Windows 11, work inside WSL 2 ([lesson 1.1](#/learn/m01/l1-1)). No containers are needed: the PaySetu clients are a fake and a stub. Clone the course repository and open \`labs/m02-spring-without-boot/starter\`, or download \`m02-spring-without-boot.zip\` from this page and unzip it into \`~/rasoi-rush\`.

The packages under \`src/main/java/in/rasoirush/checkout\` are small:

| Package | Classes |
|---|---|
| \`checkout\` | \`CheckoutConfig\` (the Java configuration) and \`CheckoutApp\` (a \`main\` that starts the context) |
| \`checkout.payment\` | \`PaySetuClient\` and its two implementations, \`FakePaySetuClient\` and \`DelayedPaySetuClient\` |
| \`checkout.timing\` | \`@Timed\`, \`TimingAspect\` and \`MethodTimings\`, which stores what the aspect saw |
| \`checkout.order\` | \`OrderService\`, \`OrderImporter\`, \`OrderNotifications\`, \`OrderRequest\` and \`OrderPlacedEvent\` |

The tests start the real context by hand through \`Contexts.start("dev")\`, as \`CheckoutApp\` does. \`src/test/java/in/rasoirush/fixtures\` holds a small bean with the classic bug, outside the scanned package. Each gap is marked \`// STEP n\`, matching the steps below.

> [!NOTE]
> In PowerShell on Windows outside WSL, use \`.\\mvnw.cmd\` and \`pwsh .\\verify.ps1\`, quote every \`-D\` option (\`"-Dspring.profiles.active=dev"\`), and separate the classpath with \`;\` instead of \`:\`.`,
      steps: [
        {
          title: 'Run the tests and read the first failure',
          body: `All 13 tests fail before you start:

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
[ERROR] Tests run: 13, Failures: 3, Errors: 10, Skipped: 0
$ grep -h -o 'NoSuchBeanDefinitionException: No qualifying bean of type [^ ]*' target/surefire-reports/in.rasoirush.checkout.*Test.txt | sort | uniq -c
      2 NoSuchBeanDefinitionException: No qualifying bean of type 'in.rasoirush.checkout.order.OrderImporter'
      1 NoSuchBeanDefinitionException: No qualifying bean of type 'in.rasoirush.checkout.order.OrderNotifications'
      5 NoSuchBeanDefinitionException: No qualifying bean of type 'in.rasoirush.checkout.order.OrderService'
      3 NoSuchBeanDefinitionException: No qualifying bean of type 'in.rasoirush.checkout.payment.PaySetuClient'
\`\`\`

Each test starts a context from \`CheckoutConfig\`, which is an empty \`@Configuration\` class: nothing scans the packages, so the context holds no \`OrderService\`, no \`PaySetuClient\` and no aspect.`,
        },
        {
          title: 'Write the Java configuration (STEP 2)',
          body: `Add three annotations to \`CheckoutConfig\` ([lesson 2.1](#/learn/m02/l2-1) and [lesson 2.3](#/learn/m02/l2-3)):

- \`@ComponentScan\`, which scans \`in.rasoirush.checkout\` and its sub-packages, where the configuration class lives;
- \`@EnableAspectJAutoProxy\`, which registers the auto-proxy creator that turns \`@Aspect\` beans into advisors. Leave \`proxyTargetClass\` at its default, \`false\`, to see both kinds of proxy;
- \`@PropertySource("classpath:checkout.properties")\`, which adds the file with the stub's delay as the last, lowest-precedence property source.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
[ERROR] Tests run: 13, Failures: 1, Errors: 11, Skipped: 0
$ grep -h -o 'NoUniqueBeanDefinitionException: .*fakePaySetuClient' target/surefire-reports/in.rasoirush.checkout.*Test.txt | sort -u
NoUniqueBeanDefinitionException: No qualifying bean of type 'in.rasoirush.checkout.payment.PaySetuClient' available: expected single matching bean but found 2: delayedPaySetuClient,fakePaySetuClient
\`\`\`

Progress: the context now finds two \`PaySetuClient\` beans and refuses to guess between them.`,
        },
        {
          title: 'Choose the PaySetu client with profiles (STEP 3)',
          body: `Annotate \`FakePaySetuClient\` with \`@Profile("dev")\` and \`DelayedPaySetuClient\` with \`@Profile("perf")\`. Both profiles are positive: a context with neither active has no PaySetu client and fails at start-up, so no fake can reach production by accident ([lesson 2.3](#/learn/m02/l2-3)). \`ProfilesTest.withoutAProfileTheContextRefusesToStart\` proves it.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
[ERROR] Tests run: 13, Failures: 7, Errors: 0, Skipped: 0
\`\`\`

Every context starts now. The 7 failures left are tests that count calls, and the aspect records nothing yet.`,
        },
        {
          title: 'Time every call through the proxy (STEP 4)',
          body: `\`TimingAspect.time\` is \`@Around\` advice on \`@annotation(in.rasoirush.checkout.timing.Timed)\` that only calls \`proceed()\`. Make it measure and record each call, also when the method throws, and return the method's result ([lesson 2.4](#/learn/m02/l2-4)):

\`\`\`java title="TimingAspect.java"
String method = call.getTarget().getClass().getSimpleName() + "." + call.getSignature().getName();
long start = System.nanoTime();
boolean failed = true;
try {
    Object result = call.proceed();
    failed = false;
    return result;
} finally {
    timings.record(method, System.nanoTime() - start, failed);
}
\`\`\`

\`call.getTarget()\` is the object behind the proxy, so the names read \`OrderService.place\` and \`FakePaySetuClient.collect\` whichever kind of proxy carried the call.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
[ERROR] Tests run: 13, Failures: 3, Errors: 0, Skipped: 0
\`\`\``,
        },
        {
          title: 'Publish the event and listen for it (STEP 5)',
          body: `In \`OrderService.place\`, after PaySetu returns the UPI reference, publish the event (STEP 5a):

\`\`\`java title="OrderService.java"
events.publishEvent(new OrderPlacedEvent(request.orderId(), request.customer(), request.amount(), upiRef));
\`\`\`

Then annotate \`OrderNotifications.onOrderPlaced\` with \`@EventListener\` (STEP 5b). The listener runs in the publisher's thread before \`publishEvent\` returns ([lesson 2.2](#/learn/m02/l2-2)); \`OrderEventsTest.theListenerRunsInTheCallersThreadBeforePlaceReturns\` checks the thread name.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
[ERROR] Tests run: 13, Failures: 1, Errors: 0, Skipped: 0
\`\`\`

The one failure left is \`fixOneImportFromAnotherBeanTimesEveryOrder\`: three orders were imported and the aspect counted no \`place()\` call.`,
        },
        {
          title: 'Fix 1: move the loop to another bean (STEP 6)',
          body: `\`OrderImporter.importAll\` delegates to \`OrderService.placeAll\`, whose loop calls \`place(request)\` on \`this\`. Inside the target, \`this\` is not the proxy, so the advice never runs. Move the loop into \`OrderImporter.importAll\` and call \`orders.place(request)\` there: \`orders\` is the injected proxy, so every call crosses it. Keep the \`try\`/\`catch\` that turns a rejected order into \`"REJECTED " + orderId\`, then delete \`placeAll\` from \`OrderService\`.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run: [0-9]+, Failures: [0-9]+, Errors: [0-9]+, Skipped: [0-9]+$'
[INFO] Tests run: 13, Failures: 0, Errors: 0, Skipped: 0
\`\`\`

\`OrderImporter\` itself has no \`@Timed\` method, so it stays an ordinary object: \`ProxyTest.beansWithoutTimedMethodsAreNotProxied\` checks that.`,
        },
        {
          title: 'Fix 2: call through the proxy, and prove it (STEP 7)',
          body: `"Repeat order" belongs in \`OrderService\`, so here you keep the method and call through the proxy instead. Add an \`ObjectProvider<OrderService> self\` constructor parameter and write \`self.getObject().place(...)\` in \`repeat\`. The provider looks the bean up when you call it, so the container never needs \`OrderService\` while it is still creating \`OrderService\`. A plain \`OrderService self\` parameter fails at start-up with \`BeanCurrentlyInCreationException\`.

Then write the test the starter leaves for you in \`SelfInvocationTest\`: start the context with \`dev\`, repeat Rohan's order \`RR-BLR-2027-000456\` (₹267.75) as \`RR-BLR-2027-000457\`, and assert that the result is \`FAKE-000457\` and that \`MethodTimings\` counted \`OrderService.place\` exactly once.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run:|BUILD'
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.567 s -- in in.rasoirush.checkout.OrderEventsTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.247 s -- in in.rasoirush.checkout.ProfilesTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.067 s -- in in.rasoirush.checkout.ProxyTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.083 s -- in in.rasoirush.checkout.SelfInvocationTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.061 s -- in in.rasoirush.checkout.TimingAspectTest
[INFO] Tests run: 14, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\``,
        },
        {
          title: 'Start the context by hand with each profile',
          body: `\`CheckoutApp\` starts the context without Boot: it reads the active profile from \`-Dspring.profiles.active\`, places Ananya's order, imports three office orders for Meera in Gachibowli, repeats Rohan's order, and prints the proxies, the SMS and the timings. The \`package\` phase writes the runtime classpath to \`target/classpath.txt\`.

\`\`\`terminal
$ ./mvnw -q -DskipTests package && java -Dspring.profiles.active=dev -cp "target/classes:$(cat target/classpath.txt)" in.rasoirush.checkout.CheckoutApp
active profiles: [dev]
orderService   OrderService$$SpringCGLIB$$0       CGLIB proxy target OrderService
paySetuClient  $Proxy23                           JDK proxy   target FakePaySetuClient
orderImporter  OrderImporter                      not a proxy target OrderImporter
== Ananya pays for RR-PNQ-2027-000123
== The nightly import of 3 office pantry orders
== Rohan presses Repeat order on RR-BLR-2027-000456
== SMS sent by the OrderPlacedEvent listener
   to Ananya  RR-PNQ-2027-000123 placed, ₹187.75 paid, UPI ref FAKE-000123 (thread main)
   to Meera   RR-HYD-2027-000801 placed, ₹499.00 paid, UPI ref FAKE-000801 (thread main)
   to Meera   RR-HYD-2027-000802 placed, ₹612.50 paid, UPI ref FAKE-000802 (thread main)
   to Meera   RR-HYD-2027-000803 placed, ₹358.25 paid, UPI ref FAKE-000803 (thread main)
   to Rohan   RR-BLR-2027-000457 placed, ₹267.75 paid, UPI ref FAKE-000457 (thread main)
== Calls the TimingAspect saw
   FakePaySetuClient.collect    5 calls, 0 failed, 1 ms in total
   OrderService.place           5 calls, 0 failed, 7 ms in total
\`\`\`

\`OrderService\` has no interface, so it got a CGLIB subclass; \`PaySetuClient\` is an interface, so its bean is a JDK proxy that implements only the interface. All 5 \`place()\` calls were timed: 1 direct, 3 through \`OrderImporter\`, 1 through the provider. With \`perf\`, the stub waits; a system property beats the 800 ms in \`checkout.properties\`:

\`\`\`terminal
$ java -Dspring.profiles.active=perf -Drasoi.paysetu.stub-delay-ms=200 -cp "target/classes:$(cat target/classpath.txt)" in.rasoirush.checkout.CheckoutApp | tail -n 3
== Calls the TimingAspect saw
   DelayedPaySetuClient.collect 5 calls, 0 failed, 1002 ms in total
   OrderService.place           5 calls, 0 failed, 1009 ms in total
\`\`\`

With no profile, start-up fails before any order is taken:

\`\`\`terminal
$ java -cp "target/classes:$(cat target/classpath.txt)" in.rasoirush.checkout.CheckoutApp 2>&1 | grep -m 1 -o 'No qualifying bean of type [^:]*: expected at least 1 bean'
No qualifying bean of type 'in.rasoirush.checkout.payment.PaySetuClient' available: expected at least 1 bean
\`\`\``,
        },
      ],
      expected: `\`./mvnw test\` ends with \`Tests run: 14, Failures: 0, Errors: 0, Skipped: 0\` and \`BUILD SUCCESS\`. \`CheckoutApp\` with \`dev\` prints the same lines as this run, except the \`$Proxy\` number and the milliseconds:

\`\`\`text
active profiles: [dev]
orderService   OrderService$$SpringCGLIB$$0       CGLIB proxy target OrderService
paySetuClient  $Proxy23                           JDK proxy   target FakePaySetuClient
orderImporter  OrderImporter                      not a proxy target OrderImporter
== Ananya pays for RR-PNQ-2027-000123
== The nightly import of 3 office pantry orders
== Rohan presses Repeat order on RR-BLR-2027-000456
== SMS sent by the OrderPlacedEvent listener
   to Ananya  RR-PNQ-2027-000123 placed, ₹187.75 paid, UPI ref FAKE-000123 (thread main)
   to Meera   RR-HYD-2027-000801 placed, ₹499.00 paid, UPI ref FAKE-000801 (thread main)
   to Meera   RR-HYD-2027-000802 placed, ₹612.50 paid, UPI ref FAKE-000802 (thread main)
   to Meera   RR-HYD-2027-000803 placed, ₹358.25 paid, UPI ref FAKE-000803 (thread main)
   to Rohan   RR-BLR-2027-000457 placed, ₹267.75 paid, UPI ref FAKE-000457 (thread main)
== Calls the TimingAspect saw
   FakePaySetuClient.collect    5 calls, 0 failed, 1 ms in total
   OrderService.place           5 calls, 0 failed, 7 ms in total
\`\`\``,
      verify: `From the lab folder, run the script against your work in \`starter/\`. It builds and tests the project, reads \`target/classpath.txt\`, and starts \`CheckoutApp\` three times: with \`dev\`, with \`perf\` and a 200 ms stub delay, and with no profile. It takes about 10 seconds.

\`\`\`terminal
$ cd ..
$ ./verify.sh
[PASS] Java 25 (25.0.5.1)
[PASS] ./mvnw verify: BUILD SUCCESS in 5 s
[PASS] 14 tests passed in the 5 test classes, 0 failed (14 or more needed)
[PASS] Spring Framework only: spring-context 7.1.1, spring-aop 7.1.1 and aspectjweaver 1.9.27 on the runtime classpath, 0 Spring Boot jars
[PASS] app with dev: OrderService is a CGLIB proxy, PaySetuClient a JDK proxy around FakePaySetuClient, OrderImporter no proxy
[PASS] app with dev: the aspect timed 5 of 5 place() calls (1 direct, 3 imported, 1 repeat) and the listener sent 5 SMS
[PASS] app with perf: DelayedPaySetuClient answered 5 calls in 1002 ms (stub delay 200 ms from -Drasoi.paysetu.stub-delay-ms)
[PASS] app without a profile: start-up fails with no PaySetuClient bean, so no fake can reach production
PASS
\`\`\`

This is a real run of \`./verify.sh solution\`. \`pwsh ./verify.ps1\` prints the same lines in PowerShell 7. The Maven log of the last run is in \`starter/target/verify-build.log\`, and Spring's log of the refused start-up in the test \`withoutAProfileTheContextRefusesToStart\` is in \`target/surefire-reports/in.rasoirush.checkout.ProfilesTest-output.txt\`.`,
      failures: [
        {
          symptom: `Every context fails with "expected single matching bean but found 2: delayedPaySetuClient,fakePaySetuClient"`,
          fix: `Scanning finds both PaySetu clients, and \`OrderService\` needs exactly one. Put \`@Profile("dev")\` on \`FakePaySetuClient\` and \`@Profile("perf")\` on \`DelayedPaySetuClient\` (step 3), and start the context with one of them active: \`Contexts.start("dev")\` in tests, \`-Dspring.profiles.active=dev\` for \`CheckoutApp\`.`,
        },
        {
          symptom: `With perf: "Failed to convert value of type 'java.lang.String' to required type 'long'; For input string: "\${rasoi.paysetu.stub-delay-ms}""`,
          fix: `No property source holds \`rasoi.paysetu.stub-delay-ms\`, so plain Spring left the placeholder unresolved and then failed to convert it to a \`long\`. Add \`@PropertySource("classpath:checkout.properties")\` to \`CheckoutConfig\` (step 2), or pass \`-Drasoi.paysetu.stub-delay-ms=200\`.`,
        },
        {
          symptom: 'The aspect counts 0 calls, or every @Timed method returns null',
          fix: `A count of 0 means no proxy carried the call: check \`@EnableAspectJAutoProxy\` on \`CheckoutConfig\` and \`@Aspect\` with \`@Component\` on \`TimingAspect\`, and that the call does not go through \`this\`. A \`null\` result means the advice called \`proceed()\` without returning its value. Return \`call.proceed()\`'s result and record the timing in \`finally\`, so that a failed call is counted and its exception still reaches the caller.`,
        },
        {
          symptom: `Start-up fails with "BeanCurrentlyInCreationException: Error creating bean with name 'orderService': Requested bean is currently in creation"`,
          fix: `\`OrderService\` asks for itself as a plain constructor parameter, and the container cannot inject a bean it is still creating. Ask for \`ObjectProvider<OrderService>\` instead and call \`getObject()\` inside \`repeat\`, when the bean and its proxy exist (step 7).`,
        },
      ],
      cleanup: `This lab started no containers, so there is nothing to stop. \`./mvnw -q clean\` in \`starter/\` removes \`target/\` (about 260 KB, including \`classpath.txt\`). The Spring Framework jars stay in \`~/.m2/repository\` for module 3, where Boot brings the same \`spring-context\` 7.1.1 back with auto-configuration on top.`,
      reflection: `Fix 1 moved the import loop into another bean; fix 2 kept \`repeat\` in \`OrderService\` and called itself through an \`ObjectProvider\`. If \`place()\` were \`@Transactional\` and each order had to commit on its own, which fix would you accept in a code review, and what would you say to the author of the other one?`,
      done: `\`./verify.sh\` ends with \`PASS\`: 14 or more tests pass and none fail (the starter has 13; you write the test for fix 2), the runtime classpath holds Spring Framework 7.1.1 and no Spring Boot jar, and \`CheckoutApp\` shows a CGLIB proxy for \`OrderService\`, a JDK proxy for \`PaySetuClient\`, 5 of 5 \`place()\` calls timed and 5 SMS sent with \`dev\`, the slow stub with \`perf\`, and a refused start-up with no profile.`,
    },
  ],
};
