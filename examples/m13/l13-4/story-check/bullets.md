# Resume bullets (model, each tied to evidence in the capstone repository)

- Built a five-service Spring Boot 4.2 platform on Java 25 with a gateway, an orchestrated saga, a transactional outbox and end-to-end tracing, started with one Compose command. (evidence: README.md#run)
- Prevented overselling under 200 concurrent reservations, with 0 oversells in 10 runs, by moving the stock check into one conditional update. (evidence: labs/m05-inventory/report.md)
- Cut the order-history page from 14 SQL statements to 1 with a fetch join, guarded by a query-count test. (evidence: labs/m06-order-persistence/report.md)
- Reduced cold-cache database loads for the hottest product from 100 to 1 per 100 concurrent requests with a per-key Valkey lock. (evidence: docs/benchmarks/cache.md)
- Eliminated duplicate UPI charges in chaos tests over 1,000 orders with end-to-end idempotency keys, one retry layer and an outbox. (evidence: labs/m11-saga/chaos-report.md)
- Cut service start-up from 2.22 s to 0.89 s with the JDK 25 AOT cache and Spring AOT, and recorded the native-image trade-off in an ADR. (evidence: docs/adr/0007-startup.md)
- Diagnosed a release that doubled checkout p99 from 85 ms to 163 ms using pool metrics and thread dumps, then added an alert and a CI load test. (evidence: docs/incidents/release-42.md)
