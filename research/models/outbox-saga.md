# Model: outbox and saga simulator (`outbox-saga`, lesson 11.6)

The simulator in `src/widgets/outbox-saga.js` replays the place-order saga of `labs/m11-saga` as a
deterministic discrete-event simulation. It is a model of the lab's **solution** code, with switches that
remove its idempotency guards, and it applies the invariants of the lab's chaos test
(`saga-tests/src/test/java/in/rasoirush/saga/ChaosTest.java`). Checked against the lab on 29 December 2026.

## 1. What is modelled, and where it comes from

| Model part | Lab code it follows |
|---|---|
| `POST /orders`: order (PENDING), saga (STARTED) and `OrderPlaced` in one transaction | `PlaceOrderSaga.start` |
| Outbox relays: every 50 ms, the unpublished rows in id order, send, wait for the ack, mark published | `OutboxRelay.relay` (the tests set `rr.outbox.poll-interval=50ms`) |
| Crash after the Kafka ack, before the relay's commit: the rows stay unpublished and go out again | `RelayChaos.afterAcknowledged` |
| Duplicate delivery: an exact copy of a record (same key, value and event-ID header) at a new offset | `Duplicator` (the chaos test copies every 10th record of each topic) |
| inventory-service: inbox, then `reserve` (insert `on conflict do nothing`, conditional `update stock`), `confirm` and `release` only from `RESERVED` | `OrderEventsListener`, `StockService`, `Inbox` |
| order-service: inbox plus conditional transition `STARTED → STOCK_RESERVED`, then the charge; `complete`, `compensate` (`COMPENSATING → CANCELLED` with `OrderCancelled` in the same transaction), `PAYMENT_PENDING` with a deadline | `SagaListeners`, `PlaceOrderSaga.stockReserved`, `charge`, `complete`, `compensate`, `move` |
| A late `PaymentCaptured`: `PAYMENT_PENDING → COMPLETED`, or `CANCELLED → REFUNDING → REFUNDED` with a refund | `PlaceOrderSaga.paymentCaptured`, `refund` |
| The sweeper every 500 ms: sagas in `PAYMENT_PENDING` past the 3 s deadline ask payment-service, then complete or compensate | `SagaSweeper`, `PlaceOrderSaga.sweep` (the tests set `rr.saga.payment-deadline=3s`, `rr.saga.sweep-interval=500ms`) |
| payment-service: the `Idempotency-Key` claimed before any work, the stored answer replayed, 409 while in progress | `PaymentController.once` |
| PaySetu called with the same key on every attempt; read timeout 1 s; Resilience4j retry 3 attempts, 200 ms then 400 ms (±50 % jitter in the lab, the midpoints in the model); declines never retried; all attempts timed out means `PENDING`, never "failed" | `PaymentService.charge`, `PaySetuClient`, `payment-service.properties` |
| PaySetu: stored answers by key; `blocked.payer@upi` declines; `slow.payer@upi` debits at once and answers after 1.5 s; `late.payer@upi` answers 202 and captures 1 s later; `very.late.payer@upi` the same after 6 s with the webhook twice; refunds keyed too | `PaySetuSandbox` |
| A webhook moves the payment only from `PENDING` and writes `PaymentCaptured` to payment-service's outbox | `PaymentService.captured` |
| Trace context: the order's trace starts with the `traceparent` the test sends; the saga, payment and outbox rows store the writer's trace; the relay continues each row's trace and the record carries it as a header; every listener, HTTP call, webhook and sweep joins the trace it continues | `Outbox.add`, `OutboxRelay.relay` (step 5), `PaymentService.captured`, `PlaceOrderSaga` (the sweeper's span), `TraceContexts.continueTrace` |

