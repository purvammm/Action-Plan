// Lesson 9.3 · Testcontainers 2
export default {
  id: 'l9-3',
  num: '9.3',
  title: 'Testcontainers 2',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l9-2', 'l5-3'],
  simple:
    'Testcontainers starts real PostgreSQL, Redis and Kafka in throwaway Docker containers while your tests run, and removes them afterwards. Spring Boot connects the application to them automatically through `@ServiceConnection`. Your tests then run the same migrations, SQL and broker behaviour as production, instead of an imitation such as H2.',
  analogy: {
    text:
      'Rasoi Rush trains new pickers in a practice room fitted with the same shelves, scanners and cold boxes as the Baner dark store, set up fresh every morning and cleared every night. Practising on a cardboard mock-up would be quicker to build, but the barcodes would scan differently and the cold box would not beep when left open. Pickers trained on the real fittings make no surprises on their first shift.',
    limit:
      'It breaks on scale: the practice room matches the store\'s fittings but not its evening rush, and a container on a laptop shows the same SQL behaviour as production without its data volume, network latency or concurrent load.',
  },
  how: `#### What Testcontainers 2 does when a test starts

Testcontainers is a Java library that talks to a Docker-compatible daemon through the Docker API (it bundles the docker-java client). The first time a test needs a container, it looks for a daemon: the \`DOCKER_HOST\` variable and \`~/.testcontainers.properties\` first, then the Unix socket \`/var/run/docker.sock\`, then Docker Desktop's socket. It starts a small companion container, Ryuk (\`testcontainers/ryuk:0.14.0\` in 2.0.5), which removes every container the test JVM created as soon as that JVM disconnects, even after a crash. Then it pulls the image if needed, creates the container with each exposed port mapped to a **random free port** on the host, and blocks until a *wait strategy* says the service is ready. For PostgreSQL that strategy waits for the log line "database system is ready to accept connections" to appear twice, because the official image restarts once after initialising. Your code asks the container for its address, for example \`postgres.getJdbcUrl()\` or \`getMappedPort(5432)\`, never for a fixed port.

Version 2.0 (Boot 4.2 manages 2.0.5) made three changes you meet at once. Every module artefact is prefixed: \`org.testcontainers:testcontainers-postgresql\`, \`testcontainers-kafka\`, \`testcontainers-junit-jupiter\`. Container classes moved to one package per module, such as \`org.testcontainers.postgresql.PostgreSQLContainer\`, which is no longer generic; the old \`org.testcontainers.containers.PostgreSQLContainer<SELF>\` is deprecated. JUnit 4 support was removed, and module containers lost their no-argument constructors, so you always name the image and tag. Redis is the exception to the naming: Boot manages \`com.redis:testcontainers-redis\` 2.2.4 and its \`RedisContainer\`.

{{diagram:l9-3-lifecycle}}

#### @ServiceConnection: from a container to connection details

Spring Boot describes every remote service with a *connection details* bean: \`JdbcConnectionDetails\`, \`DataRedisConnectionDetails\`, \`KafkaConnectionDetails\` and so on. When such a bean exists it wins over the matching \`spring.*\` properties. With \`spring-boot-testcontainers\` on the test classpath, annotating a container with \`@ServiceConnection\` makes Boot create that bean from the running container. On a static field Boot reads the image name; on a \`@Bean\` method it looks only at the declared return type, so a typed container (\`PostgreSQLContainer\`, \`KafkaContainer\`) works as it is, while a \`GenericContainer\` needs a hint: \`@ServiceConnection(name = "redis")\`. Boot creates \`FlywayConnectionDetails\` from the same container, so the Flyway migrations run against it too. Without \`@ServiceConnection\` you would write a \`@DynamicPropertySource\` method that copies \`getJdbcUrl()\` into \`spring.datasource.url\`, which still works.

#### Who starts and stops the containers

| Pattern | Started | Stopped | Fits |
|---|---|---|---|
| \`@Testcontainers\` with a \`@Container static\` field | before the test class | after the test class | one class; breaks cached contexts shared by several classes |
| \`@Bean\` containers in a \`@TestConfiguration\` | when the context is created | when the context closes | the default for Boot apps: every class that reuses the context reuses the containers |
| Singleton: \`static\` fields started in a static initialiser | first use in the JVM | by Ryuk when the JVM exits | suites that mix several context configurations |
| \`.withReuse(true)\` plus \`testcontainers.reuse.enable=true\` | first run | never: you stop it | a developer laptop only, never CI |

The table's first row is a classic bug. JUnit stops a \`@Container\` field after each class, but Spring keeps that class's context in its cache; the next class with the same configuration gets the cached context, which still points at the old, stopped container, and fails with "Connection refused". The \`@Bean\` pattern avoids this because the context owns the containers, and Boot starts them one after another, or in parallel with \`spring.testcontainers.beans.startup=parallel\`. Reuse is an experimental opt-in through \`~/.testcontainers.properties\` or \`TESTCONTAINERS_REUSE_ENABLE=true\`: the container outlives the JVM, so data from the last run is still there and tests must clean up after themselves. The same configuration serves local development: a \`TestOrderServiceApplication\` in \`src/test\` calls \`SpringApplication.from(OrderServiceApplication::main).with(ContainersConfig.class).run(args)\`, and \`./mvnw spring-boot:test-run\` starts the service on those containers.

#### Why not H2

H2 in "PostgreSQL mode" imitates some syntax and none of the engine. The recorded run makes this concrete. The production migration fails at its first column: \`Unknown data type: "TIMESTAMPTZ"\`. A migration rewritten for H2 runs, but the upsert \`insert ... on conflict ... do update\` is a syntax error, the partial unique index that allows one ACTIVE reservation per order line cannot be expressed, so the duplicate is accepted, and after a failed statement H2 carries on where PostgreSQL aborts the whole transaction (SQLSTATE 25P02). Hibernate also writes SQL for the dialect it detects: on PostgreSQL \`PESSIMISTIC_WRITE\` becomes \`for no key update\` (lesson 6.6), a clause H2 rejects as a syntax error, so an H2 test runs different SQL from the code you ship. Add JSON operators, \`SKIP LOCKED\` queues, sequences with \`increment by 50\`, collations and isolation behaviour (lesson 5.4), and an H2 suite tests a second, imaginary database while the migrations you deploy stay untested.

#### No Docker? The external-services switch

CI agents and this course's build sandbox sometimes provide services without Docker. The lab convention keeps one test configuration for both worlds: \`ContainersConfig\` carries \`@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)\`. With \`RR_EXTERNAL_SERVICES=true\` in the environment (relaxed binding maps it to \`rr.external-services\`) the containers are never declared, and Boot falls back to \`SPRING_DATASOURCE_URL\`, \`SPRING_DATA_REDIS_HOST\` and \`SPRING_KAFKA_BOOTSTRAP_SERVERS\`, as the recorded \`Properties...ConnectionDetails\` beans show. Without the variable and without Docker, Testcontainers fails, Boot 4.2's failure analyser reports "Could not find a valid Docker environment for Testcontainers", and the remaining tests stop at once because of the context failure threshold from lesson 9.2.

#### Docker on WSL 2

On Windows 11, run Docker inside WSL 2: either Docker Desktop with the WSL 2 back end (WSL 2.1.5 or later) and integration switched on for your Ubuntu distribution, or Docker Engine installed in Ubuntu itself. Keep the code in the Linux file system (\`~/rasoi-rush\`), not under \`/mnt/c\`, where file access is far slower; cap the VM's memory in \`%UserProfile%\\.wslconfig\` (\`[wsl2]\`, \`memory=8GB\`) and apply it with \`wsl --shutdown\`. Inside Ubuntu, \`docker info\` must answer before Testcontainers can, and \`docker system df\` shows how much disk the \`postgres:19\`, \`valkey/valkey:9.2.2\` and \`apache/kafka:4.4.0\` images use.`,
  diagrams: [
    {
      id: 'l9-3-lifecycle',
      type: 'sequence',
      title: 'From a @Bean container to a connected test, and the clean-up',
      desc:
        'The Spring test context creates the ContainersConfig beans. Testcontainers finds the Docker daemon, starts the Ryuk companion container, then creates and starts postgres:19 with port 5432 mapped to a random host port, and waits until the log says the database is ready, twice. Boot turns the container into JdbcConnectionDetails, Flyway migrates the schema and the tests run. Every later test class with the same configuration reuses the context and the container. When the test JVM ends, the context closes the container, and Ryuk removes anything left behind.',
      actors: [
        { id: 'ctx', label: 'Test context', kind: 'service' },
        { id: 'tc', label: 'Testcontainers', kind: 'box' },
        { id: 'docker', label: 'Docker daemon', kind: 'external' },
        { id: 'pg', label: 'postgres:19', kind: 'store' },
      ],
      steps: [
        { from: 'ctx', to: 'tc', label: 'create bean postgres()' },
        { from: 'tc', to: 'docker', label: 'find daemon, start Ryuk' },
        { from: 'docker', to: 'pg', label: 'create, map 5432 to a random port' },
        { from: 'pg', to: 'tc', label: '"ready to accept connections" x2', style: 'reply' },
        { from: 'tc', to: 'ctx', label: 'JdbcConnectionDetails', style: 'reply' },
        { from: 'ctx', to: 'pg', label: 'Flyway migrate, then tests' },
        { note: 'Later test classes with the same configuration reuse the context and the container.', over: ['ctx', 'pg'] },
        { divider: 'JVM ends' },
        { from: 'ctx', to: 'tc', label: 'context closes: stop container' },
        { from: 'docker', to: 'docker', label: 'Ryuk removes leftovers', style: 'self' },
      ],
    },
  ],
  example: {
    intro:
      'One `order-service` integration test, `OrderFlowIT`, places an order and checks all three backing services: the row in PostgreSQL, the cached view in Redis (Valkey) and the `OrderPlaced` event on Kafka. On a laptop its `ContainersConfig` starts three containers. This build environment has no container runtime, so the first tab is illustrative, and the second runs the same compiled test twice: with the external-services switch, then without it. The third tab runs one repository test class against H2 twice and against PostgreSQL once. The last tab is the Windows set-up.',
    tabs: [
      {
        label: 'On a laptop with Docker',
        illustrative: true,
        code: {
          lang: 'java',
          code: `// src/test/java/in/rasoirush/order/ContainersConfig.java (the file the next tab compiles and runs)
@TestConfiguration(proxyBeanMethods = false)
@ConditionalOnProperty(name = "rr.external-services", havingValue = "false", matchIfMissing = true)
class ContainersConfig {

    @Bean
    @ServiceConnection
    PostgreSQLContainer postgres() {
        return new PostgreSQLContainer("postgres:19");
    }

    @Bean
    @ServiceConnection(name = "redis")
    GenericContainer<?> valkey() {
        return new GenericContainer<>("valkey/valkey:9.2.2").withExposedPorts(6379);
    }

    @Bean
    @ServiceConnection
    KafkaContainer kafka() {
        return new KafkaContainer("apache/kafka:4.4.0");
    }
}

// src/test/java/in/rasoirush/order/TestOrderServiceApplication.java
// Runs the real application on the same three containers for manual testing.
public class TestOrderServiceApplication {
    public static void main(String[] args) {
        SpringApplication.from(OrderServiceApplication::main).with(ContainersConfig.class).run(args);
    }
}

// In Ubuntu on WSL 2, with Docker running:
//   ./mvnw verify                 Failsafe runs OrderFlowIT; Testcontainers starts Ryuk and the three containers
//   ./mvnw spring-boot:test-run   starts TestOrderServiceApplication on the same containers
//   docker ps                     while it runs: postgres:19, valkey/valkey:9.2.2, apache/kafka:4.4.0, testcontainers/ryuk`,
        },
        why: 'Needs a running Docker daemon. This build environment has no container runtime, so this tab was not run; the next tab runs the same test class against PostgreSQL, Valkey and Kafka that the environment provides.',
      },
      { label: 'Same test, external services', example: 'm09/l9-3/external-services' },
      { label: 'H2 versus PostgreSQL', example: 'm09/l9-3/h2-vs-postgres' },
      {
        label: 'Docker on WSL 2',
        illustrative: true,
        code: {
          lang: 'powershell',
          code: `# Windows 11, PowerShell
wsl --install -d Ubuntu          # current Ubuntu LTS, WSL 2
wsl --update
wsl --version                    # Docker Desktop needs WSL 2.1.5 or later

# Cap the WSL VM so Docker and the IDE fit in 16 GB
Set-Content -Path "$env:USERPROFILE\\.wslconfig" -Value "[wsl2]\`nmemory=8GB\`nprocessors=4"
wsl --shutdown                   # restart WSL to apply .wslconfig

# Docker Desktop: Settings > General > "Use the WSL 2 based engine"
#                 Settings > Resources > WSL integration > enable Ubuntu
# Then, in the Ubuntu terminal:
#   docker info --format '{{.ServerVersion}} {{.OperatingSystem}}'
#   cd ~/rasoi-rush/order-service && ./mvnw verify     # code in the Linux file system, not /mnt/c
#   docker system df                                    # disk used by images and volumes`,
        },
        why: 'Needs Windows 11 with WSL 2 and Docker Desktop; not run in the Linux build environment.',
      },
    ],
    after:
      'The dependency tree shows the Testcontainers 2 naming: `testcontainers-postgresql` and `testcontainers-kafka` at 2.0.5, chosen by Boot\'s BOM. With `RR_EXTERNAL_SERVICES=true` the connection details beans are `PropertiesJdbcConnectionDetails` and friends, built from the environment variables, and the test proves the full path: a `PLACED` row, a Redis key `orders::RR-PNQ-2027-000123`, and the `OrderPlaced` event read back from `order-events`. Without the variable, the same code asks Testcontainers for Docker; each discovery strategy fails (this machine has a socket file but no working daemon), Boot\'s failure analyser explains it, and the second test fails at once on the failure threshold instead of trying again. In the third tab, count the ways H2 misleads you: the real migration does not run at all, the ported one parses but silently drops a constraint (`b_` accepts the duplicate reservation) and behaves differently after an error (`d_`), and only PostgreSQL passes all four tests.',
  },
  tryIt: [
    {
      id: 'l9-3-t1',
      type: 'fixbug',
      prompt:
        '`OrderApiIT` and `OrderHistoryIT` both extend this base class and have the same Spring configuration. Each passes on its own; run together, the second fails with "Connection to localhost:49157 refused". Click the line that causes it.',
      code: `@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
abstract class PostgresIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:19");
}`,
      bugLines: [6],
      fix: 'Remove `@Container` (and `@Testcontainers`) and start the container once in a `static { postgres.start(); }` block, so it lives for the whole JVM; or declare it as a `@Bean @ServiceConnection` in a `@TestConfiguration`, so its life matches the cached context.',
      why: 'The JUnit extension stops a `@Container` field after each class, but Spring caches the context of the first class, including the connection details of the first container. The second class reuses that context and dials the old, stopped container.',
    },
    {
      id: 'l9-3-t2',
      type: 'command',
      prompt: 'On your laptop only, opt in to Testcontainers\' reusable containers by appending the right line to `~/.testcontainers.properties` with one shell command.',
      accept: ["echo 'testcontainers.reuse.enable=true' >> ~/.testcontainers.properties", '/^echo\\s+["\']?testcontainers\\.reuse\\.enable=true["\']?\\s*>>\\s*~\\/\\.testcontainers\\.properties$/'],
      answer: "`echo 'testcontainers.reuse.enable=true' >> ~/.testcontainers.properties`",
      why: 'Reuse needs both this per-machine opt-in (or `TESTCONTAINERS_REUSE_ENABLE=true`) and `.withReuse(true)` on the container. It does not work from a properties file on the classpath, so a CI agent never reuses containers unless someone configures that machine to.',
    },
    {
      id: 'l9-3-t3',
      type: 'design',
      prompt:
        'A colleague proposes H2 in PostgreSQL mode for `inventory-service` repository tests, because Docker makes the suite slow on his laptop. What do you propose instead?',
      options: [
        { text: 'Accept H2 and keep a second set of H2-compatible migrations.', correct: false, why: 'The recorded run shows what that costs: the ported migration drops a constraint, the upsert does not parse, and transaction behaviour differs, so the tests pass against a database you never deploy.' },
        { text: 'Keep PostgreSQL through Testcontainers, but start it once per context (`@Bean` or singleton), reuse containers locally, keep pure rules in fast unit tests, and run repository tests on the real schema.', correct: true, why: 'One PostgreSQL start costs a few seconds per suite, not per test. Fast unit tests carry most of the cases, and the database tests stay honest about SQL, constraints and locks.' },
        { text: 'Mock the repositories everywhere and drop database tests.', correct: false, why: 'Then nothing tests the SQL, the migrations or the constraints, which is where the Diwali oversell bugs of module 5 lived.' },
        { text: 'Point every developer\'s tests at the shared staging database.', correct: false, why: 'Tests then share and corrupt each other\'s data, depend on the network and on staging\'s state, and can damage an environment other teams use.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Using H2 (or any "compatibility mode") for repository and migration tests of a PostgreSQL service.',
      fix: 'Test against PostgreSQL 19 in a container with the production Flyway migrations. Keep the database-free rules in unit tests so the container suite stays small.',
    },
    {
      mistake: 'Declaring `@Container` static fields in a shared base class while Spring caches the context across classes.',
      fix: 'Bind the container to the context with `@Bean @ServiceConnection` in a `@TestConfiguration`, or use the singleton pattern (start in a static initialiser, let Ryuk clean up).',
    },
    {
      mistake: 'Copying Testcontainers 1.x coordinates and imports: `org.testcontainers:postgresql`, `org.testcontainers.containers.PostgreSQLContainer<?>`, `new KafkaContainer()` with no image.',
      fix: 'Use `testcontainers-postgresql` and `testcontainers-kafka` without versions (Boot manages 2.0.5), `org.testcontainers.postgresql.PostgreSQLContainer`, and always pass an image with a tag such as `postgres:19`.',
    },
    {
      mistake: 'Using `latest` tags, or a different major version than production, for container images.',
      fix: 'Pin the tags you run in production (`postgres:19`, `apache/kafka:4.4.0`) and upgrade them on purpose, in the same pull request as production.',
    },
    {
      mistake: 'Hard-coding `localhost:5432` or binding fixed ports with `FixedHostPortGenericContainer`.',
      fix: 'Let Testcontainers map random ports and let `@ServiceConnection` or `getJdbcUrl()` carry them into Spring. Fixed ports collide with local services and parallel builds.',
    },
    {
      mistake: 'Turning container reuse on in CI, or disabling Ryuk, to speed builds up.',
      fix: 'Reuse is a laptop convenience: containers outlive the JVM and keep old data. In CI, start once per context and let Ryuk clean up; disable Ryuk only on runtimes that cannot run it (such as rootless Podman) and clean up yourself.',
    },
  ],
  production:
    'Teams that switch from H2 to Testcontainers usually find bugs in the first week: a migration that only works on an empty table, a `numeric` rounding difference, a lock that behaves differently. The cost is start-up time and memory, so manage it like any other resource. Start each container once per context or per JVM, keep the number of distinct Spring test configurations small (lesson 9.2), and give the container suite its own phase with Failsafe so that unit tests still give feedback in seconds (lesson 9.5). On CI, pull images through a registry mirror and pin their tags, because Docker Hub rate limits and a moved `latest` tag are both common causes of red builds. Never point tests at shared environments; a container per build keeps data private and lets you run builds in parallel. Containers on a laptop prove behaviour, not performance: the Diwali-sale load and the IPL-final spike still need load tests against production-like infrastructure (module 12). Finally, keep the external-services switch: some CI systems and many corporate build farms forbid Docker, and the same test classes then run against service containers or managed test databases that the pipeline provides.',
  deeper:
    'Testcontainers also offers a JDBC URL shortcut, `jdbc:tc:postgresql:19:///orders`, where the driver itself starts a container on first connection; it is convenient for non-Spring code, and Boot\'s `@AutoConfigureTestDatabase` treats such URLs as test databases. Containers can join a shared Docker `Network` with aliases, so a Kafka Connect or Debezium container can reach PostgreSQL by name (module 11). For PostgreSQL there are faster patterns: tune the container (`fsync=off`, `synchronous_commit=off`, as this course\'s sandbox does), or create one database per test class from a template database with `create database ... template ...`, which is much quicker than re-running migrations. `@ImportTestcontainers` imports containers declared as static fields of an interface or class into the context, a middle ground between fields and beans. Testcontainers 2 also ships a `@EnabledIfDockerAvailable` condition in `testcontainers-junit-jupiter` for tests that should be skipped rather than failed without Docker; use it sparingly, because a skipped test reports green. Rootless runtimes such as Podman need `DOCKER_HOST` and sometimes `TESTCONTAINERS_RYUK_DISABLED=true`, as the Testcontainers documentation explains.',
  interview: {
    answer:
      'I want integration tests to run against the same database engine and the same migrations as production, and H2 cannot give me that. In "PostgreSQL mode" it still has no `timestamptz`, no partial indexes, no `on conflict do update` and different transaction behaviour, and Hibernate generates different SQL for a different dialect, so a green H2 build says little about the database we deploy. With Testcontainers I start `postgres:19`, and Kafka or Redis when needed, in throwaway containers on random ports; `@ServiceConnection` hands Spring Boot the connection details, and Flyway runs the real migrations. To keep it fast, I declare the containers as beans so cached contexts share them, keep most cases in unit tests, and run the container tests in the Failsafe phase.',
    followUps: [
      {
        q: 'How do you keep Testcontainers suites fast?',
        a: 'Start containers once per context or JVM, not per test; keep the number of distinct Spring test configurations small so contexts are cached; push rules into unit tests; reuse containers on laptops only; and pull pinned images from a mirror in CI.',
      },
      {
        q: 'What if the CI system cannot run Docker?',
        a: 'Keep the container configuration behind a property such as `rr.external-services`, so that the same tests can use databases and brokers the pipeline provides through `SPRING_DATASOURCE_URL` and friends. The tests stay the same; only the source of the connection details changes.',
      },
    ],
  },
  recall: {
    line: 'Real engines in throwaway containers: testcontainers-* 2.0.5 artefacts, @ServiceConnection beans shared by cached contexts, Ryuk cleans up, reuse only on laptops, never H2 for a PostgreSQL service.',
    cards: [
      { front: 'What did Testcontainers 2.0 rename?', back: 'Module artefacts gained a `testcontainers-` prefix (`testcontainers-postgresql`), and container classes moved to per-module packages (`org.testcontainers.postgresql.PostgreSQLContainer`, not generic). JUnit 4 support was removed and modules need an explicit image.' },
      { front: 'What does `@ServiceConnection` do?', back: 'It makes Spring Boot create connection details beans (`JdbcConnectionDetails`, `KafkaConnectionDetails`...) from a container. They take precedence over `spring.*` properties; a `GenericContainer` bean needs `name = "redis"` or similar.' },
      { front: 'Why does a `@Container` static field break when several classes share a cached Spring context?', back: 'JUnit stops the container after each class, but the cached context keeps the first container\'s address, so the next class connects to a stopped container. Use `@Bean` containers or a singleton started once per JVM.' },
      { front: 'Give three PostgreSQL behaviours that H2 (MODE=PostgreSQL) does not reproduce.', back: 'The `timestamptz` type, partial unique indexes, `on conflict ... do update`, JSON operators like `->>`, `for no key update` locks, and aborting the whole transaction after an error (SQLSTATE 25P02). All but the last two failed in the recorded run.' },
    ],
  },
  quick: [
    {
      id: 'l9-3-q1',
      type: 'single',
      prompt: 'What does Ryuk do?',
      options: [
        { text: 'It removes the containers, networks and volumes a test JVM created once that JVM disconnects, even after a crash.', correct: true, why: 'It is a small companion container that Testcontainers starts first; when the connection from the test JVM drops, it cleans up.' },
        { text: 'It waits until a container\'s service is ready before tests start.', correct: false, why: 'That is the wait strategy, such as PostgreSQL\'s log-message wait.' },
        { text: 'It keeps containers running between builds for reuse.', correct: false, why: 'Reuse is a separate opt-in feature; Ryuk does the opposite.' },
      ],
    },
    {
      id: 'l9-3-q2',
      type: 'multi',
      prompt: 'Which Maven test dependencies does a Boot 4.2 service need for `@ServiceConnection` with PostgreSQL and Kafka containers? Select all that apply.',
      options: [
        { text: '`org.springframework.boot:spring-boot-testcontainers`', correct: true, why: 'It provides `@ServiceConnection` and the connection-details factories.' },
        { text: '`org.testcontainers:testcontainers-postgresql`', correct: true, why: 'The Testcontainers 2 PostgreSQL module, version 2.0.5 from Boot\'s BOM.' },
        { text: '`org.testcontainers:testcontainers-kafka`', correct: true, why: 'Provides `org.testcontainers.kafka.KafkaContainer` for `apache/kafka` images.' },
        { text: '`org.testcontainers:postgresql:1.21.3`', correct: false, why: 'That is the 1.x coordinate; Testcontainers 2 prefixes every module with `testcontainers-`.' },
        { text: '`com.h2database:h2`', correct: false, why: 'H2 is what the containers replace.' },
      ],
    },
    {
      id: 'l9-3-q3',
      type: 'short',
      prompt: 'Which `@AutoConfigureTestDatabase` value keeps the external PostgreSQL from `SPRING_DATASOURCE_URL` instead of replacing it?',
      accept: ['NONE', 'Replace.NONE', 'replace = Replace.NONE', '/^(replace\\s*=\\s*)?(replace\\.)?none$/i'],
      answer: '`Replace.NONE`',
      why: 'The default `NON_TEST` only keeps data sources it recognises as test databases, such as `@ServiceConnection` containers; a plain URL from the environment would be replaced, or fail if no embedded database is on the classpath.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Testcontainers', url: 'https://docs.spring.io/spring-boot/reference/testing/testcontainers.html' },
    { title: 'Testcontainers for Java documentation', url: 'https://java.testcontainers.org/' },
    { title: 'Testcontainers for Java 2.0.0 release notes', url: 'https://github.com/testcontainers/testcontainers-java/releases/tag/2.0.0' },
  ],
};
