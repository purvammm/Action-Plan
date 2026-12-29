// Portfolio projects P1 to P4 (course plan, section A9). Each project is built in the labs named
// in its milestones, so the items below describe what those labs really do. Acceptance and
// stretch items follow the plan; resume bullets start from its templates. Numbers in brackets ([N], [X], [Y])
// are filled in by the learner from their own runs.

const P1 = {
  id: 'P1',
  title: 'Catalogue API',
  modules: ['m03', 'm04', 'm07'],
  problem: `Launch week put the Rasoi Rush catalogue API in front of the Android app, the store tablets and two partners, and every evening between 19:00 and 22:00 the reads multiply. Four problems reached the team in the first days: a supplier GSTIN with one wrong character went in unnoticed, the product list showed some items twice while new ones were added, two store managers edited the price of curd at the same time and one edit silently replaced the other, and the new app needed fields that the installed apps must not trip over. Meanwhile the toned-milk page (\`RR-SKU-0042\`) cost three PostgreSQL queries on every view.

The project is \`catalogue-service\` as you finish it in [lab 3](#/learn/m03/lab/lab-m03-catalogue-service), [lab 4](#/learn/m04/lab/lab-m04-catalogue-api) and [lab 7](#/learn/m07/lab/lab-m07-caching): a versioned product API that rejects bad data with errors a client can act on, never loses an edit, evolves without breaking old clients, and stays fast at the evening peak. Every other Rasoi Rush service and app reads from it, which is why its contract and its latency are the first things a reviewer looks at.`,
  features: `- **Validation**: Bean Validation on record DTOs and a \`@Gstin\` constraint that recomputes the GSTIN's check character ([lesson 4.3](#/learn/m04/l4-3)).
- **Errors**: RFC 9457 problem details from one error catalogue, with stable \`type\` URIs and no stack traces ([lesson 4.4](#/learn/m04/l4-4)).
- **Pagination**: a keyset cursor on the stable sort key \`(name, sku)\`, so inserts never duplicate or skip a product ([lesson 4.5](#/learn/m04/l4-5)).
- **Versions**: version 2.0 adds \`packSize\` and \`mrp\` through Framework 7's \`version\` mapping attribute and \`spring.mvc.apiversion.*\`; a request without \`API-Version\` gets 1.0, with \`Deprecation\` and \`Sunset\` headers ([lesson 4.6](#/learn/m04/l4-6)).
- **HTTP concurrency**: a strong \`ETag\` on every product, \`304\` for a matching \`If-None-Match\`, \`412\` for a stale \`If-Match\` and \`428\` when it is missing ([lesson 4.7](#/learn/m04/l4-7)).
- **Caching**: product pages in Redis or Valkey as JSON with a TTL per entry and jitter, eviction after the commit, unknown SKUs remembered for 30 seconds, and a per-key lock so a hundred cold reads make one database load ([module 7](#/learn/m07)).
- **Idempotency**: a price adjustment needs an \`Idempotency-Key\`; a retry gets the first answer again instead of a second price cut ([lesson 7.4](#/learn/m07/l7-4)).
- **Contract**: one OpenAPI document per version from springdoc, linted by Spectral with the house rules and diffed by oasdiff, so a breaking change fails the build.
- **Operations**: a correlation-ID starter of your own, structured JSON logs with a \`correlationId\` on every line, readiness that includes PostgreSQL, and graceful shutdown ([module 3](#/learn/m03)).`,
  stack: ['Java 25', 'Spring Boot 4.2.1', 'Spring MVC', 'PostgreSQL 19', 'Flyway', 'JdbcClient', 'Redis or Valkey 9.2', 'springdoc-openapi 3.3', 'Spectral', 'oasdiff', 'Testcontainers 2', 'k6 2.4'],
  milestones: [
    {
      title: 'catalogue-service with a correlation-ID starter and health groups',
      lab: 'lab-m03-catalogue-service',
      items: [
        'The starter\'s filter reads or creates `X-Correlation-Id`, puts it in the MDC and echoes it in the response',
        'The auto-configuration backs off when a service declares its own filter, and the condition report shows why',
        'Every JSON log line has a `correlationId` (`none` outside requests), and the bearer token appears in 0 lines',
        'Readiness includes `db`: it answers 503 while PostgreSQL is cut off and 200 again without a restart; liveness stays 200',
        'Graceful shutdown lets in-flight requests finish after `SIGTERM`',
        '`./verify.sh` ends with `PASS`',
      ],
    },
    {
      title: 'The catalogue API: validation, keyset pages, ETags and an additive v2',
      lab: 'lab-m04-catalogue-api',
      items: [
        '`@Gstin` recomputes the check character, so a GSTIN with one changed character fails validation',
        '`GET /products` pages with a keyset cursor on `(name, sku)` and never repeats a product while rows are inserted',
        'Reads carry a strong `ETag` and answer `304`; updates need `If-Match` and get `412` when stale, `428` when missing',
        'Version 2.0 adds `packSize` and `mrp`; a request without `API-Version` gets 1.0 with `Deprecation` and `Sunset`',
        'Both OpenAPI documents lint clean with Spectral, and oasdiff reports 0 breaking changes from v1 to v2',
        '`./verify.sh` ends with `PASS` (30 or more tests; the solution has 43)',
      ],
    },
    {
      title: 'Caching the catalogue: product pages, evictions, a stampede shield and idempotency keys',
      lab: 'lab-m07-caching',
      items: [
        'Product pages are cached as JSON with a TTL per entry and jitter; an unknown SKU is remembered for 30 seconds',
        'Every write removes the page it changed, after the commit',
        '100 cold reads of `RR-SKU-0042` at the same moment make 1 database load, through a per-key `SET NX PX` lock',
        'A price adjustment sent twice with one `Idempotency-Key` changes the price once and returns the same answer twice',
        'k6 runs before and after the cache at the same arrival rate, with p95, hit ratio, date and machine written down',
        '`./verify.sh` ends with `PASS`',
      ],
    },
  ],
  acceptance: [
    'The OpenAPI documents of v1 and v2 lint clean with Spectral (warnings count as failures)',
    '30 or more tests pass in `./mvnw verify`',
    'A recorded k6 run shows cached reads at least 5 times faster at p95 than uncached reads at the same arrival rate',
    'The v1 to v2 diff is additive only: oasdiff finds 0 breaking changes',
  ],
  stretch: [
    'Measure the conditional-GET savings: bytes and time saved by `304` answers in a k6 run that sends `If-None-Match`',
    'Add a GraphQL read endpoint for products (Spring for GraphQL) that uses the same service and cache',
  ],
  rubric: [
    {
      criterion: 'API contract and evolution',
      levels: {
        1: 'No OpenAPI document, or one that disagrees with the code. Version 2 renames or removes fields.',
        2: 'The document exists but is neither linted nor diffed, so nothing stops a breaking change. Versioning works on the happy path only.',
        3: 'Both documents are generated from the code, lint clean and are diffed in the build. Version 2 is additive, and a request without a version gets 1.0.',
        4: 'As 3, and you have shown the build rejecting a breaking change. Version 1 announces its end with `Deprecation` and `Sunset`, and the README states the policy.',
      },
    },
    {
      criterion: 'Errors, validation and concurrency',
      levels: {
        1: 'Errors are stack traces or ad hoc JSON. A stale write silently replaces a newer one.',
        2: 'Problem details for some errors; validation checks shapes only. ETags on reads but not on writes.',
        3: 'Every error is an RFC 9457 problem detail from one catalogue. The GSTIN check character is verified. `304`, `412` and `428` behave as specified, with tests.',
        4: 'As 3, and you can justify each status choice (`409`, `412` or `422`) and show a client recovering from a `412` by reading again.',
      },
    },
    {
      criterion: 'Caching correctness',
      levels: {
        1: 'No cache, or a cache that serves an old price after an update.',
        2: 'Reads are cached, but eviction happens before the commit or not at all, and nothing stops a stampede.',
        3: 'Pages have a TTL with jitter and are evicted after the commit; unknown SKUs are cached briefly; 100 cold reads make 1 load.',
        4: 'As 3, and the README says what is not cached and why, and what customers see when Redis is down, shown by a test or a run.',
      },
    },
    {
      criterion: 'Measured performance',
      levels: {
        1: 'No numbers, or numbers without a method.',
        2: 'One k6 run, or before and after runs at different rates or on different days.',
        3: 'Before and after at the same arrival rate with an open model and the warm-up excluded; p95, hit ratio, date and machine recorded; at least 5 times faster at p95.',
        4: 'As 3, with repeated runs and their spread, and an explanation of what the p95 includes and where the remaining time goes.',
      },
    },
    {
      criterion: 'Tests and README',
      levels: {
        1: 'Fewer than 30 tests, or a build that fails from a clean clone.',
        2: '30 or more tests, but the README has no decisions or numbers.',
        3: 'The build is green from a clean clone in CI; the README has the decisions, the contract and the benchmark table.',
        4: 'As 3, and a reviewer can follow the README in 10 minutes and reproduce your results within the spread you state.',
      },
    },
  ],
  publish: `Publish your own code, written from the lab starters, not the course's \`solution/\` folders: interviewers ask about every line. A public GitHub repository named, for example, \`rasoi-rush-catalogue\` works, or the \`catalogue-service\` folder of one \`rasoi-rush\` repository that P2 to P4 extend.

- **README.md** from the template below: the problem, the decisions and their trade-offs, how to run it, the contract and a benchmark table.
- **The OpenAPI documents** \`openapi/catalogue-v1.json\` and \`openapi/catalogue-v2.json\`, the files the build lints, and the oasdiff changelog between them.
- **A diagram** of the request path: gateway, correlation-ID filter, controller, page cache, Valkey and PostgreSQL.
- **The k6 results**: the script and its two result lines (\`before.txt\` and \`after.txt\`) with the date, the machine and the arrival rate.
- **CI**: a GitHub Actions workflow that runs \`./mvnw verify\`, Spectral and oasdiff on every push, so the first resume bullet's "CI-enforced contract" is true.

Before you push, check that no secret is in the repository (commit \`.env.example\`, never \`.env\`), that \`./mvnw verify\` passes from a fresh clone, and that every number in the README comes from your own run. Say that Rasoi Rush is a fictional company and that the numbers were measured on your laptop.`,
  readme: `# catalogue-service: a versioned product API

One paragraph: what the service does, who calls it, and the result you are proudest of, with its number.

Rasoi Rush is a fictional quick-commerce company. The code, the tests and the measurements in this repository are real and reproducible.

## What it does

- GET /products/{sku} and GET /products (keyset pages), API versions 1.0 and 2.0
- PUT /products/{sku} under If-Match (412 when stale, 428 when missing)
- POST /products/{sku}/price-adjustments with an Idempotency-Key
- Errors as RFC 9457 problem details: see docs/errors.md for the catalogue

## Architecture

Diagram: client -> gateway -> catalogue-service (correlation-ID filter, controller, page cache) -> Valkey and PostgreSQL.

## Run it

    ./mvnw verify
    docker compose --profile db --profile cache up -d
    java -jar target/catalogue-service-*.jar

## Decisions

| Decision | Chosen | Rejected | Why |
|---|---|---|---|
| Pagination | keyset on (name, sku) | offset | [your reason] |
| Versioning | API-Version header with Framework 7's version attribute | /v2 in the path | [your reason] |
| Cache | Valkey, JSON, TTL with jitter, evicted after commit | local cache only | [your reason] |
| Stampede | per-key SET NX PX lock | @Cacheable(sync = true) | [your reason] |

## Contract

- openapi/catalogue-v1.json and openapi/catalogue-v2.json lint clean with Spectral [version] and the house rules
- oasdiff v1 to v2: [N] changes, 0 breaking

## Benchmark

| Run | Arrival rate | p95 | p99 | Hit ratio |
|---|---|---|---|---|
| Without the cache | [Z]/s | [X] ms | [ms] | 0 % |
| With the cache | [Z]/s | [Y] ms | [ms] | [%] |

Measured with k6 [version], open model, 20 s warm-up excluded, on [machine: CPU, RAM, OS] on [date].

## Tests

[N] tests: [N] unit, [N] slice, [N] Testcontainers. ./mvnw verify takes [s] on the machine above.

## Limitations

- [What you did not build, what you would change next, and why]
`,
  bullets: [
    'Built a versioned Spring Boot 4 API with [N] endpoints, RFC 9457 errors and a CI-enforced OpenAPI contract.',
    'Cut p95 read latency from [X] ms to [Y] ms at [Z] requests per second with Redis caching.',
    'Shipped version 2 of the product API as an additive change: an automated diff found 0 breaking changes in [N] changes, so installed apps kept working.',
    'Stopped lost price updates with ETags and `If-Match` (412 on a stale write), covered by [N] tests.',
  ],
};

