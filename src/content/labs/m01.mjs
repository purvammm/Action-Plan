// M1 labs: "Rasoi Rush order rules" (after 1.7), "One build, two tools" (after 1.9)
// and the checkpoint practical (cp-m01). Each folder under labs/ holds the starter,
// the solution, verify.sh and verify.ps1, and a README with the same content as
// these pages. Outputs shown here are real runs of those folders (JDK 25.0.5.1).
export default {
  labs: [
    {
      id: 'lab-m01-order-rules',
      title: 'Rasoi Rush order rules',
      after: 'l1-7',
      minutes: 60,
      dir: 'labs/m01-order-rules',
      goal: `Every Rasoi Rush service needs the same business rules: what an amount of rupees is, which order states exist and which moves between them are allowed, how a bill is priced, when the 20-minute promise is broken, and which dark store can serve a basket. In this lab you finish \`order-rules\`, a plain Java 25 library with no Spring and no runtime dependencies, so that the services you build later can reuse it.

The starter compiles and carries the records, the test data and most of the tests. You fill five gaps, then test your own guards:

1. \`Money\`, a record of rupees that is valid by construction: scale 2, \`HALF_EVEN\`, never negative.
2. \`DeliveryPromise\`, the 20-minute promise, reading "now" from an injected \`Clock\`.
3. \`OrderLifecycle\`, the moves between the states of the sealed \`OrderState\` (Placed, Confirmed, Packed, OutForDelivery, Delivered, and Cancelled with a reason), written as one pattern-matching \`switch\` with \`when\` guards.
4. \`Pricing\`: the subtotal, an illustrative GST rate read from configuration, a ₹25.00 delivery fee waived from ₹199.00, and two kinds of coupon.
5. \`StockFanOut\`, which asks three dark stores for stock at once, one virtual thread each, and returns the best answer that arrives within 400 ms.`,
      setup: `You need JDK 25 and a terminal, nothing else. On Windows 11, work inside WSL 2 with the code in the Linux file system, as set up in [lesson 1.1](#/learn/m01/l1-1); on macOS and Linux, any terminal works. The Maven wrapper in the project downloads Maven 3.10.3 (a 9.4 MB archive) the first time it runs. This lab starts no containers, so Docker can stay stopped.

Clone the course repository and open \`labs/m01-order-rules/starter\`, or download \`m01-order-rules.zip\` from this page, unzip it into \`~/rasoi-rush\` and open \`m01-order-rules/starter\`. Then check the JDK and the wrapper:

\`\`\`terminal
$ cd ~/rasoi-rush/m01-order-rules/starter
$ java -version 2>&1 | head -n 1
openjdk version "25.0.5.1" 2026-11-17 LTS
$ ./mvnw -v | head -n 1
Apache Maven 3.10.3 (4234abdc589185140e07bdddc1df8641e20288df)
\`\`\`

Any JDK 25 build works; the vendor and patch in your first line may differ. Each gap is marked with a \`// STEP n\` comment whose number matches a step below.

| Step | File | What you write |
|---|---|---|
| 2 | \`Money.java\` | the compact constructor |
| 3 | \`DeliveryPromise.java\` | "now" from the injected clock |
| 4 | \`OrderLifecycle.java\` | the transition switch |
| 5 | \`Pricing.java\` | the coupon guard and \`price()\` |
| 6 | \`StockFanOut.java\` | the fan-out on virtual threads |
| 7 | \`OrderLifecycleTest.java\` | two or more tests of your own |

> [!NOTE]
> In PowerShell on Windows outside WSL, run \`.\\mvnw.cmd\` instead of \`./mvnw\` and \`pwsh .\\verify.ps1\` instead of \`./verify.sh\`. Every other command is the same.`,
      steps: [
        {
          title: 'Run the starter and read the failures',
          body: `The starter compiles, and 6 of its 23 tests already pass: those for \`Sku\`, \`OrderLine\` and \`Order\`, plus the few that need no gap filled. Run them all once to see where you start:

\`\`\`terminal
$ ./mvnw test | grep 'Tests run:'
[ERROR] Tests run: 3, Failures: 2, Errors: 0, Skipped: 0, Time elapsed: 0.108 s <<< FAILURE! -- in in.rasoirush.rules.DeliveryPromiseTest
[ERROR] Tests run: 5, Failures: 4, Errors: 0, Skipped: 0, Time elapsed: 0.055 s <<< FAILURE! -- in in.rasoirush.rules.MoneyTest
[ERROR] Tests run: 4, Failures: 1, Errors: 3, Skipped: 0, Time elapsed: 0.017 s <<< FAILURE! -- in in.rasoirush.rules.OrderLifecycleTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.017 s -- in in.rasoirush.rules.OrderTest
[ERROR] Tests run: 4, Failures: 0, Errors: 4, Skipped: 0, Time elapsed: 0.014 s <<< FAILURE! -- in in.rasoirush.rules.PricingTest
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0, Time elapsed: 6.042 s <<< FAILURE! -- in in.rasoirush.rules.StockFanOutTest
[ERROR] Tests run: 23, Failures: 10, Errors: 7, Skipped: 0
\`\`\`

A *failure* is an assertion that did not hold; an *error* is an unexpected exception, here mostly \`UnsupportedOperationException\` from a gap whose message names the step that fills it. Notice \`StockFanOutTest\`: 6 seconds, because the starter asks the dark stores one after another. Read \`TestData.java\` before you start; it holds the course data the tests share, such as Ananya's order \`RR-PNQ-2027-000123\` (2 × toned milk 500 ml at ₹30.00 and 1 × paneer 200 g at ₹95.00).`,
        },
        {
          title: 'Make Money valid by construction (STEP 2)',
          body: `Open \`Money.java\`. A record's *compact constructor* runs before the fields are assigned and may reassign its parameters ([lesson 1.2](#/learn/m01/l1-2)). Make it do two things, in this order:

1. Throw \`IllegalArgumentException\` when \`rupees.signum() < 0\`, with the amount in the message.
2. Reassign the parameter: \`rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);\`

Because every \`Money\` now has scale 2, the generated \`equals\` and \`hashCode\` agree with \`compareTo\`: \`Money.of("30.0")\` equals \`Money.of("30.00")\`, which two plain \`BigDecimal\` values do not ([lesson 1.5](#/learn/m01/l1-5)). \`minus\` needs no change, because a negative result now fails in the constructor.

\`\`\`terminal
$ ./mvnw test -Dtest=MoneyTest | grep 'Tests run:'
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.109 s -- in in.rasoirush.rules.MoneyTest
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0
\`\`\``,
        },
        {
          title: 'Read the time from the injected Clock (STEP 3)',
          body: `\`DeliveryPromise\` already receives a \`Clock\`, but \`isLate\` and \`remaining\` call \`Instant.now()\`, so their answers depend on the moment you run the tests: the bug from the fix-the-bug task in [lesson 1.5](#/learn/m01/l1-5). Replace both calls with \`clock.instant()\`. The tests pass \`Clock.fixed(...)\` at exactly 20 minutes and at 20 minutes 1 second after \`PLACED_AT\`, 13:25 UTC (18:55 in Pune), and expect exactly 20 minutes to be on time.

\`\`\`terminal
$ ./mvnw test -Dtest=DeliveryPromiseTest | grep 'Tests run:'
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.113 s -- in in.rasoirush.rules.DeliveryPromiseTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0
\`\`\``,
        },
        {
          title: 'Write the state machine as one switch (STEP 4)',
          body: `\`OrderLifecycle.apply(order, event)\` returns the order in its next state; the comment in the starter lists the whole transition table. Write it as one \`switch\` over the private record \`Move(OrderState from, OrderEvent event)\`, so that each row of the table is one \`case\` with record patterns:

\`\`\`java title="OrderLifecycle.java (first and last cases)"
OrderState next = switch (new Move(order.state(), event)) {
    case Move(Placed _, PaymentCaptured(var upiRef)) when paidInTime(order, now) -> new Confirmed(upiRef);
    case Move(Placed _, PaymentCaptured(var upiRef)) ->
            new Cancelled("payment arrived after " + PAYMENT_WINDOW.toMinutes() + " minutes; refund " + upiRef);
    // one case for each remaining row of the table
    case Move m -> throw new IllegalTransitionException(order, m.event());
};
return order.withState(next);
\`\`\`

Three rules from [lesson 1.2](#/learn/m01/l1-2) decide whether it compiles. A guarded case comes before the unguarded case for the same patterns. \`_\` matches a component you do not use. And the last case, \`case Move m\`, is a total pattern that states "every other pair is illegal" on purpose. The compile-time check for missing states lives in \`OrderState.isFinal()\`, a switch with no \`default\`: add a seventh state and it stops compiling. For \`Delivered\`, \`took\` is \`Duration.between(order.placedAt(), now)\` and \`onTime\` is \`!promise.isLate(order.placedAt())\`.

\`\`\`terminal
$ ./mvnw test -Dtest=OrderLifecycleTest | grep 'Tests run:'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.130 s -- in in.rasoirush.rules.OrderLifecycleTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
\`\`\``,
        },
        {
          title: 'Price the bill (STEP 5)',
          body: `\`Pricing.discount\` is an exhaustive switch over the sealed \`Coupon\`, but a \`FlatOff\` coupon gives its discount whatever the basket. For STEP 5a, add a guarded case above the unguarded one that returns \`Money.ZERO\` when \`subtotal.isLessThan(minimum)\`.

For STEP 5b, write \`price\`: the goods are the subtotal minus the discount, GST is \`goods.times(rules.gstRate())\`, the delivery fee is \`rules.deliveryFee()\` unless the goods reach \`rules.freeAbove()\`, and the total adds the three. \`PricingRules\` reads the rate, the fee and the threshold from \`src/main/resources/rasoi-pricing.properties\`; the 5% GST rate there is an illustrative value for the course, not current tax law. Check the tests' numbers by hand first:

| Basket | Subtotal | Coupon | GST | Delivery | Total |
|---|---|---|---|---|---|
| Ananya: 2 × milk, 1 × paneer | ₹155.00 | none | ₹7.75 | ₹25.00 | ₹187.75 |
| Rohan: 1 × atta 5 kg, 2 × milk | ₹305.00 | RASOI50: ₹50.00 off from ₹299.00 | ₹12.75 | ₹0.00 | ₹267.75 |
| Rohan with WELCOME20 | ₹305.00 | 20%, capped at ₹40.00 | ₹13.25 | ₹0.00 | ₹278.25 |

\`\`\`terminal
$ ./mvnw test -Dtest=PricingTest | grep 'Tests run:'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.163 s -- in in.rasoirush.rules.PricingTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
\`\`\``,
        },
        {
          title: 'Ask three dark stores at once (STEP 6)',
          body: `The starter's \`StockFanOut.best\` asks PNQ-BANER, PNQ-KOTHRUD and BLR-HSR one after another on the caller's thread, so the slowest store holds up every answer:

\`\`\`terminal
$ ./mvnw test -Dtest=StockFanOutTest | grep 'Tests run:'
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0, Time elapsed: 6.144 s <<< FAILURE! -- in in.rasoirush.rules.StockFanOutTest
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0
\`\`\`

Rewrite it with the tools from [lesson 1.7](#/learn/m01/l1-7):

1. Turn each store into a \`Callable<StockAnswer>\`: \`() -> store.stockOf(sku)\`.
2. Open \`Executors.newVirtualThreadPerTaskExecutor()\` in try-with-resources: one virtual thread per call, and no pool to size.
3. Call \`invokeAll(calls, timeout.toNanos(), TimeUnit.NANOSECONDS)\`. It returns when every call has finished or the timeout has passed, and it cancels the calls that are still running.
4. Keep the futures whose \`state()\` is \`Future.State.SUCCESS\` and read them with \`resultNow()\`. An offline store ends as \`FAILED\`, a slow one as \`CANCELLED\`.
5. Keep the existing filter and \`max\`: the most units that cover the quantity.

\`close()\` at the end of the try block waits for the cancelled calls to end. \`Thread.sleep\` in \`SimulatedStore\` ends at once when it is interrupted, as blocking network I/O on a virtual thread does; a store client that ignored interruption would hold the fan-out open.

\`\`\`terminal
$ ./mvnw test -Dtest=StockFanOutTest | grep 'Tests run:'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.922 s -- in in.rasoirush.rules.StockFanOutTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
\`\`\`

The four tests went from 6.1 s to 0.9 s, and the slow BLR-HSR, which has the most units, no longer decides the answer.`,
        },
        {
          title: 'Test your guards (STEP 7)',
          body: `The starter has 23 tests and the lab is done at 25 or more, so write at least two in \`OrderLifecycleTest\`, one for each guard. The helper \`after(minutes, order, event)\` moves the \`ManualClock\` and applies the event; \`withState(...)\` starts an order in any state. Here is the first:

\`\`\`java title="OrderLifecycleTest.java"
@Test
void aPaymentAfterTheWindowCancelsTheOrderAndRefunds() {
    Order order = after(11, ananyasOrder(clock), new PaymentCaptured("PAYSETU-UPI-9K4D"));
    assertThat(order.state()).isInstanceOf(Cancelled.class);
    assertThat(((Cancelled) order.state()).reason()).contains("refund PAYSETU-UPI-9K4D");
}
\`\`\`

Write the second yourself: a packed order cannot be cancelled by the customer (\`IllegalTransitionException\`), but it can be cancelled by the store. The solution adds a third test, a rider who tries to collect an order that is not packed yet.

\`\`\`terminal
$ ./mvnw test | grep -E 'Tests run:|BUILD'
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.079 s -- in in.rasoirush.rules.DeliveryPromiseTest
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.038 s -- in in.rasoirush.rules.MoneyTest
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.031 s -- in in.rasoirush.rules.OrderLifecycleTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.008 s -- in in.rasoirush.rules.OrderTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.010 s -- in in.rasoirush.rules.PricingTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.830 s -- in in.rasoirush.rules.StockFanOutTest
[INFO] Tests run: 26, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\``,
        },
        {
          title: 'Run the demo, then the verify script',
          body: `\`Demo\` runs the library end to end with the course data: Ananya's bill and her order's states on a clock you move by hand, Rohan's coupon, Meera's UPI callback that arrives 14 minutes late, and the stock check.

\`\`\`terminal
$ ./mvnw -q compile && java -cp target/classes in.rasoirush.rules.Demo
== Ananya's order RR-PNQ-2027-000123 from PNQ-BANER, placed 18:55 IST
   2 x Toned milk 500 ml      ₹60.00
   1 x Paneer 200 g           ₹95.00
   subtotal ₹155.00 | GST ₹7.75 | delivery ₹25.00 | total ₹187.75
== Its states, on a clock moved by hand
   18:58  Confirmed[upiRef=PAYSETU-UPI-7Q2M]
   19:04  Packed[store=PNQ-BANER]
   19:06  OutForDelivery[rider=Imran]
   19:13  Delivered[took=PT18M, onTime=true]
== Rohan's order RR-BLR-2027-000456 with coupon RASOI50
   subtotal ₹305.00 | discount ₹50.00 | GST ₹12.75 | delivery ₹0.00 | total ₹267.75
== A UPI callback 14 minutes late
   RR-HYD-2027-000789 -> Cancelled[reason=payment arrived after 10 minutes; refund PAYSETU-UPI-9K4D]
== Stock check: 2 x RR-SKU-0042 from 3 dark stores, timeout 400 ms
   best answer: PNQ-BANER with 14 units after 408 ms (BLR-HSR needs 900 ms)
\`\`\`

The stock check took about 400 ms: BLR-HSR needs 900 ms, so the fan-out waited until its timeout for a better answer, then cancelled that call and chose from the two answers it had. Now go back to the lab folder and run \`./verify.sh\`, as described under Verify.`,
        },
      ],
      expected: `Your demo prints the same lines as this run, except the time in the last line, which depends on your machine:

\`\`\`text
== Ananya's order RR-PNQ-2027-000123 from PNQ-BANER, placed 18:55 IST
   2 x Toned milk 500 ml      ₹60.00
   1 x Paneer 200 g           ₹95.00
   subtotal ₹155.00 | GST ₹7.75 | delivery ₹25.00 | total ₹187.75
== Its states, on a clock moved by hand
   18:58  Confirmed[upiRef=PAYSETU-UPI-7Q2M]
   19:04  Packed[store=PNQ-BANER]
   19:06  OutForDelivery[rider=Imran]
   19:13  Delivered[took=PT18M, onTime=true]
== Rohan's order RR-BLR-2027-000456 with coupon RASOI50
   subtotal ₹305.00 | discount ₹50.00 | GST ₹12.75 | delivery ₹0.00 | total ₹267.75
== A UPI callback 14 minutes late
   RR-HYD-2027-000789 -> Cancelled[reason=payment arrived after 10 minutes; refund PAYSETU-UPI-9K4D]
== Stock check: 2 x RR-SKU-0042 from 3 dark stores, timeout 400 ms
   best answer: PNQ-BANER with 14 units after 408 ms (BLR-HSR needs 900 ms)
\`\`\`

\`./mvnw test\` ends with \`Tests run: 26, Failures: 0, Errors: 0, Skipped: 0\` and \`BUILD SUCCESS\` when you wrote three tests in step 7 (25 with two). The six test classes report 3, 5, 7, 3, 4 and 4 tests, and \`StockFanOutTest\` takes under a second.`,
      verify: `From the lab folder, run the script against your work in \`starter/\`. It cleans and builds the project, counts the tests in \`target/surefire-reports\`, lists the runtime classpath with the dependency plugin, and runs the demo. A run takes about 10 seconds once Maven and the libraries are downloaded.

\`\`\`terminal
$ cd ..
$ ./verify.sh
[PASS] Java 25 (25.0.5.1)
[PASS] ./mvnw verify: BUILD SUCCESS in 4 s
[PASS] 26 tests passed, 0 failed (25 or more needed)
[PASS] all 6 test classes ran: DeliveryPromiseTest MoneyTest OrderLifecycleTest OrderTest PricingTest StockFanOutTest
[PASS] plain Java: the runtime classpath holds 0 libraries
[PASS] demo: bill 187.75, delivered in 18 min on time, late UPI payment refunded, best stock answer PNQ-BANER after 406 ms (timeout 400 ms)
PASS
\`\`\`

This is a real run of \`./verify.sh solution\`, which checks the reference solution the same way. In PowerShell 7, \`pwsh ./verify.ps1\` prints the same lines. Each \`[FAIL]\` line names what is missing, and the full Maven log is in \`starter/target/verify-build.log\`.`,
      failures: [
        {
          symptom: 'MoneyTest still fails: the amount prints as ₹30, not ₹30.00',
          fix: `\`BigDecimal\` is immutable, so \`rupees.setScale(2, RoundingMode.HALF_EVEN);\` on its own computes a new value and throws it away. Assign it: \`rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);\`. In a compact constructor you reassign the parameter; the compiler rejects an assignment to \`this.rupees\`, because the field is assigned after the constructor body.`,
        },
        {
          symptom: 'javac reports "this case label is dominated by a preceding case label"',
          fix: `An unguarded case for the same patterns, or \`case Move m\`, appears above the case the compiler points at, so the later case could never match. Put each guarded case directly above its unguarded twin, and keep \`case Move m\` last. The order of the other rows does not matter.`,
        },
        {
          symptom: 'StockFanOutTest still takes about 2 seconds, or the answer comes from BLR-HSR',
          fix: `The fan-out waited for the slowest store. Pass the timeout to \`invokeAll(calls, timeout.toNanos(), TimeUnit.NANOSECONDS)\`; the plain \`invokeAll(calls)\` and a loop of \`future.get()\` calls both wait as long as each store takes. Read only futures whose \`state()\` is \`SUCCESS\`: \`get()\` on a cancelled future throws \`CancellationException\`.`,
        },
        {
          symptom: `verify prints "[FAIL] 23 tests passed, 0 failed (25 or more passing and none failing needed)"`,
          fix: `Every gap is filled, but the lab needs your own tests too. Write at least two in \`OrderLifecycleTest\` (step 7), one for the payment window and one for the store-only cancellation of a packed order, and run \`./verify.sh\` again.`,
        },
        {
          symptom: './mvnw stops with "Fatal error compiling: error: release version 25 not supported"',
          fix: `Maven runs on an older JDK: \`JAVA_HOME\` or the \`java\` on your \`PATH\` points at JDK 21 or earlier. Check with \`java -version\` and \`echo $JAVA_HOME\`; with SDKMAN! run \`sdk use java\` with your JDK 25 identifier from \`sdk list java\` (lesson 1.1), then try again. \`verify.sh\` reports the same problem in its first line.`,
        },
      ],
      cleanup: `This lab started no containers, so there is nothing to stop, and \`docker compose down -v\` in the lab folder has nothing to remove. Delete the build output with \`./mvnw -q clean\` in \`starter/\` (and in \`solution/\` if you ran it); \`target/\` holds about 350 KB of classes and reports. Keep \`~/.m2\`: the wrapper's Maven 3.10.3 (11 MB unpacked) and the downloaded libraries serve every later lab.`,
      reflection: `Your fan-out waits up to 400 ms for the best answer, so one slow store adds that wait to every stock check. When would you return the first answer that covers the quantity instead, and what would that cost the customer and the store that holds the most units?`,
      done: `\`./verify.sh\` ends with \`PASS\`: \`./mvnw verify\` succeeds, 25 or more tests pass and none fail (counted from the Surefire reports; the starter has 23, so you write at least two), the runtime classpath holds no library, and the demo prints Ananya's ₹187.75 bill, an on-time delivery, a refunded late UPI payment and PNQ-BANER as the best stock answer.`,
    },
    {
      id: 'lab-m01-two-builds',
      title: 'One build, two tools',
      after: 'l1-9',
      minutes: 60,
      dir: 'labs/m01-two-builds',
      goal: `Rasoi Rush builds its services with Maven, and some teams prefer Gradle. In this lab you build the same two-module project with both, from one folder: \`order-rules\` (the pricing part of your first lab's library, plain Java) and \`order-cli\`, which prints a bill as JSON with Jackson 3. The Java code and the tests are complete; you write the builds.

- **Maven 3.10.3:** a parent POM that imports the Jackson and JUnit BOMs, five enforcer rules (Java 25, Maven 3.9 or later, dependency convergence, upper bounds, banned dependencies) and a CycloneDX SBOM per module.
- **Gradle 9.9.4:** the Kotlin DSL, a multi-project \`settings.gradle.kts\`, the version catalogue \`gradle/libs.versions.toml\`, the configuration cache and the build cache, and the CycloneDX Gradle plugin 3.6.1 (the current release on the Gradle Plugin Portal), limited to the runtime classpath.

At the end both tools run the same 8 tests and both SBOMs list the same three Jackson jars, which is the evidence a release review asks for.`,
      setup: `You need JDK 25 and a terminal. On Windows 11, work inside WSL 2 ([lesson 1.1](#/learn/m01/l1-1)); on macOS and Linux, any terminal works. No containers are needed. The two wrappers download their tools the first time they run: Maven 3.10.3 is a 9.4 MB archive, Gradle 9.9.4 a 135 MB archive (148 MB unpacked under \`~/.gradle/wrapper\`).

Clone the course repository and open \`labs/m01-two-builds/starter\`, or download \`m01-two-builds.zip\` from this page and unzip it into \`~/rasoi-rush\`. Check both wrappers:

\`\`\`terminal
$ cd ~/rasoi-rush/m01-two-builds/starter
$ ./mvnw -v | head -n 1
Apache Maven 3.10.3 (4234abdc589185140e07bdddc1df8641e20288df)
$ ./gradlew -v | grep -E '^(Gradle|Launcher JVM)'
Gradle 9.9.4
Launcher JVM:  25.0.5.1 (Amazon.com Inc. 25.0.5.1+2-LTS)
\`\`\`

Gradle runs on the JDK it finds, and the build compiles with a JDK 25 *toolchain*, which Gradle finds in \`JAVA_HOME\` or the usual install folders. The \`// STEP n\` and \`<!-- STEP n -->\` comments in the build files match the steps below:

| Step | Tool | File |
|---|---|---|
| 2, 3, 4 | Maven | \`pom.xml\` (the parent) |
| 5 | Gradle | \`gradle/libs.versions.toml\` |
| 6 | Gradle | \`settings.gradle.kts\` and \`build.gradle.kts\` |
| 7 | Gradle | \`order-rules/build.gradle.kts\` and \`order-cli/build.gradle.kts\` |
| 8 | Gradle | \`gradle.properties\` |

The module POMs are complete and declare no versions: those must come from the parent.

> [!NOTE]
> In PowerShell on Windows outside WSL, use \`.\\mvnw.cmd\`, \`.\\gradlew.bat\` and \`pwsh .\\verify.ps1\`. Every other command is the same.`,
      steps: [
        {
          title: 'Watch both builds fail',
          body: `Run each tool once before you change anything:

\`\`\`terminal
$ ./mvnw -B verify | grep 'is missing' | head -n 3
[ERROR] 'dependencies.dependency.version' for org.junit.jupiter:junit-jupiter:jar is missing. @ line 16, column 17
[ERROR] 'dependencies.dependency.version' for org.assertj:assertj-core:jar is missing. @ line 21, column 17
[ERROR] 'dependencies.dependency.version' for tools.jackson.core:jackson-databind:jar is missing. @ line 20, column 17
$ ./gradlew -q projects | grep -E -- '--- Project|No sub-projects'
No sub-projects
\`\`\`

Maven cannot even build its project model: the modules ask for libraries without versions, and the parent supplies none. Gradle sees only the root project, because \`settings.gradle.kts\` includes nothing yet. Keep both outputs in mind; each step below removes one cause.`,
        },
        {
          title: 'Maven: import the BOMs (STEP 2)',
          body: `A *BOM* is a POM whose \`<dependencyManagement>\` you import to get versions only ([lesson 1.8](#/learn/m01/l1-8)). In the parent's \`<dependencyManagement>\`, below the \`order-rules\` entry, import the Jackson BOM and the JUnit BOM, and manage AssertJ, using the version properties at the top of the POM:

\`\`\`xml title="pom.xml (one of the two imports)"
<dependency>
  <groupId>tools.jackson</groupId>
  <artifactId>jackson-bom</artifactId>
  <version>\${jackson.version}</version>
  <type>pom</type>
  <scope>import</scope>
</dependency>
\`\`\`

The JUnit import has the same shape with \`org.junit:junit-bom\` and \`\${junit.version}\`. For AssertJ, a single artefact, a plain managed dependency is enough: \`org.assertj:assertj-core\` with \`\${assertj.version}\` and no scope. (AssertJ publishes a BOM too, but it would manage one jar.)

\`\`\`terminal
$ ./mvnw verify | grep -E 'Tests run: [0-9]+, F.*[0-9]$|BUILD'
[INFO] Tests run: 6, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
$ ./mvnw dependency:tree -pl order-cli -am | grep ':compile'
[INFO] +- in.rasoirush:order-rules:jar:0.1.0-SNAPSHOT:compile
[INFO] +- tools.jackson.core:jackson-databind:jar:3.1.9:compile
[INFO] |  +- com.fasterxml.jackson.core:jackson-annotations:jar:2.21:compile
[INFO] |  \\- tools.jackson.core:jackson-core:jar:3.1.9:compile
\`\`\`

The tree shows 3.1.9 for \`jackson-databind\` and \`jackson-core\` and 2.21 for \`jackson-annotations\`, which keeps its Jackson 2 group ID: all three versions come from the imported BOM.`,
        },
        {
          title: 'Maven: the enforcer rules (STEP 3)',
          body: `Add \`maven-enforcer-plugin\` 3.6.3 to the parent's \`<build><plugins>\` with one execution of the \`enforce\` goal, which binds to \`validate\`, the first phase. Configure five rules:

\`\`\`xml title="pom.xml (the rules)"
<rules>
  <requireJavaVersion><version>[25,)</version></requireJavaVersion>
  <requireMavenVersion><version>[3.9,)</version></requireMavenVersion>
  <dependencyConvergence/>
  <requireUpperBoundDeps/>
  <bannedDependencies>
    <excludes>
      <exclude>commons-logging:commons-logging</exclude>
      <exclude>log4j:log4j</exclude>
      <exclude>junit:junit</exclude>
    </excludes>
  </bannedDependencies>
</rules>
\`\`\`

\`dependencyConvergence\` fails when two paths ask for different versions of one artefact; \`requireUpperBoundDeps\` fails when nearest-wins picks a version lower than some path asked for. The parent inherits its plugins into both modules, so the rules run three times:

\`\`\`terminal
$ ./mvnw validate | grep 'Rule'
[INFO] Rule 0: org.apache.maven.enforcer.rules.version.RequireJavaVersion passed
[INFO] Rule 1: org.apache.maven.enforcer.rules.version.RequireMavenVersion passed
[INFO] Rule 2: org.apache.maven.enforcer.rules.dependency.DependencyConvergence passed
[INFO] Rule 3: org.apache.maven.enforcer.rules.dependency.RequireUpperBoundDeps passed
[INFO] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies passed
[INFO] Rule 2: org.apache.maven.enforcer.rules.dependency.DependencyConvergence passed
[INFO] Rule 3: org.apache.maven.enforcer.rules.dependency.RequireUpperBoundDeps passed
[INFO] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies passed
[INFO] Rule 2: org.apache.maven.enforcer.rules.dependency.DependencyConvergence passed
[INFO] Rule 3: org.apache.maven.enforcer.rules.dependency.RequireUpperBoundDeps passed
[INFO] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies passed
\`\`\`

The Java and Maven version rules print only once: the enforcer caches the result of rules that cannot change during one build. Now break a rule on purpose: add \`org.apache.commons:commons-configuration2\` 2.12.0 to \`order-cli/pom.xml\` and validate again.

\`\`\`terminal
$ ./mvnw validate | grep -E '^\\[ERROR\\] (Rule|in\\.|  )' | head -n 4
[ERROR] Rule 4: org.apache.maven.enforcer.rules.dependency.BannedDependencies failed with message:
[ERROR] in.rasoirush:order-cli:jar:0.1.0-SNAPSHOT
[ERROR]    org.apache.commons:commons-configuration2:jar:2.12.0
[ERROR]       commons-logging:commons-logging:jar:1.3.5 <--- banned via the exclude/include list
\`\`\`

You never asked for \`commons-logging\`; it arrived through commons-configuration2, and the rule stopped the build before anything compiled. Remove the dependency again.`,
        },
        {
          title: 'Maven: the SBOM (STEP 4)',
          body: `Add \`org.cyclonedx:cyclonedx-maven-plugin\` 2.9.3 with one execution of \`makeAggregateBom\` bound to \`package\`, and \`<outputFormat>json</outputFormat>\` in its configuration ([lesson 1.9](#/learn/m01/l1-9)). The plugin leaves test scope out by default.

\`\`\`terminal
$ ./mvnw verify | grep -E 'CycloneDX: Writing|BUILD' | sed "s#$PWD/##"
[INFO] CycloneDX: Writing and validating BOM (JSON): target/bom.json
[INFO] CycloneDX: Writing and validating BOM (JSON): order-rules/target/bom.json
[INFO] CycloneDX: Writing and validating BOM (JSON): order-cli/target/bom.json
[INFO] BUILD SUCCESS
$ grep -o '"purl" : "[^"]*"' order-cli/target/bom.json
"purl" : "pkg:maven/in.rasoirush/order-cli@0.1.0-SNAPSHOT?type=jar"
"purl" : "pkg:maven/in.rasoirush/order-rules@0.1.0-SNAPSHOT?type=jar"
"purl" : "pkg:maven/tools.jackson.core/jackson-databind@3.1.9?type=jar"
"purl" : "pkg:maven/com.fasterxml.jackson.core/jackson-annotations@2.21?type=jar"
"purl" : "pkg:maven/tools.jackson.core/jackson-core@3.1.9?type=jar"
\`\`\`

\`order-cli/target/bom.json\` is the SBOM of the artefact you would ship: \`order-cli\` itself as the subject, then \`order-rules\` and the three Jackson jars. No JUnit, AssertJ or Byte Buddy appears. \`target/bom.json\` is the aggregate of the whole build.`,
        },
        {
          title: 'Gradle: the version catalogue (STEP 5)',
          body: `\`gradle/libs.versions.toml\` already has \`[versions]\` (the same versions as the POM's properties) and the CycloneDX plugin under \`[plugins]\`. Add six aliases under \`[libraries]\`. A dash in an alias becomes a dot in the accessor, so \`jackson-databind\` is \`libs.jackson.databind\`:

\`\`\`toml title="gradle/libs.versions.toml (two of the six)"
jackson-bom = { module = "tools.jackson:jackson-bom", version.ref = "jackson" }
jackson-databind = { module = "tools.jackson.core:jackson-databind" }
\`\`\`

\`jackson-databind\` has no version: the BOM, used as a platform in step 7, supplies it. Add \`junit-bom\` (with \`version.ref = "junit"\`), \`junit-jupiter\`, \`junit-platform-launcher\` (both without versions) and \`assertj-core\` (with \`version.ref = "assertj"\`). The catalogue requests versions; it does not enforce them ([lesson 1.9](#/learn/m01/l1-9)).`,
        },
        {
          title: 'Gradle: settings and the root script (STEP 6)',
          body: `In \`settings.gradle.kts\`, add \`include("order-rules", "order-cli")\`. The repositories are already declared once there, with \`RepositoriesMode.FAIL_ON_PROJECT_REPOS\`, so a project script that adds its own fails the build.

In \`build.gradle.kts\`, apply the plugin from the catalogue and configure both projects:

\`\`\`kotlin title="build.gradle.kts"
import org.cyclonedx.gradle.CyclonedxDirectTask

plugins {
    alias(libs.plugins.cyclonedx)
}

allprojects {
    group = "in.rasoirush"
    version = "0.1.0-SNAPSHOT"
}

subprojects {
    plugins.withType<JavaPlugin> {
        extensions.configure<JavaPluginExtension> {
            toolchain { languageVersion = JavaLanguageVersion.of(25) }
        }
        tasks.withType<Test>().configureEach { useJUnitPlatform() }
    }
    // two more lines of configuration for every project: see below
}
\`\`\`

\`plugins.withType<JavaPlugin>\` waits until a project applies a Java plugin, which each project script does in step 7. Complete the \`subprojects\` block with two settings. First, \`configurations.configureEach { resolutionStrategy.failOnVersionConflict() }\`, Gradle's counterpart of \`dependencyConvergence\`. Second, \`includeConfigs = listOf("runtimeClasspath")\` on every task of type \`CyclonedxDirectTask\`, configured lazily with \`tasks.withType<CyclonedxDirectTask>().configureEach { ... }\`: the plugin's default also scans the test classpaths, and the SBOM must list only what ships.

\`\`\`terminal
$ ./gradlew -q projects | grep -E -- '--- Project|No sub-projects'
+--- Project ':order-cli'
\\--- Project ':order-rules'
\`\`\``,
        },
        {
          title: 'Gradle: the two project scripts (STEP 7)',
          body: `Each project applies its own plugin, so its script gets type-safe accessors such as \`testImplementation(...)\`. \`order-rules\` applies \`java-library\` and needs only test libraries:

\`\`\`kotlin title="order-rules/build.gradle.kts"
dependencies {
    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testImplementation(libs.assertj.core)
    testRuntimeOnly(libs.junit.platform.launcher)
}
\`\`\`

In \`order-cli\`, which applies \`application\`, add \`implementation(project(":order-rules"))\`, \`implementation(platform(libs.jackson.bom))\` and \`implementation(libs.jackson.databind)\`, then the same four test lines. \`platform(...)\` turns the Jackson BOM into version constraints, the Gradle side of step 2.

\`\`\`terminal
$ ./gradlew build | tail -n 4

BUILD SUCCESSFUL in 4s
12 actionable tasks: 12 executed
Consider enabling configuration cache to speed up this build: https://docs.gradle.org/9.9.4/userguide/configuration_cache_enabling.html
\`\`\`

Gradle suggests the configuration cache itself; that is the next step.`,
        },
        {
          title: 'Gradle: the configuration cache, twice (STEP 8)',
          body: `Put two switches in \`gradle.properties\`: \`org.gradle.configuration-cache=true\`, which stores the task graph so the next build skips configuration, and \`org.gradle.caching=true\`, which reuses task outputs even after \`clean\`. Build twice:

\`\`\`terminal
$ ./gradlew build | tail -n 3
BUILD SUCCESSFUL in 1s
12 actionable tasks: 12 up-to-date
Configuration cache entry stored.
$ ./gradlew build | tail -n 3
BUILD SUCCESSFUL in 577ms
12 actionable tasks: 12 up-to-date
Configuration cache entry reused.
\`\`\`

The first build stored a cache entry and the second reused it, so no build script ran. Run the command-line tool, inspect the runtime classpath, and write the aggregate SBOM:

\`\`\`terminal
$ ./gradlew -q :order-cli:run --args='RR-SKU-0042=2 RR-SKU-0107=1'
{"lines":[{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","quantity":2,"amount":"60.00"},{"sku":"RR-SKU-0107","name":"Paneer 200 g","quantity":1,"amount":"95.00"}],"subtotal":"155.00","gst":"7.75","delivery":"25.00","total":"187.75"}
$ ./gradlew -q cyclonedxBom && grep -o '"purl" : "[^"]*"' build/reports/cyclonedx/bom.json
"purl" : "pkg:maven/in.rasoirush/rasoi-rules@0.1.0-SNAPSHOT?project_path=%3A"
"purl" : "pkg:maven/com.fasterxml.jackson.core/jackson-annotations@2.21?type=jar"
"purl" : "pkg:maven/in.rasoirush/order-cli@0.1.0-SNAPSHOT?project_path=%3Aorder-cli"
"purl" : "pkg:maven/in.rasoirush/order-rules@0.1.0-SNAPSHOT?project_path=%3Aorder-rules"
"purl" : "pkg:maven/tools.jackson.core/jackson-core@3.1.9?type=jar"
"purl" : "pkg:maven/tools.jackson.core/jackson-databind@3.1.9?type=jar"
"purl" : "pkg:maven/tools.jackson/jackson-bom@3.1.9?type=pom"
\`\`\`

The same three Jackson jars as Maven's SBOM, plus \`jackson-bom\`, which Gradle records because it took part in resolution as a platform. To see where the versions came from, run \`./gradlew -q :order-cli:dependencies --configuration runtimeClasspath\`: the \`(c)\` lines are the constraints from the BOM.`,
        },
        {
          title: 'Compare the two builds and run the verify script',
          body: `Both tools now build the same modules from the same sources and run the same 8 tests. They differ where lessons 1.8 and 1.9 said they would: Maven mediates versions by nearest wins and its enforcer turns conflicts into failures, while Gradle picks the highest version and \`failOnVersionConflict()\` does the enforcing. The two SBOMs agree on what ships. Go back to the lab folder and run \`./verify.sh\`: it copies \`starter/\` to a temporary folder without \`target/\`, \`build/\` or \`.gradle/\`, as after a clean clone, and runs both builds there.`,
        },
      ],
      expected: `After step 8 your outputs match the runs above: \`BUILD SUCCESS\` from Maven with \`Tests run: 6\` in \`order-rules\` and \`Tests run: 2\` in \`order-cli\`, \`Configuration cache entry stored.\` then \`Configuration cache entry reused.\` from Gradle, and the JSON bill for Ananya's basket:

\`\`\`text
{"lines":[{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","quantity":2,"amount":"60.00"},{"sku":"RR-SKU-0107","name":"Paneer 200 g","quantity":1,"amount":"95.00"}],"subtotal":"155.00","gst":"7.75","delivery":"25.00","total":"187.75"}
\`\`\`

The Maven SBOM \`order-cli/target/bom.json\` and the Gradle SBOM \`build/reports/cyclonedx/bom.json\` both list \`jackson-databind\` 3.1.9, \`jackson-core\` 3.1.9 and \`jackson-annotations\` 2.21, with no test library.`,
      verify: `From the lab folder, run the script against your work in \`starter/\`. It builds a fresh copy with both tools, checks the enforcer lines, the BOM imports, the tests, the configuration cache, the catalogue and both SBOMs. It takes about 25 seconds once both wrappers have downloaded their tools.

\`\`\`terminal
$ cd ..
$ ./verify.sh
[PASS] Java 25 (25.0.5.1)
[PASS] ./mvnw verify in a clean copy: BUILD SUCCESS in 5 s
[PASS] enforcer: 5 rules passed (Java 25, Maven 3.9+, dependency convergence, upper bounds, banned dependencies)
[PASS] pom.xml imports both BOMs (scope import): tools.jackson:jackson-bom, org.junit:junit-bom
[PASS] Maven ran 8 tests in 3 test classes, 0 failed
[PASS] Maven SBOM order-cli/target/bom.json: order-rules plus com.fasterxml.jackson.core:jackson-annotations:2.21 tools.jackson.core:jackson-core:3.1.9 tools.jackson.core:jackson-databind:3.1.9, no test libraries (aggregate in target/bom.json)
[PASS] ./gradlew build cyclonedxBom in a clean copy: BUILD SUCCESSFUL in 6 s (16 actionable tasks: 6 executed, 10 from cache), configuration cache entry stored
[PASS] second Gradle run: configuration cache entry reused, 16 actionable tasks: 16 up-to-date
[PASS] Gradle ran 8 tests in 3 test classes, 0 failed, the same count as Maven
[PASS] version catalogue: every version in gradle/libs.versions.toml, 0 hard-coded in the 4 build scripts
[PASS] Gradle SBOM build/reports/cyclonedx/bom.json: order-cli, order-rules plus com.fasterxml.jackson.core:jackson-annotations:2.21 tools.jackson.core:jackson-core:3.1.9 tools.jackson.core:jackson-databind:3.1.9, no test libraries
[PASS] both SBOMs list the same 3 third-party jars
PASS
\`\`\`

This is a real run of \`./verify.sh solution\`. In the clean copy Gradle took 10 of its 16 tasks from the build cache and ran only 6, because tasks with the same inputs had run before on this machine: the build cache works across clones and \`clean\`. The first \`./gradlew\` run after you edit a build script compiles the Kotlin scripts, so the script runs \`./gradlew help\` once before it measures. In PowerShell 7, \`pwsh ./verify.ps1\` prints the same lines; the logs of the last run are in \`starter/target/verify-maven.log\` and \`starter/target/verify-gradle.log\`.`,
      failures: [
        {
          symptom: 'Maven: "\'dependencies.dependency.version\' for ... is missing" after step 2',
          fix: `The import is in the wrong place or has the wrong shape. BOM imports belong in the parent's \`<dependencyManagement><dependencies>\`, not in \`<dependencies>\`, and need both \`<type>pom</type>\` and \`<scope>import</scope>\`: without the type, Maven looks for a jar called \`jackson-bom\`. AssertJ is managed with a plain entry, \`org.assertj:assertj-core\` with \`\${assertj.version}\`.`,
        },
        {
          symptom: 'Gradle: "Script compilation error ... Unresolved reference \'databind\'"',
          fix: `A build script uses an alias that \`gradle/libs.versions.toml\` does not define, here \`jackson-databind\`. Check the spelling and the section (\`[libraries]\`, not \`[versions]\`), and remember that dashes become dots: \`junit-platform-launcher\` is \`libs.junit.platform.launcher\`. Gradle regenerates the accessors on the next run.`,
        },
        {
          symptom: 'Gradle: the second run prints "Configuration cache entry stored" again instead of "reused"',
          fix: `Gradle prints the reason one line earlier, for example \`configuration cache cannot be reused because system property 'platform.random.idempotence.check.rate' has changed\`. That one appears once after the Kotlin build scripts were compiled in the same build; run the build a third time and the entry is reused. If a file or an environment variable that a script reads changes between runs, every run stores a new entry: read such values lazily, through providers.`,
        },
        {
          symptom: 'Gradle cannot find a Java installation that matches languageVersion 25',
          fix: `The toolchain asks for JDK 25 and Gradle found none: it looks at \`JAVA_HOME\`, the JDK that runs Gradle and the usual install folders, and this build configures no toolchain download. Install JDK 25 (with SDKMAN!, \`sdk install java\` with an identifier from \`sdk list java\`), or name its folder in \`gradle.properties\` with \`org.gradle.java.installations.paths=/path/to/jdk-25\`.`,
        },
        {
          symptom: 'The Gradle SBOM lists junit, assertj-core or byte-buddy',
          fix: `The \`cyclonedxDirectBom\` tasks still scan every resolvable configuration, which is the plugin's default. Set \`includeConfigs = listOf("runtimeClasspath")\` on every \`CyclonedxDirectTask\`, in the \`subprojects\` block of the root script, and run \`./gradlew cyclonedxBom\` again.`,
        },
      ],
      cleanup: `This lab started no containers, so there is nothing to stop. Delete the build output in \`starter/\`: \`./mvnw -q clean\` removes \`target/\` in all three folders, and \`rm -rf build */build .gradle\` removes Gradle's output, about 7 MB, most of it the \`order-cli\` distribution archives. Stop the Gradle daemon with \`./gradlew --stop\`; it would otherwise stay in memory for up to three hours. Keep \`~/.m2\` and \`~/.gradle\`: the wrapper distributions (11 MB and 148 MB unpacked) and the caches speed up every later lab.`,
      reflection: `A colleague proposes moving every Rasoi Rush service to Gradle because the build cache served 10 of the 16 tasks of a clean build. What would you measure first on a real service, and which part of the Maven build in this lab would you want to keep, whichever tool wins?`,
      done: `\`./verify.sh\` ends with \`PASS\`: in a fresh copy with no \`target/\`, \`build/\` or \`.gradle/\` folders, \`./mvnw verify\` and \`./gradlew build cyclonedxBom\` both succeed and run the same 8 tests, all five enforcer rules pass, the second Gradle run reuses the configuration cache, the build scripts hard-code no version, and both SBOMs list \`order-rules\` and the same three Jackson jars with no test library.`,
    },
  ],
  practical: {
    title: 'Repair a broken build and fix a race',
    dir: 'labs/m01-checkpoint',
    minutes: 35,
    brief: `The inventory team's \`rasoi-stock\` build has been red since Friday, and on Saturday evening the Baner dark store's screen showed 200 packets of toned milk (\`RR-SKU-0042\`) reserved from a shelf of 100. You are on call. The project has two modules: \`stock-core\` holds the \`StockCounter\` that every checkout thread shares, and \`stock-report\` prints the shelf report a store manager reads at the start of a shift.

Your task, in 35 minutes:

1. Make \`./mvnw clean verify\` pass from a clean clone. Fix what the team's enforcer rules report; do not weaken or remove the rules.
2. Make sure that every test in the repository really runs.
3. Fix the race in \`StockCounter\` that the stress test exposes. The test starts 200 customers, each on its own virtual thread, who press Pay at the same moment for the last 100 packets. It must pass 20 runs in a row.

The build has four faults and the code has one race. None of them is marked in the files: finding them is part of the task. Work in \`labs/m01-checkpoint/starter\` (or \`m01-checkpoint/starter\` from the zip on this page), with JDK 25 and no containers. When \`./verify.sh\` in the lab folder prints \`PASS\`, you are done. Be ready to explain each fix in one sentence, and to say what changes when \`inventory-service\` runs as three instances.`,
    steps: [
      {
        title: 'Read the first error, fix only that, run again',
        body: `Maven stops at the first module that fails, and the enforcer runs in \`validate\`, the first phase, so a broken rule stops the build before anything compiles. Run \`./mvnw clean verify | grep ERROR | head\` and read the first block: it names the rule, the module and the dependency path. Fix that one cause and run again; here each fix uncovers the next fault, as it often does in a real build.`,
      },
      {
        title: 'When two versions meet',
        body: `\`./mvnw dependency:tree -Dverbose -pl stock-report -am | grep commons-lang3\` shows which version each path asks for and which one nearest-wins kept ([lesson 1.8](#/learn/m01/l1-8)). A version belongs in one place, the parent's \`<dependencyManagement>\`, and the modules then declare the dependency without one. Lesson 1.9 showed why the older of the two versions here must not ship.`,
      },
      {
        title: 'A green build that proves nothing',
        body: `Compare the \`Tests run:\` counts with the test classes under \`src/test/java\`. By default Surefire runs only classes whose names match \`Test*\`, \`*Test\`, \`*Tests\` or \`*TestCase\` ([lesson 1.8](#/learn/m01/l1-8)); anything else compiles and is silently skipped.`,
      },
      {
        title: 'The race',
        body: `\`ConcurrentHashMap\` makes each \`get\` and each \`put\` safe, not the sequence "read the count, check it, write the count minus one" ([lesson 1.6](#/learn/m01/l1-6)). Make the check and the decrement one atomic step. If you use a lock, decide whether the slow ledger write must happen inside it.`,
      },
    ],
    checklist: [
      `\`assertj-core\` is in \`test\` scope in \`stock-core\`, and the enforcer rules in the parent POM are unchanged.`,
      `\`stock-report\` declares its dependency on \`stock-core\`, without a version: the parent manages it.`,
      `commons-lang3 3.18.0 is managed once, in the parent; neither module pins a version, and the stale 3.12.0 with CVE-2025-48924 is gone.`,
      `The stress test runs under Surefire (renamed \`StockCounterStressTest\`, or matched by an include) and passes 20 of 20 runs.`,
      `\`reserve\` makes the check and the decrement one atomic step (a compare-and-set loop, \`compute\`, or a lock), and you can say why \`ConcurrentHashMap\` alone was not enough.`,
      `You can say why the fix holds only inside one JVM, and what you would do with three instances of \`inventory-service\`.`,
      `\`./verify.sh\` prints \`PASS\`.`,
    ],
    model: `#### Fault 1: a test library in compile scope

The first run fails in \`validate\`:

\`\`\`terminal
$ ./mvnw clean verify | grep -E '^\\[ERROR\\] (Rule|Test libraries|in\\.|   )'
[ERROR] Rule 2: org.apache.maven.enforcer.rules.dependency.BannedDependencies failed with message:
[ERROR] Test libraries belong in test scope: they must not ship in the jar
[ERROR] in.rasoirush:stock-core:jar:0.1.0-SNAPSHOT
[ERROR]    org.assertj:assertj-core:jar:3.27.7 <--- banned via the exclude/include list
\`\`\`

\`stock-core/pom.xml\` declares \`assertj-core\` without a scope, so it is in \`compile\` scope: it would ship in the jar and reach every consumer's runtime classpath. The team's rule bans JUnit and AssertJ in compile scope. Add \`<scope>test</scope>\`; weakening the rule would only hide the problem.

#### Fault 2: a missing module dependency

\`\`\`terminal
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|cannot find symbol' | sed "s#$PWD/##" | head -n 3
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[ERROR] stock-report/src/main/java/in/rasoirush/inventory/report/ShelfReport.java:[3,30] cannot find symbol
[ERROR] stock-report/src/main/java/in/rasoirush/inventory/report/ShelfReport.java:[4,30] cannot find symbol
\`\`\`

\`ShelfReport\` imports \`Sku\` and \`StockCounter\` from \`stock-core\`, but \`stock-report/pom.xml\` never declares that module, so the compiler cannot see it. Add \`in.rasoirush:stock-core\` without a version (the parent manages it). Maven now also builds \`stock-core\` before \`stock-report\`, whatever the order of \`<modules>\`.

#### Fault 3: two versions of commons-lang3

\`\`\`terminal
$ ./mvnw clean verify | grep -A 7 'Dependency convergence error'
[ERROR] Dependency convergence error for org.apache.commons:commons-lang3:jar:3.18.0. Paths to dependency are:
[ERROR] +-in.rasoirush:stock-report:jar:0.1.0-SNAPSHOT
[ERROR]   +-in.rasoirush:stock-core:jar:0.1.0-SNAPSHOT:compile
[ERROR]     +-org.apache.commons:commons-lang3:jar:3.18.0:compile
[ERROR] and
[ERROR] +-in.rasoirush:stock-report:jar:0.1.0-SNAPSHOT
[ERROR]   +-org.apache.commons:commons-lang3:jar:3.12.0:compile
[ERROR] -> [Help 1]
\`\`\`

\`stock-core\` asks for commons-lang3 3.18.0, \`stock-report\` still pins 3.12.0, and nearest-wins would have kept the stale pin:

\`\`\`terminal
$ ./mvnw dependency:tree -Dverbose -pl stock-report -am | grep commons-lang3
[INFO] +- org.apache.commons:commons-lang3:jar:3.18.0:compile
[INFO] |  \\- (org.apache.commons:commons-lang3:jar:3.18.0:compile - omitted for conflict with 3.12.0)
[INFO] +- org.apache.commons:commons-lang3:jar:3.12.0:compile
\`\`\`

3.12.0 is the version with CVE-2025-48924 from lesson 1.9. Manage commons-lang3 once in the parent (\`<commons-lang3.version>3.18.0</commons-lang3.version>\` and a \`<dependencyManagement>\` entry) and delete the \`<version>\` from both modules.

#### Fault 4: a stress test that never ran

The build is now green, and that is the trap:

\`\`\`terminal
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|BUILD'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
$ ls stock-core/src/test/java/in/rasoirush/inventory/ stock-core/target/surefire-reports/
stock-core/src/test/java/in/rasoirush/inventory/:
SlowLedger.java
StockCounterStress.java
StockCounterTest.java

stock-core/target/surefire-reports/:
TEST-in.rasoirush.inventory.StockCounterTest.xml
in.rasoirush.inventory.StockCounterTest.txt
\`\`\`

Four unit tests in \`stock-core\` and two in \`stock-report\`; the class \`StockCounterStress\` compiled but never ran, because its name matches none of Surefire's default patterns. Rename the file and the class to \`StockCounterStressTest\`. (An \`<include>\` in the Surefire configuration also works, but the next test with an odd name would be skipped again.)

#### The race

With the stress test running, the build fails at once:

\`\`\`terminal
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|StockCounterStressTest.never|expected|but was'
[ERROR] in.rasoirush.inventory.StockCounterStressTest.neverReservesMoreThanTheShelfHolds()[1] -- Time elapsed: 0.120 s <<< FAILURE!
expected: 100
 but was: 200
	at in.rasoirush.inventory.StockCounterStressTest.neverReservesMoreThanTheShelfHolds(StockCounterStressTest.java:44)
[ERROR]   StockCounterStressTest.neverReservesMoreThanTheShelfHolds:44 [reservations accepted from a shelf of 100] 
expected: 100
 but was: 200
[ERROR] Tests run: 24, Failures: 1, Errors: 0, Skipped: 19
\`\`\`

Every one of the 200 customers was accepted: oversold by 100 packets, the Saturday incident. \`reserve\` reads the count, checks it, writes the ledger entry (a 1 ms database write in the test, which lets other virtual threads run) and then writes the old count minus one. All 200 threads read 100 before any of them wrote. JUnit skipped the other 19 runs because the test sets \`failureThreshold = 1\`. Make the check and the act one atomic step, with a compare-and-set loop on a per-SKU \`AtomicInteger\`:

\`\`\`java title="StockCounter.java"
private final Map<Sku, AtomicInteger> shelves = new ConcurrentHashMap<>();

public boolean reserve(Sku sku, int units) {
    Validate.isTrue(units > 0, "units must be positive: %d", units);
    AtomicInteger shelf = shelves.get(sku);
    if (shelf == null) {
        return false;
    }
    int now;
    do {
        now = shelf.get();
        if (now < units) {
            return false;
        }
    } while (!shelf.compareAndSet(now, now - units));
    ledger.record(new LedgerEntry(sku, -units, "reserve"));
    return true;
}
\`\`\`

\`compareAndSet\` succeeds only if no other thread changed the count since this thread read it; otherwise the loop reads again and re-checks. The slow ledger write happens after the decision, outside any lock. A \`synchronized\` method around the whole body is also correct and simpler; it serialises every reservation, including the 1 ms ledger write, which is fine for one shelf and slow for a busy store. Since JDK 24, \`synchronized\` no longer pins a virtual thread to its carrier ([lesson 1.7](#/learn/m01/l1-7)).

\`\`\`terminal
$ ./mvnw clean verify | grep -E 'Tests run: [0-9]+, F[^,]*, E[^,]*, S[^,]*$|BUILD'
[INFO] Tests run: 24, Failures: 0, Errors: 0, Skipped: 0
[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

Twenty runs in a row, 0 oversold. One limit stays: this fix holds inside one JVM. Three instances of \`inventory-service\` share no memory, so in production the decision moves into PostgreSQL, with \`UPDATE stock SET units = units - 1 WHERE sku = ? AND units >= 1\` and a check that one row changed, or \`SELECT ... FOR UPDATE\` in a short transaction. Module 5 builds exactly that.`,
  },
};
