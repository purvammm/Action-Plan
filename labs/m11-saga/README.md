# Lab: The place-order saga

Module 11 lab, after lesson 11.7 (Distributed tracing). About 60 minutes. Portfolio project P3, the event-driven order pipeline. The course app shows the same page under Practice, Labs.

## Goal

On a busy evening PaySetu's UPI switch slowed down, every layer retried, and Ananya was charged ₹120 for a ₹60 order (lesson 11.5). In this lab you build the design that module 11 drew after that incident, and you prove it under fire.

Three services run the place-order saga (lesson 11.6). order-service orchestrates: it writes the order, its saga row and `OrderPlaced` in one transaction, through an outbox. inventory-service reserves, confirms and releases stock. payment-service charges PaySetu, a WireMock stub of the fictional UPI provider that answers slowly, late through a webhook, or not at all. Every consumer deduplicates with an inbox, every POST carries an idempotency key, Resilience4j guards the PaySetu call, and Micrometer Tracing with the OpenTelemetry bridge follows each order across HTTP, Kafka and the outbox.

The proof is a chaos run of 1,000 orders. Every outbox relay crashes after Kafka's acknowledgement on every 7th batch, one record in ten is delivered twice, PaySetu answers 50 charges after the 1 s timeout, 60 only by a late webhook and declines 20. Then SQL decides: nobody charged twice, stock and reservations agree, every order final, and each order one connected trace.

The starter runs end to end but has the four gaps that caused the double charge and the leaked stock. You close them in four marked places, about 40 lines in all.

**Done when:** `./verify.sh` ends with `PASS`: across 1,000 orders under relay crashes, duplicate deliveries and payment timeouts, 0 orders are charged twice, all 20 store and SKU stock rows agree with the reservations, every order is in a final state, and 1,000 of 1,000 orders are one connected trace.

## Setup

You need JDK 25 (`java -version` prints 25), Docker, and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under `~/rasoi-rush`, not `/mnt/c`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal.

```console
$ cd labs/m11-saga
$ java -version
$ docker compose version
```

