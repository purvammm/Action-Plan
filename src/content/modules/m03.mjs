// M3 · Spring Boot internals and Actuator
// Each lesson lives in its own file (m03-l3-1.mjs ... m03-l3-5.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l3_1 from './m03-l3-1.mjs';
import l3_2 from './m03-l3-2.mjs';
import l3_3 from './m03-l3-3.mjs';
import l3_4 from './m03-l3-4.mjs';
import l3_5 from './m03-l3-5.mjs';

const quiz = [
  {
    id: 'm03-q01',
    type: 'single',
    prompt: 'After upgrading `inventory-service` from Boot 3.5 to Boot 4.2.1, new Liquibase changesets no longer run in staging, and nothing in the log mentions Liquibase. The POM declares `org.liquibase:liquibase-core` and no Liquibase starter. What is the cause?',
    options: [
      { text: 'Liquibase\'s auto-configuration now lives in the `spring-boot-liquibase` module, which only `spring-boot-starter-liquibase` brings.', correct: true, why: 'Boot 4 has one module per technology: no module, no auto-configuration, and no error. The Flyway run in lesson 3.1 showed the same silence with `flyway-core` alone.' },
      { text: 'Boot 4 disables database migrations unless `spring.liquibase.enabled=true` is set.', correct: false, why: 'Migrations are on by default once the auto-configuration is present; the switch exists to turn them off.' },
      { text: 'Liquibase changelogs must move from `db/changelog` to `db/migration`.', correct: false, why: '`db/migration` is Flyway\'s default location; Liquibase\'s default changelog path did not move.' },
      { text: 'The PostgreSQL 19 driver is not supported by Liquibase.', correct: false, why: 'A driver problem would fail loudly at start-up; this failure is silent because nothing tries to run Liquibase at all.' },
    ],
  },
  {
    id: 'm03-q02',
    type: 'order',
    prompt: 'Put these events in the order in which a servlet application published them in the recorded start-up trace of lesson 3.1.',
    items: [
      '`ApplicationStartingEvent`',
      '`ApplicationEnvironmentPreparedEvent`',
      '`ApplicationContextInitializedEvent`',
      '`ApplicationPreparedEvent`',
      '`ServletWebServerInitializedEvent`',
      '`ContextRefreshedEvent`',
      '`ApplicationStartedEvent`',
      '`ApplicationReadyEvent`',
    ],
    why: 'The first four come from `SpringApplication` before and around context creation; the web server and refresh events come from inside `refresh()`, with Tomcat starting shortly before the refresh completes; started, the runners and ready follow. Only the last two are safe points for work that needs the whole application.',
  },
  {
    id: 'm03-q03',
    type: 'multi',
    prompt: 'Which of these happen inside the context refresh, rather than before or after it? Select all that apply.',
    options: [
      { text: 'Auto-configuration classes are imported and their conditions evaluated.', correct: true, why: '`ConfigurationClassPostProcessor` processes `@EnableAutoConfiguration`\'s deferred import during the refresh.' },
      { text: 'The embedded Tomcat is created and later started.', correct: true, why: 'Created in `onRefresh()`, started in `finishRefresh()`; the trace showed `Tomcat initialized` before the singleton and `Tomcat started` after it.' },
      { text: 'Every non-lazy singleton is instantiated.', correct: true, why: '`finishBeanFactoryInitialization` creates them, which is why `ProductCatalogue` appeared between the two Tomcat lines.' },
      { text: '`application.yaml` and the active profiles are loaded.', correct: false, why: 'That happens earlier, when the environment is prepared, because conditions and `@Value` need it during the refresh.' },
      { text: '`ApplicationRunner` beans are called.', correct: false, why: 'Runners run after the refresh, between `ApplicationStartedEvent` and `ApplicationReadyEvent`.' },
    ],
  },
  {
    id: 'm03-q04',
    type: 'single',
    prompt: 'Why can Boot\'s `@ConditionalOnMissingBean` reliably see a `JsonMapper` bean that you define in your own `@Configuration` class?',
    options: [
      { text: '`@EnableAutoConfiguration` imports through a `DeferredImportSelector`, so auto-configuration is processed after all user configuration has registered its bean definitions.', correct: true, why: 'That fixed ordering is what makes "your bean wins" dependable, and it is also why bean conditions are unreliable in application configuration classes.' },
      { text: 'Boot creates all user beans first and checks the instances.', correct: false, why: 'Conditions look at bean definitions while configuration is parsed, long before any instance exists.' },
      { text: 'User beans are always marked `@Primary`.', correct: false, why: 'Nothing is marked primary; Boot never registers its own definition.' },
      { text: 'Auto-configuration classes are sorted after the main class alphabetically.', correct: false, why: 'Sorting only orders auto-configuration classes among themselves; user configuration is handled separately, and first.' },
    ],
  },
  {
    id: 'm03-q05',
    type: 'match',
    prompt: 'Match each condition with what it checks.',
    pairs: [
      { left: '`@ConditionalOnClass`', right: 'A class is on the classpath, read from bytecode without loading it' },
      { left: '`@ConditionalOnMissingBean`', right: 'No bean definition of the type is registered yet' },
      { left: '`@ConditionalOnBooleanProperty(matchIfMissing = true)`', right: 'A property is `true`, or not set at all' },
      { left: '`@ConditionalOnWebApplication`', right: 'The context is a servlet or reactive web application' },
      { left: '`@ConditionalOnSingleCandidate`', right: 'Exactly one bean of the type exists, or one is primary' },
    ],
    why: 'Class conditions ask "is the technology here?", bean conditions "has the application decided already?", property conditions "has someone switched it off?", and web conditions "is this the right kind of application?". The report names which of these decided.',
  },
  {
    id: 'm03-q06',
    type: 'single',
    prompt: 'The condition report contains: `JacksonAutoConfiguration#jacksonJsonMapper: Did not match: @ConditionalOnMissingBean ... found beans of type \'tools.jackson.databind.json.JsonMapper\' catalogueJsonMapper`. The API must keep its snake_case fields and also indent output. What is the best fix?',
    options: [
      { text: 'Delete `catalogueJsonMapper` and register a `JsonMapperBuilderCustomizer` that enables indentation.', correct: true, why: 'Boot\'s mapper then comes back with every `spring.jackson.*` property applied, and the customizer adds to it; the recorded customizer run printed `price_paise` indented.' },
      { text: 'Annotate `catalogueJsonMapper` with `@Primary`.', correct: false, why: 'Boot\'s mapper is still not created, so the naming strategy is still lost.' },
      { text: 'Exclude `JacksonAutoConfiguration`.', correct: false, why: 'That removes Boot\'s builder as well, so even fewer properties apply.' },
      { text: 'Move `spring.jackson.property-naming-strategy` to an environment variable.', correct: false, why: 'The property was never the problem; nothing reads it once Boot\'s mapper backs off.' },
    ],
  },
  {
    id: 'm03-q07',
    type: 'multi',
    prompt: 'You are building an internal `paysetu-spring-boot-starter`. Which practices are right? Select all that apply.',
    options: [
      { text: 'List the `@AutoConfiguration` class in `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`.', correct: true, why: 'That file is how Boot finds candidates; component scanning is not.' },
      { text: 'Use `@ConditionalOnMissingBean(PaySetuClient.class)` on the client bean.', correct: true, why: 'Naming the interface lets any application-defined client win, as the `dev` profile did in the recorded run.' },
      { text: 'Guard the optional Micrometer integration with a nested `@ConditionalOnClass(MeterRegistry.class)` configuration.', correct: true, why: 'The class condition is read from bytecode, so applications without Micrometer start fine, as `checkout-app` did.' },
      { text: 'Test each condition with `ApplicationContextRunner`, using `FilteredClassLoader` to hide optional classes.', correct: true, why: 'The recorded starter ran four such tests in under a second, without a server.' },
      { text: 'Name the artefact `spring-boot-starter-paysetu`.', correct: false, why: 'The `spring-boot-` prefix is reserved for Spring Boot\'s own artefacts; third-party starters use `<name>-spring-boot-starter`.' },
      { text: 'Put the auto-configuration in the application\'s base package so component scanning finds it.', correct: false, why: 'Scanned auto-configuration is parsed as user configuration, too early for its conditions; keep it in its own package.' },
    ],
  },
  {
    id: 'm03-q08',
    type: 'single',
    prompt: 'The jar\'s `application.yaml` sets `rasoi.catalogue.page-size: 20`, `./config/application.properties` sets 30, the pod has `RASOI_CATALOGUE_PAGESIZE=40`, and no system property or argument is given. Which value is bound?',
    options: [
      { text: '40', correct: true, why: 'Environment variables rank above every config file; the recorded run printed `40 from System Environment Property "RASOI_CATALOGUE_PAGESIZE"`.' },
      { text: '30', correct: false, why: 'The external file beats the packaged one but loses to environment variables.' },
      { text: '20', correct: false, why: 'The packaged default is the lowest of the three.' },
      { text: 'It depends on the order in which the files are found on disk.', correct: false, why: 'The order is fixed and documented, which is exactly what makes overrides predictable.' },
    ],
  },
  {
    id: 'm03-q09',
    type: 'short',
    prompt: 'Write the canonical environment variable name that sets `rasoi.delivery.free-above`.',
    accept: ['RASOI_DELIVERY_FREEABOVE', 'RASOI_DELIVERY_FREE_ABOVE', '/^rasoi_delivery_free_?above$/i'],
    answer: '`RASOI_DELIVERY_FREEABOVE` (Boot also accepts the older `RASOI_DELIVERY_FREE_ABOVE`).',
    why: 'Dots become underscores, dashes are removed and the name is upper case. Using the canonical form keeps one rule across files, variables and placeholders.',
  },
  {
    id: 'm03-q10',
    type: 'multi',
    prompt: 'Which statements about configuration in Boot 4.2 are true? Select all that apply.',
    options: [
      { text: 'Placeholders inside `@DefaultValue` are resolved during binding.', correct: true, why: 'New in 4.2; the recorded timeout followed `${rasoi.defaults.http-timeout:3s}` from 3 s to 5 s.' },
      { text: '`configtree:/etc/rasoi/secrets/` turns the file `rasoi/paysetu/webhook-secret` into the property `rasoi.paysetu.webhook-secret`.', correct: true, why: 'Folder and file names form the key, and the file content is the value.' },
      { text: '`spring.properties.migrator.fail=on-error` fails start-up when unsupported keys are found.', correct: true, why: 'The recorded third start failed with "Found configuration keys that need to be migrated".' },
      { text: '`@PropertySource` is a good place for `logging.level.*` settings.', correct: false, why: '`@PropertySource` files are added during the refresh, after logging has been configured.' },
      { text: 'When `application.properties` and `application.yaml` sit side by side, the YAML values win.', correct: false, why: 'The `.properties` file wins, which is why one format per service is the rule.' },
    ],
  },
  {
    id: 'm03-q11',
    type: 'single',
    prompt: 'Lines logged from an `@Async` method in `order-service` have no `correlationId`, although the request thread\'s lines do. Why?',
    options: [
      { text: 'The MDC is per thread, and the async task runs on an executor thread whose MDC is empty.', correct: true, why: 'Copy it with a `TaskDecorator` bean, which Boot applies to its executor, or pass the ID explicitly.' },
      { text: 'ECS JSON drops MDC entries from non-request threads.', correct: false, why: 'The formatter writes whatever the event\'s MDC holds; here it holds nothing.' },
      { text: 'The filter removes the MDC entry too early.', correct: false, why: 'Removing it in `finally` is correct; the async thread never had the entry.' },
      { text: '`@Async` methods log through a different logging system.', correct: false, why: 'Everything goes through SLF4J and Logback; only the thread differs.' },
    ],
  },
  {
    id: 'm03-q12',
    type: 'match',
    prompt: 'Match each `logging.structured.format.console` value with the line it produced in the recorded run.',
    pairs: [
      { left: '`ecs`', right: '`{"@timestamp":...,"log":{"level":"INFO",...},...,"ecs":{"version":"8.11"}}`' },
      { left: '`gelf`', right: '`{"version":"1.1","short_message":"price lookup",...,"_correlationId":...}`' },
      { left: '`logstash`', right: '`{"@timestamp":...,"@version":"1",...,"logger_name":...,"level_value":20000,...}`' },
    ],
    why: 'All three carry the same data, MDC entries and key-value pairs included, under different names. Choose the one your log platform indexes natively, and use it in every service.',
  },
  {
    id: 'm03-q13',
    type: 'single',
    prompt: '`payment-service` calls PaySetu, the UPI provider sandbox, which sometimes slows down for a minute. Should every pod\'s readiness group include a PaySetu health check?',
    options: [
      { text: 'No. PaySetu is shared by all pods, so a slowdown would take every pod out of service at once; handle it with timeouts and a circuit breaker instead.', correct: true, why: 'Readiness should reflect what this pod needs; a shared external dependency turns one slow provider into a full outage.' },
      { text: 'Yes, and in liveness too, so broken pods are replaced quickly.', correct: false, why: 'Restarting pods cannot fix PaySetu and adds a start-up storm on top of the incident.' },
      { text: 'Yes, because Kubernetes then retries the requests on another pod.', correct: false, why: 'With every pod unready, there is no other pod; the Service stops accepting connections altogether.' },
      { text: 'It makes no difference, because health checks are cached for 30 s.', correct: false, why: 'Health results are not cached by default (`time-to-live` is 0 ms).' },
    ],
  },
  {
    id: 'm03-q14',
    type: 'short',
    prompt: 'Which property sets how long graceful shutdown lets in-flight requests run before Boot gives up? Give the property name.',
    accept: ['spring.lifecycle.timeout-per-shutdown-phase', '/^spring\\.lifecycle\\.timeout-per-shutdown-phase(\\s*=.*)?$/i'],
    answer: '`spring.lifecycle.timeout-per-shutdown-phase`, 30 s by default.',
    why: 'With 1 s, the recorded 3 s invoice request was cut off and Boot logged "Graceful shutdown aborted with one or more requests still active".',
  },
  {
    id: 'm03-q15',
    type: 'multi',
    prompt: 'Which statements about Actuator in Boot 4.2 are true? Select all that apply.',
    options: [
      { text: 'Only `health` is exposed over HTTP by default.', correct: true, why: 'Everything else must be listed in `management.endpoints.web.exposure.include`.' },
      { text: 'The `liveness` and `readiness` health groups are enabled by default.', correct: true, why: '`management.endpoint.health.probes.enabled` defaults to `true`, on Kubernetes and elsewhere.' },
      { text: '`heapdump` stays unusable until its access is raised from `none`.', correct: true, why: 'Exposure and access are separate; `heapdump` and `shutdown` default to `none`.' },
      { text: 'Actuator authenticates requests to its endpoints by itself.', correct: false, why: 'It does not; use an internal management port or Spring Security.' },
      { text: '`/actuator/sbom` works without any build plugin.', correct: false, why: 'It serves the SBOM that the CycloneDX plugin wrote at build time; without it, the list of IDs is empty.' },
    ],
  },
];

