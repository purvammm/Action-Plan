// Lab page for module 13: the capstone (P4). labs/m13-capstone/README.md carries the same content;
// this file is generated from it so the two agree.
export default {
  labs: [
    {
      id: 'lab-m13-capstone',
      title: 'Capstone integration',
      after: 'l13-4',
      minutes: 60,
      dir: 'labs/m13-capstone',
      project: 'P4',
      goal: `The Rasoi Rush platform you built lab by lab now has to run as one system, and survive the IPL-final evening: a gateway with rate limits, five services that each own a database, an orchestrated saga with an outbox, Kafka, Valkey, and PaySetu's UPI sandbox. [Lesson 13.4](#/learn/m13/l13-4) asked for a pitch built on evidence: a C4 container diagram, three decisions, a failure story and numbers. This lab produces that evidence and the documents that carry it.

The starter is the whole platform, working service by service (17 of its 21 tests pass; the gateway's four wait for steps 2 and 3), with the integration left to do. You route the gateway and rate-limit orders per customer, complete the Compose file so that one command starts all 14 containers inside known memory limits, write the k6 open-model load script, and write the chaos test's kill-and-recover loop. A provided harness (\`system-tests\`) then proves the platform end to end: the saga through the gateway, one trace per order, a load test with p95 under 300 ms, each service killed while orders flow, a relay crash, duplicate delivery and a PaySetu timeout with no double charge, and a ledger that reconciles every order, payment, reservation and SMS. Last, you write the README, three architecture decision records and a 3-minute demo script with your measured numbers, and record the demo.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker with Compose, and a clone of the course repository; k6 is optional (verify runs its image). On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`). The commands are the same on Windows (WSL 2), macOS and Linux.

\`\`\`terminal
$ cd labs/m13-capstone
$ java -version
$ docker compose version
\`\`\`

**Memory.** The full stack has 7,232 MB of \`mem_limit\`s: 5,824 MB for the platform and 1,408 MB for the observability profile. The platform used 3,296 MB at its peak in the recorded run (see step 4). On a 16 GB laptop give WSL 2 at least 10 GB (\`memory=10GB\` under \`[wsl2]\` in \`%UserProfile%\\.wslconfig\`); on an 8 GB laptop leave out the \`obs\` profile by setting \`RR_COMPOSE_PROFILES=db,cache,kafka,paysetu,services\` in \`.env\`. The first \`./verify.sh\` also builds six images and downloads about 3 GB of images and dependencies.

| Path | What it is |
|---|---|
| \`starter/\` | your capstone repository: a multi-module Maven build with its own \`./mvnw\`; the gaps are marked \`STEP 2\` to \`STEP 7\` |
| \`solution/\` | the reference solution, with a worked README, three ADRs and a demo script, for after you have tried |
| \`compose.yaml\` | includes \`starter/compose.yaml\`, so the stack also starts from the lab folder |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\`, \`./verify.sh solution\` the reference |
| \`.env.example\` | ports, passwords for the local containers, the load rate and the profiles; copy it to \`.env\` to change them |

Inside \`starter/\`:

| Module or folder | What it holds |
|---|---|
| \`gateway\` | Spring Cloud Gateway 5.1.1 (server Web MVC), \`RateLimitStore\` (Bucket4j buckets in Valkey), \`AccessLog\` |
| \`catalogue-service\`, \`inventory-service\`, \`order-service\`, \`payment-service\`, \`notification-service\` | the five services, each with its own database, Flyway migrations and tests; \`order-service\` holds \`PlaceOrderSaga\`, \`SagaRetrier\`, \`Outbox\` and \`OutboxRelay\` |
| \`system-tests\` | \`Stack\` (one command to start and stop the stack) and the system checks, run in order |
| \`compose.yaml\`, \`Dockerfile\` | the stack with profiles \`db\`, \`cache\`, \`kafka\`, \`paysetu\`, \`services\`, \`obs\`; one layered, non-root image recipe with an AOT cache for all six services |
| \`infra/\` | the PostgreSQL databases, the PaySetu stub mappings for WireMock, and the Prometheus, collector, Tempo and Grafana configuration with the RED dashboard |
| \`load/order-flow.js\`, \`docs/\`, \`README.md\` | the k6 script and the documents you complete |

\`./verify.sh\` runs \`./mvnw verify\` (Testcontainers starts what the tests need), then \`java -jar system-tests/target/system-tests.jar start\`, which runs \`docker compose up -d --wait --build\`, then the system checks, and always stops the stack with \`docker compose down -v\`. With \`RR_EXTERNAL_SERVICES=true\` it uses a PostgreSQL, Valkey and Kafka that you provide and starts the six services and the PaySetu stub as JVMs, the way the images run them; that is how the outputs below were recorded, on the course build machine without Docker. A full run takes about 9 minutes there, plus the image builds on your first run.`,
      steps: [
        {
          title: 'Run the checks on the starter',
          body: `Run the checks against the untouched starter:

\`\`\`terminal
$ ./verify.sh
[FAIL] build: ./mvnw verify: 21 tests, 4 failed, 0 skipped (77 s); first problems:
        GatewayRoutesTest.anOrderWithoutACustomerIsRefusedAndUnknownPathsAre404:84 Status expected:<403 FORBIDDEN> but was:<404 NOT_FOUND>
        GatewayRoutesTest.orderStatusReachesOrderService:65 Status expected:<200 OK> but was:<404 NOT_FOUND>
        GatewayRoutesTest.productReadsReachCatalogueWithoutTheApiPrefix:57 Status expected:<200 OK> but was:<404 NOT_FOUND>
[PASS] platform: PostgreSQL, Valkey and Kafka provided from outside (RR_EXTERNAL_SERVICES=true); the PaySetu stub and 6 services started as JVMs the way the images run them (extracted jars, AOT cache, memory limits and JVM flags from compose.yaml); all ready 52 s after the start, AOT training included
[SKIP] OCI images: no Docker here; with Docker, verify builds the 6 images from the Dockerfile and checks that each runs as user 10001
[FAIL] compose.yaml: 8 problems (step 4): inventory-service is missing; order-service is missing; payment-service is missing; notification-service is missing; gateway has no mem_limit; catalogue-service has no mem_limit; ...
[FAIL] gateway routes: GET /api/catalogue/products/RR-SKU-0042 answered 404 and POST /api/orders 404: no routes yet (steps 2 and 3)
[SKIP] saga through the gateway: needs the gateway routes (steps 2 and 3)
[SKIP] one trace per order: needs the gateway routes (steps 2 and 3)
[SKIP] rate limit: needs the gateway routes (steps 2 and 3)
[FAIL] load: load/order-flow.js has no constant-arrival-rate scenario with a p(95)<300 threshold yet (step 5)
[SKIP] chaos, kill and recover: needs the gateway routes (steps 2 and 3)
[SKIP] chaos, relay crash: needs the gateway routes (steps 2 and 3)
[SKIP] chaos, duplicate delivery: needs the gateway routes (steps 2 and 3)
[SKIP] chaos, payment timeout: needs the gateway routes (steps 2 and 3)
[SKIP] ledger: needs the gateway routes (steps 2 and 3)
[SKIP] start-up: needs the gateway routes (steps 2 and 3)
[SKIP] dashboards: needs the gateway routes (steps 2 and 3)
[SKIP] Prometheus, Grafana and Tempo: the obs profile runs only with Docker Compose
[FAIL] docs (step 7): 3 to do: README.md still has 8 "STEP 7" placeholders; docs/adr has 0 of 3 ADRs; docs/demo-script.md needs a timed table that ends by 3:00, without STEP 7 placeholders
FAIL
\`\`\`

This run was recorded with \`RR_EXTERNAL_SERVICES=true\`. With Docker, the stack does not start at all yet: the first lines read \`[FAIL] platform: docker compose up --wait failed ...\`, because four services are missing from \`compose.yaml\`.

The services start and answer, but nothing reaches them: the gateway has no routes, so every check that sends an order through it is skipped. Every system check is a JUnit test in \`starter/system-tests/src/test/java/in/rasoirush/system\`, run in a fixed order. Each writes its line to \`system-tests/target/system-report/results.txt\` and its details next to it: \`load.md\`, \`memory.md\`, \`kill-recover.csv\`, \`start-up.md\`. The ledger check treats PaySetu's own request journal as the independent record of what was charged, the way a merchant reconciles against the provider's statement.`,
        },
        {
          title: 'Route the reads at the gateway',
          body: `Open \`starter/gateway/src/main/resources/application.properties\` and find \`# STEP 2\`. Add two routes from properties: product reads to \`catalogue-service\`, and order status to \`order-service\`.

\`\`\`properties
spring.cloud.gateway.server.webmvc.routes[0].id=catalogue
spring.cloud.gateway.server.webmvc.routes[0].uri=\${rr.routes.catalogue-service}
spring.cloud.gateway.server.webmvc.routes[0].predicates[0]=Path=/api/catalogue/**
spring.cloud.gateway.server.webmvc.routes[0].predicates[1]=Method=GET
spring.cloud.gateway.server.webmvc.routes[0].filters[0]=StripPrefix=2
spring.cloud.gateway.server.webmvc.routes[1].id=order-status
spring.cloud.gateway.server.webmvc.routes[1].uri=\${rr.routes.order-service}
spring.cloud.gateway.server.webmvc.routes[1].predicates[0]=Path=/api/orders/**
spring.cloud.gateway.server.webmvc.routes[1].predicates[1]=Method=GET
spring.cloud.gateway.server.webmvc.routes[1].filters[0]=StripPrefix=1
\`\`\`

\`StripPrefix=2\` removes \`/api/catalogue\`, so \`GET /api/catalogue/products/RR-SKU-0042\` reaches \`GET /products/RR-SKU-0042\`; the services know nothing about the public path. \`rr.routes.*\` comes from \`RR_CATALOGUE_URL\` and \`RR_ORDER_URL\`, set by \`compose.yaml\` and by \`Stack\` ([lesson 11.3](#/learn/m11/l11-3)).`,
        },
        {
          title: 'Rate-limit the orders per customer',
          body: `Open \`OrderRoutes.java\` in the same module and find \`// STEP 3\`. Key resolvers can only be set in the Java DSL, so the order route lives here:

\`\`\`java
@Bean
RouterFunction<ServerResponse> placeOrderRoute(@Value("\${rr.routes.order-service}") String orderService,
        @Value("\${rr.rate-limit.orders-per-minute}") long ordersPerMinute) {
    return route("place-order")
            .POST("/api/orders", http())
            .before(uri(orderService))
            .before(stripPrefix(1))                                            // /api/orders -> /orders
            .filter(rateLimit(c -> c.setCapacity(ordersPerMinute)
                    .setPeriod(Duration.ofMinutes(1))
                    .setKeyResolver(request -> Optional.ofNullable(request.headers().firstHeader("X-Customer-Id"))
                            .map(customer -> "rl:place-order:" + customer)  // one bucket per customer
                            .orElse(null))))                                 // no key: 403
            .build();
}
\`\`\`

Each customer gets a token bucket of 10 orders a minute, stored in Valkey by \`RateLimitStore\`, so every gateway instance draws from the same tokens. The tenth order passes, the eleventh gets 429 with \`X-RateLimit-Remaining: 0\`, and an order without \`X-Customer-Id\` gets 403. The gateway's own test tells you in seconds whether steps 2 and 3 are right, without starting the stack (it needs Docker for its Valkey container, or \`RR_EXTERNAL_SERVICES=true\` with \`SPRING_DATA_REDIS_HOST\` and \`SPRING_DATA_REDIS_PORT\`):

\`\`\`terminal
$ cd starter
$ ./mvnw -B -pl gateway test | grep -E 'Tests run:|BUILD'
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 5.020 s -- in in.rasoirush.gateway.GatewayRoutesTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

> [!WARN]
> The key comes from a header the client controls: anyone can claim to be another customer and use up their tokens. This stack has no authentication; in production the key is the JWT's \`sub\` from a resource server ([lesson 8.5](#/learn/m08/l8-5)). Say so in your README's limitations.`,
        },
        {
          title: 'Complete the Compose file: health checks, memory limits, four services',
          body: `Open \`starter/compose.yaml\`. The infrastructure, PaySetu, the observability containers, the gateway and \`catalogue-service\` are there. At the first \`# STEP 4\`, add a readiness health check and a memory limit to the \`x-spring-service\` anchor, which every Spring service merges in:

\`\`\`yaml
  # Readiness over plain bash: the JRE image has no curl. Answers 200 only when the service is ready.
  healthcheck:
    test: ['CMD', 'bash', '-c', 'exec 3<>/dev/tcp/127.0.0.1/$\${SERVER_PORT}; printf "GET /actuator/health/readiness HTTP/1.0\\r\\n\\r\\n" >&3; head -n 1 <&3 | grep -q " 200"']
    interval: 3s
    timeout: 3s
    start_period: 60s
    retries: 20
  mem_limit: 640m
\`\`\`

The \`eclipse-temurin:25-jre\` image has no \`curl\` or \`wget\`, so the probe opens a TCP connection from bash and reads the status line of \`/actuator/health/readiness\`. \`$$\` stops Compose from interpolating the variable, so bash reads \`SERVER_PORT\` inside the container. Readiness includes the database (\`management.endpoint.health.group.readiness.include=readinessState,db\`), which is why the services may wait on PostgreSQL: [lesson 12.2](#/learn/m12/l12-2)'s rule is to keep databases out of liveness, not out of readiness.

At the second \`# STEP 4\`, add the four missing services, like \`catalogue-service\`:

\`\`\`yaml
  inventory-service:
    <<: *spring-service
    image: rasoi-rush/inventory-service:0.1.0-SNAPSHOT
    build: { context: ., args: { SERVICE: inventory-service } }
    environment:
      <<: *spring-env
      SERVER_PORT: 8082
    ports: ["127.0.0.1:8082:8082"]
    depends_on:
      postgres: { condition: service_healthy }
\`\`\`

\`order-service\` (8083) waits for \`postgres\` and \`kafka\` and adds \`RR_CHAOS_ENABLED: \${RR_CHAOS_ENABLED:-false}\` to its environment, so the chaos test can arm a relay crash; \`payment-service\` (8084) waits for \`postgres\` and \`paysetu\`; \`notification-service\` (8085) waits for \`postgres\` and \`kafka\`.

Why 640 MB? \`JAVA_TOOL_OPTIONS\` already sets \`-XX:MaxRAMPercentage=40\`, so the heap may grow to 256 MB, and the rest of the limit is for everything outside the heap: metaspace, the code cache, thread stacks, and the 80 MB AOT cache file mapped into memory ([lesson 12.3](#/learn/m12/l12-3)). Below 1,792 MB the JDK also picks Serial GC. In the recorded run, with \`-XX:MaxRAM\` imitating the limit, the peaks were 327 to 463 MB:

| Container | Peak under load | mem_limit |
|---|---|---|
| gateway | 450 MB | 640 MB |
| catalogue-service | 391 MB | 640 MB |
| inventory-service | 338 MB | 640 MB |
| order-service | 463 MB | 640 MB |
| payment-service | 359 MB | 640 MB |
| notification-service | 327 MB | 640 MB |
| PaySetu stub, PostgreSQL, Kafka, Valkey | 260, 160, 539 and 8 MB | 512, 512, 768 and 192 MB |
| total | 3,296 MB | 5,824 MB |

Now one command starts the stack:

\`\`\`terminal
$ docker compose --profile "*" up -d --wait --build
$ docker compose ps
$ docker stats --no-stream
\`\`\`

The first build compiles the six services once inside the image build and trains each service's AOT cache; later builds reuse the layers. \`docker compose ps\` lists 14 containers, \`healthy\` or, for the collector and Tempo, whose distroless images have no shell for a probe, \`running\`. \`docker stats\` shows each container's memory against its limit; note your numbers for the README. Stop the stack with \`docker compose --profile "*" down -v\` before you run \`./verify.sh\`, which starts its own.`,
        },
        {
          title: 'The load script: an open model with a warm-up',
          body: `Open \`starter/load/order-flow.js\` and find \`// STEP 5\`. Each iteration reads a product and places an order through the gateway; what is missing is how arrivals happen and what counts as passing:

\`\`\`javascript
const openModel = (startTime, duration) => ({
  executor: 'constant-arrival-rate',              // open model: arrivals do not wait for responses
  rate: RATE,
  timeUnit: '1s',
  startTime,
  duration,
  preAllocatedVUs: Math.max(20, RATE),
  maxVUs: RATE * 10,
});

export const options = {
  scenarios: {
    warmup: openModel('0s', WARMUP),
    order_flow: openModel(WARMUP, DURATION),
  },
  // Only the measured scenario counts; the warm-up is there so the JIT has compiled the hot paths.
  thresholds: {
    'http_req_duration{scenario:order_flow,name:place-order}': ['p(95)<300'],
    'http_req_duration{scenario:order_flow,name:product}': ['p(95)<300'],
    'checks{scenario:order_flow}': ['rate>0.99'],
    'iterations{scenario:order_flow}': ['count>0'],
    'dropped_iterations{scenario:order_flow}': ['count>=0'],   // reported, not judged: see the summary line
  },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
};
\`\`\`

A closed model (a fixed number of virtual users) slows its requests down when the system slows down, which hides queueing; an arrival rate keeps sending customers whatever happens, as the IPL-final crowd does ([lesson 12.5](#/learn/m12/l12-5)). The warm-up matters: in a run without one, the first 20 seconds had a median of 547 ms while the JIT compiled the hot paths, against about 50 ms afterwards.

P4 asks for p95 under 300 ms at *your measured sustainable rate*. Find it with a step test against the running stack (\`k6 run\` with your own k6, or the image \`grafana/k6:2.4.0\`), and keep the highest rate that passes with no dropped iterations:

\`\`\`terminal
$ for r in 50 100 150 200 300; do k6 run --quiet -e RATE=$r -e DURATION=60s -e WARMUP=20s load/order-flow.js | grep '^order flow'; done
order flow at 50/s for 60s after a 20s warm-up: 3001 orders, place-order median 53 ms, p95 91 ms, p99 113 ms, max 224 ms; product read p95 11 ms; checks 100.00 %, dropped 0, thresholds passed
order flow at 100/s for 60s after a 20s warm-up: 6001 orders, place-order median 63 ms, p95 115 ms, p99 154 ms, max 236 ms; product read p95 14 ms; checks 100.00 %, dropped 0, thresholds passed
order flow at 150/s for 60s after a 20s warm-up: 9001 orders, place-order median 80 ms, p95 207 ms, p99 302 ms, max 502 ms; product read p95 18 ms; checks 100.00 %, dropped 0, thresholds passed
order flow at 200/s for 60s after a 20s warm-up: 12001 orders, place-order median 59 ms, p95 157 ms, p99 227 ms, max 519 ms; product read p95 12 ms; checks 100.00 %, dropped 0, thresholds passed
order flow at 300/s for 60s after a 20s warm-up: 17813 orders, place-order median 638 ms, p95 1266 ms, p99 1664 ms, max 2826 ms; product read p95 95 ms; checks 99.87 %, dropped 188, thresholds FAILED
\`\`\`

Recorded on the course build machine (shared, Linux x86_64, 8 cores) on 29 December 2026, with the services as JVMs and other builds pushing the load average from 13 to 34, which is also why 150/s came out slower than 200/s. On that machine the sustainable rate was 200 orders a second (p95 157 ms). Record your own rate, your machine and the date; \`verify\` runs 50/s by default (\`RR_LOAD_RATE\` in \`.env\`).`,
        },
        {
          title: 'The chaos test\'s kill-and-recover loop',
          body: `Open \`starter/system-tests/src/test/java/in/rasoirush/system/KillAndRecoverTest.java\` and find \`// STEP 6\`. The provided \`OrderStream\` places orders through the gateway at \`RR_CHAOS_RATE\` a second (10 by default), each with its own \`Idempotency-Key\`, and retries every order with that key until the platform accepts it, as the customer app would. Write the loop that kills each service in turn while the orders flow:

\`\`\`java
for (String service : Env.SERVICES) {
    Instant killed = Instant.now();
    platform.kill(service);
    Platform.pause(outage.toMillis());
    platform.start(service);
    platform.awaitReady(service, Duration.ofSeconds(90));
    OrderStream.probe("probe-" + service, Duration.ofSeconds(90));   // a new order is confirmed and notified
    Duration recovered = Duration.between(killed, Instant.now());
    recoveries.add(new Recovery(service, killed, recovered, stream.acceptedBetween(killed, killed.plus(recovered))));
}
\`\`\`

\`Platform\` hides where the stack runs: with Docker, \`kill\` is \`docker compose kill -s SIGKILL\` and \`start\` is \`docker compose start\`; for JVMs, it kills the process and starts the same command line again. SIGKILL allows no graceful shutdown, like a crash or an \`OOMKilled\` pod, and the 5-second outage (\`RR_CHAOS_OUTAGE_SECONDS\`) plays the orchestrator noticing and restarting it. Recovery runs from the kill until a new order is confirmed *and* its SMS is recorded, so a service that is up but not yet consuming does not count as recovered. After the loop the test waits for every accepted order to finish, and counts an order as lost if it was never accepted, never finished, or appears twice.

With steps 2 to 4 done, but not 5 and 6, those two lines read, in a recorded run of the same starter:

\`\`\`terminal
$ ./verify.sh
...
[FAIL] load: load/order-flow.js has no constant-arrival-rate scenario with a p(95)<300 threshold yet (step 5)
[FAIL] chaos, kill and recover: 0 of 6 services killed and restarted (step 6); 31 orders placed meanwhile, 0 lost
...
\`\`\`

With the loop in place:

\`\`\`terminal
[PASS] chaos, kill and recover: each of the 6 services killed in turn (SIGKILL, restarted after 5 s) while 10 orders/s flowed: 619 orders accepted, 619 confirmed, 0 lost or duplicated (771 client retries); recovery 8.3 to 11.2 s, limit 60 s (gateway 9.8 s, catalogue-service 9.7 s, inventory-service 8.3 s, order-service 11.2 s, payment-service 9.0 s, notification-service 10.8 s)
\`\`\`

Nothing was lost because each layer covers a different death. While the gateway is down, clients retry with their key. While inventory or payment is down, the saga waits in its state and \`SagaRetrier\` drives it again. If \`order-service\` dies mid-request, its saga's lease expires after 10 s and the retrier takes over, while the client's retry is answered with the same order. If \`notification-service\` dies, Kafka keeps the events; the restarted consumer rejoins after the dead member's session times out (10 s here; Kafka's default of 45 s made notification-service take 45.6 s to recover in an early run). The next three checks are the M11 chaos script against the running stack: a relay that crashes after Kafka's acknowledgement, the same message delivered twice at every hop, and PaySetu answering after the 1-second timeout.`,
        },
        {
          title: 'Write the README and three ADRs, and record the demo',
          body: `Your capstone repository is published as its documents. Fill \`starter/README.md\`: every \`STEP 7\` line becomes your text, under the seven sections that [lesson 13.4](#/learn/m13/l13-4) and P4 ask for: overview, architecture (the C4 container diagram is already there, as Mermaid), run it, decisions, test strategy, results and limitations. Take every number from your own run: \`system-tests/target/system-report/\` holds \`load.md\`, \`memory.md\`, \`start-up.md\` and \`kill-recover.csv\`, and your step test gives the sustainable rate. Write each number with its rate, machine and date, and say plainly that this is a project measured on your laptop.

Copy \`docs/adr/template.md\` to \`docs/adr/0001-...md\`, \`0002-...md\` and \`0003-...md\` and write three decisions in Michael Nygard's format: status, context, decision, consequences, including the costs. Good candidates are the decisions of [lesson 13.3](#/learn/m13/l13-3): orchestration rather than choreography, the outbox with a polling relay rather than CDC, and the AOT cache rather than a native image; the start-up check gives you the numbers for the last one. Then fill \`docs/demo-script.md\`: seven moments that end by 3:00, from the running stack to an order, its trace in Grafana's Tempo view, the load test on the RED dashboard, a service killed while orders flow, and the limitations. Record the demo with a free screen recorder such as OBS Studio, and link the video from your README.

The reference solution has a worked example of each: \`solution/README.md\`, \`solution/docs/adr/\` and \`solution/docs/demo-script.md\`.`,
        },
        {
          title: 'Verify',
          body: `From the lab folder, run the whole proof against your capstone:

\`\`\`terminal
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\` and the last line \`PASS\`. On a laptop, \`OCI images\` and \`Prometheus, Grafana and Tempo\` run too: verify builds the six images, checks that each runs as user 10001, checks that Prometheus scrapes all six services, and checks that Grafana serves the dashboard. They are \`[SKIP]\` only with \`RR_EXTERNAL_SERVICES=true\`, or when you leave out the \`obs\` profile.`,
        },
        {
          title: 'Stretch: a recipe-to-basket endpoint behind a feature flag',
          body: `Optional, and not checked by \`verify\`. P4 suggests a Spring AI endpoint that turns "paneer tikka for two" into a basket of SKUs. [Lesson 13.1](#/learn/m13/l13-1)'s worked example (\`examples/m13/l13-1/recipe-basket\`) has the pieces: \`ChatClient\` with structured output into a \`RecipeBasket\` record, a stock-checking tool, and an advisor that masks personal data before anything leaves the service. To add it to the capstone without putting the model on the checkout path:

1. Put the endpoint in \`catalogue-service\`, as \`POST /recipes/basket\`, in a \`@Configuration\` with \`@ConditionalOnProperty(name = "rr.features.recipe-basket.enabled", havingValue = "true")\`, so that with the flag off the bean does not exist and the route answers 404.
2. Run a local model with Ollama (\`spring-ai-starter-model-ollama\`, Spring AI 2.1.1), give the call a read timeout of a few seconds, and answer 200 with an empty basket when the model is slow or down.
3. Validate the model's record like any request body: every SKU must exist in the catalogue and quantities must be small positive numbers.
4. Add a gateway route for \`POST /api/catalogue/recipes/basket\` with a rate limit of its own, and tests for the flag off, a timeout and an unknown SKU.

Keep it out of the Compose file's default profiles: a local model needs several gigabytes of memory.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (8 cores, shared with other builds) with PostgreSQL 19.0, Valkey 9.2.2 and Kafka 4.4.0 provided from outside, so the services ran as JVMs. On a laptop the \`platform\` line reads \`docker compose up --wait: 14 containers ...\`, the \`OCI images\` and \`Prometheus\` lines run instead of being skipped, and every number differs.

\`\`\`terminal
$ ./verify.sh solution
[PASS] build: ./mvnw verify, 7 modules, 21 tests, 0 failed, 0 skipped (96 s)
[PASS] platform: PostgreSQL, Valkey and Kafka provided from outside (RR_EXTERNAL_SERVICES=true); the PaySetu stub and 6 services started as JVMs the way the images run them (extracted jars, AOT cache, memory limits and JVM flags from compose.yaml); all ready 58 s after the start, AOT training included
[SKIP] OCI images: no Docker here; with Docker, verify builds the 6 images from the Dockerfile and checks that each runs as user 10001
[PASS] compose.yaml: 14 containers in the profiles cache, db, kafka, obs, paysetu, services; every one has a mem_limit (7,232 MB in total) and a pinned image; the 10 platform containers have health checks, and the 6 services wait for healthy infrastructure and size their heap with MaxRAMPercentage
[PASS] gateway routes: GET /api/catalogue/products/RR-SKU-0042 -> catalogue-service (200), POST /api/orders -> order-service (400 for quantity 0)
[PASS] saga through the gateway: Ananya's 2 x RR-SKU-0042 CONFIRMED (₹60.00, 2 units reserved at PNQ-BANER, payment CAPTURED, 2 SMS); 3 meal kits at BLR-HSR CANCELLED, out of stock, nothing charged; a blocked UPI payer CANCELLED with the reservation RELEASED; the second product read came from the Valkey cache
[PASS] one trace per order: X-Trace-Id d7d07767dbade1e61c472c7055cfdf2a of RR-PNQ-2026-000001 appears in the logs of gateway, order-service, inventory-service, payment-service, notification-service
[PASS] rate limit: 10 orders a minute per customer, buckets in Valkey: Ananya's 11th order got 429 (X-RateLimit-Remaining: 0), another customer got 201, an order without X-Customer-Id got 403
[PASS] load: k6 open model, 3,001 orders at 50 orders/s for 60s: place-order p95 78 ms, p99 108 ms, max 188 ms; product read p95 7 ms; 0.00 % failed checks, 0 dropped (threshold p95 < 300 ms); 8 CPUs (Intel(R) Xeon(R) Platinum 8488C), 31 GB RAM, Linux amd64
[PASS] memory: every service stayed below its mem_limit: peak during the load test (JVM processes), in MB: gateway 450/640, catalogue-service 391/640, inventory-service 338/640, order-service 463/640, payment-service 359/640, notification-service 327/640; 10 containers or processes measured, 3,296 MB in total
[PASS] chaos, kill and recover: each of the 6 services killed in turn (SIGKILL, restarted after 5 s) while 10 orders/s flowed: 619 orders accepted, 619 confirmed, 0 lost or duplicated (771 client retries); recovery 8.3 to 11.2 s, limit 60 s (gateway 9.8 s, catalogue-service 9.7 s, inventory-service 8.3 s, order-service 11.2 s, payment-service 9.0 s, notification-service 10.8 s)
[PASS] chaos, relay crash: order-service halted after Kafka acknowledged a batch and before marking it published; after the restart the relay sent it again: 13 records on order-events for 10 events (3 published twice), 10 SMS, 5 of 5 orders CONFIRMED, none twice
[PASS] chaos, duplicate delivery: 3 identical POSTs -> [201, 200, 200], 1 order; the payment command again -> 200 replayed, PaySetu calls 1 -> 1; the reservation again -> 200, reserved 226 -> 226; OrderConfirmed delivered again -> 1 SMS
[PASS] chaos, payment timeout: the order answered 202 PENDING after 1.1 s (payment-service waits 1 s for PaySetu); CONFIRMED 2.1 s after it was sent; PaySetu got 2 calls with 1 Idempotency-Key, payment rows 1 (CAPTURED, 2 attempts), stock reserved +1: charged once
[PASS] ledger: 5,147 orders (5,145 confirmed, 2 cancelled), 0 stuck; 0 double charges: PaySetu took 5,146 charges, one key per order, ₹788,660.00 captured; stock consistent in 28 of 28 rows; 10,294 events relayed, each sent as exactly one SMS
[PASS] start-up, JVM vs AOT cache (process start to "Started", the faster of two starts each, next to the running stack): gateway 3.35 -> 1.59 s, catalogue-service 4.01 -> 1.97 s, inventory-service 3.13 -> 1.61 s, order-service 3.76 -> 2.03 s, payment-service 4.92 -> 2.08 s, notification-service 4.36 -> 2.60 s; median saving 51 %; 8 CPUs (Intel(R) Xeon(R) Platinum 8488C), 31 GB RAM, Linux amd64
[PASS] dashboards: rasoi-rush-red.json, 10 panels, 12 queries over 6 metrics, every one exported by the services: cache_gets_total, http_server_requests_seconds_bucket, http_server_requests_seconds_count, jvm_memory_used_bytes, rasoi_notifications_total, rasoi_orders_finished_total
[SKIP] Prometheus, Grafana and Tempo: the obs profile runs only with Docker Compose
[PASS] docs: README.md has the 7 sections (overview, C4 container diagram, run steps, decisions, test strategy, results, limitations); 3 ADRs with status, context, decision and consequences; a 7-part demo script that ends by 3:00
PASS
\`\`\`

The same output is in \`expected-output.txt\`. The trace and observability claims were also checked outside \`verify\`, with the binaries of Prometheus 3.17.0, the OpenTelemetry Collector 0.167.0 and Tempo 3.1.2 and this lab's configuration: one order gave one trace of 13 spans from 6 services in Tempo, and all 12 dashboard queries returned data from Prometheus scraping the six services.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded runs it printed the same lines as \`verify.sh\`, apart from the times.

The script runs \`./mvnw -B -q clean verify\`, then \`java -jar system-tests/target/system-tests.jar start\`, then the system checks with \`./mvnw -pl system-tests surefire:test -DskipSystemTests=false\`, and always ends with \`java -jar system-tests/target/system-tests.jar stop\` (\`docker compose down -v\`). With \`RR_EXTERNAL_SERVICES=true\` it takes PostgreSQL, Valkey and Kafka from \`RR_PG_PORT\`, \`RR_REDIS_PORT\` and \`RR_KAFKA_BOOTSTRAP\` and creates the \`notifications\` database if it is missing. You can run the same commands yourself, and a single check with \`-Dtest=LedgerTest\`.

| Line | What it checks |
|---|---|
| \`build\` | the six services' 21 unit, slice and Testcontainers tests pass |
| \`platform\`, \`OCI images\` | one command starts the stack; with Docker, the six images are built and run as user 10001 |
| \`compose.yaml\` | every container has a profile, a \`mem_limit\` and a pinned image; the platform containers have health checks; the services wait for healthy infrastructure and size their heap from the limit |
| \`gateway routes\`, \`saga\`, \`one trace per order\`, \`rate limit\` | the routes; one confirmed order and both compensations through the gateway; one \`X-Trace-Id\` in the logs of five services; 429 for the eleventh order in a minute |
| \`load\`, \`memory\` | k6 at \`RR_LOAD_RATE\` after a 30 s warm-up: p95 under 300 ms and at least 90 % of the expected orders; every service's peak memory under its limit |
| \`chaos, kill and recover\` | each service killed while orders flow: no order lost or duplicated, recovery within 60 s |
| \`relay crash\`, \`duplicate delivery\`, \`payment timeout\` | the M11 faults: events published twice but sent once; replays at every hop; a timed-out payment charged once |
| \`ledger\` | every order, payment, reservation and SMS since the start reconciles, against PaySetu's journal |
| \`start-up\`, \`dashboards\`, \`docs\` | the AOT cache used and saving at least 20 % at the median; every dashboard query uses an exported metric; the README, ADRs and demo script are complete |`,
      failures: [
        {
          symptom: '`GatewayRoutesTest ... expected:<200 OK> but was:<404 NOT_FOUND>` after steps 2 and 3',
          fix: `No route matched. Check the property indexes (\`routes[0]\`, \`routes[1]\`, each with its own \`predicates[n]\` and \`filters[n]\`), the \`Path=\` patterns with \`/**\`, and that the order route is a \`@Bean\` in a class Spring scans. A 404 *from the service* has a JSON body: then the route matched but the prefix was not stripped, so \`catalogue-service\` received \`/api/catalogue/products/...\`; use \`StripPrefix=2\` there and \`stripPrefix(1)\` for orders. Run \`./mvnw -B -pl gateway test\` until the four tests pass.`,
        },
        {
          symptom: '`docker compose up --wait failed`: a service is `unhealthy` or exited with code 137',
          fix: `Read \`docker compose ps -a\` and \`docker compose logs <service>\`. An \`unhealthy\` service that logs \`Started ...Application\` has a broken probe: copy the health check of step 4 exactly, with \`bash -c\`, \`$$\` and the \`\\r\\n\` sequences. Exit code 137 with \`docker inspect --format '{{.State.OOMKilled}}' rasoi-rush-order-service-1\` printing \`true\` means the kernel killed it at its memory limit: raise \`mem_limit\` or lower \`-XX:MaxRAMPercentage\`, and check the result with \`docker stats\`. If Docker Desktop itself runs out of memory, give WSL 2 more or set \`RR_COMPOSE_PROFILES\` without \`obs\`.`,
        },
        {
          symptom: '`[FAIL] load: thresholds failed: ... place-order p95 ...`',
          fix: `Your laptop cannot sustain the rate, or the run measured the warm-up. Check that the \`order_flow\` scenario starts at \`WARMUP\` and that the thresholds name \`scenario:order_flow\`. Then run the step test of step 5 and set \`RR_LOAD_RATE\` in \`.env\` to your sustainable rate; P4 asks for p95 under 300 ms at the rate you measured, not at someone else's. Close other heavy programs while you measure, and record the machine with the number.`,
        },
        {
          symptom: '`[FAIL] chaos, kill and recover: N lost`, or `was not ready within 90 s`',
          fix: `The loop must start the service again and wait for its readiness before the probe: without \`platform.start\`, every later order waits for a service that never returns and is counted as lost. A service that does not become ready within 90 s is usually short of memory on the laptop; look at its log (\`docker compose logs\` or \`system-tests/target/stack/<service>.log\`).`,
        },
        {
          symptom: '`port is already allocated` on 5432, 6379, 9092 or 8080',
          fix: `Another stack holds the port, often \`labs/infra\` or an earlier lab. Stop it with \`docker compose -f ../infra/compose.yaml --profile "*" down\`, or change the ports in \`.env\` (copied from \`.env.example\`); \`compose.yaml\` and the system checks both read them.`,
        },
      ],
      cleanup: `Stop the stack, delete its data and see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile "*" down -v
$ docker system df
\`\`\`

\`verify\` already ends with \`docker compose down -v\`. The six \`rasoi-rush/*\` images and the build cache of the image builds stay; remove them with \`docker image rm $(docker image ls -q --filter 'reference=rasoi-rush/*')\` and \`docker builder prune\` when you need the space. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `The IPL final is expected to bring three times your measured sustainable rate for twenty minutes. Using only the evidence this harness gives you (p95 by service, peak memory, open sagas, recovery times), which component would you scale or change first, how would you prove the change with a rerun, and what would your fourth ADR say?`,
      done: `\`./verify.sh\` ends with \`PASS\`: the build and the system checks pass, order-flow p95 is under 300 ms at your rate, killing each service loses no orders and recovers within 60 seconds, the three faults leave no double charge and consistent stock, and the README, ADRs and demo script are written.`,
    },
  ],
};