const P2 = {
  id: 'P2',
  title: 'Orders and inventory',
  modules: ['m05', 'm06', 'm08', 'm09'],
  problem: `At 20:00 on Diwali evening the Baner dark store had 50 packs of toned milk and confirmed far more reservations than that, because buyers who read the stock row at the same moment overwrote each other's updates. The same evening the operations dashboard spent 62 SQL statements on one page of 50 orders, and a packer's \`PACKED\` and a support agent's cancellation both got \`200 OK\` while the second silently replaced the first. Three weeks after launch, Rohan changed the number in an order-tracking URL and read Ananya's order, address included, although every endpoint asked for a token.

Orders must never oversell, even when hundreds of customers want the last items; the order list must stay cheap; and each customer may see only their own data. The project is \`inventory-service\` and \`order-service\` as you finish them in [lab 5](#/learn/m05/lab/lab-m05-inventory), [lab 6](#/learn/m06/lab/lab-m06-order-persistence), [lab 8](#/learn/m08/lab/lab-m08-security) and [lab 9](#/learn/m09/lab/lab-m09-testing), with a test suite that proves each of those properties.`,
  features: `- **Reservations under row locks**: \`SELECT ... FOR UPDATE\`, and the check, the insert into \`reservation\` and the update of \`stock.reserved\` in one transaction; a \`SKIP LOCKED\` pick queue for packers as a stretch ([lesson 5.4](#/learn/m05/l5-4)).
- **Sealed states and outcomes**: the sealed \`OrderState\` of the order-rules library ([lab 1](#/learn/m01/lab/lab-m01-order-rules)) and inventory-service's sealed \`ReservationOutcome\`, matched exhaustively in \`switch\`.
- **JPA without surprises**: lazy associations, \`JOIN FETCH\` and batch fetching so a page of 50 orders costs 3 statements, open-in-view off, and the count asserted with datasource-proxy ([lesson 6.3](#/learn/m06/l6-3)).
- **Optimistic locking**: \`@Version\` turns a lost update into a \`409\` problem detail ([lesson 6.6](#/learn/m06/l6-6)).
- **Security**: OAuth 2 resource servers for the Keycloak realm \`rasoi-rush\`, with issuer and audience checks, one rule per endpoint with the \`orders:read\`, \`orders:write\` and \`catalogue:write\` scopes, ownership checks against the token's \`sub\` (the BOLA fix), CORS for the web shop and a locked-down Actuator ([module 8](#/learn/m08)).
- **Tests at every level**: JUnit 6 unit tests, slices with \`MockMvcTester\` and \`@MockitoBean\`, Testcontainers on PostgreSQL 19 under Failsafe, WireMock as PaySetu, a Pact contract with inventory-service, and PIT on the domain module ([module 9](#/learn/m09)).`,
  stack: ['Java 25', 'Spring Boot 4.2.1', 'PostgreSQL 19', 'Flyway', 'JdbcClient', 'Hibernate ORM 7.4', 'Spring Data JPA', 'Spring Security 7.2', 'Keycloak 26.8', 'JUnit 6', 'Testcontainers 2', 'WireMock', 'Pact JVM 4.7', 'PIT'],
  milestones: [
    {
      title: 'inventory-service under row locks',
      lab: 'lab-m05-inventory',
      items: [
        '`StockRepository` locks the stock row with `SELECT ... FOR UPDATE`, and no JVM lock is involved',
        '`reserve()` runs the check, the insert into `reservation` and the update of `stock.reserved` in one transaction',
        '200 buyers on virtual threads against 50 packs: exactly 50 confirmed and 0 oversold, in 10 of 10 runs',
        'The control without the lock oversells in 10 of 10 runs, so the test can fail',
        'Stretch: a `SKIP LOCKED` pick queue in which no packer claims a task twice',
        '`./verify.sh` ends with `PASS`',
      ],
    },
    {
      title: 'order-service persistence',
      lab: 'lab-m06-order-persistence',
      items: [
        'Case 1: the customer is fetched with the orders instead of once per order',
        'Cases 2 and 3: the lines and their products load in batches',
        'Listing 50 orders takes 3 or fewer SQL statements, counted by datasource-proxy with the page complete',
        '`@Version` on `Order`: two concurrent updates end with one `200` and one `409` problem detail, in 5 of 5 forced races',
        'Open-in-view is off and every to-one association is lazy',
        '`./verify.sh` ends with `PASS`',
      ],
    },
    {
      title: 'Securing two services with Keycloak',
      lab: 'lab-m08-security',
      items: [
        'Issuer and audience are validated: expired, wrong-audience, wrong-issuer, edited and unsigned tokens get `401`',
        'One rule per endpoint with `orders:read`, `orders:write` and `catalogue:write`; browsing the catalogue stays public',
        'Ownership through the token\'s `sub`: Rohan gets `404` for Ananya\'s order, and his list holds only his orders',
        'CORS allows the web shop\'s origin and refuses others; the Actuator shows health without details to everyone else',
        'All 25 security tests pass, and the live check with real Keycloak tokens passes',
      ],
    },
    {
      title: 'A test suite for order-service',
      lab: 'lab-m09-testing',
      items: [
        'Unit tests for the domain module with JUnit 6, AssertJ, Mockito, a test-data builder and a fixed `Clock`',
        'Slice tests: `@WebMvcTest` with `MockMvcTester` and `@MockitoBean`, `@JsonTest` and `@RestClientTest`',
        'Testcontainers tests on PostgreSQL 19 with `@ServiceConnection`, run by Failsafe',
        'WireMock plays PaySetu, signed callbacks and a late one included',
        'A Pact contract: order-service records 3 interactions that `inventory-provider` verifies in the same build',
        'PIT kills 70% or more of `order-domain`\'s mutants with the threshold in the build, and the clean build takes under 4 minutes',
      ],
    },
  ],
  acceptance: [
    'Zero oversells across ten runs of a reservation test with 200 concurrent threads',
    'Listing orders takes 3 or fewer SQL queries, asserted by a query-count test',
    '15 or more security tests pass, BOLA among them',
    'Mutation score of 70% or more (PIT) on the domain module',
  ],
  stretch: [
    'A `SERIALIZABLE` variant of the reservation, retried on serialisation failures, with a throughput comparison against the row lock at the same load',
  ],
  rubric: [
    {
      criterion: 'Concurrency proof',
      levels: {
        1: 'No concurrency test, or one that also passes against the unlocked code.',
        2: 'A concurrent test exists, but the race is left to chance, so a wrong version passes some runs.',
        3: 'The race is forced: 0 oversells in 10 of 10 runs with 200 buyers, and the control without the lock fails every run.',
        4: 'As 3, and you can explain the lock in PostgreSQL terms (which row, for how long, who waits) and compare it with `@Version` or `SERIALIZABLE` using numbers.',
      },
    },
    {
      criterion: 'Data access',
      levels: {
        1: 'The order list issues one query per row or more, and open-in-view hides the lazy loading.',
        2: 'Some N+1 cases are fixed, but nothing asserts the statement count.',
        3: 'A page of 50 orders takes 3 or fewer statements, asserted by datasource-proxy; open-in-view is off; conflicting updates get `409`.',
        4: 'As 3, and the README shows the SQL before and after and why each case got batch fetching or `JOIN FETCH`, the fetch-join pagination trap included.',
      },
    },
    {
      criterion: 'Security',
      levels: {
        1: 'Any valid token can read any order.',
        2: 'Scopes are checked, but ownership is not, or the issuer and audience are not validated.',
        3: '15 or more security tests pass, among them BOLA, an expired token and a wrong audience; CORS and the Actuator are locked down.',
        4: 'As 3, the live check with real Keycloak tokens passes, and the README has a table of every endpoint, its rule and the test that proves it.',
      },
    },
    {
      criterion: 'Test suite',
      levels: {
        1: 'Mostly happy-path tests, and the integration tests do not run in the build.',
        2: 'Tests at several levels, but a mutation score below 70% or a build that takes too long to run often.',
        3: 'Unit, slice, Testcontainers, WireMock and contract tests run in `./mvnw verify`; PIT scores 70% or more with the threshold enforced.',
        4: 'As 3, with counts and timings in the README and a short note on what you chose not to test and why.',
      },
    },
    {
      criterion: 'README and story',
      levels: {
        1: 'No README beyond the run command.',
        2: 'A README without the concurrency proof or the ERD.',
        3: 'The README has the concurrency proof, an ERD, the security table, and the test counts and timings.',
        4: 'As 3, and you can tell the Diwali oversell story in two minutes, from symptom to proof, without notes.',
      },
    },
  ],
  publish: `Publish \`inventory-service\` and \`order-service\` as your own code, written from the starters, in one repository or as two folders of your \`rasoi-rush\` repository.

- **README.md** from the template below, with the **concurrency proof**: the test, how it forces the race, and the result of ten runs with and without the lock.
- **An ERD** of the order schema (\`orders\`, \`order_line\`, \`customer\`, \`address\`, \`product\`) and of \`stock\` and \`reservation\`, generated from the Flyway migrations or drawn by hand.
- **A security table**: every endpoint, who may call it, the rule (scope, ownership or public) and the test that proves it.
- **Test counts and timings**: tests per level, the PIT score of the domain module, and how long \`./mvnw verify\` takes on your machine, with the machine named.

Keep Keycloak's realm export and the test signing keys local to the tests; no real client secret goes into the repository.`,
  readme: `# Orders and inventory: no oversells, no leaks

One paragraph: what the two services do, the Diwali oversell and the leaked order, and how you proved both fixed.

Rasoi Rush is a fictional quick-commerce company. The code, the tests and the measurements in this repository are real and reproducible.

## Concurrency proof

- Test: [name of the test], 200 buyers on virtual threads against 50 packs, the race forced by [how]
- With the row lock: [N] of 10 runs exactly 50 confirmed, 0 oversold
- Without the lock (control): [N] of 10 runs oversold

## Data model

ERD: orders, order_line, customer, address, product; stock and reservation.

## Data access

| Query | Before | After | How |
|---|---|---|---|
| List 50 orders | [N] statements | [N] statements | JOIN FETCH for the customer, batch fetching for lines and products |
| Conflicting update | silent overwrite | 409 problem detail | @Version |

## Security

| Endpoint | Who may call it | Rule | Test |
|---|---|---|---|
| GET /orders/{id} | the owner | scope orders:read and sub = customer | [test name] |
| PATCH /orders/{id} | the owner | scope orders:write and sub = customer | [test name] |
| PUT /products/{sku}/price | back office | scope catalogue:write | [test name] |

## Tests

| Level | Tests | Tools |
|---|---|---|
| Unit | [N] | JUnit 6, AssertJ, Mockito |
| Slice | [N] | @WebMvcTest, @JsonTest, @RestClientTest |
| Integration | [N] | Testcontainers (PostgreSQL 19), WireMock |
| Contract | [N] interactions | Pact JVM |

PIT on the domain module: [N]% of mutants killed. ./mvnw verify takes [s] on [machine].

## Run it

    ./mvnw verify
    docker compose --profile db --profile auth up -d

## Limitations

- [What you did not build, what you would change next, and why]
`,
  bullets: [
    'Designed order and inventory services that handled [N] concurrent reservations with zero oversells, proven by automated tests.',
    'Secured services with OAuth2/JWT and object-level authorisation, covered by [N] security tests.',
    'Cut the order-list page from [X] SQL statements to [Y] by fixing three N+1 cases, with the count asserted in the build.',
    'Raised the domain module\'s mutation score from [X]% to [Y]% with a [N]-test suite that runs in under [Z] minutes.',
  ],
};

