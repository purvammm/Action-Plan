# Production-readiness review: order-service

order-service takes the order: `POST /orders` prices the basket at catalogue-service, stores it in PostgreSQL and asks PaySetu to collect the UPI payment.

Reviewer: the course solution
Date: 2026-12-29

Mark an item `[x]` only when its `Evidence:` line points at something a colleague can check:

- a file, optionally with lines: `[label](../order-service/src/main/resources/application.properties#L20-L23)`
- a heading in a Markdown file: `[label](../runbooks/order-service.md#checkoutp99slow)`
- a test that passes in `./mvnw verify`: `` `test:TimeoutTest` `` or `` `test:IdempotencyTest#aRetriedCheckoutReturnsTheSameOrder` ``

The ten groups are those of the course's production-readiness checklist.

## 1. Timeouts

- [x] Calls to catalogue-service and PaySetu have connect and read timeouts, so a dependency that stops answering cannot hold a request thread for ever.
  Evidence: [timeouts](../order-service/src/main/resources/application.properties#L27-L30), `test:TimeoutTest`
- [x] A request waits at most 2 s for a database connection.
  Evidence: [HikariCP](../order-service/src/main/resources/application.properties#L13)

## 2. Retries

- [x] Only calls that are safe to repeat are retried: the catalogue GET, and the PaySetu collect because it carries an idempotency key. A 4xx is never retried.
  Evidence: [Pricing](../order-service/src/main/java/in/rasoirush/order/Pricing.java#L22), [PaySetuClient](../order-service/src/main/java/in/rasoirush/order/PaySetuClient.java#L40), `test:RetryTest`
- [x] Retries are bounded and spread out: at most 2 for the catalogue and 1 for PaySetu, with back-off and jitter.
  Evidence: [Pricing](../order-service/src/main/java/in/rasoirush/order/Pricing.java#L21-L23), [PaySetuClient](../order-service/src/main/java/in/rasoirush/order/PaySetuClient.java#L40)

## 3. Idempotency

- [x] A client that retries `POST /orders` with the same `Idempotency-Key` gets the same order, and PaySetu sees one collect.
  Evidence: [CheckoutService](../order-service/src/main/java/in/rasoirush/order/CheckoutService.java#L38-L41), `test:IdempotencyTest`
- [x] The database enforces it: a unique index on `orders.idempotency_key`, built without blocking writes.
  Evidence: [V3](../order-service/src/main/resources/db/migration/V3__index_idempotency_key.sql), `test:IdempotencyTest#aRetriedCheckoutReturnsTheSameOrder`

## 4. Probes

- [x] Liveness checks the process only; readiness includes PostgreSQL.
  Evidence: [health groups](../order-service/src/main/resources/application.properties#L41-L42), `test:ProbesTest`
- [x] Graceful shutdown lets running checkouts finish after `SIGTERM`.
  Evidence: [shutdown phase](../order-service/src/main/resources/application.properties#L44)

## 5. Logs

- [x] Logs are structured JSON with the trace ID of the request.
  Evidence: [structured logs](../order-service/src/main/resources/application.properties#L20)
- [x] No personal data or secrets in logs: order references and amounts, never UPI IDs, signatures or keys.
  Evidence: [the checkout log line](../order-service/src/main/java/in/rasoirush/order/CheckoutService.java#L85), `test:LogPrivacyTest`

## 6. Metrics

- [x] RED for every endpoint from histogram buckets, and the checkout timer with an `outcome` tag that also times failures.
  Evidence: [histograms](../order-service/src/main/resources/application.properties#L47), [rasoi.checkout](../order-service/src/main/java/in/rasoirush/order/CheckoutService.java#L69-L77), `test:CheckoutApiTest#checkoutTimerHasBucketsAndAnOutcomeForFailuresToo`
- [x] Every tag is bounded: store (four dark stores) and outcome, no order or customer IDs.
  Evidence: [PlaceOrder](../order-service/src/main/java/in/rasoirush/order/PlaceOrder.java#L16)

## 7. Traces

- [x] Every outgoing call carries `traceparent`, so one order is one trace across services.
  Evidence: [HTTP service groups](../order-service/src/main/java/in/rasoirush/order/HttpClientsConfig.java#L8), `test:TracePropagationTest`
- [x] Spans go to the OpenTelemetry Collector, and the sampling rate is set per environment.
  Evidence: [OTLP and sampling](../order-service/src/main/resources/application.properties#L53-L56)

## 8. Runbooks

- [x] `CheckoutP99Slow` has a runbook section: what it means, what to look at, the commands, how to mitigate, whom to call.
  Evidence: [CheckoutP99Slow](../runbooks/order-service.md#checkoutp99slow)
- [x] `HighServerErrorRatio` and `RasoiServiceDown` have runbook sections for order-service.
  Evidence: [HighServerErrorRatio](../runbooks/order-service.md#highservererrorratio), [RasoiServiceDown](../runbooks/README.md#rasoiservicedown)

## 9. Secrets

- [x] No secret in the repository: the PaySetu signing key comes from the environment, and the service refuses to start without it.
  Evidence: [signing key](../order-service/src/main/resources/application.properties#L34), [PaySetuProperties](../order-service/src/main/java/in/rasoirush/order/PaySetuProperties.java#L13-L17), `test:SecretsTest`
- [x] The key that was committed on Friday is rotated at PaySetu, because Git history keeps it.
  Evidence: [rotation record](../runbooks/README.md#key-rotation)

## 10. Safe migrations

- [x] Every migration can run while the previous release serves checkouts: additive changes, `lock_timeout`, indexes built `CONCURRENTLY`.
  Evidence: [V2](../order-service/src/main/resources/db/migration/V2__add_idempotency_key.sql), [V4](../order-service/src/main/resources/db/migration/V4__index_orders_by_customer.sql), `test:MigrationLintTest`
- [x] Flyway applies them all to PostgreSQL 19 in the test run, with a session-level lock so `CONCURRENTLY` can finish.
  Evidence: [Flyway lock](../order-service/src/main/resources/application.properties#L17), `test:CheckoutApiTest`
