# Lab: Rasoi Rush order rules

Module 1 lab, after lesson 1.7 · 60 minutes · folder `labs/m01-order-rules`

This README and the lab page in the course app have the same content.

## Goal

Every Rasoi Rush service needs the same business rules: what an amount of rupees is, which order states exist and which moves between them are allowed, how a bill is priced, when the 20-minute promise is broken, and which dark store can serve a basket. In this lab you finish `order-rules`, a plain Java 25 library with no Spring and no runtime dependencies, so that the services you build later can reuse it.

The starter compiles and carries the records, the test data and most of the tests. You fill five gaps, then test your own guards:

1. `Money`, a record of rupees that is valid by construction: scale 2, `HALF_EVEN`, never negative.
2. `DeliveryPromise`, the 20-minute promise, reading "now" from an injected `Clock`.
3. `OrderLifecycle`, the moves between the states of the sealed `OrderState` (Placed, Confirmed, Packed, OutForDelivery, Delivered, and Cancelled with a reason), written as one pattern-matching `switch` with `when` guards.
4. `Pricing`: the subtotal, an illustrative GST rate read from configuration, a ₹25.00 delivery fee waived from ₹199.00, and two kinds of coupon.
5. `StockFanOut`, which asks three dark stores for stock at once, one virtual thread each, and returns the best answer that arrives within 400 ms.

**Done when:** `./verify.sh` ends with `PASS`: `./mvnw verify` succeeds, 25 or more tests pass and none fail (counted from the Surefire reports; the starter has 23, so you write at least two), the runtime classpath holds no library, and the demo prints Ananya's ₹187.75 bill, an on-time delivery, a refunded late UPI payment and PNQ-BANER as the best stock answer.

## Setup

You need JDK 25 and a terminal, nothing else. On Windows 11, work inside WSL 2 with the code in the Linux file system, as set up in lesson 1.1; on macOS and Linux, any terminal works. The Maven wrapper in the project downloads Maven 3.10.3 (a 9.4 MB archive) the first time it runs. This lab starts no containers, so Docker can stay stopped.

Clone the course repository and open `labs/m01-order-rules/starter`, or download `m01-order-rules.zip` from the lab page in the course app, unzip it into `~/rasoi-rush` and open `m01-order-rules/starter`. Then check the JDK and the wrapper:

```console
$ cd ~/rasoi-rush/m01-order-rules/starter
$ java -version 2>&1 | head -n 1
openjdk version "25.0.5.1" 2026-11-17 LTS
$ ./mvnw -v | head -n 1
Apache Maven 3.10.3 (4234abdc589185140e07bdddc1df8641e20288df)
```

Any JDK 25 build works; the vendor and patch in your first line may differ. Each gap is marked with a `// STEP n` comment whose number matches a step below.

| Step | File | What you write |
|---|---|---|
| 2 | `Money.java` | the compact constructor |
| 3 | `DeliveryPromise.java` | "now" from the injected clock |
| 4 | `OrderLifecycle.java` | the transition switch |
| 5 | `Pricing.java` | the coupon guard and `price()` |
| 6 | `StockFanOut.java` | the fan-out on virtual threads |
| 7 | `OrderLifecycleTest.java` | two or more tests of your own |

> [!NOTE]
> In PowerShell on Windows outside WSL, run `.\mvnw.cmd` instead of `./mvnw` and `pwsh .\verify.ps1` instead of `./verify.sh`. Every other command is the same.

## Steps

### Step 1. Run the starter and read the failures

The starter compiles, and 6 of its 23 tests already pass: those for `Sku`, `OrderLine` and `Order`, plus the few that need no gap filled. Run them all once to see where you start:

```console
$ ./mvnw test | grep 'Tests run:'
[ERROR] Tests run: 3, Failures: 2, Errors: 0, Skipped: 0, Time elapsed: 0.108 s <<< FAILURE! -- in in.rasoirush.rules.DeliveryPromiseTest
[ERROR] Tests run: 5, Failures: 4, Errors: 0, Skipped: 0, Time elapsed: 0.055 s <<< FAILURE! -- in in.rasoirush.rules.MoneyTest
[ERROR] Tests run: 4, Failures: 1, Errors: 3, Skipped: 0, Time elapsed: 0.017 s <<< FAILURE! -- in in.rasoirush.rules.OrderLifecycleTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.017 s -- in in.rasoirush.rules.OrderTest
[ERROR] Tests run: 4, Failures: 0, Errors: 4, Skipped: 0, Time elapsed: 0.014 s <<< FAILURE! -- in in.rasoirush.rules.PricingTest
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0, Time elapsed: 6.042 s <<< FAILURE! -- in in.rasoirush.rules.StockFanOutTest
[ERROR] Tests run: 23, Failures: 10, Errors: 7, Skipped: 0
```

