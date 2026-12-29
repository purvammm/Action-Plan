# Production-readiness review: order-service

order-service takes the order: `POST /orders` prices the basket at catalogue-service, stores it in PostgreSQL and asks PaySetu to collect the UPI payment.

Reviewer: ___
Date: ___

Mark an item `[x]` only when its `Evidence:` line points at something a colleague can check:

- a file, optionally with lines: `[label](../order-service/src/main/resources/application.properties#L20-L23)`
- a heading in a Markdown file: `[label](../runbooks/order-service.md#checkoutp99slow)`
- a test that passes in `./mvnw verify`: `` `test:TimeoutTest` `` or `` `test:IdempotencyTest#aRetriedCheckoutReturnsTheSameOrder` ``

The ten groups are those of the course's production-readiness checklist.

## 1. Timeouts

- [ ] Calls to catalogue-service and PaySetu have connect and read timeouts, so a dependency that stops answering cannot hold a request thread for ever.
  Evidence:
- [ ] A request waits at most 2 s for a database connection.
  Evidence:

## 2. Retries

- [ ] Only calls that are safe to repeat are retried: the catalogue GET, and the PaySetu collect because it carries an idempotency key. A 4xx is never retried.
  Evidence:
- [ ] Retries are bounded and spread out: at most 2 for the catalogue and 1 for PaySetu, with back-off and jitter.
  Evidence:

## 3. Idempotency

- [ ] A client that retries `POST /orders` with the same `Idempotency-Key` gets the same order, and PaySetu sees one collect.
  Evidence:
- [ ] The database enforces it: a unique index on `orders.idempotency_key`, built without blocking writes.
  Evidence:

## 4. Probes

- [ ] Liveness checks the process only; readiness includes PostgreSQL.
  Evidence:
- [ ] Graceful shutdown lets running checkouts finish after `SIGTERM`.
  Evidence:

## 5. Logs

- [ ] Logs are structured JSON with the trace ID of the request.
  Evidence:
- [ ] No personal data or secrets in logs: order references and amounts, never UPI IDs, signatures or keys.
  Evidence:

## 6. Metrics

- [ ] RED for every endpoint from histogram buckets, and the checkout timer with an `outcome` tag that also times failures.
  Evidence:
- [ ] Every tag is bounded: store (four dark stores) and outcome, no order or customer IDs.
  Evidence:

## 7. Traces

- [ ] Every outgoing call carries `traceparent`, so one order is one trace across services.
  Evidence:
- [ ] Spans go to the OpenTelemetry Collector, and the sampling rate is set per environment.
  Evidence:

## 8. Runbooks

- [ ] `CheckoutP99Slow` has a runbook section: what it means, what to look at, the commands, how to mitigate, whom to call.
  Evidence:
- [ ] `HighServerErrorRatio` and `RasoiServiceDown` have runbook sections for order-service.
  Evidence:

## 9. Secrets

- [ ] No secret in the repository: the PaySetu signing key comes from the environment, and the service refuses to start without it.
  Evidence:
- [ ] The key that was committed on Friday is rotated at PaySetu, because Git history keeps it.
  Evidence:

## 10. Safe migrations

- [ ] Every migration can run while the previous release serves checkouts: additive changes, `lock_timeout`, indexes built `CONCURRENTLY`.
  Evidence:
- [ ] Flyway applies them all to PostgreSQL 19 in the test run, with a session-level lock so `CONCURRENTLY` can finish.
  Evidence:
