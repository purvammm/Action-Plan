// Lesson 3.5 · Actuator and local services
export default {
  id: 'l3-5',
  num: '3.5',
  title: 'Actuator and local services',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l3-2', 'l3-4'],
  simple:
    'Actuator adds endpoints that tell you how a running service is doing: its health, metrics, log levels, threads and exactly which library versions it contains. Kubernetes uses two of them, liveness and readiness, to decide whether to restart a pod and whether to send it traffic. For local development, Boot can also start your databases from a `compose.yaml` file and connect to them without a single URL in your configuration.',
  analogy: {
    text:
      'Next to the door of the Baner dark store hangs a control panel: an "alive" light, an "open for orders" light, a counter of orders per hour, the manifest of every supplier\'s goods on site, and an intercom to ask one counter for more detail. Head office watches only the two lights. If "alive" stays red, it replaces the shift manager; if "open" is red, it routes orders to Kothrud instead. At closing time the manager switches "open" off first, finishes the orders already being packed, and only then locks the door.',
    limit:
      'The panel shows only what someone wired to it: a green light does not prove that customers get the right orders, and wiring "alive" to the shared supplier would make head office replace every healthy manager whenever that supplier is late.',
  },
  how: `#### Endpoints, exposure and access

\`spring-boot-starter-actuator\` brings \`spring-boot-actuator-autoconfigure\`, \`spring-boot-health\` and \`spring-boot-micrometer-metrics\` (the tree in lesson 3.1). Each endpoint has an ID and lives under \`/actuator\`:

| Endpoint | What it gives you | Default |
|---|---|---|
| \`health\` | overall status and, if shown, each component's | exposed over HTTP |
| \`info\`, \`metrics\`, \`prometheus\` | build information; Micrometer meters; the Prometheus scrape format (needs \`micrometer-registry-prometheus\`) | not exposed |
| \`loggers\`, \`threaddump\` | read and change levels (lesson 3.4); a thread dump, in \`jstack\` format with \`Accept: text/plain\` | not exposed |
| \`env\`, \`configprops\`, \`beans\`, \`conditions\`, \`mappings\`, \`startup\` | configuration and wiring, with values masked (\`show-values=never\`) | not exposed |
| \`sbom\` | the software bill of materials packaged in the jar | not exposed |
| \`heapdump\`, \`shutdown\` | a heap dump download; stopping the application | not exposed, and access \`none\` |

Two settings work together. *Exposure* decides which endpoints are reachable over HTTP: \`management.endpoints.web.exposure.include\` defaults to \`health\` only, and JMX also exposes only \`health\`. *Access* decides what an endpoint may do: \`management.endpoints.access.default\` and \`management.endpoint.<id>.access\` take \`none\`, \`read-only\` or \`unrestricted\`, and \`management.endpoints.access.max-permitted\` caps them all. The recorded tour exposed seven endpoints, and \`env\`, \`heapdump\` and \`shutdown\` answered 404. Actuator does not authenticate anything by itself. Put the endpoints on an internal \`management.server.port\` that only the cluster can reach, or protect them with Spring Security's \`EndpointRequest.toAnyEndpoint()\` (module 8) while leaving the probes open.

#### Health, groups and probes

Health indicators are beans implementing \`HealthIndicator\`, which Boot 4 moved to \`org.springframework.boot.health.contributor\`. Boot adds them per technology: \`db\` (\`DataSourceHealthIndicator\`, which checks \`Connection.isValid()\`), \`diskSpace\` (10 MB threshold), \`ping\`, \`ssl\`, \`redis\` and others. The \`StatusAggregator\` orders statuses \`DOWN\`, \`OUT_OF_SERVICE\`, \`UP\`, \`UNKNOWN\` and reports the first one found, and \`DOWN\` and \`OUT_OF_SERVICE\` map to HTTP 503. \`show-details\` and \`show-components\` take \`never\` (the default), \`when-authorized\` or \`always\`.

A *health group* is a named subset with its own path and settings, and Boot 4 enables two of them by default (\`management.endpoint.health.probes.enabled=true\`): \`/actuator/health/liveness\` with \`livenessState\`, and \`/actuator/health/readiness\` with \`readinessState\`. Their states come from the \`AvailabilityChangeEvent\`s you met in lesson 3.1. The rule for adding indicators is about consequences. A failing **liveness** probe makes Kubernetes restart the pod, so liveness must reflect only the JVM's own state: if it checked the shared database, one database blip would restart every pod at once. A failing **readiness** probe only stops traffic to that pod, so include what this pod needs in order to serve, such as its own database. The recorded run shows both sides: with PostgreSQL unreachable, readiness answered 503 with \`db\` \`DOWN\`, and liveness stayed 200. \`management.endpoint.health.probes.add-additional-paths=true\` also serves the groups at \`/livez\` and \`/readyz\` on the main port.

#### Metrics, Prometheus and the SBOM

Micrometer records a timer named \`http.server.requests\` for every request, tagged with \`method\`, \`status\`, \`outcome\`, \`error\` and the \`uri\` *template* (\`/products/{sku}\`, not each SKU, which keeps the number of time series bounded). \`/actuator/metrics/http.server.requests?tag=uri:/products/{sku}\` returned a count of 3 after three requests, and \`/actuator/prometheus\` printed the same counter as \`http_server_requests_seconds_count\`. JVM, Tomcat, HikariCP and Logback meters come with no code; module 12 builds dashboards on them.

\`spring-boot-starter-parent\` preconfigures the CycloneDX plugin to write \`META-INF/sbom/application.cdx.json\` at build time, and \`/actuator/sbom/application\` serves it. The recorded service listed 56 components, among them \`tomcat-embed-core@11.0.30\`, so "are we running the vulnerable Tomcat?" is answered by the running pod, not by an old build log. The plugin's goal skips itself when Maven runs offline (\`-o\`), and then \`/actuator/sbom\` lists no IDs.

#### Graceful shutdown

{{diagram:l3-5-shutdown}}

\`server.shutdown=graceful\` is the default. When the JVM receives \`SIGTERM\`, which Kubernetes sends during every rolling deploy, the context closes: readiness becomes \`REFUSING_TRAFFIC\`, Tomcat stops accepting connections at the network layer (the recorded new request failed with curl exit code 7, connection refused), and in-flight requests may finish within \`spring.lifecycle.timeout-per-shutdown-phase\`, 30 s by default. The recorded invoice request, three seconds long, completed with 200 after shutdown had begun. With \`server.shutdown=immediate\` it was cut off (exit code 52, empty reply), and with a 1 s timeout Boot logged "Graceful shutdown aborted with one or more requests still active". On Kubernetes, keep \`terminationGracePeriodSeconds\` (30 s by default) longer than Boot's timeout, and add a short \`preStop\` sleep so the pod leaves the Service's endpoints before Tomcat closes its socket.

#### Docker Compose support and \`@ServiceConnection\`

\`spring-boot-docker-compose\`, declared \`optional\`, makes \`./mvnw spring-boot:run\` look for \`compose.yaml\` (or \`compose.yml\`, \`docker-compose.yaml\`, \`docker-compose.yml\`) in the working directory and run \`docker compose up\`. It then waits until the containers accept connections (up to 2 minutes), creates *service connection* beans such as \`JdbcConnectionDetails\` for a \`postgres\` image, pointing at the port Docker mapped, and runs \`docker compose stop\` on shutdown. Connection details beat \`spring.datasource.*\` properties. The module is skipped in tests and left out of the repackaged jar, so it never reaches production: the recorded jar contained no \`docker-compose\` entry. \`spring.docker.compose.enabled=false\`, or \`SPRING_DOCKER_COMPOSE_ENABLED=false\` in CI, switches it off. In tests, \`@ServiceConnection\` on a Testcontainers container (from \`spring-boot-testcontainers\`) creates the same connection details (module 9). Neither can run in this course's build environment, which has no container runtime; the recorded run shows the failure and the documented fallback.`,
  diagrams: [
    {
      id: 'l3-5-shutdown',
      type: 'timeline',
      title: 'A rolling deploy stops order-service gracefully',
      desc:
        'Four lanes over time. Kubernetes sends SIGTERM to the pod. order-service changes readiness to REFUSING_TRAFFIC and logs that graceful shutdown has begun. Tomcat stops accepting new connections, so a new request sent during shutdown is refused. The invoice request that was already running continues and returns 200 three seconds after it started. Then Tomcat reports graceful shutdown complete and the process exits. With server.shutdown=immediate, or a phase timeout shorter than the request, the in-flight request is cut off instead.',
      lanes: [
        { id: 'k8s', label: 'Kubernetes' },
        { id: 'app', label: 'order-service' },
        { id: 'inflight', label: 'Invoice request' },
        { id: 'new', label: 'New request' },
      ],
      events: [
        { lane: 'inflight', at: 0, label: 'invoice, 3 s', kind: 'ok' },
        { lane: 'k8s', at: 1, label: 'SIGTERM', kind: 'wait' },
        { lane: 'app', at: 1, label: 'refuses traffic', kind: 'wait' },
        { lane: 'app', at: 2, label: 'Tomcat stops accepting', kind: 'wait' },
        { lane: 'new', at: 2, label: 'connection refused', kind: 'bad' },
        { lane: 'inflight', at: 3, label: '200 OK, completed', kind: 'commit' },
        { lane: 'app', at: 4, label: 'shutdown complete, exit', kind: 'commit' },
      ],
    },
  ],
  example: {
    intro:
      'Four recorded runs against real servers, each started through `port-lock.sh` on its own port, and two illustrative tabs for what needs containers. The first tours the Actuator endpoints of `catalogue-service`, including metrics, Prometheus and the SBOM. The second reads health, liveness and readiness with PostgreSQL 19 running, then with the database unreachable. The third sends `SIGTERM` to `order-service` during a slow request, three ways. The fourth runs the Docker Compose support where no container can start, then shows the documented switch-off and the packaged jar.',
    tabs: [
      { label: 'Endpoints, metrics, SBOM', example: 'm03/l3-5/endpoints' },
      { label: 'Liveness and readiness', example: 'm03/l3-5/health-groups' },
      { label: 'Graceful shutdown', example: 'm03/l3-5/graceful-shutdown' },
      { label: 'Docker Compose: the fallback', example: 'm03/l3-5/compose-fallback' },
      {
        label: 'On a laptop with Docker',
        illustrative: true,
        why: 'Needs a running container runtime (Docker Desktop with WSL 2, or Docker Engine), which the build sandbox does not have. Use the compose.yaml from the previous tab.',
        code: {
          lang: 'bash',
          title: 'terminal (WSL 2, macOS or Linux)',
          code: `docker compose version        # Boot's Docker Compose support needs Compose 2.2.0 or later
./mvnw spring-boot:run          # runs 'docker compose up' for compose.yaml, waits, then connects to postgres:19
docker compose ps               # the postgres service, with the host port that Boot discovered
# Ctrl+C stops the application, and Boot runs 'docker compose stop'
docker compose down -v          # remove the container and its volume when you are done`,
        },
      },
      {
        label: '@ServiceConnection with Testcontainers',
        illustrative: true,
        why: 'Testcontainers starts a real PostgreSQL container, which cannot run in the build sandbox; module 9 runs these tests on your machine.',
        code: {
          lang: 'java',
          title: 'src/test/java/in/rasoirush/catalogue/TestCatalogueApplication.java',
          code: `package in.rasoirush.catalogue;

import org.testcontainers.postgresql.PostgreSQLContainer;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;

public class TestCatalogueApplication {

    @TestConfiguration(proxyBeanMethods = false)
    static class DevServices {

        @Bean
        @ServiceConnection   // creates JdbcConnectionDetails; spring.datasource.url is not needed
        PostgreSQLContainer postgres() {
            return new PostgreSQLContainer("postgres:19");
        }
    }

    // ./mvnw spring-boot:test-run starts the real application against the container
    public static void main(String[] args) {
        SpringApplication.from(CatalogueApplication::main).with(DevServices.class).run(args);
    }
}`,
        },
      },
    ],
    after:
      'In the tour, the discovery page listed exactly the exposed endpoints, the request timer counted the three product requests under the template `/products/{sku}`, and the SBOM answered "which Tomcat is this?" with a package URL. Endpoints that were not exposed do not exist over HTTP at all (404). In the health run, the same jar gave two different answers once the database was unreachable: readiness 503 with the HikariCP error, liveness 200. That is the behaviour you want, because Kubernetes stops sending traffic but does not restart pods over a database problem. In the shutdown runs, compare the in-flight request: completed with 200 under graceful shutdown, cut off with `immediate`, and cut off when the phase timeout (1 s) was shorter than the request (3 s). New connections were refused in all three. In the Compose run, the failure comes from Docker itself, not from Boot: here the `docker` command exists but cannot create containers, and on a laptop with Docker Desktop stopped the message differs, but the start fails in the same place. The switch-off and the packaged jar both connected to PostgreSQL 19 through `SPRING_DATASOURCE_URL`.',
  },
  tryIt: [
    {
      id: 'l3-5-t1',
      type: 'predict',
      prompt:
        '`catalogue-service` has `management.endpoint.health.group.readiness.include=readinessState,db` and the default liveness group. PostgreSQL becomes unreachable. What do the two probes return?',
      options: [
        { text: 'Liveness 200 `UP`, readiness 503 `DOWN`', correct: true, why: 'Right. Only readiness includes `db`, so Kubernetes stops sending traffic but does not restart the pod. The recorded run returned exactly this.' },
        { text: 'Both 503 `DOWN`', correct: false, why: 'Liveness contains only `livenessState`, which is still `CORRECT`; a database outage says nothing about the JVM itself.' },
        { text: 'Both 200 `UP`, because health is cached', correct: false, why: 'Health is not cached by default (`cache.time-to-live` is 0 ms), and the recorded readiness check failed at once.' },
        { text: 'Liveness 503, readiness 200', correct: false, why: 'That would restart a pod while still sending it traffic, the opposite of what each probe is for.' },
      ],
    },
    {
      id: 'l3-5-t2',
      type: 'fixbug',
      prompt:
        'Every time the shared PostgreSQL primary fails over (about 20 seconds), Kubernetes restarts all twelve `order-service` pods at once. Click the line responsible.',
      code: `management.endpoints.web.exposure.include=health,prometheus
management.endpoint.health.show-details=when-authorized
management.endpoint.health.group.liveness.include=livenessState,db
management.endpoint.health.group.readiness.include=readinessState,db
spring.lifecycle.timeout-per-shutdown-phase=20s`,
      bugLines: [3],
      fix: 'Keep liveness to the JVM\'s own state: `management.endpoint.health.group.liveness.include=livenessState` (the default). Leave `db` in readiness, so a failover only stops traffic for its duration.',
      why: 'A failing liveness probe means "restart me". With `db` in liveness, a shared dependency\'s blip fails every pod\'s probe together, and the restarts add a start-up storm to the outage.',
    },
    {
      id: 'l3-5-t3',
      type: 'fill',
      prompt: 'Expose only `health` and `prometheus` over HTTP, and switch off Boot\'s Docker Compose support for a CI run.',
      code: `management.endpoints.web.exposure.___=health,prometheus
spring.docker.compose.___=false`,
      blanks: [['include'], ['enabled']],
      why: '`management.endpoints.web.exposure.include` replaces the default `health`, so list every endpoint you need. `spring.docker.compose.enabled=false`, or the variable `SPRING_DOCKER_COMPOSE_ENABLED=false`, makes the application use `spring.datasource.*` as in the recorded fallback.',
    },
  ],
  mistakes: [
    {
      mistake: 'Setting `management.endpoints.web.exposure.include=*` on the public port.',
      fix: 'Expose only what operations uses, serve it on an internal `management.server.port` or behind Spring Security, and keep `heapdump`, `env` and `shutdown` unreachable from outside: a heap dump contains secrets and personal data.',
    },
    {
      mistake: 'Adding the database, Redis or PaySetu checks to the liveness group.',
      fix: 'Liveness answers "is this JVM broken?", so it keeps `livenessState` only. Put dependencies the pod needs into readiness, and leave out shared, non-essential ones that circuit breakers already handle.',
    },
    {
      mistake: 'Using `show-details=always` on a reachable endpoint.',
      fix: 'Details reveal database products, hostnames and error messages. Use `when-authorized` with `management.endpoint.health.roles`, or `show-components=always` if a list of statuses is enough.',
    },
    {
      mistake: 'Building with `./mvnw -o` and wondering why `/actuator/sbom` lists no IDs.',
      fix: 'The CycloneDX goal skips itself offline. Build online in CI, and check that `META-INF/sbom/application.cdx.json` is in the jar.',
    },
    {
      mistake: 'Leaving Kubernetes\' `terminationGracePeriodSeconds` at 30 s while Boot also waits 30 s, with no `preStop` delay.',
      fix: 'Give the pod longer than Boot\'s shutdown phase plus a short `preStop` sleep (for example 10 s), so it leaves the Service endpoints before Tomcat stops accepting and in-flight requests can finish.',
    },
    {
      mistake: 'Declaring `spring-boot-docker-compose` as a normal dependency and running CI with `spring-boot:run`.',
      fix: 'Declare it `optional` (Maven) or `developmentOnly` (Gradle), and set `SPRING_DOCKER_COMPOSE_ENABLED=false` wherever no container runtime exists.',
    },
  ],
  production:
    'A typical Rasoi Rush service exposes `health`, `info`, `prometheus` and `loggers` on management port 9001, which a NetworkPolicy opens only to Prometheus and the platform tools; `heapdump` and `env` stay unexposed. Prometheus scrapes `/actuator/prometheus` every 15 s, and alerts fire on symptoms such as error rate and p99 latency (module 12), not on a single failed health check. Probe settings deserve the same care as code. Kubernetes waits only 1 s by default (`timeoutSeconds`) for a probe, so a readiness check that waits 2 s for a slow database fails although the pod is fine. Keep indicators fast, use `management.endpoint.health.cache.time-to-live` if checks are expensive, and add a `startupProbe` for slow starts instead of a long liveness delay. Graceful shutdown is what turns rolling deploys and autoscaling during the IPL-final spike into non-events: readiness drops, the load balancer drains, in-flight UPI payment confirmations finish, and only then does the JVM exit. Size the phase timeout to your slowest legitimate request, not to the longest one you have ever seen. The SBOM endpoint closes the loop with security: feed each environment\'s SBOM into a tool such as Dependency-Track and you learn within hours which running pods carry a newly announced CVE.',
  deeper:
    'Your code can change availability too: publishing `AvailabilityChangeEvent.publish(context, LivenessState.BROKEN)` after an unrecoverable error makes the liveness probe fail and Kubernetes restart the pod, and `ReadinessState.REFUSING_TRAFFIC` takes a pod out of rotation during a long cache rebuild. Custom endpoints are beans annotated `@Endpoint(id = "stores")` with `@ReadOperation` and `@WriteOperation` methods; Boot exposes them over HTTP and JMX like the built-in ones, under the same exposure and access rules. A separate `management.server.port` runs the endpoints in a child context with its own embedded Tomcat. That isolates them from the main port\'s thread pool, but it also means a probe can pass while the main connector is saturated, which is why the docs suggest `add-additional-paths` to serve `/livez` and `/readyz` on the main port. The `startup` endpoint needs `BufferingApplicationStartup` set on the `SpringApplication` before `run()`. Docker Compose support reads `org.springframework.boot.ignore` labels to skip services and `org.springframework.boot.service-connection` labels for custom images, and `spring.docker.compose.lifecycle-management=start-only` keeps the containers running between restarts of the application. Since 4.2, `java -Djarmode=tools -jar app.jar sbom` prints the SBOM packaged in a jar without starting it.',
  interview: {
    answer:
      'With Actuator I expose only what operations needs, usually `health`, `info`, `prometheus` and `loggers`, on an internal management port or behind security; `heapdump` and `shutdown` are off by default and stay off. Boot 4 gives you liveness and readiness groups out of the box. Liveness reflects only the JVM\'s own state, because if it included the database, one database blip would restart every pod. Readiness includes what this pod needs to serve, so with PostgreSQL down it returns 503 and traffic moves elsewhere. On `SIGTERM`, readiness flips to refusing traffic, Tomcat stops accepting connections, in-flight requests get up to 30 seconds, and then the pod exits. I also use the `sbom` endpoint to see exactly which library versions a running service contains.',
    followUps: [
      {
        q: 'What do you change in Kubernetes so that rolling deploys do not drop requests?',
        a: 'Keep Boot\'s graceful shutdown, add a short `preStop` sleep so the pod leaves the Service endpoints first, and set `terminationGracePeriodSeconds` above Boot\'s `timeout-per-shutdown-phase`. The recorded run showed an in-flight request completing after `SIGTERM` while new connections were refused.',
      },
      {
        q: 'How does Boot\'s Docker Compose support connect without a datasource URL?',
        a: 'It runs `docker compose up`, reads the running services and creates `ConnectionDetails` beans, such as `JdbcConnectionDetails` for a `postgres` image, using the host port Docker mapped. Connection details take precedence over `spring.datasource.*`. The module is skipped in tests and excluded from the packaged jar.',
      },
    ],
  },
  recall: {
    line: 'Only health is exposed by default; exposure (which) and access (none, read-only, unrestricted) are separate; liveness = JVM state only, readiness = what this pod needs; graceful shutdown: refuse traffic, finish in-flight work within 30 s; Compose support is dev-only.',
    cards: [
      { front: 'Which Actuator endpoints does Boot 4.2 expose over HTTP by default?', back: 'Only `health`. List the others in `management.endpoints.web.exposure.include`; `heapdump` and `shutdown` also need their access raised from `none`.' },
      { front: 'Why should a liveness probe never check the shared database?', back: 'A failing liveness probe makes Kubernetes restart the pod, so a short database outage would restart every pod at once. Database checks belong in readiness, which only stops traffic.' },
      { front: 'What happens on `SIGTERM` with Boot\'s default graceful shutdown?', back: 'Readiness becomes `REFUSING_TRAFFIC`, Tomcat stops accepting connections, in-flight requests may finish within `spring.lifecycle.timeout-per-shutdown-phase` (30 s), then the context closes and the JVM exits.' },
      { front: 'Where does `/actuator/sbom/application` get its data?', back: 'From `META-INF/sbom/application.cdx.json`, which the CycloneDX plugin preconfigured by `spring-boot-starter-parent` writes at build time (online builds only).' },
    ],
  },
  quick: [
    {
      id: 'l3-5-q1',
      type: 'single',
      prompt: 'Which two endpoints have their access set to `none` by default, so that exposing them is not enough?',
      options: [
        { text: '`shutdown` and `heapdump`', correct: true, why: 'Both are dangerous: one stops the service, the other downloads its memory, secrets included.' },
        { text: '`env` and `configprops`', correct: false, why: 'They are not exposed by default, but their access is `unrestricted`; their values are masked instead.' },
        { text: '`loggers` and `threaddump`', correct: false, why: 'Both work as soon as they are exposed, as the recorded runs show.' },
        { text: '`health` and `info`', correct: false, why: '`health` is the one endpoint exposed by default.' },
      ],
    },
    {
      id: 'l3-5-q2',
      type: 'multi',
      prompt: 'Which health statuses make `/actuator/health` answer HTTP 503 by default? Select all that apply.',
      options: [
        { text: '`DOWN`', correct: true, why: 'Mapped to 503, as the recorded readiness check showed.' },
        { text: '`OUT_OF_SERVICE`', correct: true, why: 'Also mapped to 503, for planned unavailability.' },
        { text: '`UP`', correct: false, why: 'No mapping, so the response is 200.' },
        { text: '`UNKNOWN`', correct: false, why: 'No mapping either, so 200; change it with `management.endpoint.health.status.http-mapping`.' },
      ],
    },
    {
      id: 'l3-5-q3',
      type: 'short',
      prompt: 'Which property, set to `false`, stops Boot\'s Docker Compose support from running `docker compose up`?',
      accept: ['spring.docker.compose.enabled', 'spring.docker.compose.enabled=false', 'SPRING_DOCKER_COMPOSE_ENABLED', '/^spring\\.docker\\.compose\\.enabled(\\s*=\\s*false)?$/i'],
      answer: '`spring.docker.compose.enabled=false` (or the environment variable `SPRING_DOCKER_COMPOSE_ENABLED=false`).',
      why: 'The recorded fallback then connected through `SPRING_DATASOURCE_URL`, which is what CI and the build sandbox use.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Actuator endpoints', url: 'https://docs.spring.io/spring-boot/reference/actuator/endpoints.html' },
    { title: 'Spring Boot reference: Graceful shutdown', url: 'https://docs.spring.io/spring-boot/reference/web/graceful-shutdown.html' },
    { title: 'Spring Boot reference: Development-time services (Docker Compose, Testcontainers)', url: 'https://docs.spring.io/spring-boot/reference/features/dev-services.html' },
  ],
};