const P3 = {
  id: 'P3',
  title: 'Event-driven order pipeline',
  modules: ['m10', 'm11'],
  problem: `An order touches stock, payment and notifications, and each hop fails in its own way. On the Saturday the Gachibowli store opened, inventory-service slowed to 30 seconds and order-service, which had no timeouts, stopped every checkout. A week later a redeploy of notification-service during the evening rush lost some SMS and sent others twice, and one malformed record stopped the queue until someone restarted it by hand. Then PaySetu's UPI switch slowed down, every layer retried, and Ananya was charged ₹120 for a ₹60 order.

Nothing may be lost or duplicated. The project is the pipeline you build in [lab 10](#/learn/m10/lab/lab-m10-order-events) and [lab 11](#/learn/m11/lab/lab-m11-saga): order-service, inventory-service, payment-service and notification-service, connected over HTTP and Kafka, proved by an outage drill and a chaos run of 1,000 orders.`,
  features: `- **HTTP interface clients**: \`InventoryClient\` in an \`inventory\` group with explicit connect and read timeouts, and inventory's errors mapped at the boundary ([lessons 10.1](#/learn/m10/l10-1) and [10.2](#/learn/m10/l10-2)).
- **Kafka**: \`OrderPlaced\` keyed by order ID and acknowledged before the \`201\`; at-least-once consumers with back-off, the dead-letter topic \`order-events-dlt\`, and one SMS per event however often Kafka delivers it ([lesson 10.4](#/learn/m10/l10-4)).
- **Outbox and inbox**: the order, its saga row and the event in one transaction; a polling relay that may send a record twice, and consumers that deduplicate ([lesson 11.5](#/learn/m11/l11-5)).
- **An orchestrated saga**: reserve, charge, confirm, or compensate by releasing the stock and refunding a late capture ([lesson 11.6](#/learn/m11/l11-6)).
- **Resilience4j** around the PaySetu call (timeout, retry with jitter, circuit breaker), and an idempotency key on every POST ([lesson 11.4](#/learn/m11/l11-4)).
- **Tracing**: Micrometer Tracing with the OpenTelemetry bridge across HTTP, Kafka and the outbox, so one order is one trace ([lesson 11.7](#/learn/m11/l11-7)).`,
  stack: ['Java 25', 'Spring Boot 4.2.1', 'Spring for Apache Kafka 4.2', 'Apache Kafka 4.4 (KRaft)', 'PostgreSQL 19', 'Resilience4j 2.4', 'Micrometer Tracing', 'OpenTelemetry', 'WireMock', 'Testcontainers 2'],
  milestones: [
    {
      title: 'HTTP interface client and Kafka',
      lab: 'lab-m10-order-events',
      items: [
        '`InventoryClient` is an HTTP interface in the `inventory` group with connect and read timeouts, so a 1 s answer is cut off',
        'Inventory\'s `409` becomes a `409` problem detail and its `503` a `503` with `Retry-After`, and no `OrderPlaced` is sent for either',
        '`OrderPlaced` goes to `order-events` with the order ID as key, acknowledged before the `201`',
        'The consumer retries with back-off and parks a poison message on `order-events-dlt` with its original bytes and headers',
        'One event delivered three times sends one SMS',
        'The 120-second outage drill leaves every order with exactly 1 SMS, and `./verify.sh` ends with `PASS`',
      ],
    },
    {
      title: 'The place-order saga',
      lab: 'lab-m11-saga',
      items: [
        'The order\'s idempotency key travels on to PaySetu, so a retried charge is the same charge',
        'Resilience4j guards the PaySetu call with a timeout, a jittered retry and a circuit breaker, and a decline is not retried',
        'Compensations release the stock and refund a capture that arrives after the order was cancelled',
        'The trace context travels through the outbox, so each order is one connected trace',
        'The chaos run over 1,000 orders passes, and `./verify.sh` ends with `PASS`',
      ],
    },
  ],
  acceptance: [
    'Over 1,000 orders, the chaos script (relay crash, duplicate delivery, payment timeout) leaves no double charge',
    'After the same run, stock is consistent: every store and SKU row agrees with the reservations',
    'Every order is one connected trace',
  ],
  stretch: [
    'A Debezium relay (change data capture) in place of the polling relay',
    'Choreography compared with orchestration for the same saga, in code, failure handling and tracing',
  ],
  rubric: [
    {
      criterion: 'Consistency under failure',
      levels: {
        1: 'Charges or stock drift after a crash or a duplicate.',
        2: 'The happy path is consistent, but some injected faults leave double charges or leaked stock.',
        3: 'Over 1,000 orders under relay crashes, duplicates and payment timeouts: 0 double charges, stock consistent, every order in a final state.',
        4: 'As 3, and for each fault you can name the mechanism that absorbs it (outbox, inbox, idempotency key or compensation) and the test that proves it.',
      },
    },
    {
      criterion: 'Messaging',
      levels: {
        1: 'Events are sent outside the transaction, or a consumer restart loses messages.',
        2: 'At-least-once delivery, but a duplicate causes a second side effect, or a poison message blocks the partition.',
        3: 'Keys by order ID, acknowledged sends, back-off, a dead-letter topic and idempotent consumers; the outage drill loses nothing.',
        4: 'As 3, and the README explains ordering per key, what lands on the dead-letter topic and how an operator replays it.',
      },
    },
    {
      criterion: 'Resilience',
      levels: {
        1: 'No timeouts, and retries at every layer.',
        2: 'Timeouts and retries, but without jitter or a limit, or around calls that are not idempotent.',
        3: 'A timeout on every call, jittered retries only on idempotent calls, a circuit breaker on PaySetu, and declines never retried.',
        4: 'As 3, with the retry amplification worked out across your layers and the breaker\'s state changes shown from a run.',
      },
    },
    {
      criterion: 'Tracing',
      levels: {
        1: 'No traces, or one disconnected trace per service.',
        2: 'HTTP hops are connected, Kafka and the outbox are not.',
        3: 'Every order is one connected trace across HTTP, Kafka and the outbox.',
        4: 'As 3, and you have used a trace to find a planted failure and timed it against a search of the logs alone.',
      },
    },
    {
      criterion: 'README and diagrams',
      levels: {
        1: 'No diagrams.',
        2: 'One sequence diagram of the happy path.',
        3: 'A sequence diagram for each failure, the chaos results and trace screenshots.',
        4: 'As 3, plus an ADR on orchestration versus choreography that a reviewer could disagree with on specific points.',
      },
    },
  ],
  publish: `Publish the four services and the chaos script as your own code, in one repository or as folders of your \`rasoi-rush\` repository.

- **README.md** from the template below.
- **A sequence diagram for each failure**: the happy path, a relay crash after Kafka's acknowledgement, a duplicate delivery, a PaySetu timeout followed by a late capture, and a decline. Mermaid in the README renders on GitHub.
- **Chaos results**: the summary lines of your 1,000-order run (relay crashes, duplicates, timeouts, declines) and the SQL checks that decided them, with date and machine.
- **Trace screenshots**: one order's trace across order-, inventory- and payment-service, the Kafka hop and the outbox included.

Measure the second resume bullet before you use it: plant a failure in one hop, time how long you take to find it from the logs alone, then from the trace, and write both times down.`,
  readme: `# Event-driven order pipeline: nothing lost, nothing charged twice

One paragraph: the double charge, what you built so it cannot happen again, and the chaos result.

Rasoi Rush is a fictional quick-commerce company; PaySetu is a fictional UPI provider played by WireMock. The code, the tests and the measurements are real and reproducible.

## How an order flows

Sequence diagram: client -> order-service (order, saga row and OrderPlaced in one transaction) -> outbox relay -> Kafka -> inventory-service, payment-service (PaySetu), notification-service.

## Failures and what absorbs them

| Failure | What happens | What absorbs it | Test |
|---|---|---|---|
| Relay crashes after Kafka's acknowledgement | the batch is sent again | inbox deduplication | [test name] |
| Duplicate delivery | the same event arrives twice | inbox, idempotency key | [test name] |
| PaySetu times out, captures late | the order was cancelled | refund (compensation) | [test name] |
| Consumer down for [N] s | events wait in Kafka | at-least-once, offsets | [test name] |
| Poison message | cannot be deserialised | dead-letter topic | [test name] |

One sequence diagram per row goes here.

## Chaos results

[N] orders in [s] on [machine], [date]: [N] relay crashes, [N] duplicate deliveries, [N] PaySetu timeouts, [N] declines.
Charged twice: [N]. Stock rows consistent: [N] of [N]. Orders in a final state: [N] of [N]. Connected traces: [N] of [N].

## Tracing

Screenshot: one order's trace across the services, the Kafka hop and the outbox.
Finding a planted failure: [X] minutes from the logs, [Y] minutes from the trace.

## Run it

    ./mvnw verify
    docker compose --profile db --profile kafka up -d

## Decisions

- Orchestration rather than choreography: [your reason]
- Polling relay rather than change data capture: [your reason]

## Limitations

- [What you did not build, what you would change next, and why]
`,
  bullets: [
    'Implemented an outbox and saga that kept [N] orders consistent under injected failures with zero duplicate charges.',
    'Added tracing across [N] services, cutting time to find a failing hop from [X] to [Y] minutes.',
    'Made Kafka consumers idempotent with a dead-letter topic, so a [N]-second consumer outage lost 0 of [X] notifications and sent none twice.',
  ],
};