| Path | What it is |
|---|---|
| `starter/` | your project: a Maven build with five modules and its own `./mvnw`; the gaps are marked `// STEP 2` to `// STEP 5` |
| `starter/outbox/` | the shared library: `Outbox`, the polling `OutboxRelay`, `Inbox`, `TraceContexts`, the `RelayChaos` switch |
| `starter/order-service/` | `PlaceOrderSaga` (the orchestrator), `SagaListeners`, `SagaSweeper`, `PaymentClient` (HTTP service group `payment`) |
| `starter/inventory-service/` | `OrderEventsListener` and `StockService`: reserve, confirm, release |
| `starter/payment-service/` | `PaymentController` (idempotency keys, PaySetu's webhook), `PaymentService`, `PaySetuClient` |
| `starter/saga-tests/` | the three services as three application contexts in one JVM, `PaySetuSandbox`, and the tests |
| `solution/` | the reference solution, for after you have tried |
| `compose.yaml` | PostgreSQL 19 with the databases `orders`, `inventory` and `payments` (profile `db`), Kafka 4.4 (`kafka`), PaySetu in WireMock 3.13.3 on port 8089 (`paysetu`) |
| `verify.sh`, `verify.ps1` | the checks; `./verify.sh` checks `starter/` |

Each service owns its database (lesson 11.1) and its Flyway migrations, and keeps its settings in `<service>.properties` rather than `application.properties`, so the three can share one JVM. The topics are `order-events` (`OrderPlaced`, `OrderConfirmed`, `OrderCancelled`), `inventory-events` (`StockReserved`, `StockReservationFailed`) and `payment-events` (`PaymentCaptured`). Charges and refunds go over HTTP, each with an `Idempotency-Key`.

The saga tests start the three services as three Spring application contexts in one JVM: faster than three processes on a shared machine, and the tests can read every database and collect every span in memory. Step 6 runs the same jars as three processes. The tests need Kafka and PostgreSQL; `./verify.sh` starts `compose.yaml` and runs them with `RR_EXTERNAL_SERVICES=true`. To run tests yourself:

```console
$ docker compose --profile db --profile kafka up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_KAFKA_BOOTSTRAP_SERVERS=localhost:9092 RR_PG_PORT=5432
```

## Steps

### Step 1. Run the chaos against the starter, and see how it forces each fault

Run the checks against the untouched starter. After the first download, a run takes three to five minutes.

```console
$ ./verify.sh
[PASS] Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka localhost:38291, PostgreSQL port 33997
[FAIL] ./mvnw verify: 5 tests, 5 failed, 0 skipped (189 s); first problems:
        ChaosTest.chaosLeavesNoDoubleChargeAndConsistentStock:170 Multiple Failures (5 failures) -- failure 1 -- [orders PaySetu debited more than once] expected: 0L but was: 50L at ChaosTest.chaosLeavesNoDou
        ResilienceTest.aDeclineIsNeverRetried:33 [PaySetu requests for one declined payment] expected: 1 but was: 3
        ResilienceTest.theBreakerOpensDuringAPaySetuOutageAndClosesAfterIt:72 Multiple Failures (3 failures) -- failure 1 -- [breaker transitions] Expecting ArrayList: [] to contain: [OPEN] but could not find
[FAIL] saga paths: 4 of 7 orders end right; slow PaySetu -> 3 debits (step 2), declined payment -> reservation RESERVED (step 4), very late capture -> 0 refunds (step 4)
[FAIL] Resilience4j: a decline reached PaySetu 3 times (expected 1); in a PaySetu outage 24 requests reached it, breaker transitions []; retry jitter: not configured (step 3)
[FAIL] traces: 0 of 5 orders are one connected trace; 42 Kafka or HTTP spans started traces of their own (step 5)
[PASS] chaos: 1000 orders in 109 s with 37 relay crashes (440 rows sent twice), 378 duplicate deliveries, 150 PaySetu timeouts, 60 late payments, 60 declines, 14 out of stock
[FAIL] money: 50 orders debited more than once, 0 refunded more than once, 64 whose money does not match their outcome (steps 2 and 4)
[FAIL] stock and state: 2 store/SKU rows and 84 reservations disagree with the orders, 0 orders not final, 0 unpublished outbox rows (step 4)
[FAIL] traces under chaos: 0 of 1000 orders are one connected trace (step 5)
FAIL
```

The chaos itself ran as planned: the faults were injected. What they did is the incident. Fifty orders, the 50 slow payers, were debited more than once: payment-service gave up after 1 s, retried without telling PaySetu that it was the same payment, and PaySetu took the money again each time. Reservations of cancelled orders stayed `RESERVED`, so stock leaked, and no order was a single trace. The counts differ between runs of the starter (50 and 36 orders charged more than once in two recorded runs), because without configuration what Resilience4j does depends on timing; the solution's invariants hold in every run.

Open `starter/saga-tests/src/test/java/in/rasoirush/saga/ChaosTest.java`. Nothing is left to chance:

1. Each order's number decides its fault: every 20th payer is `slow.payer@upi`, for whom `PaySetuSandbox` debits at once but answers after 1.5 s, past payment-service's 1 s read timeout; every 25th is `late.payer@upi` (202 `PENDING`, then a webhook after 1 s); every 50th `very.late.payer@upi` (the webhook after 6 s, past the saga's 3 s payment deadline, and sent twice); every 40th `blocked.payer@upi` (402 declined). One order in 30 asks for meal kits at Gachibowli, where only 20 are in stock.
2. `rr.relayCrashEvery(7)` sets `RelayChaos` in all three services: on every 7th batch the relay throws after Kafka has acknowledged the records and before its own commit, so the rows are published again.
3. `Duplicator` reads the three topics and publishes an exact copy, same key, value and headers, of every 10th record of each.
4. Eight threads place the 1,000 orders through `POST /orders`, each with its own `traceparent`, as a gateway would.
5. When every saga is final and every outbox drained, the test reads the three databases and PaySetu's journal of the money it moved, and rebuilds every trace from the spans of all three services.

The numbers land in `starter/saga-tests/target/lab-report/saga.csv`.

### Step 2. Pass the idempotency key on to PaySetu

order-service already sends one `Idempotency-Key` per logical operation (`PlaceOrderSaga.key("charge", orderId)`), and `PaymentController` claims it in a committed insert before any work. But payment-service's own retries go to PaySetu without a key. Open `starter/payment-service/src/main/java/in/rasoirush/payment/PaymentService.java` (`// STEP 2`) and pass the key on:

```java title="PaymentService.java"
PaySetuClient.Charge charge = paySetu.charge(orderId, vpa, amount, idempotencyKey);
```

`PaySetuClient` sends it as PaySetu's own `Idempotency-Key` header on every attempt, so a retry after a timeout gets the stored answer instead of a second debit (lesson 11.5). A read timeout means "outcome unknown", not "failed": if all attempts time out, `PaymentService` records the payment as `PENDING`, and the saga waits for the webhook or its deadline instead of cancelling an order that PaySetu may have charged.

### Step 3. Configure Resilience4j around the PaySetu call

`PaySetuClient.charge` carries `@Retry(name = "paysetu")` and `@CircuitBreaker(name = "paysetu")`, but the instance has no configuration, so Resilience4j's defaults apply: three attempts 500 ms apart for **every** exception, declines included, and a breaker that needs 100 calls before it judges anything (lesson 11.4). In `payment-service/src/main/resources/payment-service.properties`, replace the `# STEP 3` comment:

```properties title="payment-service.properties"
resilience4j.retry.instances.paysetu.max-attempts=3
resilience4j.retry.instances.paysetu.wait-duration=200ms
resilience4j.retry.instances.paysetu.enable-exponential-backoff=true
resilience4j.retry.instances.paysetu.exponential-backoff-multiplier=2
resilience4j.retry.instances.paysetu.enable-randomized-wait=true
resilience4j.retry.instances.paysetu.randomized-wait-factor=0.5
resilience4j.retry.instances.paysetu.retry-exceptions=in.rasoirush.payment.PaySetuUnavailableException,org.springframework.web.client.ResourceAccessException
resilience4j.retry.instances.paysetu.ignore-exceptions=in.rasoirush.payment.PaymentDeclinedException,io.github.resilience4j.circuitbreaker.CallNotPermittedException
resilience4j.circuitbreaker.instances.paysetu.sliding-window-type=COUNT_BASED
resilience4j.circuitbreaker.instances.paysetu.sliding-window-size=10
resilience4j.circuitbreaker.instances.paysetu.minimum-number-of-calls=5
resilience4j.circuitbreaker.instances.paysetu.failure-rate-threshold=50
resilience4j.circuitbreaker.instances.paysetu.wait-duration-in-open-state=2s
resilience4j.circuitbreaker.instances.paysetu.permitted-number-of-calls-in-half-open-state=2
resilience4j.circuitbreaker.instances.paysetu.record-exceptions=in.rasoirush.payment.PaySetuUnavailableException,org.springframework.web.client.ResourceAccessException
resilience4j.circuitbreaker.instances.paysetu.ignore-exceptions=in.rasoirush.payment.PaymentDeclinedException
```

With both exponential back-off and randomized wait switched on, Resilience4j 2.4.0 uses an exponential random back-off: about 200 ms, then 400 ms, each moved by up to 50 %, so a thousand payments that failed together do not retry together. The timeout itself is the HTTP client's: `paysetu.read-timeout=1s` in the same file (Resilience4j's `TimeLimiter` works only for `CompletableFuture` calls).

```console
$ cd starter
$ ./mvnw -q test -pl saga-tests -am -Dtest=ResilienceTest -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> PaySetu outage: 8 orders, 4 requests reached PaySetu (8 x 3 without a breaker), breaker [OPEN, HALF_OPEN, CLOSED]
>> declined payment for RR-BLR-2027-272018: 1 request(s) to PaySetu, saga CANCELLED
```

These lines were recorded with the reference solution. During the outage, four calls reached PaySetu before the breaker opened, and the other orders failed fast without adding load to a provider that was already down; their sagas cancelled and released the stock. Two seconds later two trial calls closed the breaker again.

### Step 4. Compensate: release the stock, refund a late capture

Open `starter/order-service/src/main/java/in/rasoirush/order/PlaceOrderSaga.java`. The starter's `compensate` only marks the order cancelled, so a declined or timed-out order keeps its stock reserved for ever. At the first `// STEP 4`, make it a real compensation (lesson 11.6):

```java title="PlaceOrderSaga.java"
private void compensate(String orderId, SagaState from, String why) {
    if (move(orderId, from, COMPENSATING, why)) {
        finish(orderId, "CANCELLED", "OrderCancelled", why);
        move(orderId, COMPENSATING, CANCELLED, "stock release requested; order cancelled");
    }
}
```

`finish` writes `OrderCancelled` to the outbox in the same transaction as the saga's move, so the release cannot be lost; inventory-service's `StockService.release` turns a `RESERVED` reservation into `RELEASED` once, however often the event arrives.

The second `// STEP 4` is in `paymentCaptured`. When PaySetu captures after the saga has given up (the 6 s webhook against the 3 s deadline), the money must go back. Replace `return false;` with:

```java title="PlaceOrderSaga.java"
return move(orderId, CANCELLED, REFUNDING, "PaymentCaptured after the saga gave up: refund");
```

`refund(orderId)` then runs after the transaction, with its own idempotency key, and moves the saga to `REFUNDED`; if it fails, `SagaSweeper` retries sagas left in `REFUNDING`. Every move is a conditional update (`... where order_id = ? and state = ?`), so the duplicate webhook that PaySetu sends for these payers moves nothing.

```console
$ ./mvnw -q test -pl saga-tests -am -Dtest=SagaTest -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> RR-PNQ-2027-272001: saga COMPLETED, reservation CONFIRMED, PaySetu debits 1, refunds 0
>> RR-BLR-2027-272002: saga CANCELLED, reservation RELEASED, PaySetu debits 0, refunds 0
>> RR-PNQ-2027-272003: saga COMPLETED, reservation CONFIRMED, PaySetu debits 1, refunds 0
>> RR-HYD-2027-272004: saga COMPLETED, reservation CONFIRMED, PaySetu debits 1, refunds 0
>> RR-BLR-2027-272005: saga REFUNDED, reservation RELEASED, PaySetu debits 1, refunds 1
>> RR-HYD-2027-272006: saga COMPLETED, reservation CONFIRMED, PaySetu debits 1, refunds 0
>> RR-HYD-2027-272007: saga CANCELLED, reservation REJECTED, PaySetu debits 0, refunds 0
```

Recorded with the reference solution. The seven paths, in order: a capture, a decline (stock released, nothing debited), the slow payer (one debit thanks to step 2), a late capture before the deadline, a very late capture (cancelled at the deadline, then refunded), 15 meal kits, and 10 more kits than Gachibowli has (rejected, nothing to compensate).

### Step 5. Carry the trace through the outbox

The relay publishes later, on its own scheduler thread, where no request's span is current. Sent from there, each record starts a new trace, and one order becomes six unrelated traces (lesson 11.7). `Outbox.add` already stores the writer's `traceparent` in the row. In `starter/outbox/src/main/java/in/rasoirush/outbox/OutboxRelay.java` (`// STEP 5`), continue that trace for each record:

```java title="OutboxRelay.java"
Span span = traces.continueTrace(p.traceparent(), "outbox relay " + p.type());
try (var scope = traces.inScope(span)) {
    acks.add(kafka.send(record));
} finally {
    span.end();
}
```

`TraceContexts.continueTrace` extracts the stored context with Micrometer Tracing's `Propagator` and starts a child span; inside its scope, `KafkaTemplate`'s observation (`spring.kafka.template.observation-enabled=true` in each service) writes that trace's `traceparent` into the record, and the listener's observation continues it. payment-service does the same for PaySetu's webhook, from the `traceparent` stored with the payment, and the saga's sweeper from the one stored with the saga.

```console
$ ./mvnw -q test -pl saga-tests -am -Dtest=TraceTest -Dsurefire.failIfNoSpecifiedTests=false | grep '>>'
>> RR-PNQ-2027-272019 (COMPLETED): trace 693ca53746695dd89375ad8818a83085, 13 spans from [inventory-service, order-service, payment-service], connected
>> RR-BLR-2027-272020 (COMPLETED): trace d0a81112b77adc9d93a1c0ed2eac44a5, 13 spans from [inventory-service, order-service, payment-service], connected
>> RR-HYD-2027-272021 (COMPLETED): trace 1dae2c4f208c0e6fb81643eed0e4a910, 17 spans from [inventory-service, order-service, payment-service], connected
>> RR-BLR-2027-272022 (CANCELLED): trace 9c0f86b85a204e499af2ecb08728e5f8, 13 spans from [inventory-service, order-service, payment-service], connected
>> RR-PNQ-2027-272023 (REFUNDED): trace fc89e6135627f60bccdcccb0bde7cce5, 24 spans from [inventory-service, order-service, payment-service], connected
>> 5 of 5 orders are one connected trace over 3 services; 0 Kafka or HTTP spans outside them
```

Recorded with the reference solution. "Connected" means every span's parent is in the same trace, up to the `traceparent` the test sent as the gateway. The refunded order has 24 spans: its trace includes the sweeper's status call, both webhooks and the refund. An in-memory `SpanExporter` (`Spans.java`) collects the spans of all three services; module 12 sends the same spans to Tempo over OTLP.

### Step 6. Run the three services as processes

The tests share one JVM; production does not. Start PostgreSQL, Kafka and the PaySetu stub, build the executable jars (classifier `exec`, so that saga-tests can use the plain jars as libraries), and run each service in its own terminal from `starter/`:

```console
$ docker compose -f ../compose.yaml --profile db --profile kafka --profile paysetu up -d --wait
$ ./mvnw -q package -DskipTests
$ java -jar payment-service/target/payment-service-0.1.0-SNAPSHOT-exec.jar
$ java -jar inventory-service/target/inventory-service-0.1.0-SNAPSHOT-exec.jar
$ java -jar order-service/target/order-service-0.1.0-SNAPSHOT-exec.jar
```

The services listen on 8084, 8082 and 8083, and PaySetu on 8089 (`paysetu/mappings/paysetu.json`: static answers by VPA, and a webhook to payment-service on the host one second after a `late.payer@upi` charge). Place three orders, wait a few seconds, and ask for them:

```console
$ curl -s -w ' -> %{http_code}\n' -H 'Content-Type: application/json' -d '{"orderId":"RR-PNQ-2027-000123","customer":"Ananya","vpa":"ananya@upi","store":"PNQ-BANER","sku":"RR-SKU-0042","quantity":2}' localhost:8083/orders
{"status":"PENDING","orderId":"RR-PNQ-2027-000123"} -> 202
$ curl -s -w ' -> %{http_code}\n' -H 'Content-Type: application/json' -d '{"orderId":"RR-BLR-2027-000124","customer":"Rohan","vpa":"blocked.payer@upi","store":"BLR-HSR","sku":"RR-SKU-0107","quantity":1}' localhost:8083/orders
{"status":"PENDING","orderId":"RR-BLR-2027-000124"} -> 202
$ curl -s -w ' -> %{http_code}\n' -H 'Content-Type: application/json' -d '{"orderId":"RR-HYD-2027-000125","customer":"Meera","vpa":"late.payer@upi","store":"HYD-GACHI","sku":"RR-SKU-0725","quantity":1}' localhost:8083/orders
{"status":"PENDING","orderId":"RR-HYD-2027-000125"} -> 202
$ for id in RR-PNQ-2027-000123 RR-BLR-2027-000124 RR-HYD-2027-000125; do curl -s localhost:8083/orders/$id; echo; done
{"orderId":"RR-PNQ-2027-000123","saga":"COMPLETED","total":60.00,"status":"CONFIRMED"}
{"orderId":"RR-BLR-2027-000124","saga":"CANCELLED","total":95.00,"status":"CANCELLED"}
{"orderId":"RR-HYD-2027-000125","saga":"COMPLETED","total":249.00,"status":"CONFIRMED"}
$ docker compose -f ../compose.yaml exec postgres psql -U rasoi -d orders -c "select order_id, from_state, to_state, why from saga_log order by id"
      order_id      |   from_state    |    to_state     |                     why                      
--------------------+-----------------+-----------------+----------------------------------------------
 RR-BLR-2027-000124 | STARTED         | STOCK_RESERVED  | stock reserved
 RR-PNQ-2027-000123 | STARTED         | STOCK_RESERVED  | stock reserved
 RR-BLR-2027-000124 | STOCK_RESERVED  | COMPENSATING    | payment declined
 RR-BLR-2027-000124 | COMPENSATING    | CANCELLED       | stock release requested; order cancelled
 RR-PNQ-2027-000123 | STOCK_RESERVED  | COMPLETED       | PaySetu captured the payment
 RR-HYD-2027-000125 | STARTED         | STOCK_RESERVED  | stock reserved
 RR-HYD-2027-000125 | STOCK_RESERVED  | PAYMENT_PENDING | no final answer from PaySetu, deadline PT10M
 RR-HYD-2027-000125 | PAYMENT_PENDING | COMPLETED       | PaymentCaptured after a pending payment
(8 rows)
```

This was recorded in the build sandbox, which has no Docker: the same mappings ran in the WireMock 3.13.3 standalone jar, the services on free ports, and `psql` connected directly. Rohan's declined payment went `STOCK_RESERVED`, `COMPENSATING`, `CANCELLED`, and his paneer is back on sale; Meera's payment waited in `PAYMENT_PENDING` until the webhook arrived, then completed. Stop the three services with Ctrl+C.

### Step 7. Run the chaos, and verify

The chaos run is the last test of `saga-tests`. Practise with fewer orders, then run the checks, which always use 1,000:

```console
$ ./mvnw -q test -pl saga-tests -am -Drr.chaos.orders=200 | grep '>> chaos'
$ cd ..
$ ./verify.sh
```

Every line must be `[PASS]` and the last line `PASS`. If a line fails, `saga-tests/target/lab-report/saga.csv` has every number the tests measured, and the `>>   outside:` lines of the test output name spans that started a trace of their own.

## Expected output

`./verify.sh solution`, recorded in the course build sandbox (shared, Linux x86_64, 8 cores) on 29 December 2026, with Kafka 4.4.0 and PostgreSQL 19.0 provided from outside. On your laptop the first line reads `Kafka 4.4 and PostgreSQL 19 started with Docker Compose (Kafka localhost:9092, PostgreSQL port 5432)`. The number of relay crashes, resent rows and duplicates varies a little from run to run, because batches form differently; the order mix and the invariants do not. Record your own timings.

```console
$ ./verify.sh solution
[PASS] Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka localhost:47423, PostgreSQL port 56141
[PASS] ./mvnw verify: 5 tests, 0 failed, 0 skipped, chaos run included (94 s)
[PASS] saga paths: 7 of 7 orders end right (capture, decline, slow PaySetu, late capture, very late capture, meal kits, no kits); slow PaySetu -> 1 debit, very late capture -> 1 refund
[PASS] Resilience4j: a decline reached PaySetu 1 time; in a PaySetu outage 4 of up to 24 requests reached it, breaker [OPEN HALF_OPEN CLOSED]; retry jitter (randomized-wait-factor 0.5)
[PASS] traces: 5 of 5 orders are one connected trace over order-, inventory- and payment-service; 0 Kafka or HTTP spans outside them
[PASS] chaos: 1000 orders in 43 s with 72 relay crashes (419 rows sent twice), 385 duplicate deliveries, 50 PaySetu timeouts, 60 late payments, 20 declines, 14 out of stock
[PASS] no double charge: 0 orders debited twice, 0 refunded twice; money matches the outcome of all 1000 (946 completed, 34 cancelled, 20 refunded)
[PASS] stock and state: 20 of 20 store/SKU rows agree with the reservations, every reservation matches its order, every order final, 0 unpublished outbox rows
[PASS] traces under chaos: 1000 of 1000 orders are one connected trace
PASS
```

The same output is in `expected-output.txt`. Of the 1,000 orders, 946 completed, 34 were cancelled (20 declines and 14 meal-kit orders beyond Gachibowli's 20 kits) and 20 were refunded (the very late captures); 40 sagas compensated. The chaos run itself took 37 to 43 s in the recorded runs, and the whole `./mvnw verify` 88 to 94 s.

## Verify

`./verify.sh` checks `starter/` and `./verify.sh solution` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with `pwsh ./verify.ps1` or `pwsh ./verify.ps1 solution`; in the recorded runs it printed the same lines as `verify.sh`.

The script starts `compose.yaml` (profiles `db` and `kafka`), sets `RR_EXTERNAL_SERVICES=true`, `SPRING_KAFKA_BOOTSTRAP_SERVERS` and `RR_PG_PORT`, runs `./mvnw -B -q clean verify -Dmaven.test.failure.ignore=true -Drr.chaos.orders=1000`, so the chaos run happens even when an earlier test fails, and always ends with `docker compose down -v`. If you provide Kafka and PostgreSQL yourself, create the databases `orders`, `inventory` and `payments` and set the same variables; the script then leaves Docker alone.

| Line | What it checks |
|---|---|
| `saga paths` | `SagaTest`: seven orders, one per path, each with the right saga state, reservation, debits and refunds |
| `Resilience4j` | `ResilienceTest`: a decline reaches PaySetu once; during a PaySetu outage the breaker opens and closes again; jitter is configured |
| `traces` | `TraceTest`: five orders, each one connected trace over the three services, and no Kafka or HTTP span outside them |
| `chaos` | the faults were injected: relay crashes, duplicate copies, timeouts, late and declined payments |
| `no double charge` | per order, PaySetu's journal: at most one debit and one refund, and debits minus refunds is 1 for a completed order, 0 otherwise |
| `stock and state` | per store and SKU, units sold equal the `CONFIRMED` reservations and `reserved` is back where it started; every reservation matches its order; every saga final; every outbox drained |
| `traces under chaos` | each of the 1,000 orders is one connected trace |

The invariants are SQL on each service's database, compared with PaySetu's journal in the test:

```sql
-- orders: every saga in a final state, the order row agreeing
select state, count(*) from saga where state not in ('COMPLETED', 'CANCELLED', 'REFUNDED') group by state;
-- inventory: what each store sold, per SKU, against the confirmed reservations
select r.store, r.sku, sum(r.quantity) as sold from reservation r where r.status = 'CONFIRMED' group by r.store, r.sku;
select store, sku, on_hand, reserved from stock where reserved <> 0;
-- every service: nothing left to publish
select count(*) from outbox where published_at is null;
```

## If it fails

### `Resilience4j: a decline reached PaySetu 3 times`

The retry has no `retry-exceptions` or `ignore-exceptions`, so Resilience4j retries everything, a decline included: three requests for an answer that cannot change. Check the property names under `resilience4j.retry.instances.paysetu.`; the instance name must be `paysetu`, the name in `@Retry(name = "paysetu")`. A misspelt key is ignored without a warning.

### `saga paths: ... slow PaySetu -> 2 debits` or `money: 50 orders debited more than once`

PaySetu did not see the same key on the retry. Check that `PaymentService.charge` passes `idempotencyKey`, the key the saga sent, and not a new `UUID.randomUUID()`: a fresh key per attempt is no better than none. The key must also stay the same when the saga's sweeper charges again, which is why `PlaceOrderSaga.key` derives it from the order ID.

### `traces: 0 of 5 orders are one connected trace; 42 Kafka or HTTP spans started traces of their own`

The relay still sends outside the stored trace. The `kafka.send(...)` call must happen inside `try (var scope = traces.inScope(span))`; ending the span before the send, or sending after the `try` block, starts a new trace again. If the traces break at a listener instead, check that `spring.kafka.listener.observation-enabled=true` is still in each service's properties: both Kafka observation switches default to `false`.

### `stock and state: ... reservations disagree with the orders` after step 4

The cancellation does not reach inventory-service. `compensate` must call `finish(orderId, "CANCELLED", "OrderCancelled", why)`, which writes the outbox row in the same transaction as the move; an `OrderCancelled` sent with `KafkaTemplate` directly is the dual write of lesson 11.5, and the relay crashes of the chaos run expose it. Also check the order of the moves: `from` to `COMPENSATING` first, then `COMPENSATING` to `CANCELLED`.

### `docker compose up failed` or `port is already allocated`

Another PostgreSQL or Kafka already listens on 5432 or 9092, often the shared `labs/infra` stack or the M10 lab's. Stop it with `docker compose -f ../m10-order-events/compose.yaml --profile "*" down -v`, or copy `.env.example` to `.env` and choose other ports; `compose.yaml`, `verify.sh` and `verify.ps1` read it. The services of step 6 read `ORDER_PORT`, `INVENTORY_PORT`, `PAYMENT_PORT`, `POSTGRES_PORT` and `PAYSETU_URL` from the environment.

## Clean up

Stop and delete the lab's containers and their data, then see what Docker keeps on disk:

```console
$ docker compose --profile "*" down -v
$ docker system df
```

`verify.sh` already ends with `docker compose down -v`. Stop the three services of step 6 with Ctrl+C, and delete the build output with `./mvnw clean` in `starter/` and `solution/`. The `wiremock/wiremock:3.13.3` image is used only by this lab; remove it with `docker image rm wiremock/wiremock:3.13.3` when you need the space.

## Reflection

In the chaos run, 20 orders were refunded because PaySetu captured them after the saga's 3 s deadline. In production the deadline is 10 minutes. What does a customer see during those 10 minutes, what does a refund cost Rasoi Rush compared with a cancelled order, and would you rather lengthen the deadline, ask PaySetu for the status sooner, or both?
