# Production-readiness review: catalogue-service

catalogue-service answers product lookups and search from an in-memory copy of the catalogue, which it reads from PostgreSQL at start-up.

Reviewer: ___
Date: ___

Mark an item `[x]` only when its `Evidence:` line points at something a colleague can check:

- a file, optionally with lines: `[label](../order-service/src/main/resources/application.properties#L20-L23)`
- a heading in a Markdown file: `[label](../runbooks/order-service.md#checkoutp99slow)`
- a test that passes in `./mvnw verify`: `` `test:TimeoutTest` `` or `` `test:IdempotencyTest#aRetriedCheckoutReturnsTheSameOrder` ``

The ten groups are those of the course's production-readiness checklist.

## 1. Timeouts

- [ ] A request waits at most 2 s for a database connection, and a query at most 5 s.
  Evidence:
- [ ] catalogue-service makes no outbound HTTP calls, so it needs no client timeouts.
  Evidence:

## 2. Retries

- [ ] Clients may retry every endpoint: all of them are `GET` and change nothing.
  Evidence:

## 3. Idempotency

- [ ] The same request gives the same answer until the next start: the catalogue snapshot is immutable once loaded.
  Evidence:

## 4. Probes

- [ ] Liveness checks the process only; readiness includes PostgreSQL, and Boot reports ready only after the catalogue has loaded.
  Evidence:

## 5. Logs

- [ ] Logs are structured JSON with the trace ID, and search queries are not logged (customers type names and phone numbers).
  Evidence:

## 6. Metrics

- [ ] RED for every endpoint from histogram buckets with SLO edges at 50 ms and 300 ms.
  Evidence:
- [ ] Every tag is bounded: search requests are counted by `outcome` (hit or miss), never by query.
  Evidence:

## 7. Traces

- [ ] Server spans continue the caller's trace and go to the OpenTelemetry Collector; the sampling rate is set per environment.
  Evidence:

## 8. Runbooks

- [ ] `SearchP95Slow` and `HighServerErrorRatio` have runbook sections for catalogue-service.
  Evidence:

## 9. Secrets

- [ ] No production secret in the repository: the only password default is the throwaway local one; production sets `SPRING_DATASOURCE_PASSWORD`.
  Evidence:

## 10. Safe migrations

- [ ] The two migrations create the table and load the catalogue once; nothing alters a table that serves traffic.
  Evidence:
