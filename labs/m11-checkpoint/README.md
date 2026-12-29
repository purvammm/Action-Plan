# Checkpoint practical: Make an inconsistent order flow consistent

Module 11 checkpoint (cp-m11) · 35 minutes · folder `labs/m11-checkpoint`

This README and the checkpoint page in the course app have the same content.

## The task

The night of the double charge, Rasoi Rush's checkout ran a short flow. `CheckoutService.place` inserts the order, sends `OrderPlaced` to Kafka, charges PaySetu and marks the order confirmed or cancelled, all inside one `@Transactional` method; `StockListener` reserves the units of every `OrderPlaced` it receives. It publishes events with a dual write, retries payments without idempotency keys and never compensates. Under injected failures (a relay crash, a duplicate delivery and a payment timeout) it double-charges and loses stock.

Your task, in 35 minutes, in `labs/m11-checkpoint/starter`:

1. Write the failing tests first: one per fault, next to `HappyPathTest`, using the helpers of `CheckoutTestBase` (`faults.crashAfterEventOf`, `faults.crashRelay`, `deliverAgain`, `reservations`, `heldUnits`, `paySetuDebits`) and PaySetu's scripted payers (`slow.payer@upi` answers after 1.5 s, past the client's 1 s timeout; `blocked.payer@upi` is declined). Watch each one fail for the right reason.
2. Then fix the flow: an outbox for the events (the `outbox` table, `Outbox` and `OutboxRelay` are there, unused), an idempotent consumer (the `inbox` table is there), an idempotency key on the PaySetu call, and a compensating step that releases the stock of a declined order.
3. Keep every call to `Faults` where it is.

When `./verify.sh` in the lab folder prints `PASS`, you are done. The script runs your tests and also a check of its own, `checks/ConsistencyCheckTest.java`, which injects the four failures into your code whatever your tests do. You need JDK 25 and Docker; `compose.yaml` provides Kafka and PostgreSQL. Be ready to explain each fix in one sentence.

## Setup

You need JDK 25 and Docker (lesson 9.3); on Windows 11, work inside WSL 2. Start Kafka and PostgreSQL once, and point your test runs at them:

```console
$ cd labs/m11-checkpoint
$ docker compose --profile db --profile kafka up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_KAFKA_BOOTSTRAP_SERVERS=localhost:9092 SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/orders
$ cd starter
$ ./mvnw -q test
```

There are no `STEP` markers in this practical: the faults are what you look for. In PowerShell on Windows outside WSL, use `.\mvnw.cmd` and `pwsh .\verify.ps1`.

## Guidance (open a hint only when you are stuck)

<details><summary>Hint 1: Where the event goes wrong</summary>

`kafka.send` inside `@Transactional` happens before the commit. If anything after it fails, the transaction rolls back and the event is already out: a ghost order with reserved stock (lesson 11.5). Write the event as an `outbox` row in the same transaction with `outbox.add(...)`; `OutboxRelay` publishes it after the commit, and a relay crash then means a resend, never a loss.

</details>

<details><summary>Hint 2: Why the stock is reserved twice</summary>

Kafka delivers at least once, and a resend has a new offset but the same `event-id` header. Insert that ID into `inbox` with `on conflict do nothing` in the listener's transaction, and skip the event when no row was inserted (lesson 10.4).

</details>

<details><summary>Hint 3: Why PaySetu takes the money twice</summary>

A read timeout is an unknown outcome, not a failure: PaySetu may have debited. `PaySetuClient` retries; without a key, each retry is a new payment. Derive one key per payment from the order ID, for example `UUID.nameUUIDFromBytes(("charge:" + orderId).getBytes(UTF_8))`, and pass it on every attempt. Moving the PaySetu call out of the database transaction also stops a slow provider from holding a connection.

</details>

<details><summary>Hint 4: The step that never happens</summary>

A declined order must give its stock back, and the stock side reserves asynchronously. Write `OrderCancelled` to the outbox when the payment is declined (the record already exists), and let `StockListener` release a `RESERVED` reservation for it. Events with the same key stay in order on one partition, so the release comes after the reservation (lesson 11.6).

</details>

## Checklist

- [ ] You wrote a failing test for each fault before fixing it, and each failed for the reason you expected.
- [ ] `OrderPlaced` and `OrderCancelled` are outbox rows written in the order's transaction; nothing in `CheckoutService` calls `KafkaTemplate` any more.
- [ ] `StockListener` records each `event-id` in `inbox` in the same transaction as the reservation, and skips events it has seen.
- [ ] Every PaySetu attempt for one order carries the same `Idempotency-Key`, and the call is outside the database transaction.
- [ ] A declined order ends `CANCELLED` with its reservation `RELEASED`, through `OrderCancelled`.
- [ ] `./verify.sh` prints `PASS`: your tests pass, and the script's own check finds no ghost reservation, one reservation after a relay crash and after a duplicate, one debit after a timeout, and no held stock after a decline.

## Verify

From the lab folder, `./verify.sh` checks `starter/`; `./verify.sh solution` checks the reference solution. It copies `checks/ConsistencyCheckTest.java` into the project for one build, runs `./mvnw -B -q clean verify` with your tests and that check, and removes the file again. This is a real run of the solution:

```console
$ ./verify.sh solution
[PASS] Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka localhost:40831, PostgreSQL port 39865
[PASS] your tests: 6 passed (ConsistencyTest HappyPathTest) (52 s)
[PASS] dual write: an order that crashed after writing its event left 0 reservations and no order row
[PASS] relay crash: OrderPlaced went through the outbox and was published twice; 1 reservation
[PASS] duplicate delivery: the same event arrived twice; 1 reservation
[PASS] payment timeout: PaySetu answered after 1.5 s, 2 requests carried one key; 1 debit, order CONFIRMED
[PASS] compensation: the declined order is CANCELLED and holds 0 units; its reservation was released
PASS
../../tools/sandbox/with-services.sh: line 30:  1018 Killed                  KAFKA_HEAP_OPTS="-Xms256m -Xmx512m" LOG_DIR="$run_dir/kafka-app-logs" "$KAFKA_HOME/bin/kafka-server-start.sh" "$run_dir/kraft.properties" > "$run_dir/kafka.out" 2>&1
```

`pwsh ./verify.ps1` prints the same lines in PowerShell 7. Against the untouched starter, the script's check catches every fault on its own:

```console
$ ./verify.sh
[PASS] Kafka and PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true): Kafka localhost:55023, PostgreSQL port 53999
[FAIL] your tests: 1 ran, 0 failed (HappyPathTest); write a failing test for each of the four faults first (5 or more passing needed)
[FAIL] dual write: an order that rolled back after its event left 1 reservation(s) for an order that does not exist (a ghost event)
[FAIL] relay crash: 0 outbox rows for the order (the event was not written to the outbox), 1 reservations
[FAIL] duplicate delivery: the same event arrived twice; 2 reservations (expected 1)
[FAIL] payment timeout: 3 requests to PaySetu, 3 debits for one order (expected 1), order FAILED
[FAIL] compensation: the declined order is CANCELLED and still holds 2 units of stock
FAIL
```

## Model solution

<details><summary>Open after your attempt</summary>

#### The tests first

Each test injects one fault and asserts the consistent outcome; against the provided flow each failed. From the solution's `ConsistencyTest`:

```java title="ConsistencyTest.java"
@Test
void anOrderThatRolledBackAfterItsEventLeavesNoReservation() throws Exception {
    PlaceOrder order = order("ananya@upi");
    faults.crashAfterEventOf(order.orderId());

    assertThat(place(order)).isEqualTo("FAILED");
    Thread.sleep(2000);                                  // time for a ghost event to arrive, if there is one
    assertThat(orderExists(order.orderId())).isFalse();
    assertThat(reservations(order.orderId())).as("reservations for an order that does not exist").isZero();
}

@Test
void aPaymentTimeoutChargesOnce() {
    PlaceOrder order = order("slow.payer@upi");

    assertThat(place(order)).isEqualTo("CONFIRMED");
    assertThat(paySetuDebits(order.orderId())).as("PaySetu debits after a timeout and a retry").isEqualTo(1);
}
```