const cheatsheets = [
  {
    id: 'cs-boot-properties',
    title: 'Common Boot 4.2 properties',
    intro: 'The properties this course uses most, with Boot 4.2.1 defaults read from the configuration metadata. Set them in `application.yaml`, as environment variables (`SERVER_PORT=8081`) or as arguments (`--server.port=8081`).',
    sections: [
      {
        title: 'Start-up and auto-configuration',
        md: `| Property | Default | Use |
|---|---|---|
| \`spring.application.name\` | none | service name in logs, metrics and ECS \`service.name\` |
| \`spring.main.web-application-type\` | deduced | \`servlet\`, \`reactive\` or \`none\` |
| \`spring.main.lazy-initialization\` | \`false\` | faster start-up, failures moved to the first request |
| \`spring.main.allow-bean-definition-overriding\` | \`false\` | keep off: no silent bean replacement |
| \`spring.main.allow-circular-references\` | \`false\` | keep off: cycles fail at start-up |
| \`spring.main.log-startup-info\` | \`true\` | the "Starting" and "Started ... in" lines |
| \`spring.main.keep-alive\` | \`false\` | keep the JVM alive when only virtual threads run |
| \`spring.threads.virtual.enabled\` | \`false\` | request handling and executors on virtual threads |
| \`debug\` (or \`--debug\`) | \`false\` | print the condition evaluation report |
| \`spring.autoconfigure.exclude\` | none | remove auto-configuration classes by name |`,
      },
      {
        title: 'Configuration data and profiles',
        md: `| Property | Use |
|---|---|
| \`spring.profiles.active\`, \`spring.profiles.include\` | activate profiles; only in non-profile-specific documents |
| \`spring.profiles.group.prod=paysetu-live,pg-primary\` | one name for several profiles |
| \`spring.profiles.default\` | profile used when none is active (\`default\`) |
| \`spring.config.activate.on-profile\`, \`on-cloud-platform\` | make one document of a file conditional |
| \`spring.config.import=optional:configtree:/etc/rasoi/secrets/\` | files become properties (Kubernetes Secrets) |
| \`spring.config.import=optional:file:./dev.properties\`, \`env:RASOI_CONFIG\` | extra files; a document held in a variable |
| \`spring.config.location\`, \`spring.config.additional-location\` | replace or extend search locations (env, \`-D\` or args only) |
| \`spring.properties.migrator.fail\` | \`never\` (default), \`on-error\`, \`on-warning\`; needs the migrator |

Precedence, highest first: arguments, \`SPRING_APPLICATION_JSON\`, \`-D\` properties, environment variables, external profile files, external files, packaged profile files, packaged files, \`@PropertySource\`, defaults. Environment variable names: dots to underscores, remove dashes, upper case (\`RASOI_CATALOGUE_PAGESIZE\`).`,
      },
      {
        title: 'Web server and errors',
        md: `| Property | Default | Notes |
|---|---|---|
| \`server.port\` | \`8080\` | \`0\` picks a free port (tests, parallel runs) |
| \`server.shutdown\` | \`graceful\` | \`immediate\` cuts in-flight requests |
| \`spring.lifecycle.timeout-per-shutdown-phase\` | \`30s\` | keep below Kubernetes\' grace period |
| \`server.tomcat.threads.max\`, \`min-spare\` | \`200\`, \`10\` | request threads (platform threads) |
| \`server.tomcat.accept-count\`, \`max-connections\` | \`100\`, \`8192\` | queue length and open connections |
| \`server.servlet.context-path\` | none | prefix for every path |
| \`spring.web.error.include-message\`, \`include-stacktrace\` | \`never\` | Boot 4 names (\`server.error.*\` until Boot 3) |
| \`spring.servlet.encoding.charset\` | \`UTF-8\` | was \`server.servlet.encoding.charset\` |
| \`server.request.header.forwarded.strategy\` | none | 4.2: \`web-server\`, \`framework\` or \`none\`; replaces \`server.forward-headers-strategy\` |`,
      },
      {
        title: 'Data, Jackson and local services',
        md: `| Property | Default | Notes |
|---|---|---|
| \`spring.datasource.url\`, \`username\`, \`password\` | none | usually \`SPRING_DATASOURCE_URL\` from the platform |
| \`spring.datasource.hikari.maximum-pool-size\` | HikariCP: \`10\` | size to the database, not to the thread count |
| \`spring.datasource.hikari.connection-timeout\` | HikariCP: \`30000\` ms | lower it so health checks and requests fail fast |
| \`spring.flyway.enabled\`, \`spring.flyway.locations\` | \`true\`, \`classpath:db/migration\` | needs \`spring-boot-starter-flyway\` in Boot 4 |
| \`spring.jackson.property-naming-strategy\` | none | e.g. \`SNAKE_CASE\`; lost if you define your own \`JsonMapper\` |
| \`spring.jackson.default-property-inclusion\` | none | e.g. \`non_null\` |
| \`spring.docker.compose.enabled\` | \`true\` | \`false\` (or \`SPRING_DOCKER_COMPOSE_ENABLED=false\`) in CI |
| \`spring.docker.compose.lifecycle-management\` | \`start-and-stop\` | \`start-only\` keeps containers between restarts |
| \`spring.docker.compose.skip.in-tests\` | \`true\` | tests use Testcontainers instead |`,
      },
      {
        title: 'Logging',
        md: `| Property | Default | Notes |
|---|---|---|
| \`logging.level.<logger or group>\` | \`INFO\` for root | \`logging.level.in.rasoirush=DEBUG\` |
| \`logging.group.pricing=a.b,c.d\` | \`web\`, \`sql\` predefined | change several loggers at once |
| \`logging.structured.format.console\`, \`.file\` | none | \`ecs\`, \`gelf\`, \`logstash\` or a formatter class |
| \`logging.structured.ecs.service.name\`, \`version\`, \`environment\` | app name and version | ECS \`service.*\` fields |
| \`logging.structured.json.include\`, \`exclude\`, \`rename\`, \`add\` | none | adjust JSON members without code |
| \`logging.pattern.console\`, \`logging.pattern.correlation\` | Boot's pattern | text layout; trace IDs when tracing is on |
| \`logging.file.name\` | none | add a log file (rarely needed in containers) |
| \`logging.logback.rollingpolicy.max-file-size\`, \`max-history\` | \`10MB\`, \`7\` | rotation of that file |`,
      },
    ],
  },
  {
    id: 'cs-actuator',
    title: 'Actuator',
    intro: 'Endpoints, settings and commands for Spring Boot 4.2 Actuator, as used in lessons 3.4 and 3.5. Paths assume the default base path `/actuator`.',
    sections: [
      {
        title: 'Endpoints',
        md: `| ID | Gives you | Exposed by default |
|---|---|---|
| \`health\`, \`health/liveness\`, \`health/readiness\` | status, components, probe groups | yes |
| \`info\` | build, Git and custom information | no |
| \`metrics\`, \`metrics/{name}?tag=k:v\` | Micrometer meters | no |
| \`prometheus\` | scrape format (needs \`micrometer-registry-prometheus\`) | no |
| \`loggers\`, \`loggers/{name}\` | read and change levels | no |
| \`threaddump\` | thread dump; \`Accept: text/plain\` for \`jstack\` format | no |
| \`heapdump\` | \`.hprof\` download; access \`none\` by default | no |
| \`env\`, \`configprops\` | property sources and bound beans, values masked | no |
| \`beans\`, \`conditions\`, \`mappings\`, \`startup\` | wiring, condition report, request mappings, start-up steps | no |
| \`sbom\`, \`sbom/application\` | the CycloneDX SBOM packaged in the jar | no |
| \`shutdown\` | stop the application; access \`none\` by default | no |`,
      },
      {
        title: 'Exposure, access and security',
        md: `| Property | Default | Notes |
|---|---|---|
| \`management.endpoints.web.exposure.include\`, \`exclude\` | \`health\` | which endpoints exist over HTTP |
| \`management.endpoints.jmx.exposure.include\` | \`health\` | the same for JMX |
| \`management.endpoints.access.default\` | per endpoint | \`none\`, \`read-only\`, \`unrestricted\` |
| \`management.endpoint.<id>.access\` | per endpoint | e.g. \`heapdump\` stays \`none\` |
| \`management.endpoints.access.max-permitted\` | \`unrestricted\` | an upper limit for all endpoints |
| \`management.server.port\` | the server port | e.g. \`9001\`, reachable only inside the cluster |
| \`management.endpoint.env.show-values\`, \`configprops.show-values\` | \`never\` | \`when-authorized\` with roles, never \`always\` in production |

Actuator does not authenticate requests. Protect endpoints with an internal port, a NetworkPolicy, or Spring Security's \`EndpointRequest.toAnyEndpoint()\` (module 8), and leave the probes reachable by the kubelet.`,
      },
      {
        title: 'Health and probes',
        md: `| Property | Default | Notes |
|---|---|---|
| \`management.endpoint.health.show-details\`, \`show-components\` | \`never\` | \`when-authorized\` or \`always\` |
| \`management.endpoint.health.probes.enabled\` | \`true\` | the \`liveness\` and \`readiness\` groups |
| \`management.endpoint.health.group.readiness.include\` | \`readinessState\` | add what this pod needs, e.g. \`db\` |
| \`management.endpoint.health.group.liveness.include\` | \`livenessState\` | keep it that way |
| \`management.endpoint.health.probes.add-additional-paths\` | \`false\` | \`/livez\` and \`/readyz\` on the main port |
| \`management.endpoint.health.cache.time-to-live\` | \`0ms\` | cache expensive checks |
| \`management.endpoint.health.status.http-mapping.<status>\` | \`DOWN\`, \`OUT_OF_SERVICE\` map to 503 | custom statuses need their own mapping |

\`\`\`yaml
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 9001 }
  periodSeconds: 10
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 9001 }
  periodSeconds: 5
lifecycle:
  preStop:
    exec: { command: ["sleep", "10"] }   # leave the Service endpoints before Tomcat stops accepting
\`\`\``,
      },
      {
        title: 'curl recipes',
        md: `\`\`\`terminal
$ curl -s localhost:8081/actuator | jq -r '._links | keys | join(" ")'
$ curl -s -w ' HTTP %{http_code}\\n' localhost:8081/actuator/health/readiness
$ curl -s localhost:8081/actuator/loggers/in.rasoirush.catalogue
$ curl -s -X POST -H 'Content-Type: application/json' -d '{"configuredLevel":"DEBUG"}' localhost:8081/actuator/loggers/pricing
$ curl -s -X POST -H 'Content-Type: application/json' -d '{"configuredLevel":"INFO"}' localhost:8081/actuator/loggers/pricing
$ curl -s -G localhost:8081/actuator/metrics/http.server.requests --data-urlencode 'tag=uri:/products/{sku}'
$ curl -s localhost:8081/actuator/prometheus | grep '^http_server_requests_seconds_count'
$ curl -s localhost:8081/actuator/sbom/application | jq -r '.components[] | .purl' | grep tomcat
$ curl -s -H 'Accept: text/plain' localhost:8081/actuator/threaddump > threads.txt
$ curl -s localhost:8081/actuator/env/rasoi.catalogue.page-size
\`\`\`

Posting \`{}\` to a logger clears its level (it then inherits its parent's); post the original level back instead.`,
      },
    ],
  },
];

