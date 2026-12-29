// Lab page for module 3 (portfolio project P1). The lab folder's README.md carries the same
// content; both are generated from one source so they cannot drift apart.
export default {
  labs: [
    {
      id: 'lab-m03-catalogue-service',
      title: 'catalogue-service with a correlation-ID starter and health groups',
      after: 'l3-5',
      minutes: 60,
      dir: 'labs/m03-catalogue-service',
      project: 'P1',
      goal: `Launch week taught the catalogue team two things. During a PostgreSQL restart in staging, Kubernetes kept sending product lookups to \`catalogue-service\` pods that could not answer them, because the readiness probe said "ready" whatever the database did. And when the order team asked which of their failed calls had reached the catalogue, nobody could tell: the log lines of one request had nothing in common.

In this lab you fix both in \`catalogue-service\` (Spring Boot 4.2.1 on Java 25, Flyway and \`JdbcClient\` on the \`catalogue\` database), the way a platform team would. The correlation ID lives in a small starter of your own, \`correlation-id-spring-boot-starter\`, that any Rasoi Rush service adds as one dependency ([lesson 3.2](#/learn/m03/l3-2)). You write its servlet filter, which reads or creates \`X-Correlation-Id\`, puts it in the MDC and echoes it; you make it an auto-configuration that backs off when a service brings its own filter; you make Boot's JSON log write a \`correlationId\` on every line, including the lines written outside any request ([lesson 3.4](#/learn/m03/l3-4)); and you put PostgreSQL into the readiness group but not the liveness group ([lesson 3.5](#/learn/m03/l3-5)).

\`verify.sh\` then proves it with the real jar, started with the \`prod\` profile group. It cuts PostgreSQL off behind a small TCP relay, watches readiness turn 503 while liveness stays 200, brings the database back, and reads every line the service logged.`,
      setup: `You need JDK 25 (\`java -version\` prints 25), Docker, and a clone of the course repository. On Windows 11, work in the WSL 2 Ubuntu terminal with the repository in the Linux file system (for example under \`~/rasoi-rush\`, not \`/mnt/c\`), and switch on Docker Desktop's WSL integration for Ubuntu. On macOS and Linux, use a normal terminal. The commands are the same on all three.

\`\`\`terminal
$ cd labs/m03-catalogue-service
$ java -version
$ docker compose version
\`\`\`

| Path | What it is |
|---|---|
| \`starter/\` | your project: a Maven build with two modules and its own \`./mvnw\`; the gaps are marked \`STEP 2\` to \`STEP 5\` |
| \`solution/\` | the reference solution, for after you have tried |
| \`compose.yaml\` | PostgreSQL 19 with a \`catalogue\` database, profile \`db\` |
| \`tools/DbRelay.java\` | a small TCP relay that \`verify.sh\` puts between the service and PostgreSQL |
| \`verify.sh\`, \`verify.ps1\` | the checks; \`./verify.sh\` checks \`starter/\` |
| \`.env.example\` | local ports and passwords; copy it to \`.env\` to change them |

The root \`pom.xml\` of \`starter/\` builds two modules, the starter first, because \`catalogue-service\` depends on it:

- \`correlation-id-spring-boot-starter\` holds \`CorrelationIdFilter\` (step 2), \`autoconfigure/CorrelationIdAutoConfiguration\` and \`CorrelationIdProperties\` (step 3), \`logging/CorrelationIdJsonMembersCustomizer\` (step 4), the two registration files under \`src/main/resources/META-INF\`, and 15 tests: \`CorrelationIdFilterTest\` with Spring's mock servlet objects, \`CorrelationIdAutoConfigurationTest\` with \`WebApplicationContextRunner\`, and \`CorrelationIdJsonMembersCustomizerTest\`, which runs Boot's real ECS encoder.
- \`catalogue-service\` holds \`application.yaml\` (profiles, JSON logs and probes; step 5), the migration \`V1__create_product.sql\` with the seven catalogue products, \`ProductController\` for \`GET /products\` and \`GET /products/{sku}\`, \`ApiErrors\` with problem details and a \`503\` while PostgreSQL is unreachable, and 12 tests.

\`./mvnw test\` starts \`postgres:19\` with Testcontainers (the \`TestcontainersConfiguration\` test class), so Docker must be running; the first run also downloads Maven 3.10.3, the dependencies and the image. \`./verify.sh\` instead starts \`compose.yaml\` and runs the tests against it with \`RR_EXTERNAL_SERVICES=true\`, which makes \`TestcontainersConfiguration\` back off. The same switch saves a container start on every test run you make yourself:

\`\`\`terminal
$ docker compose --profile db up -d --wait
$ export RR_EXTERNAL_SERVICES=true SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/catalogue
\`\`\``,
      steps: [
        {
          title: 'Watch the starter fail, and see how the outage is staged',
          body: `Run the checks against the untouched starter. The first run takes a few minutes while Maven and the \`postgres:19\` image download; later runs take under a minute.

\`\`\`terminal
$ ./verify.sh
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 54049
[FAIL] ./mvnw verify: 27 tests, 18 failed (10 s); first problems:
        CorrelationIdFilterTest.generatesAUuidWhenTheCallerSendsNone:33 Expecting actual not to be null
        CorrelationIdFilterTest.keepsASafeIdFromTheGateway:25 expected: "c-7f3a9c21-baner" but was: null
        CorrelationIdFilterTest.readsTheHeaderItWasGiven:63 expected: "req-0000-1111" but was: null
[PASS] profile group: --spring.profiles.active=prod started with prod, json-logs, pg-large-pool
[PASS] PostgreSQL reachable: readiness 200, liveness 200 (readiness does not list db)
[FAIL] PostgreSQL unreachable for 15 s, yet readiness answered 200: it does not check the database (liveness 200, GET /products/RR-SKU-0311 gave no answer within 10 s)
[FAIL] PostgreSQL reachable again: not checked, because readiness never went down
[FAIL] correlation ID: sent X-Correlation-Id c-7f3a9c21-baner, the response carried 'no such header'
[FAIL] JSON log: 0 of 174 lines have correlationId (0 inside requests, 0 outside with "none")
[FAIL] secrets: the bearer token sent in Authorization appears in 2 log lines
FAIL
\`\`\`

This run was recorded in the course build sandbox with PostgreSQL provided from outside; on your laptop the first line reads \`PostgreSQL 19 started with Docker Compose on port 5432\`. Read the lines from the bottom up:

- **secrets**: the starter's \`RequestLogging\` class switches on Spring's \`CommonsRequestLoggingFilter\` with every header, so the gateway's \`Authorization: Bearer ...\` token reached the log. It also writes two lines per request, which is where most of the 174 lines come from: the script polls readiness four times a second.
- **JSON log** and **correlation ID**: the log is JSON (the \`json-logs\` profile is already set up), but no line has a \`correlationId\`, and the response did not echo the header. The starter module exists, but nothing registers its filter yet.
- **PostgreSQL unreachable**: readiness stayed 200 for 15 s with the database gone, because the readiness group checks only \`readinessState\`. The product request hung for the whole 10 s that the script waits, because HikariCP waits 30 s for a connection by default.
- **profile group** already passes: \`--spring.profiles.active=prod\` activates \`prod\`, and the group \`spring.profiles.group.prod: [json-logs, pg-large-pool]\` in \`application.yaml\` adds the other two ([lesson 3.3](#/learn/m03/l3-3)).

The outage is staged, not hoped for. \`verify.sh\` does not stop PostgreSQL. It starts the jar with \`SPRING_DATASOURCE_URL\` pointing at \`tools/DbRelay.java\`, a relay on a free local port that forwards every byte to PostgreSQL. Stopping the relay breaks every pooled connection and refuses new ones, which is exactly what the service sees in a network partition or a database restart; starting it again on the same port brings the database back. Because the database keeps running, the same check works with Docker on your laptop and with an external PostgreSQL in CI.`,
        },
        {
          title: 'Write the correlation-ID filter',
          body: `Open \`starter/correlation-id-spring-boot-starter/src/main/java/in/rasoirush/correlation/CorrelationIdFilter.java\` and find \`// STEP 2\`. Replace the single \`chain.doFilter(...)\` call with the three parts the comment lists:

1. Read the header named \`this.headerName\`. Keep its value only if the \`SAFE\` pattern, \`[A-Za-z0-9-]{8,64}\`, matches the whole value; otherwise use \`UUID.randomUUID().toString()\`.
2. \`MDC.put(MDC_KEY, id)\` and \`response.setHeader(this.headerName, id)\`.
3. Call the chain inside \`try\`, and remove the entry in \`finally\`:

\`\`\`java title="CorrelationIdFilter.java (the end of doFilterInternal)"
        try {
            chain.doFilter(request, response);
        }
        finally {
            MDC.remove(MDC_KEY);   // the thread serves another request next
        }
\`\`\`

The check in part 1 matters because a caller controls the header and its value lands in every log line of the request. \`replacesAnIdThatIsUnsafeToLog\` sends a value with a line break followed by \`{"message":"forged"}\`: written as it is, it would forge a second log line. The \`finally\` matters because Tomcat reuses its threads; without it, the next request on the same thread would log under this request's ID. The class is a \`OncePerRequestFilter\` that implements \`Ordered\` with \`HIGHEST_PRECEDENCE\`, so it runs at the front of the filter chain, ahead of Spring Security's filters (module 8).

\`\`\`terminal
$ cd starter
$ ./mvnw -pl correlation-id-spring-boot-starter test -Dtest=CorrelationIdFilterTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.206 s -- in in.rasoirush.correlation.CorrelationIdFilterTest
[INFO] Tests run: 5, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\``,
        },
        {
          title: 'Turn the filter into an auto-configuration',
          body: `A filter class in a library does nothing until a context creates it. \`catalogue-service\` scans only \`in.rasoirush.catalogue\`, and the starter's packages are outside that scan on purpose: a library must not depend on the package names of the services that use it.

Open \`autoconfigure/CorrelationIdAutoConfiguration.java\` and find \`// STEP 3\`. Annotate the class with \`@AutoConfiguration\`, \`@ConditionalOnWebApplication(type = Type.SERVLET)\`, \`@ConditionalOnBooleanProperty(name = "rasoi.correlation-id.enabled", matchIfMissing = true)\` and \`@EnableConfigurationProperties(CorrelationIdProperties.class)\`, and give the bean method \`@ConditionalOnMissingBean(CorrelationIdFilter.class)\`. \`@AutoConfiguration\` is in \`org.springframework.boot.autoconfigure\`, the three conditions in its \`condition\` subpackage (\`Type\` is \`ConditionalOnWebApplication.Type\`), and \`@EnableConfigurationProperties\` in \`org.springframework.boot.context.properties\`. Then put the class's fully qualified name, \`in.rasoirush.correlation.autoconfigure.CorrelationIdAutoConfiguration\`, on its own line in \`src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports\`.

Each condition answers one question from [lesson 3.2](#/learn/m03/l3-2): is this a servlet application at all, has someone switched the starter off, and has the service already defined its own filter? Because Boot evaluates auto-configuration after every user bean definition is registered, \`@ConditionalOnMissingBean\` sees the service's own \`CorrelationIdFilter\` and backs off.

\`\`\`terminal
$ ./mvnw -pl correlation-id-spring-boot-starter test -Dtest=CorrelationIdAutoConfigurationTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 6, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.651 s -- in in.rasoirush.correlation.autoconfigure.CorrelationIdAutoConfigurationTest
[INFO] Tests run: 6, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

Now look at the decision in the real service. Start PostgreSQL (\`docker compose -f ../compose.yaml --profile db up -d --wait\`), package without the tests, start the jar with \`--debug\`, stop it with Ctrl+C once \`debug.log\` contains \`Started CatalogueApplication\` (a few seconds), and search the condition report:

\`\`\`terminal
$ ./mvnw -q package -Dmaven.test.skip=true
$ java -jar catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar --debug > debug.log
$ grep -A 2 CorrelationIdAutoConfiguration debug.log
   CorrelationIdAutoConfiguration matched:
      - found 'session' scope (OnWebApplicationCondition)
      - @ConditionalOnBooleanProperty (rasoi.correlation-id.enabled=true) matched (OnPropertyCondition)
--
   CorrelationIdAutoConfiguration#correlationIdFilter matched:
      - @ConditionalOnMissingBean (types: in.rasoirush.correlation.CorrelationIdFilter; SearchStrategy: all) did not find any beans (OnBeanCondition)
\`\`\`

If the class is missing from the report altogether, Boot never found it: check the path and the name of the imports file. In the recorded run of \`./verify.sh\` after this step, the correlation ID line passed, and the JSON log line read \`149 of 174 lines have correlationId (149 inside requests, 0 outside with "none")\`: every line written inside a request has its ID, and every start-up and shutdown line still has none.`,
        },
        {
          title: 'Give every JSON line a correlationId, and stop the token leak',
          body: `Boot writes a JSON member for every MDC entry, so a line written outside a request, by the \`main\` thread at start-up, the shutdown hook or a HikariCP thread, has no \`correlationId\` at all. A search for one request then works, but a dashboard that groups by \`correlationId\` silently drops every start-up, shutdown and connection-pool line, and "every line has correlationId" is false. The starter therefore gives those lines a documented value, \`none\`, configurable as \`rasoi.correlation-id.outside-request\`.

Open \`logging/CorrelationIdJsonMembersCustomizer.java\` and find \`// STEP 4\`. Add one member to Boot's JSON writer:

\`\`\`java title="CorrelationIdJsonMembersCustomizer.java (customize)"
        members.add(CorrelationIdFilter.MDC_KEY,
                (event) -> event.getMDCPropertyMap().containsKey(CorrelationIdFilter.MDC_KEY) ? null : this.outsideRequest)
                .whenNotNull();
\`\`\`

The extractor returns \`null\` for a line that already has the MDC entry, and \`whenNotNull()\` then leaves the member out, so no line ever carries two \`correlationId\` members. Now register the class: in \`META-INF/spring.factories\`, add the key \`org.springframework.boot.logging.structured.StructuredLoggingJsonMembersCustomizer\` with the class name as its value, as the comment there describes. It cannot be a bean: Boot's logging system starts in step 3 of \`SpringApplication.run\`, when the \`Environment\` is ready and long before the context creates any bean ([lesson 3.1](#/learn/m03/l3-1)). Boot passes that \`Environment\` to the constructor, which is how the customizer reads its setting.

\`\`\`terminal
$ ./mvnw -pl correlation-id-spring-boot-starter test -Dtest=CorrelationIdJsonMembersCustomizerTest | grep -E "Tests run:|BUILD"
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.363 s -- in in.rasoirush.correlation.logging.CorrelationIdJsonMembersCustomizerTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\`

Then stop the token leak. Delete \`catalogue-service/src/main/java/in/rasoirush/catalogue/RequestLogging.java\`, and in \`application.yaml\` delete the \`logging.level\` entry for \`org.springframework.web.filter.CommonsRequestLoggingFilter\`. \`setIncludeHeaders(true)\` writes every header, and headers carry bearer tokens, session cookies and API keys. \`setHeaderPredicate(...)\` could mask some of them, but a list of headers to hide is always one header behind; the rule from [lesson 3.4](#/learn/m03/l3-4) is not to log headers or bodies wholesale at all.

These two lines from the recorded run show the result. The first was written at start-up by the \`main\` thread; the second inside the request that sent \`X-Correlation-Id: c-7f3a9c21-baner\`:

\`\`\`json
{"@timestamp":"2026-12-29T07:26:45.528345099Z","log":{"level":"INFO","logger":"in.rasoirush.catalogue.CatalogueApplication"},"process":{"pid":166,"thread":{"name":"main"}},"service":{"name":"catalogue-service","version":"0.1.0-SNAPSHOT","environment":"prod"},"message":"Started CatalogueApplication in 2.8 seconds (process running for 3.134)","tags":["COMMONS-LOGGING"],"ecs":{"version":"8.11"},"correlationId":"none"}
{"@timestamp":"2026-12-29T07:26:45.679342999Z","log":{"level":"INFO","logger":"in.rasoirush.catalogue.ProductController"},"process":{"pid":166,"thread":{"name":"http-nio-auto-1-exec-1"}},"service":{"name":"catalogue-service","version":"0.1.0-SNAPSHOT","environment":"prod"},"message":"product lookup","correlationId":"c-7f3a9c21-baner","sku":"RR-SKU-0042","ecs":{"version":"8.11"}}
\`\`\``,
        },
        {
          title: 'Make readiness wait for PostgreSQL',
          body: `Open \`catalogue-service/src/main/resources/application.yaml\`, find the three \`# STEP 5\` comments in the first document (the one without \`spring.config.activate.on-profile\`, so they apply in every environment), and add:

\`\`\`yaml title="application.yaml (the three settings)"
spring:
  datasource:
    hikari:
      connection-timeout: 2000
  lifecycle:
    timeout-per-shutdown-phase: 20s
management:
  endpoint:
    health:
      group:
        readiness:
          include: readinessState,db
\`\`\`

Merge them into the existing keys rather than pasting a second \`spring:\` or \`management:\` block, which YAML does not allow in one document.

- \`include: readinessState,db\` makes \`/actuator/health/readiness\` ask \`DataSourceHealthIndicator\` too. Liveness keeps its default, \`livenessState\` only: Kubernetes restarts a pod whose liveness fails, and one PostgreSQL blip would then restart every pod at once ([lesson 3.5](#/learn/m03/l3-5)).
- \`connection-timeout: 2000\` is in milliseconds, because HikariCP's setter takes a \`long\`; \`2s\` fails to bind. A probe or a product request now gives up after 2 s instead of 30 s.
- \`timeout-per-shutdown-phase: 20s\` gives in-flight requests 20 s after \`SIGTERM\`, inside the 30 s that Kubernetes waits by default before it kills the pod.

\`\`\`terminal
$ ./mvnw test -Dtest=ProbesTest -Dsurefire.failIfNoSpecifiedTests=false | grep -E "Tests run:|BUILD"
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 3.450 s -- in in.rasoirush.catalogue.ProbesTest
[INFO] Tests run: 4, Failures: 0, Errors: 0, Skipped: 0
[INFO] BUILD SUCCESS
\`\`\``,
        },
        {
          title: 'Run the service, cut PostgreSQL off, and shut down gracefully',
          body: `Run the real service the way production does, with the \`prod\` group. From \`starter/\`, in one terminal:

\`\`\`terminal
$ docker compose -f ../compose.yaml --profile db up -d --wait
$ ./mvnw -q package -Dmaven.test.skip=true
$ java -jar catalogue-service/target/catalogue-service-0.1.0-SNAPSHOT.jar --spring.profiles.active=prod
\`\`\`

The terminal fills with JSON lines, each ending in \`"correlationId":"none"\` until the first request arrives. In a second terminal, send a request as the gateway would, then stop PostgreSQL, read the probes, and start it again:

\`\`\`terminal
$ curl -si -H 'X-Correlation-Id: c-7f3a9c21-baner' localhost:8081/products/RR-SKU-0042 | grep -iE '^(HTTP|x-correlation-id)|^\\{'
HTTP/1.1 200 
X-Correlation-Id: c-7f3a9c21-baner
{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","category":"dairy","price":30.00}

$ curl -s -w ' %{http_code}\\n' localhost:8081/actuator/health/readiness
{"components":{"db":{"status":"UP"},"readinessState":{"status":"UP"}},"status":"UP"} 200
$ docker compose -f ../compose.yaml --profile db stop postgres
$ curl -s -w ' %{http_code}\\n' localhost:8081/actuator/health/readiness
{"components":{"db":{"status":"DOWN"},"readinessState":{"status":"UP"}},"status":"DOWN"} 503
$ curl -s -w ' %{http_code}\\n' localhost:8081/actuator/health/liveness
{"status":"UP"} 200
$ curl -s -w ' %{http_code}\\n' localhost:8081/products/RR-SKU-0042
{"detail":"The catalogue is temporarily unavailable; try again in a few seconds","status":503,"title":"Catalogue unavailable","type":"https://api.rasoirush.in/problems/catalogue-unavailable"} 503
$ docker compose -f ../compose.yaml --profile db start postgres
$ curl -s -w ' %{http_code}\\n' localhost:8081/actuator/health/readiness
{"components":{"db":{"status":"UP"},"readinessState":{"status":"UP"}},"status":"UP"} 200
\`\`\`

The \`curl\` lines were recorded in the course build sandbox, where PostgreSQL runs as a local server: it was stopped with \`pg_ctl stop -m fast\` and started with \`pg_ctl start\`, which is what \`docker compose stop\` and \`start\` do to the container's server. The Docker commands print their own progress lines, not shown here. Wait a few seconds after \`start\` before the last \`curl\`. Note what the client saw during the outage: a \`503\` problem detail with \`Retry-After: 5\` from \`ApiErrors\`, after the 2 s connection timeout, and no host name, SQL or stack trace.

Finally, press Ctrl+C in the first terminal. The JVM runs the same shutdown hook as for the \`SIGTERM\` that Kubernetes sends, and the last lines read \`Commencing graceful shutdown. Waiting for active requests to complete\` and \`Graceful shutdown complete\`, both with \`"correlationId":"none"\`.`,
        },
        {
          title: 'Verify',
          body: `From the lab folder, run the checks against your starter:

\`\`\`terminal
$ cd ..
$ ./verify.sh
\`\`\`

Every line must be \`[PASS]\` and the last line must be \`PASS\`. The run takes about half a minute after the first one: the build and 27 tests, then about 15 s of probing the real jar.`,
        },
      ],
      expected: `\`./verify.sh solution\`, recorded in the course build sandbox (shared, Linux x86_64, 8 cores) with PostgreSQL 19.0 provided from outside. On your laptop the first line reads \`PostgreSQL 19 started with Docker Compose on port 5432\`; the generated UUID, the timings and the number of log lines differ from run to run.

\`\`\`terminal
$ ./verify.sh solution
[PASS] PostgreSQL provided from outside (RR_EXTERNAL_SERVICES=true) on port 33647
[PASS] ./mvnw verify: 27 tests in 2 modules, 0 failed (10 s)
[PASS] profile group: --spring.profiles.active=prod started with prod, json-logs, pg-large-pool
[PASS] PostgreSQL reachable: readiness 200 (db UP), liveness 200
[PASS] PostgreSQL unreachable: readiness 503 (db DOWN) after 24 ms, liveness 200, GET /products/RR-SKU-0311 503 in 2.0 s
[PASS] PostgreSQL reachable again: readiness 200 after 2.3 s, same process, no restart
[PASS] correlation ID: c-7f3a9c21-baner echoed and on 1 of 1 lines of its request; the request without one got 8133e1db-5531-4630-90cb-7bb8ccb6a092, on 1 of 1 lines
[PASS] JSON log: all 49 lines have correlationId (25 inside requests, 24 outside a request with "none")
[PASS] secrets: the bearer token sent in Authorization appears in 0 of 49 log lines
PASS
\`\`\`

Readiness turned 503 within 24 ms of the cut because the first probe found its pooled connection broken; the product request waited out the 2 s connection timeout first. Coming back took 2.3 s, most of it HikariCP refilling an empty pool. The same output is in \`expected-output.txt\`.`,
      verify: `\`./verify.sh\` checks \`starter/\` and \`./verify.sh solution\` checks the reference solution. On Windows without WSL, PowerShell 7 runs the same checks with \`pwsh ./verify.ps1\` or \`pwsh ./verify.ps1 solution\`; in the recorded run it printed the same lines as \`verify.sh\`. Windows has no \`SIGTERM\`, so there \`verify.ps1\` stops the jar without the graceful-shutdown lines; the checks do not depend on them.

The script starts \`compose.yaml\` (or uses \`RR_EXTERNAL_SERVICES=true\` and \`RR_PG_PORT\`, with a \`catalogue\` database), runs \`./mvnw -B -q clean verify\` with every test allowed to run, starts the packaged jar on a free port with \`--spring.profiles.active=prod\` behind \`tools/DbRelay.java\`, and always removes the containers with \`docker compose down -v\`.

| Line | What it checks |
|---|---|
| \`./mvnw verify\` | both modules build and all 27 tests pass |
| \`profile group\` | the jar's start-up line lists \`prod\`, \`json-logs\` and \`pg-large-pool\` |
| \`PostgreSQL reachable\` | readiness and liveness answer 200, and readiness lists \`db\` |
| \`PostgreSQL unreachable\` | after the relay stops, readiness answers 503 within 15 s while liveness stays 200; the product request's status and time are reported |
| \`PostgreSQL reachable again\` | readiness answers 200 again within 15 s, from the same process |
| \`correlation ID\` | the gateway's \`X-Correlation-Id\` is echoed and is on every log line of its request; a request without one gets a fresh UUID, echoed and logged |
| \`JSON log\` | every captured line is a JSON object with a \`correlationId\`, counted inside and outside requests |
| \`secrets\` | the bearer token sent in \`Authorization\` is in no log line |

The script finds "the lines of a request" by the SKU each request asks for: \`RR-SKU-0042\` with the header, \`RR-SKU-0107\` without it, and \`RR-SKU-0311\` during the outage.`,
      failures: [
        {
          symptom: '`the response carried \'no such header\'` after step 3',
          fix: `Boot never applied \`CorrelationIdAutoConfiguration\`. Start the jar with \`--debug\` and search the report as in step 3. If the class is missing altogether, the imports file is not where Boot looks: it must be \`src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports\` in the starter module, with the fully qualified class name on a line of its own. Listing the class under \`EnableAutoConfiguration\` in \`spring.factories\`, the Boot 2 way, is ignored since Boot 3. If the class is listed under "Did not match", the report names the condition that failed.`,
        },
        {
          symptom: '`JSON log: ... lines have correlationId (... 0 outside with "none")`',
          fix: `The lines inside requests have their IDs, so the filter works, but the customizer is not loaded. Check \`META-INF/spring.factories\` in the starter module: the key must be exactly \`org.springframework.boot.logging.structured.StructuredLoggingJsonMembersCustomizer\`, followed by \`=\` and the class name \`in.rasoirush.correlation.logging.CorrelationIdJsonMembersCustomizer\`. Declaring the customizer as a \`@Bean\` or \`@Component\` does not work, because Boot's logging starts before any bean exists. If you see two \`correlationId\` members on request lines instead, the extractor does not return \`null\` when the MDC already holds the ID.`,
        },
        {
          symptom: '`PostgreSQL unreachable for 15 s, yet readiness answered 200: it does not check the database`',
          fix: `The readiness group still has only \`readinessState\`. The property is \`management.endpoint.health.group.readiness.include\`, and it belongs in the first document of \`application.yaml\`: placed after a \`---\` line under \`spring.config.activate.on-profile: json-logs\`, it would apply only with that profile, and indented under \`liveness\` it would change the wrong group. \`curl localhost:8081/actuator/health/readiness\` must list \`db\` among its components.`,
        },
        {
          symptom: '`readiness 503, but liveness answered 503: a database blip would restart the pod`',
          fix: `\`db\` ended up in the liveness group, through \`management.endpoint.health.group.liveness.include\` or a global \`include\`. Kubernetes restarts a pod when liveness fails, so with PostgreSQL down for a minute every catalogue pod would restart at the same time and start-up would then fail on the missing database. Remove \`db\` from liveness; readiness alone takes the pod out of traffic, and it comes back on its own, as the \`PostgreSQL reachable again\` line shows.`,
        },
        {
          symptom: '`Could not find a valid Docker environment` or `docker compose up failed`',
          fix: `Testcontainers or Compose cannot reach Docker, or port 5432 is taken. Start Docker Desktop (on Windows 11, also tick Settings, Resources, WSL integration, Ubuntu) or Docker Engine, and check with \`docker run hello-world\`. If another PostgreSQL already listens on 5432, often the shared \`labs/infra\` stack, stop it with \`docker compose -f ../infra/compose.yaml --profile "*" down\`, or copy \`.env.example\` to \`.env\` and set \`POSTGRES_PORT=55432\`; \`compose.yaml\`, \`verify.sh\`, \`verify.ps1\` and \`application.yaml\` all read it. For test runs of your own, point the tests at the Compose database with the \`export\` line from the setup.`,
        },
      ],
      cleanup: `Stop and delete the lab database, then see what Docker keeps on disk:

\`\`\`terminal
$ docker compose --profile db down -v
$ docker system df
\`\`\`

\`verify.sh\` already ends with \`docker compose down -v\`, and Testcontainers removes its own containers when the test JVM exits. Delete the build output with \`./mvnw clean\` in \`starter/\` and \`solution/\`, and \`debug.log\` if you kept it. The \`postgres:19\` image stays cached for the next labs; remove it with \`docker image rm postgres:19\` when you need the space. Nothing here runs in the cloud, so there is no bill to stop.`,
      reflection: `Every catalogue pod now turns unready when its PostgreSQL is unreachable, and all of them share one primary. During a two-minute failover every pod is unready at once, so the gateway has no catalogue to send traffic to. What would you want the gateway and the Android app to show meanwhile, and would you rather keep \`db\` out of readiness for a service that could serve product pages from a cache (module 7)?`,
      done: `\`./verify.sh\` ends with \`PASS\`: with PostgreSQL cut off, readiness answers 503 and liveness stays 200; once the database is back, readiness answers 200 again without a restart; and every line of the JSON log has a \`correlationId\`, the gateway's value on the lines of its request and \`none\` outside requests.`,
    },
  ],
};
