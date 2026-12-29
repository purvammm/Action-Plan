# Lab: Production-readiness review

Module 12 lab, after lesson 12.6 (Start-up time). About 60 minutes. Portfolio project P4. The course app shows the same page under Practice, Labs.

## Goal

On the Friday before the IPL final, Rasoi Rush merged one more branch into `catalogue-service` and `order-service`: the two fixes of the observability lab, an `Idempotency-Key` for checkouts, retries for PaySetu after a flaky week, an index for next week's "my orders" screen, and, so that the demo would start on a colleague's laptop, the PaySetu signing key as a default in `application.properties`. On Monday, before anything reaches match night, the team runs a production-readiness review.

The review uses the ten groups of the course's [production-readiness checklist](#/reference/readiness): Timeouts, Retries, Idempotency, Probes, Logs, Metrics, Traces, Runbooks, Secrets and Safe migrations. Each service has a readiness file with every item of those groups and an empty `Evidence:` line. An item counts only when its evidence points at something a colleague can check: a file and its lines, a runbook section, or a test that passes.

The review is not paperwork: it finds real gaps, and you fix them. Nine of the ten groups have one in at least one service, each from lessons you have done ([4.4](#/learn/m04/l4-4), [5.3](#/learn/m05/l5-3), [10.1](#/learn/m10/l10-1), [11.4](#/learn/m11/l11-4), [11.5](#/learn/m11/l11-5), [11.7](#/learn/m11/l11-7), [12.1](#/learn/m12/l12-1), [12.2](#/learn/m12/l12-2), [12.4](#/learn/m12/l12-4)). The gaps are not marked in the code: finding them is the review. The tests that encode the team's readiness rules are already there, failing, and each fix is a few lines.

**Done when:** `./verify.sh` ends with `PASS`: every item of `readiness/catalogue-service.md` and `readiness/order-service.md` is ticked and links to evidence that exists, and the checks of the ten groups pass.

## Setup

You need JDK 25, Docker and a clone of the course repository; nothing here needs k6 or the observability stack. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system, as in the earlier labs.

```console
$ cd labs/m12-readiness
$ java -version
$ docker compose version
```

| Path | What it is |
|---|---|
| `starter/` | your project: both services with one `./mvnw`, `readiness/` with the two review files, and `runbooks/` |
| `starter/readiness/*.md` | one file per service: 20 items for order-service, 12 for catalogue-service, each with an empty `Evidence:` line |
| `starter/runbooks/README.md` | the runbook index and one complete section, `RasoiServiceDown`, to copy the shape from |
| `solution/` | the reviewed and fixed services, with completed review files and runbooks |
| `compose.yaml` | PostgreSQL 19 with the `catalogue` and `orders` databases, profile `db` |
| `verify.sh`, `verify.ps1` | the checks; `./verify.sh` checks `starter/` and takes about two minutes |

Evidence is written on the item's `Evidence:` line, separated by commas, in three forms. `verify.sh` checks each one:

| Form | Example | Checked |
|---|---|---|
| a file, optionally with lines | `[timeouts](../order-service/src/main/resources/application.properties#L27-L30)` | the file exists and has those lines |
| a heading in a Markdown file | `[runbook](../runbooks/order-service.md#checkoutp99slow)` | the heading exists (GitHub's anchor rules) |
| a test | `` `test:TimeoutTest` `` or `` `test:IdempotencyTest#aRetriedCheckoutReturnsTheSameOrder` `` | it ran in this `./mvnw verify` and passed |

`./mvnw test` starts `postgres:19` with Testcontainers. To use the Compose database instead, run `docker compose --profile db up -d --wait` and `export RR_EXTERNAL_SERVICES=true` before your Maven commands.

## Steps

### Step 1. Run the review checks against the starter

Run the checks once, before you read any code:

```console
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 40645
[FAIL] ./mvnw verify: 31 tests, 14 failed (55 s); first problems:
        ProbesTest.livenessChecksTheProcessOnly:27 [PostgreSQL in the liveness probe] Expecting value to be false but was true
        ProbesTest.readinessWaitsForTheDatabase:33 [PostgreSQL in the readiness probe] Expecting value to be true but was false
        SearchMetricsTest.thirtyDifferentSearchesAddAtMostTwoSeries:36 [rasoi_search_requests_total series after 30 different searches] Expecting actual: 30L to be less than or equal to: 2L
[FAIL] readiness/catalogue-service.md: 0 of 12 items ticked, 12 without evidence
        first: not ticked: Timeouts: A request waits at most 2 s for a database connection, and a query at most 5 s.
[FAIL] readiness/order-service.md: 0 of 20 items ticked, 20 without evidence
        first: not ticked: Timeouts: Calls to catalogue-service and PaySetu have connect and read timeouts, so a dependency that stops answering cannot hold a reques
[FAIL] Timeouts: TimeoutTest failed; missing: spring.http.serviceclient.catalogue.connect-timeout spring.http.serviceclient.catalogue.read-timeout spring.http.serviceclient.paysetu.connect-timeout spring.http.serviceclient.paysetu.read-timeout hikari.connection-timeout(order-service) hikari.connection-timeout(catalogue-service)
[FAIL] Retries: RetryTest failed: a retried collect needs the same Idempotency-Key, and a 4xx must not be retried
[PASS] Idempotency: a retried POST /orders returned the same order, a failed payment was resumed, a request without a key got 400 (IdempotencyTest)
[FAIL] Probes: ProbesTest failed in catalogue-service order-service: liveness must not include db, readiness must
[FAIL] Logs: logging.structured.format.console in both services, and no UPI ID in the logs: LogPrivacyTest failed
[FAIL] Metrics: 30 different searches: 30 rasoi_search_requests_total series: tag by outcome, never by query (SearchMetricsTest failed)
[FAIL] Traces: TracePropagationTest passed; set management.tracing.sampling.probability=${TRACING_SAMPLING_PROBABILITY:0.1} in both services
[FAIL] Runbooks: runbooks/ has no section for: order-service.md#checkoutp99slow order-service.md#highservererrorratio catalogue-service.md#searchp95slow catalogue-service.md#highservererrorratio
[FAIL] Secrets: a PaySetu key in 1 file(s); SecretsTest failed: paysetu.signing-key=${PAYSETU_SIGNING_KEY} with no default
[FAIL] Safe migrations: 4 migrations checked: [V4__index_orders_by_customer.sql: CREATE INDEX without CONCURRENTLY blocks writes while it builds]
FAIL
```

Read the lines from the bottom up: each group that fails names what is missing, and `Idempotency` already passes, because the Friday branch built it carefully (the unique index on `orders.idempotency_key` is created `CONCURRENTLY` in its own migration, `V3`). Fourteen of the 31 tests fail. Now open `starter/readiness/order-service.md` and read its 20 items: they are the questions a reviewer asks, and the failing tests are the team's way of making some of them automatic. Keep the file open; you tick items and add evidence as you go.

### Step 2. Timeouts and retries

Open `order-service/src/main/resources/application.properties`. Neither HTTP service group has a timeout, so a PaySetu that stops answering holds a Tomcat thread for as long as it likes, and HikariCP waits its default 30 s for a connection. Add the timeouts (lessons 10.1 and 12.5):

```properties title="order-service: application.properties"
spring.datasource.hikari.connection-timeout=2000
spring.http.serviceclient.catalogue.connect-timeout=500ms
spring.http.serviceclient.catalogue.read-timeout=1s
spring.http.serviceclient.paysetu.connect-timeout=1s
spring.http.serviceclient.paysetu.read-timeout=2s
```

HikariCP binds `connection-timeout` as milliseconds: `2s` fails at start-up. Give catalogue-service the same 2,000 ms and a query timeout (`spring.jdbc.template.query-timeout=5s`).

Then the retry. `PaySetuClient.collect()` carries `@Retryable(maxRetries = 3)`: every exception, a `401` included, is retried three times, a second apart (the annotation's defaults), and nothing tells PaySetu that the second request is the first one again. If PaySetu creates the collect and its answer is lost, the retry creates a second one, and Meera's UPI app asks her to pay twice. The starter's `RetryTest` shows it:

```text
>> PaySetu answered 503 after creating the collect: 2 requests, keys [, ], collects created: 2, answer PSC-100002
```

Make the retry safe and bounded (lessons 11.4 and 11.5). Send the order reference as PaySetu's `Idempotency-Key`, so a retried collect is the same collect, and retry only what a second attempt can fix:

```java title="PaySetuApi.java and PaySetuClient.java"
    CollectResponse collect(@RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("X-PaySetu-Signature") String signature, @RequestBody String body);

    @Retryable(includes = {HttpServerErrorException.class, ResourceAccessException.class}, maxRetries = 1, delay = 200, jitter = 100)
    CollectResponse collect(String orderRef, long amountPaise, String upiId) {
        ...
        return api.collect(orderRef, sign(body), body);
```

`Pricing.prices()`, the catalogue `GET`, already retries twice with back-off and jitter: a `GET` changes nothing, so it is safe to repeat. Run both tests. Each test prints its finding on a line that starts with `>>`; here, and in the later steps, `...` stands for the Spring and Flyway log lines left out. Recorded in the course build sandbox:

```console
$ ./mvnw -q test -pl order-service -Dtest='TimeoutTest,RetryTest'
...
>> PaySetu answered 503 after creating the collect: 2 requests, keys [RR-PNQ-2027-000901, RR-PNQ-2027-000901], collects created: 1, answer PSC-100001
>> PaySetu hanging for 10 s: the collect failed after 4300 ms, 2 attempts
>> catalogue-service hanging for 10 s: pricing failed after 3282 ms, 3 attempts
```

A hanging PaySetu now costs a checkout about 4 s (2 s, a 200 to 300 ms pause, 2 s) instead of a thread for 10 s or more, and the lost answer produced one collect, not two.

### Step 3. Probes, logs and metrics

**Probes.** Both services put `db` into the liveness group. When PostgreSQL slows down, every pod fails liveness at once and Kubernetes restarts all of them: a slow database becomes an outage (lesson 12.2). In both `application.properties` files:

```properties
management.endpoint.health.group.liveness.include=livenessState
management.endpoint.health.group.readiness.include=readinessState,db
```

**Logs.** `PaySetuClient` logs the whole collect request at `INFO`, and the request contains the customer's UPI ID, which identifies a person (the starter's test run printed it):

```text
10:43:20.685 INFO  in.rasoirush.order.PaySetuClient - PaySetu collect for RR-PNQ-2026-000001: {"merchantId":"RASOIRUSH-PNQ","orderRef":"RR-PNQ-2026-000001","amountPaise":15500,"upiId":"ananya@paysetu"}
```

Delete that line, and log the result in `CheckoutService.requestPayment()` instead, with what support needs and nothing else: order reference, store, amount and collect reference. Add `logging.structured.format.console=ecs` to both services, so each line is one JSON object for the log collector. With tracing, Boot adds the trace and span IDs from the MDC. A line from the fixed order-service, for an order sent with a `traceparent` header, recorded in the course build sandbox:

```json
{"@timestamp":"2026-12-29T10:42:03.719335403Z","log":{"level":"INFO","logger":"in.rasoirush.order.CheckoutService"},"process":{"pid":133,"thread":{"name":"http-nio-18083-exec-4"}},"service":{"name":"order-service","version":"0.1.0-SNAPSHOT"},"message":"order RR-PNQ-2026-000001 at PNQ-BANER: 6000 paise, PaySetu collect PSC-0000001","traceId":"4bf92f3577b34da6a3ce929d0e0e4736","spanId":"e32f691845a584c2","ecs":{"version":"8.11"}}
```

**Metrics.** catalogue-service counts searches with the raw query as a tag, because merchandising wanted to know what customers search for. Every new query is a new time series, and customers type names and phone numbers into search boxes: 30 different searches made 30 series in the starter's `SearchMetricsTest`. Count by a bounded outcome instead (lesson 12.1), and leave "what do customers search for" to an analytics pipeline built for it:

```java title="ProductSearch.java"
        this.hits = Counter.builder("rasoi.search.requests").tag("outcome", "hit").register(registry);
        this.misses = Counter.builder("rasoi.search.requests").tag("outcome", "miss").register(registry);
        ...
        (matches.isEmpty() ? misses : hits).increment();
```

The tests log in plain text (`src/test/resources/logback-test.xml`), so `LogPrivacyTest` can read the checkout line:

```console
$ ./mvnw -q test -Dtest='ProbesTest,LogPrivacyTest,SearchMetricsTest' -Dsurefire.failIfNoSpecifiedTests=false
...
>> 30 different searches: 2 rasoi_search_requests_total series
...
10:38:07.690 INFO  in.rasoirush.order.CheckoutService - order RR-PNQ-2026-000001 at PNQ-BANER: 15500 paise, PaySetu collect PSC-100001
```

### Step 4. Traces and secrets

**Traces.** Propagation already works: `TracePropagationTest` passes, because both service groups are built by Boot from the observed `RestClient.Builder` (lesson 11.7). What does not belong in production is `management.tracing.sampling.probability=1.0`, which the observability lab needed: a span for every request multiplies the cost of the tracing backend. Make it a decision per environment, in both services:

```properties
management.tracing.sampling.probability=${TRACING_SAMPLING_PROBABILITY:0.1}
```

**Secrets.** order-service starts without `PAYSETU_SIGNING_KEY` because the default is the live key: `paysetu.signing-key=${PAYSETU_SIGNING_KEY:psk_live_...}`. Remove the default, so the key comes only from the environment or a mounted secret, and validate it in `PaySetuProperties`. Validation matters because Boot binds a placeholder it cannot resolve as literal text: without it, the service would start and sign every request with the string `${PAYSETU_SIGNING_KEY}`.

```properties
paysetu.signing-key=${PAYSETU_SIGNING_KEY}
```

```java title="PaySetuProperties.java"
@Validated
@ConfigurationProperties("paysetu")
record PaySetuProperties(
        @NotBlank String merchantId,
        @NotBlank @Pattern(regexp = "^(?!\\$\\{).*", message = "is not set: export PAYSETU_SIGNING_KEY") String signingKey) {
}
```

Started without the variable, the fixed order-service refuses to start. With ECS logging on, the failure report is one long JSON line; the empty `--logging.structured.format.console=` turns structured logging off for this one run, so the report is readable. The last lines of the output, recorded in the course build sandbox:

```console
$ ./mvnw -q package -DskipTests -pl order-service
$ java -jar order-service/target/order-service-0.1.0-SNAPSHOT.jar --logging.structured.format.console=
...
***************************
APPLICATION FAILED TO START
***************************

Description:

Binding to target in.rasoirush.order.PaySetuProperties failed:

    Property: paysetu.signingKey
    Value: "${PAYSETU_SIGNING_KEY}"
    Origin: class path resource [application.properties] from order-service-0.1.0-SNAPSHOT.jar - 34:21
    Reason: is not set: export PAYSETU_SIGNING_KEY


Action:

Update your application's configuration
```

To run it yourself, `export PAYSETU_SIGNING_KEY=local-stub-key-not-a-secret` (from `.env.example`). Deleting the line does not undo the leak: Git history, every clone and every CI cache keep the old key. A leaked key is rotated: create a new one, roll it out, revoke the old one. Record that in a `## Key rotation` section of `runbooks/README.md`; the review's last Secrets item links to it.

### Step 5. Safe migrations

`V4__index_orders_by_customer.sql` creates an index with a plain `CREATE INDEX`. On a busy `orders` table that takes a lock that blocks every insert until the index is built: checkouts stop for as long as the build takes. `MigrationLintTest` holds the team's rules (lesson 5.3 and expand-and-contract): indexes `CONCURRENTLY`, alone in their file because `CONCURRENTLY` cannot run in a transaction; `SET lock_timeout` before an `ALTER TABLE`, so a migration that waits for a lock gives up after 5 s instead of queueing every query behind it; no `NOT NULL` column without a default; no renamed or dropped columns while the old release still runs.

```sql title="V4__index_orders_by_customer.sql"
create index concurrently if not exists orders_customer_created on orders (customer, created_at desc);
```

V4 has not been released yet, so changing it is right; a migration that production has applied is never edited. Flyway runs a `CONCURRENTLY` script outside a transaction by itself. It also holds a lock while it migrates, and `spring.flyway.postgresql.transactional-lock=false`, already set for `V3`, makes that a session lock, because `CREATE INDEX CONCURRENTLY` waits for every open transaction, Flyway's own included.

```console
$ ./mvnw -q test -pl order-service -Dtest='MigrationLintTest,SecretsTest'
>> 4 migrations checked: all safe
...
```

The two `WARN ... ConfigurationPropertiesBindException` lines left out come from `SecretsTest`: it binds `PaySetuProperties` with an unset variable and with a blank key on purpose, and expects both to fail.

### Step 6. Two runbooks

Each alert in `labs/infra/obs/rules/rasoi-red.yml` has a `runbook` annotation. Write `runbooks/order-service.md` with the sections `CheckoutP99Slow` and `HighServerErrorRatio`, and `runbooks/catalogue-service.md` with `SearchP95Slow` and `HighServerErrorRatio`. Follow the shape of the `RasoiServiceDown` section in `runbooks/README.md`: what the alert means for customers, what to look at first, the exact commands (the JFR recording and three thread dumps of lesson 12.4 go before any restart), how to mitigate, whom to call. A `## CheckoutP99Slow` heading gets the anchor `#checkoutp99slow`, which is what the evidence links use.

### Step 7. Evidence for every item

Go through both readiness files and give every item its evidence; tick it only when the evidence is there. For lines, `grep -n` finds the numbers:

```console
$ grep -n 'serviceclient.*timeout' order-service/src/main/resources/application.properties
```

A good item has a configuration line and a test where both exist: the line shows what you decided, and the test proves it holds. Some items need no code change: catalogue-service makes no outbound HTTP calls, so its evidence is its dependencies; every catalogue endpoint is a `GET`, so any client may retry it. Writing that down is the point of the review.

### Step 8. Verify

```console
$ cd ..
$ ./verify.sh
```

Every line must be `[PASS]` and the last line `PASS`.

## Expected output

`./verify.sh solution`, recorded in the course build sandbox with PostgreSQL 19.0 provided from outside. On your laptop the first line reads `PostgreSQL 19 started with Docker Compose on port 5432`, and the times differ.

```console
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 53221
[PASS] ./mvnw verify: 31 tests in 2 services, 0 failed (32 s)
[PASS] readiness/catalogue-service.md: 12 of 12 items ticked, each with evidence: 12 file links, 2 runbook sections, 5 passing tests
[PASS] readiness/order-service.md: 20 of 20 items ticked, each with evidence: 22 file links, 4 runbook sections, 11 passing tests
[PASS] Timeouts: PaySetu hanging for 10 s: the collect failed after 4306 ms, 2 attempts; catalogue-service hanging for 10 s: pricing failed after 3324 ms, 3 attempts
[PASS] Retries: PaySetu answered 503 after creating the collect: 2 requests, keys [RR-PNQ-2027-000901, RR-PNQ-2027-000901], collects created: 1, answer PSC-100001; a 401 was not retried
[PASS] Idempotency: a retried POST /orders returned the same order, a failed payment was resumed, a request without a key got 400 (IdempotencyTest)
[PASS] Probes: liveness is the process only and readiness includes PostgreSQL, in both services (ProbesTest)
[PASS] Logs: structured JSON in both services; the checkout log names the order, not the UPI ID (LogPrivacyTest)
[PASS] Metrics: 30 different searches: 2 rasoi_search_requests_total series (SearchMetricsTest)
[PASS] Traces: traceparent reaches catalogue-service (TracePropagationTest); sampling comes from TRACING_SAMPLING_PROBABILITY in both services
[PASS] Runbooks: a section for every alert of both services (CheckoutP99Slow, SearchP95Slow, HighServerErrorRatio, RasoiServiceDown)
[PASS] Secrets: no PaySetu key in the repository; without PAYSETU_SIGNING_KEY order-service refuses to start (SecretsTest)
[PASS] Safe migrations: 4 migrations checked: all safe; Flyway applied them to PostgreSQL in the tests
PASS
```

The same output is in `expected-output.txt`.

## Verify

`./verify.sh` checks `starter/` and `./verify.sh solution` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with `pwsh ./verify.ps1` or `pwsh ./verify.ps1 solution`; in the recorded run it printed the same lines as `verify.sh`.

| Line | What it checks |
|---|---|
| `./mvnw verify` | the build and all 31 tests of both services |
| `readiness/*.md` | every item ticked, and every piece of evidence found: files and line ranges, Markdown headings, tests that passed in this run |
| `Timeouts` | connect and read timeouts for both HTTP groups, HikariCP's connection timeout in both services, and `TimeoutTest` |
| `Retries`, `Idempotency` | `RetryTest` (one collect for a retried request, no retry of a 4xx) and `IdempotencyTest` |
| `Probes`, `Logs`, `Metrics` | `ProbesTest` in both services; structured logs in both and `LogPrivacyTest`; `SearchMetricsTest` |
| `Traces` | `TracePropagationTest`, and sampling from `TRACING_SAMPLING_PROBABILITY` in both services |
| `Runbooks` | the five sections the alerts point at exist |
| `Secrets` | no `psk_live_` key anywhere in the project, the key line without a default, and `SecretsTest` |
| `Safe migrations` | `MigrationLintTest`; the other tests ran every migration on PostgreSQL |

## If it fails

### `Migration checksum mismatch for migration version 4` when you run the tests

You ran the starter's tests against a database that you keep between runs (Compose with `RR_EXTERNAL_SERVICES=true`), so Flyway remembers the old `V4` and refuses the edited one. Changing V4 is right here, because it was never released; start from an empty database with `docker compose --profile db down -v`. In production, a released migration is never edited: you add `V5`.

### `evidence not found: ...application.properties#L27-L30 (the file has 24 lines)`

The lines moved after you added or removed properties, or you counted from the wrong file. Evidence that points at the wrong lines is worse than none, because it convinces a reviewer of something false: run `grep -n` again and update the link. For a heading, the anchor is the heading in lower case with spaces as dashes and punctuation removed: `## Key rotation` becomes `#key-rotation`.

### `RetryTest ... [Idempotency-Key of each attempt] ... ["", ""]`

PaySetu received no key. Check that the `PaySetuApi` method declares `@RequestHeader("Idempotency-Key")` and that `collect()` passes `orderRef` as that argument, not as the signature. If the keys arrive but `collects created` is still 2, the key changes between attempts: it must come from the order, never from `UUID.randomUUID()` inside the retried method.

### `ProbesTest ... [PostgreSQL in the readiness probe] Expecting value to be true`

You removed `db` from liveness but did not add it to readiness. Readiness lists its members explicitly: `management.endpoint.health.group.readiness.include=readinessState,db`.

### `canceling statement due to lock timeout` in `V3` or `V4`

`CREATE INDEX CONCURRENTLY` waited for a transaction to end and `lock_timeout` ran out. In the tests that transaction is Flyway's own: keep `spring.flyway.postgresql.transactional-lock=false`. In production it is a long-running query or an idle transaction on `orders`; find it in `pg_stat_activity` and run the migration again later.

## Clean up

```console
$ docker compose --profile db down -v
$ docker system df
```

`verify.sh` already ends with `docker compose down -v`, and Testcontainers removes its own containers. `./mvnw clean` deletes the build output. If you exported `PAYSETU_SIGNING_KEY` or `RR_EXTERNAL_SERVICES`, `unset` them, so that later labs do not pick them up.

## Reflection

The review found eight gaps in the code and configuration of two services that had passed every functional test, and two runbooks that did not exist. Which three items of this checklist would you turn into automatic checks in CI for every Rasoi Rush service, so that the next review starts from them, and which items can only a person review?
