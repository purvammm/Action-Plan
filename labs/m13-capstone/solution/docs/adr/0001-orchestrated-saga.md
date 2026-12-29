# 0001. Orchestrate the place-order saga in order-service

## Status

Accepted, 29 December 2026.

## Context

Placing an order touches three services that own their data: `inventory-service` reserves stock, `payment-service` collects a UPI payment through PaySetu, and `order-service` owns the order. There is no distributed transaction across their databases, and two-phase commit would hold locks while PaySetu takes seconds to answer. The flow must survive any one service being down, PaySetu answering late, and every message arriving twice. Support staff need to see where each order is, and compensations must run in a known order: release the stock, then refund the payment.

The options were choreography, where each service reacts to the previous one's events, and orchestration, where one component runs a state machine and sends commands.

## Decision

`order-service` orchestrates. `PlaceOrderSaga` keeps one row per order in the `saga` table: the state (`STARTED`, `STOCK_RESERVED`, `PAYMENT_PENDING`, `COMPLETED`, `COMPENSATING`, `CANCELLED`, `REFUNDED`), a retry time that doubles as a lease, and a two-minute deadline. Every transition is a conditional update (`where state = :expected`), so a duplicate driver or a stale retry changes nothing. Remote calls happen outside database transactions. Every command is idempotent per order ID: a reservation is keyed by the order, and the order ID is the payment's `Idempotency-Key` at `payment-service` and at PaySetu. A request drives its saga immediately and answers 201; if a step cannot answer, it answers 202 and `SagaRetrier` finishes the saga in the background.

## Consequences

- One query answers "where is order RR-PNQ-2026-000123?", and a stuck saga is a row past its deadline.
- In the chaos test, each of the six services was killed while 10 orders a second flowed: 619 orders, 0 lost, recovery within 11.2 s. A payment timeout was charged once.
- `order-service` is one more component with logic to build, test and operate, and the other services depend on its commands.
- The saga code is hand-written; with many more steps or long waits, a workflow engine such as Temporal would pay for itself.
- This would change if the flow had two steps owned by separate teams: choreography would keep them independent.