export default {
  id: 'm03',
  num: 3,
  phase: 2,
  title: 'Spring Boot internals and Actuator',
  intro:
    'Many teams use Spring Boot for years without knowing why it works, and pay for it during upgrades and incidents: migrations that silently stop running, an API whose JSON changes after one innocent bean, a property that no longer binds, a pod that Kubernetes restarts during a database blip. This module opens Boot up. You follow `SpringApplication.run` event by event, read the condition report that explains every auto-configured bean, write a starter of your own, trace any property value to its source, write JSON logs with correlation IDs, and run Actuator\'s health, metrics, SBOM and shutdown behaviour against real servers. Every worked example is a recorded Boot 4.2.1 run on Java 25, with PostgreSQL 19 where a database matters. The module ends with the lab *catalogue-service on Boot 4.2*, in which readiness waits for PostgreSQL and every log line carries a `correlationId`.',
  objectives: [
    'Explain what happens, step by step, when a Boot 4 application starts, and choose the starters and modules a service needs.',
    'Predict which auto-configurations apply from the classpath, properties and your own beans, and debug a missing or misbehaving bean with the condition report.',
    'Build and test a custom starter with `AutoConfiguration.imports`, conditions and `ApplicationContextRunner`.',
    'Trace a property value to the source that won, mount secrets as configuration trees, validate settings at start-up and migrate renamed keys.',
    'Produce structured JSON logs with correlation IDs, change log levels at run time, and keep tokens, OTPs and Aadhaar numbers out of logs.',
    'Expose and secure Actuator endpoints, configure liveness and readiness correctly, and shut down gracefully during rolling deploys.',
  ],
  lessons: [l3_1, l3_2, l3_3, l3_4, l3_5],
  quiz,
  closing: {
    type: 'review',
    id: 'rv-m03',
    title: 'Review: Spring Boot internals',
    minutes: 60,
    steps: [
      {
        title: 'Mixed quiz',
        minutes: 20,
        kind: 'mixed-quiz',
        from: ['m01', 'm02', 'm03'],
        count: 12,
        body: 'Twelve questions mixed from modern Java, the Spring container and Boot internals. Answer each before revealing it, and turn every miss into a card with **Make a card**.',
      },
      { title: 'Due flashcards', minutes: 15, kind: 'flashcards' },
      {
        title: 'Weakest topic',
        minutes: 15,
        kind: 'weakest',
        body: 'Open the M3 lesson with your lowest score and repair it from its recorded output, not from memory. For 3.1, cover the event trace and write the twelve events in order, then explain why the first Flyway jar left the schema empty. For 3.2, use the auto-configuration simulator until you can predict each outcome, then read the two report fragments of the `JsonMapper` run aloud and say what each line proves. For 3.3, predict the six precedence starts before looking, including the third one. For 3.4, explain why `POST {}` silenced the INFO lines. For 3.5, explain why readiness and liveness gave different answers with PostgreSQL down, and what each shutdown variant did to the in-flight request. Finish by redoing that lesson\'s three quick questions.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'Rasoi Rush upgrades `catalogue-service` from Boot 3.5 to Boot 4.2 the week before the Diwali sale. In staging, three things go wrong: the new Flyway migration does not run, the product API returns `pricePaise` instead of `price_paise`, and every pod restarts during a 20-second database failover. Walk through what Boot does at start-up, how you would diagnose each symptom with Boot\'s own tools, and what you would change before production.',
      points: [
        'Outlines the start-up sequence: environment and config files, context creation, refresh with auto-configuration evaluated after user configuration, web server start, started, runners, ready.',
        'Explains the Flyway symptom with Boot 4\'s modules: `flyway-core` alone has no auto-configuration; the fix is `spring-boot-starter-flyway`, confirmed by the condition report or a test that checks the migration ran.',
        'Diagnoses the JSON change with `--debug` or `/actuator/conditions`: a user-defined `JsonMapper` made Boot\'s mapper back off and took `spring.jackson.*` with it; the fix is a `JsonMapperBuilderCustomizer`.',
        'Mentions renamed keys and the properties migrator, with `spring.properties.migrator.fail=on-error` in CI for the upgrade branch.',
        'Fixes the restarts by keeping liveness to `livenessState` and putting `db` in readiness only, and explains why.',
        'Adds safety nets: tests or smoke checks for migrations, the API contract and readiness, plus graceful shutdown settings aligned with Kubernetes.',
      ],
      model:
        'I would start from how Boot assembles the service, because each symptom sits at a different step. `SpringApplication.run` first prepares the environment from arguments, environment variables and config files, then creates the context and refreshes it. During the refresh, my configuration is parsed first and auto-configuration last, through a deferred import selector, so Boot can evaluate conditions against what I have already defined; then Tomcat starts, the runners run, and readiness switches to accepting traffic. The missing migration is a Boot 4 packaging change. Each technology now has its own module, and Flyway\'s auto-configuration lives in `spring-boot-flyway`, which only `spring-boot-starter-flyway` brings. With `flyway-core` alone there is no auto-configuration and no error, so I would add the starter and confirm it in the condition report, then add a test that asserts the schema version. The field-name change points at backing off. I would run with `--debug`, or read `/actuator/conditions`, and look for `JacksonAutoConfiguration#jacksonJsonMapper`; if someone added their own `JsonMapper`, the report says "found beans of type JsonMapper", and Boot\'s naming strategy went with Boot\'s mapper. The fix is a `JsonMapperBuilderCustomizer`, plus a contract test on the JSON. Because this is an upgrade, I would also add the properties migrator and run CI with `spring.properties.migrator.fail=on-error`, so renamed keys such as `server.error.include-message` are caught before production. The restarts come from the health groups. If liveness includes `db`, a failover fails every pod\'s liveness probe and Kubernetes restarts them all, adding a start-up storm to a 20-second blip. Liveness should contain only `livenessState`; `db` belongs in readiness, so pods stop taking traffic for the failover and come back by themselves. Finally I would check graceful shutdown against Kubernetes\' grace period, so the rolling deploy itself drops no requests during the sale.',
    },
  },
  summary: `Boot is the Spring container plus decisions made for you; this module shows where each decision comes from and how to change it.

- **3.1** Starters are POMs, the BOM pins versions, and each technology has a \`spring-boot-<technology>\` module: no module, no auto-configuration, and no error. \`run()\` prepares the environment, creates and refreshes the context (Tomcat created, singletons, Tomcat started), then publishes started, calls runners and publishes ready.
- **3.2** Auto-configuration is conditional \`@Configuration\` evaluated after yours; \`@ConditionalOnMissingBean\` means your bean wins, with all of the bean's related properties. Read \`--debug\` or \`/actuator/conditions\` instead of guessing.
- **3.3** The first property source that holds a key wins: arguments, \`-D\`, environment variables, external files, packaged files. Secrets come from configuration trees; settings bind into validated records; the migrator catches renamed keys.
- **3.4** SLF4J to Logback; \`logging.structured.format.console=ecs\`; MDC correlation IDs removed in \`finally\`; levels changed per JVM through \`/actuator/loggers\`; no tokens, OTPs or Aadhaar numbers in logs.
- **3.5** Only \`health\` is exposed by default; liveness reflects the JVM, readiness what the pod needs; graceful shutdown refuses new traffic and finishes in-flight work; Docker Compose support is for development only.

| Situation | Choose |
|---|---|
| A technology Boot should configure | its \`spring-boot-starter-<technology>\` |
| Changing one Jackson, pool or client setting | properties or a customizer, never your own replacement bean |
| A bean is missing or wrong | the condition report, then \`configprops\` and \`env\` |
| Values that differ per environment | environment variables or ConfigMaps; secrets as a configuration tree |
| A Boot upgrade | the properties migrator with \`fail=on-error\` in CI, then remove it |
| Logs for incidents | ECS JSON with \`correlationId\` from a filter |
| Kubernetes probes | liveness \`livenessState\` only; readiness plus the pod's own database |

#### Top traps

1. \`flyway-core\` without its starter on Boot 4.
2. Your own \`JsonMapper\` or \`DataSource\` silently switching off Boot's properties.
3. A bare \`@ConditionalOnMissingBean\` on a method that returns an implementation class.
4. A leftover environment variable overriding every config file.
5. MDC entries that are never removed, or that do not reach async threads.
6. The database in the liveness probe.`,
  cheatsheets,
  refs: [
    { title: 'Spring Boot reference documentation', url: 'https://docs.spring.io/spring-boot/index.html' },
    { title: 'Spring Boot 4.0 migration guide', url: 'https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide' },
    { title: 'Spring Boot 4.2 release notes', url: 'https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes' },
    { title: 'Spring Boot Actuator API documentation', url: 'https://docs.spring.io/spring-boot/api/rest/actuator/index.html' },
    { title: 'Spring Boot appendix: Common application properties', url: 'https://docs.spring.io/spring-boot/appendix/application-properties/index.html' },
  ],
};