const P4 = {
  id: 'P4',
  title: 'Capstone: Rasoi Rush commerce platform',
  modules: ['m11', 'm12', 'm13'],
  problem: `The IPL-final evening brings several times the normal traffic, and the release that went out the Friday before carried two bugs that only showed under load. Rasoi Rush now has to run the platform you built as one system: start it with one command, keep checkout fast at a rate you have measured, see what every service is doing, and survive any one service crashing in the middle of the rush without losing an order.

The project is the capstone. [Lab 12](#/learn/m12/lab/lab-m12-observability) adds metrics, images, traces, load tests and start-up measurements; the [production-readiness review](#/learn/m12/lab/lab-m12-readiness) checks every service against the [checklist](#/reference/readiness); and the [capstone lab](#/learn/m13/lab/lab-m13-capstone) integrates the gateway and the five services of P1 to P3 and proves the whole platform fast, observable and recoverable, with the documents that carry the evidence.`,
  features: `- **A gateway with rate limits**: Spring Cloud Gateway 5.1 (server Web MVC) routes the reads and allows 10 orders a minute per customer, with Bucket4j buckets in Valkey ([lesson 11.3](#/learn/m11/l11-3)).
- **Five services, each with its own database**: catalogue, inventory, order, payment and notification, plus the PaySetu stub.
- **The saga** with an outbox and idempotency keys at every hop, from P3.
- **Observability**: RED dashboards in Grafana from Prometheus histograms, traces through the OpenTelemetry Collector to Tempo, structured logs with the trace ID ([lessons 12.1](#/learn/m12/l12-1) and [11.7](#/learn/m11/l11-7)).
- **OCI images**: non-root and layered, heap sized from the container limit, an AOT cache trained at build time; Jib builds them without a Docker daemon in lab 12 ([lesson 12.2](#/learn/m12/l12-2)).
- **Load and chaos scripts**: a k6 open-model script with a warm-up, and a chaos test that kills each service while orders flow, then crashes the relay, duplicates a delivery and times out a payment ([lesson 12.5](#/learn/m12/l12-5)).
- **A production-readiness review**: the ten groups of the checklist, every item linked to evidence, and a runbook section for every alert.
- **Optional**: a Spring AI "recipe to basket" endpoint in catalogue-service behind the feature flag \`rr.features.recipe-basket.enabled\`, kept off the checkout path ([lesson 13.1](#/learn/m13/l13-1)).`,
  stack: ['Java 25', 'Spring Boot 4.2.1', 'Spring Cloud 2026.0.1', 'Spring Cloud Gateway 5.1', 'Apache Kafka 4.4', 'PostgreSQL 19', 'Valkey 9.2', 'Prometheus 3.17', 'Grafana 13.4', 'Tempo 3.1', 'OpenTelemetry Collector', 'Docker Compose', 'k6 2.4', 'Spring AI 2.1 (optional)'],
  milestones: [
    {
      title: 'Images, observability and load',
      lab: 'lab-m12-observability',
      items: [
        'Histogram buckets for `http.server.requests` and a `rasoi.checkout` timer that also times failures, drawn as RED panels',
        'Non-root OCI images with JVM memory flags, built by Jib without a Docker daemon',
        'OTLP traces from both services through the OpenTelemetry Collector to Tempo',
        'Bug 1 found with a JFR recording and fixed, with the search p95 before and after',
        'Bug 2 found with thread dumps and fixed, with the checkout p95 before and after',
        'Three start-up times in `report.md`: plain JVM, AOT cache, and AOT cache with Spring AOT',
      ],
    },
    {
      title: 'Production-readiness review',
      lab: 'lab-m12-readiness',
      items: [
        'Timeouts on every outbound call and on the connection pool; retries only where a repeat is safe, bounded and jittered',
        'A retried `POST /orders` with the same `Idempotency-Key` returns the same order, and PaySetu sees one collect',
        'Liveness is the process only and readiness includes PostgreSQL; logs are JSON without UPI IDs; every metric tag is bounded',
        'No secret in the repository: the service refuses to start without its signing key, and the committed key is rotated',
        'Every migration is safe under traffic: additive changes, `lock_timeout`, indexes built `CONCURRENTLY`',
        'A runbook section for every alert, every checklist item linked to evidence, and `./verify.sh` ends with `PASS`',
      ],
    },
    {
      title: 'Capstone integration',
      lab: 'lab-m13-capstone',
      items: [
        'The gateway routes the reads and rate-limits orders per customer: the 11th order in a minute gets `429`',
        '`compose.yaml` starts all 14 containers with one command, each with a health check where possible, a `mem_limit` and a pinned image',
        'The k6 open-model script with a warm-up holds order-flow p95 under 300 ms at your measured rate',
        'The kill-and-recover loop kills each service while orders flow: none lost, each back within 60 s',
        'The README has its seven sections, with three ADRs and a 3-minute demo script holding your numbers',
        'The demo is recorded and linked from the README',
      ],
    },
  ],
  acceptance: [
    'One command starts the whole stack',
    'Order-flow p95 is under 300 ms at your measured sustainable rate, with the rate and the hardware recorded',
    'Killing any one service loses no orders, and the platform recovers within 60 seconds',
    'A start-up comparison table',
    'A 10-minute pitch',
  ],
  stretch: [
    'Run the platform on a local kind cluster',
    'Run the contract tests in GitHub Actions',
  ],
  rubric: [
    {
      criterion: 'Runs as one system',
      levels: {
        1: 'Services are started one by one, by hand.',
        2: 'One command starts most of the stack, without health checks or memory limits.',
        3: 'One command starts every container with a health check, a `mem_limit` and a pinned image, and the measured memory is published.',
        4: 'As 3, and the stack has been tested on an 8 GB laptop with the documented profiles.',
      },
    },
    {
      criterion: 'Performance evidence',
      levels: {
        1: 'No load test.',
        2: 'A closed-model test, or a p95 without the rate and the hardware.',
        3: 'An open-model k6 run with a warm-up: order-flow p95 under 300 ms at your measured sustainable rate, with rate, hardware and date.',
        4: 'As 3, with the step test that found the sustainable rate and the first bottleneck named with evidence.',
      },
    },
    {
      criterion: 'Recovery',
      levels: {
        1: 'No chaos test.',
        2: 'Services killed by hand, with nothing counted.',
        3: 'Each service killed while orders flow, with 0 orders lost and recovery within 60 s each; relay crash, duplicate delivery and payment timeout pass.',
        4: 'As 3, and you can explain each service\'s recovery time: start-up, readiness and the consumer group rebalancing.',
      },
    },
    {
      criterion: 'Observability and readiness',
      levels: {
        1: 'Logs only.',
        2: 'Dashboards or traces, not both, and no runbooks.',
        3: 'RED dashboards exported as JSON, one trace per order, the readiness checklist complete with evidence, and a runbook section for each alert.',
        4: 'As 3, and in the demo you walk from an alert to the trace to the log line in under two minutes.',
      },
    },
    {
      criterion: 'Story and documents',
      levels: {
        1: 'No README and no pitch.',
        2: 'A README without numbers or decisions.',
        3: 'The README has its seven sections, three ADRs, the start-up table, a 3-minute demo and a 10-minute pitch.',
        4: 'As 3, and the pitch survives three follow-up questions on your decisions, scored 3 or more on the interview rubric.',
      },
    },
  ],
  publish: `This is the repository you link at the top of your resume, so it carries the whole platform and the evidence.

- **README.md** with seven sections: overview, a C4 container diagram, run steps, decisions (the ADRs), test strategy, performance and chaos results, and limitations. The template below follows that order, and the capstone lab's \`solution/README.md\` shows a worked example.
- **Three ADRs** in \`docs/adr/\`, in Michael Nygard's format (status, context, decision, consequences), costs included: for example orchestration rather than choreography, the outbox with a polling relay rather than change data capture, and the AOT cache rather than a native image.
- **A 3-minute demo script** in \`docs/demo-script.md\`, and the recorded demo linked from the README: the running stack, an order, its trace, the load test on the RED dashboard, a service killed while orders flow, and the limitations.
- **Dashboards as JSON** in the repository, so a reviewer can import them into Grafana.
- **The measured memory**: peak use per container under load next to its \`mem_limit\`.

Write every number with its rate, machine and date, and say plainly that the platform runs on your laptop, not in production. The [10-minute pitch](#/learn/m13/l13-4) uses the same numbers.`,
  readme: `# Rasoi Rush commerce platform

One paragraph: a quick-commerce back end you can start with one command, load-test and break on purpose, and the three numbers that prove it (p95 at your rate, orders lost when a service is killed, start-up saving).

Rasoi Rush is a fictional company; PaySetu is a fictional UPI provider played by WireMock. The code, the measurements and the failures are real and reproducible from this repository, on a laptop, not in production.

## Overview

| Piece | What it does |
|---|---|
| gateway | routes, rate limit of [N] orders a minute per customer (Valkey) |
| catalogue-service | products and prices, cached in Valkey |
| inventory-service | stock per store and SKU, reservations |
| order-service | saga orchestrator, outbox and relay |
| payment-service | UPI collect through PaySetu with an idempotency key |
| notification-service | one SMS per event, dead-letter topic |

## Architecture

C4 container diagram (Mermaid): solid arrows for calls, dashed arrows for events.

## Run it

    cp .env.example .env
    docker compose --profile "*" up -d --wait --build
    ./verify.sh

Memory: [N] MB of mem_limits in total; peak [N] MB under load. On an 8 GB laptop leave out the obs profile.

## Decisions

- ADR 0001: [title], docs/adr/0001-[name].md
- ADR 0002: [title], docs/adr/0002-[name].md
- ADR 0003: [title], docs/adr/0003-[name].md

## Test strategy

| Level | What it proves | Count |
|---|---|---|
| Unit and slice | rules and web layer of each service | [N] |
| Testcontainers | SQL, Kafka and Valkey behaviour | [N] |
| System | saga, trace, rate limit, load, chaos, ledger | [N] |

## Results

#### Performance

Order-flow p95 [Y] ms and p99 [ms] at [X] orders per second (open model, [s] warm-up), on [machine: CPU, RAM, OS], [date]. Sustainable rate found by a step test: [X]/s.

#### Chaos

| Fault | Orders | Lost | Charged twice | Recovery |
|---|---|---|---|---|
| Each service killed in turn | [N] | [N] | [N] | [s] to [s] |
| Relay crash | [N] | [N] | [N] | n/a |
| Duplicate delivery | [N] | [N] | [N] | n/a |
| PaySetu timeout | [N] | [N] | [N] | n/a |

#### Start-up

| Service | Plain JVM | AOT cache | Saving |
|---|---|---|---|
| [service] | [A] s | [B] s | [%] |

## Limitations

- [What is not production-grade, what you would do next, and why]
`,
  bullets: [
    'Built a [N]-service Spring Boot 4 platform with a gateway, saga, outbox and full observability, sustaining [X] requests per second at p95 [Y] ms.',
    'Reduced start-up from [A] s to [B] s with [AOT cache or native image], with trade-offs recorded in ADRs.',
    'Proved recovery by killing each of [N] services under load: 0 orders lost, every service back within [X] s.',
  ],
};

export default [P1, P2, P3, P4];
