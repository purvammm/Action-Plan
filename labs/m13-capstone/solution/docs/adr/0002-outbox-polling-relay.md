# 0002. Publish order events through a transactional outbox with a polling relay

## Status

Accepted, 29 December 2026.

## Context

`notification-service` must send exactly one SMS for each order event, and no event may be lost. Writing the order to PostgreSQL and then sending to Kafka is a dual write: a crash between the two loses the event, and sending first can announce an order that later rolls back. The events must also carry the order's trace, so one order stays one trace.

The options were a transactional outbox with a polling relay, an outbox read by change data capture (Debezium), and Spring Modulith's event publication registry.

## Decision

Events are rows in `order-service`'s `outbox` table, written in the same transaction as the state change they describe (`OrderPlaced` with the order; `OrderConfirmed` or `OrderCancelled` with the saga's last transition). The row stores the request's `traceparent`. A relay polls every 200 ms, takes up to 100 rows with `FOR UPDATE SKIP LOCKED`, sends them keyed by order ID with `event-id`, `event-type` and `traceparent` headers, waits for Kafka's acknowledgement, and only then marks them published. `notification-service` deduplicates on the event ID in its own inbox table.

## Consequences

- An event is published if, and only if, its state change committed. The ledger check found every one of 10,294 events sent as exactly one SMS.
- A crash after the acknowledgement publishes the batch again. In the relay-crash test, 3 events were published twice and still produced one SMS each, so every consumer must deduplicate.
- The relay adds a query every 200 ms and up to a fraction of a second of delay; the `rasoi_outbox_pending` gauge shows the backlog.
- A second instance of `order-service` relays safely, because `SKIP LOCKED` gives each relay different rows.
- This would change if event volume made polling expensive or the delay mattered: then CDC with Debezium reads the write-ahead log instead.