A *failure* is an assertion that did not hold; an *error* is an unexpected exception, here mostly `UnsupportedOperationException` from a gap whose message names the step that fills it. Notice `StockFanOutTest`: 6 seconds, because the starter asks the dark stores one after another. Read `TestData.java` before you start; it holds the course data the tests share, such as Ananya's order `RR-PNQ-2027-000123` (2 × toned milk 500 ml at ₹30.00 and 1 × paneer 200 g at ₹95.00).

### Step 2. Make Money valid by construction (STEP 2)

Open `Money.java`. A record's *compact constructor* runs before the fields are assigned and may reassign its parameters (lesson 1.2). Make it do two things, in this order:

1. Throw `IllegalArgumentException` when `rupees.signum() < 0`, with the amount in the message.
2. Reassign the parameter: `rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);`

Because every `Money` now has scale 2, the generated `equals` and `hashCode` agree with `compareTo`: `Money.of("30.0")` equals `Money.of("30.00")`, which two plain `BigDecimal` values do not (lesson 1.5). `minus` needs no change, because a negative result now fails in the constructor.

```console
$ ./mvnw test -Dtest=MoneyTest | grep 'Tests run:'
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.109 s -- in in.rasoirush.rules.MoneyTest
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0
```

### Step 3. Read the time from the injected Clock (STEP 3)

`DeliveryPromise` already receives a `Clock`, but `isLate` and `remaining` call `Instant.now()`, so their answers depend on the moment you run the tests: the bug from the fix-the-bug task in lesson 1.5. Replace both calls with `clock.instant()`. The tests pass `Clock.fixed(...)` at exactly 20 minutes and at 20 minutes 1 second after `PLACED_AT`, 13:25 UTC (18:55 in Pune), and expect exactly 20 minutes to be on time.

```console
$ ./mvnw test -Dtest=DeliveryPromiseTest | grep 'Tests run:'
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.113 s -- in in.rasoirush.rules.DeliveryPromiseTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0
```

### Step 4. Write the state machine as one switch (STEP 4)

`OrderLifecycle.apply(order, event)` returns the order in its next state; the comment in the starter lists the whole transition table. Write it as one `switch` over the private record `Move(OrderState from, OrderEvent event)`, so that each row of the table is one `case` with record patterns:

```java title="OrderLifecycle.java (first and last cases)"
OrderState next = switch (new Move(order.state(), event)) {
    case Move(Placed _, PaymentCaptured(var upiRef)) when paidInTime(order, now) -> new Confirmed(upiRef);
    case Move(Placed _, PaymentCaptured(var upiRef)) ->
            new Cancelled("payment arrived after " + PAYMENT_WINDOW.toMinutes() + " minutes; refund " + upiRef);
    // one case for each remaining row of the table
    case Move m -> throw new IllegalTransitionException(order, m.event());
};
return order.withState(next);
```

Three rules from lesson 1.2 decide whether it compiles. A guarded case comes before the unguarded case for the same patterns. `_` matches a component you do not use. And the last case, `case Move m`, is a total pattern that states "every other pair is illegal" on purpose. The compile-time check for missing states lives in `OrderState.isFinal()`, a switch with no `default`: add a seventh state and it stops compiling. For `Delivered`, `took` is `Duration.between(order.placedAt(), now)` and `onTime` is `!promise.isLate(order.placedAt())`.

```console
$ ./mvnw test -Dtest=OrderLifecycleTest | grep 'Tests run:'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.130 s -- in in.rasoirush.rules.OrderLifecycleTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
```

### Step 5. Price the bill (STEP 5)

`Pricing.discount` is an exhaustive switch over the sealed `Coupon`, but a `FlatOff` coupon gives its discount whatever the basket. For STEP 5a, add a guarded case above the unguarded one that returns `Money.ZERO` when `subtotal.isLessThan(minimum)`.