Each topic has three partitions and each listener three threads, as in the lab (`TopicBuilder ...
partitions(3)` in each service's `Topics`, `@KafkaListener(concurrency = "3")`). The order ID picks the
partition (a small string hash in the model, murmur2 in Kafka), and each partition's records are handled
one at a time, in offset order, so one order's records never overtake each other. The charge blocks its
listener thread for as long as its attempts take, as `PlaceOrderSaga.charge` does. Delivery takes 20 ms
after a send, a duplicate copy arrives 40 ms later, and an HTTP call between services or to PaySetu takes
30 ms. These latencies are assumptions, not measurements: they only order the events, and no invariant
depends on them.

The duplicate fault follows the lab's `Duplicator`: it counts every record a topic receives (resent rows
and earlier copies included) and publishes an exact copy of every 10th, so a copy can itself be copied.

The single-order view uses Ananya's `RR-PNQ-2027-000123` (2 × `RR-SKU-0042` at `PNQ-BANER`, ₹60.00) with
10 units of stock, as in lesson 11.6's recorded run. Its faults: the order-service relay crashes once,
on its first batch (`OrderPlaced`); the chosen record type (`StockReserved`, or the final
`OrderConfirmed` / `OrderCancelled`) arrives twice; and PaySetu answers after 1.5 s.

## 2. The guards the learner can remove

| Guard | On (the lab's solution) | Off (what the model does instead) |
|---|---|---|
| Inbox | each consumer inserts `(consumer, event_id)` in the same transaction and skips repeats | every delivery is processed |
| State checks | saga moves `where state = ?`; reservations `on conflict do nothing`, confirmed or released only from `RESERVED`; payments captured only from `PENDING`; refunds only of a `CAPTURED` payment | blind updates; every delivery of `OrderPlaced` adds a reservation (the model assumes no unique key on `order_id`), confirm and release act on every reservation row |
| Idempotency keys | one key per charge and per refund, claimed by payment-service and passed to PaySetu | no key anywhere: every attempt is a new payment for PaySetu, and the sweeper cannot ask PaySetu about a payment it cannot name |
| Trace context through the outbox | the relay continues the `traceparent` stored with each row, so the record and all the work it causes join the order's trace | the starter's relay before step 5: each send starts a new trace, and the consumer, the HTTP calls it makes and the rows it writes continue that new trace. The webhook and the sweeper still continue the traces stored with the payment and the saga, as the starter already does |

Simplified: the model has no circuit breaker (the resilience playground covers it), no
`STOCK_RESERVED` sweep after 30 s (no run stays there that long) and no Kafka error handler retries.
A trace is modelled as one ID per piece of work (a span) and the service that did it; parent links and
span names are left out, so "connected" means "every span of the order is in the order's trace".

## 3. The invariants, as `ChaosTest` asserts them

| Check in the widget | `ChaosTest` assertion | Rule |
|---|---|---|
| No order charged twice | `chargedTwice` ("orders PaySetu debited more than once") | PaySetu's journal holds at most one debit per order |
| No order refunded twice | `refundedTwice` | at most one refund per order |
| Money matches the outcome | `moneyWrong` | debits − refunds is 1 for a `COMPLETED` saga, 0 otherwise |
| Every order ends in a final state | `notFinal` | the saga is `COMPLETED`, `CANCELLED` or `REFUNDED` |
| The order's status agrees with its saga | `statusMismatch` | `CONFIRMED` for `COMPLETED`, `CANCELLED` otherwise |
| One reservation per order, matching the outcome | `reservationWrong` | `CONFIRMED` for `COMPLETED`, `RELEASED` or `REJECTED` otherwise; the model also fails an order with two reservation rows, which the lab's primary key would refuse |
| Stock is consistent | `stockRowsWrong` | per store and SKU, `on_hand` fell by the confirmed quantity and `reserved` is back where it started |
| Every outbox drained | `pendingOutboxRows` | no unpublished outbox row |
| One connected trace per order | `connected` ("orders that are one connected trace", expected 1,000) | every span of the order is in the trace the test started, and the trace covers order-, inventory- and payment-service, or only the first two when the stock was rejected and nothing was charged. The model remembers the rejection itself, because without state checks a release can relabel a rejected reservation |

## 4. Cross-check

**The lab's 1,000-order mix.** `labMix()` builds the orders exactly as `ChaosTest.order(i)` does (store,
SKU and quantity from the order number; every 20th payer slow, every 25th late, every 50th very late,
every 40th declined; one order in 30 a Gachibowli meal kit, of which 20 are in stock), crashes every relay
on every 7th batch and copies every 10th record of each topic. With all guards on, the model gives:

| | Model | Lab, `./verify.sh solution` (recorded 29 December 2026) |
|---|---|---|
| Completed / cancelled / refunded | 946 / 34 / 20 | 946 completed, 34 cancelled, 20 refunded |
| PaySetu timeouts, pending payments, declines, out of stock | 50, 60, 20, 14 | 50 PaySetu timeouts, 60 late payments, 20 declines, 14 out of stock |
| Sagas that compensated | 40 | 40 (the 20 declines and the 20 very late captures; README, step 7) |
| Orders charged twice, refunded twice, with the wrong money | 0, 0, 0 | `[PASS] no double charge: 0 orders debited twice, 0 refunded twice; money matches the outcome of all 1000` |
| Stock rows, reservations, final states, unpublished rows | all consistent, 0 unpublished | `[PASS] stock and state: 20 of 20 store/SKU rows agree with the reservations, every reservation matches its order, every order final, 0 unpublished outbox rows` |
| One connected trace per order | 1,000 of 1,000 | `[PASS] traces under chaos: 1000 of 1000 orders are one connected trace` |
| Rows sent twice, duplicate copies | 436, 387 | 419 rows sent twice, 385 duplicate deliveries |
| Relay crashes | 129 | 72 relay crashes |
| Duration | last event at 45.9 s of simulated time | 1000 orders in 43 s (wall-clock, including the test's 3 s wait for late copies) |

The rows sent twice and the duplicate copies land within 5 % of the lab's numbers. The relay crashes do
not: the lab resent about 6 rows per crashed batch (419 in 72 crashes), the model about 3 (436 in 129).
The model's relays poll on a 50 ms grid and send instantly against an even trickle of orders (one every
10 ms), while the lab's `fixedDelay` of 50 ms starts counting only after a batch's sends, acknowledgements
and commit, and eight checkout threads place the orders as fast as order-service accepts them. The lab's
batches are therefore larger and fewer, and "every 7th batch" comes round less often. The model does not
tune its latencies to close that gap, because they are not measured. The outcomes and the invariants do
not depend on it.

With only the key guard off, the model debits exactly the 50 slow payers more than once (150 timeouts:
3 attempts each). The lab's untouched starter, whose step 2 gap is the same missing key, reported
"50 orders debited more than once" and "150 PaySetu timeouts" in its recorded `./verify.sh` run.

With only the trace guard off, every other invariant still holds and the outcomes stay 946 / 34 / 20,
but 0 of 1,000 orders are one connected trace (a single captured order spreads over 4 traces in the
model). The starter's recorded run, whose step 5 gap is the same relay, reported `[FAIL] traces under
chaos: 0 of 1000 orders are one connected trace (step 5)`.

**The single order.** With all guards on, every combination of the faults (crash or not; no duplicate,
`StockReserved` twice or the final event twice; timeout or not) and PaySetu's four answers, 48 runs,
keeps all nine invariants. The browser test `tests/widgets/outbox-saga.spec.mjs` checks the 48 runs, the
1,000-order outcomes and fault counts (rows sent twice and duplicate copies within 5 % of the lab's), the
40 compensations, the connected traces and the two starter-like results above, so a change to the model
that breaks the cross-check fails the tests.

## 5. Determinism

The model draws no random numbers: the lab's jitter is replaced by its midpoint, and ties between events at
the same simulated millisecond keep insertion order. The same settings always give the same steps.
