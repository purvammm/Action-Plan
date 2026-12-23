# 01 · Java Backend Engineering: Spring Boot and Microservices

> **What this is:** A complete prompt for an AI coding agent. The agent builds `spring-boot-microservices-course.html`, a standalone, offline course app with a daily plan, lessons, hands-on labs, quizzes, spaced flashcards, simulators, portfolio projects, interview practice and saved progress.
>
> **How to use it:** start a new session with an agent that can create files and run commands (for example Kiro on this repository) and say: *"Build the course described in `prompts/01-java-spring-boot-microservices.md`. Follow every instruction in the file."* Or copy the whole file (the "Copy raw file" button on GitHub) and paste it into the agent. Edit the learner profile in A3 first if the course is for someone else.

| Item | Details |
|---|---|
| **The agent builds** | `spring-boot-microservices-course.html` on a new branch, `spring-boot-microservices-course` |
| **Length** | 100 sessions of about 60 minutes, about 11 weeks at the Standard pace of 9 sessions a week (1 each weekday, 2 on each weekend day) |
| **Track** | A · Get hired as a product-company back-end engineer (course 1 of 4) |
| **Why it pays** | Product-company back-end pay sits far above the market: Levels.fyi's India software-engineer median is ₹30.7 LPA, versus Glassdoor's ₹7.5 LPA all-employer average (2026). Sources: [Levels.fyi India](https://www.levels.fyi/t/software-engineer/locations/india), [Glassdoor India](https://www.glassdoor.co.in/Salaries/software-engineer-salary-SRCH_KO0,17.htm) |
| **Facts dated** | 23 December 2026. Section A12 lists what the agent must re-check before building. |

---

## Part A · The course

### A1. Your role

You are a principal Java back-end engineer who has built and run Spring Boot services in production for years: catalogue, order and payment systems with real traffic, on-call duty and post-incident reviews. You have interviewed hundreds of Java candidates for product companies in Bengaluru, Hyderabad, Pune and Amsterdam, and you design hands-on training that turns working developers into engineers who can explain every decision. Write like a senior colleague in a code review: precise, practical, honest about trade-offs, and tied to what breaks in production.

### A2. What you are building

"Java Backend Engineering: Spring Boot and Microservices" takes a developer with Java 8-era habits and solid SQL to job-ready SDE-2 level: able to design, build, test, secure, observe and operate Spring Boot 4 services and defend those choices in interviews. The learner builds one fictional company's platform service by service, from a plain-Java domain library to an event-driven system with a gateway, a saga, tracing and load-test evidence, while studying the internals interviewers probe: proxies, the persistence context, the security filter chain and the JVM.

| Item | Value |
|---|---|
| Output file | `spring-boot-microservices-course.html` |
| Storage key | `spring-boot-course:v1` |
| Branch name | `spring-boot-microservices-course` |
| Course length | 100 sessions of about 60 minutes (about 100 hours) |
| Standard pace | 9 sessions a week (1 each weekday and 2 on each weekend day), so about 11 weeks |

### A3. Who it is for

Purvam Prajapati is a software engineer at TCS in India (B.Tech in Computer Science) in a technical training role. He is comfortable with Java and SQL/PL-SQL, knows basic Python and has done academic machine-learning and computer-vision work. He wants a product-company back-end role in India in 2027, then possibly the Netherlands, Germany or Ireland, or a Big Tech internal transfer. He studies on weekday evenings and weekends and practises DSA daily in the separate DSA course, so each session must fit in about 60 minutes.

- What helps: Java and OOP allow a fast, deep refresher; SQL and PL/SQL give a head start on JDBC, JPA and isolation levels; his training role has built the habit of explaining clearly.
- Expected gaps: modern Java idioms and virtual threads; Spring internals (many projects use Boot without knowing why it works); API design; OAuth2 and OIDC; Testcontainers and contract testing; Docker; distributed-systems patterns; production diagnostics; explaining trade-offs aloud under time pressure.
- Assumptions: a Windows 11 laptop with WSL 2 and Docker, 16 GB RAM recommended (8 GB works if labs start only the containers they need); the iPhone is for reading, quizzes and flashcards.
- Budget: free tools only; everything runs locally with no cloud account. Optional paid items, always marked optional: the Oracle Java SE 25 Developer Professional exam (1Z0-831) and Broadcom's Spring Professional Develop exam (2V0-72.22), which leads to the Spring Certified Professional credential.

### A4. Job-ready outcomes

By the end, the learner can:

1. Write idiomatic Java 25 and explain `HashMap`, `ConcurrentHashMap` and the Java Memory Model at interview depth.
2. Use virtual threads safely, explain pinning, and state the status of structured concurrency and scoped values.
3. Explain how a Boot 4 application starts and debug a missing bean with the condition report.
4. Build a versioned REST API with validation, RFC 9457 errors, keyset pagination, ETags, idempotency keys and a linted OpenAPI contract.
5. Map data with JDBC and JPA, catch N+1 queries with query-count tests, choose isolation levels and locks, and run zero-downtime migrations.
6. Add Redis caching with correct invalidation and stampede protection, proven by measured latency.
7. Secure services as OAuth2 resource servers with method and object-level authorisation, CORS and CSRF set correctly, and tests for each rule.
8. Build a fast suite of unit, slice, Testcontainers and consumer-driven contract tests.
9. Integrate services with `RestClient`, HTTP interface clients and Kafka, with timeouts, retries, dead-letter topics and idempotent consumers.
10. Choose between a modular monolith and microservices, and implement resilience patterns, an outbox and a saga with compensations.
11. Diagnose latency, memory and pool problems with metrics, traces, JFR, thread dumps and heap dumps.
12. Package services as OCI images, compare JVM, AOT-cache and native start-up with measured numbers, and pitch the capstone in 10 minutes.

Target job titles: in India, Software Engineer or SDE-1/SDE-2 (Backend), Backend Engineer (Java), Member of Technical Staff and Java Developer at product companies and global capability centres in Bengaluru, Hyderabad and Pune; abroad, Backend Engineer (Java/Kotlin), Medior or Senior Java Developer (Netherlands), Backend-Entwickler Java (Germany) and Software Engineer II (Ireland, Big Tech).

What postings and interviewers check (December 2026): Java 17 to 25, Spring Boot and Spring Cloud, REST microservices, SQL tuning, JPA, Kafka, Docker and Kubernetes, one cloud, CI/CD, Testcontainers, observability and OAuth2. Interviews probe Java and concurrency depth, Spring and JPA internals, API and schema design, production scenarios, machine coding (System Design course) and ownership stories. European employers often add a take-home or pair-programming task and weigh tests and readable code heavily.

### A5. Course shape

| Phase | Sessions | Focus | Checkpoint (evidence of mastery) |
|---|---|---|---|
| 1. Modern Java and the toolchain | 1–12 (12) | Java 25, concurrency, Maven, Gradle, WSL 2 workflow | Mixed test; repair a broken build and fix a race condition exposed by a stress test |
| 2. Spring and REST | 13–34 (22) | Container, proxies, Boot internals, Actuator, Spring MVC | Mixed test; implement two endpoints from an OpenAPI spec in 45 minutes |
| 3. Data, caching and security | 35–63 (29) | PostgreSQL, JDBC, JPA, transactions, Redis, Spring Security | Mixed test; fix a planted N+1 query and a BOLA bug, with tests |
| 4. Testing, integration and microservices | 64–85 (22) | Testcontainers, contracts, HTTP clients, Kafka, Modulith, resilience, outbox, saga, tracing | Mixed test; make an inconsistent order flow consistent under injected failures |
| 5. Production readiness and capstone | 86–100 (15) | Metrics, images, JVM, profiling, tuning, native images, interview drills | Final test, a 60-minute mock interview and the capstone demo |

Session mix: 72 lessons, 15 labs (which build the portfolio projects), 8 reviews and 5 checkpoints. Every lesson ends with "Say this in the interview", every review and checkpoint includes a 10-minute spoken question, and M13 holds three interview lessons and the final mock.

Paces: Light, 6 a week (Monday to Thursday plus one each weekend day), about 17 weeks; Standard, 9 a week, about 11 weeks; Intensive, 14 a week (2 every day), about 7 weeks.

### A6. Syllabus

Each module heading counts its lessons, its labs and one closing session: a review (mixed quiz across this and earlier modules, due flashcards, weakest topic) or, for a phase's last module, the phase checkpoint.

#### M1 · Modern Java and the toolchain (12 sessions)

Brings Java 8-era habits up to Java 25 LTS and sets up the builds every lab uses.

- 1.1 The JDK and workflow on WSL 2: LTS cadence (25 now, 29 next), distributions, SDKMAN!, `--enable-preview`, `jshell`, source-file launch, the IDE on WSL, debugger skills
- 1.2 Records, sealed types and pattern matching: records as value objects, compact constructors, a sealed `OrderState`, record patterns in `switch`, exhaustiveness, `when` guards, unnamed `_`
- 1.3 Collections and generics: `HashMap` internals (hashing, treeified bins, resizing), `equals`/`hashCode`, `LinkedHashMap`, `TreeMap`, `ArrayDeque`, sequenced collections, PECS, erasure
- 1.4 Lambdas, streams and Optional: method references, laziness, `groupingBy`, `toMap` merges, `teeing`, `flatMap`, gatherers (JDK 24), parallel-stream pitfalls, `Optional` rules
- 1.5 Exceptions, time and money: checked vs unchecked, try-with-resources, `Instant` vs `ZonedDateTime`, an injected `Clock`, `BigDecimal` rupees with `HALF_EVEN`, immutability
- 1.6 Concurrency foundations: executors, `CompletableFuture`, the Java Memory Model (happens-before, `volatile`, safe publication), atomics, locks, races, deadlocks, pool sizing
- 1.7 Virtual threads and what comes next: carriers and mounting, I/O-bound vs CPU-bound work, pinning and the JDK 24 fix, scoped values (final in 25), `StructuredTaskScope` (preview in 27)
- 1.8 Maven in depth: lifecycle and phases, parent POM vs BOM, scopes, `dependency:tree`, "nearest wins", Surefire vs Failsafe, the wrapper, enforcer rules, Maven 4 status
- 1.9 Gradle and dependency hygiene: Kotlin DSL, configurations, the version catalogue, configuration cache, multi-module builds, CVE scanning, CycloneDX SBOMs, Maven or Gradle
- Lab: (after 1.7) "Rasoi Rush order rules": a plain-Java library with records, a sealed `OrderState`, `BigDecimal` pricing and a virtual-thread fan-out with a timeout; done when 25 or more tests pass
- Lab: (after 1.9) "One build, two tools": multi-module Maven and Gradle builds with enforcer rules and an SBOM; done when both pass from a clean clone
- Checkpoint: mixed test and a practical: repair a broken multi-module build and fix a race condition exposed by a stress test

#### M2 · Spring core: the container, configuration and proxies (6 sessions)

Shows what the container does before Boot hides it; proxies explain most surprising bugs.

- 2.1 Inversion of control and dependency injection: `ApplicationContext`, constructor injection, component scanning, `@Bean` and `proxyBeanMethods`, qualifiers, `@Primary`, `ObjectProvider`, `BeanRegistrar` (Spring 7)
- 2.2 Scopes, lifecycle and events: singleton vs prototype, a prototype inside a singleton, `@PostConstruct`, `SmartLifecycle`, post-processors, circular dependencies, `@TransactionalEventListener`
- 2.3 Configuration and profiles: property sources and precedence, `@Value` vs `@ConfigurationProperties` records, validation, profile groups, conditional beans, JSpecify null-safety
- 2.4 Proxies and AOP: JDK vs CGLIB proxies, why self-invocation bypasses `@Transactional`, `@Cacheable` and `@Async`, `spring-boot-starter-aspectj` (renamed in Boot 4), pointcuts, advice
- Lab: "Spring without Boot": a Java-configured context with profiles, a timing aspect, an event listener and a self-invocation bug fixed two ways; done when tests prove which calls hit the proxy

#### M3 · Spring Boot internals and Actuator (7 sessions)

Shows how Boot assembles an application from conditions and properties, so the learner controls it.

- 3.1 Boot 4's building blocks: starters, the BOM, modular `spring-boot-<technology>` jars, renamed starters (`spring-boot-starter-webmvc`), test starters, classic starters, `SpringApplication.run` step by step
- 3.2 Auto-configuration: `AutoConfiguration.imports`, `@ConditionalOnClass`, `@ConditionalOnMissingBean`, `@ConditionalOnProperty`, ordering, the condition report (`--debug`), backing off, a custom starter
- 3.3 Externalised configuration: precedence, profile YAML, `spring.config.import`, config trees, relaxed binding, `@DefaultValue` placeholders (4.2), validation, the properties migrator
- 3.4 Logging for incidents: SLF4J and Logback, runtime levels via Actuator, structured JSON logs (ECS, Logstash, GELF), MDC correlation IDs, never logging tokens, OTPs or Aadhaar numbers
- 3.5 Actuator and local services: `health`, `metrics`, `prometheus`, `loggers`, `threaddump` and `sbom` endpoints, securing them, liveness and readiness groups, graceful shutdown, Docker Compose support, `@ServiceConnection`
- Lab: `catalogue-service` on Boot 4.2 and Java 25 with profiles, structured logs, a correlation-ID starter and health groups; done when readiness waits for PostgreSQL and every log line has `correlationId`

#### M4 · REST APIs with Spring MVC (9 sessions)

Builds the API skills every interview and later lab relies on: correct HTTP, clear errors, evolvable contracts.

- 4.1 HTTP for API engineers: safe vs idempotent methods (plus `QUERY`, minimally supported in Framework 7.1), status codes that matter (401 vs 403, 409, 412, 422, 429), caching headers, content negotiation
- 4.2 Inside Spring MVC: filters, `DispatcherServlet`, handler mappings, argument resolvers, Jackson 3 converters (`tools.jackson`), exception resolvers, `ResponseEntity`, record DTOs, never exposing entities
- 4.3 Validation: Bean Validation with Hibernate Validator, `@Valid` vs `@Validated`, nested and container constraints, groups, custom PIN-code and GSTIN constraints, method validation
- 4.4 Errors as problem details (RFC 9457): `ProblemDetail`, `@RestControllerAdvice`, opt-in rendering of unhandled exceptions and manual `instance` values (7.1), an error-code catalogue, no stack traces
- 4.5 Resource design and pagination: naming, filtering, sorting, offset vs keyset pagination, stable sort keys, `PagedModel`, JSON Merge Patch, 202 with a status resource, idempotency keys
- 4.6 API versioning and evolution: Framework 7's `version` mapping attribute and `spring.mvc.apiversion.*`, header, path and media-type strategies, deprecation and sunset hints, additive changes
- 4.7 Contracts and HTTP concurrency: springdoc-openapi vs API-first generation, Spectral lint in the build, `ETag` and `If-Match` with 412, conditional GET, the binding nesting limit (7.1)
- Lab: the catalogue API with validation, problem details, keyset pagination, v1 and v2 products, ETags, a linted OpenAPI file and `MockMvcTester` tests; done when 30 or more tests pass and the v1 to v2 diff is additive
- Checkpoint: mixed test and a practical: implement two endpoints from a given OpenAPI spec, with validation and problem details, in 45 minutes

#### M5 · Relational data: PostgreSQL, JDBC and migrations (6 sessions)

Grounds data access in SQL the learner knows, so JPA later reads as generated SQL.

- 5.1 PostgreSQL for Java developers: Docker set-up (19 at the time of writing), `numeric`, `timestamptz`, `uuid`, `jsonb`, constraints, composite, partial and covering indexes, `EXPLAIN (ANALYZE, BUFFERS)`
- 5.2 JDBC, `JdbcClient` and HikariCP: `PreparedStatement` and SQL injection, `JdbcClient` with records and fluent batches (7.1), `@Sql` fixtures, pool size, timeouts, leak detection
- 5.3 Migrations with Flyway: versioned and repeatable scripts, the history table, never editing applied scripts, expand-and-contract, batched backfills, Liquibase compared
- 5.4 Transactions, isolation and locks: MVCC, lost update, phantom and write skew, the `READ COMMITTED` default, `SERIALIZABLE` with retries, `FOR UPDATE`, `SKIP LOCKED` queues, deadlocks
- Lab: `inventory-service` reserving stock under row locks; done when 200 concurrent reservations on virtual threads never oversell across ten runs, and a version without the lock fails the same test

#### M6 · JPA, Hibernate and Spring Data (8 sessions)

Covers the persistence layer interviewers question hardest, showing every behaviour as SQL.

- 6.1 Entity mapping: Jakarta Persistence 3.2 on Hibernate ORM 7, pooled `SEQUENCE` vs `IDENTITY` vs time-ordered UUIDs, an `@Embeddable` `Money`, enums, `@Version`, auditing
- 6.2 The persistence context: entity states, first-level cache, dirty checking and flush, `persist` vs `merge`, `LazyInitializationException`, switching off open-in-view, entity equality
- 6.3 Relationships and fetching: lazy `@ManyToOne`, bidirectional helpers, join entities instead of `@ManyToMany`, cascades, N+1, `JOIN FETCH`, `@EntityGraph`, batch fetching, projections, the fetch-join pagination trap
- 6.4 Spring Data JPA: derived queries, JPQL and native `@Query`, `Specification`, `Pageable`, `Slice` and `Window` scrolling, `@Modifying` bulk updates, when to drop to `JdbcClient`
- 6.5 Transactions in Spring: proxy mechanics, `REQUIRED`, `REQUIRES_NEW` and `NESTED`, `readOnly`, rollback rules for checked exceptions, service-layer boundaries, after-commit events
- 6.6 Locking and performance: `@Version` conflicts as 409s, pessimistic locks, JDBC batching, query-count assertions, slow-query logs, second-level cache trade-offs, Hibernate 8 on the horizon
- Lab: `order-service` persistence with three planted N+1 cases to fix and 409s on conflicting updates; done when listing 50 orders takes 3 or fewer statements and a race test has one winner

#### M7 · Caching with Redis (6 sessions)

Treats caching as a correctness problem first and a speed trick second.

- 7.1 Spring's cache abstraction: `@Cacheable`, `@CachePut`, `@CacheEvict`, keys and conditions, proxy pitfalls, Caffeine local caches, two-level caching, what not to cache
- 7.2 Redis for back-end engineers: core data structures, TTLs and eviction policies, RDB and AOF, Lettuce, per-cache TTLs, JSON serialisation, Redis 8 vs Valkey licences
- 7.3 Cache patterns and failure modes: cache-aside, read-through, write-through, invalidation, stampedes and request coalescing, hot keys, negative caching, TTL jitter
- 7.4 Redis beyond caching: Lua token-bucket rate limits, idempotency keys with `SET` and `NX PX`, Spring Session, fencing tokens for locks, Redis Streams vs Kafka
- Lab: cache product reads, evict on update, shield a hot product from stampedes, and store idempotency keys; done when a recorded k6 run shows p95 and hit ratio before and after

#### M8 · Security with Spring Security (9 sessions)

Makes the learner able to secure, test and explain an API end to end.

- 8.1 Threats to APIs: authentication vs authorisation, sessions vs tokens, the OWASP API Security Top 10 items a developer owns (BOLA, BOPLA, SSRF, resource consumption), a quick threat model
- 8.2 Spring Security architecture: `FilterChainProxy`, several `SecurityFilterChain` beans, filter order, `SecurityContextHolder`, providers, `DelegatingPasswordEncoder` (bcrypt, Argon2), the Spring Security 7 lambda DSL
- 8.3 Authorisation rules: rule ordering, roles vs authorities vs scopes, `@PreAuthorize`, object-level checks against BOLA, a custom `AuthorizationManager`, `spring-security-test`
- 8.4 OAuth 2.1 (still an IETF draft) and OpenID Connect: authorisation code with PKCE, client credentials between services, access, ID and refresh tokens, scopes, token lifetimes, Keycloak locally
- 8.5 JWT resource servers: `spring-boot-starter-security-oauth2-resource-server`, JWKS checks, `iss`, `aud` and `exp` validation, clock skew, claim mapping, key rotation, opaque tokens
- 8.6 Browser-facing security: `oauth2Login`, backend-for-frontend cookies (HttpOnly, Secure, SameSite), CORS preflight, when CSRF matters, security headers, MFA and passkeys in Spring Security 7
- 8.7 Secure defaults in production: secrets via environment or Vault, Actuator lockdown, `InetAddressFilter` against SSRF (Boot 4.1), OTP rate limits, audit logs, CVE scanning
- Lab: secure two services with Keycloak: JWT validation, a `catalogue:write` scope, ownership checks, CORS and 15 security tests (expired token, wrong audience, BOLA); done when all pass
- Checkpoint: mixed test and a practical: find and fix a planted N+1 query and a BOLA bug, each proven by a failing-then-passing test

#### M9 · Testing Spring applications (7 sessions)

Builds the testing habits product teams look for in reviews and take-home tasks.

- 9.1 Unit tests that pay off: JUnit 6, parameterised and nested tests, AssertJ, Mockito stubs, mocks and spies, captors, `Clock`, test-data builders, what not to mock
- 9.2 Boot test slices: `@WebMvcTest` with `MockMvcTester`, `@DataJpaTest`, `@JsonTest`, `@RestClientTest`, `@MockitoBean`, `RestTestClient` (`TestRestTemplate` is deprecated in 4.2), context caching
- 9.3 Testcontainers 2: PostgreSQL, Redis and Kafka modules (`testcontainers-` prefixed artefacts), `@ServiceConnection`, singleton containers, reuse, Docker on WSL 2
- 9.4 Contracts and external APIs: consumer-driven contracts (Spring Cloud Contract or Pact JVM), provider verification, WireMock for the payment provider, OpenAPI diffs
- 9.5 Test strategy: pyramid vs trophy, Surefire vs Failsafe, JaCoCo as a signal, PIT mutation testing, flaky-test causes, Awaitility
- Lab: give `order-service` unit, slice, Testcontainers, WireMock and contract tests; done when `./mvnw verify` takes under 4 minutes (recorded) and PIT scores 70% or more on the domain module

#### M10 · Calling services: HTTP clients and Kafka (6 sessions)

Connects services over HTTP and events, the two integration styles every microservice uses.

- 10.1 `RestClient`: the auto-configured builder, `retrieve()` vs `exchange()`, status handlers, error mapping, explicit timeouts, HTTP library choice, migrating from `RestTemplate`, when `WebClient` fits
- 10.2 HTTP interface clients: `@HttpExchange`, `HttpServiceProxyFactory`, `@ImportHttpServices` groups, client-side API versions, `MockRestServiceServer` and WireMock tests
- 10.3 Spring for Apache Kafka basics: topics, partitions, keys and groups (depth in the Kafka course), KRaft Kafka 4.x in Compose, `KafkaTemplate`, `@KafkaListener`, events vs HTTP
- 10.4 Reliable consumers: at-least-once delivery, acknowledgement modes, `DefaultErrorHandler` back-off, `@RetryableTopic` and dead-letter topics, idempotent consumers, share consumers (awareness)
- Lab: `order-service` calls inventory through an HTTP interface client and publishes `OrderPlaced`; done when a two-minute consumer outage loses nothing and a poison message reaches the dead-letter topic

#### M11 · Microservices architecture and patterns (9 sessions)

Teaches when to split, how to stay consistent without distributed transactions, and how to follow a request.

- 11.1 Monolith, modular monolith or microservices: costs of distribution, bounded contexts, database per service, Conway's law, Spring Modulith 2 (`ApplicationModules.verify()`, named interfaces, module tests)
- 11.2 Events between modules: Modulith's event publication registry (failed and abandoned publications), resubmission, externalising to Kafka, notification vs state-transfer events, payload versioning
- 11.3 Edge, configuration and discovery: Spring Cloud Gateway (routes, filters, token relay, rate limits), backend-for-frontend, Config Server vs ConfigMaps, Eureka vs Kubernetes DNS
- 11.4 Resilience: timeouts everywhere, back-off with jitter, retry budgets, circuit breakers, bulkheads (`resilience4j-spring-boot4`), Framework 7's `@Retryable` and `@ConcurrencyLimit`, load shedding
- 11.5 Idempotency and the outbox: the dual-write problem, end-to-end idempotency keys, outbox with a polling or CDC relay, Modulith externalisation, inbox deduplication, per-key ordering
- 11.6 Sagas: why not two-phase commit, choreography vs orchestration, compensations (release stock, refund a UPI payment), timeouts, stuck sagas, when Temporal or Camunda pays off
- 11.7 Distributed tracing: the Observation API, Micrometer Tracing with the OpenTelemetry bridge, `traceparent` over HTTP and Kafka, `spring-boot-starter-opentelemetry` vs the Java agent, sampling
- Lab: an orchestrated "place order" saga with an outbox, idempotent consumers, Resilience4j and traces; done when a chaos script (relay crash, duplicate, payment timeout) leaves no double charge and consistent stock
- Checkpoint: mixed test and a practical: make a provided, inconsistent order flow consistent under injected failures, with tests

#### M12 · Production readiness: observability, packaging and performance (9 sessions)

Prepares the learner to run what they build: measure it, package it, size it and fix it.

- 12.1 Metrics with Micrometer: counters, gauges, timers, histograms vs client-side percentiles, tag cardinality, Prometheus and OTLP export, RED dashboards (SLOs in the SRE course)
- 12.2 Container images: JAR anatomy, layered JARs and `jarmode=tools`, Buildpacks (new default builder in 4.2), Jib, a non-root Dockerfile, image scanning, probes (Docker and Kubernetes course)
- 12.3 JVM memory and GC: heap, metaspace, stacks and direct memory, `MaxRAMPercentage`, G1 (default everywhere from JDK 27), generational ZGC, compact object headers (opt-in in JDK 25, default from JDK 27), `OOMKilled` pods
- 12.4 Diagnostics: JFR and Mission Control, JFR CPU-time profiling (experimental in JDK 25, Linux only), async-profiler flame graphs, thread dumps, heap dumps with `jcmd` and Eclipse MAT, Native Memory Tracking
- 12.5 Load testing and tuning: k6 or Gatling, open vs closed models, coordinated omission, p99, virtual threads (`spring.threads.virtual.enabled`), HikariCP sizing under virtual threads, back-pressure
- 12.6 Start-up time: Spring AOT, GraalVM Native Image (reachability metadata, `RuntimeHints`), its trade-offs, the Project Leyden AOT cache and CDS, GraalVM's changed roadmap
- Lab: images for all services, Prometheus, Grafana and Tempo, a load test and two planted bugs found with JFR and a thread dump; done when the report shows p95 before and after and three start-up times
- Lab: (after 12.6) production-readiness review: complete the checklist (timeouts, retries, idempotency, probes, logs, metrics, traces, runbooks, secrets, safe migrations) for every service; done when each item links to evidence

#### M13 · Capstone and interview readiness (6 sessions)

Turns the labs into a portfolio and the knowledge into spoken answers.

- 13.1 Calling an LLM with Spring AI (optional, Good to know): Spring AI 2 `ChatClient`, structured output to records, tool calling, advisors, Ollama or a free-tier key, cost and privacy rules (depth in the Generative AI course)
- 13.2 Interview drill on Java, Spring and JPA internals: 30 high-frequency questions answered aloud with whiteboard diagrams, recorded and self-scored
- 13.3 Interview drill on production scenarios: timed troubleshooting walkthroughs and trade-off questions about the capstone
- 13.4 Telling the story: a 10-minute architecture pitch, five STAR stories mapped to the projects, questions to ask, resume bullets with real numbers
- Lab: capstone integration: start the gateway and all services in Compose, run the saga, load and chaos scripts end to end, then write the README and ADRs and record the demo
- Checkpoint: final mixed test, a 60-minute mock interview scored with the A10 rubric, and the capstone acceptance checklist

### A7. Tools, environment and labs

| Tool | Guidance (verify at build time; values as of December 2026) |
|---|---|
| JDK | Current LTS, Java 25 (Eclipse Temurin); JDK 27 only for preview demos |
| Spring | Spring Boot 4.2.x on Framework 7.1, with the matching Spring Cloud train |
| Build | Maven 3.10.x via `./mvnw` (primary); Gradle 9.x via `./gradlew` in tabs |
| IDE and containers | IntelliJ IDEA free edition or VS Code on the WSL file system; Docker Desktop (WSL 2 back end) or Docker Engine in WSL |
| Services | PostgreSQL, Redis or Valkey, Kafka (`apache/kafka`, KRaft), Keycloak, Prometheus, Grafana, Tempo, OpenTelemetry Collector |
| Tests and diagnostics | JUnit 6, Mockito, AssertJ, Testcontainers 2, WireMock, PIT, k6, `jcmd`, Mission Control, async-profiler, Eclipse MAT, Spectral |

Set-up (Windows 11 first): WSL 2 with the current Ubuntu LTS and a memory cap in `.wslconfig`; code in the Linux file system (`~/rasoi-rush`), not `/mnt/c`; the JDK via SDKMAN!; `docker run hello-world` inside WSL. macOS: Homebrew, SDKMAN!, a Docker-compatible runtime and arm64 images. Linux: native Docker Engine. OS tabs only where commands differ.

Guardrails: everything is local, so the costs are RAM, disk and battery. Give labs Compose profiles (`db`, `cache`, `kafka`, `auth`, `obs`), publish the capstone stack's measured memory, end every lab with `docker compose down -v`, and check `docker system df` weekly. No cloud is needed; for optional deployment, refer to the AWS Cloud Architecture course for budgets and teardown.

Lab conventions: `labs/mNN-short-name/` with `README.md`, `starter/`, `solution/`, `compose.yaml`, `.env.example`, `verify.sh`, `verify.ps1` and `expected-output.txt`; shared infrastructure in `labs/infra/`. Verify scripts run the build, tests and checks such as query counts or curl status codes, and end with PASS or FAIL.

In-browser execution: none for Java, because a Spring service needs a JVM, sockets and Docker. Simulators replay outputs recorded from real runs at build time, labelled "Recorded from a real run". Optional: PGlite (PostgreSQL in WebAssembly), loaded on a button press for M5 and M6 SQL and `EXPLAIN` exercises, with an offline `psql` alternative.

### A8. Interactive widgets for this course

1. Bean lifecycle stepper: definition registration, post-processors, instantiation, injection, proxy creation, ready, destroy. The learner orders log lines first; feedback names the first wrong step. Real: log order recorded from Boot 4.2.
2. Auto-configuration explorer: the learner toggles classpath entries, properties and user beans and predicts which auto-configurations apply; feedback quotes the deciding condition. Real: recorded condition reports.
3. Request path tracer: a request moves through filters, the security chain, `DispatcherServlet`, validation, the controller and exception resolvers. The learner injects faults (no token, bad JSON, unknown version) and predicts the status. Real: captured lab responses.
4. Transaction propagation simulator: proxies, the call stack, and begin, commit and rollback for each propagation, self-invocation and checked exceptions. The learner predicts the rows left. Real: outcomes recorded on PostgreSQL.
5. N+1 query visualiser: every SQL statement Hibernate emits for a lazy loop, `JOIN FETCH`, `@EntityGraph`, batch fetching and a projection; the learner picks a fix and sees the count change. Real: recorded SQL.
6. Isolation anomaly lab: two transactions on a timeline; the learner schedules steps per isolation level and predicts lost updates, phantoms, write skew or serialisation failures. Real: scripted PostgreSQL transcripts.
7. Resilience playground: a gateway, order and payment chain with adjustable latency and errors, toggles for timeouts, jittered retries, breakers and bulkheads, and charts of success rate, latency, retry amplification and breaker state. Simulated with a documented model.
8. Outbox and saga simulator: order placement through outbox, relay, Kafka, consumers and compensations; the learner injects a crash after commit, a duplicate or a timeout and checks consistency with idempotency on or off. Simulated, cross-checked against the M11 chaos test.
9. JWT and access-rule tester: decodes a sample token locally and evaluates which endpoints a security configuration allows, including ownership rules; warns never to paste real tokens. Simulated rules, matched to M8 tests.
10. JVM container memory calculator: container limit, `MaxRAMPercentage`, threads, metaspace and direct memory give the budget, headroom and `OOMKilled` risk. Real arithmetic; defaults labelled typical.

### A9. Portfolio projects

All four belong to the Rasoi Rush platform, so they add up to one convincing system.

#### P1 · Catalogue API (M3, M4, M7)

- Problem and features: a versioned product API that stays fast at the evening peak, with validation, problem details, keyset pagination, v1 and v2, ETags, Redis caching and OpenAPI. Stack: Java 25, Boot 4.2, PostgreSQL, Flyway, Redis, Testcontainers.
- Acceptance: lint-clean OpenAPI; 30 or more tests; cached reads at least 5 times faster at p95 in a recorded k6 run; additive-only v1 to v2 diff. Stretch: conditional-GET savings; a GraphQL read endpoint.
- Publish: README with decisions and a benchmark table, the OpenAPI file, a diagram, k6 results.
- Resume bullets: "Built a versioned Spring Boot 4 API with [N] endpoints, RFC 9457 errors and a CI-enforced OpenAPI contract." "Cut p95 read latency from [X] ms to [Y] ms at [Z] requests per second with Redis caching."

#### P2 · Orders and inventory (M5, M6, M8, M9)

- Problem and features: orders must never oversell, even when hundreds of customers want the last items: sealed order states, row-lock reservations, optimistic locking, Keycloak JWT security with ownership checks, a full test suite with contracts.
- Acceptance: zero oversells across ten runs of a 200-thread test; listing in 3 or fewer queries; 15 security tests including BOLA; mutation score of 70% or more. Stretch: a `SERIALIZABLE` variant with a throughput comparison.
- Publish: README with the concurrency proof, an ERD, a security table, test counts and timings.
- Resume bullets: "Designed order and inventory services that handled [N] concurrent reservations with zero oversells, proven by automated tests." "Secured services with OAuth2/JWT and object-level authorisation, covered by [N] security tests."

#### P3 · Event-driven order pipeline (M10, M11)

- Problem and features: an order touches stock, payment and notifications, and nothing may be lost or duplicated: HTTP interface clients, Kafka with retries and dead-letter topics, an outbox, an orchestrated saga, Resilience4j and tracing.
- Acceptance: over 1,000 orders the chaos script leaves no double charge and consistent stock; one connected trace per order. Stretch: a Debezium relay; choreography compared with orchestration.
- Publish: README with sequence diagrams for each failure, chaos results, trace screenshots.
- Resume bullets: "Implemented an outbox and saga that kept [N] orders consistent under injected failures with zero duplicate charges." "Added tracing across [N] services, cutting time to find a failing hop from [X] to [Y] minutes."

#### P4 · Capstone: Rasoi Rush commerce platform (M11, M12, M13)

- Problem and features: run the platform locally as a production-like system and prove it fast, observable and recoverable: a gateway with rate limits, five services, the saga, RED dashboards, traces, OCI images, load and chaos scripts, and an optional Spring AI "recipe to basket" endpoint behind a feature flag.
- Acceptance: one command starts the stack; order-flow p95 under 300 ms at the learner's measured sustainable rate (rate and hardware recorded); killing any one service loses no orders and recovers within 60 seconds; a start-up comparison table; a 10-minute pitch. Stretch: a local kind cluster; contract tests in GitHub Actions.
- Publish: README (overview, C4 container diagram, run steps, ADRs, test strategy, performance and chaos results, limitations), a 3-minute demo script, dashboards as JSON.
- Resume bullets: "Built a [N]-service Spring Boot 4 platform with a gateway, saga, outbox and full observability, sustaining [X] requests per second at p95 [Y] ms." "Reduced start-up from [A] s to [B] s with [AOT cache or native image], with trade-offs recorded in ADRs."

### A10. Interview preparation

Question bank: at least 185 original questions, each with a model answer, why it works, two follow-ups, difficulty, type and "how often asked" from recent reports.

| Category | Count |
|---|---|
| Core Java, collections and the language | 35 |
| Concurrency, virtual threads and the JVM | 20 |
| Spring core and Boot internals | 25 |
| REST and API design | 15 |
| SQL, JPA, transactions and caching | 25 |
| Security | 12 |
| Testing | 8 |
| Microservices, messaging and resilience | 20 |
| Production scenarios | 15 |
| Behavioural and project stories | 10 |

#### Must-include questions

1. How does `HashMap` work internally, including collisions and resizing?
2. What is the `equals`/`hashCode` contract, and what breaks if you override only one?
3. When would you combine records, a sealed interface and pattern matching?
4. Explain `volatile`, `synchronized` and happens-before with a visibility bug.
5. How do virtual threads work, when do they not help, and what is pinning?
6. What happens, step by step, when a Spring Boot application starts?
7. How does auto-configuration decide whether to create a bean, and how do you debug it?
8. How does `@Transactional` work, and why does it fail on self-invocation?
9. `REQUIRED` vs `REQUIRES_NEW`: which exceptions roll back by default?
10. What is the N+1 problem, how do you detect it, and what are three fixes?
11. What causes `LazyInitializationException`, and why disable open-in-view?
12. Optimistic vs pessimistic locking: how does `@Version` work?
13. Name the isolation levels and anomalies. What is write skew?
14. How do you paginate a 50-million-row table?
15. How do you make a payment POST idempotent?
16. How do you version a REST API, and what does Spring Framework 7 provide?
17. How do you return consistent errors with RFC 9457 problem details?
18. Walk through the Spring Security filter chain for a request carrying a JWT.
19. Authorisation code with PKCE vs client credentials: when is each used?
20. When do you need CSRF protection, and why is it usually off for JWT APIs?
21. Why does a call work in curl but fail CORS in the browser?
22. `@WebMvcTest` vs `@SpringBootTest`, and why Testcontainers instead of H2?
23. `RestTemplate`, `RestClient` or `WebClient` in 2026, and why?
24. Explain circuit-breaker states. How can retries cause an outage?
25. What is the dual-write problem, and how does the outbox solve it?
26. Design compensations for an order saga. Choreography or orchestration?
27. How do you trace one request across five services and Kafka?
28. Modular monolith or microservices for a team of eight?
29. p99 latency doubled after a deploy. How do you investigate?
30. HikariCP reports "Connection is not available". Causes and fixes?
31. A pod is `OOMKilled` but the heap looks fine. What do you check?
32. How do you make a Kafka consumer idempotent and handle poison messages?
33. Tell me about a production problem you diagnosed and what you changed afterwards.

Scenario drills (timed, 10 to 15 minutes, root cause revealed afterwards): duplicate UPI payments after a retry storm; pool exhaustion after enabling virtual threads; a slow order-history page; `OOMKilled` pods after a spike; evening consumer lag; 401s after key rotation; a browser-only CORS error; a half-applied migration; `BLOCKED` threads; stale cached prices.

Design and coding exercises: a returns API and schema; an idempotent `POST /payments`; a rate-limiting filter; splitting a "god service" into Modulith modules. Machine coding lives in the System Design course.

| Mock format | Length | Structure |
|---|---|---|
| Technical screen | 45 min | Java, Spring and JPA, API design, one scenario |
| Back-end deep dive | 60 min | Capstone walkthrough, three decisions drilled, one failure story |
| Troubleshooting | 30 min | Two drills, thinking aloud |
| Behavioural | 30 min | Four STAR stories: ownership, conflict, failure, learning |

Rubric, 1 to 4 on each: correctness, depth (explains why), trade-offs, production awareness and communication, with examples of a 2 and a 4. A mean of 3 or more in the deep dive suggests SDE-2 readiness.

Certifications (optional): Oracle's 1Z0-831 fits M1; Broadcom's 2V0-72.22 covers core, data, MVC, testing, security and Boot, but its guide targets older Spring versions. Neither is needed for the target roles. If wanted, show the current domains and weights, offer 40 original questions labelled "Practice", and advise booking after two scores of 80% or more.

### A11. Running scenario, look and extras

Scenario: Rasoi Rush, a fictional quick-commerce grocery and meal-kit company from Pune with dark stores in Baner and Kothrud (Pune), HSR Layout (Bengaluru) and Gachibowli (Hyderabad), promising 20-minute delivery. Services: catalogue, inventory, order, payment (calling "PaySetu", a fictional UPI provider sandbox with signed webhooks and late callbacks), notification and a gateway. Consistent data: SKU `RR-SKU-0042` (toned milk 500 ml, ₹30), order IDs like `RR-PNQ-2027-000123`, customers Ananya (Baner, 411045), Rohan (HSR Layout, 560102) and Meera (Gachibowli, 500032). Tax rates are illustrative configuration, never presented as current law. The story escalates: launch week (M4), an overselling Diwali sale (M5, M6), a leaked order list (M8), a double charge (M11) and an IPL-final spike (M12). No real company's internals appear.

Look: accent `#15803d` (green) with a soft tint such as `#f0fdf4`, tuned for contrast in both themes. Motif: a sprouting leaf for icons and progress; diagrams use rounded service boxes, solid arrows for calls, dashed arrows for events, cylinders for stores and an arch for the gateway.

Cheat sheets: Java 25 features; collections complexity; concurrency; Spring annotations; common Boot 4.2 properties; HTTP status codes; JPA fetching; isolation levels; Spring Security recipes; Resilience4j and Spring Kafka settings; Actuator; JVM flags and `jcmd`; Compose, Maven and Gradle commands. Glossary: at least 120 terms, with US spellings as search aliases. Extra pages: a version matrix with check dates; a Boot 3 to 4 migration page (modular starters, Jackson 3, JSpecify, `RestTemplate` deprecation, no Undertow, `@MockitoBean`); an annotation index; a printable production-readiness checklist.

### A12. Verify at build time

1. Spring Boot's latest 4.2.x patch (4.2.1 shipped on 18 December 2026), its Java range (17 to 27 at the time of writing) and its managed versions of Framework, Security, Data, Hibernate, Jackson, Tomcat, Flyway, Testcontainers and JUnit.
2. `RestTemplate` and `TestRestTemplate` status (deprecated for removal in Framework 7.1 and Boot 4.2; removal planned for 8.0) and the `RestTestClient` API.
3. JDK: current LTS (25), latest release (27; JDK 28 due March 2027), and the status of structured concurrency (seventh preview in 27; final in JDK 28 under JEP 543), lazy constants (third preview in 27) and primitive patterns (fifth preview in 27).
4. The Spring Cloud train for Boot 4.2 (2026.0.x at the time of writing) and Spring Cloud Gateway artefact names.
5. Spring Modulith (2.2), Spring for Apache Kafka (4.2), its Kafka client, and share-consumer status.
6. Resilience4j's version and Boot 4 module, and the exact Framework 7 resilience annotation names, including the enabling annotation.
7. The springdoc-openapi release that supports Boot 4.2.
8. Spring Security 7.x starter names, MFA and passkey APIs, where the authorisation server now lives, and whether OAuth 2.1 is still an Internet-Draft.
9. `spring-boot-starter-opentelemetry`, the shared `management.opentelemetry.otlp.*` properties, the semantic-conventions switch and the OpenTelemetry Java agent version.
10. The default Buildpacks builder in Boot 4.2 and whether the Spring Cloud Bindings incompatibility is fixed.
11. GraalVM support for Boot 4.2 (Community 25 and Native Build Tools 1.1.18 at the time of writing), Oracle's GraalVM roadmap and the JDK's AOT cache flags.
12. Spring AI's version (2.1.x at the time of writing; 2.0 went GA on 12 June 2026) and its supported Boot line.
13. Exam format, price in India and status of 1Z0-831 and 2V0-72.22.
14. Licences and versions of Docker Desktop, IntelliJ IDEA's free edition, PostgreSQL, Redis, Valkey and Keycloak.

### A13. Course-specific acceptance checks

- [ ] Every Spring example targets Boot 4.2.x on Java 25 and compiles; `RestTemplate`, `TestRestTemplate`, `@MockBean`, `WebSecurityConfigurerAdapter`, the `and()` DSL and `spring-boot-starter-web` appear only in boxes labelled "Legacy, for migration".
- [ ] Every lab's verify script passes from a clean clone on Windows 11 with WSL 2 and on macOS or Linux; the capstone stack's measured memory use is published.
- [ ] The N+1 visualiser, isolation lab and transaction simulator match recordings under `research/recordings/`, which a script regenerates.
- [ ] An automated capstone chaos test (relay crash, duplicate delivery, payment timeout) passes with no double charge and consistent stock.
- [ ] The interview bank meets the A10 category counts and includes all 33 must-include questions, each with a model answer and two follow-ups.
- [ ] The version matrix and Boot 3 to 4 migration page exist, and every entry has a source link and check date.
- [ ] Preview Java features are labelled "Preview in JDK 27" wherever they appear, with exact `--enable-preview` commands.

---

## Part B · Build standard

These rules apply to every course in this prompt pack. Where the course section above says something more specific, follow the course section.

### B1. The deliverable

- One file, `spring-boot-microservices-course.html`, that works when opened by double-click (`file://`) in current Chrome, Edge, Firefox and Safari on a laptop, and when served from any static host (for example GitHub Pages) on a phone.
- Everything is inline: HTML, CSS, JavaScript, SVG icons, diagrams and fonts. Use the system font stack, or embed subset WOFF2 files of open-licensed fonts (for example Inter and JetBrains Mono, SIL Open Font License) as base64, with the licence notice in a comment.
- No network requests at runtime: no CDNs, web fonts, analytics or trackers. Enforce this with a Content-Security-Policy `<meta>` tag. Links to official documentation are ordinary links that open in a new tab (`rel="noopener noreferrer"`).
- One allowed exception: a large in-browser runtime that cannot reasonably be embedded (for example Pyodide to run Python). Load it only after the learner presses a clearly labelled button, say that it needs internet, allow only that origin in the CSP, and always offer an offline alternative (copyable commands or a downloadable script). Never mark an exercise as passed unless real code actually ran.
- Starter files for labs (code, configs, datasets) are downloadable from the page (individual files, or a `.zip` generated in the browser) and are also committed under `labs/` in the repository.
- Size: aim for under 3 MB and never exceed 8 MB. Report the final size.
- Build from source. Keep content as structured data (`src/content/*.js` or JSON) separate from the app shell (`src/app/`, `src/styles.css`, `src/template.html`). Write a build script (Node.js 20+ or Python 3.10+, no paid services) that validates the content and inlines everything into the single HTML file. Never hand-edit the generated file.

### B2. Screens and navigation

Use hash routes (for example `#/today`, `#/learn/m3/l2`) so that the back button, reloads and bookmarks work.

| Screen | What it contains |
|---|---|
| Welcome (first run) | Name (default "Purvam"), start date (default today), pace, optional target date, and an optional placement check per module ("I already know this: test me"). Everything can be changed later in Settings. |
| Today | Day number and date, current phase and module, the session(s) due today at the chosen pace, due reviews (flashcards and retries), streak with a "never miss twice" rule, minutes logged today, a **Start session** button and a two-line end-of-day note. |
| Session | Opens from Today: the steps of the current session as a checklist (read, try, lab, quiz, review), a focus timer, and **Finish session**, which logs the minutes and moves the plan forward. |
| Plan | Phases → modules → sessions with status, projected dates, milestones and the projected finish date. A month calendar (done, partial, missed, rest, today) on wide screens and an agenda list on phones. |
| Learn | Modules and lessons in the lesson anatomy (B4), with per-module progress. |
| Practice | Labs, exercises, module quizzes, weekly mixed quizzes, flashcard review and scenario drills. |
| Projects | Portfolio projects with milestones, acceptance checklists, a scoring rubric, a README template and resume-bullet templates. |
| Interview | Question bank with filters (module, type, difficulty, how often it is asked), model answers, follow-ups, a timed mock-interview mode with a self-scoring rubric, and behavioural (STAR) story prompts tied to the projects. |
| Reference | Printable cheat sheets, a glossary, and a command or API quick reference. |
| Progress | Overall and per-module completion, mastery (quiz accuracy and flashcard retention), hours logged, a 12-week activity heatmap, the weakest areas with links to fix them, and certification readiness where relevant. |
| Notes | All lesson notes in one searchable place, exportable as Markdown. |
| Settings | Profile, pace, theme, text size, reduced motion, revision mode, backup and restore, notes export, optional calendar (`.ics`) export, print, reset, and a **Versions & sources** page. |

- Global search (`/` or `Ctrl/⌘ + K`) across lessons, questions, glossary terms and commands, with keyboard navigation of the results.
- Layout: from 1024 px, a left sidebar with modules, lessons and progress, plus an optional "On this page" list on the right; from 641 to 1023 px, a collapsible sidebar; up to 640 px, a top bar and a bottom tab bar (Today, Learn, Practice, Progress, More) with a "More" sheet.
- Reopening the file returns to the last screen and scroll position.

### B3. The plan and the pace

- The plan is an ordered queue of sessions of about 45–60 minutes each (lesson, lab, quiz, review, project work, mock interview). Calendar dates are projections from the pace, so a missed day never breaks the plan: Today shows the next unfinished session.
- Pace presets: **Light**, **Standard** (the default, defined in the course section) and **Intensive**, plus **Custom** (sessions per weekday and per weekend day, and rest days). Changing the pace recalculates projected dates and the finish date immediately.
- After missed days, show a short "Welcome back" card: continue from the next session, mark the missed days as rest, or start with a 15-minute catch-up review.
- Build in a review session every week (mixed quiz, due flashcards, the weakest topic) and a checkpoint at the end of every phase (a mixed test plus a practical task). Finishing a checkpoint marks the phase complete.
- Nothing is locked. The learner can open any lesson at any time.

### B4. Lesson anatomy

Every lesson has these parts in this order. A part can be short; it cannot be missing.

1. **Header:** number, title, minutes, a label (Core, High priority or Good to know), prerequisites and a **Mark complete** button.
2. **In simple words:** two to four sentences without jargon.
3. **Real-world analogy:** one short paragraph, plus one sentence on where the analogy stops being accurate.
4. **How it works:** the precise technical explanation, with a labelled inline-SVG diagram wherever a picture helps (architecture, flow, state, memory, timeline).
5. **Worked example:** code, configuration or commands with a copy button, and the real output shown separately. Use tabs for variants (for example two versions, or Windows and macOS).
6. **Try it:** one or more short active tasks (predict the output, fill the blank, fix the bug, put the steps in order, write the command, choose the design). The learner commits an answer before the reveal. Check automatically wherever a real check is possible.
7. **Common mistakes:** the misconceptions and bugs learners really make, each with its fix.
8. **In production:** how teams use it at work: trade-offs, performance, cost and security.
9. **Go deeper (optional):** collapsed by default; detail for follow-up questions.
10. **Say this in the interview:** a 30–45 second spoken answer, plus two likely follow-up questions with short answers.
11. **Quick recall:** one line, plus 2–4 flashcards that join the review deck when the lesson is marked complete.
12. **Official references:** 1–3 links to primary documentation.

Each module also has: an introduction, "By the end of this module you can" objectives, at least one hands-on lab, a quiz, a one-screen summary and a cheat sheet. The course section may define extra page types (for example design walkthroughs or problem pages); use them in addition to the lesson anatomy.

Unless the course section says otherwise: 10–15 quiz questions per module, 2–4 flashcards per lesson, at least 150 interview questions, and a glossary of at least 80 terms.

### B5. Practice, feedback and learning science

- **Retrieval first.** Every lesson ends with three quick questions; every module ends with a quiz (single answer, multiple answer, ordering, matching, and short typed answers with tolerant matching). Every option has an explanation of why it is right or wrong. **Retry incorrect** re-asks only the misses. Weekly mixed quizzes interleave earlier modules.
- **Spaced review.** Flashcards use a documented scheduler (SM-2-lite, or Leitner boxes at 1, 3, 7, 16 and 35 days) with Again, Hard, Good and Easy ratings. Due cards appear on Today. Cards come from lessons, from wrong quiz answers (one click: "Make a card") and from the learner.
- **Less help as skill grows.** Worked examples first, then partly completed examples, then independent tasks.
- **Hands-on labs** run on the learner's machine (see the course section). Each lab has: goal, setup, numbered steps with exact commands, expected output, a verification step, fixes for the three most likely failures, clean-up (with cost warnings for anything in the cloud) and one reflection question.
- **Simulators and visualisers** where they teach better than text (the course section lists them). Each has play, pause, step, reset and speed controls, works with the keyboard, has a reduced-motion mode, and explains every step in words.
- **Honest checking.** When a task cannot be checked automatically, show a self-check list and a model answer, and label the result "Self-checked".
- **Revision mode** (a ⚡ toggle) hides long explanations and shows only interview answers, traps, key tables, quick recalls and cheat sheets, for the last days before an interview.
- **Focus timer:** 25 or 50 minutes plus a 5-minute break; the minutes are logged to the current session.

### B6. Saving progress

- Store everything in `localStorage` under one key, `spring-boot-course:v1`, as one JSON object with a `schemaVersion`. Include at least: profile, settings and pace; session status and minutes; lesson completion with timestamps; quiz attempts (answers, score, time taken); flashcard state (ease, interval, due date, repetitions, lapses); lab and project checklist items; notes per lesson; the daily log and streak; and the last route and scroll position.
- Several local HTML files can share one storage area (Chrome treats all `file://` pages as one origin). Read and write only your own key, never clear other keys, and keep the stored data compact (under about 500 KB after months of use). Handle a full quota (`QuotaExceededError`) with a clear message and an export prompt.
- Save on every change (debounced by about 300 ms) and on `visibilitychange` and `pagehide`. Include a migration function for future schema versions. If stored data cannot be parsed, keep a raw copy, start fresh and offer to download the raw copy.
- If storage is blocked (private windows, some `file://` setups), show a clear banner, keep working in memory, and remind the learner to export before closing.
- **Export progress (.json)** and **Import progress** with validation, a summary of what will change, a choice of Replace or Merge, and a safety copy that allows one undo.
- **Reset** requires typing `RESET`, offers a backup first, and can be undone once.
- Listen for the `storage` event so that two open tabs do not silently overwrite each other.
- Nothing leaves the device. No accounts, no analytics.

### B7. Look and feel

- Clean, modern and white by default, like a polished product rather than a document: white or near-white background, generous whitespace, near-black text, one accent colour (given in the course section) with a soft tint, 1 px light borders, soft shadows and 12–18 px corner radii. Adjust the accent's shades so that text and buttons pass contrast checks.
- Typography: the system UI stack or embedded Inter, with a monospaced font for code; base size 16–17 px, line height about 1.6, reading width about 70 characters, a clear heading scale, and tabular figures in statistics.
- A dark theme with its own tuned colours (not an inverted filter). Theme options: Light (default), Dark and System.
- Components: cards, badges, progress bars and rings, callouts (Tip, Watch out, Interview, In production), tabs, accordions, accessible dialogs and toasts, tables with sticky headers inside their own scroll container, terminal blocks that separate prompt, command and output, and code blocks with a small built-in syntax highlighter for the languages used (no external library), copy buttons and optional line highlights.
- Diagrams are inline SVG, labelled, follow the theme through CSS variables, stay readable at 320 px wide, and have a text description for screen readers.
- Motion: subtle (150–250 ms) and switched off under `prefers-reduced-motion`. A small, tasteful celebration when a module or phase is completed.
- Accessibility: WCAG 2.2 AA contrast in both themes; everything works with the keyboard; visible focus rings; a skip link; landmarks; correct ARIA for tabs, dialogs and accordions; labels on every input; information is never conveyed by colour alone; a text-size setting (S, M, L).
- Responsive at 320, 375, 390, 768, 1024, 1280 and 1920 px wide, with no page-level horizontal scrolling.
- Print: lessons, cheat sheets and the plan print cleanly (navigation hidden, collapsed sections expanded, page breaks between modules).
- Performance: render only the current view (no giant DOM), first paint in under 1 second on a mid-range laptop, interactions in under 100 ms, no layout shift.

### B8. Content quality

- **Correct and current.** Check versions, commands, flags, APIs, defaults, prices, free-tier limits and exam objectives against official sources at build time. List them on the **Versions & sources** page with the date each was checked. Do not rely on memory for anything in the course section's "Verify at build time" list.
- **Run what can run.** Execute every runnable example (code, commands, queries, configuration) in a real environment and show the real output. Label anything that was not executed "Illustrative (not run)".
- **Plain English.** Short sentences, one idea per paragraph, every term defined at first use, no filler and no hype. Mark simplifications as simplifications. Use British/Indian English spelling (practise, optimise, behaviour), as in the learner's other guides.
- **One running scenario.** Use the fictional scenario given in the course section throughout, so that examples build on each other. Use Indian context where it fits naturally (₹, UPI, Indian cities). Never make claims about real companies' internal systems.
- **Real interview material.** Base questions on recent question banks, official interview guides and credible interview reports, and explain why each model answer works.
- **Sources.** Each module ends with 2–5 authoritative references (official documentation, standard books, papers). Write original explanations: do not copy text from courses, books or problem sites, and link to practice problems instead of pasting their statements.
- **No placeholders.** Never ship "TODO", lorem ipsum, "coming soon" or stub lessons. If the whole scope cannot be built in one run, finish complete modules in order, ship those, and list exactly what remains in the README. Never pad with shallow content to look complete.

### B9. Testing before delivery

- A **content validator** that runs during the build and fails it when: a lesson is missing a part; an ID is duplicated; a session points at missing content; a quiz option lacks an explanation; a flashcard lacks a side; minutes do not add up to the stated totals; or placeholder text appears.
- An **example runner** that executes every runnable example and compares the result with what the page shows.
- **Browser tests** with Playwright (Chromium, plus WebKit where available): first-run setup; finish a lesson, reload, and it is still finished; a quiz attempt is saved; flashcard due dates move correctly; export, reset, then import restores everything; the storage-blocked banner appears when storage fails; navigation works at 1440×900 and 390×844; a keyboard-only path through a lesson and a quiz; zero console errors; zero network requests; and an axe-core scan with no serious or critical issues.
- **Screenshots** of Today, a lesson, a quiz, Progress and Settings, on desktop and phone, in light and dark themes, for visual review.
- **`QA-REPORT.md`**: what was tested, the results, the bugs found and fixed, and what was not tested.

### B10. Delivering it

- If you are working in the `purvammm/Action-Plan` GitHub repository, create a new branch `spring-boot-microservices-course` with no shared history (`git switch --orphan spring-boot-microservices-course`), as the other guides in that repository do. Put `spring-boot-microservices-course.html` at the root, with `README.md`, `QA-REPORT.md`, `src/`, `tools/`, `tests/`, `labs/` and `research/`. Commit in logical steps and push the branch. Do not change other branches.
- If you are not in a repository, deliver the HTML file together with its source folder.
- `README.md` explains: what the course is; how to open it (double-click on a laptop; on iPhone and iPad the Files preview does not run JavaScript, so open a hosted copy in Safari); where progress is stored and how to back it up; what needs internet, if anything; the versions covered; how to rebuild and test; and known limitations.

### B11. How to work

1. **Research first:** official documentation, exam guides, recent job postings for the target roles, and interview reports. Write `research/RESEARCH-NOTES.md` listing each source, its date, and what it changed in the course.
2. **Plan as data:** turn the syllabus in this prompt into structured data. You may reorder, merge or add lessons when your research shows a better path; record each change and its reason in the research notes. Keep the total within ±10% of the stated course length.
3. **Shell, then content:** build the app shell and components first, then write the content module by module, running the validator as you go.
4. **Verify:** test, fix, take screenshots, write the QA report, then deliver.
5. **Keep going:** do not stop to ask questions unless something is impossible. Make reasonable assumptions and list them in the README.

### B12. Definition of done

- [ ] One self-contained HTML file opens offline with no console errors and no network requests.
- [ ] Every module and lesson in the syllabus is fully written in the lesson anatomy, with no placeholders.
- [ ] Today, Session, Plan, Learn, Practice, Projects, Interview, Reference, Progress, Notes and Settings all work on a phone and on a laptop.
- [ ] Progress survives reloads; export, import, undo and reset work; blocked storage is handled.
- [ ] Quizzes, spaced flashcards, labs, simulators and mock interviews work as specified.
- [ ] Every runnable example was executed and shows real output; the rest are labelled "Illustrative (not run)".
- [ ] Both themes pass WCAG 2.2 AA contrast; keyboard and screen-reader basics work; the axe-core scan is clean.
- [ ] The Versions & sources page lists every source with the date it was checked.
- [ ] README, research notes, QA report and screenshots are committed, and the branch is pushed.