For STEP 5b, write `price`: the goods are the subtotal minus the discount, GST is `goods.times(rules.gstRate())`, the delivery fee is `rules.deliveryFee()` unless the goods reach `rules.freeAbove()`, and the total adds the three. `PricingRules` reads the rate, the fee and the threshold from `src/main/resources/rasoi-pricing.properties`; the 5% GST rate there is an illustrative value for the course, not current tax law. Check the tests' numbers by hand first:

| Basket | Subtotal | Coupon | GST | Delivery | Total |
|---|---|---|---|---|---|
| Ananya: 2 × milk, 1 × paneer | ₹155.00 | none | ₹7.75 | ₹25.00 | ₹187.75 |
| Rohan: 1 × atta 5 kg, 2 × milk | ₹305.00 | RASOI50: ₹50.00 off from ₹299.00 | ₹12.75 | ₹0.00 | ₹267.75 |
| Rohan with WELCOME20 | ₹305.00 | 20%, capped at ₹40.00 | ₹13.25 | ₹0.00 | ₹278.25 |

```console
$ ./mvnw test -Dtest=PricingTest | grep 'Tests run:'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.163 s -- in in.rasoirush.rules.PricingTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
```

### Step 6. Ask three dark stores at once (STEP 6)

The starter's `StockFanOut.best` asks PNQ-BANER, PNQ-KOTHRUD and BLR-HSR one after another on the caller's thread, so the slowest store holds up every answer:

```console
$ ./mvnw test -Dtest=StockFanOutTest | grep 'Tests run:'
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0, Time elapsed: 6.144 s <<< FAILURE! -- in in.rasoirush.rules.StockFanOutTest
[ERROR] Tests run: 4, Failures: 3, Errors: 0, Skipped: 0
```

Rewrite it with the tools from lesson 1.7:

1. Turn each store into a `Callable<StockAnswer>`: `() -> store.stockOf(sku)`.
2. Open `Executors.newVirtualThreadPerTaskExecutor()` in try-with-resources: one virtual thread per call, and no pool to size.
3. Call `invokeAll(calls, timeout.toNanos(), TimeUnit.NANOSECONDS)`. It returns when every call has finished or the timeout has passed, and it cancels the calls that are still running.
4. Keep the futures whose `state()` is `Future.State.SUCCESS` and read them with `resultNow()`. An offline store ends as `FAILED`, a slow one as `CANCELLED`.
5. Keep the existing filter and `max`: the most units that cover the quantity.

`close()` at the end of the try block waits for the cancelled calls to end. `Thread.sleep` in `SimulatedStore` ends at once when it is interrupted, as blocking network I/O on a virtual thread does; a store client that ignored interruption would hold the fan-out open.

```console
$ ./mvnw test -Dtest=StockFanOutTest | grep 'Tests run:'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.922 s -- in in.rasoirush.rules.StockFanOutTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
```

The four tests went from 6.1 s to 0.9 s, and the slow BLR-HSR, which has the most units, no longer decides the answer.

### Step 7. Test your guards (STEP 7)

The starter has 23 tests and the lab is done at 25 or more, so write at least two in `OrderLifecycleTest`, one for each guard. The helper `after(minutes, order, event)` moves the `ManualClock` and applies the event; `withState(...)` starts an order in any state. Here is the first:

```java title="OrderLifecycleTest.java"
@Test
void aPaymentAfterTheWindowCancelsTheOrderAndRefunds() {
    Order order = after(11, ananyasOrder(clock), new PaymentCaptured("PAYSETU-UPI-9K4D"));
    assertThat(order.state()).isInstanceOf(Cancelled.class);
    assertThat(((Cancelled) order.state()).reason()).contains("refund PAYSETU-UPI-9K4D");
}
```

Write the second yourself: a packed order cannot be cancelled by the customer (`IllegalTransitionException`), but it can be cancelled by the store. The solution adds a third test, a rider who tries to collect an order that is not packed yet.

```console
$ ./mvnw test | grep -E 'Tests run:|BUILD'
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.079 s -- in in.rasoirush.rules.DeliveryPromiseTest
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.038 s -- in in.rasoirush.rules.MoneyTest
[INFO] Tests run: 7, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.031 s -- in in.rasoirush.rules.OrderLifecycleTest
[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.008 s -- in in.rasoirush.rules.OrderTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.010 s -- in in.rasoirush.rules.PricingTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.830 s -- in in.rasoirush.rules.StockFanOutTest
[INFO] Tests run: 26, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
```

### Step 8. Run the demo, then the verify script

