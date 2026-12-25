// Lesson 5.2 · JDBC, JdbcClient and HikariCP
export default {
  id: 'l5-2',
  num: '5.2',
  title: 'JDBC, JdbcClient and HikariCP',
  minutes: 60,
  label: 'Core',
  prereqs: ['l5-1', 'l1-7'],
  simple:
    'JDBC is the plain Java way to talk to a database: borrow a connection, send SQL, read the rows. Sending user input as a separate value, instead of gluing it into the SQL text, stops SQL injection. Spring\'s `JdbcClient` removes the boilerplate, and HikariCP keeps a small set of open connections that every request borrows and must hand back quickly.',
  analogy: {
    text:
      'HikariCP is the scooter fleet at the Kothrud dark store. Registering a new scooter takes time, so the store keeps ten ready. Each order borrows one, makes its delivery and brings it back. If a rider parks a scooter outside his house (a leak), or the evening rush needs more scooters than the fleet has, new orders wait at the counter, and after a fixed time the store tells the customer it cannot deliver. A `PreparedStatement` is the printed order slip: the customer fills in the blanks, but cannot rewrite the printed instructions.',
    limit:
      'Scooters are interchangeable. A connection carries session state, such as a `SET` or an open transaction, and the pool does not reset all of it when the connection comes back.',
  },
  how: `#### What JDBC does with a statement

\`DataSource.getConnection()\` returns a \`Connection\`, which on the server is one PostgreSQL backend process. A \`PreparedStatement\` sends the SQL text with placeholders and the values separately: pgjdbc uses PostgreSQL's extended protocol (parse \`... where customer = $1\`, bind the value, execute), so a value can never become SQL. The recorded \`OrderSearch.java\` shows the difference. With string concatenation, the input \`x' or '1'='1\` returned all three customers' orders, and \`x' union select username, password_hash, 0 from staff_account --\` returned a staff password hash. The same inputs bound with \`setString\` returned 0 rows.

Placeholders stand for values only, never for identifiers. \`order by ?\` bound to \`'total'\` sorts every row by the same constant string: the run returned the orders in insertion order, without an error. Table names, column names and \`asc\` or \`desc\` must come from an allow-list in your code, such as \`Map.of("total", "total desc, order_no")\`.

A \`PreparedStatement\` is also a performance tool. pgjdbc counts executions per connection, and from the fifth (\`prepareThreshold=5\`) it switches to a named server-side statement, so PostgreSQL parses the SQL once and can cache a plan: the run shows \`S_1\` appearing at execution 5.

#### JdbcClient

Boot auto-configures a \`JdbcClient\` on the pooled \`DataSource\`; it delegates to \`NamedParameterJdbcTemplate\`. You write \`jdbc.sql("... where sku = :sku").param("sku", sku)\`, then \`.query(StockLine.class).list()\`, \`.single()\` or \`.optional()\`, or \`.update()\`. Mapping to a record matches columns to components by name, so \`on_hand\` fills \`onHand\`. \`.paramSource(movement)\` binds a record's components as named parameters, and \`.update(keys, "id")\` returns a generated key. The \`JdbcTemplate\` debug log in the run shows what reaches the driver: \`where store_code = ? and sku = ?\`. Named parameters become placeholders; nothing is concatenated.

Spring Framework 7.1 added fluent batches: \`.batch().entries(movements).update()\` sends one entry per record in a single \`executeBatch()\` and returns one row count per entry, \`[1, 1, 1]\` in the run. Spring also translates every \`SQLException\` into a \`DataAccessException\` by SQLSTATE: 23505 becomes \`DuplicateKeyException\`, 40001 becomes \`CannotAcquireLockException\`, 57014 becomes \`QueryTimeoutException\` (the cheat sheet lists more).

#### Tests with @JdbcTest and @Sql

\`@JdbcTest\` (Boot 4 package \`org.springframework.boot.jdbc.test.autoconfigure\`, starter \`spring-boot-starter-jdbc-test\`) starts only the JDBC beans and runs each test in a transaction that rolls back. In Boot 4.2, \`@AutoConfigureTestDatabase\` defaults to \`replace = NON_TEST\`: it replaces a configured database with an embedded one unless it came from a test source such as a Testcontainers \`@ServiceConnection\`. Against an external PostgreSQL, as in CI or the recorded run, set \`replace = NONE\`. \`@Sql("/fixtures/baner-last-packs.sql")\` runs the script before every test, inside that test transaction: the log shows "Began transaction", "Executing SQL script" and "Rolled back transaction" for each test. A method-level \`@Sql\` replaces the class-level one unless the class declares \`@SqlMergeMode(MergeMode.MERGE)\`. Test against PostgreSQL, not H2: constraints, \`jsonb\`, locking and SQLSTATEs differ.

#### HikariCP: borrowing a connection

Boot's default pool is HikariCP 7.1.0, configured with \`spring.datasource.hikari.*\`.

| Property | Default | Controls |
|---|---|---|
| \`maximum-pool-size\` | 10 | connections the pool may open |
| \`minimum-idle\` | same as the maximum | a fixed-size pool unless you lower it |
| \`connection-timeout\` | 30000 ms | how long \`getConnection()\` waits |
| \`max-lifetime\` | 1800000 ms (30 min) | retires connections before the network drops them |
| \`keepalive-time\` | 120000 ms (2 min) | pings idle connections |
| \`leak-detection-threshold\` | 0, off (minimum 2000 ms) | logs a stack trace for a connection held too long |

{{diagram:l5-2-pool}}

The recorded pool had 3 connections and a 1 s timeout. Three buyers held a connection for 2 s each; the fourth waited 1000 ms and got \`Connection is not available, request timed out after 1000ms (total=3, active=3, idle=0, waiting=0)\`, which Spring wraps in \`CannotGetJdbcConnectionException\`. \`active=3, idle=0\` means every connection was busy: the pool is too small for the load, or connections are held too long. With \`leak-detection-threshold=3000\`, a connection kept for 4 s produced \`Connection leak detection triggered ... stack trace follows\`, pointing at the exact line that borrowed it, and later \`Previously reported leaked connection ... was returned to the pool (unleaked)\`.

Size the pool from the work, not the traffic. By Little's law, busy connections = requests per second × seconds each request holds one: 400 stock lookups per second at 20 ms each keep 8 connections busy, so 10 leave headroom. The database bounds the total: every instance's pool counts against \`max_connections\` (100 by default, 3 of them reserved for superusers), and more active connections than the server has cores mostly adds contention. Virtual threads remove Tomcat's 200-thread cap (lesson 1.7), so the pool becomes the queue; that is fine if each request holds its connection for milliseconds.

| Timeout | Set with | Recorded result |
|---|---|---|
| waiting for a connection | \`spring.datasource.hikari.connection-timeout\` | \`CannotGetJdbcConnectionException\` |
| one statement, client side | \`withQueryTimeout(1)\`, \`spring.jdbc.template.query-timeout\` | "canceling statement due to user request" as \`QueryTimeoutException\` |
| one statement, server side | \`statement_timeout\` for the role, session or transaction | "canceling statement due to statement timeout" as \`QueryTimeoutException\` |
| a forgotten open transaction | \`idle_in_transaction_session_timeout\` | the server closes the session |`,
  diagrams: [
    {
      id: 'l5-2-pool',
      type: 'sequence',
      title: 'Borrowing a connection from HikariCP',
      desc:
        'Three participants: a request thread, the HikariCP pool and PostgreSQL. The thread calls getConnection and receives an idle connection, runs its SQL on it, gets the rows back, and calls close, which returns the connection to the pool. Later, at the evening peak, all ten connections are busy: the next getConnection call waits in the pool\'s queue and, after connection-timeout, fails with SQLTransientConnectionException. A note says that a connection held longer than leak-detection-threshold makes HikariCP log a warning with the stack trace of the code that borrowed it.',
      actors: [
        { id: 't', label: 'Request thread', kind: 'actor' },
        { id: 'p', label: 'HikariCP', kind: 'box' },
        { id: 'db', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 't', to: 'p', label: 'getConnection()' },
        { from: 'p', to: 't', label: 'an idle connection', style: 'reply' },
        { from: 't', to: 'db', label: 'SQL on the borrowed connection' },
        { from: 'db', to: 't', label: 'rows', style: 'reply' },
        { from: 't', to: 'p', label: 'close() returns it' },
        { divider: 'evening peak: all 10 connections busy' },
        { from: 't', to: 'p', label: 'getConnection() waits in the queue' },
        { from: 'p', to: 't', label: 'after connection-timeout: exception', style: 'bad' },
        { note: 'Held longer than leak-detection-threshold: a WARN with the stack trace of the borrowing code', over: ['p', 'db'] },
      ],
    },
  ],
  example: {
    intro:
      'Three recorded runs on PostgreSQL 19.0. `OrderSearch.java` uses plain JDBC, so you see SQL injection, the `order by ?` trap and server-side prepared statements without any framework. The `inventory-service` repository uses `JdbcClient` with records and the 7.1 batch API, tested by a `@JdbcTest` with an `@Sql` fixture. The pool demo shrinks HikariCP to three connections to show leak detection, exhaustion on virtual threads and both kinds of statement timeout.',
    tabs: [
      { label: 'Injection and placeholders', example: 'm05/l5-2/injection' },
      { label: 'JdbcClient and @Sql', example: 'm05/l5-2/jdbc-client' },
      { label: 'HikariCP under pressure', example: 'm05/l5-2/hikari-pool' },
      {
        label: 'Testcontainers on a laptop',
        illustrative: true,
        code: {
          lang: 'java',
          code: `// src/test/java/in/rasoirush/inventory/ContainersConfig.java
@TestConfiguration(proxyBeanMethods = false)
class ContainersConfig {

    @Bean
    @ServiceConnection                 // Boot reads the URL, user and password from the container
    PostgreSQLContainer postgres() {   // org.testcontainers.postgresql.PostgreSQLContainer (Testcontainers 2)
        return new PostgreSQLContainer("postgres:19");
    }
}

// The test needs no @AutoConfigureTestDatabase: NON_TEST keeps a @ServiceConnection database.
@JdbcTest
@Import({ ContainersConfig.class, StockRepository.class })
@Sql("/fixtures/baner-last-packs.sql")
class StockRepositoryContainerTest {
    // same tests as StockRepositoryTest
}`,
        },
        why: 'Testcontainers needs Docker, which cannot start in the build sandbox; the recorded test used an externally started PostgreSQL 19.0 with `replace = NONE` instead. Add `org.testcontainers:testcontainers-postgresql` and `spring-boot-testcontainers` as test dependencies.',
      },
    ],
    after:
      'In the injection run, compare the same three inputs in sections 1 and 2: the SQL text never changes when you bind values. Section 3 is the quiet bug: no error, only unsorted rows. In the `JdbcClient` run, the test log proves the fixture ran inside a transaction that rolled back, three times, and that the merged method-level script ran after the class-level one; the application log shows only `?` placeholders reaching the driver. In the pool run, note the fourth buyer\'s message: `total=3, active=3, idle=0` is the signature of a pool that is too small or held too long. The leak stack trace names `PoolDemo.java:51`, the line that borrowed the connection, which is what you need at 2 a.m.',
  },
  tryIt: [
    {
      id: 'l5-2-t1',
      type: 'fixbug',
      prompt: 'The stock search endpoint lets the app choose the sort order with `?sort=`. A penetration test reports SQL injection. Click the faulty line.',
      code: `public List<StockLine> search(String sku, String sort) {
    return jdbc.sql("""
            select store_code, sku, on_hand, reserved
            from stock where sku = :sku
            order by """ + sort)
            .param("sku", sku)
            .query(StockLine.class)
            .list();
}`,
      bugLines: [5],
      fix: 'Map the request value through an allow-list, for example `Map.of("store", "store_code", "available", "on_hand - reserved desc")`, reject unknown keys with 400, and append only the mapped constant.',
      why: 'The sort value is concatenated into the SQL text, so PostgreSQL parses whatever the client sends: `sort=(select password_hash from staff_account limit 1)` is valid SQL and lets an attacker probe any table the service role can read. A placeholder cannot fix it: `order by :sort` would sort by a constant string, as the recorded run shows.',
    },
    {
      id: 'l5-2-t2',
      type: 'command',
      prompt: 'Write the `application.properties` line that makes HikariCP log a stack trace whenever a connection is held for more than 5 seconds.',
      accept: ['spring.datasource.hikari.leak-detection-threshold=5000', '/^spring\\.datasource\\.hikari\\.leak-?detection-?threshold\\s*[=:]\\s*5000(ms)?$/i'],
      answer: '`spring.datasource.hikari.leak-detection-threshold=5000` (milliseconds; HikariCP ignores values below 2000).',
      why: 'The threshold is in milliseconds and 0, the default, disables detection. Choose a value above your longest legitimate transaction, or every slow report will look like a leak.',
    },
    {
      id: 'l5-2-t3',
      type: 'design',
      prompt:
        'During the Diwali sale, `order-service` (6 instances, pool size 10, PostgreSQL `max_connections` 100) logs `Connection is not available, request timed out after 30000ms (total=10, active=10, idle=0, waiting=187)`. The order SQL itself takes about 8 ms, but `placeOrder` is `@Transactional` and calls PaySetu inside the transaction, which takes up to 2 s at peak. What do you change first?',
      options: [
        { text: 'Move the PaySetu call out of the transaction, so a connection is held for the database work only', correct: true, why: 'Right. Each request holds a connection for about 8 ms instead of up to 2 s, so the same 10 connections serve roughly 250 times as many requests. The outbox and saga in module 11 handle the payment step properly.' },
        { text: 'Raise `maximum-pool-size` to 100 on every instance', correct: false, why: 'Six instances would ask for 600 connections from a server that allows 100, and connections still sit idle waiting for PaySetu.' },
        { text: 'Raise `connection-timeout` to 120 seconds', correct: false, why: 'Requests would wait longer before failing; users see a slower failure, and threads pile up.' },
        { text: 'Turn off virtual threads so that Tomcat limits concurrency again', correct: false, why: 'It caps the symptom, not the cause: connections are still held for two seconds, and fewer requests are served.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Building SQL with string concatenation "only for the sort column" or a search term.',
      fix: 'Bind every value with `?` or `:name`. For identifiers such as sort columns, map a short list of allowed keys to fixed SQL fragments.',
    },
    {
      mistake: 'Calling `dataSource.getConnection()` without try-with-resources, or holding a connection while calling another service.',
      fix: 'Let `JdbcClient` or the transaction manager handle connections, keep transactions free of remote calls, and turn on `leak-detection-threshold` in staging to find the line that borrowed a leaked connection.',
    },
    {
      mistake: 'Answering "Connection is not available" by raising `maximum-pool-size`.',
      fix: 'First find what holds connections: slow statements in `pg_stat_statements`, long transactions, remote calls, leaks. Then size the pool with requests per second × hold time, keeping instances × pool size under `max_connections`.',
    },
    {
      mistake: 'Leaving `@AutoConfigureTestDatabase` at its default in CI, where PostgreSQL is provided externally, and getting an error about replacing the DataSource with an embedded database.',
      fix: 'Use `replace = Replace.NONE` for an external database, or a Testcontainers `@ServiceConnection`, which the default `NON_TEST` keeps.',
    },
    {
      mistake: 'Adding a method-level `@Sql` and expecting the class-level fixture to run as well.',
      fix: 'A method-level `@Sql` replaces the class-level one. Add `@SqlMergeMode(MergeMode.MERGE)` to the class, as in the recorded test.',
    },
    {
      mistake: 'Declaring a demo or seeding `ApplicationRunner` as a `@Bean` method on the `@SpringBootApplication` class.',
      fix: 'Slices such as `@JdbcTest` load that class\'s `@Bean` methods, so the runner writes to the test database before every test class. Put it in its own `@Component`, which slices skip.',
    },
  ],
  production:
    'Pools fail quietly until they fail loudly, so watch them. Actuator exposes HikariCP through Micrometer as `hikaricp.connections.active`, `.pending`, `.acquire` and `.usage`; alert when `pending` stays above zero for minutes, and graph acquire time next to request latency (module 12). Name each pool (`spring.datasource.hikari.pool-name=inventory-pool`) so logs and metrics say which service is starving. Put timeouts in layers: a `connection-timeout` of a few seconds rather than 30 for user-facing paths, `statement_timeout` on the application role (`alter role inventory_app set statement_timeout = \'5s\'`), and `idle_in_transaction_session_timeout` so a forgotten transaction cannot hold row locks all evening. Keep `max-lifetime` a little below any idle timeout in the network path, such as a load balancer or NAT gateway. Boot 4.2 can also wrap the pool in a `LazyConnectionDataSourceProxy` (`spring.datasource.connection-fetch=lazy`), so a `@Transactional` method borrows a connection only when it runs its first statement. At scale, a server-side pooler such as PgBouncer lets many instances share fewer database connections. Security: the service connects as a least-privilege role, the password comes from the environment or a vault (`SPRING_DATASOURCE_PASSWORD`), and code review rejects any SQL built from request data.',
  deeper:
    'pgjdbc uses the extended query protocol for every statement. Until `prepareThreshold` executions it sends unnamed statements; from then on it uses a named server-side statement such as `S_1`. PostgreSQL then plans the first five executions with the actual values (custom plans) and may switch to a generic plan if it is not more expensive, which `plan_cache_mode` controls; the recorded `custom plans 1, 2` are the start of that sequence. Behind a pooler in transaction mode, make sure it supports protocol-level prepared statements, or set `prepareThreshold=0`. By default pgjdbc reads the whole result set into memory; to stream a large export you need a fetch size (`withFetchSize(500)` on `JdbcClient`) and autocommit off, that is, a transaction, so the driver can use a cursor. Set `ApplicationName` in the JDBC URL (or `spring.datasource.hikari.data-source-properties.ApplicationName`) so `pg_stat_activity` shows which service a session belongs to, as the 5.4 examples do. HikariCP resets auto-commit, read-only, isolation and catalogue when a connection returns, and rolls back an open transaction, but a plain `SET` without `LOCAL` survives into the next borrower.',
  interview: {
    answer:
      'That message means a thread waited `connection-timeout` and no connection came back, and the numbers in it tell me where to look. With `active=10, idle=0` and many waiting, every connection is busy, so I find what holds them: slow statements in `pg_stat_statements`, transactions that wrap a remote call such as a payment provider, or a leak, which leak detection pins to a line with a stack trace. Virtual threads make it more likely, because Tomcat no longer caps concurrency. I fix the hold time first, add statement and idle-in-transaction timeouts, and only then size the pool, using requests per second times hold time, and keeping instances times pool size below PostgreSQL\'s `max_connections`.',
    followUps: [
      {
        q: 'Why not set the pool to 200 connections?',
        a: 'Each connection is a PostgreSQL process, the server runs only as many queries in parallel as it has cores, and several instances multiply the total past `max_connections`. A big pool turns waiting in Java into contention in the database.',
      },
      {
        q: 'How do you stop SQL injection when the client chooses the sort column?',
        a: 'Placeholders cannot bind identifiers, so I map a small set of allowed sort keys to fixed SQL fragments, reject anything else with 400, and bind every value as a parameter.',
      },
    ],
  },
  recall: {
    line: 'Placeholders bind values, never identifiers; JdbcClient maps rows to records and batches with .batch(); HikariCP defaults to 10 connections and a 30 s wait; size pools by Little\'s law and max_connections.',
    cards: [
      { front: 'Why does `order by ?` not sort by the column you bind?', back: 'A placeholder is a value, so PostgreSQL sorts every row by the same constant string. Column names must come from an allow-list in code.' },
      { front: 'What does `(total=10, active=10, idle=0, waiting=187)` in a HikariCP timeout tell you?', back: 'Every connection is borrowed and 187 threads are queued: requests hold connections too long, or the pool is too small for the load. Find the hold time before resizing.' },
      { front: 'What are HikariCP\'s defaults for pool size and connection timeout?', back: '`maximum-pool-size` 10 (with `minimum-idle` equal to it) and `connection-timeout` 30000 ms.' },
      { front: 'How does `@Sql` interact with the transaction of a `@JdbcTest`?', back: 'The script runs inside the test-managed transaction, before the test, and is rolled back with it; a method-level `@Sql` replaces the class-level one unless `@SqlMergeMode(MERGE)` is set.' },
    ],
  },
  quick: [
    {
      id: 'l5-2-q1',
      type: 'single',
      prompt: 'A JDBC `PreparedStatement` runs `select ... from customer_order where customer = ?` with the value `x\' or \'1\'=\'1`. What does PostgreSQL do?',
      options: [
        { text: 'It looks for a customer literally named `x\' or \'1\'=\'1` and finds none.', correct: true, why: 'The value is bound separately from the SQL text, so it is compared as a string; the recorded run returned 0 rows.' },
        { text: 'It returns every order, because the condition is always true.', correct: false, why: 'That is what string concatenation did in section 1 of the run, not the prepared statement.' },
        { text: 'It rejects the value with a syntax error.', correct: false, why: 'The value never goes through the SQL parser, so it cannot cause a syntax error.' },
      ],
    },
    {
      id: 'l5-2-q2',
      type: 'multi',
      prompt: 'Which statements about HikariCP in Boot 4.2 are true? Select all that apply.',
      options: [
        { text: 'The default `maximum-pool-size` is 10.', correct: true, why: 'HikariCP\'s `DEFAULT_POOL_SIZE` is 10, and Boot keeps it.' },
        { text: 'Leak detection is on by default with a 2-second threshold.', correct: false, why: 'It is off (0) by default; 2000 ms is the smallest value HikariCP accepts when you turn it on.' },
        { text: 'A thread that cannot get a connection within `connection-timeout` gets an exception instead of waiting for ever.', correct: true, why: 'HikariCP throws `SQLTransientConnectionException`, which Spring wraps in `CannotGetJdbcConnectionException`.' },
        { text: 'Turning on virtual threads makes the connection pool unnecessary.', correct: false, why: 'Virtual threads make threads cheap, not connections; the pool becomes the main limit on concurrency.' },
      ],
    },
    {
      id: 'l5-2-q3',
      type: 'short',
      prompt: 'Which Spring Framework 7.1 `JdbcClient` method starts a batch of inserts, as in `jdbc.sql(insert).___().entries(movements).update()`?',
      accept: ['batch', 'batch()', '.batch()', '/^\\.?batch(\\(\\))?$/i'],
      answer: '`batch()`: `jdbc.sql(insert).batch().entries(movements).update()` returns one row count per entry.',
      why: 'Each record in `entries` supplies the named parameters for one execution, and the whole batch goes to the driver in one `executeBatch()` call; the recorded run returned `[1, 1, 1]`.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: JdbcClient and JdbcTemplate', url: 'https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html' },
    { title: 'Spring Boot reference: SQL databases and connection pools', url: 'https://docs.spring.io/spring-boot/reference/data/sql.html' },
    { title: 'HikariCP: configuration and defaults', url: 'https://github.com/brettwooldridge/HikariCP' },
  ],
};