The other three follow the same pattern: `aDuplicateDeliveryReservesOnce` calls `deliverAgain` and expects one reservation, `aDeclinedOrderReleasesItsStock` expects `heldUnits` 0 for `blocked.payer@upi`, and `aRelayCrashAfterTheAcknowledgementReservesOnce` calls `faults.crashRelay(1)` and expects one reservation.

#### The fixed flow

```java title="CheckoutService.java"
public String place(PlaceOrder o) {
    // The order and its event commit together, or neither does: no ghost events, no lost ones.
    tx.executeWithoutResult(status -> {
        jdbc.sql("insert into orders (order_id, vpa, amount, status) values (?, ?, ?, 'PENDING')")
                .params(o.orderId(), o.vpa(), o.amount()).update();
        outbox.add(o.orderId(), "OrderPlaced", json.writeValueAsString(new OrderPlaced(o.orderId(), o.store(), o.sku(), o.quantity())));
        faults.afterEvent(o.orderId());
    });
    // One key for this payment, on every attempt: PaySetu charges once.
    String key = UUID.nameUUIDFromBytes(("charge:" + o.orderId()).getBytes(StandardCharsets.UTF_8)).toString();
    String result = paySetu.charge(o.orderId(), o.vpa(), o.amount(), key);
    String status = "CAPTURED".equals(result) ? "CONFIRMED" : "CANCELLED";
    tx.executeWithoutResult(s -> {
        jdbc.sql("update orders set status = ? where order_id = ?").params(status, o.orderId()).update();
        if (status.equals("CANCELLED")) {
            // The compensation: the stock reserved for this order goes back on sale, through the outbox.
            outbox.add(o.orderId(), "OrderCancelled", json.writeValueAsString(new OrderCancelled(o.orderId(), "payment " + result)));
        }
    });
    return status;
}
```

`TransactionTemplate` replaces `@Transactional`, so the PaySetu call sits between two short transactions instead of inside one long one. The listener deduplicates and compensates:

```java title="StockListener.java"
UUID eventId = UUID.fromString(new String(record.headers().lastHeader("event-id").value(), StandardCharsets.UTF_8));
int fresh = jdbc.sql("insert into inbox (event_id) values (?) on conflict do nothing").param(eventId).update();
if (fresh == 0) {
    return;                                              // the same event again: done before
}
// ... OrderPlaced reserves as before; OrderCancelled releases:
jdbc.sql("""
        update stock s set reserved = s.reserved - r.quantity from reservation r
        where r.order_id = ? and r.status = 'RESERVED' and s.store = r.store and s.sku = r.sku""").param(orderId).update();
jdbc.sql("update reservation set status = 'RELEASED' where order_id = ? and status = 'RESERVED'").param(orderId).update();
```

#### Why each fix works, in one sentence

- **Outbox:** the event row commits or rolls back with the order, and the relay marks it published only after Kafka's acknowledgement, so a crash produces a resend, never a ghost or a loss.
- **Inbox:** the event ID is minted once, so a resend or a redelivery inserts no inbox row and changes no stock.
- **Idempotency key:** PaySetu stores the outcome under the key, so the retry after a timeout gets the first answer instead of a second debit (2 requests, 1 debit in the recorded run).
- **Compensation:** `OrderCancelled` travels through the same outbox and partition as `OrderPlaced`, so the release always follows the reservation and cannot be lost.

The full lab, *The place-order saga*, applies the same four ideas across three services, with Resilience4j and traces, and proves them over 1,000 orders.

</details>

## Clean up

`docker compose --profile db --profile kafka down -v` stops and deletes Kafka and the database; `./mvnw -q clean` in `starter/` removes the build output. `verify.sh` removes its copied check after every run.
