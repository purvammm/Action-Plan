# Production-readiness review: catalogue-service

catalogue-service answers product lookups and search from an in-memory copy of the catalogue, which it reads from PostgreSQL at start-up.

Reviewer: the course solution
Date: 2026-12-29

Mark an item `[x]` only when its `Evidence:` line points at something a colleague can check:

- a file, optionally with lines: `[label](../order-service/src/main/resources/application.properties#L20-L23)`
- a heading in a Markdown file: `[label](../runbooks/order-service.md#checkoutp99slow)`
- a test that passes in `./mvnw verify`: `` `test:TimeoutTest` `` or `` `test:IdempotencyTest#aRetriedCheckoutReturnsTheSameOrder` ``

The ten groups are those of the course's production-readiness checklist.

## 1. Timeouts

- [x] A request waits at most 2 s for a database connection, and a query at most 5 s.
  Evidence: [HikariCP and JdbcClient](../catalogue-service/src/main/resources/application.properties#L13-L14)
- [x] catalogue-service makes no outbound HTTP calls, so it needs no client timeouts.
  Evidence: [dependencies](../catalogue-service/pom.xml#L21-L52)

## 2. Retries

- [x] Clients may retry every endpoint: all of them are `GET` and change nothing.
  Evidence: [CatalogueController](../catalogue-service/src/main/java/in/rasoirush/catalogue/CatalogueController.java#L26-L37)

## 3. Idempotency

- [x] The same request gives the same answer until the next start: the catalogue snapshot is immutable once loaded.
  Evidence: [CatalogueSnapshot](../catalogue-service/src/main/java/in/rasoirush/catalogue/CatalogueSnapshot.java#L34-L37), `test:CatalogueApiTest`

## 4. Probes

- [x] Liveness checks the process only; readiness includes PostgreSQL, and Boot reports ready only after the catalogue has loaded.
  Evidence: [health groups](../catalogue-service/src/main/resources/application.properties#L25-L26), `test:ProbesTest`

## 5. Logs

- [x] Logs are structured JSON with the trace ID, and search queries are not logged (customers type names and phone numbers).
  Evidence: [structured logs](../catalogue-service/src/main/resources/application.properties#L18)

## 6. Metrics

- [x] RED for every endpoint from histogram buckets with SLO edges at 50 ms and 300 ms.
  Evidence: [histograms](../catalogue-service/src/main/resources/application.properties#L30-L33), `test:CatalogueApiTest#prometheusScrapeHasHistogramBuckets`
- [x] Every tag is bounded: search requests are counted by `outcome` (hit or miss), never by query.
  Evidence: [ProductSearch](../catalogue-service/src/main/java/in/rasoirush/catalogue/ProductSearch.java#L21-L22), `test:SearchMetricsTest`

## 7. Traces

- [x] Server spans continue the caller's trace and go to the OpenTelemetry Collector; the sampling rate is set per environment.
  Evidence: [OTLP and sampling](../catalogue-service/src/main/resources/application.properties#L36-L39)

## 8. Runbooks

- [x] `SearchP95Slow` and `HighServerErrorRatio` have runbook sections for catalogue-service.
  Evidence: [SearchP95Slow](../runbooks/catalogue-service.md#searchp95slow), [HighServerErrorRatio](../runbooks/catalogue-service.md#highservererrorratio)

## 9. Secrets

- [x] No production secret in the repository: the only password default is the throwaway local one; production sets `SPRING_DATASOURCE_PASSWORD`.
  Evidence: [datasource](../catalogue-service/src/main/resources/application.properties#L7-L9)

## 10. Safe migrations

- [x] The two migrations create the table and load the catalogue once; nothing alters a table that serves traffic.
  Evidence: [V1](../catalogue-service/src/main/resources/db/migration/V1__create_product.sql), [V2](../catalogue-service/src/main/resources/db/migration/V2__seed_catalogue.sql), `test:CatalogueApiTest`