`Demo` runs the library end to end with the course data: Ananya's bill and her order's states on a clock you move by hand, Rohan's coupon, Meera's UPI callback that arrives 14 minutes late, and the stock check.

```console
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
```

The stock check took about 400 ms: BLR-HSR needs 900 ms, so the fan-out waited until its timeout for a better answer, then cancelled that call and chose from the two answers it had. Now go back to the lab folder and run `./verify.sh`, as described under Verify.

## Expected output

Your demo prints the same lines as this run, except the time in the last line, which depends on your machine:

```text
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
```

`./mvnw test` ends with `Tests run: 26, Failures: 0, Errors: 0, Skipped: 0` and `BUILD SUCCESS` when you wrote three tests in step 7 (25 with two). The six test classes report 3, 5, 7, 3, 4 and 4 tests, and `StockFanOutTest` takes under a second.

## Verify

From the lab folder, run the script against your work in `starter/`. It cleans and builds the project, counts the tests in `target/surefire-reports`, lists the runtime classpath with the dependency plugin, and runs the demo. A run takes about 10 seconds once Maven and the libraries are downloaded.

```console
$ cd ..
$ ./verify.sh
[PASS] Java 25 (25.0.5.1)
[PASS] ./mvnw verify: BUILD SUCCESS in 4 s
[PASS] 26 tests passed, 0 failed (25 or more needed)
[PASS] all 6 test classes ran: DeliveryPromiseTest MoneyTest OrderLifecycleTest OrderTest PricingTest StockFanOutTest
[PASS] plain Java: the runtime classpath holds 0 libraries
[PASS] demo: bill 187.75, delivered in 18 min on time, late UPI payment refunded, best stock answer PNQ-BANER after 406 ms (timeout 400 ms)
PASS
```

This is a real run of `./verify.sh solution`, which checks the reference solution the same way. In PowerShell 7, `pwsh ./verify.ps1` prints the same lines. Each `[FAIL]` line names what is missing, and the full Maven log is in `starter/target/verify-build.log`.

## If it fails

### MoneyTest still fails: the amount prints as ₹30, not ₹30.00

`BigDecimal` is immutable, so `rupees.setScale(2, RoundingMode.HALF_EVEN);` on its own computes a new value and throws it away. Assign it: `rupees = rupees.setScale(2, RoundingMode.HALF_EVEN);`. In a compact constructor you reassign the parameter; the compiler rejects an assignment to `this.rupees`, because the field is assigned after the constructor body.

### javac reports "this case label is dominated by a preceding case label"

An unguarded case for the same patterns, or `case Move m`, appears above the case the compiler points at, so the later case could never match. Put each guarded case directly above its unguarded twin, and keep `case Move m` last. The order of the other rows does not matter.

### StockFanOutTest still takes about 2 seconds, or the answer comes from BLR-HSR

The fan-out waited for the slowest store. Pass the timeout to `invokeAll(calls, timeout.toNanos(), TimeUnit.NANOSECONDS)`; the plain `invokeAll(calls)` and a loop of `future.get()` calls both wait as long as each store takes. Read only futures whose `state()` is `SUCCESS`: `get()` on a cancelled future throws `CancellationException`.

### verify prints "[FAIL] 23 tests passed, 0 failed (25 or more passing and none failing needed)"

Every gap is filled, but the lab needs your own tests too. Write at least two in `OrderLifecycleTest` (step 7), one for the payment window and one for the store-only cancellation of a packed order, and run `./verify.sh` again.

### ./mvnw stops with "Fatal error compiling: error: release version 25 not supported"

Maven runs on an older JDK: `JAVA_HOME` or the `java` on your `PATH` points at JDK 21 or earlier. Check with `java -version` and `echo $JAVA_HOME`; with SDKMAN! run `sdk use java` with your JDK 25 identifier from `sdk list java` (lesson 1.1), then try again. `verify.sh` reports the same problem in its first line.

## Clean up

This lab started no containers, so there is nothing to stop, and `docker compose down -v` in the lab folder has nothing to remove. Delete the build output with `./mvnw -q clean` in `starter/` (and in `solution/` if you ran it); `target/` holds about 350 KB of classes and reports. Keep `~/.m2`: the wrapper's Maven 3.10.3 (11 MB unpacked) and the downloaded libraries serve every later lab.

## Reflection

Your fan-out waits up to 400 ms for the best answer, so one slow store adds that wait to every stock check. When would you return the first answer that covers the quantity instead, and what would that cost the customer and the store that holds the most units?
